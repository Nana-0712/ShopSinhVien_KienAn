import {
  DEFAULT_DISTANCE_SHIPPING_CONFIG,
  DEFAULT_PICKUP_ADDRESS,
  DEFAULT_SHIPPING_CONFIG,
  DistanceShippingConfig,
  DistanceZoneRule,
  ShippingConfig,
  ShippingZoneKey,
  ShopPickupAddress
} from '../types/shipping';
import { isPlainObject, safeGetJsonObject } from './storage';

export interface CustomerShippingAddressInput {
  province?: string;
  city?: string;
  district?: string;
  ward?: string;
  address?: string;
  lat?: number;
  lng?: number;
}

export interface ShippingDistanceEvaluation {
  status: 'disabled' | 'incomplete' | 'exact_coords' | 'simulated_region';
  zone: ShippingZoneKey | null;
  zoneLabel: string;
  isWithinFreeRadius: boolean;
  freeRadiusKm: number;
  exactDistanceKm: number | null;
  surchargeFee: number;
  explanation: string;
  shopAddressLabel: string;
  customerAddressLabel: string;
}

type VietnamRegion = 'north' | 'central' | 'south';

const stripDiacritics = (raw: string): string =>
  String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[-_,./]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export const isPlaceholderLocationName = (raw?: string): boolean => {
  const norm = stripDiacritics(raw || '');
  if (!norm) return true;
  return (
    norm.includes('khac ghi ro') ||
    norm.includes('trung tam') ||
    norm.includes('khu vuc 1') ||
    norm.includes('khu vuc 2') ||
    norm === 'phuong xa khu vuc'
  );
};

export const normalizeAdminName = (
  raw: string | undefined,
  level: 'province' | 'district' | 'ward'
): string => {
  let s = stripDiacritics(raw || '');
  if (!s) return '';

  if (level === 'province') {
    s = s
      .replace(/^(thanh pho|tp|tinh)\s+/i, '')
      .trim();
    if (s === 'hcm' || s === 'tp hcm' || s === 'sai gon') s = 'ho chi minh';
    if (s === 'hn') s = 'ha noi';
    if (s === 'hp') s = 'hai phong';
    if (s === 'hue') s = 'thua thien hue';
    if (s === 'br vt' || s === 'vung tau') s = 'ba ria vung tau';
    return s;
  }

  if (level === 'district') {
    s = s
      .replace(/^(quan|huyen|thi xa|thanh pho|tp|q|h|tx)\s+/i, '')
      .trim();
  } else {
    s = s
      .replace(/^(phuong|xa|thi tran|p|x|tt)\s+/i, '')
      .trim();
  }

  // Chuẩn hóa số có số 0 đứng đầu: "01" -> "1"
  s = s.replace(/\b0+(\d+)\b/g, '$1');
  return s;
};

const PROVINCE_REGION_MAP: Record<string, VietnamRegion> = {
  // Miền Bắc
  'ha noi': 'north',
  'hai phong': 'north',
  'quang ninh': 'north',
  'hai duong': 'north',
  'hung yen': 'north',
  'bac ninh': 'north',
  'vinh phuc': 'north',
  'ha nam': 'north',
  'nam dinh': 'north',
  'thai binh': 'north',
  'ninh binh': 'north',
  'thai nguyen': 'north',
  'phu tho': 'north',
  'bac giang': 'north',
  'hoa binh': 'north',
  'son la': 'north',
  'dien bien': 'north',
  'lai chau': 'north',
  'lao cai': 'north',
  'yen bai': 'north',
  'ha giang': 'north',
  'cao bang': 'north',
  'bac kan': 'north',
  'tuyen quang': 'north',
  'lang son': 'north',

  // Miền Trung & Tây Nguyên
  'thanh hoa': 'central',
  'nghe an': 'central',
  'ha tinh': 'central',
  'quang binh': 'central',
  'quang tri': 'central',
  'thua thien hue': 'central',
  'da nang': 'central',
  'quang nam': 'central',
  'quang ngai': 'central',
  'binh dinh': 'central',
  'phu yen': 'central',
  'khanh hoa': 'central',
  'ninh thuan': 'central',
  'binh thuan': 'central',
  'kon tum': 'central',
  'gia lai': 'central',
  'dak lak': 'central',
  'dak nong': 'central',
  'lam dong': 'central',

  // Miền Nam
  'ho chi minh': 'south',
  'binh duong': 'south',
  'dong nai': 'south',
  'ba ria vung tau': 'south',
  'tay ninh': 'south',
  'binh phuoc': 'south',
  'long an': 'south',
  'tien giang': 'south',
  'ben tre': 'south',
  'tra vinh': 'south',
  'vinh long': 'south',
  'dong thap': 'south',
  'an giang': 'south',
  'kien giang': 'south',
  'can tho': 'south',
  'hau giang': 'south',
  'soc trang': 'south',
  'bac lieu': 'south',
  'ca mau': 'south'
};

