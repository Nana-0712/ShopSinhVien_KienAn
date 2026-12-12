import { useState, useEffect, type Dispatch, type SetStateAction } from "react";
import { Truck, X, Search, ShieldCheck, Package, Info, Copy, Check, QrCode, RefreshCw, Smartphone, Zap, AlertCircle, Clock } from "lucide-react";
import { motion } from "../../lib/motion";
import { formatSafeDateTime, cleanImageUrl } from "../../utils/helpers";
import { isPlainObject, safeGetJsonArray } from "../../utils/storage";
import { getOrderPaymentStatusInfo, getPaymentMethodLabel, isOnlinePaymentMethod } from "../../utils/payment";
import {
  isAwaitingReceiptConfirmation,
  isReceiptConfirmedStatus,
  getOrderReceiptDeadlineMs,
  formatReceiptCountdown
} from "../../utils/orderHelpers";

export interface GuestTrackingVerificationState {
  mode: 'phone_otp' | 'order_phone_confirm';
  targetPhone: string;
  maskedPhone: string;
  orderCount: number;
  pendingOrders: any[];
  pendingPayments: any[];
  otpInput: string;
  phoneConfirmInput: string;
  error: string;
  isSendingOtp: boolean;
  isVerifying: boolean;
  resendCountdown: number;
  simulatedOtpCode?: string;
  simulatedOtpMessage?: string;
}

interface OrderTrackingModalProps {
  onClose: () => void;
  orderTrackingInput: string;
  setOrderTrackingInput: Dispatch<SetStateAction<string>>;
  handleSearchOrder: (overrideQuery?: string) => void;
  isSearchingOrder: boolean;
  hasSearchedOrder: boolean;
  orderTrackingResults: any[];
  accountLinkedNotice: string | null;
  onOpenLogin: () => void;
  showAlert: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  onConfirmReceived: (orderId: string | number) => void;
  onOpenBankPayment?: (order: any) => void;
  onCheckPaymentStatus?: (order: any) => Promise<void>;
  pendingPaymentResults?: any[];
  trackingVerification?: GuestTrackingVerificationState | null;
  setTrackingVerification?: Dispatch<SetStateAction<GuestTrackingVerificationState | null>>;
  onVerifyTrackingAccess?: () => void;
  onResendTrackingOtp?: () => void;
}

