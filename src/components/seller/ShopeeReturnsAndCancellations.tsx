import React, { useState, useMemo } from 'react';
import { 
  Search, RotateCcw, AlertCircle, Copy, Check, Clock, 
  ExternalLink, ChevronDown, ChevronRight, Filter, Download, 
  HelpCircle, ShieldAlert, Sparkles, MessageSquare, ArrowUpDown, Hourglass, Eye, CheckCircle2, XCircle,
  Video, Image as ImageIcon, Play, X
} from 'lucide-react';
import { isTestOrSampleOrder, isTestReturnRequest } from '../../utils/testDataFilter';
import { isEffectiveCancelledOrder, getOrderCancelSource } from '../../utils/orderHelpers';

interface ShopeeReturnsAndCancellationsProps {
  orders: any[];
  returnRequests: any[];
  onUpdateOrderStatus: (orderId: string | number, updates: any) => Promise<void>;
  onUpdateReturnRequest?: (requestId: string | number, updates: any) => Promise<void>;
  onOpenOrderDetail?: (order: any) => void;
  showAlert?: (message: string, type?: 'success' | 'error' | 'info') => void;
  canEdit?: boolean;
}

export type MainReturnTab = 'all' | 'returns' | 'cancelled' | 'failed_delivery';
export type SubReturnTab = 'all' | 'returning' | 'refunded' | 'rejected' | 'disputed';

