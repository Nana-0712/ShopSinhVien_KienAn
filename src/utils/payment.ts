import { cleanImageUrl } from "./helpers";

export interface VietnamBankInfo {
  code: string;
  bin: string;
  shortName: string;
  name: string;
}

export const VIETNAM_BANKS: VietnamBankInfo[] = [
  { code: "MB", bin: "970422", shortName: "MB Bank", name: "Ngân hàng TMCP Quân Đội (MB Bank)" },
  { code: "VCB", bin: "970436", shortName: "Vietcombank", name: "Ngân hàng TMCP Ngoại thương Việt Nam (Vietcombank)" },
  { code: "TCB", bin: "970407", shortName: "Techcombank", name: "Ngân hàng TMCP Kỹ thương Việt Nam (Techcombank)" },
  { code: "BIDV", bin: "970418", shortName: "BIDV", name: "Ngân hàng TMCP Đầu tư và Phát triển Việt Nam (BIDV)" },
  { code: "ICB", bin: "970415", shortName: "VietinBank", name: "Ngân hàng TMCP Công thương Việt Nam (VietinBank)" },
  { code: "ACB", bin: "970416", shortName: "ACB", name: "Ngân hàng TMCP Á Châu (ACB)" },
  { code: "VPB", bin: "970432", shortName: "VPBank", name: "Ngân hàng TMCP Việt Nam Thịnh Vượng (VPBank)" },
  { code: "TPB", bin: "970423", shortName: "TPBank", name: "Ngân hàng TMCP Tiên Phong (TPBank)" },
  { code: "STB", bin: "970403", shortName: "Sacombank", name: "Ngân hàng TMCP Sài Gòn Thương Tín (Sacombank)" },
  { code: "VBA", bin: "970405", shortName: "Agribank", name: "Ngân hàng Nông nghiệp và PTNT Việt Nam (Agribank)" },
  { code: "VIB", bin: "970441", shortName: "VIB", name: "Ngân hàng TMCP Quốc tế Việt Nam (VIB)" },
  { code: "HDB", bin: "970437", shortName: "HDBank", name: "Ngân hàng TMCP Phát triển TP.HCM (HDBank)" },
  { code: "SHB", bin: "970443", shortName: "SHB", name: "Ngân hàng TMCP Sài Gòn - Hà Nội (SHB)" },
  { code: "MSB", bin: "970426", shortName: "MSB", name: "Ngân hàng TMCP Hàng Hải Việt Nam (MSB)" },
  { code: "OCB", bin: "970448", shortName: "OCB", name: "Ngân hàng TMCP Phương Đông (OCB)" },
  { code: "LPB", bin: "970449", shortName: "LPBank", name: "Ngân hàng TMCP Lộc Phát Việt Nam (LPBank)" },
  { code: "CAKE", bin: "546034", shortName: "CAKE", name: "Ngân hàng số CAKE by VPBank" },
  { code: "TIMO", bin: "963388", shortName: "Timo", name: "Ngân hàng số Timo by Ban Viet Bank" },
  { code: "EIB", bin: "970431", shortName: "Eximbank", name: "Ngân hàng TMCP Xuất Nhập khẩu Việt Nam (Eximbank)" },
  { code: "SEAB", bin: "970440", shortName: "SeABank", name: "Ngân hàng TMCP Đông Nam Á (SeABank)" },
  { code: "NAB", bin: "970428", shortName: "Nam A Bank", name: "Ngân hàng TMCP Nam Á (Nam A Bank)" },
  { code: "BAB", bin: "970409", shortName: "Bac A Bank", name: "Ngân hàng TMCP Bắc Á (Bac A Bank)" },
  { code: "ABB", bin: "970425", shortName: "ABBank", name: "Ngân hàng TMCP An Bình (ABBank)" },
  { code: "BVB", bin: "970454", shortName: "BVBank", name: "Ngân hàng TMCP Bản Việt (BVBank)" },
  { code: "PVCB", bin: "970412", shortName: "PVcomBank", name: "Ngân hàng TMCP Đại Chúng Việt Nam (PVcomBank)" },
  { code: "KLB", bin: "970452", shortName: "KienlongBank", name: "Ngân hàng TMCP Kiên Long (KienlongBank)" },
  { code: "VIETBANK", bin: "970433", shortName: "VietBank", name: "Ngân hàng TMCP Việt Nam Thương Tín (VietBank)" },
  { code: "NCB", bin: "970419", shortName: "NCB", name: "Ngân hàng TMCP Quốc Dân (NCB)" },
  { code: "SHBVN", bin: "970424", shortName: "Shinhan Bank", name: "Ngân hàng TNHH MTV Shinhan Việt Nam" },
  { code: "WVN", bin: "970457", shortName: "Woori Bank", name: "Ngân hàng TNHH MTV Woori Việt Nam" },
  { code: "OTHER", bin: "OTHER", shortName: "Ngân hàng khác", name: "Ngân hàng khác (Nhập tên thủ công)" }
];

