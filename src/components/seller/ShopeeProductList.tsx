import React, { useState, useMemo, useEffect } from 'react';
import { 
  ChevronDown, 
  ChevronUp, 
  ArrowUpDown, 
  Plus, 
  HelpCircle, 
  LayoutList, 
  LayoutGrid, 
  Trash2, 
  Eye, 
  EyeOff, 
  CheckCircle2, 
  Zap,
  Package,
  DollarSign,
  X,
  ExternalLink,
  Edit3
} from 'lucide-react';
import { Product, ProductVariantItem } from '../../constants';

interface ShopeeProductListProps {
  products: Product[];
  categories: any[];
  orders?: any[];
  onEditProduct: (product: Product) => void;
  onDeleteProduct: (id: string | number) => void;
  onAddNewProduct: () => void;
  onUpdateProduct?: (product: Product) => void;
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
}

export const ShopeeProductList: React.FC<ShopeeProductListProps> = ({
  products,
  categories,
  orders = [],
  onEditProduct,
  onDeleteProduct,
  onAddNewProduct,
  onUpdateProduct,
  canCreate = true,
  canEdit = true,
  canDelete = true,
}) => {
  // Search & Filter draft inputs
  const [inputSearchTerm, setInputSearchTerm] = useState('');
  const [inputCategory, setInputCategory] = useState('all');
  const [inputKeyProductFilter, setInputKeyProductFilter] = useState('all');

  // Applied Filter states (only updated when user clicks "Áp dụng" or presses Enter)
  const [appliedSearchTerm, setAppliedSearchTerm] = useState('');
  const [appliedCategory, setAppliedCategory] = useState('all');
  const [appliedKeyProductFilter, setAppliedKeyProductFilter] = useState('all');
  const [activeTab, setActiveTab] = useState<'all' | 'active' | 'out_of_stock' | 'hidden'>('all');
  const [sortBy, setSortBy] = useState<'default' | 'newest' | 'price_asc' | 'price_desc' | 'stock_asc'>('default');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');

  // Product status tabs count (Tất cả, Đang hoạt động, Hết hàng, Đã ẩn)
  const tabCounts = useMemo(() => {
    let active = 0;
    let outOfStock = 0;
    let hidden = 0;

    products.forEach(p => {
      const isHidden = Boolean(p.isHidden || (p as any).hidden || (p as any).status === 'hidden');
      const isZeroStock = (p.totalStock || 0) <= 0;
      if (isHidden) {
        hidden++;
      } else if (isZeroStock) {
        outOfStock++;
      } else {
        active++;
      }
    });

    return {
      all: products.length,
      active,
      out_of_stock: outOfStock,
      hidden,
    };
  }, [products]);

  const handleApplyFilters = () => {
    setAppliedSearchTerm(inputSearchTerm);
    setAppliedCategory(inputCategory);
    setAppliedKeyProductFilter(inputKeyProductFilter);
  };

  const handleResetFilters = () => {
    setInputSearchTerm('');
    setInputCategory('all');
    setInputKeyProductFilter('all');
    setAppliedSearchTerm('');
    setAppliedCategory('all');
    setAppliedKeyProductFilter('all');
    setActiveTab('all');
  };

  // Selection & Actions
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const [boostedProducts, setBoostedProducts] = useState<Record<string, number>>({});
  const [currentTime, setCurrentTime] = useState<number>(0);
  
  // Track variant collapse/expand
  // showAllVariantsMap: for products with > 3 variants, whether to show all or only top 3
  const [showAllVariantsMap, setShowAllVariantsMap] = useState<Record<string, boolean>>({});

  // Stock Edit Modal State (Matching image.png)
  const [editingStockProduct, setEditingStockProduct] = useState<Product | null>(null);
  const [tempStockVariants, setTempStockVariants] = useState<ProductVariantItem[]>([]);
  const [tempBaseStock, setTempBaseStock] = useState<number>(0);
  const [bulkStockInput, setBulkStockInput] = useState<string>('');

  // Price Edit Modal State (Giá nhập, Giá niêm yết, Giá bán)
  const [editingPriceProduct, setEditingPriceProduct] = useState<Product | null>(null);
  const [tempPriceVariants, setTempPriceVariants] = useState<ProductVariantItem[]>([]);
  const [tempBasePrice, setTempBasePrice] = useState<number>(0);
  const [tempBaseCostPrice, setTempBaseCostPrice] = useState<number>(0);
  const [tempBaseOriginalPrice, setTempBaseOriginalPrice] = useState<number>(0);
  const [bulkPriceInput, setBulkPriceInput] = useState<string>('');
  const [bulkCostPriceInput, setBulkCostPriceInput] = useState<string>('');
  const [bulkOriginalPriceInput, setBulkOriginalPriceInput] = useState<string>('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setCurrentTime(Date.now());
    }, 0);
    const interval = setInterval(() => setCurrentTime(Date.now()), 15000);
    return () => {
      clearTimeout(timer);
      clearInterval(interval);
    };
  }, []);

  // Helper: calculate actual sales count for a product from orders
  const getProductRealSales = React.useCallback((product: Product): number => {
    const fromOrders = orders.reduce((sum, order) => {
      const itemUnits = order.items?.filter((it: any) => 
        String(it.product?.id || it.productId) === String(product.id)
      ).reduce((s: number, it: any) => s + (it.quantity || 1), 0) || 0;
      return sum + itemUnits;
    }, 0);
    return (product.soldCount || 0) + fromOrders;
  }, [orders]);

  // Helper: extract standardized variants for any product
  const getProductVariants = (product: Product): ProductVariantItem[] => {
    if (product.variantsList && product.variantsList.length > 0) {
      return product.variantsList;
    }
    if (product.options && product.options.length > 0 && product.options[0]?.values?.length > 0) {
      const vals = product.options[0].values;
      return vals.map((vName, idx) => ({
        id: `v-${idx}`,
        name: vName,
        image: (product.images && product.images[idx]) || product.image,
        price: product.price,
        stock: Math.floor((product.totalStock || 50) / vals.length),
        sku: `${product.sku || 'SP'}-${idx + 1}`,
        salesCount: `${Math.max(1, Math.floor(getProductRealSales(product) / vals.length))}`
      }));
    }
    return [];
  };

  // Handle boost action (Đẩy sản phẩm)
  const handleBoost = (productId: string | number) => {
    if (!canEdit) return;
    const id = String(productId);
    const expiresAt = Date.now() + 4 * 60 * 60 * 1000; // 4 hours
    setBoostedProducts(prev => ({ ...prev, [id]: expiresAt }));
  };

  // Toggle show all variants (>3)
  const toggleShowAllVariants = (productId: string | number) => {
    const id = String(productId);
    setShowAllVariantsMap(prev => ({ ...prev, [id]: !prev[id] }));
  };

  // Open Stock Modal (Matching user image)
  const openStockModal = (product: Product) => {
    if (!canEdit) return;
    setEditingStockProduct(product);
    const vars = getProductVariants(product);
    if (vars.length > 0) {
      setTempStockVariants(vars.map(v => ({ ...v })));
    } else {
      setTempStockVariants([]);
      setTempBaseStock(product.totalStock || 0);
    }
    setBulkStockInput('');
    setOpenDropdownId(null);
  };

  const handleApplyBulkStock = () => {
    const val = parseInt(bulkStockInput, 10);
    if (isNaN(val) || val < 0) return;
    if (tempStockVariants.length > 0) {
      setTempStockVariants(prev => prev.map(v => ({ ...v, stock: val })));
    } else {
      setTempBaseStock(val);
    }
  };

  const handleSaveStock = () => {
    if (!canEdit || !editingStockProduct || !onUpdateProduct) return;
    let updatedProduct: Product;

    if (tempStockVariants.length > 0) {
      const newTotalStock = tempStockVariants.reduce((sum, v) => sum + (v.stock || 0), 0);
      const prices = tempStockVariants.map(v => v.price);
      const minP = Math.min(...prices);
      const maxP = Math.max(...prices);
      updatedProduct = {
        ...editingStockProduct,
        variantsList: tempStockVariants,
        totalStock: newTotalStock,
        price: minP,
        originalPrice: maxP > minP ? maxP : (editingStockProduct.originalPrice || undefined),
      };
    } else {
      updatedProduct = {
        ...editingStockProduct,
        totalStock: tempBaseStock
      };
    }

    onUpdateProduct(updatedProduct);
    setEditingStockProduct(null);
  };

  // Open Price Modal
  const openPriceModal = (product: Product) => {
    if (!canEdit) return;
    setEditingPriceProduct(product);
    const vars = getProductVariants(product);
    if (vars.length > 0) {
      setTempPriceVariants(vars.map(v => ({
        ...v,
        costPrice: v.costPrice !== undefined ? Number(v.costPrice) : Math.round(Number(v.price || product.price || 0) * 0.65),
        originalPrice: v.originalPrice !== undefined ? Number(v.originalPrice) : 0,
        price: Number(v.price || 0)
      })));
    } else {
      setTempPriceVariants([]);
      setTempBasePrice(product.price || 0);
      setTempBaseCostPrice((product as any).costPrice !== undefined ? Number((product as any).costPrice) : Math.round(Number(product.price || 0) * 0.65));
      setTempBaseOriginalPrice(product.originalPrice ? Number(product.originalPrice) : 0);
    }
    setBulkPriceInput('');
    setBulkCostPriceInput('');
    setBulkOriginalPriceInput('');
    setOpenDropdownId(null);
  };

  const handleApplyBulkPrice = () => {
    const costVal = bulkCostPriceInput ? parseInt(bulkCostPriceInput, 10) : NaN;
    const origVal = bulkOriginalPriceInput ? parseInt(bulkOriginalPriceInput, 10) : NaN;
    const priceVal = bulkPriceInput ? parseInt(bulkPriceInput, 10) : NaN;

    if (tempPriceVariants.length > 0) {
      setTempPriceVariants(prev => prev.map(v => ({
        ...v,
        costPrice: !isNaN(costVal) && costVal >= 0 ? costVal : v.costPrice,
        originalPrice: !isNaN(origVal) && origVal >= 0 ? origVal : v.originalPrice,
        price: !isNaN(priceVal) && priceVal >= 0 ? priceVal : v.price,
      })));
    } else {
      if (!isNaN(costVal) && costVal >= 0) setTempBaseCostPrice(costVal);
      if (!isNaN(origVal) && origVal >= 0) setTempBaseOriginalPrice(origVal);
      if (!isNaN(priceVal) && priceVal >= 0) setTempBasePrice(priceVal);
    }
  };

  const handleSavePrice = () => {
    if (!canEdit || !editingPriceProduct || !onUpdateProduct) return;
    let updatedProduct: Product;

    if (tempPriceVariants.length > 0) {
      const prices = tempPriceVariants.map(v => v.price);
      const minP = Math.min(...prices);
      const newTotalStock = tempPriceVariants.reduce((sum, v) => sum + (v.stock || 0), 0);
      const explicitOrigs = tempPriceVariants
        .map(v => {
          const vp = Number(v.price) || 0;
          const vo = Number(v.originalPrice) || 0;
          return vo > vp ? vo : 0;
        })
        .filter(p => p > 0);
      updatedProduct = {
        ...editingPriceProduct,
        price: minP,
        originalPrice: (explicitOrigs.length > 0 ? Math.max(...explicitOrigs) : null) as any,
        totalStock: newTotalStock,
        variantsList: tempPriceVariants.map(v => ({
          ...v,
          originalPrice: Number(v.originalPrice) > 0 ? Number(v.originalPrice) : undefined
        })),
      };
    } else {
      updatedProduct = {
        ...editingPriceProduct,
        costPrice: tempBaseCostPrice,
        originalPrice: (tempBaseOriginalPrice > tempBasePrice ? tempBaseOriginalPrice : null) as any,
        price: tempBasePrice,
      };
    }

    onUpdateProduct(updatedProduct);
    setEditingPriceProduct(null);
  };

  // Filtered and Sorted products
  const filteredProducts = useMemo(() => {
    return products.filter(product => {
      // Search term (applied)
      if (appliedSearchTerm) {
        const query = appliedSearchTerm.toLowerCase();
        const matchesName = product.name?.toLowerCase().includes(query);
        const matchesSku = product.sku?.toLowerCase().includes(query);
        const matchesId = String(product.id).toLowerCase().includes(query) || product.productIdNumber?.includes(query);
        const matchesVariantSku = product.variantsList?.some(v => 
          v.sku?.toLowerCase().includes(query) || (v.name || '').toLowerCase().includes(query)
        );
        if (!matchesName && !matchesSku && !matchesId && !matchesVariantSku) {
          return false;
        }
      }

      // Category filter (applied)
      if (appliedCategory !== 'all') {
        if (product.category !== appliedCategory && !product.categoryPath?.includes(appliedCategory)) {
          return false;
        }
      }

      // Key Product Filter ("Sản phẩm chủ lực" - applied)
      const realSales = getProductRealSales(product);
      if (appliedKeyProductFilter === 'hidden') {
        const isHidden = Boolean(product.isHidden || product.hidden || product.status === 'hidden');
        if (!isHidden) return false;
      } else if (appliedKeyProductFilter === 'sales_high') {
        // Doanh số cao
        if (realSales < 20 && !product.isHighSalesBadge) return false;
      } else if (appliedKeyProductFilter === 'sales_high_decreasing') {
        // Doanh số cao nhưng có xu hướng giảm
        if (realSales < 15) return false;
      } else if (appliedKeyProductFilter === 'high_traffic_low_conv') {
        // Lưu lượng truy cập cao nhưng chuyển đổi thấp
        if (realSales >= 15) return false;
      } else if (appliedKeyProductFilter === 'high_conv_low_traffic') {
        // Chuyển đổi cao nhưng lưu lượng truy cập thấp
        if (realSales < 5) return false;
      }

      // Tab trạng thái sản phẩm: Tất cả, Đang hoạt động, Hết hàng, Đã ẩn
      const isHidden = Boolean(product.isHidden || (product as any).hidden || (product as any).status === 'hidden');
      const isZeroStock = (product.totalStock || 0) <= 0;

      if (activeTab === 'active') {
        if (isHidden || isZeroStock) return false;
      } else if (activeTab === 'out_of_stock') {
        if (isHidden || !isZeroStock) return false;
      } else if (activeTab === 'hidden') {
        if (!isHidden) return false;
      }

      return true;
    }).sort((a, b) => {
      if (sortBy === 'newest') {
        // Sort by newest: largest ID or createdAt
        return String(b.id).localeCompare(String(a.id), undefined, { numeric: true });
      }
      if (sortBy === 'price_asc') return (a.price || 0) - (b.price || 0);
      if (sortBy === 'price_desc') return (b.price || 0) - (a.price || 0);
      if (sortBy === 'stock_asc') return (a.totalStock || 0) - (b.totalStock || 0);
      return 0;
    });
  }, [products, appliedSearchTerm, appliedCategory, appliedKeyProductFilter, activeTab, sortBy, getProductRealSales]);

  // Select all checkbox
  const handleSelectAll = () => {
    if (selectedIds.length === filteredProducts.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredProducts.map(p => String(p.id)));
    }
  };

  const handleSelectOne = (id: string | number) => {
    const sId = String(id);
    if (selectedIds.includes(sId)) {
      setSelectedIds(selectedIds.filter(i => i !== sId));
    } else {
      setSelectedIds([...selectedIds, sId]);
    }
  };

  return (
    <div className="space-y-4 bg-transparent text-gray-800 text-xs">
      {/* 1. Top Filters Box */}
      <div className="bg-white p-5 rounded-lg border border-gray-200 shadow-xs space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          {/* Search input */}
          <div className="md:col-span-5 relative">
            <input
              type="text"
              placeholder="Tìm Tên sản phẩm, SKU sản phẩm, SKU phân loại, Mã sản phẩm..."
              value={inputSearchTerm}
              onChange={(e) => setInputSearchTerm(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleApplyFilters();
                }
              }}
              className="w-full px-3 py-2 bg-white border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d] transition-colors"
            />
          </div>

          {/* Danh mục sản phẩm selector (Shortened label) */}
          <div className="md:col-span-3 relative">
            <div className="flex items-center justify-between px-3 py-2 bg-white border border-gray-300 rounded cursor-pointer hover:border-gray-400">
              <select
                value={inputCategory}
                onChange={(e) => setInputCategory(e.target.value)}
                className="w-full bg-transparent outline-none cursor-pointer appearance-none text-xs text-gray-700"
              >
                <option value="all">Danh mục sản phẩm</option>
                {categories.filter(c => c.id !== 'all').map(cat => (
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
              </select>
              <Edit3 className="w-3.5 h-3.5 text-gray-400 pointer-events-none shrink-0 ml-1" />
            </div>
          </div>

          {/* Sản phẩm chủ lực (Updated grouped options + Sản phẩm đã ẩn) */}
          <div className="md:col-span-2 relative">
            <select
              value={inputKeyProductFilter}
              onChange={(e) => setInputKeyProductFilter(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d] cursor-pointer text-gray-700"
            >
              <option value="all">Sản phẩm chủ lực</option>
              <option value="hidden">Sản phẩm đã ẩn</option>
              <optgroup label="Bán chạy">
                <option value="sales_high">Doanh số cao</option>
                <option value="sales_high_decreasing">Doanh số cao nhưng có xu hướng giảm</option>
              </optgroup>
              <optgroup label="Tiềm năng phát triển">
                <option value="high_traffic_low_conv">Lưu lượng truy cập cao nhưng chuyển đổi thấp</option>
                <option value="high_conv_low_traffic">Chuyển đổi cao nhưng lưu lượng truy cập thấp</option>
              </optgroup>
            </select>
          </div>

          {/* Filter action buttons */}
          <div className="md:col-span-2 flex items-center gap-2 justify-end">
            <button
              type="button"
              onClick={handleApplyFilters}
              className="px-4 py-2 bg-[#ee4d2d] text-white font-medium rounded hover:bg-[#d73211] transition-colors text-xs shrink-0 cursor-pointer shadow-xs active:scale-95"
            >
              Áp dụng
            </button>
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-3 py-2 bg-white border border-gray-300 text-gray-700 font-medium rounded hover:bg-gray-50 transition-colors text-xs shrink-0 cursor-pointer"
            >
              Đặt lại
            </button>
          </div>
        </div>
      </div>

      {/* 2. Sub-bar & Quick Filter Chips */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3 bg-white p-3.5 rounded-lg border border-gray-200">
        <div className="flex flex-wrap items-center gap-2">
          {/* Total count */}
          <span className="font-bold text-gray-900 text-sm mr-2">
            {filteredProducts.length > 0 ? `${filteredProducts.length} Sản Phẩm` : '0 Sản Phẩm'}
          </span>
          <span className="text-gray-300">|</span>

          {/* Quick filter chips cho quản lý sản phẩm: Tất cả, Đang hoạt động, Hết hàng, Đã ẩn */}
          {[
            { id: 'all' as const, label: 'Tất cả', count: tabCounts.all },
            { id: 'active' as const, label: 'Đang hoạt động', count: tabCounts.active },
            { id: 'out_of_stock' as const, label: 'Hết hàng', count: tabCounts.out_of_stock },
            { id: 'hidden' as const, label: 'Đã ẩn', count: tabCounts.hidden },
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 rounded text-xs transition-colors cursor-pointer flex items-center gap-1.5 ${
                activeTab === tab.id
                  ? 'bg-orange-50 text-[#ee4d2d] font-bold border border-orange-200 shadow-2xs'
                  : 'text-gray-600 hover:bg-gray-50 border border-transparent'
              }`}
            >
              <span>{tab.label}</span>
              {tab.count !== null && tab.count > 0 && (
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                  activeTab === tab.id ? 'bg-[#ee4d2d] text-white' : 'bg-red-100 text-red-600'
                }`}>
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Right utility buttons */}
        <div className="flex items-center gap-2 self-end lg:self-auto shrink-0">
          {/* Sắp xếp theo mới nhất (Replaced 'doanh số cao nhất') */}
          <div className="flex items-center gap-1 text-gray-600 border border-gray-200 rounded px-2.5 py-1.5 bg-white">
            <ArrowUpDown className="w-3.5 h-3.5 text-gray-400" />
            <select
              value={sortBy}
              onChange={(e: any) => setSortBy(e.target.value)}
              className="bg-transparent text-xs outline-none cursor-pointer text-gray-700"
            >
              <option value="default">Sắp xếp theo gợi ý</option>
              <option value="newest">Sắp xếp theo mới nhất</option>
              <option value="price_asc">Giá: Thấp đến Cao</option>
              <option value="price_desc">Giá: Cao đến Thấp</option>
              <option value="stock_asc">Tồn kho sắp hết</option>
            </select>
          </div>

          {/* View toggle */}
          <div className="flex items-center border border-gray-200 rounded overflow-hidden">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`p-1.5 transition-colors cursor-pointer ${viewMode === 'list' ? 'bg-gray-100 text-gray-900' : 'text-gray-400 hover:text-gray-600'}`}
              title="Xem danh sách"
            >
              <LayoutList className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`p-1.5 transition-colors cursor-pointer ${viewMode === 'grid' ? 'bg-gray-100 text-gray-900' : 'text-gray-400 hover:text-gray-600'}`}
              title="Xem lưới"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Add product button */}
          {canCreate && (
            <button
              type="button"
              onClick={onAddNewProduct}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#ee4d2d] text-white font-bold rounded hover:bg-[#d73211] transition-colors text-xs cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>Thêm 1 sản phẩm mới</span>
            </button>
          )}
        </div>
      </div>

      {/* 3. Products Table View */}
      {viewMode === 'list' ? (
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[980px]">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-gray-500 font-semibold text-[11px]">
                  <th className="py-3 px-3 w-10 text-center">
                    <input
                      type="checkbox"
                      checked={filteredProducts.length > 0 && selectedIds.length === filteredProducts.length}
                      onChange={handleSelectAll}
                      className="rounded border-gray-300 text-[#ee4d2d] focus:ring-[#ee4d2d] cursor-pointer"
                    />
                  </th>
                  <th className="py-3 px-3 min-w-[280px]">Tên sản phẩm</th>
                  <th className="py-3 px-3 w-44 min-w-[170px] text-center cursor-pointer hover:text-gray-700" onClick={() => setSortBy(sortBy === 'price_asc' ? 'price_desc' : 'price_asc')}>
                    <div className="flex items-center justify-center gap-1">
                      <span>Giá</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </div>
                  </th>
                  <th className="py-3 px-3 w-36 min-w-[130px] text-center cursor-pointer hover:text-gray-700" onClick={() => setSortBy(sortBy === 'stock_asc' ? 'default' : 'stock_asc')}>
                    <div className="flex items-center justify-center gap-1">
                      <span>Kho hàng</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </div>
                  </th>
                  <th className="py-3 px-3 w-48">
                    <div className="flex items-center gap-1">
                      <span>Hiệu suất</span>
                      <HelpCircle className="w-3 h-3 text-gray-400" />
                    </div>
                  </th>
                  <th className="py-3 px-3 w-40">
                    <div className="flex items-center gap-1">
                      <span>Đánh giá & Trạng thái</span>
                      <HelpCircle className="w-3 h-3 text-gray-400" />
                    </div>
                  </th>
                  <th className="py-3 px-3 w-28 text-center">
                    <div className="flex items-center justify-center gap-1">
                      <span>Thao tác</span>
                      <span className="w-1.5 h-1.5 rounded-full bg-[#ee4d2d]" />
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredProducts.map((product) => {
                  const sId = String(product.id);
                  const isSelected = selectedIds.includes(sId);
                  const isBoosted = Boolean(boostedProducts[sId] && currentTime > 0 && boostedProducts[sId] > currentTime);
                  const realSold = getProductRealSales(product);

                  // Standardize variants
                  const allVariants = getProductVariants(product);
                  const hasVariants = allVariants.length > 0;
                  const isShowAll = Boolean(showAllVariantsMap[sId]);
                  
                  // Show 3 variants initially, or all if toggled
                  const displayedVariants = (hasVariants && allVariants.length > 3 && !isShowAll)
                    ? allVariants.slice(0, 3)
                    : allVariants;

                  // Price display calculation
                  const safePrice = Number(product.price) || 0;
                  let priceDisplay = `₫${safePrice.toLocaleString('vi-VN')}`;
                  if (hasVariants && allVariants.length > 1) {
                    const prices = allVariants.map(v => Number(v.price) || 0);
                    const minP = Math.min(...prices);
                    const maxP = Math.max(...prices);
                    priceDisplay = minP === maxP 
                      ? `₫${minP.toLocaleString('vi-VN')}` 
                      : `₫${minP.toLocaleString('vi-VN')} - ₫${maxP.toLocaleString('vi-VN')}`;
                  }

                  const isHidden = Boolean(product.isHidden || product.hidden);
                  const isOutOfStock = product.totalStock === 0;

                  return (
                    <React.Fragment key={product.id}>
                      {/* Main Product Row */}
                      <tr className={`hover:bg-gray-50/70 transition-colors ${isSelected ? 'bg-orange-50/30' : ''}`}>
                        {/* Checkbox */}
                        <td className="py-4 px-3 text-center align-top">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => handleSelectOne(product.id)}
                            className="rounded border-gray-300 text-[#ee4d2d] focus:ring-[#ee4d2d] cursor-pointer mt-1"
                          />
                        </td>

                        {/* Product Info */}
                        <td className="py-4 px-3 align-top">
                          <div className="flex items-start gap-3">
                            {/* Product Image */}
                            <div className="relative w-14 h-14 rounded border border-gray-200 overflow-hidden shrink-0 bg-gray-50">
                              <img
                                src={product.image}
                                alt={product.name}
                                className="w-full h-full object-cover"
                                referrerPolicy="no-referrer"
                              />
                              {isHidden && (
                                <div className="absolute inset-0 bg-black/60 text-white text-[9px] font-bold flex items-center justify-center">
                                  ĐÃ ẨN
                                </div>
                              )}
                            </div>

                            <div className="space-y-1 min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {isHidden && (
                                  <span className="px-1.5 py-0.5 rounded bg-gray-200 text-gray-700 text-[10px] font-bold">
                                    Đang ẩn với khách hàng
                                  </span>
                                )}
                                {hasVariants && (
                                  <span className="px-1.5 py-0.5 rounded bg-orange-100 text-[#ee4d2d] text-[10px] font-semibold">
                                    {allVariants.length} phân loại
                                  </span>
                                )}
                              </div>

                              {/* Title */}
                              <h4 
                                onClick={() => onEditProduct(product)}
                                className="font-bold text-gray-900 hover:text-[#ee4d2d] cursor-pointer leading-snug line-clamp-2"
                              >
                                {product.name}
                              </h4>

                              {/* SKU & ID */}
                              <div className="text-[11px] text-gray-400 flex flex-wrap items-center gap-x-3">
                                <span>SKU: <strong className="text-gray-600 font-normal">{product.sku || 'SP001'}</strong></span>
                                <span>Mã SP: <strong className="text-gray-600 font-normal">{product.productIdNumber || String(product.id)}</strong></span>
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Price (Quick editable) */}
                        <td className="py-4 px-3 align-top font-semibold text-gray-900 text-center w-44 min-w-[170px]">
                          <div className="space-y-1 flex flex-col items-center justify-center">
                            <div className="whitespace-nowrap font-bold text-gray-900">{priceDisplay}</div>
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => openPriceModal(product)}
                                className="text-[10px] text-blue-600 hover:underline flex items-center gap-0.5 cursor-pointer"
                              >
                                <DollarSign className="w-3 h-3" />
                                <span>Sửa giá</span>
                              </button>
                            )}
                          </div>
                        </td>

                        {/* Stock (Quick editable) */}
                        <td className="py-4 px-3 align-top text-center w-36 min-w-[130px]">
                          <div className="space-y-1 flex flex-col items-center justify-center">
                            {isOutOfStock ? (
                              <span className="inline-block px-2 py-0.5 rounded bg-red-100 text-red-600 font-bold text-[11px]">
                                Hết hàng (0)
                              </span>
                            ) : (
                              <span className="font-medium text-gray-800">{product.totalStock}</span>
                            )}
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => openStockModal(product)}
                                className="text-[10px] text-blue-600 hover:underline flex items-center gap-0.5 cursor-pointer"
                              >
                                <Package className="w-3 h-3" />
                                <span>Sửa kho hàng</span>
                              </button>
                            )}
                          </div>
                        </td>

                        {/* Performance (Real data) */}
                        <td className="py-4 px-3 align-top text-[11px] text-gray-600 space-y-1">
                          <p className="font-bold text-gray-900">
                            Doanh số: {realSold}
                          </p>
                          <p className="text-gray-400">
                            Doanh số 30 ngày: {realSold}
                          </p>
                          <p className="text-emerald-600 font-medium">
                            Doanh thu: ₫{(realSold * (Number(product.price) || 0)).toLocaleString('vi-VN')}
                          </p>
                        </td>

                        {/* Assessment */}
                        <td className="py-4 px-3 align-top space-y-1.5">
                          {realSold >= 20 && (
                            <span className="inline-block px-2 py-0.5 rounded bg-amber-100 text-amber-700 font-bold text-[10px] uppercase tracking-wider">
                              Doanh Số Cao
                            </span>
                          )}
                          <div className="text-[11px] space-y-1 text-gray-600">
                            <div className="flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                              <span>Đẩy Dịch Vụ Hiển Thị</span>
                            </div>
                          </div>
                        </td>

                        {/* Actions */}
                        <td className="py-4 px-3 align-top text-center space-y-1.5">
                          <div>
                            <button
                              type="button"
                              onClick={() => onEditProduct(product)}
                              className="px-3 py-1 bg-white border border-gray-300 hover:border-[#ee4d2d] text-gray-700 hover:text-[#ee4d2d] rounded text-xs font-semibold block mx-auto transition-colors cursor-pointer"
                            >
                              {canEdit ? 'Cập nhật' : 'Xem chi tiết'}
                            </button>
                          </div>
                          {canEdit && (
                            <div>
                              <button
                                type="button"
                                onClick={() => handleBoost(product.id)}
                                disabled={Boolean(isBoosted)}
                                className={`text-xs font-medium cursor-pointer ${
                                  isBoosted 
                                    ? 'text-emerald-600 cursor-default' 
                                    : 'text-blue-600 hover:underline'
                                }`}
                              >
                                {isBoosted ? 'Đã đẩy (4h)' : 'Đẩy'}
                              </button>
                            </div>
                          )}
                          {(canEdit || canDelete) && (
                            <div className="relative">
                              <button
                                type="button"
                                onClick={() => setOpenDropdownId(openDropdownId === sId ? null : sId)}
                                className="text-blue-600 hover:underline font-medium text-xs inline-flex items-center gap-0.5 cursor-pointer"
                              >
                                <span>Xem thêm</span>
                                <ChevronDown className="w-3 h-3" />
                              </button>

                              {/* Dropdown menu */}
                              {openDropdownId === sId && (
                                <div className="absolute right-0 mt-1 w-36 bg-white rounded-lg shadow-xl border border-gray-200 py-1 z-20 text-left text-xs animate-in fade-in zoom-in-95">
                                  {canEdit && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          handleBoost(product.id);
                                          setOpenDropdownId(null);
                                        }}
                                        className="w-full px-3 py-1.5 hover:bg-gray-50 flex items-center gap-1.5 text-amber-600 cursor-pointer"
                                      >
                                        <Zap className="w-3.5 h-3.5" />
                                        <span>Đẩy sản phẩm</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          if (onUpdateProduct) {
                                            onUpdateProduct({ 
                                              ...product, 
                                              isHidden: !isHidden,
                                              hidden: !isHidden 
                                            });
                                          }
                                          setOpenDropdownId(null);
                                        }}
                                        className="w-full px-3 py-1.5 hover:bg-gray-50 flex items-center gap-1.5 text-gray-700 cursor-pointer"
                                      >
                                        {isHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                                        <span>{isHidden ? 'Hiện sản phẩm' : 'Ẩn sản phẩm'}</span>
                                      </button>
                                    </>
                                  )}
                                  {canEdit && canDelete && (
                                    <div className="border-t border-gray-100 my-1"></div>
                                  )}
                                  {canDelete && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onDeleteProduct(product.id);
                                        setOpenDropdownId(null);
                                      }}
                                      className="w-full px-3 py-1.5 hover:bg-red-50 text-red-600 flex items-center gap-1.5 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      <span>Xóa sản phẩm</span>
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>

                      {/* Nested Variants Rows (Show 3, if >3 show expand button) */}
                      {hasVariants && displayedVariants.map((variant, vIdx) => (
                        <tr key={variant.id || vIdx} className="bg-gray-50/60 hover:bg-gray-100/60 text-[11px] transition-colors border-t border-dashed border-gray-200">
                          {/* Blank for checkbox */}
                          <td className="py-2.5 px-3"></td>

                          {/* Variant info */}
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-3 pl-8">
                              <div className="w-9 h-9 rounded border border-gray-200 overflow-hidden shrink-0 bg-white">
                                <img
                                  src={variant.image || product.image}
                                  alt={variant.name}
                                  className="w-full h-full object-cover"
                                  referrerPolicy="no-referrer"
                                />
                              </div>
                              <div className="space-y-0.5">
                                <div className="font-semibold text-gray-800">{variant.name}</div>
                                <div className="text-[10px] text-gray-400 flex items-center gap-3">
                                  <span>SKU: {variant.sku || '-'}</span>
                                  {variant.modelId && <span>ID: {variant.modelId}</span>}
                                </div>
                              </div>
                            </div>
                          </td>

                          {/* Variant Price */}
                          <td className="py-2.5 px-3 font-medium text-gray-800 text-center whitespace-nowrap w-44 min-w-[170px]">
                            ₫{(Number(variant.price) || 0).toLocaleString('vi-VN')}
                          </td>

                          {/* Variant Stock */}
                          <td className="py-2.5 px-3 text-center w-36 min-w-[130px]">
                            {variant.stock === 0 ? (
                              <span className="inline-block px-1.5 py-0.5 rounded bg-red-100 text-red-600 font-bold text-[10px]">
                                Hết hàng (0)
                              </span>
                            ) : (
                              <span className="text-gray-700 font-medium">{variant.stock}</span>
                            )}
                          </td>

                          {/* Variant Performance */}
                          <td className="py-2.5 px-3 text-gray-600">
                            Doanh số {variant.salesCount || Math.max(1, Math.floor(realSold / allVariants.length))}
                          </td>

                          <td className="py-2.5 px-3"></td>
                          <td className="py-2.5 px-3"></td>
                        </tr>
                      ))}

                      {/* Expand / Collapse More Variants Toggle */}
                      {hasVariants && allVariants.length > 3 && (
                        <tr>
                          <td colSpan={7} className="py-2 px-8 bg-gray-50/90 text-center border-t border-dashed border-gray-200">
                            <button
                              type="button"
                              onClick={() => toggleShowAllVariants(sId)}
                              className="text-xs text-[#ee4d2d] hover:text-[#d73211] font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              {isShowAll ? (
                                <>
                                  <span>Thu gọn phân loại</span>
                                  <ChevronUp className="w-3.5 h-3.5" />
                                </>
                              ) : (
                                <>
                                  <span>Hiển thị tất cả ({allVariants.length - 3} phân loại còn lại)</span>
                                  <ChevronDown className="w-3.5 h-3.5" />
                                </>
                              )}
                            </button>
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
      ) : (
        /* Grid Mode */
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {filteredProducts.map((product) => {
            const realSold = getProductRealSales(product);
            const isHidden = Boolean(product.isHidden || product.hidden);

            return (
              <div key={product.id} className="bg-white rounded-lg border border-gray-200 p-3 shadow-xs hover:border-[#ee4d2d] transition-all space-y-3">
                <div className="relative aspect-square rounded overflow-hidden bg-gray-100">
                  <img
                    src={product.image}
                    alt={product.name}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                  {isHidden && (
                    <span className="absolute top-2 left-2 bg-gray-900/80 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
                      Đã ẩn
                    </span>
                  )}
                  {realSold >= 20 && !isHidden && (
                    <span className="absolute top-2 left-2 bg-[#ee4d2d] text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
                      Doanh Số Cao
                    </span>
                  )}
                </div>

                <div className="space-y-1">
                  <h4 className="font-semibold text-gray-900 truncate" title={product.name}>
                    {product.name}
                  </h4>
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#ee4d2d] text-sm">
                      ₫{(Number(product.price) || 0).toLocaleString('vi-VN')}
                    </span>
                    <span className="text-[11px] text-gray-500">
                      Kho: {product.totalStock === 0 ? <strong className="text-red-500">Hết hàng</strong> : product.totalStock}
                    </span>
                  </div>
                  <div className="text-[10px] text-gray-400">
                    Doanh số: {realSold}
                  </div>
                </div>

                <div className={`grid ${canEdit ? 'grid-cols-2' : 'grid-cols-1'} gap-2 pt-2 border-t border-gray-100`}>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => openStockModal(product)}
                      className="py-1 px-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded text-center text-xs font-medium cursor-pointer"
                    >
                      Sửa kho
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onEditProduct(product)}
                    className="py-1 px-2 bg-[#ee4d2d] hover:bg-[#d73211] text-white rounded text-center text-xs font-bold cursor-pointer"
                  >
                    {canEdit ? 'Cập nhật' : 'Xem chi tiết'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 4. MODAL: Cập nhật kho hàng (Accurately matching image.png uploaded by user) */}
      {editingStockProduct && (
        <div className="fixed inset-0 z-[180] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-2xl max-w-xl w-full p-6 space-y-4 border border-gray-200 animate-in fade-in zoom-in-95">
            {/* Modal Title & Close */}
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="text-base font-bold text-gray-900">Cập nhật kho hàng</h3>
              <button
                type="button"
                onClick={() => setEditingStockProduct(null)}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Product Title */}
            <div className="text-xs text-gray-800 font-semibold line-clamp-2">
              {editingStockProduct.name}
            </div>

            {/* Chỉnh sửa hàng loạt Bar */}
            <div className="p-3 bg-gray-50 border border-gray-200 rounded-lg flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-gray-700">Chỉnh sửa hàng loạt</span>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  placeholder="Kho hàng"
                  value={bulkStockInput}
                  onChange={(e) => setBulkStockInput(e.target.value)}
                  className="w-24 px-2 py-1.5 bg-white border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d]"
                />
                <button
                  type="button"
                  onClick={handleApplyBulkStock}
                  className="px-3 py-1.5 bg-white border border-gray-300 text-gray-700 hover:border-[#ee4d2d] hover:text-[#ee4d2d] rounded text-xs font-semibold transition-colors cursor-pointer"
                >
                  Áp dụng cho tất cả phân loại
                </button>
              </div>
            </div>

            {/* Stock Table */}
            <div className="border border-gray-200 rounded-lg overflow-hidden max-h-[300px] overflow-y-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-gray-50 border-b border-gray-200 text-gray-600 font-semibold">
                  <tr>
                    <th className="py-2.5 px-4">Phân loại hàng</th>
                    <th className="py-2.5 px-3 w-32 text-right">Giá bán (₫)</th>
                    <th className="py-2.5 px-4 w-32 text-right">Tồn kho (i)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {tempStockVariants.length > 0 ? (
                    tempStockVariants.map((v, idx) => (
                      <tr key={v.id || idx} className="hover:bg-gray-50">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-gray-900">{v.name}</div>
                          <div className="text-[11px] text-gray-400">SKU:{v.sku || editingStockProduct.sku || `SP00${idx + 1}`}</div>
                        </td>
                        <td className="py-3 px-3 text-right">
                          <input
                            type="number"
                            min="0"
                            value={v.price}
                            onChange={(e) => {
                              const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                              setTempStockVariants(prev => prev.map((item, i) => i === idx ? { ...item, price: val } : item));
                            }}
                            className="w-24 px-2 py-1 text-right border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d] font-semibold text-gray-900"
                          />
                        </td>
                        <td className="py-3 px-4 text-right">
                          <input
                            type="number"
                            min="0"
                            value={v.stock}
                            onChange={(e) => {
                              const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                              setTempStockVariants(prev => prev.map((item, i) => i === idx ? { ...item, stock: val } : item));
                            }}
                            className={`w-24 px-2 py-1 text-right border rounded text-xs outline-none focus:border-[#ee4d2d] ${v.stock === 0 ? 'border-red-400 bg-red-50 text-red-600 font-bold' : 'border-gray-300'}`}
                          />
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-gray-900">{editingStockProduct.name}</div>
                        <div className="text-[11px] text-gray-400">SKU:{editingStockProduct.sku || 'SP001'}</div>
                      </td>
                      <td className="py-3 px-3 text-right text-gray-500 font-semibold">
                        ₫{(editingStockProduct.price || 0).toLocaleString('vi-VN')}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <input
                          type="number"
                          min="0"
                          value={tempBaseStock}
                          onChange={(e) => setTempBaseStock(Math.max(0, parseInt(e.target.value, 10) || 0))}
                          className={`w-24 px-2 py-1 text-right border rounded text-xs outline-none focus:border-[#ee4d2d] ${tempBaseStock === 0 ? 'border-red-400 bg-red-50 text-red-600 font-bold' : 'border-gray-300'}`}
                        />
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Live Stats Summary */}
            {tempStockVariants.length > 0 && (
              <div className="px-3 py-2 bg-orange-50/60 border border-orange-100 rounded-lg flex items-center justify-between text-xs">
                <span className="text-gray-600">
                  Tổng kho: <strong className="text-gray-900">{tempStockVariants.reduce((sum, v) => sum + (v.stock || 0), 0)}</strong>
                </span>
                <span className="text-[#ee4d2d] font-bold">
                  Khoảng giá: ₫{Math.min(...tempStockVariants.map(v => Number(v.price) || 0)).toLocaleString('vi-VN')} - ₫{Math.max(...tempStockVariants.map(v => Number(v.price) || 0)).toLocaleString('vi-VN')}
                </span>
              </div>
            )}

            {/* Bottom Loan Link & Actions */}
            <div className="pt-2 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-t border-gray-100">
              <a
                href="#loan"
                onClick={(e) => e.preventDefault()}
                className="text-[11px] text-blue-600 hover:underline flex items-center gap-1 font-medium"
              >
                <span>Cần tiền mặt để nhập hàng? Thử ngay SEasy Cho Vay Người Bán</span>
                <ExternalLink className="w-3 h-3" />
              </a>

              <div className="flex items-center gap-2 self-end sm:self-auto">
                <button
                  type="button"
                  onClick={() => setEditingStockProduct(null)}
                  className="px-4 py-2 border border-gray-300 rounded text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  onClick={handleSaveStock}
                  className="px-5 py-2 bg-[#ee4d2d] text-white rounded text-xs font-bold hover:bg-[#d73211] transition-colors shadow-xs cursor-pointer"
                >
                  Cập nhật
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. MODAL: Cập nhật giá bán */}
      {editingPriceProduct && (
        <div className="fixed inset-0 z-[180] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-2xl max-w-xl w-full p-6 space-y-4 border border-gray-200 animate-in fade-in zoom-in-95">
            {/* Modal Title & Close */}
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="text-base font-bold text-gray-900">Cập nhật giá bán</h3>
              <button
                type="button"
                onClick={() => setEditingPriceProduct(null)}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Product Title */}
            <div className="text-xs text-gray-800 font-semibold line-clamp-2">
              {editingPriceProduct.name}
            </div>

            {/* Chỉnh sửa hàng loạt Bar */}
            <div className="p-3 bg-gray-50 border border-gray-200 rounded-lg flex flex-wrap items-center justify-between gap-2.5">
              <span className="text-xs font-semibold text-gray-700">Điền nhanh:</span>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  placeholder="₫ Giá nhập"
                  value={bulkCostPriceInput}
                  onChange={(e) => setBulkCostPriceInput(e.target.value)}
                  className="w-24 px-2 py-1.5 bg-white border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d] font-mono"
                />
                <input
                  type="number"
                  placeholder="₫ Giá niêm yết"
                  value={bulkOriginalPriceInput}
                  onChange={(e) => setBulkOriginalPriceInput(e.target.value)}
                  className="w-24 px-2 py-1.5 bg-white border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d]"
                />
                <input
                  type="number"
                  placeholder="₫ Giá bán"
                  value={bulkPriceInput}
                  onChange={(e) => setBulkPriceInput(e.target.value)}
                  className="w-24 px-2 py-1.5 bg-white border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d]"
                />
                <button
                  type="button"
                  onClick={handleApplyBulkPrice}
                  className="px-3 py-1.5 bg-white border border-gray-300 text-gray-700 hover:border-[#ee4d2d] hover:text-[#ee4d2d] rounded text-xs font-semibold transition-colors cursor-pointer"
                >
                  Áp dụng cho tất cả
                </button>
              </div>
            </div>

            {/* Price Table: Thứ tự: Giá nhập, Giá niêm yết, Giá bán */}
            <div className="border border-gray-200 rounded-lg overflow-hidden max-h-[300px] overflow-y-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-gray-50 border-b border-gray-200 text-gray-600 font-semibold text-[11px]">
                  <tr>
                    <th className="py-2.5 px-3">Phân loại hàng</th>
                    <th className="py-2.5 px-2 w-28 text-right font-mono">* Giá nhập (₫)</th>
                    <th className="py-2.5 px-2 w-28 text-right">Giá niêm yết (₫)</th>
                    <th className="py-2.5 px-2 w-28 text-right font-bold text-gray-900">* Giá bán (₫)</th>
                    <th className="py-2.5 px-3 w-20 text-right">Tồn kho (i)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {tempPriceVariants.length > 0 ? (
                    tempPriceVariants.map((v, idx) => (
                      <tr key={v.id || idx} className="hover:bg-gray-50">
                        <td className="py-3 px-3">
                          <div className="font-semibold text-gray-900">{v.name}</div>
                          <div className="text-[10px] text-gray-400 font-mono">SKU: {v.sku || `SP00${idx + 1}`}</div>
                        </td>
                        {/* 1. Giá nhập */}
                        <td className="py-3 px-2 text-right">
                          <input
                            type="number"
                            min="0"
                            value={v.costPrice !== undefined ? v.costPrice : Math.round(Number(v.price || 0) * 0.65)}
                            onChange={(e) => {
                              const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                              setTempPriceVariants(prev => prev.map((item, i) => i === idx ? { ...item, costPrice: val } : item));
                            }}
                            className="w-24 px-1.5 py-1 text-right border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d] font-mono text-gray-700"
                          />
                        </td>
                        {/* 2. Giá niêm yết */}
                        <td className="py-3 px-2 text-right">
                          <input
                            type="number"
                            min="0"
                            value={v.originalPrice || ''}
                            placeholder="Chưa đặt"
                            onChange={(e) => {
                              const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                              setTempPriceVariants(prev => prev.map((item, i) => i === idx ? { ...item, originalPrice: val } : item));
                            }}
                            className="w-24 px-1.5 py-1 text-right border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d] text-gray-600"
                          />
                        </td>
                        {/* 3. Giá bán */}
                        <td className="py-3 px-2 text-right">
                          <input
                            type="number"
                            min="0"
                            value={v.price}
                            onChange={(e) => {
                              const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                              setTempPriceVariants(prev => prev.map((item, i) => i === idx ? { ...item, price: val } : item));
                            }}
                            className="w-24 px-1.5 py-1 text-right border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d] font-bold text-gray-900"
                          />
                        </td>
                        {/* Tồn kho */}
                        <td className="py-3 px-3 text-right">
                          <input
                            type="number"
                            min="0"
                            value={v.stock}
                            onChange={(e) => {
                              const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                              setTempPriceVariants(prev => prev.map((item, i) => i === idx ? { ...item, stock: val } : item));
                            }}
                            className={`w-16 px-1.5 py-1 text-right border rounded text-xs outline-none focus:border-[#ee4d2d] ${v.stock === 0 ? 'border-red-400 bg-red-50 text-red-600 font-bold' : 'border-gray-300'}`}
                          />
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-gray-900">{editingPriceProduct.name}</div>
                        <div className="text-[10px] text-gray-400 font-mono">SKU: {editingPriceProduct.sku || 'SP001'}</div>
                      </td>
                      {/* 1. Giá nhập */}
                      <td className="py-3 px-2 text-right">
                        <input
                          type="number"
                          min="0"
                          value={tempBaseCostPrice}
                          onChange={(e) => setTempBaseCostPrice(Math.max(0, parseInt(e.target.value, 10) || 0))}
                          className="w-24 px-1.5 py-1 text-right border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d] font-mono text-gray-700"
                        />
                      </td>
                      {/* 2. Giá niêm yết */}
                      <td className="py-3 px-2 text-right">
                        <input
                          type="number"
                          min="0"
                          value={tempBaseOriginalPrice || ''}
                          placeholder="Chưa đặt"
                          onChange={(e) => setTempBaseOriginalPrice(Math.max(0, parseInt(e.target.value, 10) || 0))}
                          className="w-24 px-1.5 py-1 text-right border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d] text-gray-600"
                        />
                      </td>
                      {/* 3. Giá bán */}
                      <td className="py-3 px-2 text-right">
                        <input
                          type="number"
                          min="0"
                          value={tempBasePrice}
                          onChange={(e) => setTempBasePrice(Math.max(0, parseInt(e.target.value, 10) || 0))}
                          className="w-24 px-1.5 py-1 text-right border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d] font-bold text-gray-900"
                        />
                      </td>
                      <td className="py-3 px-3 text-right text-gray-500 font-semibold">
                        {editingPriceProduct.totalStock || 0}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Live Stats Summary */}
            {tempPriceVariants.length > 0 && (
              <div className="px-3 py-2 bg-orange-50/60 border border-orange-100 rounded-lg flex items-center justify-between text-xs">
                <span className="text-[#ee4d2d] font-bold">
                  Khoảng giá: ₫{Math.min(...tempPriceVariants.map(v => Number(v.price) || 0)).toLocaleString('vi-VN')} - ₫{Math.max(...tempPriceVariants.map(v => Number(v.price) || 0)).toLocaleString('vi-VN')}
                </span>
                <span className="text-gray-600">
                  Tổng kho: <strong className="text-gray-900">{tempPriceVariants.reduce((sum, v) => sum + (v.stock || 0), 0)}</strong>
                </span>
              </div>
            )}

            {/* Actions */}
            <div className="pt-2 flex items-center justify-end gap-2 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setEditingPriceProduct(null)}
                className="px-4 py-2 border border-gray-300 rounded text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleSavePrice}
                className="px-5 py-2 bg-[#ee4d2d] text-white rounded text-xs font-bold hover:bg-[#d73211] transition-colors shadow-xs cursor-pointer"
              >
                Cập nhật
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
