import express from "express";
import path from "path";
import fs from "fs";
import dns from "node:dns";
import crypto from "node:crypto";
import cors from "cors";
import nodemailer from "nodemailer";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import { initializeApp, getApps, getApp, cert, type App as FirebaseAdminApp } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";

dns.setDefaultResultOrder("ipv4first");

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(cors());
app.use(
  express.json({
    limit: "2mb",
    verify: (req: any, _res, buf) => {
      if (buf && buf.length > 0) {
        req.rawBody = buf;
      }
    }
  })
);
app.use(express.urlencoded({ extended: true, limit: "2mb" }));

// Secret ký OTP trong bộ nhớ máy chủ (tạo ngẫu nhiên khi khởi động nếu không cấu hình)
const OTP_SIGNING_SECRET = process.env.OTP_SIGNING_SECRET || crypto.randomBytes(32).toString("hex");
const OTP_TTL_MS = 5 * 60 * 1000; // 5 phút
const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // 60 giây
const OTP_MAX_ATTEMPTS = 5;

type OtpPurpose = "register" | "forgot" | "change_password" | "staff_register" | "order_tracking";

interface PendingSmsOtpRecord {
  codeHash: string;
  phone: string;
  purpose: OtpPurpose;
  expiresAt: number;
  lastSentAt: number;
  attempts: number;
}

interface PendingEmailOtpRecord {
  codeHash: string;
  email: string;
  purpose: OtpPurpose;
  expiresAt: number;
  lastSentAt: number;
  attempts: number;
}

const smsOtpStore = new Map<string, PendingSmsOtpRecord>();
const emailOtpStore = new Map<string, PendingEmailOtpRecord>();

function parseOtpPurpose(purpose: unknown): OtpPurpose {
  if (
    purpose === "forgot" ||
    purpose === "change_password" ||
    purpose === "staff_register" ||
    purpose === "order_tracking"
  ) {
    return purpose;
  }
  return "register";
}

function normalizeEmailAddress(rawEmail: unknown): string | null {
  if (typeof rawEmail !== "string") return null;
  const cleaned = rawEmail.trim().toLowerCase();
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!emailRegex.test(cleaned) || cleaned.length > 200) return null;
  return cleaned;
}

function hashEmailOtp(purpose: OtpPurpose, email: string, code: string): string {
  return crypto
    .createHmac("sha256", OTP_SIGNING_SECRET)
    .update(`email:${purpose}:${email}:${code}`)
    .digest("hex");
}

function createEmailOtpVerificationToken(purpose: OtpPurpose, email: string): string {
  const payload = JSON.stringify({
    purpose,
    email,
    verifiedAt: Date.now(),
    nonce: crypto.randomBytes(8).toString("hex")
  });
  const encoded = Buffer.from(payload, "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", OTP_SIGNING_SECRET)
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

async function dispatchRealEmail(
  toEmail: string,
  subject: string,
  textMessage: string,
  htmlMessage: string,
  purpose: OtpPurpose
): Promise<{ sent: boolean; configured: boolean; provider?: string; error?: string }> {
  // 1. Gmail SMTP with App Password (GMAIL_USER + GMAIL_APP_PASSWORD)
  const gmailUser = (process.env.GMAIL_USER || "").trim();
  const gmailAppPassword = (process.env.GMAIL_APP_PASSWORD || "").trim().replace(/\s+/g, "");
  if (gmailUser && gmailAppPassword) {
    try {
      const transporter = nodemailer.createTransport({
        service: "gmail",
        auth: {
          user: gmailUser,
          pass: gmailAppPassword
        }
      });
      await transporter.sendMail({
        from: (process.env.SMTP_FROM || `Shop Sinh Viên <${gmailUser}>`).trim(),
        to: toEmail,
        subject,
        text: textMessage,
        html: htmlMessage
      });
      return { sent: true, configured: true, provider: "gmail-smtp" };
    } catch (err: any) {
      return {
        sent: false,
        configured: true,
        provider: "gmail-smtp",
        error: err?.message || "Lỗi gửi email qua Gmail SMTP"
      };
    }
  }

  // 2. Generic SMTP Server
  const smtpHost = (process.env.SMTP_HOST || "").trim();
  const smtpUser = (process.env.SMTP_USER || "").trim();
  const smtpPass = (process.env.SMTP_PASS || "").trim();
  if (smtpHost && smtpUser && smtpPass) {
    try {
      const smtpPort = Number(process.env.SMTP_PORT || "465") || 465;
      const smtpSecure = process.env.SMTP_SECURE
        ? process.env.SMTP_SECURE.trim().toLowerCase() === "true"
        : smtpPort === 465;
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpSecure,
        auth: {
          user: smtpUser,
          pass: smtpPass
        }
      });
      await transporter.sendMail({
        from: (process.env.SMTP_FROM || `Shop Sinh Viên <${smtpUser}>`).trim(),
        to: toEmail,
        subject,
        text: textMessage,
        html: htmlMessage
      });
      return { sent: true, configured: true, provider: "smtp" };
    } catch (err: any) {
      return {
        sent: false,
        configured: true,
        provider: "smtp",
        error: err?.message || "Lỗi gửi email qua máy chủ SMTP"
      };
    }
  }

  // 3. Resend API
  const resendApiKey = (process.env.RESEND_API_KEY || "").trim();
  const resendFrom = (process.env.RESEND_FROM_EMAIL || "Shop Sinh Viên <onboarding@resend.dev>").trim();
  if (resendApiKey) {
    try {
      const resp = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${resendApiKey}`
        },
        body: JSON.stringify({
          from: resendFrom,
          to: [toEmail],
          subject,
          text: textMessage,
          html: htmlMessage
        })
      });
      const data: any = await resp.json().catch(() => ({}));
      if (resp.ok && data?.id) {
        return { sent: true, configured: true, provider: "resend" };
      }
      return {
        sent: false,
        configured: true,
        provider: "resend",
        error: data?.message || `Resend lỗi (${resp.status})`
      };
    } catch (err: any) {
      return { sent: false, configured: true, provider: "resend", error: err?.message || "Lỗi kết nối Resend" };
    }
  }

  // 4. Custom Email Webhook
  const emailWebhookUrl = (process.env.EMAIL_WEBHOOK_URL || "").trim();
  if (emailWebhookUrl) {
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const emailWebhookToken = (process.env.EMAIL_WEBHOOK_TOKEN || "").trim();
      if (emailWebhookToken) headers.Authorization = `Bearer ${emailWebhookToken}`;

      const resp = await fetch(emailWebhookUrl, {
        method: "POST",
        headers,
        body: JSON.stringify({
          to: toEmail,
          subject,
          text: textMessage,
          html: htmlMessage,
          brand: "ShopSinhVien",
          purpose
        })
      });
      if (resp.ok) {
        return { sent: true, configured: true, provider: "webhook" };
      }
      const errText = await resp.text().catch(() => "");
      return {
        sent: false,
        configured: true,
        provider: "webhook",
        error: errText || `Email Webhook trả lỗi HTTP ${resp.status}`
      };
    } catch (err: any) {
      return { sent: false, configured: true, provider: "webhook", error: err?.message || "Lỗi kết nối Email Webhook" };
    }
  }

  return {
    sent: false,
    configured: false
  };
}

function normalizeVnPhone(rawPhone: unknown): { local: string; e164: string } | null {
  if (typeof rawPhone !== "string") return null;
  let digits = rawPhone.trim().replace(/\D/g, "");
  if (digits.startsWith("84") && digits.length >= 11) {
    digits = "0" + digits.slice(2);
  }
  if (digits.length < 9 || digits.length > 11) return null;
  const e164 = digits.startsWith("0") ? `+84${digits.slice(1)}` : `+${digits}`;
  return { local: digits, e164 };
}

function hashSmsOtp(purpose: OtpPurpose, phone: string, code: string): string {
  return crypto
    .createHmac("sha256", OTP_SIGNING_SECRET)
    .update(`${purpose}:${phone}:${code}`)
    .digest("hex");
}

function createOtpVerificationToken(purpose: OtpPurpose, phone: string): string {
  const payload = JSON.stringify({
    purpose,
    phone,
    verifiedAt: Date.now(),
    nonce: crypto.randomBytes(8).toString("hex")
  });
  const encoded = Buffer.from(payload, "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", OTP_SIGNING_SECRET)
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

async function dispatchRealSms(
  localPhone: string,
  e164Phone: string,
  message: string,
  purpose: OtpPurpose
): Promise<{ sent: boolean; configured: boolean; provider?: string; error?: string }> {
  // 1. eSMS.vn
  const esmsApiKey = (process.env.ESMS_API_KEY || "").trim();
  const esmsSecretKey = (process.env.ESMS_SECRET_KEY || "").trim();
  if (esmsApiKey && esmsSecretKey) {
    try {
      const esmsPayload: Record<string, any> = {
        ApiKey: esmsApiKey,
        SecretKey: esmsSecretKey,
        Phone: localPhone,
        Content: message,
        SmsType: (process.env.ESMS_SMS_TYPE || "2").trim()
      };
      const brandname = (process.env.ESMS_BRANDNAME || "").trim();
      if (brandname) {
        esmsPayload.Brandname = brandname;
      }
      const resp = await fetch("https://rest.esms.vn/MainService.svc/json/SendMultipleMessage_V4_post_json/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(esmsPayload)
      });
      const data: any = await resp.json().catch(() => ({}));
      if (resp.ok && String(data?.CodeResult) === "100") {
        return { sent: true, configured: true, provider: "esms" };
      }
      return {
        sent: false,
        configured: true,
        provider: "esms",
        error: data?.ErrorMessage || `eSMS từ chối gửi tin (${data?.CodeResult || resp.status})`
      };
    } catch (err: any) {
      return { sent: false, configured: true, provider: "esms", error: err?.message || "Lỗi kết nối tới cổng eSMS" };
    }
  }

  // 2. SpeedSMS.vn
  const speedSmsToken = (process.env.SPEEDSMS_ACCESS_TOKEN || "").trim();
  if (speedSmsToken) {
    try {
      const authHeader = "Basic " + Buffer.from(`${speedSmsToken}:x`).toString("base64");
      const speedPayload: Record<string, any> = {
        to: [localPhone],
        content: message,
        sms_type: Number(process.env.SPEEDSMS_TYPE || "2") || 2
      };
      const sender = (process.env.SPEEDSMS_SENDER || "").trim();
      if (sender) speedPayload.sender = sender;

      const resp = await fetch("https://api.speedsms.vn/index.php/sms/send", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: authHeader
        },
        body: JSON.stringify(speedPayload)
      });
      const data: any = await resp.json().catch(() => ({}));
      if (resp.ok && data?.status === "success") {
        return { sent: true, configured: true, provider: "speedsms" };
      }
      return {
        sent: false,
        configured: true,
        provider: "speedsms",
        error: data?.message || `SpeedSMS lỗi (${data?.code || resp.status})`
      };
    } catch (err: any) {
      return { sent: false, configured: true, provider: "speedsms", error: err?.message || "Lỗi kết nối tới SpeedSMS" };
    }
  }

  // 3. Twilio
  const twilioSid = (process.env.TWILIO_ACCOUNT_SID || "").trim();
  const twilioToken = (process.env.TWILIO_AUTH_TOKEN || "").trim();
  const twilioFrom = (process.env.TWILIO_FROM_NUMBER || "").trim();
  if (twilioSid && twilioToken && twilioFrom) {
    try {
      const authHeader = "Basic " + Buffer.from(`${twilioSid}:${twilioToken}`).toString("base64");
      const params = new URLSearchParams({
        To: e164Phone,
        From: twilioFrom,
        Body: message
      });
      const resp = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(twilioSid)}/Messages.json`, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Authorization: authHeader
        },
        body: params.toString()
      });
      const data: any = await resp.json().catch(() => ({}));
      if (resp.ok && data?.sid) {
        return { sent: true, configured: true, provider: "twilio" };
      }
      return {
        sent: false,
        configured: true,
        provider: "twilio",
        error: data?.message || `Twilio lỗi (${resp.status})`
      };
    } catch (err: any) {
      return { sent: false, configured: true, provider: "twilio", error: err?.message || "Lỗi kết nối tới Twilio" };
    }
  }

  // 4. Custom SMS Gateway Webhook (chỉ dùng URL cấu hình trong biến môi trường server)
  const smsWebhookUrl = (process.env.SMS_WEBHOOK_URL || "").trim();
  if (smsWebhookUrl) {
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const webhookToken = (process.env.SMS_WEBHOOK_TOKEN || "").trim();
      if (webhookToken) headers.Authorization = `Bearer ${webhookToken}`;

      const resp = await fetch(smsWebhookUrl, {
        method: "POST",
        headers,
        body: JSON.stringify({
          to: localPhone,
          phoneE164: e164Phone,
          message,
          brand: "ShopSinhVien",
          purpose
        })
      });
      if (resp.ok) {
        return { sent: true, configured: true, provider: "webhook" };
      }
      const errText = await resp.text().catch(() => "");
      return {
        sent: false,
        configured: true,
        provider: "webhook",
        error: errText || `SMS Webhook trả lỗi HTTP ${resp.status}`
      };
    } catch (err: any) {
      return { sent: false, configured: true, provider: "webhook", error: err?.message || "Lỗi kết nối SMS Webhook" };
    }
  }

  return {
    sent: false,
    configured: false,
    error: "Chưa cấu hình cổng gửi SMS thật trên máy chủ (ESMS_API_KEY / SPEEDSMS_ACCESS_TOKEN / TWILIO_ACCOUNT_SID / SMS_WEBHOOK_URL). Vui lòng thiết lập biến môi trường SMS trong Settings -> Secrets để gửi tin nhắn OTP đến số điện thoại thật."
  };
}