export const getProvinceRegion = (provinceName?: string): VietnamRegion | null => {
  const norm = normalizeAdminName(provinceName, 'province');
  if (!norm) return null;
  if (PROVINCE_REGION_MAP[norm]) return PROVINCE_REGION_MAP[norm];
  for (const [key, region] of Object.entries(PROVINCE_REGION_MAP)) {
    if (norm.includes(key) || key.includes(norm)) return region;
  }
  return null;
};

export const resolveEffectivePickupAddress = (shippingConfig?: ShippingConfig): ShopPickupAddress => {
  const fromConfig = shippingConfig?.pickupAddress;
  if (fromConfig && isPlainObject(fromConfig) && (fromConfig.city || fromConfig.district || fromConfig.ward)) {
    return {
      ...DEFAULT_PICKUP_ADDRESS,
      ...fromConfig
    };
  }
  const fromStorage = safeGetJsonObject<Partial<ShopPickupAddress>>('shop_pickup_address', {});
  if (fromStorage && (fromStorage.city || fromStorage.district || fromStorage.ward)) {
    return {
      ...DEFAULT_PICKUP_ADDRESS,
      ...fromStorage
    };
  }
  return { ...DEFAULT_PICKUP_ADDRESS };
};

export const resolveEffectiveDistanceConfig = (shippingConfig?: ShippingConfig): DistanceShippingConfig => {
  const raw = shippingConfig?.distanceShipping;
  if (!raw || !isPlainObject(raw)) {
    return {
      ...DEFAULT_DISTANCE_SHIPPING_CONFIG,
      zoneRules: DEFAULT_DISTANCE_SHIPPING_CONFIG.zoneRules.map(r => ({ ...r }))
    };
  }
  const incomingRules = Array.isArray(raw.zoneRules) ? raw.zoneRules : [];
  const mergedRules: DistanceZoneRule[] = DEFAULT_DISTANCE_SHIPPING_CONFIG.zoneRules.map(defRule => {
    const matched = incomingRules.find(r => r && r.zone === defRule.zone);
    return matched
      ? {
          ...defRule,
          ...matched,
          surchargeFee: Math.max(0, Number(matched.surchargeFee) || 0)
        }
      : { ...defRule };
  });

  return {
    enabled: raw.enabled !== undefined ? Boolean(raw.enabled) : DEFAULT_DISTANCE_SHIPPING_CONFIG.enabled,
    freeRadiusKm: Number(raw.freeRadiusKm) > 0 ? Number(raw.freeRadiusKm) : DEFAULT_DISTANCE_SHIPPING_CONFIG.freeRadiusKm,
    includeSameDistrictInFreeRadius: Boolean(raw.includeSameDistrictInFreeRadius),
    zoneRules: mergedRules
  };
};

