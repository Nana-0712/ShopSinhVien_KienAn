import type { Dispatch, SetStateAction } from "react";
import { X, Star, Sparkles, User, Minus, Plus, ShoppingCart, Heart } from "lucide-react";
import { motion, AnimatePresence } from "../../lib/motion";
import { Product, ProductVariantItem } from "../../constants";
import { cleanImageUrl, getEffectiveOriginalPrice } from "../../utils/helpers";

interface QuickViewModalProps {
  quickViewProduct: Product;
  onClose: () => void;
  selectedQuickViewImage: string | null;
  setSelectedQuickViewImage: Dispatch<SetStateAction<string | null>>;
  quickViewOptions: Record<string, string>;
  setQuickViewOptions: Dispatch<SetStateAction<Record<string, string>>>;
  quickViewQuantity: number;
  setQuickViewQuantity: Dispatch<SetStateAction<number>>;
  getProductReviewStats: (productId: string | number) => { rating: number; count: number; display: string };
  getSelectedProductVariant: (product: Product, selectedOpts: Record<string, string>) => ProductVariantItem | null | undefined;
  formatProductPriceDisplay: (product: Product) => string;
  showAlert: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  addToCart: (product: Product, options?: Record<string, string>, quantity?: number) => void;
  handleBuyNow: (product: Product, options?: Record<string, string>, quantity?: number) => void;
  wishlistIds: (string | number)[];
  handleToggleWishlist: (productId: string | number) => void;
}