// Khởi tạo Gemini AI Client một lần duy nhất ở cấp module
const configuredGeminiKey = (process.env.GEMINI_API_KEY || process.env.API_KEY || "").trim();
const aiClient = configuredGeminiKey
  ? new GoogleGenAI({
      apiKey: configuredGeminiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    })
  : null;

function getActiveAiClient(): GoogleGenAI | null {
  if (aiClient) return aiClient;
  const runtimeApiKey = (process.env.GEMINI_API_KEY || process.env.API_KEY || "").trim();
  if (!runtimeApiKey) return null;
  return new GoogleGenAI({
    apiKey: runtimeApiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });
}

// Đảm bảo các thư mục tồn tại
const dataDir = path.join(process.cwd(), "data");
const uploadsDir = path.join(process.cwd(), "public", "uploads");

// Helper to ensure directories exist (only locally)
if (process.env.NODE_ENV !== "production") {
  [dataDir, path.join(process.cwd(), "public"), uploadsDir].forEach(dir => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  });
}

// Khởi tạo Firebase Admin SDK (Application Default Credentials, dùng Cloud Firestore hiện tại)
let cachedAdminDb: Firestore | null = null;
let firebaseAdminInitError: string | null = null;

function getAdminFirestore(): Firestore | null {
  if (cachedAdminDb) return cachedAdminDb;
  try {
    const configPath = path.join(process.cwd(), "firebase-applet-config.json");
    const rawCfg: any = fs.existsSync(configPath) ? JSON.parse(fs.readFileSync(configPath, "utf8")) : {};

    // Trên Vercel không có sẵn quyền Google Cloud như AI Studio -> cần khóa Service Account
    const serviceAccountRaw = (process.env.FIREBASE_SERVICE_ACCOUNT || "").trim();
    let serviceAccount: any = null;
    if (serviceAccountRaw) {
      const jsonText = serviceAccountRaw.startsWith("{")
        ? serviceAccountRaw
        : Buffer.from(serviceAccountRaw, "base64").toString("utf8");
      serviceAccount = JSON.parse(jsonText);
      if (typeof serviceAccount.private_key === "string") {
        serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, "\n");
      }
    }

    const projectId = String(
      process.env.FIREBASE_PROJECT_ID || serviceAccount?.project_id || rawCfg?.projectId || ""
    ).trim();
    const firestoreDatabaseId = String(
      process.env.FIRESTORE_DATABASE_ID || rawCfg?.firestoreDatabaseId || ""
    ).trim();

    if (!projectId || projectId === "remixed-project-id" || firestoreDatabaseId === "remixed-firestore-database-id") {
      firebaseAdminInitError = "Firebase chưa được cấu hình (đang dùng giá trị mẫu).";
      return null;
    }

    const adminApp: FirebaseAdminApp = getApps().length ? getApp() : initializeApp(serviceAccount ? { credential: cert(serviceAccount), projectId } : { projectId });
    cachedAdminDb =
      firestoreDatabaseId && firestoreDatabaseId !== "(default)"
        ? getFirestore(adminApp, firestoreDatabaseId)
        : getFirestore(adminApp);
    firebaseAdminInitError = null;
    return cachedAdminDb;
  } catch (err: any) {
    firebaseAdminInitError = err?.message || "Không thể khởi tạo Firebase Admin SDK";
    console.error("[FIREBASE ADMIN INIT ERROR]", firebaseAdminInitError);
    return null;
  }
}

function sanitizeFirestorePayload<T>(value: T): T {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => sanitizeFirestorePayload(item)) as unknown as T;
  }
  if (typeof value === "object" && !(value instanceof Date)) {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value as Record<string, any>)) {
      if (v !== undefined) {
        out[k] = sanitizeFirestorePayload(v);
      }
    }
    return out as T;
  }
  return value;
}

function timingSafeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifySepayWebhookRequest(req: any): {
  configured: boolean;
  valid: boolean;
  reason?: string;
} {
  const webhookSecret = (process.env.SEPAY_WEBHOOK_SECRET || "").trim();
  const expectedApiKey = (process.env.SEPAY_API_KEY || "").trim();

  if (!webhookSecret && !expectedApiKey) {
    return {
      configured: false,
      valid: false,
      reason: "Chưa cấu hình SEPAY_API_KEY (hoặc SEPAY_WEBHOOK_SECRET) trong biến môi trường máy chủ."
    };
  }

  // Cách 1 (khuyên dùng trên Vercel): SePay gửi header "Authorization: Apikey <API_KEY>"
  if (expectedApiKey) {
    const authHeader = String(req.headers?.["authorization"] || "").trim();
    const providedKey = authHeader.replace(/^(Apikey|Bearer)\s+/i, "").trim();
    if (providedKey && timingSafeEqualStrings(providedKey, expectedApiKey)) {
      return { configured: true, valid: true };
    }
    if (!webhookSecret) {
      return { configured: true, valid: false, reason: "Authorization API Key không hợp lệ hoặc bị thiếu." };
    }
  }

  // Cách 2: HMAC-SHA256 theo chuẩn SePay
  // X-SePay-Signature: sha256=<hex>, ký trên chuỗi "{X-SePay-Timestamp}.{raw_body}"
  const rawSigHeader = String(req.headers?.["x-sepay-signature"] || "").trim();
  const timestampHeader = String(req.headers?.["x-sepay-timestamp"] || "").trim();
  if (!rawSigHeader) {
    return { configured: true, valid: false, reason: "Thiếu header X-SePay-Signature." };
  }

  const rawBodyBuf: Buffer = Buffer.isBuffer(req.rawBody)
    ? req.rawBody
    : Buffer.from(JSON.stringify(req.body || {}), "utf8");
  const cleanedSig = rawSigHeader.replace(/^sha256=/i, "").trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(cleanedSig)) {
    return { configured: true, valid: false, reason: "Định dạng chữ ký HMAC không hợp lệ." };
  }
  const providedBuf = Buffer.from(cleanedSig, "hex");

  const candidates: Buffer[] = [];
  if (timestampHeader) {
    const ts = Number(timestampHeader);
    if (!Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > 300) {
      return { configured: true, valid: false, reason: "X-SePay-Timestamp không hợp lệ hoặc đã quá 5 phút." };
    }
    candidates.push(Buffer.concat([Buffer.from(`${timestampHeader}.`, "utf8"), rawBodyBuf]));
  }
  candidates.push(rawBodyBuf);

  for (const signed of candidates) {
    const expected = crypto.createHmac("sha256", webhookSecret).update(signed).digest();
    if (expected.length === providedBuf.length && crypto.timingSafeEqual(expected, providedBuf)) {
      return { configured: true, valid: true };
    }
  }

  return { configured: true, valid: false, reason: "Chữ ký HMAC-SHA256 không khớp." };
}

