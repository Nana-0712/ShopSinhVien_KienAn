import React, { useState, useEffect, useMemo } from 'react';
import { 
  Zap, Clock, Calendar, Plus, Trash2, Edit3, Check, X, 
  Sparkles, ToggleLeft, ToggleRight, AlertCircle, ShoppingBag, 
  Search, CheckCircle2, ChevronRight, Sliders, ArrowRight,
  Repeat, Shuffle, Package, Filter
} from 'lucide-react';
import { Product } from '../../constants';
import { isPlainObject, safeGetJsonArray, safeSetItem } from '../../utils/storage';
import { resolveFlashSaleModes } from '../../utils/flashSaleMode';

const pad2 = (n: number) => String(n).padStart(2, '0');

const toLocalDateTimeInputValue = (dateInput?: Date | string | number): string => {
  const d = dateInput ? new Date(dateInput) : new Date();
  if (Number.isNaN(d.getTime())) {
    const now = new Date();
    return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}T${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
  }
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
};

const getLocalDateKey = (d: Date = new Date()): string =>
  `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

export interface DailySlot {
  id: string;
  name: string;
  startTime: string; // "00:00"
  endTime: string;   // "02:00"
  enabled: boolean;
  repeatDaily?: boolean; // Công tắc lặp lại hàng ngày
  productIds?: string[]; // Danh sách sản phẩm của riêng khung giờ định kỳ
  discountPercent?: number;
  lastShuffleDate?: string; // YYYY-MM-DD
}

export interface FlashSaleEvent {
  id: string;
  name: string; // Tên chương trình do Admin tự đặt
  description?: string;
  startTime: string; // ISO string or datetime-local
  endTime: string;   // ISO string or datetime-local
  active: boolean;
  products: {
    productId: string;
    productName: string;
    productImage?: string;
    originalPrice: number;
    flashPrice: number;
    quantity: number;
    sold?: number;
    sku?: string;
    category?: string;
  }[];
  createdAt: string;
}

interface ShopeeFlashSaleManagerProps {
  products: Product[];
  categories?: any[];
  flashSales: any[];
  flashSaleConfig: any;
  onSaveConfig: (config: any, options?: { silent?: boolean }) => Promise<void> | void;
  onAddFlashSale: (data: any) => Promise<void> | void;
  onUpdateFlashSale: (id: string, data: any) => Promise<void> | void;
  onDeleteFlashSale: (id: string, productId: string) => Promise<void> | void;
  onSyncDefaults?: () => Promise<void> | void;
  showAlert: (msg: string, type: 'success' | 'error' | 'warning' | 'info') => void;
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
}

const DEFAULT_DAILY_SLOTS: DailySlot[] = [
  { id: 'slot-1', name: 'Đêm muộn săn deal', startTime: '00:00', endTime: '02:00', enabled: true, repeatDaily: true, productIds: [], discountPercent: 30 },
  { id: 'slot-2', name: 'Khung giờ vàng ngày mới', startTime: '09:00', endTime: '12:00', enabled: true, repeatDaily: true, productIds: [], discountPercent: 25 },
  { id: 'slot-3', name: 'Nghỉ trưa chớp nhoáng', startTime: '12:00', endTime: '15:00', enabled: true, repeatDaily: true, productIds: [], discountPercent: 35 },
  { id: 'slot-4', name: 'Giờ vàng tan trường', startTime: '18:00', endTime: '21:00', enabled: true, repeatDaily: true, productIds: [], discountPercent: 40 },
  { id: 'slot-5', name: 'Sale xả kho trước đêm', startTime: '21:00', endTime: '23:59', enabled: true, repeatDaily: true, productIds: [], discountPercent: 30 },
];

export const ShopeeFlashSaleManager: React.FC<ShopeeFlashSaleManagerProps> = ({
  products,
  categories = [],
  flashSales,
  flashSaleConfig,
  onSaveConfig,
  onAddFlashSale,
  onUpdateFlashSale,
  onDeleteFlashSale,
  onSyncDefaults,
  showAlert,
  canCreate = true,
  canEdit = true,
  canDelete = true
}) => {
  const initialModes = resolveFlashSaleModes(flashSaleConfig);

  // Main Tab: 'periodic' (Flash Sale Đặt định kỳ) vs 'events' (Flash Sale Theo Sự kiện)
  const [activeTab, setActiveTab] = useState<'periodic' | 'events'>(() =>
    !initialModes.isAllModesEnabled && !initialModes.periodicEnabled && initialModes.eventsEnabled
      ? 'events'
      : 'periodic'
  );

  // Friendly name map for categories
  const categoryNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    (categories || []).forEach((c: any) => {
      if (c.id && c.id !== 'cat-1776615525691' && c.name) map[c.id] = c.name;
    });
    return map;
  }, [categories]);

  // Chỉ lấy những danh mục hợp lệ thực sự có sản phẩm hiện có trong shop (loại bỏ danh mục thừa / đã xóa)
  const allCategories = useMemo(() => {
    const counts: Record<string, number> = {};
    const hasCategoryCatalog = Object.keys(categoryNameMap).length > 0;
    products.forEach(p => {
      const cat = p.category?.trim();
      if (!cat || cat === 'cat-1776615525691') return;
      if (hasCategoryCatalog && !categoryNameMap[cat]) return;
      counts[cat] = (counts[cat] || 0) + 1;
    });
    return Object.keys(counts).filter(cat => counts[cat] > 0);
  }, [products, categoryNameMap]);

  // ==========================================
  // 1. FLASH SALE ĐẶT ĐỊNH KỲ (DAILY SLOTS)
  // ==========================================
  const [dailySlots, setDailySlots] = useState<DailySlot[]>(() => {
    if (Array.isArray(flashSaleConfig?.dailySlots)) {
      return flashSaleConfig.dailySlots.filter(isPlainObject) as DailySlot[];
    }
    const parsed = safeGetJsonArray<any>('shop_flashsale_daily_slots', [], isPlainObject);
    if (parsed.length > 0) {
      return parsed.map((s: any) => ({
        ...s,
        repeatDaily: s.repeatDaily !== undefined ? s.repeatDaily : true,
        productIds: (Array.isArray(s.productIds) ? s.productIds : []).filter((pid: any) => products.some(p => String(p.id) === String(pid)))
      }));
    }
    return DEFAULT_DAILY_SLOTS;
  });

  // Nút xanh "Flash Toàn Shop": Bật = Mở tất cả (bật được cùng lúc cả 2 hình thức); Tắt = Chỉ được chọn 1 hình thức
  const [isMasterEnabled, setIsMasterEnabled] = useState<boolean>(() => initialModes.isAllModesEnabled);
  const [periodicEnabled, setPeriodicEnabled] = useState<boolean>(() => initialModes.periodicEnabled);
  const [eventsEnabled, setEventsEnabled] = useState<boolean>(() => initialModes.eventsEnabled);

  // ==========================================
  // 2. FLASH SALE THEO SỰ KIỆN (EVENT-BASED)
  // ==========================================
  const [events, setEvents] = useState<FlashSaleEvent[]>(() => {
    if (Array.isArray(flashSaleConfig?.events)) {
      return flashSaleConfig.events.filter(isPlainObject) as FlashSaleEvent[];
    }
    const parsed = safeGetJsonArray<FlashSaleEvent>('shop_flashsale_events', [], (item): item is FlashSaleEvent => isPlainObject(item) && typeof item.id === 'string');
    if (parsed.length > 0) {
      return parsed.map(ev => ({
        ...ev,
        products: Array.isArray(ev.products) ? ev.products : []
      }));
    }
    return [];
  });
  const [deleteConfirmEventId, setDeleteConfirmEventId] = useState<string | null>(null);

  const persistModeStorage = (
    nextMaster: boolean,
    nextPeriodic: boolean,
    nextEvents: boolean,
    preferredMode: 'periodic' | 'events' | 'both' | 'none'
  ) => {
    try {
      safeSetItem('shop_flashsale_master_enabled', String(nextMaster));
      safeSetItem('shop_flashsale_periodic_enabled', String(nextPeriodic));
      safeSetItem('shop_flashsale_events_enabled', String(nextEvents));
      safeSetItem('shop_flashsale_active_mode', preferredMode);
      window.dispatchEvent(new CustomEvent('shop_flashsale_updated'));
    } catch {
      /* ignore */
    }
  };

  const buildModePayload = (
    nextMaster: boolean,
    nextPeriodic: boolean,
    nextEvents: boolean,
    preferredMode?: 'periodic' | 'events' | 'both' | 'none'
  ) => {
    const activeMode: 'periodic' | 'events' | 'both' | 'none' =
      preferredMode ||
      (nextPeriodic && nextEvents
        ? 'both'
        : nextPeriodic
          ? 'periodic'
          : nextEvents
            ? 'events'
            : 'none');
    return {
      isMasterEnabled: nextMaster,
      periodicEnabled: nextPeriodic,
      eventsEnabled: nextEvents,
      activeMode,
      isActive: nextPeriodic || nextEvents
    };
  };

  const saveEvents = (newEvents: FlashSaleEvent[]) => {
    setEvents(newEvents);
    try {
      safeSetItem('shop_flashsale_events', JSON.stringify(newEvents));
      window.dispatchEvent(new CustomEvent('shop_flashsale_updated'));
    } catch {
      /* ignore */
    }
    if (onSaveConfig) {
      try {
        onSaveConfig(
          {
            ...(flashSaleConfig || {}),
            dailySlots: dailySlots,
            events: newEvents,
            ...buildModePayload(isMasterEnabled, periodicEnabled, eventsEnabled)
          },
          { silent: true }
        );
      } catch (e) {
        console.warn("Lỗi sync events:", e);
      }
    }
  };

  const saveDailySlots = (newSlots: DailySlot[]) => {
    setDailySlots(newSlots);
    try {
      safeSetItem('shop_flashsale_daily_slots', JSON.stringify(newSlots));
      window.dispatchEvent(new CustomEvent('shop_flashsale_updated'));
    } catch {
      /* ignore */
    }
    if (onSaveConfig) {
      try {
        onSaveConfig(
          {
            ...(flashSaleConfig || {}),
            dailySlots: newSlots,
            events: events,
            ...buildModePayload(isMasterEnabled, periodicEnabled, eventsEnabled)
          },
          { silent: true }
        );
      } catch (e) {
        console.warn("Lỗi sync dailySlots:", e);
      }
    }
  };

  // Đồng bộ hóa khi flashSaleConfig từ Firestore có cập nhật mới
  useEffect(() => {
    if (flashSaleConfig?.dailySlots && Array.isArray(flashSaleConfig.dailySlots)) {
      setDailySlots(flashSaleConfig.dailySlots);
    }
    if (flashSaleConfig?.events && Array.isArray(flashSaleConfig.events)) {
      setEvents(flashSaleConfig.events);
    }
    const synced = resolveFlashSaleModes({
      isMasterEnabled: flashSaleConfig?.isMasterEnabled,
      periodicEnabled: flashSaleConfig?.periodicEnabled,
      eventsEnabled: flashSaleConfig?.eventsEnabled,
      activeMode: flashSaleConfig?.activeMode
    });
    setIsMasterEnabled(synced.isAllModesEnabled);
    setPeriodicEnabled(synced.periodicEnabled);
    setEventsEnabled(synced.eventsEnabled);
  }, [
    flashSaleConfig?.dailySlots,
    flashSaleConfig?.events,
    flashSaleConfig?.isMasterEnabled,
    flashSaleConfig?.periodicEnabled,
    flashSaleConfig?.eventsEnabled,
    flashSaleConfig?.activeMode
  ]);

  const handleToggleMasterEnabled = async () => {
    if (!canEdit) return;
    const nextMaster = !isMasterEnabled;
    let nextPeriodic: boolean;
    let nextEvents: boolean;
    let nextActiveMode: 'periodic' | 'events' | 'both' | 'none';

    if (nextMaster) {
      // Bật Flash Toàn Shop = Mở tất cả -> bật cùng lúc cả 2 hình thức
      nextPeriodic = true;
      nextEvents = true;
      nextActiveMode = 'both';
    } else {
      // Tắt Flash Toàn Shop -> chỉ được chọn 1 hình thức (giữ hình thức đang chọn/xem)
      const keepEvents = activeTab === 'events' || (!periodicEnabled && eventsEnabled);
      nextPeriodic = !keepEvents;
      nextEvents = keepEvents;
      nextActiveMode = keepEvents ? 'events' : 'periodic';
      setActiveTab(keepEvents ? 'events' : 'periodic');
    }

    setIsMasterEnabled(nextMaster);
    setPeriodicEnabled(nextPeriodic);
    setEventsEnabled(nextEvents);
    persistModeStorage(nextMaster, nextPeriodic, nextEvents, nextActiveMode);

    if (onSaveConfig) {
      try {
        await onSaveConfig(
          {
            ...(flashSaleConfig || {}),
            dailySlots,
            events,
            ...buildModePayload(nextMaster, nextPeriodic, nextEvents, nextActiveMode)
          },
          { silent: true }
        );
      } catch (err) {
        console.error("Lỗi cập nhật flashSaleConfig:", err);
      }
    }
  };

  const handleSelectModeCard = async (mode: 'periodic' | 'events') => {
    setActiveTab(mode);
    // Khi Flash Toàn Shop KHÔNG bật, nhấn chọn thẻ nào sẽ kích hoạt duy nhất hình thức đó
    if (!isMasterEnabled && canEdit) {
      const nextPeriodic = mode === 'periodic';
      const nextEvents = mode === 'events';
      const changed = periodicEnabled !== nextPeriodic || eventsEnabled !== nextEvents;
      if (changed) {
        setPeriodicEnabled(nextPeriodic);
        setEventsEnabled(nextEvents);
        persistModeStorage(false, nextPeriodic, nextEvents, mode);
        if (onSaveConfig) {
          try {
            await onSaveConfig(
              {
                ...(flashSaleConfig || {}),
                dailySlots,
                events,
                ...buildModePayload(false, nextPeriodic, nextEvents, mode)
              },
              { silent: true }
            );
          } catch (err) {
            console.error("Lỗi chuyển hình thức Flash Sale:", err);
          }
        }
      }
    }
  };

  const handleToggleSingleForm = async (mode: 'periodic' | 'events', e: React.MouseEvent) => {
    e.stopPropagation();
    if (!canEdit) return;

    let nextPeriodic = periodicEnabled;
    let nextEvents = eventsEnabled;

    if (isMasterEnabled) {
      // Mở tất cả đang BẬT: cho phép bật/tắt độc lập từng hình thức, có thể bật cùng lúc cả 2
      if (mode === 'periodic') {
        nextPeriodic = !periodicEnabled;
      } else {
        nextEvents = !eventsEnabled;
      }
    } else {
      // Mở tất cả đang TẮT: chỉ được chọn 1 hình thức
      if (mode === 'periodic') {
        if (periodicEnabled) {
          nextPeriodic = false;
          nextEvents = false;
        } else {
          nextPeriodic = true;
          nextEvents = false;
          setActiveTab('periodic');
        }
      } else {
        if (eventsEnabled) {
          nextPeriodic = false;
          nextEvents = false;
        } else {
          nextPeriodic = false;
          nextEvents = true;
          setActiveTab('events');
        }
      }
    }

    const nextMode: 'periodic' | 'events' | 'both' | 'none' =
      nextPeriodic && nextEvents
        ? 'both'
        : nextPeriodic
          ? 'periodic'
          : nextEvents
            ? 'events'
            : 'none';

    setPeriodicEnabled(nextPeriodic);
    setEventsEnabled(nextEvents);
    persistModeStorage(isMasterEnabled, nextPeriodic, nextEvents, nextMode);

    if (onSaveConfig) {
      try {
        await onSaveConfig(
          {
            ...(flashSaleConfig || {}),
            dailySlots,
            events,
            ...buildModePayload(isMasterEnabled, nextPeriodic, nextEvents, nextMode)
          },
          { silent: true }
        );
      } catch (err) {
        console.error("Lỗi bật/tắt hình thức Flash Sale:", err);
      }
    }
  };

  // Requirement 12: Tự động đảo vị trí sản phẩm khi lặp lại sang ngày hôm sau
  // Giữ nguyên danh sách sản phẩm đã cài đặt nhưng tự động xáo trộn/đảo ngẫu nhiên vị trí hiển thị
  useEffect(() => {
    if (!canEdit) return;
    const todayStr = getLocalDateKey();
    let hasShuffled = false;

    const updatedSlots = dailySlots.map(slot => {
      // Nếu bật lặp lại hàng ngày và ngày hôm nay chưa được đảo vị trí
      if (slot.repeatDaily !== false && slot.lastShuffleDate !== todayStr && slot.productIds && slot.productIds.length > 1) {
        // Shuffle random giữ nguyên các sản phẩm
        const shuffled = [...slot.productIds].sort(() => Math.random() - 0.5);
        hasShuffled = true;
        return {
          ...slot,
          productIds: shuffled,
          lastShuffleDate: todayStr
        };
      }
      return slot;
    });

    if (hasShuffled) {
      setDailySlots(updatedSlots);
      safeSetItem('shop_flashsale_daily_slots', JSON.stringify(updatedSlots));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleToggleSlot = (slotId: string) => {
    if (!canEdit) return;
    const updated = dailySlots.map(s => s.id === slotId ? { ...s, enabled: !s.enabled } : s);
    saveDailySlots(updated);
    showAlert("Đã cập nhật trạng thái khung giờ định kỳ!", "success");
  };

  // Requirement 12: Cấu hình lặp lại: Thêm công tắc/tùy chọn 'Lặp lại hàng ngày' (Bật/Tắt) cho từng khung giờ sale
  const handleToggleSlotRepeat = (slotId: string) => {
    if (!canEdit) return;
    const updated = dailySlots.map(s => {
      if (s.id === slotId) {
        const nextVal = s.repeatDaily === undefined ? false : !s.repeatDaily;
        return { ...s, repeatDaily: nextVal };
      }
      return s;
    });
    saveDailySlots(updated);
    showAlert("Đã cập nhật cấu hình lặp lại hàng ngày cho khung giờ!", "success");
  };

  // Manual shuffle trigger for a slot
  const handleShuffleSlotProducts = (slotId: string) => {
    if (!canEdit) return;
    const targetSlot = dailySlots.find(s => s.id === slotId);
    if (!targetSlot || !targetSlot.productIds || targetSlot.productIds.length <= 1) {
      showAlert("Khung giờ cần có ít nhất 2 sản phẩm để đảo vị trí!", "info");
      return;
    }
    const shuffled = [...targetSlot.productIds].sort(() => Math.random() - 0.5);
    const updated = dailySlots.map(s => s.id === slotId ? { ...s, productIds: shuffled, lastShuffleDate: getLocalDateKey() } : s);
    saveDailySlots(updated);
    showAlert("Đã tự động xáo trộn và đảo vị trí các sản phẩm trong khung giờ thành công! 🔀", "success");
  };

  // Check current active slot based on local time
  const currentSlotStatus = useMemo(() => {
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    return dailySlots.map(slot => {
      const [startH, startM] = slot.startTime.split(':').map(Number);
      const [endH, endM] = slot.endTime.split(':').map(Number);
      const startTotal = startH * 60 + startM;
      const endTotal = endH * 60 + endM;

      let isNow = false;
      let isPassed = false;
      let isUpcoming = false;

      if (currentMinutes >= startTotal && currentMinutes < endTotal) {
        isNow = true;
      } else if (currentMinutes >= endTotal) {
        isPassed = true;
      } else {
        isUpcoming = true;
      }

      return {
        ...slot,
        isNow,
        isPassed,
        isUpcoming
      };
    });
  }, [dailySlots]);

  // Modal to edit/add a daily slot
  const [editingSlot, setEditingSlot] = useState<DailySlot | null>(null);
  const [slotForm, setSlotForm] = useState<Partial<DailySlot>>({});

  const handleOpenEditSlot = (slot: DailySlot) => {
    if (!canEdit) return;
    setEditingSlot(slot);
    setSlotForm({ ...slot });
  };

  const handleSaveSlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingSlot ? !canEdit : !canCreate) return;
    if (!slotForm.name || !slotForm.startTime || !slotForm.endTime) {
      showAlert("Vui lòng điền đầy đủ tên và khung giờ!", "error");
      return;
    }

    if (editingSlot) {
      const updated = dailySlots.map(s => s.id === editingSlot.id ? { 
        ...s, 
        ...slotForm,
        repeatDaily: slotForm.repeatDaily !== undefined ? slotForm.repeatDaily : true
      } as DailySlot : s);
      saveDailySlots(updated);
      showAlert("Đã cập nhật khung giờ thành công!", "success");
    } else {
      const newSlot: DailySlot = {
        id: `slot-${Date.now()}`,
        name: slotForm.name!,
        startTime: slotForm.startTime!,
        endTime: slotForm.endTime!,
        enabled: true,
        repeatDaily: slotForm.repeatDaily !== undefined ? slotForm.repeatDaily : true,
        productIds: [],
        discountPercent: Number(slotForm.discountPercent) || 20
      };
      saveDailySlots([...dailySlots, newSlot]);
      showAlert("Đã thêm khung giờ mới thành công!", "success");
    }
    setEditingSlot(null);
  };

  // Requirement 12: Modal Quản lý sản phẩm cho từng khung giờ định kỳ
  const [managingSlotId, setManagingSlotId] = useState<string | null>(null);
  const [slotProductSearch, setSlotProductSearch] = useState('');
  const [slotCategoryFilter, setSlotCategoryFilter] = useState('all');

  const currentManagingSlot = useMemo(() => {
    return dailySlots.find(s => s.id === managingSlotId) || null;
  }, [dailySlots, managingSlotId]);

  const slotAssignedProducts = useMemo(() => {
    if (!currentManagingSlot || !currentManagingSlot.productIds) return [];
    return currentManagingSlot.productIds
      .map(id => products.find(p => String(p.id) === String(id)))
      .filter(Boolean) as Product[];
  }, [currentManagingSlot, products]);

  const handleAddProductToSlot = (productId: string) => {
    if (!canEdit) return;
    if (!managingSlotId) return;
    const slot = dailySlots.find(s => s.id === managingSlotId);
    if (!slot) return;
    const currentList = slot.productIds || [];
    if (currentList.includes(productId)) {
      // Đã có trong khung giờ -> không cần hiện box thông báo
      return;
    }
    const updated = dailySlots.map(s => s.id === managingSlotId ? {
      ...s,
      productIds: [...currentList, productId]
    } : s);
    saveDailySlots(updated);
    // Silent add without notification popup as requested
  };

  const handleRemoveProductFromSlot = (productId: string) => {
    if (!canEdit) return;
    if (!managingSlotId) return;
    const slot = dailySlots.find(s => s.id === managingSlotId);
    if (!slot) return;
    const updated = dailySlots.map(s => s.id === managingSlotId ? {
      ...s,
      productIds: (s.productIds || []).filter(id => id !== productId)
    } : s);
    saveDailySlots(updated);
    showAlert("Đã gỡ sản phẩm khỏi khung giờ!", "info");
  };

  // Create / Edit Event Form state
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [eventFormData, setEventFormData] = useState<{
    name: string;
    description: string;
    startTime: string;
    endTime: string;
    active: boolean;
    selectedProducts: {
      productId: string;
      productName: string;
      productImage?: string;
      originalPrice: number;
      flashPrice: number;
      quantity: number;
      sku?: string;
      category?: string;
    }[];
  }>({
    name: '',
    description: '',
    startTime: toLocalDateTimeInputValue(),
    endTime: toLocalDateTimeInputValue(new Date(Date.now() + 2 * 24 * 60 * 60 * 1000)),
    active: true,
    selectedProducts: []
  });

  // Search & Filter in Event Product Picker
  const [eventProductSearch, setEventProductSearch] = useState('');
  const [eventCategoryFilter, setEventCategoryFilter] = useState('all');

  const handleOpenAddEvent = () => {
    if (!canCreate) return;
    setEditingEventId(null);
    setEventFormData({
      name: '',
      description: '',
      startTime: toLocalDateTimeInputValue(),
      endTime: toLocalDateTimeInputValue(new Date(Date.now() + 2 * 24 * 60 * 60 * 1000)),
      active: true,
      selectedProducts: []
    });
    setEventProductSearch('');
    setEventCategoryFilter('all');
    setIsEventModalOpen(true);
  };

  const handleOpenEditEvent = (evt: FlashSaleEvent) => {
    if (!canEdit) return;
    setEditingEventId(evt.id);
    setEventFormData({
      name: evt.name,
      description: evt.description || '',
      startTime: evt.startTime ? toLocalDateTimeInputValue(evt.startTime) : toLocalDateTimeInputValue(),
      endTime: evt.endTime ? toLocalDateTimeInputValue(evt.endTime) : toLocalDateTimeInputValue(new Date(Date.now() + 2 * 24 * 60 * 60 * 1000)),
      active: evt.active,
      selectedProducts: evt.products.map(p => ({
        productId: p.productId,
        productName: p.productName,
        productImage: p.productImage,
        originalPrice: p.originalPrice,
        flashPrice: p.flashPrice,
        quantity: p.quantity,
        sku: p.sku,
        category: p.category
      }))
    });
    setEventProductSearch('');
    setEventCategoryFilter('all');
    setIsEventModalOpen(true);
  };

  const handleToggleEventActive = (eventId: string) => {
    if (!canEdit) return;
    const target = events.find(e => e.id === eventId);
    if (!target) return;

    const endMs = target.endTime ? new Date(target.endTime).getTime() : NaN;
    const isExpired = !target.endTime || Number.isNaN(endMs) || endMs <= Date.now();

    if (isExpired) {
      showAlert(
        "Sự kiện Flash Sale đã quá ngày kết thúc! Vui lòng chỉnh sửa lại thời gian mới trước khi bật lại.",
        "warning"
      );
      handleOpenEditEvent({ ...target, active: true });
      return;
    }

    const updated = events.map(e => e.id === eventId ? { ...e, active: !e.active } : e);
    saveEvents(updated);
    showAlert("Đã cập nhật trạng thái sự kiện Flash Sale!", "success");
  };

  const handleDeleteEvent = (eventId: string) => {
    if (!canDelete) return;
    setDeleteConfirmEventId(eventId);
  };

  const confirmDeleteEvent = () => {
    if (!canDelete) return;
    if (!deleteConfirmEventId) return;
    const updated = events.filter(e => e.id !== deleteConfirmEventId);
    saveEvents(updated);
    setDeleteConfirmEventId(null);
    showAlert("Đã xóa sự kiện thành công!", "success");
  };

  const handleAddProductToEvent = (p: Product) => {
    if (eventFormData.selectedProducts.some(item => String(item.productId) === String(p.id))) {
      // Đã có trong sự kiện -> không cần hiện box thông báo
      return;
    }
    const defaultDiscountPrice = Math.round(p.price * 0.75);
    setEventFormData(prev => ({
      ...prev,
      selectedProducts: [
        ...prev.selectedProducts,
        {
          productId: String(p.id),
          productName: p.name,
          productImage: p.image,
          originalPrice: p.price,
          flashPrice: defaultDiscountPrice,
          quantity: 30,
          sku: p.sku || `SKU-${p.id}`,
          category: p.category
        }
      ]
    }));
    // Silent add without notification popup as requested
  };

  const handleRemoveProductFromEvent = (productId: string) => {
    setEventFormData(prev => ({
      ...prev,
      selectedProducts: prev.selectedProducts.filter(p => String(p.productId) !== String(productId))
    }));
  };

  const handleSaveEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingEventId ? !canEdit : !canCreate) return;
    if (!eventFormData.name.trim()) {
      showAlert("Vui lòng nhập tên chương trình sự kiện Flash Sale!", "error");
      return;
    }

    const startMs = eventFormData.startTime ? new Date(eventFormData.startTime).getTime() : NaN;
    const endMs = eventFormData.endTime ? new Date(eventFormData.endTime).getTime() : NaN;
    if (Number.isNaN(startMs) || Number.isNaN(endMs)) {
      showAlert("Vui lòng chọn đầy đủ thời gian bắt đầu và kết thúc hợp lệ!", "error");
      return;
    }
    if (endMs <= startMs) {
      showAlert("Thời gian kết thúc phải sau thời gian bắt đầu!", "error");
      return;
    }
    if (eventFormData.active && endMs <= Date.now()) {
      showAlert("Thời gian kết thúc đã quá ngày/giờ hiện tại! Vui lòng gia hạn thời gian kết thúc để bật sự kiện Flash Sale.", "error");
      return;
    }

    if (editingEventId) {
      const updated = events.map(ev => {
        if (ev.id === editingEventId) {
          return {
            ...ev,
            name: eventFormData.name.trim(),
            description: eventFormData.description.trim(),
            startTime: eventFormData.startTime,
            endTime: eventFormData.endTime,
            active: eventFormData.active,
            products: eventFormData.selectedProducts.map(p => ({
              ...p,
              sold: 0
            }))
          };
        }
        return ev;
      });
      saveEvents(updated);
      showAlert("Đã cập nhật chương trình Flash Sale thành công! ⚡", "success");
    } else {
      const newEv: FlashSaleEvent = {
        id: `evt-${Date.now()}`,
        name: eventFormData.name.trim(),
        description: eventFormData.description.trim(),
        startTime: eventFormData.startTime,
        endTime: eventFormData.endTime,
        active: eventFormData.active,
        products: eventFormData.selectedProducts.map(p => ({
          ...p,
          sold: 0
        })),
        createdAt: new Date().toISOString()
      };
      saveEvents([newEv, ...events]);
      showAlert("Đã tạo chương trình Flash Sale Theo Sự kiện thành công! ⚡", "success");
    }

    setIsEventModalOpen(false);
  };

  // Filter products for Event from Entire Warehouse
  const eventFilteredWarehouseProducts = useMemo(() => {
    return products.filter(p => {
      const query = eventProductSearch.toLowerCase().trim();
      const matchSearch = !query || 
        (p.name || '').toLowerCase().includes(query) ||
        (p.sku && String(p.sku).toLowerCase().includes(query)) ||
        String(p.id).toLowerCase().includes(query);

      const matchCategory = eventCategoryFilter === 'all' || p.category === eventCategoryFilter;
      return matchSearch && matchCategory;
    });
  }, [products, eventProductSearch, eventCategoryFilter]);

  // Filter products for Slot Management from Entire Warehouse
  const slotFilteredWarehouseProducts = useMemo(() => {
    return products.filter(p => {
      const query = slotProductSearch.toLowerCase().trim();
      const matchSearch = !query || 
        (p.name || '').toLowerCase().includes(query) ||
        (p.sku && String(p.sku).toLowerCase().includes(query)) ||
        String(p.id).toLowerCase().includes(query);

      const matchCategory = slotCategoryFilter === 'all' || p.category === slotCategoryFilter;
      return matchSearch && matchCategory;
    });
  }, [products, slotProductSearch, slotCategoryFilter]);

  return (
    <div className="space-y-6">
      {/* Header Banner with Flash Toàn Shop Switch on the same row */}
      <div className="bg-gradient-to-r from-red-600 via-rose-600 to-orange-500 rounded-3xl p-6 sm:p-7 text-white shadow-lg relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-center gap-3">
            <span className="p-3 bg-white/20 backdrop-blur-md rounded-2xl text-yellow-300 shadow-sm shrink-0">
              <Zap className="w-7 h-7 fill-current" />
            </span>
            <div>
              <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight">
                Quản Lý Flash Sale - Shop Sinh Viên ⚡
              </h2>
              <p className="text-xs sm:text-sm text-red-100 font-medium mt-0.5">
                Bật &quot;Flash Toàn Shop&quot; để mở tất cả (chạy cùng lúc 2 hình thức), hoặc tắt để chỉ chọn 1 hình thức
              </p>
            </div>
          </div>

          {/* Công tắc màu xanh Flash Toàn Shop = Mở tất cả (bật cùng lúc cả 2 hình thức) */}
          <div 
            onClick={() => canEdit && handleToggleMasterEnabled()}
            className={`px-5 py-3.5 rounded-2xl border-2 transition-all flex items-center gap-3.5 shadow-md select-none shrink-0 ${
              canEdit ? 'cursor-pointer' : 'cursor-default'
            } ${
              isMasterEnabled 
                ? `bg-emerald-600/95 ${canEdit ? 'hover:bg-emerald-600' : ''} border-emerald-300 text-white shadow-emerald-950/20` 
                : `bg-black/30 ${canEdit ? 'hover:bg-black/40' : ''} border-white/25 text-white`
            }`}
            title={canEdit ? (isMasterEnabled ? "Nhấn để tắt chế độ mở tất cả (chỉ chọn 1 hình thức)" : "Nhấn để bật Flash Toàn Shop (mở tất cả cả 2 hình thức)") : undefined}
          >
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-black shrink-0 ${
              isMasterEnabled ? 'bg-white/20 text-yellow-300' : 'bg-white/10 text-gray-300'
            }`}>
              <Zap className="w-5 h-5 fill-current" />
            </div>
            <div>
              <div className="text-[11px] font-black uppercase tracking-wider text-white">
                Flash Toàn Shop
              </div>
              <div className="text-xs font-bold mt-0.5">
                {isMasterEnabled ? '🟢 Mở tất cả (Bật được cả 2)' : '⚪ Đang tắt (Chỉ chọn 1 hình thức)'}
              </div>
            </div>
            {canEdit && (
              <button
                type="button"
                className="cursor-pointer transition-transform hover:scale-110 active:scale-95 ml-1"
              >
                {isMasterEnabled ? (
                  <ToggleRight className="w-9 h-9 text-emerald-200 fill-current" />
                ) : (
                  <ToggleLeft className="w-9 h-9 text-gray-300" />
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Thanh giải thích chế độ hiện tại */}
      <div className={`px-4 py-3 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-bold ${
        isMasterEnabled
          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
          : 'bg-amber-50 border-amber-200 text-amber-900'
      }`}>
        <div className="flex items-center gap-2">
          <Sparkles className={`w-4 h-4 shrink-0 ${isMasterEnabled ? 'text-emerald-600' : 'text-amber-600'}`} />
          <span>
            {isMasterEnabled
              ? 'Đang bật Flash Toàn Shop (Mở tất cả): Có thể bật và chạy song song cả Flash Sale Định Kỳ và Flash Sale Theo Sự Kiện.'
              : 'Flash Toàn Shop đang tắt: Chỉ được chọn bật 1 trong 2 hình thức bên dưới (bấm chọn hình thức nào sẽ tự động kích hoạt hình thức đó).'}
          </span>
        </div>
        <span className={`px-2.5 py-1 rounded-xl text-[11px] font-black shrink-0 self-start sm:self-auto ${
          isMasterEnabled ? 'bg-emerald-600 text-white' : 'bg-amber-600 text-white'
        }`}>
          {periodicEnabled && eventsEnabled
            ? 'Đang bật cả 2 hình thức'
            : periodicEnabled
              ? 'Đang bật: Định kỳ'
              : eventsEnabled
                ? 'Đang bật: Sự kiện'
                : 'Chưa bật hình thức nào'}
        </span>
      </div>

      {/* 2 FLASH SALE TABS (Định Kỳ & Sự Kiện) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Card 1: Flash Sale Đặt Định Kỳ */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => handleSelectModeCard('periodic')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleSelectModeCard('periodic');
            }
          }}
          className={`p-5 rounded-3xl border-2 text-left transition-all flex items-center justify-between gap-3 shadow-xs cursor-pointer ${
            activeTab === 'periodic'
              ? 'bg-gradient-to-br from-red-500 to-rose-600 text-white border-red-400 shadow-red-100'
              : periodicEnabled
                ? 'bg-white text-gray-800 border-emerald-400 hover:border-emerald-500 shadow-emerald-50'
                : 'bg-white text-gray-700 border-gray-200 hover:border-red-200 hover:bg-red-50/20'
          }`}
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-black shrink-0 ${
              activeTab === 'periodic'
                ? 'bg-white/20 text-white'
                : periodicEnabled
                  ? 'bg-emerald-50 text-emerald-600'
                  : 'bg-red-50 text-red-600'
            }`}>
              <Clock className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-black uppercase tracking-wider">Flash Sale Đặt Định Kỳ</span>
                {activeTab === 'periodic' && (
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-white/20 text-white">
                    Đang xem
                  </span>
                )}
              </div>
              <div className={`text-xs font-bold mt-0.5 ${activeTab === 'periodic' ? 'text-red-100' : 'text-gray-500'}`}>
                Khung giờ hàng ngày ({dailySlots.filter(s => s.enabled).length}/{dailySlots.length} slot bật)
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {canEdit ? (
              <button
                type="button"
                onClick={(e) => handleToggleSingleForm('periodic', e)}
                className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer border ${
                  periodicEnabled
                    ? activeTab === 'periodic'
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-white border-emerald-300 shadow-xs'
                      : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-300'
                    : activeTab === 'periodic'
                      ? 'bg-black/25 hover:bg-black/35 text-white/90 border-white/20'
                      : 'bg-gray-100 hover:bg-gray-200 text-gray-600 border-gray-200'
                }`}
                title={periodicEnabled ? "Nhấn để tắt Flash Sale Định Kỳ" : "Nhấn để bật Flash Sale Định Kỳ"}
              >
                {periodicEnabled ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{isMasterEnabled ? 'Đang bật' : 'Đang chọn'}</span>
                  </>
                ) : (
                  <span>{isMasterEnabled ? 'Đang tắt' : 'Chọn'}</span>
                )}
              </button>
            ) : (
              <span className={`text-xs font-black px-3 py-1.5 rounded-xl ${
                periodicEnabled
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-gray-100 text-gray-500'
              }`}>
                {periodicEnabled ? 'Đang bật' : 'Đang tắt'}
              </span>
            )}
          </div>
        </div>

        {/* Card 2: Flash Sale Theo Sự Kiện */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => handleSelectModeCard('events')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleSelectModeCard('events');
            }
          }}
          className={`p-5 rounded-3xl border-2 text-left transition-all flex items-center justify-between gap-3 shadow-xs cursor-pointer ${
            activeTab === 'events'
              ? 'bg-gradient-to-br from-orange-500 to-amber-600 text-white border-orange-400 shadow-orange-100'
              : eventsEnabled
                ? 'bg-white text-gray-800 border-emerald-400 hover:border-emerald-500 shadow-emerald-50'
                : 'bg-white text-gray-700 border-gray-200 hover:border-orange-200 hover:bg-orange-50/20'
          }`}
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-black shrink-0 ${
              activeTab === 'events'
                ? 'bg-white/20 text-white'
                : eventsEnabled
                  ? 'bg-emerald-50 text-emerald-600'
                  : 'bg-orange-50 text-orange-600'
            }`}>
              <Calendar className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-black uppercase tracking-wider">Flash Sale Theo Sự Kiện</span>
                {activeTab === 'events' && (
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-white/20 text-white">
                    Đang xem
                  </span>
                )}
              </div>
              <div className={`text-xs font-bold mt-0.5 ${activeTab === 'events' ? 'text-orange-100' : 'text-gray-500'}`}>
                Chiến dịch đặc biệt ({events.length} sự kiện)
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {canEdit ? (
              <button
                type="button"
                onClick={(e) => handleToggleSingleForm('events', e)}
                className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer border ${
                  eventsEnabled
                    ? activeTab === 'events'
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-white border-emerald-300 shadow-xs'
                      : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-300'
                    : activeTab === 'events'
                      ? 'bg-black/25 hover:bg-black/35 text-white/90 border-white/20'
                      : 'bg-gray-100 hover:bg-gray-200 text-gray-600 border-gray-200'
                }`}
                title={eventsEnabled ? "Nhấn để tắt Flash Sale Theo Sự Kiện" : "Nhấn để bật Flash Sale Theo Sự Kiện"}
              >
                {eventsEnabled ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{isMasterEnabled ? 'Đang bật' : 'Đang chọn'}</span>
                  </>
                ) : (
                  <span>{isMasterEnabled ? 'Đang tắt' : 'Chọn'}</span>
                )}
              </button>
            ) : (
              <span className={`text-xs font-black px-3 py-1.5 rounded-xl ${
                eventsEnabled
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-gray-100 text-gray-500'
              }`}>
                {eventsEnabled ? 'Đang bật' : 'Đang tắt'}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Tab Contents Wrapper - Luôn mở để quản lý từng hình thức */}
      <div>
        {/* ============================================================== */}
        {/* TAB 1: FLASH SALE ĐẶT ĐỊNH KỲ (DAILY TIME SLOTS)                */}
        {/* ============================================================== */}
        {activeTab === 'periodic' && (
        <div className="space-y-6">
          <div className="bg-white p-6 sm:p-8 rounded-3xl border border-gray-200 shadow-xs space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-100">
              <div>
                <h3 className="text-base font-black text-gray-900 flex items-center gap-2">
                  <Clock className="w-5 h-5 text-red-600" />
                  Cấu Hình Khung Giờ Flash Sale Đặt Định Kỳ Mỗi Ngày
                </h3>
                <p className="text-xs text-gray-500 font-medium mt-1">
                  Bật/tắt trạng thái, cấu hình lặp lại hàng ngày, tự động đảo ngẫu nhiên vị trí sản phẩm sang ngày mới và quản lý danh sách sản phẩm chạy sale.
                </p>
              </div>

              {canCreate && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingSlot(null);
                    setSlotForm({
                      name: 'Khung giờ mới',
                      startTime: '15:00',
                      endTime: '18:00',
                      enabled: true,
                      repeatDaily: true,
                      discountPercent: 30
                    });
                  }}
                  className="px-4 py-2.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer self-start"
                >
                  <Plus className="w-4 h-4" /> Thêm khung giờ
                </button>
              )}
            </div>

            {/* Daily Slots List */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {currentSlotStatus.map((slot) => {
                const productCount = (slot.productIds || []).length;
                return (
                  <div
                    key={slot.id}
                    className={`p-5 rounded-2xl border-2 transition-all flex flex-col justify-between space-y-4 ${
                      slot.enabled
                        ? slot.isNow
                          ? 'border-red-500 bg-red-50/40 shadow-md ring-2 ring-red-300'
                          : 'border-gray-200 bg-white hover:border-gray-300 shadow-xs'
                        : 'border-gray-200 bg-gray-50/80 opacity-60'
                    }`}
                  >
                    <div>
                      {/* Top Header: Time and Main Enable Toggle */}
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-mono font-black text-lg text-gray-900 flex items-center gap-2">
                          <Clock className={`w-4 h-4 ${slot.isNow ? 'text-red-600 animate-spin' : 'text-gray-400'}`} />
                          {slot.startTime} - {slot.endTime}
                        </span>

                        <button
                          type="button"
                          disabled={!canEdit}
                          onClick={() => handleToggleSlot(slot.id)}
                          className={`p-1 ${canEdit ? 'text-gray-500 hover:text-gray-900 cursor-pointer' : 'text-gray-400 cursor-default opacity-80'}`}
                          title={canEdit ? (slot.enabled ? "Tắt khung giờ này" : "Bật khung giờ này") : undefined}
                        >
                          {slot.enabled ? (
                            <ToggleRight className="w-8 h-8 text-emerald-600 fill-current" />
                          ) : (
                            <ToggleLeft className="w-8 h-8 text-gray-400" />
                          )}
                        </button>
                      </div>

                      {/* Slot Name & Active Badge */}
                      <div className="flex items-center gap-2 mb-3">
                        <span className="font-bold text-xs text-gray-800">{slot.name}</span>
                        {slot.isNow && slot.enabled && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-red-600 text-white animate-pulse">
                            ĐANG DIỄN RA 🔥
                          </span>
                        )}
                        {!slot.enabled && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-gray-200 text-gray-600">
                            Đang tắt
                          </span>
                        )}
                      </div>

                      {/* Requirement 12: Công tắc Lặp lại hàng ngày (Bật/Tắt) */}
                      <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 space-y-2 mb-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-gray-700 flex items-center gap-1.5">
                            <Repeat className="w-3.5 h-3.5 text-blue-600" />
                            Lặp lại hàng ngày:
                          </span>
                          <button
                            type="button"
                            disabled={!canEdit}
                            onClick={() => handleToggleSlotRepeat(slot.id)}
                            className={`focus:outline-none ${canEdit ? 'cursor-pointer' : 'cursor-default'}`}
                            title={canEdit ? "Bật/Tắt lặp lại hàng ngày" : undefined}
                          >
                            {slot.repeatDaily !== false ? (
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-700 flex items-center gap-1">
                                <Check className="w-3 h-3 stroke-[3]" /> BẬT
                              </span>
                            ) : (
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-gray-200 text-gray-600">
                                TẮT
                              </span>
                            )}
                          </button>
                        </div>

                        <p className="text-[10px] text-gray-500 leading-tight">
                          {slot.repeatDaily !== false 
                            ? "Tự động kích hoạt mỗi ngày & xáo trộn ngẫu nhiên vị trí sản phẩm khi sang ngày mới."
                            : "Chỉ chạy hôm nay, không tự động lặp lại."}
                        </p>
                      </div>

                      {/* Requirement 12: Hiển thị số lượng sản phẩm */}
                      <div className="flex items-center justify-between text-xs text-gray-600 py-1">
                        <span className="font-medium flex items-center gap-1.5">
                          <Package className="w-3.5 h-3.5 text-orange-500" />
                          Sản phẩm chạy sale:
                        </span>
                        <span className="font-black text-gray-900 bg-orange-50 px-2 py-0.5 rounded-lg border border-orange-200 text-[#ee4d2d]">
                          {productCount} sản phẩm
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-xs text-gray-600 pt-1">
                        <span className="font-medium">Mức giảm giá:</span>
                        <strong className="text-red-600 font-bold">{slot.discountPercent || 25}%</strong>
                      </div>
                    </div>

                    {/* Bottom Actions: Nút Quản lý sản phẩm + Sửa */}
                    <div className="pt-3 border-t border-gray-100 flex items-center gap-2">
                      {/* Requirement 12: Nút Quản lý sản phẩm */}
                      <button
                        type="button"
                        onClick={() => {
                          setManagingSlotId(slot.id);
                          setSlotProductSearch('');
                          setSlotCategoryFilter('all');
                        }}
                        className="flex-1 py-2 px-3 bg-red-50 hover:bg-red-100 text-red-600 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Sliders className="w-3.5 h-3.5" />
                        <span>{canEdit ? 'Quản lý sản phẩm' : 'Xem sản phẩm'}</span>
                      </button>

                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => handleOpenEditSlot(slot)}
                          className="py-2 px-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-bold text-xs flex items-center gap-1 transition-colors cursor-pointer"
                          title="Chỉnh sửa giờ và tên khung"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Quick summary notice */}
            <div className="p-4 bg-orange-50/70 border border-orange-200 rounded-2xl flex items-start gap-3 text-xs text-orange-900">
              <Sparkles className="w-5 h-5 text-orange-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Cơ chế phát sóng Flash Sale Đặt định kỳ & Tự động đảo sản phẩm:</p>
                <p className="text-orange-800 mt-0.5">
                  Mỗi khung giờ có danh sách sản phẩm riêng biệt. Khi cấu hình 'Lặp lại hàng ngày' được BẬT, hệ thống sẽ tự động quét ngày mới và xáo trộn ngẫu nhiên thứ tự sản phẩm để tạo sự mới mẻ cho khách hàng ghé thăm shop mỗi ngày.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 2: FLASH SALE THEO SỰ KIỆN (EVENT-BASED)                   */}
      {/* ============================================================== */}
      {activeTab === 'events' && (
        <div className="space-y-6">
          <div className="bg-white p-6 sm:p-8 rounded-3xl border border-gray-200 shadow-xs space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-100">
              <div>
                <h3 className="text-base font-black text-gray-900 flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-amber-500" />
                  Danh Sách Flash Sale Theo Sự Kiện
                </h3>
                <p className="text-xs text-gray-500 font-medium mt-1">
                  Tự đặt tên cho từng chương trình khuyến mãi (Ví dụ: Sale Mùa Khai Giảng, Black Friday, Lễ Hội Cuối Tuần...) chọn sản phẩm từ Toàn bộ kho hàng với thanh tìm kiếm Tên/SKU và bộ lọc danh mục.
                </p>
              </div>

              {canCreate && (
                <button
                  type="button"
                  onClick={handleOpenAddEvent}
                  className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold text-xs flex items-center gap-2 shadow-md shadow-red-200 transition-all cursor-pointer self-start"
                >
                  <Plus className="w-4 h-4" /> Tạo sự kiện Flash Sale mới
                </button>
              )}
            </div>

            {events.length === 0 ? (
              <div className="p-12 text-center bg-gray-50 rounded-3xl border-2 border-dashed border-gray-200 space-y-3">
                <Zap className="w-10 h-10 text-gray-400 mx-auto" />
                <p className="text-sm font-bold text-gray-700">Chưa có sự kiện Flash Sale nào</p>
                <p className="text-xs text-gray-500">
                  Bấm nút "Tạo sự kiện Flash Sale mới" để lên kế hoạch cho chương trình khuyến mãi tiếp theo!
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {events.map((evt) => {
                  const now = new Date();
                  const start = new Date(evt.startTime);
                  const end = new Date(evt.endTime);
                  const isRunning = evt.active && now >= start && now <= end;
                  const isUpcoming = evt.active && now < start;
                  const isEnded = now > end;

                  return (
                    <div
                      key={evt.id}
                      className={`p-6 rounded-3xl border-2 transition-all ${
                        isRunning 
                          ? 'border-red-500 bg-red-50/20 shadow-sm' 
                          : 'border-gray-200 bg-white hover:border-gray-300'
                      }`}
                    >
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-gray-100">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="text-base font-black text-gray-900">{evt.name}</h4>
                            {isRunning && (
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-red-600 text-white animate-pulse">
                                🔥 ĐANG PHÁT SÓNG
                              </span>
                            )}
                            {isUpcoming && (
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                                ⏳ Sắp diễn ra
                              </span>
                            )}
                            {isEnded && (
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 text-gray-500">
                                Đã kết thúc
                              </span>
                            )}
                            {!evt.active && !isEnded && (
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-gray-200 text-gray-600">
                                Tạm dừng
                              </span>
                            )}
                          </div>
                          {evt.description && (
                            <p className="text-xs text-gray-600 font-medium">{evt.description}</p>
                          )}
                          <div className="flex items-center gap-4 text-xs text-gray-500 pt-1 font-medium">
                            <span className="flex items-center gap-1">
                              <Calendar className="w-3.5 h-3.5 text-gray-400" />
                              Bắt đầu: {evt.startTime && !isNaN(new Date(evt.startTime).getTime()) ? new Date(evt.startTime).toLocaleString('vi-VN') : '—'}
                            </span>
                            <span>•</span>
                            <span className="flex items-center gap-1">
                              <Calendar className="w-3.5 h-3.5 text-gray-400" />
                              Kết thúc: {evt.endTime && !isNaN(new Date(evt.endTime).getTime()) ? new Date(evt.endTime).toLocaleString('vi-VN') : '—'}
                            </span>
                          </div>
                        </div>

                        {/* Controls */}
                        <div className="flex items-center gap-2 self-start lg:self-auto">
                          {canEdit ? (
                            <button
                              type="button"
                              onClick={() => handleToggleEventActive(evt.id)}
                              title={isEnded ? "Sự kiện đã quá hạn — bấm để sửa lại thời gian và bật lại" : undefined}
                              className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                                isEnded ? 'bg-amber-50 border-amber-200 hover:bg-amber-100' : ''
                              }`}
                            >
                              {isEnded ? (
                                <span className="text-amber-700 flex items-center gap-1">
                                  <Clock className="w-3.5 h-3.5 text-amber-600" /> Đã quá hạn (Sửa thời gian để bật)
                                </span>
                              ) : evt.active ? (
                                <span className="text-emerald-700 flex items-center gap-1">
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Đang bật
                                </span>
                              ) : (
                                <span className="text-gray-500 flex items-center gap-1">
                                  <X className="w-3.5 h-3.5 text-gray-400" /> Đang tắt
                                </span>
                              )}
                            </button>
                          ) : (
                            <span className="px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1 bg-gray-50">
                              {isEnded ? (
                                <span className="text-gray-500 flex items-center gap-1">
                                  <Clock className="w-3.5 h-3.5 text-gray-400" /> Đã quá hạn
                                </span>
                              ) : evt.active ? (
                                <span className="text-emerald-700 flex items-center gap-1">
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Đang bật
                                </span>
                              ) : (
                                <span className="text-gray-500 flex items-center gap-1">
                                  <X className="w-3.5 h-3.5 text-gray-400" /> Đang tắt
                                </span>
                              )}
                            </span>
                          )}

                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => handleOpenEditEvent(evt)}
                              className="p-2 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all cursor-pointer"
                              title="Chỉnh sửa sự kiện"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                          )}

                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDeleteEvent(evt.id)}
                              className="p-2 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-all cursor-pointer"
                              title="Xóa sự kiện"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Products preview */}
                      <div className="pt-4">
                        <span className="text-[11px] font-black text-gray-400 uppercase tracking-wider block mb-3">
                          Sản phẩm tham gia ({evt.products.length}):
                        </span>

                        {evt.products.length === 0 ? (
                          <p className="text-xs text-gray-400 italic">Chưa có sản phẩm nào được gán vào sự kiện này.</p>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                            {evt.products.map(p => (
                              <div key={p.productId} className="p-2.5 bg-gray-50 rounded-2xl border border-gray-100 flex items-center gap-3">
                                <img
                                  src={p.productImage || 'https://picsum.photos/seed/eventprod/80/80'}
                                  alt={p.productName}
                                  className="w-10 h-10 rounded-xl object-cover shrink-0"
                                />
                                <div className="min-w-0 flex-grow">
                                  <p className="text-xs font-bold text-gray-800 truncate">{p.productName}</p>
                                  {p.sku && (
                                    <p className="text-[10px] font-mono text-gray-400">SKU: {p.sku}</p>
                                  )}
                                  <div className="flex items-center gap-1.5 mt-0.5">
                                    <span className="text-xs font-black text-red-600">
                                      {(Number(p.flashPrice) || 0).toLocaleString('vi-VN')}đ
                                    </span>
                                    <span className="text-[10px] text-gray-400 line-through">
                                      {(Number(p.originalPrice) || 0).toLocaleString('vi-VN')}đ
                                    </span>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
      </div>

      {/* ============================================================== */}
      {/* MODAL 1: QUẢN LÝ SẢN PHẨM KHUNG GIỜ ĐỊNH KỲ (REQUIREMENT 12)    */}
      {/* ============================================================== */}
      {currentManagingSlot && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 sm:p-8 w-full max-w-4xl shadow-2xl border border-gray-100 max-h-[90vh] flex flex-col">
            <div className="flex justify-between items-center pb-4 border-b border-gray-100 shrink-0">
              <div>
                <h4 className="text-lg font-black text-gray-900 flex items-center gap-2">
                  <Sliders className="w-5 h-5 text-red-600" />
                  Quản Lý Sản Phẩm: {currentManagingSlot.name} ({currentManagingSlot.startTime} - {currentManagingSlot.endTime})
                </h4>
                <p className="text-xs text-gray-500 font-medium">
                  Xem danh sách sản phẩm đang chạy sale, thêm mới từ kho, xóa bớt hoặc đảo ngẫu nhiên vị trí hiển thị
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManagingSlotId(null)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto space-y-6 pr-1 py-4 flex-grow custom-scrollbar">
              {/* Current Slot Products Card */}
              <div className="p-4 bg-gray-50 rounded-2xl border border-gray-200 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h5 className="text-xs font-black text-gray-800 uppercase tracking-wider flex items-center gap-2">
                      <ShoppingBag className="w-4 h-4 text-orange-500" />
                      Danh sách sản phẩm đang cài đặt ({slotAssignedProducts.length})
                    </h5>
                    <p className="text-[11px] text-gray-500">
                      Thứ tự hiển thị bên dưới là thứ tự sẽ xuất hiện trên trang chủ.
                    </p>
                  </div>

                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => handleShuffleSlotProducts(currentManagingSlot.id)}
                      className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer self-start sm:self-auto border border-blue-200"
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                      <span>Đảo ngẫu nhiên vị trí ngay 🔀</span>
                    </button>
                  )}
                </div>

                {slotAssignedProducts.length === 0 ? (
                  <div className="p-6 bg-white rounded-xl border border-dashed border-gray-300 text-center text-xs text-gray-400">
                    Khung giờ này chưa có sản phẩm nào. Chọn sản phẩm từ kho bên dưới để thêm vào.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 max-h-56 overflow-y-auto pr-1">
                    {slotAssignedProducts.map((p, idx) => (
                      <div key={p.id} className="p-2.5 bg-white rounded-xl border border-gray-200 flex items-center justify-between gap-2 shadow-2xs">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-5 h-5 rounded-full bg-gray-100 text-gray-600 font-bold text-[10px] flex items-center justify-center shrink-0">
                            #{idx + 1}
                          </span>
                          <img src={p.image} className="w-9 h-9 rounded-lg object-cover shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-gray-800 truncate">{p.name}</p>
                            <p className="text-[10px] text-red-600 font-black">{(Number(p.price) || 0).toLocaleString('vi-VN')}đ</p>
                          </div>
                        </div>

                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => handleRemoveProductFromSlot(String(p.id))}
                            className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer transition-colors"
                            title="Gỡ khỏi khung giờ"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Add from Warehouse Section */}
              {canEdit && (
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h5 className="text-xs font-black text-gray-900 uppercase tracking-wider flex items-center gap-1.5">
                      <Plus className="w-4 h-4 text-emerald-600" />
                      Thêm sản phẩm từ Kho hàng hệ thống:
                    </h5>
                    <p className="text-[11px] text-gray-500">
                      Tìm kiếm theo Tên, SKU hoặc lọc theo Danh mục hàng hóa
                    </p>
                  </div>

                  {/* Filters: Search & Category */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="relative w-48">
                      <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input
                        type="text"
                        placeholder="Tìm tên hoặc SKU..."
                        value={slotProductSearch}
                        onChange={e => setSlotProductSearch(e.target.value)}
                        className="w-full pl-8 pr-3 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium outline-none focus:bg-white focus:border-red-500"
                      />
                    </div>

                    <select
                      value={slotCategoryFilter}
                      onChange={e => setSlotCategoryFilter(e.target.value)}
                      className="px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold outline-none text-gray-700 cursor-pointer"
                    >
                      <option value="all">Tất cả sản phẩm trong shop ({products.length})</option>
                      {allCategories.map(cat => (
                        <option key={cat} value={cat}>
                          {categoryNameMap[cat] || cat} ({products.filter(p => p.category === cat).length})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 max-h-64 overflow-y-auto pr-1">
                  {slotFilteredWarehouseProducts.map(p => {
                    const isAdded = (currentManagingSlot.productIds || []).includes(String(p.id));
                    return (
                      <div
                        key={p.id}
                        className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 transition-all ${
                          isAdded 
                            ? 'border-emerald-200 bg-emerald-50/40' 
                            : 'border-gray-200 bg-white hover:border-red-300 hover:bg-red-50/20'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img src={p.image} className="w-10 h-10 rounded-lg object-cover shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-gray-800 truncate">{p.name}</p>
                            <p className="text-[10px] text-gray-400">
                              {p.sku ? `SKU: ${p.sku} • ` : ''}<span className="text-primary-dark font-semibold">{categoryNameMap[p.category] || (p.category?.startsWith('cat-') ? 'Danh mục khác' : p.category)}</span>
                            </p>
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-black text-gray-900">{(Number(p.price) || 0).toLocaleString('vi-VN')}đ</span>
                              {p.originalPrice && Number(p.originalPrice) > Number(p.price || 0) && (
                                <span className="text-[10px] text-gray-400 line-through font-bold">{(Number(p.originalPrice) || 0).toLocaleString('vi-VN')}đ</span>
                              )}
                              <span className="text-[10px] text-gray-500 font-bold">(Kho: {p.totalStock ?? 0})</span>
                            </div>
                          </div>
                        </div>

                        {isAdded ? (
                          <span className="px-2 py-1 rounded-lg bg-emerald-100 text-emerald-700 text-[10px] font-bold shrink-0 flex items-center gap-1">
                            <Check className="w-3 h-3 stroke-[3]" /> Đã thêm
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleAddProductToSlot(String(p.id))}
                            className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold shrink-0 transition-colors cursor-pointer"
                          >
                            + Thêm
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
              )}
            </div>

            <div className="pt-4 border-t border-gray-100 flex justify-end">
              <button
                type="button"
                onClick={() => setManagingSlotId(null)}
                className="py-2.5 px-6 rounded-xl bg-gray-900 hover:bg-gray-800 text-white font-black text-xs uppercase tracking-wider cursor-pointer"
              >
                Xong
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 2: SỬA / THÊM KHUNG GIỜ ĐỊNH KỲ                           */}
      {/* ============================================================== */}
      {slotForm.name !== undefined && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 sm:p-8 w-full max-w-md shadow-2xl border border-gray-100">
            <div className="flex justify-between items-center mb-4">
              <h4 className="text-base font-black text-gray-900">
                {editingSlot ? 'Chỉnh Sửa Khung Giờ' : 'Thêm Khung Giờ Định Kỳ'}
              </h4>
              <button
                type="button"
                onClick={() => setSlotForm({})}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSlot} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-gray-700 block mb-1">Tên mô tả khung giờ:</label>
                <input
                  type="text"
                  required
                  value={slotForm.name || ''}
                  onChange={e => setSlotForm({ ...slotForm, name: e.target.value })}
                  placeholder="Ví dụ: Giờ vàng tan học, Đêm muộn săn deal..."
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold focus:bg-white focus:border-red-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-gray-700 block mb-1">Giờ bắt đầu:</label>
                  <input
                    type="time"
                    required
                    value={slotForm.startTime || '09:00'}
                    onChange={e => setSlotForm({ ...slotForm, startTime: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold focus:bg-white focus:border-red-500 outline-none font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-gray-700 block mb-1">Giờ kết thúc:</label>
                  <input
                    type="time"
                    required
                    value={slotForm.endTime || '12:00'}
                    onChange={e => setSlotForm({ ...slotForm, endTime: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold focus:bg-white focus:border-red-500 outline-none font-mono"
                  />
                </div>
              </div>

              {/* Cấu hình lặp lại hàng ngày trong form */}
              <div className="p-3 bg-gray-50 rounded-xl border border-gray-200 flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-gray-800 block">Lặp lại hàng ngày</span>
                  <span className="text-[10px] text-gray-500 block">Tự động kích hoạt và xáo trộn vị trí mỗi ngày</span>
                </div>
                <input
                  type="checkbox"
                  checked={slotForm.repeatDaily !== false}
                  onChange={e => setSlotForm({ ...slotForm, repeatDaily: e.target.checked })}
                  className="w-4 h-4 text-red-600 rounded cursor-pointer"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-gray-700 block mb-1">Mức giảm giá gợi ý (%):</label>
                <input
                  type="number"
                  min="5"
                  max="90"
                  value={slotForm.discountPercent || 25}
                  onChange={e => setSlotForm({ ...slotForm, discountPercent: Number(e.target.value) })}
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold focus:bg-white focus:border-red-500 outline-none"
                />
              </div>

              <div className="flex gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setSlotForm({})}
                  className="flex-1 py-3 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs shadow-md shadow-red-200 cursor-pointer"
                >
                  Lưu khung giờ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 3: TẠO / SỬA FLASH SALE THEO SỰ KIỆN (REQUIREMENT 11)     */}
      {/* ============================================================== */}
      {isEventModalOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 sm:p-8 w-full max-w-4xl shadow-2xl border border-gray-100 max-h-[90vh] flex flex-col">
            <div className="flex justify-between items-center pb-4 border-b border-gray-100 shrink-0">
              <div>
                <h4 className="text-lg font-black text-gray-900">
                  {editingEventId ? 'Chỉnh Sửa Sự Kiện Flash Sale' : 'Tạo Sự Kiện Flash Sale Mới'}
                </h4>
                <p className="text-xs text-gray-500 font-medium">
                  Thiết lập tên chương trình khuyến mãi, thời gian và chọn sản phẩm từ Toàn bộ kho hàng của hệ thống
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsEventModalOpen(false)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEvent} className="overflow-y-auto space-y-5 pr-2 py-4 flex-grow custom-scrollbar">
              {/* Event Name */}
              <div>
                <label className="text-xs font-black text-gray-700 block mb-1">
                  Tên chương trình khuyến mãi <span className="text-red-500">*</span>:
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ví dụ: Siêu Sale Khai Giảng 10.10, Tuần Lễ Vàng Bút Sổ Sinh Viên..."
                  value={eventFormData.name}
                  onChange={e => setEventFormData({ ...eventFormData, name: e.target.value })}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-bold text-gray-900 focus:bg-white focus:border-red-500 outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-gray-700 block mb-1">
                  Mô tả / Thông điệp quảng bá:
                </label>
                <input
                  type="text"
                  placeholder="Ví dụ: Giảm sốc đến 50% toàn bộ đồ dùng học tập dễ thương..."
                  value={eventFormData.description}
                  onChange={e => setEventFormData({ ...eventFormData, description: e.target.value })}
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-medium text-gray-900 focus:bg-white focus:border-red-500 outline-none"
                />
              </div>

              {/* Time Range */}
              <div className="space-y-3 p-4 bg-red-50/50 rounded-2xl border border-red-100">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-black text-red-900 block mb-1">
                      Thời gian bắt đầu:
                    </label>
                    <input
                      type="datetime-local"
                      required
                      value={eventFormData.startTime}
                      onChange={e => setEventFormData({ ...eventFormData, startTime: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-red-200 rounded-xl text-xs font-bold outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-black text-red-900 block mb-1">
                      Thời gian kết thúc:
                    </label>
                    <input
                      type="datetime-local"
                      required
                      value={eventFormData.endTime}
                      onChange={e => setEventFormData({ ...eventFormData, endTime: e.target.value })}
                      className="w-full px-3 py-2 bg-white border border-red-200 rounded-xl text-xs font-bold outline-none"
                    />
                  </div>
                </div>
                {(() => {
                  const endMs = eventFormData.endTime ? new Date(eventFormData.endTime).getTime() : NaN;
                  const isFormExpired = !eventFormData.endTime || Number.isNaN(endMs) || endMs <= Date.now();
                  return (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-red-100">
                      <label className="inline-flex items-center gap-2 text-xs font-bold text-gray-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={eventFormData.active}
                          onChange={e => setEventFormData({ ...eventFormData, active: e.target.checked })}
                          className="w-4 h-4 accent-red-600 rounded cursor-pointer"
                        />
                        <span>Kích hoạt sự kiện Flash Sale</span>
                      </label>
                      {isFormExpired && (
                        <span className="text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg">
                          ⚠️ Thời gian kết thúc đang quá hạn — hãy chọn ngày/giờ mới lớn hơn hiện tại để bật lại.
                        </span>
                      )}
                    </div>
                  );
                })()}
              </div>

              {/* Selected Products in this Event */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black text-gray-900 block">
                    Sản phẩm tham gia sự kiện ({eventFormData.selectedProducts.length}):
                  </label>
                  <span className="text-[11px] text-gray-500 font-medium">
                    Tách biệt độc lập với Flash Sale định kỳ • Tùy chỉnh giá sale và số lượng riêng
                  </span>
                </div>

                {eventFormData.selectedProducts.length > 0 ? (
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {eventFormData.selectedProducts.map((p, idx) => (
                      <div key={p.productId} className="p-3 bg-gray-50 rounded-2xl border border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <img src={p.productImage || 'https://picsum.photos/seed/p/60/60'} className="w-10 h-10 rounded-xl object-cover shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-gray-900 truncate max-w-xs">{p.productName}</p>
                            <p className="text-[10px] text-gray-400">
                              {p.sku ? `SKU: ${p.sku} • ` : ''}Giá gốc: {(Number(p.originalPrice) || 0).toLocaleString('vi-VN')}đ
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="flex items-center gap-1">
                            <span className="text-[10px] font-bold text-gray-500">Giá sale:</span>
                            <input
                              type="number"
                              step={1000}
                              value={p.flashPrice}
                              onChange={e => {
                                const newP = [...eventFormData.selectedProducts];
                                newP[idx].flashPrice = Number(e.target.value) || 0;
                                setEventFormData({ ...eventFormData, selectedProducts: newP });
                              }}
                              className="w-24 px-2 py-1 bg-white border border-gray-300 rounded-lg text-xs font-black text-red-600 outline-none text-right"
                            />
                            <span className="text-[10px] text-gray-400 font-bold">đ</span>
                          </div>

                          <div className="flex items-center gap-1">
                            <span className="text-[10px] font-bold text-gray-500">SL:</span>
                            <input
                              type="number"
                              min={1}
                              value={p.quantity}
                              onChange={e => {
                                const newP = [...eventFormData.selectedProducts];
                                newP[idx].quantity = Number(e.target.value) || 1;
                                setEventFormData({ ...eventFormData, selectedProducts: newP });
                              }}
                              className="w-16 px-2 py-1 bg-white border border-gray-300 rounded-lg text-xs font-bold text-gray-800 outline-none text-center"
                            />
                          </div>

                          <button
                            type="button"
                            onClick={() => handleRemoveProductFromEvent(p.productId)}
                            className="p-1.5 text-gray-400 hover:text-red-600 rounded-lg cursor-pointer"
                            title="Xóa khỏi sự kiện"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 bg-gray-50 rounded-2xl text-center text-xs text-gray-400">
                    Chưa có sản phẩm nào được chọn. Chọn sản phẩm bên dưới để thêm vào sự kiện.
                  </div>
                )}

                {/* Requirement 11: Chọn sản phẩm từ TOÀN BỘ KHO HÀNG CỦA HỆ THỐNG */}
                <div className="pt-3 border-t border-gray-100 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <span className="text-xs font-black text-gray-800 block uppercase tracking-wider">
                        Chọn sản phẩm từ Toàn bộ kho hàng ({products.length} sản phẩm):
                      </span>
                      <span className="text-[11px] text-gray-500">
                        Tìm theo tên, SKU hoặc lọc danh mục
                      </span>
                    </div>

                    {/* Requirement 11: Thanh tìm kiếm theo tên/SKU và bộ lọc danh mục */}
                    <div className="flex items-center gap-2 flex-wrap">
                      <div className="relative w-52">
                        <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input
                          type="text"
                          placeholder="Tìm tên hoặc SKU..."
                          value={eventProductSearch}
                          onChange={e => setEventProductSearch(e.target.value)}
                          className="w-full pl-8 pr-3 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium outline-none focus:bg-white focus:border-red-500"
                        />
                      </div>

                      <select
                        value={eventCategoryFilter}
                        onChange={e => setEventCategoryFilter(e.target.value)}
                        className="px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold outline-none text-gray-700 cursor-pointer"
                      >
                        <option value="all">Tất cả sản phẩm trong shop ({products.length})</option>
                        {allCategories.map(cat => (
                          <option key={cat} value={cat}>
                            {categoryNameMap[cat] || cat} ({products.filter(p => p.category === cat).length})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Toàn bộ kho hàng (scrollable, no limit) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 max-h-56 overflow-y-auto pr-1">
                    {eventFilteredWarehouseProducts.map(p => {
                      const isAdded = eventFormData.selectedProducts.some(item => String(item.productId) === String(p.id));
                      return (
                        <div
                          key={p.id}
                          className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 transition-all ${
                            isAdded 
                              ? 'border-emerald-300 bg-emerald-50/50' 
                              : 'border-gray-200 bg-white hover:border-red-400 hover:bg-red-50/20'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <img src={p.image} className="w-9 h-9 rounded-lg object-cover shrink-0" />
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-gray-800 truncate">{p.name}</p>
                              <p className="text-[10px] text-gray-400">
                                {p.sku ? `SKU: ${p.sku} • ` : ''}<span className="text-primary-dark font-semibold">{categoryNameMap[p.category] || (p.category?.startsWith('cat-') ? 'Danh mục khác' : p.category)}</span>
                              </p>
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-black text-red-600">{(Number(p.price) || 0).toLocaleString('vi-VN')}đ</span>
                                {p.originalPrice && Number(p.originalPrice) > Number(p.price || 0) && (
                                  <span className="text-[10px] text-gray-400 line-through font-bold">{(Number(p.originalPrice) || 0).toLocaleString('vi-VN')}đ</span>
                                )}
                                <span className="text-[10px] text-gray-500 font-bold">(Kho: {p.totalStock ?? 0})</span>
                              </div>
                            </div>
                          </div>

                          {isAdded ? (
                            <span className="px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-700 text-[10px] font-bold shrink-0 flex items-center gap-1">
                              <Check className="w-3 h-3 stroke-[3]" /> Đã chọn
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleAddProductToEvent(p)}
                              className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold shrink-0 cursor-pointer"
                            >
                              + Thêm
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="flex gap-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsEventModalOpen(false)}
                  className="flex-1 py-3 rounded-2xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs shadow-lg shadow-red-200 cursor-pointer"
                >
                  {editingEventId ? 'Cập nhật sự kiện' : 'Lưu & Kích hoạt sự kiện'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteConfirmEventId && (
        <div className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full shadow-2xl p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-black text-gray-900">Xác nhận xóa sự kiện</h3>
            <p className="text-xs text-gray-600 leading-relaxed">
              Bạn có chắc chắn muốn xóa sự kiện Flash Sale này? Thao tác này không thể hoàn tác.
            </p>
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmEventId(null)}
                className="flex-1 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={confirmDeleteEvent}
                className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs shadow-md cursor-pointer"
              >
                Xóa sự kiện
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
