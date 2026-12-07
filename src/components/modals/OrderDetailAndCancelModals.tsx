import { useState, type Dispatch, type SetStateAction } from "react";
import { ShoppingBag, X, Phone, MapPin, Check, ShieldAlert, Gift, Tag, Trash2, Minus, Plus, QrCode, RefreshCw, Truck, Sparkles } from "lucide-react";
import { motion, AnimatePresence } from "../../lib/motion";
import { cleanImageUrl } from "../../utils/helpers";
import { getOrderPaymentStatusInfo, getPaymentMethodLabel, isOnlinePaymentMethod } from "../../utils/payment";
import { evaluateVoucher, getVoucherCategory, selectOptimalVouchers } from "../../utils/vouchers";
import { getOrderCancelSource, isEffectiveCancelledOrder } from "../../utils/orderHelpers";
import { CoinSettings, calculateEarnedCoins } from "../../utils/coinsAndGreetings";

interface OrderDetailAndCancelModalsProps {
  orderDetail: any;
  setOrderDetail: Dispatch<SetStateAction<any>>;
  isAdminView: boolean;
  adminTab: string;
  handleUpdateOrderStatus: (orderId: any, updates: any) => void;
  showAlert: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  handleConfirmReceived: (orderId: any) => void;
  showOrderDetailFailedPicker: boolean;
  setShowOrderDetailFailedPicker: Dispatch<SetStateAction<boolean>>;
  orderDetailFailedReason: string;
  setOrderDetailFailedReason: Dispatch<SetStateAction<string>>;
  orderDetailFailedNote: string;
  setOrderDetailFailedNote: Dispatch<SetStateAction<string>>;
  onOpenCancelForOrder: (order: any) => void;
  showVoucherModal: boolean;
  setShowVoucherModal: Dispatch<SetStateAction<boolean>>;
  user: any;
  cartTotal: number;
  vouchers: any[];
  customerInfo: any;
  setCustomerInfo: Dispatch<SetStateAction<any>>;
  showCancelModal: { orderId: string | number; type: 'admin' | 'customer' } | null;
  setShowCancelModal: Dispatch<SetStateAction<{ orderId: string | number; type: 'admin' | 'customer' } | null>>;
  cancellingOrder: any;
  cancelStep: 'confirm' | 'reason' | 'products' | 'quick_edit_address' | 'quick_edit_items';
  setCancelStep: Dispatch<SetStateAction<'confirm' | 'reason' | 'products' | 'quick_edit_address' | 'quick_edit_items'>>;
  cancelReason: string;
  setCancelReason: Dispatch<SetStateAction<string>>;
  handleCancelOrder: () => void;
  quickEditOrderAddress: any;
  setQuickEditOrderAddress: Dispatch<SetStateAction<any>>;
  handleQuickUpdateOrderAddress: () => void;
  provinces: any[];
  districts: any[];
  wards: any[];
  quickEditOrderItems: any[];
  setQuickEditOrderItems: Dispatch<SetStateAction<any[]>>;
  handleQuickUpdateOrderItems: () => void;
  outOfStockItems: any[];
  setOutOfStockItems: Dispatch<SetStateAction<any[]>>;
  onOpenBankPayment?: (order: any) => void;
  onCheckPaymentStatus?: (order: any) => Promise<void>;
  isCheckingPaymentStatus?: boolean;
  canEditAdminOrder?: boolean;
  canCancelAdminOrder?: boolean;
  shippingFee?: number;
  itemsToCheckout?: any[];
  initialVoucherTab?: 'all' | 'product' | 'shipping';
  onVoucherManualSelect?: (category: 'product' | 'shipping', code: string) => void;
  coinSettings?: CoinSettings;
  userVoucherUsageMap?: Record<string, number>;
  onOpenProductDetail?: (product: any) => void;
  allReviews?: any[];
}