function extractSepayOrderCode(payload: any): string | null {
  const candidates = [payload?.code, payload?.content, payload?.description]
    .filter((v) => typeof v === "string" && v.trim())
    .map((v) => String(v));

  for (const text of candidates) {
    const match = text.match(/\bHNCB[-\s]?(\d{6})\b/i);
    if (match?.[1]) {
      return `HNCB-${match[1]}`;
    }
  }
  return null;
}

function buildSepayTransactionKey(payload: any): string {
  const rawId = payload?.id !== undefined && payload?.id !== null ? String(payload.id).trim() : "";
  if (rawId) {
    return `id_${rawId.replace(/[^a-zA-Z0-9_-]/g, "_")}`;
  }
  const refCode = typeof payload?.referenceCode === "string" ? payload.referenceCode.trim() : "";
  if (refCode) {
    return `ref_${refCode.replace(/[^a-zA-Z0-9_-]/g, "_")}`;
  }
  const fallbackHash = crypto
    .createHash("sha256")
    .update(
      `${String(payload?.gateway || "")}|${String(payload?.transactionDate || "")}|${String(
        payload?.transferAmount || ""
      )}|${String(payload?.content || "")}`
    )
    .digest("hex")
    .slice(0, 32);
  return `hash_${fallbackHash}`;
}

// API: Health check endpoint
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", timestamp: Date.now() });
});

// API: Non-sensitive SePay integration readiness status
app.get("/api/sepay/status", (_req, res) => {
  const db = getAdminFirestore();
  res.json({
    endpoint: "/api/sepay/webhook",
    hmacConfigured: Boolean((process.env.SEPAY_WEBHOOK_SECRET || "").trim()),
    apiKeyConfigured: Boolean((process.env.SEPAY_API_KEY || "").trim()),
    firestoreReady: Boolean(db),
    databaseType: "cloud_firestore"
  });
});

// API: SePay Bank Transaction Webhook (HMAC-SHA256 + Idempotency + Order/Amount Verification)
app.post("/api/sepay/webhook", async (req: any, res) => {
  const sigCheck = verifySepayWebhookRequest(req);
  if (!sigCheck.configured) {
    return res.status(503).json({
      success: false,
      error: sigCheck.reason
    });
  }
  if (!sigCheck.valid) {
    return res.status(401).json({
      success: false,
      error: sigCheck.reason || "Xác thực Webhook thất bại."
    });
  }

  const adminDb = getAdminFirestore();
  if (!adminDb) {
    return res.status(503).json({
      success: false,
      error: firebaseAdminInitError || "Cloud Firestore Admin SDK chưa sẵn sàng."
    });
  }

  const payload = req.body && typeof req.body === "object" ? req.body : {};
  const transferType = String(payload.transferType || "").trim().toLowerCase();
  if (transferType !== "in") {
    return res.status(200).json({
      success: true,
      ignored: true,
      reason: "Bỏ qua giao dịch không phải tiền vào (transferType != 'in')."
    });
  }

  const transferAmount = Number(payload.transferAmount);
  if (!Number.isFinite(transferAmount) || transferAmount <= 0) {
    return res.status(400).json({
      success: false,
      error: "Số tiền giao dịch (transferAmount) không hợp lệ."
    });
  }

  const normalizedOrderCode = extractSepayOrderCode(payload);
  if (!normalizedOrderCode) {
    return res.status(200).json({
      success: true,
      ignored: true,
      reason: "Không tìm thấy mã đơn hàng định dạng HNCB-XXXXXX trong nội dung chuyển khoản."
    });
  }

  const txKey = buildSepayTransactionKey(payload);
  const nowIso = new Date().toISOString();

  try {
    // Tìm giao dịch chờ thanh toán hoặc đơn hàng hiện có theo mã đơn hàng chuẩn hóa
    let pendingQuerySnap = await adminDb
      .collection("pending_payments")
      .where("paymentCode", "==", normalizedOrderCode)
      .limit(1)
      .get();

    if (pendingQuerySnap.empty) {
      pendingQuerySnap = await adminDb
        .collection("pending_payments")
        .where("orderCode", "==", normalizedOrderCode)
        .limit(1)
        .get();
    }

    const orderQuerySnap = await adminDb
      .collection("orders")
      .where("orderCode", "==", normalizedOrderCode)
      .limit(1)
      .get();

    const pendingDocSnap = pendingQuerySnap.empty ? null : pendingQuerySnap.docs[0];
    const orderDocSnap = orderQuerySnap.empty ? null : orderQuerySnap.docs[0];

    if (!pendingDocSnap && !orderDocSnap) {
      return res.status(200).json({
        success: true,
        matched: false,
        orderCode: normalizedOrderCode,
        reason: "Không tìm thấy đơn hàng hoặc giao dịch chờ thanh toán tương ứng."
      });
    }

    const txRecordRef = adminDb.collection("sepay_transactions").doc(txKey);

    const txResult = await adminDb.runTransaction(async (tx) => {
      // 1. ALL READS FIRST (Firestore transaction requirement)
      const existingTxSnap = await tx.get(txRecordRef);
      if (existingTxSnap.exists) {
        return {
          outcome: "duplicate" as const,
          orderCode: normalizedOrderCode,
          orderId: existingTxSnap.data()?.orderId || null
        };
      }

      const freshPendingSnap = pendingDocSnap ? await tx.get(pendingDocSnap.ref) : null;
      const freshOrderSnap = orderDocSnap ? await tx.get(orderDocSnap.ref) : null;

      const pendingData: any = freshPendingSnap?.exists ? freshPendingSnap.data() : null;
      const existingOrderData: any = freshOrderSnap?.exists ? freshOrderSnap.data() : null;

      // Đọc trước user & vouchers nếu cần tạo đơn từ pending_payments
      const userId = pendingData?.userId ? String(pendingData.userId) : "";
      const coinsUsed = Math.max(0, Math.floor(Number(pendingData?.coinsUsed) || 0));
      const userRef =
        pendingData && userId && userId !== "guest" && coinsUsed > 0
          ? adminDb.collection("users").doc(userId)
          : null;
      const userSnap = userRef ? await tx.get(userRef) : null;

      const voucherIds = Array.from(
        new Set(
          [pendingData?.voucherId, pendingData?.shippingVoucherId]
            .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
        )
      );
      const voucherRefs = voucherIds.map((vid) => adminDb.collection("vouchers").doc(vid));
      const voucherSnaps = await Promise.all(voucherRefs.map((vRef) => tx.get(vRef)));

      // 2. Kiểm tra trạng thái thanh toán & số tiền
      if (pendingData && pendingData.paymentStatus === "paid" && pendingData.orderCreated && pendingData.orderId) {
        tx.set(
          txRecordRef,
          sanitizeFirestorePayload({
            txKey,
            status: "already_paid",
            orderCode: normalizedOrderCode,
            orderId: pendingData.orderId,
            transferAmount,
            gateway: payload.gateway || "",
            referenceCode: payload.referenceCode || "",
            sepayId: payload.id ?? null,
            processedAt: nowIso
          })
        );
        return {
          outcome: "already_paid" as const,
          orderCode: normalizedOrderCode,
          orderId: pendingData.orderId
        };
      }

      if (!pendingData && existingOrderData && existingOrderData.paymentStatus === "paid") {
        tx.set(
          txRecordRef,
          sanitizeFirestorePayload({
            txKey,
            status: "already_paid",
            orderCode: normalizedOrderCode,
            orderId: freshOrderSnap!.id,
            transferAmount,
            gateway: payload.gateway || "",
            referenceCode: payload.referenceCode || "",
            sepayId: payload.id ?? null,
            processedAt: nowIso
          })
        );
        return {
          outcome: "already_paid" as const,
          orderCode: normalizedOrderCode,
          orderId: freshOrderSnap!.id
        };
      }

      const sourceData = pendingData || existingOrderData;
      const expectedAmount = Math.max(0, Math.round(Number(sourceData?.total) || 0));

      if (transferAmount < expectedAmount) {
        tx.set(
          txRecordRef,
          sanitizeFirestorePayload({
            txKey,
            status: "amount_mismatch",
            orderCode: normalizedOrderCode,
            expectedAmount,
            transferAmount,
            gateway: payload.gateway || "",
            referenceCode: payload.referenceCode || "",
            sepayId: payload.id ?? null,
            processedAt: nowIso
          })
        );
        return {
          outcome: "amount_mismatch" as const,
          orderCode: normalizedOrderCode,
          expectedAmount,
          transferAmount
        };
      }

      // 3. WRITES: Chuyển đơn hàng sang trạng thái "Chờ lấy hàng" và đánh dấu đã thanh toán
      const sepayMeta = {
        paymentStatus: "paid",
        paidAt: nowIso,
        paymentVerifiedBy: "sepay_webhook",
        paymentVerificationType: "sepay_webhook",
        sepayTransactionId: payload.id !== undefined && payload.id !== null ? String(payload.id) : txKey,
        sepayReferenceCode: typeof payload.referenceCode === "string" ? payload.referenceCode : "",
        sepayGateway: typeof payload.gateway === "string" ? payload.gateway : "",
        sepayTransferAmount: transferAmount,
        sepayTransactionDate: typeof payload.transactionDate === "string" ? payload.transactionDate : nowIso,
        updatedAt: nowIso
      };

      let finalOrderId = freshOrderSnap?.id || "";

      if (pendingData && freshPendingSnap) {
        if (!finalOrderId) {
          const newOrderRef = adminDb.collection("orders").doc();
          finalOrderId = newOrderRef.id;

          const {
            isPendingPayment: _ignoredIsPending,
            orderCreated: _ignoredOrderCreated,
            paymentCode: _ignoredPaymentCode,
            ...restPending
          } = pendingData;

          const newOrderPayload = sanitizeFirestorePayload({
            ...restPending,
            orderCode: pendingData.orderCode || normalizedOrderCode,
            status: "Chờ lấy hàng",
            ...sepayMeta,
            createdAt: pendingData.createdAt || nowIso
          });

          tx.set(newOrderRef, newOrderPayload);

          // Trừ xu đã dùng & tăng lượt dùng voucher khi đơn chính thức được tạo
          if (userRef && userSnap?.exists && coinsUsed > 0) {
            const currentCoins = Math.max(0, Math.floor(Number(userSnap.data()?.coins) || 0));
            tx.update(userRef, {
              coins: Math.max(0, currentCoins - coinsUsed),
              updatedAt: nowIso
            });
          }

          voucherSnaps.forEach((vSnap, idx) => {
            if (vSnap.exists) {
              const currentUsed = Number(vSnap.data()?.usedCount) || 0;
              tx.update(voucherRefs[idx], {
                usedCount: currentUsed + 1
              });
            }
          });
        }

        tx.update(
          freshPendingSnap.ref,
          sanitizeFirestorePayload({
            ...sepayMeta,
            orderCreated: true,
            orderId: finalOrderId,
            status: "Chờ lấy hàng"
          })
        );
      } else if (freshOrderSnap && existingOrderData) {
        finalOrderId = freshOrderSnap.id;
        const nextStatus =
          !existingOrderData.status || existingOrderData.status === "Chờ xác nhận"
            ? "Chờ lấy hàng"
            : existingOrderData.status;

        tx.update(
          freshOrderSnap.ref,
          sanitizeFirestorePayload({
            ...sepayMeta,
            status: nextStatus
          })
        );
      }

      tx.set(
        txRecordRef,
        sanitizeFirestorePayload({
          txKey,
          status: "approved",
          orderCode: normalizedOrderCode,
          orderId: finalOrderId,
          pendingPaymentId: freshPendingSnap?.id || null,
          expectedAmount,
          transferAmount,
          gateway: payload.gateway || "",
          referenceCode: payload.referenceCode || "",
          sepayId: payload.id ?? null,
          transactionDate: payload.transactionDate || nowIso,
          processedAt: nowIso
        })
      );

      return {
        outcome: "approved" as const,
        orderCode: normalizedOrderCode,
        orderId: finalOrderId,
        expectedAmount,
        transferAmount
      };
    });

    if (txResult.outcome === "duplicate" || txResult.outcome === "already_paid") {
      return res.status(200).json({
        success: true,
        duplicate: true,
        orderCode: txResult.orderCode,
        orderId: txResult.orderId
      });
    }

    if (txResult.outcome === "amount_mismatch") {
      return res.status(200).json({
        success: false,
        matched: true,
        approved: false,
        reason: "Số tiền chuyển khoản nhỏ hơn tổng giá trị đơn hàng.",
        orderCode: txResult.orderCode,
        expectedAmount: txResult.expectedAmount,
        transferAmount: txResult.transferAmount
      });
    }

    return res.status(200).json({
      success: true,
      matched: true,
      approved: true,
      orderCode: txResult.orderCode,
      orderId: txResult.orderId,
      newStatus: "Chờ lấy hàng"
    });
  } catch (err: any) {
    const errCode = err?.code;
    if (errCode === 7 || String(err?.message || "").includes("PERMISSION_DENIED")) {
      console.error("[SEPAY WEBHOOK FIRESTORE PERMISSION_DENIED] Service account lacks Cloud Firestore IAM permission (roles/datastore.user).");
      return res.status(500).json({
        success: false,
        error: "Máy chủ chưa có quyền truy cập Cloud Firestore (cần cấp role roles/datastore.user trên Google Cloud IAM)."
      });
    }
    console.error("[SEPAY WEBHOOK ERROR]", err?.message || err);
    return res.status(500).json({
      success: false,
      error: "Lỗi máy chủ khi xử lý Webhook SePay."
    });
  }
});

