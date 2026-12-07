import { cleanImageUrl } from "./helpers";

export interface VietnamBankOption {
  code: string;
  bin: string;
  shortName: string;
  name: string;
}

export const VIETNAM_BANKS: VietnamBankOption[] = [
  { code: "MB", bin: "970422", shortName: "MB Bank", name: "Ngân hàng TMCP Quân Đội (MB Bank)" },
  { code: "VCB", bin: "970436", shortName: "Vietcombank", name: "Ngân hàng TMCP Ngoại Thương Việt Nam (Vietcombank)" },
  { code: "TCB", bin: "970407", shortName: "Techcombank", name: "Ngân hàng TMCP Kỹ Thương Việt Nam (Techcombank)" },
  { code: "BIDV", bin: "970418", shortName: "BIDV", name: "Ngân hàng TMCP Đầu Tư & Phát Triển VN (BIDV)" },
  { code: "ICB", bin: "970415", shortName: "VietinBank", name: "Ngân hàng TMCP Công Thương Việt Nam (VietinBank)" },
  { code: "ACB", bin: "970416", shortName: "ACB", name: "Ngân hàng TMCP Á Châu (ACB)" },
  { code: "TPB", bin: "970423", shortName: "TPBank", name: "Ngân hàng TMCP Tiên Phong (TPBank)" },
  { code: "VPB", bin: "970432", shortName: "VPBank", name: "Ngân hàng TMCP Việt Nam Thịnh Vượng (VPBank)" },
  { code: "STB", bin: "970403", shortName: "Sacombank", name: "Ngân hàng TMCP Sài Gòn Thương Tín (Sacombank)" },
  { code: "VBA", bin: "970405", shortName: "Agribank", name: "Ngân hàng Nông Nghiệp & PTNT (Agribank)" },
  { code: "VIB", bin: "970441", shortName: "VIB", name: "Ngân hàng TMCP Quốc Tế Việt Nam (VIB)" },
  { code: "MSB", bin: "970426", shortName: "MSB", name: "Ngân hàng TMCP Hàng Hải Việt Nam (MSB)" },
  { code: "HDB", bin: "970437", shortName: "HDBank", name: "Ngân hàng TMCP Phát Triển TP.HCM (HDBank)" },
  { code: "OCB", bin: "970448", shortName: "OCB", name: "Ngân hàng TMCP Phương Đông (OCB)" },
  { code: "SHB", bin: "970443", shortName: "SHB", name: "Ngân hàng TMCP Sài Gòn - Hà Nội (SHB)" },
  { code: "SEAB", bin: "970440", shortName: "SeABank", name: "Ngân hàng TMCP Đông Nam Á (SeABank)" },
  { code: "LPB", bin: "970449", shortName: "LPBank", name: "Ngân hàng TMCP Lộc Phát Việt Nam (LPBank)" },
];

export function findVietnamBank(bankCodeOrName?: string): VietnamBankOption | undefined {
  const raw = (bankCodeOrName || "").trim().toLowerCase();
  if (!raw) return undefined;
  return VIETNAM_BANKS.find(
    (b) =>
      b.code.toLowerCase() === raw ||
      b.bin.toLowerCase() === raw ||
      b.shortName.toLowerCase() === raw ||
      raw.includes(b.shortName.toLowerCase()) ||
      raw.includes(b.code.toLowerCase())
  );
}

export function buildOrderTransferContent(orderCode?: string): string {
  const cleanCode = (orderCode || "").trim();
  return cleanCode ? `Thanh toan ${cleanCode}` : "Thanh toan don hang";
}

export function getPaymentMethodLabel(paymentMethod?: string): string {
  switch (paymentMethod) {
    case "cod":
      return "Tiền mặt (COD)";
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
      return paymentMethod || "COD";
  }
}

export function isOrderPaid(order: any): boolean {
  if (!order) return false;
  return order.paymentStatus === "Đã thanh toán" || order.paymentStatus === "paid";
}

export function getOrderPaymentStatusInfo(order: any): {
  isPaid: boolean;
  label: string;
  badgeClass: string;
  methodLabel: string;
} {
  const method = order?.customer?.paymentMethod || order?.paymentMethod || "cod";
  const methodLabel = getPaymentMethodLabel(method);
  const paid = isOrderPaid(order);

  if (paid) {
    return {
      isPaid: true,
      label: "Đã thanh toán",
      badgeClass: "bg-emerald-100 text-emerald-700 border-emerald-200",
      methodLabel,
    };
  }

  if (method === "cod") {
    return {
      isPaid: false,
      label: order?.paymentStatus || "Thanh toán khi nhận hàng",
      badgeClass: "bg-gray-100 text-gray-700 border-gray-200",
      methodLabel,
    };
  }

  return {
    isPaid: false,
    label: order?.paymentStatus || "Chờ thanh toán",
    badgeClass: "bg-amber-100 text-amber-800 border-amber-200",
    methodLabel,
  };
}

