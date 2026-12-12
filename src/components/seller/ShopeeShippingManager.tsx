import React, { useState, useMemo } from 'react';
import { 
  Truck, Package, Check, Clock, AlertCircle, Search, 
  Settings, CheckCircle2, RotateCcw,
  Plus, Trash2, Edit3, X, Eye, Phone, MapPin, 
  ExternalLink, Sparkles, Sliders, ShieldAlert
} from 'lucide-react';
import { 
  ShippingMethodItem, 
  ShippingConfig, 
  DEFAULT_SHIPPING_CONFIG,
  DEFAULT_PICKUP_ADDRESS,
  DEFAULT_DISTANCE_SHIPPING_CONFIG,
  DistanceZoneRule
} from '../../types/shipping';
import {
  VIETNAM_PROVINCES,
  DistrictItem,
  WardItem,
  fetchDistrictsForProvince,
  fetchWardsForDistrict
} from '../../data/provinces';
import { mergeShippingConfig } from '../../utils/shippingDistance';
import { safeSetItem } from '../../utils/storage';
import {
  RECEIPT_CONFIRM_WINDOW_MS,
  isAwaitingReceiptConfirmation,
  isReceiptConfirmedStatus,
  getOrderReceiptDeadlineMs,
  formatReceiptCountdown
} from '../../utils/orderHelpers';

export type { ShippingMethodItem, ShippingConfig };
export { DEFAULT_SHIPPING_CONFIG };

interface ShopeeShippingManagerProps {
  orders: any[];
  onUpdateOrderStatus: (orderId: string | number, updates: any) => Promise<void>;
  subTab: 'manage' | 'settings';
  onSelectSubTab: (tab: 'manage' | 'settings') => void;
  shippingConfig: ShippingConfig;
  onSaveShippingConfig: (cfg: ShippingConfig) => Promise<void>;
  onOpenOrderDetail: (order: any) => void;
  canEditManage?: boolean;
  canEditSettings?: boolean;
}