// API: Send Real/Simulated 6-digit SMS OTP for Registration, Password Change & Staff Creation
app.post("/api/otp/send-sms", async (req, res) => {
  const { phone, purpose } = req.body || {};
  const normalized = normalizeVnPhone(phone);
  if (!normalized) {
    return res.status(400).json({
      success: false,
      error: "Số điện thoại không hợp lệ (cần 9 - 11 chữ số)."
    });
  }

  const validPurpose = parseOtpPurpose(purpose);
  const storeKey = `${validPurpose}:${normalized.local}`;
  const now = Date.now();

  // Dọn các bản ghi hết hạn
  for (const [k, rec] of smsOtpStore.entries()) {
    if (rec.expiresAt < now) smsOtpStore.delete(k);
  }

  const existing = smsOtpStore.get(storeKey);
  if (existing && now - existing.lastSentAt < OTP_RESEND_COOLDOWN_MS) {
    const waitSeconds = Math.ceil((OTP_RESEND_COOLDOWN_MS - (now - existing.lastSentAt)) / 1000);
    return res.status(429).json({
      success: false,
      retryAfterSeconds: waitSeconds,
      error: `Vui lòng đợi ${waitSeconds} giây trước khi gửi lại mã OTP.`
    });
  }

  const otpCode = crypto.randomInt(100000, 1000000).toString();
  const smsMessage = `[ShopSinhVien] Ma xac thuc OTP cua ban la: ${otpCode}. Ma co hieu luc trong 5 phut. Vui long khong chia se ma nay voi bat ky ai.`;

  const dispatchResult = await dispatchRealSms(
    normalized.local,
    normalized.e164,
    smsMessage,
    validPurpose
  );

  if (!dispatchResult.sent && dispatchResult.configured) {
    return res.status(502).json({
      success: false,
      smsConfigured: true,
      error: dispatchResult.error || "Không thể gửi tin nhắn SMS OTP. Vui lòng thử lại sau!"
    });
  }

  const isSimulated = !dispatchResult.sent && !dispatchResult.configured;

  smsOtpStore.set(storeKey, {
    codeHash: hashSmsOtp(validPurpose, normalized.local, otpCode),
    phone: normalized.local,
    purpose: validPurpose,
    expiresAt: now + OTP_TTL_MS,
    lastSentAt: now,
    attempts: 0
  });

  return res.json({
    success: true,
    simulated: isSimulated,
    phone: normalized.local,
    expiresInSeconds: 300,
    resendAfterSeconds: 60,
    provider: isSimulated ? "simulator" : dispatchResult.provider,
    ...(isSimulated
      ? {
          simulatedSms: {
            code: otpCode,
            message: smsMessage
          }
        }
      : {})
  });
});

// API: Verify 6-digit SMS OTP
app.post("/api/otp/verify-sms", (req, res) => {
  const { phone, code, purpose } = req.body || {};
  const normalized = normalizeVnPhone(phone);
  if (!normalized) {
    return res.status(400).json({
      success: false,
      error: "Số điện thoại không hợp lệ."
    });
  }

  const cleanCode = typeof code === "string" ? code.trim().replace(/\D/g, "") : "";
  if (cleanCode.length !== 6) {
    return res.status(400).json({
      success: false,
      error: "Vui lòng nhập đầy đủ mã xác thực OTP gồm 6 chữ số."
    });
  }

  const validPurpose = parseOtpPurpose(purpose);
  const storeKey = `${validPurpose}:${normalized.local}`;
  const record = smsOtpStore.get(storeKey);
  const now = Date.now();

  if (!record) {
    return res.status(400).json({
      success: false,
      error: "Chưa có mã OTP hợp lệ cho số điện thoại này. Vui lòng bấm gửi mã OTP!"
    });
  }

  if (now > record.expiresAt) {
    smsOtpStore.delete(storeKey);
    return res.status(400).json({
      success: false,
      error: "Mã xác thực OTP đã hết hiệu lực (quá 5 phút)! Vui lòng bấm gửi lại mã OTP mới."
    });
  }

  const expectedBuf = Buffer.from(record.codeHash, "hex");
  const actualBuf = Buffer.from(hashSmsOtp(validPurpose, normalized.local, cleanCode), "hex");
  const isMatch = expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf);

  if (!isMatch) {
    record.attempts += 1;
    if (record.attempts >= OTP_MAX_ATTEMPTS) {
      smsOtpStore.delete(storeKey);
      return res.status(400).json({
        success: false,
        error: "Bạn đã nhập sai mã OTP quá 5 lần. Vui lòng yêu cầu gửi lại mã OTP mới!"
      });
    }
    return res.status(400).json({
      success: false,
      error: "Mã xác thực OTP không chính xác! Vui lòng kiểm tra lại tin nhắn SMS."
    });
  }

  smsOtpStore.delete(storeKey);
  const verificationToken = createOtpVerificationToken(validPurpose, normalized.local);
  return res.json({
    success: true,
    verified: true,
    phone: normalized.local,
    verificationToken
  });
});

