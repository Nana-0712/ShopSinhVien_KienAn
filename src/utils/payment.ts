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
