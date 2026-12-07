import { safeGetItem } from './storage';

export interface BlacklistConfig {
  enabled: boolean;
  matchType: 'OR' | 'AND';
  condFailedCountEnabled: boolean;
  condFailedCount: number;
  condFailedAmountEnabled: boolean;
  condFailedAmount: number;
  condFailedRateEnabled: boolean;
  condFailedRate: number;
  condFailedRateMinOrders: number;
  action: 'disable_cod' | 'staff_alert' | 'block_website';
}

export const DEFAULT_BLACKLIST_CONFIG: BlacklistConfig = {
  enabled: true,
  matchType: 'OR',
  condFailedCountEnabled: true,
  condFailedCount: 3,
  condFailedAmountEnabled: true,
  condFailedAmount: 1000000,
  condFailedRateEnabled: true,
  condFailedRate: 40,
  condFailedRateMinOrders: 5,
  action: 'disable_cod'
};

export const getBlacklistConfig = (): BlacklistConfig => {
  try {
    const saved = safeGetItem('shopee_blacklist_config');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return { ...DEFAULT_BLACKLIST_CONFIG, ...parsed };
      }
    }
  } catch {
    /* ignore */
  }
  return DEFAULT_BLACKLIST_CONFIG;
};

export interface BlacklistCheckResult {
  isBlacklisted: boolean;
  action: 'disable_cod' | 'staff_alert' | 'block_website' | null;
  reasons: string[];
  failedCount: number;
  failedAmount: number;
  failureRate: number;
  totalOrders: number;
}

export const isOrderFailedOrBoomed = (order: any): boolean => {
  if (!order) return false;
  return Boolean(order.isBoomed) ||
    order.status === 'Giao không thành công' ||
    order.status === 'Giao hàng không thành công' ||
    order.status === 'Giao thất bại' ||
    order.status === 'Boom hàng' ||
    Boolean(order.failedDeliveryReason) ||
    (typeof order.cancelReason === 'string' && order.cancelReason.toLowerCase().includes('boom'));
};

export const checkCustomerBlacklistStatus = (
  identifiers: { phone?: string; email?: string; userId?: string; name?: string },
  orders: any[],
  customConfig?: BlacklistConfig
): BlacklistCheckResult => {
  const config = customConfig || getBlacklistConfig();
  const reasons: string[] = [];

  const rawPhone = identifiers.phone ? String(identifiers.phone).replace(/\D/g, '') : '';
  const email = (identifiers.email || '').toLowerCase().trim();
  const userId = identifiers.userId ? String(identifiers.userId).trim() : '';

  // 1. Check manual flagged status
  let isManualBlacklist = false;
  try {
    const rawFlagged = JSON.parse(safeGetItem('shop_flagged_users') || '{}');
    const flagged = rawFlagged && typeof rawFlagged === 'object' && !Array.isArray(rawFlagged) ? rawFlagged : {};
    const keysToCheck = [userId, rawPhone, email, identifiers.phone, identifiers.name].filter(Boolean) as string[];
    for (const k of keysToCheck) {
      if (flagged[k]?.status === 'blacklist') {
        isManualBlacklist = true;
        reasons.push(flagged[k].note || 'Khách hàng bị đưa vào Danh sách đen thủ công bởi Quản lý shop');
        break;
      }
    }
  } catch {
    /* ignore */
  }

  // 2. Filter matching orders for this customer
  const customerOrders = orders.filter(o => {
    if (!o) return false;
    const oUserId = o.userId ? String(o.userId).trim() : '';
    if (userId && oUserId && userId !== 'guest' && oUserId === userId) return true;

    const cust = o.customer || {};
    const oPhone = String(cust.phone || o.phone || o.shippingAddress?.phone || '').replace(/\D/g, '');
    if (rawPhone && oPhone && (rawPhone === oPhone || (rawPhone.length >= 9 && oPhone.endsWith(rawPhone.slice(-9))))) return true;

    const oEmail = String(cust.email || o.email || o.shippingAddress?.email || '').toLowerCase().trim();
    if (email && oEmail && email === oEmail) return true;

    return false;
  });

  const totalOrders = customerOrders.length;
  let failedCount = 0;
  let failedAmount = 0;

  customerOrders.forEach(o => {
    if (isOrderFailedOrBoomed(o)) {
      failedCount += 1;
      failedAmount += Number(o.total || 0);
    }
  });

  const failureRate = totalOrders > 0 ? Math.round((failedCount / totalOrders) * 100) : 0;

  let isAutoBlacklisted = false;
  if (config.enabled) {
    const cond1 = config.condFailedCountEnabled && failedCount >= config.condFailedCount;
    if (cond1) {
      reasons.push(`Số đơn giao thất bại ${failedCount} >= ${config.condFailedCount} đơn`);
    }

    const cond2 = config.condFailedAmountEnabled && failedAmount >= config.condFailedAmount;
    if (cond2) {
      reasons.push(`Tổng tiền đơn thất bại ${failedAmount.toLocaleString('vi-VN')}đ >= ${config.condFailedAmount.toLocaleString('vi-VN')}đ`);
    }

    const cond3 = config.condFailedRateEnabled && totalOrders >= config.condFailedRateMinOrders && failureRate >= config.condFailedRate;
    if (cond3) {
      reasons.push(`Tỷ lệ thất bại ${failureRate}% >= ${config.condFailedRate}% (tổng ${totalOrders} đơn)`);
    }

    if (config.matchType === 'OR') {
      isAutoBlacklisted = Boolean(cond1 || cond2 || cond3);
    } else {
      const anyActive = config.condFailedCountEnabled || config.condFailedAmountEnabled || config.condFailedRateEnabled;
      isAutoBlacklisted = anyActive && (
        (!config.condFailedCountEnabled || cond1) &&
        (!config.condFailedAmountEnabled || cond2) &&
        (!config.condFailedRateEnabled || cond3)
      );
    }
  }

  const isBlacklisted = isManualBlacklist || isAutoBlacklisted;

  return {
    isBlacklisted,
    action: isBlacklisted ? config.action : null,
    reasons,
    failedCount,
    failedAmount,
    failureRate,
    totalOrders
  };
};
