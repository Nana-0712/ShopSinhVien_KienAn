export type VoucherCategoryType = 'product' | 'shipping';

export interface VoucherEvaluationContext {
  orderTotal: number;
  shippingFee?: number;
  items?: any[];
  paymentMethod?: string;
  nowMs?: number;
  userUsedCount?: number;
  userUsageMap?: Record<string, number>;
}

export interface VoucherEligibilityResult {
  category: VoucherCategoryType;
  eligible: boolean;
  reason: string;
  rawDiscount: number;
  discountAmount: number;
  isExpired: boolean;
  isNotStarted: boolean;
  isInactive: boolean;
  isUsedUp: boolean;
  isAccountLimitReached: boolean;
  maxUsagePerCustomer: number;
  userUsedCount: number;
  remainingForUser: number | null;
  isMinOrderMet: boolean;
  isCategoryEligible: boolean;
  isPaymentEligible: boolean;
  isShippingZero: boolean;
  needMore: number;
}

const SHIPPING_VOUCHER_HINT_RE =
  /freeship|free\s*ship|van\s*chuyen|vận\s*chuyển|phi\s*ship|phí\s*ship|giao\s*hang|giao\s*hàng/i;

export const getVoucherCategory = (voucher: any): VoucherCategoryType => {
  if (!voucher) return 'product';
  if (voucher.voucherType === 'shipping' || voucher.voucherType === 'freeship') {
    return 'shipping';
  }
  if (voucher.voucherType === 'product') {
    return 'product';
  }
  const hint = `${voucher.code || ''} ${voucher.name || ''}`;
  return SHIPPING_VOUCHER_HINT_RE.test(hint) ? 'shipping' : 'product';
};

const toSafeTimestampMs = (val: any): number => {
  if (!val) return 0;
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (val instanceof Date) return Number.isNaN(val.getTime()) ? 0 : val.getTime();
  if (typeof val?.toDate === 'function') {
    const d = val.toDate();
    return d instanceof Date && !Number.isNaN(d.getTime()) ? d.getTime() : 0;
  }
  if (typeof val?.seconds === 'number') return val.seconds * 1000;
  const parsed = new Date(val).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
};

export const buildUserVoucherUsageMap = (orders: any[], user: any): Record<string, number> => {
  const counts: Record<string, number> = {};
  if (!user || !user.uid || user.uid === 'guest') return counts;

  const targetUid = String(user.uid);
  const rejoinedMs = user.customerRejoinedAt ? toSafeTimestampMs(user.customerRejoinedAt) : 0;

  (orders || []).forEach((order: any) => {
    if (!order || order.isTestOrder) return;
    if (String(order.userId || '') !== targetUid) return;
    const status = String(order.status || '').trim();
    if (status === 'Đã hủy' || status === 'Đơn hủy') return;

    if (rejoinedMs > 0) {
      const orderMs = toSafeTimestampMs(order.createdAt);
      if (orderMs > 0 && orderMs < rejoinedMs) return;
    }

    const usedCodesInOrder = new Set<string>();
    const prodCode = String(order.voucherCode || order.customer?.voucher || '').trim().toUpperCase();
    const shipCode = String(order.shippingVoucherCode || order.customer?.shippingVoucher || '').trim().toUpperCase();
    if (prodCode) usedCodesInOrder.add(prodCode);
    if (shipCode) usedCodesInOrder.add(shipCode);

    usedCodesInOrder.forEach((code) => {
      counts[code] = (counts[code] || 0) + 1;
    });
  });

  return counts;
};

export const isVoucherExpired = (voucher: any, nowMs: number = Date.now()): boolean => {
  if (!voucher || voucher.noExpiry || !voucher.expiryDate) return false;
  const raw = String(voucher.expiryDate).trim();
  if (!raw) return false;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const endOfDayMs = new Date(`${raw}T23:59:59`).getTime();
    return !Number.isNaN(endOfDayMs) && endOfDayMs < nowMs;
  }
  const ms = new Date(raw).getTime();
  return !Number.isNaN(ms) && ms < nowMs;
};