export interface BankQrResolution {
  bankName: string;
  bankCode: string;
  accountNumber: string;
  accountName: string;
  customQrImage: string;
  amount: number;
  orderCode: string;
  transferContent: string;
  isConfigured: boolean;
  hasBankAccount: boolean;
  qrUrl: string;
  fallbackQrUrl: string;
}

export function getBankTransferQrConfig(params: {
  settings?: any;
  orderBankInfo?: any;
  amount?: number;
  orderCode?: string;
  transferContent?: string;
}): BankQrResolution {
  const { settings, orderBankInfo, amount = 0, orderCode = "", transferContent } = params;

  const rawBankName = (orderBankInfo?.bankName ?? settings?.bankName ?? "").trim();
  const rawBankCode = (orderBankInfo?.bankCode ?? settings?.bankCode ?? "").trim();
  const rawAccountNumber = (orderBankInfo?.accountNumber ?? settings?.bankAccountNumber ?? "").trim();
  const rawAccountName = (orderBankInfo?.accountName ?? settings?.bankAccountName ?? "").trim();
  const customQrImage = cleanImageUrl(orderBankInfo?.qrCode ?? settings?.qrCode ?? "");

  const matchedBank = findVietnamBank(rawBankCode) || findVietnamBank(rawBankName);
  const bankCode = matchedBank?.code || rawBankCode;
  const bankName = rawBankName || matchedBank?.shortName || "";
  const accountNumber = rawAccountNumber.replace(/\s+/g, "");
  const accountName = rawAccountName;

  const normalizedAmount = Math.max(0, Math.round(Number(amount) || 0));
  const finalTransferContent = (transferContent || buildOrderTransferContent(orderCode)).trim();

  const hasBankAccount = Boolean(bankName && accountNumber);
  const isConfigured = Boolean(hasBankAccount || customQrImage);

  // Build deterministic fallback QR payload encoding exact order amount & transfer content
  const payloadParts = [
    bankName ? `NH:${bankName}` : "",
    accountNumber ? `STK:${accountNumber}` : "",
    accountName ? `CTK:${accountName}` : "",
    `TIEN:${normalizedAmount}`,
    `ND:${finalTransferContent}`,
  ].filter(Boolean);

  const genericOrderQrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=280x280&data=${encodeURIComponent(
    payloadParts.join("|")
  )}`;

  let qrUrl: string;
  let fallbackQrUrl: string;

  if (matchedBank && accountNumber) {
    // Dynamic VietQR image automatically embedding exact order amount & transfer content
    const query = new URLSearchParams();
    if (normalizedAmount > 0) query.set("amount", String(normalizedAmount));
    if (finalTransferContent) query.set("addInfo", finalTransferContent);
    if (accountName) query.set("accountName", accountName);
    qrUrl = `https://img.vietqr.io/image/${matchedBank.code}-${encodeURIComponent(accountNumber)}-compact2.png?${query.toString()}`;
    fallbackQrUrl = customQrImage || genericOrderQrUrl;
  } else if (customQrImage && customQrImage.includes("img.vietqr.io")) {
    // If admin pasted a VietQR image URL directly, append/override exact order amount & addInfo
    try {
      const parsed = new URL(customQrImage);
      if (normalizedAmount > 0) parsed.searchParams.set("amount", String(normalizedAmount));
      if (finalTransferContent) parsed.searchParams.set("addInfo", finalTransferContent);
      if (accountName && !parsed.searchParams.get("accountName")) {
        parsed.searchParams.set("accountName", accountName);
      }
      qrUrl = parsed.toString();
    } catch {
      qrUrl = customQrImage;
    }
    fallbackQrUrl = genericOrderQrUrl;
  } else if (hasBankAccount) {
    qrUrl = genericOrderQrUrl;
    fallbackQrUrl = customQrImage || genericOrderQrUrl;
  } else if (customQrImage) {
    qrUrl = customQrImage;
    fallbackQrUrl = genericOrderQrUrl;
  } else {
    qrUrl = genericOrderQrUrl;
    fallbackQrUrl = genericOrderQrUrl;
  }

  return {
    bankName,
    bankCode,
    accountNumber,
    accountName,
    customQrImage,
    amount: normalizedAmount,
    orderCode,
    transferContent: finalTransferContent,
    isConfigured,
    hasBankAccount,
    qrUrl,
    fallbackQrUrl,
  };
}
