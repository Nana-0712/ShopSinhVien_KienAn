import { isVoucherExpired } from './vouchers';

export interface CoinSettings {
  rateMoneyPerCoin: number;
  minCoinsPerOrder: number;
  maxPercentOrderValue: number;
}

export const DEFAULT_COIN_SETTINGS: CoinSettings = {
  rateMoneyPerCoin: 1000,
  minCoinsPerOrder: 50,
  maxPercentOrderValue: 50,
};

export function normalizeCoinSettings(raw?: Partial<CoinSettings> | null): CoinSettings {
  const rate = Math.max(100, Math.round(Number(raw?.rateMoneyPerCoin) || DEFAULT_COIN_SETTINGS.rateMoneyPerCoin));
  const minCoins = Math.max(0, Math.round(raw?.minCoinsPerOrder !== undefined ? Number(raw.minCoinsPerOrder) : DEFAULT_COIN_SETTINGS.minCoinsPerOrder));
  const maxPct = Math.min(100, Math.max(1, Math.round(Number(raw?.maxPercentOrderValue) || DEFAULT_COIN_SETTINGS.maxPercentOrderValue)));
  return {
    rateMoneyPerCoin: Number.isFinite(rate) ? rate : DEFAULT_COIN_SETTINGS.rateMoneyPerCoin,
    minCoinsPerOrder: Number.isFinite(minCoins) ? minCoins : DEFAULT_COIN_SETTINGS.minCoinsPerOrder,
    maxPercentOrderValue: Number.isFinite(maxPct) ? maxPct : DEFAULT_COIN_SETTINGS.maxPercentOrderValue,
  };
}

export function calculateEarnedCoins(orderValue: number, settings?: Partial<CoinSettings> | null): number {
  const cfg = normalizeCoinSettings(settings);
  const amount = Math.max(0, Number(orderValue) || 0);
  if (amount <= 0 || cfg.rateMoneyPerCoin <= 0) return 0;
  return Math.floor(amount / cfg.rateMoneyPerCoin);
}

export function calculateCoinRedemption(
  userCoins: number,
  payableBeforeCoins: number,
  settings?: Partial<CoinSettings> | null
): {
  usable: boolean;
  availableBalance: number;
  maxRedeemableCoins: number;
  minRequiredCoins: number;
  maxPercentOrderValue: number;
  reasonIfDisabled?: string;
} {
  const cfg = normalizeCoinSettings(settings);
  const availableBalance = Math.max(0, Math.floor(Number(userCoins) || 0));
  const payable = Math.max(0, Math.floor(Number(payableBeforeCoins) || 0));

  if (availableBalance <= 0) {
    return {
      usable: false,
      availableBalance: 0,
      maxRedeemableCoins: 0,
      minRequiredCoins: cfg.minCoinsPerOrder,
      maxPercentOrderValue: cfg.maxPercentOrderValue,
      reasonIfDisabled: 'Bạn chưa có xu tích lũy',
    };
  }

  if (availableBalance < cfg.minCoinsPerOrder) {
    return {
      usable: false,
      availableBalance,
      maxRedeemableCoins: 0,
      minRequiredCoins: cfg.minCoinsPerOrder,
      maxPercentOrderValue: cfg.maxPercentOrderValue,
      reasonIfDisabled: `Cần tối thiểu ${cfg.minCoinsPerOrder.toLocaleString('vi-VN')} xu để áp dụng (hiện có ${availableBalance.toLocaleString('vi-VN')} xu)`,
    };
  }

  const maxByPercent = Math.floor((payable * cfg.maxPercentOrderValue) / 100);
  const maxRedeemableCoins = Math.max(0, Math.min(availableBalance, payable, maxByPercent));

  if (maxRedeemableCoins < cfg.minCoinsPerOrder && cfg.minCoinsPerOrder > 0) {
    return {
      usable: false,
      availableBalance,
      maxRedeemableCoins: 0,
      minRequiredCoins: cfg.minCoinsPerOrder,
      maxPercentOrderValue: cfg.maxPercentOrderValue,
      reasonIfDisabled: `Đơn tối thiểu cần đủ mức khấu trừ ${cfg.minCoinsPerOrder.toLocaleString('vi-VN')} xu (tối đa ${cfg.maxPercentOrderValue}% giá trị đơn)`,
    };
  }

  return {
    usable: maxRedeemableCoins > 0,
    availableBalance,
    maxRedeemableCoins,
    minRequiredCoins: cfg.minCoinsPerOrder,
    maxPercentOrderValue: cfg.maxPercentOrderValue,
  };
}

