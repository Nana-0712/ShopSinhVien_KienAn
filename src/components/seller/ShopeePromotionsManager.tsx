import React, { useState, useMemo } from 'react';
import { 
  Plus, Trash2, Edit3, Check, Copy, Search,
  X, LayoutList, LayoutGrid, Tag, Truck
} from 'lucide-react';
import { getVoucherCategory, isVoucherExpired } from '../../utils/vouchers';

export type VoucherTargetAudience = 
  | 'all' 
  | 'new_member' 
  | 'silver' 
  | 'gold' 
  | 'diamond' 
  | 'birthday' 
  | 'anniversary';

export type VoucherType = 'product' | 'shipping';

export interface PromotionVoucher {
  id?: string;
  name: string;
  code: string;
  voucherType?: VoucherType;
  discountType: 'percent' | 'fixed';
  discountPercent?: number;
  discount?: number;
  maxDiscountLimit?: boolean;
  maxDiscount?: number;
  minOrder?: number;
  startDate?: string;
  expiryDate?: string;
  noExpiry?: boolean;
  maxUsage?: number;
  usedCount?: number;
  maxUsagePerCustomer?: number;
  applicableCategories?: string[];
  applicablePayments?: string[];
  status?: 'active' | 'inactive';
  description?: string;
  createdAt?: string;
  targetAudience?: VoucherTargetAudience;
  anniversaryYears?: number;
}

interface ShopeePromotionsManagerProps {
  vouchers: PromotionVoucher[];
  categories: any[];
  onSaveVoucher: (voucher: PromotionVoucher) => Promise<boolean | void> | boolean | void;
  onDeleteVoucher: (id: string, code: string) => Promise<void> | void;
  onToggleVoucherStatus: (voucher: PromotionVoucher) => Promise<void> | void;
  showAlert: (msg: string, type: 'success' | 'error' | 'warning' | 'info') => void;
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
}

const AVAILABLE_PAYMENT_METHODS = [
  { id: 'cod', name: 'Thanh toán khi nhận hàng (COD)', shortName: 'COD' },
  { id: 'bank', name: 'Chuyển khoản VietQR', shortName: 'VietQR' },
  { id: 'vnpay', name: 'Ví VNPAY QR', shortName: 'VNPAY' },
  { id: 'momo', name: 'Ví MoMo', shortName: 'MoMo' },
  { id: 'zalopay', name: 'Ví ZaloPay', shortName: 'ZaloPay' },
];

