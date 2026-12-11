import { useState } from "react";
import { ArrowLeft, Check, CheckCircle2, Download, ExternalLink, ShieldAlert } from "lucide-react";
import {
  buildFallbackQrUrl,
  buildOrderPaymentQrUrl,
  downloadQrImageToDevice,
  getMobilePaymentAppConfig,
  getOrderPaymentStatusInfo,
  getPaymentMethodLabel,
  isMobileDevice,
  resolveBankConfig
} from "../../utils/payment";
import { cleanImageUrl } from "../../utils/helpers";

interface BankTransferPaymentViewProps {
  order: any;
  settings: any;
  onBackToOrder: () => void;
  isCheckoutMode?: boolean;
  showAlert?: (message: string, type?: "success" | "error" | "info" | "warning") => void;
}

export function BankTransferPaymentView({
  order,
  settings,
  onBackToOrder,
  isCheckoutMode = false,
  showAlert
}: BankTransferPaymentViewProps) {
  const [qrImgFailed, setQrImgFailed] = useState(false);
  const [isSavingQr, setIsSavingQr] = useState(false);
  const [qrSaved, setQrSaved] = useState(false);

  const isPendingPreOrder = Boolean(order?.isPendingPayment || (order?.paymentStatus === 'unpaid' && !order?.orderCreated));
  const rawMethod = (order?.paymentMethod || order?.customer?.paymentMethod || 'bank').toLowerCase();
  const paymentMethodLabel = getPaymentMethodLabel(rawMethod);
  const orderCode = String(order?.paymentCode || order?.orderCode || order?.id || "");
  const transferContent = String(order?.paymentTransferContent || orderCode);
  const amount = Math.max(0, Number(order?.total) || 0);
  const paymentStatusInfo = getOrderPaymentStatusInfo(order);
  const bankConfig = resolveBankConfig(settings, order?.bankSnapshot, !paymentStatusInfo.isPaid);
  const isMobile = isMobileDevice();
  const mobileAppConfig = isMobile ? getMobilePaymentAppConfig(rawMethod) : null;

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

  const activeQrUrl = qrImgFailed ? fallbackQrUrl : primaryQrUrl;

  const handleSaveQr = async () => {
    if (isSavingQr || !activeQrUrl) return;
    setIsSavingQr(true);
    try {
      const ok = await downloadQrImageToDevice(activeQrUrl, `QR-${orderCode || "thanh-toan"}`);
      if (ok) {
        setQrSaved(true);
        window.setTimeout(() => setQrSaved(false), 2500);
      } else {
        showAlert?.("Không thể tải mã QR lúc này. Vui lòng thử lại!", "error");
      }
    } finally {
      setIsSavingQr(false);
    }
  };

  return (
    <div className="space-y-5 max-w-xl mx-auto py-1">
      {paymentStatusInfo.isPaid && (
        <div className="p-4 rounded-2xl border-2 bg-emerald-50 border-emerald-200 text-emerald-900 flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <div className="space-y-1 text-left">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-black uppercase tracking-wider">Trạng thái thanh toán:</span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase bg-emerald-600 text-white">
                {paymentStatusInfo.label}
              </span>
            </div>
            <p className="text-xs leading-relaxed font-medium">
              Giao dịch đã được xác nhận thành công và đơn hàng đã tự động duyệt sang trạng thái Chờ lấy hàng. Bạn có thể nhấn dấu X ở góc trên để đóng thông báo này.
            </p>
          </div>
        </div>
      )}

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
            src={activeQrUrl}
            alt={`Mã QR thanh toán đơn hàng ${orderCode}`}
            className="w-56 h-56 mx-auto object-contain rounded-xl"
            onError={() => {
              if (!qrImgFailed) setQrImgFailed(true);
            }}
          />
        </div>

        {mobileAppConfig && !paymentStatusInfo.isPaid && (
          <div>
            <a
              href={mobileAppConfig.deepLink}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-primary-dark hover:bg-black text-white font-black text-xs sm:text-sm shadow-md transition-all"
            >
              <ExternalLink className="w-4 h-4" />
              <span>Mở ứng dụng {mobileAppConfig.appName} để thanh toán</span>
            </a>
          </div>
        )}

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
            <span className="font-mono font-black text-primary-dark text-sm sm:text-base text-right">
              {bankConfig.bankAccountNumber || "—"}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="font-bold text-gray-500">Tên chủ tài khoản:</span>
            <span className="font-black text-gray-900 uppercase text-right">
              {bankConfig.bankAccountHolder || "—"}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-gray-100">
            <span className="font-bold text-gray-500">Số tiền:</span>
            <span className="text-red-600 font-black text-base sm:text-lg text-right">
              {amount.toLocaleString("vi-VN")}đ
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="font-bold text-gray-500">Nội dung chuyển khoản:</span>
            <span className="px-2.5 py-1 rounded-lg bg-pink-50 border border-pink-200 font-mono font-black text-primary-dark text-right">
              {transferContent}
            </span>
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
          <span>
            {paymentStatusInfo.isPaid
              ? "Xem chi tiết đơn hàng"
              : isCheckoutMode
              ? "Quay lại chỉnh sửa"
              : "Quay lại đơn hàng"}
          </span>
        </button>

        <button
          type="button"
          onClick={handleSaveQr}
          disabled={isSavingQr}
          className={`flex-1 py-3.5 px-4 rounded-2xl font-black text-xs sm:text-sm transition-all flex items-center justify-center gap-2 shadow-lg cursor-pointer disabled:opacity-60 ${
            qrSaved
              ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-200"
              : "btn-primary shadow-primary/20"
          }`}
        >
          {qrSaved ? <Check className="w-4 h-4" /> : <Download className="w-4 h-4" />}
          <span>
            {isSavingQr
              ? "Đang lưu mã QR..."
              : qrSaved
              ? "Đã lưu mã QR"
              : "Lưu mã QR"}
          </span>
        </button>
      </div>
    </div>
  );
}
