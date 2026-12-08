import React from 'react';
import { Heart, X, ShoppingBag, Trash2, ArrowRight, Sparkles } from 'lucide-react';
import { getEffectiveOriginalPrice } from '../utils/helpers';

interface WishlistModalProps {
  isOpen: boolean;
  onClose: () => void;
  wishlistIds: (number | string)[];
  products: any[];
  onToggleWishlist: (productId: number | string) => void;
  onAddToCart: (product: any) => void;
  onSelectProduct: (product: any) => void;
}

export const WishlistModal: React.FC<WishlistModalProps> = ({
  isOpen,
  onClose,
  wishlistIds,
  products,
  onToggleWishlist,
  onAddToCart,
  onSelectProduct
}) => {
  if (!isOpen) return null;

  const wishlistProducts = products.filter(p => wishlistIds.includes(p.id) || wishlistIds.includes(String(p.id)));

  return (
    <div className="fixed inset-0 z-[250] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in">
      <div className="bg-white w-full max-w-2xl rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col h-[620px] max-h-[85vh] animate-scale-in">
        {/* Header */}
        <div className="p-6 sm:p-7 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shadow-xs">
              <Heart className="w-6 h-6 fill-rose-500 text-rose-500" />
            </div>
            <div>
              <h3 className="text-xl font-black text-gray-900 tracking-tight flex items-center gap-2">
                Danh Sách Yêu Thích 🎀
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-600 font-bold border border-rose-200">
                  {wishlistProducts.length} món
                </span>
              </h3>
              <p className="text-xs text-gray-400 font-bold mt-0.5">
                Các sản phẩm văn phòng phẩm xinh xắn được bạn lưu ý
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto custom-scrollbar flex-grow space-y-4">
          {wishlistProducts.length === 0 ? (
            <div className="py-16 text-center space-y-4">
              <div className="w-20 h-20 rounded-full bg-rose-50 flex items-center justify-center mx-auto text-4xl shadow-inner">
                🧸
              </div>
              <div className="space-y-1">
                <h4 className="text-base font-black text-gray-800">Chưa có sản phẩm yêu thích nào</h4>
                <p className="text-xs text-gray-400 max-w-xs mx-auto leading-relaxed">
                  Hãy thả tim các sản phẩm bạn quan tâm để lưu lại và dễ dàng mua sắm bất cứ lúc nào nhé! 🌸
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2.5 rounded-xl bg-primary-dark text-white font-black text-xs hover:bg-primary-dark/95 transition-all shadow-md inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Khám phá sản phẩm ngay</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {wishlistProducts.map(product => {
                const effectiveOrig = getEffectiveOriginalPrice(product);
                const safePrice = Number(product.price) || 0;
                const discountPercent = effectiveOrig > safePrice && safePrice > 0
                  ? Math.round(((effectiveOrig - safePrice) / effectiveOrig) * 100)
                  : 0;

                return (
                  <div
                    key={product.id}
                    className="p-4 rounded-2xl border border-gray-200 bg-white hover:border-primary-light/60 transition-all flex gap-3.5 group relative shadow-2xs hover:shadow-sm"
                  >
                    {/* Thumbnail */}
                    <div 
                      onClick={() => {
                        onSelectProduct(product);
                        onClose();
                      }}
                      className="w-20 h-20 rounded-xl overflow-hidden bg-gray-50 shrink-0 cursor-pointer relative"
                    >
                      <img
                        src={product.image || 'https://picsum.photos/seed/placeholder/200/200'}
                        alt={product.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                      {discountPercent > 0 && (
                        <span className="absolute top-1 left-1 px-1.5 py-0.2 rounded-md bg-rose-500 text-white text-[9px] font-black">
                          -{discountPercent}%
                        </span>
                      )}
                    </div>

                    {/* Product Details */}
                    <div className="flex-1 flex flex-col justify-between min-w-0">
                      <div>
                        <h5
                          onClick={() => {
                            onSelectProduct(product);
                            onClose();
                          }}
                          className="font-bold text-xs text-gray-900 line-clamp-2 hover:text-primary-dark cursor-pointer transition-colors leading-snug"
                        >
                          {product.name}
                        </h5>
                        <div className="flex items-baseline gap-2 mt-1">
                          <span className="text-sm font-black text-primary-dark">
                            {(Number(product.price) || 0).toLocaleString('vi-VN')}đ
                          </span>
                          {effectiveOrig > safePrice && (
                            <span className="text-[11px] text-gray-400 line-through">
                              {effectiveOrig.toLocaleString('vi-VN')}đ
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-2 pt-2 mt-1 border-t border-gray-100">
                        <button
                          type="button"
                          onClick={() => {
                            onAddToCart(product);
                          }}
                          className="flex-1 py-1.5 px-3 rounded-lg bg-primary-light/20 hover:bg-primary-dark text-primary-dark hover:text-white font-bold text-[11px] transition-all flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <ShoppingBag className="w-3 h-3" />
                          <span>Thêm giỏ</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleWishlist(product.id)}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          title="Bỏ thích"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        {wishlistProducts.length > 0 && (
          <div className="p-4 bg-gray-50 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500 font-medium">
            <span>Tổng cộng {wishlistProducts.length} món đồ yêu thích</span>
            <button
              type="button"
              onClick={onClose}
              className="text-primary-dark font-black hover:underline cursor-pointer flex items-center gap-1"
            >
              <span>Tiếp tục xem sắm</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