export const mergeShippingConfig = (rawConfig?: any): ShippingConfig => {
  if (!rawConfig || !isPlainObject(rawConfig)) {
    return {
      ...DEFAULT_SHIPPING_CONFIG,
      pickupAddress: resolveEffectivePickupAddress(DEFAULT_SHIPPING_CONFIG),
      distanceShipping: resolveEffectiveDistanceConfig(DEFAULT_SHIPPING_CONFIG)
    };
  }
  const base: ShippingConfig = {
    ...DEFAULT_SHIPPING_CONFIG,
    ...rawConfig,
    methods: Array.isArray(rawConfig.methods) && rawConfig.methods.length > 0 ? rawConfig.methods : DEFAULT_SHIPPING_CONFIG.methods,
    carriers: Array.isArray(rawConfig.carriers) && rawConfig.carriers.length > 0 ? rawConfig.carriers : DEFAULT_SHIPPING_CONFIG.carriers
  };
  return {
    ...base,
    pickupAddress: resolveEffectivePickupAddress(base),
    distanceShipping: resolveEffectiveDistanceConfig(base)
  };
};

const toRadians = (deg: number) => (deg * Math.PI) / 180;

const calculateHaversineKm = (lat1: number, lng1: number, lat2: number, lng2: number): number => {
  const R = 6371;
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
};

const formatAreaLabel = (parts: Array<string | undefined>): string =>
  parts
    .map(p => String(p || '').trim())
    .filter(Boolean)
    .join(', ');