export interface TierThresholds {
  silverMin: number;
  goldMin: number;
  diamondMin: number;
}

export const DEFAULT_TIER_THRESHOLDS: TierThresholds = {
  silverMin: 500000,
  goldMin: 2000000,
  diamondMin: 5000000,
};

export type CustomerTierKey = 'bronze' | 'silver' | 'gold' | 'diamond';

export function resolveCustomerTierKey(totalSpent: number, thresholds?: Partial<TierThresholds> | null): CustomerTierKey {
  const silverMin = Number(thresholds?.silverMin) || DEFAULT_TIER_THRESHOLDS.silverMin;
  const goldMin = Number(thresholds?.goldMin) || DEFAULT_TIER_THRESHOLDS.goldMin;
  const diamondMin = Number(thresholds?.diamondMin) || DEFAULT_TIER_THRESHOLDS.diamondMin;
  const spent = Math.max(0, Number(totalSpent) || 0);
  if (spent >= diamondMin) return 'diamond';
  if (spent >= goldMin) return 'gold';
  if (spent >= silverMin) return 'silver';
  return 'bronze';
}

export function normalizeVoucherCodeList(codes?: any, legacyCode?: any): string[] {
  const result: string[] = [];
  const seen = new Set<string>();
  const pushCode = (raw: any) => {
    const clean = String(raw || '').trim();
    if (!clean) return;
    const upper = clean.toUpperCase();
    if (!seen.has(upper)) {
      seen.add(upper);
      result.push(clean);
    }
  };

  if (Array.isArray(codes)) {
    codes.forEach(pushCode);
  } else if (typeof codes === 'string') {
    pushCode(codes);
  }

  if (result.length === 0 && codes === undefined && typeof legacyCode === 'string') {
    pushCode(legacyCode);
  }

  return result;
}

export interface VietnameseHoliday {
  id: string;
  name: string;
  dateStr: string; // DD/MM
  description: string;
  defaultMessage: string;
  autoRepeatYearly: boolean;
  active: boolean;
  includeVoucher?: boolean;
  voucherCode?: string;
  voucherCodes?: string[];
}

export const DEFAULT_VIETNAMESE_HOLIDAYS: VietnameseHoliday[] = [
  { id: 'tet_duong_lich', name: 'Tết Dương Lịch', dateStr: '01/01', description: 'Chào đón năm mới', defaultMessage: 'Shop Sinh Viên chúc bạn một năm mới an khang thịnh vượng, học tập xuất sắc và luôn rạng ngời!', autoRepeatYearly: true, active: true, includeVoucher: false, voucherCodes: [] },
  { id: 'valentine', name: 'Lễ Tình Nhân (Valentine)', dateStr: '14/02', description: 'Ngày lễ tình yêu', defaultMessage: 'Chúc bạn một ngày Valentine ngọt ngào, ấm áp bên người thương và ngập tràn hạnh phúc!', autoRepeatYearly: true, active: true, includeVoucher: false, voucherCodes: [] },
  { id: 'quoc_te_phu_nu', name: 'Quốc Tế Phụ Nữ 8/3', dateStr: '08/03', description: 'Tôn vinh phái đẹp', defaultMessage: 'Chúc các bạn nữ của Shop Sinh Viên luôn xinh đẹp, tự tin, rạng rỡ và luôn được yêu thương!', autoRepeatYearly: true, active: true, includeVoucher: false, voucherCodes: [] },
  { id: 'giai_phong_lao_dong', name: 'Đại Lễ 30/4 - 1/5', dateStr: '30/04', description: 'Nghỉ lễ Giải Phóng & Quốc Tế Lao Động', defaultMessage: 'Chúc bạn có một kỳ nghỉ lễ 30/4 - 1/5 thật vui vẻ, thư giãn và trọn vẹn bên gia đình!', autoRepeatYearly: true, active: true, includeVoucher: false, voucherCodes: [] },
  { id: 'trung_thu', name: 'Tết Trung Thu', dateStr: '15/08', description: 'Tết Trung Thu đoàn viên', defaultMessage: 'Trung Thu sum vầy, chúc bạn có những giây phút ấm áp bên người thân và nhận được nhiều niềm vui!', autoRepeatYearly: true, active: true, includeVoucher: false, voucherCodes: [] },
  { id: 'phu_nu_viet_nam', name: 'Ngày Phụ Nữ Việt Nam 20/10', dateStr: '20/10', description: 'Chúc mừng phụ nữ Việt Nam', defaultMessage: 'Gửi ngàn lời chúc ngọt ngào nhất tới bạn nữ dễ thương của Shop Sinh Viên! Luôn mỉm cười bạn nhé.', autoRepeatYearly: true, active: true, includeVoucher: false, voucherCodes: [] },
  { id: 'nha_giao_viet_nam', name: 'Ngày Nhà Giáo VN 20/11', dateStr: '20/11', description: 'Tri ân thầy cô giáo', defaultMessage: 'Tri ân ngày Nhà giáo Việt Nam 20/11, chúc bạn luôn giữ vững tinh thần ham học và đạt nhiều điểm 10!', autoRepeatYearly: true, active: true, includeVoucher: false, voucherCodes: [] },
  { id: 'giang_sinh', name: 'Lễ Giáng Sinh (Noel)', dateStr: '24/12', description: 'Đêm Giáng Sinh an lành', defaultMessage: 'Merry Christmas! Chúc bạn một mùa Giáng Sinh ấm áp, an lành và hạnh phúc bên những người thân yêu!', autoRepeatYearly: true, active: true, includeVoucher: false, voucherCodes: [] },
];