export interface BankPaymentConfig {
  bankCode?: string;
  bankName?: string;
  bankAccountNumber?: string;
  bankAccountHolder?: string;
  qrCode?: string;
  qrMode?: "auto_vietqr" | "custom_qr";
}

function hasBankDetails(obj?: any): boolean {
  if (!obj || typeof obj !== "object") return false;
  return Boolean(
    String(obj.bankAccountNumber || "").trim() ||
    String(obj.bankName || "").trim() ||
    String(obj.bankAccountHolder || "").trim()
  );
}

export function resolveBankConfig(
  settings?: any,
  orderBankSnapshot?: any,
  preferLiveSettings = false
): Required<BankPaymentConfig> {
  const hasSnapshot = hasBankDetails(orderBankSnapshot);
  const hasSettings = hasBankDetails(settings);
  const source = preferLiveSettings
    ? (hasSettings ? settings : (hasSnapshot ? orderBankSnapshot : (settings || {})))
    : (hasSnapshot ? orderBankSnapshot : (settings || {}));

  const bankCode = String(source?.bankCode ?? settings?.bankCode ?? "").trim();
  const bankName = String(source?.bankName ?? settings?.bankName ?? "").trim();
  const bankAccountNumber = String(source?.bankAccountNumber ?? settings?.bankAccountNumber ?? "").trim();
  const bankAccountHolder = String(source?.bankAccountHolder ?? settings?.bankAccountHolder ?? "").trim();
  const qrCode = String(source?.qrCode ?? settings?.qrCode ?? "").trim();
  const qrMode = (source?.qrMode ?? settings?.qrMode) === "custom_qr" ? "custom_qr" : "auto_vietqr";

  return {
    bankCode,
    bankName,
    bankAccountNumber,
    bankAccountHolder,
    qrCode,
    qrMode
  };
}

export function buildFallbackQrUrl(params: {
  bankName?: string;
  bankAccountNumber?: string;
  bankAccountHolder?: string;
  amount: number;
  transferContent: string;
}): string {
  const safeAmount = Math.max(0, Math.round(Number(params.amount) || 0));
  const cleanAccount = (params.bankAccountNumber || "").replace(/\s+/g, "");
  const payload = [
    `NH:${params.bankName || ""}`,
    `STK:${cleanAccount}`,
    `CHU TK:${params.bankAccountHolder || ""}`,
    `SO TIEN:${safeAmount}`,
    `NOI DUNG:${params.transferContent || ""}`
  ].join("|");
  return `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(payload)}`;
}

export function buildOrderPaymentQrUrl(params: {
  config: BankPaymentConfig;
  amount: number;
  orderCode: string;
  transferContent?: string;
}): string {
  const { config, amount, orderCode } = params;
  const safeAmount = Math.max(0, Math.round(Number(amount) || 0));
  const cleanAccount = (config.bankAccountNumber || "").replace(/\s+/g, "");
  const content = (params.transferContent || orderCode || "").trim();

  if (config.qrMode === "custom_qr" && config.qrCode) {
    return cleanImageUrl(config.qrCode);
  }

  if (config.bankCode && config.bankCode !== "OTHER" && cleanAccount) {
    const query = new URLSearchParams();
    if (safeAmount > 0) query.set("amount", String(safeAmount));
    if (content) query.set("addInfo", content);
    if (config.bankAccountHolder) query.set("accountName", config.bankAccountHolder);
    return `https://img.vietqr.io/image/${encodeURIComponent(config.bankCode)}-${encodeURIComponent(cleanAccount)}-compact2.png?${query.toString()}`;
  }

  if (config.qrCode) {
    return cleanImageUrl(config.qrCode);
  }

  return buildFallbackQrUrl({
    bankName: config.bankName,
    bankAccountNumber: cleanAccount,
    bankAccountHolder: config.bankAccountHolder,
    amount: safeAmount,
    transferContent: content
  });
}

export function isOnlinePaymentMethod(method?: string): boolean {
  return ["bank", "bank_transfer", "vnpay", "momo", "zalopay"].includes((method || "").toLowerCase());
}

export function isMobileDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  const isMobileUa = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const isIpadOs = navigator.platform === "MacIntel" && (navigator.maxTouchPoints || 0) > 1;
  return isMobileUa || isIpadOs;
}

export interface MobilePaymentAppConfig {
  method: "momo" | "zalopay" | "vnpay";
  appName: string;
  deepLink: string;
}