export const ShopeeShippingManager: React.FC<ShopeeShippingManagerProps> = ({
  orders,
  onUpdateOrderStatus,
  subTab,
  onSelectSubTab,
  shippingConfig,
  onSaveShippingConfig,
  onOpenOrderDetail,
  canEditManage = true,
  canEditSettings = true
}) => {
  // Local state for settings form
  const [localConfig, setLocalConfig] = useState<ShippingConfig>(() => mergeShippingConfig(shippingConfig));
  const [saveSuccessMsg, setSaveSuccessMsg] = useState(false);
  const [pickupDistricts, setPickupDistricts] = useState<DistrictItem[]>([]);
  const [pickupWards, setPickupWards] = useState<WardItem[]>([]);

  // Local state for shipping management
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  
  // Failed delivery modal
  const [failedModalOrder, setFailedModalOrder] = useState<any | null>(null);
  const [failedReason, setFailedReason] = useState<string>('Khách từ chối nhận (Boom hàng)');
  const [customReasonNote, setCustomReasonNote] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  const hasAwaitingReceiptOrders = useMemo(
    () => orders.some(o => isAwaitingReceiptConfirmation(o)),
    [orders]
  );

  React.useEffect(() => {
    if (!hasAwaitingReceiptOrders) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [hasAwaitingReceiptOrders]);

  // Update local config when prop changes
  React.useEffect(() => {
    if (shippingConfig) {
      setLocalConfig(mergeShippingConfig(shippingConfig));
    }
  }, [shippingConfig]);

  const effectivePickup = localConfig.pickupAddress || DEFAULT_PICKUP_ADDRESS;
  const effectiveDistanceCfg = localConfig.distanceShipping || DEFAULT_DISTANCE_SHIPPING_CONFIG;

  React.useEffect(() => {
    if (!effectivePickup.city) {
      setPickupDistricts([]);
      return;
    }
    const controller = new AbortController();
    fetchDistrictsForProvince(effectivePickup.city, controller.signal).then(list => {
      if (!controller.signal.aborted) {
        setPickupDistricts(list);
      }
    });
    return () => controller.abort();
  }, [effectivePickup.city]);

  React.useEffect(() => {
    if (!effectivePickup.district) {
      setPickupWards([]);
      return;
    }
    const matched = pickupDistricts.find(d => d.name === effectivePickup.district);
    const controller = new AbortController();
    fetchWardsForDistrict(matched?.code, controller.signal).then(list => {
      if (!controller.signal.aborted) {
        setPickupWards(list);
      }
    });
    return () => controller.abort();
  }, [effectivePickup.district, pickupDistricts]);

  // Handle saving settings
  const handleSaveSettings = async () => {
    if (!canEditSettings) return;
    try {
      const normalizedConfig = mergeShippingConfig(localConfig);
      if (normalizedConfig.pickupAddress) {
        try {
          safeSetItem('shop_pickup_address', JSON.stringify(normalizedConfig.pickupAddress));
        } catch {
          /* ignore */
        }
      }
      await onSaveShippingConfig(normalizedConfig);
      setSaveSuccessMsg(true);
      setTimeout(() => setSaveSuccessMsg(false), 3000);
    } catch (e) {
      console.error(e);
    }
  };

  // Only orders confirmed and handed over to carrier appear in shipping management
  const handedOverOrders = useMemo(() => {
    return orders.filter(o => 
      o.handedOverToCarrier === true ||
      o.status === 'Đang giao hàng' ||
      o.status === 'Đang giao' ||
      o.status === 'Chờ giao hàng' ||
      o.status === 'Đã giao đơn hàng' ||
      isReceiptConfirmedStatus(o.status) ||
      o.status === 'Giao không thành công' ||
      Boolean(o.isBoomed)
    );
  }, [orders]);

  // Filtered orders for shipping management
  const filteredOrders = useMemo(() => {
    return handedOverOrders.filter(order => {
      // Search
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch = !q || 
        order.id?.toString().toLowerCase().includes(q) ||
        order.orderCode?.toLowerCase().includes(q) ||
        order.customer?.name?.toLowerCase().includes(q) ||
        order.customer?.phone?.includes(q) ||
        order.trackingCode?.toLowerCase().includes(q);

      if (!matchesSearch) return false;

      // Status filter
      if (filterStatus === 'all') return true;
      if (filterStatus === 'shipping') return order.status === 'Đang giao hàng' || order.status === 'Đang giao' || order.status === 'Chờ giao hàng';
      if (filterStatus === 'delivered') return order.status === 'Đã giao đơn hàng' || isReceiptConfirmedStatus(order.status);
      if (filterStatus === 'failed') return order.status === 'Giao không thành công' || order.isBoomed;
      return true;
    }).sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
  }, [handedOverOrders, searchQuery, filterStatus]);

  // Counts
  const stats = useMemo(() => {
    return {
      all: handedOverOrders.length,
      shipping: handedOverOrders.filter(o => o.status === 'Đang giao hàng' || o.status === 'Đang giao' || o.status === 'Chờ giao hàng').length,
      delivered: handedOverOrders.filter(o => o.status === 'Đã giao đơn hàng' || isReceiptConfirmedStatus(o.status)).length,
      failed: handedOverOrders.filter(o => o.status === 'Giao không thành công' || o.isBoomed).length,
    };
  }, [handedOverOrders]);

  // Mark successful delivery
  const handleMarkDelivered = async (order: any) => {
    if (!canEditManage) return;
    const nowMsVal = Date.now();
    const nowIso = new Date(nowMsVal).toISOString();
    await onUpdateOrderStatus(order.id, {
      status: 'Đã giao đơn hàng',
      deliveredAt: nowIso,
      confirmReceiptDeadlineAt: new Date(nowMsVal + RECEIPT_CONFIRM_WINDOW_MS).toISOString(),
      shippingCarrier: order.shippingCarrier || 'SPX'
    });
  };

  // Mark failed delivery (Boom)
  const handleConfirmFailedDelivery = async () => {
    if (!canEditManage || !failedModalOrder) return;
    const finalReason = customReasonNote.trim() ? `${failedReason}: ${customReasonNote.trim()}` : failedReason;
    const nowIso = new Date().toISOString();
    
    await onUpdateOrderStatus(failedModalOrder.id, {
      status: 'Giao không thành công',
      isBoomed: true,
      failedDeliveryReason: finalReason,
      failedDeliveryAt: nowIso
    });

    setFailedModalOrder(null);
    setCustomReasonNote('');
  };

  // Generate tracking code if missing
  const handleGenerateTracking = async (order: any) => {
    if (!canEditManage) return;
    const carrier = order.shippingCarrier || 'SPX';
    const code = `${carrier}-${Math.floor(10000000 + Math.random() * 90000000)}`;
    await onUpdateOrderStatus(order.id, {
      trackingCode: code,
      shippingCarrier: carrier,
      status: order.status === 'Chờ lấy hàng' ? 'Đang giao hàng' : order.status
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
            {subTab === 'settings' ? <Settings className="w-6 h-6" /> : <Truck className="w-6 h-6" />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
                {subTab === 'settings' ? 'Cài Đặt Vận Chuyển' : 'Quản Lý Vận Chuyển'}
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-amber-50 text-amber-700 border border-amber-200">
                Vận Chuyển Shop Sinh Viên
              </span>
            </div>
            <p className="text-xs text-gray-500 font-medium mt-0.5">
              {subTab === 'settings' 
                ? 'Cấu hình phương thức giao hàng, đơn vị vận chuyển đối tác và phí ship khách hàng'
                : 'Theo dõi lộ trình giao hàng, kiểm tra đơn hàng đang giao và cập nhật trạng thái đơn'}
            </p>
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 1. QUẢN LÝ VẬN CHUYỂN TAB                                      */}
      {/* ============================================================== */}
      {subTab === 'manage' && (
        <div className="space-y-6">
          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { id: 'all', label: 'Tất cả kiện giao vận', count: stats.all, color: 'text-gray-900', border: 'border-gray-200' },
              { id: 'shipping', label: 'Đang giao hàng', count: stats.shipping, color: 'text-blue-600', border: 'border-blue-200' },
              { id: 'delivered', label: 'Giao thành công', count: stats.delivered, color: 'text-emerald-600', border: 'border-emerald-200' },
              { id: 'failed', label: 'Giao thất bại', count: stats.failed, color: 'text-rose-600', border: 'border-rose-200' }
            ].map(m => (
              <button
                key={m.id}
                type="button"
                onClick={() => setFilterStatus(m.id)}
                className={`p-4 rounded-2xl bg-white border text-left transition-all cursor-pointer ${
                  filterStatus === m.id ? 'ring-2 ring-primary-dark shadow-sm border-transparent' : `${m.border} hover:border-gray-300`
                }`}
              >
                <span className="text-[11px] font-bold text-gray-400 block">{m.label}</span>
                <span className={`text-2xl font-black ${m.color} mt-1 block`}>{m.count}</span>
              </button>
            ))}
          </div>

          {/* Search & Actions Bar */}
          <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm flex flex-col sm:flex-row gap-3 items-center justify-between">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Tìm mã đơn, tên khách, SĐT, mã vận đơn..."
                className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-xs font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-primary-light"
              />
              {searchQuery && (
                <button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="text-xs text-gray-500 font-bold self-end sm:self-auto">
              Hiển thị <span className="text-primary-dark font-black">{filteredOrders.length}</span> kiện hàng
            </div>
          </div>

          {/* Orders Shipping Table */}
          <div className="bg-white rounded-3xl border border-gray-200 overflow-hidden shadow-sm">
            {filteredOrders.length === 0 ? (
              <div className="p-16 text-center">
                <Truck className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <p className="text-base font-bold text-gray-700">Không tìm thấy kiện hàng nào phù hợp</p>
                <p className="text-xs text-gray-400 mt-1">Hãy thử tìm kiếm với từ khóa khác hoặc chuyển tab trạng thái</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-50/80 border-b border-gray-200 text-[11px] font-black text-gray-500 uppercase tracking-wider">
                      <th className="py-3.5 px-4">Kiện hàng / Mã đơn</th>
                      <th className="py-3.5 px-4">Khách hàng & Địa chỉ</th>
                      <th className="py-3.5 px-4">Đơn vị & Mã vận đơn</th>
                      <th className="py-3.5 px-4">Tiền thu COD</th>
                      <th className="py-3.5 px-4">Trạng thái</th>
                      <th className="py-3.5 px-4 text-right">Thao tác giao vận</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-xs font-medium">
                    {filteredOrders.map(order => {
                      const isDelivered = order.status === 'Đã giao đơn hàng' || isReceiptConfirmedStatus(order.status);
                      const isBoomed = order.status === 'Giao không thành công' || order.isBoomed;
                      const isShipping = order.status === 'Đang giao hàng' || order.status === 'Chờ giao hàng';
                      const isPickup = order.status === 'Chờ lấy hàng';

                      return (
                        <tr key={order.id} className="hover:bg-amber-50/20 transition-colors">
                          {/* Col 1: Order info */}
                          <td className="py-4 px-4 align-top">
                            <div className="space-y-1">
                              <span className="font-mono font-black text-gray-900 bg-gray-100 px-2 py-0.5 rounded text-[11px]">
                                #{order.orderCode || order.id}
                              </span>
                              <p className="text-[10px] text-gray-400 font-bold">
                                {order.createdAt ? new Date(order.createdAt).toLocaleDateString('vi-VN') : '---'}
                              </p>
                              <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-primary-light/20 text-primary-dark">
                                {order.customer?.shippingMethod === 'express' ? '⚡ Hỏa tốc' : order.customer?.shippingMethod === 'economy' ? 'Tiết kiệm' : 'Tiêu chuẩn'}
                              </span>
                            </div>
                          </td>

                          {/* Col 2: Customer */}
                          <td className="py-4 px-4 align-top max-w-xs">
                            <div className="space-y-1">
                              <p className="font-black text-gray-900">{order.customer?.name || 'Khách hàng'}</p>
                              <p className="text-gray-500 font-bold flex items-center gap-1">
                                <Phone className="w-3 h-3 text-gray-400" />
                                {order.customer?.phone}
                              </p>
                              <p className="text-[11px] text-gray-600 line-clamp-2 leading-relaxed">
                                <MapPin className="w-3 h-3 text-gray-400 inline mr-1" />
                                {order.customer?.fullAddress || order.customer?.address || 'Chưa có địa chỉ'}
                              </p>
                            </div>
                          </td>

                          {/* Col 3: Carrier & Tracking code */}
                          <td className="py-4 px-4 align-top">
                            <div className="space-y-1.5">
                              <div className="flex items-center gap-1.5">
                                <span className="px-2 py-0.5 rounded text-[10px] font-black bg-orange-100 text-orange-700 border border-orange-200">
                                  {order.shippingCarrier || 'SPX Express'}
                                </span>
                              </div>
                              {order.trackingCode ? (
                                <p className="font-mono font-black text-primary-dark text-xs flex items-center gap-1">
                                  {order.trackingCode}
                                </p>
                              ) : canEditManage ? (
                                <button
                                  type="button"
                                  onClick={() => handleGenerateTracking(order)}
                                  className="text-[10px] font-black text-blue-600 hover:underline flex items-center gap-1 cursor-pointer"
                                >
                                  <Sparkles className="w-3 h-3" /> Tạo mã vận đơn
                                </button>
                              ) : (
                                <span className="text-[11px] text-gray-400 italic">Chưa có mã vận đơn</span>
                              )}
                            </div>
                          </td>

                          {/* Col 4: COD */}
                          <td className="py-4 px-4 align-top">
                            <div className="space-y-0.5">
                              <p className="font-black text-gray-900 text-sm">
                                {order.customer?.paymentMethod === 'cod' || !order.customer?.paymentMethod ? (
                                  <span className="text-amber-600 font-black">
                                    {(order.total || 0).toLocaleString('vi-VN')}đ
                                  </span>
                                ) : order.paymentStatus === 'paid' || order.customer?.paymentMethod === 'wallet' ? (
                                  <span className="text-emerald-600 font-black text-[11px] flex items-center gap-1">
                                    <Check className="w-3 h-3" /> Đã thanh toán
                                  </span>
                                ) : (
                                  <span className="text-amber-600 font-black text-[11px]">
                                    Chờ thanh toán
                                  </span>
                                )}
                              </p>
                              <p className="text-[10px] text-gray-400 font-bold uppercase">
                                {!order.customer?.paymentMethod || order.customer?.paymentMethod === 'cod' ? 'Thu hộ COD' : order.customer?.paymentMethod}
                              </p>
                            </div>
                          </td>

                          {/* Col 5: Status */}
                          <td className="py-4 px-4 align-top">
                            <div>
                              {isBoomed ? (
                                <div className="space-y-1">
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-rose-100 text-rose-700 border border-rose-200">
                                    <ShieldAlert className="w-3 h-3" /> Giao thất bại
                                  </span>
                                  {order.failedDeliveryReason && (
                                    <p className="text-[10px] text-rose-600 italic font-medium max-w-[160px] line-clamp-2">
                                      Lý do: {order.failedDeliveryReason}
                                    </p>
                                  )}
                                </div>
                              ) : isDelivered ? (
                                <div className="space-y-1">
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-700 border border-emerald-200">
                                    <CheckCircle2 className="w-3 h-3" />{' '}
                                    {order.status === 'Đã giao'
                                      ? 'Đã nhận hàng (Hoàn tất)'
                                      : order.status === 'Đã giao hàng'
                                      ? 'Đã giao hàng (Tự động xác nhận)'
                                      : 'Đã giao hàng (Chờ xác nhận)'}
                                  </span>
                                  {isAwaitingReceiptConfirmation(order) && (() => {
                                    const dl = getOrderReceiptDeadlineMs(order);
                                    const cd = dl > 0 ? formatReceiptCountdown(dl, nowMs) : '';
                                    if (!cd) return null;
                                    return (
                                      <p className="text-[10px] text-amber-700 font-bold">
                                        Đếm ngược 24h: còn {cd}
                                      </p>
                                    );
                                  })()}
                                </div>
                              ) : isShipping ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-blue-100 text-blue-700 border border-blue-200 animate-pulse">
                                  <Truck className="w-3 h-3" /> Đang giao hàng
                                </span>
                              ) : isPickup ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-amber-100 text-amber-700 border border-amber-200">
                                  <Clock className="w-3 h-3" /> Chờ shipper lấy hàng
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-gray-100 text-gray-700">
                                  {order.status}
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Col 6: Actions */}
                          <td className="py-4 px-4 align-top text-right">
                            <div className="flex flex-col items-end gap-1.5">
                              {/* If shipping: show delivered + boom buttons */}
                              {canEditManage && (isShipping || isPickup) && (
                                <div className="flex flex-col gap-1 w-full max-w-[140px]">
                                  <button
                                    type="button"
                                    onClick={() => handleMarkDelivered(order)}
                                    className="w-full px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[11px] transition-all flex items-center justify-center gap-1 shadow-sm cursor-pointer"
                                  >
                                    <Check className="w-3.5 h-3.5" /> Đã giao hàng
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setFailedModalOrder(order);
                                      setFailedReason('Khách từ chối nhận (Boom hàng)');
                                      setCustomReasonNote('');
                                    }}
                                    className="w-full px-3 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[10px] transition-all flex items-center justify-center gap-1 border border-rose-200 cursor-pointer"
                                  >
                                    <ShieldAlert className="w-3 h-3 text-rose-500" /> Giao không thành công
                                  </button>
                                </div>
                              )}

                              {isDelivered && (
                                <span className="text-[10px] font-bold text-gray-400">
                                  Đã bàn giao khách
                                </span>
                              )}

                              <button
                                type="button"
                                onClick={() => onOpenOrderDetail(order)}
                                className="text-[11px] text-gray-500 hover:text-primary-dark font-bold flex items-center gap-1 mt-1 cursor-pointer"
                              >
                                <Eye className="w-3 h-3" /> Chi tiết đơn
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 2. CÀI ĐẶT VẬN CHUYỂN TAB                                      */}
      {/* ============================================================== */}
      {subTab === 'settings' && (
        <div className="space-y-8">
          {/* Success Banner */}
          {saveSuccessMsg && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold text-xs flex items-center justify-between animate-fade-in">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Cài đặt vận chuyển đã được lưu thành công và đồng bộ ngay với giỏ hàng của khách! 🌸
              </span>
              <button onClick={() => setSaveSuccessMsg(false)} className="text-emerald-600 hover:text-emerald-900">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Section: Shop Pickup Address & Automatic Distance/Region Shipping Fee */}
          <div className="bg-white p-6 sm:p-8 rounded-3xl border border-gray-200 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-100">
              <div className="space-y-1">
                <h3 className="text-base font-black text-gray-900 flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-primary-dark" />
                  Địa chỉ lấy hàng & Tính phí tự động theo khu vực / khoảng cách
                </h3>
                <p className="text-xs text-gray-500 font-medium">
                  Hệ thống đối chiếu địa chỉ lấy hàng của shop với địa chỉ giao hàng khách chọn: trong phạm vi ≤ {effectiveDistanceCfg.freeRadiusKm || 5} km miễn phí ship (0đ), trên {effectiveDistanceCfg.freeRadiusKm || 5} km tính theo bảng cấu hình kết hợp gói vận chuyển hiện tại.
                </p>
              </div>
              <label className={`inline-flex items-center gap-2.5 px-3.5 py-2 rounded-2xl border ${effectiveDistanceCfg.enabled ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-gray-50 border-gray-200 text-gray-600'} ${canEditSettings ? 'cursor-pointer' : 'cursor-not-allowed opacity-75'}`}>
                <input
                  type="checkbox"
                  disabled={!canEditSettings}
                  checked={effectiveDistanceCfg.enabled}
                  onChange={e => {
                    if (!canEditSettings) return;
                    setLocalConfig(prev => ({
                      ...prev,
                      distanceShipping: {
                        ...effectiveDistanceCfg,
                        enabled: e.target.checked
                      }
                    }));
                  }}
                  className="w-4 h-4 accent-emerald-600 rounded"
                />
                <span className="text-xs font-black">
                  {effectiveDistanceCfg.enabled ? 'Đang bật tự động tính theo khu vực' : 'Đang tắt tính theo khu vực'}
                </span>
              </label>
            </div>

            {/* Địa chỉ lấy hàng của Shop */}
            <div className="p-5 rounded-2xl bg-orange-50/40 border border-orange-200/80 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-black text-gray-900 uppercase tracking-wider flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#ee4d2d]" />
                    Địa chỉ lấy hàng của Shop (Điểm gốc đối chiếu giao hàng)
                  </h4>
                  <p className="text-[11px] text-gray-500 font-medium mt-0.5">
                    Đồng bộ với mục Giao hàng loạt và dùng để so sánh Tỉnh/TP, Quận/Huyện, Phường/Xã khi khách đặt hàng.
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-white border border-orange-200 text-[11px] font-bold text-gray-700">
                  {effectivePickup.name ? `${effectivePickup.name} • ` : ''}{effectivePickup.phone ? `${effectivePickup.phone} — ` : ''}{effectivePickup.specificAddress ? `${effectivePickup.specificAddress}, ` : ''}{effectivePickup.ward}, {effectivePickup.district}, {effectivePickup.city}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">Họ tên người gửi</label>
                  <input
                    type="text"
                    disabled={!canEditSettings}
                    value={effectivePickup.name || ''}
                    onChange={e => {
                      if (!canEditSettings) return;
                      const name = e.target.value;
                      setLocalConfig(prev => ({
                        ...prev,
                        pickupAddress: {
                          ...effectivePickup,
                          name
                        }
                      }));
                    }}
                    placeholder="Họ và tên người gửi..."
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-gray-200 text-xs font-bold text-gray-800 outline-none focus:ring-2 focus:ring-primary-light disabled:opacity-70 disabled:cursor-not-allowed"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">Số điện thoại</label>
                  <input
                    type="tel"
                    disabled={!canEditSettings}
                    value={effectivePickup.phone || ''}
                    onChange={e => {
                      if (!canEditSettings) return;
                      const phone = e.target.value;
                      setLocalConfig(prev => ({
                        ...prev,
                        pickupAddress: {
                          ...effectivePickup,
                          phone
                        }
                      }));
                    }}
                    placeholder="Số điện thoại liên hệ lấy hàng..."
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-gray-200 text-xs font-bold text-gray-800 outline-none focus:ring-2 focus:ring-primary-light disabled:opacity-70 disabled:cursor-not-allowed"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">Tỉnh / Thành phố</label>
                  <select
                    disabled={!canEditSettings}
                    value={effectivePickup.city}
                    onChange={e => {
                      if (!canEditSettings) return;
                      const city = e.target.value;
                      setLocalConfig(prev => ({
                        ...prev,
                        pickupAddress: {
                          ...effectivePickup,
                          city,
                          district: '',
                          ward: ''
                        }
                      }));
                    }}
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-gray-200 text-xs font-bold text-gray-800 outline-none focus:ring-2 focus:ring-primary-light disabled:opacity-70 disabled:cursor-not-allowed"
                  >
                    <option value="">-- Chọn Tỉnh / Thành phố --</option>
                    {VIETNAM_PROVINCES.map(p => (
                      <option key={p.code} value={p.name}>{p.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">Quận / Huyện</label>
                  <select
                    disabled={!canEditSettings || !effectivePickup.city}
                    value={effectivePickup.district}
                    onChange={e => {
                      if (!canEditSettings) return;
                      const district = e.target.value;
                      setLocalConfig(prev => ({
                        ...prev,
                        pickupAddress: {
                          ...effectivePickup,
                          district,
                          ward: ''
                        }
                      }));
                    }}
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-gray-200 text-xs font-bold text-gray-800 outline-none focus:ring-2 focus:ring-primary-light disabled:opacity-70 disabled:cursor-not-allowed"
                  >
                    <option value="">-- Chọn Quận / Huyện --</option>
                    {effectivePickup.district && !pickupDistricts.some(d => d.name === effectivePickup.district) && (
                      <option value={effectivePickup.district}>{effectivePickup.district}</option>
                    )}
                    {pickupDistricts.map(d => (
                      <option key={`${d.code}-${d.name}`} value={d.name}>{d.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">Phường / Xã</label>
                  <select
                    disabled={!canEditSettings || !effectivePickup.district}
                    value={effectivePickup.ward}
                    onChange={e => {
                      if (!canEditSettings) return;
                      const ward = e.target.value;
                      setLocalConfig(prev => ({
                        ...prev,
                        pickupAddress: {
                          ...effectivePickup,
                          ward
                        }
                      }));
                    }}
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-gray-200 text-xs font-bold text-gray-800 outline-none focus:ring-2 focus:ring-primary-light disabled:opacity-70 disabled:cursor-not-allowed"
                  >
                    <option value="">-- Chọn Phường / Xã --</option>
                    {effectivePickup.ward && !pickupWards.some(w => w.name === effectivePickup.ward) && (
                      <option value={effectivePickup.ward}>{effectivePickup.ward}</option>
                    )}
                    {pickupWards.map(w => (
                      <option key={`${w.code}-${w.name}`} value={w.name}>{w.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">Địa chỉ cụ thể</label>
                  <input
                    type="text"
                    disabled={!canEditSettings}
                    value={effectivePickup.specificAddress || ''}
                    onChange={e => {
                      if (!canEditSettings) return;
                      const specificAddress = e.target.value;
                      setLocalConfig(prev => ({
                        ...prev,
                        pickupAddress: {
                          ...effectivePickup,
                          specificAddress
                        }
                      }));
                    }}
                    placeholder="Số nhà, ngõ/ngách, tên đường..."
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-gray-200 text-xs font-bold text-gray-800 outline-none focus:ring-2 focus:ring-primary-light disabled:opacity-70 disabled:cursor-not-allowed"
                  />
                </div>
              </div>
            </div>

            {/* Cơ chế giả lập khoảng cách theo khu vực + Bảng cấu hình */}
            <div className={`space-y-4 transition-opacity ${effectiveDistanceCfg.enabled ? '' : 'opacity-60'}`}>
              <div className="p-3.5 rounded-2xl bg-blue-50/70 border border-blue-200 text-xs text-blue-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="font-black flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 text-blue-600 shrink-0" />
                    Cơ chế giả lập khoảng cách theo khu vực (khi chưa có tọa độ chính xác)
                  </p>
                  <p className="text-[11px] text-blue-800 font-medium leading-relaxed">
                    Khi chưa có dữ liệu tọa độ GPS chính xác, hệ thống không tự suy đoán số kilomet lẻ mà đối chiếu trực tiếp cấp Phường/Xã, Quận/Huyện, Tỉnh/Thành phố để xếp vào vùng ≤ 5 km (miễn phí ship) hoặc &gt; 5 km (áp dụng phụ phí theo bảng cấu hình cộng với cước gói vận chuyển hiện tại).
                  </p>
                </div>
                <label className={`inline-flex items-center gap-2 shrink-0 bg-white px-3 py-2 rounded-xl border border-blue-200 text-[11px] font-bold text-gray-800 ${canEditSettings && effectiveDistanceCfg.enabled ? 'cursor-pointer' : 'cursor-not-allowed opacity-70'}`}>
                  <input
                    type="checkbox"
                    disabled={!canEditSettings || !effectiveDistanceCfg.enabled}
                    checked={effectiveDistanceCfg.includeSameDistrictInFreeRadius}
                    onChange={e => {
                      if (!canEditSettings) return;
                      setLocalConfig(prev => ({
                        ...prev,
                        distanceShipping: {
                          ...effectiveDistanceCfg,
                          includeSameDistrictInFreeRadius: e.target.checked
                        }
                      }));
                    }}
                    className="w-3.5 h-3.5 accent-blue-600 rounded"
                  />
                  <span>Gộp cùng Quận/Huyện vào ≤ 5 km</span>
                </label>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-gray-200">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200 text-[11px] font-black text-gray-500 uppercase tracking-wider">
                      <th className="py-3 px-4">Khu vực đối chiếu</th>
                      <th className="py-3 px-4">Điều kiện địa lý</th>
                      <th className="py-3 px-4">Phạm vi giả lập</th>
                      <th className="py-3 px-4 text-right">Phụ phí khu vực (cộng thêm vào cước gói)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-xs">
                    {effectiveDistanceCfg.zoneRules.map((rule: DistanceZoneRule, rIdx: number) => {
                      const isFreeZone =
                        rule.zone === 'within_5km' ||
                        (rule.zone === 'same_district' && effectiveDistanceCfg.includeSameDistrictInFreeRadius);
                      return (
                        <tr key={rule.zone} className={isFreeZone ? 'bg-emerald-50/40' : 'bg-white'}>
                          <td className="py-3 px-4 font-black text-gray-900">
                            {rule.label}
                          </td>
                          <td className="py-3 px-4 text-[11px] text-gray-600 font-medium">
                            {rule.description}
                          </td>
                          <td className="py-3 px-4">
                            {isFreeZone ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-700 border border-emerald-200">
                                ≤ {effectiveDistanceCfg.freeRadiusKm || 5} km • Miễn phí ship
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-amber-100 text-amber-800 border border-amber-200">
                                &gt; {effectiveDistanceCfg.freeRadiusKm || 5} km • Tính theo bảng
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            {isFreeZone ? (
                              <span className="font-black text-emerald-600 text-xs">0₫ (Miễn phí toàn phần)</span>
                            ) : (
                              <div className="inline-flex items-center gap-1.5">
                                <span className="text-gray-400 font-bold">+</span>
                                <div className="relative w-28">
                                  <input
                                    type="number"
                                    min={0}
                                    step={1000}
                                    disabled={!canEditSettings || !effectiveDistanceCfg.enabled}
                                    value={rule.surchargeFee}
                                    onChange={e => {
                                      if (!canEditSettings) return;
                                      const val = Math.max(0, Number(e.target.value) || 0);
                                      const nextRules = effectiveDistanceCfg.zoneRules.map((item, idx) =>
                                        idx === rIdx ? { ...item, surchargeFee: val } : item
                                      );
                                      setLocalConfig(prev => ({
                                        ...prev,
                                        distanceShipping: {
                                          ...effectiveDistanceCfg,
                                          zoneRules: nextRules
                                        }
                                      }));
                                    }}
                                    className="w-full px-3 py-1.5 pr-7 rounded-xl bg-gray-50 border border-gray-200 text-xs font-black text-right text-primary-dark outline-none focus:ring-2 focus:ring-primary-light disabled:opacity-70 disabled:cursor-not-allowed"
                                  />
                                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold text-gray-400">₫</span>
                                </div>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Section: Configurable Shipping Methods */}
          <div className="bg-white p-6 sm:p-8 rounded-3xl border border-gray-200 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-100">
              <div className="space-y-1">
                <h3 className="text-base font-black text-gray-900 flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-primary-dark" />
                  Phương thức & Cước phí vận chuyển khách hàng
                </h3>
                <p className="text-xs text-gray-500 font-medium">
                  Cài đặt cước cơ bản (cho sản phẩm ≤ 500g) và phụ phí khi tăng cân nặng / kích thước đóng gói quy đổi (Dài x Rộng x Cao / 5000). Đồng bộ trực tiếp với danh mục sản phẩm và giỏ hàng.
                </p>
              </div>

              <div className="flex items-center gap-2 bg-amber-50 px-3 py-1.5 rounded-xl border border-amber-200 text-[11px] font-bold text-amber-900">
                <span>📐 Quy đổi thể tích: (Dài × Rộng × Cao)/5000</span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {localConfig.methods.map((method, idx) => (
                <div
                  key={method.id}
                  className={`p-5 rounded-2xl border-2 transition-all flex flex-col justify-between space-y-4 ${
                    method.enabled ? 'border-gray-200 bg-white shadow-xs' : 'border-gray-100 bg-gray-50/60 opacity-60'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-black text-sm text-gray-900 block">{method.name}</span>
                        <span className="text-[10px] text-gray-400 font-bold">Mã cước: {method.code}</span>
                      </div>
                      <label className={`relative inline-flex items-center ${canEditSettings ? 'cursor-pointer' : 'cursor-not-allowed opacity-70'}`}>
                        <input
                          type="checkbox"
                          disabled={!canEditSettings}
                          checked={method.enabled}
                          onChange={e => {
                            if (!canEditSettings) return;
                            const newMethods = [...localConfig.methods];
                            newMethods[idx].enabled = e.target.checked;
                            setLocalConfig(prev => ({ ...prev, methods: newMethods }));
                          }}
                          className="sr-only peer"
                        />
                        <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary-dark"></div>
                      </label>
                    </div>

                    <div className="space-y-2.5">
                      {/* Cước cơ bản (≤ 500g) */}
                      <div>
                        <label className="text-[10px] font-bold text-gray-500 uppercase flex items-center justify-between">
                          <span>Cước cơ bản (≤ 500g)</span>
                          <span className="text-gray-400 text-[9px]">Gốc</span>
                        </label>
                        <div className="relative mt-0.5">
                          <input
                            type="number"
                            disabled={!canEditSettings}
                            value={method.fee}
                            step={1000}
                            onChange={e => {
                              const newMethods = [...localConfig.methods];
                              newMethods[idx].fee = Number(e.target.value) || 0;
                              setLocalConfig(prev => ({ ...prev, methods: newMethods }));
                            }}
                            className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-black text-primary-dark focus:outline-none focus:ring-2 focus:ring-primary-light disabled:opacity-70 disabled:cursor-not-allowed"
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-400">₫</span>
                        </div>
                      </div>

                      {/* Phụ phí mỗi 500g tiếp theo */}
                      <div>
                        <label className="text-[10px] font-bold text-gray-500 uppercase flex items-center justify-between">
                          <span>Phụ phí mỗi 500g tiếp theo</span>
                          <span className="text-gray-400 text-[9px]">+ cân nặng / thể tích</span>
                        </label>
                        <div className="relative mt-0.5">
                          <input
                            type="number"
                            disabled={!canEditSettings}
                            value={method.stepFee ?? (method.id === 'express' ? 5000 : method.id === 'economy' ? 1500 : 2500)}
                            step={500}
                            onChange={e => {
                              const newMethods = [...localConfig.methods];
                              newMethods[idx].stepFee = Number(e.target.value) || 0;
                              setLocalConfig(prev => ({ ...prev, methods: newMethods }));
                            }}
                            className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-primary-light disabled:opacity-70 disabled:cursor-not-allowed"
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-400">₫/500g</span>
                        </div>
                      </div>

                      {/* Thời gian giao hàng */}
                      <div>
                        <label className="text-[10px] font-bold text-gray-500 uppercase">Thời gian giao dự kiến</label>
                        <input
                          type="text"
                          disabled={!canEditSettings}
                          value={method.deliveryTime}
                          onChange={e => {
                            const newMethods = [...localConfig.methods];
                            newMethods[idx].deliveryTime = e.target.value;
                            setLocalConfig(prev => ({ ...prev, methods: newMethods }));
                          }}
                          placeholder="Ví dụ: 2 - 4 ngày"
                          className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-bold text-gray-700 focus:outline-none focus:ring-2 focus:ring-primary-light mt-0.5 disabled:opacity-70 disabled:cursor-not-allowed"
                        />
                      </div>

                      {/* Mô tả ngắn */}
                      <div>
                        <label className="text-[10px] font-bold text-gray-500 uppercase">Mô tả hiển thị</label>
                        <input
                          type="text"
                          disabled={!canEditSettings}
                          value={method.description}
                          onChange={e => {
                            const newMethods = [...localConfig.methods];
                            newMethods[idx].description = e.target.value;
                            setLocalConfig(prev => ({ ...prev, methods: newMethods }));
                          }}
                          placeholder="Ghi chú về gói cước..."
                          className="w-full px-3 py-1.5 rounded-xl bg-gray-50 border border-gray-200 text-[11px] font-medium text-gray-600 focus:outline-none focus:ring-2 focus:ring-primary-light mt-0.5 disabled:opacity-70 disabled:cursor-not-allowed"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-gray-100 flex flex-wrap items-center justify-between gap-1 text-[11px]">
                    <span className="text-gray-400 font-bold text-[10px]">ĐVVC hỗ trợ:</span>
                    <div className="flex items-center gap-1">
                      {(method.carrierCodes || ['SPX', 'GHN']).map(code => (
                        <span key={code} className="font-mono font-bold text-[10px] bg-gray-100 text-gray-700 px-1.5 py-0.5 rounded">
                          {code}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Section: Linked Carriers */}
          <div className="bg-white p-6 sm:p-8 rounded-3xl border border-gray-200 shadow-sm space-y-6">
            <div>
              <h3 className="text-base font-black text-gray-900 flex items-center gap-2">
                <Truck className="w-4 h-4 text-emerald-600" />
                Đối tác vận chuyển liên kết (Logistics)
              </h3>
              <p className="text-xs text-gray-500 font-medium mt-1">
                Kích hoạt các đơn vị chuyển phát hỗ trợ in vận đơn và điều phối shipper
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {localConfig.carriers.map((carrier, cIdx) => (
                <div
                  key={carrier.code}
                  className={`p-4 rounded-2xl border transition-all flex flex-col justify-between space-y-3 ${
                    carrier.enabled ? 'border-gray-200 bg-white' : 'border-gray-100 bg-gray-50/50 opacity-60'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-black text-xs text-gray-900">{carrier.name}</h4>
                      <p className="text-[10px] text-gray-400 font-bold mt-0.5">Hotline: {carrier.hotline}</p>
                    </div>
                    <label className={`relative inline-flex items-center ${canEditSettings ? 'cursor-pointer' : 'cursor-not-allowed opacity-70'}`}>
                      <input
                        type="checkbox"
                        disabled={!canEditSettings}
                        checked={carrier.enabled}
                        onChange={e => {
                          if (!canEditSettings) return;
                          const newCarriers = [...localConfig.carriers];
                          newCarriers[cIdx].enabled = e.target.checked;
                          setLocalConfig(prev => ({ ...prev, carriers: newCarriers }));
                        }}
                        className="sr-only peer"
                      />
                      <div className="w-8 h-4 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-emerald-500"></div>
                    </label>
                  </div>
                  <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-[10px] font-bold">
                    <span className="text-gray-400">Mã hãng:</span>
                    <span className="font-mono text-gray-700 bg-gray-100 px-1.5 py-0.5 rounded">{carrier.code}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Save Settings Floating / Bottom Bar */}
          {canEditSettings ? (
            <div className="p-4 bg-white rounded-2xl border border-gray-200 shadow-lg flex items-center justify-between gap-4 sticky bottom-4">
              <div className="flex items-center gap-2 text-xs font-bold text-gray-500">
                <Check className="w-4 h-4 text-emerald-500" />
                <span>Các thay đổi sẽ có hiệu lực ngay lập tức cho các đơn hàng tiếp theo.</span>
              </div>
              <button
                type="button"
                onClick={handleSaveSettings}
                className="px-6 py-3 rounded-xl bg-primary-dark hover:bg-primary-dark/95 text-white font-black text-xs shadow-md transition-all flex items-center gap-2 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Lưu Cài Đặt Vận Chuyển</span>
              </button>
            </div>
          ) : (
            <div className="p-4 bg-amber-50 rounded-2xl border border-amber-200 text-amber-800 text-xs font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>Bạn đang ở chế độ chỉ xem — không có quyền chỉnh sửa cài đặt vận chuyển.</span>
            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: GIAO HÀNG KHÔNG THÀNH CÔNG (BOOM HÀNG)                 */}
      {/* ============================================================== */}
      {failedModalOrder && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl p-6 space-y-5 animate-scale-in">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-base text-gray-900">Giao hàng không thành công</h3>
                  <p className="text-xs text-gray-500 font-bold">Đơn hàng #{failedModalOrder.id}</p>
                </div>
              </div>
              <button 
                onClick={() => setFailedModalOrder(null)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 bg-rose-50/60 rounded-2xl border border-rose-100 text-xs space-y-1">
              <p className="font-black text-rose-900">Khách hàng: {failedModalOrder.customer?.name}</p>
              <p className="text-rose-700 font-medium">SĐT: {failedModalOrder.customer?.phone}</p>
              <p className="text-rose-600 font-bold">
                ⚠️ Đơn hàng sẽ được chuyển sang trạng thái "Giao không thành công" và hệ thống sẽ tự động cập nhật cảnh báo boom hàng đối với khách hàng này.
              </p>
            </div>

            <div className="space-y-3">
              <label className="text-xs font-black text-gray-700 uppercase tracking-wider block">
                Chọn lý do giao thất bại:
              </label>
              <div className="space-y-2">
                {[
                  'Khách từ chối nhận (Boom hàng)',
                  'Khách không nghe máy / Thuê bao nhiều lần',
                  'Sai số điện thoại hoặc địa chỉ nhận hàng',
                  'Khách hẹn giao lại nhưng sau đó hủy',
                  'Lý do khác'
                ].map(r => (
                  <label
                    key={r}
                    className={`flex items-center gap-3 p-3 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                      failedReason === r ? 'border-rose-400 bg-rose-50/40 text-rose-900' : 'border-gray-200 text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="failedReason"
                      value={r}
                      checked={failedReason === r}
                      onChange={() => setFailedReason(r)}
                      className="accent-rose-600"
                    />
                    <span>{r}</span>
                  </label>
                ))}
              </div>

              <div>
                <label className="text-[11px] font-bold text-gray-500 block mb-1">Ghi chú chi tiết thêm (nếu có):</label>
                <textarea
                  value={customReasonNote}
                  onChange={e => setCustomReasonNote(e.target.value)}
                  placeholder="Ví dụ: Shipper đã gọi 4 cuộc lúc 10h và 14h nhưng thuê bao..."
                  rows={2}
                  className="w-full p-3 rounded-xl border border-gray-200 text-xs font-medium text-gray-800 focus:outline-none focus:ring-2 focus:ring-rose-300"
                />
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setFailedModalOrder(null)}
                className="flex-1 py-3 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs transition-colors"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleConfirmFailedDelivery}
                className="flex-1 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs transition-colors shadow-md flex items-center justify-center gap-1.5"
              >
                <ShieldAlert className="w-4 h-4" />
                <span>Xác nhận Boom hàng</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
