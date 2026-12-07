import type { Dispatch, SetStateAction } from "react";
import { Zap, X, RefreshCw, Edit3, Eye } from "lucide-react";
import { motion, AnimatePresence } from "../../lib/motion";
import { Product } from "../../constants";
import { cleanImageUrl } from "../../utils/helpers";

interface FlashSaleModalsProps {
  isFlashSaleSettingsModalOpen: boolean;
  setIsFlashSaleSettingsModalOpen: Dispatch<SetStateAction<boolean>>;
  flashSaleConfig: any;
  setFlashSaleConfig: Dispatch<SetStateAction<any>>;
  handleRepeatFlashSaleTimer: (hours: number, minutes: number) => void;
  handleSaveFlashSaleConfig: (config: any) => void;
  editingFlashSaleItem: any;
  setEditingFlashSaleItem: Dispatch<SetStateAction<any>>;
  handleUpdateFlashSaleItem: (id: any, updates: any) => void;
  showAllFlashSalesModal: boolean;
  setShowAllFlashSalesModal: Dispatch<SetStateAction<boolean>>;
  activeFlashSaleProducts: any[];
  onOpenQuickView: (product: Product) => void;
  onBuyFlashSaleNow: (product: Product) => void;
}

export function FlashSaleModals({
  isFlashSaleSettingsModalOpen,
  setIsFlashSaleSettingsModalOpen,
  flashSaleConfig,
  setFlashSaleConfig,
  handleRepeatFlashSaleTimer,
  handleSaveFlashSaleConfig,
  editingFlashSaleItem,
  setEditingFlashSaleItem,
  handleUpdateFlashSaleItem,
  showAllFlashSalesModal,
  setShowAllFlashSalesModal,
  activeFlashSaleProducts,
  onOpenQuickView,
  onBuyFlashSaleNow
}: FlashSaleModalsProps) {
  return (
    <>
      {/* Flash Sale Settings Modal */}
      <AnimatePresence>
        {isFlashSaleSettingsModalOpen && (
          <div className="fixed inset-0 z-[250] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsFlashSaleSettingsModalOpen(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-md"
            />
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative bg-white rounded-[2.5rem] shadow-2xl p-6 sm:p-8 max-w-md w-full space-y-6 overflow-hidden"
            >
              <div className="flex justify-between items-center pb-4 border-b border-gray-100">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center">
                    <Zap className="w-5 h-5 fill-current" />
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-gray-900">Cài đặt Flash Sale ⚡</h3>
                    <p className="text-xs text-gray-400 font-bold">Tùy chỉnh đồng hồ & chu kỳ lặp lại</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsFlashSaleSettingsModalOpen(false)}
                  className="p-2 hover:bg-gray-100 rounded-full text-gray-400 hover:text-gray-600 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-xs font-black text-gray-500 uppercase tracking-wider block mb-1">
                    Tiêu đề chương trình
                  </label>
                  <input
                    type="text"
                    value={flashSaleConfig.title || ""}
                    onChange={e => setFlashSaleConfig({ ...flashSaleConfig, title: e.target.value })}
                    placeholder="FLASH SALE GIÁ SỐC ⚡"
                    className="w-full px-4 py-3 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-red-500 focus:bg-white outline-none font-bold text-sm text-gray-800"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-black text-gray-500 uppercase tracking-wider block mb-1">
                      Thời lượng (Giờ)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="72"
                      value={flashSaleConfig.durationHours ?? 2}
                      onChange={e => setFlashSaleConfig({ ...flashSaleConfig, durationHours: Math.max(0, parseInt(e.target.value) || 0) })}
                      className="w-full px-4 py-3 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-red-500 focus:bg-white outline-none font-black text-sm text-gray-800"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-black text-gray-500 uppercase tracking-wider block mb-1">
                      Thời lượng (Phút)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="59"
                      value={flashSaleConfig.durationMinutes ?? 45}
                      onChange={e => setFlashSaleConfig({ ...flashSaleConfig, durationMinutes: Math.max(0, Math.min(59, parseInt(e.target.value) || 0)) })}
                      className="w-full px-4 py-3 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-red-500 focus:bg-white outline-none font-black text-sm text-gray-800"
                    />
                  </div>
                </div>

                <div className="p-4 bg-gray-50 rounded-2xl border border-gray-200 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-black text-gray-800">Trạng thái Flash Sale trên trang chủ</p>
                    <p className="text-[11px] text-gray-500 font-medium mt-0.5">
                      {flashSaleConfig.isActive
                        ? "Đang BẬT: Đang kích hoạt hiển thị trên trang chủ"
                        : "Đang TẮT: Đã ẩn trên trang chủ cho đến khi admin bật lại"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFlashSaleConfig({ ...flashSaleConfig, isActive: !flashSaleConfig.isActive })}
                    className={`w-12 h-6 rounded-full transition-colors relative p-0.5 ${
                      flashSaleConfig.isActive ? 'bg-emerald-600' : 'bg-gray-300'
                    }`}
                  >
                    <div className={`w-5 h-5 bg-white rounded-full transition-transform shadow-md ${
                      flashSaleConfig.isActive ? 'translate-x-6' : 'translate-x-0'
                    }`} />
                  </button>
                </div>

                <div className="p-4 bg-red-50/50 rounded-2xl border border-red-100 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-black text-gray-800">Tự động lặp lại khi hết giờ</p>
                    <p className="text-[11px] text-gray-500 font-medium mt-0.5">
                      {flashSaleConfig.autoRepeat
                        ? "Đang BẬT: Hết giờ sẽ tự động đảo các sản phẩm và tiếp tục chu kỳ mới"
                        : "Đang TẮT: Hết giờ sẽ tự động ẩn Flash Sale trên trang chủ"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFlashSaleConfig({ ...flashSaleConfig, autoRepeat: !flashSaleConfig.autoRepeat })}
                    className={`w-12 h-6 rounded-full transition-colors relative p-0.5 ${
                      flashSaleConfig.autoRepeat ? 'bg-red-600' : 'bg-gray-300'
                    }`}
                  >
                    <div className={`w-5 h-5 bg-white rounded-full transition-transform shadow-md ${
                      flashSaleConfig.autoRepeat ? 'translate-x-6' : 'translate-x-0'
                    }`} />
                  </button>
                </div>

                <div className="p-4 bg-amber-50 rounded-2xl border border-amber-200 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-black text-amber-900">Lặp lại đồng hồ ngay</p>
                    <p className="text-[11px] text-amber-700 font-medium mt-0.5">
                      Bắt đầu đếm ngược lại ngay ({flashSaleConfig.durationHours || 2}h {flashSaleConfig.durationMinutes || 45}p)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRepeatFlashSaleTimer(flashSaleConfig.durationHours, flashSaleConfig.durationMinutes)}
                    className="px-3.5 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-black text-xs flex items-center gap-1.5 shadow-sm active:scale-95 whitespace-nowrap"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Lặp lại ngay
                  </button>
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsFlashSaleSettingsModalOpen(false)}
                  className="flex-1 py-3.5 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-2xl font-black text-xs transition-all"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveFlashSaleConfig(flashSaleConfig)}
                  className="flex-1 py-3.5 bg-red-600 hover:bg-red-700 text-white rounded-2xl font-black text-xs shadow-lg shadow-red-200 transition-all"
                >
                  Lưu cài đặt ✨
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Flash Sale Item Quick Edit Modal */}
      <AnimatePresence>
        {editingFlashSaleItem && (
          <div className="fixed inset-0 z-[250] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setEditingFlashSaleItem(null)}
              className="absolute inset-0 bg-black/60 backdrop-blur-md"
            />
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative bg-white rounded-[2.5rem] shadow-2xl p-6 sm:p-8 max-w-md w-full space-y-5 overflow-hidden"
            >
              <div className="flex justify-between items-center pb-3 border-b border-gray-100">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center">
                    <Edit3 className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-gray-900">Sửa sản phẩm Flash Sale</h3>
                    <p className="text-[11px] text-gray-400 font-bold truncate max-w-[200px]">
                      {editingFlashSaleItem.productName || "Sản phẩm"}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setEditingFlashSaleItem(null)}
                  className="p-2 hover:bg-gray-100 rounded-full text-gray-400"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-xs font-black text-gray-500 uppercase tracking-wider block mb-1">
                    Giá Flash Sale (VNĐ)
                  </label>
                  <input
                    type="number"
                    value={editingFlashSaleItem.flashPrice || ""}
                    onChange={e => setEditingFlashSaleItem({ ...editingFlashSaleItem, flashPrice: Number(e.target.value) })}
                    className="w-full px-4 py-3 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-red-500 focus:bg-white outline-none font-black text-red-600 text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-black text-gray-500 uppercase tracking-wider block mb-1">
                      Số lượng bán
                    </label>
                    <input
                      type="number"
                      value={editingFlashSaleItem.saleQuantity || ""}
                      onChange={e => setEditingFlashSaleItem({ ...editingFlashSaleItem, saleQuantity: Number(e.target.value) })}
                      className="w-full px-4 py-3 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-red-500 focus:bg-white outline-none font-bold text-sm text-gray-800"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-black text-gray-500 uppercase tracking-wider block mb-1">
                      Đã bán
                    </label>
                    <input
                      type="number"
                      value={editingFlashSaleItem.soldCount ?? 0}
                      onChange={e => setEditingFlashSaleItem({ ...editingFlashSaleItem, soldCount: Number(e.target.value) })}
                      className="w-full px-4 py-3 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-red-500 focus:bg-white outline-none font-bold text-sm text-gray-800"
                    />
                  </div>
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingFlashSaleItem(null)}
                  className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-2xl font-black text-xs"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={() => handleUpdateFlashSaleItem(editingFlashSaleItem.id, {
                    flashPrice: Number(editingFlashSaleItem.flashPrice),
                    saleQuantity: Number(editingFlashSaleItem.saleQuantity),
                    soldCount: Number(editingFlashSaleItem.soldCount)
                  })}
                  className="flex-1 py-3 bg-red-600 hover:bg-red-700 text-white rounded-2xl font-black text-xs shadow-md shadow-red-200"
                >
                  Cập nhật ⚡
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Show All Flash Sales Modal */}
      <AnimatePresence>
        {showAllFlashSalesModal && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAllFlashSalesModal(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-md"
            />
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative bg-white w-full max-w-5xl rounded-[3rem] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="p-6 bg-gradient-to-r from-red-600 to-orange-500 text-white flex justify-between items-center">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center text-white">
                    <Zap className="w-5 h-5 fill-current" />
                  </div>
                  <div>
                    <h3 className="text-xl font-black">Tất cả sản phẩm Flash Sale ⚡</h3>
                    <p className="text-xs font-bold text-white/90">
                      Đang có {activeFlashSaleProducts.length} sản phẩm áp dụng ưu đãi chớp nhoáng
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowAllFlashSalesModal(false)}
                  className="p-2 hover:bg-white/20 rounded-full transition-all text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto max-h-[calc(90vh-100px)] custom-scrollbar">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                  {activeFlashSaleProducts.map((product) => {
                    const origPrice = Number(product.originalPrice) || Math.round(product.price * 1.3);
                    const discountPercent = origPrice > product.price
                      ? Math.round((1 - product.price / origPrice) * 100)
                      : 0;

                    return (
                      <div key={product.id} className="bg-white rounded-3xl p-4 shadow-md border border-gray-100 flex flex-col justify-between hover:shadow-lg transition-all relative">
                        {discountPercent > 0 && (
                          <div className="absolute top-3 right-3 z-10 bg-red-600 text-white font-black text-[10px] px-2.5 py-0.5 rounded-lg shadow-sm">
                            -{discountPercent}%
                          </div>
                        )}
                        <div>
                          <div className="aspect-square rounded-2xl overflow-hidden mb-3 bg-gray-50 relative">
                            <img
                              src={cleanImageUrl(product.image)}
                              alt={product.name}
                              className="w-full h-full object-cover"
                              referrerPolicy="no-referrer"
                              onError={(e) => {
                                (e.target as HTMLImageElement).src = "https://picsum.photos/seed/prod/400/400";
                              }}
                            />
                          </div>
                          <h4 className="font-bold text-gray-800 text-xs mb-1 line-clamp-1">{product.name}</h4>
                          <div className="flex items-baseline gap-2 mb-2">
                            <span className="text-base font-black text-red-600">{Number(product.price).toLocaleString('vi-VN')}đ</span>
                            {origPrice > 0 && (
                              <span className="text-[11px] text-gray-400 line-through">{Number(origPrice).toLocaleString('vi-VN')}đ</span>
                            )}
                          </div>
                          <div className="h-3.5 bg-red-100 rounded-full overflow-hidden relative mb-3">
                            <div
                              className="h-full bg-gradient-to-r from-red-500 to-orange-500"
                              style={{ width: `${Math.min(100, Math.max(15, ((product.soldCount || 0) / (product.totalStock || product.saleQuantity || 50)) * 100))}%` }}
                            />
                            <div className="absolute inset-0 flex items-center justify-center">
                              <span className="text-[9px] font-black text-white uppercase">
                                Đã bán {product.soldCount || 0}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex gap-2 pt-1">
                          <button
                            onClick={() => onOpenQuickView(product)}
                            className="p-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl transition-colors"
                            title="Xem chi tiết"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => onBuyFlashSaleNow(product)}
                            className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl font-black text-xs shadow-md transition-all active:scale-95"
                          >
                            Mua ngay ⚡
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