export const ShopeePromotionsManager: React.FC<ShopeePromotionsManagerProps> = ({
  vouchers,
  categories,
  onSaveVoucher,
  onDeleteVoucher,
  onToggleVoucherStatus,
  showAlert,
  canCreate = true,
  canEdit = true,
  canDelete = true,
}) => {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingVoucherId, setEditingVoucherId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive' | 'expired'>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'product' | 'shipping'>('all');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [deleteConfirmVoucher, setDeleteConfirmVoucher] = useState<{ id: string; code: string } | null>(null);

  // Form State
  const initialFormState: PromotionVoucher = {
    name: '',
    code: '',
    voucherType: 'product',
    discountType: 'percent',
    discountPercent: 15,
    discount: 20000,
    maxDiscountLimit: true,
    maxDiscount: 30000,
    minOrder: 50000,
    startDate: new Date().toISOString().split('T')[0],
    expiryDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    noExpiry: false,
    maxUsage: 100,
    usedCount: 0,
    maxUsagePerCustomer: 1,
    applicableCategories: ['all'],
    applicablePayments: ['all'],
    status: 'active',
    description: '',
    targetAudience: 'all',
    anniversaryYears: 1,
  };

  const [formData, setFormData] = useState<PromotionVoucher>(initialFormState);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Clean list of categories excluding 'all'
  const shopCategories = useMemo(() => {
    return (categories || []).filter(c => c && c.id && c.id !== 'all');
  }, [categories]);

  // Open Add Form
  const handleOpenAddForm = () => {
    if (!canCreate) return;
    setEditingVoucherId(null);
    setFormData(initialFormState);
    setIsFormOpen(true);
  };

  // Open Edit Form
  const handleOpenEditForm = (v: PromotionVoucher) => {
    if (!canEdit) return;
    setEditingVoucherId(v.id || v.code);
    setFormData({
      id: v.id,
      name: v.name || '',
      code: v.code || '',
      voucherType: getVoucherCategory(v),
      discountType: v.discountType || (v.discountPercent ? 'percent' : 'fixed'),
      discountPercent: v.discountPercent || 15,
      discount: v.discount || 20000,
      maxDiscountLimit: v.maxDiscountLimit !== undefined ? v.maxDiscountLimit : true,
      maxDiscount: v.maxDiscount || 30000,
      minOrder: v.minOrder || 0,
      startDate: v.startDate || new Date().toISOString().split('T')[0],
      expiryDate: v.expiryDate || '',
      noExpiry: !v.expiryDate || v.noExpiry === true,
      maxUsage: v.maxUsage || 100,
      usedCount: v.usedCount || 0,
      maxUsagePerCustomer: v.maxUsagePerCustomer || 1,
      applicableCategories: v.applicableCategories && v.applicableCategories.length > 0 ? v.applicableCategories : ['all'],
      applicablePayments: v.applicablePayments && v.applicablePayments.length > 0 ? v.applicablePayments : ['all'],
      status: v.status || 'active',
      description: v.description || '',
      targetAudience: v.targetAudience || 'all',
      anniversaryYears: v.anniversaryYears || 1,
    });
    setIsFormOpen(true);
  };

  // Generate random voucher code
  const handleGenerateRandomCode = () => {
    const isShip = formData.voucherType === 'shipping';
    const prefixes = isShip ? ['FREESHIP', 'SHIP', 'VANCHUYEN'] : ['HANA', 'CHIBI', 'CUTE', 'SALE', 'GIAM'];
    const p = prefixes[Math.floor(Math.random() * prefixes.length)];
    const num = Math.floor(10 + Math.random() * 90);
    setFormData(prev => ({ ...prev, code: `${p}${num}K` }));
  };

  // Form submit
  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingVoucherId ? !canEdit : !canCreate) return;

    const normalizedCode = formData.code.trim().toUpperCase().replace(/\s+/g, '');
    if (!normalizedCode) {
      showAlert('Vui lòng nhập mã code voucher!', 'warning');
      return;
    }

    const isDuplicateCode = vouchers.some(
      (v) =>
        String(v.code || '').trim().toUpperCase() === normalizedCode &&
        (v.id || v.code) !== editingVoucherId
    );
    if (isDuplicateCode) {
      showAlert(`Mã ưu đãi "${normalizedCode}" đã tồn tại. Vui lòng chọn mã khác!`, 'warning');
      return;
    }

    if (!formData.noExpiry) {
      if (!formData.expiryDate) {
        showAlert('Vui lòng chọn ngày kết thúc hoặc bật "Vô thời hạn"!', 'warning');
        return;
      }
      if (formData.startDate && formData.expiryDate < formData.startDate) {
        showAlert('Ngày kết thúc phải sau hoặc bằng ngày bắt đầu!', 'warning');
        return;
      }
    }

    const minOrderVal = Number(formData.minOrder) || 0;
    if (isNaN(minOrderVal) || minOrderVal < 0) {
      showAlert('Đơn tối thiểu áp dụng không hợp lệ!', 'warning');
      return;
    }

    const maxUsageVal = Number(formData.maxUsage);
    if (isNaN(maxUsageVal) || maxUsageVal < 1) {
      showAlert('Tổng số lượt sử dụng tối đa phải lớn hơn hoặc bằng 1!', 'warning');
      return;
    }

    const maxPerCustomerVal = Number(formData.maxUsagePerCustomer);
    if (isNaN(maxPerCustomerVal) || maxPerCustomerVal < 1) {
      showAlert('Số lượt sử dụng tối đa trên mỗi tài khoản phải lớn hơn hoặc bằng 1!', 'warning');
      return;
    }

    const isPercent = formData.discountType === 'percent';
    let cleanDiscount = 0;
    let cleanDiscountPercent = 0;
    let cleanMaxDiscountLimit = false;
    let cleanMaxDiscount = 0;

    if (isPercent) {
      const pct = Number(formData.discountPercent);
      if (isNaN(pct) || pct <= 0 || pct > 100) {
        showAlert('Phần trăm giảm phải từ 1% đến 100%!', 'warning');
        return;
      }
      cleanDiscountPercent = pct;
      cleanMaxDiscountLimit = Boolean(formData.maxDiscountLimit);
      if (cleanMaxDiscountLimit) {
        const maxAmt = Number(formData.maxDiscount);
        if (isNaN(maxAmt) || maxAmt <= 0) {
          showAlert('Vui lòng nhập mức giảm tối đa hợp lệ (lớn hơn 0đ)!', 'warning');
          return;
        }
        cleanMaxDiscount = maxAmt;
      }
    } else {
      const amt = Number(formData.discount);
      if (isNaN(amt) || amt <= 0) {
        showAlert('Số tiền giảm cố định phải lớn hơn 0đ!', 'warning');
        return;
      }
      cleanDiscount = amt;
    }

    setIsSubmitting(true);
    try {
      const saveResult = await onSaveVoucher({
        ...formData,
        code: normalizedCode,
        name: formData.name.trim() || `Ưu đãi ${normalizedCode}`,
        voucherType: formData.voucherType === 'shipping' ? 'shipping' : 'product',
        discountType: isPercent ? 'percent' : 'fixed',
        discount: cleanDiscount,
        discountPercent: cleanDiscountPercent,
        maxDiscountLimit: cleanMaxDiscountLimit,
        maxDiscount: cleanMaxDiscount,
        minOrder: minOrderVal,
        maxUsage: Math.max(1, Math.round(maxUsageVal)),
        maxUsagePerCustomer: Math.max(1, Math.round(maxPerCustomerVal)),
        id: editingVoucherId || formData.id,
      });
      if (saveResult !== false) {
        setIsFormOpen(false);
        setEditingVoucherId(null);
      }
    } catch (err) {
      console.error(err);
      showAlert('Không thể lưu mã ưu đãi. Vui lòng thử lại!', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Toggle category
  const handleToggleCategory = (catId: string) => {
    let current = [...(formData.applicableCategories || ['all'])];
    if (catId === 'all') {
      setFormData(prev => ({ ...prev, applicableCategories: ['all'] }));
      return;
    }
    current = current.filter(id => id !== 'all');
    if (current.includes(catId)) {
      current = current.filter(id => id !== catId);
      if (current.length === 0) current = ['all'];
    } else {
      current.push(catId);
    }
    setFormData(prev => ({ ...prev, applicableCategories: current }));
  };

  // Toggle payment method
  const handleTogglePayment = (payId: string) => {
    let current = [...(formData.applicablePayments || ['all'])];
    if (payId === 'all') {
      setFormData(prev => ({ ...prev, applicablePayments: ['all'] }));
      return;
    }
    current = current.filter(id => id !== 'all');
    if (current.includes(payId)) {
      current = current.filter(id => id !== payId);
      if (current.length === 0) current = ['all'];
    } else {
      current.push(payId);
    }
    setFormData(prev => ({ ...prev, applicablePayments: current }));
  };

  // Copy code
  const handleCopyCode = (code: string) => {
    navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  // Filter vouchers
  const filteredVouchers = useMemo(() => {
    return vouchers.filter(v => {
      const cat = getVoucherCategory(v);
      if (typeFilter !== 'all' && cat !== typeFilter) return false;

      const q = searchQuery.toLowerCase().trim();
      const matchSearch = 
        !q ||
        (v.code || '').toLowerCase().includes(q) ||
        (v.name || '').toLowerCase().includes(q) ||
        (v.description || '').toLowerCase().includes(q);
      if (!matchSearch) return false;

      const isExp = isVoucherExpired(v);
      if (statusFilter === 'active') return v.status !== 'inactive' && !isExp;
      if (statusFilter === 'inactive') return v.status === 'inactive';
      if (statusFilter === 'expired') return isExp;
      return true;
    });
  }, [vouchers, searchQuery, statusFilter, typeFilter]);

  // Stats
  const stats = useMemo(() => {
    const total = vouchers.length;
    let active = 0;
    let expired = 0;
    let totalUsed = 0;
    let productCount = 0;
    let shippingCount = 0;
    vouchers.forEach(v => {
      totalUsed += v.usedCount || 0;
      if (getVoucherCategory(v) === 'shipping') shippingCount++;
      else productCount++;
      const isExp = isVoucherExpired(v);
      if (isExp) expired++;
      else if (v.status !== 'inactive') active++;
    });
    return { total, active, expired, totalUsed, productCount, shippingCount };
  }, [vouchers]);

  return (
    <div className="space-y-6">
      {/* Header Bar - Clean, professional, uncluttered */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              Mã Giảm Giá & Ưu Đãi Shop
            </h2>
            <span className="text-xs font-semibold px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md">
              {vouchers.length} mã
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Thiết lập và quản lý các chương trình ưu đãi, phân quyền theo danh mục và phương thức thanh toán.
          </p>

          {/* Quick Metrics Bar - Plain text with typographic separators */}
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-3 pt-3 border-t border-slate-100">
            <span>Tổng số: <strong className="text-slate-800 font-semibold">{stats.total}</strong></span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>Mã giảm giá SP: <strong className="text-rose-600 font-semibold">{stats.productCount}</strong></span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>Ưu đãi phí ship: <strong className="text-emerald-700 font-semibold">{stats.shippingCount}</strong></span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>Đang diễn ra: <strong className="text-emerald-700 font-semibold">{stats.active}</strong></span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>Đã hết hạn: <strong className="text-slate-600 font-semibold">{stats.expired}</strong></span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>Đã sử dụng: <strong className="text-slate-800 font-semibold">{stats.totalUsed} lượt</strong></span>
          </div>
        </div>

        {canCreate && (
          <button
            type="button"
            onClick={handleOpenAddForm}
            className="px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 self-start md:self-auto cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" /> Tạo mã ưu đãi mới
          </button>
        )}
      </div>

      {/* Filter and View Bar */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Status Tabs */}
          <div className="flex items-center gap-1 border-b md:border-b-0 border-slate-100 pb-2 md:pb-0 overflow-x-auto">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                statusFilter === 'all'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              Tất cả ({vouchers.length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('active')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                statusFilter === 'active'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              Đang hoạt động ({stats.active})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('inactive')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                statusFilter === 'inactive'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              Tạm dừng
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('expired')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                statusFilter === 'expired'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              Đã hết hạn ({stats.expired})
            </button>
          </div>

          {/* Search + View mode toggler */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1 md:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Tìm mã hoặc tên..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-7 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium focus:bg-white focus:border-slate-400 outline-none transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* View Switcher */}
            <div className="flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200 shrink-0">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                title="Dạng bảng dễ nhìn"
                className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                  viewMode === 'table' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <LayoutList className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                title="Dạng thẻ"
                className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                  viewMode === 'cards' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Voucher Type Filter Bar */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mr-1">Phân loại mã:</span>
          <button
            type="button"
            onClick={() => setTypeFilter('all')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
              typeFilter === 'all'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
            }`}
          >
            Tất cả loại ({stats.total})
          </button>
          <button
            type="button"
            onClick={() => setTypeFilter('product')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors flex items-center gap-1.5 cursor-pointer ${
              typeFilter === 'product'
                ? 'bg-rose-600 text-white border-rose-600'
                : 'bg-rose-50/70 text-rose-700 border-rose-200 hover:bg-rose-100'
            }`}
          >
            <Tag className="w-3.5 h-3.5" /> Mã giảm giá sản phẩm ({stats.productCount})
          </button>
          <button
            type="button"
            onClick={() => setTypeFilter('shipping')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors flex items-center gap-1.5 cursor-pointer ${
              typeFilter === 'shipping'
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-emerald-50/70 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
            }`}
          >
            <Truck className="w-3.5 h-3.5" /> Ưu đãi phí vận chuyển ({stats.shippingCount})
          </button>
        </div>
      </div>

      {/* FORM MODAL - Clean, uncluttered, focused */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full my-8 overflow-hidden animate-fade-in">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {editingVoucherId ? 'Chỉnh Sửa Mã Ưu Đãi' : 'Tạo Mã Ưu Đãi Mới'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Điền các thông số giảm giá, thời gian và phạm vi áp dụng.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <form onSubmit={handleSubmitForm} noValidate className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
              {/* Section 1: Thông tin cơ bản */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider text-slate-400">
                  1. Phân loại & Thông tin cơ bản
                </h4>

                {/* Chọn loại voucher: Mã giảm giá (Sản phẩm) vs Ưu đãi phí vận chuyển */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, voucherType: 'product' })}
                    className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer flex items-start gap-2.5 ${
                      (formData.voucherType || 'product') === 'product'
                        ? 'border-rose-600 bg-rose-50/60 shadow-2xs'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      (formData.voucherType || 'product') === 'product'
                        ? 'bg-rose-600 text-white'
                        : 'bg-slate-100 text-slate-500'
                    }`}>
                      <Tag className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-900">Mã giảm giá (Sản phẩm)</p>
                      <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                        Giảm trực tiếp vào tiền hàng (khách dùng tối đa 1 mã/đơn).
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, voucherType: 'shipping' })}
                    className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer flex items-start gap-2.5 ${
                      formData.voucherType === 'shipping'
                        ? 'border-emerald-600 bg-emerald-50/60 shadow-2xs'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      formData.voucherType === 'shipping'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-500'
                    }`}>
                      <Truck className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-900">Ưu đãi phí vận chuyển (Phí ship)</p>
                      <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                        Chỉ trừ vào phí ship thực tế (tối đa bằng phí ship), dùng kèm mã giảm giá.
                      </p>
                    </div>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Tên chương trình ưu đãi <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="VD: Ưu Đãi Chào Bạn Mới"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium focus:bg-white focus:border-slate-900 outline-none"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-medium text-slate-700">
                        Mã code voucher <span className="text-rose-500">*</span>
                      </label>
                      <button
                        type="button"
                        onClick={handleGenerateRandomCode}
                        className="text-[11px] font-semibold text-rose-600 hover:underline"
                      >
                        Tạo mã nhanh
                      </button>
                    </div>
                    <input
                      type="text"
                      required
                      placeholder="VD: HANA15"
                      value={formData.code}
                      onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase().replace(/\s+/g, '') })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono font-bold uppercase text-slate-900 focus:bg-white focus:border-slate-900 outline-none"
                    />
                  </div>
                </div>

                {/* Đối tượng áp dụng mã ưu đãi (Thành viên mới, Hội viên Bạc/Vàng/Kim Cương, Sinh nhật, Tri ân...) */}
                <div className="p-4 bg-orange-50/50 rounded-2xl border border-orange-200/80 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs font-black text-gray-900 block">
                        🎯 Đối tượng áp dụng mã ưu đãi
                      </span>
                      <span className="text-[11px] text-gray-500 font-medium">
                        Tự động liên kết đặc quyền hiển thị trên trang cá nhân của thành viên và thiệp mừng online
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {[
                      { id: 'all', label: 'Tất cả thành viên', desc: 'Áp dụng cho toàn bộ khách hàng mua sắm' },
                      { id: 'new_member', label: 'Thành viên mới', desc: 'Dành cho khách hàng mới đăng ký tài khoản' },
                      { id: 'silver', label: 'Hội viên Bạc 🥈', desc: 'Đặc quyền tự động trang cá nhân hạng Bạc' },
                      { id: 'gold', label: 'Hội viên Vàng 🥇', desc: 'Đặc quyền tự động trang cá nhân hạng Vàng' },
                      { id: 'diamond', label: 'Hội viên Kim Cương 💎', desc: 'Đặc quyền tự động trang cá nhân hạng Kim Cương' },
                      { id: 'birthday', label: 'Mã Sinh Nhật 🎂', desc: 'Chỉ dành cho khách có ngày sinh (gắn vào thiệp sinh nhật)' },
                      { id: 'anniversary', label: 'Tri ân khách hàng 💖', desc: 'Khách gắn bó 1 năm, 2 năm,... (gắn vào thiệp tri ân)' },
                    ].map(aud => {
                      const isSelected = (formData.targetAudience || 'all') === aud.id;
                      return (
                        <div
                          key={aud.id}
                          onClick={() => setFormData({ ...formData, targetAudience: aud.id as any })}
                          className={`p-2.5 rounded-xl border-2 cursor-pointer transition-all ${
                            isSelected 
                              ? 'border-[#ee4d2d] bg-white shadow-xs text-gray-900' 
                              : 'border-gray-200 bg-white/60 hover:bg-white text-gray-600'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <input
                              type="radio"
                              name="targetAudienceRadio"
                              checked={isSelected}
                              onChange={() => setFormData({ ...formData, targetAudience: aud.id as any })}
                              className="accent-[#ee4d2d]"
                            />
                            <span className="font-bold text-xs">{aud.label}</span>
                          </div>
                          <p className="text-[10px] text-gray-500 mt-1 pl-5">{aud.desc}</p>
                        </div>
                      );
                    })}
                  </div>

                  {formData.targetAudience === 'anniversary' && (
                    <div className="p-3 bg-white rounded-xl border border-orange-200 flex items-center justify-between text-xs">
                      <span className="font-bold text-gray-700">Mốc kỷ niệm gắn bó của khách hàng:</span>
                      <select
                        value={formData.anniversaryYears || 1}
                        onChange={e => setFormData({ ...formData, anniversaryYears: Number(e.target.value) })}
                        className="px-3 py-1.5 bg-orange-50 border border-orange-300 rounded-lg font-bold text-xs outline-none text-[#ee4d2d]"
                      >
                        <option value={1}>Gắn bó 1 năm</option>
                        <option value={2}>Gắn bó 2 năm</option>
                        <option value={3}>Gắn bó 3 năm</option>
                        <option value={5}>Gắn bó 5 năm</option>
                      </select>
                    </div>
                  )}
                </div>

                {/* Thời gian */}
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-800">Thời gian áp dụng</span>
                    <label className="flex items-center gap-1.5 cursor-pointer text-xs text-slate-600 select-none">
                      <input
                        type="checkbox"
                        checked={formData.noExpiry}
                        onChange={(e) => setFormData({ ...formData, noExpiry: e.target.checked })}
                        className="w-3.5 h-3.5 accent-slate-900 rounded"
                      />
                      <span>Vô thời hạn (không hết hạn)</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-0.5">Bắt đầu từ</label>
                      <input
                        type="date"
                        value={formData.startDate}
                        onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-0.5">Kết thúc vào</label>
                      <input
                        type="date"
                        disabled={formData.noExpiry}
                        value={formData.expiryDate}
                        onChange={(e) => setFormData({ ...formData, expiryDate: e.target.value })}
                        className={`w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 outline-none ${
                          formData.noExpiry ? 'opacity-40 cursor-not-allowed bg-slate-100' : ''
                        }`}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 2: Thiết lập giảm giá */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider text-slate-400">
                  {formData.voucherType === 'shipping' ? '2. Cài đặt mức hỗ trợ phí vận chuyển' : '2. Cài đặt mức giảm giá sản phẩm'}
                </h4>

                {formData.voucherType === 'shipping' && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-900 leading-relaxed">
                    <strong>Lưu ý ưu đãi phí vận chuyển:</strong> Hệ thống luôn giới hạn mức giảm tối đa đúng bằng phí ship thực tế của đơn (ví dụ phí ship 10.000đ và mã giảm 15.000đ thì chỉ giảm 10.000đ về 0đ phí ship, không trừ lẹm sang tiền hàng).
                  </div>
                )}

                {/* Chọn loại giảm giá */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, discountType: 'percent' })}
                    className={`py-2 px-3 rounded-lg border text-left flex items-center justify-between transition-colors cursor-pointer ${
                      formData.discountType === 'percent'
                        ? 'border-slate-900 bg-slate-900 text-white font-semibold'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="text-xs">{formData.voucherType === 'shipping' ? 'Giảm % phí ship' : 'Theo phần trăm (%)'}</span>
                    <span className="text-xs font-mono">%</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, discountType: 'fixed' })}
                    className={`py-2 px-3 rounded-lg border text-left flex items-center justify-between transition-colors cursor-pointer ${
                      formData.discountType === 'fixed'
                        ? 'border-slate-900 bg-slate-900 text-white font-semibold'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="text-xs">{formData.voucherType === 'shipping' ? 'Hỗ trợ ship tối đa (VNĐ)' : 'Số tiền cố định (VNĐ)'}</span>
                    <span className="text-xs font-mono">đ</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {formData.discountType === 'percent' ? (
                    <>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          {formData.voucherType === 'shipping' ? 'Tỷ lệ giảm phí ship (%)' : 'Tỷ lệ giảm (%)'} <span className="text-rose-500">*</span>
                        </label>
                        <div className="relative">
                          <input
                            type="number"
                            min="1"
                            max="100"
                            required
                            placeholder="VD: 15"
                            value={formData.discountPercent || ''}
                            onChange={(e) => setFormData({ ...formData, discountPercent: Number(e.target.value) })}
                            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-900 focus:bg-white focus:border-slate-900 outline-none"
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-semibold">%</span>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Mức giảm tối đa (VNĐ)
                        </label>
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-3 text-xs text-slate-600">
                            <label className="flex items-center gap-1 cursor-pointer">
                              <input
                                type="radio"
                                name="maxDiscountOpt"
                                checked={formData.maxDiscountLimit === true}
                                onChange={() => setFormData({ ...formData, maxDiscountLimit: true })}
                                className="accent-slate-900"
                              />
                              <span>Có trần max</span>
                            </label>
                            <label className="flex items-center gap-1 cursor-pointer">
                              <input
                                type="radio"
                                name="maxDiscountOpt"
                                checked={formData.maxDiscountLimit === false}
                                onChange={() => setFormData({ ...formData, maxDiscountLimit: false })}
                                className="accent-slate-900"
                              />
                              <span>Không giới hạn</span>
                            </label>
                          </div>
                          {formData.maxDiscountLimit && (
                            <input
                              type="number"
                              min="1"
                              step="1"
                              placeholder="VD: 30000"
                              value={formData.maxDiscount || ''}
                              onChange={(e) => setFormData({ ...formData, maxDiscount: Number(e.target.value) })}
                              className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-900 focus:bg-white focus:border-slate-900 outline-none"
                            />
                          )}
                        </div>
                      </div>
                    </>
                  ) : (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {formData.voucherType === 'shipping' ? 'Mức hỗ trợ phí ship tối đa (VNĐ)' : 'Số tiền giảm (VNĐ)'} <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        required
                        placeholder={formData.voucherType === 'shipping' ? 'VD: 15000' : 'VD: 20000'}
                        value={formData.discount || ''}
                        onChange={(e) => setFormData({ ...formData, discount: Number(e.target.value) })}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-900 focus:bg-white focus:border-slate-900 outline-none"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Đơn tối thiểu áp dụng (VNĐ)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      placeholder="VD: 50000 (0 nếu không yêu cầu)"
                      value={formData.minOrder || ''}
                      onChange={(e) => setFormData({ ...formData, minOrder: Number(e.target.value) })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-900 focus:bg-white focus:border-slate-900 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Tổng số lượt sử dụng tối đa
                    </label>
                    <input
                      type="number"
                      min="1"
                      placeholder="VD: 100"
                      value={formData.maxUsage ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value;
                        setFormData({ ...formData, maxUsage: raw === '' ? ('' as any) : Number(raw) });
                      }}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-900 focus:bg-white focus:border-slate-900 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Số lượt sử dụng tối đa / tài khoản <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      required
                      placeholder="VD: 1"
                      value={formData.maxUsagePerCustomer ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value;
                        setFormData({
                          ...formData,
                          maxUsagePerCustomer: raw === '' ? ('' as any) : Number(raw),
                        });
                      }}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-900 focus:bg-white focus:border-slate-900 outline-none"
                    />
                    <p className="text-[11px] text-slate-400 mt-1">
                      Mỗi tài khoản khách hàng chỉ được dùng tối đa số lượt này.
                    </p>
                  </div>
                </div>
              </div>

              {/* Section 3: Phạm vi áp dụng */}
              <div className="space-y-4">
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider text-slate-400">
                  3. Phạm vi áp dụng
                </h4>

                {/* Danh mục */}
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-800">Giảm giá với các danh mục</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, applicableCategories: ['all'] })}
                        className={`text-[11px] font-medium px-2 py-0.5 rounded cursor-pointer ${
                          formData.applicableCategories?.includes('all')
                            ? 'bg-slate-900 text-white'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Tất cả danh mục
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 pt-1">
                    {shopCategories.map((cat: any) => {
                      const isChecked = 
                        formData.applicableCategories?.includes('all') || 
                        formData.applicableCategories?.includes(cat.id);

                      return (
                        <label
                          key={cat.id}
                          className="flex items-center gap-2 p-1.5 bg-white rounded-lg border border-slate-200 text-xs text-slate-700 cursor-pointer hover:border-slate-300"
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => handleToggleCategory(cat.id)}
                            className="w-3.5 h-3.5 accent-slate-900 rounded"
                          />
                          <span className="truncate">{cat.name}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Phương thức thanh toán */}
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-800">Giảm giá với các phương thức thanh toán</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, applicablePayments: ['all'] })}
                        className={`text-[11px] font-medium px-2 py-0.5 rounded cursor-pointer ${
                          formData.applicablePayments?.includes('all')
                            ? 'bg-slate-900 text-white'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Tất cả PTTT
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                    {AVAILABLE_PAYMENT_METHODS.map((pm) => {
                      const isChecked = 
                        formData.applicablePayments?.includes('all') || 
                        formData.applicablePayments?.includes(pm.id);

                      return (
                        <label
                          key={pm.id}
                          className="flex items-center gap-2 p-2 bg-white rounded-lg border border-slate-200 text-xs text-slate-700 cursor-pointer hover:border-slate-300"
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => handleTogglePayment(pm.id)}
                            className="w-3.5 h-3.5 accent-slate-900 rounded"
                          />
                          <span className="truncate">{pm.name}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? 'Đang lưu...' : 'Hoàn tất & Đăng khuyến mãi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MAIN VIEW: TABLE OR CARDS */}
      {filteredVouchers.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-800">Không tìm thấy mã ưu đãi nào</p>
          <p className="text-xs text-slate-500">
            Thử thay đổi bộ lọc tìm kiếm hoặc tạo chương trình ưu đãi mới.
          </p>
          {canCreate && (
            <button
              type="button"
              onClick={handleOpenAddForm}
              className="mt-3 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 transition-colors cursor-pointer inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> Tạo mã ngay
            </button>
          )}
        </div>
      ) : viewMode === 'table' ? (
        /* TABLE VIEW - Clean, clear, calm, perfectly organized */
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="py-3 px-4">Mã & Tên ưu đãi</th>
                  <th className="py-3 px-4">Loại & Mức giảm</th>
                  <th className="py-3 px-4">Đơn tối thiểu</th>
                  <th className="py-3 px-4">Phạm vi áp dụng</th>
                  <th className="py-3 px-4">Thời gian</th>
                  <th className="py-3 px-4">Lượt dùng</th>
                  <th className="py-3 px-4">Trạng thái</th>
                  <th className="py-3 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredVouchers.map((v) => {
                  const vCategory = getVoucherCategory(v);
                  const isShippingVoucher = vCategory === 'shipping';
                  const isExpired = isVoucherExpired(v);
                  const isInactive = v.status === 'inactive';
                  const isPercent = v.discountType === 'percent';
                  const maxStr = v.maxDiscountLimit && v.maxDiscount ? ` (Tối đa ${(v.maxDiscount).toLocaleString('vi-VN')}đ)` : '';
                  const discountLabel = isShippingVoucher
                    ? (isPercent ? `Giảm ${v.discountPercent}% phí ship${maxStr}` : `Hỗ trợ ship tối đa ${(v.discount || 0).toLocaleString('vi-VN')}đ`)
                    : (isPercent ? `Giảm ${v.discountPercent}%${maxStr}` : `Giảm ${(v.discount || 0).toLocaleString('vi-VN')}đ`);

                  return (
                    <tr key={v.id || v.code} className="hover:bg-slate-50/70 transition-colors">
                      {/* Mã & Tên */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded text-xs">
                            {v.code}
                          </span>
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                            isShippingVoucher
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}>
                            {isShippingVoucher ? <Truck className="w-3 h-3" /> : <Tag className="w-3 h-3" />}
                            {isShippingVoucher ? 'Ưu đãi phí ship' : 'Giảm giá SP'}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopyCode(v.code)}
                            title="Sao chép mã"
                            className="text-slate-400 hover:text-slate-700 p-0.5"
                          >
                            {copiedCode === v.code ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                        <p className="text-slate-600 text-xs font-medium mt-0.5 truncate max-w-xs">
                          {v.name || `Ưu đãi ${v.code}`}
                        </p>
                        {v.targetAudience && v.targetAudience !== 'all' && (
                          <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-100 text-[#ee4d2d]">
                            {v.targetAudience === 'silver' ? '🥈 Hội viên Bạc' :
                             v.targetAudience === 'gold' ? '🥇 Hội viên Vàng' :
                             v.targetAudience === 'diamond' ? '💎 Hội viên Kim Cương' :
                             v.targetAudience === 'birthday' ? '🎂 Sinh nhật' :
                             v.targetAudience === 'new_member' ? '✨ Thành viên mới' :
                             v.targetAudience === 'anniversary' ? `💖 Tri ân ${v.anniversaryYears || 1} năm` : v.targetAudience}
                          </span>
                        )}
                      </td>

                      {/* Mức giảm */}
                      <td className={`py-3.5 px-4 font-semibold whitespace-nowrap ${isShippingVoucher ? 'text-emerald-700' : 'text-rose-600'}`}>
                        {discountLabel}
                      </td>

                      {/* Đơn tối thiểu */}
                      <td className="py-3.5 px-4 text-slate-700 whitespace-nowrap font-medium">
                        {(v.minOrder || 0).toLocaleString('vi-VN')}đ
                      </td>

                      {/* Phạm vi */}
                      <td className="py-3.5 px-4 text-slate-600 space-y-0.5">
                        <div className="truncate max-w-[130px]" title={v.applicableCategories?.join(', ')}>
                          DM: <span className="font-medium text-slate-800">
                            {v.applicableCategories?.includes('all') || !v.applicableCategories?.length ? 'Tất cả' : `${v.applicableCategories.length} mục`}
                          </span>
                        </div>
                        <div className="truncate max-w-[130px]" title={v.applicablePayments?.join(', ')}>
                          PT: <span className="font-medium text-slate-800">
                            {v.applicablePayments?.includes('all') || !v.applicablePayments?.length ? 'Tất cả' : `${v.applicablePayments.length} PTTT`}
                          </span>
                        </div>
                      </td>

                      {/* Thời gian */}
                      <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                        {v.noExpiry || !v.expiryDate ? (
                          <span className="text-slate-500">Vô thời hạn</span>
                        ) : (
                          <span className="font-mono text-[11px]">{v.expiryDate}</span>
                        )}
                      </td>

                      {/* Lượt dùng */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div>
                          <span className="font-semibold text-slate-800">{v.usedCount || 0}</span>
                          <span className="text-slate-400">/{v.maxUsage || 100}</span>
                        </div>
                        <div className="text-[10px] text-slate-500 mt-0.5">
                          Tối đa {Math.max(1, Number(v.maxUsagePerCustomer) || 1)} lượt/TK
                        </div>
                      </td>

                      {/* Trạng thái - clean unboxed indicator */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {isExpired ? (
                          <span className="text-slate-400 font-medium flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-300" /> Đã hết hạn
                          </span>
                        ) : isInactive ? (
                          <span className="text-amber-600 font-medium flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" /> Tạm dừng
                          </span>
                        ) : (
                          <span className="text-emerald-600 font-medium flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Đang chạy
                          </span>
                        )}
                      </td>

                      {/* Thao tác */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        {canEdit || canDelete ? (
                          <div className="flex items-center justify-end gap-1.5">
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => onToggleVoucherStatus(v)}
                                className="text-[11px] font-medium px-2 py-1 rounded text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                              >
                                {v.status === 'inactive' ? 'Bật' : 'Dừng'}
                              </button>
                            )}
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => handleOpenEditForm(v)}
                                className="p-1.5 text-slate-400 hover:text-slate-800 rounded hover:bg-slate-100 transition-colors cursor-pointer"
                                title="Sửa"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => setDeleteConfirmVoucher({ id: v.id || '', code: v.code })}
                                className="p-1.5 text-slate-400 hover:text-rose-600 rounded hover:bg-rose-50 transition-colors cursor-pointer"
                                title="Xóa"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">Chỉ xem</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* CARDS VIEW - Clean, minimalist, elegant tickets without loud borders */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredVouchers.map((v) => {
            const vCategory = getVoucherCategory(v);
            const isShippingVoucher = vCategory === 'shipping';
            const isExpired = isVoucherExpired(v);
            const isInactive = v.status === 'inactive';
            const isPercent = v.discountType === 'percent';
            const maxStr = v.maxDiscountLimit && v.maxDiscount ? ` (Tối đa ${(v.maxDiscount).toLocaleString('vi-VN')}đ)` : '';
            const discountLabel = isShippingVoucher
              ? (isPercent ? `Giảm ${v.discountPercent}% phí ship${maxStr}` : `Hỗ trợ ship tối đa ${(v.discount || 0).toLocaleString('vi-VN')}đ`)
              : (isPercent ? `Giảm ${v.discountPercent}%${maxStr}` : `Giảm ${(v.discount || 0).toLocaleString('vi-VN')}đ`);

            return (
              <div
                key={v.id || v.code}
                className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs flex flex-col justify-between space-y-3 hover:border-slate-300 transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono font-bold text-xs bg-slate-100 text-slate-900 px-2 py-0.5 rounded">
                        {v.code}
                      </span>
                      <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        isShippingVoucher
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}>
                        {isShippingVoucher ? 'Phí ship' : 'Giảm giá SP'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyCode(v.code)}
                        className="text-slate-400 hover:text-slate-700 p-0.5"
                      >
                        {copiedCode === v.code ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>

                    {isExpired ? (
                      <span className="text-[11px] text-slate-400 font-medium shrink-0">Hết hạn</span>
                    ) : isInactive ? (
                      <span className="text-[11px] text-amber-600 font-medium shrink-0">Tạm dừng</span>
                    ) : (
                      <span className="text-[11px] text-emerald-600 font-medium shrink-0">Đang chạy</span>
                    )}
                  </div>

                  <div>
                    <h4 className="text-xs font-medium text-slate-600 truncate">{v.name}</h4>
                    <p className={`text-base font-bold mt-0.5 ${isShippingVoucher ? 'text-emerald-700' : 'text-slate-900'}`}>{discountLabel}</p>
                    {v.targetAudience && v.targetAudience !== 'all' && (
                      <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-100 text-[#ee4d2d]">
                        {v.targetAudience === 'silver' ? '🥈 Hội viên Bạc' :
                         v.targetAudience === 'gold' ? '🥇 Hội viên Vàng' :
                         v.targetAudience === 'diamond' ? '💎 Hội viên Kim Cương' :
                         v.targetAudience === 'birthday' ? '🎂 Sinh nhật' :
                         v.targetAudience === 'new_member' ? '✨ Thành viên mới' :
                         v.targetAudience === 'anniversary' ? `💖 Tri ân ${v.anniversaryYears || 1} năm` : v.targetAudience}
                      </span>
                    )}
                  </div>

                  <div className="text-xs text-slate-500 space-y-1 pt-1 border-t border-slate-100">
                    <div className="flex justify-between">
                      <span>Đơn tối thiểu:</span>
                      <span className="font-semibold text-slate-800">{(v.minOrder || 0).toLocaleString('vi-VN')}đ</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Thời hạn:</span>
                      <span>{v.noExpiry || !v.expiryDate ? 'Vô thời hạn' : v.expiryDate}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Lượt dùng:</span>
                      <span>{v.usedCount || 0}/{v.maxUsage || 100}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Giới hạn / tài khoản:</span>
                      <span className="font-semibold text-slate-800">
                        {Math.max(1, Number(v.maxUsagePerCustomer) || 1)} lượt/TK
                      </span>
                    </div>
                  </div>
                </div>

                {(canEdit || canDelete) && (
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    {canEdit ? (
                      <button
                        type="button"
                        onClick={() => onToggleVoucherStatus(v)}
                        className="text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                      >
                        {v.status === 'inactive' ? 'Bật lại' : 'Tạm dừng'}
                      </button>
                    ) : <span />}

                    <div className="flex items-center gap-1">
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => handleOpenEditForm(v)}
                          className="p-1.5 text-slate-400 hover:text-slate-800 rounded cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmVoucher({ id: v.id || '', code: v.code })}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {deleteConfirmVoucher && (
        <div className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full shadow-2xl p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <h3 className="text-base font-black text-slate-900">Xác nhận xóa mã ưu đãi</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Bạn có chắc chắn muốn xóa mã <span className="font-mono font-bold text-slate-900">{deleteConfirmVoucher.code}</span>?
            </p>
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmVoucher(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = deleteConfirmVoucher;
                  setDeleteConfirmVoucher(null);
                  onDeleteVoucher(target.id, target.code);
                }}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-md cursor-pointer"
              >
                Xóa mã
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
