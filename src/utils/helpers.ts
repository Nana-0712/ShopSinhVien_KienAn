export const toSafeDate = (val: any): Date | null => {
  if (!val) return null;
  if (val instanceof Date) return isNaN(val.getTime()) ? null : val;
  if (typeof val === 'object') {
    if (typeof val.toDate === 'function') {
      try {
        const d = val.toDate();
        return d instanceof Date && !isNaN(d.getTime()) ? d : null;
      } catch {
        return null;
      }
    }
    if (typeof val.seconds === 'number') {
      const d = new Date(val.seconds * 1000);
      return isNaN(d.getTime()) ? null : d;
    }
  }
  const d = new Date(val);
  return isNaN(d.getTime()) ? null : d;
};

export const toSafeMs = (val: any): number => {
  const d = toSafeDate(val);
  return d ? d.getTime() : 0;
};

export const formatSafeDateTime = (val: any): string => {
  const d = toSafeDate(val);
  return d ? d.toLocaleString('vi-VN') : '';
};

export const formatSafeDate = (val: any): string => {
  const d = toSafeDate(val);
  return d ? d.toLocaleDateString('vi-VN') : '';
};

export const formatSafeTime = (val: any): string => {
  const d = toSafeDate(val);
  return d ? d.toLocaleTimeString('vi-VN') : '';
};

export const formatVietnamTime = (val: any = new Date()): string => {
  const d = toSafeDate(val) || new Date();
  return d.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Ho_Chi_Minh'
  });
};

export const formatVietnamDate = (val: any): string => {
  const d = toSafeDate(val);
  return d
    ? d.toLocaleDateString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        timeZone: 'Asia/Ho_Chi_Minh'
      })
    : '';
};

export const cleanImageUrl = (url: string): string => {
  if (!url) return "";
  const cleaned = url.trim();

  if (cleaned.includes("drive.google.com") || cleaned.includes("docs.google.com")) {
    const match = cleaned.match(/\/d\/([a-zA-Z0-9_-]{25,})/) || cleaned.match(/id=([a-zA-Z0-9_-]{25,})/);
    if (match && match[1]) {
      return `https://lh3.googleusercontent.com/d/${match[1]}`;
    }
  }

  if (cleaned.includes("dropbox.com")) {
    return cleaned.replace("www.dropbox.com", "dl.dropboxusercontent.com").replace("?dl=0", "");
  }

  if (cleaned.includes("imgur.com") && !cleaned.includes("i.imgur.com")) {
    const id = cleaned.split("/").pop()?.split(".")[0];
    if (id && id.length >= 5) {
      return `https://i.imgur.com/${id}.jpg`;
    }
  }

  if (cleaned.includes("i.pinimg.com")) {
    return cleaned.replace("/236x/", "/originals/").replace("/564x/", "/originals/");
  }

  if (cleaned.includes("postimg.cc/") && !cleaned.includes("i.postimg.cc/")) {
    return cleaned;
  }

  return cleaned;
};

export const getYouTubeEmbedUrl = (url?: string): string | null => {
  if (!url) return null;
  const cleaned = url.trim();
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
  const match = cleaned.match(regExp);
  return match && match[2].length === 11 ? `https://www.youtube.com/embed/${match[2]}` : null;
};

const hashIdentifierToCode = (rawInput: string): string => {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < rawInput.length; i++) {
    const ch = rawInput.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + ((h2 << 6) + (h2 >> 2));
  }
  const part1 = (h1 >>> 0).toString(36).toUpperCase().padStart(4, '0').slice(-4);
  const part2 = (h2 >>> 0).toString(36).toUpperCase().padStart(2, '0').slice(-2);
  return `${part1}${part2}`;
};

export const getCustomerCode = (params: {
  customerCode?: string;
  userId?: string;
  email?: string;
  phone?: string;
  key?: string;
}): string => {
  const existing = String(params.customerCode || '').trim().toUpperCase();
  if (/^KH-[A-Z0-9]{4,12}$/.test(existing)) {
    return existing;
  }
  const uid = String(params.userId || '').trim();
  const cleanUid = uid && uid.toLowerCase() !== 'guest' ? uid : '';
  const cleanEmail = String(params.email || '').trim().toLowerCase();
  const cleanPhone = String(params.phone || '').replace(/\D/g, '');
  const fallbackKey = String(params.key || '').trim();
  const seed = cleanUid || cleanEmail || cleanPhone || fallbackKey || 'guest';
  return `KH-${hashIdentifierToCode(seed)}`;
};

export const getStaffCode = (params: {
  staffCode?: string;
  uid?: string;
  id?: string;
  email?: string;
  phone?: string;
  isRootAdmin?: boolean;
}): string => {
  const existing = String(params.staffCode || '').trim().toUpperCase();
  if (/^(NV|AD)-[A-Z0-9]{2,12}$/.test(existing)) {
    return existing;
  }
  if (params.isRootAdmin) {
    return 'AD-001';
  }
  const seed =
    String(params.uid || params.id || '').trim() ||
    String(params.email || '').trim().toLowerCase() ||
    String(params.phone || '').replace(/\D/g, '') ||
    'staff';
  return `NV-${hashIdentifierToCode(seed).slice(0, 5)}`;
};

export const generateNextStaffCode = (existingStaffList: any[] = []): string => {
  let maxNum = 0;
  const usedCodes = new Set<string>();
  for (const st of existingStaffList) {
    const code = String(st?.staffCode || '').trim().toUpperCase();
    if (code) usedCodes.add(code);
    const match = code.match(/^NV-(\d+)$/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (!Number.isNaN(n) && n > maxNum) {
        maxNum = n;
      }
    }
  }
  let nextNum = Math.max(maxNum + 1, existingStaffList.filter(s => !s?.isRootAdmin).length + 1);
  let candidate = `NV-${String(nextNum).padStart(3, '0')}`;
  while (usedCodes.has(candidate)) {
    nextNum += 1;
    candidate = `NV-${String(nextNum).padStart(3, '0')}`;
  }
  return candidate;
};

export const getEffectiveOriginalPrice = (
  product: any,
  selectedVariant?: any,
  currentPrice?: number
): number => {
  if (!product) return 0;

  if (product.isFlashSale) {
    const flashOrig = Number(product.originalPrice) || 0;
    const baseP = currentPrice !== undefined ? currentPrice : (Number(product.price) || 0);
    return flashOrig > baseP ? flashOrig : 0;
  }

  const variants: any[] = Array.isArray(product.variantsList) ? product.variantsList : [];
  if (variants.length > 0) {
    if (selectedVariant) {
      const vPrice = Number(selectedVariant.price) || 0;
      const vOrig = Number(selectedVariant.originalPrice) || 0;
      return vOrig > vPrice ? vOrig : 0;
    }
    const validVariantOrigs = variants
      .map((v) => {
        const vp = Number(v?.price) || 0;
        const vo = Number(v?.originalPrice) || 0;
        return vo > vp ? vo : 0;
      })
      .filter((vo) => vo > 0);
    if (validVariantOrigs.length > 0) {
      return Math.max(...validVariantOrigs);
    }
    return 0;
  }

  const pPrice = currentPrice !== undefined ? currentPrice : (Number(product.price) || 0);
  const pOrig = Number(product.originalPrice) || 0;
  return pOrig > pPrice ? pOrig : 0;
};
