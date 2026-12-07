const memoryFallback = new Map<string, string>();

export const safeGetItem = (key: string): string | null => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(key);
    }
  } catch {
    // Fallback to in-memory storage when 3rd-party iframe blocks localStorage
  }
  return memoryFallback.has(key) ? (memoryFallback.get(key) ?? null) : null;
};

export const safeSetItem = (key: string, value: string): void => {
  memoryFallback.set(key, value);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Ignore SecurityError / QuotaExceededError in restricted browser environments
  }
};

export const safeRemoveItem = (key: string): void => {
  memoryFallback.delete(key);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore SecurityError in restricted browser environments
  }
};

export const isPlainObject = (value: unknown): value is Record<string, any> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const safeGetJsonArray = <T = any>(
  key: string,
  fallback: T[] = [],
  itemGuard?: (item: unknown) => item is T
): T[] => {
  try {
    const raw = safeGetItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return fallback;
    return itemGuard ? parsed.filter(itemGuard) : (parsed as T[]);
  } catch {
    return fallback;
  }
};

export const safeGetJsonObject = <T extends Record<string, any>>(
  key: string,
  fallback: T
): T => {
  try {
    const raw = safeGetItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!isPlainObject(parsed)) return fallback;
    return parsed as T;
  } catch {
    return fallback;
  }
};

