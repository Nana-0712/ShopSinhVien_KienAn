import { toSafeMs } from './helpers';

export const RECEIPT_CONFIRM_WINDOW_MS = 24 * 60 * 60 * 1000;
export const RETURN_WINDOW_DAYS = 7;
export const RETURN_WINDOW_MS = RETURN_WINDOW_DAYS * 24 * 60 * 60 * 1000;

export const isAwaitingReceiptConfirmation = (order: any): boolean => {
  return order?.status === 'Đã giao đơn hàng';
};

export const isReceiptConfirmedStatus = (status?: unknown): boolean => {
  return status === 'Đã giao' || status === 'Đã giao hàng';
};

export const isOrderCompletedOrDelivered = (order: any): boolean => {
  return isReceiptConfirmedStatus(order?.status);
};

export const getOrderReceiptDeadlineMs = (order: any): number => {
  if (!order) return 0;
  const explicitDeadline = toSafeMs(order.confirmReceiptDeadlineAt);
  if (explicitDeadline > 0) return explicitDeadline;
  const deliveredMs = toSafeMs(order.deliveredAt);
  if (deliveredMs > 0) return deliveredMs + RECEIPT_CONFIRM_WINDOW_MS;
  if (order.status === 'Đã giao đơn hàng') {
    const fallbackBase = toSafeMs(order.updatedAt) || toSafeMs(order.createdAt);
    if (fallbackBase > 0) return fallbackBase + RECEIPT_CONFIRM_WINDOW_MS;
  }
  return 0;
};

export const formatReceiptCountdown = (deadlineMs: number, nowMs: number = Date.now()): string => {
  if (!deadlineMs || deadlineMs <= 0) return '';
  const remaining = Math.max(0, deadlineMs - nowMs);
  const h = Math.floor(remaining / 3600000);
  const m = Math.floor((remaining % 3600000) / 60000);
  const s = Math.floor((remaining % 60000) / 1000);
  return `${String(h).padStart(2, '0')}g ${String(m).padStart(2, '0')}p ${String(s).padStart(2, '0')}s`;
};

export const getOrderReturnAnchorMs = (order: any): number => {
  if (!order || !isReceiptConfirmedStatus(order.status)) return 0;
  const confirmedMs = toSafeMs(order.receivedAt) || toSafeMs(order.autoConfirmedAt);
  if (confirmedMs > 0) return confirmedMs;
  return toSafeMs(order.deliveredAt) || toSafeMs(order.createdAt);
};

export const isWithinOrderReturnWindow = (order: any, nowMs: number = Date.now()): boolean => {
  if (!order || !isReceiptConfirmedStatus(order.status)) return false;
  const anchorMs = getOrderReturnAnchorMs(order);
  if (anchorMs <= 0) return false;
  return (nowMs - anchorMs) <= RETURN_WINDOW_MS;
};

export const getOrderReturnDeadlineMs = (order: any): number => {
  const anchorMs = getOrderReturnAnchorMs(order);
  return anchorMs > 0 ? anchorMs + RETURN_WINDOW_MS : 0;
};

export const isModificationReasonText = (reason?: unknown): boolean => {
  const r = String(reason || '').toLowerCase().trim();
  if (!r) return false;
  return (
    r.includes('thay đổi địa chỉ') ||
    r.includes('đổi địa chỉ') ||
    r.includes('thay đổi sản phẩm') ||
    r.includes('đổi sản phẩm') ||
    r.includes('đổi số lượng') ||
    r.includes('thay đổi số lượng')
  );
};

/**
 * Returns true if the order's only cancel-like metadata is an address/product/quantity
 * modification (and NOT an actual cancellation by customer, admin/staff, or failed delivery).
 */
export const isOrderModificationOnly = (order: any): boolean => {
  if (!order) return false;
  if (order.adminCancelReason || order.failedDeliveryReason || order.isBoomed) return false;
  if (order.modifiedWithoutCancel === true && !order.cancelledByType) return true;
  return isModificationReasonText(order.cancelReason);
};

export const isEffectiveCancelledOrder = (order: any): boolean => {
  if (!order) return false;
  if (order.status !== 'Đã hủy') return false;
  return !isOrderModificationOnly(order);
};

export interface OrderCancelSourceInfo {
  sourceType: 'admin' | 'customer' | 'carrier';
  actorLabel: string;
  reasonLabel: string;
  reasonText: string;
}

export const getOrderCancelSource = (order: any): OrderCancelSourceInfo => {
  const isBoomed =
    order?.status === 'Giao không thành công' ||
    order?.status === 'Giao hàng không thành công' ||
    order?.status === 'Giao thất bại' ||
    order?.status === 'delivery_failed' ||
    Boolean(order?.isBoomed) ||
    Boolean(order?.failedDeliveryReason);

  if (isBoomed) {
    return {
      sourceType: 'carrier',
      actorLabel: order?.cancelledBy || 'Hệ thống / ĐVVC',
      reasonLabel: 'Lý do giao thất bại (ĐVVC / Boom hàng):',
      reasonText: order?.failedDeliveryReason || order?.cancelReason || 'Khách từ chối nhận (Boom hàng)',
    };
  }

  const rawCancelledBy = String(order?.cancelledBy || '').trim();
  const rawCancelledByLower = rawCancelledBy.toLowerCase();
  const explicitType = String(order?.cancelledByType || '').toLowerCase().trim();

  const looksLikeAdminActor =
    explicitType === 'admin' ||
    explicitType === 'staff' ||
    Boolean(order?.adminCancelReason) ||
    rawCancelledByLower.includes('admin') ||
    rawCancelledByLower.includes('nhân viên') ||
    rawCancelledByLower.includes('quản trị') ||
    rawCancelledByLower.includes('shop');

  if (looksLikeAdminActor) {
    const staffName =
      rawCancelledBy &&
      rawCancelledByLower !== 'người mua' &&
      rawCancelledByLower !== 'khách hàng'
        ? rawCancelledBy
        : order?.handledByName
        ? `Admin / Nhân viên (${order.handledByName})`
        : 'Admin / Nhân viên';

    return {
      sourceType: 'admin',
      actorLabel: staffName,
      reasonLabel: 'Lý do hủy từ:',
      reasonText: order?.adminCancelReason || order?.cancelReason || 'Admin / Nhân viên hủy đơn hàng',
    };
  }

  return {
    sourceType: 'customer',
    actorLabel: 'Khách hàng',
    reasonLabel: 'Lý do hủy từ:',
    reasonText: order?.cancelReason || 'Khách hàng yêu cầu hủy đơn',
  };
};
