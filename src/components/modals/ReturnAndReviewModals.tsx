import type { Dispatch, SetStateAction } from "react";
import { X, Star, Check, Camera, Plus, Eye, Video, CheckCircle2, ExternalLink, Play, Building2, AlertCircle } from "lucide-react";
import { motion, AnimatePresence } from "../../lib/motion";
import { Product } from "../../constants";
import { formatSafeDate, formatSafeDateTime } from "../../utils/helpers";
import { VIETNAM_BANKS } from "../../utils/payment";
import { RETURN_WINDOW_MS, getOrderReturnAnchorMs } from "../../utils/orderHelpers";

export interface ReturnBankFormErrors {
  bankCode?: string;
  bankName?: string;
  accountNumber?: string;
  accountHolder?: string;
}

interface ReturnAndReviewModalsProps {
  showProductReviewSelector: any;
  setShowProductReviewSelector: Dispatch<SetStateAction<any>>;
  allReviews: any[];
  onStartReviewProduct: (product: Product, orderId: string) => void;
  showOutOfStockModal: any;
  setShowOutOfStockModal: Dispatch<SetStateAction<any>>;
  affectedOrders: any[];
  setAffectedOrders: Dispatch<SetStateAction<any[]>>;
  handleUpdateOrderStatus: (orderId: any, updates: any) => void;
  showReturnModal: any;
  setShowReturnModal: Dispatch<SetStateAction<any>>;
  returnSelectedItems: string[];
  handleToggleReturnItem: (itemId: string) => void;
  returnReason: string;
  setReturnReason: Dispatch<SetStateAction<string>>;
  returnNotes: string;
  setReturnNotes: Dispatch<SetStateAction<string>>;
  returnProofImages: string[];
  setReturnProofImages: Dispatch<SetStateAction<string[]>>;
  newProofImageInput: string;
  setNewProofImageInput: Dispatch<SetStateAction<string>>;
  returnProofVideo: string;
  setReturnProofVideo: Dispatch<SetStateAction<string>>;
  returnRefundMethod: string;
  setReturnRefundMethod: Dispatch<SetStateAction<string>>;
  returnRefundBankCode: string;
  setReturnRefundBankCode: Dispatch<SetStateAction<string>>;
  returnRefundBankName: string;
  setReturnRefundBankName: Dispatch<SetStateAction<string>>;
  returnRefundAccountNumber: string;
  setReturnRefundAccountNumber: Dispatch<SetStateAction<string>>;
  returnRefundAccountHolder: string;
  setReturnRefundAccountHolder: Dispatch<SetStateAction<string>>;
  returnBankFormErrors?: ReturnBankFormErrors;
  setReturnBankFormErrors?: Dispatch<SetStateAction<ReturnBankFormErrors>>;
  user: any;
  handleSubmitReturnRequest: () => void;
  showReturnDetailModal: any;
  setShowReturnDetailModal: Dispatch<SetStateAction<any>>;
  viewingReviewOrder: any;
  setViewingReviewOrder: Dispatch<SetStateAction<any>>;
  previewImageModal: string | null;
  setPreviewImageModal: Dispatch<SetStateAction<string | null>>;
}