export const evaluateShippingDistance = (
  shippingConfig: ShippingConfig | undefined,
  customerAddress: CustomerShippingAddressInput | undefined
): ShippingDistanceEvaluation => {
  const pickup = resolveEffectivePickupAddress(shippingConfig);
  const distanceCfg = resolveEffectiveDistanceConfig(shippingConfig);
  const freeRadiusKm = distanceCfg.freeRadiusKm || 5;

  const shopAddressLabel = formatAreaLabel([pickup.ward, pickup.district, pickup.city]) || 'Chưa cấu hình';
  const custProvinceRaw = customerAddress?.province || customerAddress?.city || '';
  const custDistrictRaw = customerAddress?.district || '';
  const custWardRaw = customerAddress?.ward || '';
  const customerAddressLabel = formatAreaLabel([custWardRaw, custDistrictRaw, custProvinceRaw]);

  if (!distanceCfg.enabled) {
    return {
      status: 'disabled',
      zone: null,
      zoneLabel: 'Tính theo cước gói mặc định',
      isWithinFreeRadius: false,
      freeRadiusKm,
      exactDistanceKm: null,
      surchargeFee: 0,
      explanation: 'Chức năng tính phí theo khoảng cách / khu vực đang tắt.',
      shopAddressLabel,
      customerAddressLabel
    };
  }

  // 1. Nếu có tọa độ GPS chính xác ở cả địa chỉ lấy hàng và địa chỉ khách -> tính khoảng cách thực
  const hasShopCoords =
    typeof pickup.lat === 'number' &&
    typeof pickup.lng === 'number' &&
    Number.isFinite(pickup.lat) &&
    Number.isFinite(pickup.lng);
  const hasCustCoords =
    typeof customerAddress?.lat === 'number' &&
    typeof customerAddress?.lng === 'number' &&
    Number.isFinite(customerAddress.lat) &&
    Number.isFinite(customerAddress.lng);

  const shopProv = normalizeAdminName(pickup.city, 'province');
  const shopDist = normalizeAdminName(pickup.district, 'district');
  const shopWard = normalizeAdminName(pickup.ward, 'ward');

  const custProv = normalizeAdminName(custProvinceRaw, 'province');
  const custDist = normalizeAdminName(custDistrictRaw, 'district');
  const custWard = normalizeAdminName(custWardRaw, 'ward');

  if (!custProv) {
    return {
      status: 'incomplete',
      zone: null,
      zoneLabel: 'Chưa chọn địa chỉ giao hàng',
      isWithinFreeRadius: false,
      freeRadiusKm,
      exactDistanceKm: null,
      surchargeFee: 0,
      explanation: 'Chọn Tỉnh/Thành phố, Quận/Huyện, Phường/Xã để hệ thống tự động đối chiếu khu vực giao hàng với Shop.',
      shopAddressLabel,
      customerAddressLabel
    };
  }

  const getRule = (zone: ShippingZoneKey): DistanceZoneRule =>
    distanceCfg.zoneRules.find(r => r.zone === zone) || DEFAULT_DISTANCE_SHIPPING_CONFIG.zoneRules[0];

  // Xác định vùng địa lý khi không có tọa độ chính xác
  let matchedZone: ShippingZoneKey;
  if (shopProv && custProv && shopProv === custProv) {
    if (
      shopDist &&
      custDist &&
      shopDist === custDist &&
      !isPlaceholderLocationName(pickup.district) &&
      !isPlaceholderLocationName(custDistrictRaw)
    ) {
      if (
        shopWard &&
        custWard &&
        shopWard === custWard &&
        !isPlaceholderLocationName(pickup.ward) &&
        !isPlaceholderLocationName(custWardRaw)
      ) {
        matchedZone = 'within_5km';
      } else if (distanceCfg.includeSameDistrictInFreeRadius) {
        matchedZone = 'within_5km';
      } else {
        matchedZone = 'same_district';
      }
    } else {
      matchedZone = 'same_province';
    }
  } else {
    const shopRegion = getProvinceRegion(pickup.city);
    const custRegion = getProvinceRegion(custProvinceRaw);
    if (shopRegion && custRegion && shopRegion === custRegion) {
      matchedZone = 'same_region';
    } else {
      matchedZone = 'cross_region';
    }
  }

  if (hasShopCoords && hasCustCoords) {
    const km = calculateHaversineKm(pickup.lat!, pickup.lng!, customerAddress!.lat!, customerAddress!.lng!);
    if (km <= freeRadiusKm) {
      const rule = getRule('within_5km');
      return {
        status: 'exact_coords',
        zone: 'within_5km',
        zoneLabel: `${km} km (≤ ${freeRadiusKm} km)`,
        isWithinFreeRadius: true,
        freeRadiusKm,
        exactDistanceKm: km,
        surchargeFee: 0,
        explanation: `Khoảng cách thực tế ${km} km (không quá ${freeRadiusKm} km): Miễn phí vận chuyển (${rule.label}).`,
        shopAddressLabel,
        customerAddressLabel
      };
    }
    const fallbackZone = matchedZone === 'within_5km' ? 'same_district' : matchedZone;
    const rule = getRule(fallbackZone);
    return {
      status: 'exact_coords',
      zone: fallbackZone,
      zoneLabel: `${km} km (> ${freeRadiusKm} km) • ${rule.label}`,
      isWithinFreeRadius: false,
      freeRadiusKm,
      exactDistanceKm: km,
      surchargeFee: rule.surchargeFee,
      explanation: `Khoảng cách thực tế ${km} km (trên ${freeRadiusKm} km): Tính phí theo bảng cấu hình (${rule.label}).`,
      shopAddressLabel,
      customerAddressLabel
    };
  }

  // 2. Chưa có dữ liệu tọa độ chính xác -> dùng cơ chế giả lập khoảng cách theo khu vực (KHÔNG tự suy đoán số km)
  const rule = getRule(matchedZone);
  const isFree = matchedZone === 'within_5km' || rule.isFreeUnderRadius;

  let regionDesc = rule.label;
  if (matchedZone === 'within_5km') {
    regionDesc =
      shopWard && custWard && shopWard === custWard
        ? `Cùng Phường/Xã (${pickup.ward || custWardRaw})`
        : `Cùng Quận/Huyện (${pickup.district || custDistrictRaw})`;
  }

  return {
    status: 'simulated_region',
    zone: matchedZone,
    zoneLabel: rule.label,
    isWithinFreeRadius: isFree,
    freeRadiusKm,
    exactDistanceKm: null,
    surchargeFee: isFree ? 0 : Math.max(0, Number(rule.surchargeFee) || 0),
    explanation: isFree
      ? `Giả lập theo khu vực (chưa có tọa độ chính xác): ${regionDesc} — thuộc phạm vi ≤ ${freeRadiusKm} km, miễn phí vận chuyển (0đ).`
      : `Giả lập theo khu vực (chưa có tọa độ chính xác): ${rule.label} — áp dụng phụ phí +${(Number(rule.surchargeFee) || 0).toLocaleString('vi-VN')}đ theo bảng cấu hình.`,
    shopAddressLabel,
    customerAddressLabel
  };
};
