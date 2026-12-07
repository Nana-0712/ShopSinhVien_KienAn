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
    if (!Number.isNaN(startMs) && startMs > nowMs) return false;
  }
  if (evt.endTime) {
    const endMs = new Date(evt.endTime).getTime();
    if (!Number.isNaN(endMs) && endMs < nowMs) return false;
  }
  return true;
}