export const isVoucherNotStarted = (voucher: any, nowMs: number = Date.now()): boolean => {
  if (!voucher || !voucher.startDate) return false;
  const raw = String(voucher.startDate).trim();
  if (!raw) return false;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const startMs = new Date(`${raw}T00:00:00`).getTime();
    return !Number.isNaN(startMs) && startMs > nowMs;
  }
  return false;
};

const getItemCategoryId = (item: any): string =>
  String(item?.product?.category || item?.category || '');

const getItemSubtotal = (item: any): number =>
  (Number(item?.product?.price) || 0) * (Number(item?.quantity) || 0);

export const evaluateVoucher = (
  voucher: any,
  ctx: VoucherEvaluationContext
): VoucherEligibilityResult => {
  const category = getVoucherCategory(voucher);
  const nowMs = ctx.nowMs ?? Date.now();
  const orderTotal = Math.max(0, Number(ctx.orderTotal) || 0);
  const shippingFee = Math.max(0, Number(ctx.shippingFee) || 0);
  const items = Array.isArray(ctx.items) ? ctx.items : [];

  if (!voucher) {
    return {
      category: 'product',
      eligible: false,
      reason: 'Mã ưu đãi không tồn tại',
      rawDiscount: 0,
      discountAmount: 0,
      isExpired: false,
      isNotStarted: false,
      isInactive: false,
      isUsedUp: false,
      isAccountLimitReached: false,
      maxUsagePerCustomer: 0,
      userUsedCount: 0,
      remainingForUser: null,
      isMinOrderMet: false,
      isCategoryEligible: false,
      isPaymentEligible: false,
      isShippingZero: false,
      needMore: 0,
    };
  }

  const isInactive = voucher.status === 'inactive';
  const isExpired = isVoucherExpired(voucher, nowMs);
  const isNotStarted = isVoucherNotStarted(voucher, nowMs);
  const maxUsage = Number(voucher.maxUsage) || 0;
  const usedCount = Number(voucher.usedCount) || 0;
  const isUsedUp = maxUsage > 0 && usedCount >= maxUsage;

  const codeUpper = String(voucher.code || '').trim().toUpperCase();
  const userUsedCount =
    ctx.userUsedCount !== undefined
      ? Math.max(0, Number(ctx.userUsedCount) || 0)
      : codeUpper && ctx.userUsageMap
        ? Math.max(0, Number(ctx.userUsageMap[codeUpper]) || 0)
        : 0;
  const maxUsagePerCustomer = Math.max(0, Number(voucher.maxUsagePerCustomer) || 0);
  const isAccountLimitReached =
    maxUsagePerCustomer > 0 && userUsedCount >= maxUsagePerCustomer;
  const remainingForUser =
    maxUsagePerCustomer > 0 ? Math.max(0, maxUsagePerCustomer - userUsedCount) : null;

  const minOrder = Math.max(0, Number(voucher.minOrder) || 0);
  const isMinOrderMet = orderTotal >= minOrder;
  const needMore = Math.max(0, minOrder - orderTotal);

  const cats = Array.isArray(voucher.applicableCategories)
    ? voucher.applicableCategories.filter(Boolean)
    : ['all'];
  const isAllCategories = cats.length === 0 || cats.includes('all');
  const matchingItems = isAllCategories
    ? items
    : items.filter((item) => cats.includes(getItemCategoryId(item)));
  const isCategoryEligible =
    isAllCategories || items.length === 0 || matchingItems.length > 0;

  const pays = Array.isArray(voucher.applicablePayments)
    ? voucher.applicablePayments.filter(Boolean)
    : ['all'];
  const isPaymentEligible =
    pays.length === 0 ||
    pays.includes('all') ||
    !ctx.paymentMethod ||
    pays.includes(ctx.paymentMethod);

  const isShippingZero = category === 'shipping' && shippingFee <= 0;

  const eligibleProductBase = isAllCategories
    ? orderTotal
    : items.length === 0
      ? orderTotal
      : matchingItems.reduce((sum, it) => sum + getItemSubtotal(it), 0);

  const calcBase = category === 'shipping' ? shippingFee : eligibleProductBase;

  let rawDiscount: number;
  if (voucher.discountType === 'percent') {
    const pct = Math.max(0, Number(voucher.discountPercent) || 0);
    rawDiscount = Math.round((calcBase * pct) / 100);
    if (
      voucher.maxDiscountLimit &&
      voucher.maxDiscount &&
      Number(voucher.maxDiscount) > 0
    ) {
      rawDiscount = Math.min(rawDiscount, Number(voucher.maxDiscount));
    }
  } else {
    rawDiscount = Math.max(0, Number(voucher.discount) || 0);
  }

  let reason = '';
  if (isInactive) reason = 'Mã ưu đãi hiện đang tạm dừng';
  else if (isExpired) reason = 'Mã ưu đãi đã hết hạn sử dụng';
  else if (isNotStarted) reason = 'Mã ưu đãi chưa đến thời gian áp dụng';
  else if (isUsedUp) reason = 'Mã ưu đãi đã hết lượt sử dụng';
  else if (isAccountLimitReached)
    reason = `Tài khoản đã dùng tối đa ${maxUsagePerCustomer} lượt cho mã này (${userUsedCount}/${maxUsagePerCustomer})`;
  else if (!isMinOrderMet)
    reason = `Cần mua thêm ${needMore.toLocaleString('vi-VN')}đ để áp dụng`;
  else if (!isCategoryEligible)
    reason = 'Không áp dụng cho danh mục sản phẩm trong đơn';
  else if (!isPaymentEligible)
    reason = 'Không áp dụng cho phương thức thanh toán đang chọn';
  else if (isShippingZero)
    reason = 'Đơn hàng đã được miễn phí vận chuyển (0đ)';

  const eligible =
    !isInactive &&
    !isExpired &&
    !isNotStarted &&
    !isUsedUp &&
    !isAccountLimitReached &&
    isMinOrderMet &&
    isCategoryEligible &&
    isPaymentEligible &&
    !isShippingZero;

  const cap = category === 'shipping' ? shippingFee : eligibleProductBase;
  const discountAmount = eligible ? Math.max(0, Math.min(cap, rawDiscount)) : 0;

  return {
    category,
    eligible,
    reason,
    rawDiscount,
    discountAmount,
    isExpired,
    isNotStarted,
    isInactive,
    isUsedUp,
    isAccountLimitReached,
    maxUsagePerCustomer,
    userUsedCount,
    remainingForUser,
    isMinOrderMet,
    isCategoryEligible,
    isPaymentEligible,
    isShippingZero,
    needMore,
  };
};