// API: Send 6-digit Gmail OTP for Staff Creation / Registration
app.post("/api/otp/send-email", async (req, res) => {
  const { email, purpose } = req.body || {};
  const cleanEmail = normalizeEmailAddress(email);
  if (!cleanEmail) {
    return res.status(400).json({
      success: false,
      error: "Địa chỉ Gmail không hợp lệ. Vui lòng kiểm tra lại!"
    });
  }

  const validPurpose = parseOtpPurpose(purpose);
  const storeKey = `${validPurpose}:${cleanEmail}`;
  const now = Date.now();

  for (const [k, rec] of emailOtpStore.entries()) {
    if (rec.expiresAt < now) emailOtpStore.delete(k);
  }

  const existing = emailOtpStore.get(storeKey);
  if (existing && now - existing.lastSentAt < OTP_RESEND_COOLDOWN_MS) {
    const waitSeconds = Math.ceil((OTP_RESEND_COOLDOWN_MS - (now - existing.lastSentAt)) / 1000);
    return res.status(429).json({
      success: false,
      retryAfterSeconds: waitSeconds,
      error: `Vui lòng đợi ${waitSeconds} giây trước khi gửi lại mã OTP.`
    });
  }

  const otpCode = crypto.randomInt(100000, 1000000).toString();
  const subject = "[ShopSinhVien] Mã xác thực OTP tài khoản";
  const textMessage = `[ShopSinhVien] Ma xac thuc OTP cua ban la: ${otpCode}. Ma co hieu luc trong 5 phut. Vui long khong chia se ma nay voi bat ky ai.`;
  const htmlMessage = `<p>Xin chào,</p><p>Mã xác thực OTP của bạn tại <strong>Shop Sinh Viên</strong> là: <strong style="font-size:20px;letter-spacing:4px;">${otpCode}</strong></p><p>Mã có hiệu lực trong 5 phút. Vui lòng không chia sẻ mã này với bất kỳ ai.</p>`;

  const dispatchResult = await dispatchRealEmail(
    cleanEmail,
    subject,
    textMessage,
    htmlMessage,
    validPurpose
  );

  if (!dispatchResult.configured) {
    return res.status(503).json({
      success: false,
      emailConfigured: false,
      error: "Hệ thống chưa cấu hình gửi email trực tiếp (GMAIL_USER / GMAIL_APP_PASSWORD hoặc SMTP / RESEND_API_KEY). Không giả lập OTP cho Gmail!"
    });
  }

  if (!dispatchResult.sent) {
    return res.status(502).json({
      success: false,
      emailConfigured: true,
      error: dispatchResult.error || "Không thể gửi email OTP đến Gmail. Vui lòng thử lại sau!"
    });
  }

  emailOtpStore.set(storeKey, {
    codeHash: hashEmailOtp(validPurpose, cleanEmail, otpCode),
    email: cleanEmail,
    purpose: validPurpose,
    expiresAt: now + OTP_TTL_MS,
    lastSentAt: now,
    attempts: 0
  });

  return res.json({
    success: true,
    simulated: false,
    email: cleanEmail,
    expiresInSeconds: 300,
    resendAfterSeconds: 60,
    provider: dispatchResult.provider
  });
});

// API: Verify 6-digit Gmail OTP
app.post("/api/otp/verify-email", (req, res) => {
  const { email, code, purpose } = req.body || {};
  const cleanEmail = normalizeEmailAddress(email);
  if (!cleanEmail) {
    return res.status(400).json({
      success: false,
      error: "Địa chỉ Gmail không hợp lệ."
    });
  }

  const cleanCode = typeof code === "string" ? code.trim().replace(/\D/g, "") : "";
  if (cleanCode.length !== 6) {
    return res.status(400).json({
      success: false,
      error: "Vui lòng nhập đầy đủ mã xác thực OTP gồm 6 chữ số."
    });
  }

  const validPurpose = parseOtpPurpose(purpose);
  const storeKey = `${validPurpose}:${cleanEmail}`;
  const record = emailOtpStore.get(storeKey);
  const now = Date.now();

  if (!record) {
    return res.status(400).json({
      success: false,
      error: "Chưa có mã OTP hợp lệ cho Gmail này. Vui lòng bấm gửi mã OTP!"
    });
  }

  if (now > record.expiresAt) {
    emailOtpStore.delete(storeKey);
    return res.status(400).json({
      success: false,
      error: "Mã xác thực OTP đã hết hiệu lực (quá 5 phút)! Vui lòng bấm gửi lại mã OTP mới."
    });
  }

  const expectedBuf = Buffer.from(record.codeHash, "hex");
  const actualBuf = Buffer.from(hashEmailOtp(validPurpose, cleanEmail, cleanCode), "hex");
  const isMatch = expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf);

  if (!isMatch) {
    record.attempts += 1;
    if (record.attempts >= OTP_MAX_ATTEMPTS) {
      emailOtpStore.delete(storeKey);
      return res.status(400).json({
        success: false,
        error: "Bạn đã nhập sai mã OTP quá 5 lần. Vui lòng yêu cầu gửi lại mã OTP mới!"
      });
    }
    return res.status(400).json({
      success: false,
      error: "Mã xác thực OTP không chính xác! Vui lòng kiểm tra lại Gmail."
    });
  }

  emailOtpStore.delete(storeKey);
  const verificationToken = createEmailOtpVerificationToken(validPurpose, cleanEmail);
  return res.json({
    success: true,
    verified: true,
    email: cleanEmail,
    verificationToken
  });
});

// API: Send 6-digit OTP directly to Staff Gmail (NO simulation)
app.post("/api/staff/send-otp", async (req, res) => {
  const { email, name, otpCode, role } = req.body || {};
  const cleanEmail = normalizeEmailAddress(email);
  if (!cleanEmail) {
    return res.status(400).json({
      success: false,
      error: "Địa chỉ Gmail nhân viên không hợp lệ."
    });
  }
  const cleanCode = typeof otpCode === "string" ? otpCode.trim().replace(/\D/g, "") : "";
  if (cleanCode.length !== 6) {
    return res.status(400).json({
      success: false,
      error: "Mã OTP kích hoạt phải gồm 6 chữ số."
    });
  }

  const displayName = typeof name === "string" && name.trim() ? name.trim().slice(0, 120) : "Nhân viên";
  const displayRole = typeof role === "string" && role.trim() ? role.trim().slice(0, 80) : "Nhân viên";
  const subject = "[ShopSinhVien] Mã OTP kích hoạt tài khoản Kênh bán hàng";
  const textMessage = `[ShopSinhVien] Xin chào ${displayName}, mã OTP kích hoạt tài khoản (${displayRole}) của bạn là: ${cleanCode}. Mã có hiệu lực trong 5 phút.`;
  const htmlMessage = `<p>Xin chào <strong>${escapeHtmlBasic(displayName)}</strong>,</p><p>Mã OTP kích hoạt tài khoản Kênh bán hàng (<strong>${escapeHtmlBasic(displayRole)}</strong>) của bạn tại <strong>Shop Sinh Viên</strong> là:</p><p style="font-size:24px;font-weight:bold;letter-spacing:4px;color:#009688;">${cleanCode}</p><p>Mã có hiệu lực trong 5 phút. Vui lòng không chia sẻ mã này với bất kỳ ai.</p>`;

  const dispatchResult = await dispatchRealEmail(
    cleanEmail,
    subject,
    textMessage,
    htmlMessage,
    "staff_register"
  );

  if (!dispatchResult.configured) {
    return res.status(503).json({
      success: false,
      emailConfigured: false,
      error: "Hệ thống chưa cấu hình gửi email trực tiếp (GMAIL_USER / GMAIL_APP_PASSWORD hoặc SMTP / RESEND_API_KEY) để gửi OTP đến Gmail nhân viên."
    });
  }

  if (!dispatchResult.sent) {
    return res.status(502).json({
      success: false,
      emailConfigured: true,
      error: dispatchResult.error || "Không thể gửi mã OTP đến Gmail nhân viên. Vui lòng thử lại sau!"
    });
  }

  return res.json({
    success: true,
    simulated: false,
    message: `Đã gửi mã OTP kích hoạt trực tiếp đến Gmail ${cleanEmail}`,
    provider: dispatchResult.provider,
    expiresInSeconds: 300,
    timestamp: Date.now()
  });
});