export function getMobilePaymentAppConfig(method?: string): MobilePaymentAppConfig | null {
  const m = (method || "").toLowerCase();
  if (m === "momo") {
    return { method: "momo", appName: "Ví MoMo", deepLink: "momo://app" };
  }
  if (m === "zalopay") {
    return { method: "zalopay", appName: "Ví ZaloPay", deepLink: "zalopay://app" };
  }
  if (m === "vnpay") {
    return { method: "vnpay", appName: "Ứng dụng VNPAY", deepLink: "vnpayqr://app" };
  }
  // Riêng phương thức chuyển khoản QR ('bank' / 'bank_transfer') chỉ tạo mã QR để khách hàng tự quét
  return null;
}

export function triggerMobilePaymentAppRedirect(method?: string): MobilePaymentAppConfig | null {
  if (!isMobileDevice()) return null;
  const appConfig = getMobilePaymentAppConfig(method);
  if (!appConfig || typeof window === "undefined") return null;
  try {
    window.location.href = appConfig.deepLink;
  } catch {
    /* ignore custom scheme navigation error in restricted webviews */
  }
  return appConfig;
}

export function getPaymentMethodLabel(method?: string): string {
  const m = (method || "cod").toLowerCase();
  switch (m) {
    case "bank":
    case "bank_transfer":
      return "Chuyển khoản ngân hàng";
    case "vnpay":
      return "Cổng VNPay";
    case "momo":
      return "Ví MoMo";
    case "zalopay":
      return "Ví ZaloPay";
    case "wallet":
      return "Ví Chibi";
    default:
      return "Tiền mặt (COD)";
  }
}

export function getOrderPaymentStatusInfo(order: any): {
  status: "paid" | "pending" | "cod";
  label: string;
  isPaid: boolean;
} {
  const method = (order?.customer?.paymentMethod || order?.paymentMethod || "cod").toLowerCase();
  if (order?.paymentStatus === "paid") {
    return { status: "paid", label: "Đã thanh toán", isPaid: true };
  }
  if (method === "wallet") {
    return { status: "paid", label: "Đã thanh toán", isPaid: true };
  }
  if (isOnlinePaymentMethod(method)) {
    return { status: "pending", label: "Chờ thanh toán", isPaid: false };
  }
  return { status: "cod", label: "Thanh toán khi nhận hàng (COD)", isPaid: false };
}

function triggerFileDownload(href: string, filename: string): void {
  if (typeof document === "undefined") return;
  const link = document.createElement("a");
  link.href = href;
  link.download = filename;
  link.rel = "noopener noreferrer";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

async function convertImageBlobToPng(blob: Blob): Promise<Blob | null> {
  if (typeof document === "undefined" || typeof Image === "undefined") return null;
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Image load failed"));
      el.src = objectUrl;
    });
    const width = Math.max(600, img.naturalWidth || 600);
    const height = Math.max(600, img.naturalHeight || 600);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    return await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function downloadQrImageToDevice(qrUrl: string, baseFileName = "ma-qr-thanh-toan"): Promise<boolean> {
  if (!qrUrl || typeof document === "undefined") return false;
  const safeBase = baseFileName.replace(/[^a-zA-Z0-9_-]/g, "-") || "ma-qr-thanh-toan";
  const pngFileName = `${safeBase}.png`;

  if (qrUrl.startsWith("data:")) {
    if (qrUrl.startsWith("data:image/svg")) {
      try {
        const res = await fetch(qrUrl);
        const svgBlob = await res.blob();
        const pngBlob = await convertImageBlobToPng(svgBlob);
        if (pngBlob) {
          const url = URL.createObjectURL(pngBlob);
          triggerFileDownload(url, pngFileName);
          window.setTimeout(() => URL.revokeObjectURL(url), 1000);
          return true;
        }
      } catch {
        /* fallback below */
      }
    }
    triggerFileDownload(qrUrl, pngFileName);
    return true;
  }

  try {
    const res = await fetch(qrUrl, { mode: "cors" });
    if (res.ok) {
      const rawBlob = await res.blob();
      const pngBlob = await convertImageBlobToPng(rawBlob);
      const finalBlob = pngBlob || rawBlob;
      const ext = pngBlob ? "png" : (rawBlob.type.includes("svg") ? "svg" : "png");
      const objectUrl = URL.createObjectURL(finalBlob);
      triggerFileDownload(objectUrl, `${safeBase}.${ext}`);
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
      return true;
    }
  } catch {
    /* fallback below for non-CORS custom QR URLs */
  }

  triggerFileDownload(qrUrl, pngFileName);
  return true;
}