export interface GreetingCardsConfig {
  milestones: {
    enabled: boolean;
    selectedYears: number[];
    voucherCode: string;
    voucherCodes: string[];
    message: string;
    updatedAt?: string;
  };
  birthday: {
    enabled: boolean;
    voucherCode: string;
    voucherCodes: string[];
    message: string;
    updatedAt?: string;
  };
  vipUpgrade: {
    silver: { enabled: boolean; title: string; voucher: string; voucherCodes: string[]; message: string; updatedAt?: string };
    gold: { enabled: boolean; title: string; voucher: string; voucherCodes: string[]; message: string; updatedAt?: string };
    diamond: { enabled: boolean; title: string; voucher: string; voucherCodes: string[]; message: string; updatedAt?: string };
  };
  holidays: {
    enabled: boolean;
    holidaysList: VietnameseHoliday[];
    selectedHolidayId?: string;
    defaultVoucherCode?: string;
    holidaySettings: Record<string, { enabled?: boolean; includeVoucher?: boolean; voucherCode?: string; voucherCodes?: string[]; customMessage?: string }>;
    updatedAt?: string;
  };
}

export const DEFAULT_GREETING_CARDS_CONFIG: GreetingCardsConfig = {
  milestones: {
    enabled: true,
    selectedYears: [1, 2],
    voucherCode: '',
    voucherCodes: [],
    message: 'Cảm ơn bạn đã luôn tin tưởng và đồng hành cùng Shop Sinh Viên trong suốt thời gian qua! Tặng bạn món quà nhỏ kèm mã ưu đãi nhé.',
  },
  birthday: {
    enabled: true,
    voucherCode: '',
    voucherCodes: [],
    message: 'Chúc mừng sinh nhật bạn! Chúc bạn thêm tuổi mới thật nhiều niềm vui, luôn rạng rỡ và đạt được mọi ước mơ. Shop gửi tặng bạn món quà sinh nhật ấm áp!',
  },
  vipUpgrade: {
    silver: {
      enabled: true,
      title: 'Thiệp Vinh Danh Thành Viên Bạc (Silver VIP)',
      voucher: '',
      voucherCodes: [],
      message: 'Chúc mừng bạn đã chính thức thăng hạng Thành viên Bạc (Silver VIP)! Cảm ơn bạn đã luôn tin tưởng và ủng hộ Shop Sinh Viên. Hãy sử dụng mã ưu đãi quà tặng này cho đơn hàng tiếp theo nhé.',
    },
    gold: {
      enabled: true,
      title: 'Thiệp Vinh Danh Thành Viên Vàng (Gold VIP)',
      voucher: '',
      voucherCodes: [],
      message: 'Nhiệt liệt chúc mừng bạn đã thăng hạng Thành viên Vàng (Gold VIP)! Sự đồng hành của bạn là niềm vinh hạnh lớn của shop. Tặng bạn mã ưu đãi VIP Vàng cực hấp dẫn!',
    },
    diamond: {
      enabled: true,
      title: 'Thiệp Vinh Danh Thành Viên Kim Cương (Diamond VIP)',
      voucher: '',
      voucherCodes: [],
      message: 'Trân trọng chúc mừng khách hàng VIP Kim Cương (Diamond VIP) quý giá nhất của Shop Sinh Viên! Bạn chính là vị khách đặc biệt nhất với những đặc quyền và mã ưu đãi tri ân độc quyền.',
    },
  },
  holidays: {
    enabled: true,
    holidaysList: DEFAULT_VIETNAMESE_HOLIDAYS,
    selectedHolidayId: 'quoc_te_phu_nu',
    defaultVoucherCode: '',
    holidaySettings: {},
  },
};

