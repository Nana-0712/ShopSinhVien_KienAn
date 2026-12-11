import React, { useState, useMemo, useEffect } from 'react';
import { 
  Package, Truck, Printer, CheckSquare, Square, Search, 
  Calendar, ArrowUpDown, Filter, Download, ExternalLink, 
  AlertCircle, CheckCircle, Clock, FileText, ChevronDown, ChevronUp,
  Copy, RefreshCw, Layers, ShieldCheck, Box, HelpCircle, X, Check,
  AlertTriangle, DollarSign
} from 'lucide-react';
import { safeGetJsonObject, safeSetItem } from '../../utils/storage';

interface ShopeeMassShipManagerProps {
  orders: any[];
  onUpdateOrderStatus: (orderId: string | number, updates: any) => Promise<void>;
  onOpenOrderDetail?: (order: any) => void;
  shippingConfig?: any;
  onSaveShippingConfig?: (cfg: any) => Promise<void>;
  onNavigateToShippingSettings?: () => void;
  showAlert?: (message: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
  canEdit?: boolean;
  canDelete?: boolean;
}

export type MassShipTab = 'to_process' | 'processed';

const DEFAULT_MASS_SHIP_PICKUP_ADDRESS = {
  name: 'Shop Sinh Viên - Quản trị viên',
  phone: '039 6265 421',
  city: 'Thành phố Hải Phòng',
  district: 'Quận Kiến An',
  ward: 'Phường Phù Liễn',
  specificAddress: 'Số 165 Phan Đăng Lưu'
};

export const ShopeeMassShipManager: React.FC<ShopeeMassShipManagerProps> = ({
  orders,
  onUpdateOrderStatus,
  onOpenOrderDetail,
  shippingConfig,
  onNavigateToShippingSettings,
  showAlert = () => {},
  canEdit = true,
  canDelete = true
}) => {
  // 1. Top status tab: "Chờ giao hàng" (to_process) and "Tạo phiếu" (processed)
  const [activeTab, setActiveTab] = useState<MassShipTab>('to_process');

  // Priority-ordered carriers: SPX Express (1st) -> Giao Hàng Nhanh (2nd) -> Giao Hàng Tiết Kiệm (3rd) -> others
  const availableCarriers = useMemo(() => {
    if (shippingConfig?.carriers && Array.isArray(shippingConfig.carriers) && shippingConfig.carriers.length > 0) {
      const enabledList = shippingConfig.carriers.filter((c: any) => c.enabled !== false);
      if (enabledList.length > 0) {
        return enabledList.map((c: any) => ({ id: c.name, label: c.name }));
      }
    }
    return [
      { id: 'SPX Express', label: 'SPX Express' },
      { id: 'Giao Hàng Nhanh', label: 'Giao Hàng Nhanh' },
      { id: 'Giao Hàng Tiết Kiệm', label: 'Giao Hàng Tiết Kiệm' },
      { id: 'Viettel Post', label: 'Viettel Post' },
      { id: 'Vietnam Post (Bưu điện)', label: 'Vietnam Post (Bưu điện)' }
    ];
  }, [shippingConfig]);

  // Order category chips (All, Đơn thường, Đơn Hoả Tốc)
  const [orderCategory, setOrderCategory] = useState<'all' | 'standard' | 'express'>('all');

  // Deadline chips (Tất cả trạng thái, Quá hạn giao hàng, Trong vòng 24 tiếng, Trên 24 tiếng)
  const [deadlineFilter, setDeadlineFilter] = useState<'all' | 'expired' | 'within24' | 'above24'>('all');

  // Shipping Carrier chip filter - defaults to 'all'
  const [carrierFilter, setCarrierFilter] = useState<string>('all');

  // Process status in "Tạo phiếu" tab (Tất cả trạng thái, Đã xử lý, Chưa xử lý)
  const [processStatusTab, setProcessStatusTab] = useState<'all' | 'processed' | 'unprocessed'>('all');

  // Extended filter row - Default to FALSE (rút gọn bộ lọc khi admin đăng nhập)
  const [showExtendedFilters, setShowExtendedFilters] = useState(false);
  const [printStatusFilter, setPrintStatusFilter] = useState('all');
  const [orderTypeDropdown, setOrderTypeDropdown] = useState('all');
  const [confirmDateFilter, setConfirmDateFilter] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [shippingMethodDropdown, setShippingMethodDropdown] = useState('all');

  // Selected orders for mass operations
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);

  // Detail & Cancel Modal State
  const [selectedOrderForDetail, setSelectedOrderForDetail] = useState<any | null>(null);
  const [showCancelPrompt, setShowCancelPrompt] = useState(false);
  const [cancelReason, setCancelReason] = useState('Hết hàng hoặc tạm ngưng bán');

  // Right card state: Pickup Address (synced from Cài đặt vận chuyển)
  const [pickupAddress, setPickupAddress] = useState(() => {
    if (shippingConfig?.pickupAddress && (shippingConfig.pickupAddress.city || shippingConfig.pickupAddress.district || shippingConfig.pickupAddress.ward)) {
      return { ...DEFAULT_MASS_SHIP_PICKUP_ADDRESS, ...shippingConfig.pickupAddress };
    }
    const parsed = safeGetJsonObject('shop_pickup_address', DEFAULT_MASS_SHIP_PICKUP_ADDRESS);
    return { ...DEFAULT_MASS_SHIP_PICKUP_ADDRESS, ...parsed };
  });

  useEffect(() => {
    if (shippingConfig?.pickupAddress && (shippingConfig.pickupAddress.city || shippingConfig.pickupAddress.district || shippingConfig.pickupAddress.ward)) {
      const merged = { ...DEFAULT_MASS_SHIP_PICKUP_ADDRESS, ...shippingConfig.pickupAddress };
      setPickupAddress(merged);
    }
  }, [shippingConfig?.pickupAddress]);

  // Real-time pickup date computation
  const realtimePickupDate = useMemo(() => {
    void selectedOrderIds;
    const now = new Date();
    // Next available pickup slot (e.g. today or next day)
    const d = String(now.getDate()).padStart(2, '0');
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const y = now.getFullYear();
    const hours = String(now.getHours()).padStart(2, '0');
    const mins = String(now.getMinutes()).padStart(2, '0');
    return `${hours}:${mins} - ${d}/${m}/${y}`;
  }, [selectedOrderIds]);

  // Print Slips state matching Image 1
  const [slipOptions, setSlipOptions] = useState({
    picking: false,              // Phiếu xuất hàng
    waybill_and_packing: false,  // Phiếu gửi hàng và Phiếu đóng gói
    waybill: true,               // Phiếu gửi hàng (Mặc định chọn)
    packing: false               // Phiếu đóng gói
  });
  const [waybillFormat, setWaybillFormat] = useState<'thermal' | 'regular'>('thermal'); // In thường vs In nhiệt
  const [packingFormat, setPackingFormat] = useState<'pdf' | 'excel'>('pdf');           // PDF vs Excel
  const [showPrintModal, setShowPrintModal] = useState<boolean>(false);
  const [showInPagePrintPreview, setShowInPagePrintPreview] = useState<boolean>(false);
  const [activePrintOrders, setActivePrintOrders] = useState<any[]>([]);

  const [printedOrders, setPrintedOrders] = useState<Record<string, { waybill?: boolean; packing?: boolean; picking?: boolean }>>(() =>
    safeGetJsonObject<Record<string, { waybill?: boolean; packing?: boolean; picking?: boolean }>>('shop_mass_printed_orders', {})
  );

  const hasAnySlipSelected =
    slipOptions.picking || slipOptions.waybill_and_packing || slipOptions.waybill || slipOptions.packing;

  const getSelectedSlipOutputLabel = () => {
    if (slipOptions.waybill_and_packing) return 'Phiếu gửi hàng và Phiếu đóng gói';
    if (slipOptions.picking) return 'Phiếu xuất hàng';
    if (slipOptions.waybill) return 'Phiếu gửi hàng';
    if (slipOptions.packing) return 'Phiếu đóng gói';
    return 'Chưa chọn loại phiếu';
  };

  const handleSelectSlipOption = (
    option: 'picking' | 'waybill_and_packing' | 'waybill' | 'packing',
    checked: boolean
  ) => {
    setSlipOptions((prev) => {
      if (option === 'picking') {
        return checked
          ? { picking: true, waybill_and_packing: false, waybill: false, packing: false }
          : { picking: false, waybill_and_packing: false, waybill: false, packing: false };
      }
      if (option === 'waybill_and_packing') {
        return checked
          ? { picking: false, waybill_and_packing: true, waybill: true, packing: true }
          : { picking: false, waybill_and_packing: false, waybill: false, packing: false };
      }
      if (option === 'waybill') {
        if (!checked) {
          if (prev.waybill_and_packing) {
            return { picking: false, waybill_and_packing: false, waybill: false, packing: true };
          }
          return { picking: false, waybill_and_packing: false, waybill: false, packing: false };
        }
        return { picking: false, waybill_and_packing: false, waybill: true, packing: false };
      }
      // option === 'packing'
      if (!checked) {
        if (prev.waybill_and_packing) {
          return { picking: false, waybill_and_packing: false, waybill: true, packing: false };
        }
        return { picking: false, waybill_and_packing: false, waybill: false, packing: false };
      }
      return { picking: false, waybill_and_packing: false, waybill: false, packing: true };
    });
  };

  const getOrderReceiverInfo = (ord: any) => {
    const cust = ord?.customer || {};
    const shipAddr = ord?.shippingAddress || {};
    const receiverName = cust.name || ord?.customerName || shipAddr.name || 'Khách hàng';
    const receiverPhone = cust.phone || ord?.customerPhone || ord?.phone || shipAddr.phone || '';
    const composedReceiverAddr = [
      cust.specificAddress || cust.address || shipAddr.specificAddress || shipAddr.address,
      cust.ward || shipAddr.ward,
      cust.district || shipAddr.district,
      cust.city || cust.province || shipAddr.city || shipAddr.province
    ]
      .map((part) => String(part || '').trim())
      .filter(Boolean)
      .join(', ');
    const receiverAddr = composedReceiverAddr || cust.fullAddress || shipAddr.fullAddress || ord?.address || 'Địa chỉ nhận hàng';
    return { receiverName, receiverPhone, receiverAddr, note: cust.note || ord?.note || '' };
  };

