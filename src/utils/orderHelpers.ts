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