export function normalizeGreetingCardsConfig(raw?: any): GreetingCardsConfig {
  const src = raw && typeof raw === 'object' ? raw : {};
  const ms = src.milestones && typeof src.milestones === 'object' ? src.milestones : {};
  const bd = src.birthday && typeof src.birthday === 'object' ? src.birthday : {};
  const vip = src.vipUpgrade && typeof src.vipUpgrade === 'object' ? src.vipUpgrade : {};
  const hol = src.holidays && typeof src.holidays === 'object' ? src.holidays : {};

  const rawSettings = hol.holidaySettings && typeof hol.holidaySettings === 'object' ? hol.holidaySettings : {};
  const rawHolidaysList = Array.isArray(hol.holidaysList) && hol.holidaysList.length > 0
    ? hol.holidaysList.filter((h: any) => h && typeof h.id === 'string' && typeof h.name === 'string')
    : DEFAULT_VIETNAMESE_HOLIDAYS;

  const holidaysList: VietnameseHoliday[] = rawHolidaysList.map((h: any) => {
    const hSetting = rawSettings[h.id] || {};
    const hCodes = normalizeVoucherCodeList(
      h.voucherCodes !== undefined ? h.voucherCodes : hSetting.voucherCodes,
      h.voucherCode || hSetting.voucherCode
    );
    const hasIncludeFlag = h.includeVoucher !== undefined ? Boolean(h.includeVoucher) : (hSetting.includeVoucher !== undefined ? Boolean(hSetting.includeVoucher) : hCodes.length > 0);
    return {
      id: String(h.id),
      name: String(h.name),
      dateStr: String(h.dateStr || '01/01'),
      description: String(h.description || ''),
      defaultMessage: String(h.defaultMessage || ''),
      autoRepeatYearly: h.autoRepeatYearly !== false,
      active: h.active !== false,
      includeVoucher: hasIncludeFlag,
      voucherCode: hCodes[0] || '',
      voucherCodes: hasIncludeFlag ? hCodes : [],
    };
  });

  const normalizedHolidaySettings: Record<string, { enabled?: boolean; includeVoucher?: boolean; voucherCode?: string; voucherCodes?: string[]; customMessage?: string }> = {};
  Object.keys(rawSettings).forEach((hid) => {
    const entry = rawSettings[hid] || {};
    const codes = normalizeVoucherCodeList(entry.voucherCodes, entry.voucherCode);
    const inc = entry.includeVoucher !== undefined ? Boolean(entry.includeVoucher) : codes.length > 0;
    normalizedHolidaySettings[hid] = {
      enabled: entry.enabled !== undefined ? Boolean(entry.enabled) : true,
      includeVoucher: inc,
      voucherCode: inc ? (codes[0] || '') : '',
      voucherCodes: inc ? codes : [],
      customMessage: typeof entry.customMessage === 'string' ? entry.customMessage : '',
    };
  });

  const msCodes = normalizeVoucherCodeList(ms.voucherCodes, ms.voucherCode);
  const bdCodes = normalizeVoucherCodeList(bd.voucherCodes, bd.voucherCode);
  const silverCodes = normalizeVoucherCodeList(vip.silver?.voucherCodes, vip.silver?.voucher);
  const goldCodes = normalizeVoucherCodeList(vip.gold?.voucherCodes, vip.gold?.voucher);
  const diamondCodes = normalizeVoucherCodeList(vip.diamond?.voucherCodes, vip.diamond?.voucher);

  return {
    milestones: {
      enabled: ms.enabled !== undefined ? Boolean(ms.enabled) : DEFAULT_GREETING_CARDS_CONFIG.milestones.enabled,
      selectedYears: Array.isArray(ms.selectedYears) && ms.selectedYears.length > 0
        ? ms.selectedYears.map((n: any) => Number(n)).filter((n: number) => Number.isFinite(n) && n > 0)
        : DEFAULT_GREETING_CARDS_CONFIG.milestones.selectedYears,
      voucherCode: msCodes[0] || '',
      voucherCodes: msCodes,
      message: typeof ms.message === 'string' && ms.message.trim() ? ms.message : DEFAULT_GREETING_CARDS_CONFIG.milestones.message,
      updatedAt: ms.updatedAt,
    },
    birthday: {
      enabled: bd.enabled !== undefined ? Boolean(bd.enabled) : DEFAULT_GREETING_CARDS_CONFIG.birthday.enabled,
      voucherCode: bdCodes[0] || '',
      voucherCodes: bdCodes,
      message: typeof bd.message === 'string' && bd.message.trim() ? bd.message : DEFAULT_GREETING_CARDS_CONFIG.birthday.message,
      updatedAt: bd.updatedAt,
    },
    vipUpgrade: {
      silver: {
        enabled: vip.silver?.enabled !== undefined ? Boolean(vip.silver.enabled) : true,
        title: typeof vip.silver?.title === 'string' && vip.silver.title.trim() ? vip.silver.title : DEFAULT_GREETING_CARDS_CONFIG.vipUpgrade.silver.title,
        voucher: silverCodes[0] || '',
        voucherCodes: silverCodes,
        message: typeof vip.silver?.message === 'string' && vip.silver.message.trim() ? vip.silver.message : DEFAULT_GREETING_CARDS_CONFIG.vipUpgrade.silver.message,
        updatedAt: vip.silver?.updatedAt,
      },
      gold: {
        enabled: vip.gold?.enabled !== undefined ? Boolean(vip.gold.enabled) : true,
        title: typeof vip.gold?.title === 'string' && vip.gold.title.trim() ? vip.gold.title : DEFAULT_GREETING_CARDS_CONFIG.vipUpgrade.gold.title,
        voucher: goldCodes[0] || '',
        voucherCodes: goldCodes,
        message: typeof vip.gold?.message === 'string' && vip.gold.message.trim() ? vip.gold.message : DEFAULT_GREETING_CARDS_CONFIG.vipUpgrade.gold.message,
        updatedAt: vip.gold?.updatedAt,
      },
      diamond: {
        enabled: vip.diamond?.enabled !== undefined ? Boolean(vip.diamond.enabled) : true,
        title: typeof vip.diamond?.title === 'string' && vip.diamond.title.trim() ? vip.diamond.title : DEFAULT_GREETING_CARDS_CONFIG.vipUpgrade.diamond.title,
        voucher: diamondCodes[0] || '',
        voucherCodes: diamondCodes,
        message: typeof vip.diamond?.message === 'string' && vip.diamond.message.trim() ? vip.diamond.message : DEFAULT_GREETING_CARDS_CONFIG.vipUpgrade.diamond.message,
        updatedAt: vip.diamond?.updatedAt,
      },
    },
    holidays: {
      enabled: hol.enabled !== undefined ? Boolean(hol.enabled) : true,
      holidaysList,
      selectedHolidayId: typeof hol.selectedHolidayId === 'string' ? hol.selectedHolidayId : holidaysList[0]?.id,
      defaultVoucherCode: typeof hol.defaultVoucherCode === 'string' ? hol.defaultVoucherCode : '',
      holidaySettings: normalizedHolidaySettings,
      updatedAt: hol.updatedAt,
    },
  };
}

