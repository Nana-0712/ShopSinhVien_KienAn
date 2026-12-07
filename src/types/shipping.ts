export interface ShippingMethodItem {
  id: string;
  name: string;
  code: string;
  fee: number;
  deliveryTime: string;
  description: string;
  enabled: boolean;
  baseWeightGr?: number;
  stepFee?: number;
  maxWeightGr?: number;
  carrierCodes?: string[];
}

export interface ShippingCarrierItem {
  code: string;
  name: string;
  enabled: boolean;
  hotline: string;
}

export interface ShopPickupAddress {
  name: string;
  phone: string;
  city: string;
  district: string;
  ward: string;
  specificAddress: string;
  lat?: number;
  lng?: number;
}

export type ShippingZoneKey =
  | 'within_5km'
  | 'same_district'
  | 'same_province'
  | 'same_region'
  | 'cross_region';

export interface DistanceZoneRule {
  zone: ShippingZoneKey;
  label: string;
  description: string;
  isFreeUnderRadius: boolean;
  surchargeFee: number;
}

export interface DistanceShippingConfig {
  enabled: boolean;
  freeRadiusKm: number;
  includeSameDistrictInFreeRadius: boolean;
  zoneRules: DistanceZoneRule[];
}

export interface ShippingConfig {
  freeShippingEnabled: boolean;
  freeShippingThreshold: number;
  methods: ShippingMethodItem[];
  carriers: ShippingCarrierItem[];
  pickupAddress?: ShopPickupAddress;
  distanceShipping?: DistanceShippingConfig;
}

export const DEFAULT_PICKUP_ADDRESS: ShopPickupAddress = {
  name: 'Shop Sinh Viên - Quản trị viên',
  phone: '039 6265 421',
  city: 'Thành phố Hải Phòng',
  district: 'Quận Kiến An',
  ward: 'Phường Phù Liễn',
  specificAddress: 'Số 165 Phan Đăng Lưu'
};

export const DEFAULT_DISTANCE_SHIPPING_CONFIG: DistanceShippingConfig = {
  enabled: true,
  freeRadiusKm: 5,
  includeSameDistrictInFreeRadius: false,
  zoneRules: [
    {
      zone: 'within_5km',
      label: 'Nội phường / xã (≤ 5 km)',
      description: 'Cùng Phường/Xã, Quận/Huyện và Tỉnh/TP với địa chỉ lấy hàng của shop',
      isFreeUnderRadius: true,
      surchargeFee: 0
    },
    {
      zone: 'same_district',
      label: 'Cùng Quận / Huyện (> 5 km)',
      description: 'Cùng Quận/Huyện và Tỉnh/TP nhưng khác Phường/Xã với shop',
      isFreeUnderRadius: false,
      surchargeFee: 0
    },
    {
      zone: 'same_province',
      label: 'Nội tỉnh / Thành phố (> 5 km)',
      description: 'Cùng Tỉnh/Thành phố với shop nhưng khác Quận/Huyện',
      isFreeUnderRadius: false,
      surchargeFee: 5000
    },
    {
      zone: 'same_region',
      label: 'Liên tỉnh cùng miền (> 5 km)',
      description: 'Khác Tỉnh/TP nhưng cùng miền (Bắc / Trung / Nam) với shop',
      isFreeUnderRadius: false,
      surchargeFee: 10000
    },
    {
      zone: 'cross_region',
      label: 'Liên tỉnh khác miền (> 5 km)',
      description: 'Khác miền địa lý với địa chỉ lấy hàng của shop',
      isFreeUnderRadius: false,
      surchargeFee: 15000
    }
  ]
};

export const DEFAULT_SHIPPING_CONFIG: ShippingConfig = {
  freeShippingEnabled: false,
  freeShippingThreshold: 0,
  pickupAddress: DEFAULT_PICKUP_ADDRESS,
  distanceShipping: DEFAULT_DISTANCE_SHIPPING_CONFIG,
  methods: [
    {
      id: 'standard',
      name: 'Giao hàng Nhanh',
      code: 'STANDARD',
      fee: 22000,
      baseWeightGr: 500,
      stepFee: 2500,
      maxWeightGr: 20000,
      deliveryTime: '2 - 4 ngày',
      description: 'Phù hợp cho mọi tỉnh thành, cước phí tối ưu',
      carrierCodes: ['SPX', 'GHN', 'GHTK', 'VIETTEL'],
      enabled: true
    },
    {
      id: 'express',
      name: 'Giao hàng Hỏa tốc ⚡',
      code: 'EXPRESS',
      fee: 35000,
      baseWeightGr: 500,
      stepFee: 5000,
      maxWeightGr: 5000,
      deliveryTime: '1 - 2 giờ',
      description: 'Nhận hàng siêu nhanh nội thành trong 1-2 giờ',
      carrierCodes: ['SPX', 'GHN'],
      enabled: true
    },
    {
      id: 'economy',
      name: 'Giao hàng Tiết kiệm (Hàng cồng kềnh)',
      code: 'ECONOMY',
      fee: 16000,
      baseWeightGr: 500,
      stepFee: 1500,
      maxWeightGr: 50000,
      deliveryTime: '3 - 6 ngày',
      description: 'Tiết kiệm tối đa chi phí cho đơn hàng lớn hoặc cồng kềnh',
      carrierCodes: ['GHTK', 'VIETTEL', 'VNPOST'],
      enabled: true
    }
  ],
  carriers: [
    { code: 'SPX', name: 'SPX Express', enabled: true, hotline: '1900 1221' },
    { code: 'GHN', name: 'Giao Hàng Nhanh', enabled: true, hotline: '1900 636677' },
    { code: 'GHTK', name: 'Giao Hàng Tiết Kiệm', enabled: true, hotline: '1900 6092' },
    { code: 'VIETTEL', name: 'Viettel Post', enabled: true, hotline: '1900 8095' },
    { code: 'VNPOST', name: 'Vietnam Post (Bưu điện)', enabled: true, hotline: '1900 545481' }
  ]
};
