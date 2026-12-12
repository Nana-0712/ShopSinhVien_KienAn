import { useState, useEffect, type Dispatch, type SetStateAction } from "react";
import { ShoppingBag, X, Truck, RotateCcw, Check, Star, Eye, RefreshCw, QrCode, Clock, ChevronDown, ChevronUp } from "lucide-react";
import { motion } from "../../lib/motion";
import { toSafeMs, formatSafeDateTime } from "../../utils/helpers";
import { getOrderPaymentStatusInfo, isOnlinePaymentMethod } from "../../utils/payment";
import {
  RETURN_WINDOW_MS,
  isEffectiveCancelledOrder,
  isOrderModificationOnly,
  isAwaitingReceiptConfirmation,
  isReceiptConfirmedStatus,
  getOrderReceiptDeadlineMs,
  formatReceiptCountdown,
  getOrderReturnAnchorMs,
  isWithinOrderReturnWindow
} from "../../utils/orderHelpers";

interface MyOrdersModalProps {
  onClose: () => void;
  user: any;
  orders: any[];
  myOrdersTab: string;
  setMyOrdersTab: Dispatch<SetStateAction<string>>;
  returnRequests: any[];
  allReviews: any[];
  onOpenOrderTracking: () => void;
  onOpenLogin: () => void;
  onOpenCancelModal: (order: any) => void;
  onOpenReturnDetailModal: (req: any) => void;
  onOpenReturnModal: (order: any) => void;
  onConfirmReceived: (orderId: string | number) => void;
  onReviewProductsOfOrder: (order: any) => void;
  onViewOrderReview: (order: any) => void;
  onReorder: (order: any) => void;
  onOpenOrderDetail: (order: any) => void;
  onOpenBankPayment?: (order: any) => void;
}

