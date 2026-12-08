import { safeGetItem } from './storage';

export interface ResolvedFlashSaleModes {
  /** Nút màu xanh "Flash Toàn Shop": true = Mở tất cả (bật được cùng lúc cả 2 hình thức), false = Chỉ được chọn 1 hình thức */
  isAllModesEnabled: boolean;
  periodicEnabled: boolean;
  eventsEnabled: boolean;
  activeMode: 'periodic' | 'events' | 'both' | 'none';
}

export function resolveFlashSaleModes(config: any): ResolvedFlashSaleModes {
  let storedMaster: string | null = null;
  let storedPeriodic: string | null = null;
  let storedEvents: string | null = null;
  let storedActiveMode: string | null = null;

  if (typeof window !== 'undefined') {
    try {
      storedMaster = safeGetItem('shop_flashsale_master_enabled');
      storedPeriodic = safeGetItem('shop_flashsale_periodic_enabled');
      storedEvents = safeGetItem('shop_flashsale_events_enabled');
      storedActiveMode = safeGetItem('shop_flashsale_active_mode');
    } catch {
      /* ignore */
    }
  }

  const isAllModesEnabled =
    config?.isMasterEnabled !== undefined
      ? Boolean(config.isMasterEnabled)
      : storedMaster !== null
        ? storedMaster !== 'false'
        : true;

  let periodicEnabled =
    config?.periodicEnabled !== undefined
      ? Boolean(config.periodicEnabled)
      : storedPeriodic !== null
        ? storedPeriodic !== 'false'
        : true;

  let eventsEnabled =
    config?.eventsEnabled !== undefined
      ? Boolean(config.eventsEnabled)
      : storedEvents !== null
        ? storedEvents !== 'false'
        : isAllModesEnabled;

  // Khi chưa bật "Flash Toàn Shop" (isAllModesEnabled === false), chỉ được chọn tối đa 1 hình thức
  if (!isAllModesEnabled) {
    const preferred = config?.activeMode || storedActiveMode;
    if (periodicEnabled && eventsEnabled) {
      if (preferred === 'events') {
        periodicEnabled = false;
      } else {
        eventsEnabled = false;
      }
    } else if (!periodicEnabled && !eventsEnabled) {
      const hasExplicitBothOff =
        (config?.periodicEnabled === false && config?.eventsEnabled === false) ||
        (storedPeriodic === 'false' && storedEvents === 'false');
      if (!hasExplicitBothOff) {
        if (preferred === 'events') {
          eventsEnabled = true;
        } else {
          periodicEnabled = true;
        }
      }
    }
  }

  const activeMode: ResolvedFlashSaleModes['activeMode'] =
    periodicEnabled && eventsEnabled
      ? 'both'
      : periodicEnabled
        ? 'periodic'
        : eventsEnabled
          ? 'events'
          : 'none';

  return {
    isAllModesEnabled,
    periodicEnabled,
    eventsEnabled,
    activeMode
  };
}

export function isFlashSaleEventRunning(evt: any, nowMs: number = Date.now()): boolean {
  if (!evt || evt.active === false) return false;
  if (evt.startTime) {
    const startMs = new Date(evt.startTime).getTime();
    if (Number.isNaN(startMs) || startMs > nowMs) return false;
  }
  if (!evt.endTime) return false;
  const endMs = new Date(evt.endTime).getTime();
  if (Number.isNaN(endMs) || endMs <= nowMs) return false;
  return true;
}

export function isFlashSaleEventUpcoming(evt: any, nowMs: number = Date.now()): boolean {
  if (!evt || evt.active === false || !evt.startTime || !evt.endTime) return false;
  const startMs = new Date(evt.startTime).getTime();
  const endMs = new Date(evt.endTime).getTime();
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) return false;
  return startMs > nowMs && endMs > startMs && endMs > nowMs;
}

export const DEFAULT_PERIODIC_SLOTS = [
  { id: 'slot-1', name: 'Đêm muộn săn deal', startTime: '00:00', endTime: '02:00', enabled: true, repeatDaily: true, discountPercent: 30, productIds: [] },
  { id: 'slot-2', name: 'Khung giờ vàng ngày mới', startTime: '09:00', endTime: '12:00', enabled: true, repeatDaily: true, discountPercent: 25, productIds: [] },
  { id: 'slot-3', name: 'Nghỉ trưa chớp nhoáng', startTime: '12:00', endTime: '15:00', enabled: true, repeatDaily: true, discountPercent: 35, productIds: [] },
  { id: 'slot-4', name: 'Giờ vàng tan trường', startTime: '18:00', endTime: '21:00', enabled: true, repeatDaily: true, discountPercent: 40, productIds: [] },
  { id: 'slot-5', name: 'Sale xả kho trước đêm', startTime: '21:00', endTime: '23:59', enabled: true, repeatDaily: true, discountPercent: 30, productIds: [] },
];

const isRecord = (val: unknown): val is Record<string, any> =>
  Boolean(val) && typeof val === 'object' && !Array.isArray(val);

const parseStoredArray = (key: string): any[] => {
  if (typeof window === 'undefined') return [];
  try {
    const raw = safeGetItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isRecord) : [];
  } catch {
    return [];
  }
};

export interface ComputedFlashSaleSchedule {
  isEnabled: boolean;
  events: any[];
  slots: any[];
  runningEvents: any[];
  activeEvent: any | undefined;
  upcomingEvent: any | undefined;
  currentSlot: any | undefined;
  upcomingSlot: any | undefined;
  eventTargetMs: number;
  slotTargetMs: number;
  effectiveEndMs: number;
  hasActiveOrUpcomingCampaign: boolean;
}

