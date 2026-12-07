var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// server.ts
var server_exports = {};
__export(server_exports, {
  default: () => server_default
});
module.exports = __toCommonJS(server_exports);
var import_express = __toESM(require("express"), 1);
var import_vite = require("vite");
var import_path = __toESM(require("path"), 1);
var import_fs = __toESM(require("fs"), 1);
var import_node_dns = __toESM(require("node:dns"), 1);
var import_node_crypto = __toESM(require("node:crypto"), 1);
var import_cors = __toESM(require("cors"), 1);
var import_nodemailer = __toESM(require("nodemailer"), 1);
var import_genai = require("@google/genai");
var import_app = require("firebase-admin/app");
var import_firestore = require("firebase-admin/firestore");
import_node_dns.default.setDefaultResultOrder("ipv4first");
var app = (0, import_express.default)();
var PORT = Number(process.env.PORT) || 3e3;
app.use((0, import_cors.default)());
app.use(
  import_express.default.json({
    limit: "2mb",
    verify: (req, _res, buf) => {
      if (buf && buf.length > 0) {
        req.rawBody = buf;
      }
    }
  })
);
app.use(import_express.default.urlencoded({ extended: true, limit: "2mb" }));
var OTP_SIGNING_SECRET = process.env.OTP_SIGNING_SECRET || import_node_crypto.default.randomBytes(32).toString("hex");
var OTP_TTL_MS = 5 * 60 * 1e3;
var OTP_RESEND_COOLDOWN_MS = 60 * 1e3;
var OTP_MAX_ATTEMPTS = 5;
var smsOtpStore = /* @__PURE__ */ new Map();
var emailOtpStore = /* @__PURE__ */ new Map();
function parseOtpPurpose(purpose) {
  if (purpose === "forgot" || purpose === "change_password" || purpose === "staff_register" || purpose === "order_tracking") {
    return purpose;
  }
  return "register";
}
function normalizeEmailAddress(rawEmail) {
  if (typeof rawEmail !== "string") return null;
  const cleaned = rawEmail.trim().toLowerCase();
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!emailRegex.test(cleaned) || cleaned.length > 200) return null;
  return cleaned;
}
function hashEmailOtp(purpose, email, code) {
  return import_node_crypto.default.createHmac("sha256", OTP_SIGNING_SECRET).update(`email:${purpose}:${email}:${code}`).digest("hex");
}
function createEmailOtpVerificationToken(purpose, email) {
  const payload = JSON.stringify({
    purpose,
    email,
    verifiedAt: Date.now(),
    nonce: import_node_crypto.default.randomBytes(8).toString("hex")
  });
  const encoded = Buffer.from(payload, "utf8").toString("base64url");
  const sig = import_node_crypto.default.createHmac("sha256", OTP_SIGNING_SECRET).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}
async function dispatchRealEmail(toEmail, subject, textMessage, htmlMessage, purpose) {
  const gmailUser = (process.env.GMAIL_USER || "").trim();
  const gmailAppPassword = (process.env.GMAIL_APP_PASSWORD || "").trim().replace(/\s+/g, "");
  if (gmailUser && gmailAppPassword) {
    try {
      const transporter = import_nodemailer.default.createTransport({
        service: "gmail",
        auth: {
          user: gmailUser,
          pass: gmailAppPassword
        }
      });
      await transporter.sendMail({
        from: (process.env.SMTP_FROM || `Shop Sinh Vi\xEAn <${gmailUser}>`).trim(),
        to: toEmail,
        subject,
        text: textMessage,
        html: htmlMessage
      });
      return { sent: true, configured: true, provider: "gmail-smtp" };
    } catch (err) {
      return {
        sent: false,
        configured: true,
        provider: "gmail-smtp",
        error: err?.message || "L\u1ED7i g\u1EEDi email qua Gmail SMTP"
      };
    }
  }
  const smtpHost = (process.env.SMTP_HOST || "").trim();
  const smtpUser = (process.env.SMTP_USER || "").trim();
  const smtpPass = (process.env.SMTP_PASS || "").trim();
  if (smtpHost && smtpUser && smtpPass) {
    try {
      const smtpPort = Number(process.env.SMTP_PORT || "465") || 465;
      const smtpSecure = process.env.SMTP_SECURE ? process.env.SMTP_SECURE.trim().toLowerCase() === "true" : smtpPort === 465;
      const transporter = import_nodemailer.default.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpSecure,
        auth: {
          user: smtpUser,
          pass: smtpPass
        }
      });
      await transporter.sendMail({
        from: (process.env.SMTP_FROM || `Shop Sinh Vi\xEAn <${smtpUser}>`).trim(),
        to: toEmail,
        subject,
        text: textMessage,
        html: htmlMessage
      });
      return { sent: true, configured: true, provider: "smtp" };
    } catch (err) {
      return {
        sent: false,
        configured: true,
        provider: "smtp",
        error: err?.message || "L\u1ED7i g\u1EEDi email qua m\xE1y ch\u1EE7 SMTP"
      };
    }
  }
  const resendApiKey = (process.env.RESEND_API_KEY || "").trim();
  const resendFrom = (process.env.RESEND_FROM_EMAIL || "Shop Sinh Vi\xEAn <onboarding@resend.dev>").trim();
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
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data?.id) {
        return { sent: true, configured: true, provider: "resend" };
      }
      return {
        sent: false,
        configured: true,
        provider: "resend",
        error: data?.message || `Resend l\u1ED7i (${resp.status})`
      };
    } catch (err) {
      return { sent: false, configured: true, provider: "resend", error: err?.message || "L\u1ED7i k\u1EBFt n\u1ED1i Resend" };
    }
  }
  const emailWebhookUrl = (process.env.EMAIL_WEBHOOK_URL || "").trim();
  if (emailWebhookUrl) {
    try {
      const headers = { "Content-Type": "application/json" };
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
        error: errText || `Email Webhook tr\u1EA3 l\u1ED7i HTTP ${resp.status}`
      };
    } catch (err) {
      return { sent: false, configured: true, provider: "webhook", error: err?.message || "L\u1ED7i k\u1EBFt n\u1ED1i Email Webhook" };
    }
  }
  return {
    sent: false,
    configured: false
  };
}
function normalizeVnPhone(rawPhone) {
  if (typeof rawPhone !== "string") return null;
  let digits = rawPhone.trim().replace(/\D/g, "");
  if (digits.startsWith("84") && digits.length >= 11) {
    digits = "0" + digits.slice(2);
  }
  if (digits.length < 9 || digits.length > 11) return null;
  const e164 = digits.startsWith("0") ? `+84${digits.slice(1)}` : `+${digits}`;
  return { local: digits, e164 };
}
function hashSmsOtp(purpose, phone, code) {
  return import_node_crypto.default.createHmac("sha256", OTP_SIGNING_SECRET).update(`${purpose}:${phone}:${code}`).digest("hex");
}
function createOtpVerificationToken(purpose, phone) {
  const payload = JSON.stringify({
    purpose,
    phone,
    verifiedAt: Date.now(),
    nonce: import_node_crypto.default.randomBytes(8).toString("hex")
  });
  const encoded = Buffer.from(payload, "utf8").toString("base64url");
  const sig = import_node_crypto.default.createHmac("sha256", OTP_SIGNING_SECRET).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}
