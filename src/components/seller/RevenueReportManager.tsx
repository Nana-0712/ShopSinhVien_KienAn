import React, { useState, useMemo, useCallback } from 'react';
import {
  Calendar, Filter, Printer, Download, Settings, ChevronDown,
  HelpCircle, BarChart3, TrendingUp, DollarSign,
  Package, ShoppingBag, RotateCcw, AlertCircle
} from 'lucide-react';
import { Product } from '../../constants';
import { isTestOrSampleOrder } from '../../utils/testDataFilter';
import { getCustomerCode, getStaffCode } from '../../utils/helpers';

interface RevenueReportManagerProps {
  orders: any[];
  products: Product[];
  categories: any[];
  staffList?: any[];
  activityLogs?: any[];
  currentUser?: any;
}

export type ReportCategoryMode =
  | 'date'
  | 'product'
  | 'category'
  | 'customer'
  | 'growth'
  | 'brand'
  | 'staff'
  | 'inventory_ratio';

// Helper isTestOrSampleOrder imported from ../../utils/testDataFilter

// Helper: Normalize brand name ('Khác' for missing/unspecified/excluded brands, never 'Hanachibi' or 'Không rõ thương hiệu')
const normalizeBrandName = (raw?: string): string => {
  const b = String(raw || '').trim();
  if (!b) return 'Khác';
  const lower = b.toLowerCase();
  if (
    lower === 'khác' ||
    lower === 'no brand' ||
    lower === 'nobrand' ||
    lower === 'không rõ thương hiệu' ||
    lower === 'chưa rõ' ||
    lower === 'none' ||
    lower.includes('hanachibi')
  ) {
    return 'Khác';
  }
  return b;
};

// Helper: Identify Admin / Root Admin records for clear role labeling in Staff report
const isAdminPerson = (rec: any, emailStr?: string, roleStr?: string): boolean => {
  const em = String(emailStr || rec?.email || '').toLowerCase().trim();
  const rl = String(roleStr || rec?.effectiveRole || rec?.role || rec?.staffRole || '').toLowerCase().trim();
  return (
    rec?.isRoot === true ||
    rec?.isRootAdmin === true ||
    em === 'dinhthinguyetnga.11a6hd@gmail.com' ||
    rl === 'admin' ||
    rl === 'superadmin' ||
    rl === 'quản trị viên' ||
    rl.includes('chủ shop')
  );
};

// Helper: Safely parse any date representation into 'YYYY-MM-DD'
const parseDateToYMD = (val: any): string => {
  if (!val) return '';
  try {
    if (typeof val === 'string') {
      if (val.includes('T')) return val.slice(0, 10);
      if (val.includes('/')) {
        const parts = val.split('/');
        if (parts.length === 3) {
          const [d, m, y] = parts;
          return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
        }
      }
      return val.slice(0, 10);
    }
    if (typeof val === 'number') {
      return new Date(val).toISOString().slice(0, 10);
    }
    if (val.toDate && typeof val.toDate === 'function') {
      return val.toDate().toISOString().slice(0, 10);
    }
    if (val.seconds) {
      return new Date(val.seconds * 1000).toISOString().slice(0, 10);
    }
    if (val instanceof Date) {
      return val.toISOString().slice(0, 10);
    }
  } catch {
    /* ignore */
  }
  return '';
};

const formatYmdToDisplay = (ymd: string): string => {
  if (!ymd || !ymd.includes('-')) return ymd || 'Khác';
  const [y, m, d] = ymd.split('-');
  if (!y || !m || !d) return ymd;
  return `${d}/${m}/${y}`;
};

// Helper: Safely get unit selling price from cart item or matched product
const getItemUnitPrice = (it: any, matchedProd?: any): number => {
  if (it?.price !== undefined && Number(it.price) > 0) return Number(it.price);
  if (it?.product?.price !== undefined && Number(it.product.price) > 0) return Number(it.product.price);
  if (matchedProd?.price !== undefined && Number(matchedProd.price) > 0) return Number(matchedProd.price);
  return 0;
};

// Helper: Safely get cost price (COGS per unit) from item or matched product
const getItemCostPrice = (it: any, matchedProd?: any, unitPrice: number = 0): number => {
  if (it?.costPrice !== undefined && Number(it.costPrice) > 0) return Number(it.costPrice);
  if (it?.product?.costPrice !== undefined && Number(it.product.costPrice) > 0) return Number(it.product.costPrice);
  if (matchedProd?.costPrice !== undefined && Number(matchedProd.costPrice) > 0) return Number(matchedProd.costPrice);
  const matchedVariant = matchedProd?.variantsList?.find((vl: any) => vl.name === it?.selectedVariant || vl.id === it?.selectedVariantId);
  if (matchedVariant?.costPrice !== undefined && Number(matchedVariant.costPrice) > 0) {
    return Number(matchedVariant.costPrice);
  }
  return Math.round((unitPrice || getItemUnitPrice(it, matchedProd)) * 0.65);
};

