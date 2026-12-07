import React, { useState, useEffect, useMemo } from 'react';
import { 
  Users, Shield, Plus, ArrowLeft, X, Edit3, Trash2, 
  Eye, EyeOff, Lock, Unlock, Smartphone, Check, AlertTriangle, 
  Layers, UserCheck, CheckCircle2, ChevronRight, ChevronDown, Filter, Search,
  ShoppingBag, Truck, Package, Zap, HeartHandshake, CreditCard, Settings, KeyRound,
  Mail, Phone, UserPlus, Clock, RefreshCw, Copy, CheckSquare, XCircle, Send, ShieldAlert
} from 'lucide-react';
import { isPlainObject, safeGetJsonArray, safeSetItem } from '../../utils/storage';
import { getStaffCode } from '../../utils/helpers';
import type { StaffPasswordResetRequest } from '../../types/sellerPasswordReset';

export interface AdminPermissionAction {
  view: boolean;
  create: boolean;
  edit: boolean;
  delete: boolean;
}

export interface RoleSubModuleItem {
  id: string;
  label: string;
  desc: string;
}

export interface RoleModuleItem {
  id: string;
  label: string;
  tag: string;
  desc: string;
  iconName?: string;
  children?: RoleSubModuleItem[];
}

// Các phân hệ thực tế đúng chuẩn 100% menu Kênh người bán (tách riêng Quản lý Khách hàng & CSKH, có đầy đủ mục con)
const ADMIN_MODULES: RoleModuleItem[] = [
  {
    id: 'shipping',
    label: 'Vận chuyển:',
    tag: 'Vận chuyển',
    desc: 'Quản lý hành trình giao hàng, bàn giao ĐVVC và cài đặt vận chuyển',
    children: [
      { id: 'shipping_manage', label: 'Quản lý vận chuyển', desc: 'Theo dõi đơn vị vận chuyển, bàn giao và trạng thái giao hàng' },
      { id: 'shipping_settings', label: 'Cài đặt vận chuyển', desc: 'Cấu hình đơn vị vận chuyển, phí ship và ngưỡng miễn phí vận chuyển' }
    ]
  },
  {
    id: 'orders',
    label: 'Quản lý Đơn hàng:',
    tag: 'Đơn hàng',
    desc: 'Đơn hàng, Giao hàng loạt (Mass Ship), Trả hàng / Hoàn tiền / Đơn hủy',
    children: [
      { id: 'orders_all', label: 'Tất cả đơn hàng', desc: 'Xem danh sách, xác nhận và cập nhật trạng thái đơn hàng' },
      { id: 'mass_ship', label: 'Giao hàng loạt', desc: 'Xử lý chuẩn bị hàng và in phiếu giao hàng hàng loạt' },
      { id: 'orders_returns', label: 'Trả hàng / Hoàn tiền / Đơn hủy', desc: 'Duyệt hoàn tiền, xử lý yêu cầu trả hàng và quản lý đơn hủy' }
    ]
  },
  {
    id: 'products',
    label: 'Quản lý Sản phẩm:',
    tag: 'Sản phẩm',
    desc: 'Tất cả sản phẩm, Quản lý tồn kho và Danh mục sản phẩm',
    children: [
      { id: 'products_list', label: 'Tất cả sản phẩm', desc: 'Thêm, sửa, xóa sản phẩm, cập nhật giá bán và hình ảnh' },
      { id: 'inventory', label: 'Quản lý tồn kho', desc: 'Theo dõi tồn kho SKU, giá nhập và cảnh báo hết hàng' },
      { id: 'categories', label: 'Danh mục sản phẩm', desc: 'Thêm, sửa, xóa và khóa/mở các nhóm danh mục ngành hàng' }
    ]
  },
  {
    id: 'marketing',
    label: 'Ưu đãi & Flash Sale:',
    tag: 'Ưu đãi & Flash Sale',
    desc: 'Mã voucher khuyến mãi và chương trình Flash Sale toàn shop',
    children: [
      { id: 'promotions', label: 'Ưu đãi & Khuyến mãi', desc: 'Tạo, chỉnh sửa và quản lý mã voucher giảm giá' },
      { id: 'flash_sale', label: 'Flash Sale ⚡', desc: 'Thiết lập khung giờ và danh sách sản phẩm Flash Sale' }
    ]
  },
  {
    id: 'customer_mgmt',
    label: 'Quản lý Khách hàng:',
    tag: 'Quản lý Khách hàng',
    desc: 'Tài khoản khách hàng, hạng thành viên, điểm tích xu và nghi vấn gian lận / boom hàng',
    children: [
      { id: 'customer_mgmt_accounts', label: 'Tài khoản khách hàng', desc: 'Theo dõi phiên đăng nhập gần nhất và quản lý xóa tài khoản khách hàng' },
      { id: 'customer_mgmt_tiers', label: 'Hạng thành viên khách hàng', desc: 'Xem hạng thành viên VIP, chi tiêu tích lũy và tặng voucher' },
      { id: 'customer_mgmt_coins', label: 'Quản lý điểm tích xu', desc: 'Thiết lập quy tắc tích xu, điểm danh và quỹ xu khách hàng' },
      { id: 'customer_mgmt_fraud', label: 'Nghi vấn gian lận & Boom hàng', desc: 'Theo dõi mức cảnh báo, danh sách đen và xử lý boom hàng' }
    ]
  },
  {
    id: 'customer_service',
    label: 'Chăm sóc Khách hàng (CSKH):',
    tag: 'CSKH',
    desc: 'Trả lời đánh giá của khách và quản lý thiệp mừng online',
    children: [
      { id: 'customer_service_reviews', label: 'Trả lời đánh giá của khách', desc: 'Xem đánh giá sản phẩm và gửi phản hồi tới khách hàng' },
      { id: 'customer_service_cards', label: 'Quản lý thiệp mừng online', desc: 'Tạo và gửi thiệp cảm ơn / chúc mừng tới khách hàng' }
    ]
  },
  {
    id: 'finance',
    label: 'Tài chính:',
    tag: 'Tài chính',
    desc: 'Báo cáo doanh thu và thiết lập tài khoản thanh toán',
    children: [
      { id: 'stats', label: 'Doanh thu', desc: 'Xem biểu đồ doanh thu, lợi nhuận và lịch sử thao tác' },
      { id: 'finance_payments', label: 'Thiết lập thanh toán', desc: 'Cấu hình tài khoản ngân hàng, QR code và phương thức thanh toán' }
    ]
  },
  {
    id: 'staff',
    label: 'Phân quyền nhân viên:',
    tag: 'Phân quyền nhân viên',
    desc: 'Quản lý nhóm vai trò, tài khoản nhân viên và cấu hình phân quyền'
  },
  {
    id: 'shop',
    label: 'Thiết lập Cửa hàng:',
    tag: 'Thiết lập',
    desc: 'Thông tin cửa hàng và cài đặt giao diện hiển thị',
    children: [
      { id: 'settings_info', label: 'Thông tin cửa hàng', desc: 'Cập nhật địa chỉ, hotline, email hỗ trợ, mạng xã hội & chính sách' },
      { id: 'settings_appearance', label: 'Cài đặt giao diện', desc: 'Logo cửa hàng, banner đăng nhập, slogan và linh vật mascot' }
    ]
  }
];

export interface CustomRoleGroup {
  id: string;
  name: string;
  description?: string;
  permissions: Record<string, AdminPermissionAction>;
  createdAt: string;
  isLocked?: boolean;
}

export type StaffRoleType = string;

// Helper kiểm tra tài khoản Admin gốc (không thể bị xóa)
const isStaffRootAdmin = (st: any): boolean => {
  if (!st) return false;
  if (st.isRootAdmin === true || st.isRoot === true) return true;
  if (st.id === 'root' || st.id === 'admin') return true;
  const email = (st.email || '').toLowerCase().trim();
  if (
    email === 'dinhthinguyetnga.11a6hd@gmail.com' ||
    email === 'admin@cute-shop.vn' ||
    email === 'owner@shopsinhvien.vn' ||
    email === 'admin@shopsinhvien.vn'
  ) {
    return true;
  }
  if (st.role === 'admin' && !st.staffRole && !st.roleGroupId) {
    return true;
  }
  return false;
};

const EMPTY_ACTION: AdminPermissionAction = { view: false, edit: false, delete: false, create: false };

const hasAnyAction = (perm?: Partial<AdminPermissionAction> | null): boolean =>
  Boolean(perm && (perm.view || perm.edit || perm.delete || perm.create));

const createEmptyPermissions = (): Record<string, AdminPermissionAction> => {
  const result: Record<string, AdminPermissionAction> = {};
  ADMIN_MODULES.forEach(mod => {
    result[mod.id] = { ...EMPTY_ACTION };
    if (mod.children) {
      mod.children.forEach(child => {
        result[child.id] = { ...EMPTY_ACTION };
      });
    }
  });
  return result;
};

const cloneAction = (perm?: Partial<AdminPermissionAction> | null, forceViewIfAny = false): AdminPermissionAction => {
  const edit = Boolean(perm?.edit);
  const del = Boolean(perm?.delete);
  const create = Boolean(perm?.create);
  const view = Boolean(perm?.view) || (forceViewIfAny && (edit || del || create));
  return { view, edit, delete: del, create };
};

// Chuẩn hóa & tương thích ngược từ dữ liệu nhóm quyền cũ (flat / gộp crm) sang cấu trúc phân hệ + mục con mới
const hydrateGroupPermissions = (
  rawPermissions?: Record<string, AdminPermissionAction> | null
): Record<string, AdminPermissionAction> => {
  const merged = createEmptyPermissions();
  if (!rawPermissions || typeof rawPermissions !== 'object') return merged;

  const hasOwn = (k: string) => Object.prototype.hasOwnProperty.call(rawPermissions, k);

  ADMIN_MODULES.forEach(mod => {
    if (!mod.children || mod.children.length === 0) {
      merged[mod.id] = cloneAction(rawPermissions[mod.id], true);
      return;
    }

    if (mod.id === 'products') {
      const hasNewProductChildren = hasOwn('products_list') || hasOwn('categories');
      if (hasNewProductChildren) {
        let anyChildActive = false;
        mod.children.forEach(child => {
          merged[child.id] = cloneAction(rawPermissions[child.id], true);
          if (hasAnyAction(merged[child.id])) anyChildActive = true;
        });
        merged[mod.id] = {
          view: Boolean(rawPermissions.products?.view || anyChildActive),
          edit: false,
          delete: false,
          create: false
        };
      } else {
        const legacyProd = rawPermissions.products;
        const legacyInv = rawPermissions.inventory;
        merged.products_list = cloneAction(legacyProd, true);
        merged.categories = cloneAction(legacyProd, true);
        merged.inventory = cloneAction(legacyInv, true);
        merged.products = {
          view: hasAnyAction(merged.products_list) || hasAnyAction(merged.inventory) || hasAnyAction(merged.categories),
          edit: false,
          delete: false,
          create: false
        };
      }
      return;
    }

    if (mod.id === 'customer_mgmt' || mod.id === 'customer_service') {
      const hasNewCrm = hasOwn(mod.id) || mod.children.some(c => hasOwn(c.id));
      if (hasNewCrm) {
        let anyChildActive = false;
        mod.children.forEach(child => {
          merged[child.id] = cloneAction(rawPermissions[child.id], true);
          if (hasAnyAction(merged[child.id])) anyChildActive = true;
        });
        merged[mod.id] = {
          view: Boolean(rawPermissions[mod.id]?.view || anyChildActive),
          edit: false,
          delete: false,
          create: false
        };
      } else {
        const legacyCrm = rawPermissions.crm || rawPermissions.customers;
        const activeLegacy = hasAnyAction(legacyCrm);
        merged[mod.id] = { view: activeLegacy, edit: false, delete: false, create: false };
        mod.children.forEach(child => {
          merged[child.id] = cloneAction(legacyCrm, true);
        });
      }
      return;
    }

    const hasExplicitChildren = mod.children.some(c => hasOwn(c.id));
    if (hasExplicitChildren) {
      let anyChildActive = false;
      mod.children.forEach(child => {
        merged[child.id] = cloneAction(rawPermissions[child.id], true);
        if (hasAnyAction(merged[child.id])) anyChildActive = true;
      });
      merged[mod.id] = {
        view: Boolean(rawPermissions[mod.id]?.view || anyChildActive),
        edit: false,
        delete: false,
        create: false
      };
    } else {
      const legacySource =
        mod.id === 'finance'
          ? (rawPermissions.finance || rawPermissions.reports)
          : rawPermissions[mod.id];
      const activeLegacy = hasAnyAction(legacySource);
      merged[mod.id] = { view: activeLegacy, edit: false, delete: false, create: false };
      mod.children.forEach(child => {
        merged[child.id] = cloneAction(legacySource, true);
      });
    }
  });

  return merged;
};