function escapeHtmlBasic(str: string): string {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// API: Send approved staff password reset link directly to verified Gmail (NO simulation)
app.post("/api/staff/send-reset-link-email", async (req, res) => {
  const { email, staffName, resetUrl } = req.body || {};
  const cleanEmail = normalizeEmailAddress(email);
  if (!cleanEmail) {
    return res.status(400).json({
      success: false,
      error: "Địa chỉ Gmail nhân viên không hợp lệ."
    });
  }
  const safeResetUrl = typeof resetUrl === "string" && /^https?:\/\//i.test(resetUrl.trim())
    ? resetUrl.trim()
    : "";
  if (!safeResetUrl) {
    return res.status(400).json({
      success: false,
      error: "Liên kết đặt lại mật khẩu không hợp lệ."
    });
  }

  const displayName = typeof staffName === "string" && staffName.trim() ? staffName.trim().slice(0, 120) : "Nhân viên";
  const subject = "[ShopSinhVien] Liên kết đặt lại mật khẩu Kênh bán hàng (Đã được Admin phê duyệt)";
  const textMessage = `[ShopSinhVien] Xin chào ${displayName}, yêu cầu khôi phục mật khẩu Kênh bán hàng của bạn đã được Admin phê duyệt. Vui lòng truy cập liên kết sau để đặt lại mật khẩu (hiệu lực 30 phút): ${safeResetUrl}`;
  const htmlMessage = `<p>Xin chào <strong>${escapeHtmlBasic(displayName)}</strong>,</p><p>Yêu cầu khôi phục mật khẩu Kênh bán hàng của bạn đã được <strong>Admin phê duyệt</strong>.</p><p>Nhấn vào liên kết sau để tạo mật khẩu mới (có hiệu lực trong 30 phút):</p><p><a href="${escapeHtmlBasic(safeResetUrl)}" style="display:inline-block;padding:10px 18px;background:#00bfa5;color:#ffffff;font-weight:bold;border-radius:8px;text-decoration:none;">Đặt lại mật khẩu Kênh bán hàng</a></p><p style="font-size:12px;color:#666;">Nếu không bấm được nút, hãy mở liên kết: ${escapeHtmlBasic(safeResetUrl)}</p>`;

  const dispatchResult = await dispatchRealEmail(
    cleanEmail,
    subject,
    textMessage,
    htmlMessage,
    "forgot"
  );

  if (!dispatchResult.configured) {
    return res.status(503).json({
      success: false,
      emailConfigured: false,
      error: "Hệ thống chưa cấu hình gửi email trực tiếp (GMAIL_USER / GMAIL_APP_PASSWORD hoặc SMTP / RESEND_API_KEY) để gửi liên kết đến Gmail."
    });
  }

  if (!dispatchResult.sent) {
    return res.status(502).json({
      success: false,
      emailConfigured: true,
      error: dispatchResult.error || "Không thể gửi email liên kết đặt lại mật khẩu đến Gmail."
    });
  }

  return res.json({
    success: true,
    simulated: false,
    email: cleanEmail,
    provider: dispatchResult.provider
  });
});

// API: Send approved staff password reset link to verified Phone (real SMS gateway or simulator)
app.post("/api/staff/send-reset-link-sms", async (req, res) => {
  const { phone, staffName, resetUrl } = req.body || {};
  const normalized = normalizeVnPhone(phone);
  if (!normalized) {
    return res.status(400).json({
      success: false,
      error: "Số điện thoại nhân viên không hợp lệ."
    });
  }
  const safeResetUrl = typeof resetUrl === "string" && /^https?:\/\//i.test(resetUrl.trim())
    ? resetUrl.trim()
    : "";
  if (!safeResetUrl) {
    return res.status(400).json({
      success: false,
      error: "Liên kết đặt lại mật khẩu không hợp lệ."
    });
  }

  const displayName = typeof staffName === "string" && staffName.trim() ? staffName.trim().slice(0, 120) : "Nhan vien";
  const smsMessage = `[ShopSinhVien] Yeu cau khoi phuc mat khau cua ${displayName} da duoc Admin phe duyet. Mo lien ket de dat lai mat khau (hieu luc 30 phut): ${safeResetUrl}`;

  const dispatchResult = await dispatchRealSms(
    normalized.local,
    normalized.e164,
    smsMessage,
    "forgot"
  );

  const isSimulated = !dispatchResult.sent && !dispatchResult.configured;
  if (!dispatchResult.sent && dispatchResult.configured) {
    return res.status(502).json({
      success: false,
      error: dispatchResult.error || "Không thể gửi tin nhắn SMS liên kết đặt lại mật khẩu."
    });
  }

  return res.json({
    success: true,
    simulated: isSimulated,
    phone: normalized.local,
    provider: isSimulated ? "simulator" : dispatchResult.provider,
    ...(isSimulated
      ? {
          simulatedSms: {
            message: smsMessage,
            resetUrl: safeResetUrl
          }
        }
      : {})
  });
});

function getVietnamDateTimeContext() {
  const now = new Date();
  const timeZone = "Asia/Ho_Chi_Minh";
  const clock = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  }).format(now);
  const weekday = new Intl.DateTimeFormat("vi-VN", {
    timeZone,
    weekday: "long"
  }).format(now);
  const dateStr = new Intl.DateTimeFormat("vi-VN", {
    timeZone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  }).format(now);
  const hourMinute = clock.slice(0, 5);
  return {
    clock,
    hourMinute,
    weekday,
    dateStr,
    fullLabel: `${hourMinute} (${weekday}, ngày ${dateStr}, múi giờ Việt Nam GMT+7)`
  };
}

function buildPinkPantherPrompt(body: any) {
  const { message, history, productsSummary, storeContext } = body || {};
  const userQuery = (message || "").trim();
  const vnNow = getVietnamDateTimeContext();

  let compactProductsSummary =
    typeof productsSummary === "string" ? productsSummary.trim() : "";
  if (compactProductsSummary.length > 6800) {
    const sliced = compactProductsSummary.slice(0, 6800);
    const lastNewline = sliced.lastIndexOf("\n");
    compactProductsSummary = lastNewline > 1800 ? sliced.slice(0, lastNewline) : sliced;
  }

  const ctx = (storeContext && typeof storeContext === "object") ? storeContext : {};
  const storeAddress = ctx.address || "Trường Đại học Hải Phòng, quận Kiến An";
  const storePhone = ctx.phone || "039 6265 421";
  const storeEmail = ctx.email || "hotro@shopsinhvien.vn";
  const storeHours = ctx.hours || "08:00 - 22:00 (Thứ 2 - Chủ Nhật)";
  const shippingInfo = ctx.shippingInfo || "Giao hàng Tiêu chuẩn, Hỏa tốc và Tiết kiệm.";
  const returnPolicy = ctx.returnPolicy || "Đổi trả miễn phí trong 7 ngày nếu lỗi NSX, hư hỏng vận chuyển hoặc sai mẫu.";
  const bankInfo = ctx.bankName ? `Chuyển khoản (${ctx.bankName} - VietQR)` : "Chuyển khoản (VietQR)";
  const categoriesList = typeof ctx.categoriesList === "string" && ctx.categoriesList ? ctx.categoriesList : "";
  const vouchersInfo = typeof ctx.vouchersInfo === "string" && ctx.vouchersInfo ? ctx.vouchersInfo : "Shop có các chương trình mã giảm giá, ưu đãi freeship và tích xu thành viên (khách xem trực tiếp tại Kho Voucher hoặc bước thanh toán).";
  const cartInfo = typeof ctx.cartInfo === "string" && ctx.cartInfo ? ctx.cartInfo : "Trống.";
  const userInfo = typeof ctx.userInfo === "string" && ctx.userInfo ? ctx.userInfo : "Khách chưa đăng nhập.";
  const ordersInfo = typeof ctx.ordersInfo === "string" && ctx.ordersInfo ? ctx.ordersInfo : "Chưa có.";
  const viewingProductInfo = typeof ctx.viewingProduct === "string" && ctx.viewingProduct ? ctx.viewingProduct : "";
  const budgetHint = typeof ctx.budgetHint === "string" && ctx.budgetHint ? ctx.budgetHint : "";

  const systemInstruction = `Bạn là Pink Panther — trợ lý mua sắm AI thông minh, thân thiện của "Shop Sinh Viên" (văn phòng phẩm, đồ dùng học tập & quà tặng pastel).

THỜI GIAN HIỆN TẠI (Múi giờ Việt Nam - Asia/Ho_Chi_Minh, GMT+7):
- Bây giờ là: ${vnNow.fullLabel} (đồng hồ: ${vnNow.clock} GMT+7).

CỬA HÀNG & KHÁCH HÀNG:
- Địa chỉ: ${storeAddress} | Hotline/Zalo: ${storePhone} | Email: ${storeEmail} | Giờ mở cửa: ${storeHours}
- Giao hàng: ${shippingInfo} | Đổi trả: ${returnPolicy}
- Thanh toán: COD, ${bankInfo}, VNPAY, MoMo, ZaloPay. Tích xu thưởng từ đơn hoàn tất.${categoriesList ? `\n- Danh mục shop: ${categoriesList}` : ""}
- Mã ưu đãi: ${vouchersInfo}
- Khách: ${userInfo}
- Giỏ hàng: ${cartInfo}
- Đơn hàng: ${ordersInfo}${viewingProductInfo ? `\n- Khách đang xem: ${viewingProductInfo}` : ""}${budgetHint ? `\n- Gợi ý lọc ngân sách: ${budgetHint}` : ""}

QUY TẮC TƯ VẤN:
1. Hiểu mạch hội thoại & tiếng Việt viết tắt/không dấu ("but", "viet", "vo", "freeship", "bnh", "ko"). Xác định chính xác đối tượng cho câu hỏi nối tiếp ("cái đầu", "cái thứ 2", "rẻ hơn", "còn mẫu khác?", "đủ freeship chưa").
2. Chỉ tư vấn tên, giá, phân loại, tồn kho có trong DANH SÁCH SẢN PHẨM; tuyệt đối KHÔNG bịa sản phẩm/giá. Ưu tiên sản phẩm **Còn hàng** (trừ khi khách hỏi đích danh món hết hàng thì báo rõ đang hết và gợi ý món thay thế).
3. Khi phối combo theo ngân sách, cộng chính xác giá từng món sao cho tổng <= ngân sách và ghi rõ tổng tiền. Về mã giảm giá/ưu đãi, CHỈ giới thiệu đại khái (nhắc khách có thể xem các mã giảm giá hoặc ưu đãi freeship, dùng xu tại Kho Voucher / bước thanh toán), TUYỆT ĐỐI KHÔNG liệt kê chi tiết hay đọc hết toàn bộ mã code giảm giá hiện có ở shop.
4. Trả lời thẳng trọng tâm, tự nhiên, súc tích (60–140 từ), dùng **in đậm** tên sản phẩm/giá/tổng tiền và gạch đầu dòng \`•\`. TUYỆT ĐỐI không in mã \`[ID]\` trong lời tư vấn. Xưng "mình"/"Pink Panther", gọi "bạn", dùng 1–2 emoji vừa phải (🐾, ✨).
5. Khi trả lời câu hỏi liên quan đến ngày, thứ, giờ hiện tại hoặc hỏi shop hiện có đang mở cửa hay không, LUÔN sử dụng chính xác mốc thời gian Việt Nam (GMT+7 / Asia/Ho_Chi_Minh) ở trên để đối chiếu với giờ mở cửa (${storeHours}).

${compactProductsSummary ? `DANH SÁCH SẢN PHẨM ([ID] Tên | Giá | Tồn | Danh mục | Chi tiết):\n${compactProductsSummary}` : ""}`;

  // Chuẩn hóa lịch sử hội thoại: Gemini yêu cầu lượt đầu tiên phải là 'user' và luân phiên user/model hợp lệ
  const contents: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }> = [];
  if (Array.isArray(history) && history.length > 0) {
    const cleaned = history
      .slice(-8)
      .map((h: any) => ({
        role: (h?.role === "assistant" || h?.role === "model" ? "model" : "user") as "user" | "model",
        text: typeof h?.content === "string" ? h.content.trim().slice(0, 650) : ""
      }))
      .filter(h => h.text.length > 0);

    const firstUserIdx = cleaned.findIndex(h => h.role === "user");
    const validTurns = firstUserIdx >= 0 ? cleaned.slice(firstUserIdx) : [];

    for (const turn of validTurns) {
      const last = contents[contents.length - 1];
      if (last && last.role === turn.role) {
        last.parts[0].text += `\n${turn.text}`;
      } else {
        contents.push({ role: turn.role, parts: [{ text: turn.text }] });
      }
    }
  }

  const lastTurn = contents[contents.length - 1];
  if (lastTurn && lastTurn.role === "user") {
    lastTurn.parts[0].text += `\n${userQuery}`;
  } else {
    contents.push({ role: "user", parts: [{ text: userQuery }] });
  }

  return { userQuery, systemInstruction, contents };
}