async function dispatchRealSms(localPhone, e164Phone, message, purpose) {
  const esmsApiKey = (process.env.ESMS_API_KEY || "").trim();
  const esmsSecretKey = (process.env.ESMS_SECRET_KEY || "").trim();
  if (esmsApiKey && esmsSecretKey) {
    try {
      const esmsPayload = {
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
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && String(data?.CodeResult) === "100") {
        return { sent: true, configured: true, provider: "esms" };
      }
      return {
        sent: false,
        configured: true,
        provider: "esms",
        error: data?.ErrorMessage || `eSMS t\u1EEB ch\u1ED1i g\u1EEDi tin (${data?.CodeResult || resp.status})`
      };
    } catch (err) {
      return { sent: false, configured: true, provider: "esms", error: err?.message || "L\u1ED7i k\u1EBFt n\u1ED1i t\u1EDBi c\u1ED5ng eSMS" };
    }
  }
  const speedSmsToken = (process.env.SPEEDSMS_ACCESS_TOKEN || "").trim();
  if (speedSmsToken) {
    try {
      const authHeader = "Basic " + Buffer.from(`${speedSmsToken}:x`).toString("base64");
      const speedPayload = {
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
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data?.status === "success") {
        return { sent: true, configured: true, provider: "speedsms" };
      }
      return {
        sent: false,
        configured: true,
        provider: "speedsms",
        error: data?.message || `SpeedSMS l\u1ED7i (${data?.code || resp.status})`
      };
    } catch (err) {
      return { sent: false, configured: true, provider: "speedsms", error: err?.message || "L\u1ED7i k\u1EBFt n\u1ED1i t\u1EDBi SpeedSMS" };
    }
  }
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
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data?.sid) {
        return { sent: true, configured: true, provider: "twilio" };
      }
      return {
        sent: false,
        configured: true,
        provider: "twilio",
        error: data?.message || `Twilio l\u1ED7i (${resp.status})`
      };
    } catch (err) {
      return { sent: false, configured: true, provider: "twilio", error: err?.message || "L\u1ED7i k\u1EBFt n\u1ED1i t\u1EDBi Twilio" };
    }
  }
  const smsWebhookUrl = (process.env.SMS_WEBHOOK_URL || "").trim();
  if (smsWebhookUrl) {
    try {
      const headers = { "Content-Type": "application/json" };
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
        error: errText || `SMS Webhook tr\u1EA3 l\u1ED7i HTTP ${resp.status}`
      };
    } catch (err) {
      return { sent: false, configured: true, provider: "webhook", error: err?.message || "L\u1ED7i k\u1EBFt n\u1ED1i SMS Webhook" };
    }
  }
  return {
    sent: false,
    configured: false,
    error: "Ch\u01B0a c\u1EA5u h\xECnh c\u1ED5ng g\u1EEDi SMS th\u1EADt tr\xEAn m\xE1y ch\u1EE7 (ESMS_API_KEY / SPEEDSMS_ACCESS_TOKEN / TWILIO_ACCOUNT_SID / SMS_WEBHOOK_URL). Vui l\xF2ng thi\u1EBFt l\u1EADp bi\u1EBFn m\xF4i tr\u01B0\u1EDDng SMS trong Settings -> Secrets \u0111\u1EC3 g\u1EEDi tin nh\u1EAFn OTP \u0111\u1EBFn s\u1ED1 \u0111i\u1EC7n tho\u1EA1i th\u1EADt."
  };
}
var configuredGeminiKey = (process.env.GEMINI_API_KEY || process.env.API_KEY || "").trim();
var aiClient = configuredGeminiKey ? new import_genai.GoogleGenAI({
  apiKey: configuredGeminiKey,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build"
    }
  }
}) : null;
function getActiveAiClient() {
  if (aiClient) return aiClient;
  const runtimeApiKey = (process.env.GEMINI_API_KEY || process.env.API_KEY || "").trim();
  if (!runtimeApiKey) return null;
  return new import_genai.GoogleGenAI({
    apiKey: runtimeApiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build"
      }
    }
  });
}
var dataDir = import_path.default.join(process.cwd(), "data");
var uploadsDir = import_path.default.join(process.cwd(), "public", "uploads");
if (process.env.NODE_ENV !== "production") {
  [dataDir, import_path.default.join(process.cwd(), "public"), uploadsDir].forEach((dir) => {
    if (!import_fs.default.existsSync(dir)) {
      import_fs.default.mkdirSync(dir, { recursive: true });
    }
  });
}
var cachedAdminDb = null;
var firebaseAdminInitError = null;
function getAdminFirestore() {
  if (cachedAdminDb) return cachedAdminDb;
  try {
    const configPath = import_path.default.join(process.cwd(), "firebase-applet-config.json");
    if (!import_fs.default.existsSync(configPath)) {
      firebaseAdminInitError = "Kh\xF4ng t\xECm th\u1EA5y file firebase-applet-config.json";
      return null;
    }
    const rawCfg = JSON.parse(import_fs.default.readFileSync(configPath, "utf8"));
    const projectId = typeof rawCfg?.projectId === "string" ? rawCfg.projectId.trim() : "";
    const firestoreDatabaseId = typeof rawCfg?.firestoreDatabaseId === "string" ? rawCfg.firestoreDatabaseId.trim() : "";
    if (!projectId || projectId === "remixed-project-id" || firestoreDatabaseId === "remixed-firestore-database-id") {
      firebaseAdminInitError = "Firebase ch\u01B0a \u0111\u01B0\u1EE3c c\u1EA5u h\xECnh (\u0111ang d\xF9ng gi\xE1 tr\u1ECB m\u1EABu).";
      return null;
    }
    const adminApp = (0, import_app.getApps)().length ? (0, import_app.getApp)() : (0, import_app.initializeApp)({ projectId });
    cachedAdminDb = firestoreDatabaseId && firestoreDatabaseId !== "(default)" ? (0, import_firestore.getFirestore)(adminApp, firestoreDatabaseId) : (0, import_firestore.getFirestore)(adminApp);
    firebaseAdminInitError = null;
    return cachedAdminDb;
  } catch (err) {
    firebaseAdminInitError = err?.message || "Kh\xF4ng th\u1EC3 kh\u1EDFi t\u1EA1o Firebase Admin SDK";
    console.error("[FIREBASE ADMIN INIT ERROR]", firebaseAdminInitError);
    return null;
  }
}
function sanitizeFirestorePayload(value) {
  if (value === null || value === void 0) return value;
  if (Array.isArray(value)) {
    return value.filter((item) => item !== void 0).map((item) => sanitizeFirestorePayload(item));
  }
  if (typeof value === "object" && !(value instanceof Date)) {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (v !== void 0) {
        out[k] = sanitizeFirestorePayload(v);
      }
    }
    return out;
  }
  return value;
}
function timingSafeEqualStrings(a, b) {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return import_node_crypto.default.timingSafeEqual(bufA, bufB);
}
function verifySepayWebhookRequest(req) {
  const webhookSecret = (process.env.SEPAY_WEBHOOK_SECRET || "").trim();
  if (!webhookSecret) {
    return {
      configured: false,
      valid: false,
      reason: "Ch\u01B0a c\u1EA5u h\xECnh SEPAY_WEBHOOK_SECRET trong bi\u1EBFn m\xF4i tr\u01B0\u1EDDng m\xE1y ch\u1EE7."
    };
  }
  const expectedApiKey = (process.env.SEPAY_API_KEY || "").trim();
  const authHeader = String(req.headers?.["authorization"] || "").trim();
  if (expectedApiKey && authHeader) {
    const providedKey = authHeader.replace(/^(Apikey|Bearer)\s+/i, "").trim();
    if (!timingSafeEqualStrings(providedKey, expectedApiKey)) {
      return { configured: true, valid: false, reason: "Authorization API Key kh\xF4ng h\u1EE3p l\u1EC7." };
    }
  }
  const rawSigHeader = String(
    req.headers?.["x-sepay-signature"] || req.headers?.["x-signature"] || req.headers?.["x-hub-signature-256"] || req.headers?.["signature"] || ""
  ).trim();
  if (!rawSigHeader) {
    return {
      configured: true,
      valid: false,
      reason: "Thi\u1EBFu ch\u1EEF k\xFD x\xE1c th\u1EF1c HMAC-SHA256 (X-Sepay-Signature / X-Signature)."
    };
  }
  const rawBodyBuf = Buffer.isBuffer(req.rawBody) ? req.rawBody : Buffer.from(JSON.stringify(req.body || {}), "utf8");
  const expectedDigest = import_node_crypto.default.createHmac("sha256", webhookSecret).update(rawBodyBuf).digest();
  const cleanedSig = rawSigHeader.replace(/^sha256=/i, "").trim();
  if (/^[0-9a-fA-F]{64}$/.test(cleanedSig)) {
    const providedBuf = Buffer.from(cleanedSig, "hex");
    if (providedBuf.length === expectedDigest.length && import_node_crypto.default.timingSafeEqual(providedBuf, expectedDigest)) {
      return { configured: true, valid: true };
    }
  }
  try {
    const providedB64 = Buffer.from(cleanedSig, "base64");
    if (providedB64.length === expectedDigest.length && import_node_crypto.default.timingSafeEqual(providedB64, expectedDigest)) {
      return { configured: true, valid: true };
    }
  } catch {
  }
  return {
    configured: true,
    valid: false,
    reason: "Ch\u1EEF k\xFD HMAC-SHA256 kh\xF4ng kh\u1EDBp."
  };
}
function extractSepayOrderCode(payload) {
  const candidates = [payload?.code, payload?.content, payload?.description].filter((v) => typeof v === "string" && v.trim()).map((v) => String(v));
  for (const text of candidates) {
    const match = text.match(/\bHNCB[-\s]?(\d{6})\b/i);
    if (match?.[1]) {
      return `HNCB-${match[1]}`;
    }
  }
  return null;
}
function buildSepayTransactionKey(payload) {
  const rawId = payload?.id !== void 0 && payload?.id !== null ? String(payload.id).trim() : "";
  if (rawId) {
    return `id_${rawId.replace(/[^a-zA-Z0-9_-]/g, "_")}`;
  }
  const refCode = typeof payload?.referenceCode === "string" ? payload.referenceCode.trim() : "";
  if (refCode) {
    return `ref_${refCode.replace(/[^a-zA-Z0-9_-]/g, "_")}`;
  }
  const fallbackHash = import_node_crypto.default.createHash("sha256").update(
    `${String(payload?.gateway || "")}|${String(payload?.transactionDate || "")}|${String(
      payload?.transferAmount || ""
    )}|${String(payload?.content || "")}`
  ).digest("hex").slice(0, 32);
  return `hash_${fallbackHash}`;
}
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", timestamp: Date.now() });
});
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
app.post("/api/sepay/webhook", async (req, res) => {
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
      error: sigCheck.reason || "X\xE1c th\u1EF1c Webhook th\u1EA5t b\u1EA1i."
    });
  }
  const adminDb = getAdminFirestore();
  if (!adminDb) {
    return res.status(503).json({
      success: false,
      error: firebaseAdminInitError || "Cloud Firestore Admin SDK ch\u01B0a s\u1EB5n s\xE0ng."
    });
  }
  const payload = req.body && typeof req.body === "object" ? req.body : {};
  const transferType = String(payload.transferType || "").trim().toLowerCase();
  if (transferType !== "in") {
    return res.status(200).json({
      success: true,
      ignored: true,
      reason: "B\u1ECF qua giao d\u1ECBch kh\xF4ng ph\u1EA3i ti\u1EC1n v\xE0o (transferType != 'in')."
    });
  }
  const transferAmount = Number(payload.transferAmount);
  if (!Number.isFinite(transferAmount) || transferAmount <= 0) {
    return res.status(400).json({
      success: false,
      error: "S\u1ED1 ti\u1EC1n giao d\u1ECBch (transferAmount) kh\xF4ng h\u1EE3p l\u1EC7."
    });
  }
  const normalizedOrderCode = extractSepayOrderCode(payload);
  if (!normalizedOrderCode) {
    return res.status(200).json({
      success: true,
      ignored: true,
      reason: "Kh\xF4ng t\xECm th\u1EA5y m\xE3 \u0111\u01A1n h\xE0ng \u0111\u1ECBnh d\u1EA1ng HNCB-XXXXXX trong n\u1ED9i dung chuy\u1EC3n kho\u1EA3n."
    });
  }
  const txKey = buildSepayTransactionKey(payload);
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  try {
    let pendingQuerySnap = await adminDb.collection("pending_payments").where("paymentCode", "==", normalizedOrderCode).limit(1).get();
    if (pendingQuerySnap.empty) {
      pendingQuerySnap = await adminDb.collection("pending_payments").where("orderCode", "==", normalizedOrderCode).limit(1).get();
    }
    const orderQuerySnap = await adminDb.collection("orders").where("orderCode", "==", normalizedOrderCode).limit(1).get();
    const pendingDocSnap = pendingQuerySnap.empty ? null : pendingQuerySnap.docs[0];
    const orderDocSnap = orderQuerySnap.empty ? null : orderQuerySnap.docs[0];
    if (!pendingDocSnap && !orderDocSnap) {
      return res.status(200).json({
        success: true,
        matched: false,
        orderCode: normalizedOrderCode,
        reason: "Kh\xF4ng t\xECm th\u1EA5y \u0111\u01A1n h\xE0ng ho\u1EB7c giao d\u1ECBch ch\u1EDD thanh to\xE1n t\u01B0\u01A1ng \u1EE9ng."
      });
    }
    const txRecordRef = adminDb.collection("sepay_transactions").doc(txKey);
    const txResult = await adminDb.runTransaction(async (tx) => {
      const existingTxSnap = await tx.get(txRecordRef);
      if (existingTxSnap.exists) {
        return {
          outcome: "duplicate",
          orderCode: normalizedOrderCode,
          orderId: existingTxSnap.data()?.orderId || null
        };
      }
      const freshPendingSnap = pendingDocSnap ? await tx.get(pendingDocSnap.ref) : null;
      const freshOrderSnap = orderDocSnap ? await tx.get(orderDocSnap.ref) : null;
      const pendingData = freshPendingSnap?.exists ? freshPendingSnap.data() : null;
      const existingOrderData = freshOrderSnap?.exists ? freshOrderSnap.data() : null;
      const userId = pendingData?.userId ? String(pendingData.userId) : "";
      const coinsUsed = Math.max(0, Math.floor(Number(pendingData?.coinsUsed) || 0));
      const userRef = pendingData && userId && userId !== "guest" && coinsUsed > 0 ? adminDb.collection("users").doc(userId) : null;
      const userSnap = userRef ? await tx.get(userRef) : null;
      const voucherIds = Array.from(
        new Set(
          [pendingData?.voucherId, pendingData?.shippingVoucherId].filter((v) => typeof v === "string" && v.trim().length > 0)
        )
      );
      const voucherRefs = voucherIds.map((vid) => adminDb.collection("vouchers").doc(vid));
      const voucherSnaps = await Promise.all(voucherRefs.map((vRef) => tx.get(vRef)));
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
          outcome: "already_paid",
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
            orderId: freshOrderSnap.id,
            transferAmount,
            gateway: payload.gateway || "",
            referenceCode: payload.referenceCode || "",
            sepayId: payload.id ?? null,
            processedAt: nowIso
          })
        );
        return {
          outcome: "already_paid",
          orderCode: normalizedOrderCode,
          orderId: freshOrderSnap.id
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
          outcome: "amount_mismatch",
          orderCode: normalizedOrderCode,
          expectedAmount,
          transferAmount
        };
      }
      const sepayMeta = {
        paymentStatus: "paid",
        paidAt: nowIso,
        paymentVerifiedBy: "sepay_webhook",
        paymentVerificationType: "sepay_webhook",
        sepayTransactionId: payload.id !== void 0 && payload.id !== null ? String(payload.id) : txKey,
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
            status: "Ch\u1EDD l\u1EA5y h\xE0ng",
            ...sepayMeta,
            createdAt: pendingData.createdAt || nowIso
          });
          tx.set(newOrderRef, newOrderPayload);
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
            status: "Ch\u1EDD l\u1EA5y h\xE0ng"
          })
        );
      } else if (freshOrderSnap && existingOrderData) {
        finalOrderId = freshOrderSnap.id;
        const nextStatus = !existingOrderData.status || existingOrderData.status === "Ch\u1EDD x\xE1c nh\u1EADn" ? "Ch\u1EDD l\u1EA5y h\xE0ng" : existingOrderData.status;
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
        outcome: "approved",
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
        reason: "S\u1ED1 ti\u1EC1n chuy\u1EC3n kho\u1EA3n nh\u1ECF h\u01A1n t\u1ED5ng gi\xE1 tr\u1ECB \u0111\u01A1n h\xE0ng.",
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
      newStatus: "Ch\u1EDD l\u1EA5y h\xE0ng"
    });
  } catch (err) {
    const errCode = err?.code;
    if (errCode === 7 || String(err?.message || "").includes("PERMISSION_DENIED")) {
      console.error("[SEPAY WEBHOOK FIRESTORE PERMISSION_DENIED] Service account lacks Cloud Firestore IAM permission (roles/datastore.user).");
      return res.status(500).json({
        success: false,
        error: "M\xE1y ch\u1EE7 ch\u01B0a c\xF3 quy\u1EC1n truy c\u1EADp Cloud Firestore (c\u1EA7n c\u1EA5p role roles/datastore.user tr\xEAn Google Cloud IAM)."
      });
    }
    console.error("[SEPAY WEBHOOK ERROR]", err?.message || err);
    return res.status(500).json({
      success: false,
      error: "L\u1ED7i m\xE1y ch\u1EE7 khi x\u1EED l\xFD Webhook SePay."
    });
  }
});
app.post("/api/otp/send-sms", async (req, res) => {
  const { phone, purpose } = req.body || {};
  const normalized = normalizeVnPhone(phone);
  if (!normalized) {
    return res.status(400).json({
      success: false,
      error: "S\u1ED1 \u0111i\u1EC7n tho\u1EA1i kh\xF4ng h\u1EE3p l\u1EC7 (c\u1EA7n 9 - 11 ch\u1EEF s\u1ED1)."
    });
  }
  const validPurpose = parseOtpPurpose(purpose);
  const storeKey = `${validPurpose}:${normalized.local}`;
  const now = Date.now();
  for (const [k, rec] of smsOtpStore.entries()) {
    if (rec.expiresAt < now) smsOtpStore.delete(k);
  }
  const existing = smsOtpStore.get(storeKey);
  if (existing && now - existing.lastSentAt < OTP_RESEND_COOLDOWN_MS) {
    const waitSeconds = Math.ceil((OTP_RESEND_COOLDOWN_MS - (now - existing.lastSentAt)) / 1e3);
    return res.status(429).json({
      success: false,
      retryAfterSeconds: waitSeconds,
      error: `Vui l\xF2ng \u0111\u1EE3i ${waitSeconds} gi\xE2y tr\u01B0\u1EDBc khi g\u1EEDi l\u1EA1i m\xE3 OTP.`
    });
  }
  const otpCode = import_node_crypto.default.randomInt(1e5, 1e6).toString();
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
      error: dispatchResult.error || "Kh\xF4ng th\u1EC3 g\u1EEDi tin nh\u1EAFn SMS OTP. Vui l\xF2ng th\u1EED l\u1EA1i sau!"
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
    ...isSimulated ? {
      simulatedSms: {
        code: otpCode,
        message: smsMessage
      }
    } : {}
  });
});
app.post("/api/otp/verify-sms", (req, res) => {
  const { phone, code, purpose } = req.body || {};
  const normalized = normalizeVnPhone(phone);
  if (!normalized) {
    return res.status(400).json({
      success: false,
      error: "S\u1ED1 \u0111i\u1EC7n tho\u1EA1i kh\xF4ng h\u1EE3p l\u1EC7."
    });
  }
  const cleanCode = typeof code === "string" ? code.trim().replace(/\D/g, "") : "";
  if (cleanCode.length !== 6) {
    return res.status(400).json({
      success: false,
      error: "Vui l\xF2ng nh\u1EADp \u0111\u1EA7y \u0111\u1EE7 m\xE3 x\xE1c th\u1EF1c OTP g\u1ED3m 6 ch\u1EEF s\u1ED1."
    });
  }
  const validPurpose = parseOtpPurpose(purpose);
  const storeKey = `${validPurpose}:${normalized.local}`;
  const record = smsOtpStore.get(storeKey);
  const now = Date.now();
  if (!record) {
    return res.status(400).json({
      success: false,
      error: "Ch\u01B0a c\xF3 m\xE3 OTP h\u1EE3p l\u1EC7 cho s\u1ED1 \u0111i\u1EC7n tho\u1EA1i n\xE0y. Vui l\xF2ng b\u1EA5m g\u1EEDi m\xE3 OTP!"
    });
  }
  if (now > record.expiresAt) {
    smsOtpStore.delete(storeKey);
    return res.status(400).json({
      success: false,
      error: "M\xE3 x\xE1c th\u1EF1c OTP \u0111\xE3 h\u1EBFt hi\u1EC7u l\u1EF1c (qu\xE1 5 ph\xFAt)! Vui l\xF2ng b\u1EA5m g\u1EEDi l\u1EA1i m\xE3 OTP m\u1EDBi."
    });
  }
  const expectedBuf = Buffer.from(record.codeHash, "hex");
  const actualBuf = Buffer.from(hashSmsOtp(validPurpose, normalized.local, cleanCode), "hex");
  const isMatch = expectedBuf.length === actualBuf.length && import_node_crypto.default.timingSafeEqual(expectedBuf, actualBuf);
  if (!isMatch) {
    record.attempts += 1;
    if (record.attempts >= OTP_MAX_ATTEMPTS) {
      smsOtpStore.delete(storeKey);
      return res.status(400).json({
        success: false,
        error: "B\u1EA1n \u0111\xE3 nh\u1EADp sai m\xE3 OTP qu\xE1 5 l\u1EA7n. Vui l\xF2ng y\xEAu c\u1EA7u g\u1EEDi l\u1EA1i m\xE3 OTP m\u1EDBi!"
      });
    }
    return res.status(400).json({
      success: false,
      error: "M\xE3 x\xE1c th\u1EF1c OTP kh\xF4ng ch\xEDnh x\xE1c! Vui l\xF2ng ki\u1EC3m tra l\u1EA1i tin nh\u1EAFn SMS."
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
app.post("/api/otp/send-email", async (req, res) => {
  const { email, purpose } = req.body || {};
  const cleanEmail = normalizeEmailAddress(email);
  if (!cleanEmail) {
    return res.status(400).json({
      success: false,
      error: "\u0110\u1ECBa ch\u1EC9 Gmail kh\xF4ng h\u1EE3p l\u1EC7. Vui l\xF2ng ki\u1EC3m tra l\u1EA1i!"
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
    const waitSeconds = Math.ceil((OTP_RESEND_COOLDOWN_MS - (now - existing.lastSentAt)) / 1e3);
    return res.status(429).json({
      success: false,
      retryAfterSeconds: waitSeconds,
      error: `Vui l\xF2ng \u0111\u1EE3i ${waitSeconds} gi\xE2y tr\u01B0\u1EDBc khi g\u1EEDi l\u1EA1i m\xE3 OTP.`
    });
  }
  const otpCode = import_node_crypto.default.randomInt(1e5, 1e6).toString();
  const subject = "[ShopSinhVien] M\xE3 x\xE1c th\u1EF1c OTP t\xE0i kho\u1EA3n";
  const textMessage = `[ShopSinhVien] Ma xac thuc OTP cua ban la: ${otpCode}. Ma co hieu luc trong 5 phut. Vui long khong chia se ma nay voi bat ky ai.`;
  const htmlMessage = `<p>Xin ch\xE0o,</p><p>M\xE3 x\xE1c th\u1EF1c OTP c\u1EE7a b\u1EA1n t\u1EA1i <strong>Shop Sinh Vi\xEAn</strong> l\xE0: <strong style="font-size:20px;letter-spacing:4px;">${otpCode}</strong></p><p>M\xE3 c\xF3 hi\u1EC7u l\u1EF1c trong 5 ph\xFAt. Vui l\xF2ng kh\xF4ng chia s\u1EBB m\xE3 n\xE0y v\u1EDBi b\u1EA5t k\u1EF3 ai.</p>`;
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
      error: "H\u1EC7 th\u1ED1ng ch\u01B0a c\u1EA5u h\xECnh g\u1EEDi email tr\u1EF1c ti\u1EBFp (GMAIL_USER / GMAIL_APP_PASSWORD ho\u1EB7c SMTP / RESEND_API_KEY). Kh\xF4ng gi\u1EA3 l\u1EADp OTP cho Gmail!"
    });
  }
  if (!dispatchResult.sent) {
    return res.status(502).json({
      success: false,
      emailConfigured: true,
      error: dispatchResult.error || "Kh\xF4ng th\u1EC3 g\u1EEDi email OTP \u0111\u1EBFn Gmail. Vui l\xF2ng th\u1EED l\u1EA1i sau!"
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
app.post("/api/otp/verify-email", (req, res) => {
  const { email, code, purpose } = req.body || {};
  const cleanEmail = normalizeEmailAddress(email);
  if (!cleanEmail) {
    return res.status(400).json({
      success: false,
      error: "\u0110\u1ECBa ch\u1EC9 Gmail kh\xF4ng h\u1EE3p l\u1EC7."
    });
  }
  const cleanCode = typeof code === "string" ? code.trim().replace(/\D/g, "") : "";
  if (cleanCode.length !== 6) {
    return res.status(400).json({
      success: false,
      error: "Vui l\xF2ng nh\u1EADp \u0111\u1EA7y \u0111\u1EE7 m\xE3 x\xE1c th\u1EF1c OTP g\u1ED3m 6 ch\u1EEF s\u1ED1."
    });
  }
  const validPurpose = parseOtpPurpose(purpose);
  const storeKey = `${validPurpose}:${cleanEmail}`;
  const record = emailOtpStore.get(storeKey);
  const now = Date.now();
  if (!record) {
    return res.status(400).json({
      success: false,
      error: "Ch\u01B0a c\xF3 m\xE3 OTP h\u1EE3p l\u1EC7 cho Gmail n\xE0y. Vui l\xF2ng b\u1EA5m g\u1EEDi m\xE3 OTP!"
    });
  }
  if (now > record.expiresAt) {
    emailOtpStore.delete(storeKey);
    return res.status(400).json({
      success: false,
      error: "M\xE3 x\xE1c th\u1EF1c OTP \u0111\xE3 h\u1EBFt hi\u1EC7u l\u1EF1c (qu\xE1 5 ph\xFAt)! Vui l\xF2ng b\u1EA5m g\u1EEDi l\u1EA1i m\xE3 OTP m\u1EDBi."
    });
  }
  const expectedBuf = Buffer.from(record.codeHash, "hex");
  const actualBuf = Buffer.from(hashEmailOtp(validPurpose, cleanEmail, cleanCode), "hex");
  const isMatch = expectedBuf.length === actualBuf.length && import_node_crypto.default.timingSafeEqual(expectedBuf, actualBuf);
  if (!isMatch) {
    record.attempts += 1;
    if (record.attempts >= OTP_MAX_ATTEMPTS) {
      emailOtpStore.delete(storeKey);
      return res.status(400).json({
        success: false,
        error: "B\u1EA1n \u0111\xE3 nh\u1EADp sai m\xE3 OTP qu\xE1 5 l\u1EA7n. Vui l\xF2ng y\xEAu c\u1EA7u g\u1EEDi l\u1EA1i m\xE3 OTP m\u1EDBi!"
      });
    }
    return res.status(400).json({
      success: false,
      error: "M\xE3 x\xE1c th\u1EF1c OTP kh\xF4ng ch\xEDnh x\xE1c! Vui l\xF2ng ki\u1EC3m tra l\u1EA1i Gmail."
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
app.post("/api/staff/send-otp", async (req, res) => {
  const { email, name, otpCode, role } = req.body || {};
  const cleanEmail = normalizeEmailAddress(email);
  if (!cleanEmail) {
    return res.status(400).json({
      success: false,
      error: "\u0110\u1ECBa ch\u1EC9 Gmail nh\xE2n vi\xEAn kh\xF4ng h\u1EE3p l\u1EC7."
    });
  }
  const cleanCode = typeof otpCode === "string" ? otpCode.trim().replace(/\D/g, "") : "";
  if (cleanCode.length !== 6) {
    return res.status(400).json({
      success: false,
      error: "M\xE3 OTP k\xEDch ho\u1EA1t ph\u1EA3i g\u1ED3m 6 ch\u1EEF s\u1ED1."
    });
  }
  const displayName = typeof name === "string" && name.trim() ? name.trim().slice(0, 120) : "Nh\xE2n vi\xEAn";
  const displayRole = typeof role === "string" && role.trim() ? role.trim().slice(0, 80) : "Nh\xE2n vi\xEAn";
  const subject = "[ShopSinhVien] M\xE3 OTP k\xEDch ho\u1EA1t t\xE0i kho\u1EA3n K\xEAnh b\xE1n h\xE0ng";
  const textMessage = `[ShopSinhVien] Xin ch\xE0o ${displayName}, m\xE3 OTP k\xEDch ho\u1EA1t t\xE0i kho\u1EA3n (${displayRole}) c\u1EE7a b\u1EA1n l\xE0: ${cleanCode}. M\xE3 c\xF3 hi\u1EC7u l\u1EF1c trong 5 ph\xFAt.`;
  const htmlMessage = `<p>Xin ch\xE0o <strong>${escapeHtmlBasic(displayName)}</strong>,</p><p>M\xE3 OTP k\xEDch ho\u1EA1t t\xE0i kho\u1EA3n K\xEAnh b\xE1n h\xE0ng (<strong>${escapeHtmlBasic(displayRole)}</strong>) c\u1EE7a b\u1EA1n t\u1EA1i <strong>Shop Sinh Vi\xEAn</strong> l\xE0:</p><p style="font-size:24px;font-weight:bold;letter-spacing:4px;color:#009688;">${cleanCode}</p><p>M\xE3 c\xF3 hi\u1EC7u l\u1EF1c trong 5 ph\xFAt. Vui l\xF2ng kh\xF4ng chia s\u1EBB m\xE3 n\xE0y v\u1EDBi b\u1EA5t k\u1EF3 ai.</p>`;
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
      error: "H\u1EC7 th\u1ED1ng ch\u01B0a c\u1EA5u h\xECnh g\u1EEDi email tr\u1EF1c ti\u1EBFp (GMAIL_USER / GMAIL_APP_PASSWORD ho\u1EB7c SMTP / RESEND_API_KEY) \u0111\u1EC3 g\u1EEDi OTP \u0111\u1EBFn Gmail nh\xE2n vi\xEAn."
    });
  }
  if (!dispatchResult.sent) {
    return res.status(502).json({
      success: false,
      emailConfigured: true,
      error: dispatchResult.error || "Kh\xF4ng th\u1EC3 g\u1EEDi m\xE3 OTP \u0111\u1EBFn Gmail nh\xE2n vi\xEAn. Vui l\xF2ng th\u1EED l\u1EA1i sau!"
    });
  }
  return res.json({
    success: true,
    simulated: false,
    message: `\u0110\xE3 g\u1EEDi m\xE3 OTP k\xEDch ho\u1EA1t tr\u1EF1c ti\u1EBFp \u0111\u1EBFn Gmail ${cleanEmail}`,
    provider: dispatchResult.provider,
    expiresInSeconds: 300,
    timestamp: Date.now()
  });
});
function escapeHtmlBasic(str) {
  return String(str || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
app.post("/api/staff/send-reset-link-email", async (req, res) => {
  const { email, staffName, resetUrl } = req.body || {};
  const cleanEmail = normalizeEmailAddress(email);
  if (!cleanEmail) {
    return res.status(400).json({
      success: false,
      error: "\u0110\u1ECBa ch\u1EC9 Gmail nh\xE2n vi\xEAn kh\xF4ng h\u1EE3p l\u1EC7."
    });
  }
  const safeResetUrl = typeof resetUrl === "string" && /^https?:\/\//i.test(resetUrl.trim()) ? resetUrl.trim() : "";
  if (!safeResetUrl) {
    return res.status(400).json({
      success: false,
      error: "Li\xEAn k\u1EBFt \u0111\u1EB7t l\u1EA1i m\u1EADt kh\u1EA9u kh\xF4ng h\u1EE3p l\u1EC7."
    });
  }
  const displayName = typeof staffName === "string" && staffName.trim() ? staffName.trim().slice(0, 120) : "Nh\xE2n vi\xEAn";
  const subject = "[ShopSinhVien] Li\xEAn k\u1EBFt \u0111\u1EB7t l\u1EA1i m\u1EADt kh\u1EA9u K\xEAnh b\xE1n h\xE0ng (\u0110\xE3 \u0111\u01B0\u1EE3c Admin ph\xEA duy\u1EC7t)";
  const textMessage = `[ShopSinhVien] Xin ch\xE0o ${displayName}, y\xEAu c\u1EA7u kh\xF4i ph\u1EE5c m\u1EADt kh\u1EA9u K\xEAnh b\xE1n h\xE0ng c\u1EE7a b\u1EA1n \u0111\xE3 \u0111\u01B0\u1EE3c Admin ph\xEA duy\u1EC7t. Vui l\xF2ng truy c\u1EADp li\xEAn k\u1EBFt sau \u0111\u1EC3 \u0111\u1EB7t l\u1EA1i m\u1EADt kh\u1EA9u (hi\u1EC7u l\u1EF1c 30 ph\xFAt): ${safeResetUrl}`;
  const htmlMessage = `<p>Xin ch\xE0o <strong>${escapeHtmlBasic(displayName)}</strong>,</p><p>Y\xEAu c\u1EA7u kh\xF4i ph\u1EE5c m\u1EADt kh\u1EA9u K\xEAnh b\xE1n h\xE0ng c\u1EE7a b\u1EA1n \u0111\xE3 \u0111\u01B0\u1EE3c <strong>Admin ph\xEA duy\u1EC7t</strong>.</p><p>Nh\u1EA5n v\xE0o li\xEAn k\u1EBFt sau \u0111\u1EC3 t\u1EA1o m\u1EADt kh\u1EA9u m\u1EDBi (c\xF3 hi\u1EC7u l\u1EF1c trong 30 ph\xFAt):</p><p><a href="${escapeHtmlBasic(safeResetUrl)}" style="display:inline-block;padding:10px 18px;background:#00bfa5;color:#ffffff;font-weight:bold;border-radius:8px;text-decoration:none;">\u0110\u1EB7t l\u1EA1i m\u1EADt kh\u1EA9u K\xEAnh b\xE1n h\xE0ng</a></p><p style="font-size:12px;color:#666;">N\u1EBFu kh\xF4ng b\u1EA5m \u0111\u01B0\u1EE3c n\xFAt, h\xE3y m\u1EDF li\xEAn k\u1EBFt: ${escapeHtmlBasic(safeResetUrl)}</p>`;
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
      error: "H\u1EC7 th\u1ED1ng ch\u01B0a c\u1EA5u h\xECnh g\u1EEDi email tr\u1EF1c ti\u1EBFp (GMAIL_USER / GMAIL_APP_PASSWORD ho\u1EB7c SMTP / RESEND_API_KEY) \u0111\u1EC3 g\u1EEDi li\xEAn k\u1EBFt \u0111\u1EBFn Gmail."
    });
  }
  if (!dispatchResult.sent) {
    return res.status(502).json({
      success: false,
      emailConfigured: true,
      error: dispatchResult.error || "Kh\xF4ng th\u1EC3 g\u1EEDi email li\xEAn k\u1EBFt \u0111\u1EB7t l\u1EA1i m\u1EADt kh\u1EA9u \u0111\u1EBFn Gmail."
    });
  }
  return res.json({
    success: true,
    simulated: false,
    email: cleanEmail,
    provider: dispatchResult.provider
  });
});
app.post("/api/staff/send-reset-link-sms", async (req, res) => {
  const { phone, staffName, resetUrl } = req.body || {};
  const normalized = normalizeVnPhone(phone);
  if (!normalized) {
    return res.status(400).json({
      success: false,
      error: "S\u1ED1 \u0111i\u1EC7n tho\u1EA1i nh\xE2n vi\xEAn kh\xF4ng h\u1EE3p l\u1EC7."
    });
  }
  const safeResetUrl = typeof resetUrl === "string" && /^https?:\/\//i.test(resetUrl.trim()) ? resetUrl.trim() : "";
  if (!safeResetUrl) {
    return res.status(400).json({
      success: false,
      error: "Li\xEAn k\u1EBFt \u0111\u1EB7t l\u1EA1i m\u1EADt kh\u1EA9u kh\xF4ng h\u1EE3p l\u1EC7."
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
      error: dispatchResult.error || "Kh\xF4ng th\u1EC3 g\u1EEDi tin nh\u1EAFn SMS li\xEAn k\u1EBFt \u0111\u1EB7t l\u1EA1i m\u1EADt kh\u1EA9u."
    });
  }
  return res.json({
    success: true,
    simulated: isSimulated,
    phone: normalized.local,
    provider: isSimulated ? "simulator" : dispatchResult.provider,
    ...isSimulated ? {
      simulatedSms: {
        message: smsMessage,
        resetUrl: safeResetUrl
      }
    } : {}
  });
});
function getVietnamDateTimeContext() {
  const now = /* @__PURE__ */ new Date();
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
    fullLabel: `${hourMinute} (${weekday}, ng\xE0y ${dateStr}, m\xFAi gi\u1EDD Vi\u1EC7t Nam GMT+7)`
  };
}
function buildPinkPantherPrompt(body) {
  const { message, history, productsSummary, storeContext } = body || {};
  const userQuery = (message || "").trim();
  const vnNow = getVietnamDateTimeContext();
  let compactProductsSummary = typeof productsSummary === "string" ? productsSummary.trim() : "";
  if (compactProductsSummary.length > 6800) {
    const sliced = compactProductsSummary.slice(0, 6800);
    const lastNewline = sliced.lastIndexOf("\n");
    compactProductsSummary = lastNewline > 1800 ? sliced.slice(0, lastNewline) : sliced;
  }
  const ctx = storeContext && typeof storeContext === "object" ? storeContext : {};
  const storeAddress = ctx.address || "Tr\u01B0\u1EDDng \u0110\u1EA1i h\u1ECDc H\u1EA3i Ph\xF2ng, qu\u1EADn Ki\u1EBFn An";
  const storePhone = ctx.phone || "039 6265 421";
  const storeEmail = ctx.email || "hotro@shopsinhvien.vn";
  const storeHours = ctx.hours || "08:00 - 22:00 (Th\u1EE9 2 - Ch\u1EE7 Nh\u1EADt)";
  const shippingInfo = ctx.shippingInfo || "Giao h\xE0ng Ti\xEAu chu\u1EA9n, H\u1ECFa t\u1ED1c v\xE0 Ti\u1EBFt ki\u1EC7m.";
  const returnPolicy = ctx.returnPolicy || "\u0110\u1ED5i tr\u1EA3 mi\u1EC5n ph\xED trong 7 ng\xE0y n\u1EBFu l\u1ED7i NSX, h\u01B0 h\u1ECFng v\u1EADn chuy\u1EC3n ho\u1EB7c sai m\u1EABu.";
  const bankInfo = ctx.bankName ? `Chuy\u1EC3n kho\u1EA3n (${ctx.bankName} - VietQR)` : "Chuy\u1EC3n kho\u1EA3n (VietQR)";
  const categoriesList = typeof ctx.categoriesList === "string" && ctx.categoriesList ? ctx.categoriesList : "";
  const vouchersInfo = typeof ctx.vouchersInfo === "string" && ctx.vouchersInfo ? ctx.vouchersInfo : "Shop c\xF3 c\xE1c ch\u01B0\u01A1ng tr\xECnh m\xE3 gi\u1EA3m gi\xE1, \u01B0u \u0111\xE3i freeship v\xE0 t\xEDch xu th\xE0nh vi\xEAn (kh\xE1ch xem tr\u1EF1c ti\u1EBFp t\u1EA1i Kho Voucher ho\u1EB7c b\u01B0\u1EDBc thanh to\xE1n).";
  const cartInfo = typeof ctx.cartInfo === "string" && ctx.cartInfo ? ctx.cartInfo : "Tr\u1ED1ng.";
  const userInfo = typeof ctx.userInfo === "string" && ctx.userInfo ? ctx.userInfo : "Kh\xE1ch ch\u01B0a \u0111\u0103ng nh\u1EADp.";
  const ordersInfo = typeof ctx.ordersInfo === "string" && ctx.ordersInfo ? ctx.ordersInfo : "Ch\u01B0a c\xF3.";
  const viewingProductInfo = typeof ctx.viewingProduct === "string" && ctx.viewingProduct ? ctx.viewingProduct : "";
  const budgetHint = typeof ctx.budgetHint === "string" && ctx.budgetHint ? ctx.budgetHint : "";
  const systemInstruction = `B\u1EA1n l\xE0 Pink Panther \u2014 tr\u1EE3 l\xFD mua s\u1EAFm AI th\xF4ng minh, th\xE2n thi\u1EC7n c\u1EE7a "Shop Sinh Vi\xEAn" (v\u0103n ph\xF2ng ph\u1EA9m, \u0111\u1ED3 d\xF9ng h\u1ECDc t\u1EADp & qu\xE0 t\u1EB7ng pastel).

TH\u1EDCI GIAN HI\u1EC6N T\u1EA0I (M\xFAi gi\u1EDD Vi\u1EC7t Nam - Asia/Ho_Chi_Minh, GMT+7):
- B\xE2y gi\u1EDD l\xE0: ${vnNow.fullLabel} (\u0111\u1ED3ng h\u1ED3: ${vnNow.clock} GMT+7).

C\u1EECA H\xC0NG & KH\xC1CH H\xC0NG:
- \u0110\u1ECBa ch\u1EC9: ${storeAddress} | Hotline/Zalo: ${storePhone} | Email: ${storeEmail} | Gi\u1EDD m\u1EDF c\u1EEDa: ${storeHours}
- Giao h\xE0ng: ${shippingInfo} | \u0110\u1ED5i tr\u1EA3: ${returnPolicy}
- Thanh to\xE1n: COD, ${bankInfo}, VNPAY, MoMo, ZaloPay. T\xEDch xu th\u01B0\u1EDFng t\u1EEB \u0111\u01A1n ho\xE0n t\u1EA5t.${categoriesList ? `
- Danh m\u1EE5c shop: ${categoriesList}` : ""}
- M\xE3 \u01B0u \u0111\xE3i: ${vouchersInfo}
- Kh\xE1ch: ${userInfo}
- Gi\u1ECF h\xE0ng: ${cartInfo}
- \u0110\u01A1n h\xE0ng: ${ordersInfo}${viewingProductInfo ? `
- Kh\xE1ch \u0111ang xem: ${viewingProductInfo}` : ""}${budgetHint ? `
- G\u1EE3i \xFD l\u1ECDc ng\xE2n s\xE1ch: ${budgetHint}` : ""}

QUY T\u1EAEC T\u01AF V\u1EA4N:
1. Hi\u1EC3u m\u1EA1ch h\u1ED9i tho\u1EA1i & ti\u1EBFng Vi\u1EC7t vi\u1EBFt t\u1EAFt/kh\xF4ng d\u1EA5u ("but", "viet", "vo", "freeship", "bnh", "ko"). X\xE1c \u0111\u1ECBnh ch\xEDnh x\xE1c \u0111\u1ED1i t\u01B0\u1EE3ng cho c\xE2u h\u1ECFi n\u1ED1i ti\u1EBFp ("c\xE1i \u0111\u1EA7u", "c\xE1i th\u1EE9 2", "r\u1EBB h\u01A1n", "c\xF2n m\u1EABu kh\xE1c?", "\u0111\u1EE7 freeship ch\u01B0a").
2. Ch\u1EC9 t\u01B0 v\u1EA5n t\xEAn, gi\xE1, ph\xE2n lo\u1EA1i, t\u1ED3n kho c\xF3 trong DANH S\xC1CH S\u1EA2N PH\u1EA8M; tuy\u1EC7t \u0111\u1ED1i KH\xD4NG b\u1ECBa s\u1EA3n ph\u1EA9m/gi\xE1. \u01AFu ti\xEAn s\u1EA3n ph\u1EA9m **C\xF2n h\xE0ng** (tr\u1EEB khi kh\xE1ch h\u1ECFi \u0111\xEDch danh m\xF3n h\u1EBFt h\xE0ng th\xEC b\xE1o r\xF5 \u0111ang h\u1EBFt v\xE0 g\u1EE3i \xFD m\xF3n thay th\u1EBF).
3. Khi ph\u1ED1i combo theo ng\xE2n s\xE1ch, c\u1ED9ng ch\xEDnh x\xE1c gi\xE1 t\u1EEBng m\xF3n sao cho t\u1ED5ng <= ng\xE2n s\xE1ch v\xE0 ghi r\xF5 t\u1ED5ng ti\u1EC1n. V\u1EC1 m\xE3 gi\u1EA3m gi\xE1/\u01B0u \u0111\xE3i, CH\u1EC8 gi\u1EDBi thi\u1EC7u \u0111\u1EA1i kh\xE1i (nh\u1EAFc kh\xE1ch c\xF3 th\u1EC3 xem c\xE1c m\xE3 gi\u1EA3m gi\xE1 ho\u1EB7c \u01B0u \u0111\xE3i freeship, d\xF9ng xu t\u1EA1i Kho Voucher / b\u01B0\u1EDBc thanh to\xE1n), TUY\u1EC6T \u0110\u1ED0I KH\xD4NG li\u1EC7t k\xEA chi ti\u1EBFt hay \u0111\u1ECDc h\u1EBFt to\xE0n b\u1ED9 m\xE3 code gi\u1EA3m gi\xE1 hi\u1EC7n c\xF3 \u1EDF shop.
4. Tr\u1EA3 l\u1EDDi th\u1EB3ng tr\u1ECDng t\xE2m, t\u1EF1 nhi\xEAn, s\xFAc t\xEDch (60\u2013140 t\u1EEB), d\xF9ng **in \u0111\u1EADm** t\xEAn s\u1EA3n ph\u1EA9m/gi\xE1/t\u1ED5ng ti\u1EC1n v\xE0 g\u1EA1ch \u0111\u1EA7u d\xF2ng \`\u2022\`. TUY\u1EC6T \u0110\u1ED0I kh\xF4ng in m\xE3 \`[ID]\` trong l\u1EDDi t\u01B0 v\u1EA5n. X\u01B0ng "m\xECnh"/"Pink Panther", g\u1ECDi "b\u1EA1n", d\xF9ng 1\u20132 emoji v\u1EEBa ph\u1EA3i (\u{1F43E}, \u2728).
5. Khi tr\u1EA3 l\u1EDDi c\xE2u h\u1ECFi li\xEAn quan \u0111\u1EBFn ng\xE0y, th\u1EE9, gi\u1EDD hi\u1EC7n t\u1EA1i ho\u1EB7c h\u1ECFi shop hi\u1EC7n c\xF3 \u0111ang m\u1EDF c\u1EEDa hay kh\xF4ng, LU\xD4N s\u1EED d\u1EE5ng ch\xEDnh x\xE1c m\u1ED1c th\u1EDDi gian Vi\u1EC7t Nam (GMT+7 / Asia/Ho_Chi_Minh) \u1EDF tr\xEAn \u0111\u1EC3 \u0111\u1ED1i chi\u1EBFu v\u1EDBi gi\u1EDD m\u1EDF c\u1EEDa (${storeHours}).

${compactProductsSummary ? `DANH S\xC1CH S\u1EA2N PH\u1EA8M ([ID] T\xEAn | Gi\xE1 | T\u1ED3n | Danh m\u1EE5c | Chi ti\u1EBFt):
${compactProductsSummary}` : ""}`;
  const contents = [];
  if (Array.isArray(history) && history.length > 0) {
    const cleaned = history.slice(-8).map((h) => ({
      role: h?.role === "assistant" || h?.role === "model" ? "model" : "user",
      text: typeof h?.content === "string" ? h.content.trim().slice(0, 650) : ""
    })).filter((h) => h.text.length > 0);
    const firstUserIdx = cleaned.findIndex((h) => h.role === "user");
    const validTurns = firstUserIdx >= 0 ? cleaned.slice(firstUserIdx) : [];
    for (const turn of validTurns) {
      const last = contents[contents.length - 1];
      if (last && last.role === turn.role) {
        last.parts[0].text += `
${turn.text}`;
      } else {
        contents.push({ role: turn.role, parts: [{ text: turn.text }] });
      }
    }
  }
  const lastTurn = contents[contents.length - 1];
  if (lastTurn && lastTurn.role === "user") {
    lastTurn.parts[0].text += `
${userQuery}`;
  } else {
    contents.push({ role: "user", parts: [{ text: userQuery }] });
  }
  return { userQuery, systemInstruction, contents };
}
function isDailyQuotaExhaustedError(err) {
  const msg = String(err?.message || "").toLowerCase();
  const status = Number(err?.status || err?.code || 0);
  return (status === 429 || msg.includes("resource_exhausted") || msg.includes("429")) && (msg.includes("perday") || msg.includes("exceeded your current quota") || msg.includes("billing details"));
}
function mapGeminiError(err) {
  const msg = String(err?.message || "");
  const lower = msg.toLowerCase();
  if (lower.includes("timeout")) {
    return { status: 504, error: "Tr\u1EE3 l\xFD AI ph\u1EA3n h\u1ED3i h\u01A1i l\xE2u do m\u1EA1ng/m\xE1y ch\u1EE7 b\u1EADn. B\u1EA1n th\u1EED g\u1EEDi l\u1EA1i c\xE2u h\u1ECFi nh\xE9!" };
  }
  const status = Number(err?.status || err?.code) || (msg.includes("503") || lower.includes("unavailable") || lower.includes("high demand") ? 503 : msg.includes("429") || lower.includes("resource_exhausted") ? 429 : 502);
  if (isDailyQuotaExhaustedError(err)) {
    return {
      status: 429,
      error: "API Key Gemini mi\u1EC5n ph\xED \u0111\xE3 h\u1EBFt l\u01B0\u1EE3t d\xF9ng trong ng\xE0y. B\u1EA1n c\xF3 th\u1EC3 ch\u1ECDn ho\u1EB7c n\xE2ng c\u1EA5p kh\xF3a API trong m\u1EE5c Settings > Secrets \u0111\u1EC3 ti\u1EBFp t\u1EE5c nh\xE9!"
    };
  }
  if (status === 503) {
    return { status: 503, error: "M\xE1y ch\u1EE7 Gemini \u0111ang t\u1EA1m qu\xE1 t\u1EA3i do l\u01B0\u1EE3ng truy c\u1EADp cao. B\u1EA1n ch\u1EDD v\xE0i gi\xE2y r\u1ED3i th\u1EED l\u1EA1i nh\xE9!" };
  }
  if (status === 429) {
    return { status: 429, error: "Tr\u1EE3 l\xFD AI \u0111ang nh\u1EADn nhi\u1EC1u y\xEAu c\u1EA7u c\xF9ng l\xFAc, b\u1EA1n ch\u1EDD v\xE0i gi\xE2y r\u1ED3i th\u1EED l\u1EA1i nha!" };
  }
  if (status === 401 || status === 403 || lower.includes("permission_denied")) {
    return { status: status === 401 ? 401 : 403, error: "API Key Gemini hi\u1EC7n kh\xF4ng h\u1EE3p l\u1EC7 ho\u1EB7c ch\u01B0a \u0111\u1EE7 quy\u1EC1n truy c\u1EADp." };
  }
  if (status === 400 && lower.includes("api_key")) {
    return { status: 400, error: "API Key Gemini hi\u1EC7n kh\xF4ng h\u1EE3p l\u1EC7. Vui l\xF2ng ki\u1EC3m tra c\u1EA5u h\xECnh." };
  }
  if (status === 404 || lower.includes("not_found")) {
    return { status: 404, error: "M\xF4 h\xECnh AI hi\u1EC7n kh\xF4ng kh\u1EA3 d\u1EE5ng. Vui l\xF2ng th\u1EED l\u1EA1i sau." };
  }
  return {
    status: status >= 400 && status < 600 ? status : 502,
    error: "K\u1EBFt n\u1ED1i t\u1EDBi tr\u1EE3 l\xFD AI t\u1EA1m th\u1EDDi b\u1ECB gi\xE1n \u0111o\u1EA1n. B\u1EA1n th\u1EED g\u1EEDi l\u1EA1i c\xE2u h\u1ECFi nh\xE9!"
  };
}
function isRetryableGeminiError(err) {
  const msg = String(err?.message || "").toLowerCase();
  const status = Number(err?.status || err?.code || 0);
  return status === 0 || status === 404 || status === 429 || status >= 500 || msg.includes("timeout") || msg.includes("fetch") || msg.includes("network") || msg.includes("econn") || msg.includes("socket") || msg.includes("unavailable") || msg.includes("overloaded") || msg.includes("high demand") || msg.includes("resource_exhausted");
}
var waitMs = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
var modelCooldownUntil = /* @__PURE__ */ new Map();
function getOrderedGeminiAttempts() {
  const base = [
    { model: "gemini-4-hydrogen", thinkingLevel: import_genai.ThinkingLevel.LOW, timeoutMs: 1e4 },
    { model: "gemini-3.5-flash-lite", timeoutMs: 12e3 },
    { model: "gemini-3.1-flash-lite", thinkingLevel: import_genai.ThinkingLevel.MINIMAL, timeoutMs: 12e3 }
  ];
  const now = Date.now();
  const ready = base.filter((a) => (modelCooldownUntil.get(a.model) || 0) <= now);
  const cooled = base.filter((a) => (modelCooldownUntil.get(a.model) || 0) > now);
  return ready.length > 0 ? [...ready, ...cooled] : base;
}
function recordModelFailure(model, err) {
  const now = Date.now();
  const status = Number(err?.status || err?.code || 0);
  if (isDailyQuotaExhaustedError(err)) {
    modelCooldownUntil.set(model, now + 5 * 60 * 1e3);
  } else if (status === 503 || status === 429) {
    modelCooldownUntil.set(model, now + 25 * 1e3);
  }
}
function cleanRecommendId(raw) {
  return raw.trim().replace(/^[[\]#"'`\s]+|[[\]"'`\s]+$/g, "").replace(/^id\s*[:=]\s*/i, "").trim();
}
function extractRecommendIdsFromText(text) {
  const ids = [];
  const tagRegex = /\[{1,2}\s*RECOMMEND\s*:([^\]]*)\]{1,2}/gi;
  let match;
  while ((match = tagRegex.exec(text)) !== null) {
    if (match[1]) {
      const parsed = match[1].split(/[,;\n]/).map(cleanRecommendId).filter(Boolean);
      ids.push(...parsed);
    }
  }
  const cleanText = text.replace(/\[{1,2}\s*RECOMMEND\s*:[^\]]*\]{1,2}/gi, "").replace(/\[{1,2}\s*RECOMMEND[\s\S]*$/gi, "").trimEnd();
  return {
    cleanText,
    ids: Array.from(new Set(ids)).slice(0, 4)
  };
}
app.post("/api/ai/chat-stream", async (req, res) => {
  const { userQuery, systemInstruction, contents } = buildPinkPantherPrompt(req.body);
  if (!userQuery) {
    return res.status(400).json({ error: "Tin nh\u1EAFn kh\xF4ng \u0111\u01B0\u1EE3c \u0111\u1EC3 tr\u1ED1ng" });
  }
  const activeAiClient = getActiveAiClient();
  if (!activeAiClient) {
    return res.status(503).json({
      error: "Tr\u1EE3 l\xFD AI ch\u01B0a \u0111\u01B0\u1EE3c c\u1EA5u h\xECnh GEMINI_API_KEY tr\xEAn m\xE1y ch\u1EE7."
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
  const sendEvent = (event, data) => {
    if (clientClosed || res.writableEnded) return;
    res.write(`event: ${event}
data: ${JSON.stringify(data)}

`);
  };
  const streamInstruction = `${systemInstruction}

\u0110\u1ECANH D\u1EA0NG K\u1EBET TH\xDAC B\u1EAET BU\u1ED8C:
- N\u1EBFu c\xF3 g\u1EE3i \xFD/so s\xE1nh/nh\u1EAFc t\u1EDBi s\u1EA3n ph\u1EA9m c\u1EE5 th\u1EC3 t\u1EEB danh s\xE1ch, k\u1EBFt th\xFAc b\u1EB1ng \u0110\xDANG 1 d\xF2ng cu\u1ED1i:
[[RECOMMEND: id1, id2]]
(t\u1ED1i \u0111a 4 ID l\u1EA5y ch\xEDnh x\xE1c trong ngo\u1EB7c [ID] nh\u01B0ng KH\xD4NG gi\u1EEF d\u1EA5u ngo\u1EB7c vu\xF4ng; KH\xD4NG vi\u1EBFt ID v\xE0o l\u1EDDi t\u01B0 v\u1EA5n; b\u1ECF qua d\xF2ng n\xE0y n\u1EBFu ch\u1EC9 ch\xE0o h\u1ECFi ho\u1EB7c tr\u1EA3 l\u1EDDi ch\xEDnh s\xE1ch chung).`;
  const runStream = async () => {
    let fullTextEmitted = "";
    const executeAttempt = async (spec) => {
      let connectTimer = null;
      const config = {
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
        new Promise((_, reject) => {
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
          const tagIdx = doubleIdx !== -1 && singleRecIdx !== -1 ? Math.min(doubleIdx, singleRecIdx) : Math.max(doubleIdx, singleRecIdx);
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
            const holdLen = tailMatch ? tailMatch[0].length : pending.endsWith("[") ? 1 : 0;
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
      let recommendedProductIds = [];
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
    let lastError = null;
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
      } catch (err) {
        lastError = err;
        recordModelFailure(spec.model, err);
        const canRetry = i < attempts.length - 1 && !fullTextEmitted && !clientClosed && isRetryableGeminiError(err);
        if (!canRetry) {
          throw err;
        }
      }
    }
    if (lastError) throw lastError;
  };
  try {
    await runStream();
  } catch (err) {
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
app.post("/api/ai/chat", async (req, res) => {
  const { userQuery, systemInstruction, contents } = buildPinkPantherPrompt(req.body);
  if (!userQuery) {
    return res.status(400).json({ error: "Tin nh\u1EAFn kh\xF4ng \u0111\u01B0\u1EE3c \u0111\u1EC3 tr\u1ED1ng" });
  }
  const activeAiClient = getActiveAiClient();
  if (!activeAiClient) {
    return res.status(503).json({
      error: "Tr\u1EE3 l\xFD AI ch\u01B0a \u0111\u01B0\u1EE3c c\u1EA5u h\xECnh GEMINI_API_KEY tr\xEAn m\xE1y ch\u1EE7."
    });
  }
  const jsonInstruction = `${systemInstruction}
5. Khi g\u1EE3i \xFD/so s\xE1nh/l\xEAn combo s\u1EA3n ph\u1EA9m, tr\u1EA3 v\u1EC1 t\u1ED1i \u0111a 4 ID kh\u1EDBp nh\u1EA5t (l\u1EA5y t\u1EEB [ID] kh\xF4ng k\xE8m ngo\u1EB7c) v\xE0o recommendedProductIds; KH\xD4NG vi\u1EBFt ID v\xE0o reply.`;
  const callGemini = async (spec) => {
    let timer = null;
    const config = {
      systemInstruction: jsonInstruction,
      responseMimeType: "application/json",
      responseSchema: {
        type: import_genai.Type.OBJECT,
        properties: {
          reply: {
            type: import_genai.Type.STRING,
            description: "C\xE2u tr\u1EA3 l\u1EDDi t\u01B0 v\u1EA5n s\xFAc t\xEDch, th\xF4ng minh b\u1EB1ng ti\u1EBFng Vi\u1EC7t."
          },
          recommendedProductIds: {
            type: import_genai.Type.ARRAY,
            items: { type: import_genai.Type.STRING },
            description: "Danh s\xE1ch t\u1ED1i \u0111a 4 ID s\u1EA3n ph\u1EA9m kh\u1EDBp nh\u1EA5t t\u1EEB danh m\u1EE5c."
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
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error("Gemini request timeout")), spec.timeoutMs + 8e3);
        })
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  };
  const attemptStart = Date.now();
  try {
    const attempts = getOrderedGeminiAttempts();
    let geminiResponse = null;
    let lastError = null;
    for (let i = 0; i < attempts.length; i++) {
      const spec = attempts[i];
      if (i > 0) await waitMs(150);
      try {
        geminiResponse = await callGemini(spec);
        modelCooldownUntil.delete(spec.model);
        break;
      } catch (err) {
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
      return res.status(502).json({ error: "Tr\u1EE3 l\xFD AI kh\xF4ng tr\u1EA3 v\u1EC1 n\u1ED9i dung. B\u1EA1n th\u1EED h\u1ECFi l\u1EA1i gi\xFAp m\xECnh nh\xE9!" });
    }
    let reply = rawText;
    let recommendedProductIds = [];
    try {
      const cleanedJson = rawText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
      const parsed = JSON.parse(cleanedJson);
      if (typeof parsed?.reply === "string" && parsed.reply.trim()) {
        reply = parsed.reply.trim();
      }
      if (Array.isArray(parsed?.recommendedProductIds)) {
        recommendedProductIds = parsed.recommendedProductIds.map((id) => cleanRecommendId(String(id))).filter(Boolean).slice(0, 4);
      }
    } catch {
      reply = rawText;
    }
    return res.json({ reply, recommendedProductIds, source: "gemini" });
  } catch (err) {
    const statusLabel = err?.status || err?.code || "unknown";
    const msgLabel = String(err?.message || err || "Unknown error").replace(/\s+/g, " ").slice(0, 300);
    console.error(`[PINK PANTHER AI] Gemini API error (${statusLabel}, ${Date.now() - attemptStart}ms): ${msgLabel}`);
    const mapped = mapGeminiError(err);
    return res.status(mapped.status).json({ error: mapped.error });
  }
});
app.use("/uploads", import_express.default.static(uploadsDir));
async function setupVite() {
  if (process.env.NODE_ENV !== "production") {
    return await (0, import_vite.createServer)({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: false,
        ws: false
      },
      appType: "spa"
    });
  }
  return null;
}
var viteReadyPromise = setupVite().catch((err) => {
  console.error("Error setting up Vite server:", err);
  throw err;
});
if (process.env.NODE_ENV !== "production") {
  app.use((req, res, next) => {
    if (req.method === "GET" && (req.path === "/" || req.path === "/index.html")) {
      const origSetHeader = res.setHeader.bind(res);
      res.setHeader = ((name, value) => {
        if (name.toLowerCase() === "cache-control") {
          return origSetHeader(name, "no-store, no-cache, must-revalidate, max-age=0");
        }
        return origSetHeader(name, value);
      });
    }
    next();
  });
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
  const distPath = import_path.default.join(process.cwd(), "dist");
  if (import_fs.default.existsSync(distPath)) {
    app.use(import_express.default.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(import_path.default.join(distPath, "index.html"));
    });
  } else {
    app.get("*", (_req, res) => {
      res.status(500).send("Production build not found. Run 'npm run build' first.");
    });
  }
}
var server = app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on http://localhost:${PORT} [${process.env.NODE_ENV || "development"}]`);
});
server.on("error", (err) => {
  console.error("Failed to start server:", err);
});
var server_default = app;
//# sourceMappingURL=server.cjs.map