export function QuickViewModal({
  quickViewProduct,
  onClose,
  selectedQuickViewImage,
  setSelectedQuickViewImage,
  quickViewOptions,
  setQuickViewOptions,
  quickViewQuantity,
  setQuickViewQuantity,
  getProductReviewStats,
  getSelectedProductVariant,
  formatProductPriceDisplay,
  showAlert,
  addToCart,
  handleBuyNow,
  wishlistIds,
  handleToggleWishlist
}: QuickViewModalProps) {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="relative bg-white w-full max-w-4xl rounded-[3rem] overflow-hidden shadow-2xl flex flex-col md:flex-row h-[620px] max-h-[90vh]"
      >
        <button onClick={onClose} className="absolute top-6 right-6 z-20 p-2 bg-gray-100 rounded-full hover:bg-primary hover:text-white transition-all">
          <X className="w-6 h-6" />
        </button>
        <div className="md:w-1/2 bg-gray-50 flex flex-col h-full">
          <div className="flex-grow relative overflow-hidden bg-white flex items-center justify-center min-h-[300px]">
            <AnimatePresence mode="wait">
              <motion.img
                key={selectedQuickViewImage || quickViewProduct.image}
                initial={{ opacity: 0, scale: 1.1 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.5, ease: [0.4, 0, 0.2, 1] }}
                src={cleanImageUrl(selectedQuickViewImage || quickViewProduct.image)}
                alt={quickViewProduct.name}
                className="max-w-full max-h-full object-contain absolute"
                referrerPolicy="no-referrer"
              />
            </AnimatePresence>
          </div>
          {quickViewProduct.images && quickViewProduct.images.length > 0 && (
            <div className="flex gap-2 p-4 bg-gray-50/50 backdrop-blur-sm overflow-x-auto custom-scrollbar border-t border-gray-100">
              {[quickViewProduct.image, ...quickViewProduct.images.filter(img => img !== quickViewProduct.image)].map((img, idx) => (
                <button
                  key={idx}
                  onClick={() => setSelectedQuickViewImage(img)}
                  className={`w-16 h-16 rounded-xl overflow-hidden border-2 flex-shrink-0 transition-all ${selectedQuickViewImage === img ? 'border-primary-dark shadow-md scale-105' : 'border-transparent hover:border-primary-light'}`}
                >
                  <img src={cleanImageUrl(img)} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="md:w-1/2 p-6 md:p-8 flex flex-col h-full overflow-y-auto custom-scrollbar">
          <h3 className="product-name-elegant text-xl md:text-2xl font-bold text-gray-800 mb-2 leading-snug">{quickViewProduct.name}</h3>

          {(() => {
            const stats = getProductReviewStats(quickViewProduct.id);
            return (
              <div className="flex items-center gap-1 mb-3">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star
                    key={s}
                    className={`w-3.5 h-3.5 ${stats.count > 0 && s <= Math.round(stats.rating) ? 'fill-yellow-400 text-yellow-400' : 'text-gray-200'}`}
                  />
                ))}
                <span className="text-xs text-gray-500 font-bold ml-1.5">
                  {stats.display}
                </span>
              </div>
            );
          })()}

          {(() => {
            const curVar = getSelectedProductVariant(quickViewProduct, quickViewOptions);
            const comboMultiplier = (quickViewProduct.purchaseMode === 'combo' && quickViewOptions['Combo'])
              ? (parseInt(quickViewOptions['Combo']) / Math.min(...(quickViewProduct.combos || [1])))
              : 1;
            const activeUnitPrice = curVar
              ? (Number(curVar.price) || 0)
              : ((Number(quickViewProduct.price) || 0) * comboMultiplier);
            const effectiveOrig = getEffectiveOriginalPrice(quickViewProduct, curVar, activeUnitPrice);
            const scaledOrig = effectiveOrig > 0
              ? (curVar ? effectiveOrig : effectiveOrig * comboMultiplier) * quickViewQuantity
              : 0;

            return (
              <div className="flex items-baseline gap-3 mb-4">
                <div className="text-3xl md:text-4xl font-black text-primary-dark">
                  {curVar
                    ? `${(activeUnitPrice * quickViewQuantity).toLocaleString('vi-VN')}đ`
                    : (quickViewProduct.variantsList && quickViewProduct.variantsList.length > 0)
                      ? formatProductPriceDisplay(quickViewProduct)
                      : `${(activeUnitPrice * quickViewQuantity).toLocaleString('vi-VN')}đ`}
                </div>
                {scaledOrig > 0 && effectiveOrig > activeUnitPrice && (
                  <div className="text-base md:text-lg font-bold text-gray-300 line-through">
                    {scaledOrig.toLocaleString('vi-VN')}đ
                  </div>
                )}
              </div>
            );
          })()}

          {(() => {
            const curVar = getSelectedProductVariant(quickViewProduct, quickViewOptions);
            if (curVar) {
              return (
                <div className={`mb-3 text-xs font-bold px-3 py-1.5 rounded-xl border w-fit flex items-center gap-1.5 ${curVar.stock === 0 ? 'bg-red-50 text-red-600 border-red-200' : 'bg-green-50 text-green-700 border-green-200'}`}>
                  <span>Kho phân loại:</span>
                  <span className="font-black">{curVar.stock > 0 ? `${curVar.stock} sản phẩm có sẵn` : 'HẾT HÀNG'}</span>
                </div>
              );
            }
            return (
              <div className="mb-3 text-xs font-bold text-gray-500">
                Kho hàng: <span className="font-black text-gray-800">{quickViewProduct.totalStock || 0}</span> {quickViewProduct.totalStock === 0 && <span className="text-red-500 font-bold ml-1">(Hết hàng)</span>}
              </div>
            );
          })()}

          {(() => {
            const seenQuickOptionNames = new Set<string>();
            const uniqueQuickOptions = (quickViewProduct.options || []).filter(opt => {
              const name = (opt.name || '').trim().toLowerCase();
              if (!name || seenQuickOptionNames.has(name)) return false;
              seenQuickOptionNames.add(name);
              return true;
            });

            if (uniqueQuickOptions.length === 0) return null;

            return (
              <div className="mb-4 space-y-3">
                {uniqueQuickOptions.map(opt => {
                  const uniqueVals = Array.from(new Set(opt.values || []));
                  return (
                    <div key={opt.name} className="space-y-2">
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">{opt.name}</label>
                      <div className="flex flex-wrap gap-2">
                        {uniqueVals.map(val => {
                          const matchedV = quickViewProduct.variantsList?.find(v => (v.tier1Value === val || v.tier2Value === val || v.name === val));
                          const isOut = matchedV ? matchedV.stock === 0 : false;
                          return (
                            <button
                              key={val}
                              onClick={() => {
                                setQuickViewOptions(prev => ({ ...prev, [opt.name]: val }));
                                if (opt.images?.[val]) {
                                  setSelectedQuickViewImage(opt.images[val]);
                                } else if (matchedV?.image) {
                                  setSelectedQuickViewImage(matchedV.image);
                                }
                              }}
                              className={`px-3 py-1.5 rounded-xl text-[10px] font-bold transition-all border-2 flex items-center gap-1 ${
                                quickViewOptions[opt.name] === val
                                  ? 'bg-primary-dark text-white border-primary-dark'
                                  : isOut
                                    ? 'bg-gray-100 text-gray-400 border-gray-200 hover:border-gray-300'
                                    : 'bg-white text-gray-600 border-gray-100 hover:border-primary-light'
                              }`}
                            >
                              <span>{val}</span>
                              {isOut && <span className="text-[9px] text-red-500 font-bold">(Hết)</span>}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}

          <div className="space-y-4 mb-4 bg-gray-50/50 p-6 rounded-[2rem] border border-gray-100 shadow-inner">
            {quickViewProduct.purchaseMode === 'combo' &&
              quickViewProduct.combos?.length &&
              (!quickViewProduct.options || quickViewProduct.options.length === 0) && (
                <div className="space-y-4">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                    <Sparkles className="w-3 h-3 text-primary-dark" /> Chọn gói Combo ✨
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {Array.from(new Set(quickViewProduct.combos)).sort((a, b) => a - b).map(c => (
                      <button
                        key={c}
                        onClick={() => setQuickViewOptions(prev => ({ ...prev, 'Combo': c.toString() }))}
                        className={`px-5 py-2.5 rounded-xl text-[10px] font-black transition-all border-2 ${quickViewOptions['Combo'] === c.toString() ? 'bg-primary-dark text-white border-primary-dark shadow-md scale-105' : 'bg-white text-gray-500 border-gray-100 hover:border-primary-light'}`}
                      >
                        Combo {c}
                      </button>
                    ))}
                  </div>
                </div>
              )}

            <div className="space-y-4">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                <User className="w-3 h-3 text-primary-dark" /> Số lượng đặt mua
              </label>
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center bg-white rounded-2xl p-1 border-2 border-primary-light/30 shadow-sm">
                  <button
                    onClick={() => setQuickViewQuantity(q => Math.max(quickViewProduct.minQuantity || 1, q - 1))}
                    className="w-10 h-10 flex items-center justify-center text-gray-500 hover:text-primary-dark transition-colors"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <input
                    type="number"
                    value={quickViewQuantity}
                    onChange={(e) => {
                      const val = parseInt(e.target.value);
                      if (!isNaN(val)) setQuickViewQuantity(Math.max(quickViewProduct.minQuantity || 1, val));
                    }}
                    className="w-12 text-center bg-transparent font-black text-lg focus:outline-none"
                  />
                  <button
                    onClick={() => setQuickViewQuantity(q => q + 1)}
                    className="w-10 h-10 flex items-center justify-center text-gray-500 hover:text-primary-dark transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
                {quickViewProduct.minQuantity && quickViewProduct.minQuantity > 1 && (
                  <span className="text-[10px] text-primary-dark font-black px-3 py-1 bg-primary-light/20 rounded-full italic">
                    * Ít nhất {quickViewProduct.minQuantity} cái
                  </span>
                )}
              </div>
            </div>
          </div>
          {(() => {
            const curVar = getSelectedProductVariant(quickViewProduct, quickViewOptions);
            const isQuickOutOfStock = quickViewProduct.totalStock === 0 || (curVar ? curVar.stock === 0 : false);
            return (
              <div className="mt-auto flex flex-col sm:flex-row gap-4">
                <button
                  disabled={isQuickOutOfStock}
                  onClick={() => {
                    if (isQuickOutOfStock) {
                      showAlert("Sản phẩm hoặc phân loại này hiện đã hết hàng! 🌸", "error");
                      return;
                    }
                    const finalOptions = { ...quickViewOptions };
                    if (quickViewProduct.purchaseMode === 'combo' && quickViewProduct.combos?.length && !finalOptions['Combo']) {
                      finalOptions['Combo'] = String(quickViewProduct.combos[0]);
                    }
                    if (quickViewProduct.options?.some(opt => !finalOptions[opt.name])) {
                      showAlert("Vui lòng chọn đầy đủ các phân loại nhé! 🌸", "info");
                      return;
                    }
                    addToCart(quickViewProduct, finalOptions, quickViewQuantity);
                    onClose();
                  }}
                  className={`flex-grow btn-primary flex items-center justify-center gap-3 border-2 ${
                    isQuickOutOfStock
                      ? 'border-gray-300 bg-gray-100 text-gray-400 cursor-not-allowed'
                      : 'border-primary-dark bg-white text-primary-dark hover:bg-primary-light/10 cursor-pointer'
                  }`}
                >
                  <ShoppingCart className="w-5 h-5" /> {isQuickOutOfStock ? 'Hết hàng' : 'Thêm vào giỏ'}
                </button>
                <button
                  disabled={isQuickOutOfStock}
                  onClick={() => {
                    if (isQuickOutOfStock) {
                      showAlert("Sản phẩm hoặc phân loại này hiện đã hết hàng! 🌸", "error");
                      return;
                    }
                    const finalOptions = { ...quickViewOptions };
                    if (quickViewProduct.purchaseMode === 'combo' && quickViewProduct.combos?.length && !finalOptions['Combo']) {
                      finalOptions['Combo'] = String(quickViewProduct.combos[0]);
                    }
                    if (quickViewProduct.options?.some(opt => !finalOptions[opt.name])) {
                      showAlert("Vui lòng chọn đầy đủ các phân loại nhé! 🌸", "info");
                      return;
                    }
                    handleBuyNow(quickViewProduct, finalOptions, quickViewQuantity);
                    onClose();
                  }}
                  className={`flex-grow btn-primary flex items-center justify-center gap-3 ${
                    isQuickOutOfStock
                      ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                      : 'cursor-pointer'
                  }`}
                >
                  {isQuickOutOfStock ? 'Hết hàng' : 'Mua luôn ✨'}
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleWishlist(quickViewProduct.id)}
                  className={`p-4 rounded-2xl transition-all border-2 flex items-center justify-center cursor-pointer ${
                    wishlistIds.includes(quickViewProduct.id) || wishlistIds.includes(String(quickViewProduct.id))
                      ? 'bg-rose-50 border-rose-200 text-rose-500'
                      : 'bg-primary-light/30 border-transparent text-primary-dark hover:bg-primary-light'
                  }`}
                  title={wishlistIds.includes(quickViewProduct.id) || wishlistIds.includes(String(quickViewProduct.id)) ? "Bỏ yêu thích" : "Lưu vào danh sách yêu thích"}
                >
                  <Heart className={`w-6 h-6 ${wishlistIds.includes(quickViewProduct.id) || wishlistIds.includes(String(quickViewProduct.id)) ? 'fill-rose-500 text-rose-500' : ''}`} />
                </button>
              </div>
            );
          })()}
        </div>
      </motion.div>
    </div>
  );
}