export const RevenueReportManager: React.FC<RevenueReportManagerProps> = ({
  orders,
  products,
  categories,
  staffList = [],
  activityLogs = [],
  currentUser = null
}) => {
  // 1. Report Mode Dropdown
  const [reportMode, setReportMode] = useState<ReportCategoryMode>('date');
  const [isReportDropdownOpen, setIsReportDropdownOpen] = useState(false);

  // 2. Preset Range State
  const [datePreset, setDatePreset] = useState<'all' | 'today' | '7days' | '30days' | 'this_month' | 'this_year' | 'custom'>('all');

  // Status Filter: all valid vs only completed vs all (including cancelled)
  const [orderStatusFilter, setOrderStatusFilter] = useState<'valid' | 'completed_only' | 'all'>('valid');

  // Date range (empty means all dates)
  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedBrand, setSelectedBrand] = useState<string>('all');

  const [isActionsDropdownOpen, setIsActionsDropdownOpen] = useState(false);
  const [applyFilterFeedback, setApplyFilterFeedback] = useState(false);

  // Chỉ sử dụng đơn hàng thực tế (loại bỏ hoàn toàn dữ liệu giả lập / Test Bank QR)
  const effectiveOrders = useMemo(() => {
    return (orders || []).filter(o => !isTestOrSampleOrder(o));
  }, [orders]);

  // Brands list strictly from real products & real orders (excluding Hanachibi, mapping unspecified to 'Khác')
  const brandsList = useMemo(() => {
    const bSet = new Set<string>();
    let hasOther = false;
    const addBrand = (raw?: string) => {
      const normalized = normalizeBrandName(raw);
      if (normalized === 'Khác') {
        hasOther = true;
      } else {
        bSet.add(normalized);
      }
    };
    products.forEach(p => {
      addBrand(p.attributes?.brand || p.brand);
    });
    effectiveOrders.forEach(o => {
      (o.items || []).forEach((it: any) => {
        const b = it?.product?.attributes?.brand || it?.product?.brand || it?.brand;
        if (b && String(b).trim()) addBrand(String(b));
      });
    });
    const list = Array.from(bSet).sort((a, b) => a.localeCompare(b, 'vi'));
    if (hasOther) list.push('Khác');
    return list;
  }, [products, effectiveOrders]);

  // Handle Preset Selection
  const handleSelectPreset = (preset: 'all' | 'today' | '7days' | '30days' | 'this_month' | 'this_year') => {
    setDatePreset(preset);
    const now = new Date();
    if (preset === 'all') {
      setStartDate('');
      setEndDate('');
    } else if (preset === 'today') {
      const today = now.toISOString().slice(0, 10);
      setStartDate(today);
      setEndDate(today);
    } else if (preset === '7days') {
      const past = new Date();
      past.setDate(past.getDate() - 7);
      setStartDate(past.toISOString().slice(0, 10));
      setEndDate(now.toISOString().slice(0, 10));
    } else if (preset === '30days') {
      const past = new Date();
      past.setDate(past.getDate() - 30);
      setStartDate(past.toISOString().slice(0, 10));
      setEndDate(now.toISOString().slice(0, 10));
    } else if (preset === 'this_month') {
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      setStartDate(firstDay.toISOString().slice(0, 10));
      setEndDate(now.toISOString().slice(0, 10));
    } else if (preset === 'this_year') {
      const firstDayYear = new Date(now.getFullYear(), 0, 1);
      setStartDate(firstDayYear.toISOString().slice(0, 10));
      setEndDate(now.toISOString().slice(0, 10));
    }
  };

  // Filter orders by date range and criteria
  const filteredOrders = useMemo(() => {
    return effectiveOrders.filter(o => {
      const oDate = parseDateToYMD(o.createdAt || o.date || o.orderDate || o.timestamp);
      if (startDate && oDate && oDate < startDate) return false;
      if (endDate && oDate && oDate > endDate) return false;

      const isCancelledOrFailed = (
        o.status === 'Đã hủy' ||
        o.status === 'Giao không thành công' ||
        o.status === 'Giao hàng không thành công' ||
        o.status === 'Boom hàng' ||
        Boolean(o.failedDeliveryReason)
      );

      if (orderStatusFilter === 'completed_only') {
        const isCompleted = o.status === 'Đã giao' || o.status === 'Đã giao hàng' || o.status === 'Đã giao đơn hàng' || o.status === 'Hoàn thành';
        if (!isCompleted) return false;
      } else if (orderStatusFilter === 'valid') {
        if (isCancelledOrFailed) return false;
      }

      if (selectedCategory !== 'all' || selectedBrand !== 'all') {
        const hasMatchingItem = (o.items || []).some((item: any) => {
          const pId = String(item.product?.id || item.productId || item.id);
          const matched = products.find(pr => String(pr.id) === pId);
          const p = item.product || {};
          const itemCat = matched?.category || p.category || item.category;
          const itemBrand = normalizeBrandName(matched?.attributes?.brand || matched?.brand || p.attributes?.brand || p.brand || item.brand);
          const matchCat = selectedCategory === 'all' || itemCat === selectedCategory;
          const matchBrd = selectedBrand === 'all' || itemBrand === selectedBrand;
          return matchCat && matchBrd;
        });
        if (!hasMatchingItem) return false;
      }

      return true;
    });
  }, [effectiveOrders, products, startDate, endDate, selectedCategory, selectedBrand, orderStatusFilter]);

  const computeOrderFinancials = useCallback((o: any) => {
    const isCancelledOrFailed = (
      o.status === 'Đã hủy' ||
      o.status === 'Giao không thành công' ||
      o.status === 'Giao hàng không thành công' ||
      o.status === 'Boom hàng' ||
      Boolean(o.failedDeliveryReason)
    );
    const isReturned = o.status === 'Trả hàng' || o.status === 'Hoàn tiền';

    const items = o.items || [];
    const discountAmount = Number(o.discount) || Number(o.discountAmount) || Number(o.voucherDiscount) || 0;
    const coinsAmount = Number(o.coinsUsed) || Number(o.coinDiscount) || 0;
    const shippingFee = Number(o.shipping) || Number(o.shippingFee) || 0;
    const finalTotal = Number(o.total) || 0;

    let itemsPriceSum = items.reduce((sum: number, it: any) => {
      const itProd = it.product || {};
      const matched = products.find(p => String(p.id) === String(itProd.id || it.productId || it.id));
      const p = getItemUnitPrice(it, matched);
      const q = Number(it.quantity) || 1;
      return sum + p * q;
    }, 0);

    if (itemsPriceSum === 0 && finalTotal > 0) {
      itemsPriceSum = Math.max(0, finalTotal + discountAmount + coinsAmount - shippingFee);
    }
    const grossTotal = itemsPriceSum + shippingFee;

    const netRevenue = isCancelledOrFailed ? 0 : (finalTotal > 0 ? finalTotal : Math.max(0, grossTotal - discountAmount - coinsAmount));

    const cogs = items.reduce((sum: number, it: any) => {
      const itProd = it.product || {};
      const matched = products.find(p => String(p.id) === String(itProd.id || it.productId || it.id));
      const unitP = getItemUnitPrice(it, matched);
      const cost = getItemCostPrice(it, matched, unitP);
      return sum + cost * (Number(it.quantity) || 1);
    }, 0);

    const effectiveCogs = isCancelledOrFailed ? 0 : cogs;
    const profit = isCancelledOrFailed ? 0 : (netRevenue - effectiveCogs);

    return {
      isCancelledOrFailed,
      isReturned,
      itemsSubtotal: grossTotal,
      discountAmount,
      coinsAmount,
      shippingFee,
      netRevenue,
      cogs: effectiveCogs,
      profit
    };
  }, [products]);

  const overallMetrics = useMemo(() => {
    let totalGross = 0;
    let totalDiscount = 0;
    let totalCoins = 0;
    let totalNetRevenue = 0;
    let totalCogs = 0;
    let totalProfit = 0;
    let successOrdersCount = 0;
    let failedOrdersCount = 0;

    filteredOrders.forEach(o => {
      const f = computeOrderFinancials(o);
      if (f.isCancelledOrFailed) {
        failedOrdersCount += 1;
      } else {
        successOrdersCount += 1;
        totalGross += f.itemsSubtotal;
        totalDiscount += f.discountAmount;
        totalCoins += f.coinsAmount;
        totalNetRevenue += f.netRevenue;
        totalCogs += f.cogs;
        totalProfit += f.profit;
      }
    });

    const profitMargin = totalNetRevenue > 0 ? Math.round((totalProfit / totalNetRevenue) * 100) : 0;

    return {
      totalGross,
      totalDiscount,
      totalCoins,
      totalNetRevenue,
      totalCogs,
      totalProfit,
      profitMargin,
      successOrdersCount,
      failedOrdersCount,
      totalOrdersCount: filteredOrders.length
    };
  }, [filteredOrders, computeOrderFinancials]);

  // Aggregate rows strictly from real data
  const reportRows = useMemo(() => {
    // MODE A: Theo ngày tháng năm (DATE) hoặc tăng trưởng (GROWTH)
    if (reportMode === 'date' || reportMode === 'growth') {
      const groupMap = new Map<string, {
        label: string;
        orders: any[];
      }>();

      filteredOrders.forEach(o => {
        const d = parseDateToYMD(o.createdAt || o.date || o.orderDate || o.timestamp);
        if (d) {
          if (!groupMap.has(d)) {
            groupMap.set(d, { label: formatYmdToDisplay(d), orders: [] });
          }
          groupMap.get(d)!.orders.push(o);
        }
      });

      const sortedKeys = Array.from(groupMap.keys()).sort();
      let prevNetRev = 0;

      return sortedKeys.map((gKey, idx) => {
        const entry = groupMap.get(gKey)!;
        const dayOrders = entry.orders;
        let successValue = 0;
        let retailValue = 0;
        let wholesaleValue = 0;
        let returnFee = 0;
        let discountValue = 0;
        let coinValue = 0;
        let netRevenue = 0;
        let cogs = 0;
        let profit = 0;

        dayOrders.forEach(o => {
          const f = computeOrderFinancials(o);
          if (f.isReturned) {
            returnFee += Number(o.total || 0);
          }
          if (!f.isCancelledOrFailed) {
            successValue += f.itemsSubtotal;
            discountValue += f.discountAmount;
            coinValue += f.coinsAmount;
            netRevenue += f.netRevenue;
            cogs += f.cogs;
            profit += f.profit;

            if (o.isWholesale) {
              wholesaleValue += f.netRevenue;
            } else {
              retailValue += f.netRevenue;
            }
          }
        });

        let subLabel: string | undefined;
        if (reportMode === 'growth') {
          if (idx === 0 || prevNetRev === 0) {
            subLabel = 'Kỳ cơ sở';
          } else {
            const growthRate = Math.round(((netRevenue - prevNetRev) / prevNetRev) * 100);
            subLabel = growthRate >= 0 ? `Tăng +${growthRate}%` : `Giảm ${growthRate}%`;
          }
          prevNetRev = netRevenue;
        } else {
          subLabel = `${dayOrders.length} đơn hàng`;
        }

        return {
          stt: idx + 1,
          key: gKey,
          displayLabel: entry.label,
          subLabel,
          successValue,
          retailValue,
          wholesaleValue,
          returnFee,
          discountValue,
          coinValue,
          netRevenue,
          cogs,
          profit,
          ordersCount: dayOrders.length
        };
      });
    }

    // MODE B: Theo sản phẩm (PRODUCT / INVENTORY RATIO)
    if (reportMode === 'product' || reportMode === 'inventory_ratio') {
      const prodMap = new Map<string, {
        product: Product;
        soldQty: number;
        gross: number;
        revenue: number;
        cogs: number;
        profit: number;
      }>();

      filteredOrders.forEach(o => {
        const f = computeOrderFinancials(o);
        if (f.isCancelledOrFailed) return;

        (o.items || []).forEach((item: any) => {
          const pId = String(item.product?.id || item.productId || item.id);
          const matchedProd = products.find(p => String(p.id) === pId) || item.product || {
            id: pId,
            name: item.name || 'Sản phẩm',
            price: item.price || 0,
            sku: item.sku || `SP-${pId}`
          };

          if (!prodMap.has(pId)) {
            prodMap.set(pId, {
              product: matchedProd,
              soldQty: 0,
              gross: 0,
              revenue: 0,
              cogs: 0,
              profit: 0
            });
          }

          const rec = prodMap.get(pId)!;
          const unitPrice = getItemUnitPrice(item, matchedProd);
          const qty = Number(item.quantity) || 1;
          const lineGross = unitPrice * qty;

          const orderItemsTotal = (o.items || []).reduce((s: number, it: any) => {
            const mp = products.find(p => String(p.id) === String(it.product?.id || it.productId || it.id));
            return s + getItemUnitPrice(it, mp) * (Number(it.quantity) || 1);
          }, 0);
          const ratio = orderItemsTotal > 0 ? (lineGross / orderItemsTotal) : (1 / Math.max(1, (o.items || []).length));
          const lineNet = Math.round(f.netRevenue * ratio);

          const costPerUnit = getItemCostPrice(item, matchedProd, unitPrice);
          const lineCogs = costPerUnit * qty;

          rec.soldQty += qty;
          rec.gross += lineGross;
          rec.revenue += lineNet;
          rec.cogs += lineCogs;
          rec.profit += (lineNet - lineCogs);
        });
      });

      const list = Array.from(prodMap.values())
        .filter(r => r.soldQty > 0)
        .sort((a, b) => b.revenue - a.revenue);

      return list.map((item, idx) => {
        const stock = Number((item.product as any).totalStock ?? (item.product as any).stock ?? 0);
        const subLabel = reportMode === 'inventory_ratio'
          ? `Tỉ suất bán/tồn: ${stock > 0 ? Math.round((item.soldQty / stock) * 100) : 100}% • Đã bán ${item.soldQty} / Kho ${stock}`
          : `Đã bán: ${item.soldQty} sản phẩm`;

        return {
          stt: idx + 1,
          key: String(item.product.id),
          displayLabel: item.product.name,
          subLabel,
          successValue: item.gross,
          retailValue: item.revenue,
          wholesaleValue: 0,
          returnFee: 0,
          discountValue: Math.max(0, item.gross - item.revenue),
          coinValue: 0,
          netRevenue: item.revenue,
          cogs: item.cogs,
          profit: item.profit,
          ordersCount: item.soldQty
        };
      });
    }

    // MODE C: Theo danh mục sản phẩm (CATEGORY)
    if (reportMode === 'category') {
      const catMap = new Map<string, {
        catId: string;
        name: string;
        soldQty: number;
        gross: number;
        revenue: number;
        cogs: number;
        profit: number;
      }>();

      filteredOrders.forEach(o => {
        const f = computeOrderFinancials(o);
        if (f.isCancelledOrFailed) return;

        (o.items || []).forEach((item: any) => {
          const itProd = item.product || {};
          const matched = products.find(p => String(p.id) === String(itProd.id || item.productId || item.id));
          const catId = String(matched?.category || itProd.category || item.category || 'other');
          const catObj = categories.find((c: any) => c.id === catId);
          const catName = catObj?.name || (catId === 'other' ? 'Chưa phân loại' : catId);

          if (!catMap.has(catId)) {
            catMap.set(catId, {
              catId,
              name: catName,
              soldQty: 0,
              gross: 0,
              revenue: 0,
              cogs: 0,
              profit: 0
            });
          }

          const rec = catMap.get(catId)!;
          const unitPrice = getItemUnitPrice(item, matched);
          const qty = Number(item.quantity) || 1;
          const lineGross = unitPrice * qty;

          const orderItemsTotal = (o.items || []).reduce((s: number, it: any) => {
            const mp = products.find(p => String(p.id) === String(it.product?.id || it.productId || it.id));
            return s + getItemUnitPrice(it, mp) * (Number(it.quantity) || 1);
          }, 0);
          const ratio = orderItemsTotal > 0 ? (lineGross / orderItemsTotal) : (1 / Math.max(1, (o.items || []).length));
          const lineNet = Math.round(f.netRevenue * ratio);

          const costPerUnit = getItemCostPrice(item, matched, unitPrice);
          const lineCogs = costPerUnit * qty;

          rec.soldQty += qty;
          rec.gross += lineGross;
          rec.revenue += lineNet;
          rec.cogs += lineCogs;
          rec.profit += (lineNet - lineCogs);
        });
      });

      const list = Array.from(catMap.values()).sort((a, b) => b.revenue - a.revenue);
      return list.map((item, idx) => ({
        stt: idx + 1,
        key: `cat-${item.catId}-${idx}`,
        displayLabel: item.name,
        subLabel: `Đã bán: ${item.soldQty} sản phẩm`,
        successValue: item.gross,
        retailValue: item.revenue,
        wholesaleValue: 0,
        returnFee: 0,
        discountValue: Math.max(0, item.gross - item.revenue),
        coinValue: 0,
        netRevenue: item.revenue,
        cogs: item.cogs,
        profit: item.profit,
        ordersCount: item.soldQty
      }));
    }

    // MODE D: Theo khách hàng thực tế (CUSTOMER - Chỉ tên khách hàng thật đã từng mua, loại bỏ test)
    if (reportMode === 'customer') {
      const custMap = new Map<string, {
        custKey: string;
        customerCode: string;
        name: string;
        phone: string;
        ordersCount: number;
        gross: number;
        revenue: number;
        cogs: number;
        profit: number;
      }>();

      filteredOrders.forEach(o => {
        if (isTestOrSampleOrder(o)) return;
        const f = computeOrderFinancials(o);
        if (f.isCancelledOrFailed) return;

        const cust = o.customer || {};
        const rawPhone = String(cust.phone || o.phone || o.shippingAddress?.phone || '').trim();
        const cleanPhone = rawPhone.replace(/\D/g, '');
        const rawEmail = String(cust.email || o.email || o.userEmail || '').trim().toLowerCase();
        const custName = String(cust.name || o.customerName || o.shippingAddress?.name || '').trim();
        if (custName.toLowerCase().includes('test') || rawEmail.includes('test')) return;
        if (!custName && !cleanPhone) return;

        const validUid = o.userId && o.userId !== 'guest' ? String(o.userId).trim() : '';
        const key = validUid || cleanPhone || rawEmail || custName.toLowerCase();
        const customerCode = getCustomerCode({
          customerCode: o.customerCode || cust.customerCode,
          userId: validUid,
          email: rawEmail,
          phone: cleanPhone,
          key
        });
        const displayName = custName || `Khách hàng (${rawPhone})`;

        if (!custMap.has(key)) {
          custMap.set(key, {
            custKey: key,
            customerCode,
            name: displayName,
            phone: rawPhone,
            ordersCount: 0,
            gross: 0,
            revenue: 0,
            cogs: 0,
            profit: 0
          });
        }

        const rec = custMap.get(key)!;
        if (custName && (!rec.name || rec.name.startsWith('Khách hàng ('))) {
          rec.name = custName;
        }
        if (rawPhone && !rec.phone) {
          rec.phone = rawPhone;
        }
        rec.ordersCount += 1;
        rec.gross += f.itemsSubtotal;
        rec.revenue += f.netRevenue;
        rec.cogs += f.cogs;
        rec.profit += f.profit;
      });

      const list = Array.from(custMap.values()).sort((a, b) => b.revenue - a.revenue);
      return list.map((item, idx) => ({
        stt: idx + 1,
        key: `cust-${item.custKey}-${idx}`,
        displayLabel: item.name,
        subLabel: item.phone
          ? `Mã KH: ${item.customerCode} • SĐT: ${item.phone} • ${item.ordersCount} đơn`
          : `Mã KH: ${item.customerCode} • ${item.ordersCount} đơn`,
        successValue: item.gross,
        retailValue: item.revenue,
        wholesaleValue: 0,
        returnFee: 0,
        discountValue: Math.max(0, item.gross - item.revenue),
        coinValue: 0,
        netRevenue: item.revenue,
        cogs: item.cogs,
        profit: item.profit,
        ordersCount: item.ordersCount
      }));
    }

    // MODE E: Theo thương hiệu thực tế (BRAND - Đầy đủ thương hiệu hiện có, không có Hanachibi, khác ghi là 'Khác')
    if (reportMode === 'brand') {
      const brandMap = new Map<string, {
        brand: string;
        productCount: number;
        soldQty: number;
        gross: number;
        revenue: number;
        cogs: number;
        profit: number;
      }>();

      const ensureBrandEntry = (brandName: string) => {
        if (!brandMap.has(brandName)) {
          brandMap.set(brandName, {
            brand: brandName,
            productCount: 0,
            soldQty: 0,
            gross: 0,
            revenue: 0,
            cogs: 0,
            profit: 0
          });
        }
        return brandMap.get(brandName)!;
      };

      // Seed toàn bộ thương hiệu thực tế đang có trong danh sách sản phẩm của shop
      products.forEach(p => {
        if (selectedCategory !== 'all' && p.category !== selectedCategory) return;
        const bName = normalizeBrandName(p.attributes?.brand || p.brand);
        if (selectedBrand !== 'all' && bName !== selectedBrand) return;
        const entry = ensureBrandEntry(bName);
        entry.productCount += 1;
      });

      filteredOrders.forEach(o => {
        const f = computeOrderFinancials(o);
        if (f.isCancelledOrFailed) return;

        (o.items || []).forEach((item: any) => {
          const itProd = item.product || {};
          const matched = products.find(p => String(p.id) === String(itProd.id || item.productId || item.id));
          if (selectedCategory !== 'all') {
            const itemCat = matched?.category || itProd.category || item.category;
            if (itemCat !== selectedCategory) return;
          }
          const bName = normalizeBrandName(matched?.attributes?.brand || matched?.brand || itProd.attributes?.brand || itProd.brand || item.brand);
          if (selectedBrand !== 'all' && bName !== selectedBrand) return;

          const rec = ensureBrandEntry(bName);
          const unitPrice = getItemUnitPrice(item, matched);
          const qty = Number(item.quantity) || 1;
          const lineGross = unitPrice * qty;

          const orderItemsTotal = (o.items || []).reduce((s: number, it: any) => {
            const mp = products.find(p => String(p.id) === String(it.product?.id || it.productId || it.id));
            return s + getItemUnitPrice(it, mp) * (Number(it.quantity) || 1);
          }, 0);
          const ratio = orderItemsTotal > 0 ? (lineGross / orderItemsTotal) : (1 / Math.max(1, (o.items || []).length));
          const lineNet = Math.round(f.netRevenue * ratio);

          const costPerUnit = getItemCostPrice(item, matched, unitPrice);
          const lineCogs = costPerUnit * qty;

          rec.soldQty += qty;
          rec.gross += lineGross;
          rec.revenue += lineNet;
          rec.cogs += lineCogs;
          rec.profit += (lineNet - lineCogs);
        });
      });

      const list = Array.from(brandMap.values()).sort((a, b) => {
        if (b.revenue !== a.revenue) return b.revenue - a.revenue;
        if (b.soldQty !== a.soldQty) return b.soldQty - a.soldQty;
        if (a.brand === 'Khác' && b.brand !== 'Khác') return 1;
        if (b.brand === 'Khác' && a.brand !== 'Khác') return -1;
        return a.brand.localeCompare(b.brand, 'vi');
      });

      return list.map((item, idx) => ({
        stt: idx + 1,
        key: item.brand,
        displayLabel: item.brand,
        subLabel: item.soldQty > 0
          ? `Đã bán: ${item.soldQty} sản phẩm (${item.productCount} mẫu)`
          : `${item.productCount} sản phẩm đang bán`,
        successValue: item.gross,
        retailValue: item.revenue,
        wholesaleValue: 0,
        returnFee: 0,
        discountValue: Math.max(0, item.gross - item.revenue),
        coinValue: 0,
        netRevenue: item.revenue,
        cogs: item.cogs,
        profit: item.profit,
        ordersCount: item.soldQty
      }));
    }

    // MODE G: Theo nhân viên (STAFF - Bao gồm Admin & Nhân viên, không tính Khách tự đặt, đo hiệu suất duyệt đơn)
    if (reportMode === 'staff') {
      interface StaffAgg {
        key: string;
        staffCode: string;
        name: string;
        roleLabel: string;
        isAdmin: boolean;
        uid?: string;
        email?: string;
        phone?: string;
        handledOrderIds: Set<string>;
        approvedOrderIds: Set<string>;
        actionCounts: Record<string, number>;
        gross: number;
        revenue: number;
        cogs: number;
        profit: number;
        returnFee: number;
        discountValue: number;
        coinValue: number;
      }

      const staffAggMap = new Map<string, StaffAgg>();
      const uidIndex = new Map<string, string>();
      const emailIndex = new Map<string, string>();
      const nameIndex = new Map<string, string>();

      let rootAdminKey: string | null = null;

      const registerStaff = (st: any): string | null => {
        if (!st) return null;
        const isAdm = isAdminPerson(st);
        const uid = String(st?.uid || st?.id || '').trim();
        const rawEmail = String(st?.email || '').toLowerCase().trim();
        const isSyntheticStaff = rawEmail.endsWith('@staff.shopsinhvien.vn');
        const cleanEmail = isSyntheticStaff ? '' : rawEmail;
        const phone = String(st?.phone || '').trim();
        const name = String(st?.name || cleanEmail || phone || (isAdm ? 'Quản trị viên' : 'Nhân viên')).trim();
        const roleLabel = isAdm
          ? 'Quản trị viên'
          : String(st?.staffRole || 'Nhân viên').trim();
        const staffCode = getStaffCode({
          staffCode: st?.staffCode,
          uid,
          id: st?.id,
          email: rawEmail,
          phone,
          isRootAdmin: isAdm
        });

        let existingKey =
          (uid && uidIndex.get(uid)) ||
          (rawEmail && emailIndex.get(rawEmail)) ||
          (name && nameIndex.get(name.toLowerCase()));

        if (!existingKey && isAdm && rootAdminKey && (!rawEmail || rawEmail === 'dinhthinguyetnga.11a6hd@gmail.com')) {
          existingKey = rootAdminKey;
        }

        const key = existingKey || uid || rawEmail || phone || name;

        if (!staffAggMap.has(key)) {
          staffAggMap.set(key, {
            key,
            staffCode,
            name,
            roleLabel,
            isAdmin: isAdm,
            uid,
            email: rawEmail,
            phone,
            handledOrderIds: new Set<string>(),
            approvedOrderIds: new Set<string>(),
            actionCounts: {},
            gross: 0,
            revenue: 0,
            cogs: 0,
            profit: 0,
            returnFee: 0,
            discountValue: 0,
            coinValue: 0
          });
        } else {
          const existing = staffAggMap.get(key)!;
          if (st?.staffCode) {
            existing.staffCode = String(st.staffCode).toUpperCase();
          }
          if (isAdm) {
            existing.isAdmin = true;
            existing.roleLabel = 'Quản trị viên';
          }
          if ((!existing.name || existing.name === 'Nhân viên' || existing.name === 'Quản trị viên') && name && name !== 'Quản trị viên') {
            existing.name = name;
          }
        }
        if (isAdm && !rootAdminKey) {
          rootAdminKey = key;
        }
        if (uid) uidIndex.set(uid, key);
        if (rawEmail) emailIndex.set(rawEmail, key);
        if (name && name !== 'Quản trị viên') nameIndex.set(name.toLowerCase(), key);
        return key;
      };

      // Seed toàn bộ nhân sự hiện có (gồm cả Quản trị viên / Admin và Nhân viên)
      (staffList || []).forEach(st => {
        registerStaff(st);
      });

      // Đảm bảo Admin hiện tại luôn được ghi nhận nếu danh sách staffList chưa tải xong hoặc thiếu Admin
      if (currentUser && isAdminPerson(currentUser)) {
        registerStaff({ ...currentUser, isRoot: true });
      }
      if (!rootAdminKey) {
        registerStaff({
          id: 'root-admin',
          email: 'dinhthinguyetnga.11a6hd@gmail.com',
          name: 'Quản trị viên (Admin)',
          staffRole: 'Quản trị viên',
          isRoot: true
        });
      }

      const resolveActorKey = (actorUid?: string, actorEmail?: string, actorName?: string, actorRole?: string): string | null => {
        const u = String(actorUid || '').trim();
        const em = String(actorEmail || '').toLowerCase().trim();
        const nm = String(actorName || '').trim();
        if (u && uidIndex.has(u)) return uidIndex.get(u)!;
        if (em && emailIndex.has(em)) return emailIndex.get(em)!;
        if (nm && nameIndex.has(nm.toLowerCase())) return nameIndex.get(nm.toLowerCase())!;
        const isAdm = isAdminPerson(null, em, actorRole);
        if (isAdm && rootAdminKey && (!em || em === 'dinhthinguyetnga.11a6hd@gmail.com')) {
          return rootAdminKey;
        }
        if (u || em || nm) {
          return registerStaff({
            uid: u || undefined,
            email: em || undefined,
            name: nm || em || (isAdm ? 'Quản trị viên' : 'Nhân viên'),
            staffRole: isAdm ? 'Quản trị viên' : (actorRole || 'Nhân viên'),
            isRoot: isAdm
          });
        }
        return null;
      };

      const bumpAction = (aggKey: string, actionLabel: string) => {
        const agg = staffAggMap.get(aggKey);
        if (!agg || !actionLabel) return;
        agg.actionCounts[actionLabel] = (agg.actionCounts[actionLabel] || 0) + 1;
      };

      const isApprovalActionText = (txt?: string): boolean => {
        const t = String(txt || '').toLowerCase();
        return (
          t.includes('duyệt') ||
          t.includes('xác nhận') ||
          t.includes('chờ lấy hàng') ||
          t.includes('đóng gói') ||
          t.includes('đang giao') ||
          t.includes('giao hàng') ||
          t.includes('đã giao') ||
          t.includes('hoàn thành') ||
          t.includes('cập nhật đơn') ||
          t.includes('thanh toán')
        );
      };

      const isOrderApprovedStatus = (status?: string): boolean => {
        const s = String(status || '').toLowerCase().trim();
        return Boolean(
          s &&
          s !== 'chờ xác nhận' &&
          s !== 'chờ thanh toán' &&
          s !== 'đã hủy' &&
          s !== 'boom hàng' &&
          !s.includes('không thành công') &&
          !s.includes('thất bại')
        );
      };

      const filteredOrderMap = new Map<string, any>();
      filteredOrders.forEach(o => {
        const idStr = String(o.id || '').trim();
        const codeStr = String(o.orderCode || '').trim();
        if (idStr) filteredOrderMap.set(idStr, o);
        if (codeStr) filteredOrderMap.set(codeStr, o);
      });

      const logActorByOrderId = new Map<string, string>();

      // Ghi nhận các thao tác từ activity_logs của nhân viên & Admin
      (activityLogs || []).forEach(log => {
        if (!log) return;
        const lDate = parseDateToYMD(log.timestamp || log.createdAt);
        if (startDate && lDate && lDate < startDate) return;
        if (endDate && lDate && lDate > endDate) return;
        const aggKey = resolveActorKey(log.userId, log.userEmail, log.actorName, log.actorRole);
        if (!aggKey) return;
        if (log.action) bumpAction(aggKey, String(log.action));
        const logOrderId = String(log.orderId || '').trim();
        if (logOrderId && (filteredOrderMap.has(logOrderId) || filteredOrders.length === 0)) {
          const matchedOrder = filteredOrderMap.get(logOrderId);
          const canonicalOrderId = String(matchedOrder?.id || matchedOrder?.orderCode || logOrderId);
          const agg = staffAggMap.get(aggKey);
          if (agg) {
            agg.handledOrderIds.add(canonicalOrderId);
            if (isApprovalActionText(log.action) || isApprovalActionText(log.details)) {
              agg.approvedOrderIds.add(canonicalOrderId);
            }
          }
          logActorByOrderId.set(canonicalOrderId, aggKey);
          logActorByOrderId.set(logOrderId, aggKey);
        }
      });

      // Ghi nhận đơn hàng thực tế do Admin / nhân viên duyệt & xử lý (không tính đơn chưa duyệt của Khách tự đặt)
      filteredOrders.forEach(o => {
        const f = computeOrderFinancials(o);
        const orderIdStr = String(o.id || o.orderCode || '');
        const orderApprovedByStatus =
          isOrderApprovedStatus(o.status) ||
          Boolean(o.confirmedAt) ||
          Boolean(o.handedOverAt) ||
          Boolean(o.deliveredAt) ||
          Boolean(o.receivedAt) ||
          Boolean(o.paymentVerifiedAt);

        const history: any[] = Array.isArray(o.staffActionHistory) ? o.staffActionHistory : [];
        const matchedKeysForOrder = new Set<string>();

        history.forEach(h => {
          const k = resolveActorKey(h?.actorUid, h?.actorEmail, h?.actorName, h?.actorRole);
          if (k) {
            matchedKeysForOrder.add(k);
            const agg = staffAggMap.get(k);
            if (agg && orderIdStr) {
              agg.handledOrderIds.add(orderIdStr);
              if (orderApprovedByStatus || isApprovalActionText(h?.action)) {
                agg.approvedOrderIds.add(orderIdStr);
              }
            }
            if (h?.action && (!activityLogs || activityLogs.length === 0)) {
              bumpAction(k, String(h.action));
            }
          }
        });

        let primaryKey = resolveActorKey(
          o.handledByUid,
          o.handledByEmail || (typeof o.paymentVerifiedBy === 'string' && o.paymentVerifiedBy.includes('@') ? o.paymentVerifiedBy : ''),
          o.handledByName || (typeof o.paymentVerifiedBy === 'string' && !o.paymentVerifiedBy.includes('@') ? o.paymentVerifiedBy : ''),
          o.handledByRole
        );

        if (!primaryKey && matchedKeysForOrder.size > 0) {
          primaryKey = Array.from(matchedKeysForOrder)[matchedKeysForOrder.size - 1];
        }

        if (!primaryKey) {
          primaryKey =
            (o.id ? logActorByOrderId.get(String(o.id).trim()) : undefined) ||
            (o.orderCode ? logActorByOrderId.get(String(o.orderCode).trim()) : undefined) ||
            null;
        }

        // Các đơn đã được duyệt / đang giao / đã giao trước khi hệ thống lưu vết handledBy sẽ được ghi nhận cho Admin
        if (!primaryKey && orderApprovedByStatus && rootAdminKey) {
          primaryKey = rootAdminKey;
        }

        if (primaryKey && staffAggMap.has(primaryKey)) {
          const agg = staffAggMap.get(primaryKey)!;
          if (orderIdStr) {
            agg.handledOrderIds.add(orderIdStr);
            if (orderApprovedByStatus || isApprovalActionText(o.lastAction)) {
              agg.approvedOrderIds.add(orderIdStr);
            }
          }
          if (history.length === 0 && o.lastAction && (!activityLogs || activityLogs.length === 0)) {
            bumpAction(primaryKey, String(o.lastAction));
          } else if (history.length === 0 && !o.lastAction && (!activityLogs || activityLogs.length === 0)) {
            bumpAction(primaryKey, o.paymentVerifiedBy ? 'Xác nhận thanh toán' : `Duyệt đơn (${o.status || 'Đã xử lý'})`);
          }

          if (f.isReturned) agg.returnFee += Number(o.total || 0);
          if (!f.isCancelledOrFailed) {
            agg.gross += f.itemsSubtotal;
            agg.revenue += f.netRevenue;
            agg.cogs += f.cogs;
            agg.profit += f.profit;
            agg.discountValue += f.discountAmount;
            agg.coinValue += f.coinsAmount;
          }
        }
      });

      const totalFilteredOrders = filteredOrders.length;
      const staffItems = Array.from(staffAggMap.values()).sort((a, b) => {
        if (b.approvedOrderIds.size !== a.approvedOrderIds.size) return b.approvedOrderIds.size - a.approvedOrderIds.size;
        if (b.handledOrderIds.size !== a.handledOrderIds.size) return b.handledOrderIds.size - a.handledOrderIds.size;
        if (b.revenue !== a.revenue) return b.revenue - a.revenue;
        return a.name.localeCompare(b.name, 'vi');
      });

      return staffItems.map((item, idx) => {
        const handledCnt = item.handledOrderIds.size;
        const approvedCnt = item.approvedOrderIds.size;
        const approvalEfficiency = totalFilteredOrders > 0
          ? Math.min(100, Math.round((approvedCnt / totalFilteredOrders) * 1000) / 10)
          : (handledCnt > 0 ? Math.min(100, Math.round((approvedCnt / handledCnt) * 1000) / 10) : 0);

        const actionSummary = Object.entries(item.actionCounts)
          .slice(0, 2)
          .map(([act, cnt]) => `${act}: ${cnt}`)
          .join(' • ');

        const subParts = [
          `Mã: ${item.staffCode}`,
          item.roleLabel,
          `Duyệt: ${approvedCnt} đơn`,
          `Hiệu suất duyệt: ${approvalEfficiency}%`
        ];
        if (actionSummary) {
          subParts.push(actionSummary);
        } else if (handledCnt === 0) {
          subParts.push('Chưa duyệt đơn');
        }

        return {
          stt: idx + 1,
          key: item.key,
          displayLabel: item.name,
          subLabel: subParts.join(' • '),
          successValue: item.gross,
          retailValue: item.revenue,
          wholesaleValue: 0,
          returnFee: item.returnFee,
          discountValue: item.discountValue,
          coinValue: item.coinValue,
          netRevenue: item.revenue,
          cogs: item.cogs,
          profit: item.profit,
          ordersCount: approvedCnt
        };
      });
    }

    return [];
  }, [reportMode, filteredOrders, products, categories, staffList, activityLogs, currentUser, startDate, endDate, selectedCategory, selectedBrand, computeOrderFinancials]);

  // Calculate totals and averages for bottom summary rows
  const summaryTotals = useMemo(() => {
    const count = reportRows.length || 1;
    const totals = reportRows.reduce((acc, row) => ({
      successValue: acc.successValue + row.successValue,
      retailValue: acc.retailValue + row.retailValue,
      wholesaleValue: acc.wholesaleValue + row.wholesaleValue,
      returnFee: acc.returnFee + row.returnFee,
      discountValue: acc.discountValue + row.discountValue,
      coinValue: acc.coinValue + row.coinValue,
      netRevenue: acc.netRevenue + row.netRevenue,
      cogs: acc.cogs + row.cogs,
      profit: acc.profit + row.profit
    }), {
      successValue: 0,
      retailValue: 0,
      wholesaleValue: 0,
      returnFee: 0,
      discountValue: 0,
      coinValue: 0,
      netRevenue: 0,
      cogs: 0,
      profit: 0
    });

    const averages = {
      successValue: Math.round(totals.successValue / count),
      retailValue: Math.round(totals.retailValue / count),
      wholesaleValue: Math.round(totals.wholesaleValue / count),
      returnFee: Math.round(totals.returnFee / count),
      discountValue: Math.round(totals.discountValue / count),
      coinValue: Math.round(totals.coinValue / count),
      netRevenue: Math.round(totals.netRevenue / count),
      cogs: Math.round(totals.cogs / count),
      profit: Math.round(totals.profit / count)
    };

    return { totals, averages };
  }, [reportRows]);

  // Max value for bar chart scaling
  const chartMaxVal = useMemo(() => {
    let max = 100000;
    reportRows.forEach(r => {
      if (r.netRevenue > max) max = r.netRevenue;
      if (r.profit > max) max = r.profit;
    });
    const magnitude = Math.pow(10, Math.floor(Math.log10(max)));
    return Math.ceil(max / magnitude) * magnitude;
  }, [reportRows]);

  // Format currency helper
  const fmt = (val: number) => {
    if (val === 0) return '0đ';
    return `${val.toLocaleString('vi-VN')}đ`;
  };

  const fmtTotal = (val: number) => {
    return `${val.toLocaleString('vi-VN')}đ`;
  };

  const handlePrintReport = () => {
    window.print();
  };

  const handleExportCSV = () => {
    const column2Label =
      reportMode === 'product' || reportMode === 'inventory_ratio'
        ? 'Sản phẩm'
        : reportMode === 'category'
        ? 'Danh mục'
        : reportMode === 'customer'
        ? 'Khách hàng'
        : reportMode === 'brand'
        ? 'Thương hiệu'
        : reportMode === 'staff'
        ? 'Nhân viên'
        : 'Thời gian';

    const headers = [
      'STT', column2Label, 'Giá trị đơn', 'Bán lẻ',
      'Phí trả hàng', 'Chiết khấu', 'Tiền tích lũy', 'Doanh thu thực nhận', 'Giá vốn', 'Lợi nhuận'
    ];
    const rows = reportRows.map(r => [
      r.stt,
      `"${r.displayLabel}"`,
      r.successValue,
      r.retailValue,
      r.returnFee,
      r.discountValue,
      r.coinValue,
      r.netRevenue,
      r.cogs,
      r.profit
    ]);
    rows.push([
      'Tổng',
      '""',
      summaryTotals.totals.successValue,
      summaryTotals.totals.retailValue,
      summaryTotals.totals.returnFee,
      summaryTotals.totals.discountValue,
      summaryTotals.totals.coinValue,
      summaryTotals.totals.netRevenue,
      summaryTotals.totals.cogs,
      summaryTotals.totals.profit
    ]);

    const csvContent = "data:text/csv;charset=utf-8,\uFEFF" +
      [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Bao_cao_doanh_thu_Shop_Sinh_Vien_${reportMode}_${startDate || 'tat_ca'}_${endDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const reportCategoryTitles: Record<ReportCategoryMode, string> = {
    date: 'Theo ngày tháng năm',
    product: 'Theo sản phẩm',
    category: 'Theo danh mục sản phẩm',
    customer: 'Theo khách hàng',
    growth: 'Tăng trưởng theo thời gian',
    brand: 'Theo thương hiệu',
    staff: 'Theo nhân viên',
    inventory_ratio: 'Tỉ suất doanh thu/tồn kho'
  };

  const column2Title =
    reportMode === 'product' || reportMode === 'inventory_ratio'
      ? 'Sản phẩm'
      : reportMode === 'category'
      ? 'Danh mục'
      : reportMode === 'customer'
      ? 'Khách hàng'
      : reportMode === 'brand'
      ? 'Thương hiệu'
      : reportMode === 'staff'
      ? 'Nhân viên'
      : 'Thời gian';

  const handleApplyFilter = () => {
    setApplyFilterFeedback(true);
    setTimeout(() => setApplyFilterFeedback(false), 2000);
  };

  return (
    <div className="space-y-6 print:m-0 print:p-0">
      {/* 1. TOP OVERVIEW KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 print:hidden">
        <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider block">Doanh Thu Thực Nhận</span>
            <div className="text-xl font-black text-[#1976d2] mt-1">
              {fmt(overallMetrics.totalNetRevenue)}
            </div>
            <span className="text-[10px] text-gray-400 font-semibold mt-0.5 block">
              {overallMetrics.successOrdersCount} đơn hợp lệ
            </span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#1976d2] flex items-center justify-center font-bold">
            <DollarSign className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider block">Tổng Tiền Hàng (Gross)</span>
            <div className="text-xl font-black text-gray-900 mt-1">
              {fmt(overallMetrics.totalGross)}
            </div>
            <span className="text-[10px] text-orange-600 font-semibold mt-0.5 block">
              Giảm giá &amp; Xu: -{fmt(overallMetrics.totalDiscount + overallMetrics.totalCoins)}
            </span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
            <ShoppingBag className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider block">Tổng Giá Vốn (COGS)</span>
            <div className="text-xl font-black text-slate-700 mt-1">
              {fmt(overallMetrics.totalCogs)}
            </div>
            <span className="text-[10px] text-gray-400 font-semibold mt-0.5 block">
              Theo giá nhập kho sản phẩm
            </span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-700 flex items-center justify-center font-bold">
            <Package className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider block">Lợi Nhuận Gộp</span>
            <div className="text-xl font-black text-emerald-700 mt-1">
              {fmt(overallMetrics.totalProfit)}
            </div>
            <span className="text-[10px] text-emerald-600 font-bold mt-0.5 flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5" />
              Tỷ suất lợi nhuận: {overallMetrics.profitMargin}%
            </span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold">
            <TrendingUp className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* 2. TOP SELECTOR & REPORT TYPE BAR */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-xs print:hidden space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-gray-100">
          {/* Main Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsReportDropdownOpen(!isReportDropdownOpen)}
              className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 hover:border-gray-400 rounded-lg text-xs font-bold text-gray-800 shadow-2xs transition-colors cursor-pointer"
            >
              <BarChart3 className="w-4 h-4 text-primary-dark" />
              <span className="text-[#a04918] font-bold border-b border-[#a04918]">{reportCategoryTitles[reportMode]}</span>
              <ChevronDown className="w-3.5 h-3.5 text-gray-500" />
            </button>

            {isReportDropdownOpen && (
              <div className="absolute left-0 top-full mt-1.5 w-64 bg-white border border-gray-200 rounded-xl shadow-xl z-50 py-1 text-xs animate-fade-in">
                {(Object.keys(reportCategoryTitles) as ReportCategoryMode[]).map(mode => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      setReportMode(mode);
                      setIsReportDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3.5 py-2 hover:bg-gray-50 transition-colors cursor-pointer border-b border-gray-100 last:border-b-0 ${
                      reportMode === mode ? 'font-bold text-[#a04918] bg-orange-50/50' : 'text-gray-700'
                    }`}
                  >
                    {reportCategoryTitles[mode]}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Quick Date Presets */}
          <div className="flex items-center gap-1.5 overflow-x-auto text-xs font-semibold">
            <span className="text-gray-400 font-bold text-[11px] mr-1">Thời gian:</span>
            {[
              { id: 'all', label: 'Tất cả' },
              { id: 'today', label: 'Hôm nay' },
              { id: '7days', label: '7 ngày qua' },
              { id: '30days', label: '30 ngày' },
              { id: 'this_month', label: 'Tháng này' },
              { id: 'this_year', label: 'Năm nay' }
            ].map(p => (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSelectPreset(p.id as any)}
                className={`px-3 py-1 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  datePreset === p.id
                    ? 'bg-slate-900 text-white font-bold'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider hidden sm:inline">Hệ Thống Báo Cáo Doanh Thu</span>
            <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold text-[10px] border border-emerald-200">
              Shop Sinh Viên
            </span>
          </div>
        </div>

        {/* 3. FILTER CONTROLS ROW */}
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          {/* Start Date */}
          <div className="flex items-center gap-1 px-2 py-1 bg-white border border-gray-300 rounded text-xs">
            <span className="text-[11px] text-gray-400 font-bold">Từ:</span>
            <Calendar className="w-3.5 h-3.5 text-gray-400" />
            <input
              type="date"
              value={startDate}
              onChange={e => {
                setStartDate(e.target.value);
                setDatePreset('custom');
              }}
              className="outline-none text-gray-700 font-medium text-xs bg-transparent cursor-pointer"
            />
          </div>

          {/* End Date */}
          <div className="flex items-center gap-1 px-2 py-1 bg-white border border-gray-300 rounded text-xs">
            <span className="text-[11px] text-gray-400 font-bold">Đến:</span>
            <Calendar className="w-3.5 h-3.5 text-gray-400" />
            <input
              type="date"
              value={endDate}
              onChange={e => {
                setEndDate(e.target.value);
                setDatePreset('custom');
              }}
              className="outline-none text-gray-700 font-medium text-xs bg-transparent cursor-pointer"
            />
          </div>

          {/* Status Filter */}
          <select
            value={orderStatusFilter}
            onChange={e => setOrderStatusFilter(e.target.value as any)}
            className="px-2.5 py-1.5 bg-white border border-gray-300 rounded text-xs font-semibold text-gray-700 outline-none hover:border-gray-400 cursor-pointer"
          >
            <option value="valid">Đơn hợp lệ (Trừ hủy/boom)</option>
            <option value="completed_only">Chỉ đơn đã giao thành công</option>
            <option value="all">Tất cả đơn (Kể cả hủy/boom)</option>
          </select>

          {/* Danh mục sản phẩm */}
          <select
            value={selectedCategory}
            onChange={e => setSelectedCategory(e.target.value)}
            className="px-2.5 py-1.5 bg-white border border-gray-300 rounded text-xs font-semibold text-gray-600 outline-none hover:border-gray-400 cursor-pointer"
          >
            <option value="all">- Tất cả danh mục -</option>
            {categories.map((c: any) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>

          {/* Thương hiệu */}
          <select
            value={selectedBrand}
            onChange={e => setSelectedBrand(e.target.value)}
            className="px-2.5 py-1.5 bg-white border border-gray-300 rounded text-xs font-semibold text-gray-600 outline-none hover:border-gray-400 cursor-pointer"
          >
            <option value="all">- Thương hiệu -</option>
            {brandsList.map(b => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>

          {/* Filter Button */}
          <button
            type="button"
            onClick={handleApplyFilter}
            className="px-4 py-1.5 bg-[#43a047] hover:bg-[#388e3c] text-white font-bold text-xs rounded transition-colors shadow-2xs cursor-pointer flex items-center gap-1"
          >
            <Filter className="w-3.5 h-3.5" />
            <span>{applyFilterFeedback ? 'Đã lọc!' : 'Lọc'}</span>
          </button>

          {/* Reset button */}
          <button
            type="button"
            onClick={() => {
              handleSelectPreset('all');
              setSelectedCategory('all');
              setSelectedBrand('all');
              setOrderStatusFilter('valid');
            }}
            className="p-1.5 text-gray-400 hover:text-gray-700 rounded cursor-pointer"
            title="Đặt lại bộ lọc"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Empty State when no real orders exist in current range */}
      {filteredOrders.length === 0 && reportMode !== 'staff' && (
        <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center space-y-3 print:hidden">
          <AlertCircle className="w-10 h-10 text-amber-500 mx-auto" />
          <h3 className="text-sm font-bold text-gray-800">
            {effectiveOrders.length === 0
              ? 'Chưa có đơn hàng thực tế nào trong hệ thống'
              : 'Không tìm thấy đơn hàng trong khoảng thời gian đã chọn'}
          </h3>
          <p className="text-xs text-gray-500 max-w-md mx-auto">
            {effectiveOrders.length === 0
              ? 'Báo cáo chỉ thống kê các đơn hàng thực tế do khách hàng đặt mua (không dùng dữ liệu giả lập).'
              : 'Hãy thử bấm "Tất cả" để xem toàn bộ lịch sử đơn hàng, hoặc điều chỉnh bộ lọc ngày.'}
          </p>
          {effectiveOrders.length > 0 && (
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  handleSelectPreset('all');
                  setSelectedCategory('all');
                  setSelectedBrand('all');
                }}
                className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-black transition-colors cursor-pointer"
              >
                Xem toàn bộ thời gian
              </button>
            </div>
          )}
        </div>
      )}

      {/* 4. REPORT TITLE */}
      <div className="text-center py-1">
        <h2 className="text-xl sm:text-2xl font-bold text-[#b71c1c] tracking-tight">
          Báo cáo doanh thu {reportCategoryTitles[reportMode].toLowerCase()}
        </h2>
        <p className="text-xs text-gray-500 font-medium mt-0.5">
          Thời gian báo cáo: {startDate ? formatYmdToDisplay(startDate) : 'Từ trước đến nay'} - {formatYmdToDisplay(endDate || todayStr)} (Tổng {filteredOrders.length} đơn hàng)
        </p>
      </div>

      {/* 5. DUAL BAR CHART */}
      {reportRows.length > 0 && (
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-gray-200 shadow-xs space-y-4 print:border-none print:shadow-none">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-gray-900">Biểu đồ Doanh thu &amp; Lợi nhuận</span>
              <span className="text-[11px] text-gray-400 font-medium">({reportRows.length} mục thống kê)</span>
            </div>
            <div className="flex flex-wrap items-center gap-4 sm:gap-6 text-xs font-medium text-gray-600">
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 bg-[#1976d2] rounded-xs inline-block" />
                <span>Doanh thu thực nhận</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 bg-[#f4511e] rounded-xs inline-block" />
                <span>Lợi nhuận gộp</span>
              </div>
            </div>
          </div>

          <div className="pt-4 pb-2">
            <div className="overflow-x-auto pb-2">
              <div className="min-w-full w-max space-y-0">
                {/* 1. Bar Plot Area */}
                <div className="h-60 sm:h-72 w-full flex items-end gap-3 sm:gap-4 border-b-2 border-gray-400 relative pl-14 pr-4">
                  {/* Horizontal guide lines */}
                  {[0, 0.25, 0.5, 0.75, 1].map((pct, i) => {
                    const val = Math.round(chartMaxVal * pct);
                    return (
                      <div
                        key={i}
                        className="absolute left-0 right-0 flex items-center border-t border-gray-100 pointer-events-none"
                        style={{ bottom: `${pct * 100}%` }}
                      >
                        <span className="text-[10px] text-gray-400 font-mono w-12 text-right pr-2 select-none">
                          {val > 0 ? (val >= 1000000 ? `${(val / 1000000).toFixed(val % 1000000 === 0 ? 0 : 1)}M` : `${Math.round(val / 1000)}k`) : '0'}
                        </span>
                      </div>
                    );
                  })}

                  {/* Dual Bars */}
                  {reportRows.map((r, i) => {
                    const revHeight = chartMaxVal > 0 && r.netRevenue > 0 ? Math.min(100, Math.max(4, (r.netRevenue / chartMaxVal) * 100)) : 2;
                    const profitHeight = chartMaxVal > 0 && r.profit > 0 ? Math.min(100, Math.max(4, (r.profit / chartMaxVal) * 100)) : 2;

                    return (
                      <div
                        key={`${r.key || 'bar'}-${r.stt ?? i}`}
                        className="flex-1 min-w-[104px] sm:min-w-[120px] max-w-[180px] h-full flex items-end justify-center z-10 group relative"
                      >
                        {/* Tooltip on hover */}
                        <div className="opacity-0 group-hover:opacity-100 transition-opacity absolute bottom-full mb-2 bg-gray-900 text-white text-[10px] rounded-lg p-2.5 pointer-events-none z-30 whitespace-nowrap shadow-xl">
                          <p className="font-bold border-b border-gray-700 pb-1 mb-1">{r.displayLabel}</p>
                          {r.subLabel && <p className="text-gray-300 text-[9px] mb-1">{r.subLabel}</p>}
                          <p className="text-blue-300 font-bold">Doanh thu: {fmt(r.netRevenue)}</p>
                          <p className="text-orange-300 font-bold">Lợi nhuận: {fmt(r.profit)}</p>
                          <p className="text-gray-400">Giá vốn: {fmt(r.cogs)}</p>
                        </div>

                        <div className="w-full h-full flex items-end justify-center gap-1.5">
                          <div
                            className="w-5 sm:w-6 bg-[#1976d2] rounded-t hover:brightness-110 shadow-xs transition-all duration-300 cursor-pointer"
                            style={{ height: `${revHeight}%` }}
                            title={`${r.displayLabel} - Doanh thu: ${fmt(r.netRevenue)}`}
                          />
                          <div
                            className="w-5 sm:w-6 bg-[#f4511e] rounded-t hover:brightness-110 shadow-xs transition-all duration-300 cursor-pointer"
                            style={{ height: `${profitHeight}%` }}
                            title={`${r.displayLabel} - Lợi nhuận: ${fmt(r.profit)}`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* 2. X Axis Labels Area - Clear, multi-line readable labels matching bar column width */}
                <div className="w-full flex items-start gap-3 sm:gap-4 relative pl-14 pr-4 pt-2.5 pb-1">
                  {reportRows.map((r, i) => (
                    <div
                      key={`${r.key || 'lbl'}-${r.stt ?? i}`}
                      className="flex-1 min-w-[104px] sm:min-w-[120px] max-w-[180px] flex flex-col items-center text-center px-1"
                    >
                      <span
                        className="text-[11px] font-bold text-gray-800 leading-snug break-words whitespace-normal"
                        title={r.displayLabel}
                      >
                        {r.displayLabel}
                      </span>
                      {r.subLabel && (
                        <span
                          className="text-[10px] font-medium text-gray-400 leading-tight mt-0.5 line-clamp-1"
                          title={r.subLabel}
                        >
                          {r.subLabel}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 6. ACTION TOOLBAR ABOVE TABLE */}
      <div className="flex items-center justify-between gap-3 pt-2 print:hidden">
        <div className="flex items-center gap-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsActionsDropdownOpen(!isActionsDropdownOpen)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-300 hover:border-gray-400 rounded text-xs font-semibold text-gray-700 shadow-2xs transition-colors cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-gray-500" />
              <span>Hành động</span>
              <ChevronDown className="w-3 h-3 text-gray-400" />
            </button>

            {isActionsDropdownOpen && (
              <div className="absolute left-0 top-full mt-1 w-48 bg-white border border-gray-200 rounded-lg shadow-xl z-50 py-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    handleExportCSV();
                    setIsActionsDropdownOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-gray-50 text-gray-700 flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-primary-dark" />
                  <span>Xuất file Excel / CSV</span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handlePrintReport}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-300 hover:border-gray-400 rounded text-xs font-semibold text-gray-700 shadow-2xs transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-gray-500" />
            <span>In báo cáo</span>
          </button>
        </div>

        <div className="text-xs text-gray-500 font-medium">
          Hiển thị <strong>{reportRows.length}</strong> dòng dữ liệu
        </div>
      </div>

      {/* 7. DETAILED DATA TABLE */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto shadow-2xs print:border-none print:shadow-none">
        <table className="w-full text-left border-collapse min-w-[950px] text-xs">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200 text-gray-700 font-bold text-[11px]">
              <th className="py-2.5 px-3 w-12 text-center border-r border-gray-200">STT</th>
              <th className="py-2.5 px-3 min-w-[200px] text-left border-r border-gray-200">
                {column2Title}
              </th>
              <th className="py-2.5 px-3 text-right border-r border-gray-200">Tổng tiền hàng</th>
              <th className="py-2.5 px-3 text-right border-r border-gray-200">Bán lẻ</th>
              <th className="py-2.5 px-3 text-right border-r border-gray-200">Phí trả hàng</th>
              <th className="py-2.5 px-3 text-right border-r border-gray-200">Chiết khấu</th>
              <th className="py-2.5 px-3 text-right border-r border-gray-200">Tiền tích lũy</th>
              <th className="py-2.5 px-3 text-right font-black text-gray-900 border-r border-gray-200 bg-gray-100/60">Doanh thu</th>
              <th className="py-2.5 px-3 text-right border-r border-gray-200">Giá vốn</th>
              <th className="py-2.5 px-3 text-right font-black text-gray-900">Lợi nhuận</th>
            </tr>
            <tr className="bg-gray-50/80 border-b border-gray-200 text-gray-500 font-bold text-[10px]">
              <th className="py-1 px-3 text-center border-r border-gray-200">[1]</th>
              <th className="py-1 px-3 text-left border-r border-gray-200">[2]</th>
              <th className="py-1 px-3 text-right border-r border-gray-200">[3]</th>
              <th className="py-1 px-3 text-right border-r border-gray-200">[5]</th>
              <th className="py-1 px-3 text-right border-r border-gray-200">[9]</th>
              <th className="py-1 px-3 text-right border-r border-gray-200">[11]</th>
              <th className="py-1 px-3 text-right border-r border-gray-200">[12]</th>
              <th className="py-1 px-3 text-right border-r border-gray-200 bg-gray-100/60">[13] Thực nhận</th>
              <th className="py-1 px-3 text-right border-r border-gray-200">[15] COGS</th>
              <th className="py-1 px-3 text-right">[16 = 13-15]</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 text-gray-800 font-medium">
            {reportRows.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-8 text-center text-gray-400">
                  Chưa có số liệu phát sinh cho tiêu chí lọc này
                </td>
              </tr>
            ) : (
              reportRows.map(row => (
                <tr key={`${row.key || 'tr'}-${row.stt}`} className="hover:bg-gray-50/80 transition-colors">
                  <td className="py-2.5 px-3 text-center border-r border-gray-100 text-gray-500">{row.stt}</td>
                  <td className="py-2.5 px-3 border-r border-gray-100 font-medium text-gray-900">
                    <div className="font-semibold">{row.displayLabel}</div>
                    {row.subLabel && <div className="text-[10px] text-gray-500 mt-0.5">{row.subLabel}</div>}
                  </td>
                  <td className="py-2.5 px-3 text-right border-r border-gray-100 text-[#1976d2] font-semibold">{fmt(row.successValue)}</td>
                  <td className="py-2.5 px-3 text-right border-r border-gray-100">{fmt(row.retailValue)}</td>
                  <td className="py-2.5 px-3 text-right border-r border-gray-100 text-red-500">{fmt(row.returnFee)}</td>
                  <td className="py-2.5 px-3 text-right border-r border-gray-100 text-orange-600">{fmt(row.discountValue)}</td>
                  <td className="py-2.5 px-3 text-right border-r border-gray-100">{fmt(row.coinValue)}</td>
                  <td className="py-2.5 px-3 text-right border-r border-gray-100 font-bold text-gray-900 bg-gray-50/50">{fmt(row.netRevenue)}</td>
                  <td className="py-2.5 px-3 text-right border-r border-gray-100 text-gray-600">{fmt(row.cogs)}</td>
                  <td className="py-2.5 px-3 text-right font-bold text-emerald-700">{fmt(row.profit)}</td>
                </tr>
              ))
            )}

            <tr className="bg-gray-50 border-t-2 border-gray-300 font-bold text-gray-900">
              <td colSpan={2} className="py-3 px-3 text-center border-r border-gray-200 uppercase tracking-wider text-xs">
                Tổng cộng
              </td>
              <td className="py-3 px-3 text-right border-r border-gray-200 text-[#1976d2]">{fmtTotal(summaryTotals.totals.successValue)}</td>
              <td className="py-3 px-3 text-right border-r border-gray-200">{fmtTotal(summaryTotals.totals.retailValue)}</td>
              <td className="py-3 px-3 text-right border-r border-gray-200 text-red-600">{fmtTotal(summaryTotals.totals.returnFee)}</td>
              <td className="py-3 px-3 text-right border-r border-gray-200 text-orange-600">{fmtTotal(summaryTotals.totals.discountValue)}</td>
              <td className="py-3 px-3 text-right border-r border-gray-200">{fmtTotal(summaryTotals.totals.coinValue)}</td>
              <td className="py-3 px-3 text-right border-r border-gray-200 text-gray-900 font-black bg-gray-100/60">{fmtTotal(summaryTotals.totals.netRevenue)}</td>
              <td className="py-3 px-3 text-right border-r border-gray-200">{fmtTotal(summaryTotals.totals.cogs)}</td>
              <td className="py-3 px-3 text-right text-emerald-700 font-black">{fmtTotal(summaryTotals.totals.profit)}</td>
            </tr>

            <tr className="bg-gray-50 border-t border-gray-200 font-bold text-gray-800">
              <td colSpan={2} className="py-2.5 px-3 text-center border-r border-gray-200 text-xs">
                Trung bình / dòng
              </td>
              <td className="py-2.5 px-3 text-right border-r border-gray-200 text-[#1976d2]">{fmtTotal(summaryTotals.averages.successValue)}</td>
              <td className="py-2.5 px-3 text-right border-r border-gray-200">{fmtTotal(summaryTotals.averages.retailValue)}</td>
              <td className="py-2.5 px-3 text-right border-r border-gray-200 text-red-600">{fmtTotal(summaryTotals.averages.returnFee)}</td>
              <td className="py-2.5 px-3 text-right border-r border-gray-200 text-orange-600">{fmtTotal(summaryTotals.averages.discountValue)}</td>
              <td className="py-2.5 px-3 text-right border-r border-gray-200">{fmtTotal(summaryTotals.averages.coinValue)}</td>
              <td className="py-2.5 px-3 text-right border-r border-gray-200 text-gray-900 font-black bg-gray-100/60">{fmtTotal(summaryTotals.averages.netRevenue)}</td>
              <td className="py-2.5 px-3 text-right border-r border-gray-200">{fmtTotal(summaryTotals.averages.cogs)}</td>
              <td className="py-2.5 px-3 text-right text-emerald-700 font-black">{fmtTotal(summaryTotals.averages.profit)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* 8. FOOTER NOTE */}
      <div className="flex items-start gap-2.5 p-4 bg-amber-50/60 rounded-xl border border-amber-200/80 text-xs text-amber-900 print:hidden">
        <HelpCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-bold">Cách tính số liệu tài chính &amp; đối soát Shop Sinh Viên:</p>
          <p className="text-[11px] text-amber-800 leading-relaxed">
            • <strong>[3] Tổng tiền hàng (Gross)</strong> = Tổng giá trị nguyên giá của sản phẩm bán ra trước khi trừ chiết khấu.
            <br />
            • <strong>[13] Doanh thu thực nhận</strong> = Số tiền khách hàng thực tế thanh toán sau khi trừ Voucher [11] và Xu tích lũy [12].
            <br />
            • <strong>[15] Giá vốn hàng bán (COGS)</strong> = Tổng chi phí nhập hàng thực tế của từng sản phẩm hoặc phân loại tương ứng.
            <br />
            • <strong>[16] Lợi nhuận gộp</strong> = [13] Doanh thu thực nhận - [15] Giá vốn hàng bán.
            <br />
            • Báo cáo sử dụng 100% đơn hàng thực tế và tự động loại trừ các đơn hủy, giao không thành công hoặc đơn thử nghiệm.
          </p>
        </div>
      </div>
    </div>
  );
};
