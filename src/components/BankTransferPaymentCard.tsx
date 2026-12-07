import { useState } from "react";
import { Check, CheckCircle2, Clock, Copy, Landmark, RefreshCw, ArrowLeft, AlertCircle } from "lucide-react";
import { getBankTransferQrConfig, getOrderPaymentStatusInfo } from "../utils/paymentQr";

interface BankTransferPaymentCardProps {
  order: any;
  settings?: any;
  onCheckPaymentStatus?: (orderId: string) => Promise<void> | void;
  isCheckingPayment?: boolean;
  paymentCheckFeedback?: { text: string; type: "paid" | "pending" | "error"; checkedAt?: string } | null;
  onReturnToOrder?: () => void;
  showAlert?: (message: string, type?: "success" | "error" | "info" | "warning") => void;
  compact?: boolean;
}

export function BankTransferPaymentCard({
  order,
  settings,
  onCheckPaymentStatus,
  isCheckingPayment = false,
  paymentCheckFeedback = null,
  onReturnToOrder,
  showAlert,
  compact = false,
}: BankTransferPaymentCardProps) {
  const orderCode = order?.orderCode || order?.id || "";
  const qrConfig = getBankTransferQrConfig({
    settings,
    orderBankInfo: order?.bankInfo,
    amount: Number(order?.total) || 0,
    orderCode,
    transferContent: order?.transferContent,
  });
  const paymentInfo = getOrderPaymentStatusInfo(order);

  const [failedPrimaryUrl, setFailedPrimaryUrl] = useState<string | null>(null);
  const imgSrc =
    failedPrimaryUrl === qrConfig.qrUrl && qrConfig.fallbackQrUrl
      ? qrConfig.fallbackQrUrl
      : qrConfig.qrUrl;

  const copyValue = (text: string, _label: string) => {
    if (!text) return;
    navigator.clipboard?.writeText(text);
  };

  return (
    <div data-testid="bank-transfer-payment-card" className={compact ? "space-y-4" : "max-w-2xl mx-auto space-y-5"}>
      <div className="bg-primary-light/10 p-5 sm:p-7 rounded-[2rem] border-2 border-primary-light/30 shadow-sm space-y-5">
        {/* Top status row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white shadow-2xs text-xs font-black text-primary-dark border border-primary-light/30">
            <Landmark className="w-4 h-4" />
            <span>Chuyển khoản ngân hàng • #{orderCode}</span>
          </div>

          <span
            data-testid="bank-payment-status-badge"
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-black border ${paymentInfo.badgeClass}`}
          >
            {paymentInfo.isPaid ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <Clock className="w-3.5 h-3.5" />
            )}
            <span>{paymentInfo.label}</span>
          </span>
        </div>

        {/* Heading & status notice */}
        {!paymentInfo.isPaid ? (
          <div className="text-center space-y-1.5">
            <h4 className="text-lg sm:text-xl font-black text-gray-900">
              Quét mã QR để thanh toán đơn hàng
            </h4>
            <p className="text-xs text-gray-600 font-medium leading-relaxed">
              Số tiền và nội dung chuyển khoản đã được tự động điền theo đơn hàng{" "}
              <span className="font-mono font-black text-primary-dark">{orderCode}</span>. Đơn hàng sẽ ở trạng thái{" "}
              <strong className="text-amber-700">Chờ thanh toán</strong> cho đến khi giao dịch được xác minh.
            </p>
          </div>
        ) : (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-center space-y-1">
            <p className="text-sm font-black text-emerald-700 flex items-center justify-center gap-1.5">
              <Check className="w-4 h-4 stroke-[3]" /> Đơn hàng đã được xác nhận thanh toán!
            </p>
            {order?.paidAt && (
              <p className="text-[11px] text-emerald-600 font-medium">
                Thời gian xác nhận: {new Date(order.paidAt).toLocaleString("vi-VN")}
              </p>
            )}
          </div>
        )}

        {!qrConfig.isConfigured && (
          <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-2xl flex items-start gap-2.5 text-left text-xs text-amber-900">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Shop chưa cấu hình đầy đủ tài khoản ngân hàng nhận tiền.</p>
              <p className="text-[11px] text-amber-800 mt-0.5">
                Vui lòng liên hệ cửa hàng hoặc quay lại đơn hàng để chọn phương thức thanh toán khác.
              </p>
            </div>
          </div>
        )}

        {/* QR Code + Transfer Details */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
          <div className="md:col-span-5 flex flex-col items-center">
            <div className="bg-white p-4 rounded-3xl shadow-md border border-gray-100 inline-flex flex-col items-center">
              <img
                data-testid="bank-transfer-qr-img"
                src={imgSrc}
                alt={`Mã QR thanh toán đơn hàng ${orderCode}`}
                className="w-48 h-48 sm:w-52 sm:h-52 object-contain rounded-xl"
                onError={() => {
                  if (failedPrimaryUrl !== qrConfig.qrUrl && qrConfig.fallbackQrUrl && imgSrc !== qrConfig.fallbackQrUrl) {
                    setFailedPrimaryUrl(qrConfig.qrUrl);
                  }
                }}
              />
              <p className="text-[11px] font-bold text-gray-500 mt-2 text-center">
                Quét bằng App Ngân hàng bất kỳ (VietQR)
              </p>
            </div>
          </div>

          <div className="md:col-span-7 bg-white p-4 sm:p-5 rounded-2xl border border-primary-light/25 space-y-3 text-xs sm:text-sm text-left shadow-2xs">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-gray-100">
              <span className="text-gray-500 font-bold">Tên ngân hàng:</span>
              <span className="font-black text-gray-900 text-right">
                {qrConfig.bankName || "Chưa cấu hình"}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 pb-2 border-b border-gray-100">
              <span className="text-gray-500 font-bold">Số tài khoản:</span>
              <div className="flex items-center gap-1.5">
                <span className="font-mono font-black text-primary-dark text-sm sm:text-base">
                  {qrConfig.accountNumber || "Chưa cấu hình"}
                </span>
                {qrConfig.accountNumber && (
                  <button
                    type="button"
                    onClick={() => copyValue(qrConfig.accountNumber, "số tài khoản")}
                    className="p-1.5 rounded-lg bg-gray-100 hover:bg-primary-light/30 text-gray-600 hover:text-primary-dark transition-colors cursor-pointer"
                    title="Sao chép số tài khoản"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pb-2 border-b border-gray-100">
              <span className="text-gray-500 font-bold">Tên chủ tài khoản:</span>
              <span className="font-black text-gray-900 uppercase text-right">
                {qrConfig.accountName || "Chưa cấu hình"}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 pb-2 border-b border-gray-100">
              <span className="text-gray-500 font-bold">Số tiền:</span>
              <div className="flex items-center gap-1.5">
                <span data-testid="bank-payment-amount" className="font-black text-red-500 text-base sm:text-lg">
                  {qrConfig.amount.toLocaleString("vi-VN")}đ
                </span>
                <button
                  type="button"
                  onClick={() => copyValue(String(qrConfig.amount), "số tiền")}
                  className="p-1.5 rounded-lg bg-gray-100 hover:bg-primary-light/30 text-gray-600 hover:text-primary-dark transition-colors cursor-pointer"
                  title="Sao chép số tiền"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-gray-500 font-bold shrink-0">Nội dung CK:</span>
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  data-testid="bank-payment-content"
                  className="font-mono font-black text-primary-dark bg-primary-light/15 px-2.5 py-1 rounded-lg truncate"
                >
                  {qrConfig.transferContent}
                </span>
                <button
                  type="button"
                  onClick={() => copyValue(qrConfig.transferContent, "nội dung chuyển khoản")}
                  className="p-1.5 rounded-lg bg-gray-100 hover:bg-primary-light/30 text-gray-600 hover:text-primary-dark transition-colors cursor-pointer shrink-0"
                  title="Sao chép nội dung chuyển khoản"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Live Payment Check Feedback */}
        {paymentCheckFeedback && (
          <div
            data-testid="payment-check-feedback"
            className={`p-3.5 rounded-2xl border text-xs font-bold flex items-start gap-2 ${
              paymentCheckFeedback.type === "paid"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : paymentCheckFeedback.type === "error"
                ? "bg-rose-50 border-rose-200 text-rose-800"
                : "bg-amber-50 border-amber-200 text-amber-900"
            }`}
          >
            {paymentCheckFeedback.type === "paid" ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            )}
            <div className="flex-1">
              <p>{paymentCheckFeedback.text}</p>
              {paymentCheckFeedback.checkedAt && (
                <p className="text-[10px] opacity-75 mt-0.5 font-medium">
                  Kiểm tra lúc: {paymentCheckFeedback.checkedAt}
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Action Buttons */}
      {(onReturnToOrder || onCheckPaymentStatus) && (
        <div className="flex flex-col sm:flex-row gap-3">
          {onReturnToOrder && (
            <button
              type="button"
              data-testid="back-to-order-btn"
              onClick={onReturnToOrder}
              className="flex-1 py-3.5 px-5 rounded-2xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-black text-xs sm:text-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Quay lại đơn hàng</span>
            </button>
          )}
          {onCheckPaymentStatus && order?.id && (
            <button
              type="button"
              data-testid="check-payment-status-btn"
              onClick={() => onCheckPaymentStatus(String(order.id))}
              disabled={isCheckingPayment}
              className="flex-1 btn-primary py-3.5 px-5 text-xs sm:text-sm font-black shadow-lg flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isCheckingPayment ? "animate-spin" : ""}`} />
              <span>
                {isCheckingPayment ? "Đang kiểm tra..." : "Kiểm tra trạng thái thanh toán"}
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