// Nhóm mẫu ban đầu tương ứng tính năng thực tế (đầy đủ phân hệ & mục con)
const INITIAL_ROLE_GROUPS: CustomRoleGroup[] = [
  {
    id: 'role_order_mgmt',
    name: 'Quản trị đơn hàng',
    description: 'Chuyên trách xử lý đơn hàng, chuẩn bị giao hàng loạt và theo dõi vận chuyển',
    permissions: hydrateGroupPermissions({
      shipping: { view: true, edit: false, delete: false, create: false },
      shipping_manage: { view: true, edit: true, delete: false, create: false },
      shipping_settings: { view: false, edit: false, delete: false, create: false },
      orders: { view: true, edit: false, delete: false, create: false },
      orders_all: { view: true, edit: true, delete: false, create: true },
      mass_ship: { view: true, edit: true, delete: false, create: true },
      orders_returns: { view: true, edit: true, delete: false, create: false },
      products: { view: true, edit: false, delete: false, create: false },
      products_list: { view: true, edit: false, delete: false, create: false },
      inventory: { view: true, edit: false, delete: false, create: false },
      categories: { view: false, edit: false, delete: false, create: false },
      staff: { view: false, edit: false, delete: false, create: false },
    }),
    createdAt: new Date().toISOString()
  },
  {
    id: 'role_sales_marketing',
    name: 'Bán hàng & Chăm sóc khách',
    description: 'Tư vấn khách hàng VIP, trả lời đánh giá sản phẩm và tạo mã voucher khuyến mãi',
    permissions: hydrateGroupPermissions({
      orders: { view: true, edit: false, delete: false, create: false },
      orders_all: { view: true, edit: true, delete: false, create: false },
      mass_ship: { view: false, edit: false, delete: false, create: false },
      orders_returns: { view: false, edit: false, delete: false, create: false },
      products: { view: true, edit: false, delete: false, create: false },
      products_list: { view: true, edit: true, delete: false, create: false },
      inventory: { view: false, edit: false, delete: false, create: false },
      categories: { view: false, edit: false, delete: false, create: false },
      marketing: { view: true, edit: false, delete: false, create: false },
      promotions: { view: true, edit: true, delete: false, create: true },
      flash_sale: { view: true, edit: true, delete: false, create: true },
      customer_mgmt: { view: true, edit: false, delete: false, create: false },
      customer_mgmt_accounts: { view: false, edit: false, delete: false, create: false },
      customer_mgmt_tiers: { view: true, edit: true, delete: false, create: true },
      customer_mgmt_coins: { view: false, edit: false, delete: false, create: false },
      customer_mgmt_fraud: { view: false, edit: false, delete: false, create: false },
      customer_service: { view: true, edit: false, delete: false, create: false },
      customer_service_reviews: { view: true, edit: true, delete: false, create: true },
      customer_service_cards: { view: true, edit: true, delete: false, create: true },
      staff: { view: false, edit: false, delete: false, create: false },
    }),
    createdAt: new Date().toISOString()
  }
];

interface ShopeeStaffPermissionManagerProps {
  staffList: any[];
  currentUser: any;
  activeSubTab?: 'management' | 'permissions';
  onSubTabChange?: (tab: 'staff_management' | 'staff_permissions') => void;
  initialRoleGroups?: CustomRoleGroup[];
  onSyncRoleGroups?: (
    groups: CustomRoleGroup[],
    opts?: { updatedGroup?: CustomRoleGroup; deletedGroup?: CustomRoleGroup }
  ) => Promise<void> | void;
  onSaveStaffPermissions: (staffId: string, role: StaffRoleType, overrides: Record<string, AdminPermissionAction>) => Promise<void>;
  onAddNewStaff: (data: { 
    email?: string; 
    phone?: string; 
    name: string;
    firstName?: string;
    lastName?: string;
    registeredBy?: 'phone' | 'gmail';
    roleGroupId?: string;
    password?: string; 
    role: StaffRoleType; 
    permissionsOverrides?: Record<string, AdminPermissionAction> 
  }) => Promise<{ staffCode?: string } | void>;
  onRevokeStaff: (staff: any) => Promise<void>;
  onToggleLockStaff?: (staff: any, isLocked: boolean) => Promise<void>;
  showAlert: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  isAdminReviewer?: boolean;
  passwordResetRequests?: StaffPasswordResetRequest[];
  onApprovePasswordReset?: (req: StaffPasswordResetRequest, matchedStaff: any) => Promise<void>;
  onRejectPasswordReset?: (req: StaffPasswordResetRequest, reason: string) => Promise<void>;
}

