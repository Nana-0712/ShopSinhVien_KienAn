import { useState } from "react";
import { ArrowLeft, CheckCircle2, Clock, Copy, RefreshCw, ShieldAlert } from "lucide-react";
import {
  buildFallbackQrUrl,
  buildOrderPaymentQrUrl,
  getOrderPaymentStatusInfo,
  getPaymentMethodLabel,
  resolveBankConfig
} from "../../utils/payment";
import { cleanImageUrl } from "../../utils/helpers";

interface BankTransferPaymentViewProps {
  order: any;
  settings: any;
  onBackToOrder: () => void;
  onCheckPaymentStatus: (order: any) => Promise<void>;
  isCheckingStatus?: boolean;
  isCheckoutMode?: boolean;
  showAlert: (message: string, type?: "success" | "error" | "info" | "warning") => void;
}

export function BankTransferPaymentView({
  order,
  settings,
  onBackToOrder,
  onCheckPaymentStatus,
  isCheckingStatus = false,
  isCheckoutMode = false,
  showAlert
}: BankTransferPaymentViewProps) {
  const [qrImgFailed, setQrImgFailed] = useState(false);
  const [hasCheckedStatus, setHasCheckedStatus] = useState(false);

  const isPendingPreOrder = Boolean(order?.isPendingPayment || (order?.paymentStatus === 'unpaid' && !order?.orderCreated));
  const rawMethod = (order?.paymentMethod || order?.customer?.paymentMethod || 'bank').toLowerCase();
  const paymentMethodLabel = getPaymentMethodLabel(rawMethod);
  const orderCode = String(order?.paymentCode || order?.orderCode || order?.id || "");
  const transferContent = String(order?.paymentTransferContent || orderCode);
  const amount = Math.max(0, Number(order?.total) || 0);
  const paymentStatusInfo = getOrderPaymentStatusInfo(order);
  const bankConfig = resolveBankConfig(settings, order?.bankSnapshot, !paymentStatusInfo.isPaid);

  const primaryQrUrl = buildOrderPaymentQrUrl({
    config: bankConfig,
    amount,
    orderCode,
    transferContent
  });

  const fallbackQrUrl = bankConfig.qrCode
    ? cleanImageUrl(bankConfig.qrCode)
    : buildFallbackQrUrl({
        bankName: bankConfig.bankName,
        bankAccountNumber: bankConfig.bankAccountNumber,
        bankAccountHolder: bankConfig.bankAccountHolder,
        amount,
        transferContent
      });

  const handleCopy = (_label: string, value: string) => {
    if (!value) return;
    navigator.clipboard.writeText(value);
  };

  return (
    <div className="space-y-5 max-w-xl mx-auto py-1">
      {/* Status Banner */}
      {(() => {
        const showQuietCheckoutGuide = isCheckoutMode && !hasCheckedStatus && !paymentStatusInfo.isPaid;
        return (
          <div
            className={`p-4 rounded-2xl border-2 flex items-start gap-3 ${
              paymentStatusInfo.isPaid
                ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                : showQuietCheckoutGuide
                ? "bg-sky-50 border-sky-200 text-sky-950"
                : "bg-amber-50 border-amber-200 text-amber-950"
            }`}
          >
            {paymentStatusInfo.isPaid ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <Clock className={`w-5 h-5 shrink-0 mt-0.5 ${showQuietCheckoutGuide ? "text-sky-600" : "text-amber-600"}`} />
            )}
            <div className="space-y-1 text-left">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-black uppercase tracking-wider">
                  {showQuietCheckoutGuide ? "Hướng dẫn thanh toán:" : "Trạng thái thanh toán:"}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase ${
                    paymentStatusInfo.isPaid
                      ? "bg-emerald-600 text-white"
                      : showQuietCheckoutGuide
                      ? "bg-sky-600 text-white"
                      : "bg-amber-500 text-white"
                  }`}
                >
                  {paymentStatusInfo.isPaid
                    ? paymentStatusInfo.label
                    : showQuietCheckoutGuide
                    ? "Chờ quét mã QR"
                    : isPendingPreOrder
                    ? "Chưa thanh toán • Chưa tạo đơn hàng"
                    : paymentStatusInfo.label}
                </span>
              </div>
              <p className="text-xs leading-relaxed font-medium">
                {paymentStatusInfo.isPaid
                  ? "Giao dịch đã được xác nhận thành công và đơn hàng đã tự động duyệt sang trạng thái Chờ lấy hàng. Shop sẽ sớm chuẩn bị và giao hàng cho bạn!"
                  : showQuietCheckoutGuide
                  ? "Vui lòng quét mã QR và chuyển khoản đúng số tiền cùng nội dung chuyển khoản bên dưới. Sau khi chuyển xong, bấm «Kiểm tra trạng thái thanh toán». Nếu muốn đổi thông tin đặt hàng hoặc phương thức khác, bấm «Quay lại»."
                  : isPendingPreOrder
                  ? "Hệ thống chưa ghi nhận tiền chuyển khoản nên giao dịch này chưa tính là đã thanh toán và chưa tạo thành đơn hàng. Sau khi chuyển khoản đúng số tiền và nội dung, vui lòng bấm \"Kiểm tra trạng thái thanh toán\" hoặc chờ quản trị viên xác nhận."
                  : "Đơn hàng hiện đang ở trạng thái Chờ thanh toán. Hệ thống không tự động xác nhận khi bạn mở mã QR — sau khi chuyển khoản đúng số tiền và nội dung, vui lòng bấm \"Kiểm tra trạng thái thanh toán\" hoặc chờ quản trị viên xác nhận thủ công."}
              </p>
            </div>
          </div>
        );
      })()}

      {/* Main QR & Bank Info Card */}
      <div className="bg-primary-light/10 p-5 sm:p-7 rounded-[2.25rem] border-2 border-primary-light/30 shadow-sm text-center space-y-5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white shadow-sm text-xs font-black text-primary-dark uppercase tracking-wider">
            🏦 {paymentMethodLabel} • {isPendingPreOrder && !paymentStatusInfo.isPaid ? `Mã GD #${orderCode}` : `Đơn #${orderCode}`}
          </div>
          <h4 className="text-lg sm:text-xl font-black text-gray-900 pt-1">
            Quét mã QR bằng {paymentMethodLabel} để thanh toán
          </h4>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-3xl shadow-xl inline-block border border-gray-100">
          <img
            src={qrImgFailed ? fallbackQrUrl : primaryQrUrl}
            alt={`Mã QR thanh toán đơn hàng ${orderCode}`}
            className="w-56 h-56 mx-auto object-contain rounded-xl"
            onError={() => {
              if (!qrImgFailed) setQrImgFailed(true);
            }}
          />
          <p className="text-[11px] font-bold text-gray-400 mt-2">
            {rawMethod === 'zalopay'
              ? 'Mở ứng dụng Ví ZaloPay (hoặc Zalo) trên điện thoại để quét mã VietQR'
              : rawMethod === 'momo'
              ? 'Mở ứng dụng Ví MoMo trên điện thoại để quét mã VietQR'
              : rawMethod === 'vnpay'
              ? 'Mở ứng dụng Ngân hàng / Ví VNPAY hỗ trợ VNPAY-QR để quét mã'
              : 'Mở app Ngân hàng bất kỳ để quét mã VietQR'}
          </p>
        </div>

        {!bankConfig.bankAccountNumber && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-bold flex items-center justify-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>Quản trị viên chưa cấu hình đầy đủ số tài khoản ngân hàng.</span>
          </div>
        )}

        <div className="space-y-2.5 text-left bg-white p-4 sm:p-5 rounded-2xl border border-primary-light/20 text-xs sm:text-sm">
          <div className="flex items-center justify-between gap-3 pb-2 border-b border-gray-100">
            <span className="font-bold text-gray-500">Phương thức bạn thanh toán:</span>
            <span className="font-black text-primary-dark text-right">{paymentMethodLabel}</span>
          </div>

          <p className="text-[11px] font-black text-gray-400 uppercase tracking-wider pt-0.5">
            Tài khoản nhận tiền của Shop
          </p>

          <div className="flex items-center justify-between gap-3">
            <span className="font-bold text-gray-500">Tên ngân hàng:</span>
            <span className="font-black text-gray-900 text-right">{bankConfig.bankName || "Chưa cấu hình"}</span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="font-bold text-gray-500">Số tài khoản:</span>
            <div className="flex items-center gap-2">
              <span className="font-mono font-black text-primary-dark text-sm sm:text-base">
                {bankConfig.bankAccountNumber || "—"}
              </span>
              {bankConfig.bankAccountNumber && (
                <button
                  type="button"
                  onClick={() => handleCopy("số tài khoản", bankConfig.bankAccountNumber)}
                  className="p-1.5 rounded-lg bg-gray-100 hover:bg-primary-light/20 text-gray-600 hover:text-primary-dark transition-colors cursor-pointer"
                  title="Sao chép số tài khoản"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="font-bold text-gray-500">Tên chủ tài khoản:</span>
            <span className="font-black text-gray-900 uppercase text-right">
              {bankConfig.bankAccountHolder || "—"}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-gray-100">
            <span className="font-bold text-gray-500">Số tiền:</span>
            <div className="flex items-center gap-2">
              <span className="text-red-600 font-black text-base sm:text-lg">
                {amount.toLocaleString("vi-VN")}đ
              </span>
              <button
                type="button"
                onClick={() => handleCopy("số tiền", String(amount))}
                className="p-1.5 rounded-lg bg-gray-100 hover:bg-primary-light/20 text-gray-600 hover:text-primary-dark transition-colors cursor-pointer"
                title="Sao chép số tiền"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="font-bold text-gray-500">Nội dung chuyển khoản:</span>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-lg bg-pink-50 border border-pink-200 font-mono font-black text-primary-dark">
                {transferContent}
              </span>
              <button
                type="button"
                onClick={() => handleCopy("nội dung chuyển khoản", transferContent)}
                className="p-1.5 rounded-lg bg-gray-100 hover:bg-primary-light/20 text-gray-600 hover:text-primary-dark transition-colors cursor-pointer"
                title="Sao chép nội dung chuyển khoản"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row gap-3">
        <button
          type="button"
          onClick={onBackToOrder}
          className="flex-1 py-3.5 px-4 rounded-2xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-black text-xs sm:text-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{isCheckoutMode ? "Quay lại chỉnh sửa" : "Quay lại đơn hàng"}</span>
        </button>

        <button
          type="button"
          onClick={async () => {
            setHasCheckedStatus(true);
            await onCheckPaymentStatus(order);
          }}
          disabled={isCheckingStatus}
          className={`flex-1 py-3.5 px-4 rounded-2xl font-black text-xs sm:text-sm transition-all flex items-center justify-center gap-2 shadow-lg cursor-pointer disabled:opacity-60 ${
            paymentStatusInfo.isPaid
              ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-200"
              : "btn-primary shadow-primary/20"
          }`}
        >
          <RefreshCw className={`w-4 h-4 ${isCheckingStatus ? "animate-spin" : ""}`} />
          <span>
            {isCheckingStatus
              ? "Đang kiểm tra..."
              : paymentStatusInfo.isPaid
              ? "Đã thanh toán (Kiểm tra lại)"
              : "Kiểm tra trạng thái thanh toán"}
          </span>
        </button>
      </div>
    </div>
  );
}