export const ShopeeReturnsAndCancellations: React.FC<ShopeeReturnsAndCancellationsProps> = ({
  orders,
  returnRequests = [],
  onUpdateOrderStatus,
  onUpdateReturnRequest,
  onOpenOrderDetail,
  showAlert = () => {},
  canEdit = true
}) => {
  // 1. Top tabs: Tất cả | Trả hàng & Hoàn tiền | Đơn đã hủy | Giao hàng thất bại
  const [mainTab, setMainTab] = useState<MainReturnTab>('all');
  
  // 2. Sub tabs
  const [subTab, setSubTab] = useState<SubReturnTab>('all');

  // 3. Priority & Important actions
  const [priorityFilter, setPriorityFilter] = useState<'all' | '1day' | '2days'>('all');
  const [actionFilter, setActionFilter] = useState<string>('all');

  // 4. Search & Filters
  const [searchKeyword, setSearchKeyword] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [previewImageModal, setPreviewImageModal] = useState<string | null>(null);
  const [rejectModalItem, setRejectModalItem] = useState<any | null>(null);
  const [rejectReasonInput, setRejectReasonInput] = useState('Sản phẩm không có lỗi từ phía shop hoặc đã qua sử dụng');

  const getEmbedVideoUrl = (url: string): string | null => {
    if (!url) return null;
    const trimmed = url.trim();
    const ytMatch = trimmed.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
    if (ytMatch && ytMatch[1]) {
      return `https://www.youtube.com/embed/${ytMatch[1]}`;
    }
    return null;
  };

  // Combine returnRequests and cancelled/failed orders into unified real records
  const unifiedItems = useMemo(() => {
    const list: any[] = [];

    // Add actual return requests
    returnRequests.forEach(req => {
      if (isTestReturnRequest(req)) return;
      const relatedOrder = orders.find(o => String(o.id) === String(req.orderId)) || {};
      if (relatedOrder.id && isTestOrSampleOrder(relatedOrder)) return;
      const items = req.items || relatedOrder.items || [];
      const firstItem = items[0] || {};
      const prod = firstItem.product || firstItem;

      const buyerName = req.customerName || relatedOrder.customer?.name || 'Khách hàng';
      const buyerPhone = req.customerPhone || relatedOrder.customer?.phone || '';
      const orderCode = relatedOrder.orderCode || req.orderCode || String(req.orderId || relatedOrder.id || 'N/A');
      const returnCode = req.returnCode || `TH-${String(req.id || orderCode).slice(-8).toUpperCase()}`;

      const fullOrder = {
        ...relatedOrder,
        id: relatedOrder.id || req.orderId || req.id,
        orderCode: relatedOrder.orderCode || req.orderCode || req.orderId,
        createdAt: relatedOrder.createdAt || req.createdAt,
        customer: {
          name: buyerName,
          phone: buyerPhone,
          address: relatedOrder.customer?.address || relatedOrder.customer?.fullAddress || req.address || 'Hải Phòng',
          fullAddress: relatedOrder.customer?.fullAddress || relatedOrder.customer?.address || req.address || 'Hải Phòng',
          paymentMethod: relatedOrder.customer?.paymentMethod || req.refundMethod || 'Chuyển khoản ngân hàng',
          shippingMethod: relatedOrder.customer?.shippingMethod || 'standard',
          ...(relatedOrder.customer || {})
        },
        items: (relatedOrder.items && relatedOrder.items.length > 0) ? relatedOrder.items : (req.items || [{
          product: prod,
          quantity: firstItem.quantity || 1,
          selectedOptions: firstItem.selectedOptions || {}
        }]),
        total: relatedOrder.total || req.refundAmount || prod.price || 0,
        discount: relatedOrder.discount || 0,
        shipping: relatedOrder.shipping || 0,
        coinsUsed: relatedOrder.coinsUsed || 0,
        status: relatedOrder.status || req.status || 'Trả hàng',
        // Return / Refund specific fields matching customer side 100%:
        returnCode: returnCode,
        returnReason: req.reason || 'Sản phẩm lỗi hoặc không đúng mô tả',
        returnNotes: req.notes || req.details || '',
        proofImage: req.proofImage || req.proofLink || '',
        proofImages: Array.isArray(req.proofImages) && req.proofImages.length > 0 ? req.proofImages : (req.proofImage ? [req.proofImage] : []),
        proofVideo: req.proofVideo || '',
        proofLink: req.proofLink || req.proofImage || '',
        refundAmount: req.refundAmount || relatedOrder.total || prod.price || 0,
        refundMethod: req.refundMethod || 'Chuyển khoản ngân hàng',
        refundBankInfo: req.refundBankInfo || null,
        returnRequestStatus: req.status || 'Chờ bạn xác nhận hoàn tiền',
        adminNote: req.adminNote || req.rejectReason || '',
        rawReturnRequest: req
      };

      list.push({
        id: req.id || `RET-${req.orderId}`,
        type: 'return',
        orderId: req.orderId || relatedOrder.id || 'N/A',
        returnCode,
        orderCode,
        buyerName,
        buyerPhone,
        product: {
          name: prod.name || 'Sản phẩm hoàn trả',
          image: prod.image || 'https://picsum.photos/seed/return/100/100',
          price: prod.price || relatedOrder.total || 0,
          quantity: firstItem.quantity || 1,
          variation: firstItem.selectedOptions ? Object.values(firstItem.selectedOptions).join(', ') : (firstItem.variantName || 'Mặc định')
        },
        refundAmount: req.refundAmount || relatedOrder.total || prod.price || 0,
        compensationAmount: 0,
        reason: req.reason || 'Sản phẩm lỗi hoặc không đúng mô tả',
        reasonLabel: 'Lý do từ Khách hàng:',
        cancelSourceType: 'customer',
        actorLabel: 'Khách hàng',
        proofLink: req.proofLink || req.proofImage || '',
        proofImages: Array.isArray(req.proofImages) && req.proofImages.length > 0 ? req.proofImages : (req.proofImage ? [req.proofImage] : []),
        proofVideo: req.proofVideo || '',
        proofNotes: req.notes || req.details || '',
        refundMethod: req.refundMethod || 'Chuyển khoản ngân hàng',
        refundBankInfo: req.refundBankInfo || null,
        adjustReason: req.rejectReason || '-',
        solution: 'Trả hàng & Hoàn tiền',
        status: req.status || 'Chờ bạn xác nhận hoàn tiền',
        statusSubtext: 'Vui lòng kiểm tra minh chứng và phản hồi yêu cầu của khách hàng.',
        forwardShipping: {
          status: 'Đã giao',
          date: relatedOrder.deliveredAt ? new Date(relatedOrder.deliveredAt).toLocaleDateString('vi-VN') : 'Đã giao hàng',
          carrier: relatedOrder.shippingCarrier || 'SPX Express'
        },
        returnShipping: {
          status: req.status === 'Đã hoàn tiền' ? 'Đã hoàn tiền' : 'Đang xử lý',
          date: req.createdAt ? new Date(req.createdAt).toLocaleDateString('vi-VN') : 'Mới yêu cầu',
          carrier: relatedOrder.shippingCarrier || 'SPX Express',
          trackingCode: relatedOrder.trackingCode || `SPXVN${Math.floor(100000000000 + Math.random() * 900000000000)}`
        },
        expiresInDays: 1,
        createdAt: req.createdAt || new Date().toISOString(),
        raw: req,
        rawOrder: relatedOrder,
        fullOrder: fullOrder
      });
    });

    // Add cancelled & failed orders
    orders.forEach(order => {
      if (isTestOrSampleOrder(order)) return;
      const isCancelled = isEffectiveCancelledOrder(order);
      const isBoomed = order.status === 'Giao không thành công' || order.isBoomed;
      const isReturnOrder = order.status === 'Trả hàng';

      if (!isCancelled && !isBoomed && !isReturnOrder) return;

      // Avoid duplication if already in returnRequests
      if (returnRequests.some(r => String(r.orderId) === String(order.id))) return;

      const items = order.items || [];
      const firstItem = items[0] || {};
      const prod = firstItem.product || firstItem;

      const buyerName = order.customer?.name || 'Khách hàng';
      const buyerPhone = order.customer?.phone || '';
      const orderCode = order.orderCode || String(order.id);
      const returnCode = isCancelled ? `HUY-${String(order.id).slice(-8).toUpperCase()}` : `BOOM-${String(order.id).slice(-8).toUpperCase()}`;
      const cancelSource = getOrderCancelSource(order);

      const fullCancelledOrder = {
        ...order,
        id: order.id,
        orderCode: order.orderCode || String(order.id),
        createdAt: order.createdAt,
        customer: {
          name: buyerName,
          phone: buyerPhone,
          address: order.customer?.address || order.customer?.fullAddress || 'Hải Phòng',
          fullAddress: order.customer?.fullAddress || order.customer?.address || 'Hải Phòng',
          paymentMethod: order.customer?.paymentMethod || 'COD',
          shippingMethod: order.customer?.shippingMethod || 'standard',
          ...(order.customer || {})
        },
        items: order.items || [],
        total: order.total || 0,
        discount: order.discount || 0,
        shipping: order.shipping || 0,
        coinsUsed: order.coinsUsed || 0,
        status: order.status,
        cancelReason: isReturnOrder ? (order.returnReason || order.cancelReason || 'Khách hàng trả hàng') : cancelSource.reasonText,
        cancelledBy: isReturnOrder ? 'Khách hàng' : cancelSource.actorLabel,
        cancelledByType: isReturnOrder ? 'customer' : cancelSource.sourceType,
        failedDeliveryReason: order.failedDeliveryReason || (isBoomed ? 'Khách từ chối nhận (Boom hàng)' : undefined)
      };

      list.push({
        id: `ORD-${order.id}`,
        type: isBoomed ? 'failed_delivery' : isCancelled ? 'cancelled' : 'return',
        orderId: order.id,
        returnCode,
        orderCode,
        buyerName,
        buyerPhone,
        product: {
          name: prod.name || 'Sản phẩm đơn hàng',
          image: prod.image || 'https://picsum.photos/seed/order/100/100',
          price: prod.price || order.total || 0,
          quantity: firstItem.quantity || 1,
          variation: firstItem.selectedOptions ? Object.values(firstItem.selectedOptions).join(', ') : (firstItem.variantName || 'Mặc định')
        },
        refundAmount: isBoomed ? 0 : (order.total || prod.price || 0),
        compensationAmount: 0,
        reason: isReturnOrder ? (order.returnReason || order.cancelReason || 'Khách hàng trả hàng') : cancelSource.reasonText,
        reasonLabel: isReturnOrder ? 'Lý do từ Khách hàng:' : cancelSource.reasonLabel,
        cancelSourceType: isReturnOrder ? 'customer' : cancelSource.sourceType,
        actorLabel: isReturnOrder ? 'Khách hàng' : cancelSource.actorLabel,
        proofLink: '',
        proofNotes: '',
        adjustReason: '-',
        solution: isBoomed ? 'Hoàn kho / Đánh dấu boom' : 'Hủy đơn hàng',
        status: isBoomed ? 'Giao hàng không thành công' : isCancelled ? 'Đã hủy đơn hàng' : 'Đã hoàn tiền cho Người mua',
        statusSubtext: isBoomed ? `Lý do: ${order.failedDeliveryReason || 'Boom hàng'}` : 'Đơn hàng đã được ghi nhận hủy thành công.',
        forwardShipping: {
          status: isBoomed ? 'Giao hàng không thành công' : 'Đã hủy',
          date: isBoomed ? 'Giao thất bại' : 'Đã hủy',
          carrier: order.shippingCarrier || 'SPX Express'
        },
        returnShipping: {
          status: 'Đã hoàn kho',
          date: order.createdAt ? new Date(order.createdAt).toLocaleDateString('vi-VN') : 'Gần đây',
          carrier: order.shippingCarrier || 'SPX Express',
          trackingCode: order.trackingCode || `SPXVN${order.id}`
        },
        expiresInDays: 1,
        createdAt: order.createdAt || new Date().toISOString(),
        raw: order,
        rawOrder: order,
        fullOrder: fullCancelledOrder
      });
    });

    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [orders, returnRequests]);

  // Counts for main tabs
  const counts = useMemo(() => {
    return {
      all: unifiedItems.length,
      returns: unifiedItems.filter(i => i.type === 'return').length,
      cancelled: unifiedItems.filter(i => i.type === 'cancelled').length,
      failed_delivery: unifiedItems.filter(i => i.type === 'failed_delivery').length,
    };
  }, [unifiedItems]);

  // Filtered list
  const filteredItems = useMemo(() => {
    return unifiedItems.filter(item => {
      // 1. Main tab
      if (mainTab === 'returns' && item.type !== 'return') return false;
      if (mainTab === 'cancelled' && item.type !== 'cancelled') return false;
      if (mainTab === 'failed_delivery' && item.type !== 'failed_delivery') return false;

      // 2. Sub tab
      if (subTab === 'returning') {
        if (!item.status?.includes('Chờ bạn xác nhận') && !item.status?.includes('Đang trả hàng')) return false;
      } else if (subTab === 'refunded') {
        if (!item.status?.includes('Đã hoàn tiền') && item.type !== 'cancelled') return false;
      } else if (subTab === 'rejected') {
        if (!item.status?.includes('Từ chối') && !item.status?.includes('không hợp lệ')) return false;
      } else if (subTab === 'disputed') {
        if (!item.status?.includes('khiếu nại')) return false;
      }

      // 3. Keyword search
      if (appliedSearch.trim()) {
        const q = appliedSearch.toLowerCase().trim();
        const matchCode = item.orderCode?.toLowerCase().includes(q);
        const matchRet = item.returnCode?.toLowerCase().includes(q);
        const matchBuyer = item.buyerName?.toLowerCase().includes(q) || item.buyerPhone?.includes(q);
        const matchProd = item.product?.name?.toLowerCase().includes(q);
        const matchBank =
          item.refundBankInfo?.accountNumber?.toLowerCase().includes(q) ||
          item.refundBankInfo?.bankName?.toLowerCase().includes(q) ||
          item.refundBankInfo?.accountHolder?.toLowerCase().includes(q);
        if (!matchCode && !matchRet && !matchBuyer && !matchProd && !matchBank) return false;
      }

      return true;
    });
  }, [unifiedItems, mainTab, subTab, appliedSearch]);

  const handleCopy = (text: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedId(text);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  // ACTIONS FOR RETURN REQUESTS
  const handleApproveRefund = async (item: any) => {
    if (!canEdit) {
      showAlert('Bạn chỉ có quyền xem mục này, không có quyền duyệt hoàn tiền!', 'error');
      return;
    }
    try {
      if (onUpdateReturnRequest && item.raw?.id) {
        await onUpdateReturnRequest(item.raw.id, {
          status: 'Đã hoàn tiền',
          approvedAt: new Date().toISOString()
        });
      }
      if (item.orderId && item.orderId !== 'N/A') {
        await onUpdateOrderStatus(item.orderId, {
          status: 'Trả hàng',
          returnApproved: true,
          refundAmount: item.refundAmount
        });
      }
      showAlert(`Đã chấp nhận hoàn tiền ₫${Number(item.refundAmount || 0).toLocaleString('vi-VN')} cho người mua ${item.buyerName} thành công! 🌸`, 'success');
    } catch (err) {
      console.error(err);
      showAlert('Có lỗi khi chấp nhận hoàn tiền.', 'error');
    }
  };

  const handleRejectReturn = (item: any) => {
    if (!canEdit) {
      showAlert('Bạn chỉ có quyền xem mục này, không có quyền từ chối yêu cầu trả hàng!', 'error');
      return;
    }
    setRejectReasonInput('Sản phẩm không có lỗi từ phía shop hoặc đã qua sử dụng');
    setRejectModalItem(item);
  };

  const confirmRejectReturn = async () => {
    if (!canEdit || !rejectModalItem) return;
    const reason = rejectReasonInput.trim();
    if (!reason) {
      showAlert('Vui lòng nhập lý do từ chối yêu cầu.', 'error');
      return;
    }

    try {
      if (onUpdateReturnRequest && rejectModalItem.raw?.id) {
        await onUpdateReturnRequest(rejectModalItem.raw.id, {
          status: 'Từ chối',
          rejectReason: reason,
          rejectedAt: new Date().toISOString()
        });
      }
      setRejectModalItem(null);
      showAlert(`Đã từ chối yêu cầu trả hàng của người mua. Lý do: "${reason}"`, 'info');
    } catch (err) {
      console.error(err);
      showAlert('Có lỗi khi từ chối yêu cầu.', 'error');
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden text-gray-800 font-sans">
      {/* 1. Header */}
      <div className="p-5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-orange-50/40 to-white">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-black text-gray-900 flex items-center gap-2">
              <RotateCcw className="w-5 h-5 text-[#ee4d2d]" /> Trả Hàng / Hoàn Tiền / Đơn Hủy
            </h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-orange-100 text-[#ee4d2d]">
              Đồng bộ dữ liệu thời gian thực
            </span>
          </div>
          <p className="text-xs text-gray-500 font-medium mt-1">
            Xử lý các yêu cầu trả hàng, khiếu nại, xem ảnh/video minh chứng của khách hàng và đơn hàng hủy.
          </p>
        </div>
      </div>

      {/* 2. Main Order Status Tabs */}
      <div className="flex border-b border-gray-200 px-4 bg-gray-50/60 overflow-x-auto custom-scrollbar">
        {[
          { id: 'all' as MainReturnTab, label: 'Tất cả yêu cầu', count: counts.all },
          { id: 'returns' as MainReturnTab, label: 'Yêu cầu Trả hàng & Hoàn tiền', count: counts.returns },
          { id: 'cancelled' as MainReturnTab, label: 'Đơn hàng đã hủy', count: counts.cancelled },
          { id: 'failed_delivery' as MainReturnTab, label: 'Giao hàng thất bại', count: counts.failed_delivery },
        ].map(tab => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setMainTab(tab.id)}
            className={`px-5 py-3 text-sm font-bold whitespace-nowrap transition-all border-b-2 cursor-pointer flex items-center gap-2 ${
              mainTab === tab.id
                ? 'border-[#ee4d2d] text-[#ee4d2d] bg-white font-black'
                : 'border-transparent text-gray-600 hover:text-gray-900'
            }`}
          >
            <span>{tab.label}</span>
            <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
              mainTab === tab.id ? 'bg-orange-100 text-[#ee4d2d]' : 'bg-gray-200 text-gray-600'
            }`}>
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* 3. Search and Quick Filters */}
      <div className="p-4 border-b border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs bg-white">
        <div className="flex flex-1 items-center gap-2 max-w-md">
          <div className="relative w-full">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchKeyword}
              onChange={e => {
                setSearchKeyword(e.target.value);
                setAppliedSearch(e.target.value);
              }}
              placeholder="Tìm theo Mã đơn, Mã yêu cầu, Tên khách, SĐT, Sản phẩm..."
              className="w-full pl-9 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-[#ee4d2d] focus:bg-white font-medium text-xs transition-all"
            />
          </div>
          {searchKeyword && (
            <button
              type="button"
              onClick={() => {
                setSearchKeyword('');
                setAppliedSearch('');
              }}
              className="px-2.5 py-2 text-gray-400 hover:text-gray-600 text-xs font-bold cursor-pointer"
            >
              Xóa
            </button>
          )}
        </div>

        <div className="text-xs text-gray-500 font-bold">
          Hiển thị <span className="text-[#ee4d2d] font-black">{filteredItems.length}</span> kết quả
        </div>
      </div>

      {/* 4. Table list */}
      <div className="divide-y divide-gray-100">
        {filteredItems.length === 0 ? (
          <div className="p-16 text-center text-gray-400 space-y-2">
            <RotateCcw className="w-10 h-10 mx-auto opacity-30 text-gray-500" />
            <p className="font-bold text-sm">Không tìm thấy yêu cầu nào phù hợp.</p>
          </div>
        ) : (
          filteredItems.map(item => (
            <div key={item.id} className="p-5 hover:bg-orange-50/20 transition-colors text-xs space-y-3">
              {/* Header Line of Row */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-gray-50 p-3 rounded-xl border border-gray-200">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1.5 font-bold text-gray-900">
                    <span className="w-6 h-6 rounded-full bg-orange-100 text-[#ee4d2d] flex items-center justify-center text-[10px] font-black">
                      {item.buyerName?.charAt(0)?.toUpperCase() || 'K'}
                    </span>
                    <span>{item.buyerName}</span>
                    {item.buyerPhone && <span className="text-gray-400 font-mono text-[11px]">({item.buyerPhone})</span>}
                  </div>

                  <div className="flex items-center gap-1 text-gray-500">
                    <span>Mã đơn:</span>
                    <button 
                      type="button"
                      onClick={() => onOpenOrderDetail?.(item.rawOrder || item.raw)}
                      className="font-mono font-bold text-blue-600 hover:underline cursor-pointer"
                    >
                      #{item.orderCode}
                    </button>
                    <button 
                      type="button"
                      onClick={() => handleCopy(item.orderCode)}
                      className="text-gray-400 hover:text-gray-600 p-0.5 cursor-pointer"
                    >
                      {copiedId === item.orderCode ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                    </button>
                  </div>

                  <div className="flex items-center gap-1 text-gray-500">
                    <span>Mã yêu cầu:</span>
                    <span className="font-mono font-bold text-gray-700">{item.returnCode}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                    item.status === 'Đã hoàn tiền' || item.status === 'Đã hủy đơn hàng'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : item.status === 'Từ chối'
                      ? 'bg-rose-50 text-rose-700 border border-rose-200'
                      : 'bg-amber-50 text-amber-700 border border-amber-200'
                  }`}>
                    {item.status}
                  </span>
                </div>
              </div>

              {/* Row Body Content */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start pt-1">
                {/* Product Info */}
                <div className="md:col-span-4 flex items-start gap-3">
                  <img
                    src={item.product.image}
                    alt={item.product.name}
                    className="w-14 h-14 rounded-xl object-cover border border-gray-200 shrink-0"
                  />
                  <div className="min-w-0 space-y-1">
                    <p className="font-bold text-gray-900 line-clamp-2 text-xs leading-snug">
                      {item.product.name}
                    </p>
                    <p className="text-[11px] text-gray-500 font-medium">
                      Phân loại: {item.product.variation} • SL: {item.product.quantity}
                    </p>
                    <p className="text-xs font-black text-[#ee4d2d]">
                      {(item.product.price || 0).toLocaleString('vi-VN')} đ
                    </p>
                  </div>
                </div>

                {/* Refund & Reason Info */}
                <div className="md:col-span-5 space-y-2">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-bold text-gray-500">Số tiền hoàn:</span>
                    <span className="font-black text-[#ee4d2d] text-sm">
                      {Number(item.refundAmount || 0).toLocaleString('vi-VN')} đ
                    </span>
                  </div>

                  {item.type === 'return' && (
                    item.refundBankInfo ? (
                      <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-1 text-xs">
                        <div className="flex items-center justify-between gap-2 pb-1 border-b border-emerald-200/60">
                          <span className="font-black text-emerald-900 uppercase text-[10px] tracking-wider">
                            Thông tin tài khoản nhận tiền hoàn
                          </span>
                          <span className="text-[10px] font-bold text-emerald-700 bg-white px-2 py-0.5 rounded-full border border-emerald-200">
                            Hoàn thủ công
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-gray-600 font-medium">Chuyển khoản qua:</span>
                          <span className="font-black text-gray-900">{item.refundBankInfo.bankName}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-gray-600 font-medium">Số tài khoản:</span>
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-black text-emerald-800">{item.refundBankInfo.accountNumber}</span>
                            <button
                              type="button"
                              onClick={() => handleCopy(item.refundBankInfo.accountNumber)}
                              className="text-emerald-700 hover:text-emerald-900 p-0.5 rounded hover:bg-emerald-100 cursor-pointer"
                              title="Sao chép số tài khoản"
                            >
                              {copiedId === item.refundBankInfo.accountNumber ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-gray-600 font-medium">Tên tài khoản:</span>
                          <div className="flex items-center gap-1.5">
                            <span className="font-black uppercase text-gray-900">{item.refundBankInfo.accountHolder}</span>
                            <button
                              type="button"
                              onClick={() => handleCopy(item.refundBankInfo.accountHolder)}
                              className="text-emerald-700 hover:text-emerald-900 p-0.5 rounded hover:bg-emerald-100 cursor-pointer"
                              title="Sao chép tên tài khoản"
                            >
                              {copiedId === item.refundBankInfo.accountHolder ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-bold text-gray-500">Phương thức hoàn:</span>
                        <span className="font-bold text-gray-800">{item.refundMethod || 'Chuyển khoản ngân hàng'}</span>
                      </div>
                    )
                  )}

                  <div className="text-xs space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-gray-700">{item.reasonLabel || 'Lý do từ Khách hàng:'}</span>
                      {item.type === 'cancelled' && (
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-black border ${
                          item.cancelSourceType === 'admin'
                            ? 'bg-purple-50 text-purple-700 border-purple-200'
                            : 'bg-sky-50 text-sky-700 border-sky-200'
                        }`}>
                          {item.cancelSourceType === 'admin' ? item.actorLabel : 'Khách hàng'}
                        </span>
                      )}
                    </div>
                    <p className="text-gray-800 bg-gray-50 p-2.5 rounded-xl border border-gray-100 font-medium text-xs leading-relaxed">
                      {item.reason}
                    </p>
                  </div>

                  {/* Evidence media: Ảnh & Video minh chứng (Admin xem được ngay) */}
                  {((item.proofImages && item.proofImages.length > 0) || item.proofVideo || item.proofLink) && (
                    <div className="space-y-2 p-3 bg-orange-50/70 border border-orange-200 rounded-2xl">
                      {/* Ảnh minh chứng (Tối đa 5 ảnh) */}
                      {item.proofImages && item.proofImages.length > 0 && (
                        <div>
                          <div className="flex items-center justify-between text-xs font-bold text-gray-700 mb-1.5">
                            <span className="flex items-center gap-1.5 text-orange-800">
                              <ImageIcon className="w-4 h-4 text-orange-600" />
                              Ảnh minh chứng ({item.proofImages.length} ảnh):
                            </span>
                            <span className="text-[10px] text-gray-400 font-normal">Nhấp ảnh để xem phóng to</span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {item.proofImages.slice(0, 5).map((imgUrl: string, imgIdx: number) => (
                              <button
                                key={imgIdx}
                                type="button"
                                onClick={() => setPreviewImageModal(imgUrl)}
                                className="relative w-16 h-16 rounded-xl overflow-hidden border-2 border-orange-200 hover:border-orange-500 hover:scale-105 transition-all shadow-2xs group cursor-pointer"
                                title={`Xem ảnh minh chứng ${imgIdx + 1}`}
                              >
                                <img
                                  src={imgUrl}
                                  alt={`Minh chứng ${imgIdx + 1}`}
                                  className="w-full h-full object-cover"
                                  onError={(e) => {
                                    (e.target as HTMLImageElement).src = 'https://picsum.photos/seed/broken/100/100';
                                  }}
                                />
                                <span className="absolute top-1 left-1 bg-black/60 text-white p-0.5 rounded shadow-xs group-hover:bg-black/90">
                                  <Eye className="w-3 h-3" />
                                </span>
                                <span className="absolute bottom-0.5 right-0.5 bg-black/70 text-white text-[9px] font-black px-1 rounded">
                                  #{imgIdx + 1}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Video minh chứng (1 video) */}
                      {item.proofVideo && (
                        <div className="pt-2 border-t border-orange-200/60">
                          <div className="flex items-center justify-between text-xs font-bold text-gray-700 mb-1.5">
                            <span className="flex items-center gap-1.5 text-orange-800">
                              <Video className="w-4 h-4 text-red-600" />
                              Video minh chứng khui hàng / lỗi:
                            </span>
                            <a
                              href={item.proofVideo}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[11px] text-blue-600 hover:underline flex items-center gap-1"
                            >
                              <ExternalLink className="w-3 h-3" /> Mở link gốc
                            </a>
                          </div>
                          {(() => {
                            const embedUrl = getEmbedVideoUrl(item.proofVideo);
                            if (embedUrl) {
                              return (
                                <iframe
                                  src={embedUrl}
                                  title="Video minh chứng"
                                  className="w-full aspect-video max-h-48 rounded-xl border border-orange-300"
                                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                  allowFullScreen
                                />
                              );
                            }
                            if (/\.(mp4|webm|mov|mkv)(\?.*)?$/i.test(item.proofVideo)) {
                              return (
                                <video
                                  src={item.proofVideo}
                                  controls
                                  className="w-full max-h-48 rounded-xl bg-black border border-orange-300"
                                />
                              );
                            }
                            return (
                              <div className="flex items-center justify-between p-2 bg-white rounded-xl border border-orange-200 text-xs">
                                <span className="text-gray-700 truncate max-w-[220px] font-mono text-[11px]">
                                  {item.proofVideo}
                                </span>
                                <a
                                  href={item.proofVideo}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="px-2.5 py-1 rounded-lg bg-orange-500 text-white font-bold hover:bg-orange-600 flex items-center gap-1 shrink-0"
                                >
                                  <Play className="w-3 h-3 fill-current" /> Xem video
                                </a>
                              </div>
                            );
                          })()}
                        </div>
                      )}

                      {/* Fallback link if no separate images/video */}
                      {!item.proofImages?.length && !item.proofVideo && item.proofLink && (
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-gray-700">Liên kết minh chứng:</span>
                          <a 
                            href={item.proofLink} 
                            target="_blank" 
                            rel="noreferrer" 
                            className="text-blue-600 hover:text-blue-800 font-bold underline flex items-center gap-1 cursor-pointer"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Mở liên kết</span>
                          </a>
                        </div>
                      )}
                    </div>
                  )}

                  {item.proofNotes && (
                    <p className="text-[11px] text-gray-500 italic">
                      Ghi chú thêm: "{item.proofNotes}"
                    </p>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="md:col-span-3 flex flex-col items-end gap-2">
                  {canEdit && item.type === 'return' && item.status !== 'Đã hoàn tiền' && item.status !== 'Từ chối' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleApproveRefund(item)}
                        className="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Chấp nhận hoàn tiền</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRejectReturn(item)}
                        className="w-full py-2 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs border border-rose-200 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Từ chối yêu cầu</span>
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => onOpenOrderDetail?.(item.fullOrder || item.rawOrder || item.raw)}
                    className="w-full py-1.5 px-3 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Xem chi tiết đơn hàng</span>
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Lightbox modal xem ảnh minh chứng phóng to */}
      {previewImageModal && (
        <div 
          className="fixed inset-0 z-[200] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewImageModal(null)}
        >
          <div 
            className="relative max-w-4xl max-h-[90vh] bg-white rounded-2xl overflow-hidden shadow-2xl p-2"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setPreviewImageModal(null)}
              className="absolute top-4 right-4 z-10 w-9 h-9 rounded-full bg-black/60 text-white hover:bg-black flex items-center justify-center transition-colors cursor-pointer"
              title="Đóng xem ảnh"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={previewImageModal}
              alt="Ảnh minh chứng phóng to"
              className="max-w-full max-h-[80vh] object-contain mx-auto rounded-xl"
            />
            <div className="p-3 text-center">
              <a
                href={previewImageModal}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-blue-600 hover:underline font-bold"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Mở ảnh trong tab mới
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Modal nhập lý do từ chối yêu cầu hoàn tiền */}
      {rejectModalItem && (
        <div className="fixed inset-0 z-[210] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl p-6 space-y-4">
            <h3 className="text-base font-black text-gray-900">
              Từ chối yêu cầu hoàn tiền
            </h3>
            <p className="text-xs text-gray-600">
              Nhập lý do từ chối yêu cầu của người mua <strong>{rejectModalItem.buyerName}</strong>:
            </p>
            <textarea
              rows={3}
              value={rejectReasonInput}
              onChange={(e) => setRejectReasonInput(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs border border-gray-300 rounded-xl outline-none focus:border-[#ee4d2d]"
              placeholder="Nhập lý do từ chối..."
            />
            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setRejectModalItem(null)}
                className="flex-1 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={confirmRejectReturn}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-sm cursor-pointer"
              >
                Xác nhận từ chối
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