export const ShopeeStaffPermissionManager: React.FC<ShopeeStaffPermissionManagerProps> = ({
  staffList,
  currentUser,
  activeSubTab = 'management',
  onSubTabChange,
  initialRoleGroups,
  onSyncRoleGroups,
  onSaveStaffPermissions,
  onAddNewStaff,
  onRevokeStaff,
  onToggleLockStaff,
  showAlert,
  canCreate = true,
  canEdit = true,
  canDelete = true,
  isAdminReviewer = false,
  passwordResetRequests = [],
  onApprovePasswordReset,
  onRejectPasswordReset
}) => {
  // Trạng thái màn hình: 'roles_table' (Tổng quan gộp chung), 'create_role' (Tạo/Sửa nhóm), 'add_staff' (Thêm nhân viên)
  const [permScreen, setPermScreen] = useState<'roles_table' | 'create_role' | 'add_staff'>('roles_table');

  // Modal báo lỗi chuẩn Ảnh 2: "Vui lòng tạo nhóm nhân viên trước khi thêm 1 nhân viên"
  const [showNoRoleModal, setShowNoRoleModal] = useState(false);

  // Danh sách các nhóm quyền do Admin tạo (đồng bộ Firestore + localStorage)
  const [customRoleGroups, setCustomRoleGroups] = useState<CustomRoleGroup[]>(() => {
    if (Array.isArray(initialRoleGroups) && initialRoleGroups.length > 0) {
      return initialRoleGroups;
    }
    const parsed = safeGetJsonArray<CustomRoleGroup>(
      'shop_custom_role_groups_v4',
      [],
      (item): item is CustomRoleGroup => isPlainObject(item) && typeof item.id === 'string' && typeof item.name === 'string'
    );
    return parsed.length > 0 ? parsed : INITIAL_ROLE_GROUPS;
  });

  useEffect(() => {
    if (Array.isArray(initialRoleGroups) && initialRoleGroups.length > 0) {
      setCustomRoleGroups(initialRoleGroups);
    }
  }, [initialRoleGroups]);

  // Lưu tự động vào storage
  useEffect(() => {
    try {
      safeSetItem('shop_custom_role_groups_v4', JSON.stringify(customRoleGroups));
    } catch {
      /* ignore */
    }
  }, [customRoleGroups]);

  const persistRoleGroups = (
    nextGroups: CustomRoleGroup[],
    opts?: { updatedGroup?: CustomRoleGroup; deletedGroup?: CustomRoleGroup }
  ) => {
    setCustomRoleGroups(nextGroups);
    try {
      safeSetItem('shop_custom_role_groups_v4', JSON.stringify(nextGroups));
    } catch {
      /* ignore */
    }
    if (onSyncRoleGroups) {
      void onSyncRoleGroups(nextGroups, opts);
    }
  };

  // Bộ lọc tìm kiếm trong màn hình "Quản lý nhân viên"
  const [staffSearchQuery, setStaffSearchQuery] = useState<string>('');

  // Form State: Tạo / Sửa nhóm quyền (Ảnh 3)
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [roleGroupName, setRoleGroupName] = useState('');
  const [roleGroupDesc, setRoleGroupDesc] = useState('');
  const [groupPermissions, setGroupPermissions] = useState<Record<string, AdminPermissionAction>>(createEmptyPermissions);

  // Form State: Thêm nhân viên mới (3 bước giống đăng ký tài khoản: Chọn SĐT/Gmail -> OTP -> Họ Tên, Mật khẩu & Nhóm vai trò)
  const [staffRegMethod, setStaffRegMethod] = useState<'phone' | 'gmail'>('phone');
  const [staffRegStep, setStaffRegStep] = useState<'method_input' | 'verify_otp' | 'details'>('method_input');
  const [staffPhone, setStaffPhone] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffLastName, setStaffLastName] = useState('');
  const [staffFirstName, setStaffFirstName] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffConfirmPassword, setStaffConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [selectedRoleGroupName, setSelectedRoleGroupName] = useState('');
  const [staffOtpInput, setStaffOtpInput] = useState('');
  const [staffOtpCountdown, setStaffOtpCountdown] = useState(300);
  const [staffOtpResendCountdown, setStaffOtpResendCountdown] = useState(0);
  const [staffOtpCopied, setStaffOtpCopied] = useState(false);
  const [staffOtpSimulator, setStaffOtpSimulator] = useState<{
    show: boolean;
    method: 'phone' | 'gmail';
    target: string;
    code: string;
    message: string;
    title: string;
  } | null>(null);
  const [staffRegError, setStaffRegError] = useState('');
  const [isSendingStaffOtp, setIsSendingStaffOtp] = useState(false);
  const [isVerifyingStaffOtp, setIsVerifyingStaffOtp] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Đếm ngược OTP 5 phút & 60s gửi lại cho form thêm nhân viên
  useEffect(() => {
    if (permScreen !== 'add_staff' || staffRegStep !== 'verify_otp') return;
    const timer = setInterval(() => {
      setStaffOtpCountdown(prev => (prev > 0 ? prev - 1 : 0));
      setStaffOtpResendCountdown(prev => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [permScreen, staffRegStep]);

  // Khởi tạo nhóm quyền mặc định khi mở form thêm nhân viên
  useEffect(() => {
    if (customRoleGroups.length > 0 && (!selectedRoleGroupName || !customRoleGroups.some(g => g.name === selectedRoleGroupName))) {
      setSelectedRoleGroupName(customRoleGroups[0].name);
    }
  }, [customRoleGroups, selectedRoleGroupName]);

  const normalizeVnPhoneClient = (raw: string) => {
    let digits = raw.trim().replace(/\D/g, '');
    if (digits.startsWith('84') && digits.length >= 11) {
      digits = '0' + digits.slice(2);
    }
    return digits;
  };

  const resetStaffRegForm = (defaultGroupName?: string) => {
    setStaffRegMethod('phone');
    setStaffRegStep('method_input');
    setStaffPhone('');
    setStaffEmail('');
    setStaffLastName('');
    setStaffFirstName('');
    setStaffPassword('');
    setStaffConfirmPassword('');
    setShowPassword(false);
    setShowConfirmPassword(false);
    setStaffOtpInput('');
    setStaffOtpCountdown(300);
    setStaffOtpResendCountdown(0);
    setStaffOtpCopied(false);
    setStaffOtpSimulator(null);
    setStaffRegError('');
    setSelectedRoleGroupName(defaultGroupName || customRoleGroups[0]?.name || '');
  };

  // Bấm "Thêm nhân viên mới" từ trang Phân quyền nhân viên
  const handleStartAddStaff = (defaultGroupName?: string) => {
    if (!canCreate) {
      showAlert('Bạn chỉ có quyền xem, không có quyền thêm nhân viên mới!', 'error');
      return;
    }
    if (customRoleGroups.length === 0) {
      setShowNoRoleModal(true);
      return;
    }
    resetStaffRegForm(defaultGroupName);
    setPermScreen('add_staff');
  };

  // Bấm "Tạo nhóm nhân viên" (chỉ có ở Phân quyền nhân viên)
  const handleStartCreateRole = () => {
    if (!canCreate) {
      showAlert('Bạn chỉ có quyền xem, không có quyền tạo nhóm nhân viên!', 'error');
      return;
    }
    setEditingGroupId(null);
    setRoleGroupName('');
    setRoleGroupDesc('');
    setGroupPermissions(createEmptyPermissions());
    setPermScreen('create_role');
  };

  // Bấm "Sửa" một nhóm quyền (chỉ có ở Phân quyền nhân viên)
  const handleStartEditRole = (group: CustomRoleGroup) => {
    if (!canEdit) {
      showAlert('Bạn chỉ có quyền xem, không có quyền sửa quyền nhóm!', 'error');
      return;
    }
    setEditingGroupId(group.id);
    setRoleGroupName(group.name);
    setRoleGroupDesc(group.description || '');
    setGroupPermissions(hydrateGroupPermissions(group.permissions));
    setPermScreen('create_role');
  };

  // State Hộp thoại xác nhận thao tác (Xóa / Khóa / Mở khóa)
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    actionType: 'delete_role' | 'lock_role' | 'unlock_role' | 'delete_staff' | 'lock_staff' | 'unlock_staff';
    confirmText: string;
    confirmButtonClass: string;
    onConfirm: () => void | Promise<void>;
  }>({
    isOpen: false,
    title: '',
    message: '',
    actionType: 'delete_role',
    confirmText: 'Xác nhận',
    confirmButtonClass: 'bg-red-600 hover:bg-red-700 text-white',
    onConfirm: () => {}
  });

  // State kiểm tra & xử lý yêu cầu quên mật khẩu của nhân viên (dành cho Admin)
  const [showResetHistory, setShowResetHistory] = useState(false);
  const [processingResetId, setProcessingResetId] = useState<string | null>(null);
  const [rejectingResetReq, setRejectingResetReq] = useState<StaffPasswordResetRequest | null>(null);
  const [rejectReasonInput, setRejectReasonInput] = useState("Phát hiện dấu hiệu giả mạo danh tính / Không xác minh được nhân viên");
  const [approvingConfirmReq, setApprovingConfirmReq] = useState<{ req: StaffPasswordResetRequest; staff: any; targetLabel: string } | null>(null);

  const normalizePhoneForMatch = (raw: string) => {
    let digits = String(raw || "").replace(/\D/g, "");
    if (digits.startsWith("84") && digits.length >= 11) {
      digits = "0" + digits.slice(2);
    }
    return digits;
  };

  const findMatchingStaffForReset = (req: StaffPasswordResetRequest) => {
    const rawIdent = String(req.identifierEntered || "").trim();
    const lowerEmail = rawIdent.includes("@") ? rawIdent.toLowerCase() : "";
    const cleanPhone = !rawIdent.includes("@") ? normalizePhoneForMatch(rawIdent) : "";

    return (
      staffList.find((s) => {
        if (isStaffRootAdmin(s)) return false;
        const uid = String(s.uid || s.id || "");
        if (req.staffUid && uid === String(req.staffUid)) return true;
        if (lowerEmail && String(s.email || "").toLowerCase().trim() === lowerEmail) return true;
        if (cleanPhone && normalizePhoneForMatch(s.phone || "") === cleanPhone) return true;
        return false;
      }) || null
    );
  };

  const resolveStaffDeliveryLabel = (staff: any): string => {
    if (!staff) return "";
    const email = String(staff.email || "").trim().toLowerCase();
    const isRealEmail = Boolean(email && !email.includes("@staff.shopsinhvien.vn"));
    const phone = normalizePhoneForMatch(staff.phone || "");
    if (staff.registeredBy === "phone" || !isRealEmail) {
      return phone ? `SĐT (Giả lập): ${phone}` : (isRealEmail ? `Gmail: ${email}` : "");
    }
    return `Gmail: ${email}`;
  };

  const sortedResetRequests = useMemo(() => {
    return [...passwordResetRequests].sort((a, b) => {
      const aPending = a.status === "pending" ? 0 : 1;
      const bPending = b.status === "pending" ? 0 : 1;
      if (aPending !== bPending) return aPending - bPending;
      return String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
    });
  }, [passwordResetRequests]);

  const pendingResetRequests = useMemo(
    () => sortedResetRequests.filter((r) => r.status === "pending"),
    [sortedResetRequests]
  );

  const visibleResetRequests = useMemo(
    () => (showResetHistory ? sortedResetRequests : pendingResetRequests),
    [showResetHistory, sortedResetRequests, pendingResetRequests]
  );

  // Yêu cầu xóa nhóm quyền (Hiện popup xác nhận)
  const requestDeleteRole = (group: CustomRoleGroup) => {
    if (!canDelete) {
      showAlert('Bạn không có quyền xóa nhóm quyền!', 'error');
      return;
    }
    const isAssigned = staffList.some(s => s.staffRole === group.name || s.roleGroupId === group.id);
    setConfirmModal({
      isOpen: true,
      title: 'Xác nhận xóa nhóm quyền',
      message: `Bạn có chắc chắn muốn xóa nhóm quyền "${group.name}"?${
        isAssigned ? ' Nhóm hiện đang có nhân viên trực thuộc. Các nhân viên này sẽ cần được phân vào nhóm mới.' : ''
      }`,
      actionType: 'delete_role',
      confirmText: 'Xóa nhóm',
      confirmButtonClass: 'bg-red-600 hover:bg-red-700 text-white',
      onConfirm: () => {
        const nextGroups = customRoleGroups.filter(g => g.id !== group.id);
        persistRoleGroups(nextGroups, { deletedGroup: group });
        showAlert(`Đã xóa nhóm quyền "${group.name}".`, 'info');
      }
    });
  };

  // Yêu cầu khóa / mở khóa nhóm quyền (Hiện popup xác nhận)
  const requestToggleLockRole = (group: CustomRoleGroup) => {
    if (!canEdit) {
      showAlert('Bạn không có quyền khóa hoặc mở khóa nhóm quyền!', 'error');
      return;
    }
    if (group.isLocked) {
      setConfirmModal({
        isOpen: true,
        title: 'Xác nhận mở khóa nhóm quyền',
        message: `Bạn có chắc chắn muốn mở khóa nhóm quyền "${group.name}"? Các nhân viên thuộc nhóm này sẽ được khôi phục quyền truy cập vào hệ thống.`,
        actionType: 'unlock_role',
        confirmText: 'Mở khóa nhóm',
        confirmButtonClass: 'bg-emerald-600 hover:bg-emerald-700 text-white',
        onConfirm: () => {
          const updated = { ...group, isLocked: false };
          const nextGroups = customRoleGroups.map(g => g.id === group.id ? updated : g);
          persistRoleGroups(nextGroups, { updatedGroup: updated });
          showAlert(`Đã mở khóa nhóm quyền "${group.name}" thành công! ✨`, 'success');
        }
      });
    } else {
      setConfirmModal({
        isOpen: true,
        title: 'Xác nhận khóa nhóm quyền',
        message: `Bạn có chắc chắn muốn khóa nhóm quyền "${group.name}"? Tất cả nhân viên trong nhóm sẽ bị tạm ngưng toàn bộ quyền truy cập vào các chức năng quản trị.`,
        actionType: 'lock_role',
        confirmText: 'Khóa nhóm',
        confirmButtonClass: 'bg-amber-600 hover:bg-amber-700 text-white',
        onConfirm: () => {
          const updated = { ...group, isLocked: true };
          const nextGroups = customRoleGroups.map(g => g.id === group.id ? updated : g);
          persistRoleGroups(nextGroups, { updatedGroup: updated });
          showAlert(`Đã khóa nhóm quyền "${group.name}".`, 'warning');
        }
      });
    }
  };

  // Toggle công tắc phân quyền cho phân hệ cha (có mục con / không có mục con) và từng mục con
  const handleToggleParentVisibility = (module: RoleModuleItem) => {
    setGroupPermissions(prev => {
      const next = { ...prev };
      const currentParent = next[module.id] || { ...EMPTY_ACTION };
      const nextView = !currentParent.view;
      next[module.id] = { view: nextView, edit: false, delete: false, create: false };
      if (!nextView && module.children) {
        module.children.forEach(child => {
          next[child.id] = { ...EMPTY_ACTION };
        });
      }
      return next;
    });
  };

  const handleTogglePermission = (
    targetId: string,
    action: keyof AdminPermissionAction,
    parentModuleId?: string
  ) => {
    setGroupPermissions(prev => {
      const next = { ...prev };
      const current = next[targetId] || { ...EMPTY_ACTION };
      const nextValue = !current[action];

      if (action === 'view') {
        next[targetId] = nextValue
          ? { ...current, view: true }
          : { ...EMPTY_ACTION };
      } else {
        next[targetId] = {
          ...current,
          [action]: nextValue,
          view: nextValue ? true : current.view
        };
      }

      if (parentModuleId && hasAnyAction(next[targetId])) {
        next[parentModuleId] = {
          ...(next[parentModuleId] || { ...EMPTY_ACTION }),
          view: true
        };
      }

      return next;
    });
  };

  const handleToggleAllSubModules = (module: RoleModuleItem) => {
    if (!module.children || module.children.length === 0) return;
    setGroupPermissions(prev => {
      const next = { ...prev };
      const allChildrenViewed = module.children!.every(c => next[c.id]?.view);
      next[module.id] = { view: true, edit: false, delete: false, create: false };
      module.children!.forEach(c => {
        if (allChildrenViewed) {
          next[c.id] = { ...EMPTY_ACTION };
        } else {
          next[c.id] = { ...(next[c.id] || EMPTY_ACTION), view: true };
        }
      });
      return next;
    });
  };

  // Lưu nhóm quyền (Tạo mới hoặc Cập nhật)
  const handleSaveRoleGroup = () => {
    if (editingGroupId ? !canEdit : !canCreate) {
      showAlert('Bạn không có quyền lưu thay đổi nhóm quyền!', 'error');
      return;
    }
    const trimmedName = roleGroupName.trim();
    if (!trimmedName) {
      showAlert('Vui lòng nhập tên của nhóm quyền!', 'error');
      return;
    }

    if (editingGroupId) {
      let updatedGroupObj: CustomRoleGroup | undefined;
      const nextGroups = customRoleGroups.map(g => {
        if (g.id === editingGroupId) {
          updatedGroupObj = {
            ...g,
            name: trimmedName,
            description: roleGroupDesc.trim(),
            permissions: { ...groupPermissions },
            createdAt: g.createdAt || new Date().toISOString()
          };
          return updatedGroupObj;
        }
        return g;
      });
      persistRoleGroups(nextGroups, { updatedGroup: updatedGroupObj });
      showAlert(`Đã cập nhật nhóm vai trò "${trimmedName}" thành công! ✨`, 'success');
    } else {
      const newGroup: CustomRoleGroup = {
        id: `role_${Date.now()}`,
        name: trimmedName,
        description: roleGroupDesc.trim() || 'Nhóm vai trò do quản trị viên thiết lập',
        permissions: { ...groupPermissions },
        createdAt: new Date().toISOString()
      };
      persistRoleGroups([...customRoleGroups, newGroup]);
      setSelectedRoleGroupName(trimmedName);
      showAlert(`Đã tạo nhóm vai trò "${trimmedName}" thành công! ✨`, 'success');
    }

    setPermScreen('roles_table');
  };

  // Bước 1: Gửi mã OTP về Số điện thoại (giả lập) hoặc Gmail
  const handleSendStaffOtp = async () => {
    setStaffRegError('');

    if (staffRegMethod === 'phone') {
      const validPhone = normalizeVnPhoneClient(staffPhone);
      if (!validPhone || validPhone.length < 9 || validPhone.length > 11) {
        setStaffRegError('Vui lòng nhập số điện thoại hợp lệ (từ 9 đến 11 chữ số).');
        return;
      }

      const duplicatePhone = staffList.some(
        s => s.phone && normalizeVnPhoneClient(String(s.phone)) === validPhone
      );
      if (duplicatePhone) {
        setStaffRegError('Số điện thoại này đã tồn tại trong danh sách nhân sự/quản trị viên!');
        return;
      }

      setIsSendingStaffOtp(true);
      try {
        const resp = await fetch('/api/otp/send-sms', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: validPhone, purpose: 'staff_register' })
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || !data?.success) {
          setStaffRegError(data?.error || 'Không thể tạo mã OTP cho số điện thoại này.');
          return;
        }

        setStaffPhone(validPhone);
        if (data?.simulated && data?.simulatedSms) {
          setStaffOtpSimulator({
            show: true,
            method: 'phone',
            target: validPhone,
            code: data.simulatedSms.code,
            message: data.simulatedSms.message,
            title: 'Tin nhắn SMS (Giả lập)'
          });
        } else {
          setStaffOtpSimulator(null);
        }
        setStaffOtpInput('');
        setStaffOtpCopied(false);
        setStaffOtpCountdown(Number(data?.expiresInSeconds) || 300);
        setStaffOtpResendCountdown(Number(data?.resendAfterSeconds) || 60);
        setStaffRegStep('verify_otp');
      } catch {
        setStaffRegError('Lỗi kết nối máy chủ khi gửi mã OTP. Vui lòng thử lại!');
      } finally {
        setIsSendingStaffOtp(false);
      }
    } else {
      const cleanEmail = staffEmail.trim().toLowerCase();
      const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
      if (!cleanEmail || !emailRegex.test(cleanEmail)) {
        setStaffRegError('Vui lòng nhập địa chỉ Gmail hợp lệ (VD: nhanvien@gmail.com).');
        return;
      }

      const duplicateEmail = staffList.some(
        s => (s.email || '').trim().toLowerCase() === cleanEmail
      );
      if (duplicateEmail) {
        setStaffRegError('Gmail này đã tồn tại trong danh sách nhân sự/quản trị viên!');
        return;
      }

      setIsSendingStaffOtp(true);
      try {
        const resp = await fetch('/api/otp/send-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: cleanEmail, purpose: 'staff_register' })
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || !data?.success) {
          setStaffRegError(data?.error || 'Không thể gửi mã OTP về Gmail này.');
          return;
        }

        setStaffEmail(cleanEmail);
        setStaffOtpSimulator(null);
        setStaffOtpInput('');
        setStaffOtpCopied(false);
        setStaffOtpCountdown(Number(data?.expiresInSeconds) || 300);
        setStaffOtpResendCountdown(Number(data?.resendAfterSeconds) || 60);
        setStaffRegStep('verify_otp');
        showAlert(`Đã gửi mã OTP 6 chữ số trực tiếp đến Gmail ${cleanEmail}. Vui lòng kiểm tra hộp thư!`, 'success');
      } catch {
        setStaffRegError('Lỗi kết nối máy chủ khi gửi mã OTP về Gmail. Vui lòng thử lại!');
      } finally {
        setIsSendingStaffOtp(false);
      }
    }
  };

  // Bước 2: Xác thực mã OTP 6 chữ số
  const handleVerifyStaffOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setStaffRegError('');

    const cleanCode = staffOtpInput.trim().replace(/\D/g, '');
    if (cleanCode.length !== 6) {
      setStaffRegError('Vui lòng nhập đầy đủ mã xác thực OTP gồm 6 chữ số.');
      return;
    }
    if (staffOtpCountdown <= 0) {
      setStaffRegError('Mã OTP đã hết hiệu lực (quá 5 phút). Vui lòng bấm Gửi lại mã OTP!');
      return;
    }

    setIsVerifyingStaffOtp(true);
    try {
      const endpoint = staffRegMethod === 'phone' ? '/api/otp/verify-sms' : '/api/otp/verify-email';
      const payload =
        staffRegMethod === 'phone'
          ? { phone: normalizeVnPhoneClient(staffPhone), code: cleanCode, purpose: 'staff_register' }
          : { email: staffEmail.trim().toLowerCase(), code: cleanCode, purpose: 'staff_register' };

      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data?.verified) {
        setStaffRegError(data?.error || 'Mã xác thực OTP không chính xác!');
        return;
      }

      setStaffOtpSimulator(null);
      setStaffRegError('');
      setStaffRegStep('details');
    } catch {
      setStaffRegError('Lỗi xác thực mã OTP. Vui lòng thử lại!');
    } finally {
      setIsVerifyingStaffOtp(false);
    }
  };

  // Bước 3: Điền Họ, Tên, Mật khẩu (2 lần) & Chọn Nhóm vai trò để hoàn tất tạo tài khoản nhân viên
  const handleSaveStaff = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!canCreate) {
      showAlert('Bạn không có quyền thêm nhân viên mới!', 'error');
      return;
    }
    setStaffRegError('');

    const cleanLastName = staffLastName.trim();
    const cleanFirstName = staffFirstName.trim();
    if (!cleanLastName || !cleanFirstName) {
      setStaffRegError('Vui lòng nhập đầy đủ Họ và Tên nhân viên!');
      return;
    }

    const cleanPassword = staffPassword.trim();
    if (!cleanPassword || cleanPassword.length < 6) {
      setStaffRegError('Mật khẩu nhân viên cần tối thiểu 6 ký tự!');
      return;
    }

    if (staffConfirmPassword.trim() !== cleanPassword) {
      setStaffRegError('Mật khẩu nhập lại không khớp! Vui lòng kiểm tra lại.');
      return;
    }

    if (!selectedRoleGroupName) {
      setStaffRegError('Vui lòng chọn nhóm quyền hạn truy cập (Nhóm vai trò)!');
      return;
    }

    const matchedGroup = customRoleGroups.find(g => g.name === selectedRoleGroupName);
    if (!matchedGroup) {
      setStaffRegError('Nhóm quyền đã chọn không hợp lệ!');
      return;
    }

    const validPhone = staffRegMethod === 'phone' ? normalizeVnPhoneClient(staffPhone) : '';
    const validEmail =
      staffRegMethod === 'gmail'
        ? staffEmail.trim().toLowerCase()
        : `${validPhone}@staff.shopsinhvien.vn`;
    const fullName = `${cleanLastName} ${cleanFirstName}`.replace(/\s+/g, ' ').trim();

    setIsSubmitting(true);
    try {
      const addRes = await onAddNewStaff({
        name: fullName,
        firstName: cleanFirstName,
        lastName: cleanLastName,
        registeredBy: staffRegMethod,
        phone: validPhone || undefined,
        email: validEmail,
        password: cleanPassword,
        role: matchedGroup.name,
        roleGroupId: matchedGroup.id,
        permissionsOverrides: hydrateGroupPermissions(matchedGroup.permissions)
      });

      const createdCode = addRes && typeof addRes === 'object' && addRes.staffCode ? ` • Mã NV: ${addRes.staffCode}` : '';
      const loginHint = staffRegMethod === 'phone' ? `SĐT: ${validPhone}` : `Gmail: ${validEmail}`;
      showAlert(
        `Đã tạo tài khoản nhân viên "${fullName}" (${loginHint}${createdCode}) vào nhóm "${matchedGroup.name}" thành công! Nhân viên có thể đăng nhập Kênh bán hàng bằng tài khoản vừa tạo. ✨`,
        'success'
      );
      setPermScreen('roles_table');
      resetStaffRegForm();
    } catch (err: any) {
      setStaffRegError(err?.message || 'Lỗi khi tạo tài khoản nhân viên.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Yêu cầu khóa / mở khóa nhân viên (Hiện popup xác nhận)
  const requestToggleLockStaff = (staff: any) => {
    if (!canEdit) {
      showAlert('Bạn không có quyền khóa hoặc mở khóa nhân viên!', 'error');
      return;
    }
    if (isStaffRootAdmin(staff)) {
      showAlert('Tài khoản này là Admin tối cao, không thể khóa.', 'error');
      return;
    }

    const staffDisplayName = staff.name || staff.phone || staff.email || 'Nhân viên';

    if (staff.isLocked) {
      setConfirmModal({
        isOpen: true,
        title: 'Xác nhận mở khóa nhân viên',
        message: `Bạn có chắc chắn muốn mở khóa tài khoản nhân viên "${staffDisplayName}"? Nhân viên này sẽ có thể đăng nhập và tiếp tục làm việc bình thường.`,
        actionType: 'unlock_staff',
        confirmText: 'Mở khóa',
        confirmButtonClass: 'bg-emerald-600 hover:bg-emerald-700 text-white',
        onConfirm: async () => {
          if (onToggleLockStaff) {
            await onToggleLockStaff(staff, false);
          } else {
            showAlert(`Đã mở khóa nhân viên "${staffDisplayName}".`, 'success');
          }
        }
      });
    } else {
      setConfirmModal({
        isOpen: true,
        title: 'Xác nhận khóa nhân viên',
        message: `Bạn có chắc chắn muốn khóa tài khoản nhân viên "${staffDisplayName}"? Nhân viên này sẽ không thể đăng nhập hoặc thao tác trong kênh quản trị.`,
        actionType: 'lock_staff',
        confirmText: 'Khóa tài khoản',
        confirmButtonClass: 'bg-amber-600 hover:bg-amber-700 text-white',
        onConfirm: async () => {
          if (onToggleLockStaff) {
            await onToggleLockStaff(staff, true);
          } else {
            showAlert(`Đã khóa nhân viên "${staffDisplayName}".`, 'warning');
          }
        }
      });
    }
  };

  // Yêu cầu xóa nhân viên (Hiện popup xác nhận)
  const requestDeleteStaff = (staff: any) => {
    if (!canDelete) {
      showAlert('Bạn không có quyền xóa nhân viên!', 'error');
      return;
    }
    if (isStaffRootAdmin(staff)) {
      showAlert('Tài khoản này là Admin tối cao, không thể xóa.', 'error');
      return;
    }

    const staffDisplayName = staff.name || staff.phone || staff.email || 'Nhân viên';

    setConfirmModal({
      isOpen: true,
      title: 'Xác nhận xóa nhân viên',
      message: `Bạn có chắc chắn muốn xóa nhân viên "${staffDisplayName}" khỏi hệ thống? Dữ liệu truy cập của nhân viên này sẽ bị xóa vĩnh viễn.`,
      actionType: 'delete_staff',
      confirmText: 'Xóa nhân viên',
      confirmButtonClass: 'bg-red-600 hover:bg-red-700 text-white',
      onConfirm: async () => {
        await onRevokeStaff(staff);
      }
    });
  };

  // Định dạng ngày DD/MM/YYYY chính xác theo thời gian tạo thực tế
  const formatDateVN = (dateValue?: any, fallbackId?: string): string => {
    const formatDateObj = (d: Date): string => {
      if (isNaN(d.getTime())) return '—';
      const day = String(d.getDate()).padStart(2, '0');
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const year = d.getFullYear();
      return `${day}/${month}/${year}`;
    };

    try {
      if (dateValue !== undefined && dateValue !== null && dateValue !== '') {
        if (typeof dateValue === 'object' && typeof dateValue.toDate === 'function') {
          return formatDateObj(dateValue.toDate());
        }
        if (typeof dateValue === 'object' && (dateValue.seconds !== undefined || dateValue._seconds !== undefined)) {
          const secs = Number(dateValue.seconds ?? dateValue._seconds);
          if (!isNaN(secs)) return formatDateObj(new Date(secs * 1000));
        }
        if (typeof dateValue === 'number') {
          return formatDateObj(new Date(dateValue < 1e12 ? dateValue * 1000 : dateValue));
        }
        if (dateValue instanceof Date) {
          return formatDateObj(dateValue);
        }
        if (typeof dateValue === 'string') {
          const trimmed = dateValue.trim();
          if (/^\d{2}\/\d{2}\/\d{4}$/.test(trimmed)) return trimmed;
          if (/^\d{10,13}$/.test(trimmed)) {
            const num = Number(trimmed);
            return formatDateObj(new Date(trimmed.length === 10 ? num * 1000 : num));
          }
          const parsed = new Date(trimmed);
          if (!isNaN(parsed.getTime())) return formatDateObj(parsed);
        }
      }

      if (fallbackId) {
        const match = String(fallbackId).match(/^(?:role|staff)_(\d{10,13})/);
        if (match && match[1]) {
          const rawTs = Number(match[1]);
          const tsMs = match[1].length === 10 ? rawTs * 1000 : rawTs;
          const d = new Date(tsMs);
          if (!isNaN(d.getTime())) return formatDateObj(d);
        }
      }

      return '—';
    } catch {
      return '—';
    }
  };

  // Phân loại và lọc nhân viên theo từng nhóm quyền
  const groupedStaffData = useMemo(() => {
    const q = staffSearchQuery.trim().toLowerCase();
    const matchesQuery = (s: any) => {
      if (!q) return true;
      const name = (s.name || '').toLowerCase();
      const phone = (s.phone || '').toLowerCase();
      const email = (s.email || '').toLowerCase();
      const role = (s.staffRole || '').toLowerCase();
      const code = getStaffCode({ ...s, isRootAdmin: isStaffRootAdmin(s) }).toLowerCase();
      return name.includes(q) || phone.includes(q) || email.includes(q) || role.includes(q) || code.includes(q);
    };

    const rootAdminList = staffList.filter(s => isStaffRootAdmin(s)).filter(matchesQuery);
    const nonRootList = staffList.filter(s => !isStaffRootAdmin(s));

    const roleGroupsMap = customRoleGroups.map(grp => {
      const members = nonRootList
        .filter(s => s.staffRole === grp.name || s.roleGroupId === grp.id)
        .filter(matchesQuery);
      return {
        group: grp,
        members
      };
    });

    // Những nhân viên chưa được gán nhóm cụ thể hoặc nhóm khác
    const unassignedMembers = nonRootList
      .filter(s => !customRoleGroups.some(grp => grp.name === s.staffRole || grp.id === s.roleGroupId))
      .filter(matchesQuery);

    return {
      rootAdminList,
      roleGroupsMap,
      unassignedMembers
    };
  }, [staffList, customRoleGroups, staffSearchQuery]);

  return (
    <div className="bg-white min-h-[580px] p-4 sm:p-6 rounded-2xl border border-gray-100 shadow-sm relative space-y-5">
      {/* ============================================================ */}
      {/* MODAL LỖI (ẢNH 2)                                            */}
      {/* ============================================================ */}
      {showNoRoleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8 text-center border border-gray-100 animate-in zoom-in-95 duration-150">
            <h3 className="text-2xl font-bold text-gray-800 mb-3 tracking-tight">
              Lỗi
            </h3>
            <p className="text-gray-600 text-sm md:text-base leading-relaxed mb-6 font-normal">
              Vui lòng tạo nhóm nhân viên trước khi thêm 1 nhân viên
            </p>
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => {
                  setShowNoRoleModal(false);
                  handleStartCreateRole();
                }}
                className="bg-[#ea580c] hover:bg-[#d9480f] active:bg-[#c2410c] text-white font-medium px-8 py-2.5 rounded-xl shadow-md text-sm transition-all transform hover:scale-[1.02] cursor-pointer"
              >
                Bấm vào đây để tạo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* BOX THÔNG BÁO XÁC NHẬN "BẠN CÓ CHẮC CHẮN MUỐN..."           */}
      {/* (KHOÁ/MỞ KHOÁ/XOÁ NHÓM HOẶC NHÂN VIÊN)                       */}
      {/* ============================================================ */}
      {confirmModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 text-center border border-gray-100 animate-in zoom-in-95 duration-150 relative">
            {/* Nút X đóng góc trên */}
            <button
              type="button"
              onClick={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 p-1 rounded-lg transition"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Icon */}
            <div className={`w-14 h-14 rounded-2xl mx-auto mb-4 flex items-center justify-center shadow-xs ${
              confirmModal.actionType.includes('delete')
                ? 'bg-red-100 text-red-600'
                : confirmModal.actionType.includes('unlock')
                ? 'bg-emerald-100 text-emerald-600'
                : 'bg-amber-100 text-amber-600'
            }`}>
              {confirmModal.actionType.includes('delete') ? (
                <Trash2 className="w-7 h-7" />
              ) : confirmModal.actionType.includes('unlock') ? (
                <Unlock className="w-7 h-7" />
              ) : (
                <Lock className="w-7 h-7" />
              )}
            </div>

            <h3 className="text-xl font-bold text-gray-900 mb-2">
              {confirmModal.title}
            </h3>
            <p className="text-gray-600 text-sm leading-relaxed mb-6 font-medium">
              {confirmModal.message}
            </p>

            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
                className="flex-1 py-2.5 px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-sm font-semibold transition cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={async () => {
                  const fn = confirmModal.onConfirm;
                  setConfirmModal(prev => ({ ...prev, isOpen: false }));
                  if (fn) await fn();
                }}
                className={`flex-1 py-2.5 px-4 rounded-xl text-sm font-bold transition shadow-sm cursor-pointer ${confirmModal.confirmButtonClass}`}
              >
                {confirmModal.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}



      {/* MODAL XÁC NHẬN PHÊ DUYỆT YÊU CẦU KHÔI PHỤC MẬT KHẨU NHÂN VIÊN */}
      {approvingConfirmReq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 border border-gray-100 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-black text-gray-900">Phê duyệt khôi phục mật khẩu?</h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Xác nhận đúng nhân viên của shop và gửi liên kết đặt lại mật khẩu
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-900 space-y-1">
              <p>
                Nhân viên: <strong>{approvingConfirmReq.staff.name || "Nhân viên"}</strong> (
                <span className="font-mono">{getStaffCode(approvingConfirmReq.staff)}</span>)
              </p>
              <p>
                Nhóm vai trò: <strong>{approvingConfirmReq.staff.staffRole || "Nhân viên"}</strong>
              </p>
              <p>
                Gửi liên kết đến: <strong className="font-mono">{approvingConfirmReq.targetLabel}</strong>
              </p>
            </div>

            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => setApprovingConfirmReq(null)}
                className="flex-1 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={processingResetId === approvingConfirmReq.req.id}
                onClick={async () => {
                  if (!onApprovePasswordReset) return;
                  const target = approvingConfirmReq;
                  setApprovingConfirmReq(null);
                  setProcessingResetId(target.req.id);
                  try {
                    await onApprovePasswordReset(target.req, target.staff);
                  } finally {
                    setProcessingResetId(null);
                  }
                }}
                className="flex-1 py-2.5 bg-[#00bfa5] hover:bg-[#00ab94] text-white rounded-xl text-xs font-black shadow-sm cursor-pointer"
              >
                Phê duyệt & Gửi liên kết
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL TỪ CHỐI YÊU CẦU KHÔI PHỤC MẬT KHẨU (DẤU HIỆU GIẢ MẠO) */}
      {rejectingResetReq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 border border-gray-100 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-black text-gray-900">Từ chối yêu cầu khôi phục mật khẩu</h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Tài khoản yêu cầu: <strong className="font-mono">{rejectingResetReq.identifierEntered}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRejectingResetReq(null)}
                className="text-gray-400 hover:text-gray-600 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-gray-700">Lý do từ chối:</label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  "Phát hiện dấu hiệu giả mạo danh tính",
                  "Không phải nhân viên của shop",
                  "Nhân viên không xác nhận yêu cầu này"
                ].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setRejectReasonInput(preset)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition ${
                      rejectReasonInput === preset
                        ? 'bg-red-50 border-red-300 text-red-700'
                        : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <textarea
                rows={3}
                value={rejectReasonInput}
                onChange={(e) => setRejectReasonInput(e.target.value)}
                placeholder="Nhập lý do từ chối..."
                className="w-full border border-gray-300 rounded-xl p-2.5 text-xs text-gray-800 focus:outline-none focus:border-red-500"
              />
            </div>

            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => setRejectingResetReq(null)}
                className="flex-1 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={processingResetId === rejectingResetReq.id}
                onClick={async () => {
                  if (!onRejectPasswordReset) return;
                  const targetReq = rejectingResetReq;
                  const reason = rejectReasonInput.trim() || "Phát hiện dấu hiệu giả mạo danh tính";
                  setRejectingResetReq(null);
                  setProcessingResetId(targetReq.id);
                  try {
                    await onRejectPasswordReset(targetReq, reason);
                  } finally {
                    setProcessingResetId(null);
                  }
                }}
                className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-black shadow-sm cursor-pointer"
              >
                Xác nhận Từ chối
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* ============================================================ */}
      {/* GIAO DIỆN CHÍNH: QUẢN LÝ & PHÂN QUYỀN NHÂN VIÊN (GỘP CHUNG) */}
      {/* ============================================================ */}
      {/* ============================================================ */}
      {permScreen === 'roles_table' && (
        <div className="space-y-8">
          {/* Header Action Bar: Danh sách quyền hạn bên trái, Thêm nhân viên mới và Tạo nhóm nhân viên bên phải */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-100">
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight flex items-center gap-2.5">
                <Users className="w-6 h-6 text-purple-600" />
                <span>Phân quyền nhân viên</span>
              </h2>
              <p className="text-xs sm:text-sm text-gray-500 mt-1">
                Quản lý các nhóm quyền hạn, cấu hình phân hệ chức năng thực tế và nhân viên trực thuộc
              </p>
            </div>

            <div className="flex items-center gap-2.5 self-start sm:self-auto">
              {!canCreate && !canEdit && !canDelete && (
                <span className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
                  Chế độ chỉ xem (Nhìn thấy)
                </span>
              )}

              {canCreate && (
                <>
                  {/* Nút Tạo nhóm nhân viên (Chuẩn + Thêm mới - Ảnh 4) */}
                  <button
                    type="button"
                    onClick={handleStartCreateRole}
                    className="bg-[#00bfa5] hover:bg-[#00ab94] text-white px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Tạo nhóm nhân viên</span>
                  </button>

                  {/* Nút Thêm nhân viên mới */}
                  <button
                    type="button"
                    onClick={() => handleStartAddStaff()}
                    className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Thêm nhân viên mới</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* KHU VỰC ADMIN KIỂM TRA & DUYỆT YÊU CẦU QUÊN MẬT KHẨU NHÂN VIÊN */}
          {isAdminReviewer && (pendingResetRequests.length > 0 || sortedResetRequests.length > 0) && (
            <div className={`rounded-2xl border overflow-hidden shadow-2xs ${
              pendingResetRequests.length > 0 ? 'border-amber-300 bg-amber-50/30' : 'border-gray-200 bg-white'
            }`}>
              <div className={`px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-3 ${
                pendingResetRequests.length > 0 ? 'bg-amber-50 border-amber-200' : 'bg-gray-50 border-gray-200'
              }`}>
                <div className="flex items-center gap-2.5">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                    pendingResetRequests.length > 0 ? 'bg-amber-500 text-white' : 'bg-gray-200 text-gray-600'
                  }`}>
                    <KeyRound className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm sm:text-base font-black text-gray-900">
                        Yêu cầu khôi phục mật khẩu nhân viên
                      </h3>
                      {pendingResetRequests.length > 0 ? (
                        <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-black">
                          {pendingResetRequests.length} chờ Admin kiểm tra
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                          Không có yêu cầu chờ duyệt
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-gray-500">
                      Kiểm tra đối chiếu với hồ sơ nhân viên shop: đúng nhân viên thì Phê duyệt, nghi ngờ giả mạo thì Từ chối
                    </p>
                  </div>
                </div>

                {sortedResetRequests.length > pendingResetRequests.length && (
                  <button
                    type="button"
                    onClick={() => setShowResetHistory((v) => !v)}
                    className="text-xs font-bold text-gray-700 bg-white hover:bg-gray-100 border border-gray-300 px-3 py-1.5 rounded-xl cursor-pointer transition"
                  >
                    {showResetHistory
                      ? 'Chỉ hiện đang chờ duyệt'
                      : `Xem lịch sử đã xử lý (${sortedResetRequests.length})`}
                  </button>
                )}
              </div>

              {visibleResetRequests.length > 0 && (
                <div className="divide-y divide-gray-200/80 bg-white">
                  {visibleResetRequests.map((req) => {
                    const matchedStaff = findMatchingStaffForReset(req);
                    const deliveryLabel = resolveStaffDeliveryLabel(matchedStaff);
                    const isMatchedActive = Boolean(matchedStaff && deliveryLabel);
                    const isBusy = processingResetId === req.id;

                    return (
                      <div key={req.id} className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-gray-50/50 transition">
                        <div className="space-y-2 flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            {req.status === 'pending' && (
                              <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-black flex items-center gap-1">
                                <Clock className="w-3 h-3" /> Chờ phê duyệt
                              </span>
                            )}
                            {req.status === 'approved' && (
                              <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-black flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3" /> Đã phê duyệt (đã gửi liên kết)
                              </span>
                            )}
                            {req.status === 'completed' && (
                              <span className="px-2 py-0.5 rounded-md bg-teal-100 text-teal-800 border border-teal-300 text-[10px] font-black flex items-center gap-1">
                                <Check className="w-3 h-3" /> Nhân viên đã đổi mật khẩu
                              </span>
                            )}
                            {req.status === 'rejected' && (
                              <span className="px-2 py-0.5 rounded-md bg-red-100 text-red-700 border border-red-300 text-[10px] font-black flex items-center gap-1">
                                <XCircle className="w-3 h-3" /> Đã từ chối
                              </span>
                            )}

                            <span className="text-xs font-bold text-gray-900">
                              Tài khoản yêu cầu:{' '}
                              <span className="font-mono text-primary-dark bg-pink-50 px-2 py-0.5 rounded border border-pink-200">
                                {req.identifierEntered}
                              </span>
                            </span>

                            <span className="text-[11px] text-gray-400 font-mono">
                              • Lúc: {formatDateVN(req.createdAt)} {req.createdAt ? new Date(req.createdAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : ''}
                            </span>
                          </div>

                          {req.requesterNote && (
                            <p className="text-xs text-gray-600 bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5">
                              <strong>Khai báo / Ghi chú:</strong> {req.requesterNote}
                            </p>
                          )}

                          {/* Kết quả đối chiếu nhân viên shop */}
                          {matchedStaff ? (
                            <div className="flex flex-wrap items-center gap-2 text-xs bg-emerald-50/70 border border-emerald-200 rounded-xl px-3 py-2">
                              <span className="font-black text-emerald-800 flex items-center gap-1">
                                <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                                Khớp nhân viên shop:
                              </span>
                              <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800">
                                {getStaffCode(matchedStaff)}
                              </span>
                              <span className="font-bold text-gray-900">{matchedStaff.name || 'Nhân viên'}</span>
                              {matchedStaff.staffRole && (
                                <span className="text-[11px] px-2 py-0.5 rounded bg-teal-100 text-teal-800 font-semibold">
                                  {matchedStaff.staffRole}
                                </span>
                              )}
                              {deliveryLabel && (
                                <span className="text-[11px] font-mono text-gray-700">
                                  • Kênh xác thực: <strong>{deliveryLabel}</strong>
                                </span>
                              )}
                              {matchedStaff.isLocked && (
                                <span className="text-[10px] font-bold text-red-700 bg-red-100 px-2 py-0.5 rounded">
                                  Tài khoản đang bị khóa
                                </span>
                              )}
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 text-xs bg-red-50 border border-red-200 rounded-xl px-3 py-2 text-red-700 font-bold">
                              <ShieldAlert className="w-4 h-4 text-red-600 shrink-0" />
                              <span>
                                Cảnh báo giả mạo: Không tìm thấy hồ sơ nhân viên nào của shop khớp với "{req.identifierEntered}"!
                              </span>
                            </div>
                          )}

                          {req.status === 'rejected' && req.rejectionReason && (
                            <p className="text-[11px] text-red-600 font-semibold">
                              Lý do từ chối: {req.rejectionReason}
                            </p>
                          )}
                          {(req.status === 'approved' || req.status === 'completed') && req.deliveryTarget && (
                            <p className="text-[11px] text-emerald-700 font-semibold">
                              Đã gửi liên kết qua {req.deliveryChannel === 'phone' ? 'SĐT (Giả lập)' : 'Gmail'}:{' '}
                              <span className="font-mono">{req.deliveryTarget}</span>
                            </p>
                          )}
                        </div>

                        {req.status === 'pending' && (
                          <div className="flex items-center gap-2 shrink-0 self-end lg:self-center">
                            <button
                              type="button"
                              disabled={!isMatchedActive || isBusy}
                              onClick={() => {
                                if (!matchedStaff || !deliveryLabel) return;
                                setApprovingConfirmReq({ req, staff: matchedStaff, targetLabel: deliveryLabel });
                              }}
                              title={
                                isMatchedActive
                                  ? 'Phê duyệt và gửi liên kết đặt lại mật khẩu cho nhân viên'
                                  : 'Không thể phê duyệt vì không khớp nhân viên có kênh xác thực hợp lệ'
                              }
                              className="px-3.5 py-2 rounded-xl bg-[#00bfa5] hover:bg-[#00ab94] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-black flex items-center gap-1.5 shadow-sm cursor-pointer transition"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Phê duyệt</span>
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setRejectReasonInput(
                                  matchedStaff
                                    ? 'Phát hiện dấu hiệu giả mạo danh tính / Nhân viên không xác nhận yêu cầu'
                                    : 'Không phải nhân viên của shop / Có dấu hiệu giả mạo'
                                );
                                setRejectingResetReq(req);
                              }}
                              className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs font-black flex items-center gap-1.5 shadow-sm cursor-pointer transition"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Từ chối</span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ============================================================ */}
          {/* DANH SÁCH NHÓM QUYỀN VÀ NHÂN VIÊN TRỰC THUỘC (GỘP CHUNG)     */}
          {/* ============================================================ */}
          <div className="space-y-5">
            {/* Thanh tìm kiếm & thống kê nhanh */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-purple-50/70 via-indigo-50/40 to-white p-4 rounded-2xl border border-purple-100">
              <div>
                <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
                  <Users className="w-4 h-4 text-purple-600" />
                  <span>Danh sách nhân viên theo từng nhóm quyền</span>
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Thao tác sửa quyền nhóm, khóa/mở khóa nhóm, xóa nhóm và quản lý từng nhân viên
                </p>
              </div>

              <div className="flex items-center gap-3">
                <div className="text-xs text-gray-500 font-medium hidden md:block">
                  <span className="font-bold text-purple-700 bg-purple-100/80 px-2 py-0.5 rounded-md">{customRoleGroups.length}</span> nhóm quyền • <span className="font-bold text-gray-800 bg-gray-100 px-2 py-0.5 rounded-md">{staffList.length}</span> nhân sự
                </div>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={staffSearchQuery}
                    onChange={e => setStaffSearchQuery(e.target.value)}
                    placeholder="Tìm mã NV, tên, SĐT, email..."
                    className="pl-8 pr-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs text-gray-800 focus:outline-none focus:border-purple-500 w-52 sm:w-60 shadow-2xs"
                  />
                </div>
              </div>
            </div>

            {/* DANH SÁCH CÁC KHỐI NHÓM QUYỀN */}
            <div className="space-y-6">
              {/* 1. KHỐI QUẢN TRỊ VIÊN TỐI CAO (ROOT ADMIN) */}
              <div className="border border-purple-200 rounded-2xl overflow-hidden bg-white shadow-2xs">
                <div className="bg-gradient-to-r from-purple-50 to-indigo-50/40 px-5 py-3.5 border-b border-purple-100 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-purple-600 text-white flex items-center justify-center font-bold text-xs shadow-xs">
                      👑
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-bold text-gray-900 text-sm sm:text-base">
                          Chủ cửa hàng & Quản trị tối cao 
                        </h4>
                        <span className="bg-purple-100 text-purple-700 text-[10px] font-black uppercase px-2 py-0.5 rounded-full">
                          Toàn quyền (Full Access)
                        </span>
                        <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          <span>Hoạt động</span>
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-500">
                        Tài khoản sở hữu cửa hàng, có toàn quyền quản trị và phân quyền hệ thống
                      </p>
                    </div>
                  </div>

                  <span className="text-xs font-bold text-purple-700 bg-purple-100/80 px-2.5 py-1 rounded-lg">
                    {groupedStaffData.rootAdminList.length} Quản trị viên
                  </span>
                </div>

                {/* Danh sách nhân sự Admin */}
                <div className="divide-y divide-gray-100">
                  {groupedStaffData.rootAdminList.map((st, idx) => (
                    <div key={`${st.id || 'root'}-${idx}`} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-gray-50/60 transition">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-800 flex items-center justify-center font-bold text-sm">
                          {(st.name || st.email || 'A').charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-purple-100 text-purple-800 border border-purple-200">
                              {getStaffCode({ ...st, isRootAdmin: true })}
                            </span>
                            <span className="font-bold text-gray-900 text-sm">{st.name || 'Quản trị viên'}</span>
                            <span className="bg-amber-100 text-amber-800 text-[10px] font-bold px-1.5 py-0.2 rounded uppercase">
                              Admin
                            </span>
                          </div>
                          <div className="text-xs text-gray-500 font-mono flex items-center gap-2 mt-0.5">
                            <span>{st.phone || st.email || 'admin@shopsinhvien.vn'}</span>
                            <span>•</span>
                            <span>Đăng ký: {formatDateVN(st.createdAt, st.id)}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-center">
                        <span className="text-xs font-medium text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-lg">
                          Hoạt động
                        </span>
                        <span
                          className="px-2.5 py-1 text-xs rounded-lg bg-gray-100 text-gray-400 font-medium select-none"
                          title="Tài khoản Admin được bảo vệ không thể xóa hoặc khóa"
                        >
                          Khóa xóa & Không thể khóa
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 2. CÁC KHỐI NHÓM QUYỀN (GỘP THAO TÁC SỬA QUYỀN, KHÓA/MỞ KHÓA, XÓA NHÓM, NGÀY THÊM & DANH SÁCH NHÂN VIÊN) */}
              {groupedStaffData.roleGroupsMap.length === 0 ? (
                <div className="border border-dashed border-gray-200 rounded-2xl p-10 text-center bg-gray-50/50">
                  <Shield className="w-10 h-10 text-gray-400 mx-auto mb-2 opacity-50" />
                  <p className="text-sm font-bold text-gray-700">Chưa có nhóm quyền nào</p>
                  <p className="text-xs text-gray-500 mt-1 mb-4">
                    Tạo nhóm quyền đầu tiên để cấu hình phân hệ và phân bổ nhân sự
                  </p>
                  {canCreate && (
                    <button
                      type="button"
                      onClick={handleStartCreateRole}
                      className="bg-[#00bfa5] hover:bg-[#00ab94] text-white text-xs font-bold px-4 py-2 rounded-xl transition inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Tạo nhóm nhân viên</span>
                    </button>
                  )}
                </div>
              ) : (
                groupedStaffData.roleGroupsMap.map(({ group, members }) => {
                  const hydratedPerms = hydrateGroupPermissions(group.permissions);
                  const activeSummaries = ADMIN_MODULES
                    .map(mod => {
                      if (!mod.children || mod.children.length === 0) {
                        const perm = hydratedPerms[mod.id];
                        if (!hasAnyAction(perm)) return null;
                        return { id: mod.id, text: mod.tag };
                      }
                      if (!hydratedPerms[mod.id]?.view) return null;
                      const activeChildren = mod.children.filter(c => hasAnyAction(hydratedPerms[c.id]));
                      if (activeChildren.length === 0) return null;
                      const text = activeChildren.length === mod.children.length
                        ? `${mod.tag} (Toàn bộ)`
                        : `${mod.tag}: ${activeChildren.map(c => c.label).join(', ')}`;
                      return { id: mod.id, text };
                    })
                    .filter((item): item is { id: string; text: string } => Boolean(item));

                  return (
                    <div 
                      key={group.id} 
                      className={`border rounded-2xl overflow-hidden bg-white shadow-2xs transition ${
                        group.isLocked ? 'border-amber-300 ring-1 ring-amber-200' : 'border-gray-200'
                      }`}
                    >
                      {/* HEADER NHÓM QUYỀN: Tên nhóm, Ngày thêm nhóm, Quyền hạn tags, Số nhân viên & Các thao tác nhóm */}
                      <div className={`px-5 py-4 border-b flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
                        group.isLocked ? 'bg-amber-50/80 border-amber-200' : 'bg-slate-50 border-gray-200'
                      }`}>
                        <div className="space-y-1.5 flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs shadow-2xs ${
                              group.isLocked ? 'bg-amber-600 text-white' : 'bg-[#00bfa5] text-white'
                            }`}>
                              {group.isLocked ? <Lock className="w-4 h-4" /> : <Shield className="w-4 h-4" />}
                            </div>

                            <h4 className="font-bold text-gray-900 text-sm sm:text-base">
                              Nhóm: {group.name}
                            </h4>

                            {/* Huy hiệu trạng thái nhóm */}
                            {group.isLocked ? (
                              <span className="text-xs font-bold text-amber-800 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-md flex items-center gap-1">
                                <Lock className="w-3 h-3 text-amber-700" />
                                <span>Đã khóa nhóm</span>
                              </span>
                            ) : (
                              <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                <span>Hoạt động</span>
                              </span>
                            )}

                            <span className="text-xs font-bold text-gray-600 bg-white border border-gray-200 px-2.5 py-0.5 rounded-md">
                              {members.length} nhân viên
                            </span>

                            {/* Ngày thêm nhóm */}
                            <span className="text-xs text-gray-500 font-mono">
                              • Ngày thêm: <span className="font-semibold text-gray-700">{formatDateVN(group.createdAt, group.id)}</span>
                            </span>
                          </div>

                          {/* Các phân hệ & mục con đã được cấp */}
                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                            <span className="text-[11px] text-gray-500 font-medium">Quyền hạn:</span>
                            {activeSummaries.length === 0 ? (
                              <span className="text-[11px] text-gray-400 italic">(Chưa bật quyền nào)</span>
                            ) : (
                              activeSummaries.map(item => (
                                <span key={item.id} className="bg-[#00bfa5] text-white text-[10px] font-medium px-2 py-0.5 rounded shadow-2xs">
                                  {item.text}
                                </span>
                              ))
                            )}
                            {group.description && (
                              <span className="text-[11px] text-gray-400 ml-1 hidden sm:inline">• {group.description}</span>
                            )}
                          </div>
                        </div>

                        {/* CÁC THAO TÁC CỦA NHÓM: SỬA QUYỀN, KHÓA/MỞ KHÓA NHÓM, XÓA NHÓM */}
                        {(canEdit || canDelete) && (
                          <div className="flex items-center gap-2 self-start lg:self-center shrink-0 flex-nowrap pt-1 lg:pt-0">
                            {canEdit && (
                              <>
                                {/* Sửa quyền nhóm */}
                                <button
                                  type="button"
                                  onClick={() => handleStartEditRole(group)}
                                  className="text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-3 py-1.5 rounded-xl transition inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                                  title="Sửa quyền hạn của nhóm"
                                >
                                  <Edit3 className="w-3.5 h-3.5 shrink-0" />
                                  <span>Sửa quyền</span>
                                </button>

                                {/* Khóa / Mở khóa nhóm */}
                                <button
                                  type="button"
                                  onClick={() => requestToggleLockRole(group)}
                                  className={`text-xs font-bold px-3 py-1.5 rounded-xl transition inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border ${
                                    group.isLocked
                                      ? 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border-emerald-300'
                                      : 'text-amber-700 bg-amber-50 hover:bg-amber-100 border-amber-300'
                                  }`}
                                  title={group.isLocked ? "Mở khóa nhóm quyền" : "Khóa nhóm quyền"}
                                >
                                  {group.isLocked ? (
                                    <>
                                      <Unlock className="w-3.5 h-3.5 shrink-0" />
                                      <span>Mở khóa nhóm</span>
                                    </>
                                  ) : (
                                    <>
                                      <Lock className="w-3.5 h-3.5 shrink-0" />
                                      <span>Khóa nhóm</span>
                                    </>
                                  )}
                                </button>
                              </>
                            )}

                            {/* Xóa nhóm */}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => requestDeleteRole(group)}
                                className="text-xs font-bold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 px-3 py-1.5 rounded-xl transition inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                                title="Xóa nhóm quyền"
                              >
                                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                                <span>Xóa nhóm</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {/* DANH SÁCH NHÂN VIÊN THUỘC NHÓM QUYỀN NÀY */}
                      <div className="divide-y divide-gray-100">
                        {members.length === 0 ? (
                          <div className="p-6 text-center bg-gray-50/40">
                            <p className="text-xs text-gray-400 italic">
                              Chưa có nhân viên nào trong nhóm này.
                            </p>
                          </div>
                        ) : (
                          members.map((st, idx) => (
                            <div key={`${st.id || 'member'}-${idx}`} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-gray-50/60 transition">
                              <div className="flex items-center gap-3">
                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm ${
                                  st.isLocked ? 'bg-gray-200 text-gray-500' : 'bg-teal-100 text-teal-800'
                                }`}>
                                  {(st.name || st.phone || st.email || 'NV').charAt(0).toUpperCase()}
                                </div>
                                <div>
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                                      {getStaffCode(st)}
                                    </span>
                                    <span className={`font-bold text-sm ${st.isLocked ? 'text-gray-500 line-through' : 'text-gray-900'}`}>
                                      {st.name || 'Nhân viên'}
                                    </span>
                                    <span className="bg-teal-50 text-teal-700 border border-teal-200 text-[10px] font-bold px-1.5 py-0.2 rounded">
                                      {group.name}
                                    </span>

                                    {/* Trạng thái nhân viên */}
                                    {st.isLocked ? (
                                      <span className="text-[10px] font-bold text-red-700 bg-red-50 border border-red-200 px-1.5 py-0.2 rounded flex items-center gap-0.5">
                                        <Lock className="w-2.5 h-2.5" />
                                        <span>Đã khóa tài khoản</span>
                                      </span>
                                    ) : group.isLocked ? (
                                      <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.2 rounded flex items-center gap-0.5">
                                        <Lock className="w-2.5 h-2.5" />
                                        <span>Bị khóa theo nhóm</span>
                                      </span>
                                    ) : (
                                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded">
                                        Hoạt động
                                      </span>
                                    )}
                                  </div>

                                  <div className="text-xs text-gray-500 font-mono flex items-center gap-2 mt-0.5 flex-wrap">
                                    {st.phone && <span>SĐT: {st.phone}</span>}
                                    {st.email && !st.email.includes('@staff.shopsinhvien.vn') && (
                                      <>
                                        {st.phone && <span>•</span>}
                                        <span>Gmail: {st.email}</span>
                                      </>
                                    )}
                                      <span>•</span>
                                      <span>Tham gia: {formatDateVN(st.createdAt, st.id)}</span>
                                    </div>
                                  </div>
                                </div>

                              {/* THAO TÁC TRÊN NHÂN VIÊN: KHÓA/MỞ KHÓA, XÓA */}
                              {(canEdit || canDelete) && (
                                <div className="flex items-center gap-2 self-end sm:self-center">
                                  {/* Nút Khóa / Mở khóa nhân viên */}
                                  {canEdit && (
                                    <button
                                      type="button"
                                      onClick={() => requestToggleLockStaff(st)}
                                      className={`text-xs font-semibold px-2.5 py-1 rounded-lg transition flex items-center gap-1 cursor-pointer border ${
                                        st.isLocked
                                          ? 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border-emerald-300'
                                          : 'text-amber-700 bg-amber-50 hover:bg-amber-100 border-amber-300'
                                      }`}
                                      title={st.isLocked ? "Mở khóa nhân viên" : "Khóa nhân viên"}
                                    >
                                      {st.isLocked ? (
                                        <>
                                          <Unlock className="w-3 h-3 text-emerald-600" />
                                          <span>Mở khóa</span>
                                        </>
                                      ) : (
                                        <>
                                          <Lock className="w-3 h-3 text-amber-600" />
                                          <span>Khóa</span>
                                        </>
                                      )}
                                    </button>
                                  )}

                                  {/* Nút Xóa nhân viên */}
                                  {canDelete && (
                                    <button
                                      type="button"
                                      onClick={() => requestDeleteStaff(st)}
                                      className="bg-[#ef5350] hover:bg-[#e53935] text-white px-2.5 py-1 rounded-lg flex items-center gap-1 text-xs font-bold transition cursor-pointer"
                                      title="Xóa nhân viên khỏi nhóm"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                      <span>Xóa</span>
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  );
                })
              )}

              {/* 3. NHÂN SỰ CHƯA ĐƯỢC GÁN VÀO NHÓM CỤ THỂ (NẾU CÓ) */}
              {groupedStaffData.unassignedMembers.length > 0 && (
                <div className="border border-amber-200 rounded-2xl overflow-hidden bg-white shadow-2xs">
                  <div className="bg-amber-50 px-5 py-3 border-b border-amber-200 flex items-center justify-between">
                    <h4 className="font-bold text-amber-900 text-sm flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-600" />
                      <span>Nhân sự chưa phân nhóm quyền rõ ràng ({groupedStaffData.unassignedMembers.length})</span>
                    </h4>
                  </div>
                  <div className="divide-y divide-gray-100">
                    {groupedStaffData.unassignedMembers.map((st, idx) => (
                      <div key={`${st.id || 'unassigned'}-${idx}`} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                              {getStaffCode(st)}
                            </span>
                            <span className="font-bold text-gray-900 text-sm">{st.name || st.email}</span>
                            {st.isLocked && (
                              <span className="text-[10px] font-bold text-red-700 bg-red-50 border border-red-200 px-1.5 py-0.2 rounded">
                                Đã khóa
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-gray-500 font-mono mt-0.5">{st.phone || st.email}</p>
                        </div>
                        {(canEdit || canDelete) && (
                          <div className="flex items-center gap-2 self-end sm:self-center">
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => requestToggleLockStaff(st)}
                                className={`text-xs font-semibold px-2.5 py-1 rounded-lg transition flex items-center gap-1 cursor-pointer border ${
                                  st.isLocked
                                    ? 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border-emerald-300'
                                    : 'text-amber-700 bg-amber-50 hover:bg-amber-100 border-amber-300'
                                }`}
                              >
                                {st.isLocked ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                                <span>{st.isLocked ? 'Mở khóa' : 'Khóa'}</span>
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => requestDeleteStaff(st)}
                                className="bg-[#ef5350] hover:bg-[#e53935] text-white px-2.5 py-1 rounded-lg flex items-center gap-1 text-xs font-bold transition cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Xóa</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

          {/* MÀN HÌNH TẠO / SỬA NHÓM NHÂN VIÊN (CHUẨN ẢNH 3 - ĐÚNG CHỨC NĂNG ADMIN) */}
          {permScreen === 'create_role' && (
            <div className="space-y-4">
              {/* Header Bar */}
              <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-gray-900">
                    {editingGroupId ? 'Sửa nhóm nhân viên' : 'Thêm nhóm nhân viên'}
                  </h2>
                  <p className="text-xs text-gray-500">
                    Cấu hình quyền xem, chỉnh sửa, xóa và thêm mới cho từng phân hệ chức năng thực tế trong cửa hàng
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPermScreen('roles_table')}
                  className="bg-gray-100 hover:bg-gray-200 border border-gray-300 text-gray-700 text-xs font-medium px-3 py-1.5 rounded-xl transition flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Quay lại</span>
                </button>
              </div>

              {/* Form Card */}
              <div className="border border-gray-200 rounded-2xl p-5 sm:p-7 bg-white shadow-2xs">
                {/* Tên nhóm */}
                <div className="space-y-4 mb-6">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Đặt tên của nhóm: <span className="text-red-500">(*)</span>
                    </label>
                    <input
                      type="text"
                      value={roleGroupName}
                      onChange={e => setRoleGroupName(e.target.value)}
                      placeholder="VD: Quản trị đơn hàng, Nhân viên bán hàng, Kho vận..."
                      className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm text-gray-800 focus:outline-none focus:border-[#00bfa5] focus:ring-1 focus:ring-[#00bfa5]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Mô tả nhiệm vụ nhóm (Tùy chọn):
                    </label>
                    <input
                      type="text"
                      value={roleGroupDesc}
                      onChange={e => setRoleGroupDesc(e.target.value)}
                      placeholder="VD: Tiếp nhận xử lý đơn hàng và bàn giao cho đơn vị vận chuyển..."
                      className="w-full border border-gray-300 rounded-xl px-3 py-2 text-xs text-gray-800 focus:outline-none focus:border-[#00bfa5]"
                    />
                  </div>
                </div>

                {/* MA TRẬN PHÂN QUYỀN THEO PHÂN HỆ & MỤC CON THỰC TẾ */}
                <div className="space-y-3.5 pt-4 border-t border-gray-200/80">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-1">
                    <div className="text-xs font-bold uppercase tracking-wider text-gray-500">
                      Bảng phân quyền chi tiết theo phân hệ và mục con:
                    </div>
                    <span className="text-[11px] text-gray-400">
                      Bật &ldquo;Nhìn thấy&rdquo; ở phần có mục con để mở và phân quyền từng mục con
                    </span>
                  </div>

                  {ADMIN_MODULES.map(module => {
                    const perms = groupPermissions[module.id] || { ...EMPTY_ACTION };
                    const hasChildren = Boolean(module.children && module.children.length > 0);

                    if (hasChildren && module.children) {
                      const activeChildrenCount = module.children.filter(c =>
                        hasAnyAction(groupPermissions[c.id])
                      ).length;
                      const allChildrenViewed = module.children.every(c => Boolean(groupPermissions[c.id]?.view));

                      return (
                        <div
                          key={module.id}
                          className={`rounded-xl border transition overflow-hidden ${
                            perms.view
                              ? 'border-teal-200 bg-teal-50/20'
                              : 'border-gray-100 hover:border-gray-200 hover:bg-gray-50/70'
                          }`}
                        >
                          {/* Hàng cha: chỉ hiển thị nút tích Nhìn thấy */}
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between py-3 px-3.5 gap-2.5">
                            <div className="flex items-start gap-2.5 min-w-0">
                              <span className="mt-0.5 text-gray-400 shrink-0">
                                {perms.view ? (
                                  <ChevronDown className="w-4 h-4 text-[#00bfa5]" />
                                ) : (
                                  <ChevronRight className="w-4 h-4" />
                                )}
                              </span>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-bold text-xs sm:text-sm text-gray-900">
                                    {module.label}
                                  </span>
                                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                                    perms.view && activeChildrenCount > 0
                                      ? 'bg-[#00bfa5]/15 text-[#00796b]'
                                      : 'bg-gray-100 text-gray-500'
                                  }`}>
                                    {perms.view
                                      ? `Đã chọn ${activeChildrenCount}/${module.children.length} mục con`
                                      : `${module.children.length} mục con`}
                                  </span>
                                </div>
                                <span className="text-[11px] text-gray-400 block mt-0.5">
                                  {module.desc}
                                </span>
                              </div>
                            </div>

                            {/* Chỉ 1 tích Nhìn thấy ở hàng cha */}
                            <div className="flex items-center gap-3 pl-6 sm:pl-0 shrink-0">
                              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                                <button
                                  type="button"
                                  onClick={() => handleToggleParentVisibility(module)}
                                  className={`w-9 h-5 flex items-center rounded-full p-0.5 transition-colors duration-200 ease-in-out cursor-pointer ${
                                    perms.view ? 'bg-[#00bfa5]' : 'bg-gray-300'
                                  }`}
                                >
                                  <div
                                    className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform duration-200 ease-in-out ${
                                      perms.view ? 'translate-x-4' : 'translate-x-0'
                                    }`}
                                  />
                                </button>
                                <span className="text-xs text-gray-700 font-semibold">Nhìn thấy</span>
                              </label>
                            </div>
                          </div>

                          {/* Danh sách mục con hiện ra sau khi tích Nhìn thấy */}
                          {perms.view && (
                            <div className="border-t border-teal-100 bg-white/90 px-3.5 py-2.5 sm:pl-10 space-y-2">
                              <div className="flex items-center justify-between gap-2 pb-1">
                                <span className="text-[11px] font-bold text-teal-800">
                                  Phân quyền chi tiết các mục con:
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleToggleAllSubModules(module)}
                                  className="text-[11px] font-bold text-[#009688] hover:underline cursor-pointer"
                                >
                                  {allChildrenViewed ? 'Bỏ chọn tất cả mục con' : 'Chọn xem tất cả mục con'}
                                </button>
                              </div>

                              {activeChildrenCount === 0 && (
                                <p className="text-[11px] text-amber-600 font-medium bg-amber-50 border border-amber-200/80 rounded-lg px-2.5 py-1.5">
                                  Hãy bật ít nhất 1 mục con bên dưới để nhân viên thấy mục này trong menu quản trị.
                                </p>
                              )}

                              <div className="space-y-1.5">
                                {module.children.map(child => {
                                  const childPerms = groupPermissions[child.id] || { ...EMPTY_ACTION };
                                  return (
                                    <div
                                      key={child.id}
                                      className="flex flex-col lg:flex-row lg:items-center py-2 px-3 rounded-lg border border-gray-100 bg-gray-50/60 hover:bg-gray-50 transition gap-2.5"
                                    >
                                      <div className="lg:w-72 shrink-0">
                                        <span className="font-semibold text-xs text-gray-800 block">
                                          • {child.label}
                                        </span>
                                        <span className="text-[11px] text-gray-400 block line-clamp-1 pl-2.5">
                                          {child.desc}
                                        </span>
                                      </div>

                                      {/* 4 Công tắc cho từng mục con: Nhìn thấy, Chỉnh sửa, Xóa, Thêm mới */}
                                      <div className="flex flex-wrap items-center gap-4 sm:gap-6 flex-1 pl-2.5 lg:pl-0">
                                        {(
                                          [
                                            { key: 'view', label: 'Nhìn thấy' },
                                            { key: 'edit', label: 'Chỉnh sửa' },
                                            { key: 'delete', label: 'Xóa' },
                                            { key: 'create', label: 'Thêm mới' }
                                          ] as const
                                        ).map(act => (
                                          <label key={act.key} className="inline-flex items-center gap-2 cursor-pointer select-none">
                                            <button
                                              type="button"
                                              onClick={() => handleTogglePermission(child.id, act.key, module.id)}
                                              className={`w-8 h-[18px] flex items-center rounded-full p-0.5 transition-colors duration-200 ease-in-out cursor-pointer ${
                                                childPerms[act.key] ? 'bg-[#00bfa5]' : 'bg-gray-300'
                                              }`}
                                            >
                                              <div
                                                className={`bg-white w-3.5 h-3.5 rounded-full shadow-md transform transition-transform duration-200 ease-in-out ${
                                                  childPerms[act.key] ? 'translate-x-3.5' : 'translate-x-0'
                                                }`}
                                              />
                                            </button>
                                            <span className="text-xs text-gray-700 font-medium">{act.label}</span>
                                          </label>
                                        ))}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    }

                    // Phân hệ không có mục con (VD: Phân quyền nhân viên) -> Hiện luôn 4 tích
                    return (
                      <div
                        key={module.id}
                        className="flex flex-col lg:flex-row lg:items-center py-3 px-3.5 rounded-xl border border-gray-100 hover:border-gray-200 hover:bg-gray-50/70 transition gap-2.5"
                      >
                        <div className="lg:w-80 shrink-0">
                          <span className="font-bold text-xs sm:text-sm text-gray-900 block">
                            {module.label}
                          </span>
                          <span className="text-[11px] text-gray-400 block line-clamp-1">
                            {module.desc}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-5 sm:gap-7 flex-1">
                          {(
                            [
                              { key: 'view', label: 'Nhìn thấy' },
                              { key: 'edit', label: 'Chỉnh sửa' },
                              { key: 'delete', label: 'Xóa' },
                              { key: 'create', label: 'Thêm mới' }
                            ] as const
                          ).map(act => (
                            <label key={act.key} className="inline-flex items-center gap-2 cursor-pointer select-none">
                              <button
                                type="button"
                                onClick={() => handleTogglePermission(module.id, act.key)}
                                className={`w-9 h-5 flex items-center rounded-full p-0.5 transition-colors duration-200 ease-in-out cursor-pointer ${
                                  perms[act.key] ? 'bg-[#00bfa5]' : 'bg-gray-300'
                                }`}
                              >
                                <div
                                  className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform duration-200 ease-in-out ${
                                    perms[act.key] ? 'translate-x-4' : 'translate-x-0'
                                  }`}
                                />
                              </button>
                              <span className="text-xs text-gray-700 font-medium">{act.label}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Các nút lưu & hủy căn lề phải */}
                <div className="mt-8 pt-5 border-t border-gray-100 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setPermScreen('roles_table')}
                    className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveRoleGroup}
                    className="bg-[#ea580c] hover:bg-[#d9480f] text-white px-6 py-2.5 rounded-xl text-sm font-semibold transition shadow-sm cursor-pointer"
                  >
                    {editingGroupId ? 'Lưu thay đổi nhóm quyền' : 'Lưu nhóm nhân viên'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* MÀN HÌNH THÊM NHÂN VIÊN MỚI (CHUẨN ĐĂNG KÝ TÀI KHOẢN 3 BƯỚC: CHỌN SĐT/GMAIL -> OTP -> HỌ TÊN, MẬT KHẨU & PHÂN QUYỀN) */}
          {permScreen === 'add_staff' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-gray-900">
                    Thêm nhân viên mới (Tạo tài khoản nhân viên)
                  </h2>
                  <p className="text-xs text-gray-500">
                    {staffRegStep === 'method_input' && 'Bước 1: Chọn đăng ký bằng Số điện thoại hoặc Gmail và nhận mã OTP xác thực'}
                    {staffRegStep === 'verify_otp' && `Bước 2: Nhập mã OTP 6 số vừa gửi về ${staffRegMethod === 'phone' ? 'Số điện thoại' : 'Gmail'} nhân viên`}
                    {staffRegStep === 'details' && 'Bước 3: Điền Họ, Tên, tạo Mật khẩu và chọn Nhóm vai trò phân quyền'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    resetStaffRegForm();
                    setPermScreen('roles_table');
                  }}
                  className="bg-gray-100 hover:bg-gray-200 border border-gray-300 text-gray-700 text-xs font-medium px-3 py-1.5 rounded-xl transition flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Quay lại</span>
                </button>
              </div>

              <div className="w-full max-w-4xl mx-auto space-y-5">
                {/* Thanh tiến trình 3 bước */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { key: 'method_input', num: 1, label: 'SĐT / Gmail' },
                    { key: 'verify_otp', num: 2, label: 'Xác thực OTP' },
                    { key: 'details', num: 3, label: 'Thông tin & Quyền' }
                  ].map((step) => {
                    const stepIdx = staffRegStep === 'method_input' ? 1 : staffRegStep === 'verify_otp' ? 2 : 3;
                    const isActive = step.num === stepIdx;
                    const isDone = step.num < stepIdx;
                    return (
                      <div
                        key={step.key}
                        className={`px-4 py-3 rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-center sm:justify-start gap-2.5 transition ${
                          isDone
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : isActive
                            ? 'bg-teal-50 border-[#00bfa5] text-teal-900 shadow-2xs'
                            : 'bg-gray-50 border-gray-200 text-gray-400'
                        }`}
                      >
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${
                            isDone
                              ? 'bg-emerald-600 text-white'
                              : isActive
                              ? 'bg-[#00bfa5] text-white'
                              : 'bg-gray-200 text-gray-500'
                          }`}
                        >
                          {isDone ? <Check className="w-3.5 h-3.5" /> : step.num}
                        </span>
                        <span className="truncate">{step.label}</span>
                      </div>
                    );
                  })}
                </div>

                <div className="w-full border border-gray-200 rounded-2xl p-6 sm:p-8 bg-white shadow-2xs">
                {/* BƯỚC 1: CHỌN PHƯƠNG THỨC (TÍCH CHỌN SĐT HOẶC GMAIL) & GỬI OTP */}
                {staffRegStep === 'method_input' && (
                  <form
                    onSubmit={e => {
                      e.preventDefault();
                      handleSendStaffOtp();
                    }}
                    className="space-y-5"
                  >
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-2.5">
                        Chọn hình thức tạo tài khoản nhân viên <span className="text-red-500">(*)</span>
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setStaffRegMethod('phone');
                            setStaffRegError('');
                          }}
                          className={`p-4 rounded-2xl border-2 text-left transition flex items-start gap-3 cursor-pointer ${
                            staffRegMethod === 'phone'
                              ? 'border-[#00bfa5] bg-teal-50/60 shadow-xs'
                              : 'border-gray-200 bg-gray-50/70 hover:bg-white hover:border-gray-300'
                          }`}
                        >
                          <div
                            className={`w-5 h-5 rounded-full border-2 mt-0.5 flex items-center justify-center shrink-0 ${
                              staffRegMethod === 'phone' ? 'border-[#00bfa5]' : 'border-gray-300'
                            }`}
                          >
                            {staffRegMethod === 'phone' && <div className="w-2.5 h-2.5 rounded-full bg-[#00bfa5]" />}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-sm font-bold text-gray-900">
                              <Smartphone className="w-4 h-4 text-[#00bfa5]" />
                              <span>Số điện thoại</span>
                            </div>
                            <p className="text-[11px] text-gray-500 mt-0.5">
                              Gửi mã OTP giả lập SMS và đăng nhập bằng SĐT
                            </p>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setStaffRegMethod('gmail');
                            setStaffRegError('');
                          }}
                          className={`p-4 rounded-2xl border-2 text-left transition flex items-start gap-3 cursor-pointer ${
                            staffRegMethod === 'gmail'
                              ? 'border-[#00bfa5] bg-teal-50/60 shadow-xs'
                              : 'border-gray-200 bg-gray-50/70 hover:bg-white hover:border-gray-300'
                          }`}
                        >
                          <div
                            className={`w-5 h-5 rounded-full border-2 mt-0.5 flex items-center justify-center shrink-0 ${
                              staffRegMethod === 'gmail' ? 'border-[#00bfa5]' : 'border-gray-300'
                            }`}
                          >
                            {staffRegMethod === 'gmail' && <div className="w-2.5 h-2.5 rounded-full bg-[#00bfa5]" />}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-sm font-bold text-gray-900">
                              <Mail className="w-4 h-4 text-[#00bfa5]" />
                              <span>Gmail</span>
                            </div>
                            <p className="text-[11px] text-gray-500 mt-0.5">
                              Gửi mã OTP về Gmail và đăng nhập bằng Gmail
                            </p>
                          </div>
                        </button>
                      </div>
                    </div>

                    {staffRegMethod === 'phone' ? (
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1.5 flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5 text-[#00bfa5]" />
                          <span>Số điện thoại nhân viên <span className="text-red-500">(*)</span></span>
                        </label>
                        <input
                          type="tel"
                          value={staffPhone}
                          onChange={e => {
                            setStaffPhone(e.target.value);
                            if (staffRegError) setStaffRegError('');
                          }}
                          placeholder="VD: 0912345678"
                          required
                          className="w-full border border-gray-300 rounded-xl px-3.5 py-2.5 text-sm text-gray-800 focus:outline-none focus:border-[#00bfa5] focus:ring-1 focus:ring-[#00bfa5]"
                        />
                      </div>
                    ) : (
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1.5 flex items-center gap-1.5">
                          <Mail className="w-3.5 h-3.5 text-[#00bfa5]" />
                          <span>Địa chỉ Gmail nhân viên <span className="text-red-500">(*)</span></span>
                        </label>
                        <input
                          type="email"
                          value={staffEmail}
                          onChange={e => {
                            setStaffEmail(e.target.value);
                            if (staffRegError) setStaffRegError('');
                          }}
                          placeholder="VD: nhanvien@gmail.com"
                          required
                          className="w-full border border-gray-300 rounded-xl px-3.5 py-2.5 text-sm text-gray-800 focus:outline-none focus:border-[#00bfa5] focus:ring-1 focus:ring-[#00bfa5]"
                        />
                      </div>
                    )}

                    {staffRegError && (
                      <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-600 text-xs font-semibold">
                        {staffRegError}
                      </div>
                    )}

                    <div className="pt-2 flex items-center gap-3">
                      <button
                        type="submit"
                        disabled={isSendingStaffOtp}
                        className="bg-[#00bfa5] hover:bg-[#00ab94] disabled:opacity-50 text-white px-6 py-2.5 rounded-xl text-sm font-semibold transition shadow-sm flex items-center gap-2 cursor-pointer"
                      >
                        {isSendingStaffOtp ? (
                          <>
                            <RefreshCw className="w-4 h-4 animate-spin" />
                            <span>Đang gửi mã OTP...</span>
                          </>
                        ) : (
                          <span>Gửi mã OTP xác nhận</span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          resetStaffRegForm();
                          setPermScreen('roles_table');
                        }}
                        className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer"
                      >
                        Hủy
                      </button>
                    </div>
                  </form>
                )}

                {/* BƯỚC 2: NHẬP & XÁC THỰC MÃ OTP */}
                {staffRegStep === 'verify_otp' && (
                  <form onSubmit={handleVerifyStaffOtp} className="space-y-4">
                    <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4 text-center space-y-1.5">
                      <p className="text-xs text-gray-600 font-medium">
                        {staffRegMethod === 'phone'
                          ? 'Mã xác thực OTP 6 chữ số đã được tạo cho Số điện thoại:'
                          : 'Mã xác thực OTP 6 chữ số đã được gửi trực tiếp đến Gmail:'}
                      </p>
                      <p className="text-sm font-black text-[#009688]">
                        {staffRegMethod === 'phone' ? staffPhone : staffEmail}
                      </p>
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-gray-200 text-xs font-bold mt-1">
                        <Clock className={`w-3.5 h-3.5 ${staffOtpCountdown <= 30 ? 'text-red-500 animate-pulse' : 'text-gray-500'}`} />
                        <span className={staffOtpCountdown <= 30 ? 'text-red-600 font-black' : 'text-gray-700'}>
                          {staffOtpCountdown > 0
                            ? `Hiệu lực: ${Math.floor(staffOtpCountdown / 60)}:${String(staffOtpCountdown % 60).padStart(2, '0')}`
                            : 'Mã OTP đã hết hạn!'}
                        </span>
                      </div>
                    </div>

                    {/* Khung giả lập chỉ áp dụng cho tin nhắn SMS điện thoại */}
                    {staffOtpSimulator?.show && staffOtpSimulator.method === 'phone' && (
                      <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-200 shadow-xs text-left">
                        <div className="flex items-start justify-between gap-2 mb-1.5">
                          <div className="flex items-center gap-2">
                            <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
                            <span className="text-[11px] font-black uppercase tracking-wider text-amber-900 flex items-center gap-1">
                              <Smartphone className="w-3.5 h-3.5" />
                              <span>{staffOtpSimulator.title}</span>
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setStaffOtpSimulator(null)}
                            className="text-amber-500 hover:text-amber-800 p-1 rounded-lg hover:bg-amber-100 cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                        <p className="text-xs text-amber-800 font-medium">
                          Gửi tới: <strong className="font-bold text-amber-950">{staffOtpSimulator.target}</strong>
                        </p>
                        {staffOtpSimulator.message && (
                          <div className="mt-2 p-2.5 rounded-xl bg-amber-100/70 border border-amber-200/80 text-[11px] text-amber-950 font-semibold leading-relaxed">
                            {staffOtpSimulator.message}
                          </div>
                        )}
                        <div className="mt-2.5 flex items-center justify-between bg-white/95 p-3 rounded-xl border border-amber-200 shadow-2xs gap-2">
                          <div>
                            <div className="text-[10px] text-gray-400 font-black uppercase tracking-wider">Mã xác thực OTP</div>
                            <div className="text-2xl font-black tracking-[0.25em] text-[#009688]">
                              {staffOtpSimulator.code}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(staffOtpSimulator.code).catch(() => {});
                                setStaffOtpCopied(true);
                                setTimeout(() => setStaffOtpCopied(false), 1800);
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                            >
                              {staffOtpCopied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                              <span>{staffOtpCopied ? 'Đã chép' : 'Chép'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setStaffOtpInput(staffOtpSimulator.code)}
                              className="px-3 py-1.5 rounded-lg bg-[#00bfa5] hover:bg-[#00ab94] text-white text-xs font-bold cursor-pointer"
                            >
                              Điền nhanh
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1.5 text-center">
                        Nhập mã OTP gồm 6 chữ số
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={6}
                        autoFocus
                        value={staffOtpInput}
                        onChange={e => {
                          setStaffOtpInput(e.target.value.replace(/\D/g, ''));
                          if (staffRegError) setStaffRegError('');
                        }}
                        placeholder="••••••"
                        className="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-300 focus:border-[#00bfa5] focus:bg-white outline-none font-black text-2xl text-center tracking-[0.4em]"
                      />
                    </div>

                    {staffRegError && (
                      <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-600 text-xs font-semibold text-center">
                        {staffRegError}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={isVerifyingStaffOtp}
                      className="w-full bg-[#00bfa5] hover:bg-[#00ab94] disabled:opacity-50 text-white py-2.5 rounded-xl text-sm font-semibold transition shadow-sm flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {isVerifyingStaffOtp ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>Đang xác thực OTP...</span>
                        </>
                      ) : (
                        <span>Xác nhận OTP & Tiếp tục</span>
                      )}
                    </button>

                    <div className="flex items-center justify-between pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setStaffRegError('');
                          setStaffOtpSimulator(null);
                          setStaffRegStep('method_input');
                        }}
                        className="text-xs font-semibold text-gray-500 hover:text-gray-800 flex items-center gap-1 cursor-pointer"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Đổi {staffRegMethod === 'phone' ? 'SĐT' : 'Gmail'} khác</span>
                      </button>

                      <button
                        type="button"
                        disabled={staffOtpResendCountdown > 0 || isSendingStaffOtp}
                        onClick={() => handleSendStaffOtp()}
                        className="text-xs font-bold text-[#009688] hover:underline disabled:opacity-50 disabled:no-underline flex items-center gap-1 cursor-pointer"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isSendingStaffOtp ? 'animate-spin' : ''}`} />
                        <span>
                          {staffOtpResendCountdown > 0 ? `Gửi lại sau (${staffOtpResendCountdown}s)` : 'Gửi lại mã OTP'}
                        </span>
                      </button>
                    </div>
                  </form>
                )}

                {/* BƯỚC 3: ĐIỀN HỌ, TÊN, MẬT KHẨU (2 LẦN) & CHỌN NHÓM VAI TRÒ */}
                {staffRegStep === 'details' && (
                  <form onSubmit={handleSaveStaff} className="space-y-4">
                    <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-center gap-2 text-xs font-bold text-emerald-800">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>
                        Đã xác thực OTP cho {staffRegMethod === 'phone' ? `SĐT: ${staffPhone}` : `Gmail: ${staffEmail}`}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                          Họ <span className="text-red-500">(*)</span>
                        </label>
                        <input
                          type="text"
                          value={staffLastName}
                          onChange={e => {
                            setStaffLastName(e.target.value);
                            if (staffRegError) setStaffRegError('');
                          }}
                          placeholder="VD: Nguyễn"
                          required
                          className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm text-gray-800 focus:outline-none focus:border-[#00bfa5] focus:ring-1 focus:ring-[#00bfa5]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                          Tên <span className="text-red-500">(*)</span>
                        </label>
                        <input
                          type="text"
                          value={staffFirstName}
                          onChange={e => {
                            setStaffFirstName(e.target.value);
                            if (staffRegError) setStaffRegError('');
                          }}
                          placeholder="VD: Văn A"
                          required
                          className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm text-gray-800 focus:outline-none focus:border-[#00bfa5] focus:ring-1 focus:ring-[#00bfa5]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                          Mật khẩu đăng nhập <span className="text-red-500">(*)</span>
                        </label>
                        <div className="relative">
                          <input
                            type={showPassword ? 'text' : 'password'}
                            name="new_staff_pwd"
                            autoComplete="new-password"
                            value={staffPassword}
                            onChange={e => {
                              setStaffPassword(e.target.value);
                              if (staffRegError) setStaffRegError('');
                            }}
                            placeholder="Tối thiểu 6 ký tự"
                            required
                            className="w-full border border-gray-300 rounded-xl px-3 py-2 pr-10 text-sm text-gray-800 focus:outline-none focus:border-[#00bfa5] focus:ring-1 focus:ring-[#00bfa5]"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(p => !p)}
                            className="absolute right-3 top-2.5 text-gray-400 hover:text-gray-600 cursor-pointer"
                          >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                          Nhập lại mật khẩu <span className="text-red-500">(*)</span>
                        </label>
                        <div className="relative">
                          <input
                            type={showConfirmPassword ? 'text' : 'password'}
                            name="new_staff_confirm_pwd"
                            autoComplete="new-password"
                            value={staffConfirmPassword}
                            onChange={e => {
                              setStaffConfirmPassword(e.target.value);
                              if (staffRegError) setStaffRegError('');
                            }}
                            placeholder="Nhập lại mật khẩu"
                            required
                            className="w-full border border-gray-300 rounded-xl px-3 py-2 pr-10 text-sm text-gray-800 focus:outline-none focus:border-[#00bfa5] focus:ring-1 focus:ring-[#00bfa5]"
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirmPassword(p => !p)}
                            className="absolute right-3 top-2.5 text-gray-400 hover:text-gray-600 cursor-pointer"
                          >
                            {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                        Quyền hạn truy cập (Nhóm vai trò) <span className="text-red-500">(*)</span>
                      </label>
                      <select
                        value={selectedRoleGroupName}
                        onChange={e => setSelectedRoleGroupName(e.target.value)}
                        required
                        className="w-full border border-gray-300 rounded-xl px-3 py-2.5 text-sm text-gray-800 bg-white focus:outline-none focus:border-[#00bfa5] focus:ring-1 focus:ring-[#00bfa5] cursor-pointer"
                      >
                        {customRoleGroups.map(grp => (
                          <option key={grp.id} value={grp.name}>
                            {grp.name}
                          </option>
                        ))}
                      </select>

                      {(() => {
                        const chosenGrp = customRoleGroups.find(g => g.name === selectedRoleGroupName);
                        if (!chosenGrp) return null;
                        const hydratedChosen = hydrateGroupPermissions(chosenGrp.permissions);
                        const activeLabels: { id: string; text: string }[] = [];
                        ADMIN_MODULES.forEach(mod => {
                          if (!mod.children || mod.children.length === 0) {
                            if (hasAnyAction(hydratedChosen[mod.id])) {
                              activeLabels.push({ id: mod.id, text: mod.label.replace(':', '') });
                            }
                            return;
                          }
                          if (!hydratedChosen[mod.id]?.view) return;
                          const activeKids = mod.children.filter(c => hasAnyAction(hydratedChosen[c.id]));
                          if (activeKids.length === 0) return;
                          activeKids.forEach(kid => {
                            activeLabels.push({
                              id: kid.id,
                              text: `${mod.tag}: ${kid.label}`
                            });
                          });
                        });
                        return (
                          <div className="mt-2 p-3 rounded-xl bg-gray-50 border border-gray-200/80">
                            <p className="text-[11px] font-semibold text-gray-600 mb-1.5">
                              Chức năng nhân viên được sử dụng trong Kênh bán hàng:
                            </p>
                            {activeLabels.length === 0 ? (
                              <span className="text-[11px] text-amber-600 italic">Nhóm này chưa được bật quyền nào.</span>
                            ) : (
                              <div className="flex flex-wrap gap-1.5">
                                {activeLabels.map(item => (
                                  <span key={item.id} className="bg-[#00bfa5] text-white text-[10px] font-medium px-2 py-0.5 rounded">
                                    {item.text}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>

                    {staffRegError && (
                      <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-600 text-xs font-semibold">
                        {staffRegError}
                      </div>
                    )}

                    <div className="pt-3 flex items-center gap-3">
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="bg-[#00bfa5] hover:bg-[#00ab94] disabled:opacity-50 text-white px-6 py-2.5 rounded-xl text-sm font-semibold transition shadow-sm cursor-pointer"
                      >
                        {isSubmitting ? 'Đang tạo tài khoản...' : 'Xác nhận & Tạo tài khoản nhân viên'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          resetStaffRegForm();
                          setPermScreen('roles_table');
                        }}
                        className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer"
                      >
                        Hủy
                      </button>
                    </div>
                  </form>
                )}
                </div>
              </div>
            </div>
          )}
    </div>
  );
};

