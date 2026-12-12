import React, { useState, useMemo } from 'react';
import { 
  Search, Package, Truck, Check, CheckCircle, Clock, RotateCcw, 
  MessageSquare, Eye, Printer, ShieldAlert, FileText,
  Sliders, User
} from 'lucide-react';
import { ShippingConfig } from '../../types/shipping';
import { checkCustomerBlacklistStatus } from '../../utils/blacklistHelper';
import { getOrderPaymentStatusInfo, getPaymentMethodLabel, isOnlinePaymentMethod } from '../../utils/payment';
import { getCustomerCode } from '../../utils/helpers';
import {
  isEffectiveCancelledOrder,
  isOrderModificationOnly,
  isAwaitingReceiptConfirmation,
  isReceiptConfirmedStatus,
  getOrderReceiptDeadlineMs,
  formatReceiptCountdown,
  getOrderReturnDeadlineMs
} from '../../utils/orderHelpers';

interface ShopeeOrderManagementProps {
  orders: any[];
  onUpdateOrderStatus: (orderId: string | number, updates: any) => Promise<void>;
  onOpenOrderDetail: (order: any) => void;
  shippingConfig?: ShippingConfig;
  initialTab?: string;
  onOpenCustomerChat?: (customerName: string, orderId: string | number) => void;
  onNavigateToReturns?: () => void;
  onNavigateToMassShip?: () => void;
  canEdit?: boolean;
}

export type ShopeeOrderTab = 'all' | 'unconfirmed' | 'to_ship' | 'shipping' | 'completed' | 'cancelled_returned';

