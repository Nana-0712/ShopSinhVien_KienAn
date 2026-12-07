export interface ProvinceItem {
  code: number;
  name: string;
  division_type?: string;
  codename?: string;
  phone_code?: number;
}

export const VIETNAM_PROVINCES: ProvinceItem[] = [
  { code: 1, name: "Thành phố Hà Nội" },
  { code: 79, name: "Thành phố Hồ Chí Minh" },
  { code: 48, name: "Thành phố Đà Nẵng" },
  { code: 31, name: "Thành phố Hải Phòng" },
  { code: 92, name: "Thành phố Cần Thơ" },
  { code: 89, name: "Tỉnh An Giang" },
  { code: 77, name: "Tỉnh Bà Rịa - Vũng Tàu" },
  { code: 24, name: "Tỉnh Bắc Giang" },
  { code: 6, name: "Tỉnh Bắc Kạn" },
  { code: 95, name: "Tỉnh Bạc Liêu" },
  { code: 27, name: "Tỉnh Bắc Ninh" },
  { code: 83, name: "Tỉnh Bến Tre" },
  { code: 52, name: "Tỉnh Bình Định" },
  { code: 74, name: "Tỉnh Bình Dương" },
  { code: 70, name: "Tỉnh Bình Phước" },
  { code: 60, name: "Tỉnh Bình Thuận" },
  { code: 96, name: "Tỉnh Cà Mau" },
  { code: 4, name: "Tỉnh Cao Bằng" },
  { code: 66, name: "Tỉnh Đắk Lắk" },
  { code: 67, name: "Tỉnh Đắk Nông" },
  { code: 11, name: "Tỉnh Điện Biên" },
  { code: 75, name: "Tỉnh Đồng Nai" },
  { code: 87, name: "Tỉnh Đồng Tháp" },
  { code: 64, name: "Tỉnh Gia Lai" },
  { code: 2, name: "Tỉnh Hà Giang" },
  { code: 35, name: "Tỉnh Hà Nam" },
  { code: 42, name: "Tỉnh Hà Tĩnh" },
  { code: 30, name: "Tỉnh Hải Dương" },
  { code: 93, name: "Tỉnh Hậu Giang" },
  { code: 17, name: "Tỉnh Hòa Bình" },
  { code: 33, name: "Tỉnh Hưng Yên" },
  { code: 56, name: "Tỉnh Khánh Hòa" },
  { code: 91, name: "Tỉnh Kiên Giang" },
  { code: 62, name: "Tỉnh Kon Tum" },
  { code: 12, name: "Tỉnh Lai Châu" },
  { code: 68, name: "Tỉnh Lâm Đồng" },
  { code: 20, name: "Tỉnh Lạng Sơn" },
  { code: 10, name: "Tỉnh Lào Cai" },
  { code: 80, name: "Tỉnh Long An" },
  { code: 36, name: "Tỉnh Nam Định" },
  { code: 40, name: "Tỉnh Nghệ An" },
  { code: 37, name: "Tỉnh Ninh Bình" },
  { code: 58, name: "Tỉnh Ninh Thuận" },
  { code: 25, name: "Tỉnh Phú Thọ" },
  { code: 54, name: "Tỉnh Phú Yên" },
  { code: 44, name: "Tỉnh Quảng Bình" },
  { code: 49, name: "Tỉnh Quảng Nam" },
  { code: 51, name: "Tỉnh Quảng Ngãi" },
  { code: 22, name: "Tỉnh Quảng Ninh" },
  { code: 45, name: "Tỉnh Quảng Trị" },
  { code: 94, name: "Tỉnh Sóc Trăng" },
  { code: 14, name: "Tỉnh Sơn La" },
  { code: 72, name: "Tỉnh Tây Ninh" },
  { code: 34, name: "Tỉnh Thái Bình" },
  { code: 19, name: "Tỉnh Thái Nguyên" },
  { code: 38, name: "Tỉnh Thanh Hóa" },
  { code: 46, name: "Tỉnh Thừa Thiên Huế" },
  { code: 82, name: "Tỉnh Tiền Giang" },
  { code: 84, name: "Tỉnh Trà Vinh" },
  { code: 8, name: "Tỉnh Tuyên Quang" },
  { code: 86, name: "Tỉnh Vĩnh Long" },
  { code: 26, name: "Tỉnh Vĩnh Phúc" },
  { code: 15, name: "Tỉnh Yên Bái" }
];

