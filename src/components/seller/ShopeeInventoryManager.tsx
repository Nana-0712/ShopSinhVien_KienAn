import React, { useState, useMemo } from 'react';
import { 
  Search, Plus, Check, X, Edit3, ChevronDown, 
  ChevronRight, Package, Layers, Eye
} from 'lucide-react';
import { Product, ProductVariantItem } from '../../constants';

interface ShopeeInventoryManagerProps {
  products: Product[];
  categories: any[];
  onUpdateProductStock: (productId: string | number, newTotalStock: number, updatedVariants?: ProductVariantItem[]) => Promise<void> | void;
  onUpdateProduct?: (product: Product) => Promise<void> | void;
  onEditProduct: (product: Product) => void;
  showAlert: (msg: string, type: 'success' | 'error' | 'warning' | 'info') => void;
  canEdit?: boolean;
  canEditProduct?: boolean;
}

export const ShopeeInventoryManager: React.FC<ShopeeInventoryManagerProps> = ({
  products,
  categories,
  onUpdateProductStock,
  onUpdateProduct,
  onEditProduct,
  showAlert,
  canEdit = true,
  canEditProduct = true,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'in_stock' | 'low_stock' | 'out_of_stock'>('all');
  const [sortBy, setSortBy] = useState<'stock_asc' | 'stock_desc' | 'sold_desc' | 'name_asc'>('stock_asc');
  
  // Expanded products for variants
  const [expandedProductIds, setExpandedProductIds] = useState<Record<string, boolean>>({});

  // Inline stock editing: productId -> number
  const [editingStock, setEditingStock] = useState<{ [id: string]: number }>({});
  // Inline variant stock editing: `${productId}_${variantId}` -> number
  const [editingVariantStock, setEditingVariantStock] = useState<{ [key: string]: number }>({});

  // Inline cost price (Giá nhập) editing
  const [editingCostPrice, setEditingCostPrice] = useState<{ [id: string]: number }>({});
  // Inline original price (Giá niêm yết) editing
  const [editingOriginalPrice, setEditingOriginalPrice] = useState<{ [id: string]: number }>({});
  // Inline sale price (Giá bán) editing for main product
  const [editingSalePrice, setEditingSalePrice] = useState<{ [id: string]: number }>({});
  // Inline variant cost price editing: `${productId}_${variantIndex}` -> number
  const [editingVariantCostPrice, setEditingVariantCostPrice] = useState<{ [key: string]: number }>({});
  // Inline variant original price editing: `${productId}_${variantIndex}` -> number
  const [editingVariantOriginalPrice, setEditingVariantOriginalPrice] = useState<{ [key: string]: number }>({});
  // Inline variant sale price editing: `${productId}_${variantIndex}` -> number
  const [editingVariantPrice, setEditingVariantPrice] = useState<{ [key: string]: number }>({});

  // Quick Restock Modal
  const [restockModalProduct, setRestockModalProduct] = useState<Product | null>(null);
  const [restockAmount, setRestockAmount] = useState<number>(50);
  const [restockVariantId, setRestockVariantId] = useState<string>('all');
  const [restockNote, setRestockNote] = useState<string>('Nhập kho định kỳ');
  const [isSaving, setIsSaving] = useState(false);

  // Helper to get effective stock of a product
  const getProductStock = (p: Product): number => {
    if (p.variantsList && p.variantsList.length > 0) {
      return p.variantsList.reduce((acc, v) => acc + (Number(v.stock) || 0), 0);
    }
    return Number(p.totalStock) || 0;
  };

  // Stats
  const stats = useMemo(() => {
    const totalItems = products.length;
    let totalStockUnits = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;
    let totalInventoryValue = 0;

    products.forEach(p => {
      const stock = getProductStock(p);
      totalStockUnits += stock;
      totalInventoryValue += stock * (Number(p.price) || 0);

      if (stock === 0) {
        outOfStockCount++;
      } else if (stock < 10) {
        lowStockCount++;
      }
    });

    return {
      totalItems,
      totalStockUnits,
      lowStockCount,
      outOfStockCount,
      totalInventoryValue,
    };
  }, [products]);

  // Filtered & sorted products
  const filteredProducts = useMemo(() => {
    return products
      .filter(p => {
        // Search
        const q = searchQuery.toLowerCase().trim();
        const matchSearch = 
          !q ||
          (p.name || '').toLowerCase().includes(q) ||
          String(p.id).toLowerCase().includes(q) ||
          (p.sku || '').toLowerCase().includes(q);
        if (!matchSearch) return false;

        // Category
        if (selectedCategory !== 'all' && p.category !== selectedCategory) {
          return false;
        }

        // Stock status
        const stock = getProductStock(p);
        if (stockFilter === 'in_stock' && stock < 10) return false;
        if (stockFilter === 'low_stock' && (stock === 0 || stock >= 10)) return false;
        if (stockFilter === 'out_of_stock' && stock > 0) return false;

        return true;
      })
      .sort((a, b) => {
        const stockA = getProductStock(a);
        const stockB = getProductStock(b);

        if (sortBy === 'stock_asc') return stockA - stockB;
        if (sortBy === 'stock_desc') return stockB - stockA;
        if (sortBy === 'sold_desc') return (Number(b.soldCount) || 0) - (Number(a.soldCount) || 0);
        if (sortBy === 'name_asc') return (a.name || '').localeCompare(b.name || '');
        return 0;
      });
  }, [products, searchQuery, selectedCategory, stockFilter, sortBy]);

  // Toggle expand variants
  const toggleExpand = (productId: string | number) => {
    const key = String(productId);
    setExpandedProductIds(prev => ({ ...prev, [key]: !prev[key] }));
  };

  // Save inline stock for main product
  const handleSaveInlineStock = async (product: Product) => {
    if (!canEdit) return;
    const key = String(product.id);
    const newStock = editingStock[key];
    if (newStock === undefined || isNaN(newStock) || newStock < 0) return;

    setIsSaving(true);
    try {
      if (product.variantsList && product.variantsList.length > 0) {
        // Distribute stock evenly among variants or proportional
        const count = product.variantsList.length;
        const eachStock = Math.floor(newStock / count);
        const remainder = newStock % count;

        const updatedVariants = product.variantsList.map((v, idx) => ({
          ...v,
          stock: eachStock + (idx === 0 ? remainder : 0)
        }));
        await onUpdateProductStock(product.id, newStock, updatedVariants);
      } else {
        await onUpdateProductStock(product.id, newStock);
      }

      setEditingStock(prev => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
      showAlert(`Đã cập nhật tồn kho cho "${product.name}" thành ${newStock}!`, 'success');
    } catch (err) {
      console.error(err);
      showAlert('Không thể cập nhật tồn kho.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Save inline stock for single variant
  const handleSaveVariantStock = async (product: Product, variantIndex: number, newVariantStock: number) => {
    if (!canEdit) return;
    if (isNaN(newVariantStock) || newVariantStock < 0 || !product.variantsList) return;

    setIsSaving(true);
    try {
      const updatedVariants = [...product.variantsList];
      updatedVariants[variantIndex] = {
        ...updatedVariants[variantIndex],
        stock: newVariantStock
      };

      const newTotal = updatedVariants.reduce((sum, v) => sum + (Number(v.stock) || 0), 0);
      await onUpdateProductStock(product.id, newTotal, updatedVariants);

      const vKey = `${product.id}_${variantIndex}`;
      setEditingVariantStock(prev => {
        const copy = { ...prev };
        delete copy[vKey];
        return copy;
      });
      showAlert(`Đã cập nhật tồn kho phân loại thành ${newVariantStock}!`, 'success');
    } catch (err) {
      console.error(err);
      showAlert('Không thể cập nhật phân loại.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Save inline cost price (Giá nhập) for main product
  const handleSaveCostPrice = async (product: Product) => {
    if (!canEdit) return;
    const key = String(product.id);
    const newCost = editingCostPrice[key];
    if (newCost === undefined || isNaN(newCost) || newCost < 0) return;

    setIsSaving(true);
    try {
      let updatedVariants = product.variantsList ? [...product.variantsList] : undefined;
      if (updatedVariants && updatedVariants.length > 0) {
        updatedVariants = updatedVariants.map(v => ({
          ...v,
          costPrice: v.costPrice !== undefined ? v.costPrice : newCost
        }));
      }

      const updatedProd: Product = {
        ...product,
        costPrice: newCost,
        variantsList: updatedVariants
      };

      if (onUpdateProduct) {
        await onUpdateProduct(updatedProd);
      }
      setEditingCostPrice(prev => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
      showAlert(`Đã cập nhật giá nhập cho "${product.name}" thành ${newCost.toLocaleString('vi-VN')}đ!`, 'success');
    } catch (err) {
      console.error(err);
      showAlert('Không thể cập nhật giá nhập.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Save inline original price (Giá niêm yết) for main product
  const handleSaveOriginalPrice = async (product: Product) => {
    if (!canEdit) return;
    const key = String(product.id);
    const newOrig = editingOriginalPrice[key];
    if (newOrig === undefined || isNaN(newOrig) || newOrig < 0) return;

    setIsSaving(true);
    try {
      const updatedProd: Product = {
        ...product,
        originalPrice: newOrig
      };

      if (onUpdateProduct) {
        await onUpdateProduct(updatedProd);
      }
      setEditingOriginalPrice(prev => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
      showAlert(`Đã cập nhật giá niêm yết cho "${product.name}" thành ${newOrig.toLocaleString('vi-VN')}đ!`, 'success');
    } catch (err) {
      console.error(err);
      showAlert('Không thể cập nhật giá niêm yết.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Save inline sale price (Giá bán) for main product
  const handleSaveSalePrice = async (product: Product) => {
    if (!canEdit) return;
    const key = String(product.id);
    const newPrice = editingSalePrice[key];
    if (newPrice === undefined || isNaN(newPrice) || newPrice < 0) return;

    setIsSaving(true);
    try {
      const updatedProd: Product = {
        ...product,
        price: newPrice
      };

      if (onUpdateProduct) {
        await onUpdateProduct(updatedProd);
      }
      setEditingSalePrice(prev => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
      showAlert(`Đã cập nhật giá bán cho "${product.name}" thành ${newPrice.toLocaleString('vi-VN')}đ!`, 'success');
    } catch (err) {
      console.error(err);
      showAlert('Không thể cập nhật giá bán.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Save inline cost price (Giá nhập) for variant
  const handleSaveVariantCostPrice = async (product: Product, variantIndex: number, newCost: number) => {
    if (!canEdit) return;
    if (isNaN(newCost) || newCost < 0 || !product.variantsList) return;

    setIsSaving(true);
    try {
      const updatedVariants = [...product.variantsList];
      updatedVariants[variantIndex] = {
        ...updatedVariants[variantIndex],
        costPrice: newCost
      };

      const updatedProd: Product = {
        ...product,
        variantsList: updatedVariants
      };

      if (onUpdateProduct) {
        await onUpdateProduct(updatedProd);
      }

      const vKey = `${product.id}_${variantIndex}`;
      setEditingVariantCostPrice(prev => {
        const copy = { ...prev };
        delete copy[vKey];
        return copy;
      });
      showAlert(`Đã cập nhật giá nhập phân loại thành ${newCost.toLocaleString('vi-VN')}đ!`, 'success');
    } catch (err) {
      console.error(err);
      showAlert('Không thể cập nhật giá nhập phân loại.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Save inline original price (Giá niêm yết) for variant
  const handleSaveVariantOriginalPrice = async (product: Product, variantIndex: number, newOrig: number) => {
    if (!canEdit) return;
    if (isNaN(newOrig) || newOrig < 0 || !product.variantsList) return;

    setIsSaving(true);
    try {
      const updatedVariants = [...product.variantsList];
      updatedVariants[variantIndex] = {
        ...updatedVariants[variantIndex],
        originalPrice: newOrig
      };

      const updatedProd: Product = {
        ...product,
        variantsList: updatedVariants
      };

      if (onUpdateProduct) {
        await onUpdateProduct(updatedProd);
      }

      const vKey = `${product.id}_${variantIndex}`;
      setEditingVariantOriginalPrice(prev => {
        const copy = { ...prev };
        delete copy[vKey];
        return copy;
      });
      showAlert(`Đã cập nhật giá niêm yết phân loại thành ${newOrig.toLocaleString('vi-VN')}đ!`, 'success');
    } catch (err) {
      console.error(err);
      showAlert('Không thể cập nhật giá niêm yết phân loại.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Save inline sale price (Giá bán) for variant
  const handleSaveVariantPrice = async (product: Product, variantIndex: number, newPrice: number) => {
    if (!canEdit) return;
    if (isNaN(newPrice) || newPrice < 0 || !product.variantsList) return;

    setIsSaving(true);
    try {
      const updatedVariants = [...product.variantsList];
      updatedVariants[variantIndex] = {
        ...updatedVariants[variantIndex],
        price: newPrice
      };

      const prices = updatedVariants.map(v => v.price);
      const minP = Math.min(...prices);
      const maxP = Math.max(...prices);

      const updatedProd: Product = {
        ...product,
        price: minP,
        originalPrice: maxP > minP ? maxP : product.originalPrice,
        variantsList: updatedVariants
      };

      if (onUpdateProduct) {
        await onUpdateProduct(updatedProd);
      }

      const vKey = `${product.id}_${variantIndex}`;
      setEditingVariantPrice(prev => {
        const copy = { ...prev };
        delete copy[vKey];
        return copy;
      });
      showAlert(`Đã cập nhật giá bán phân loại thành ${newPrice.toLocaleString('vi-VN')}đ!`, 'success');
    } catch (err) {
      console.error(err);
      showAlert('Không thể cập nhật giá bán phân loại.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Submit quick restock modal
  const handleConfirmRestock = async () => {
    if (!canEdit) return;
    if (!restockModalProduct) return;
    const addQty = Number(restockAmount);
    if (isNaN(addQty) || addQty <= 0) {
      showAlert('Vui lòng nhập số lượng nhập thêm hợp lệ (> 0)!', 'warning');
      return;
    }

    setIsSaving(true);
    try {
      const p = restockModalProduct;
      let newTotal = getProductStock(p) + addQty;
      let updatedVariants: ProductVariantItem[] | undefined = undefined;

      if (p.variantsList && p.variantsList.length > 0) {
        if (restockVariantId === 'all') {
          // Chia đều cho các biến thể
          const count = p.variantsList.length;
          const eachAdd = Math.floor(addQty / count);
          const rem = addQty % count;

          updatedVariants = p.variantsList.map((v, i) => ({
            ...v,
            stock: (Number(v.stock) || 0) + eachAdd + (i === 0 ? rem : 0)
          }));
        } else {
          // Cộng riêng cho biến thể được chọn
          const vIdx = Number(restockVariantId);
          updatedVariants = [...p.variantsList];
          if (updatedVariants[vIdx]) {
            updatedVariants[vIdx] = {
              ...updatedVariants[vIdx],
              stock: (Number(updatedVariants[vIdx].stock) || 0) + addQty
            };
          }
        }
        newTotal = (updatedVariants || []).reduce((sum, v) => sum + (Number(v.stock) || 0), 0);
      }

      await onUpdateProductStock(p.id, newTotal, updatedVariants);
      showAlert(`Đã nhập thêm +${addQty} sản phẩm vào kho cho "${p.name}"! 📦`, 'success');
      setRestockModalProduct(null);
    } catch (err) {
      console.error(err);
      showAlert('Lỗi khi nhập hàng vào kho.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header Bar */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              Quản Lý Tồn Kho Hàng Hóa
            </h2>
            <span className="text-xs font-semibold px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md">
              {products.length} sản phẩm
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Theo dõi số lượng tồn kho theo thời gian thực, cảnh báo hết hàng và cập nhật số lượng nhập kho nhanh chóng.
          </p>

          {/* Quick Metrics Bar - Clean inline typography */}
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-3 pt-3 border-t border-slate-100">
            <span>Tổng tồn kho: <strong className="text-slate-900 font-semibold">{stats.totalStockUnits.toLocaleString('vi-VN')} cái</strong></span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>Sắp hết hàng: <strong className="text-amber-600 font-semibold">{stats.lowStockCount} mặt hàng</strong></span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>Hết hàng: <strong className="text-rose-600 font-semibold">{stats.outOfStockCount} mặt hàng</strong></span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>Ước tính giá trị kho: <strong className="text-emerald-700 font-semibold">{stats.totalInventoryValue.toLocaleString('vi-VN')}đ</strong></span>
          </div>
        </div>
      </div>

      {/* Filter and Control Bar */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-3">
        {/* Status Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-1 overflow-x-auto">
            <button
              type="button"
              onClick={() => setStockFilter('all')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                stockFilter === 'all'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              Tất cả ({products.length})
            </button>
            <button
              type="button"
              onClick={() => setStockFilter('in_stock')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                stockFilter === 'in_stock'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              Còn hàng ({products.length - stats.lowStockCount - stats.outOfStockCount})
            </button>
            <button
              type="button"
              onClick={() => setStockFilter('low_stock')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 ${
                stockFilter === 'low_stock'
                  ? 'bg-slate-900 text-white'
                  : 'text-amber-700 hover:bg-amber-50'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
              Sắp hết hàng ({stats.lowStockCount})
            </button>
            <button
              type="button"
              onClick={() => setStockFilter('out_of_stock')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 ${
                stockFilter === 'out_of_stock'
                  ? 'bg-slate-900 text-white'
                  : 'text-rose-700 hover:bg-rose-50'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
              Hết hàng ({stats.outOfStockCount})
            </button>
          </div>

          {/* Sắp xếp */}
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-400 font-medium">Sắp xếp:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-800 outline-none focus:bg-white cursor-pointer"
            >
              <option value="stock_asc">Tồn kho: Thấp đến Cao (Ưu tiên nhập)</option>
              <option value="stock_desc">Tồn kho: Cao đến Thấp</option>
              <option value="sold_desc">Bán chạy nhất (Đã bán nhiều)</option>
              <option value="name_asc">Tên sản phẩm A-Z</option>
            </select>
          </div>
        </div>

        {/* Search & Category Filter */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Tìm theo tên sản phẩm, mã SKU hoặc ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-7 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium focus:bg-white focus:border-slate-400 outline-none transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const variantProducts = filteredProducts.filter(p => p.variantsList && p.variantsList.length > 0);
                const allOpen = variantProducts.every(p => expandedProductIds[String(p.id)]);
                const nextState: Record<string, boolean> = {};
                variantProducts.forEach(p => {
                  nextState[String(p.id)] = !allOpen;
                });
                setExpandedProductIds(prev => ({ ...prev, ...nextState }));
              }}
              className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              title="Mở rộng để xem 3 loại giá (Giá nhập, Giá niêm yết, Giá bán) theo từng phân loại"
            >
              <Layers className="w-3.5 h-3.5 text-rose-600" />
              <span>
                {filteredProducts.some(p => p.variantsList && p.variantsList.length > 0 && expandedProductIds[String(p.id)])
                  ? 'Thu gọn phân loại'
                  : 'Mở rộng tất cả phân loại'}
              </span>
            </button>

            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 outline-none focus:bg-white cursor-pointer"
            >
              <option value="all">Tất cả danh mục</option>
              {categories.filter(c => c.id !== 'all').map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* INVENTORY TABLE VIEW */}
      {filteredProducts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-2">
          <Package className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm font-semibold text-slate-800">Không tìm thấy sản phẩm nào</p>
          <p className="text-xs text-slate-500">
            Thử tìm kiếm với từ khóa khác hoặc điều chỉnh bộ lọc tồn kho.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="py-3 px-4 w-12 text-center">#</th>
                  <th className="py-3 px-4">Sản phẩm & Thông tin</th>
                  <th className="py-3 px-4">Mã SKU</th>
                  <th className="py-3 px-4">Giá nhập</th>
                  <th className="py-3 px-4">Giá niêm yết</th>
                  <th className="py-3 px-4">Giá bán</th>
                  <th className="py-3 px-4">Đã bán</th>
                  <th className="py-3 px-4 w-44">Tồn kho khả dụng</th>
                  <th className="py-3 px-4">Trạng thái kho</th>
                  <th className="py-3 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProducts.map((p, index) => {
                  const pId = String(p.id);
                  const totalStock = getProductStock(p);
                  const hasVariants = Boolean(p.variantsList && p.variantsList.length > 0);
                  const isExpanded = expandedProductIds[pId] || false;
                  const isEditingThis = editingStock[pId] !== undefined;
                  const currentEditValue = isEditingThis ? editingStock[pId] : totalStock;

                  // Stock status label
                  const isOutOfStock = totalStock === 0;
                  const isLowStock = totalStock > 0 && totalStock < 10;

                  return (
                    <React.Fragment key={pId}>
                      <tr className={`hover:bg-slate-50/70 transition-colors ${isExpanded ? 'bg-slate-50/50' : ''}`}>
                        {/* Index */}
                        <td className="py-3 px-4 text-center text-slate-400 font-mono text-[11px]">
                          {index + 1}
                        </td>

                        {/* Sản phẩm */}
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <img
                              src={p.image || "https://picsum.photos/seed/prod/80/80"}
                              alt={p.name}
                              className="w-11 h-11 rounded-lg object-cover border border-slate-200 shrink-0"
                              onError={(e) => {
                                (e.target as HTMLImageElement).src = "https://picsum.photos/seed/placeholder/80/80";
                              }}
                            />
                            <div className="min-w-0 max-w-sm">
                              <p className="font-semibold text-slate-900 truncate" title={p.name}>
                                {p.name}
                              </p>
                              <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                                <span className="font-mono">ID: {p.id}</span>
                                {p.sku && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-mono">SKU: {p.sku}</span>
                                  </>
                                )}
                                {hasVariants && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <button
                                      type="button"
                                      onClick={() => toggleExpand(p.id)}
                                      className="text-rose-600 font-semibold hover:underline flex items-center gap-0.5 cursor-pointer"
                                    >
                                      <Layers className="w-3 h-3" />
                                      {p.variantsList?.length} phân loại
                                      {isExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Mã SKU */}
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className="font-mono text-xs font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                            {p.sku || `SKU-${p.id}`}
                          </span>
                        </td>

                        {/* Giá nhập */}
                        <td className="py-3 px-4 font-mono font-bold text-slate-600 whitespace-nowrap">
                          {hasVariants ? (
                            <button
                              type="button"
                              onClick={() => toggleExpand(p.id)}
                              className="text-[11px] text-rose-600 hover:text-rose-700 font-sans font-semibold flex items-center gap-1 cursor-pointer bg-rose-50/70 hover:bg-rose-100 px-2 py-0.5 rounded transition-colors"
                              title="Xem 3 loại giá theo từng phân loại"
                            >
                              <span>Theo phân loại ({p.variantsList?.length})</span>
                              {isExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                            </button>
                          ) : editingCostPrice[pId] !== undefined ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                min="0"
                                value={editingCostPrice[pId]}
                                onChange={(e) => setEditingCostPrice({ ...editingCostPrice, [pId]: Number(e.target.value) })}
                                className="w-24 px-1.5 py-0.5 bg-white border border-slate-900 rounded font-semibold text-slate-900 outline-none text-xs"
                                autoFocus
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleSaveCostPrice(p);
                                  if (e.key === 'Escape') {
                                    setEditingCostPrice(prev => {
                                      const copy = { ...prev };
                                      delete copy[pId];
                                      return copy;
                                    });
                                  }
                                }}
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveCostPrice(p)}
                                disabled={isSaving}
                                className="p-1 text-emerald-600 hover:bg-emerald-50 rounded cursor-pointer"
                                title="Lưu giá nhập"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingCostPrice(prev => {
                                    const copy = { ...prev };
                                    delete copy[pId];
                                    return copy;
                                  });
                                }}
                                className="p-1 text-slate-400 hover:bg-slate-100 rounded cursor-pointer"
                                title="Hủy"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5 group">
                              <span>
                                {((p as any).costPrice !== undefined ? Number((p as any).costPrice) : Math.round(Number(p.price) * 0.65)).toLocaleString('vi-VN')}đ
                              </span>
                              {canEdit && (
                                <button
                                  type="button"
                                  onClick={() => setEditingCostPrice({ ...editingCostPrice, [pId]: Number((p as any).costPrice !== undefined ? (p as any).costPrice : Math.round(Number(p.price) * 0.65)) })}
                                  className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-slate-800 p-0.5 rounded transition-opacity cursor-pointer"
                                  title="Sửa nhanh giá nhập"
                                >
                                  <Edit3 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          )}
                        </td>

                        {/* Giá niêm yết */}
                        <td className="py-3 px-4 font-mono font-bold text-slate-500 whitespace-nowrap">
                          {hasVariants ? (
                            <span className="text-[11px] text-slate-400 font-sans font-medium italic">
                              Theo phân loại
                            </span>
                          ) : editingOriginalPrice[pId] !== undefined ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                min="0"
                                value={editingOriginalPrice[pId]}
                                onChange={(e) => setEditingOriginalPrice({ ...editingOriginalPrice, [pId]: Number(e.target.value) })}
                                className="w-24 px-1.5 py-0.5 bg-white border border-slate-900 rounded font-semibold text-slate-900 outline-none text-xs"
                                autoFocus
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleSaveOriginalPrice(p);
                                  if (e.key === 'Escape') {
                                    setEditingOriginalPrice(prev => {
                                      const copy = { ...prev };
                                      delete copy[pId];
                                      return copy;
                                    });
                                  }
                                }}
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveOriginalPrice(p)}
                                disabled={isSaving}
                                className="p-1 text-emerald-600 hover:bg-emerald-50 rounded cursor-pointer"
                                title="Lưu giá niêm yết"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingOriginalPrice(prev => {
                                    const copy = { ...prev };
                                    delete copy[pId];
                                    return copy;
                                  });
                                }}
                                className="p-1 text-slate-400 hover:bg-slate-100 rounded cursor-pointer"
                                title="Hủy"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5 group">
                              <span>
                                {p.originalPrice ? `${Number(p.originalPrice).toLocaleString('vi-VN')}đ` : '--'}
                              </span>
                              {canEdit && (
                                <button
                                  type="button"
                                  onClick={() => setEditingOriginalPrice({ ...editingOriginalPrice, [pId]: Number(p.originalPrice || p.price) })}
                                  className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-slate-800 p-0.5 rounded transition-opacity cursor-pointer"
                                  title="Sửa nhanh giá niêm yết"
                                >
                                  <Edit3 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          )}
                        </td>

                        {/* Giá bán */}
                        <td className="py-3 px-4 font-semibold text-slate-900 whitespace-nowrap">
                          {hasVariants ? (
                            <span className="text-[11px] text-slate-400 font-sans font-medium italic">
                              Theo phân loại
                            </span>
                          ) : editingSalePrice[pId] !== undefined ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                min="0"
                                value={editingSalePrice[pId]}
                                onChange={(e) => setEditingSalePrice({ ...editingSalePrice, [pId]: Number(e.target.value) })}
                                className="w-24 px-1.5 py-0.5 bg-white border border-slate-900 rounded font-semibold text-slate-900 outline-none text-xs"
                                autoFocus
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleSaveSalePrice(p);
                                  if (e.key === 'Escape') {
                                    setEditingSalePrice(prev => {
                                      const copy = { ...prev };
                                      delete copy[pId];
                                      return copy;
                                    });
                                  }
                                }}
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveSalePrice(p)}
                                disabled={isSaving}
                                className="p-1 text-emerald-600 hover:bg-emerald-50 rounded cursor-pointer"
                                title="Lưu giá bán"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingSalePrice(prev => {
                                    const copy = { ...prev };
                                    delete copy[pId];
                                    return copy;
                                  });
                                }}
                                className="p-1 text-slate-400 hover:bg-slate-100 rounded cursor-pointer"
                                title="Hủy"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5 group">
                              <span>
                                {Number(p.price).toLocaleString('vi-VN')}đ
                              </span>
                              {canEdit && (
                                <button
                                  type="button"
                                  onClick={() => setEditingSalePrice({ ...editingSalePrice, [pId]: Number(p.price) })}
                                  className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-slate-800 p-0.5 rounded transition-opacity cursor-pointer"
                                  title="Sửa nhanh giá bán"
                                >
                                  <Edit3 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          )}
                        </td>

                        {/* Đã bán */}
                        <td className="py-3 px-4 text-slate-600 font-medium whitespace-nowrap">
                          {p.soldCount || 0}
                        </td>

                        {/* Tồn kho (Editable Inline) */}
                        <td className="py-3 px-4 whitespace-nowrap">
                          {isEditingThis ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min="0"
                                value={currentEditValue}
                                onChange={(e) => setEditingStock({ ...editingStock, [pId]: Number(e.target.value) })}
                                className="w-20 px-2 py-1 bg-white border border-slate-900 rounded font-semibold text-slate-900 outline-none text-xs"
                                autoFocus
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleSaveInlineStock(p);
                                  if (e.key === 'Escape') {
                                    setEditingStock(prev => {
                                      const copy = { ...prev };
                                      delete copy[pId];
                                      return copy;
                                    });
                                  }
                                }}
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveInlineStock(p)}
                                disabled={isSaving}
                                className="p-1 text-emerald-600 hover:bg-emerald-50 rounded"
                                title="Lưu số lượng"
                              >
                                <Check className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingStock(prev => {
                                    const copy = { ...prev };
                                    delete copy[pId];
                                    return copy;
                                  });
                                }}
                                className="p-1 text-slate-400 hover:bg-slate-100 rounded"
                                title="Hủy"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 group">
                              <span className="font-bold text-slate-900 text-sm font-mono">
                                {totalStock.toLocaleString('vi-VN')}
                              </span>
                              {canEdit && (
                                <button
                                  type="button"
                                  onClick={() => setEditingStock({ ...editingStock, [pId]: totalStock })}
                                  className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-slate-800 p-0.5 rounded transition-opacity cursor-pointer"
                                  title="Sửa nhanh số lượng"
                                >
                                  <Edit3 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          )}
                        </td>

                        {/* Trạng thái kho */}
                        <td className="py-3 px-4 whitespace-nowrap">
                          {isOutOfStock ? (
                            <span className="text-rose-600 font-semibold flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 rounded-full bg-rose-500" /> Hết hàng (0)
                            </span>
                          ) : isLowStock ? (
                            <span className="text-amber-600 font-semibold flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" /> Sắp hết ({totalStock})
                            </span>
                          ) : (
                            <span className="text-emerald-700 font-medium flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Còn hàng
                            </span>
                          )}
                        </td>

                        {/* Thao tác */}
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => {
                                  setRestockModalProduct(p);
                                  setRestockAmount(50);
                                  setRestockVariantId('all');
                                }}
                                className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded font-semibold text-[11px] transition-colors cursor-pointer flex items-center gap-1"
                                title="Nhập thêm số lượng vào kho"
                              >
                                <Plus className="w-3 h-3" /> Nhập hàng
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onEditProduct(p)}
                              className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded transition-colors cursor-pointer"
                              title={canEditProduct ? 'Chi tiết sản phẩm' : 'Xem chi tiết sản phẩm'}
                            >
                              {canEditProduct ? <Edit3 className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* SUB-ROWS FOR VARIANTS */}
                      {hasVariants && isExpanded && (
                        <tr className="bg-slate-50/80 border-y border-slate-200/60">
                          <td colSpan={10} className="py-2.5 px-6">
                            <div className="pl-6 space-y-2">
                              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                                Chi tiết tồn kho theo phân loại biến thể ({p.variantsList?.length} phân loại):
                              </p>

                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                  {p.variantsList?.map((v, vIdx) => {
                                    const vKey = `${p.id}_${vIdx}`;
                                    const isEditingVarStock = editingVariantStock[vKey] !== undefined;
                                    const varStockVal = isEditingVarStock ? editingVariantStock[vKey] : (Number(v.stock) || 0);

                                    const isEditingVarCost = editingVariantCostPrice[vKey] !== undefined;
                                    const varCostVal = isEditingVarCost ? editingVariantCostPrice[vKey] : (v.costPrice !== undefined ? Number(v.costPrice) : Math.round(Number(v.price || p.price || 0) * 0.65));

                                    const isEditingVarOrig = editingVariantOriginalPrice[vKey] !== undefined;
                                    const varOrigVal = isEditingVarOrig ? editingVariantOriginalPrice[vKey] : (v.originalPrice !== undefined ? Number(v.originalPrice) : 0);

                                    const isEditingVarPrice = editingVariantPrice[vKey] !== undefined;
                                    const varPriceVal = isEditingVarPrice ? editingVariantPrice[vKey] : Number(v.price || p.price || 0);

                                    return (
                                      <div
                                        key={v.id || vIdx}
                                        className="bg-white p-3 rounded-xl border border-slate-200 flex flex-col justify-between gap-2.5 shadow-2xs"
                                      >
                                        {/* Variant Header: Name & SKU */}
                                        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1.5">
                                          <p className="font-bold text-slate-800 text-xs truncate">
                                            {v.name}
                                          </p>
                                          <span className="font-mono text-[10px] bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded font-bold text-slate-700 shrink-0">
                                            SKU: {v.sku || `${p.sku || 'SP'}-${vIdx + 1}`}
                                          </span>
                                        </div>

                                        {/* Prices: Giá nhập, Giá niêm yết, Giá bán */}
                                        <div className="grid grid-cols-3 gap-1.5 text-[11px] font-mono">
                                          {/* 1. Giá nhập */}
                                          <div className="bg-slate-50 p-1.5 rounded-lg border border-slate-100">
                                            <span className="text-[10px] text-slate-400 block font-sans font-bold">Giá nhập:</span>
                                            {isEditingVarCost ? (
                                              <div className="flex items-center gap-1 mt-0.5">
                                                <input
                                                  type="number"
                                                  min="0"
                                                  value={varCostVal}
                                                  onChange={(e) => setEditingVariantCostPrice({ ...editingVariantCostPrice, [vKey]: Number(e.target.value) })}
                                                  className="w-14 px-1 py-0.5 bg-white border border-slate-900 rounded font-bold text-[10px] outline-none"
                                                  autoFocus
                                                  onKeyDown={(e) => {
                                                    if (e.key === 'Enter') handleSaveVariantCostPrice(p, vIdx, varCostVal);
                                                    if (e.key === 'Escape') setEditingVariantCostPrice(prev => { const c = { ...prev }; delete c[vKey]; return c; });
                                                  }}
                                                />
                                                <button onClick={() => handleSaveVariantCostPrice(p, vIdx, varCostVal)} className="p-0.5 text-emerald-600 hover:bg-emerald-50 rounded cursor-pointer"><Check className="w-3 h-3" /></button>
                                              </div>
                                            ) : (
                                              <div className="flex items-center justify-between group/cost mt-0.5">
                                                <span className="font-bold text-slate-700 text-[10px] truncate">{varCostVal.toLocaleString('vi-VN')}đ</span>
                                                {canEdit && (
                                                  <button
                                                    type="button"
                                                    onClick={() => setEditingVariantCostPrice({ ...editingVariantCostPrice, [vKey]: varCostVal })}
                                                    className="opacity-0 group-hover/cost:opacity-100 text-slate-400 hover:text-slate-800 p-0.5 rounded cursor-pointer shrink-0"
                                                    title="Sửa giá nhập"
                                                  >
                                                    <Edit3 className="w-2.5 h-2.5" />
                                                  </button>
                                                )}
                                              </div>
                                            )}
                                          </div>

                                          {/* 2. Giá niêm yết */}
                                          <div className="bg-slate-50 p-1.5 rounded-lg border border-slate-100">
                                            <span className="text-[10px] text-slate-400 block font-sans font-bold">Giá niêm yết:</span>
                                            {isEditingVarOrig ? (
                                              <div className="flex items-center gap-1 mt-0.5">
                                                <input
                                                  type="number"
                                                  min="0"
                                                  value={varOrigVal}
                                                  onChange={(e) => setEditingVariantOriginalPrice({ ...editingVariantOriginalPrice, [vKey]: Number(e.target.value) })}
                                                  className="w-14 px-1 py-0.5 bg-white border border-slate-900 rounded font-bold text-[10px] outline-none"
                                                  autoFocus
                                                  onKeyDown={(e) => {
                                                    if (e.key === 'Enter') handleSaveVariantOriginalPrice(p, vIdx, varOrigVal);
                                                    if (e.key === 'Escape') setEditingVariantOriginalPrice(prev => { const c = { ...prev }; delete c[vKey]; return c; });
                                                  }}
                                                />
                                                <button onClick={() => handleSaveVariantOriginalPrice(p, vIdx, varOrigVal)} className="p-0.5 text-emerald-600 hover:bg-emerald-50 rounded cursor-pointer"><Check className="w-3 h-3" /></button>
                                              </div>
                                            ) : (
                                              <div className="flex items-center justify-between group/orig mt-0.5">
                                                <span className="font-bold text-slate-600 text-[10px] truncate">{varOrigVal > 0 ? `${varOrigVal.toLocaleString('vi-VN')}đ` : '--'}</span>
                                                {canEdit && (
                                                  <button
                                                    type="button"
                                                    onClick={() => setEditingVariantOriginalPrice({ ...editingVariantOriginalPrice, [vKey]: varOrigVal })}
                                                    className="opacity-0 group-hover/orig:opacity-100 text-slate-400 hover:text-slate-800 p-0.5 rounded cursor-pointer shrink-0"
                                                    title="Sửa giá niêm yết"
                                                  >
                                                    <Edit3 className="w-2.5 h-2.5" />
                                                  </button>
                                                )}
                                              </div>
                                            )}
                                          </div>

                                          {/* 3. Giá bán */}
                                          <div className="bg-slate-50 p-1.5 rounded-lg border border-slate-100">
                                            <span className="text-[10px] text-slate-400 block font-sans font-bold">Giá bán:</span>
                                            {isEditingVarPrice ? (
                                              <div className="flex items-center gap-1 mt-0.5">
                                                <input
                                                  type="number"
                                                  min="0"
                                                  value={varPriceVal}
                                                  onChange={(e) => setEditingVariantPrice({ ...editingVariantPrice, [vKey]: Number(e.target.value) })}
                                                  className="w-14 px-1 py-0.5 bg-white border border-slate-900 rounded font-bold text-[10px] outline-none"
                                                  autoFocus
                                                  onKeyDown={(e) => {
                                                    if (e.key === 'Enter') handleSaveVariantPrice(p, vIdx, varPriceVal);
                                                    if (e.key === 'Escape') setEditingVariantPrice(prev => { const c = { ...prev }; delete c[vKey]; return c; });
                                                  }}
                                                />
                                                <button onClick={() => handleSaveVariantPrice(p, vIdx, varPriceVal)} className="p-0.5 text-emerald-600 hover:bg-emerald-50 rounded cursor-pointer"><Check className="w-3 h-3" /></button>
                                              </div>
                                            ) : (
                                              <div className="flex items-center justify-between group/price mt-0.5">
                                                <span className="font-bold text-slate-900 text-[10px] truncate">{varPriceVal.toLocaleString('vi-VN')}đ</span>
                                                {canEdit && (
                                                  <button
                                                    type="button"
                                                    onClick={() => setEditingVariantPrice({ ...editingVariantPrice, [vKey]: varPriceVal })}
                                                    className="opacity-0 group-hover/price:opacity-100 text-slate-400 hover:text-slate-800 p-0.5 rounded cursor-pointer shrink-0"
                                                    title="Sửa giá bán"
                                                  >
                                                    <Edit3 className="w-2.5 h-2.5" />
                                                  </button>
                                                )}
                                              </div>
                                            )}
                                          </div>
                                        </div>

                                        {/* Tồn kho */}
                                        <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-xs">
                                          <span className="text-slate-500 font-medium text-[11px]">Tồn kho:</span>
                                          {isEditingVarStock ? (
                                            <div className="flex items-center gap-1">
                                              <input
                                                type="number"
                                                min="0"
                                                value={varStockVal}
                                                onChange={(e) => setEditingVariantStock({ ...editingVariantStock, [vKey]: Number(e.target.value) })}
                                                className="w-16 px-1.5 py-0.5 bg-slate-50 border border-slate-900 rounded font-semibold text-xs text-slate-900 outline-none"
                                                autoFocus
                                                onKeyDown={(e) => {
                                                  if (e.key === 'Enter') handleSaveVariantStock(p, vIdx, varStockVal);
                                                  if (e.key === 'Escape') {
                                                    setEditingVariantStock(prev => {
                                                      const copy = { ...prev };
                                                      delete copy[vKey];
                                                      return copy;
                                                    });
                                                  }
                                                }}
                                              />
                                              <button
                                                type="button"
                                                onClick={() => handleSaveVariantStock(p, vIdx, varStockVal)}
                                                className="p-1 text-emerald-600 hover:bg-emerald-50 rounded"
                                              >
                                                <Check className="w-3.5 h-3.5" />
                                              </button>
                                            </div>
                                          ) : (
                                            <div className="flex items-center gap-1.5">
                                              <span className={`text-xs font-bold font-mono ${
                                                Number(v.stock) === 0 ? 'text-rose-600' : Number(v.stock) < 5 ? 'text-amber-600' : 'text-slate-800'
                                              }`}>
                                                {v.stock || 0} cái
                                              </span>
                                              {canEdit && (
                                                <button
                                                  type="button"
                                                  onClick={() => setEditingVariantStock({ ...editingVariantStock, [vKey]: Number(v.stock) || 0 })}
                                                  className="text-slate-400 hover:text-slate-700 p-0.5 rounded cursor-pointer"
                                                  title="Sửa tồn kho phân loại"
                                                >
                                                  <Edit3 className="w-3 h-3" />
                                                </button>
                                              )}
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* QUICK RESTOCK MODAL */}
      {restockModalProduct && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden animate-fade-in">
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Nhập Hàng Vào Kho 📦
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 truncate max-w-xs">
                  {restockModalProduct.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRestockModalProduct(null)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 flex items-center justify-between text-xs">
                <span className="text-slate-500">Tồn kho hiện tại:</span>
                <span className="font-bold text-slate-900 text-sm">
                  {getProductStock(restockModalProduct).toLocaleString('vi-VN')} cái
                </span>
              </div>

              {/* Nếu có phân loại: Chọn phân loại nhập */}
              {restockModalProduct.variantsList && restockModalProduct.variantsList.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Phân loại cần nhập
                  </label>
                  <select
                    value={restockVariantId}
                    onChange={(e) => setRestockVariantId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-800 outline-none focus:bg-white"
                  >
                    <option value="all">Tất cả phân loại (Chia đều số lượng)</option>
                    {restockModalProduct.variantsList.map((v, idx) => (
                      <option key={v.id || idx} value={String(idx)}>
                        {v.name} (Hiện có: {v.stock || 0})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Số lượng nhập thêm */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Số lượng nhập thêm (+) <span className="text-rose-500">*</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="1"
                    step="10"
                    required
                    value={restockAmount}
                    onChange={(e) => setRestockAmount(Number(e.target.value))}
                    className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-bold text-slate-900 outline-none focus:bg-white focus:border-slate-900"
                  />
                  {/* Preset quick buttons */}
                  <div className="flex items-center gap-1">
                    {[20, 50, 100].map(amt => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setRestockAmount(amt)}
                        className={`px-2 py-1.5 text-xs font-semibold rounded border cursor-pointer ${
                          restockAmount === amt ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                        }`}
                      >
                        +{amt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Ghi chú nhập kho */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Lý do / Ghi chú nhập kho
                </label>
                <input
                  type="text"
                  value={restockNote}
                  onChange={(e) => setRestockNote(e.target.value)}
                  placeholder="VD: Nhập xưởng mới, kiểm kê bổ sung..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-800 outline-none focus:bg-white"
                />
              </div>

              {/* Tồn sau khi nhập */}
              <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl flex items-center justify-between text-xs">
                <span className="text-emerald-800 font-medium">Tồn sau khi nhập thêm:</span>
                <span className="font-bold text-emerald-700 text-sm">
                  {(getProductStock(restockModalProduct) + (Number(restockAmount) || 0)).toLocaleString('vi-VN')} cái
                </span>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3 border-t border-slate-100 flex items-center justify-end gap-2 bg-slate-50/50">
              <button
                type="button"
                onClick={() => setRestockModalProduct(null)}
                className="px-3.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={handleConfirmRestock}
                className="px-4 py-1.5 text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                {isSaving ? 'Đang lưu...' : 'Xác nhận nhập kho'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
