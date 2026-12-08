import type { Dispatch, SetStateAction } from "react";
import {
  ChevronRight, ChevronLeft, Zap, Star, Minus, Plus, Info, ShoppingBag,
  Heart, ShieldCheck, Truck, RotateCcw, Edit3, Clock, ShieldAlert, Sparkles,
  X, Link as LinkIcon
} from "lucide-react";
import { motion, AnimatePresence } from "../lib/motion";
import { Product, ProductVariantItem } from "../constants";
import { cleanImageUrl, getEffectiveOriginalPrice } from "../utils/helpers";
import { isTestReviewRecord } from "../utils/testDataFilter";

interface ProductDetailViewProps {
  productPage: Product;
  onBack: () => void;
  productPageImageIndex: number;
  setProductPageImageIndex: Dispatch<SetStateAction<number>>;
  selectedQuickViewImage: string | null;
  setSelectedQuickViewImage: Dispatch<SetStateAction<string | null>>;
  productPageOptions: Record<string, string>;
  setProductPageOptions: Dispatch<SetStateAction<Record<string, string>>>;
  productPageQuantity: number;
  setProductPageQuantity: Dispatch<SetStateAction<number>>;
  getProductReviewStats: (productId: string | number) => { rating: number; count: number; display: string };
  getSelectedProductVariant: (product: Product, selectedOpts: Record<string, string>) => ProductVariantItem | null | undefined;
  formatProductPriceDisplay: (product: Product) => string;
  addToCart: (product: Product, options?: Record<string, string>, quantity?: number) => void;
  handleBuyNow: (product: Product, options?: Record<string, string>, quantity?: number) => void;
  showAlert: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  wishlistIds: (string | number)[];
  handleToggleWishlist: (productId: string | number) => void;
  canUserReviewProduct: (productId: string | number) => { canReview: boolean; reason?: string };
  showWriteReview: boolean;
  setShowWriteReview: Dispatch<SetStateAction<boolean>>;
  setShowMyOrders: Dispatch<SetStateAction<boolean>>;
  user: any;
  setShowLogin: Dispatch<SetStateAction<boolean>>;
  allReviews: any[];
  reviewFilterTab: 'all' | '5' | '4' | '3' | '2' | '1' | 'has_comment' | 'has_media';
  setReviewFilterTab: Dispatch<SetStateAction<'all' | '5' | '4' | '3' | '2' | '1' | 'has_comment' | 'has_media'>>;
  reviewPage: number;
  setReviewPage: Dispatch<SetStateAction<number>>;
  reviewingContext: { productId: string } | null;
  reviewRating: number;
  setReviewRating: Dispatch<SetStateAction<number>>;
  reviewComment: string;
  setReviewComment: Dispatch<SetStateAction<string>>;
  reviewImages: string[];
  setReviewImages: Dispatch<SetStateAction<string[]>>;
  reviewImageUrlInput: string;
  setReviewImageUrlInput: Dispatch<SetStateAction<string>>;
  handleAddReviewImageUrl: () => void;
  handleSubmitReview: () => void;
  generatePaginationPages: (current: number, total: number) => (number | string)[];
}