export function OrderTrackingModal({
  onClose,
  orderTrackingInput,
  setOrderTrackingInput,
  handleSearchOrder,
  isSearchingOrder,
  hasSearchedOrder,
  orderTrackingResults,
  accountLinkedNotice,
  onOpenLogin,
  showAlert,
  onConfirmReceived,
  onOpenBankPayment,
  onCheckPaymentStatus,
  pendingPaymentResults = [],
  trackingVerification = null,
  setTrackingVerification,
  onVerifyTrackingAccess,
  onResendTrackingOtp
}: OrderTrackingModalProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const hasAwaitingConfirm = orderTrackingResults.some((o) => isAwaitingReceiptConfirmation(o));

  useEffect(() => {
    if (!hasAwaitingConfirm) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [hasAwaitingConfirm]);

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="absolute inset-0 bg-black/60 backdrop-blur-md" />
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="relative bg-white w-full max-w-3xl rounded-[3rem] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
      >
        <div className="p-6 md:p-8 bg-primary-dark text-white flex justify-between items-center shrink-0">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center">
              <Truck className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className="text-xl md:text-2xl font-black uppercase tracking-wider">Tra cứu đơn hàng 🐾</h3>
              <p className="text-xs font-bold text-primary-light">Kiểm tra tình trạng vận chuyển và đơn hàng của bạn</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2.5 hover:bg-white/10 rounded-full transition-all">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6 md:p-8 overflow-y-auto custom-scrollbar flex-grow bg-gray-50 space-y-6">
          <div className="bg-white p-5 rounded-3xl shadow-sm border border-gray-100">
            <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-2">
              Mã đơn hàng hoặc Số điện thoại đặt hàng
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-grow">
                <input
                  type="text"
                  value={orderTrackingInput}
                  onChange={(e) => setOrderTrackingInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleSearchOrder(); }}
                  placeholder="Ví dụ: HNCB-123456 hoặc 0987654321..."
                  className="w-full px-5 py-3.5 pl-11 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-primary-dark focus:bg-white outline-none font-bold text-sm transition-all"
                />
                <Search className="w-4 h-4 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2" />
                {orderTrackingInput && (
                  <button
                    onClick={() => setOrderTrackingInput("")}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <button
                onClick={() => handleSearchOrder()}
                disabled={isSearchingOrder}
                className="px-8 py-3.5 bg-primary-dark text-white rounded-2xl font-black text-sm hover:bg-black transition-all shadow-md flex items-center justify-center gap-2 shrink-0 disabled:opacity-50"
              >
                {isSearchingOrder ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <Search className="w-4 h-4" />
                    <span>Tìm kiếm</span>
                  </>
                )}
              </button>
            </div>

            {(() => {
              const recentOrders = safeGetJsonArray<any>('hanachibi_guest_orders', [], isPlainObject)
                .filter((ro: any) => Boolean(ro.orderCode || ro.id));
              if (recentOrders.length === 0) return null;
              return (
                <div className="mt-3 pt-3 border-t border-gray-100 flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-bold text-gray-400">Đơn gần đây:</span>
                  {recentOrders.slice(0, 3).map((ro: any, idx: number) => (
                    <button
                      key={idx}
                      onClick={() => {
                        setOrderTrackingInput(ro.orderCode || ro.id);
                        handleSearchOrder(ro.orderCode || ro.id);
                      }}
                      className="px-2.5 py-1 bg-primary-light/10 text-primary-dark hover:bg-primary-light/20 rounded-lg text-xs font-mono font-bold transition-colors"
                    >
                      {ro.orderCode || ro.id}
                    </button>
                  ))}
                </div>
              );
            })()}
          </div>

          {hasSearchedOrder && (
            <div className="space-y-6">
              {trackingVerification ? (
                <div className="space-y-4">
                  {accountLinkedNotice && (
                    <div className="p-4 bg-primary-light/20 border border-primary-light rounded-2xl flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <Info className="w-5 h-5 text-primary-dark shrink-0" />
                        <p className="text-xs font-bold text-gray-700">{accountLinkedNotice}</p>
                      </div>
                      <button
                        type="button"
                        onClick={onOpenLogin}
                        className="shrink-0 px-4 py-2 bg-primary-dark text-white text-[11px] font-black uppercase tracking-wider rounded-xl hover:bg-primary transition-all cursor-pointer"
                      >
                        Đăng nhập
                      </button>
                    </div>
                  )}

                  <div className="bg-white rounded-3xl p-6 md:p-8 border-2 border-primary-light/40 shadow-sm space-y-5">
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 rounded-2xl bg-primary-light/20 text-primary-dark flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-6 h-6" />
                      </div>
                      <div>
                        <h4 className="text-base md:text-lg font-black text-gray-900">
                          {trackingVerification.mode === 'phone_otp'
                            ? 'Xác minh số điện thoại để xem đơn hàng'
                            : 'Xác minh thông tin đơn hàng vãng lai'}
                        </h4>
                        <p className="text-xs text-gray-600 font-medium mt-1 leading-relaxed">
                          {trackingVerification.mode === 'phone_otp'
                            ? `Tìm thấy ${trackingVerification.orderCount} đơn hàng vãng lai gắn với số điện thoại ${trackingVerification.maskedPhone}. Vui lòng nhập mã OTP 6 số gửi về số điện thoại này để xem thông tin chi tiết.`
                            : `Tìm thấy ${trackingVerification.orderCount} đơn hàng vãng lai chưa liên kết tài khoản. Vui lòng nhập số điện thoại đã dùng khi đặt hàng (gợi ý: ${trackingVerification.maskedPhone}) để xem chi tiết.`}
                        </p>
                      </div>
                    </div>

                    {trackingVerification.mode === 'phone_otp' && trackingVerification.simulatedOtpCode && (
                      <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-200 shadow-sm text-left">
                        <div className="flex items-center gap-2 mb-1.5">
                          <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
                          <span className="text-[11px] font-black uppercase tracking-wider text-amber-900 flex items-center gap-1">
                            <Smartphone className="w-3.5 h-3.5" />
                            Tin nhắn SMS (Giả lập)
                          </span>
                        </div>
                        <p className="text-xs text-amber-800 font-medium">
                          Gửi tới: <strong className="font-bold text-amber-950">{trackingVerification.targetPhone}</strong>
                        </p>
                        {trackingVerification.simulatedOtpMessage && (
                          <div className="mt-2 p-2.5 rounded-xl bg-amber-100/70 border border-amber-200/80 text-[11px] text-amber-950 font-semibold leading-relaxed">
                            {trackingVerification.simulatedOtpMessage}
                          </div>
                        )}
                        <div className="mt-2.5 flex items-center justify-between bg-white/95 p-3 rounded-xl border border-amber-200 shadow-xs">
                          <div>
                            <div className="text-[10px] text-gray-400 font-black uppercase tracking-wider">Mã xác thực OTP</div>
                            <div className="text-2xl font-black tracking-[0.25em] text-primary-dark">{trackingVerification.simulatedOtpCode}</div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(trackingVerification.simulatedOtpCode || '');
                              }}
                              className="px-2.5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-xl transition-colors flex items-center gap-1 cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" /> Chép
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (setTrackingVerification) {
                                  setTrackingVerification(prev => prev ? { ...prev, otpInput: prev.simulatedOtpCode || '', error: '' } : prev);
                                }
                              }}
                              className="px-3 py-2 bg-primary-dark hover:bg-primary text-white text-xs font-black rounded-xl transition-colors shadow-xs flex items-center gap-1 cursor-pointer"
                            >
                              <Zap className="w-3.5 h-3.5" /> Điền nhanh
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {trackingVerification.error && (
                      <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{trackingVerification.error}</span>
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row gap-2">
                      {trackingVerification.mode === 'phone_otp' ? (
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={trackingVerification.otpInput}
                          onChange={(e) => {
                            const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
                            if (setTrackingVerification) {
                              setTrackingVerification(prev => prev ? { ...prev, otpInput: digits, error: '' } : prev);
                            }
                          }}
                          onKeyDown={(e) => { if (e.key === 'Enter' && onVerifyTrackingAccess) onVerifyTrackingAccess(); }}
                          placeholder="Nhập mã OTP gồm 6 chữ số..."
                          className="flex-grow px-5 py-3.5 rounded-2xl bg-gray-50 border-2 border-gray-200 focus:border-primary-dark focus:bg-white outline-none font-black text-sm tracking-[0.2em] transition-all"
                        />
                      ) : (
                        <input
                          type="tel"
                          value={trackingVerification.phoneConfirmInput}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (setTrackingVerification) {
                              setTrackingVerification(prev => prev ? { ...prev, phoneConfirmInput: val, error: '' } : prev);
                            }
                          }}
                          onKeyDown={(e) => { if (e.key === 'Enter' && onVerifyTrackingAccess) onVerifyTrackingAccess(); }}
                          placeholder="Nhập số điện thoại đã dùng khi đặt đơn..."
                          className="flex-grow px-5 py-3.5 rounded-2xl bg-gray-50 border-2 border-gray-200 focus:border-primary-dark focus:bg-white outline-none font-bold text-sm transition-all"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => onVerifyTrackingAccess && onVerifyTrackingAccess()}
                        disabled={trackingVerification.isVerifying || trackingVerification.isSendingOtp}
                        className="px-7 py-3.5 bg-primary-dark hover:bg-black text-white rounded-2xl font-black text-xs uppercase tracking-wider transition-all shadow-md flex items-center justify-center gap-2 shrink-0 disabled:opacity-50 cursor-pointer"
                      >
                        {trackingVerification.isVerifying ? (
                          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <>
                            <ShieldCheck className="w-4 h-4" />
                            <span>Xác minh &amp; Xem đơn hàng</span>
                          </>
                        )}
                      </button>
                    </div>

                    {trackingVerification.mode === 'phone_otp' && onResendTrackingOtp && (
                      <div className="flex items-center justify-between text-xs pt-1">
                        <span className="text-gray-400 font-medium">Chưa nhận được mã OTP?</span>
                        <button
                          type="button"
                          onClick={onResendTrackingOtp}
                          disabled={trackingVerification.isSendingOtp || trackingVerification.resendCountdown > 0}
                          className="font-black text-primary-dark hover:underline disabled:text-gray-400 disabled:no-underline cursor-pointer"
                        >
                          {trackingVerification.isSendingOtp
                            ? 'Đang gửi mã...'
                            : trackingVerification.resendCountdown > 0
                              ? `Gửi lại mã (${trackingVerification.resendCountdown}s)`
                              : 'Gửi lại mã OTP'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  {pendingPaymentResults.length > 0 && (
                    <div className="space-y-3">
                      <h4 className="text-xs font-black text-amber-700 uppercase tracking-widest">
                        Giao dịch Chờ chuyển khoản ({pendingPaymentResults.length}) • Chưa tạo thành đơn hàng
                      </h4>
                      {pendingPaymentResults.map((pending) => (
                        <div key={pending.id} className="bg-amber-50/80 border-2 border-amber-200 rounded-3xl p-5 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-black text-sm text-gray-900">
                                #{pending.paymentCode || pending.orderCode || pending.id}
                              </span>
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-500 text-white">
                                Chưa thanh toán • Chưa thành đơn hàng
                              </span>
                            </div>
                            <span className="text-sm font-black text-red-600">
                              {(Number(pending.total) || 0).toLocaleString('vi-VN')}đ
                            </span>
                          </div>
                          <p className="text-xs text-amber-950 font-medium leading-relaxed">
                            Bạn chưa hoàn tất chuyển khoản cho giao dịch này nên hệ thống chưa ghi nhận thanh toán và chưa thể tạo thành đơn hàng chính thức.
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {onOpenBankPayment && (
                              <button
                                type="button"
                                onClick={() => onOpenBankPayment({ ...pending, isPendingPayment: true })}
                                className="px-4 py-2 bg-primary-dark hover:bg-primary-dark/90 text-white rounded-xl font-black text-xs shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
                              >
                                <QrCode className="w-3.5 h-3.5" /> Mở lại mã QR thanh toán
                              </button>
                            )}
                            {onCheckPaymentStatus && (
                              <button
                                type="button"
                                onClick={() => onCheckPaymentStatus({ ...pending, isPendingPayment: true })}
                                className="px-4 py-2 bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-xl font-black text-xs transition-all flex items-center gap-1.5 cursor-pointer"
                              >
                                <RefreshCw className="w-3.5 h-3.5" /> Kiểm tra trạng thái thanh toán
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {orderTrackingResults.length === 0 ? (
                    accountLinkedNotice ? (
                      <div className="text-center py-10 bg-white rounded-3xl p-8 border-2 border-primary-light/40 shadow-md">
                        <div className="w-16 h-16 bg-primary-light/20 text-primary-dark rounded-full flex items-center justify-center mx-auto mb-4">
                          <ShieldCheck className="w-8 h-8" />
                        </div>
                        <h4 className="text-lg font-black text-gray-900 mb-2">Đơn hàng đã được liên kết với tài khoản!</h4>
                        <p className="text-gray-600 text-xs font-medium max-w-md mx-auto mb-6 leading-relaxed">
                          {accountLinkedNotice}
                        </p>
                        <button
                          type="button"
                          onClick={onOpenLogin}
                          className="px-8 py-3 bg-primary-dark text-white rounded-full text-xs font-black uppercase tracking-wider hover:bg-primary transition-all shadow-lg hover:shadow-xl hover:scale-105 active:scale-95 cursor-pointer"
                        >
                          Đăng nhập để xem lịch sử mua hàng
                        </button>
                      </div>
                    ) : pendingPaymentResults.length === 0 ? (
                      <div className="text-center py-12 bg-white rounded-3xl p-8 border border-gray-100 shadow-sm">
                        <div className="w-16 h-16 bg-amber-50 text-amber-500 rounded-full flex items-center justify-center mx-auto mb-4">
                          <Package className="w-8 h-8" />
                        </div>
                        <h4 className="text-lg font-black text-gray-800 mb-1">Không tìm thấy đơn hàng</h4>
                        <p className="text-gray-500 text-xs font-medium max-w-sm mx-auto">
                          Không có đơn hàng nào khớp với "<strong>{orderTrackingInput}</strong>". Vui lòng kiểm tra lại Mã đơn hàng (HNCB-...) hoặc Số điện thoại nhận hàng nhé!
                        </p>
                      </div>
                    ) : null
                  ) : (
                    <div className="space-y-6">
                      {accountLinkedNotice && (
                        <div className="p-4 bg-primary-light/20 border border-primary-light rounded-2xl flex items-center justify-between gap-4">
                          <div className="flex items-center gap-3">
                            <Info className="w-5 h-5 text-primary-dark shrink-0" />
                            <p className="text-xs font-bold text-gray-700">{accountLinkedNotice}</p>
                          </div>
                          <button
                            type="button"
                            onClick={onOpenLogin}
                            className="shrink-0 px-4 py-2 bg-primary-dark text-white text-[11px] font-black uppercase tracking-wider rounded-xl hover:bg-primary transition-all cursor-pointer"
                          >
                            Đăng nhập
                          </button>
                        </div>
                      )}
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-black text-gray-400 uppercase tracking-widest">
                          Tìm thấy {orderTrackingResults.length} đơn hàng
                        </h4>
                        <span className="text-xs font-bold text-primary-dark">
                          Hiển thị mới nhất
                        </span>
                      </div>

                  {orderTrackingResults.map((order) => {
                    const isDelivered = isReceiptConfirmedStatus(order.status);
                    const isInTransit = order.status === 'Chờ giao hàng' || order.status === 'Đang giao hàng' || order.status === 'Đang giao';
                    const isShopMarkedDelivered = isAwaitingReceiptConfirmation(order);
                    const isShipping = isInTransit || isShopMarkedDelivered;
                    const isProcessing = order.status === 'Chờ lấy hàng';
                    const isPending = order.status === 'Chờ xác nhận';
                    const isCancelled = order.status === 'Đã hủy';
                    const receiptDeadlineMs = isShopMarkedDelivered ? getOrderReceiptDeadlineMs(order) : 0;
                    const countdownText = receiptDeadlineMs > 0 ? formatReceiptCountdown(receiptDeadlineMs, nowMs) : '';

                    return (
                      <div key={order.id} className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 space-y-6">
                        <div className="flex flex-wrap justify-between items-start gap-4 pb-4 border-b border-gray-100">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-black text-gray-400 uppercase tracking-wider">Mã đơn:</span>
                              <span className="text-base font-black text-gray-900 font-mono tracking-wide">{order.orderCode || order.id}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard.writeText(order.orderCode || order.id);
                                }}
                                className="p-1 text-gray-400 hover:text-primary-dark transition-colors"
                                title="Sao chép"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <p className="text-xs text-gray-400 font-medium mt-0.5">
                              {formatSafeDateTime(order.createdAt)}
                            </p>
                          </div>

                          <div className="flex flex-col items-end gap-1">
                            <span className={`px-4 py-1.5 rounded-full text-xs font-black uppercase tracking-wider ${
                              isDelivered ? 'bg-emerald-100 text-emerald-700' :
                              isCancelled ? 'bg-red-100 text-red-700' :
                              isShipping ? 'bg-blue-100 text-blue-700' :
                              isProcessing ? 'bg-indigo-100 text-indigo-700' :
                              'bg-amber-100 text-amber-700'
                            }`}>
                              {isShopMarkedDelivered ? 'Đã giao - Chờ xác nhận' : isShipping ? 'Đang giao hàng' : order.status}
                            </span>
                            {isShopMarkedDelivered && countdownText && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
                                <Clock className="w-3 h-3" /> Tự động xác nhận Đã giao hàng sau {countdownText}
                              </span>
                            )}
                          </div>
                        </div>

                        {!isCancelled && (
                          <div className="bg-gray-50 p-4 rounded-2xl">
                            <div className="grid grid-cols-4 gap-2 text-center relative">
                              <div className="flex flex-col items-center">
                                <div className="w-8 h-8 rounded-full bg-emerald-500 text-white flex items-center justify-center font-bold text-xs mb-1.5 shadow-sm">
                                  ✓
                                </div>
                                <span className="text-[11px] font-bold text-gray-800">Đặt hàng</span>
                                <span className="text-[9px] text-gray-400 font-medium">Thành công</span>
                              </div>

                              <div className="flex flex-col items-center">
                                <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs mb-1.5 shadow-sm ${
                                  !isPending ? 'bg-emerald-500 text-white' : 'bg-gray-200 text-gray-500'
                                }`}>
                                  {!isPending ? '✓' : '2'}
                                </div>
                                <span className={`text-[11px] font-bold ${!isPending ? 'text-gray-800' : 'text-gray-400'}`}>Chuẩn bị</span>
                                <span className="text-[9px] text-gray-400 font-medium">Đóng gói hàng</span>
                              </div>

                              <div className="flex flex-col items-center">
                                <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs mb-1.5 shadow-sm ${
                                  isShipping || isDelivered ? 'bg-emerald-500 text-white' : 'bg-gray-200 text-gray-500'
                                }`}>
                                  {isDelivered ? '✓' : (isShipping ? '🚚' : '3')}
                                </div>
                                <span className={`text-[11px] font-bold ${isShipping || isDelivered ? 'text-gray-800' : 'text-gray-400'}`}>Đang giao</span>
                                <span className="text-[9px] text-gray-400 font-medium">Vận chuyển</span>
                              </div>

                              <div className="flex flex-col items-center">
                                <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs mb-1.5 shadow-sm ${
                                  isDelivered ? 'bg-emerald-500 text-white' : 'bg-gray-200 text-gray-500'
                                }`}>
                                  {isDelivered ? '✓' : '4'}
                                </div>
                                <span className={`text-[11px] font-bold ${isDelivered ? 'text-emerald-700' : 'text-gray-400'}`}>Đã giao</span>
                                <span className="text-[9px] text-gray-400 font-medium">Hoàn tất</span>
                              </div>
                            </div>
                          </div>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs bg-gray-50 p-4 rounded-2xl">
                          <div>
                            <span className="font-black text-gray-400 uppercase tracking-widest block text-[10px] mb-1">Thông tin nhận hàng</span>
                            <p className="font-black text-gray-800">{order.customer?.name || 'Khách hàng'} • {order.customer?.phone}</p>
                            <p className="text-gray-600 mt-0.5">{order.customer?.fullAddress || order.customer?.address}</p>
                          </div>
                          <div>
                            <span className="font-black text-gray-400 uppercase tracking-widest block text-[10px] mb-1">Thanh toán &amp; Vận chuyển</span>
                            <p className="font-bold text-gray-800">
                              Thanh toán:{' '}
                              <span className="text-primary-dark font-black">
                                {getPaymentMethodLabel(order.customer?.paymentMethod || order.paymentMethod)}
                              </span>
                            </p>
                            {isOnlinePaymentMethod(order.customer?.paymentMethod || order.paymentMethod) && (
                              <p className="mt-1">
                                <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                                  getOrderPaymentStatusInfo(order).isPaid
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : 'bg-amber-100 text-amber-800'
                                }`}>
                                  {getOrderPaymentStatusInfo(order).label}
                                </span>
                              </p>
                            )}
                            <p className="text-gray-600 mt-0.5">
                              Gói cước: {order.customer?.shippingMethod === 'express' ? 'Hỏa tốc (35.000đ)' : 'Tiết kiệm (20.000đ)'}
                            </p>
                          </div>
                        </div>

                        <div className="space-y-3">
                          <span className="font-black text-gray-400 uppercase tracking-widest block text-[10px]">Sản phẩm ({order.items?.length || 0})</span>
                          {(order.items || []).map((item: any, idx: number) => (
                            <div key={idx} className="flex items-center gap-3 py-2 border-b border-gray-50 last:border-0">
                              <img
                                src={cleanImageUrl(item.product?.image || "https://picsum.photos/seed/item/100/100")}
                                className="w-12 h-12 rounded-xl object-cover border border-gray-100 shrink-0"
                                referrerPolicy="no-referrer"
                              />
                              <div className="flex-grow">
                                <p className="text-xs font-black text-gray-800">{item.product?.name || "Sản phẩm"}</p>
                                {item.selectedOptions && Object.keys(item.selectedOptions).length > 0 && (
                                  <p className="text-[10px] text-primary-dark font-bold">
                                    {Object.values(item.selectedOptions).join(', ')}
                                  </p>
                                )}
                                <p className="text-[10px] text-gray-400 font-bold">
                                  SL: {item.quantity} x {Number(item.product?.price || 0).toLocaleString('vi-VN')}đ
                                </p>
                              </div>
                              <span className="text-xs font-black text-gray-900 shrink-0">
                                {(Number(item.product?.price || 0) * (item.quantity || 1)).toLocaleString('vi-VN')}đ
                              </span>
                            </div>
                          ))}
                        </div>

                        <div className="flex flex-wrap justify-between items-center gap-4 pt-2 border-t border-gray-100">
                          <div>
                            <span className="text-xs font-bold text-gray-500 mr-2">Tổng thanh toán:</span>
                            <span className="text-xl font-black text-primary-dark">{(order.total || 0).toLocaleString('vi-VN')}đ</span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {isOnlinePaymentMethod(order.customer?.paymentMethod || order.paymentMethod) && !getOrderPaymentStatusInfo(order).isPaid && !isCancelled && (
                              <>
                                {onOpenBankPayment && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenBankPayment(order)}
                                    className="px-4 py-2 bg-primary-dark hover:bg-primary-dark/90 text-white rounded-xl font-black text-xs shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <QrCode className="w-3.5 h-3.5" /> Thanh toán QR
                                  </button>
                                )}
                                {onCheckPaymentStatus && (
                                  <button
                                    type="button"
                                    onClick={() => onCheckPaymentStatus(order)}
                                    className="px-4 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-xl font-black text-xs transition-all flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <RefreshCw className="w-3.5 h-3.5" /> Kiểm tra thanh toán
                                  </button>
                                )}
                              </>
                            )}
                            {isShipping && (
                              <button
                                type="button"
                                disabled={!isShopMarkedDelivered}
                                onClick={() => {
                                  if (!isShopMarkedDelivered) return;
                                  onConfirmReceived(order.id);
                                }}
                                title={
                                  isShopMarkedDelivered
                                    ? "Bấm để xác nhận bạn đã nhận được hàng"
                                    : "Nút sẽ mở khóa màu xanh sau khi shop bấm Đã giao hàng"
                                }
                                className={`px-5 py-2.5 rounded-xl font-black text-xs transition-all flex items-center gap-1.5 ${
                                  isShopMarkedDelivered
                                    ? 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-md cursor-pointer animate-pulse'
                                    : 'bg-gray-200 text-gray-500 cursor-not-allowed'
                                }`}
                              >
                                <Check className="w-4 h-4" /> Đã nhận hàng
                              </button>
                            )}
                            {isDelivered && (
                              <span className="text-xs font-black text-emerald-600 flex items-center gap-1 bg-emerald-50 px-3 py-1.5 rounded-xl">
                                <Check className="w-3.5 h-3.5" /> Giao hàng thành công
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
                </>
              )}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