export interface DistrictItem {
  code: number;
  name: string;
}

export interface WardItem {
  code: number;
  name: string;
}

const districtsCache = new Map<number, DistrictItem[]>();
const wardsCache = new Map<number, WardItem[]>();

export async function fetchDistrictsForProvince(
  provinceName: string,
  signal?: AbortSignal
): Promise<DistrictItem[]> {
  const p = VIETNAM_PROVINCES.find(prov => prov.name === provinceName);
  if (!p) {
    return [
      { code: 1, name: 'Quận / Huyện Trung tâm' },
      { code: 2, name: 'Quận / Huyện Khu vực 1' },
      { code: 3, name: 'Quận / Huyện Khu vực 2' }
    ];
  }
  const cached = districtsCache.get(p.code);
  if (cached && cached.length > 0) return cached;

  const fallbackDistricts: DistrictItem[] = [
    { code: 1, name: `${p.name.includes('Thành phố') ? 'Quận' : 'Huyện'} Trung tâm` },
    { code: 2, name: `${p.name.includes('Thành phố') ? 'Quận' : 'Huyện'} Khu vực 1` },
    { code: 3, name: `${p.name.includes('Thành phố') ? 'Quận' : 'Huyện'} Khu vực 2` }
  ];

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 4000);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort, { once: true });

  try {
    const res = await fetch(`https://provinces.open-api.vn/api/v1/p/${p.code}?depth=2`, {
      signal: controller.signal
    });
    clearTimeout(timeoutId);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (Array.isArray(data?.districts) && data.districts.length > 0) {
      const list: DistrictItem[] = data.districts.map((d: any) => ({
        code: Number(d.code),
        name: String(d.name || '')
      })).filter((d: DistrictItem) => d.name);
      if (list.length > 0) {
        districtsCache.set(p.code, list);
        return list;
      }
    }
    return fallbackDistricts;
  } catch {
    clearTimeout(timeoutId);
    return fallbackDistricts;
  } finally {
    signal?.removeEventListener('abort', onAbort);
  }
}

export async function fetchWardsForDistrict(
  districtCode?: number,
  signal?: AbortSignal
): Promise<WardItem[]> {
  const fallbackWards: WardItem[] = [
    { code: 1, name: 'Phường / Xã Trung tâm' },
    { code: 2, name: 'Phường / Xã Khu vực' },
    { code: 3, name: 'Khác (ghi rõ trong địa chỉ)' }
  ];
  if (!districtCode || districtCode < 10) {
    return fallbackWards;
  }
  const cached = wardsCache.get(districtCode);
  if (cached && cached.length > 0) return cached;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 4000);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort, { once: true });

  try {
    const res = await fetch(`https://provinces.open-api.vn/api/v1/d/${districtCode}?depth=2`, {
      signal: controller.signal
    });
    clearTimeout(timeoutId);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (Array.isArray(data?.wards) && data.wards.length > 0) {
      const list: WardItem[] = data.wards.map((w: any) => ({
        code: Number(w.code),
        name: String(w.name || '')
      })).filter((w: WardItem) => w.name);
      if (list.length > 0) {
        wardsCache.set(districtCode, list);
        return list;
      }
    }
    return fallbackWards;
  } catch {
    clearTimeout(timeoutId);
    return fallbackWards;
  } finally {
    signal?.removeEventListener('abort', onAbort);
  }
}