export function ProductDetailView({
  productPage,
  onBack,
  productPageImageIndex,
  setProductPageImageIndex,
  selectedQuickViewImage,
  setSelectedQuickViewImage,
  productPageOptions,
  setProductPageOptions,
  productPageQuantity,
  setProductPageQuantity,
  getProductReviewStats,
  getSelectedProductVariant,
  formatProductPriceDisplay,
  addToCart,
  handleBuyNow,
  showAlert,
  wishlistIds,
  handleToggleWishlist,
  canUserReviewProduct,
  showWriteReview,
  setShowWriteReview,
  setShowMyOrders,
  user,
  setShowLogin,
  allReviews,
  reviewFilterTab,
  setReviewFilterTab,
  reviewPage,
  setReviewPage,
  reviewingContext,
  reviewRating,
  setReviewRating,
  reviewComment,
  setReviewComment,
  reviewImages,
  setReviewImages,
  reviewImageUrlInput,
  setReviewImageUrlInput,
  handleAddReviewImageUrl,
  handleSubmitReview,
  generatePaginationPages
}: ProductDetailViewProps) {
  return (
    <section className="py-8 bg-white">
      <div className="max-w-[1400px] mx-auto px-6">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-gray-500 hover:text-primary-dark font-bold mb-6 transition-colors group"
        >
          <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center group-hover:bg-primary-light transition-colors">
            <ChevronRight className="w-4 h-4 rotate-180" />
          </div>
          Quay lại
        </button>

        <div className="flex flex-col lg:flex-row gap-8">
          {/* Image Gallery Column */}
          <div className="lg:w-1/2 space-y-8">
            <div className="space-y-4">
              <div className="aspect-square rounded-[3rem] overflow-hidden bg-gray-50 border-2 border-gray-50 shadow-sm relative group">
                <button
                  onClick={() => {
                    const imgs = [productPage.image, ...(productPage.images || [])].filter(Boolean);
                    if (imgs.length > 0) {
                      setProductPageImageIndex(prev => (prev - 1 + imgs.length) % imgs.length);
                      setSelectedQuickViewImage(null);
                    }
                  }}
                  className="absolute left-6 top-1/2 -translate-y-1/2 w-12 h-12 bg-white/80 backdrop-blur-sm rounded-full flex items-center justify-center text-gray-800 shadow-xl opacity-0 group-hover:opacity-100 transition-all z-10 hover:bg-white"
                >
                  <ChevronRight className="w-6 h-6 rotate-180" />
                </button>

                <button
                  onClick={() => {
                    const imgs = [productPage.image, ...(productPage.images || [])].filter(Boolean);
                    if (imgs.length > 0) {
                      setProductPageImageIndex(prev => (prev + 1) % imgs.length);
                      setSelectedQuickViewImage(null);
                    }
                  }}
                  className="absolute right-6 top-1/2 -translate-y-1/2 w-12 h-12 bg-white/80 backdrop-blur-sm rounded-full flex items-center justify-center text-gray-800 shadow-xl opacity-0 group-hover:opacity-100 transition-all z-10 hover:bg-white"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>

                <div className="w-full h-full relative overflow-hidden">
                  <AnimatePresence mode="wait">
                    {(() => {
                      const allImgs = [productPage.image, ...(productPage.images || [])];
                      const currentImg = selectedQuickViewImage || allImgs[productPageImageIndex % allImgs.length];
                      return (
                        <motion.img
                          key={currentImg}
                          initial={{ opacity: 0, scale: 1.1, filter: 'blur(10px)' }}
                          animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                          exit={{ opacity: 0, scale: 0.95, filter: 'blur(5px)' }}
                          transition={{
                            duration: 0.6,
                            ease: [0.33, 1, 0.68, 1]
                          }}
                          src={cleanImageUrl(currentImg)}
                          alt={productPage.name}
                          className="w-full h-full object-contain p-8 select-none absolute inset-0"
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = "https://picsum.photos/seed/hanachibi-detail/800/800";
                          }}
                        />
                      );
                    })()}
                  </AnimatePresence>
                </div>

                <div className="absolute top-6 left-6 flex flex-col gap-3">
                  {productPage.isFlashSale && (
                    <span className="bg-red-600 text-white text-[10px] font-black px-4 py-1.5 rounded-full uppercase tracking-widest shadow-xl flex items-center gap-2">
                      <Zap className="w-3 h-3 fill-current" /> Đang Sale
                    </span>
                  )}
                  {productPage.isNew && (
                    <span className="bg-primary-dark text-white text-[10px] font-black px-4 py-1.5 rounded-full uppercase tracking-widest shadow-xl">Hàng Mới</span>
                  )}
                </div>

                <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex gap-2 overflow-hidden px-4 py-2 bg-black/10 backdrop-blur-md rounded-full">
                  {[productPage.image, ...(productPage.images || [])].map((img, i) => (
                    <div key={i} className={`w-2 h-2 rounded-full transition-all ${(selectedQuickViewImage || [productPage.image, ...(productPage.images || [])][productPageImageIndex % [productPage.image, ...(productPage.images || [])].length]) === img ? 'w-6 bg-primary-dark' : 'bg-white'}`} />
                  ))}
                </div>
              </div>

              {/* Thumbnails (Classification Images Only) */}
              {(() => {
                const classificationImages = (productPage.options || []).flatMap(opt => Object.values(opt.images || {}) as string[]);
                if (classificationImages.length === 0) return null;
                return (
                  <div className="flex gap-4 overflow-x-auto pb-4 no-scrollbar">
                    {classificationImages.map((img, idx) => (
                      <button
                        key={idx}
                        onClick={() => {
                          setSelectedQuickViewImage(img);
                          setProductPageImageIndex(0);
                        }}
                        className={`w-24 h-24 rounded-2xl overflow-hidden border-2 flex-shrink-0 transition-all ${selectedQuickViewImage === img ? 'border-primary-dark shadow-lg scale-105' : 'border-gray-100 hover:border-primary-light'}`}
                      >
                        <img src={cleanImageUrl(img)} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                      </button>
                    ))}
                  </div>
                );
              })()}
            </div>

            {/* Specifications & Description */}
            <div className="space-y-6">
              <div className="space-y-3">
                <h3 className="text-lg font-black text-gray-900 border-l-4 border-primary-dark pl-3 uppercase tracking-wider">Thông số chi tiết</h3>
                <div className="bg-white rounded-[2rem] p-6 border-2 border-primary-light/20 shadow-sm relative overflow-hidden">
                  <div className="divide-y divide-gray-100 text-sm">
                    {Boolean(productPage.attributes?.brand?.trim() || (productPage.brand && productPage.brand !== 'No brand')) && (
                      <div className="grid grid-cols-3 py-2.5">
                        <span className="text-gray-400 font-bold">Thương hiệu</span>
                        <span className="col-span-2 text-gray-800 font-bold">
                          {productPage.attributes?.brand?.trim() || productPage.brand}
                        </span>
                      </div>
                    )}

                    {Boolean(productPage.attributes?.material?.trim()) && (
                      <div className="grid grid-cols-3 py-2.5">
                        <span className="text-gray-400 font-bold">Chất liệu</span>
                        <span className="col-span-2 text-gray-800 font-bold">
                          {productPage.attributes?.material}
                        </span>
                      </div>
                    )}

                    {Boolean(productPage.attributes?.paperHolderType?.trim()) && (
                      <div className="grid grid-cols-3 py-2.5">
                        <span className="text-gray-400 font-bold">Loại ngăn</span>
                        <span className="col-span-2 text-gray-800 font-bold">
                          {productPage.attributes?.paperHolderType}
                        </span>
                      </div>
                    )}

                    {Boolean(productPage.attributes?.paperSize?.trim()) && (
                      <div className="grid grid-cols-3 py-2.5">
                        <span className="text-gray-400 font-bold">Kích thước giấy</span>
                        <span className="col-span-2 text-gray-800 font-bold">
                          {productPage.attributes?.paperSize}
                        </span>
                      </div>
                    )}

                    {Boolean(productPage.attributes?.manufacturer?.trim()) && (
                      <div className="grid grid-cols-3 py-2.5">
                        <span className="text-gray-400 font-bold">Xuất xứ</span>
                        <span className="col-span-2 text-gray-800 font-bold">
                          {productPage.attributes?.manufacturer}
                        </span>
                      </div>
                    )}

                    {Boolean(
                      productPage.attributes?.warranty?.trim() &&
                      !['không bảo hành', 'không', '0', 'none', 'để trống', '-- để trống / chưa chọn --', '-- để trống / không bảo hành --'].includes(productPage.attributes.warranty.trim().toLowerCase())
                    ) && (
                      <div className="grid grid-cols-3 py-2.5">
                        <span className="text-gray-400 font-bold">Hạn bảo hành</span>
                        <span className="col-span-2 text-gray-800 font-bold">
                          {productPage.attributes?.warranty}
                        </span>
                      </div>
                    )}

                    {Boolean(productPage.attributes?.manufacturerAddress?.trim()) && (
                      <div className="grid grid-cols-3 py-2.5">
                        <span className="text-gray-400 font-bold">Địa chỉ sản xuất</span>
                        <span className="col-span-2 text-gray-800 font-bold">
                          {productPage.attributes?.manufacturerAddress}
                        </span>
                      </div>
                    )}

                    {productPage.attributes?.customList && productPage.attributes.customList.map((attr: any) => (
                      (attr.name?.trim() && attr.value?.trim()) ? (
                        <div key={attr.id || attr.name} className="grid grid-cols-3 py-2.5">
                          <span className="text-gray-400 font-bold">{attr.name}</span>
                          <span className="col-span-2 text-gray-800 font-bold">{attr.value}</span>
                        </div>
                      ) : null
                    ))}

                    {!(productPage.attributes?.brand?.trim() || (productPage.brand && productPage.brand !== 'No brand')) &&
                      !productPage.attributes?.material?.trim() &&
                      !productPage.attributes?.paperHolderType?.trim() &&
                      !productPage.attributes?.paperSize?.trim() &&
                      !productPage.attributes?.manufacturer?.trim() &&
                      !(productPage.attributes?.warranty?.trim() && !['không bảo hành', 'không', '0', 'none', 'để trống', '-- để trống / chưa chọn --', '-- để trống / không bảo hành --'].includes(productPage.attributes.warranty.trim().toLowerCase())) &&
                      !productPage.attributes?.manufacturerAddress?.trim() &&
                      (!productPage.attributes?.customList || productPage.attributes.customList.length === 0) && (
                        <div className="py-4 text-center text-gray-400 font-bold text-xs italic">
                          Thông số chi tiết đang được cập nhật
                        </div>
                      )}
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-lg font-black text-gray-900 border-l-4 border-primary-dark pl-3 uppercase tracking-wider">Mô tả sản phẩm</h3>
                <div className="bg-white p-6 rounded-[2rem] border-2 border-primary-light/20 shadow-sm relative overflow-hidden group">
                  <div className="absolute -top-12 -right-12 w-32 h-32 bg-primary-light/10 rounded-full blur-3xl group-hover:bg-primary-light/20 transition-all" />
                  <p className="text-gray-700 font-bold leading-relaxed text-base whitespace-pre-wrap">
                    {productPage.description || 'Chưa có mô tả chi tiết cho sản phẩm này.'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Info Column */}
          <div className="lg:w-1/2 flex flex-col">
            {Boolean(productPage.attributes?.brand?.trim() || (productPage.brand && productPage.brand !== 'No brand')) && (
              <div className="flex items-center gap-3 mb-3">
                <span className="text-gray-400 font-bold text-xs">Thương hiệu: <span className="text-gray-900 font-black">{productPage.attributes?.brand?.trim() || productPage.brand}</span></span>
              </div>
            )}

            <h1 className="product-name-elegant text-2xl md:text-3xl lg:text-4xl font-bold text-gray-800 mb-3 leading-[1.2] tracking-normal">{productPage.name}</h1>

            <div className="flex items-center gap-6 mb-4 pb-4 border-b border-gray-100">
              {(() => {
                const stats = getProductReviewStats(productPage.id);
                return (
                  <button
                    onClick={() => {
                      document.getElementById('product-reviews')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="flex items-center gap-1 hover:opacity-70 transition-opacity cursor-pointer"
                  >
                    {[1, 2, 3, 4, 5].map(s => (
                      <Star
                        key={s}
                        className={`w-3.5 h-3.5 ${stats.count > 0 && s <= Math.round(stats.rating) ? 'fill-yellow-400 text-yellow-400' : 'text-gray-200'}`}
                      />
                    ))}
                    <span className="text-xs font-bold text-gray-500 ml-2">
                      {stats.display}
                    </span>
                  </button>
                );
              })()}
              <div className="h-4 w-[1px] bg-gray-200" />
              <span className="text-xs font-bold text-gray-400">Đã bán: <span className="text-gray-900 font-black">{productPage.soldCount || 0}</span></span>
            </div>

            <div className="bg-gray-50 rounded-[2rem] p-6 mb-4 border border-gray-100">
              {(() => {
                const currentVariant = getSelectedProductVariant(productPage, productPageOptions);
                const comboMultiplier = (productPage.purchaseMode === 'combo' && productPage.combos?.length && productPageOptions['Combo'])
                  ? (parseInt(productPageOptions['Combo']) / Math.min(...productPage.combos))
                  : 1;
                const activeUnitPrice = currentVariant
                  ? (Number(currentVariant.price) || 0)
                  : ((Number(productPage.price) || 0) * comboMultiplier);
                const effectiveOrig = getEffectiveOriginalPrice(productPage, currentVariant, activeUnitPrice);
                const scaledOrig = effectiveOrig > 0
                  ? (currentVariant ? effectiveOrig : effectiveOrig * comboMultiplier) * productPageQuantity
                  : 0;
                const discountPct = effectiveOrig > activeUnitPrice && activeUnitPrice > 0
                  ? Math.round((1 - activeUnitPrice / effectiveOrig) * 100)
                  : 0;

                return (
                  <div className="flex items-baseline gap-4 mb-2">
                    <span className="text-4xl font-black text-primary-dark tracking-tighter">
                      {currentVariant
                        ? `${(activeUnitPrice * productPageQuantity).toLocaleString('vi-VN')}đ`
                        : (productPage.variantsList && productPage.variantsList.length > 0)
                          ? formatProductPriceDisplay(productPage)
                          : `${(activeUnitPrice * productPageQuantity).toLocaleString('vi-VN')}đ`}
                    </span>
                    {scaledOrig > 0 && discountPct > 0 && (
                      <span className="text-lg text-gray-300 line-through font-bold">
                        {scaledOrig.toLocaleString('vi-VN')}đ
                      </span>
                    )}
                    {discountPct > 0 && (
                      <span className="bg-red-500 text-white text-[10px] font-black px-2 py-1 rounded-md mb-2">
                        -{discountPct}%
                      </span>
                    )}
                  </div>
                );
              })()}
              {productPage.purchaseMode === 'combo' && (
                <p className="text-[10px] font-bold text-gray-400 italic mb-1 uppercase tracking-widest">* Giá combo thay đổi theo số lượng trong combo ✨</p>
              )}
            </div>

            {/* Options */}
            <div className="space-y-4 mb-4">
              {(() => {
                const seenOptionNames = new Set<string>();
                const uniqueOptions = (productPage.options || []).filter(opt => {
                  const name = (opt.name || '').trim().toLowerCase();
                  if (!name || seenOptionNames.has(name)) return false;
                  seenOptionNames.add(name);
                  return true;
                });

                const hasAnyOptions = uniqueOptions.length > 0;
                const showStandaloneCombo = productPage.purchaseMode === 'combo' &&
                  Boolean(productPage.combos?.length) &&
                  !hasAnyOptions;

                return (
                  <>
                    {showStandaloneCombo && (
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block ml-2">Chọn COMBO ✨</label>
                        <div className="flex flex-wrap gap-2">
                          {Array.from(new Set(productPage.combos)).sort((a, b) => a - b).map(c => (
                            <button
                              key={c}
                              onClick={() => setProductPageOptions(prev => ({ ...prev, 'Combo': c.toString() }))}
                              className={`px-4 py-2.5 rounded-xl text-[10px] font-black transition-all border-2 ${productPageOptions['Combo'] === c.toString() ? 'bg-primary-dark text-white border-primary-dark shadow-lg scale-105' : 'bg-white text-gray-500 border-gray-100 hover:border-primary-light hover:bg-primary-light/10'}`}
                            >
                              Combo {c}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {uniqueOptions.map((opt, oIdx) => {
                      const uniqueValues = Array.from(new Set(opt.values || []));
                      return (
                        <div key={oIdx} className="space-y-2">
                          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block ml-2">Chọn {opt.name}</label>
                          <div className="flex flex-wrap gap-2">
                            {uniqueValues.map(val => {
                              const matchedV = productPage.variantsList?.find(v => (v.tier1Value === val || v.tier2Value === val || v.name === val));
                              const isOut = matchedV ? matchedV.stock === 0 : false;
                              return (
                                <button
                                  key={val}
                                  onClick={() => {
                                    setProductPageOptions(prev => ({ ...prev, [opt.name]: val }));
                                    if (opt.images?.[val]) {
                                      setSelectedQuickViewImage(opt.images[val]);
                                    } else if (matchedV?.image) {
                                      setSelectedQuickViewImage(matchedV.image);
                                    }
                                  }}
                                  className={`px-4 py-2.5 rounded-xl text-[10px] font-black transition-all border-2 flex items-center gap-1.5 ${
                                    productPageOptions[opt.name] === val
                                      ? 'bg-primary-dark text-white border-primary-dark shadow-lg scale-105'
                                      : isOut
                                        ? 'bg-gray-100 text-gray-400 border-gray-200 hover:border-gray-300'
                                        : 'bg-white text-gray-600 border-gray-100 hover:border-primary-light hover:bg-primary-light/10'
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
                  </>
                );
              })()}
            </div>

            {/* Quantity and Actions */}
            <div className="space-y-5 bg-white p-6 rounded-[2.5rem] border-2 border-gray-50 shadow-sm mb-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-2 italic">Số lượng cần mua</label>
                  <div className="flex items-center bg-gray-50 rounded-2xl p-1 border border-gray-100">
                    <button
                      onClick={() => setProductPageQuantity(q => Math.max(productPage.minQuantity || 1, q - 1))}
                      className="w-10 h-10 flex items-center justify-center text-gray-400 hover:text-primary-dark transition-colors"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <input
                      type="number"
                      value={productPageQuantity}
                      onChange={(e) => {
                        const v = parseInt(e.target.value);
                        if (!isNaN(v)) setProductPageQuantity(Math.max(productPage.minQuantity || 1, v));
                      }}
                      className="w-14 text-center bg-transparent font-black text-lg focus:outline-none"
                    />
                    <button
                      onClick={() => setProductPageQuantity(q => q + 1)}
                      className="w-10 h-10 flex items-center justify-center text-gray-400 hover:text-primary-dark transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {productPage.minQuantity && productPage.minQuantity > 1 && (
                  <div className="flex items-center gap-2.5 px-5 py-3 bg-primary-light/20 rounded-[1.5rem] border border-primary-light/50">
                    <Info className="w-4 h-4 text-primary-dark" />
                    <p className="text-[10px] font-black text-primary-dark uppercase italic leading-tight">
                      Sản phẩm này yêu cầu mua tối thiểu {productPage.minQuantity} cái
                    </p>
                  </div>
                )}
              </div>

              {(() => {
                const curVar = getSelectedProductVariant(productPage, productPageOptions);
                const isOutOfStock = productPage.totalStock === 0 || (curVar ? curVar.stock === 0 : false);
                return (
                  <div className="flex flex-col sm:flex-row gap-3">
                    <button
                      disabled={isOutOfStock}
                      onClick={() => {
                        if (isOutOfStock) {
                          showAlert("Sản phẩm hoặc phân loại này hiện đã hết hàng! 🌸", "error");
                          return;
                        }
                        if (productPage.options?.some(opt => !productPageOptions[opt.name])) {
                          showAlert("Vui lòng chọn đầy đủ các phân loại nhé! 🌸", "info");
                          return;
                        }
                        addToCart(productPage, productPageOptions, productPageQuantity);
                      }}
                      className={`flex-grow py-3.5 rounded-[1.5rem] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 active:scale-95 shadow-sm text-xs ${
                        isOutOfStock
                          ? 'bg-gray-100 border-2 border-gray-300 text-gray-400 cursor-not-allowed'
                          : 'bg-white border-2 border-primary-dark text-primary-dark hover:bg-primary-light/20 cursor-pointer'
                      }`}
                    >
                      <ShoppingBag className="w-4 h-4" /> {isOutOfStock ? 'Hết hàng' : 'Thêm vào giỏ'}
                    </button>
                    <button
                      disabled={isOutOfStock}
                      onClick={() => {
                        if (isOutOfStock) {
                          showAlert("Sản phẩm hoặc phân loại này hiện đã hết hàng! 🌸", "error");
                          return;
                        }
                        if (productPage.options?.some(opt => !productPageOptions[opt.name])) {
                          showAlert("Vui lòng chọn đầy đủ các phân loại nhé! 🌸", "info");
                          return;
                        }
                        handleBuyNow(productPage, productPageOptions, productPageQuantity);
                      }}
                      className={`flex-grow py-3.5 rounded-[1.5rem] font-black uppercase tracking-widest transition-all shadow-xl active:scale-95 text-xs ${
                        isOutOfStock
                          ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                          : 'bg-primary-dark text-white hover:bg-black cursor-pointer'
                      }`}
                    >
                      {isOutOfStock ? 'Hết hàng' : 'Mua ngay ✨'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleWishlist(productPage.id)}
                      className={`px-4 py-3.5 rounded-[1.5rem] border-2 font-black transition-all flex items-center justify-center gap-2 cursor-pointer ${
                        wishlistIds.includes(productPage.id) || wishlistIds.includes(String(productPage.id))
                          ? 'border-rose-500 bg-rose-50 text-rose-600'
                          : 'border-gray-200 bg-white text-gray-600 hover:border-rose-300 hover:text-rose-500'
                      }`}
                      title={wishlistIds.includes(productPage.id) || wishlistIds.includes(String(productPage.id)) ? "Bỏ khỏi yêu thích" : "Lưu vào danh sách yêu thích"}
                    >
                      <Heart className={`w-4 h-4 ${wishlistIds.includes(productPage.id) || wishlistIds.includes(String(productPage.id)) ? 'fill-current text-rose-500' : ''}`} />
                      <span className="hidden sm:inline text-xs font-bold">Yêu thích</span>
                    </button>
                  </div>
                );
              })()}

              {/* Trust Badges Compact */}
              <div className="pt-4 border-t border-gray-50 grid grid-cols-3 gap-2">
                {[
                  { icon: ShieldCheck, text: "Chính hãng", color: "text-blue-500" },
                  { icon: Truck, text: "Giao nhanh", color: "text-green-500" },
                  { icon: RotateCcw, text: "Đổi trả 7 ngày", color: "text-orange-500" }
                ].map((badge, i) => (
                  <div key={i} className="flex items-center gap-2 p-2 bg-gray-50/50 rounded-xl border border-gray-100 shadow-sm">
                    <badge.icon className={`w-3 h-3 ${badge.color}`} />
                    <span className="text-[9px] font-black text-gray-700 uppercase tracking-tighter truncate">{badge.text}</span>
                  </div>
                ))}
              </div>

              {/* Reviews Section */}
              <div id="product-reviews" className="mt-8 space-y-6">
                <div className="flex items-center justify-between border-l-4 border-primary-dark pl-3">
                  <h3 className="text-lg font-black text-gray-900 uppercase tracking-wider">Đánh giá từ khách hàng</h3>
                  {(() => {
                    const check = canUserReviewProduct(productPage.id);
                    if (check.canReview) {
                      return (
                        <button
                          type="button"
                          onClick={() => setShowWriteReview(!showWriteReview)}
                          className="px-4 py-2 rounded-xl bg-primary-dark/10 hover:bg-primary-dark text-primary-dark hover:text-white font-bold text-xs transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>{showWriteReview ? "Đóng viết đánh giá" : "Viết đánh giá sản phẩm"}</span>
                        </button>
                      );
                    }
                    if (check.reason === 'awaiting_receipt_confirmation') {
                      return (
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] text-amber-700 font-bold bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-xl flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" /> Chờ xác nhận đã nhận hàng
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowMyOrders(true)}
                            className="text-xs text-primary-dark font-black underline hover:text-primary-dark/80 cursor-pointer"
                          >
                            Đơn mua
                          </button>
                        </div>
                      );
                    }
                    if (check.reason === 'already_reviewed') {
                      return (
                        <span className="px-3.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold text-xs flex items-center gap-1.5">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Bạn đã đánh giá sản phẩm này</span>
                        </span>
                      );
                    }
                    if (check.reason === 'review_expired') {
                      return null;
                    }
                    return (
                      <button
                        type="button"
                        onClick={() => {
                          if (!user) {
                            showAlert("Vui lòng đăng nhập để kiểm tra lịch sử mua hàng bạn nhé! 🌸", "info");
                            setShowLogin(true);
                          } else {
                            showAlert("Chỉ khách hàng đã đặt mua và ấn 'Xác nhận đã nhận hàng' mới có thể gửi đánh giá sản phẩm này bạn nhé! 🎀", "info");
                          }
                        }}
                        className="px-3.5 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-500 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                        title="Chỉ khách hàng đã mua và xác nhận đã nhận hàng mới có thể đánh giá"
                      >
                        <ShieldAlert className="w-3.5 h-3.5 text-gray-400" />
                        <span>Chỉ khách đã nhận hàng mới được đánh giá</span>
                      </button>
                    );
                  })()}
                </div>

                {(() => {
                  const currentAllReviews = [
                    ...allReviews.filter(r => String(r.productId) === productPage.id.toString()),
                    ...(productPage.reviewsList || [])
                  ].filter((rev) => !isTestReviewRecord(rev)).filter((rev, idx, self) =>
                    idx === self.findIndex((t) => (rev.id && t.id === rev.id) || (t.createdAt === rev.createdAt && t.userId === rev.userId))
                  );

                  const totalReviews = currentAllReviews.length;
                  const count5 = currentAllReviews.filter(r => Math.min(5, Math.max(1, Math.round(Number(r.rating) || 0))) === 5).length;
                  const count4 = currentAllReviews.filter(r => Math.round(Number(r.rating) || 0) === 4).length;
                  const count3 = currentAllReviews.filter(r => Math.round(Number(r.rating) || 0) === 3).length;
                  const count2 = currentAllReviews.filter(r => Math.round(Number(r.rating) || 0) === 2).length;
                  const count1 = currentAllReviews.filter(r => Math.round(Number(r.rating) || 0) === 1).length;
                  const weightedSum = 5 * count5 + 4 * count4 + 3 * count3 + 2 * count2 + 1 * count1;
                  const avgNumeric = totalReviews > 0 ? weightedSum / totalReviews : 0;
                  const avgRounded = Math.round(avgNumeric * 10) / 10;
                  const avgRatingDisplay = totalReviews > 0
                    ? (Number.isInteger(avgRounded) ? String(avgRounded) : avgRounded.toFixed(1).replace('.', ','))
                    : "0";
                  const countComment = currentAllReviews.filter(r => Boolean(r.comment && r.comment.trim())).length;
                  const countMedia = currentAllReviews.filter(r => Boolean(r.images && r.images.length > 0)).length;

                  const filteredReviews = currentAllReviews.filter(r => {
                    if (reviewFilterTab === '5') return Math.round(Number(r.rating) || 0) === 5;
                    if (reviewFilterTab === '4') return Math.round(Number(r.rating) || 0) === 4;
                    if (reviewFilterTab === '3') return Math.round(Number(r.rating) || 0) === 3;
                    if (reviewFilterTab === '2') return Math.round(Number(r.rating) || 0) === 2;
                    if (reviewFilterTab === '1') return Math.round(Number(r.rating) || 0) === 1;
                    if (reviewFilterTab === 'has_comment') return Boolean(r.comment && r.comment.trim());
                    if (reviewFilterTab === 'has_media') return Boolean(r.images && r.images.length > 0);
                    return true;
                  }).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

                  const reviewPagesList: any[][] = [];
                  let currentPageItems: any[] = [];
                  for (const rev of filteredReviews) {
                    const revHasMedia = Boolean(rev.images && rev.images.length > 0);
                    const pageHasMedia = currentPageItems.some(item => Boolean(item.images && item.images.length > 0));
                    const maxForPage = (pageHasMedia || revHasMedia) ? 3 : 4;
                    if (currentPageItems.length >= maxForPage) {
                      reviewPagesList.push(currentPageItems);
                      currentPageItems = [rev];
                    } else {
                      currentPageItems.push(rev);
                    }
                  }
                  if (currentPageItems.length > 0) {
                    reviewPagesList.push(currentPageItems);
                  }
                  const totalReviewPages = Math.max(1, reviewPagesList.length);
                  const safeReviewPage = Math.min(Math.max(1, reviewPage), totalReviewPages);
                  const paginatedReviews = reviewPagesList[safeReviewPage - 1] || [];

                  return (
                    <div className="space-y-6">
                      <div className="bg-[#fffbf8] p-5 sm:p-6 rounded-3xl border border-[#fbd8c7] flex flex-col md:flex-row items-center gap-6 shadow-xs">
                        <div className="flex flex-col items-center justify-center text-center shrink-0 min-w-[155px]">
                          <div className="text-3xl sm:text-4xl font-black text-[#ee4d2d]">
                            {avgRatingDisplay} <span className="text-lg font-bold text-gray-400">trên 5</span>
                          </div>
                          <div className="flex items-center gap-1 mt-2">
                            {[1, 2, 3, 4, 5].map((s) => (
                              <Star
                                key={s}
                                className={`w-4 h-4 ${totalReviews > 0 && Math.round(avgNumeric) >= s ? 'fill-[#ee4d2d] text-[#ee4d2d]' : 'text-gray-200'}`}
                              />
                            ))}
                          </div>
                          <span className="text-xs font-bold text-gray-600 mt-1.5">
                            Đánh giá {avgRatingDisplay}/5 từ {totalReviews} khách
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-2 flex-grow">
                          {[
                            { id: 'all', label: `Tất cả (${totalReviews})` },
                            { id: '5', label: `5 Sao (${count5})` },
                            { id: '4', label: `4 Sao (${count4})` },
                            { id: '3', label: `3 Sao (${count3})` },
                            { id: '2', label: `2 Sao (${count2})` },
                            { id: '1', label: `1 Sao (${count1})` },
                            { id: 'has_comment', label: `Có Bình luận (${countComment})` },
                            { id: 'has_media', label: `Có Hình ảnh / Video (${countMedia})` }
                          ].map((tab) => (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => {
                                setReviewFilterTab(tab.id as any);
                                setReviewPage(1);
                              }}
                              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all border ${
                                reviewFilterTab === tab.id
                                  ? 'bg-[#ee4d2d] text-white border-[#ee4d2d] shadow-sm'
                                  : 'bg-white text-gray-700 border-gray-200 hover:border-[#ee4d2d]/50 hover:text-[#ee4d2d]'
                              }`}
                            >
                              {tab.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {canUserReviewProduct(productPage.id).canReview && (showWriteReview || (reviewingContext && reviewingContext.productId === productPage.id.toString())) && (
                        <div className="bg-white p-6 rounded-[2rem] border-2 border-primary-light/20 shadow-md space-y-5">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 bg-primary-light/30 rounded-xl flex items-center justify-center text-primary-dark">
                                <Star className="w-5 h-5 fill-current" />
                              </div>
                              <div>
                                <h4 className="text-base font-black text-gray-900">Gửi lời yêu thương 🎀</h4>
                                <p className="text-xs text-gray-400 font-semibold">Chia sẻ trải nghiệm sử dụng sản phẩm của bạn</p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setShowWriteReview(false)}
                              className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="space-y-4">
                            <div className="flex items-center gap-2 bg-gray-50 p-3 rounded-2xl w-fit">
                              {[1, 2, 3, 4, 5].map(s => (
                                <button key={s} type="button" onClick={() => setReviewRating(s)} className={`p-1.5 rounded-lg transition-all ${reviewRating >= s ? 'bg-yellow-400 text-white shadow-md' : 'bg-white text-gray-300'}`}>
                                  <Star className={`w-4 h-4 ${reviewRating >= s ? 'fill-current' : ''}`} />
                                </button>
                              ))}
                              <span className="text-xs font-bold text-gray-600 ml-2">
                                {reviewRating === 5 ? "Tuyệt vời ⭐⭐⭐⭐⭐" : reviewRating === 4 ? "Hài lòng ⭐⭐⭐⭐" : reviewRating === 3 ? "Bình thường ⭐⭐⭐" : reviewRating === 2 ? "Không hài lòng ⭐⭐" : "Rất tệ ⭐"}
                              </span>
                            </div>

                            <div className="relative group">
                              <textarea
                                value={reviewComment}
                                onChange={e => setReviewComment(e.target.value)}
                                placeholder="Hãy chia sẻ cảm nhận của bạn về chất lượng sản phẩm, cách đóng gói và giao hàng nhé... ✨"
                                className="w-full px-5 py-3 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-primary-light focus:bg-white outline-none font-bold h-24 resize-none transition-all shadow-sm text-sm"
                              />
                            </div>

                            <div className="space-y-2">
                              <div className="flex items-center justify-between text-xs">
                                <label className="font-bold text-gray-700 flex items-center gap-1.5">
                                  <LinkIcon className="w-3.5 h-3.5 text-primary-dark" />
                                  <span>Đăng kèm hình ảnh (dán đường link ảnh, giới hạn 5 ảnh):</span>
                                </label>
                                <span className="text-gray-400 font-bold">{reviewImages.length}/5 ảnh</span>
                              </div>
                              <div className="flex gap-2">
                                <div className="relative flex-grow">
                                  <input
                                    type="url"
                                    value={reviewImageUrlInput}
                                    onChange={e => setReviewImageUrlInput(e.target.value)}
                                    onKeyDown={e => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        handleAddReviewImageUrl();
                                      }
                                    }}
                                    placeholder="Dán link ảnh tại đây (VD: https://...)"
                                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-xs font-semibold focus:border-primary-dark outline-none bg-gray-50/50"
                                  />
                                </div>
                                <button
                                  type="button"
                                  onClick={handleAddReviewImageUrl}
                                  disabled={reviewImages.length >= 5 || !reviewImageUrlInput.trim()}
                                  className="px-4 py-2.5 bg-primary-dark hover:bg-black text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                                >
                                  Thêm ảnh
                                </button>
                              </div>

                              {reviewImages.length > 0 && (
                                <div className="flex gap-2 overflow-x-auto no-scrollbar pt-2">
                                  {reviewImages.map((img, i) => (
                                    <div key={i} className="relative w-16 h-16 rounded-xl border border-gray-200 overflow-hidden shrink-0 shadow-sm group">
                                      <img src={cleanImageUrl(img)} alt={`Ảnh đánh giá ${i + 1}`} className="w-full h-full object-cover" />
                                      <button
                                        type="button"
                                        onClick={() => setReviewImages(prev => prev.filter((_, idx) => idx !== i))}
                                        className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-md hover:bg-red-600 transition-colors shadow-sm"
                                        title="Xóa ảnh"
                                      >
                                        <X className="w-3 h-3" />
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={handleSubmitReview}
                              className="w-full py-3.5 btn-primary shadow-lg text-sm uppercase tracking-wider font-black"
                            >
                              Gửi đánh giá ngay ✨
                            </button>

                            {!user && (
                              <p className="text-[10px] text-center text-red-500 font-black uppercase tracking-widest italic flex items-center justify-center gap-2">
                                <Info className="w-3 h-3" /> Bạn cần đăng nhập nhé 🐾
                              </p>
                            )}
                          </div>
                        </div>
                      )}

                      <div className="space-y-4">
                        {paginatedReviews.length > 0 ? (
                          paginatedReviews.map((review, idx) => (
                            <div key={review.id || idx} className="p-5 sm:p-6 bg-white rounded-2xl border border-gray-100 shadow-xs space-y-3">
                              <div className="flex justify-between items-start">
                                <div className="flex items-center gap-3">
                                  <div className="w-10 h-10 bg-primary-light/50 rounded-full flex items-center justify-center text-primary-dark font-black shadow-xs border-2 border-white text-sm">
                                    {review.userName.charAt(0).toUpperCase()}
                                  </div>
                                  <div>
                                    <p className="font-black text-gray-900 text-xs">{review.userName}</p>
                                    <div className="flex items-center gap-1 mt-0.5">
                                      {[...Array(5)].map((_, i) => (
                                        <Star key={i} className={`w-3.5 h-3.5 ${i < review.rating ? 'fill-yellow-400 text-yellow-400' : 'text-gray-200'}`} />
                                      ))}
                                    </div>
                                  </div>
                                </div>
                                <span className="text-[10px] font-bold text-gray-400 italic">
                                  {new Date(review.createdAt).toLocaleDateString('vi-VN')}
                                </span>
                              </div>

                              {review.comment && (
                                <p className="text-gray-700 font-semibold leading-relaxed text-sm">
                                  {review.comment}
                                </p>
                              )}

                              {review.images && review.images.length > 0 && (
                                <div className="flex flex-wrap gap-2 pt-1">
                                  {review.images.map((img: string, i: number) => (
                                    <div key={i} className="w-20 h-20 rounded-xl overflow-hidden border border-gray-100 shadow-xs shrink-0 cursor-pointer hover:opacity-90 transition-opacity">
                                      <img
                                        src={cleanImageUrl(img)}
                                        alt={`Ảnh đánh giá ${i + 1}`}
                                        className="w-full h-full object-cover"
                                        onError={(e) => {
                                          (e.target as HTMLImageElement).src = "https://picsum.photos/seed/review-ph/200/200";
                                        }}
                                      />
                                    </div>
                                  ))}
                                </div>
                              )}

                              {(review.sellerReply?.text || review.sellerResponse) && (
                                <div className="mt-3 p-3.5 bg-amber-50/70 rounded-2xl border border-amber-200/70 text-xs space-y-1">
                                  <div className="flex items-center justify-between text-amber-900 font-black">
                                    <span className="flex items-center gap-1.5">
                                      <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                                      Shop Sinh Viên 🌸
                                    </span>
                                    {review.sellerReply?.repliedAt && (
                                      <span className="text-[10px] text-gray-400 font-normal">
                                        {new Date(review.sellerReply.repliedAt).toLocaleDateString('vi-VN')}
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-gray-700 font-medium leading-relaxed">
                                    {review.sellerReply?.text || review.sellerResponse}
                                  </p>
                                </div>
                              )}
                            </div>
                          ))
                        ) : (
                          <div className="py-16 text-center space-y-3 bg-gray-50 rounded-3xl border-2 border-dashed border-gray-200">
                            <Sparkles className="w-8 h-8 mx-auto text-primary-light" />
                            <p className="text-gray-400 font-bold text-xs">Chưa có đánh giá nào phù hợp với bộ lọc này ✨</p>
                          </div>
                        )}
                      </div>

                      {totalReviewPages > 1 && (
                        <div className="flex items-center justify-center gap-2 pt-6 border-t border-gray-100">
                          <button
                            type="button"
                            onClick={() => {
                              setReviewPage(Math.max(safeReviewPage - 1, 1));
                              const el = document.getElementById("product-reviews");
                              if (el) el.scrollIntoView({ behavior: "smooth" });
                            }}
                            disabled={safeReviewPage === 1}
                            className="p-2 rounded-xl border border-gray-200 text-gray-500 hover:border-primary-dark hover:text-primary-dark disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                            title="Trang trước"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>

                          <div className="flex items-center gap-1">
                            {generatePaginationPages(safeReviewPage, totalReviewPages).map((p, pIdx) => (
                              typeof p === 'number' ? (
                                <button
                                  key={pIdx}
                                  type="button"
                                  onClick={() => {
                                    setReviewPage(p);
                                    const el = document.getElementById("product-reviews");
                                    if (el) el.scrollIntoView({ behavior: "smooth" });
                                  }}
                                  className={`w-8 h-8 rounded-lg font-black text-xs transition-all cursor-pointer ${
                                    safeReviewPage === p
                                      ? 'bg-primary-dark text-white shadow-sm'
                                      : 'bg-white border border-gray-200 text-gray-700 hover:border-primary-light hover:text-primary-dark'
                                  }`}
                                >
                                  {p}
                                </button>
                              ) : (
                                <span key={pIdx} className="w-6 text-center text-gray-400 font-bold text-xs">...</span>
                              )
                            ))}
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setReviewPage(Math.min(safeReviewPage + 1, totalReviewPages));
                              const el = document.getElementById("product-reviews");
                              if (el) el.scrollIntoView({ behavior: "smooth" });
                            }}
                            disabled={safeReviewPage === totalReviewPages}
                            className="p-2 rounded-xl border border-gray-200 text-gray-500 hover:border-primary-dark hover:text-primary-dark disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                            title="Trang sau"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-20">
        </div>
      </div>
    </section>
  );
}