export function MyOrdersModal({
  onClose,
  user,
  orders,
  myOrdersTab,
  setMyOrdersTab,
  returnRequests,
  allReviews,
  onOpenOrderTracking,
  onOpenLogin,
  onOpenCancelModal,
  onOpenReturnDetailModal,
  onOpenReturnModal,
  onConfirmReceived,
  onReviewProductsOfOrder,
  onViewOrderReview,
  onReorder,
  onOpenOrderDetail,
  onOpenBankPayment
}: MyOrdersModalProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [expandedOrderIds, setExpandedOrderIds] = useState<Record<string, boolean>>({});
  const hasAwaitingConfirm = orders.some(o => o.userId === user?.uid && isAwaitingReceiptConfirmation(o));

  useEffect(() => {
    if (!hasAwaitingConfirm) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [hasAwaitingConfirm]);

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="absolute inset-0 bg-black/60 backdrop-blur-md" />
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="relative bg-white w-full max-w-4xl h-[85vh] min-h-[580px] max-h-[90vh] rounded-[3rem] shadow-2xl overflow-hidden flex flex-col"
      >
        <div className="p-8 bg-primary-dark text-white flex justify-between items-center">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center text-primary-dark shadow-lg">
              <ShoppingBag className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-2xl font-black uppercase tracking-widest">Đơn hàng của tôi 🐾</h3>
              <p className="text-xs font-bold text-primary-light">Theo dõi và quản lý đơn hàng của bạn</p>
            </div>
          </div>
          <button onClick={onClose} className="p-3 hover:bg-white/10 rounded-full transition-all">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="flex-grow overflow-y-auto bg-gray-50 flex flex-col">
          <div className="bg-white border-b sticky top-0 z-10">
            <div className="flex overflow-x-auto custom-scrollbar">
              {["Tất cả", "Chờ xác nhận", "Chờ lấy hàng", "Chờ giao hàng", "Đã giao", "Trả hàng", "Đã hủy"].map(tab => (
                <button
                  key={tab}
                  onClick={() => setMyOrdersTab(tab)}
                  className={`px-6 py-4 text-xs font-black uppercase tracking-widest whitespace-nowrap transition-all border-b-4 ${myOrdersTab === tab ? 'border-primary-dark text-primary-dark' : 'border-transparent text-gray-400 hover:text-gray-600'}`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="p-8 flex-grow overflow-y-auto custom-scrollbar">
            {!user ? (
              <div className="text-center py-12 max-w-md mx-auto">
                <div className="w-20 h-20 bg-primary-light/20 text-primary-dark rounded-full flex items-center justify-center mx-auto mb-6 shadow-sm">
                  <Truck className="w-10 h-10" />
                </div>
                <h4 className="text-xl font-black text-gray-900 mb-2">Bạn chưa đăng nhập</h4>
                <p className="text-gray-500 font-medium text-sm mb-6">
                  Nếu bạn đã đặt hàng với tư cách khách vãng lai, hãy sử dụng tính năng tra cứu đơn bằng Mã đơn hoặc Số điện thoại.
                </p>
                <div className="flex flex-col gap-3 justify-center">
                  <button
                    onClick={onOpenOrderTracking}
                    className="btn-primary py-3.5 px-8 font-black flex items-center justify-center gap-2"
                  >
                    <Truck className="w-5 h-5" /> Tra cứu đơn hàng ngay
                  </button>
                  <button
                    onClick={onOpenLogin}
                    className="py-3 px-6 bg-gray-100 text-gray-700 hover:bg-gray-200 rounded-2xl font-bold text-sm transition-all"
                  >
                    Đăng nhập tài khoản
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                {orders.filter(o => {
                  if (o.userId !== user.uid) return false;
                  const isFailed = o.status === 'Giao không thành công' || o.status === 'Giao hàng không thành công' || o.status === 'Giao thất bại' || o.status === 'delivery_failed';
                  if (myOrdersTab === "Tất cả") return true;
                  if (myOrdersTab === "Đã hủy") return isEffectiveCancelledOrder(o) || isFailed;
                  if (isFailed) return false;
                  if (myOrdersTab === "Chờ xác nhận" && o.status === "Đã hủy" && isOrderModificationOnly(o)) return true;
                  if (myOrdersTab === "Chờ giao hàng") {
                    return (
                      o.status === "Chờ giao hàng" ||
                      o.status === "Đang giao hàng" ||
                      o.status === "Đang giao" ||
                      o.status === "Đã giao đơn hàng"
                    );
                  }
                  if (myOrdersTab === "Đã giao") {
                    return isReceiptConfirmedStatus(o.status);
                  }
                  return o.status === myOrdersTab;
                }).length === 0 ? (
                  <div className="text-center py-20">
                    <p className="text-gray-400 font-bold">Không tìm thấy đơn hàng nào ở mục này~</p>
                  </div>
                ) : (
                  orders
                    .filter(o => {
                      if (o.userId !== user.uid) return false;
                      const isFailed = o.status === 'Giao không thành công' || o.status === 'Giao hàng không thành công' || o.status === 'Giao thất bại' || o.status === 'delivery_failed';
                      if (myOrdersTab === "Tất cả") return true;
                      if (myOrdersTab === "Đã hủy") return isEffectiveCancelledOrder(o) || isFailed;
                      if (isFailed) return false;
                      if (myOrdersTab === "Chờ xác nhận" && o.status === "Đã hủy" && isOrderModificationOnly(o)) return true;
                      if (myOrdersTab === "Chờ giao hàng") {
                        return (
                          o.status === "Chờ giao hàng" ||
                          o.status === "Đang giao hàng" ||
                          o.status === "Đang giao" ||
                          o.status === "Đã giao đơn hàng"
                        );
                      }
                      if (myOrdersTab === "Đã giao") {
                        return isReceiptConfirmedStatus(o.status);
                      }
                      return o.status === myOrdersTab;
                    })
                    .sort((a, b) => toSafeMs(b.createdAt) - toSafeMs(a.createdAt))
                    .map(order => (
                      <div
                        key={order.id}
                        onClick={() => onOpenOrderDetail(order)}
                        className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 flex flex-col gap-4 transition-all hover:border-primary-dark/40 hover:shadow-md cursor-pointer"
                      >
                        <div className="flex justify-between items-start gap-2">
                          <div>
                            <p className="text-xs font-black text-gray-400 uppercase tracking-widest mb-1">Mã đơn: #{order.orderCode || order.id}</p>
                            <p className="text-xs text-gray-400 font-bold">{formatSafeDateTime(order.createdAt)}</p>
                          </div>
                          {(() => {
                            const isFailed = order.status === 'Giao không thành công' || order.status === 'Giao hàng không thành công' || order.status === 'Giao thất bại' || order.status === 'delivery_failed';
                            const isInTransit = order.status === 'Chờ giao hàng' || order.status === 'Đang giao hàng' || order.status === 'Đang giao';
                            const isShopDelivered = isAwaitingReceiptConfirmation(order);
                            const isCompletedDelivered = isReceiptConfirmedStatus(order.status);
                            const receiptDeadlineMs = isShopDelivered ? getOrderReceiptDeadlineMs(order) : 0;
                            const countdownText = receiptDeadlineMs > 0 ? formatReceiptCountdown(receiptDeadlineMs, nowMs) : '';
                            const method = order.customer?.paymentMethod || order.paymentMethod;
                            const paymentInfo = getOrderPaymentStatusInfo(order);
                            return (
                              <div className="flex flex-col items-end gap-1">
                                <div className="flex flex-wrap items-center justify-end gap-1.5">
                                  {isOnlinePaymentMethod(method) && order.status !== 'Đã hủy' && (
                                    <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                                      paymentInfo.isPaid ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'
                                    }`}>
                                      {paymentInfo.label}
                                    </span>
                                  )}
                                  <span className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest ${
                                    isFailed ? 'bg-red-100 text-red-600' :
                                    isCompletedDelivered ? 'bg-green-100 text-green-600' :
                                    isEffectiveCancelledOrder(order) ? 'bg-red-100 text-red-600' :
                                    isInTransit ? 'bg-blue-100 text-blue-600' :
                                    isShopDelivered ? 'bg-emerald-100 text-emerald-700' :
                                    'bg-primary-light/20 text-primary-dark'
                                  }`}>
                                    {isFailed ? 'Giao không thành công (Đã hủy)' : (order.status === 'Đã hủy' && isOrderModificationOnly(order)) ? 'Chờ xác nhận' : isShopDelivered ? 'Đã giao hàng' : isInTransit ? 'Đang giao hàng' : order.status}
                                  </span>
                                </div>
                                {isShopDelivered && countdownText && (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
                                    <Clock className="w-3 h-3" /> Tự động xác nhận Đã nhận hàng sau {countdownText}
                                  </span>
                                )}
                              </div>
                            );
                          })()}
                        </div>

                        {(() => {
                          const orderItems = Array.isArray(order.items) ? order.items : [];
                          const orderKey = String(order.id);
                          const hasMultipleItems = orderItems.length >= 2;
                          const isExpanded = Boolean(expandedOrderIds[orderKey]);
                          const visibleItems = hasMultipleItems && !isExpanded ? orderItems.slice(0, 1) : orderItems;

                          return (
                            <div className="space-y-3">
                              {visibleItems.map((item: any, idx: number) => (
                                <div key={idx} className="flex items-center gap-4">
                                  <img src={item.product?.image || "https://picsum.photos/seed/placeholder/100/100"} className="w-12 h-12 rounded-xl object-cover border border-gray-100 shrink-0" />
                                  <div className="flex-grow min-w-0">
                                    <p className="text-sm font-bold text-gray-800 line-clamp-1">{item.product?.name || "Sản phẩm không xác định"}</p>
                                    {item.selectedOptions && Object.keys(item.selectedOptions).length > 0 && (
                                      <p className="text-[10px] text-primary-dark font-bold italic truncate">
                                        Phân loại: {Object.values(item.selectedOptions).join(', ')}
                                      </p>
                                    )}
                                    <p className="text-xs text-gray-400 font-bold">{(item.product?.price || 0).toLocaleString('vi-VN')}đ x {item.quantity}</p>
                                  </div>
                                </div>
                              ))}
                              {hasMultipleItems && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setExpandedOrderIds(prev => ({
                                      ...prev,
                                      [orderKey]: !prev[orderKey]
                                    }));
                                  }}
                                  className="inline-flex items-center gap-1 text-xs font-black text-primary-dark hover:underline cursor-pointer pt-0.5"
                                >
                                  {isExpanded ? (
                                    <>
                                      <ChevronUp className="w-3.5 h-3.5" /> Thu gọn
                                    </>
                                  ) : (
                                    <>
                                      <ChevronDown className="w-3.5 h-3.5" /> Xem thêm ({orderItems.length - 1} sản phẩm)
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          );
                        })()}

                        <div className="flex justify-between items-center pt-4 border-t">
                          <div className="text-sm font-black text-primary-dark">
                            Tổng cộng: {(Number(order.total) || 0).toLocaleString('vi-VN')}đ
                          </div>
                          <div className="flex flex-wrap gap-2" onClick={(e) => e.stopPropagation()}>
                            {onOpenBankPayment && isOnlinePaymentMethod(order.customer?.paymentMethod || order.paymentMethod) && !getOrderPaymentStatusInfo(order).isPaid && order.status !== 'Đã hủy' && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onOpenBankPayment(order);
                                }}
                                className="px-3.5 py-2 text-xs font-black bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 transition-all rounded-xl flex items-center gap-1.5 cursor-pointer"
                              >
                                <QrCode className="w-3.5 h-3.5" /> Thanh toán QR
                              </button>
                            )}
                            {order.status === 'Chờ xác nhận' && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onOpenCancelModal(order);
                                }}
                                className="px-4 py-2 text-xs font-black text-red-500 hover:bg-red-50 transition-all rounded-xl border border-red-100"
                              >
                                Hủy đơn
                              </button>
                            )}
                            {(() => {
                              const existingReturnRequest = returnRequests.find(r => r.orderId?.toString() === order.id?.toString());
                              const isDelivered = isReceiptConfirmedStatus(order.status);
                              const returnAnchorMs = getOrderReturnAnchorMs(order);
                              const isWithinReturnWindow = isWithinOrderReturnWindow(order, nowMs);
                              const isWithinReviewWindow = isDelivered && returnAnchorMs > 0
                                ? (nowMs - returnAnchorMs) <= RETURN_WINDOW_MS
                                : false;
                              const isAwaitingShipping =
                                order.status === 'Chờ giao hàng' ||
                                order.status === 'Đang giao hàng' ||
                                order.status === 'Đang giao';
                              const isShopMarkedDelivered = isAwaitingReceiptConfirmation(order);
                              const canReorderCancelled =
                                order.status === 'Đã hủy' ||
                                order.status === 'Giao không thành công' ||
                                order.status === 'Giao hàng không thành công';

                              const unreviewedItems = isDelivered ? (order.items || []).filter((item: any) => {
                                if (!item.product) return false;
                                const itemId = item.product.id ? String(item.product.id) : '';
                                return !allReviews.some(
                                  r => r.orderId?.toString() === order.id?.toString() && r.productId?.toString() === itemId
                                );
                              }) : [];
                              const reviewedItems = isDelivered ? (order.items || []).filter((item: any) => {
                                if (!item.product) return false;
                                const itemId = item.product.id ? String(item.product.id) : '';
                                return allReviews.some(
                                  r => r.orderId?.toString() === order.id?.toString() && r.productId?.toString() === itemId
                                );
                              }) : [];
                              const allProductsReviewed =
                                isDelivered &&
                                (order.items || []).some((item: any) => Boolean(item.product)) &&
                                unreviewedItems.length === 0 &&
                                reviewedItems.length > 0;

                              const showDeliveredReturn =
                                !existingReturnRequest &&
                                isDelivered &&
                                isWithinReturnWindow;
                              const showDeliveredReorder =
                                !existingReturnRequest &&
                                isDelivered &&
                                (!isWithinReturnWindow || allProductsReviewed);

                              return (
                                <>
                                  {existingReturnRequest && (
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onOpenReturnDetailModal(existingReturnRequest);
                                      }}
                                      className="px-4 py-2 text-xs font-black text-orange-600 bg-orange-50 hover:bg-orange-100 border border-orange-200 rounded-xl transition-all flex items-center gap-1"
                                    >
                                      🔄 Hoàn hàng ({existingReturnRequest.status})
                                    </button>
                                  )}
                                  {showDeliveredReturn && (
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onOpenReturnModal(order);
                                      }}
                                      className="px-4 py-2 text-xs font-black bg-orange-500 hover:bg-orange-600 text-white rounded-xl shadow-md transition-all flex items-center gap-1 cursor-pointer"
                                    >
                                      <RotateCcw className="w-3.5 h-3.5" /> Trả hàng/Hoàn tiền
                                    </button>
                                  )}
                                  {(isAwaitingShipping || isShopMarkedDelivered) && (
                                    <button
                                      type="button"
                                      disabled={!isShopMarkedDelivered}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        if (!isShopMarkedDelivered) return;
                                        onConfirmReceived(order.id);
                                      }}
                                      title={
                                        isShopMarkedDelivered
                                          ? "Bấm để xác nhận bạn đã nhận được hàng"
                                          : "Nút sẽ mở khóa màu xanh sau khi shop bấm Đã giao hàng"
                                      }
                                      className={`px-4 py-2 text-xs font-black rounded-xl transition-all flex items-center gap-1.5 ${
                                        isShopMarkedDelivered
                                          ? 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-md cursor-pointer animate-pulse'
                                          : 'bg-gray-200 text-gray-500 cursor-not-allowed'
                                      }`}
                                    >
                                      <Check className="w-3.5 h-3.5" /> Đã nhận hàng
                                    </button>
                                  )}
                                  {isDelivered && unreviewedItems.length > 0 && isWithinReviewWindow && (
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onReviewProductsOfOrder(order);
                                      }}
                                      className="px-4 py-2 text-xs font-black bg-[#ffb7c5] hover:bg-[#ff9eaf] text-white rounded-xl shadow-md transition-all flex items-center gap-1 cursor-pointer"
                                      title="Đánh giá sản phẩm (Hiệu lực 7 ngày kể từ ngày nhận hàng)"
                                    >
                                      <Star className="w-3.5 h-3.5 fill-current text-white" /> Đánh giá sản phẩm
                                    </button>
                                  )}
                                  {isDelivered && reviewedItems.length > 0 && (
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onViewOrderReview(order);
                                      }}
                                      className="px-4 py-2 text-xs font-black bg-blue-500 hover:bg-blue-600 text-white rounded-xl shadow-md transition-all flex items-center gap-1 cursor-pointer"
                                      title="Xem lại đánh giá của bạn và phản hồi từ shop"
                                    >
                                      <Eye className="w-3.5 h-3.5" /> Xem đánh giá
                                    </button>
                                  )}
                                  {(showDeliveredReorder || canReorderCancelled) && (
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onReorder(order);
                                      }}
                                      className="px-4 py-2 text-xs font-black bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl shadow-md transition-all flex items-center gap-1 cursor-pointer"
                                      title="Mua lại các sản phẩm trong đơn hàng này"
                                    >
                                      <RefreshCw className="w-3.5 h-3.5" /> Mua lại
                                    </button>
                                  )}
                                </>
                              );
                            })()}
                          </div>
                        </div>
                      </div>
                    ))
                )}
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