export function ReturnAndReviewModals({
  showProductReviewSelector,
  setShowProductReviewSelector,
  allReviews,
  onStartReviewProduct,
  showOutOfStockModal,
  setShowOutOfStockModal,
  affectedOrders,
  setAffectedOrders,
  handleUpdateOrderStatus,
  showReturnModal,
  setShowReturnModal,
  returnSelectedItems,
  handleToggleReturnItem,
  returnReason,
  setReturnReason,
  returnNotes,
  setReturnNotes,
  returnProofImages,
  setReturnProofImages,
  newProofImageInput,
  setNewProofImageInput,
  returnProofVideo,
  setReturnProofVideo,
  returnRefundMethod,
  setReturnRefundMethod,
  returnRefundBankCode,
  setReturnRefundBankCode,
  returnRefundBankName,
  setReturnRefundBankName,
  returnRefundAccountNumber,
  setReturnRefundAccountNumber,
  returnRefundAccountHolder,
  setReturnRefundAccountHolder,
  returnBankFormErrors = {},
  setReturnBankFormErrors,
  user,
  handleSubmitReturnRequest,
  showReturnDetailModal,
  setShowReturnDetailModal,
  viewingReviewOrder,
  setViewingReviewOrder,
  previewImageModal,
  setPreviewImageModal
}: ReturnAndReviewModalsProps) {
  void returnRefundMethod;
  void setReturnRefundMethod;
  void user;
  return (
    <>
      {/* Product Review Selector Modal */}
      <AnimatePresence>
        {showProductReviewSelector && (
          <div className="fixed inset-0 z-[130] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowProductReviewSelector(null)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative bg-white w-full max-w-2xl rounded-[3rem] p-10 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
            >
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h3 className="text-2xl font-black text-gray-900 mb-1">Đánh giá sản phẩm 🌸</h3>
                  <p className="text-xs text-gray-400 font-bold">Chọn sản phẩm bạn muốn chia sẻ cảm nhận từ đơn #{showProductReviewSelector.id}</p>
                </div>
                <button
                  onClick={() => setShowProductReviewSelector(null)}
                  className="p-3 hover:bg-gray-100 rounded-full transition-all"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="overflow-y-auto space-y-4 max-h-[50vh] pr-2 custom-scrollbar">
                {(showProductReviewSelector.items || []).map((item: any, idx: number) => {
                  if (!item.product) return null;
                  const wasReviewed = allReviews.some(
                    r => r.orderId?.toString() === showProductReviewSelector.id?.toString() && r.productId?.toString() === item.product.id?.toString()
                  );
                  const existingReview = allReviews.find(
                    r => r.orderId?.toString() === showProductReviewSelector.id?.toString() && r.productId?.toString() === item.product.id?.toString()
                  );

                  return (
                    <div key={idx} className="p-4 bg-gray-50 rounded-2xl border border-gray-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                      <div className="flex items-center gap-4">
                        <img
                          src={item.product?.image || "https://picsum.photos/seed/placeholder/100/100"}
                          className="w-16 h-16 rounded-xl object-cover border border-gray-100 flex-shrink-0"
                        />
                        <div>
                          <p className="text-sm font-black text-gray-800 line-clamp-2">{item.product?.name}</p>
                          {item.selectedOptions && Object.keys(item.selectedOptions).length > 0 && (
                            <p className="text-[10px] text-primary-dark font-bold italic">
                              Phân loại: {Object.values(item.selectedOptions).join(', ')}
                            </p>
                          )}
                          <p className="text-xs text-gray-400 font-bold">Số lượng: {item.quantity}</p>
                        </div>
                      </div>

                      {wasReviewed ? (
                        <div className="flex flex-col items-end gap-1.5 flex-shrink-0 max-w-xs text-right">
                          <span className="px-3 py-1 bg-green-100 text-green-600 rounded-full text-[10px] font-black uppercase tracking-widest animate-fade-in">
                            Đã đánh giá
                          </span>
                          {existingReview && (
                            <div className="flex items-center gap-0.5 text-yellow-400">
                              {[...Array(5)].map((_, i) => (
                                <Star
                                  key={i}
                                  className={`w-3.5 h-3.5 ${i < existingReview.rating ? "fill-yellow-400" : "text-gray-200"}`}
                                />
                              ))}
                            </div>
                          )}
                          {(existingReview?.sellerReply?.text || existingReview?.sellerResponse) && (
                            <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-2.5 py-1.5 text-left font-medium line-clamp-2">
                              <strong className="font-black">Shop: </strong>
                              {existingReview.sellerReply?.text || existingReview.sellerResponse}
                            </p>
                          )}
                        </div>
                      ) : (() => {
                        const refMs = getOrderReturnAnchorMs(showProductReviewSelector);
                        const isExpired = refMs > 0 && (Date.now() - refMs) > RETURN_WINDOW_MS;
                        if (isExpired) {
                          return (
                            <span className="px-3 py-1 bg-gray-100 text-gray-400 rounded-full text-[10px] font-black uppercase tracking-widest flex-shrink-0">
                              Hết hạn đánh giá
                            </span>
                          );
                        }
                        return (
                          <button
                            onClick={() => onStartReviewProduct(item.product, showProductReviewSelector.id.toString())}
                            className="px-5 py-2.5 bg-primary-dark text-white hover:bg-black rounded-xl text-xs font-black uppercase tracking-widest shadow-md hover:shadow-lg transition-all flex-shrink-0 cursor-pointer"
                          >
                            Viết đánh giá
                          </button>
                        );
                      })()}
                    </div>
                  );
                })}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Out of Stock Modal */}
      <AnimatePresence>
        {showOutOfStockModal && (
          <div className="fixed inset-0 z-[130] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowOutOfStockModal(null)} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative bg-white w-full max-w-2xl rounded-[3rem] p-10 shadow-2xl overflow-hidden"
            >
              <div className="text-center mb-8">
                <div className="w-20 h-20 bg-red-100 text-red-500 rounded-full flex items-center justify-center mx-auto mb-6">
                  <X className="w-10 h-10" />
                </div>
                <h3 className="text-3xl font-black text-gray-900 mb-2">Sản phẩm hết hàng!</h3>
                <p className="text-gray-500 font-bold">Có {affectedOrders.length} đơn hàng đang chờ xác nhận chứa sản phẩm này.</p>
              </div>

              <div className="max-h-[40vh] overflow-y-auto mb-8 space-y-4 custom-scrollbar">
                {affectedOrders.map(order => (
                  <div key={order.id} className="p-4 bg-gray-50 rounded-2xl border border-gray-100 flex justify-between items-center">
                    <div>
                      <p className="text-sm font-black text-gray-800">#{order.orderCode || order.id} - {order.customer.name}</p>
                      <p className="text-xs text-gray-400 font-bold">{order.customer.phone}</p>
                    </div>
                    <button
                      onClick={() => {
                        handleUpdateOrderStatus(order.id, {
                          status: 'Đã hủy',
                          cancelledBy: 'Admin / Nhân viên',
                          cancelledByType: 'admin',
                          cancelReason: 'Sản phẩm hết hàng',
                          adminCancelReason: 'Sản phẩm hết hàng'
                        });
                        setAffectedOrders(prev => prev.filter(o => o.id !== order.id));
                      }}
                      className="px-4 py-2 bg-red-500 text-white text-[10px] font-black uppercase tracking-widest rounded-xl hover:bg-red-600 transition-all"
                    >
                      Hủy đơn này
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex gap-4">
                <button onClick={() => setShowOutOfStockModal(null)} className="flex-1 p-5 rounded-2xl bg-gray-100 text-gray-500 font-bold">Đóng</button>
                <button
                  onClick={() => {
                    affectedOrders.forEach(order => {
                      handleUpdateOrderStatus(order.id, {
                        status: 'Đã hủy',
                        cancelledBy: 'Admin / Nhân viên',
                        cancelledByType: 'admin',
                        cancelReason: 'Sản phẩm hết hàng',
                        adminCancelReason: 'Sản phẩm hết hàng'
                      });
                    });
                    setShowOutOfStockModal(null);
                  }}
                  className="flex-1 btn-primary bg-red-500 hover:bg-red-600"
                >
                  Hủy tất cả {affectedOrders.length} đơn
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Return Request Modal */}
      <AnimatePresence>
        {showReturnModal && showReturnModal.order && (
          <div className="fixed inset-0 z-[130] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowReturnModal(null)} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative bg-white w-full max-w-2xl rounded-[3rem] p-10 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h3 className="text-2xl font-black text-gray-900 mb-1">Yêu cầu hoàn hàng 🌸</h3>
                  <p className="text-xs text-gray-400 font-bold">Mã đơn hàng: #{showReturnModal.order.orderCode || showReturnModal.order.id}</p>
                </div>
                <button
                  onClick={() => setShowReturnModal(null)}
                  className="p-3 hover:bg-gray-100 rounded-full transition-all"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="overflow-y-auto space-y-6 pr-2 custom-scrollbar flex-grow text-left">
                <div>
                  <label className="block text-sm font-black text-gray-700 mb-3">1. Chọn sản phẩm muốn trả 📦</label>
                  <div className="space-y-3">
                    {(showReturnModal.order.items || []).map((item: any, idx: number) => {
                      if (!item.product) return null;
                      const itemId = item.product.id?.toString() || idx.toString();
                      const isSelected = returnSelectedItems.includes(itemId);
                      return (
                        <div
                          key={idx}
                          onClick={() => handleToggleReturnItem(itemId)}
                          className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex items-center justify-between ${isSelected ? 'border-primary bg-primary-light/10 shadow-sm' : 'border-gray-100 bg-gray-50'}`}
                        >
                          <div className="flex items-center gap-4">
                            <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center ${isSelected ? 'bg-primary border-primary text-white' : 'border-gray-300'}`}>
                              {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                            </div>
                            <img src={item.product.image || "https://picsum.photos/seed/placeholder/100/100"} className="w-12 h-12 rounded-xl object-cover border border-gray-200" />
                            <div>
                              <p className="text-sm font-bold text-gray-800 line-clamp-1">{item.product.name}</p>
                              <p className="text-xs text-gray-400">{(item.product.price || 0).toLocaleString('vi-VN')}đ x {item.quantity}</p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-black text-gray-700 mb-3">2. Lý do hoàn hàng 🎀</label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      "Giao sai sản phẩm",
                      "Sản phẩm bị lỗi/hỏng",
                      "Thiếu hàng",
                      "Không đúng mô tả"
                    ].map((reasonOption) => {
                      const isSelected = returnReason === reasonOption;
                      return (
                        <button
                          key={reasonOption}
                          type="button"
                          onClick={() => setReturnReason(reasonOption)}
                          className={`p-3 rounded-2xl border text-xs font-bold transition-all ${isSelected ? 'bg-[#ffb7c5] text-white border-[#ff9eaf] shadow-md' : 'bg-gray-50 text-gray-600 border-gray-100 hover:bg-gray-100'}`}
                        >
                          {reasonOption}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-black text-gray-700 mb-3">3. Chi tiết thêm (không bắt buộc) ✨</label>
                  <textarea
                    value={returnNotes}
                    onChange={(e) => setReturnNotes(e.target.value)}
                    placeholder="Vui lòng cho biết thêm lý do cụ thể..."
                    className="w-full px-5 py-4 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-primary-light focus:bg-white outline-none font-bold h-20 resize-none transition-all shadow-sm text-sm"
                  />
                </div>

                <div className="space-y-4 bg-orange-50/50 p-4 rounded-3xl border border-orange-100">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-sm font-black text-gray-800 flex items-center gap-2">
                        <span>4. Ảnh & Video minh chứng (Dạng điền link)</span>
                        <span className="text-xs bg-orange-100 text-orange-700 px-2 py-0.5 rounded-full font-bold">
                          Tối đa 5 ảnh & 1 video
                        </span>
                      </label>
                    </div>
                    <p className="text-[11px] text-gray-500 font-medium">
                      Khi dán link xong, ảnh/video sẽ hiển thị ngay bên dưới để bạn và admin kiểm tra đối soát.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-gray-700 flex items-center gap-1.5">
                        <Camera className="w-3.5 h-3.5 text-orange-600" />
                        Ảnh minh chứng ({returnProofImages.length}/5 ảnh):
                      </span>
                    </div>

                    {returnProofImages.length < 5 && (
                      <div className="flex gap-2">
                        <input
                          type="url"
                          value={newProofImageInput}
                          onChange={(e) => setNewProofImageInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              const trimmed = newProofImageInput.trim();
                              if (trimmed && returnProofImages.length < 5 && !returnProofImages.includes(trimmed)) {
                                setReturnProofImages(prev => [...prev, trimmed]);
                                setNewProofImageInput('');
                              }
                            }
                          }}
                          placeholder="Dán link ảnh (Imgur, Google Drive, Cloud, URL ảnh...)"
                          className="flex-1 px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 focus:border-orange-500 outline-none font-bold text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const trimmed = newProofImageInput.trim();
                            if (trimmed && returnProofImages.length < 5 && !returnProofImages.includes(trimmed)) {
                              setReturnProofImages(prev => [...prev, trimmed]);
                              setNewProofImageInput('');
                            }
                          }}
                          disabled={!newProofImageInput.trim() || returnProofImages.length >= 5}
                          className="px-4 py-2.5 bg-orange-500 hover:bg-orange-600 disabled:bg-gray-200 text-white font-black text-xs rounded-xl shadow-xs transition-colors shrink-0 cursor-pointer disabled:cursor-not-allowed flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" /> Thêm ảnh
                        </button>
                      </div>
                    )}

                    {returnProofImages.length > 0 && (
                      <div className="grid grid-cols-5 gap-2 pt-1">
                        {returnProofImages.map((imgUrl, idx) => (
                          <div key={idx} className="relative aspect-square rounded-xl overflow-hidden border-2 border-orange-300 bg-white group shadow-xs">
                            <img
                              src={imgUrl}
                              alt={`Minh chứng ${idx + 1}`}
                              className="w-full h-full object-cover cursor-pointer"
                              onClick={() => setPreviewImageModal(imgUrl)}
                              onError={(e) => {
                                (e.target as HTMLImageElement).src = 'https://picsum.photos/seed/broken/100/100';
                              }}
                            />
                            <button
                              type="button"
                              onClick={() => setPreviewImageModal(imgUrl)}
                              className="absolute top-1 left-1 w-5 h-5 bg-black/60 hover:bg-black text-white rounded-full flex items-center justify-center transition-transform hover:scale-110 shadow-sm cursor-pointer"
                              title="Xem phóng to ảnh"
                            >
                              <Eye className="w-3 h-3" />
                            </button>
                            <span className="absolute bottom-1 left-1 bg-black/70 text-white text-[9px] font-black px-1 rounded">
                              #{idx + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() => setReturnProofImages(prev => prev.filter((_, i) => i !== idx))}
                              className="absolute top-1 right-1 w-5 h-5 bg-red-600 hover:bg-red-700 text-white rounded-full flex items-center justify-center transition-transform hover:scale-110 shadow-sm cursor-pointer"
                              title="Xóa ảnh này"
                            >
                              <X className="w-3 h-3 stroke-[3]" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2 pt-2 border-t border-orange-200/70">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-gray-700 flex items-center gap-1.5">
                        <Video className="w-3.5 h-3.5 text-red-600" />
                        Video minh chứng (Tối đa 1 video khui kiện/lỗi):
                      </span>
                    </div>

                    <div className="relative">
                      <input
                        type="url"
                        value={returnProofVideo}
                        onChange={(e) => setReturnProofVideo(e.target.value)}
                        placeholder="Dán link video (YouTube, MP4, WebM, Google Drive...)"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 focus:border-red-500 outline-none font-bold text-xs pr-10"
                      />
                      {returnProofVideo && (
                        <button
                          type="button"
                          onClick={() => setReturnProofVideo('')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1 cursor-pointer"
                          title="Xóa link video"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {returnProofVideo.trim() && (
                      <div className="mt-2 bg-white p-2.5 rounded-2xl border border-orange-200 shadow-xs space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-bold text-gray-600">
                          <span className="flex items-center gap-1 text-emerald-700 font-black">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Đã nhận diện video:
                          </span>
                          <a
                            href={returnProofVideo}
                            target="_blank"
                            rel="noreferrer"
                            className="text-blue-600 hover:underline flex items-center gap-0.5"
                          >
                            <ExternalLink className="w-3.5 h-3.5" /> Mở link gốc
                          </a>
                        </div>

                        {(() => {
                          const trimmed = returnProofVideo.trim();
                          const ytMatch = trimmed.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
                          if (ytMatch && ytMatch[1]) {
                            return (
                              <iframe
                                src={`https://www.youtube.com/embed/${ytMatch[1]}`}
                                title="Video minh chứng"
                                className="w-full aspect-video rounded-xl border border-gray-200 max-h-48"
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                allowFullScreen
                              />
                            );
                          }
                          if (/\.(mp4|webm|mov|mkv)(\?.*)?$/i.test(trimmed)) {
                            return (
                              <video
                                src={trimmed}
                                controls
                                className="w-full max-h-48 rounded-xl bg-black border border-gray-200"
                              />
                            );
                          }
                          return (
                            <div className="p-3 bg-red-50/60 rounded-xl border border-red-200 flex items-center justify-between text-xs">
                              <span className="font-mono text-gray-700 truncate max-w-[240px]">
                                {trimmed}
                              </span>
                              <a
                                href={trimmed}
                                target="_blank"
                                rel="noreferrer"
                                className="px-3 py-1 bg-red-600 text-white rounded-lg font-black hover:bg-red-700 flex items-center gap-1 shrink-0"
                              >
                                <Play className="w-3 h-3 fill-current" /> Phát video
                              </a>
                            </div>
                          );
                        })()}
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-4 bg-gray-50 p-5 rounded-3xl border border-gray-200/80">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-sm font-black text-gray-800 flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-primary-dark" />
                      <span>5. Thông tin tài khoản nhận tiền hoàn 💰</span>
                    </label>
                    <span className="text-[10px] bg-rose-100 text-rose-700 px-2.5 py-0.5 rounded-full font-black uppercase tracking-wider">
                      Bắt buộc
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-500 font-medium">
                    Tiền hoàn sẽ được chuyển khoản trực tiếp vào tài khoản ngân hàng bạn cung cấp bên dưới.
                  </p>

                  <div className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-black text-gray-700 mb-1.5">
                        1. Chuyển khoản qua (Ngân hàng tại Việt Nam) <span className="text-red-500">*</span>
                      </label>
                      <select
                        value={returnRefundBankCode}
                        onChange={(e) => {
                          const val = e.target.value;
                          setReturnRefundBankCode(val);
                          const matched = VIETNAM_BANKS.find(b => b.bin === val);
                          if (matched && matched.bin !== "OTHER") {
                            setReturnRefundBankName(matched.shortName);
                          } else if (val !== "OTHER") {
                            setReturnRefundBankName("");
                          } else {
                            setReturnRefundBankName("");
                          }
                          setReturnBankFormErrors?.(prev => ({ ...prev, bankCode: undefined, bankName: undefined }));
                        }}
                        className={`w-full px-4 py-3 rounded-2xl bg-white border-2 outline-none font-bold text-xs text-gray-800 transition-all ${
                          returnBankFormErrors.bankCode
                            ? 'border-red-400 focus:border-red-500'
                            : 'border-gray-200 focus:border-primary-light'
                        }`}
                      >
                        <option value="">-- Chọn ngân hàng tại Việt Nam --</option>
                        {VIETNAM_BANKS.map((bank) => (
                          <option key={bank.bin} value={bank.bin}>
                            {bank.shortName} {bank.bin !== "OTHER" ? `- ${bank.name}` : ""}
                          </option>
                        ))}
                      </select>
                      {returnBankFormErrors.bankCode && (
                        <p className="text-[11px] text-red-600 font-bold mt-1 flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{returnBankFormErrors.bankCode}</span>
                        </p>
                      )}
                    </div>

                    {returnRefundBankCode === "OTHER" && (
                      <div>
                        <label className="block text-xs font-black text-gray-700 mb-1.5">
                          Tên ngân hàng tại Việt Nam <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={returnRefundBankName}
                          onChange={(e) => {
                            setReturnRefundBankName(e.target.value);
                            setReturnBankFormErrors?.(prev => ({ ...prev, bankName: undefined }));
                          }}
                          placeholder="Ví dụ: Ngân hàng Đông Á (DongA Bank), GPBank..."
                          className={`w-full px-4 py-3 rounded-2xl bg-white border-2 outline-none font-bold text-xs text-gray-800 transition-all ${
                            returnBankFormErrors.bankName
                              ? 'border-red-400 focus:border-red-500'
                              : 'border-gray-200 focus:border-primary-light'
                          }`}
                        />
                        {returnBankFormErrors.bankName && (
                          <p className="text-[11px] text-red-600 font-bold mt-1 flex items-center gap-1">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>{returnBankFormErrors.bankName}</span>
                          </p>
                        )}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-xs font-black text-gray-700 mb-1.5">
                          2. Số tài khoản <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          inputMode="text"
                          value={returnRefundAccountNumber}
                          onChange={(e) => {
                            setReturnRefundAccountNumber(e.target.value);
                            setReturnBankFormErrors?.(prev => ({ ...prev, accountNumber: undefined }));
                          }}
                          placeholder="Nhập số tài khoản..."
                          className={`w-full px-4 py-3 rounded-2xl bg-white border-2 outline-none font-mono font-black text-xs text-gray-900 transition-all ${
                            returnBankFormErrors.accountNumber
                              ? 'border-red-400 focus:border-red-500'
                              : 'border-gray-200 focus:border-primary-light'
                          }`}
                        />
                        {returnBankFormErrors.accountNumber && (
                          <p className="text-[11px] text-red-600 font-bold mt-1 flex items-center gap-1">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>{returnBankFormErrors.accountNumber}</span>
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-black text-gray-700 mb-1.5">
                          3. Tên tài khoản <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={returnRefundAccountHolder}
                          onChange={(e) => {
                            setReturnRefundAccountHolder(e.target.value);
                            setReturnBankFormErrors?.(prev => ({ ...prev, accountHolder: undefined }));
                          }}
                          placeholder="VD: NGUYEN VAN A"
                          className={`w-full px-4 py-3 rounded-2xl bg-white border-2 outline-none font-bold uppercase text-xs text-gray-900 transition-all ${
                            returnBankFormErrors.accountHolder
                              ? 'border-red-400 focus:border-red-500'
                              : 'border-gray-200 focus:border-primary-light'
                          }`}
                        />
                        {returnBankFormErrors.accountHolder && (
                          <p className="text-[11px] text-red-600 font-bold mt-1 flex items-center gap-1">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>{returnBankFormErrors.accountHolder}</span>
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex gap-4 mt-6 pt-4 border-t shrink-0">
                <button onClick={() => setShowReturnModal(null)} className="flex-1 py-4 rounded-2xl bg-gray-100 text-gray-500 font-black hover:bg-gray-200 transition-all text-sm">Đóng</button>
                <button
                  onClick={handleSubmitReturnRequest}
                  className="flex-1 py-4 btn-primary transition-all text-sm shadow-xl"
                >
                  Xác nhận gửi yêu cầu 🌸
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Return Detail Modal */}
      <AnimatePresence>
        {showReturnDetailModal && (
          <div className="fixed inset-0 z-[130] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowReturnDetailModal(null)} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative bg-white w-full max-w-2xl rounded-[3rem] p-10 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
            >
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h3 className="text-2xl font-black text-gray-900 mb-1">Theo dõi yêu cầu hoàn tiền 🔄</h3>
                  <p className="text-xs text-gray-400 font-bold">Ngày gửi: {formatSafeDate(showReturnDetailModal.createdAt)}</p>
                </div>
                <button
                  onClick={() => setShowReturnDetailModal(null)}
                  className="p-3 hover:bg-gray-100 rounded-full transition-all"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="overflow-y-auto space-y-6 pr-2 custom-scrollbar flex-grow text-left">
                <div className="p-6 bg-amber-50/50 rounded-3xl border border-amber-100/40">
                  <h4 className="text-sm font-black text-amber-800 mb-4 flex items-center gap-1">📍 Trạng thái hiện tại: {showReturnDetailModal.status}</h4>
                  <div className="space-y-4">
                    {[
                      { status: 'Chờ xử lý', label: '⏳ Yêu cầu mới gửi', desc: 'Đang đợi Shop Sinh Viên tiếp nhận & xem xét.' },
                      { status: 'Đã duyệt', label: '✅ Đã duyệt yêu cầu', desc: 'Yêu cầu của bạn hợp lệ và đã được phê duyệt.' },
                      { status: 'Đang gửi trả hàng', label: '🚚 Đang hoàn trả hàng', desc: 'Vui lòng đóng gói bưu phẩm và gửi bưu điện hoàn trả.' },
                      { status: 'Đã nhận hàng hoàn', label: '📦 Đã nhận bưu gửi', desc: 'Shop Sinh Viên đã nhận lại bưu phẩm trả hoàn từ bưu cục.' },
                      { status: 'Đã hoàn tiền', label: '💰 Hoàn tiền thành công', desc: 'Đã thực hiện hoàn tiền theo phương thức mong muốn.' },
                      { status: 'Từ chối', label: '❌ Bị từ chối bồi hoàn', desc: 'Từ chối do bằng chứng hoặc nguyên do không thích ứng.' }
                    ].map((step, idx) => {
                      const isRefusedState = showReturnDetailModal.status === 'Từ chối';
                      const isCurrent = showReturnDetailModal.status === step.status;

                      const orderList = ['Chờ xử lý', 'Đã duyệt', 'Đang gửi trả hàng', 'Đã nhận hàng hoàn', 'Đã hoàn tiền'];
                      const hasPassed = isRefusedState
                        ? (step.status === 'Chờ xử lý' || step.status === 'Từ chối')
                        : (step.status !== 'Từ chối' && orderList.indexOf(step.status) <= orderList.indexOf(showReturnDetailModal.status) && orderList.indexOf(showReturnDetailModal.status) !== -1 && orderList.indexOf(step.status) !== -1);

                      if (step.status === 'Từ chối' && !isRefusedState) return null;
                      if (isRefusedState && step.status !== 'Chờ xử lý' && step.status !== 'Từ chối') return null;

                      return (
                        <div key={idx} className="flex gap-4">
                          <div className="flex flex-col items-center">
                            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-black ${isCurrent ? 'bg-orange-500 text-white animate-pulse' : hasPassed ? 'bg-emerald-500 text-white' : 'bg-gray-200 text-gray-400'}`}>
                              {hasPassed ? <Check className="w-3.5 h-3.5 fill-current" /> : idx + 1}
                            </div>
                            {idx < 4 && !isRefusedState && <div className={`w-0.5 h-10 ${hasPassed ? 'bg-emerald-300' : 'bg-gray-100'}`} />}
                          </div>
                          <div>
                            <p className={`text-sm font-black ${isCurrent ? 'text-orange-600' : hasPassed ? 'text-gray-800' : 'text-gray-400'}`}>{step.label}</p>
                            <p className="text-[11px] text-gray-400 font-bold">{step.desc}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="border hover:shadow-sm transition-shadow p-5 rounded-2xl space-y-2">
                    <p className="text-xs text-gray-400 font-extrabold uppercase">Lý do hoàn hàng</p>
                    <p className="text-sm font-black text-gray-800">{showReturnDetailModal.reason}</p>
                    {showReturnDetailModal.notes && (
                      <p className="text-xs text-gray-500 bg-gray-50 p-3 rounded-xl italic">
                        &ldquo; {showReturnDetailModal.notes} &rdquo;
                      </p>
                    )}
                  </div>

                  <div className="border hover:shadow-sm transition-shadow p-5 rounded-2xl space-y-2.5">
                    <div>
                      <p className="text-xs text-gray-400 font-extrabold uppercase mb-1">Thông tin nhận tiền hoàn</p>
                      <p className="text-sm font-black text-primary-dark">{showReturnDetailModal.refundMethod || 'Chuyển khoản ngân hàng'}</p>
                    </div>
                    {showReturnDetailModal.refundBankInfo && (
                      <div className="bg-gray-50 rounded-xl p-3.5 border border-gray-100 space-y-1 text-xs">
                        <div className="flex justify-between gap-3">
                          <span className="text-gray-500 font-bold">Chuyển khoản qua:</span>
                          <span className="font-black text-gray-900 text-right">{showReturnDetailModal.refundBankInfo.bankName}</span>
                        </div>
                        <div className="flex justify-between gap-3">
                          <span className="text-gray-500 font-bold">Số tài khoản:</span>
                          <span className="font-mono font-black text-gray-900 text-right">{showReturnDetailModal.refundBankInfo.accountNumber}</span>
                        </div>
                        <div className="flex justify-between gap-3">
                          <span className="text-gray-500 font-bold">Tên tài khoản:</span>
                          <span className="font-black uppercase text-gray-900 text-right">{showReturnDetailModal.refundBankInfo.accountHolder}</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {((showReturnDetailModal.proofImages && showReturnDetailModal.proofImages.length > 0) || showReturnDetailModal.proofImage || showReturnDetailModal.proofVideo) && (
                    <div className="space-y-3 p-4 bg-orange-50/60 rounded-3xl border border-orange-100">
                      {((showReturnDetailModal.proofImages && showReturnDetailModal.proofImages.length > 0) || showReturnDetailModal.proofImage) && (
                        <div>
                          <p className="text-xs font-black text-orange-900 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                            <Camera className="w-3.5 h-3.5 text-orange-600" />
                            Ảnh minh chứng ({((showReturnDetailModal.proofImages || [showReturnDetailModal.proofImage]).filter(Boolean)).length} ảnh):
                          </p>
                          <div className="grid grid-cols-5 gap-2">
                            {(showReturnDetailModal.proofImages && showReturnDetailModal.proofImages.length > 0
                              ? showReturnDetailModal.proofImages
                              : [showReturnDetailModal.proofImage]
                            ).filter(Boolean).map((imgUrl: string, idx: number) => (
                              <div
                                key={idx}
                                className="relative aspect-square rounded-xl overflow-hidden border-2 border-orange-200 hover:border-orange-500 hover:scale-105 transition-all group shadow-2xs cursor-pointer"
                                onClick={() => setPreviewImageModal(imgUrl)}
                                title="Nhấp để xem trước phóng to"
                              >
                                <img
                                  src={imgUrl}
                                  alt={`Minh chứng ${idx + 1}`}
                                  className="w-full h-full object-cover"
                                  onError={(e) => {
                                    (e.target as HTMLImageElement).src = 'https://picsum.photos/seed/broken/100/100';
                                  }}
                                />
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setPreviewImageModal(imgUrl);
                                  }}
                                  className="absolute top-1 left-1 w-5 h-5 bg-black/60 hover:bg-black text-white rounded-full flex items-center justify-center transition-transform hover:scale-110 shadow-sm cursor-pointer"
                                  title="Xem trước ảnh"
                                >
                                  <Eye className="w-3 h-3" />
                                </button>
                                <span className="absolute bottom-0.5 right-0.5 bg-black/70 text-white text-[9px] font-black px-1 rounded">
                                  #{idx + 1}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {showReturnDetailModal.proofVideo && (
                        <div className="pt-2 border-t border-orange-200/60">
                          <div className="flex items-center justify-between text-xs font-black text-orange-900 mb-1.5">
                            <span className="flex items-center gap-1.5">
                              <Video className="w-3.5 h-3.5 text-red-600" />
                              Video minh chứng khui hàng / lỗi:
                            </span>
                            <a
                              href={showReturnDetailModal.proofVideo}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[11px] text-blue-600 hover:underline flex items-center gap-1"
                            >
                              <ExternalLink className="w-3 h-3" /> Mở link gốc
                            </a>
                          </div>

                          {(() => {
                            const trimmed = showReturnDetailModal.proofVideo.trim();
                            const ytMatch = trimmed.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
                            if (ytMatch && ytMatch[1]) {
                              return (
                                <iframe
                                  src={`https://www.youtube.com/embed/${ytMatch[1]}`}
                                  title="Video minh chứng"
                                  className="w-full aspect-video rounded-xl border border-orange-200 max-h-48"
                                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                  allowFullScreen
                                />
                              );
                            }
                            if (/\.(mp4|webm|mov|mkv)(\?.*)?$/i.test(trimmed)) {
                              return (
                                <video
                                  src={trimmed}
                                  controls
                                  className="w-full max-h-48 rounded-xl bg-black border border-orange-200"
                                />
                              );
                            }
                            return (
                              <div className="p-3 bg-white rounded-xl border border-orange-200 flex items-center justify-between text-xs">
                                <span className="font-mono text-gray-700 truncate max-w-[240px]">
                                  {trimmed}
                                </span>
                                <a
                                  href={trimmed}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="px-3 py-1 bg-red-600 text-white rounded-lg font-black hover:bg-red-700 flex items-center gap-1 shrink-0"
                                >
                                  <Play className="w-3 h-3 fill-current" /> Phát video
                                </a>
                              </div>
                            );
                          })()}
                        </div>
                      )}
                    </div>
                  )}

                  {showReturnDetailModal.adminNote && (
                    <div className="p-5 bg-red-50 border-2 border-red-100 rounded-3xl">
                      <p className="text-xs text-red-500 font-extrabold uppercase mb-1">Cần lưu ý từ phía Shop Sinh Viên</p>
                      <p className="text-sm font-bold text-red-800">{showReturnDetailModal.adminNote}</p>
                    </div>
                  )}

                  <div>
                    <p className="text-xs text-gray-400 font-extrabold uppercase mb-2">Sản phẩm yêu cầu bồi hoàn</p>
                    <div className="space-y-2">
                      {(showReturnDetailModal.items || []).map((item: any, idx: number) => (
                        <div key={idx} className="p-3 bg-gray-50 border rounded-2xl flex items-center gap-3">
                          <img src={item.product?.image || "https://picsum.photos/seed/placeholder/100/100"} className="w-10 h-10 object-cover rounded-lg" />
                          <div>
                            <p className="text-xs font-black text-gray-800 line-clamp-1">{item.product?.name}</p>
                            <p className="text-[10px] text-gray-400">{(item.product?.price || 0).toLocaleString('vi-VN')}đ x {item.quantity}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t shrink-0">
                <button onClick={() => setShowReturnDetailModal(null)} className="w-full py-4 rounded-2xl bg-gray-100 text-gray-500 font-black hover:bg-gray-200 transition-all text-sm">Đóng</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Viewing Review Order Modal */}
      <AnimatePresence>
        {viewingReviewOrder && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setViewingReviewOrder(null)} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative bg-white w-full max-w-2xl max-h-[85vh] rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col z-10"
            >
              <div className="p-6 bg-gradient-to-r from-primary-dark to-rose-600 text-white flex justify-between items-center">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-white/20 rounded-2xl flex items-center justify-center text-white">
                    <Star className="w-5 h-5 fill-current" />
                  </div>
                  <div>
                    <h3 className="text-lg font-black uppercase tracking-tight">Đánh Giá Của Bạn 🐾</h3>
                    <p className="text-xs text-primary-light">Đơn hàng #{viewingReviewOrder.orderCode || viewingReviewOrder.id}</p>
                  </div>
                </div>
                <button onClick={() => setViewingReviewOrder(null)} className="p-2 hover:bg-white/10 rounded-full transition-all">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto space-y-6 flex-grow custom-scrollbar">
                {(() => {
                  const orderReviews = allReviews.filter(r => r.orderId?.toString() === viewingReviewOrder.id?.toString());
                  if (orderReviews.length === 0) {
                    return (
                      <div className="text-center py-12 text-gray-400 font-bold">
                        Chưa tìm thấy bản ghi đánh giá cho đơn hàng này.
                      </div>
                    );
                  }
                  return orderReviews.map((rev, revIdx) => {
                    const matchedItem = (viewingReviewOrder.items || []).find((it: any) => String(it.product?.id) === String(rev.productId));
                    return (
                      <div key={rev.id || revIdx} className="p-5 bg-gray-50 rounded-2xl border border-gray-100 space-y-3">
                        <div className="flex items-center gap-3 pb-3 border-b border-gray-200">
                          <img
                            src={matchedItem?.product?.image || "https://picsum.photos/seed/product/100/100"}
                            className="w-12 h-12 rounded-xl object-cover border border-gray-200 shrink-0"
                          />
                          <div className="min-w-0 flex-grow">
                            <p className="text-xs font-black text-gray-900 line-clamp-1">{matchedItem?.product?.name || rev.productName || "Sản phẩm đã mua"}</p>
                            <p className="text-[10px] text-gray-400 font-bold">{formatSafeDateTime(rev.createdAt)}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              className={`w-4 h-4 ${s <= (rev.rating || 5) ? 'fill-yellow-400 text-yellow-400' : 'text-gray-200'}`}
                            />
                          ))}
                          <span className="text-xs font-black text-gray-700 ml-2">
                            {rev.rating || 5}/5 Sao
                          </span>
                        </div>

                        {rev.comment && (
                          <p className="text-xs text-gray-700 font-medium leading-relaxed bg-white p-3 rounded-xl border border-gray-100">
                            {rev.comment}
                          </p>
                        )}

                        {rev.images && rev.images.length > 0 && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {rev.images.map((img: string, i: number) => (
                              <button
                                key={i}
                                type="button"
                                onClick={() => setPreviewImageModal(img)}
                                className="w-16 h-16 rounded-xl overflow-hidden border border-gray-200 relative group cursor-pointer"
                              >
                                <img src={img} className="w-full h-full object-cover" />
                                <span className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white">
                                  <Eye className="w-4 h-4" />
                                </span>
                              </button>
                            ))}
                          </div>
                        )}

                        {(rev.sellerReply?.text || rev.sellerResponse) && (
                          <div className="bg-amber-50/80 border-l-4 border-amber-500 p-3.5 rounded-r-xl text-xs space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="font-black text-amber-900">💌 Lời cảm ơn & Phản hồi từ Shop Sinh Viên:</p>
                              {rev.sellerReply?.repliedAt && (
                                <span className="text-[10px] text-gray-400 font-semibold">
                                  {formatSafeDateTime(rev.sellerReply.repliedAt)}
                                </span>
                              )}
                            </div>
                            <p className="text-gray-700 font-medium leading-relaxed">{rev.sellerReply?.text || rev.sellerResponse}</p>
                          </div>
                        )}
                      </div>
                    );
                  });
                })()}
              </div>

              <div className="p-4 bg-gray-50 border-t border-gray-100 flex items-center justify-between gap-3">
                <span className="text-[11px] font-semibold text-gray-400 italic">
                  Đánh giá đã gửi không thể chỉnh sửa hoặc viết thêm.
                </span>
                <button
                  type="button"
                  onClick={() => setViewingReviewOrder(null)}
                  className="px-6 py-2.5 bg-gray-900 hover:bg-black text-white font-black text-xs rounded-xl transition-all cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Preview Image Lightbox */}
      <AnimatePresence>
        {previewImageModal && (
          <div
            className="fixed inset-0 z-[250] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in"
            onClick={() => setPreviewImageModal(null)}
          >
            <div
              className="relative max-w-4xl max-h-[90vh] bg-white rounded-3xl p-4 shadow-2xl flex flex-col items-center"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-full flex items-center justify-between pb-3 px-2 border-b border-gray-100">
                <span className="text-xs font-black text-gray-800 flex items-center gap-2">
                  <Eye className="w-4 h-4 text-primary-dark" />
                  Xem trước ảnh minh chứng
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewImageModal(null)}
                  className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500 hover:text-gray-900 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-2 flex items-center justify-center max-h-[75vh] overflow-hidden">
                <img
                  src={previewImageModal}
                  alt="Ảnh minh chứng"
                  className="max-w-full max-h-[72vh] object-contain rounded-2xl shadow-sm"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = 'https://picsum.photos/seed/broken/400/400';
                  }}
                />
              </div>
              <div className="pt-3 flex justify-between items-center w-full px-2">
                <a
                  href={previewImageModal}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-bold text-blue-600 hover:underline flex items-center gap-1"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Mở ảnh trong tab mới
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewImageModal(null)}
                  className="px-6 py-2 bg-gray-900 text-white rounded-xl text-xs font-black hover:bg-black transition-all cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