export function computeFlashSaleSchedule(
  config: any,
  modes: ResolvedFlashSaleModes,
  catalogIds: Set<string>,
  nowMs: number = Date.now()
): ComputedFlashSaleSchedule {
  const isLegacyExplicitlyDisabled =
    config?.isActive === false &&
    config?.periodicEnabled === undefined &&
    config?.eventsEnabled === undefined;
  const isEnabled =
    !isLegacyExplicitlyDisabled && (modes.periodicEnabled || modes.eventsEnabled);

  const events = Array.isArray(config?.events)
    ? config.events.filter(isRecord)
    : parseStoredArray('shop_flashsale_events');

  const storedSlots = parseStoredArray('shop_flashsale_daily_slots');
  const slots = Array.isArray(config?.dailySlots)
    ? config.dailySlots.filter(isRecord)
    : (storedSlots.length > 0 ? storedSlots : DEFAULT_PERIODIC_SLOTS);

  if (!isEnabled) {
    return {
      isEnabled: false,
      events,
      slots,
      runningEvents: [],
      activeEvent: undefined,
      upcomingEvent: undefined,
      currentSlot: undefined,
      upcomingSlot: undefined,
      eventTargetMs: 0,
      slotTargetMs: 0,
      effectiveEndMs: 0,
      hasActiveOrUpcomingCampaign: false
    };
  }

  let runningEvents: any[] = [];
  let activeEvent: any | undefined;
  let upcomingEvent: any | undefined;
  let eventTargetMs = 0;

  if (modes.eventsEnabled && events.length > 0) {
    runningEvents = events
      .filter((e: any) => isFlashSaleEventRunning(e, nowMs))
      .sort((a: any, b: any) => new Date(a.endTime).getTime() - new Date(b.endTime).getTime());
    activeEvent = runningEvents[0];

    if (activeEvent) {
      const evEnd = new Date(activeEvent.endTime).getTime();
      if (!Number.isNaN(evEnd) && evEnd > nowMs) {
        eventTargetMs = evEnd;
      }
    } else {
      const upcomingEvents = events
        .filter((e: any) => isFlashSaleEventUpcoming(e, nowMs))
        .sort((a: any, b: any) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
      upcomingEvent = upcomingEvents[0];
      if (upcomingEvent) {
        const evStart = new Date(upcomingEvent.startTime).getTime();
        if (!Number.isNaN(evStart) && evStart > nowMs) {
          eventTargetMs = evStart;
        }
      }
    }
  }

  let currentSlot: any | undefined;
  let upcomingSlot: any | undefined;
  let slotTargetMs = 0;

  if (modes.periodicEnabled && slots.length > 0) {
    const nowDate = new Date(nowMs);
    const curTimeStr = `${String(nowDate.getHours()).padStart(2, '0')}:${String(nowDate.getMinutes()).padStart(2, '0')}`;
    const enabledSlots = slots
      .filter(
        (s: any) =>
          s &&
          s.enabled !== false &&
          typeof s.startTime === 'string' &&
          typeof s.endTime === 'string' &&
          s.startTime < s.endTime &&
          Array.isArray(s.productIds) &&
          s.productIds.some((pid: any) => catalogIds.has(String(pid)))
      )
      .sort((a: any, b: any) => a.startTime.localeCompare(b.startTime));

    currentSlot = enabledSlots.find((s: any) => s.startTime <= curTimeStr && s.endTime > curTimeStr);
    if (currentSlot?.endTime) {
      const [endH, endM] = currentSlot.endTime.split(':').map(Number);
      const slotEndDate = new Date(nowMs);
      slotEndDate.setHours(endH, endM, 0, 0);
      if (slotEndDate.getTime() > nowMs) {
        slotTargetMs = slotEndDate.getTime();
      }
    } else if (enabledSlots.length > 0) {
      const laterTodaySlot = enabledSlots.find((s: any) => s.startTime > curTimeStr);
      const tomorrowRepeatSlot = enabledSlots.find((s: any) => s.repeatDaily !== false);
      upcomingSlot = laterTodaySlot || tomorrowRepeatSlot;

      if (upcomingSlot?.startTime) {
        const [startH, startM] = upcomingSlot.startTime.split(':').map(Number);
        const upcomingStartDate = new Date(nowMs);
        upcomingStartDate.setHours(startH, startM, 0, 0);
        if (upcomingSlot.startTime <= curTimeStr) {
          upcomingStartDate.setDate(upcomingStartDate.getDate() + 1);
        }
        if (upcomingStartDate.getTime() > nowMs) {
          slotTargetMs = upcomingStartDate.getTime();
        }
      }
    }
  }

  const effectiveEndMs =
    eventTargetMs > 0 && slotTargetMs > 0
      ? Math.min(eventTargetMs, slotTargetMs)
      : eventTargetMs > 0
        ? eventTargetMs
        : slotTargetMs > 0
          ? slotTargetMs
          : 0;

  const hasActiveOrUpcomingCampaign = Boolean(
    activeEvent || upcomingEvent || currentSlot || upcomingSlot
  );

  return {
    isEnabled,
    events,
    slots,
    runningEvents,
    activeEvent,
    upcomingEvent,
    currentSlot,
    upcomingSlot,
    eventTargetMs,
    slotTargetMs,
    effectiveEndMs,
    hasActiveOrUpcomingCampaign
  };
}

