import React, { useState, useMemo } from 'react';
import { X, Search, Sparkles, Flame, Eye, ShoppingCart, Filter, ArrowUpDown } from 'lucide-react';
import { Product } from '../constants';
import { getEffectiveOriginalPrice } from '../utils/helpers';

interface FullCatalogModalProps {
  isOpen: boolean;
  onClose: () => void;
  catalogType: 'newest' | 'best_selling' | 'combo' | 'gifts';
  products: Product[];
  onAddToCart: (product: Product) => void;
  onOpenProduct: (product: Product) => void;
  onQuickView: (product: Product) => void;
  categories: any[];
}

export const FullCatalogModal: React.FC<FullCatalogModalProps> = ({
  isOpen,
  onClose,
  catalogType,
  products,
  onAddToCart,
  onOpenProduct,
  onQuickView,
  categories
}) => {
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState('all');
  const [sortBy, setSortBy] = useState<'default' | 'price_asc' | 'price_desc'>(
    'default'
  );

  const titleConfig = useMemo(() => {
    switch (catalogType) {
      case 'newest':
        return {
          title: 'Bộ Sưu Tập Sản Phẩm Mới 🌸',
          subtitle: 'Những món văn phòng phẩm vừa cập bến kệ Shop Sinh Viên',
          badge: 'Mới Nhất'
        };
      case 'best_selling':
        return {
          title: 'Top Sản Phẩm Bán Chạy Nhất 🔥',
          subtitle: 'Các món được học sinh, sinh viên yêu thích và săn đón nhiều nhất',
          badge: 'Hot Seller'
        };
      case 'combo':
        return {
          title: 'Combo Học Tập Tiết Kiệm 🎒',
          subtitle: 'Mua theo bộ để nhận giá ưu đãi và quà tặng kèm xinh xắn',
          badge: 'Tiết Kiệm'
        };
      case 'gifts':
        return {
          title: 'Góc Quà Tặng Xinh Xắn 🎁',
          subtitle: 'Những món quà dễ thương, ý nghĩa dành tặng bạn bè và người thương',
          badge: 'Quà Tặng'
        };
    }
  }, [catalogType]);

  const displayProducts = useMemo(() => {
    let list = [...products];

    // Filter by type
    if (catalogType === 'newest') {
      list.sort((a, b) => Number(b.id || 0) - Number(a.id || 0));
    } else if (catalogType === 'best_selling') {
      list.sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0));
    } else if (catalogType === 'combo') {
      list = list.filter(p => p.purchaseMode === 'combo' || (p.combos && p.combos.length > 0) || (p.name || '').toLowerCase().includes('combo') || (p.name || '').toLowerCase().includes('set'));
    } else if (catalogType === 'gifts') {
      list = list.filter(p => (p.name || '').toLowerCase().includes('quà') || (p.name || '').toLowerCase().includes('set') || p.category === 'gift' || (p.rating || 0) >= 4.8);
    }

    // Category filter
    if (selectedCat !== 'all') {
      list = list.filter(p => p.category === selectedCat);
    }

    // Keyword search
    if (search.trim()) {
      const q = search.toLowerCase().trim();
      list = list.filter(p => (p.name || '').toLowerCase().includes(q) || (p.brand || '').toLowerCase().includes(q));
    }

    // User price sorting override
    if (sortBy === 'price_asc') {
      list.sort((a, b) => (Number(a.price) || 0) - (Number(b.price) || 0));
    } else if (sortBy === 'price_desc') {
      list.sort((a, b) => (Number(b.price) || 0) - (Number(a.price) || 0));
    }

    return list;
  }, [products, catalogType, selectedCat, search, sortBy]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[240] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in">
      <div className="bg-white w-full max-w-5xl rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col h-[700px] max-h-[92vh] animate-scale-in">
        {/* Header */}
        <div className="p-6 sm:p-7 border-b border-gray-100 flex items-center justify-between bg-gradient-to-r from-primary-light/30 via-white to-pink-50/50 shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full text-xs font-black bg-primary text-white shadow-xs">
                {titleConfig.badge}
              </span>
              <h3 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
                {titleConfig.title}
              </h3>
            </div>
            <p className="text-xs text-gray-500 font-bold mt-1">
              {titleConfig.subtitle} ({displayProducts.length} sản phẩm)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-full transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter Bar */}
        <div className="p-4 bg-gray-50/70 border-b border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm kiếm sản phẩm..."
              className="w-full pl-10 pr-4 py-2 bg-white rounded-xl border border-gray-200 text-xs font-bold outline-none focus:border-primary-dark"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto custom-scrollbar pb-1 sm:pb-0">
            <select
              value={selectedCat}
              onChange={(e) => setSelectedCat(e.target.value)}
              className="px-3 py-2 bg-white rounded-xl border border-gray-200 text-xs font-bold text-gray-700 outline-none cursor-pointer"
            >
              <option value="all">Tất cả danh mục</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="px-3 py-2 bg-white rounded-xl border border-gray-200 text-xs font-bold text-gray-700 outline-none cursor-pointer"
            >
              <option value="default">Sắp xếp mặc định</option>
              <option value="price_asc">Giá: Thấp đến Cao</option>
              <option value="price_desc">Giá: Cao đến Thấp</option>
            </select>
          </div>
        </div>

        {/* Product Grid Content Body */}
        <div className="flex-1 overflow-y-auto p-6 custom-scrollbar bg-gray-50/30">
          {displayProducts.length === 0 ? (
            <div className="py-24 text-center">
              <Sparkles className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-sm font-bold text-gray-500">Không tìm thấy sản phẩm phù hợp</p>
              <button
                onClick={() => { setSearch(''); setSelectedCat('all'); }}
                className="mt-3 text-xs font-bold text-primary-dark hover:underline"
              >
                Xóa bộ lọc
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
              {displayProducts.map((p) => {
                const safePrice = Number(p.price) || 0;
                const origPrice = getEffectiveOriginalPrice(p, null, safePrice);
                return (
                  <div
                    key={p.id}
                    className="bg-white rounded-3xl p-3.5 border border-gray-100 shadow-sm hover:shadow-md transition-all flex flex-col justify-between group"
                  >
                    <div>
                      <div className="relative aspect-square rounded-2xl overflow-hidden mb-3 bg-gray-50">
                        <img
                          src={p.image}
                          alt={p.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => onQuickView(p)}
                            className="p-2 bg-white text-gray-900 rounded-xl hover:scale-110 transition-transform shadow-md cursor-pointer"
                            title="Xem nhanh"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onAddToCart(p)}
                            className="p-2 bg-primary-dark text-white rounded-xl hover:scale-110 transition-transform shadow-md cursor-pointer"
                            title="Thêm vào giỏ"
                          >
                            <ShoppingCart className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <h4
                        onClick={() => { onOpenProduct(p); onClose(); }}
                        className="font-bold text-xs text-gray-800 line-clamp-2 hover:text-primary-dark cursor-pointer transition-colors"
                      >
                        {p.name}
                      </h4>
                    </div>

                    <div className="pt-3">
                      <div className="flex items-baseline gap-2 mb-2">
                        <span className="text-sm font-black text-primary-dark">
                          {safePrice.toLocaleString('vi-VN')}đ
                        </span>
                        {origPrice > safePrice && (
                          <span className="text-[10px] text-gray-400 line-through">
                            {origPrice.toLocaleString('vi-VN')}đ
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between text-[10px] text-gray-400 font-bold border-t border-gray-50 pt-2">
                        <span>Đã bán {p.soldCount || 0}</span>
                        <span className="text-amber-500">★ 4.9</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