function isDailyQuotaExhaustedError(err: any): boolean {
  const msg = String(err?.message || "").toLowerCase();
  const status = Number(err?.status || err?.code || 0);
  return (
    (status === 429 || msg.includes("resource_exhausted") || msg.includes("429")) &&
    (msg.includes("perday") || msg.includes("exceeded your current quota") || msg.includes("billing details"))
  );
}

function mapGeminiError(err: any): { status: number; error: string } {
  const msg = String(err?.message || "");
  const lower = msg.toLowerCase();
  if (lower.includes("timeout")) {
    return { status: 504, error: "Trợ lý AI phản hồi hơi lâu do mạng/máy chủ bận. Bạn thử gửi lại câu hỏi nhé!" };
  }
  const status =
    Number(err?.status || err?.code) ||
    (msg.includes("503") || lower.includes("unavailable") || lower.includes("high demand")
      ? 503
      : msg.includes("429") || lower.includes("resource_exhausted")
        ? 429
        : 502);
  if (isDailyQuotaExhaustedError(err)) {
    return {
      status: 429,
      error: "API Key Gemini miễn phí đã hết lượt dùng trong ngày. Bạn có thể chọn hoặc nâng cấp khóa API trong mục Settings > Secrets để tiếp tục nhé!"
    };
  }
  if (status === 503) {
    return { status: 503, error: "Máy chủ Gemini đang tạm quá tải do lượng truy cập cao. Bạn chờ vài giây rồi thử lại nhé!" };
  }
  if (status === 429) {
    return { status: 429, error: "Trợ lý AI đang nhận nhiều yêu cầu cùng lúc, bạn chờ vài giây rồi thử lại nha!" };
  }
  if (status === 401 || status === 403 || lower.includes("permission_denied")) {
    return { status: status === 401 ? 401 : 403, error: "API Key Gemini hiện không hợp lệ hoặc chưa đủ quyền truy cập." };
  }
  if (status === 400 && lower.includes("api_key")) {
    return { status: 400, error: "API Key Gemini hiện không hợp lệ. Vui lòng kiểm tra cấu hình." };
  }
  if (status === 404 || lower.includes("not_found")) {
    return { status: 404, error: "Mô hình AI hiện không khả dụng. Vui lòng thử lại sau." };
  }
  return {
    status: status >= 400 && status < 600 ? status : 502,
    error: "Kết nối tới trợ lý AI tạm thời bị gián đoạn. Bạn thử gửi lại câu hỏi nhé!"
  };
}

function isRetryableGeminiError(err: any): boolean {
  const msg = String(err?.message || "").toLowerCase();
  const status = Number(err?.status || err?.code || 0);
  return (
    status === 0 ||
    status === 404 ||
    status === 429 ||
    status >= 500 ||
    msg.includes("timeout") ||
    msg.includes("fetch") ||
    msg.includes("network") ||
    msg.includes("econn") ||
    msg.includes("socket") ||
    msg.includes("unavailable") ||
    msg.includes("overloaded") ||
    msg.includes("high demand") ||
    msg.includes("resource_exhausted")
  );
}

const waitMs = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

// Tạm bỏ qua nhanh model vừa hết quota ngày / vừa quá tải trong ít phút để trả lời < 1 giây
const modelCooldownUntil = new Map<string, number>();

interface GeminiAttemptSpec {
  model: string;
  thinkingLevel?: ThinkingLevel;
  timeoutMs: number;
}

function getOrderedGeminiAttempts(): GeminiAttemptSpec[] {
  const base: GeminiAttemptSpec[] = [
    { model: "gemini-3.5-flash-lite", timeoutMs: 12000 },
    { model: "gemini-3.1-flash-lite", thinkingLevel: ThinkingLevel.MINIMAL, timeoutMs: 12000 }
  ];
  const now = Date.now();
  const ready = base.filter(a => (modelCooldownUntil.get(a.model) || 0) <= now);
  const cooled = base.filter(a => (modelCooldownUntil.get(a.model) || 0) > now);
  return ready.length > 0 ? [...ready, ...cooled] : base;
}

function recordModelFailure(model: string, err: any) {
  const now = Date.now();
  const status = Number(err?.status || err?.code || 0);
  if (isDailyQuotaExhaustedError(err)) {
    modelCooldownUntil.set(model, now + 5 * 60 * 1000);
  } else if (status === 503 || status === 429) {
    modelCooldownUntil.set(model, now + 25 * 1000);
  }
}