export interface BirthdayEditEligibility {
  canEdit: boolean;
  hasSavedBirthday: boolean;
  remainingEdits: number;
  lastChangedYmd: string | null;
  lastChangedDisplay: string | null;
  nextAllowedYmd: string | null;
  nextAllowedDisplay: string | null;
}

export function formatLocalYmd(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatYmdToDdMmYyyy(ymd?: string | null): string | null {
  if (!ymd || typeof ymd !== 'string') return null;
  const match = ymd.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!match) return null;
  const year = match[1];
  const month = match[2].padStart(2, '0');
  const day = match[3].padStart(2, '0');
  return `${day}/${month}/${year}`;
}

export function computeNextYearlyDateYmd(fromDate: Date = new Date()): string {
  const nextYear = fromDate.getFullYear() + 1;
  const month = fromDate.getMonth() + 1;
  const day = fromDate.getDate();
  const maxDayInMonth = new Date(nextYear, month, 0).getDate();
  const clampedDay = Math.min(day, maxDayInMonth);
  return `${nextYear}-${String(month).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

function normalizeYmdInput(val: any): string | null {
  if (!val) return null;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return null;
    const match = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (match) {
      return `${match[1]}-${match[2].padStart(2, '0')}-${match[3].padStart(2, '0')}`;
    }
  }
  const d = toValidDate(val);
  return d ? formatLocalYmd(d) : null;
}

export function getBirthdayEditEligibility(
  user: any,
  now: Date = new Date()
): BirthdayEditEligibility {
  const hasSavedBirthday = Boolean(user?.birthday && String(user.birthday).trim());
  const lastChangedYmd = normalizeYmdInput(user?.birthdayLastChangedAt);
  let nextAllowedYmd = normalizeYmdInput(user?.birthdayNextChangeAt);

  if (!nextAllowedYmd && lastChangedYmd) {
    const [yStr, mStr, dStr] = lastChangedYmd.split('-');
    const changedDate = new Date(Number(yStr), Number(mStr) - 1, Number(dStr));
    if (!Number.isNaN(changedDate.getTime())) {
      nextAllowedYmd = computeNextYearlyDateYmd(changedDate);
    }
  }

  const todayYmd = formatLocalYmd(now);
  const canEdit = !nextAllowedYmd || todayYmd >= nextAllowedYmd;

  return {
    canEdit,
    hasSavedBirthday,
    remainingEdits: canEdit ? 1 : 0,
    lastChangedYmd,
    lastChangedDisplay: formatYmdToDdMmYyyy(lastChangedYmd),
    nextAllowedYmd,
    nextAllowedDisplay: formatYmdToDdMmYyyy(nextAllowedYmd),
  };
}

export function hasReceivedBirthdayVoucherForYear(
  user: any,
  seenKeys: string[] = [],
  year: number = new Date().getFullYear(),
  extraClaimedYears: number[] = []
): boolean {
  const birthdayKey = `birthday_${year}`;
  if (Array.isArray(seenKeys) && seenKeys.includes(birthdayKey)) {
    return true;
  }
  if (Array.isArray(user?.seenGreetingKeys) && user.seenGreetingKeys.includes(birthdayKey)) {
    return true;
  }
  const userClaimed = Array.isArray(user?.birthdayVoucherClaimedYears)
    ? user.birthdayVoucherClaimedYears.map((y: any) => Number(y))
    : [];
  if (userClaimed.includes(year)) {
    return true;
  }
  if (Array.isArray(extraClaimedYears) && extraClaimedYears.map(Number).includes(year)) {
    return true;
  }
  return false;
}

export interface PendingGreetingLetter {
  greetingKey: string;
  cardType: 'birthday' | 'milestone' | 'vip_upgrade' | 'holiday';
  occasionLabel: string;
  title: string;
  recipientName: string;
  message: string;
  vouchers: any[];
}

export function parseMonthDayFromDateInput(val?: any): { month: number; day: number } | null {
  if (!val || typeof val !== 'string') return null;
  const s = val.trim();
  if (!s) return null;
  // YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const m = parseInt(isoMatch[2], 10);
    const d = parseInt(isoMatch[3], 10);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) return { month: m, day: d };
  }
  // DD/MM/YYYY or DD-MM-YYYY or DD/MM
  const vnMatch = s.match(/^(\d{1,2})[-/](\d{1,2})(?:[-/](\d{4}))?$/);
  if (vnMatch) {
    const d = parseInt(vnMatch[1], 10);
    const m = parseInt(vnMatch[2], 10);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) return { month: m, day: d };
  }
  return null;
}

function toValidDate(val: any): Date | null {
  if (!val) return null;
  if (val instanceof Date && !Number.isNaN(val.getTime())) return val;
  if (typeof val?.toDate === 'function') {
    const d = val.toDate();
    return d instanceof Date && !Number.isNaN(d.getTime()) ? d : null;
  }
  if (typeof val?.seconds === 'number') {
    const d = new Date(val.seconds * 1000);
    return !Number.isNaN(d.getTime()) ? d : null;
  }
  const d = new Date(val);
  return !Number.isNaN(d.getTime()) ? d : null;
}

function collectEligibleVouchers(
  vouchers: any[],
  configuredCodes?: string | string[],
  fallbackAudienceFilter?: (v: any) => boolean,
  hasExplicitConfig?: boolean,
  strictAudiencePredicate?: (v: any) => boolean
): any[] {
  const activeValid = (vouchers || []).filter((v) => v && v.code && v.status !== 'inactive' && !isVoucherExpired(v));
  const map = new Map<string, any>();

  const codesList = normalizeVoucherCodeList(configuredCodes);
  codesList.forEach((rawCode) => {
    const normalized = rawCode.trim().toUpperCase();
    const matched = activeValid.find((v) => String(v.code || '').trim().toUpperCase() === normalized);
    if (matched && (!strictAudiencePredicate || strictAudiencePredicate(matched))) {
      map.set(normalized, matched);
    }
  });

  if (codesList.length === 0 && !hasExplicitConfig && fallbackAudienceFilter) {
    activeValid.forEach((v) => {
      if (fallbackAudienceFilter(v)) {
        const c = String(v.code || '').trim().toUpperCase();
        if (!map.has(c)) map.set(c, v);
      }
    });
  }

  return Array.from(map.values());
}

export function resolveNextUnseenGreetingLetter(params: {
  user: any;
  orders: any[];
  vouchers: any[];
  greetingConfig: GreetingCardsConfig;
  tierThresholds?: TierThresholds;
  seenKeys: string[];
  claimedBirthdayYears?: number[];
  now?: Date;
}): PendingGreetingLetter | null {
  const {
    user,
    orders,
    vouchers,
    greetingConfig,
    tierThresholds,
    seenKeys,
    claimedBirthdayYears = [],
    now = new Date(),
  } = params;
  if (!user || !user.uid || user.uid === 'guest') return null;

  const seenSet = new Set(seenKeys || []);
  const recipientName = String(user.name || user.displayName || 'Bạn').trim() || 'Bạn';
  const todayMonth = now.getMonth() + 1;
  const todayDay = now.getDate();
  const todayYear = now.getFullYear();

  // 1. Sinh nhật khách hàng (đúng ngày/tháng sinh & chưa nhận voucher sinh nhật trong năm nay)
  if (greetingConfig.birthday.enabled) {
    const bday = parseMonthDayFromDateInput(user.birthday);
    const key = `birthday_${todayYear}`;
    const alreadyClaimedThisYear = hasReceivedBirthdayVoucherForYear(
      user,
      seenKeys,
      todayYear,
      claimedBirthdayYears
    );
    if (bday && bday.month === todayMonth && bday.day === todayDay && !alreadyClaimedThisYear) {
      const bdCodes = normalizeVoucherCodeList(greetingConfig.birthday.voucherCodes, greetingConfig.birthday.voucherCode);
      const attached = collectEligibleVouchers(
        vouchers,
        bdCodes,
        (v) => v.targetAudience === 'birthday',
        Boolean(greetingConfig.birthday.updatedAt)
      );
      return {
        greetingKey: key,
        cardType: 'birthday',
        occasionLabel: 'Chúc Mừng Sinh Nhật',
        title: `Chúc Mừng Sinh Nhật ${recipientName}!`,
        recipientName,
        message: greetingConfig.birthday.message,
        vouchers: attached,
      };
    }
  }

  // 2. Chúc mừng mùa lễ Việt Nam (lặp lại hàng năm)
  if (greetingConfig.holidays.enabled !== false) {
    const activeHolidays = (greetingConfig.holidays.holidaysList || []).filter((h) => h && h.active !== false);
    for (const h of activeHolidays) {
      const parsed = parseMonthDayFromDateInput(h.dateStr);
      if (!parsed || parsed.month !== todayMonth || parsed.day !== todayDay) continue;
      const hCfg = greetingConfig.holidays.holidaySettings?.[h.id];
      if (hCfg?.enabled === false) continue;
      const key = `holiday_${h.id}_${todayYear}`;
      if (seenSet.has(key)) continue;
      const msg = (hCfg?.customMessage && hCfg.customMessage.trim()) ? hCfg.customMessage : h.defaultMessage;
      const holidayCodes = normalizeVoucherCodeList(
        hCfg?.voucherCodes !== undefined ? hCfg.voucherCodes : h.voucherCodes,
        hCfg?.voucherCode || h.voucherCode
      );
      const shouldAttachVoucher = hCfg?.includeVoucher !== undefined
        ? Boolean(hCfg.includeVoucher)
        : (h.includeVoucher !== undefined ? Boolean(h.includeVoucher) : holidayCodes.length > 0);
      const attached = shouldAttachVoucher && holidayCodes.length > 0
        ? collectEligibleVouchers(vouchers, holidayCodes, undefined, true)
        : [];
      return {
        greetingKey: key,
        cardType: 'holiday',
        occasionLabel: h.name,
        title: `Chúc Mừng ${h.name}`,
        recipientName,
        message: msg,
        vouchers: attached,
      };
    }
  }

  // 3. Thăng hạng thành viên VIP (Bạc, Vàng, Kim Cương)
  const completedSpent = (orders || []).reduce((sum, o) => {
    if (!o || String(o.userId || '') !== String(user.uid)) return sum;
    if (o.status !== 'Đã giao' && o.status !== 'Đã giao hàng' && o.status !== 'Đã giao đơn hàng') return sum;
    return sum + (Number(o.total) || 0);
  }, 0);
  const tierKey = resolveCustomerTierKey(completedSpent, tierThresholds);
  if (tierKey === 'silver' || tierKey === 'gold' || tierKey === 'diamond') {
    const vipCfg = greetingConfig.vipUpgrade[tierKey];
    const key = `vip_upgrade_${tierKey}`;
    if (vipCfg && vipCfg.enabled !== false && !seenSet.has(key)) {
      const vipCodes = normalizeVoucherCodeList(vipCfg.voucherCodes, vipCfg.voucher);
      const attached = collectEligibleVouchers(
        vouchers,
        vipCodes,
        (v) => v.targetAudience === tierKey,
        Boolean(vipCfg.updatedAt)
      );
      const tierLabel = tierKey === 'diamond' ? 'Hội Viên Kim Cương' : tierKey === 'gold' ? 'Hội Viên Vàng' : 'Hội Viên Bạc';
      return {
        greetingKey: key,
        cardType: 'vip_upgrade',
        occasionLabel: `Vinh Danh ${tierLabel}`,
        title: vipCfg.title,
        recipientName,
        message: vipCfg.message,
        vouchers: attached,
      };
    }
  }

  // 4. Tri ân kỷ niệm gắn bó (1 năm, 2 năm, 3 năm, 5 năm)
  if (greetingConfig.milestones.enabled) {
    const createdDate = toValidDate(user.createdAt);
    if (createdDate) {
      const yearsDiff = todayYear - createdDate.getFullYear();
      const sameDay = createdDate.getMonth() + 1 === todayMonth && createdDate.getDate() === todayDay;
      const selectedYears = greetingConfig.milestones.selectedYears || [];
      const key = `milestone_${yearsDiff}y_${todayYear}`;
      if (yearsDiff >= 1 && sameDay && selectedYears.includes(yearsDiff) && !seenSet.has(key)) {
        const msCodes = normalizeVoucherCodeList(greetingConfig.milestones.voucherCodes, greetingConfig.milestones.voucherCode);
        const attached = collectEligibleVouchers(
          vouchers,
          msCodes,
          (v) => v.targetAudience === 'anniversary' && (!v.anniversaryYears || Number(v.anniversaryYears) === yearsDiff),
          Boolean(greetingConfig.milestones.updatedAt),
          (v) => v.targetAudience !== 'anniversary' || !v.anniversaryYears || Number(v.anniversaryYears) === yearsDiff
        );
        return {
          greetingKey: key,
          cardType: 'milestone',
          occasionLabel: `Kỷ Niệm ${yearsDiff} Năm Gắn Bó`,
          title: `Tri Ân ${yearsDiff} Năm Đồng Hành Cùng Shop Sinh Viên`,
          recipientName,
          message: greetingConfig.milestones.message,
          vouchers: attached,
        };
      }
    }
  }

  return null;
}