export function OrderDetailAndCancelModals({
  orderDetail,
  setOrderDetail,
  isAdminView,
  adminTab,
  handleUpdateOrderStatus,
  showAlert,
  handleConfirmReceived,
  showOrderDetailFailedPicker,
  setShowOrderDetailFailedPicker,
  orderDetailFailedReason,
  setOrderDetailFailedReason,
  orderDetailFailedNote,
  setOrderDetailFailedNote,
  onOpenCancelForOrder,
  showVoucherModal,
  setShowVoucherModal,
  user,
  cartTotal,
  vouchers,
  customerInfo,
  setCustomerInfo,
  showCancelModal,
  setShowCancelModal,
  cancellingOrder,
  cancelStep,
  setCancelStep,
  cancelReason,
  setCancelReason,
  handleCancelOrder,
  quickEditOrderAddress,
  setQuickEditOrderAddress,
  handleQuickUpdateOrderAddress,
  provinces,
  districts,
  wards,
  quickEditOrderItems,
  setQuickEditOrderItems,
  handleQuickUpdateOrderItems,
  outOfStockItems,
  setOutOfStockItems,
  onOpenBankPayment,
  onCheckPaymentStatus,
  isCheckingPaymentStatus = false,
  canEditAdminOrder = true,
  canCancelAdminOrder = true,
  shippingFee = 0,
  itemsToCheckout = [],
  initialVoucherTab = 'all',
  onVoucherManualSelect,
  coinSettings,
  userVoucherUsageMap,
  onOpenProductDetail,
  allReviews = [],
}: OrderDetailAndCancelModalsProps) {
  const [voucherTabOverride, setVoucherTabOverride] = useState<'all' | 'product' | 'shipping' | null>(null);
  const voucherTab = voucherTabOverride ?? initialVoucherTab ?? 'all';
  const [manualVoucherCode, setManualVoucherCode] = useState('');
  const [manualVoucherFeedback, setManualVoucherFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const closeVoucherModal = () => {
    setVoucherTabOverride(null);
    setManualVoucherCode('');
    setManualVoucherFeedback(null);
    setShowVoucherModal(false);
  };

  return (
    <>
      {/* Order Detail Modal */}
      <AnimatePresence>
        {orderDetail && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOrderDetail(null)} className="absolute inset-0 bg-black/60 backdrop-blur-md" />
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative bg-white w-full max-w-2xl rounded-[3rem] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="p-8 bg-primary-dark text-white flex justify-between items-center">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center text-primary-dark shadow-lg">
                    <ShoppingBag className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-black uppercase tracking-widest">Chi tiết đơn hàng 🐾</h3>
                    <p className="text-xs font-bold text-primary-light">Mã đơn: #{orderDetail.orderCode || orderDetail.id}</p>
                  </div>
                </div>
                <button onClick={() => setOrderDetail(null)} className="p-3 hover:bg-white/10 rounded-full transition-all">
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="p-8 overflow-y-auto custom-scrollbar space-y-8">
                <div className="grid grid-cols-2 gap-8">
                  <div className="space-y-4">
                    <h4 className="text-xs font-black text-gray-400 uppercase tracking-widest">Thông tin người mua</h4>
                    <div className="space-y-2">
                      <p className="font-black text-gray-900">{orderDetail.customer?.name || 'Khách hàng'}</p>
                      <p className="text-sm text-gray-500 font-bold flex items-center gap-2"><Phone className="w-4 h-4" /> {orderDetail.customer?.phone || '09xxxxxxxx'}</p>
                      <p className="text-sm text-gray-500 font-medium flex items-center gap-2"><MapPin className="w-4 h-4" /> {orderDetail.customer?.fullAddress || orderDetail.customer?.address || 'Hải Phòng'}</p>
                    </div>
                  </div>
                  <div className="space-y-4">
                    <h4 className="text-xs font-black text-gray-400 uppercase tracking-widest">Trạng thái & Thanh toán</h4>
                    {(() => {
                      const method = orderDetail.customer?.paymentMethod || orderDetail.paymentMethod || 'cod';
                      const paymentInfo = getOrderPaymentStatusInfo(orderDetail);
                      const isOnline = isOnlinePaymentMethod(method);
                      return (
                        <div className="space-y-2">
                          <p className="text-sm font-bold text-gray-900">
                            Phương thức: <span className="text-primary-dark font-black">{getPaymentMethodLabel(method)}</span>
                          </p>
                          <p className="text-sm font-bold text-gray-900">
                            Vận chuyển: <span className="text-primary-dark uppercase">{orderDetail.customer?.shippingMethod === 'express' ? 'Hỏa tốc' : 'Tiêu chuẩn'}</span>
                          </p>
                          {isOnline && (
                            <p className="text-xs font-bold text-gray-700">
                              Thanh toán:{' '}
                              <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                                paymentInfo.isPaid
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : 'bg-amber-100 text-amber-800'
                              }`}>
                                {paymentInfo.label}
                              </span>
                            </p>
                          )}
                          {isOnline && (
                            <p className="text-xs font-bold text-gray-500">
                              Nội dung CK: <span className="font-mono font-black text-gray-800">{orderDetail.paymentTransferContent || orderDetail.orderCode || orderDetail.id}</span>
                            </p>
                          )}
                          <span className={`inline-block px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest ${
                            orderDetail.status === 'Đã giao' ? 'bg-green-100 text-green-600' :
                            orderDetail.status === 'Đã hủy' ? 'bg-red-100 text-red-600' :
                            orderDetail.status === 'Trả hàng' ? 'bg-orange-100 text-orange-600' :
                            'bg-primary-light/20 text-primary-dark'
                          }`}>
                            {orderDetail.status}
                          </span>
                        </div>
                      );
                    })()}
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-black text-gray-400 uppercase tracking-widest">Sản phẩm đã mua</h4>
                    {!isAdminView && onOpenProductDetail && (
                      <span className="text-[11px] font-bold text-primary-dark">Nhấn vào sản phẩm để xem chi tiết</span>
                    )}
                  </div>
                  <div className="space-y-3">
                    {(orderDetail.items || []).map((item: any, idx: number) => {
                      const canOpenProduct = Boolean(!isAdminView && onOpenProductDetail && item?.product);
                      return (
                        <div
                          key={idx}
                          onClick={() => {
                            if (canOpenProduct) {
                              onOpenProductDetail?.(item.product);
                            }
                          }}
                          className={`flex items-center gap-4 bg-gray-50 p-4 rounded-2xl border border-gray-100 ${
                            canOpenProduct
                              ? 'cursor-pointer hover:bg-pink-50/60 hover:border-primary-light transition-all group'
                              : ''
                          }`}
                        >
                          <img src={cleanImageUrl(item.product?.image || "https://picsum.photos/seed/placeholder/100/100")} className="w-14 h-14 rounded-xl object-cover border border-gray-200 shrink-0" />
                          <div className="flex-grow min-w-0">
                            <p className={`font-bold text-gray-800 ${canOpenProduct ? 'group-hover:text-primary-dark transition-colors' : ''}`}>
                              {item.product?.name || "Sản phẩm không xác định"}
                            </p>
                            {item.selectedOptions && Object.keys(item.selectedOptions).length > 0 && (
                              <p className="text-[10px] text-primary-dark font-bold italic mb-1">
                                Phân loại: {Object.values(item.selectedOptions).join(', ')}
                              </p>
                            )}
                            <p className="text-xs text-gray-400 font-bold">{(item.product?.price || 0).toLocaleString('vi-VN')}đ x {item.quantity}</p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="font-black text-primary-dark">{((item.product?.price || 0) * item.quantity).toLocaleString('vi-VN')}đ</p>
                            {canOpenProduct && (
                              <span className="text-[10px] font-bold text-primary-dark/80 group-hover:underline">Xem chi tiết ›</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {(orderDetail.returnReason || orderDetail.status === 'Trả hàng' || orderDetail.returnRequestStatus) && (
                  <div className="p-6 bg-orange-50 rounded-3xl border-2 border-orange-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-black text-orange-800 uppercase tracking-widest flex items-center gap-1.5">
                        🔄 Chi tiết Yêu cầu Trả hàng / Hoàn tiền
                      </p>
                      {orderDetail.returnCode && (
                        <span className="font-mono text-xs font-bold bg-white px-2.5 py-0.5 rounded-full border border-orange-200 text-orange-900">
                          Mã: {orderDetail.returnCode}
                        </span>
                      )}
                    </div>
                    <div className="space-y-1.5 text-xs">
                      <p className="text-gray-900 font-bold">
                        Trạng thái yêu cầu: <span className="text-[#ee4d2d] font-black">{orderDetail.returnRequestStatus || orderDetail.status}</span>
                      </p>
                      <p className="text-gray-900 font-bold">
                        Lý do từ khách hàng: <span className="text-gray-700 font-medium">{orderDetail.returnReason || 'Sản phẩm lỗi hoặc không đúng mô tả'}</span>
                      </p>
                      {orderDetail.returnNotes && (
                        <p className="text-gray-900 font-bold">
                          Ghi chú khách hàng: <span className="text-gray-700 font-medium italic">"{orderDetail.returnNotes}"</span>
                        </p>
                      )}
                      {orderDetail.refundAmount && (
                        <p className="text-gray-900 font-bold">
                          Số tiền hoàn: <span className="text-[#ee4d2d] font-black">{Number(orderDetail.refundAmount).toLocaleString('vi-VN')}đ</span>
                        </p>
                      )}
                      {orderDetail.refundMethod && (
                        <p className="text-gray-900 font-bold">
                          Phương thức hoàn: <span className="text-gray-700 font-medium">{orderDetail.refundMethod}</span>
                        </p>
                      )}
                      {(orderDetail.proofImage || orderDetail.proofLink) && (
                        <div className="pt-2">
                          <p className="text-xs font-bold text-gray-700 mb-1">Minh chứng từ khách hàng:</p>
                          {orderDetail.proofImage && (
                            <img
                              src={orderDetail.proofImage}
                              alt="Minh chứng"
                              className="max-h-48 rounded-xl object-cover border border-orange-200"
                            />
                          )}
                          {orderDetail.proofLink && (
                            <a
                              href={orderDetail.proofLink}
                              target="_blank"
                              rel="noreferrer"
                              className="text-xs text-blue-600 underline font-bold inline-block mt-1"
                            >
                              Xem link minh chứng (Ảnh/Video)
                            </a>
                          )}
                        </div>
                      )}
                      {orderDetail.adminNote && (
                        <p className="text-rose-700 font-bold pt-1">
                          Phản hồi của Shop: {orderDetail.adminNote}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {orderDetail.failedDeliveryReason && (
                  <div className="p-6 bg-rose-50 rounded-3xl border-2 border-rose-200 space-y-1.5 text-xs">
                    <p className="text-xs font-black text-rose-800 uppercase tracking-widest">
                      ❌ Thông tin Giao hàng không thành công (Boom hàng)
                    </p>
                    <p className="font-bold text-gray-900">
                      Lý do thất bại: <span className="text-rose-700 font-black">{orderDetail.failedDeliveryReason}</span>
                    </p>
                    {orderDetail.failedDeliveryNote && (
                      <p className="font-bold text-gray-900">
                        Ghi chú giao vận: <span className="text-gray-700 font-medium">{orderDetail.failedDeliveryNote}</span>
                      </p>
                    )}
                  </div>
                )}

                {isEffectiveCancelledOrder(orderDetail) && (() => {
                  const cancelSource = getOrderCancelSource(orderDetail);
                  return (
                    <div className="p-6 bg-red-50 rounded-3xl border-2 border-red-100 space-y-1">
                      <p className="text-xs font-black text-red-400 uppercase tracking-widest mb-2">Thông tin hủy đơn</p>
                      <p className="text-sm font-bold text-red-600">
                        Người hủy: <span className="font-black">{cancelSource.actorLabel}</span>
                      </p>
                      <p className="text-sm font-bold text-red-600">
                        {cancelSource.reasonLabel} <span className="font-black">{cancelSource.reasonText}</span>
                      </p>
                      {orderDetail.outOfStockItems && orderDetail.outOfStockItems.length > 0 && (
                        <div className="mt-3">
                          <p className="text-xs font-bold text-red-400">Sản phẩm hết hàng:</p>
                          <ul className="list-disc list-inside text-xs text-red-600 font-bold mt-1">
                            {orderDetail.items.filter((item: any) => orderDetail.outOfStockItems.includes(item.product.id)).map((item: any) => (
                              <li key={item.product.id}>{item.product.name}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {(() => {
                  const orderReviews = (allReviews || []).filter(
                    (r: any) =>
                      r.orderId?.toString() === orderDetail.id?.toString() ||
                      (orderDetail.orderCode && r.orderCode === orderDetail.orderCode)
                  );
                  if (orderReviews.length === 0) return null;
                  return (
                    <div className="p-6 bg-amber-50/50 rounded-3xl border border-amber-200/80 space-y-3">
                      <p className="text-xs font-black text-amber-900 uppercase tracking-widest flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-amber-600" />
                        Đánh giá sản phẩm & Lời cảm ơn từ Shop
                      </p>
                      <div className="space-y-3">
                        {orderReviews.map((rev: any, idx: number) => {
                          const matchedItem = (orderDetail.items || []).find(
                            (it: any) => String(it.product?.id) === String(rev.productId)
                          );
                          const shopReply = rev.sellerReply?.text || rev.sellerResponse;
                          return (
                            <div key={rev.id || idx} className="bg-white p-4 rounded-2xl border border-amber-100 space-y-2 text-xs">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-black text-gray-900 line-clamp-1">
                                  {matchedItem?.product?.name || rev.productName || "Sản phẩm đã đánh giá"}
                                </span>
                                <span className="font-black text-amber-600 shrink-0">
                                  {"★".repeat(Math.min(5, Math.max(1, Math.round(Number(rev.rating) || 5))))} ({rev.rating || 5}/5)
                                </span>
                              </div>
                              {rev.comment && (
                                <p className="text-gray-700 font-medium leading-relaxed">{rev.comment}</p>
                              )}
                              {shopReply && (
                                <div className="bg-amber-50/80 border-l-4 border-amber-500 p-3 rounded-r-xl space-y-1">
                                  <p className="font-black text-amber-900">💌 Lời cảm ơn từ Shop:</p>
                                  <p className="text-gray-700 font-medium leading-relaxed">{shopReply}</p>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                <div className="pt-6 border-t space-y-2">
                  <div className="flex justify-between text-sm font-bold text-gray-400">
                    <span>Tạm tính:</span>
                    <span>{((Number(orderDetail.total) || 0) + (Number(orderDetail.discount) || 0) - (Number(orderDetail.shipping) || 0) + (Number(orderDetail.coinsUsed) || 0)).toLocaleString('vi-VN')}đ</span>
                  </div>
                  <div className="flex justify-between text-sm font-bold text-gray-400">
                    <span>Phí vận chuyển:</span>
                    <span>{(Number(orderDetail.shipping) || 0).toLocaleString('vi-VN')}đ</span>
                  </div>
                  {(Number(orderDetail.productDiscount) > 0 || Number(orderDetail.shippingDiscount) > 0) ? (
                    <>
                      {Number(orderDetail.productDiscount) > 0 && (
                        <div className="flex justify-between text-sm font-bold text-green-600">
                          <span>Mã giảm giá{orderDetail.customer?.voucher ? ` (${orderDetail.customer.voucher})` : ''}:</span>
                          <span>-{Number(orderDetail.productDiscount).toLocaleString('vi-VN')}đ</span>
                        </div>
                      )}
                      {Number(orderDetail.shippingDiscount) > 0 && (
                        <div className="flex justify-between text-sm font-bold text-emerald-600">
                          <span>Ưu đãi phí vận chuyển{orderDetail.customer?.shippingVoucher ? ` (${orderDetail.customer.shippingVoucher})` : ''}:</span>
                          <span>-{Number(orderDetail.shippingDiscount).toLocaleString('vi-VN')}đ</span>
                        </div>
                      )}
                    </>
                  ) : Number(orderDetail.discount) > 0 ? (
                    <div className="flex justify-between text-sm font-bold text-green-500">
                      <span>Giảm giá:</span>
                      <span>-{(Number(orderDetail.discount) || 0).toLocaleString('vi-VN')}đ</span>
                    </div>
                  ) : null}
                  {Number(orderDetail.coinsUsed) > 0 && (
                    <div className="flex justify-between text-sm font-bold text-pastel-yellow">
                      <span>Dùng xu:</span>
                      <span>-{(Number(orderDetail.coinsUsed) || 0).toLocaleString('vi-VN')}đ</span>
                    </div>
                  )}
                  {orderDetail.coinsRefunded && Number(orderDetail.coinsRefundedAmount || orderDetail.coinsUsed) > 0 && (
                    <div className="flex justify-between text-xs font-bold text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-200">
                      <span>Hoàn xu (giao thất bại):</span>
                      <span>+{(Number(orderDetail.coinsRefundedAmount || orderDetail.coinsUsed) || 0).toLocaleString('vi-VN')} Xu</span>
                    </div>
                  )}
                  {!orderDetail.isGuest &&
                    orderDetail.userId !== 'guest' &&
                    !isEffectiveCancelledOrder(orderDetail) &&
                    !orderDetail.isBoomed &&
                    orderDetail.status !== 'Giao không thành công' &&
                    orderDetail.status !== 'Giao hàng không thành công' &&
                    orderDetail.status !== 'Giao thất bại' &&
                    orderDetail.status !== 'Trả hàng' && (() => {
                    const isAwarded = Boolean(orderDetail.earnedCoinsAwarded);
                    const earnedXu = isAwarded
                      ? Math.max(0, Number(orderDetail.earnedCoinsAwardedAmount) || 0)
                      : calculateEarnedCoins(Number(orderDetail.total) || 0, coinSettings);
                    if (earnedXu <= 0) return null;
                    return (
                      <div className="flex justify-between text-xs font-bold text-amber-700 bg-amber-50 px-3 py-1.5 rounded-lg border border-amber-200">
                        <span>{isAwarded ? 'Xu tích lũy đã nhận:' : 'Xu tích lũy dự kiến:'}</span>
                        <span>+{earnedXu.toLocaleString('vi-VN')} Xu</span>
                      </div>
                    );
                  })()}
                  <div className="flex justify-between items-center pt-4">
                    <span className="text-lg font-black text-gray-900">Tổng cộng:</span>
                    <span className="text-3xl font-black text-primary-dark">{(Number(orderDetail.total) || 0).toLocaleString('vi-VN')}đ</span>
                  </div>
                </div>
              </div>

              <div className="p-8 bg-gray-50 border-t flex flex-wrap gap-4">
                {isAdminView && canEditAdminOrder && isOnlinePaymentMethod(orderDetail.customer?.paymentMethod || orderDetail.paymentMethod) && !getOrderPaymentStatusInfo(orderDetail).isPaid && orderDetail.status !== 'Đã hủy' && (
                  <button
                    type="button"
                    onClick={() => {
                      const upd: any = {
                        paymentStatus: 'paid',
                        paidAt: new Date().toISOString(),
                        paymentVerificationType: 'manual'
                      };
                      if (!orderDetail.status || orderDetail.status === 'Chờ xác nhận') {
                        upd.status = 'Chờ lấy hàng';
                      }
                      handleUpdateOrderStatus(orderDetail.id, upd);
                      setOrderDetail((prev: any) => prev ? { ...prev, ...upd } : null);
                    }}
                    className="flex-1 min-w-[180px] py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black transition-all shadow-lg shadow-emerald-200 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Check className="w-5 h-5" /> Xác nhận đã thanh toán
                  </button>
                )}
                {!isAdminView && (orderDetail.customer?.paymentMethod === 'bank' || orderDetail.paymentMethod === 'bank') && !getOrderPaymentStatusInfo(orderDetail).isPaid && orderDetail.status !== 'Đã hủy' && (
                  <>
                    {onOpenBankPayment && (
                      <button
                        type="button"
                        onClick={() => onOpenBankPayment(orderDetail)}
                        className="flex-1 min-w-[160px] py-4 rounded-2xl bg-primary-dark hover:bg-primary-dark/90 text-white font-black transition-all shadow-lg shadow-primary-dark/20 flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <QrCode className="w-5 h-5" /> Xem mã QR thanh toán
                      </button>
                    )}
                    {onCheckPaymentStatus && (
                      <button
                        type="button"
                        disabled={isCheckingPaymentStatus}
                        onClick={() => onCheckPaymentStatus(orderDetail)}
                        className="flex-1 min-w-[180px] py-4 rounded-2xl bg-amber-50 hover:bg-amber-100 text-amber-800 border-2 border-amber-200 font-black transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                      >
                        <RefreshCw className={`w-4 h-4 ${isCheckingPaymentStatus ? 'animate-spin' : ''}`} /> Kiểm tra thanh toán
                      </button>
                    )}
                  </>
                )}
                {isAdminView && canEditAdminOrder && orderDetail.status === 'Chờ xác nhận' && (
                  <button
                    onClick={() => handleUpdateOrderStatus(orderDetail.id, { status: 'Chờ lấy hàng' })}
                    className="flex-1 min-w-[140px] py-4 rounded-2xl bg-primary-dark text-white font-black hover:bg-primary-dark/90 transition-all shadow-lg shadow-primary-dark/20 flex items-center justify-center gap-3"
                  >
                    <Check className="w-5 h-5" /> Xác nhận đơn
                  </button>
                )}
                {isAdminView && canEditAdminOrder && adminTab.startsWith('shipping') && (orderDetail.status === 'Chờ giao hàng' || orderDetail.status === 'Đang giao hàng' || orderDetail.status === 'Đang giao') && (
                  <>
                    <button
                      onClick={() => {
                        const upd = { status: 'Đã giao đơn hàng', deliveredAt: new Date().toISOString() };
                        handleUpdateOrderStatus(orderDetail.id, upd);
                        setOrderDetail((prev: any) => prev ? { ...prev, ...upd } : null);
                        showAlert("Đã xác nhận giao hàng thành công! 🌸", "success");
                      }}
                      className="flex-1 min-w-[140px] py-4 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-black transition-all shadow-lg shadow-emerald-200 flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Check className="w-5 h-5" /> Đã giao hàng
                    </button>
                    <button
                      onClick={() => setShowOrderDetailFailedPicker(prev => !prev)}
                      className="flex-1 min-w-[160px] py-4 rounded-2xl bg-rose-50 text-rose-600 border-2 border-rose-200 hover:bg-rose-100 font-black transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <ShieldAlert className="w-5 h-5" /> {showOrderDetailFailedPicker ? "Đóng lý do" : "Giao không thành công"}
                    </button>
                  </>
                )}

                {isAdminView && canEditAdminOrder && adminTab.startsWith('shipping') && showOrderDetailFailedPicker && (
                  <div className="w-full p-4 bg-rose-50/70 border border-rose-200 rounded-3xl space-y-3 animate-fade-in text-left">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-rose-900 uppercase tracking-wider flex items-center gap-1.5">
                        <ShieldAlert className="w-4 h-4 text-rose-600" /> Chọn lý do giao không thành công:
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowOrderDetailFailedPicker(false)}
                        className="text-rose-500 hover:text-rose-800 text-xs font-bold"
                      >
                        Đóng
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {[
                        'Khách từ chối nhận (Boom hàng)',
                        'Khách không nghe máy / Thuê bao nhiều lần',
                        'Sai địa chỉ hoặc số điện thoại',
                        'Khách hẹn giao lại nhưng sau đó hủy',
                        'Lý do khác'
                      ].map(r => (
                        <label
                          key={r}
                          className={`flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-colors ${
                            orderDetailFailedReason === r
                              ? 'bg-white border-rose-400 font-bold text-rose-900 shadow-xs'
                              : 'bg-white/60 border-rose-100 text-gray-700 hover:bg-white'
                          }`}
                        >
                          <input
                            type="radio"
                            name="detailFailedReason"
                            checked={orderDetailFailedReason === r}
                            onChange={() => setOrderDetailFailedReason(r)}
                            className="accent-rose-600"
                          />
                          <span>{r}</span>
                        </label>
                      ))}
                    </div>

                    <div>
                      <input
                        type="text"
                        placeholder="Ghi chú chi tiết thêm lý do shipper báo (nếu có)..."
                        value={orderDetailFailedNote}
                        onChange={e => setOrderDetailFailedNote(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-rose-200 rounded-xl text-xs font-medium text-gray-800 outline-none focus:border-rose-500"
                      />
                    </div>

                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setShowOrderDetailFailedPicker(false)}
                        className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-xl font-bold text-xs"
                      >
                        Hủy
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const fullReason = orderDetailFailedNote.trim()
                            ? `${orderDetailFailedReason} - ${orderDetailFailedNote.trim()}`
                            : orderDetailFailedReason;
                          const upd = {
                            status: 'Giao không thành công',
                            isBoomed: true,
                            failedDeliveryReason: fullReason,
                            failedDeliveryAt: new Date().toISOString()
                          };
                          handleUpdateOrderStatus(orderDetail.id, upd);
                          setOrderDetail((prev: any) => prev ? { ...prev, ...upd } : null);
                          setShowOrderDetailFailedPicker(false);
                          showAlert(`Đã ghi nhận giao hàng thất bại: ${fullReason}`, "warning");
                        }}
                        className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold text-xs shadow-md shadow-rose-200 cursor-pointer"
                      >
                        Xác nhận ghi nhận thất bại
                      </button>
                    </div>
                  </div>
                )}

                {!isAdminView && (() => {
                  const isAwaitingShipping =
                    orderDetail.status === 'Chờ giao hàng' ||
                    orderDetail.status === 'Đang giao hàng' ||
                    orderDetail.status === 'Đang giao';
                  const isShopMarkedDelivered =
                    orderDetail.status === 'Đã giao đơn hàng' ||
                    orderDetail.status === 'Đã giao hàng';
                  if (!isAwaitingShipping && !isShopMarkedDelivered) return null;
                  return (
                    <button
                      type="button"
                      disabled={!isShopMarkedDelivered}
                      onClick={() => {
                        if (!isShopMarkedDelivered) return;
                        handleConfirmReceived(orderDetail.id);
                      }}
                      title={
                        isShopMarkedDelivered
                          ? "Bấm để xác nhận bạn đã nhận được hàng"
                          : "Nút sẽ mở khóa màu xanh sau khi shop bấm Đã giao hàng"
                      }
                      className={`flex-1 min-w-[160px] py-4 rounded-2xl font-black transition-all flex items-center justify-center gap-2 ${
                        isShopMarkedDelivered
                          ? 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-lg shadow-emerald-200 cursor-pointer animate-pulse'
                          : 'bg-gray-200 text-gray-500 cursor-not-allowed'
                      }`}
                    >
                      <Check className="w-5 h-5" /> Đã nhận hàng
                    </button>
                  );
                })()}
                {orderDetail.status !== 'Đã hủy' && (
                  isAdminView
                    ? (
                        canCancelAdminOrder &&
                        !adminTab.startsWith('shipping') &&
                        !orderDetail.handedOverToCarrier &&
                        orderDetail.status !== 'Đã giao' &&
                        orderDetail.status !== 'Đã giao đơn hàng' &&
                        orderDetail.status !== 'Đã giao hàng' &&
                        orderDetail.status !== 'Chờ giao hàng' &&
                        orderDetail.status !== 'Đang giao hàng' &&
                        orderDetail.status !== 'Đang giao' &&
                        orderDetail.status !== 'Trả hàng' &&
                        orderDetail.status !== 'Chờ xử lý' &&
                        orderDetail.status !== 'Đã hoàn tiền' &&
                        orderDetail.status !== 'Từ chối' &&
                        orderDetail.status !== 'Đã duyệt' &&
                        orderDetail.status !== 'Giao không thành công' &&
                        orderDetail.status !== 'Giao hàng không thành công' &&
                        orderDetail.status !== 'Giao thất bại' &&
                        !orderDetail.isBoomed &&
                        !orderDetail.returnRequestStatus &&
                        !orderDetail.returnReason &&
                        !orderDetail.returnCode &&
                        !orderDetail.rawReturnRequest
                      )
                    : orderDetail.status === 'Chờ xác nhận'
                ) && (
                  <button
                    onClick={() => onOpenCancelForOrder(orderDetail)}
                    className="flex-1 min-w-[140px] py-4 rounded-2xl bg-red-500 text-white font-black hover:bg-red-600 transition-all shadow-lg shadow-red-200 cursor-pointer"
                  >
                    Hủy đơn hàng
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Voucher Selector Modal */}
      <AnimatePresence>
        {showVoucherModal && user && (() => {
          const evalCtx = {
            orderTotal: cartTotal,
            shippingFee,
            items: itemsToCheckout,
            paymentMethod: customerInfo.paymentMethod,
            userUsageMap: userVoucherUsageMap,
          };
          const optimalVouchers = selectOptimalVouchers(vouchers, evalCtx);
          const productVouchers = vouchers.filter((v: any) => getVoucherCategory(v) === 'product');
          const shippingVouchers = vouchers.filter((v: any) => getVoucherCategory(v) === 'shipping');

          const handleApplyManualCode = () => {
            const cleanCode = manualVoucherCode.trim().toUpperCase();
            if (!cleanCode) {
              setManualVoucherFeedback({ type: 'error', message: 'Vui lòng nhập mã ưu đãi!' });
              return;
            }
            const matched = vouchers.find((v: any) => String(v.code || '').trim().toUpperCase() === cleanCode);
            if (!matched) {
              setManualVoucherFeedback({ type: 'error', message: `Không tìm thấy mã ưu đãi "${cleanCode}". Vui lòng kiểm tra lại!` });
              return;
            }
            const evalRes = evaluateVoucher(matched, evalCtx);
            if (!evalRes.eligible) {
              setManualVoucherFeedback({ type: 'error', message: evalRes.reason || 'Mã ưu đãi chưa đủ điều kiện áp dụng cho đơn này.' });
              return;
            }
            if (evalRes.category === 'shipping') {
              setCustomerInfo((prev: any) => ({ ...prev, shippingVoucher: matched.code }));
              onVoucherManualSelect?.('shipping', matched.code);
            } else {
              setCustomerInfo((prev: any) => ({ ...prev, voucher: matched.code }));
              onVoucherManualSelect?.('product', matched.code);
            }
            setManualVoucherCode('');
            setManualVoucherFeedback({
              type: 'success',
              message: `✓ Đã áp dụng ${evalRes.category === 'shipping' ? 'ưu đãi phí ship' : 'mã giảm giá'} ${matched.code} (-${evalRes.discountAmount.toLocaleString('vi-VN')}đ)`
            });
          };

          const renderVoucherSection = (list: any[], sectionType: 'product' | 'shipping') => {
            const isShippingSection = sectionType === 'shipping';
            const optimalCode = isShippingSection
              ? optimalVouchers.bestShippingVoucher?.code
              : optimalVouchers.bestProductVoucher?.code;
            const currentCode = isShippingSection ? customerInfo.shippingVoucher : customerInfo.voucher;

            const sortedList = [...list].sort((a, b) => {
              const ea = evaluateVoucher(a, evalCtx);
              const eb = evaluateVoucher(b, evalCtx);
              if (ea.eligible !== eb.eligible) return ea.eligible ? -1 : 1;
              return eb.discountAmount - ea.discountAmount;
            });

            return (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className={`text-xs font-black uppercase tracking-wider flex items-center gap-1.5 ${
                    isShippingSection ? 'text-emerald-700' : 'text-rose-600'
                  }`}>
                    {isShippingSection ? <Truck className="w-3.5 h-3.5" /> : <Tag className="w-3.5 h-3.5" />}
                    {isShippingSection ? 'Ưu đãi phí vận chuyển (Chọn tối đa 1)' : 'Mã giảm giá sản phẩm (Chọn tối đa 1)'}
                  </h4>
                  {currentCode && (
                    <span className="text-[11px] font-bold text-gray-500">
                      Đang chọn: <strong className="font-mono text-gray-900">{currentCode}</strong>
                    </span>
                  )}
                </div>

                {sortedList.length === 0 ? (
                  <div className="text-center py-6 bg-gray-50 rounded-2xl border border-dashed border-gray-200 text-xs text-gray-400 font-bold">
                    Chưa có mã {isShippingSection ? 'ưu đãi phí vận chuyển' : 'giảm giá sản phẩm'} nào.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {sortedList.map((v: any, index: number) => {
                      const evalRes = evaluateVoucher(v, evalCtx);
                      const isSelected = currentCode === v.code;
                      const isOptimal = Boolean(optimalCode && optimalCode === v.code && evalRes.eligible && evalRes.discountAmount > 0);
                      const isPercent = v.discountType === 'percent';
                      const maxDiscountStr = v.maxDiscountLimit && v.maxDiscount ? ` (Tối đa ${Number(v.maxDiscount).toLocaleString('vi-VN')}đ)` : '';
                      const discountText = isShippingSection
                        ? (isPercent ? `Giảm ${v.discountPercent}% phí ship${maxDiscountStr}` : `Hỗ trợ phí ship tối đa ${(v.discount || 0).toLocaleString('vi-VN')}đ`)
                        : (isPercent ? `Giảm ${v.discountPercent}%${maxDiscountStr}` : `Giảm ${(v.discount || 0).toLocaleString('vi-VN')}đ`);

                      return (
                        <div
                          key={v.id || index}
                          className={`p-4 rounded-2xl border-2 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                            isSelected
                              ? 'border-emerald-400 bg-emerald-50/50'
                              : evalRes.eligible
                                ? 'border-[#ffb7c5]/50 bg-white hover:border-[#ffb7c5]'
                                : 'border-gray-200 bg-gray-50/60 opacity-75'
                          }`}
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className={`px-2.5 py-0.5 rounded-lg font-mono font-black text-xs tracking-wider border ${
                                isShippingSection
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-[#ffb7c5]/20 text-primary-dark border-[#ffb7c5]/30'
                              }`}>
                                {v.code}
                              </span>
                              {isOptimal && (
                                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-black">
                                  <Sparkles className="w-2.5 h-2.5" /> Tốt nhất
                                </span>
                              )}
                              <span className="text-sm font-black text-gray-900">
                                {discountText}
                              </span>
                            </div>
                            {v.name && <p className="text-xs font-bold text-gray-600">{v.name}</p>}
                            <p className="text-[11px] text-gray-500 font-medium">
                              Đơn tối thiểu: <span className="font-bold text-gray-700">{(v.minOrder || 0).toLocaleString('vi-VN')}đ</span>
                              {v.expiryDate && !v.noExpiry && <span> • HSD: {v.expiryDate}</span>}
                              {v.noExpiry && <span> • Không giới hạn HSD</span>}
                              {evalRes.maxUsagePerCustomer > 0 && (
                                <span>
                                  {' '}• Tối đa {evalRes.maxUsagePerCustomer} lượt/TK (đã dùng {evalRes.userUsedCount}/{evalRes.maxUsagePerCustomer})
                                </span>
                              )}
                            </p>
                            {evalRes.eligible && evalRes.discountAmount > 0 && (
                              <p className={`text-[11px] font-bold ${isShippingSection ? 'text-emerald-700' : 'text-rose-600'}`}>
                                Áp dụng cho đơn này: giảm {evalRes.discountAmount.toLocaleString('vi-VN')}đ
                                {isShippingSection && evalRes.discountAmount < evalRes.rawDiscount ? ' (đã tối ưu theo phí ship thực tế)' : ''}
                              </p>
                            )}
                            {!evalRes.eligible && evalRes.reason && (
                              <p className={`text-[11px] font-bold ${evalRes.isExpired || evalRes.isInactive ? 'text-red-500' : 'text-orange-600'}`}>
                                ⚠️ {evalRes.reason}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {isSelected ? (
                              <button
                                type="button"
                                onClick={() => {
                                  if (isShippingSection) {
                                    setCustomerInfo((prev: any) => ({ ...prev, shippingVoucher: '' }));
                                    onVoucherManualSelect?.('shipping', '');
                                  } else {
                                    setCustomerInfo((prev: any) => ({ ...prev, voucher: '' }));
                                    onVoucherManualSelect?.('product', '');
                                  }
                                }}
                                className="px-4 py-2 text-xs font-black bg-emerald-500 text-white rounded-xl hover:bg-emerald-600 transition-all flex items-center gap-1 shadow-sm cursor-pointer"
                                title="Bấm để bỏ chọn mã này"
                              >
                                <Check className="w-3.5 h-3.5" /> Đang chọn
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={!evalRes.eligible}
                                onClick={() => {
                                  if (!evalRes.eligible) return;
                                  if (isShippingSection) {
                                    setCustomerInfo((prev: any) => ({ ...prev, shippingVoucher: v.code }));
                                    onVoucherManualSelect?.('shipping', v.code);
                                  } else {
                                    setCustomerInfo((prev: any) => ({ ...prev, voucher: v.code }));
                                    onVoucherManualSelect?.('product', v.code);
                                  }
                                  showAlert(`Đã áp dụng mã ${v.code} (-${evalRes.discountAmount.toLocaleString('vi-VN')}đ)!`, 'success');
                                  closeVoucherModal();
                                }}
                                className={`px-4 py-2 text-xs font-black rounded-xl transition-all ${
                                  evalRes.eligible
                                    ? isShippingSection
                                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-md cursor-pointer'
                                      : 'bg-[#ffb7c5] hover:bg-[#ff9eaf] text-white shadow-md cursor-pointer'
                                    : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                                }`}
                              >
                                Áp dụng
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          };

          return (
            <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={closeVoucherModal} className="absolute inset-0 bg-black/60 backdrop-blur-md" />
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className="relative bg-white w-full max-w-xl rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
              >
                <div className="p-6 bg-gradient-to-r from-[#ffb7c5] to-[#ff9eaf] text-white flex justify-between items-center">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center text-white">
                      <Gift className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-xl font-black">Ưu Đãi Của Shop 🎁</h3>
                      <p className="text-xs font-bold text-white/90">Dùng đồng thời tối đa 1 mã giảm giá &amp; 1 ưu đãi phí ship</p>
                    </div>
                  </div>
                  <button type="button" onClick={closeVoucherModal} className="p-2 hover:bg-white/20 rounded-full transition-all text-white cursor-pointer">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-6 overflow-y-auto space-y-4 custom-scrollbar">
                  {/* Phần nhập mã ưu đãi nằm ngay trong modal chọn voucher */}
                  <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-200 space-y-2">
                    <label className="block text-[11px] font-black text-gray-600 uppercase tracking-wider">
                      Nhập mã ưu đãi (Giảm giá hoặc Phí ship)
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={manualVoucherCode}
                        onChange={(e) => {
                          setManualVoucherCode(e.target.value.toUpperCase());
                          if (manualVoucherFeedback) setManualVoucherFeedback(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleApplyManualCode();
                          }
                        }}
                        placeholder="NHẬP MÃ VOUCHER..."
                        className="flex-grow px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 focus:border-primary-dark outline-none font-mono font-bold text-xs uppercase text-gray-900"
                      />
                      <button
                        type="button"
                        onClick={handleApplyManualCode}
                        className="px-4 py-2.5 rounded-xl bg-gray-900 hover:bg-black text-white font-black text-xs transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Áp dụng
                      </button>
                    </div>
                    {manualVoucherFeedback && (
                      <p className={`text-[11px] font-bold ${manualVoucherFeedback.type === 'success' ? 'text-emerald-700' : 'text-rose-600'}`}>
                        {manualVoucherFeedback.message}
                      </p>
                    )}
                  </div>

                  {/* Thông tin đơn hàng hiện tại */}
                  <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-amber-800">
                    <span>Giá trị sản phẩm: <strong className="text-sm font-black text-primary-dark">{cartTotal.toLocaleString('vi-VN')}đ</strong></span>
                    <span>Phí vận chuyển: <strong className="text-sm font-black text-gray-900">{shippingFee <= 0 ? '0đ (Miễn phí)' : `${shippingFee.toLocaleString('vi-VN')}đ`}</strong></span>
                  </div>

                  {/* Bộ lọc loại mã */}
                  <div className="flex items-center gap-1.5 bg-gray-100 p-1 rounded-2xl">
                    <button
                      type="button"
                      onClick={() => setVoucherTabOverride('all')}
                      className={`flex-1 py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer ${
                        voucherTab === 'all' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500 hover:text-gray-800'
                      }`}
                    >
                      Tất cả ({vouchers.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setVoucherTabOverride('product')}
                      className={`flex-1 py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1 ${
                        voucherTab === 'product' ? 'bg-white text-rose-600 shadow-xs' : 'text-gray-500 hover:text-gray-800'
                      }`}
                    >
                      <Tag className="w-3.5 h-3.5" /> Giảm giá ({productVouchers.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setVoucherTabOverride('shipping')}
                      className={`flex-1 py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1 ${
                        voucherTab === 'shipping' ? 'bg-white text-emerald-700 shadow-xs' : 'text-gray-500 hover:text-gray-800'
                      }`}
                    >
                      <Truck className="w-3.5 h-3.5" /> Phí ship ({shippingVouchers.length})
                    </button>
                  </div>

                  {vouchers.length === 0 ? (
                    <div className="text-center py-10 text-gray-400 font-bold">
                      <Tag className="w-10 h-10 mx-auto mb-2 opacity-40" />
                      Hiện chưa có mã ưu đãi nào.
                    </div>
                  ) : (
                    <div className="space-y-5">
                      {(voucherTab === 'all' || voucherTab === 'product') && renderVoucherSection(productVouchers, 'product')}
                      {(voucherTab === 'all' || voucherTab === 'shipping') && renderVoucherSection(shippingVouchers, 'shipping')}
                    </div>
                  )}
                </div>

                <div className="p-4 bg-gray-50 border-t flex items-center justify-between gap-2">
                  <div className="text-[11px] text-gray-500 font-bold truncate">
                    {customerInfo.voucher || customerInfo.shippingVoucher ? (
                      <span>
                        Đang chọn:{' '}
                        {[customerInfo.voucher, customerInfo.shippingVoucher].filter(Boolean).join(' + ')}
                      </span>
                    ) : (
                      <span>Chưa chọn mã ưu đãi nào</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={closeVoucherModal}
                    className="px-6 py-2.5 rounded-xl bg-gray-900 hover:bg-black text-white font-black text-xs transition-all cursor-pointer shrink-0"
                  >
                    Hoàn tất
                  </button>
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>

      {/* Cancel Order Modal */}
      <AnimatePresence>
        {showCancelModal && cancellingOrder && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowCancelModal(null)} className="absolute inset-0 bg-black/60 backdrop-blur-md" />
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative bg-white w-full max-w-md rounded-[3rem] shadow-2xl p-10"
            >
              {cancelStep === 'confirm' && (
                <div className="text-center space-y-6">
                  <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto text-red-500">
                    <Trash2 className="w-10 h-10" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-black text-gray-900">Hủy đơn hàng?</h3>
                    <p className="text-gray-400 font-bold mt-2">Bạn có chắc chắn muốn hủy đơn hàng #{showCancelModal.orderId} không?</p>
                  </div>
                  <div className="flex gap-4 pt-4">
                    <button onClick={() => setShowCancelModal(null)} className="flex-1 py-4 rounded-2xl bg-gray-100 text-gray-500 font-black">Quay lại</button>
                    <button onClick={() => setCancelStep('reason')} className="flex-1 py-4 rounded-2xl bg-red-500 text-white font-black shadow-lg shadow-red-200">Đồng ý</button>
                  </div>
                </div>
              )}

              {cancelStep === 'reason' && (
                <div className="space-y-6">
                  <div>
                    <h3 className="text-2xl font-black text-gray-900">Lý do hủy đơn</h3>
                    <p className="text-xs text-gray-400 font-bold mt-1">Chọn lý do để chúng tôi hỗ trợ bạn tốt nhất nhé 🐾</p>
                  </div>
                  <div className="space-y-3">
                    {(showCancelModal.type === 'admin'
                      ? ["Hết hàng", "Khách hàng yêu cầu hủy", "Thông tin không hợp lệ", "Đơn hàng trùng lặp"]
                      : ["Muốn thay đổi địa chỉ nhận hàng", "Muốn thay đổi sản phẩm", "Tìm thấy giá rẻ hơn", "Không còn nhu cầu mua nữa"]
                    ).map(reason => (
                      <button
                        key={reason}
                        onClick={() => {
                          if (showCancelModal.type === 'customer' && reason === 'Muốn thay đổi địa chỉ nhận hàng') {
                            setCancelReason("");
                            setCancelStep('quick_edit_address');
                          } else if (showCancelModal.type === 'customer' && reason === 'Muốn thay đổi sản phẩm') {
                            setCancelReason("");
                            setCancelStep('quick_edit_items');
                          } else {
                            setCancelReason(reason);
                            if (showCancelModal.type === 'admin' && reason === 'Hết hàng') {
                              setCancelStep('products');
                            }
                          }
                        }}
                        className={`w-full text-left px-6 py-4 rounded-2xl font-bold transition-all border-2 ${cancelReason === reason ? 'border-primary-dark bg-primary-light/10 text-primary-dark shadow-sm' : 'border-gray-100 text-gray-500 hover:bg-gray-50'}`}
                      >
                        {reason}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-4 pt-4">
                    <button onClick={() => setCancelStep('confirm')} className="flex-1 py-4 rounded-2xl bg-gray-100 text-gray-500 font-black">Quay lại</button>
                    <button
                      disabled={!cancelReason}
                      onClick={() => {
                        if (showCancelModal.type === 'admin' && cancelReason === 'Hết hàng') {
                          setCancelStep('products');
                        } else if (showCancelModal.type === 'customer' && cancelReason === 'Muốn thay đổi địa chỉ nhận hàng') {
                          setCancelReason("");
                          setCancelStep('quick_edit_address');
                        } else if (showCancelModal.type === 'customer' && cancelReason === 'Muốn thay đổi sản phẩm') {
                          setCancelReason("");
                          setCancelStep('quick_edit_items');
                        } else {
                          handleCancelOrder();
                        }
                      }}
                      className="flex-1 py-4 rounded-2xl bg-primary-dark text-white font-black shadow-lg disabled:opacity-50"
                    >
                      {showCancelModal.type === 'customer' && (cancelReason === 'Muốn thay đổi địa chỉ nhận hàng' || cancelReason === 'Muốn thay đổi sản phẩm')
                        ? 'Chỉnh sửa ngay'
                        : showCancelModal.type === 'admin' && cancelReason === 'Hết hàng'
                        ? 'Tiếp tục'
                        : 'Xác nhận hủy'}
                    </button>
                  </div>
                </div>
              )}

              {cancelStep === 'quick_edit_address' && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-xl font-black text-gray-900 flex items-center gap-2">
                      <MapPin className="w-5 h-5 text-primary-dark" /> Cập nhật địa chỉ nhận hàng
                    </h3>
                    <p className="text-xs text-gray-400 font-bold mt-1">Thay đổi thông tin nhanh mà không cần hủy đơn hàng</p>
                  </div>

                  <div className="space-y-3 max-h-[50vh] overflow-y-auto custom-scrollbar pr-1">
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Họ và tên người nhận</label>
                      <input
                        value={quickEditOrderAddress.name}
                        onChange={e => setQuickEditOrderAddress({ ...quickEditOrderAddress, name: e.target.value })}
                        className="w-full px-4 py-3 rounded-xl bg-gray-50 border-2 border-gray-100 focus:border-primary-light focus:bg-white outline-none font-bold text-sm"
                        placeholder="Họ tên người nhận"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Số điện thoại</label>
                      <input
                        value={quickEditOrderAddress.phone}
                        onChange={e => setQuickEditOrderAddress({ ...quickEditOrderAddress, phone: e.target.value })}
                        className="w-full px-4 py-3 rounded-xl bg-gray-50 border-2 border-gray-100 focus:border-primary-light focus:bg-white outline-none font-bold text-sm"
                        placeholder="Số điện thoại"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Tỉnh / Thành phố</label>
                      <select
                        value={quickEditOrderAddress.province}
                        onChange={e => setQuickEditOrderAddress({ ...quickEditOrderAddress, province: e.target.value, district: "", ward: "" })}
                        className="w-full px-4 py-3 rounded-xl bg-gray-50 border-2 border-gray-100 focus:border-primary-light focus:bg-white outline-none font-bold text-sm"
                      >
                        <option value="">Chọn Tỉnh/TP</option>
                        {provinces.map((p, idx) => <option key={`${p.code || p.name}-${idx}`} value={p.name}>{p.name}</option>)}
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Quận / Huyện</label>
                        <select
                          disabled={!quickEditOrderAddress.province}
                          value={quickEditOrderAddress.district}
                          onChange={e => setQuickEditOrderAddress({ ...quickEditOrderAddress, district: e.target.value, ward: "" })}
                          className="w-full px-3 py-3 rounded-xl bg-gray-50 border-2 border-gray-100 focus:border-primary-light focus:bg-white outline-none font-bold text-xs disabled:opacity-50"
                        >
                          <option value="">Chọn Quận/Huyện</option>
                          {districts.map((d, idx) => <option key={`${d.code || d.name}-${idx}`} value={d.name}>{d.name}</option>)}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Phường / Xã</label>
                        <select
                          disabled={!quickEditOrderAddress.district}
                          value={quickEditOrderAddress.ward}
                          onChange={e => setQuickEditOrderAddress({ ...quickEditOrderAddress, ward: e.target.value })}
                          className="w-full px-3 py-3 rounded-xl bg-gray-50 border-2 border-gray-100 focus:border-primary-light focus:bg-white outline-none font-bold text-xs disabled:opacity-50"
                        >
                          <option value="">Chọn Phường/Xã</option>
                          {wards.map((w, idx) => <option key={`${w.code || w.name}-${idx}`} value={w.name}>{w.name}</option>)}
                        </select>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Địa chỉ chi tiết</label>
                      <input
                        value={quickEditOrderAddress.address}
                        onChange={e => setQuickEditOrderAddress({ ...quickEditOrderAddress, address: e.target.value })}
                        className="w-full px-4 py-3 rounded-xl bg-gray-50 border-2 border-gray-100 focus:border-primary-light focus:bg-white outline-none font-bold text-sm"
                        placeholder="Số nhà, tên đường..."
                      />
                    </div>
                  </div>

                  <div className="flex gap-4 pt-2">
                    <button onClick={() => setCancelStep('reason')} className="flex-1 py-3.5 rounded-2xl bg-gray-100 text-gray-500 font-bold text-sm">Quay lại</button>
                    <button
                      onClick={handleQuickUpdateOrderAddress}
                      className="flex-1 py-3.5 rounded-2xl bg-primary-dark text-white font-bold text-sm shadow-lg shadow-primary-dark/20 hover:scale-[1.02] transition-transform"
                    >
                      Lưu thay đổi
                    </button>
                  </div>
                </div>
              )}

              {cancelStep === 'quick_edit_items' && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-xl font-black text-gray-900 flex items-center gap-2">
                      <ShoppingBag className="w-5 h-5 text-primary-dark" /> Thay đổi sản phẩm trong đơn
                    </h3>
                    <p className="text-xs text-gray-400 font-bold mt-1">Điều chỉnh số lượng hoặc xóa sản phẩm (đơn từ 2 món trở lên)</p>
                  </div>

                  <div className="space-y-3 max-h-[45vh] overflow-y-auto custom-scrollbar pr-1">
                    {quickEditOrderItems.map((item: any, idx: number) => (
                      <div key={idx} className="flex items-center gap-3 p-3.5 bg-gray-50 rounded-2xl border border-gray-100">
                        <img src={cleanImageUrl(item.product?.image)} className="w-12 h-12 rounded-xl object-cover shrink-0" referrerPolicy="no-referrer" />
                        <div className="flex-grow min-w-0">
                          <p className="text-xs font-black text-gray-800 truncate">{item.product?.name}</p>
                          <p className="text-[10px] text-primary-dark font-bold">{(item.product?.price || 0).toLocaleString('vi-VN')}đ</p>

                          <div className="flex items-center gap-2 mt-2">
                            <div className="flex items-center bg-white rounded-xl border border-gray-200 p-0.5">
                              <button
                                type="button"
                                onClick={() => {
                                  const newItems = [...quickEditOrderItems];
                                  if (newItems[idx].quantity > 1) {
                                    newItems[idx].quantity -= 1;
                                    setQuickEditOrderItems(newItems);
                                  }
                                }}
                                className="w-7 h-7 flex items-center justify-center text-gray-500 hover:text-primary-dark cursor-pointer"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <input
                                type="number"
                                min="1"
                                value={item.quantity}
                                onChange={(e) => {
                                  const val = Math.max(1, parseInt(e.target.value) || 1);
                                  const newItems = [...quickEditOrderItems];
                                  newItems[idx].quantity = val;
                                  setQuickEditOrderItems(newItems);
                                }}
                                className="w-10 text-center font-black text-xs outline-none bg-transparent"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const newItems = [...quickEditOrderItems];
                                  newItems[idx].quantity = Math.max(1, (newItems[idx].quantity || 1) + 1);
                                  setQuickEditOrderItems(newItems);
                                }}
                                className="w-7 h-7 flex items-center justify-center text-gray-500 hover:text-primary-dark cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        </div>

                        {quickEditOrderItems.length >= 2 ? (
                          <button
                            type="button"
                            onClick={() => {
                              const newItems = quickEditOrderItems.filter((_, i) => i !== idx);
                              setQuickEditOrderItems(newItems);
                            }}
                            className="p-2.5 text-red-500 hover:bg-red-50 rounded-xl transition-colors shrink-0"
                            title="Xóa sản phẩm này"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        ) : (
                          <span className="text-[9px] text-gray-400 font-bold italic shrink-0 max-w-[60px] text-right">
                            Món duy nhất
                          </span>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="p-3 bg-primary-light/10 rounded-2xl flex justify-between items-center text-xs">
                    <span className="font-bold text-gray-600">Tổng tiền mới dự tính:</span>
                    <span className="font-black text-primary-dark text-base">
                      {quickEditOrderItems.reduce((acc: number, it: any) => acc + (it.product?.price || 0) * it.quantity, 0).toLocaleString('vi-VN')}đ
                    </span>
                  </div>

                  <div className="flex gap-4 pt-2">
                    <button onClick={() => setCancelStep('reason')} className="flex-1 py-3.5 rounded-2xl bg-gray-100 text-gray-500 font-bold text-sm">Quay lại</button>
                    <button
                      onClick={handleQuickUpdateOrderItems}
                      className="flex-1 py-3.5 rounded-2xl bg-primary-dark text-white font-bold text-sm shadow-lg shadow-primary-dark/20 hover:scale-[1.02] transition-transform"
                    >
                      Lưu thay đổi
                    </button>
                  </div>
                </div>
              )}

              {cancelStep === 'products' && (
                <div className="space-y-8">
                  <div>
                    <h3 className="text-2xl font-black text-gray-900">Sản phẩm hết hàng</h3>
                    <p className="text-gray-400 font-bold mt-1 text-sm">Vui lòng chọn các sản phẩm đã hết hàng</p>
                  </div>
                  <div className="space-y-3 max-h-[40vh] overflow-y-auto custom-scrollbar pr-2">
                    {cancellingOrder.items.map((item: any) => (
                      <div
                        key={item.product.id}
                        onClick={() => {
                          if (outOfStockItems.includes(item.product.id)) {
                            setOutOfStockItems(outOfStockItems.filter(id => id !== item.product.id));
                          } else {
                            setOutOfStockItems([...outOfStockItems, item.product.id]);
                          }
                        }}
                        className={`flex items-center gap-4 p-4 rounded-2xl border-2 cursor-pointer transition-all ${outOfStockItems.includes(item.product.id) ? 'border-red-500 bg-red-50' : 'border-gray-100'}`}
                      >
                        <img src={item.product.image} className="w-12 h-12 rounded-xl object-cover" />
                        <div className="flex-grow">
                          <p className="text-sm font-bold text-gray-800 line-clamp-1">{item.product.name}</p>
                          <p className="text-xs text-gray-400 font-bold">Số lượng: {item.quantity}</p>
                        </div>
                        <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${outOfStockItems.includes(item.product.id) ? 'bg-red-500 border-red-500' : 'border-gray-200'}`}>
                          {outOfStockItems.includes(item.product.id) && <Check className="w-4 h-4 text-white" />}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-4 pt-4">
                    <button onClick={() => setCancelStep('reason')} className="flex-1 py-4 rounded-2xl bg-gray-100 text-gray-500 font-black">Quay lại</button>
                    <button
                      disabled={outOfStockItems.length === 0}
                      onClick={handleCancelOrder}
                      className="flex-1 py-4 rounded-2xl bg-red-500 text-white font-black shadow-lg shadow-red-200 disabled:opacity-50"
                    >
                      Xác nhận hủy
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