export const ShopeeOrderManagement: React.FC<ShopeeOrderManagementProps> = ({
  orders,
  onUpdateOrderStatus,
  onOpenOrderDetail,
  shippingConfig,
  initialTab = 'all',
  onOpenCustomerChat,
  onNavigateToReturns,
  onNavigateToMassShip,
  canEdit = true
}) => {
  // Main Top Tabs
  const [activeTab, setActiveTab] = useState<ShopeeOrderTab>(() => {
    if (initialTab === 'Chờ xác nhận') return 'unconfirmed';
    if (initialTab === 'Chờ lấy hàng') return 'to_ship';
    if (initialTab === 'Đang giao' || initialTab === 'Chờ giao hàng') return 'shipping';
    if (initialTab === 'Đã giao') return 'completed';
    if (initialTab === 'Đã hủy' || initialTab === 'Trả hàng') return 'cancelled_returned';
    return 'all';
  });

  // Search & Filters
  const [searchField, setSearchField] = useState<'orderCode' | 'buyer' | 'product'>('orderCode');
  const [searchKeyword, setSearchKeyword] = useState('');
  const [appliedSearch, setAppliedSearch] = useState({ field: 'orderCode', keyword: '' });
  const [selectedCarrier, setSelectedCarrier] = useState('ALL');

  // Sub-filters for "Chờ lấy hàng" tab (as shown in Image 2)
  const [shipTypeFilter, setShipTypeFilter] = useState<'all' | 'standard' | 'express'>('all');
  const [processStatusFilter, setProcessStatusFilter] = useState<'all' | 'unprocessed' | 'processed'>('all');
  const [sortByDeadline, setSortByDeadline] = useState<'far_near' | 'near_far'>('far_near');

  // Modal for Giao Hàng Không Thành Công
  const [failedModalOrder, setFailedModalOrder] = useState<any | null>(null);
  const [failedReason, setFailedReason] = useState('Khách từ chối nhận (Boom hàng)');
  const [customFailedNote, setCustomFailedNote] = useState('');
  const [noticeBanner, setNoticeBanner] = useState<{ message: string; type: 'info' | 'success' | 'warning' } | null>(null);
  const [bulkConfirmModal, setBulkConfirmModal] = useState<{
    title: string;
    message: string;
    onConfirm: () => Promise<void>;
  } | null>(null);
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

  const showInlineNotice = (message: string, type: 'info' | 'success' | 'warning' = 'success') => {
    setNoticeBanner({ message, type });
    window.setTimeout(() => {
      setNoticeBanner(prev => (prev?.message === message ? null : prev));
    }, 4500);
  };

  const getEffectiveStatus = (o: any) =>
    o?.status === 'Đã hủy' && isOrderModificationOnly(o) ? 'Chờ xác nhận' : o?.status;

  // Count helper by status
  const tabCounts = useMemo(() => {
    return {
      all: orders.length,
      unconfirmed: orders.filter(o => getEffectiveStatus(o) === 'Chờ xác nhận').length,
      to_ship: orders.filter(o => getEffectiveStatus(o) === 'Chờ lấy hàng').length,
      shipping: orders.filter(o => {
        const s = getEffectiveStatus(o);
        return s === 'Đang giao hàng' || s === 'Đang giao' || s === 'Chờ giao hàng';
      }).length,
      completed: orders.filter(o => {
        const s = getEffectiveStatus(o);
        return isReceiptConfirmedStatus(s) || s === 'Đã giao đơn hàng';
      }).length,
      cancelled_returned: orders.filter(o => isEffectiveCancelledOrder(o) || o.status === 'Trả hàng' || o.status === 'Giao không thành công').length
    };
  }, [orders]);

  // Sub-counts for "Chờ lấy hàng"
  const toShipOrders = useMemo(() => {
    return orders.filter(o => o.status === 'Chờ lấy hàng');
  }, [orders]);

  const toShipSubCounts = useMemo(() => {
    const standard = toShipOrders.filter(o => o.customer?.shippingMethod !== 'express').length;
    const express = toShipOrders.filter(o => o.customer?.shippingMethod === 'express').length;
    const unprocessed = toShipOrders.filter(o => !o.trackingCode).length;
    const processed = toShipOrders.filter(o => !!o.trackingCode).length;
    return { standard, express, unprocessed, processed };
  }, [toShipOrders]);

  // Filtered orders list
  const filteredOrders = useMemo(() => {
    return orders.filter(order => {
      const effectiveStatus = getEffectiveStatus(order);
      // 1. Tab match
      if (activeTab === 'unconfirmed' && effectiveStatus !== 'Chờ xác nhận') return false;
      if (activeTab === 'to_ship' && effectiveStatus !== 'Chờ lấy hàng') return false;
      if (activeTab === 'shipping' && effectiveStatus !== 'Đang giao hàng' && effectiveStatus !== 'Đang giao' && effectiveStatus !== 'Chờ giao hàng') return false;
      if (activeTab === 'completed' && !isReceiptConfirmedStatus(effectiveStatus) && effectiveStatus !== 'Đã giao đơn hàng') return false;
      if (activeTab === 'cancelled_returned') {
        const isCancelledOrReturned = isEffectiveCancelledOrder(order) || order.status === 'Trả hàng' || order.status === 'Giao không thành công';
        if (!isCancelledOrReturned) return false;
      }

      // 2. Search match
      if (appliedSearch.keyword.trim()) {
        const q = appliedSearch.keyword.toLowerCase().trim();
        if (appliedSearch.field === 'orderCode') {
          const code = (order.orderCode || order.id || '').toString().toLowerCase();
          if (!code.includes(q)) return false;
        } else if (appliedSearch.field === 'buyer') {
          const buyerName = (order.customer?.name || '').toLowerCase();
          const buyerPhone = (order.customer?.phone || '').toLowerCase();
          if (!buyerName.includes(q) && !buyerPhone.includes(q)) return false;
        } else if (appliedSearch.field === 'product') {
          const hasProd = (order.items || []).some((item: any) => 
            (item.product?.name || '').toLowerCase().includes(q)
          );
          if (!hasProd) return false;
        }
      }

      // 3. Carrier match
      if (selectedCarrier !== 'ALL') {
        const carrierCode = (order.shippingCarrier || 'SPX').toUpperCase();
        if (carrierCode !== selectedCarrier) return false;
      }

      // 4. Sub-filters for "Chờ lấy hàng"
      if (activeTab === 'to_ship') {
        if (shipTypeFilter === 'standard' && order.customer?.shippingMethod === 'express') return false;
        if (shipTypeFilter === 'express' && order.customer?.shippingMethod !== 'express') return false;
        if (processStatusFilter === 'unprocessed' && !!order.trackingCode) return false;
        if (processStatusFilter === 'processed' && !order.trackingCode) return false;
      }

      return true;
    }).sort((a, b) => {
      if (activeTab === 'to_ship') {
        const tA = new Date(a.createdAt || 0).getTime();
        const tB = new Date(b.createdAt || 0).getTime();
        return sortByDeadline === 'far_near' ? tA - tB : tB - tA;
      }
      return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
    });
  }, [orders, activeTab, appliedSearch, selectedCarrier, shipTypeFilter, processStatusFilter, sortByDeadline]);

  // Apply search
  const handleApplySearch = () => {
    setAppliedSearch({ field: searchField, keyword: searchKeyword });
  };

  // Reset filter
  const handleResetFilter = () => {
    setSearchKeyword('');
    setAppliedSearch({ field: 'orderCode', keyword: '' });
    setSelectedCarrier('ALL');
    setShipTypeFilter('all');
    setProcessStatusFilter('all');
  };

  // Bulk Ship for "Chờ lấy hàng"
  const handleBulkShip = () => {
    if (!canEdit) {
      showInlineNotice("Bạn chỉ có quyền xem mục này, không có quyền thao tác đơn hàng!", "warning");
      return;
    }
    const pendingToShip = filteredOrders.filter(o => o.status === 'Chờ lấy hàng');
    if (pendingToShip.length === 0) {
      showInlineNotice("Không có đơn hàng nào cần giao hàng loạt!", "warning");
      return;
    }
    setBulkConfirmModal({
      title: 'Xác nhận giao hàng loạt',
      message: `Bạn có chắc chắn muốn xử lý giao hàng loạt cho ${pendingToShip.length} đơn hàng?`,
      onConfirm: async () => {
        for (const order of pendingToShip) {
          const carrier = order.shippingCarrier || 'SPX';
          const code = order.trackingCode || `${carrier}-${Math.floor(10000000 + Math.random() * 90000000)}`;
          await onUpdateOrderStatus(order.id, {
            status: 'Đang giao hàng',
            trackingCode: code,
            shippingCarrier: carrier,
            shippedAt: new Date().toISOString()
          });
        }
        showInlineNotice(`Đã xử lý giao hàng loạt cho ${pendingToShip.length} đơn hàng thành công! 📦🚀`, "success");
      }
    });
  };

  // Confirm All for "Chờ xác nhận"
  const handleConfirmAllUnconfirmed = () => {
    if (!canEdit) {
      showInlineNotice("Bạn chỉ có quyền xem mục này, không có quyền xác nhận đơn hàng!", "warning");
      return;
    }
    const unconfirmedOrders = orders.filter(o => o.status === 'Chờ xác nhận');
    if (unconfirmedOrders.length === 0) {
      showInlineNotice("Không có đơn hàng nào cần xác nhận!", "warning");
      return;
    }
    setBulkConfirmModal({
      title: 'Xác nhận tất cả đơn hàng',
      message: `Bạn có chắc chắn muốn xác nhận tất cả ${unconfirmedOrders.length} đơn hàng chờ xác nhận?`,
      onConfirm: async () => {
        for (const order of unconfirmedOrders) {
          await onUpdateOrderStatus(order.id, { status: 'Chờ lấy hàng' });
        }
        showInlineNotice(`Đã xác nhận thành công tất cả ${unconfirmedOrders.length} đơn hàng! 📦✨`, "success");
      }
    });
  };

  // Submit failed delivery
  const handleConfirmFailedDelivery = async () => {
    if (!canEdit) {
      showInlineNotice("Bạn chỉ có quyền xem mục này, không có quyền cập nhật đơn hàng!", "warning");
      return;
    }
    if (!failedModalOrder) return;
    const finalReason = failedReason === 'Khác' 
      ? (customFailedNote.trim() || 'Lý do khác') 
      : (customFailedNote.trim() ? `${failedReason} (${customFailedNote.trim()})` : failedReason);

    await onUpdateOrderStatus(failedModalOrder.id, {
      status: 'Giao không thành công',
      isBoomed: true,
      failedDeliveryReason: finalReason,
      failedDeliveryAt: new Date().toISOString()
    });

    setFailedModalOrder(null);
    setCustomFailedNote('');
    showInlineNotice("Đã cập nhật đơn hàng thành: Giao hàng không thành công.", "info");
  };

  // Quick prepare order (Chuẩn bị hàng)
  const handlePrepareOrder = async (order: any) => {
    if (!canEdit) {
      showInlineNotice("Bạn chỉ có quyền xem mục này, không có quyền chuẩn bị hàng!", "warning");
      return;
    }
    const carrier = order.shippingCarrier || 'SPX';
    const code = order.trackingCode || `${carrier}-${Math.floor(10000000 + Math.random() * 90000000)}`;
    await onUpdateOrderStatus(order.id, {
      status: 'Đang giao hàng',
      trackingCode: code,
      shippingCarrier: carrier,
      shippedAt: new Date().toISOString()
    });
    showInlineNotice(`Đã chuẩn bị hàng và giao cho ĐVVC (${carrier}) - Mã vận đơn: ${code} 🚀`, "success");
  };

  return (
    <div className="bg-white rounded-xl shadow-xs border border-gray-200 overflow-hidden text-[#333]">
      {noticeBanner && (
        <div className={`mx-4 mt-3 px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-between gap-2 border ${
          noticeBanner.type === 'warning'
            ? 'bg-amber-50 border-amber-200 text-amber-800'
            : noticeBanner.type === 'info'
            ? 'bg-blue-50 border-blue-200 text-blue-800'
            : 'bg-emerald-50 border-emerald-200 text-emerald-800'
        }`}>
          <span>{noticeBanner.message}</span>
          <button type="button" onClick={() => setNoticeBanner(null)} className="text-current opacity-60 hover:opacity-100 cursor-pointer">✕</button>
        </div>
      )}
      {/* 1. Main Navigation Tabs matching Shopee Seller Order Management */}
      <div className="flex border-b border-gray-200 overflow-x-auto custom-scrollbar bg-white px-2 pt-2">
        {[
          { id: 'all', label: 'Tất cả', count: null },
          { id: 'unconfirmed', label: 'Chờ xác nhận', count: tabCounts.unconfirmed > 0 ? tabCounts.unconfirmed : null },
          { id: 'to_ship', label: `Chờ lấy hàng (${tabCounts.to_ship})`, count: null },
          { id: 'shipping', label: `Chờ giao hàng (${tabCounts.shipping})`, count: null },
          { id: 'completed', label: 'Đã giao hàng', count: tabCounts.completed > 0 ? tabCounts.completed : null },
          { id: 'cancelled_returned', label: `Trả hàng/ Hoàn tiền/ Đơn huỷ (${tabCounts.cancelled_returned})`, count: null },
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => {
                if (tab.id === 'cancelled_returned' && onNavigateToReturns) {
                  onNavigateToReturns();
                  return;
                }
                setActiveTab(tab.id as ShopeeOrderTab);
              }}
              className={`px-5 py-3 text-[14px] whitespace-nowrap font-medium transition-all relative cursor-pointer ${
                isActive 
                  ? 'text-[#ee4d2d] font-bold border-b-2 border-[#ee4d2d]' 
                  : 'text-gray-700 hover:text-[#ee4d2d]'
              }`}
            >
              <span>{tab.label}</span>
              {tab.count !== null && (
                <span className="ml-1.5 px-1.5 py-0.5 rounded-full text-[11px] bg-red-100 text-red-600 font-bold">
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* 2. Top Filter Bar (Dropdowns + Search + Buttons) */}
      <div className="p-4 bg-white border-b border-gray-100 space-y-3">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center">
          {/* Search field selector + text input */}
          <div className="flex flex-1 items-center border border-gray-300 rounded-md overflow-hidden bg-white shadow-2xs">
            <select
              value={searchField}
              onChange={(e) => setSearchField(e.target.value as any)}
              className="bg-gray-50 border-r border-gray-300 px-3 py-2 text-xs font-medium text-gray-700 outline-none cursor-pointer"
            >
              <option value="orderCode">Mã đơn hàng</option>
              <option value="buyer">Người mua</option>
              <option value="product">Tên sản phẩm</option>
            </select>
            <input
              type="text"
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleApplySearch()}
              placeholder={
                searchField === 'orderCode' 
                  ? 'Nhập Mã đơn hàng...' 
                  : searchField === 'buyer' 
                  ? 'Nhập tên hoặc SĐT người mua...' 
                  : 'Nhập tên sản phẩm...'
              }
              className="flex-1 px-3 py-2 text-xs outline-none text-gray-800 placeholder-gray-400"
            />
          </div>

          {/* Shipping Carrier Dropdown */}
          <div className="flex items-center gap-2 border border-gray-300 rounded-md px-3 py-2 bg-white shadow-2xs">
            <span className="text-xs text-gray-500 whitespace-nowrap font-medium">Đơn vị vận chuyển:</span>
            <select
              value={selectedCarrier}
              onChange={(e) => setSelectedCarrier(e.target.value)}
              className="text-xs font-semibold text-gray-800 outline-none bg-transparent cursor-pointer"
            >
              <option value="ALL">Tất cả ĐVVC</option>
              <option value="SPX">SPX Express</option>
              <option value="GHN">Giao Hàng Nhanh (GHN)</option>
              <option value="VIETTEL">Viettel Post</option>
              <option value="JT">J&T Express</option>
              <option value="GHTK">Giao Hàng Tiết Kiệm</option>
            </select>
          </div>

          {/* Buttons: Áp dụng & Đặt lại */}
          <div className="flex gap-2">
            <button
              onClick={handleApplySearch}
              className="px-6 py-2 bg-[#ee4d2d] hover:bg-[#d73211] text-white text-xs font-bold rounded-md shadow-xs transition-colors cursor-pointer"
            >
              Áp dụng
            </button>
            <button
              onClick={handleResetFilter}
              className="px-5 py-2 bg-white hover:bg-gray-50 border border-gray-300 text-gray-700 text-xs font-medium rounded-md transition-colors cursor-pointer"
            >
              Đặt lại
            </button>
          </div>
        </div>

        {/* Sub-action Row for "Chờ xác nhận" Tab */}
        {activeTab === 'unconfirmed' && (
          <div className="pt-3 border-t border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs bg-emerald-50/40 p-3 rounded-xl border border-emerald-100">
            <div className="flex items-center gap-2 text-emerald-900">
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="font-bold">
                {tabCounts.unconfirmed > 0 
                  ? `Đang có ${tabCounts.unconfirmed} đơn hàng mới đang chờ duyệt từ người mua.` 
                  : 'Hiện không có đơn hàng nào cần xác nhận.'}
              </span>
            </div>
            {tabCounts.unconfirmed > 0 && canEdit ? (
              <button
                type="button"
                onClick={handleConfirmAllUnconfirmed}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-lg shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer text-xs shrink-0 hover:scale-[1.02] active:scale-95"
              >
                <Check className="w-4 h-4 stroke-[3]" />
                <span>Xác nhận tất cả ({tabCounts.unconfirmed} đơn)</span>
              </button>
            ) : !canEdit ? (
              <span className="text-amber-700 font-bold text-[11px]">Chế độ chỉ xem</span>
            ) : (
              <span className="text-gray-400 font-bold italic text-[11px]">Tất cả đơn đã được xác nhận</span>
            )}
          </div>
        )}

        {/* 3. Sub-filter Row for "Chờ lấy hàng" Tab (Matching Image 2) */}
        {activeTab === 'to_ship' && (
          <div className="pt-3 border-t border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              {/* Loại đơn hàng */}
              <div className="flex items-center gap-1.5">
                <span className="text-gray-500 font-medium">Loại Đơn hàng:</span>
                <button
                  onClick={() => setShipTypeFilter('all')}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                    shipTypeFilter === 'all' 
                      ? 'border border-[#ee4d2d] text-[#ee4d2d] font-bold bg-orange-50/50' 
                      : 'border border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  All
                </button>
                <button
                  onClick={() => setShipTypeFilter('standard')}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                    shipTypeFilter === 'standard' 
                      ? 'border border-[#ee4d2d] text-[#ee4d2d] font-bold bg-orange-50/50' 
                      : 'border border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  Đơn thường ({toShipSubCounts.standard})
                </button>
                <button
                  onClick={() => setShipTypeFilter('express')}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                    shipTypeFilter === 'express' 
                      ? 'border border-[#ee4d2d] text-[#ee4d2d] font-bold bg-orange-50/50' 
                      : 'border border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  Đơn Hoả Tốc ({toShipSubCounts.express})
                </button>
              </div>

              {/* Trạng thái đơn hàng */}
              <div className="flex items-center gap-1.5">
                <span className="text-gray-500 font-medium">Trạng thái:</span>
                <button
                  onClick={() => setProcessStatusFilter('all')}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                    processStatusFilter === 'all' 
                      ? 'border border-[#ee4d2d] text-[#ee4d2d] font-bold bg-orange-50/50' 
                      : 'border border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  Tất cả
                </button>
                <button
                  onClick={() => setProcessStatusFilter('unprocessed')}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                    processStatusFilter === 'unprocessed' 
                      ? 'border border-[#ee4d2d] text-[#ee4d2d] font-bold bg-orange-50/50' 
                      : 'border border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  Chưa xử lý ({toShipSubCounts.unprocessed})
                </button>
                <button
                  onClick={() => setProcessStatusFilter('processed')}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                    processStatusFilter === 'processed' 
                      ? 'border border-[#ee4d2d] text-[#ee4d2d] font-bold bg-orange-50/50' 
                      : 'border border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  Đã xử lý ({toShipSubCounts.processed})
                </button>
              </div>
            </div>

            {/* Right side controls: Sắp xếp & Giao hàng loạt */}
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1 text-gray-500 text-xs">
                <span>Sắp xếp theo:</span>
                <select
                  value={sortByDeadline}
                  onChange={(e) => setSortByDeadline(e.target.value as any)}
                  className="font-bold text-gray-800 bg-transparent outline-none cursor-pointer"
                >
                  <option value="far_near">Hạn gửi hàng (Xa - Gần nhất)</option>
                  <option value="near_far">Hạn gửi hàng (Gần - Xa nhất)</option>
                </select>
              </div>

              {canEdit && (
                <button
                  onClick={() => onNavigateToMassShip ? onNavigateToMassShip() : handleBulkShip()}
                  className="px-4 py-2 bg-[#ee4d2d] hover:bg-[#d73211] text-white font-bold rounded-md shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer text-xs"
                >
                  <Truck className="w-3.5 h-3.5" /> Giao Hàng Loạt
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 4. Total Count Header Line */}
      <div className="px-6 py-3 bg-white text-base font-black text-gray-900 border-b border-gray-100 flex items-center justify-between">
        <span>
          {filteredOrders.length} {activeTab === 'to_ship' ? 'Kiện hàng' : 'Đơn hàng'}
        </span>
        {appliedSearch.keyword && (
          <span className="text-xs text-gray-500 font-normal">
            Đang lọc theo {appliedSearch.field === 'orderCode' ? 'Mã đơn' : appliedSearch.field === 'buyer' ? 'Người mua' : 'Sản phẩm'}: "{appliedSearch.keyword}"
          </span>
        )}
      </div>

      {/* 5. Table Header Row (Matching Shopee Orders Column Format) */}
      <div className="bg-[#f6f6f6] border-b border-[#e8e8e8] px-4 py-3 text-xs font-semibold text-gray-600 grid grid-cols-12 gap-3 items-center">
        <div className="col-span-12 md:col-span-5">Sản phẩm</div>
        <div className="col-span-6 md:col-span-2 text-center md:text-left">Tổng số tiền Người mua thanh toán</div>
        <div className="col-span-6 md:col-span-2 text-center md:text-left">Trạng thái | Đếm ngược</div>
        <div className="hidden md:block md:col-span-2 text-left">Đơn vị vận chuyển</div>
        <div className="hidden md:block md:col-span-1 text-center">Thao tác</div>
      </div>

      {/* 6. Order Rows List */}
      <div className="p-4 space-y-4 bg-gray-50/60 min-h-[350px]">
        {filteredOrders.length === 0 ? (
          <div className="bg-white rounded-lg p-16 text-center border border-gray-200">
            <Package className="w-16 h-16 mx-auto text-gray-300 mb-3" />
            <p className="text-base font-bold text-gray-600">Không tìm thấy đơn hàng nào</p>
            <p className="text-xs text-gray-400 mt-1">Vui lòng chọn danh mục khác hoặc điều chỉnh bộ lọc tìm kiếm.</p>
          </div>
        ) : (
          filteredOrders.map((order) => {
            const customerName = order.customer?.name || `Khách hàng #${order.userId?.slice?.(0, 6) || 'guest'}`;
            const orderCode = order.orderCode || order.id;
            const items = order.items || [];
            const carrier = order.shippingCarrier || 'SPX Express';
            const shippingMethod = order.customer?.shippingMethod === 'express' ? 'Hoả Tốc' : order.customer?.shippingMethod === 'economy' ? 'Tiết Kiệm' : 'Nhanh';
            const method = order.customer?.paymentMethod || order.paymentMethod || 'cod';
            const paymentMethodLabel = getPaymentMethodLabel(method);
            const paymentInfo = getOrderPaymentStatusInfo(order);
            const effectiveStatus = getEffectiveStatus(order);
            const canConfirmManualPayment = isOnlinePaymentMethod(method) && !paymentInfo.isPaid && !isEffectiveCancelledOrder(order);

            // Deadline date (Hạn gửi hàng / đổi trả)
            const createdDate = new Date(order.createdAt || Date.now());
            const deadlineDate = new Date(createdDate.getTime() + 2 * 24 * 60 * 60 * 1000);
            const deadlineShip = "23:59 ngày " + deadlineDate.toLocaleDateString('vi-VN');
            const returnDeadlineMs = getOrderReturnDeadlineMs(order);
            const returnDeadline = returnDeadlineMs > 0
              ? new Date(returnDeadlineMs).toLocaleDateString('vi-VN')
              : '';
            const receiptDeadlineMs = effectiveStatus === 'Đã giao đơn hàng' ? getOrderReceiptDeadlineMs(order) : 0;
            const receiptCountdownText = receiptDeadlineMs > 0 ? formatReceiptCountdown(receiptDeadlineMs, nowMs) : '';

            return (
              <div key={order.id} className="bg-white border border-[#e8e8e8] rounded-xs shadow-2xs overflow-hidden">
                {/* Order Top Bar: Username + Chat icon + Order Code */}
                <div className="bg-[#fafafa] border-b border-[#f0f0f0] px-4 py-2.5 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-gray-300 flex items-center justify-center text-gray-600 font-bold text-[10px]">
                      <User className="w-3.5 h-3.5" />
                    </div>
                    <span className="font-bold text-gray-800">{customerName}</span>
                    <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200 font-mono text-[10px] font-bold">
                      {getCustomerCode({
                        customerCode: order.customerCode || order.customer?.customerCode,
                        userId: order.userId,
                        email: order.customer?.email || order.userEmail,
                        phone: order.customer?.phone,
                        key: String(order.id)
                      })}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenCustomerChat?.(customerName, order.id)}
                      className="text-[#ee4d2d] hover:opacity-80 p-0.5 rounded cursor-pointer"
                      title="Nhắn tin với người mua"
                    >
                      <MessageSquare className="w-3.5 h-3.5 fill-[#ee4d2d]" />
                    </button>
                    {order.customer?.phone && (
                      <span className="text-gray-400 text-[11px] hidden sm:inline">
                        • {order.customer.phone}
                      </span>
                    )}
                  </div>
                  <div className="text-gray-500 font-mono text-[11px]">
                    Mã đơn hàng <span className="font-bold text-gray-800">{orderCode}</span>
                  </div>
                </div>

                {/* Blacklist Staff Warning Banner */}
                {(() => {
                  const check = checkCustomerBlacklistStatus({
                    phone: order.customer?.phone,
                    email: order.customer?.email,
                    userId: order.userId,
                    name: order.customer?.name
                  }, orders);
                  const isBlacklist = Boolean(order.isBlacklistAlert || check.isBlacklisted);
                  if (!isBlacklist) return null;
                  return (
                    <div className="bg-red-50 border-b border-red-200 px-4 py-2.5 flex items-center justify-between gap-3 text-xs animate-pulse">
                      <div className="flex items-center gap-2 text-red-700 font-bold">
                        <ShieldAlert className="w-4 h-4 text-red-600 shrink-0" />
                        <span>⚠️ CẢNH BÁO ĐỎ CHO NHÂN VIÊN: Khách hàng thuộc Danh sách đen (Lịch sử giao thất bại). Nhân viên cần gọi điện xác nhận kỹ trước khi duyệt đơn!</span>
                      </div>
                      {check.reasons.length > 0 && (
                        <span className="text-[11px] text-red-600 font-medium shrink-0 hidden md:inline">
                          ({check.reasons[0]})
                        </span>
                      )}
                    </div>
                  );
                })()}

                {/* Order Body Grid */}
                <div className="p-4 grid grid-cols-12 gap-3 items-center text-xs">
                  {/* Column 1: Sản phẩm */}
                  <div className="col-span-12 md:col-span-5 space-y-2">
                    {items.map((it: any, iIdx: number) => {
                      const prod = it.product || {};
                      const optionKeys = Object.keys(it.selectedOptions || {});
                      const variationText = optionKeys.length > 0 
                        ? optionKeys.map(k => `${it.selectedOptions[k]}`).join(', ')
                        : null;

                      return (
                        <div key={iIdx} className="flex gap-3 items-start">
                          <img
                            src={prod.image || 'https://picsum.photos/seed/product/100/100'}
                            alt={prod.name}
                            className="w-14 h-14 rounded object-cover border border-gray-200 shrink-0 bg-gray-50"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = 'https://picsum.photos/seed/product/100/100';
                            }}
                          />
                          <div className="min-w-0 flex-1">
                            <h5 
                              onClick={() => onOpenOrderDetail(order)}
                              className="font-medium text-gray-900 line-clamp-2 hover:text-[#ee4d2d] cursor-pointer"
                            >
                              {prod.name || 'Sản phẩm'}
                            </h5>
                            <div className="flex items-center gap-2 mt-0.5 text-gray-400 text-[11px]">
                              <span className="text-gray-700 font-bold">x{it.quantity || 1}</span>
                              {variationText && (
                                <span className="truncate">Phân loại: {variationText}</span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Column 2: Tổng số tiền */}
                  <div className="col-span-6 md:col-span-2 space-y-1">
                    <p className="text-sm font-bold text-gray-900">
                      ₫{Number(order.total || 0).toLocaleString('vi-VN')}
                    </p>
                    <p className="text-[11px] text-gray-500 leading-tight font-medium">
                      {paymentMethodLabel}
                    </p>
                    {isOnlinePaymentMethod(method) && (
                      <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        paymentInfo.isPaid
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}>
                        {paymentInfo.label}
                      </span>
                    )}
                  </div>

                  {/* Column 3: Trạng thái & Đếm ngược */}
                  <div className="col-span-6 md:col-span-2 space-y-1">
                    {effectiveStatus === 'Chờ xác nhận' && (
                      <div>
                        <span className="font-bold text-yellow-600 block">Chờ xác nhận</span>
                        <p className="text-[11px] text-gray-400">Đơn hàng đang chờ xác nhận.</p>
                      </div>
                    )}

                    {effectiveStatus === 'Chờ lấy hàng' && (
                      <div>
                        <span className="font-bold text-[#ee4d2d] block">Chờ lấy hàng</span>
                        <p className="text-[11px] text-gray-400 leading-tight">
                          Để tránh giao trễ, vui lòng chuẩn bị trước {deadlineShip}.
                        </p>
                      </div>
                    )}

                    {(effectiveStatus === 'Đang giao hàng' || effectiveStatus === 'Đang giao' || effectiveStatus === 'Chờ giao hàng') && (
                      <div>
                        <span className="font-bold text-blue-600 block">Đã giao cho ĐVVC</span>
                        <p className="text-[11px] text-gray-400 leading-tight">
                          Đơn hàng đang được giao tới Người mua.
                        </p>
                      </div>
                    )}

                    {effectiveStatus === 'Đã giao đơn hàng' && (
                      <div>
                        <span className="font-bold text-emerald-600 block">Đã giao - Chờ xác nhận</span>
                        <p className="text-[11px] text-amber-600 font-medium leading-tight">
                          {receiptCountdownText
                            ? `Tự động xác nhận Đã nhận hàng sau ${receiptCountdownText}`
                            : 'Đang chờ khách xác nhận nhận hàng (24 giờ).'}
                        </p>
                      </div>
                    )}

                    {isReceiptConfirmedStatus(effectiveStatus) && (
                      <div>
                        <span className="font-bold text-emerald-600 block">
                          {effectiveStatus === 'Đã giao hàng' ? 'Đã giao hàng (Tự động 24h)' : 'Đã nhận được hàng'}
                        </span>
                        <p className="text-[11px] text-gray-400 leading-tight">
                          {returnDeadline
                            ? `Đã ghi nhận doanh thu. Người mua có thể hoàn trả tới ${returnDeadline}.`
                            : 'Đã ghi nhận doanh thu.'}
                        </p>
                      </div>
                    )}

                    {(isEffectiveCancelledOrder(order) || effectiveStatus === 'Giao không thành công' || effectiveStatus === 'Trả hàng') && (
                      <div>
                        <span className="font-bold text-rose-600 block">
                          {effectiveStatus === 'Giao không thành công' ? 'Giao thất bại' : effectiveStatus === 'Trả hàng' ? 'Trả hàng / Hoàn tiền' : 'Đã hủy'}
                        </span>
                        {order.failedDeliveryReason && (
                          <p className="text-[11px] text-rose-500 font-medium">Lý do: {order.failedDeliveryReason}</p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Column 4: Đơn vị vận chuyển */}
                  <div className="col-span-12 md:col-span-2 space-y-1 border-t md:border-t-0 pt-2 md:pt-0">
                    <span className="font-bold text-gray-800 block">{shippingMethod}</span>
                    <p className="text-[11px] text-gray-500 font-medium">{carrier}</p>
                    {order.trackingCode ? (
                      <p className="text-[10px] font-mono text-gray-400">{order.trackingCode}</p>
                    ) : (
                      <p className="text-[10px] text-gray-400">Drop off / Pickup</p>
                    )}
                  </div>

                  {/* Column 5: Thao tác */}
                  <div className="col-span-12 md:col-span-1 flex flex-row md:flex-col items-center md:items-end justify-end gap-2 border-t md:border-t-0 pt-2 md:pt-0">
                    {canEdit && effectiveStatus === 'Chờ xác nhận' && (
                      <button
                        onClick={() => onUpdateOrderStatus(order.id, { status: 'Chờ lấy hàng' })}
                        className="px-3 py-1.5 bg-[#ee4d2d] hover:bg-[#d73211] text-white font-bold rounded text-xs transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Xác nhận đơn
                      </button>
                    )}

                    {canEdit && order.status === 'Chờ lấy hàng' && (
                      <>
                        {order.trackingCode || order.pickupRequestedAt ? (
                          <>
                            <button
                              onClick={() => {
                                if (onNavigateToMassShip) onNavigateToMassShip();
                                else window.print();
                              }}
                              className="text-[#ee4d2d] hover:underline font-bold text-xs cursor-pointer whitespace-nowrap bg-orange-50 hover:bg-orange-100 px-2.5 py-1 rounded-lg border border-orange-200 transition-all flex items-center gap-1"
                            >
                              <Printer className="w-3 h-3" /> In phiếu gửi hàng
                            </button>
                            <button
                              onClick={() => onUpdateOrderStatus(order.id, { status: 'Đang giao hàng', handedOverToCarrier: true, handedOverAt: new Date().toISOString() })}
                              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded text-xs transition-colors cursor-pointer whitespace-nowrap"
                            >
                              Giao cho ĐVVC
                            </button>
                          </>
                        ) : (
                          <button
                            onClick={() => onNavigateToMassShip ? onNavigateToMassShip() : handlePrepareOrder(order)}
                            className="text-[#ee4d2d] hover:underline font-bold text-xs cursor-pointer whitespace-nowrap bg-orange-50 hover:bg-orange-100 px-2.5 py-1.5 rounded-lg border border-orange-200 transition-all"
                          >
                            Chuẩn bị hàng
                          </button>
                        )}
                      </>
                    )}

                    {canEdit && canConfirmManualPayment && (
                      <button
                        type="button"
                        onClick={() => {
                          const upd: any = {
                            paymentStatus: 'paid',
                            paidAt: new Date().toISOString(),
                            paymentVerificationType: 'manual'
                          };
                          if (!order.status || order.status === 'Chờ xác nhận') {
                            upd.status = 'Chờ lấy hàng';
                          }
                          onUpdateOrderStatus(order.id, upd);
                          showInlineNotice(`Đã xác nhận đã thanh toán cho đơn #${orderCode}!`, 'success');
                        }}
                        className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold rounded text-[11px] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Xác nhận đã thanh toán
                      </button>
                    )}

                    <button
                      onClick={() => onOpenOrderDetail(order)}
                      className="text-[#0055aa] hover:underline text-xs font-medium cursor-pointer whitespace-nowrap"
                    >
                      Xem chi tiết
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Modal: Giao Hàng Không Thành Công */}
      {failedModalOrder && (
        <div className="fixed inset-0 z-[250] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <ShieldAlert className="w-6 h-6 shrink-0" />
              <h4 className="text-base font-bold text-gray-900">Giao hàng không thành công</h4>
            </div>
            <p className="text-xs text-gray-500">
              Cập nhật trạng thái giao hàng thất bại cho đơn hàng #{failedModalOrder.orderCode || failedModalOrder.id}.
            </p>

            <div className="space-y-3">
              <label className="text-xs font-bold text-gray-700 block">Lý do thất bại:</label>
              <select
                value={failedReason}
                onChange={(e) => setFailedReason(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg outline-none font-medium text-gray-800"
              >
                <option value="Khách từ chối nhận (Boom hàng)">Khách từ chối nhận (Boom hàng)</option>
                <option value="Gọi điện không nghe máy nhiều lần">Gọi điện không nghe máy nhiều lần</option>
                <option value="Sai địa chỉ hoặc số điện thoại">Sai địa chỉ hoặc số điện thoại</option>
                <option value="Khách hẹn giao lại quá số lần quy định">Khách hẹn giao lại quá số lần quy định</option>
                <option value="Khác">Lý do khác...</option>
              </select>

              <input
                type="text"
                value={customFailedNote}
                onChange={(e) => setCustomFailedNote(e.target.value)}
                placeholder="Ghi chú chi tiết thêm..."
                className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg outline-none text-gray-800"
              />
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setFailedModalOrder(null)}
                className="flex-1 py-2 text-xs font-bold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleConfirmFailedDelivery}
                className="flex-1 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-sm transition-colors"
              >
                Xác nhận
              </button>
            </div>
          </div>
        </div>
      )}

      {bulkConfirmModal && (
        <div className="fixed inset-0 z-[260] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl p-6 space-y-4 text-center">
            <h4 className="text-base font-bold text-gray-900">{bulkConfirmModal.title}</h4>
            <p className="text-xs text-gray-600 leading-relaxed">{bulkConfirmModal.message}</p>
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setBulkConfirmModal(null)}
                className="flex-1 py-2 text-xs font-bold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={async () => {
                  const fn = bulkConfirmModal.onConfirm;
                  setBulkConfirmModal(null);
                  await fn();
                }}
                className="flex-1 py-2 text-xs font-bold text-white bg-[#ee4d2d] hover:bg-[#d73211] rounded-lg shadow-sm transition-colors cursor-pointer"
              >
                Xác nhận
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