export const getVoucherDiscountAmount = (
  voucher: any,
  orderTotal: number,
  shippingFee: number = 0,
  items?: any[],
  paymentMethod?: string,
  userUsageMap?: Record<string, number>
): number => {
  return evaluateVoucher(voucher, {
    orderTotal,
    shippingFee,
    items,
    paymentMethod,
    userUsageMap,
  }).discountAmount;
};

export interface OptimalVoucherSelection {
  bestProductVoucher: any | null;
  bestProductDiscount: number;
  bestShippingVoucher: any | null;
  bestShippingDiscount: number;
}

export const selectOptimalVouchers = (
  vouchers: any[],
  ctx: VoucherEvaluationContext
): OptimalVoucherSelection => {
  let bestProductVoucher: any | null = null;
  let bestProductDiscount = 0;
  let bestShippingVoucher: any | null = null;
  let bestShippingDiscount = 0;

  (vouchers || []).forEach((v) => {
    if (!v || !v.code) return;
    const evalRes = evaluateVoucher(v, ctx);
    if (!evalRes.eligible || evalRes.discountAmount <= 0) return;

    if (evalRes.category === 'shipping') {
      if (evalRes.discountAmount > bestShippingDiscount) {
        bestShippingDiscount = evalRes.discountAmount;
        bestShippingVoucher = v;
      }
    } else {
      if (evalRes.discountAmount > bestProductDiscount) {
        bestProductDiscount = evalRes.discountAmount;
        bestProductVoucher = v;
      }
    }
  });

  return {
    bestProductVoucher,
    bestProductDiscount,
    bestShippingVoucher,
    bestShippingDiscount,
  };
};