function cleanRecommendId(raw: string): string {
  return raw
    .trim()
    .replace(/^[[\]#"'`\s]+|[[\]"'`\s]+$/g, "")
    .replace(/^id\s*[:=]\s*/i, "")
    .trim();
}

function extractRecommendIdsFromText(text: string): { cleanText: string; ids: string[] } {
  const ids: string[] = [];
  const tagRegex = /\[{1,2}\s*RECOMMEND\s*:([^\]]*)\]{1,2}/gi;
  let match: RegExpExecArray | null;
  while ((match = tagRegex.exec(text)) !== null) {
    if (match[1]) {
      const parsed = match[1]
        .split(/[,;\n]/)
        .map(cleanRecommendId)
        .filter(Boolean);
      ids.push(...parsed);
    }
  }
  const cleanText = text
    .replace(/\[{1,2}\s*RECOMMEND\s*:[^\]]*\]{1,2}/gi, "")
    .replace(/\[{1,2}\s*RECOMMEND[\s\S]*$/gi, "")
    .trimEnd();
  return {
    cleanText,
    ids: Array.from(new Set(ids)).slice(0, 4)
  };
}

// API: Pink Panther AI Shopping & Consulting Assistant (SSE Streaming - Gemini Powered)
app.post("/api/ai/chat-stream", async (req, res) => {
  const { userQuery, systemInstruction, contents } = buildPinkPantherPrompt(req.body);
  if (!userQuery) {
    return res.status(400).json({ error: "Tin nhắn không được để trống" });
  }

  const activeAiClient = getActiveAiClient();
  if (!activeAiClient) {
    return res.status(503).json({
      error: "Trợ lý AI chưa được cấu hình GEMINI_API_KEY trên máy chủ."
    });
  }

  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();
  res.write(": connected\n\n");

  let clientClosed = false;
  req.on("aborted", () => {
    clientClosed = true;
  });
  res.on("close", () => {
    if (!res.writableFinished) {
      clientClosed = true;
    }
  });

  const sendEvent = (event: string, data: any) => {
    if (clientClosed || res.writableEnded) return;
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  const streamInstruction = `${systemInstruction}

ĐỊNH DẠNG KẾT THÚC BẮT BUỘC:
- Nếu có gợi ý/so sánh/nhắc tới sản phẩm cụ thể từ danh sách, kết thúc bằng ĐÚNG 1 dòng cuối:
[[RECOMMEND: id1, id2]]
(tối đa 4 ID lấy chính xác trong ngoặc [ID] nhưng KHÔNG giữ dấu ngoặc vuông; KHÔNG viết ID vào lời tư vấn; bỏ qua dòng này nếu chỉ chào hỏi hoặc trả lời chính sách chung).`;

  const runStream = async () => {
    let fullTextEmitted = "";

    const executeAttempt = async (spec: GeminiAttemptSpec) => {
      let connectTimer: ReturnType<typeof setTimeout> | null = null;
      const config: Record<string, any> = {
        systemInstruction: streamInstruction
      };
      if (spec.thinkingLevel) {
        config.thinkingConfig = { thinkingLevel: spec.thinkingLevel };
      }

      const stream = await Promise.race([
        activeAiClient.models.generateContentStream({
          model: spec.model,
          contents,
          config
        }),
        new Promise<never>((_, reject) => {
          connectTimer = setTimeout(() => reject(new Error("Gemini stream connect timeout")), spec.timeoutMs);
        })
      ]).finally(() => {
        if (connectTimer) clearTimeout(connectTimer);
      });

      let pending = "";
      let foundTagStart = false;

      for await (const chunk of stream) {
        if (clientClosed) break;
        const chunkText = chunk.text ?? "";
        if (!chunkText) continue;
        pending += chunkText;

        if (!foundTagStart) {
          const doubleIdx = pending.indexOf("[[");
          const singleRecIdx = pending.search(/\[\s*RECOMMEND\b/i);
          const tagIdx =
            doubleIdx !== -1 && singleRecIdx !== -1
              ? Math.min(doubleIdx, singleRecIdx)
              : Math.max(doubleIdx, singleRecIdx);

          if (tagIdx !== -1) {
            const visible = pending.slice(0, tagIdx);
            if (visible) {
              fullTextEmitted += visible;
              sendEvent("delta", { text: visible });
            }
            pending = pending.slice(tagIdx);
            foundTagStart = true;
          } else {
            const tailMatch = pending.match(/\[(?:R(?:E(?:C(?:O(?:M(?:M(?:E(?:N(?:D)?)?)?)?)?)?)?)?)?$/i);
            const holdLen = tailMatch ? tailMatch[0].length : (pending.endsWith("[") ? 1 : 0);
            const safe = holdLen > 0 ? pending.slice(0, -holdLen) : pending;
            if (safe) {
              fullTextEmitted += safe;
              sendEvent("delta", { text: safe });
            }
            pending = holdLen > 0 ? pending.slice(-holdLen) : "";
          }
        }
      }

      if (clientClosed) return;

      let recommendedProductIds: string[] = [];
      if (pending) {
        const extracted = extractRecommendIdsFromText(pending);
        recommendedProductIds = extracted.ids;
        if (extracted.cleanText) {
          fullTextEmitted += extracted.cleanText;
          sendEvent("delta", { text: extracted.cleanText });
        }
      }

      if (!fullTextEmitted.trim()) {
        throw new Error("Empty response from Gemini stream");
      }

      modelCooldownUntil.delete(spec.model);
      sendEvent("done", { recommendedProductIds, source: "gemini", model: spec.model });
    };

    const attempts = getOrderedGeminiAttempts();
    let lastError: any = null;
    for (let i = 0; i < attempts.length; i++) {
      if (clientClosed) return;
      const spec = attempts[i];
      if (i > 0) {
        await waitMs(150);
        if (clientClosed) return;
      }
      try {
        await executeAttempt(spec);
        return;
      } catch (err: any) {
        lastError = err;
        recordModelFailure(spec.model, err);
        const canRetry =
          i < attempts.length - 1 &&
          !fullTextEmitted &&
          !clientClosed &&
          isRetryableGeminiError(err);
        if (!canRetry) {
          throw err;
        }
      }
    }
    if (lastError) throw lastError;
  };

  try {
    await runStream();
  } catch (err: any) {
    const statusLabel = err?.status || err?.code || "unknown";
    const msgLabel = String(err?.message || err || "Unknown error").replace(/\s+/g, " ").slice(0, 300);
    console.error(`[PINK PANTHER AI STREAM] Gemini API error (${statusLabel}): ${msgLabel}`);
    const mapped = mapGeminiError(err);
    sendEvent("error", { error: mapped.error });
  } finally {
    if (!res.writableEnded) {
      res.end();
    }
  }
});

// API: Pink Panther AI Shopping & Consulting Assistant for Shop Sinh Viên (JSON - Gemini Powered)
app.post("/api/ai/chat", async (req, res) => {
  const { userQuery, systemInstruction, contents } = buildPinkPantherPrompt(req.body);

  if (!userQuery) {
    return res.status(400).json({ error: "Tin nhắn không được để trống" });
  }

  const activeAiClient = getActiveAiClient();
  if (!activeAiClient) {
    return res.status(503).json({
      error: "Trợ lý AI chưa được cấu hình GEMINI_API_KEY trên máy chủ."
    });
  }

  const jsonInstruction = `${systemInstruction}
5. Khi gợi ý/so sánh/lên combo sản phẩm, trả về tối đa 4 ID khớp nhất (lấy từ [ID] không kèm ngoặc) vào recommendedProductIds; KHÔNG viết ID vào reply.`;

  const callGemini = async (spec: GeminiAttemptSpec) => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const config: Record<string, any> = {
      systemInstruction: jsonInstruction,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          reply: {
            type: Type.STRING,
            description: "Câu trả lời tư vấn súc tích, thông minh bằng tiếng Việt."
          },
          recommendedProductIds: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "Danh sách tối đa 4 ID sản phẩm khớp nhất từ danh mục."
          }
        },
        required: ["reply", "recommendedProductIds"]
      }
    };
    if (spec.thinkingLevel) {
      config.thinkingConfig = { thinkingLevel: spec.thinkingLevel };
    }

    try {
      return await Promise.race([
        activeAiClient.models.generateContent({
          model: spec.model,
          contents,
          config
        }),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error("Gemini request timeout")), spec.timeoutMs + 8000);
        })
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  };

  const attemptStart = Date.now();
  try {
    const attempts = getOrderedGeminiAttempts();
    let geminiResponse: any = null;
    let lastError: any = null;

    for (let i = 0; i < attempts.length; i++) {
      const spec = attempts[i];
      if (i > 0) await waitMs(150);
      try {
        geminiResponse = await callGemini(spec);
        modelCooldownUntil.delete(spec.model);
        break;
      } catch (err: any) {
        lastError = err;
        recordModelFailure(spec.model, err);
        if (i >= attempts.length - 1 || !isRetryableGeminiError(err)) {
          throw err;
        }
      }
    }
    if (!geminiResponse) throw lastError || new Error("No Gemini response");

    const rawText = (geminiResponse.text ?? "").trim();
    if (!rawText) {
      return res.status(502).json({ error: "Trợ lý AI không trả về nội dung. Bạn thử hỏi lại giúp mình nhé!" });
    }

    let reply = rawText;
    let recommendedProductIds: string[] = [];

    try {
      const cleanedJson = rawText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
      const parsed = JSON.parse(cleanedJson);
      if (typeof parsed?.reply === "string" && parsed.reply.trim()) {
        reply = parsed.reply.trim();
      }
      if (Array.isArray(parsed?.recommendedProductIds)) {
        recommendedProductIds = parsed.recommendedProductIds
          .map((id: any) => cleanRecommendId(String(id)))
          .filter(Boolean)
          .slice(0, 4);
      }
    } catch {
      reply = rawText;
    }

    return res.json({ reply, recommendedProductIds, source: "gemini" });
  } catch (err: any) {
    const statusLabel = err?.status || err?.code || "unknown";
    const msgLabel = String(err?.message || err || "Unknown error").replace(/\s+/g, " ").slice(0, 300);
    console.error(`[PINK PANTHER AI] Gemini API error (${statusLabel}, ${Date.now() - attemptStart}ms): ${msgLabel}`);
    const mapped = mapGeminiError(err);
    return res.status(mapped.status).json({ error: mapped.error });
  }
});

// Phục vụ ảnh tĩnh
app.use("/uploads", express.static(uploadsDir));

// Vite / Production static middleware setup (non-blocking port bind)
async function setupVite() {
  if (process.env.NODE_ENV !== "production" && process.env.VERCEL !== "1") {
    // Chỉ nạp Vite khi chạy dev trên máy, tránh Vercel phải tải Rollup (gây crash serverless)
    const { createServer: createViteServer } = await import("vite");
    return await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: false,
        ws: false,
      },
      appType: "spa",
    });
  }
  return null;
}

const viteReadyPromise = setupVite().catch((err) => {
  console.error("Error setting up Vite server:", err);
  throw err;
});

if (process.env.NODE_ENV !== "production") {
  // Ensure HTML entry is never cached by the iframe browser
  app.use((req, res, next) => {
    if (req.method === "GET" && (req.path === "/" || req.path === "/index.html")) {
      const origSetHeader = res.setHeader.bind(res);
      res.setHeader = ((name: string, value: any) => {
        if (name.toLowerCase() === "cache-control") {
          return origSetHeader(name, "no-store, no-cache, must-revalidate, max-age=0");
        }
        return origSetHeader(name, value);
      }) as typeof res.setHeader;
    }
    next();
  });

  // Serve Vite client helpers (CSS injection, etc.) without opening an unreachable HMR WebSocket
  app.get("/@vite/client", async (_req, res, next) => {
    try {
      const vite = await viteReadyPromise;
      if (vite) {
        const result = await vite.transformRequest("/@vite/client");
        if (result?.code) {
          const patchedCode = result.code.replace(
            /transport\.connect\(createHMRHandler\(handleMessage\)\);?/g,
            "/* HMR WebSocket disabled */"
          );
          res.setHeader("Content-Type", "application/javascript; charset=utf-8");
          res.setHeader("Cache-Control", "no-store");
          return res.send(patchedCode);
        }
      }
    } catch (err) {
      console.warn("[vite-client-shim] fallback to default middleware:", err);
    }
    next();
  });

  app.use(async (req, res, next) => {
    if (req.path.startsWith("/api/")) return next();
    try {
      const vite = await viteReadyPromise;
      if (vite) {
        return vite.middlewares(req, res, next);
      }
      return next();
    } catch (err) {
      return next(err);
    }
  });
} else {
  const distPath = path.join(process.cwd(), "dist");
  if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  } else {
    app.get("*", (_req, res) => {
      res.status(500).send("Production build not found. Run 'npm run build' first.");
    });
  }
}

// Start HTTP server immediately so port 3000 and /api/health are ready right away
if (process.env.VERCEL !== "1") {
  const server = app.listen(PORT, "0.0.0.0", () => {
    console.log(
      `Server running on http://localhost:${PORT} [${process.env.NODE_ENV || "development"}]`
    );
  });

  server.on("error", (err) => {
    console.error("Failed to start server:", err);
  });
}

export default app;