  // Helper to open real print window for selected orders
  const handlePrintSlipsReal = (orderList: any[]) => {
    if (orderList.length === 0) return;
    if (!hasAnySlipSelected) {
      showAlert("Vui lòng chọn loại phiếu cần tạo!", "warning");
      return;
    }

    // Build printable HTML string
    const slipsHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <title>In Phiếu Gửi Hàng - Shop Sinh Viên</title>
        <style>
          @page {
            size: ${waybillFormat === 'thermal' ? '100mm 150mm' : 'A4'};
            margin: 4mm;
          }
          * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; }
          body { margin: 0; padding: 0; background: #fff; color: #111; }
          .slip-page {
            page-break-after: always;
            border: 2px solid #000;
            padding: 8px;
            margin-bottom: 12px;
            max-width: ${waybillFormat === 'thermal' ? '96mm' : '190mm'};
            margin-left: auto;
            margin-right: auto;
          }
          .slip-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-bottom: 2px solid #000;
            padding-bottom: 6px;
            margin-bottom: 6px;
          }
          .shop-title { font-size: 15px; font-weight: 900; text-transform: uppercase; color: #000; }
          .shop-sub { font-size: 9px; color: #444; }
          .carrier-badge {
            font-size: 11px;
            font-weight: 900;
            border: 1.5px solid #000;
            padding: 3px 6px;
            border-radius: 4px;
            text-transform: uppercase;
          }
          .barcode-box {
            text-align: center;
            border-bottom: 1.5px solid #000;
            padding: 6px 0;
            margin-bottom: 6px;
          }
          .barcode-bars {
            font-family: monospace;
            font-size: 22px;
            letter-spacing: 4px;
            font-weight: 900;
          }
          .tracking-num { font-size: 11px; font-weight: 800; }
          .address-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 6px;
            border-bottom: 1.5px solid #000;
            padding-bottom: 6px;
            margin-bottom: 6px;
            font-size: 10px;
            line-height: 1.3;
          }
          .addr-col { padding: 4px; }
          .addr-title { font-size: 9px; font-weight: 900; text-transform: uppercase; margin-bottom: 2px; }
          .items-table {
            width: 100%;
            border-collapse: collapse;
            font-size: 9px;
            margin-bottom: 6px;
          }
          .items-table th, .items-table td {
            border: 1px solid #444;
            padding: 3px 4px;
          }
          .items-table th { background: #eee; font-weight: 800; text-align: left; }
          .cod-box {
            display: flex;
            justify-content: space-between;
            align-items: center;
            border: 2px solid #000;
            padding: 6px 8px;
            margin-bottom: 6px;
            background: #fafafa;
          }
          .cod-label { font-size: 10px; font-weight: 800; text-transform: uppercase; }
          .cod-val { font-size: 16px; font-weight: 900; }
          .slip-footer {
            display: flex;
            justify-content: space-between;
            font-size: 8px;
            color: #333;
            border-top: 1px dashed #666;
            padding-top: 4px;
          }
          @media print {
            .no-print { display: none !important; }
            body { padding: 0; }
            .slip-page { margin-bottom: 0; }
          }
        </style>
      </head>
      <body>
        <div class="no-print" style="padding: 12px; background: #fff3cd; border-bottom: 1px solid #ffeeba; text-align: center; font-size: 13px;">
          <strong>SHOP SINH VIÊN - BẢN IN PHIẾU GỬI HÀNG</strong> | Đang in <strong>${orderList.length}</strong> kiện hàng.
          <button onclick="window.print()" style="margin-left: 12px; padding: 4px 12px; background: #ee4d2d; color: #fff; border: none; border-radius: 4px; font-weight: bold; cursor: pointer;">
            Bấm vào đây để In lại
          </button>
        </div>
        ${orderList.map((ord, idx) => {
          const tCode = ord.trackingCode || ('SV' + (ord.orderCode || ord.id).replace(/\D/g, '').slice(-8) + 'VN');
          const carrier = ord.shippingCarrier || 'SPX Express';
          const senderPhone = pickupAddress.phone || '039 6265 421';
          const senderAddr = `${pickupAddress.specificAddress || '165 Phan Đăng Lưu'}, ${pickupAddress.ward || 'P. Phù Liễn'}, ${pickupAddress.district || 'Q. Kiến An'}, ${pickupAddress.city || 'TP. Hải Phòng'}`;
          const cust = ord.customer || {};
          const shipAddr = ord.shippingAddress || {};
          const receiverName = cust.name || ord.customerName || shipAddr.name || 'Khách hàng';
          const receiverPhone = cust.phone || ord.customerPhone || ord.phone || shipAddr.phone || '';
          const composedReceiverAddr = [
            cust.specificAddress || cust.address || shipAddr.specificAddress || shipAddr.address,
            cust.ward || shipAddr.ward,
            cust.district || shipAddr.district,
            cust.city || cust.province || shipAddr.city || shipAddr.province
          ]
            .map((part) => String(part || '').trim())
            .filter(Boolean)
            .join(', ');
          const receiverAddr = composedReceiverAddr || cust.fullAddress || shipAddr.fullAddress || ord.address || 'Địa chỉ giao hàng';
          const isPaid = ord.paymentStatus === 'paid' || ord.paymentMethod === 'wallet' || ord.customer?.paymentMethod === 'wallet';
          const codAmount = isPaid ? '0 đ (ĐÃ THANH TOÁN)' : `${Number(ord.total || 0).toLocaleString('vi-VN')} đ`;

          return `
            <div class="slip-page">
              <div class="slip-header">
                <div>
                  <div class="shop-title">SHOP SINH VIÊN</div>
                  <div class="shop-sub">Văn phòng phẩm & Quà tặng học đường</div>
                </div>
                <div class="carrier-badge">${carrier}</div>
              </div>

              <div class="barcode-box">
                <div class="barcode-bars">||| | ||||| || |||| ||| |||</div>
                <div class="tracking-num">MÃ VẬN ĐƠN: <strong>${tCode}</strong></div>
                <div style="font-size: 9px; color: #555;">Mã đơn hàng: #${ord.orderCode || ord.id}</div>
              </div>

              <div class="address-grid">
                <div class="addr-col" style="border-right: 1px dashed #666;">
                  <div class="addr-title">TỪ (NGƯỜI GỬI):</div>
                  <div style="font-weight: 800;">Shop Sinh Viên</div>
                  <div>SĐT: ${senderPhone}</div>
                  <div>Đ/c: ${senderAddr}</div>
                </div>
                <div class="addr-col">
                  <div class="addr-title">ĐẾN (NGƯỜI NHẬN):</div>
                  <div style="font-weight: 800;">${receiverName}</div>
                  <div>SĐT: ${receiverPhone}</div>
                  <div>Đ/c: ${receiverAddr}</div>
                </div>
              </div>

              <div class="cod-box">
                <div class="cod-label">TIỀN THU NGƯỜI NHẬN (COD):</div>
                <div class="cod-val">${codAmount}</div>
              </div>

              <table class="items-table">
                <thead>
                  <tr>
                    <th style="width: 20px;">STT</th>
                    <th>Nội dung hàng hóa</th>
                    <th style="width: 30px; text-align: center;">SL</th>
                  </tr>
                </thead>
                <tbody>
                  ${(ord.items || []).map((it: any, i: number) => `
                    <tr>
                      <td style="text-align: center;">${i + 1}</td>
                      <td>
                        <strong>${it.product?.name || 'Sản phẩm'}</strong>
                        ${it.selectedOptions ? `<br/><span style="color:#666; font-size: 8px;">${Object.values(it.selectedOptions).join(', ')}</span>` : ''}
                      </td>
                      <td style="text-align: center; font-weight: 800;">${it.quantity || 1}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>

              <div style="font-size: 9px; margin-bottom: 6px; padding: 4px; background: #f5f5f5; border-radius: 4px;">
                <strong>Chỉ dẫn giao hàng:</strong> Cho khách xem hàng, không cho thử hàng. Hàng văn phòng phẩm dễ móp xin nhẹ tay.
              </div>

              <div class="slip-footer">
                <div>Ngày in: ${new Date().toLocaleDateString('vi-VN')}</div>
                <div>Chữ ký người nhận: .................................</div>
              </div>
            </div>
          `;
        }).join('')}
        <script>
          window.onload = function() {
            setTimeout(function() {
              window.print();
            }, 300);
          };
        </script>
      </body>
      </html>
    `;

    // Open dedicated in-page print preview modal (safe inside AI Studio iframe)
    void slipsHtml;
    setActivePrintOrders(orderList);
    setShowInPagePrintPreview(true);

    // 2. Mark orders as printed according to selected slip type(s)
    if (canEdit) {
      const updated = { ...printedOrders };
      orderList.forEach(o => {
        const prev = updated[String(o.id)] || {};
        updated[String(o.id)] = {
          ...prev,
          waybill: Boolean(prev.waybill || slipOptions.waybill || slipOptions.waybill_and_packing),
          packing: Boolean(prev.packing || slipOptions.packing || slipOptions.waybill_and_packing),
          picking: Boolean(prev.picking || slipOptions.picking)
        };
      });
      setPrintedOrders(updated);
      try {
        safeSetItem('shop_mass_printed_orders', JSON.stringify(updated));
      } catch {
        /* ignore */
      }
    }
  };

  // Calculate order deadline status:
  // Deadline is 24 hours after order creation
  const getOrderDeadlineInfo = (order: any): 'expired' | 'within24' | 'above24' => {
    const createdTime = order.createdAt ? new Date(order.createdAt).getTime() : Date.now();
    const deadlineTime = createdTime + 24 * 3600 * 1000;
    const now = Date.now();
    const diffMs = deadlineTime - now;

    if (diffMs < 0) return 'expired';
    if (diffMs <= 24 * 3600 * 1000) return 'within24';
    return 'above24';
  };

  // Format deadline date
  const formatDeadlineDate = (createdAt?: string) => {
    const base = createdAt ? new Date(createdAt).getTime() : Date.now();
    const dl = new Date(base + 24 * 3600 * 1000);
    const d = String(dl.getDate()).padStart(2, '0');
    const m = String(dl.getMonth() + 1).padStart(2, '0');
    const y = dl.getFullYear();
    const h = String(dl.getHours()).padStart(2, '0');
    const min = String(dl.getMinutes()).padStart(2, '0');
    return `${h}:${min} - ${d}/${m}/${y}`;
  };

  // Base list per tab:
  // - "Chờ giao hàng" (to_process): orders that have NOT had pickup requested yet (!order.pickupRequestedAt && !order.trackingCode)
  // - "Tạo phiếu" (processed): orders where pickup was requested (order.pickupRequestedAt || order.trackingCode)
  const baseTabOrders = useMemo(() => {
    return orders.filter(order => {
      if (order.status === 'Chờ xác nhận') return false;
      if (order.status === 'Đã hủy' || order.status === 'Trả hàng' || order.status === 'Giao không thành công') {
        return false;
      }

      const hasPickupOrTracking = Boolean(order.pickupRequestedAt) || Boolean(order.trackingCode);

      if (activeTab === 'to_process') {
        // Chờ giao hàng: MUST NOT have requested pickup
        return (order.status === 'Chờ lấy hàng' || order.status === 'Đang xử lý') && !hasPickupOrTracking;
      } else {
        // Tạo phiếu: Has requested pickup and waiting for printing / handover
        return (order.status === 'Chờ lấy hàng' || order.status === 'Đang xử lý') && hasPickupOrTracking;
      }
    });
  }, [orders, activeTab]);

  // Tab counts
  const tabCounts = useMemo(() => {
    const toProcess = orders.filter(o => 
      o.status !== 'Chờ xác nhận' &&
      (o.status === 'Chờ lấy hàng' || o.status === 'Đang xử lý') &&
      !o.pickupRequestedAt && !o.trackingCode &&
      o.status !== 'Đã hủy' && o.status !== 'Trả hàng' && o.status !== 'Giao không thành công'
    ).length;

    const processed = orders.filter(o => 
      o.status !== 'Chờ xác nhận' &&
      (o.status === 'Chờ lấy hàng' || o.status === 'Đang xử lý') &&
      (Boolean(o.pickupRequestedAt) || Boolean(o.trackingCode)) &&
      o.status !== 'Đã hủy' && o.status !== 'Trả hàng' && o.status !== 'Giao không thành công'
    ).length;

    return { toProcess, processed };
  }, [orders]);

  // Deadline dynamic counts in current tab
  const deadlineCounts = useMemo(() => {
    let expired = 0;
    let within24 = 0;
    let above24 = 0;

    baseTabOrders.forEach(order => {
      const info = getOrderDeadlineInfo(order);
      if (info === 'expired') expired++;
      else if (info === 'within24') within24++;
      else if (info === 'above24') above24++;
    });

    return { all: baseTabOrders.length, expired, within24, above24 };
  }, [baseTabOrders]);

  // Carrier dynamic counts
  const carrierCounts = useMemo(() => {
    const map: Record<string, number> = {};
    availableCarriers.forEach(c => { map[c.id] = 0; });
    baseTabOrders.forEach(o => {
      const c = o.shippingCarrier || availableCarriers[0]?.id || 'SPX Express';
      if (map[c] !== undefined) map[c]++;
      else if (availableCarriers[0] && map[availableCarriers[0].id] !== undefined) map[availableCarriers[0].id]++;
    });
    return map;
  }, [baseTabOrders, availableCarriers]);

  // Category counts
  const categoryCounts = useMemo(() => {
    let standard = 0;
    let express = 0;
    baseTabOrders.forEach(o => {
      if (o.customer?.shippingMethod === 'express' || o.shippingCarrier?.toLowerCase().includes('hoả tốc')) {
        express++;
      } else {
        standard++;
      }
    });
    return { all: baseTabOrders.length, standard, express };
  }, [baseTabOrders]);

  // Filtered orders list based on chips and inputs
  const filteredOrders = useMemo(() => {
    return baseTabOrders.filter(order => {
      // 1. Order category filter
      if (orderCategory === 'standard') {
        const isExp = order.customer?.shippingMethod === 'express' || order.shippingCarrier?.toLowerCase().includes('hoả tốc');
        if (isExp) return false;
      } else if (orderCategory === 'express') {
        const isExp = order.customer?.shippingMethod === 'express' || order.shippingCarrier?.toLowerCase().includes('hoả tốc');
        if (!isExp) return false;
      }

      // 2. Deadline filter
      if (deadlineFilter !== 'all') {
        const dInfo = getOrderDeadlineInfo(order);
        if (dInfo !== deadlineFilter) return false;
      }

      // 3. Carrier filter
      if (carrierFilter !== 'all') {
        const c = order.shippingCarrier || 'SPX Express';
        if (c !== carrierFilter) return false;
      }

      // 4. Process status in "Tạo phiếu" tab
      if (activeTab === 'processed') {
        const isHandled = Boolean(order.handedOverToCarrier);
        if (processStatusTab === 'processed' && !isHandled) return false;
        if (processStatusTab === 'unprocessed' && isHandled) return false;
      }

      // 5. Print status filter
      if (printStatusFilter !== 'all') {
        const isPrinted = printedOrders[order.id]?.waybill;
        if (printStatusFilter === 'printed' && !isPrinted) return false;
        if (printStatusFilter === 'not_printed' && isPrinted) return false;
      }

      // 6. Confirm Date filter
      if (confirmDateFilter) {
        const d = order.createdAt ? new Date(order.createdAt) : null;
        const orderDate = d && !isNaN(d.getTime()) ? d.toISOString().split('T')[0] : '';
        if (orderDate !== confirmDateFilter) return false;
      }

      // 7. Product keyword search
      if (productSearch.trim()) {
        const q = productSearch.toLowerCase().trim();
        const matchCode = String(order.id).toLowerCase().includes(q) || (order.orderCode && order.orderCode.toLowerCase().includes(q));
        const matchTracking = order.trackingCode && order.trackingCode.toLowerCase().includes(q);
        const matchItems = order.items && order.items.some((it: any) => 
          (it.product?.name && it.product.name.toLowerCase().includes(q)) ||
          (it.name && it.name.toLowerCase().includes(q))
        );
        if (!matchCode && !matchTracking && !matchItems) return false;
      }

      return true;
    });
  }, [
    baseTabOrders, orderCategory, deadlineFilter, carrierFilter, activeTab, 
    processStatusTab, printStatusFilter, confirmDateFilter, productSearch, printedOrders
  ]);

  // Select all / toggle selection
  const handleToggleSelectAll = () => {
    if (selectedOrderIds.length === filteredOrders.length) {
      setSelectedOrderIds([]);
    } else {
      setSelectedOrderIds(filteredOrders.map(o => String(o.id)));
    }
  };

  const handleToggleSelectOrder = (orderId: string) => {
    setSelectedOrderIds(prev => 
      prev.includes(orderId) ? prev.filter(id => id !== orderId) : [...prev, orderId]
    );
  };

  // Helper to generate realistic tracking code based on carrier
  const generateTrackingCode = (carrierName: string) => {
    const randomDigits = Math.floor(100000000 + Math.random() * 900000000);
    if (carrierName.includes('SPX')) return `SPXVN08${randomDigits.toString().slice(0, 7)}`;
    if (carrierName.includes('Nhanh') || carrierName.includes('GHN')) return `GHNVN${randomDigits}`;
    if (carrierName.includes('Tiết Kiệm') || carrierName.includes('GHTK')) return `GHTKVN${randomDigits}`;
    if (carrierName.includes('Viettel')) return `VTP${randomDigits}`;
    return `VNPOST${randomDigits}`;
  };

  // RIGHT CARD ACTION: "Yêu cầu đơn vị vận chuyển đến lấy hàng"
  // Updates orders with tracking code, marks prepped, and moves them to "Tạo phiếu" tab!
  const handleRequestPickup = async () => {
    if (!canEdit) return;
    const targetOrderIds = selectedOrderIds.length > 0 
      ? selectedOrderIds 
      : filteredOrders.map(o => String(o.id));

    if (targetOrderIds.length === 0) {
      showAlert("Vui lòng tích chọn ít nhất 1 đơn hàng để yêu cầu lấy hàng!", "warning");
      return;
    }

    setIsProcessing(true);
    try {
      const updates = targetOrderIds.map(async (orderId) => {
        const order = orders.find(o => String(o.id) === orderId);
        const carrier = order?.shippingCarrier || carrierFilter !== 'all' ? carrierFilter : 'SPX Express';
        const trackingCode = order?.trackingCode || generateTrackingCode(carrier);
        
        await onUpdateOrderStatus(orderId, {
          status: 'Chờ lấy hàng',
          trackingCode: trackingCode,
          pickupRequestedAt: new Date().toISOString(),
          pickupDate: realtimePickupDate,
          shippingCarrier: carrier
        });
      });

      await Promise.all(updates);
      showAlert(`Đã yêu cầu đơn vị vận chuyển đến lấy hàng thành công cho ${targetOrderIds.length} đơn hàng! Đơn đã tự động chuyển sang mục Tạo phiếu.`, "success");
      
      // Auto switch to "Tạo phiếu" tab as requested by user
      setActiveTab('processed');
      setSelectedOrderIds(targetOrderIds);
    } catch (err) {
      console.error(err);
      showAlert("Có lỗi xảy ra khi yêu cầu lấy hàng.", "error");
    } finally {
      setIsProcessing(false);
    }
  };

  // Action: Toggle slip print status
  const handleTogglePrintStatus = (orderId: string, type: 'waybill' | 'packing' | 'picking') => {
    if (!canEdit) return;
    const current = printedOrders[orderId] || {};
    const updated = {
      ...printedOrders,
      [orderId]: {
        ...current,
        [type]: !current[type]
      }
    };
    setPrintedOrders(updated);
    try {
      safeSetItem('shop_mass_printed_orders', JSON.stringify(updated));
    } catch {
      /* ignore */
    }
  };

  // Action: Xác nhận giao cho đơn vị vận chuyển
  const handleConfirmCarrierHandover = async () => {
    if (!canEdit) return;
    if (selectedOrderIds.length === 0) {
      showAlert("Vui lòng tích chọn ít nhất 1 đơn hàng để bàn giao cho ĐVVC!", "warning");
      return;
    }

    setIsProcessing(true);
    try {
      const updates = selectedOrderIds.map(async (orderId) => {
        await onUpdateOrderStatus(orderId, {
          status: 'Đang giao hàng',
          handedOverToCarrier: true,
          handedOverAt: new Date().toISOString()
        });
      });

      await Promise.all(updates);
      showAlert(`Đã xác nhận bàn giao thành công ${selectedOrderIds.length} kiện hàng cho đơn vị vận chuyển! Đơn hàng đã chuyển sang Quản lý vận chuyển 🚚`, "success");
      setSelectedOrderIds([]);
    } catch (err) {
      console.error(err);
      showAlert("Có lỗi xảy ra khi bàn giao kiện hàng cho ĐVVC.", "error");
    } finally {
      setIsProcessing(false);
    }
  };

  // Cancel order handler
  const handleCancelSelectedOrder = async (orderId: string) => {
    if (!canDelete) return;
    try {
      await onUpdateOrderStatus(orderId, {
        status: 'Đã hủy',
        cancelledBy: 'Admin / Nhân viên (Chuẩn bị hàng loạt)',
        cancelledByType: 'admin',
        cancelReason: cancelReason,
        adminCancelReason: cancelReason,
        cancelledAt: new Date().toISOString()
      });
      showAlert(`Đã hủy đơn hàng #${orderId} thành công!`, 'success');
      setSelectedOrderForDetail(null);
      setShowCancelPrompt(false);
      setSelectedOrderIds(prev => prev.filter(id => id !== orderId));
    } catch (e) {
      console.error(e);
      showAlert('Lỗi khi hủy đơn hàng.', 'error');
    }
  };

  // Calculate estimated revenue for an order
  const calculateEstimatedRevenue = (order: any) => {
    const totalPay = Number(order.total) || 0;
    const shipping = Number(order.shipping) || 0;
    const discount = Number(order.discount) || 0;
    // Estimated platform fee: 5% of order subtotal
    const platformFeeRate = 0.05;
    const subtotal = Math.max(0, totalPay - shipping + discount);
    const platformFee = Math.round(subtotal * platformFeeRate);
    // Estimated payment fixed fee: 1.5%
    const paymentProcessingFee = Math.round(totalPay * 0.015);
    // Estimated net revenue for seller
    const estimatedNetRevenue = Math.max(0, totalPay - platformFee - paymentProcessingFee);

    return {
      subtotal,
      totalPay,
      shipping,
      discount,
      platformFee,
      paymentProcessingFee,
      estimatedNetRevenue
    };
  };

  const isSelectionEmpty = selectedOrderIds.length === 0;

  return (
    <div className="space-y-5 animate-fade-in text-gray-800 pb-16">
      {/* TOP HEADER: 2 Tabs matching Shopee Seller Mass Ship */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-xs p-1 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveTab('to_process');
              setSelectedOrderIds([]);
            }}
            className={`px-6 py-3 rounded-xl font-black text-sm flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === 'to_process'
                ? 'bg-[#ee4d2d] text-white shadow-sm'
                : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
            }`}
          >
            <Package className="w-4 h-4" />
            <span>Chờ giao hàng</span>
            <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${
              activeTab === 'to_process' ? 'bg-white/25 text-white' : 'bg-gray-200 text-gray-700'
            }`}>
              {tabCounts.toProcess}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('processed');
              setSelectedOrderIds([]);
            }}
            className={`px-6 py-3 rounded-xl font-black text-sm flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === 'processed'
                ? 'bg-[#ee4d2d] text-white shadow-sm'
                : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
            }`}
          >
            <Printer className="w-4 h-4" />
            <span>Tạo phiếu</span>
            <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${
              activeTab === 'processed' ? 'bg-white/25 text-white' : 'bg-gray-200 text-gray-700'
            }`}>
              {tabCounts.processed}
            </span>
          </button>
        </div>

        <div className="pr-4 hidden md:flex items-center gap-2 text-xs font-bold text-gray-500">
          <Clock className="w-4 h-4 text-[#ee4d2d]" />
          <span>Chuẩn bị đơn hàng loạt & Tự động điều phối</span>
        </div>
      </div>

      {/* MAIN TWO-COLUMN LAYOUT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: Filters + Orders Table (8 cols on lg) */}
        <div className="lg:col-span-8 space-y-4">
          {/* FILTER CHIPS CONTAINER */}
          <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-xs space-y-3">
            {/* Row 1: Loại đơn hàng chips */}
            <div className="flex items-center gap-4 text-xs font-medium text-gray-700">
              <span className="w-28 font-bold text-gray-500 shrink-0">Loại đơn hàng</span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOrderCategory('all')}
                  className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer border ${
                    orderCategory === 'all'
                      ? 'border-[#ee4d2d] text-[#ee4d2d] bg-white font-black'
                      : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  Tất cả ({categoryCounts.all})
                </button>
                <button
                  type="button"
                  onClick={() => setOrderCategory('standard')}
                  className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer border ${
                    orderCategory === 'standard'
                      ? 'border-[#ee4d2d] text-[#ee4d2d] bg-white'
                      : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  Đơn thường ({categoryCounts.standard})
                </button>
                <button
                  type="button"
                  onClick={() => setOrderCategory('express')}
                  className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer border ${
                    orderCategory === 'express'
                      ? 'border-[#ee4d2d] text-[#ee4d2d] bg-white'
                      : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  Đơn Hoả Tốc ({categoryCounts.express})
                </button>
              </div>
            </div>

            {/* Row 2: Hạn giao hàng chips (Hoạt động chuẩn xác với Quá hạn, Trong vòng 24h, Trên 24h) */}
            <div className="flex items-center gap-4 text-xs font-medium text-gray-700">
              <span className="w-28 font-bold text-gray-500 shrink-0">Hạn giao hàng</span>
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { id: 'all', label: `Tất cả trạng thái (${deadlineCounts.all})` },
                  { id: 'expired', label: `Quá hạn giao hàng (${deadlineCounts.expired})`, isRed: true },
                  { id: 'within24', label: `Trong vòng 24 tiếng (${deadlineCounts.within24})`, isOrange: true },
                  { id: 'above24', label: `Trên 24 tiếng (${deadlineCounts.above24})` }
                ].map(chip => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setDeadlineFilter(chip.id as any)}
                    className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer border ${
                      deadlineFilter === chip.id
                        ? 'border-[#ee4d2d] text-[#ee4d2d] bg-white font-black'
                        : chip.isRed && chip.label.includes('(0)') === false
                        ? 'border-red-200 text-red-600 bg-red-50/50'
                        : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Row 3: Đơn vị vận chuyển chips (Ưu tiên SPX Express, GHN, GHTK) */}
            <div className="flex items-start gap-4 text-xs font-medium text-gray-700 pt-1">
              <span className="w-28 font-bold text-gray-500 shrink-0 pt-1">Đơn vị vận chuyển</span>
              <div className="flex flex-wrap items-center gap-1.5 max-h-36 overflow-y-auto custom-scrollbar pr-1">
                <button
                  type="button"
                  onClick={() => setCarrierFilter('all')}
                  className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer border ${
                    carrierFilter === 'all'
                      ? 'border-[#ee4d2d] text-[#ee4d2d] bg-white font-black'
                      : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  Tất cả ({baseTabOrders.length})
                </button>
                {availableCarriers.map(carrier => {
                  const count = carrierCounts[carrier.id] || 0;
                  const isSelected = carrierFilter === carrier.id;
                  return (
                    <button
                      key={carrier.id}
                      type="button"
                      onClick={() => setCarrierFilter(carrier.id)}
                      className={`px-2.5 py-1 rounded-full text-xs font-bold transition-all cursor-pointer border ${
                        isSelected
                          ? 'border-[#ee4d2d] text-[#ee4d2d] bg-white shadow-xs font-black'
                          : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                      }`}
                    >
                      {carrier.label} ({count})
                    </button>
                  );
                })}
              </div>
            </div>

            {/* If in "Tạo phiếu" tab: Trạng thái đơn hàng chips */}
            {activeTab === 'processed' && (
              <div className="flex items-center gap-4 text-xs font-medium text-gray-700 pt-1">
                <span className="w-28 font-bold text-gray-500 shrink-0">Trạng thái bàn giao</span>
                <div className="flex flex-wrap items-center gap-2">
                  {[
                    { id: 'all', label: `Tất cả (${tabCounts.processed})` },
                    { id: 'unprocessed', label: `Chờ giao cho ĐVVC` },
                    { id: 'processed', label: `Đã giao cho ĐVVC` }
                  ].map(chip => (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setProcessStatusTab(chip.id as any)}
                      className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer border ${
                        processStatusTab === chip.id
                          ? 'border-[#ee4d2d] text-[#ee4d2d] bg-white font-black'
                          : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                      }`}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* EXTENDED FILTERS: Collapsed by default, expand on toggle */}
          {showExtendedFilters ? (
            <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-xs space-y-4 animate-fade-in">
              <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                <span className="text-xs font-black text-gray-800 uppercase tracking-wider">
                  Bộ lọc chi tiết đơn đặt hàng
                </span>
                <button
                  type="button"
                  onClick={() => setShowExtendedFilters(false)}
                  className="text-xs text-gray-500 hover:text-gray-800 font-bold flex items-center gap-1 cursor-pointer"
                >
                  <span>Rút gọn bộ lọc</span>
                  <ChevronUp className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                {/* 1. Loại đơn hàng dropdown */}
                <div>
                  <label className="text-gray-500 font-bold block mb-1">Loại đơn hàng</label>
                  <select 
                    value={orderTypeDropdown} 
                    onChange={e => setOrderTypeDropdown(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl outline-none focus:border-[#ee4d2d] bg-gray-50/50"
                  >
                    <option value="all">Tất cả đơn hàng</option>
                    <option value="standard">Đơn Tiêu chuẩn</option>
                    <option value="express">Đơn Hỏa tốc</option>
                  </select>
                </div>

                {/* 2. Thời gian xác nhận đơn đặt */}
                <div>
                  <label className="text-gray-500 font-bold block mb-1">Thời gian xác nhận đơn</label>
                  <input
                    type="date"
                    value={confirmDateFilter}
                    onChange={e => setConfirmDateFilter(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl outline-none focus:border-[#ee4d2d] bg-gray-50/50"
                  />
                </div>

                {/* 3. Sản phẩm search */}
                <div>
                  <label className="text-gray-500 font-bold block mb-1">Tìm kiếm sản phẩm / Mã đơn</label>
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Tên sản phẩm, SKU, mã đơn..."
                      value={productSearch}
                      onChange={e => setProductSearch(e.target.value)}
                      className="w-full pl-8 pr-3 py-2 border border-gray-200 rounded-xl outline-none focus:border-[#ee4d2d] bg-gray-50/50 text-xs"
                    />
                    <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => {
                    setProductSearch('');
                    setConfirmDateFilter('');
                    setOrderTypeDropdown('all');
                    setPrintStatusFilter('all');
                    setShippingMethodDropdown('all');
                  }}
                  className="px-4 py-1.5 rounded-lg border border-gray-200 text-gray-600 font-bold text-xs hover:bg-gray-100 cursor-pointer"
                >
                  Đặt lại
                </button>
              </div>
            </div>
          ) : (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowExtendedFilters(true)}
                className="text-xs text-gray-600 hover:text-[#ee4d2d] font-bold flex items-center gap-1.5 bg-white px-3.5 py-1.5 rounded-xl border border-gray-200 shadow-2xs cursor-pointer transition-colors"
              >
                <Filter className="w-3.5 h-3.5 text-[#ee4d2d]" />
                <span>Mở rộng bộ lọc (Loại đơn, Thời gian, Sản phẩm)</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* ORDERS TABLE CONTAINER */}
          <div className="border border-gray-200 rounded-2xl overflow-hidden shadow-xs bg-white">
            {/* Table Toolbar */}
            <div className="p-3.5 bg-gray-50/80 border-b border-gray-200 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleToggleSelectAll}
                  className="flex items-center gap-2 font-black text-gray-700 hover:text-[#ee4d2d] cursor-pointer"
                >
                  {selectedOrderIds.length > 0 && selectedOrderIds.length === filteredOrders.length ? (
                    <CheckSquare className="w-4 h-4 text-[#ee4d2d]" />
                  ) : (
                    <Square className="w-4 h-4 text-gray-400" />
                  )}
                  <span>Chọn tất cả ({filteredOrders.length})</span>
                </button>

                {selectedOrderIds.length > 0 && (
                  <span className="text-xs font-bold text-[#ee4d2d] bg-orange-50 px-2 py-0.5 rounded-full border border-orange-200">
                    Đã chọn {selectedOrderIds.length} đơn
                  </span>
                )}
              </div>

              {/* In "Tạo phiếu" tab: Carrier Handover Button */}
              {activeTab === 'processed' && canEdit && (
                <button
                  type="button"
                  disabled={selectedOrderIds.length === 0 || isProcessing}
                  onClick={handleConfirmCarrierHandover}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black flex items-center gap-2 shadow-xs transition-all disabled:opacity-50 cursor-pointer"
                  title="Xác nhận giao hàng cho ĐVVC lấy đi"
                >
                  <Truck className="w-4 h-4" />
                  <span>Xác nhận giao cho đơn vị vận chuyển</span>
                </button>
              )}
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50/50 text-[11px] font-black text-gray-500 uppercase tracking-wider">
                    <th className="py-3 px-3 w-10 text-center"></th>
                    <th className="py-3 px-3">Mã đơn hàng</th>
                    <th className="py-3 px-3 text-center">Sản phẩm</th>
                    <th className="py-3 px-3">Người mua</th>
                    <th className="py-3 px-3">Đơn vị vận chuyển</th>
                    {activeTab === 'to_process' ? (
                      <>
                        <th className="py-3 px-3">Thời gian xác nhận</th>
                        <th className="py-3 px-3">Trạng thái đơn hàng</th>
                      </>
                    ) : (
                      <>
                        <th className="py-3 px-3">Mã vận đơn</th>
                        <th className="py-3 px-3">Thời gian xác nhận</th>
                        <th className="py-3 px-3 text-center">Đã in</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredOrders.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-gray-400 font-medium">
                        Không có đơn hàng nào phù hợp với bộ lọc hiện tại.
                      </td>
                    </tr>
                  ) : (
                    filteredOrders.map(order => {
                      const isSelected = selectedOrderIds.includes(String(order.id));
                      const carrier = order.shippingCarrier || 'SPX Express';
                      const items = order.items || [];
                      const prints = printedOrders[order.id] || {};

                      // Date format: Time - Ngày/tháng/năm
                      const createdDateObj = order.createdAt ? new Date(order.createdAt) : new Date();
                      const confirmTimeFormatted = `${String(createdDateObj.getHours()).padStart(2, '0')}:${String(createdDateObj.getMinutes()).padStart(2, '0')} - ${String(createdDateObj.getDate()).padStart(2, '0')}/${String(createdDateObj.getMonth() + 1).padStart(2, '0')}/${createdDateObj.getFullYear()}`;
                      
                      const deadlineText = formatDeadlineDate(order.createdAt);

                      return (
                        <tr 
                          key={order.id} 
                          className={`hover:bg-orange-50/30 transition-colors ${
                            isSelected ? 'bg-orange-50/50' : ''
                          }`}
                        >
                          <td className="py-3 px-3 text-center align-middle">
                            <button
                              type="button"
                              onClick={() => handleToggleSelectOrder(String(order.id))}
                              className="text-gray-400 hover:text-[#ee4d2d] cursor-pointer"
                            >
                              {isSelected ? (
                                <CheckSquare className="w-4 h-4 text-[#ee4d2d]" />
                              ) : (
                                <Square className="w-4 h-4" />
                              )}
                            </button>
                          </td>

                          {/* 1. Mã đơn hàng (Bấm vào xem chi tiết, có nút hủy, tính doanh thu ước tính) */}
                          <td className="py-3 px-3 align-top font-medium">
                            <button
                              type="button"
                              onClick={() => setSelectedOrderForDetail(order)}
                              className="font-mono font-black text-[#ee4d2d] hover:underline block text-left cursor-pointer"
                              title="Bấm để xem chi tiết đơn hàng, tính doanh thu ước tính và hủy đơn"
                            >
                              #{order.orderCode || order.id}
                            </button>
                            <span className="text-[10px] text-gray-400 font-bold block mt-0.5">
                              {(order.total || 0).toLocaleString('vi-VN')} đ
                            </span>
                          </td>

                          {/* 2. Sản phẩm (CHỈ HIỆN HÌNH ẢNH, KHÔNG CẦN HIỆN TÊN VÀ SỐ LƯỢNG) */}
                          <td className="py-3 px-3 align-middle text-center">
                            <div className="flex items-center justify-center -space-x-2 overflow-hidden py-1">
                              {items.slice(0, 3).map((it: any, iIdx: number) => {
                                const prodImg = it.product?.image || it.image || "https://picsum.photos/seed/item/100/100";
                                return (
                                  <img 
                                    key={iIdx}
                                    src={prodImg} 
                                    alt="" 
                                    className="w-11 h-11 rounded-xl object-cover border-2 border-white shadow-2xs shrink-0"
                                    title={it.product?.name || "Sản phẩm"}
                                  />
                                );
                              })}
                              {items.length > 3 && (
                                <div className="w-8 h-8 rounded-xl bg-gray-100 border-2 border-white text-gray-600 text-[10px] font-black flex items-center justify-center">
                                  +{items.length - 3}
                                </div>
                              )}
                            </div>
                          </td>

                          {/* 3. Người mua */}
                          <td className="py-3 px-3 align-top">
                            <p className="font-bold text-gray-900 truncate max-w-[120px]">
                              {order.customer?.name || "Khách hàng"}
                            </p>
                            <p className="text-[11px] font-mono text-gray-500">
                              {order.customer?.phone || "09xxxxxx"}
                            </p>
                          </td>

                          {/* 4. Đơn vị vận chuyển */}
                          <td className="py-3 px-3 align-top">
                            <span className="px-2.5 py-1 rounded-lg text-[10px] font-black bg-orange-50 text-[#ee4d2d] border border-orange-200 inline-block">
                              {carrier}
                            </span>
                          </td>

                          {activeTab === 'to_process' ? (
                            <>
                              {/* 5. Thời gian xác nhận đơn hàng (Time - Ngày/tháng/năm) */}
                              <td className="py-3 px-3 align-top whitespace-nowrap text-gray-600 font-mono text-[11px]">
                                {confirmTimeFormatted}
                              </td>

                              {/* 6. Trạng thái đơn hàng (Cần được xử lý trong 12 giờ - Để tránh việc giao hàng trễ, vui lòng giao hàng/chuẩn bị hàng trước ...) */}
                              <td className="py-3 px-3 align-top max-w-xs">
                                <div className="space-y-1">
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-800 border border-amber-200">
                                    <Clock className="w-3 h-3 text-amber-600" />
                                    Cần được xử lý trong 12 giờ
                                  </span>
                                  <p className="text-[10px] text-gray-500 leading-tight">
                                    Để tránh giao hàng trễ, vui lòng chuẩn bị và giao hàng trước{' '}
                                    <strong className="text-gray-800 font-mono font-bold">{deadlineText}</strong>
                                  </p>
                                </div>
                              </td>
                            </>
                          ) : (
                            <>
                              {/* 5. Mã vận đơn */}
                              <td className="py-3 px-3 align-top">
                                <span className="font-mono font-bold text-xs text-gray-900 bg-gray-50 px-2 py-1 rounded-lg border border-gray-200 inline-block">
                                  {order.trackingCode || generateTrackingCode(carrier)}
                                </span>
                              </td>

                              {/* 6. Thời gian xác nhận đặt đơn */}
                              <td className="py-3 px-3 align-top whitespace-nowrap text-gray-600 font-mono text-[11px]">
                                {confirmTimeFormatted}
                              </td>

                              {/* 7. Đã in (Phiếu gửi hàng, Phiếu đóng gói, Phiếu xuất hàng) */}
                              <td className="py-3 px-3 align-middle text-center whitespace-nowrap">
                                <div className="flex flex-col gap-1 items-center">
                                  {/* Phiếu gửi hàng */}
                                  <button
                                    type="button"
                                    disabled={!canEdit}
                                    onClick={() => handleTogglePrintStatus(order.id, 'waybill')}
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-colors flex items-center gap-1 ${canEdit ? 'cursor-pointer' : 'cursor-default opacity-80'} ${
                                      prints.waybill 
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-300' 
                                        : 'bg-gray-50 text-gray-500 border-gray-200 hover:bg-gray-100'
                                    }`}
                                    title={canEdit ? "Nhấn để đổi trạng thái in Phiếu gửi hàng" : "Chế độ chỉ xem"}
                                  >
                                    <span>{prints.waybill ? '✓' : '○'} Phiếu gửi hàng</span>
                                  </button>

                                  {/* Phiếu đóng gói */}
                                  <button
                                    type="button"
                                    disabled={!canEdit}
                                    onClick={() => handleTogglePrintStatus(order.id, 'packing')}
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-colors flex items-center gap-1 ${canEdit ? 'cursor-pointer' : 'cursor-default opacity-80'} ${
                                      prints.packing 
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-300' 
                                        : 'bg-gray-50 text-gray-500 border-gray-200 hover:bg-gray-100'
                                    }`}
                                    title={canEdit ? "Nhấn để đổi trạng thái in Phiếu đóng gói" : "Chế độ chỉ xem"}
                                  >
                                    <span>{prints.packing ? '✓' : '○'} Đóng gói</span>
                                  </button>

                                  {/* Phiếu xuất hàng */}
                                  <button
                                    type="button"
                                    disabled={!canEdit}
                                    onClick={() => handleTogglePrintStatus(order.id, 'picking')}
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-colors flex items-center gap-1 ${canEdit ? 'cursor-pointer' : 'cursor-default opacity-80'} ${
                                      prints.picking 
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-300' 
                                        : 'bg-gray-50 text-gray-500 border-gray-200 hover:bg-gray-100'
                                    }`}
                                    title={canEdit ? "Nhấn để đổi trạng thái in Phiếu xuất hàng" : "Chế độ chỉ xem"}
                                  >
                                    <span>{prints.picking ? '✓' : '○'} Xuất hàng</span>
                                  </button>
                                </div>
                              </td>
                            </>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Action Cards (4 cols on lg) */}
        <div className="lg:col-span-4">
          {activeTab === 'to_process' ? (
            /* TAB 1: Chuẩn bị đơn hàng loạt Card */
            <div className={`bg-white rounded-2xl border p-5 shadow-xs space-y-5 sticky top-4 transition-all ${
              isSelectionEmpty ? 'border-gray-200 bg-gray-50/70' : 'border-gray-200 shadow-sm'
            }`}>
              <div>
                <h3 className="text-base font-black text-gray-900">Chuẩn bị đơn hàng loạt</h3>
                {isSelectionEmpty ? (
                  <p className="text-xs font-bold text-gray-400 mt-1">
                    Vui lòng tích chọn đơn hoặc "Chọn tất cả" để chuẩn bị đơn hàng loạt
                  </p>
                ) : (
                  <p className="text-xs font-bold text-[#ee4d2d] mt-1">
                    {selectedOrderIds.length} kiện hàng sẽ được vận chuyển ({selectedOrderIds.length} đơn đã chọn)
                  </p>
                )}
              </div>

              {/* Card Pickup: Chuyển sang Cài đặt vận chuyển khi sửa địa chỉ lấy hàng */}
              <div className={`border rounded-2xl p-4 space-y-4 transition-all ${
                isSelectionEmpty ? 'border-gray-200 bg-gray-100/60 opacity-60' : 'border-gray-200 bg-gray-50/40'
              }`}>
                <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                  <span className="text-xs font-black text-gray-800 uppercase tracking-wider">Pickup (Lấy hàng)</span>
                  {canEdit && onNavigateToShippingSettings && (
                    <button
                      type="button"
                      onClick={() => onNavigateToShippingSettings()}
                      className="text-[11px] font-bold text-[#ee4d2d] hover:underline cursor-pointer"
                    >
                      Sửa địa chỉ lấy hàng
                    </button>
                  )}
                </div>

                <div className="space-y-1">
                  <span className="text-[11px] font-bold text-gray-500 block">Địa chỉ lấy hàng</span>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-xs text-gray-900">{pickupAddress.name}</span>
                    <span className="font-mono text-xs text-gray-600 font-bold">{pickupAddress.phone}</span>
                    <span className="px-1.5 py-0.2 bg-teal-50 text-teal-700 border border-teal-200 rounded text-[9px] font-bold">
                      Mặc định
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-700">{pickupAddress.specificAddress}</p>
                  <p className="text-[11px] text-gray-500">{pickupAddress.ward}, {pickupAddress.district}</p>
                  <p className="text-[11px] text-gray-500">{pickupAddress.city}</p>
                </div>

                {/* NGÀY LẤY HÀNG: Chỉ hiện lên & cập nhật khi người dùng tích chọn sản phẩm/đơn hàng */}
                {!isSelectionEmpty ? (
                  <div className="space-y-1.5 pt-2 border-t border-gray-100 animate-fade-in">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-gray-700 block">Ngày lấy hàng dự kiến</span>
                      <span className="text-[10px] bg-emerald-50 text-emerald-700 font-bold px-2 py-0.5 rounded border border-emerald-200">
                        Đã cập nhật theo đơn chọn
                      </span>
                    </div>
                    <div className="px-3 py-2.5 bg-emerald-50/60 border border-emerald-200 rounded-xl font-mono font-bold text-xs text-emerald-900 shadow-2xs flex items-center gap-2">
                      <span>📅</span>
                      <span>{realtimePickupDate}</span>
                      <span className="text-[10px] text-emerald-600 font-sans font-normal ml-auto"></span>
                    </div>
                  </div>
                ) : (
                  <div className="pt-2 border-t border-gray-100 text-center py-2">
                    <p className="text-[11px] text-gray-400 font-medium italic">
                      ⏳ Tích chọn đơn hàng để cập nhật ngày lấy hàng
                    </p>
                  </div>
                )}
              </div>

              {/* Action Button: Yêu cầu ĐVVC đến lấy hàng */}
              {canEdit ? (
                <button
                  type="button"
                  disabled={isSelectionEmpty || isProcessing}
                  onClick={handleRequestPickup}
                  className="w-full py-3.5 bg-[#ee4d2d] hover:bg-[#d73211] disabled:bg-gray-200 disabled:text-gray-400 text-white font-black rounded-xl text-xs shadow-md shadow-orange-100 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:cursor-not-allowed"
                >
                  {isProcessing ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Đang gửi yêu cầu...</span>
                    </>
                  ) : (
                    <>
                      <Truck className="w-4 h-4" />
                      <span>Yêu cầu đơn vị vận chuyển đến lấy hàng</span>
                    </>
                  )}
                </button>
              ) : (
                <div className="w-full py-3 px-4 bg-amber-50 border border-amber-200 rounded-xl text-[11px] font-bold text-amber-800 text-center">
                  Bạn đang ở chế độ chỉ xem (không thể yêu cầu lấy hàng).
                </div>
              )}
            </div>
          ) : (
            /* TAB 2: Tạo phiếu hàng loạt Card - MATCHING IMAGE 1 */
            <div className="bg-white rounded-2xl border border-gray-200 p-5 sm:p-6 shadow-sm space-y-5 sticky top-4">
              <div>
                <h3 className="text-base sm:text-lg font-black text-gray-900">Tạo phiếu hàng loạt</h3>
                {filteredOrders.length === 0 ? (
                  <p className="text-xs font-semibold text-red-500 mt-1">
                    ⚠️ Không có đơn hàng nào trong danh sách tạo phiếu
                  </p>
                ) : isSelectionEmpty ? (
                  <p className="text-xs font-semibold text-amber-600 mt-1">
                    Vui lòng tích chọn kiện hàng ở bảng bên trái để tạo phiếu
                  </p>
                ) : (
                  <p className="text-xs font-semibold text-emerald-600 mt-1">
                    Đã chọn {selectedOrderIds.length} kiện hàng sẵn sàng tạo phiếu
                  </p>
                )}
              </div>

              {filteredOrders.length === 0 ? (
                <div className="p-4 bg-gray-50 border border-dashed border-gray-300 rounded-xl text-center space-y-2">
                  <FileText className="w-8 h-8 text-gray-400 mx-auto" />
                  <p className="text-xs font-bold text-gray-600">
                    Hiện chưa có đơn hàng nào cần in phiếu
                  </p>
                  <p className="text-[11px] text-gray-400 leading-normal">
                    Hãy chuyển sang tab "Chờ giao hàng" để xác nhận và tạo mã vận đơn trước khi tạo phiếu hàng loạt.
                  </p>
                </div>
              ) : (
                <div className={`space-y-4 text-xs transition-opacity ${isSelectionEmpty ? 'opacity-50 pointer-events-none select-none' : ''}`}>
                  {/* 1. Phiếu xuất hàng */}
                  <label className="flex items-center gap-3 cursor-pointer select-none">
                    <input 
                      type="checkbox"
                      disabled={isSelectionEmpty}
                      checked={slipOptions.picking}
                      onChange={e => handleSelectSlipOption('picking', e.target.checked)}
                      className="w-4 h-4 rounded border-gray-300 text-[#ee4d2d] focus:ring-[#ee4d2d] cursor-pointer disabled:cursor-not-allowed"
                    />
                    <span className="font-semibold text-gray-800 text-xs">Phiếu xuất hàng</span>
                  </label>

                  {/* 2. Phiếu gửi hàng và Phiếu đóng gói */}
                  <label className="flex items-center gap-3 cursor-pointer select-none">
                    <input 
                      type="checkbox"
                      disabled={isSelectionEmpty}
                      checked={slipOptions.waybill_and_packing}
                      onChange={e => handleSelectSlipOption('waybill_and_packing', e.target.checked)}
                      className="w-4 h-4 rounded border-gray-300 text-[#ee4d2d] focus:ring-[#ee4d2d] cursor-pointer disabled:cursor-not-allowed"
                    />
                    <span className="font-semibold text-gray-800 text-xs flex items-center gap-1">
                      <span>Phiếu gửi hàng và Phiếu đóng gói</span>
                      <HelpCircle className="w-3.5 h-3.5 text-gray-400" />
                    </span>
                  </label>

                  {/* 3. Phiếu gửi hàng */}
                  <div className="space-y-2">
                    <label className="flex items-center gap-3 cursor-pointer select-none">
                      <input 
                        type="checkbox"
                        disabled={isSelectionEmpty}
                        checked={slipOptions.waybill}
                        onChange={e => handleSelectSlipOption('waybill', e.target.checked)}
                        className="w-4 h-4 rounded border-gray-300 text-[#ee4d2d] focus:ring-[#ee4d2d] cursor-pointer disabled:cursor-not-allowed"
                      />
                      <span className="font-semibold text-gray-800 text-xs">Phiếu gửi hàng</span>
                    </label>

                    {/* Sub options: In thường vs In nhiệt (chỉ hiện khi tích chọn Phiếu gửi hàng) */}
                    {slipOptions.waybill && (
                      <div className="bg-gray-50/80 p-3.5 rounded-xl space-y-2 border border-gray-100 ml-7">
                        <div className="flex items-center gap-6">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input 
                              type="radio"
                              name="waybillFormat"
                              disabled={isSelectionEmpty}
                              checked={waybillFormat === 'regular'}
                              onChange={() => setWaybillFormat('regular')}
                              className="accent-[#ee4d2d] cursor-pointer disabled:cursor-not-allowed"
                            />
                            <span className="text-gray-700 font-medium">In thường</span>
                          </label>
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input 
                              type="radio"
                              name="waybillFormat"
                              disabled={isSelectionEmpty}
                              checked={waybillFormat === 'thermal'}
                              onChange={() => setWaybillFormat('thermal')}
                              className="accent-[#ee4d2d] cursor-pointer disabled:cursor-not-allowed"
                            />
                            <span className="text-gray-900 font-bold">In nhiệt (Thermal)</span>
                          </label>
                        </div>
                        <p className="text-[11px] text-gray-400 leading-normal">
                          In nhiệt phiếu gửi hàng bằng cách kết nối máy tính / máy tính xách tay của bạn với máy in nhiệt
                        </p>
                      </div>
                    )}
                  </div>

                  {/* 4. Phiếu đóng gói */}
                  <div className="space-y-2">
                    <label className="flex items-center gap-3 cursor-pointer select-none">
                      <input 
                        type="checkbox"
                        disabled={isSelectionEmpty}
                        checked={slipOptions.packing}
                        onChange={e => handleSelectSlipOption('packing', e.target.checked)}
                        className="w-4 h-4 rounded border-gray-300 text-[#ee4d2d] focus:ring-[#ee4d2d] cursor-pointer disabled:cursor-not-allowed"
                      />
                      <span className="font-semibold text-gray-800 text-xs">Phiếu đóng gói</span>
                    </label>

                    {slipOptions.packing && (
                      <div className="bg-gray-50/80 p-3 rounded-xl border border-gray-100 ml-7 flex items-center gap-6">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input 
                            type="radio"
                            name="packingFormat"
                            disabled={isSelectionEmpty}
                            checked={packingFormat === 'pdf'}
                            onChange={() => setPackingFormat('pdf')}
                            className="accent-[#ee4d2d] cursor-pointer disabled:cursor-not-allowed"
                          />
                          <span className="text-gray-700 font-medium">PDF</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input 
                            type="radio"
                            name="packingFormat"
                            disabled={isSelectionEmpty}
                            checked={packingFormat === 'excel'}
                            onChange={() => setPackingFormat('excel')}
                            className="accent-[#ee4d2d] cursor-pointer disabled:cursor-not-allowed"
                          />
                          <span className="text-gray-700 font-medium">Excel</span>
                        </label>
                      </div>
                    )}
                  </div>

                  {/* Phiếu được xuất ra box */}
                  <div className="space-y-1.5 pt-2 border-t border-gray-100">
                    <span className="text-xs font-semibold text-gray-700 block">Phiếu được xuất ra</span>
                    <div className="bg-gray-50/80 p-3 rounded-xl border border-gray-100 flex items-center gap-2.5">
                      <FileText className="w-5 h-5 text-red-500 fill-red-50 shrink-0" />
                      <span className="font-semibold text-gray-900 text-xs">
                        {getSelectedSlipOutputLabel()}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Action Button: Tạo phiếu đã chọn (Border Red / Coral button) */}
              <button
                type="button"
                disabled={isSelectionEmpty || filteredOrders.length === 0 || !hasAnySlipSelected}
                onClick={() => {
                  if (filteredOrders.length === 0) {
                    showAlert("Không có đơn hàng nào để tạo phiếu!", "warning");
                    return;
                  }
                  if (selectedOrderIds.length === 0) {
                    showAlert("Vui lòng tích chọn ít nhất 1 đơn hàng để tạo phiếu!", "warning");
                    return;
                  }
                  if (!hasAnySlipSelected) {
                    showAlert("Vui lòng chọn loại phiếu cần tạo!", "warning");
                    return;
                  }
                  const ordersToPrint = orders.filter(o => selectedOrderIds.includes(String(o.id)));
                  handlePrintSlipsReal(ordersToPrint);
                }}
                className="w-full py-2.5 border border-[#ee4d2d] text-[#ee4d2d] hover:bg-red-50 disabled:border-gray-200 disabled:text-gray-400 disabled:bg-gray-50 font-bold rounded-lg text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <Printer className="w-4 h-4" />
                <span>
                  {filteredOrders.length === 0 
                    ? 'Không có đơn hàng để tạo phiếu' 
                    : isSelectionEmpty 
                      ? 'Tạo phiếu đã chọn (0 đơn)' 
                      : `Tạo phiếu đã chọn (${selectedOrderIds.length} đơn)`
                  }
                </span>
              </button>

              <p className="text-[11px] text-gray-400 text-center leading-normal">
                Chọn 1 loại phiếu ở trên rồi bấm tạo phiếu để xem trước và in.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* QUICK ORDER DETAIL & ESTIMATED REVENUE MODAL */}
      {selectedOrderForDetail && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl p-6 sm:p-8 space-y-6 text-xs text-gray-800">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-gray-100 pb-4">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-gray-400">Chi tiết đơn hàng</span>
                <h3 className="text-xl font-black text-gray-900 mt-0.5">
                  #{selectedOrderForDetail.orderCode || selectedOrderForDetail.id}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedOrderForDetail(null);
                  setShowCancelPrompt(false);
                }}
                className="p-2 text-gray-400 hover:text-gray-700 rounded-xl hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Customer & Shipping summary */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-gray-50 border border-gray-200/80">
              <div className="space-y-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-gray-400">Khách hàng nhận</span>
                <p className="font-bold text-gray-900 text-sm">{selectedOrderForDetail.customer?.name}</p>
                <p className="font-mono text-gray-600">{selectedOrderForDetail.customer?.phone}</p>
                <p className="text-gray-500 text-[11px] leading-tight">
                  {selectedOrderForDetail.customer?.specificAddress || selectedOrderForDetail.customer?.address}, {selectedOrderForDetail.customer?.ward}, {selectedOrderForDetail.customer?.district}, {selectedOrderForDetail.customer?.city || selectedOrderForDetail.customer?.province}
                </p>
              </div>

              <div className="space-y-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-gray-400">Vận chuyển & Thanh toán</span>
                <p className="font-bold text-gray-900">ĐVVC: <span className="text-[#ee4d2d]">{selectedOrderForDetail.shippingCarrier || 'SPX Express'}</span></p>
                {selectedOrderForDetail.trackingCode && (
                  <p className="font-mono text-[11px] text-gray-600">Mã vận đơn: {selectedOrderForDetail.trackingCode}</p>
                )}
                <p className="text-gray-600">Phương thức: {selectedOrderForDetail.customer?.paymentMethod || 'COD'}</p>
                <p className="text-gray-600">Trạng thái đơn: <strong className="text-amber-700">{selectedOrderForDetail.status}</strong></p>
              </div>
            </div>

            {/* Products List */}
            <div className="space-y-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-gray-400 block">Sản phẩm trong đơn</span>
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {(selectedOrderForDetail.items || []).map((it: any, iIdx: number) => {
                  const prod = it.product || it;
                  return (
                    <div key={iIdx} className="flex items-center gap-3 p-2.5 rounded-xl border border-gray-100 bg-white">
                      <img 
                        src={prod.image || "https://picsum.photos/seed/item/80/80"} 
                        alt="" 
                        className="w-12 h-12 rounded-lg object-cover border border-gray-100 shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-gray-900 truncate">{prod.name || "Sản phẩm"}</p>
                        <p className="text-[11px] text-gray-400">
                          {Number(prod.price || 0).toLocaleString('vi-VN')} đ × {it.quantity || 1}
                        </p>
                      </div>
                      <span className="font-black text-gray-900">
                        {((Number(prod.price || 0)) * (it.quantity || 1)).toLocaleString('vi-VN')} đ
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* PHẦN TÍNH DOANH THU ƯỚC TÍNH */}
            {(() => {
              const calc = calculateEstimatedRevenue(selectedOrderForDetail);
              return (
                <div className="p-4 rounded-2xl bg-gradient-to-br from-orange-50/80 to-amber-50/40 border border-orange-200/80 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-wider text-orange-900 flex items-center gap-1.5">
                      <DollarSign className="w-4 h-4 text-[#ee4d2d]" />
                      Bảng tính doanh thu ước tính của Shop
                    </span>
                    <span className="text-[10px] bg-orange-100 text-[#ee4d2d] px-2 py-0.5 rounded-full font-bold">
                      Dự kiến quyết toán
                    </span>
                  </div>

                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between text-gray-600">
                      <span>Tổng tiền hàng khách thanh toán:</span>
                      <span className="font-bold text-gray-900">{calc.totalPay.toLocaleString('vi-VN')} đ</span>
                    </div>
                    {calc.discount > 0 && (
                      <div className="flex justify-between text-emerald-700">
                        <span>Voucher / Giảm giá trợ giá:</span>
                        <span>-{calc.discount.toLocaleString('vi-VN')} đ</span>
                      </div>
                    )}
                    <div className="flex justify-between text-rose-600">
                      <span>Phí vận hành đơn hàng (5%):</span>
                      <span>-{calc.platformFee.toLocaleString('vi-VN')} đ</span>
                    </div>
                    <div className="flex justify-between text-rose-600">
                      <span>Phí xử lý giao dịch cố định (1.5%):</span>
                      <span>-{calc.paymentProcessingFee.toLocaleString('vi-VN')} đ</span>
                    </div>
                    <div className="pt-2 border-t border-orange-200 flex justify-between items-baseline">
                      <div>
                        <span className="text-xs font-black text-gray-900 block">Doanh thu ước tính nhận về:</span>
                        <span className="text-[10px] text-gray-500">(Đã trừ các loại phí sàn dự kiến)</span>
                      </div>
                      <span className="text-lg font-black text-[#ee4d2d]">
                        {calc.estimatedNetRevenue.toLocaleString('vi-VN')} đ
                      </span>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Cancel Order Section / Buttons */}
            {showCancelPrompt && canDelete ? (
              <div className="p-4 rounded-2xl bg-red-50 border border-red-200 space-y-3 animate-fade-in">
                <span className="font-black text-xs text-red-700 block">Xác nhận hủy đơn hàng này?</span>
                <div>
                  <label className="text-[11px] font-bold text-gray-600 block mb-1">Lý do hủy đơn:</label>
                  <select
                    value={cancelReason}
                    onChange={e => setCancelReason(e.target.value)}
                    className="w-full px-3 py-2 border border-red-200 rounded-xl bg-white text-xs outline-none"
                  >
                    <option value="Hết hàng hoặc tạm ngưng bán">Hết hàng hoặc tạm ngưng bán</option>
                    <option value="Khách yêu cầu hủy qua chat/điện thoại">Khách yêu cầu hủy qua chat/điện thoại</option>
                    <option value="Sai thông tin địa chỉ người nhận">Sai thông tin địa chỉ người nhận</option>
                    <option value="Lý do khác từ Shop">Lý do khác từ Shop</option>
                  </select>
                </div>
                <div className="flex gap-2 justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => setShowCancelPrompt(false)}
                    className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl text-xs"
                  >
                    Không hủy
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCancelSelectedOrder(String(selectedOrderForDetail.id))}
                    className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-black rounded-xl text-xs shadow-xs"
                  >
                    Xác nhận hủy đơn hàng
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                {canDelete ? (
                  <button
                    type="button"
                    onClick={() => setShowCancelPrompt(true)}
                    className="px-4 py-2.5 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 rounded-xl font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <AlertTriangle className="w-4 h-4" />
                    <span>Hủy đơn hàng này</span>
                  </button>
                ) : (
                  <span className="text-[11px] text-gray-400 italic">Chế độ chỉ xem</span>
                )}

                <button
                  type="button"
                  onClick={() => setSelectedOrderForDetail(null)}
                  className="px-6 py-2.5 bg-gray-900 hover:bg-black text-white font-black rounded-xl text-xs cursor-pointer shadow-xs"
                >
                  Đóng chi tiết
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PRINT SLIP MODAL */}
      {showPrintModal && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-5 text-xs text-gray-800 shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="text-base font-black text-gray-900 flex items-center gap-2">
                <Printer className="w-5 h-5 text-[#ee4d2d]" />
                In phiếu đã chọn ({selectedOrderIds.length} đơn)
              </h3>
              <button 
                type="button" 
                onClick={() => setShowPrintModal(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 bg-gray-50 p-4 rounded-2xl border border-gray-200">
              <p className="font-bold text-gray-700">Các loại phiếu chuẩn bị in:</p>
              <ul className="list-disc list-inside space-y-1 text-gray-600 pl-1">
                {slipOptions.waybill && <li>Phiếu gửi hàng ({waybillFormat === 'thermal' ? 'Khổ A6 nhiệt' : 'Khổ A4'})</li>}
                {slipOptions.waybill_and_packing && <li>Phiếu gửi hàng & Phiếu đóng gói liền kề</li>}
                {slipOptions.picking && <li>Phiếu xuất hàng (Picking list)</li>}
                {slipOptions.packing && <li>Phiếu đóng gói độc lập</li>}
              </ul>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowPrintModal(false)}
                className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl text-xs"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => {
                  if (canEdit) {
                    const updated = { ...printedOrders };
                    selectedOrderIds.forEach(id => {
                      updated[id] = {
                        ...updated[id],
                        waybill: true,
                        packing: true,
                        picking: true
                      };
                    });
                    setPrintedOrders(updated);
                    try {
                      safeSetItem('shop_mass_printed_orders', JSON.stringify(updated));
                    } catch {
                      /* ignore */
                    }
                  }
                  setShowPrintModal(false);
                  showAlert(`Đã tạo và gửi lệnh in cho ${selectedOrderIds.length} đơn hàng!`, "success");
                  window.print();
                }}
                className="flex-1 py-3 bg-[#ee4d2d] hover:bg-[#d73211] text-white font-black rounded-xl text-xs shadow-md shadow-orange-100 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Tiến hành in ngay</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DEDICATED FULL-PAGE PRINT SCREEN (REAL PRINT FOR SHOP SINH VIEN) */}
      {showInPagePrintPreview && (() => {
        const previewOrders = activePrintOrders.length > 0
          ? activePrintOrders
          : orders.filter(o => selectedOrderIds.includes(String(o.id)));
        const activeSlipLabel = getSelectedSlipOutputLabel();

        const handleExportPackingExcel = () => {
          const escapeCsv = (val: unknown) => {
            const s = String(val ?? '').replace(/"/g, '""');
            return `"${s}"`;
          };
          const headers = ['STT', 'Mã đơn hàng', 'Mã vận đơn', 'Người nhận', 'SĐT', 'Địa chỉ nhận hàng', 'Tên sản phẩm', 'Phân loại', 'Số lượng', 'Ghi chú'];
          const rows: string[] = [headers.map(escapeCsv).join(',')];
          let stt = 1;
          previewOrders.forEach((ord) => {
            const { receiverName, receiverPhone, receiverAddr, note } = getOrderReceiverInfo(ord);
            const tCode = ord.trackingCode || ('SV' + String(ord.orderCode || ord.id).replace(/\D/g, '').slice(-8) + 'VN');
            (ord.items || []).forEach((it: any) => {
              const opts = it.selectedOptions
                ? Object.entries(it.selectedOptions).map(([k, v]) => `${k}: ${v}`).join(', ')
                : '';
              rows.push([
                stt++,
                ord.orderCode || ord.id,
                tCode,
                receiverName,
                receiverPhone,
                receiverAddr,
                it.product?.name || it.name || 'Sản phẩm',
                opts,
                it.quantity || 1,
                note
              ].map(escapeCsv).join(','));
            });
          });
          const blob = new Blob(['\uFEFF' + rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `phieu-dong-goi-${new Date().toISOString().slice(0, 10)}.csv`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
        };

        const renderWaybillSlip = (ord: any, idx: number) => {
          const tCode = ord.trackingCode || ('SV' + String(ord.orderCode || ord.id).replace(/\D/g, '').slice(-8) + 'VN');
          const carrier = ord.shippingCarrier || 'SPX Express';
          const senderPhone = pickupAddress.phone || '039 6265 421';
          const senderAddr = `${pickupAddress.specificAddress || '165 Phan Đăng Lưu'}, ${pickupAddress.ward || 'P. Phù Liễn'}, ${pickupAddress.district || 'Q. Kiến An'}, ${pickupAddress.city || 'TP. Hải Phòng'}`;
          const { receiverName, receiverPhone, receiverAddr } = getOrderReceiverInfo(ord);
          const isPaid = ord.paymentStatus === 'paid' || ord.paymentMethod === 'wallet' || ord.customer?.paymentMethod === 'wallet';
          const codAmount = isPaid ? '0 đ (ĐÃ THANH TOÁN)' : `${Number(ord.total || 0).toLocaleString('vi-VN')} đ`;

          return (
            <div
              key={`waybill-${ord.id || idx}`}
              className="slip-page-item bg-white border-2 border-black p-6 rounded-none shadow-md text-black font-sans w-full"
            >
              {/* Header */}
              <div className="flex justify-between items-start border-b-2 border-black pb-3 mb-3">
                <div>
                  <div className="text-lg font-black tracking-wider uppercase">SHOP SINH VIÊN</div>
                  <div className="text-[11px] text-gray-700 font-medium">Văn phòng phẩm & Phụ kiện học sinh, sinh viên</div>
                  <div className="text-[10px] font-black uppercase tracking-wider text-gray-900 mt-1">
                    PHIẾU GỬI HÀNG ({waybillFormat === 'thermal' ? 'In nhiệt' : 'In thường'})
                  </div>
                </div>
                <div className="text-right">
                  <span className="inline-block border-2 border-black px-3 py-1 text-xs font-black uppercase rounded">
                    {carrier}
                  </span>
                  <div className="text-[10px] text-gray-600 mt-1">Chuẩn giao hàng Shop Sinh Viên</div>
                </div>
              </div>

              {/* Barcode & Tracking */}
              <div className="text-center border-b-2 border-black pb-3 mb-3">
                <div className="font-mono text-2xl font-black tracking-[6px] py-1 select-none">
                  ||| | ||||| || |||| ||| ||| |||
                </div>
                <div className="text-xs font-black tracking-wider">
                  MÃ VẬN ĐƠN: <span className="font-mono text-sm underline">{tCode}</span>
                </div>
                <div className="text-[11px] font-bold text-gray-700 mt-0.5">
                  Mã đơn hàng: #{ord.orderCode || ord.id}
                </div>
              </div>

              {/* Sender and Receiver Grid */}
              <div className="grid grid-cols-2 gap-4 border-b-2 border-black pb-3 mb-3 text-xs leading-relaxed">
                <div className="border-r border-dashed border-gray-400 pr-3">
                  <div className="font-black uppercase text-[10px] text-gray-600 mb-1">TỪ (NGƯỜI GỬI):</div>
                  <div className="font-black text-sm">Shop Sinh Viên</div>
                  <div className="font-bold">SĐT: {senderPhone}</div>
                  <div className="text-gray-800">{senderAddr}</div>
                </div>

                <div className="pl-1">
                  <div className="font-black uppercase text-[10px] text-gray-600 mb-1">ĐẾN (NGƯỜI NHẬN):</div>
                  <div className="font-black text-sm">{receiverName}</div>
                  <div className="font-bold">SĐT: {receiverPhone || '---'}</div>
                  <div className="text-gray-800">{receiverAddr}</div>
                </div>
              </div>

              {/* COD Box */}
              <div className="border-2 border-black p-3 mb-3 bg-gray-50 flex justify-between items-center">
                <div>
                  <div className="text-[11px] font-black uppercase tracking-wider">TIỀN THU NGƯỜI NHẬN (COD):</div>
                  <div className="text-[10px] text-gray-500 font-medium">Chỉ thu đúng số tiền ghi trên phiếu</div>
                </div>
                <div className="text-xl font-black text-black">
                  {codAmount}
                </div>
              </div>

              {/* Items Table */}
              <div className="border border-black mb-3">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-gray-100 border-b border-black text-[10px] font-black uppercase">
                      <th className="p-2 border-r border-black w-8 text-center">STT</th>
                      <th className="p-2 border-r border-black">Tên sản phẩm</th>
                      <th className="p-2 border-r border-black w-32">Phân loại</th>
                      <th className="p-2 w-16 text-center">SL</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(ord.items || []).map((it: any, itIdx: number) => (
                      <tr key={itIdx} className="border-b border-gray-300 last:border-b-0 text-xs">
                        <td className="p-2 border-r border-black text-center font-bold">{itIdx + 1}</td>
                        <td className="p-2 border-r border-black font-semibold">{it.product?.name || it.name || 'Sản phẩm'}</td>
                        <td className="p-2 border-r border-black text-gray-600 text-[11px]">
                          {it.selectedOptions ? Object.entries(it.selectedOptions).map(([k, v]) => `${k}: ${v}`).join(', ') : '---'}
                        </td>
                        <td className="p-2 text-center font-black">{it.quantity || 1}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Shipping instructions */}
              <div className="bg-gray-50 p-2.5 rounded border border-gray-300 text-[11px] mb-3 leading-normal">
                <strong>Chỉ dẫn giao hàng:</strong> Cho khách xem hàng, không thử hàng. Hàng văn phòng phẩm dễ móp gãy xin nhẹ tay!
              </div>

              {/* Signatures */}
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-dashed border-gray-400 text-center text-[10px] text-gray-600">
                <div>
                  <div>Ngày in phiếu:</div>
                  <div className="font-bold text-black mt-1">{new Date().toLocaleDateString('vi-VN')}</div>
                </div>
                <div>
                  <div>Chữ ký người gửi:</div>
                  <div className="mt-8 text-[9px] italic">(Shop Sinh Viên)</div>
                </div>
                <div>
                  <div>Chữ ký người nhận:</div>
                  <div className="mt-8 text-[9px] italic">(Ký & ghi rõ họ tên)</div>
                </div>
              </div>
            </div>
          );
        };

        const renderPackingSlip = (ord: any, idx: number) => {
          const tCode = ord.trackingCode || ('SV' + String(ord.orderCode || ord.id).replace(/\D/g, '').slice(-8) + 'VN');
          const carrier = ord.shippingCarrier || 'SPX Express';
          const { receiverName, receiverPhone, receiverAddr, note } = getOrderReceiverInfo(ord);
          const items = ord.items || [];
          const totalQty = items.reduce((sum: number, it: any) => sum + (Number(it.quantity) || 1), 0);

          return (
            <div key={`packing-${ord.id || idx}`} className="slip-page-item bg-white border-2 border-black p-6 rounded-none shadow-md text-black font-sans w-full">
              <div className="flex justify-between items-start border-b-2 border-black pb-3 mb-4">
                <div>
                  <div className="text-lg font-black tracking-wider uppercase">PHIẾU ĐÓNG GÓI (PACKING SLIP)</div>
                  <div className="text-[11px] text-gray-700 font-medium">Shop Sinh Viên • Kiểm kê & đối soát trước khi niêm phong</div>
                </div>
                <div className="text-right space-y-1">
                  <span className="inline-block border-2 border-black px-3 py-1 text-xs font-black uppercase rounded bg-gray-100">
                    ĐỊNH DẠNG: {packingFormat.toUpperCase()}
                  </span>
                  <div className="text-[11px] font-mono font-bold text-gray-800">Đơn: #{ord.orderCode || ord.id}</div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-b border-black pb-3 mb-4 text-xs">
                <div className="space-y-1">
                  <div className="font-black uppercase text-[10px] text-gray-600">THÔNG TIN NGƯỜI NHẬN:</div>
                  <div className="font-black text-sm">{receiverName}</div>
                  <div className="font-bold">SĐT: {receiverPhone || '---'}</div>
                  <div className="text-gray-800">{receiverAddr}</div>
                </div>
                <div className="space-y-1 sm:border-l sm:border-dashed sm:border-gray-400 sm:pl-4">
                  <div className="font-black uppercase text-[10px] text-gray-600">THÔNG TIN VẬN CHUYỂN & ĐÓNG GÓI:</div>
                  <div>Đơn vị vận chuyển: <strong>{carrier}</strong></div>
                  <div>Mã vận đơn: <span className="font-mono font-bold">{tCode}</span></div>
                  <div>Ngày đặt đơn: <strong>{ord.createdAt ? new Date(ord.createdAt).toLocaleString('vi-VN') : new Date().toLocaleDateString('vi-VN')}</strong></div>
                </div>
              </div>

              {note && (
                <div className="mb-4 p-3 border border-black bg-amber-50 text-xs">
                  <strong>Ghi chú từ khách hàng:</strong> {note}
                </div>
              )}

              <div className="border border-black mb-4">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-gray-100 border-b border-black text-[10px] font-black uppercase">
                      <th className="p-2 border-r border-black w-10 text-center">STT</th>
                      <th className="p-2 border-r border-black">Tên sản phẩm cần đóng gói</th>
                      <th className="p-2 border-r border-black w-36">Phân loại</th>
                      <th className="p-2 border-r border-black w-16 text-center">SL</th>
                      <th className="p-2 w-24 text-center">Đã kiểm đủ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((it: any, itIdx: number) => (
                      <tr key={itIdx} className="border-b border-gray-300 last:border-b-0">
                        <td className="p-2 border-r border-black text-center font-bold">{itIdx + 1}</td>
                        <td className="p-2 border-r border-black font-semibold">{it.product?.name || it.name || 'Sản phẩm'}</td>
                        <td className="p-2 border-r border-black text-gray-600 text-[11px]">
                          {it.selectedOptions ? Object.entries(it.selectedOptions).map(([k, v]) => `${k}: ${v}`).join(', ') : '---'}
                        </td>
                        <td className="p-2 border-r border-black text-center font-black">{it.quantity || 1}</td>
                        <td className="p-2 text-center font-mono text-base">☐</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-gray-50 border-t border-black font-black text-xs">
                      <td colSpan={3} className="p-2 border-r border-black text-right uppercase">Tổng số lượng sản phẩm trong kiện:</td>
                      <td className="p-2 border-r border-black text-center">{totalQty}</td>
                      <td className="p-2 text-center text-[10px]">Đủ kiện</td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-2 border-t border-dashed border-gray-400 text-center text-[10px] text-gray-700">
                <div>
                  <div className="font-bold">Ngày đóng gói:</div>
                  <div className="font-bold text-black mt-1">{new Date().toLocaleDateString('vi-VN')}</div>
                </div>
                <div>
                  <div className="font-bold">Nhân viên đóng gói:</div>
                  <div className="mt-8 text-[9px] italic">(Ký & ghi rõ họ tên)</div>
                </div>
                <div>
                  <div className="font-bold">Kiểm tra đối soát:</div>
                  <div className="mt-8 text-[9px] italic">(Ký xác nhận)</div>
                </div>
              </div>
            </div>
          );
        };

        const renderPickingSlip = (orderList: any[]) => {
          const aggregatedItemsMap = new Map<string, {
            name: string;
            variant: string;
            totalQty: number;
            orderCodes: string[];
          }>();
          let grandTotalQty = 0;

          orderList.forEach((ord) => {
            const code = `#${ord.orderCode || ord.id}`;
            (ord.items || []).forEach((it: any) => {
              const name = it.product?.name || it.name || 'Sản phẩm';
              const variant = it.selectedOptions
                ? Object.entries(it.selectedOptions).map(([k, v]) => `${k}: ${v}`).join(', ')
                : 'Tiêu chuẩn';
              const qty = Number(it.quantity) || 1;
              grandTotalQty += qty;
              const key = `${name}__${variant}`;
              const existing = aggregatedItemsMap.get(key);
              if (existing) {
                existing.totalQty += qty;
                if (!existing.orderCodes.includes(code)) existing.orderCodes.push(code);
              } else {
                aggregatedItemsMap.set(key, { name, variant, totalQty: qty, orderCodes: [code] });
              }
            });
          });

          const aggregatedRows = Array.from(aggregatedItemsMap.values());

          return (
            <div key="picking-summary-slip" className="slip-page-item bg-white border-2 border-black p-6 rounded-none shadow-md text-black font-sans w-full space-y-5">
              <div className="flex justify-between items-start border-b-2 border-black pb-3">
                <div>
                  <div className="text-lg font-black tracking-wider uppercase">PHIẾU XUẤT HÀNG (PICKING LIST)</div>
                  <div className="text-[11px] text-gray-700 font-medium">Shop Sinh Viên • Danh sách tổng hợp xuất kho hàng loạt</div>
                </div>
                <div className="text-right text-xs space-y-0.5">
                  <div className="font-black border-2 border-black px-3 py-1 rounded uppercase bg-gray-100">
                    TỔNG ĐƠN XUẤT: {orderList.length} ĐƠN
                  </div>
                  <div className="text-[10px] text-gray-600 pt-1">Thời gian xuất: {new Date().toLocaleString('vi-VN')}</div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-black uppercase tracking-wider">
                  1. Tổng hợp hàng hóa cần lấy từ kho ({aggregatedRows.length} mã phân loại • {grandTotalQty} sản phẩm)
                </div>
                <div className="border border-black">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-gray-100 border-b border-black text-[10px] font-black uppercase">
                        <th className="p-2 border-r border-black w-10 text-center">STT</th>
                        <th className="p-2 border-r border-black">Tên sản phẩm</th>
                        <th className="p-2 border-r border-black w-36">Phân loại</th>
                        <th className="p-2 border-r border-black w-40">Đơn hàng liên quan</th>
                        <th className="p-2 border-r border-black w-20 text-center">Tổng SL</th>
                        <th className="p-2 w-20 text-center">Đã lấy</th>
                      </tr>
                    </thead>
                    <tbody>
                      {aggregatedRows.map((row, rIdx) => (
                        <tr key={rIdx} className="border-b border-gray-300 last:border-b-0">
                          <td className="p-2 border-r border-black text-center font-bold">{rIdx + 1}</td>
                          <td className="p-2 border-r border-black font-semibold">{row.name}</td>
                          <td className="p-2 border-r border-black text-gray-700 text-[11px]">{row.variant}</td>
                          <td className="p-2 border-r border-black font-mono text-[10px] text-gray-700">{row.orderCodes.join(', ')}</td>
                          <td className="p-2 border-r border-black text-center font-black text-sm">{row.totalQty}</td>
                          <td className="p-2 text-center font-mono text-base">☐</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-black uppercase tracking-wider">
                  2. Chi tiết xuất kho theo từng đơn hàng
                </div>
                <div className="border border-black">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-gray-100 border-b border-black text-[10px] font-black uppercase">
                        <th className="p-2 border-r border-black w-10 text-center">STT</th>
                        <th className="p-2 border-r border-black w-32">Mã đơn / Vận đơn</th>
                        <th className="p-2 border-r border-black w-40">Người nhận</th>
                        <th className="p-2 border-r border-black">Sản phẩm xuất</th>
                        <th className="p-2 w-20 text-center">Xác nhận</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orderList.map((ord, oIdx) => {
                        const tCode = ord.trackingCode || ('SV' + String(ord.orderCode || ord.id).replace(/\D/g, '').slice(-8) + 'VN');
                        const { receiverName, receiverPhone } = getOrderReceiverInfo(ord);
                        return (
                          <tr key={ord.id || oIdx} className="border-b border-gray-300 last:border-b-0 align-top">
                            <td className="p-2 border-r border-black text-center font-bold">{oIdx + 1}</td>
                            <td className="p-2 border-r border-black">
                              <div className="font-mono font-black">#{ord.orderCode || ord.id}</div>
                              <div className="font-mono text-[10px] text-gray-600">{tCode}</div>
                            </td>
                            <td className="p-2 border-r border-black">
                              <div className="font-bold">{receiverName}</div>
                              <div className="text-[10px] text-gray-600">{receiverPhone || '---'}</div>
                            </td>
                            <td className="p-2 border-r border-black space-y-1">
                              {(ord.items || []).map((it: any, itIdx: number) => (
                                <div key={itIdx} className="text-[11px]">
                                  • <strong>{it.product?.name || it.name || 'Sản phẩm'}</strong>{' '}
                                  {it.selectedOptions ? `(${Object.values(it.selectedOptions).join(', ')})` : ''} — <strong>x{it.quantity || 1}</strong>
                                </div>
                              ))}
                            </td>
                            <td className="p-2 text-center font-mono text-base">☐</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-3 border-t border-dashed border-gray-400 text-center text-[10px] text-gray-700">
                <div>
                  <div className="font-bold">Ngày xuất kho:</div>
                  <div className="font-bold text-black mt-1">{new Date().toLocaleDateString('vi-VN')}</div>
                </div>
                <div>
                  <div className="font-bold">Thủ kho / Người xuất hàng:</div>
                  <div className="mt-8 text-[9px] italic">(Ký & ghi rõ họ tên)</div>
                </div>
                <div>
                  <div className="font-bold">Người nhận bàn giao đóng gói:</div>
                  <div className="mt-8 text-[9px] italic">(Ký & ghi rõ họ tên)</div>
                </div>
              </div>
            </div>
          );
        };

        return (
          <div className="fixed inset-0 z-[200] bg-[#f3f4f6] flex flex-col overflow-y-auto animate-fade-in">
            {/* Printable Styles */}
            <style>{`
              @media print {
                body * { visibility: hidden !important; }
                #printable-slip-area, #printable-slip-area * { visibility: visible !important; }
                #printable-slip-area {
                  position: absolute !important;
                  left: 0 !important;
                  top: 0 !important;
                  width: 100% !important;
                  margin: 0 !important;
                  padding: 0 !important;
                  background: white !important;
                }
                .no-print { display: none !important; }
                .slip-page-item {
                  page-break-after: always !important;
                  break-after: page !important;
                  border: 2px solid #000 !important;
                  margin-bottom: 20px !important;
                }
              }
            `}</style>

            {/* Top Sticky Header (No Print) */}
            <header className="no-print sticky top-0 z-50 bg-white border-b border-gray-200 px-6 py-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#ee4d2d] text-white flex items-center justify-center font-black">
                  <Printer className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-black text-gray-900 uppercase tracking-tight">
                    Shop Sinh Viên - Trung Tâm In {activeSlipLabel}
                  </h2>
                  <p className="text-xs text-gray-500 font-bold">
                    Loại phiếu: {activeSlipLabel} • {previewOrders.length} đơn hàng • Nhấn "In Ngay" để in hoặc lưu PDF
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowInPagePrintPreview(false)}
                  className="px-5 py-2.5 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-all"
                >
                  <X className="w-4 h-4" />
                  <span>Quay lại Quản lý</span>
                </button>

                {slipOptions.packing && packingFormat === 'excel' && (
                  <button
                    type="button"
                    onClick={handleExportPackingExcel}
                    className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center gap-2 shadow-md cursor-pointer transition-all"
                  >
                    <FileText className="w-4 h-4" />
                    <span>Tải Excel (.csv)</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    window.print();
                  }}
                  className="px-6 py-2.5 rounded-xl bg-[#ee4d2d] hover:bg-[#d73211] text-white font-black text-xs flex items-center gap-2 shadow-lg shadow-orange-200 cursor-pointer transition-all animate-pulse"
                >
                  <Printer className="w-4 h-4" />
                  <span>In Ngay ({previewOrders.length} Đơn)</span>
                </button>
              </div>
            </header>

            {/* Slips Content */}
            <main className="flex-grow p-4 sm:p-8 flex flex-col items-center">
              <div id="printable-slip-area" className="w-full max-w-3xl space-y-8">
                {slipOptions.waybill_and_packing
                  ? previewOrders.flatMap((ord, idx) => [
                      renderWaybillSlip(ord, idx),
                      renderPackingSlip(ord, idx)
                    ])
                  : slipOptions.picking
                  ? renderPickingSlip(previewOrders)
                  : slipOptions.packing
                  ? previewOrders.map((ord, idx) => renderPackingSlip(ord, idx))
                  : previewOrders.map((ord, idx) => renderWaybillSlip(ord, idx))}
              </div>
            </main>
          </div>
        );
      })()}
    </div>
  );
};
