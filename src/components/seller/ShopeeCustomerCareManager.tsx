import React, { useState, useMemo, useEffect } from 'react';
import { 
  Users, HeartHandshake, Award, MessageSquare, 
  Gift, Heart, Star, Search, Filter, Check, X, Send, 
  Sparkles, AlertTriangle, ShieldCheck, Mail, Phone, 
  Calendar, RefreshCw, ChevronRight, Eye, Tag, Edit3, Trash2,
  Coins, Plus, Settings2, Clock, CheckCircle2, Cake, PartyPopper, ExternalLink,
  ShoppingBag, Activity, UserX
} from 'lucide-react';
import { isPlainObject, safeGetJsonArray, safeGetJsonObject, safeSetItem } from '../../utils/storage';
import { isTestOrSampleOrder, isTestReviewRecord } from '../../utils/testDataFilter';
import { cleanImageUrl, formatSafeDateTime, getCustomerCode } from '../../utils/helpers';
import { getVoucherCategory } from '../../utils/vouchers';
import {
  CoinSettings,
  DEFAULT_COIN_SETTINGS,
  DEFAULT_GREETING_CARDS_CONFIG,
  DEFAULT_TIER_THRESHOLDS,
  DEFAULT_VIETNAMESE_HOLIDAYS,
  GreetingCardsConfig,
  TierThresholds,
  VietnameseHoliday,
  calculateEarnedCoins,
  normalizeCoinSettings,
  normalizeGreetingCardsConfig,
  normalizeVoucherCodeList,
} from '../../utils/coinsAndGreetings';

export type { VietnameseHoliday };

export interface CustomerCardGreeting {
  id: string;
  recipientAccount: string;
  recipientName: string;
  cardType: 'milestone' | 'birthday' | 'vip_upgrade' | 'holiday' | 'thank_you' | 'vip_appreciation' | 'festive';
  title: string;
  message: string;
  attachedVoucher?: string;
  voucherDiscount?: number;
  sentAt: string;
  isRead?: boolean;
  milestoneYears?: number;
  holidayName?: string;
}

export type CustomerCareSubTab =
  | 'customer_mgmt'
  | 'customer_mgmt_accounts'
  | 'customer_mgmt_tiers'
  | 'customer_mgmt_coins'
  | 'customer_mgmt_fraud'
  | 'customer_service'
  | 'customer_service_reviews'
  | 'customer_service_cards';

interface ShopeeCustomerCareManagerProps {
  orders: any[];
  reviews: any[];
  vouchers: any[];
  products?: any[];
  onViewProduct?: (productOrId: any) => void;
  customerUsers?: any[];
  customerUsersLoaded?: boolean;
  revokedCustomerAccounts?: any[];
  coinSettings?: CoinSettings;
  onSaveCoinSettings?: (settings: CoinSettings) => Promise<void> | void;
  onSyncAllCustomerCoins?: (targets: Array<{ uid: string; coins: number; name: string }>) => Promise<void>;
  greetingConfig?: GreetingCardsConfig;
  onSaveGreetingConfig?: (config: GreetingCardsConfig) => Promise<void> | void;
  tierThresholds?: TierThresholds;
  onSaveTierThresholds?: (thresholds: TierThresholds) => Promise<void> | void;
  onAdjustCustomerCoins?: (customerUid: string, newCoins: number, reason: string, customerName: string) => Promise<void>;
  onDeleteCustomerAccount?: (customer: any) => Promise<void>;
  subTab: CustomerCareSubTab;
  onSelectSubTab?: (tab: CustomerCareSubTab) => void;
  onReplyReview: (reviewId: string, replyText: string) => Promise<void>;
  onGrantVoucherToCustomer: (customerAccount: string, voucherCode: string, note: string) => Promise<void>;
  onSendCardToCustomer: (card: CustomerCardGreeting) => Promise<void>;
  cardsList: CustomerCardGreeting[];
  canEditTiers?: boolean;
  canEditCoins?: boolean;
  canEditFraud?: boolean;
  canDeleteAccounts?: boolean;
  canCreateReviewReply?: boolean;
  canEditReviewReply?: boolean;
  canCreateCards?: boolean;
  canEditCards?: boolean;
  canDeleteCards?: boolean;
}

const isSyntheticCustomerEmail = (emailStr?: string) => {
  const e = String(emailStr || '').toLowerCase().trim();
  return e.endsWith('@phone.hanachibi.vn') || e.endsWith('@phone.shopsinhvien.vn') || e.endsWith('@staff.shopsinhvien.vn');
};

const normalizePhoneStr = (val?: string) => {
  const digits = String(val || '').replace(/\D/g, '');
  if (digits.startsWith('84') && digits.length >= 11) return '0' + digits.slice(2);
  return digits;
};

const isStaffOrAdminUserDoc = (u: any) => {
  if (!u) return false;
  const emailLower = String(u.email || '').toLowerCase().trim();
  if (emailLower === 'lequan1995.ub@gmail.com') return false;
  if (u.isRootAdmin === true || emailLower === 'dinhthinguyetnga.11a6hd@gmail.com') return true;
  const roleLower = String(u.role || '').toLowerCase().trim();
  return ['admin', 'superadmin', 'quản trị viên', 'employee', 'staff', 'nhân viên'].includes(roleLower) || Boolean(u.staffRole);
};

const resolveAccountDisplayName = (u: any, fallbackName?: string) => {
  if (!u) return fallbackName || 'Khách hàng';
  const explicitName = typeof u.name === 'string' ? u.name.trim() : '';
  const fullFromParts = [u.lastName, u.firstName].filter(Boolean).join(' ').trim();
  const displayName = typeof u.displayName === 'string' ? u.displayName.trim() : '';
  if (explicitName && explicitName !== 'Người dùng') return explicitName;
  if (fullFromParts) return fullFromParts;
  if (displayName && displayName !== 'Người dùng') return displayName;
  return explicitName || fallbackName || 'Khách hàng';
};

const resolveAccountIdentifier = (u: any, fallbackIdentifier?: string) => {
  if (!u) return fallbackIdentifier || 'Khách vãng lai';
  const rawEmail = String(u.email || '').toLowerCase().trim();
  const customEmail = String(u.customEmail || '').toLowerCase().trim();
  const phoneVal = String(u.phone || '').trim();
  const isPhoneReg =
    u.registeredBy === 'phone' ||
    isSyntheticCustomerEmail(rawEmail) ||
    String(u.uid || u.id || '').startsWith('phone_');

  if (isPhoneReg) {
    return phoneVal || (!isSyntheticCustomerEmail(rawEmail) ? rawEmail : '') || customEmail || fallbackIdentifier || 'Chưa cập nhật';
  }
  const loginEmail = !isSyntheticCustomerEmail(rawEmail) ? rawEmail : customEmail;
  return loginEmail || phoneVal || fallbackIdentifier || 'Chưa cập nhật';
};

const toTimestampMs = (value: any): number => {
  if (!value) return 0;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value?.toDate === 'function') {
    const d = value.toDate();
    return d instanceof Date && !Number.isNaN(d.getTime()) ? d.getTime() : 0;
  }
  if (typeof value?.seconds === 'number') {
    return value.seconds * 1000;
  }
  const parsed = new Date(value).getTime();
  return Number.isFinite(parsed) ? parsed : 0;
};

const formatExactDateTime = (value: any): string => {
  const ms = toTimestampMs(value);
  if (!ms) return 'Chưa ghi nhận';
  const d = new Date(ms);
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
};

const formatRelativeSession = (ms: number, nowMs: number): string => {
  if (!ms) return 'Chưa ghi nhận';
  const diffMs = Math.max(0, nowMs - ms);
  const mins = Math.floor(diffMs / 60000);
  if (mins < 5) return 'Vừa truy cập';
  if (mins < 60) return `${mins} phút trước`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} giờ trước`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} ngày trước`;
  const months = Math.floor(days / 30);
  return `${months} tháng trước`;
};

const formatLoginMethodLabel = (method?: string, registeredBy?: string): string => {
  const m = String(method || '').toLowerCase().trim();
  const r = String(registeredBy || '').toLowerCase().trim();
  if (m === 'google' || (!m && r === 'google')) return 'Google';
  if (m === 'phone' || (!m && r === 'phone')) return 'Số điện thoại';
  if (m === 'email') return 'Email & Mật khẩu';
  return 'Email & Mật khẩu';
};

export const ShopeeCustomerCareManager: React.FC<ShopeeCustomerCareManagerProps> = ({
  orders,
  reviews,
  vouchers,
  products = [],
  onViewProduct,
  customerUsers = [],
  customerUsersLoaded = false,
  revokedCustomerAccounts = [],
  coinSettings: propCoinSettings,
  onSaveCoinSettings,
  onSyncAllCustomerCoins,
  greetingConfig: propGreetingConfig,
  onSaveGreetingConfig,
  tierThresholds: propTierThresholds,
  onSaveTierThresholds,
  onAdjustCustomerCoins,
  onDeleteCustomerAccount,
  subTab,
  onReplyReview,
  canEditTiers = true,
  canEditCoins = true,
  canEditFraud = true,
  canDeleteAccounts = true,
  canCreateReviewReply = true,
  canEditReviewReply = true,
  canCreateCards = true,
  canEditCards = true,
  canDeleteCards = true
}) => {
  const isCustomerMgmt = subTab.startsWith('customer_mgmt');
  const mgmtSection: 'accounts' | 'tiers' | 'coins' | 'fraud' =
    subTab === 'customer_mgmt_accounts'
      ? 'accounts'
      : subTab === 'customer_mgmt_coins'
      ? 'coins'
      : subTab === 'customer_mgmt_fraud'
      ? 'fraud'
      : 'tiers';
  const careSection: 'reviews' | 'cards' =
    subTab === 'customer_service_cards' ? 'cards' : 'reviews';

  // Sub-tabs within "Quản lý thiệp mừng online": milestones | birthday | vip_upgrade | holidays
  const [cardSectionTab, setCardSectionTab] = useState<'milestones' | 'birthday' | 'vip_upgrade' | 'holidays'>('milestones');

  // Search and filter states
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedTierFilter, setSelectedTierFilter] = useState<string>('all');
  const [fraudFilter, setFraudFilter] = useState<'all' | 'safe' | 'warning' | 'blacklist'>('all');
  const [accountActivityFilter, setAccountActivityFilter] = useState<'all' | 'today' | '7days' | 'inactive' | 'never'>('all');
  const [accountSortBy, setAccountSortBy] = useState<'recent_session' | 'newest_created' | 'most_logins'>('recent_session');
  const [deleteConfirmAccount, setDeleteConfirmAccount] = useState<any | null>(null);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [isSyncingCoins, setIsSyncingCoins] = useState(false);
  const [nowTs, setNowTs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowTs(Date.now());
    }, 60000);
    return () => window.clearInterval(timer);
  }, []);

  // Configurable tier spend thresholds
  const [tierThresholds, setTierThresholds] = useState<TierThresholds>(() => ({
    ...DEFAULT_TIER_THRESHOLDS,
    ...(propTierThresholds || safeGetJsonObject('shop_tier_thresholds', DEFAULT_TIER_THRESHOLDS))
  }));
  const [showEditTierModal, setShowEditTierModal] = useState(false);
  const [tempThresholds, setTempThresholds] = useState(tierThresholds);

  useEffect(() => {
    if (propTierThresholds) {
      setTierThresholds(propTierThresholds);
    }
  }, [propTierThresholds]);

  // Blacklist / flagged users
  const [flaggedUsers, setFlaggedUsers] = useState<Record<string, { status: string; note: string }>>(() =>
    safeGetJsonObject<Record<string, { status: string; note: string }>>('shop_flagged_users', {})
  );

  // ==========================================
  // AUTO BLACKLIST CONFIG (CÀI ĐẶT TỰ ĐỘNG ĐƯA VÀO DANH SÁCH ĐEN)
  // ==========================================
  const defaultBlacklistConfig = {
    enabled: true,
    matchType: 'OR' as const,
    condFailedCountEnabled: true,
    condFailedCount: 3,
    condFailedAmountEnabled: true,
    condFailedAmount: 1000000,
    condFailedRateEnabled: true,
    condFailedRate: 40,
    condFailedRateMinOrders: 5,
    action: 'disable_cod' as const
  };
  const [blacklistConfig, setBlacklistConfig] = useState<{
    enabled: boolean;
    matchType: 'OR' | 'AND';
    condFailedCountEnabled: boolean;
    condFailedCount: number;
    condFailedAmountEnabled: boolean;
    condFailedAmount: number;
    condFailedRateEnabled: boolean;
    condFailedRate: number;
    condFailedRateMinOrders: number;
    action: 'disable_cod' | 'staff_alert' | 'block_website';
  }>(() => ({
    ...defaultBlacklistConfig,
    ...safeGetJsonObject('shopee_blacklist_config', defaultBlacklistConfig)
  }));
  const [blacklistSaveSuccess, setBlacklistSaveSuccess] = useState(false);
  const [isEditingBlacklist, setIsEditingBlacklist] = useState(false);
  const [draftBlacklistConfig, setDraftBlacklistConfig] = useState(blacklistConfig);

  const handleSaveBlacklistConfig = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditFraud) return;
    try {
      setBlacklistConfig(draftBlacklistConfig);
      safeSetItem('shopee_blacklist_config', JSON.stringify(draftBlacklistConfig));
      setBlacklistSaveSuccess(true);
      setIsEditingBlacklist(false);
      window.dispatchEvent(new Event('shopee_blacklist_config_updated'));
      setTimeout(() => setBlacklistSaveSuccess(false), 3000);
    } catch (err) {
      console.error(err);
    }
  };

  // ==========================================
  // COIN MANAGEMENT CONFIG & BALANCE STATE
  // ==========================================
  const [coinSettings, setCoinSettings] = useState<CoinSettings>(() =>
    normalizeCoinSettings(propCoinSettings || safeGetJsonObject('shop_coin_settings', DEFAULT_COIN_SETTINGS))
  );
  const [coinSettingsSuccess, setCoinSettingsSuccess] = useState(false);
  const [isEditingCoinSettings, setIsEditingCoinSettings] = useState(false);
  const [draftCoinSettings, setDraftCoinSettings] = useState<CoinSettings>(coinSettings);

  useEffect(() => {
    if (propCoinSettings) {
      const normalized = normalizeCoinSettings(propCoinSettings);
      setCoinSettings(normalized);
      if (!isEditingCoinSettings) {
        setDraftCoinSettings(normalized);
      }
    }
  }, [propCoinSettings, isEditingCoinSettings]);

  // Fallback storage only for entries without Firestore uid
  const [customerCoins, setCustomerCoins] = useState<Record<string, number>>(() =>
    safeGetJsonObject<Record<string, number>>('shop_customer_coins', {})
  );

  // Modal for adjusting customer coins
  const [adjustCoinModal, setAdjustCoinModal] = useState<{
    customerKey: string;
    uid?: string;
    customerName: string;
    currentCoins: number;
  } | null>(null);
  const [adjustCoinAmount, setAdjustCoinAmount] = useState<number>(50);
  const [adjustCoinType, setAdjustCoinType] = useState<'add' | 'subtract' | 'set'>('add');
  const [adjustCoinReason, setAdjustCoinReason] = useState<string>('Thưởng khách hàng thân thiết');
  const [adjustCoinSuccessMsg, setAdjustCoinSuccessMsg] = useState<string | null>(null);

  // Review reply modal state
  const [replyingReview, setReplyingReview] = useState<{ 
    id: string; 
    userName: string; 
    comment: string; 
    rating?: number;
    images?: string[];
    initialReply?: string;
    productId?: string;
    productName?: string;
    productImage?: string;
    productUrl?: string;
  } | null>(null);
  const [replyText, setReplyText] = useState<string>('');
  const [isSubmittingReply, setIsSubmittingReply] = useState<boolean>(false);
  const [previewReviewImageUrl, setPreviewReviewImageUrl] = useState<string | null>(null);

  const handleSaveCoinSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditCoins) return;
    const normalized = normalizeCoinSettings(draftCoinSettings);
    setCoinSettings(normalized);
    setDraftCoinSettings(normalized);
    safeSetItem('shop_coin_settings', JSON.stringify(normalized));
    if (onSaveCoinSettings) {
      await onSaveCoinSettings(normalized);
    }
    setCoinSettingsSuccess(true);
    setIsEditingCoinSettings(false);
    setTimeout(() => setCoinSettingsSuccess(false), 3000);
  };

  const handleExecuteAdjustCoins = async () => {
    if (!canEditCoins) return;
    if (!adjustCoinModal) return;
    const current = adjustCoinModal.uid
      ? adjustCoinModal.currentCoins
      : (customerCoins[adjustCoinModal.customerKey] ?? adjustCoinModal.currentCoins ?? 0);
    let newBal: number;
    if (adjustCoinType === 'add') {
      newBal = Math.max(0, Math.round(current + adjustCoinAmount));
    } else if (adjustCoinType === 'subtract') {
      newBal = Math.max(0, Math.round(current - adjustCoinAmount));
    } else {
      newBal = Math.max(0, Math.round(adjustCoinAmount));
    }

    if (adjustCoinModal.uid && onAdjustCustomerCoins) {
      await onAdjustCustomerCoins(
        adjustCoinModal.uid,
        newBal,
        adjustCoinReason,
        adjustCoinModal.customerName
      );
    } else {
      const updated = { ...customerCoins, [adjustCoinModal.customerKey]: newBal };
      setCustomerCoins(updated);
      try {
        safeSetItem('shop_customer_coins', JSON.stringify(updated));
        window.dispatchEvent(new CustomEvent('shop_coins_updated', {
          detail: { customerKey: adjustCoinModal.customerKey, newBal }
        }));
      } catch {
        /* ignore storage error */
      }
    }

    const successMessage = adjustCoinType === 'set'
      ? `Đã đặt số dư xu cho ${adjustCoinModal.customerName} thành ${newBal.toLocaleString('vi-VN')} xu!`
      : `Đã ${adjustCoinType === 'add' ? 'cộng' : 'trừ'} ${adjustCoinAmount.toLocaleString('vi-VN')} xu cho ${adjustCoinModal.customerName}. Số dư mới: ${newBal.toLocaleString('vi-VN')} xu!`;

    setAdjustCoinSuccessMsg(successMessage);
    setTimeout(() => setAdjustCoinSuccessMsg(null), 4000);
    setAdjustCoinModal(null);
  };

  const handleOpenReplyModal = (rev: any) => {
    if (rev?.sellerReply?.text ? !canEditReviewReply : !canCreateReviewReply) return;
    const pId = rev.productId || rev.product?.id;
    const matchedProd = (products || []).find((p: any) => String(p?.id) === String(pId));
    const pName = matchedProd?.name || rev.productName || rev.product?.name || rev.name || (pId ? `Sản phẩm #${pId}` : 'Sản phẩm mua tại shop');
    const rawImg = matchedProd?.image || matchedProd?.images?.[0] || rev.productImage || rev.product?.image || rev.image || '';
    const pImage = cleanImageUrl(rawImg) || 'https://picsum.photos/seed/productreview/120/120';
    const pUrl = rev.productUrl || (pId ? `#product-${pId}` : undefined);
    const revImages = Array.isArray(rev.images) ? rev.images.filter((u: any) => typeof u === 'string' && u.trim()) : [];

    setReplyingReview({
      id: rev.id,
      userName: rev.userName || 'Khách hàng',
      comment: rev.comment || '',
      rating: Math.min(5, Math.max(1, Math.round(Number(rev.rating) || 5))),
      images: revImages,
      initialReply: rev.sellerReply?.text || '',
      productId: pId ? String(pId) : undefined,
      productName: pName,
      productImage: pImage,
      productUrl: pUrl
    });
    setReplyText(rev.sellerReply?.text || '');
  };

  const handleSubmitReviewReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyingReview || !replyText.trim()) return;
    if (replyingReview.initialReply ? !canEditReviewReply : !canCreateReviewReply) return;
    setIsSubmittingReply(true);
    try {
      await onReplyReview(replyingReview.id, replyText.trim());
      setReplyingReview(null);
      setReplyText('');
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmittingReply(false);
    }
  };

  // ==========================================
  // VIETNAMESE HOLIDAYS & GREETING CONFIG STATE
  // ==========================================
  const initialGreetingCfg = useMemo(() => {
    if (propGreetingConfig) return normalizeGreetingCardsConfig(propGreetingConfig);
    const localFull = safeGetJsonObject<any>('shop_greeting_cards_config', null as any);
    if (localFull) return normalizeGreetingCardsConfig(localFull);
    const localHolidays = safeGetJsonArray<VietnameseHoliday>(
      'shop_vietnamese_holidays',
      [],
      (item): item is VietnameseHoliday => isPlainObject(item) && typeof item.id === 'string' && typeof item.name === 'string'
    );
    const localVip = safeGetJsonObject<any>('shop_vip_cards_config', null as any);
    return normalizeGreetingCardsConfig({
      vipUpgrade: localVip || undefined,
      holidays: localHolidays.length > 0 ? { holidaysList: localHolidays } : undefined,
    });
  }, [propGreetingConfig]);

  const [holidaysList, setHolidaysList] = useState<VietnameseHoliday[]>(() => initialGreetingCfg.holidays.holidaysList);
  const [editingHoliday, setEditingHoliday] = useState<VietnameseHoliday | null>(null);
  const [showHolidayModal, setShowHolidayModal] = useState(false);
  const [deleteConfirmHolidayId, setDeleteConfirmHolidayId] = useState<string | null>(null);

  const [milestoneSelectedYears, setMilestoneSelectedYears] = useState<number[]>(() => initialGreetingCfg.milestones.selectedYears);
  const [milestoneVouchers, setMilestoneVouchers] = useState<string[]>(() =>
    normalizeVoucherCodeList(initialGreetingCfg.milestones.voucherCodes, initialGreetingCfg.milestones.voucherCode)
  );
  const [milestoneMessage, setMilestoneMessage] = useState<string>(() => initialGreetingCfg.milestones.message);

  const [birthdayVouchers, setBirthdayVouchers] = useState<string[]>(() =>
    normalizeVoucherCodeList(initialGreetingCfg.birthday.voucherCodes, initialGreetingCfg.birthday.voucherCode)
  );
  const [birthdayMessage, setBirthdayMessage] = useState<string>(() => initialGreetingCfg.birthday.message);

  const [vipActiveSubTab, setVipActiveSubTab] = useState<'silver' | 'gold' | 'diamond'>('silver');
  const [vipCardsConfig, setVipCardsConfig] = useState(() => ({
    silver: {
      enabled: initialGreetingCfg.vipUpgrade.silver.enabled,
      title: initialGreetingCfg.vipUpgrade.silver.title,
      voucher: initialGreetingCfg.vipUpgrade.silver.voucher,
      voucherCodes: normalizeVoucherCodeList(initialGreetingCfg.vipUpgrade.silver.voucherCodes, initialGreetingCfg.vipUpgrade.silver.voucher),
      message: initialGreetingCfg.vipUpgrade.silver.message,
    },
    gold: {
      enabled: initialGreetingCfg.vipUpgrade.gold.enabled,
      title: initialGreetingCfg.vipUpgrade.gold.title,
      voucher: initialGreetingCfg.vipUpgrade.gold.voucher,
      voucherCodes: normalizeVoucherCodeList(initialGreetingCfg.vipUpgrade.gold.voucherCodes, initialGreetingCfg.vipUpgrade.gold.voucher),
      message: initialGreetingCfg.vipUpgrade.gold.message,
    },
    diamond: {
      enabled: initialGreetingCfg.vipUpgrade.diamond.enabled,
      title: initialGreetingCfg.vipUpgrade.diamond.title,
      voucher: initialGreetingCfg.vipUpgrade.diamond.voucher,
      voucherCodes: normalizeVoucherCodeList(initialGreetingCfg.vipUpgrade.diamond.voucherCodes, initialGreetingCfg.vipUpgrade.diamond.voucher),
      message: initialGreetingCfg.vipUpgrade.diamond.message,
    },
  }));

  const [holidaySettings, setHolidaySettings] = useState<Record<string, { enabled?: boolean; includeVoucher?: boolean; voucherCode?: string; voucherCodes?: string[]; customMessage?: string }>>(
    () => initialGreetingCfg.holidays.holidaySettings || {}
  );
  const [holidayFormError, setHolidayFormError] = useState<string>('');

  useEffect(() => {
    if (!propGreetingConfig) return;
    const norm = normalizeGreetingCardsConfig(propGreetingConfig);
    setMilestoneSelectedYears(norm.milestones.selectedYears);
    setMilestoneVouchers(normalizeVoucherCodeList(norm.milestones.voucherCodes, norm.milestones.voucherCode));
    setMilestoneMessage(norm.milestones.message);
    setBirthdayVouchers(normalizeVoucherCodeList(norm.birthday.voucherCodes, norm.birthday.voucherCode));
    setBirthdayMessage(norm.birthday.message);
    setVipCardsConfig({
      silver: { ...norm.vipUpgrade.silver, voucherCodes: normalizeVoucherCodeList(norm.vipUpgrade.silver.voucherCodes, norm.vipUpgrade.silver.voucher) },
      gold: { ...norm.vipUpgrade.gold, voucherCodes: normalizeVoucherCodeList(norm.vipUpgrade.gold.voucherCodes, norm.vipUpgrade.gold.voucher) },
      diamond: { ...norm.vipUpgrade.diamond, voucherCodes: normalizeVoucherCodeList(norm.vipUpgrade.diamond.voucherCodes, norm.vipUpgrade.diamond.voucher) },
    });
    setHolidaysList(norm.holidays.holidaysList);
    setHolidaySettings(norm.holidays.holidaySettings || {});
  }, [propGreetingConfig]);

  const buildCurrentGreetingConfig = (overrides?: Partial<GreetingCardsConfig>): GreetingCardsConfig => {
    const nowIso = new Date().toISOString();
    return normalizeGreetingCardsConfig({
      milestones: {
        enabled: true,
        selectedYears: milestoneSelectedYears,
        voucherCode: milestoneVouchers[0] || '',
        voucherCodes: milestoneVouchers,
        message: milestoneMessage,
        updatedAt: nowIso,
        ...overrides?.milestones,
      },
      birthday: {
        enabled: true,
        voucherCode: birthdayVouchers[0] || '',
        voucherCodes: birthdayVouchers,
        message: birthdayMessage,
        updatedAt: nowIso,
        ...overrides?.birthday,
      },
      vipUpgrade: {
        silver: { ...vipCardsConfig.silver, enabled: true },
        gold: { ...vipCardsConfig.gold, enabled: true },
        diamond: { ...vipCardsConfig.diamond, enabled: true },
        ...overrides?.vipUpgrade,
      },
      holidays: {
        enabled: true,
        holidaysList,
        holidaySettings,
        updatedAt: nowIso,
        ...overrides?.holidays,
      },
    });
  };

  const persistGreetingConfig = async (cfg: GreetingCardsConfig) => {
    safeSetItem('shop_greeting_cards_config', JSON.stringify(cfg));
    safeSetItem('shop_vietnamese_holidays', JSON.stringify(cfg.holidays.holidaysList));
    safeSetItem('shop_vip_cards_config', JSON.stringify(cfg.vipUpgrade));
    if (onSaveGreetingConfig) {
      await onSaveGreetingConfig(cfg);
    }
  };

  const handleSaveHoliday = async (h: VietnameseHoliday) => {
    const cleanName = String(h.name || '').trim();
    const cleanDate = String(h.dateStr || '').trim();
    if (!cleanName) {
      setHolidayFormError('Vui lòng nhập tên ngày lễ!');
      return;
    }
    if (!/^\d{1,2}\/\d{1,2}$/.test(cleanDate)) {
      setHolidayFormError('Ngày diễn ra cần đúng định dạng DD/MM (ví dụ: 20/11).');
      return;
    }
    setHolidayFormError('');

    const isExisting = holidaysList.some(item => item.id === h.id);
    if (isExisting ? !canEditCards : !canCreateCards) return;

    const includeVoucher = Boolean(h.includeVoucher);
    const cleanCodes = includeVoucher
      ? normalizeVoucherCodeList(h.voucherCodes, h.voucherCode)
      : [];
    const normalizedHoliday: VietnameseHoliday = {
      ...h,
      name: cleanName,
      dateStr: cleanDate,
      description: String(h.description || '').trim(),
      defaultMessage: String(h.defaultMessage || '').trim(),
      autoRepeatYearly: true,
      active: h.active !== false,
      includeVoucher,
      voucherCode: cleanCodes[0] || '',
      voucherCodes: cleanCodes,
    };

    const updated = isExisting
      ? holidaysList.map(item => item.id === normalizedHoliday.id ? normalizedHoliday : item)
      : [...holidaysList, normalizedHoliday];

    const updatedHolidaySettings = {
      ...holidaySettings,
      [normalizedHoliday.id]: {
        enabled: normalizedHoliday.active !== false,
        includeVoucher,
        voucherCode: cleanCodes[0] || '',
        voucherCodes: cleanCodes,
        customMessage: normalizedHoliday.defaultMessage,
      }
    };

    setHolidaysList(updated);
    setHolidaySettings(updatedHolidaySettings);
    const nextCfg = buildCurrentGreetingConfig({
      holidays: {
        enabled: true,
        holidaysList: updated,
        holidaySettings: updatedHolidaySettings,
        updatedAt: new Date().toISOString(),
      }
    });
    await persistGreetingConfig(nextCfg);
    setShowHolidayModal(false);
    setEditingHoliday(null);
    setCardSendSuccessMsg(
      isExisting
        ? `Xác nhận thành công! Đã cập nhật và kích hoạt thiệp mùa lễ "${normalizedHoliday.name}" (lặp lại hàng năm).`
        : `Xác nhận thành công! Đã thêm và kích hoạt thiệp mùa lễ "${normalizedHoliday.name}" (lặp lại hàng năm).`
    );
    setTimeout(() => setCardSendSuccessMsg(''), 4500);
  };

  const handleDeleteHoliday = (holidayId: string) => {
    if (!canDeleteCards) return;
    setDeleteConfirmHolidayId(holidayId);
  };

  const confirmDeleteHoliday = async () => {
    if (!canDeleteCards) return;
    if (!deleteConfirmHolidayId) return;
    const updated = holidaysList.filter(item => item.id !== deleteConfirmHolidayId);
    const nextSettings = { ...holidaySettings };
    delete nextSettings[deleteConfirmHolidayId];
    setHolidaysList(updated);
    setHolidaySettings(nextSettings);
    const nextCfg = buildCurrentGreetingConfig({
      holidays: {
        enabled: true,
        holidaysList: updated,
        holidaySettings: nextSettings,
        updatedAt: new Date().toISOString(),
      }
    });
    await persistGreetingConfig(nextCfg);
    setDeleteConfirmHolidayId(null);
  };

  const [cardSendSuccessMsg, setCardSendSuccessMsg] = useState('');

  const handleSaveTierThresholds = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditTiers) return;
    setTierThresholds(tempThresholds);
    safeSetItem('shop_tier_thresholds', JSON.stringify(tempThresholds));
    if (onSaveTierThresholds) {
      await onSaveTierThresholds(tempThresholds);
    }
    setShowEditTierModal(false);
  };

  const handleToggleFlagUser = (accountKey: string, status: string, note = '') => {
    if (!canEditFraud) return;
    const updated = { ...flaggedUsers };
    if (status === 'reset') {
      delete updated[accountKey];
    } else {
      updated[accountKey] = { status, note };
    }
    setFlaggedUsers(updated);
    safeSetItem('shop_flagged_users', JSON.stringify(updated));
  };

  // Compute unified customer list (excluding deleted/revoked accounts across ALL CRM views)
  const customerList = useMemo(() => {
    const map = new Map<string, any>();
    const allUsersByUid = new Map<string, any>();
    const customerByPhone = new Map<string, any>();
    const customerByEmail = new Map<string, any>();

    const revokedUidDeletedAt = new Map<string, number>();
    const revokedEmailDeletedAt = new Map<string, number>();
    const revokedPhoneDeletedAt = new Map<string, number>();
    (revokedCustomerAccounts || []).forEach((r: any) => {
      if (!r || typeof r !== 'object') return;
      const deletedMs = Math.max(1, toTimestampMs(r.deletedAt));
      if (r.uid) {
        const k = String(r.uid).trim();
        revokedUidDeletedAt.set(k, Math.max(revokedUidDeletedAt.get(k) || 0, deletedMs));
      }
      if (r.email) {
        const k = String(r.email).toLowerCase().trim();
        revokedEmailDeletedAt.set(k, Math.max(revokedEmailDeletedAt.get(k) || 0, deletedMs));
      }
      if (r.customEmail) {
        const k = String(r.customEmail).toLowerCase().trim();
        revokedEmailDeletedAt.set(k, Math.max(revokedEmailDeletedAt.get(k) || 0, deletedMs));
      }
      const np = normalizePhoneStr(r.phone);
      if (np) {
        revokedPhoneDeletedAt.set(np, Math.max(revokedPhoneDeletedAt.get(np) || 0, deletedMs));
      }
    });

    const deletedCustomerUids = new Set<string>();

    (customerUsers || []).forEach(u => {
      if (!u) return;
      const uid = String(u.uid || u.id || '').trim();
      if (!uid) return;
      const revokedAtMs = revokedUidDeletedAt.get(uid) || 0;
      const accountFreshMs = Math.max(
        toTimestampMs(u.createdAt),
        toTimestampMs(u.customerLastLoginAt || u.lastLoginAt),
        toTimestampMs(u.customerLastActiveAt || u.lastActiveAt)
      );
      if (u.hasCustomerProfile === false) {
        deletedCustomerUids.add(uid);
        return;
      }
      if (revokedAtMs > 0 && accountFreshMs <= revokedAtMs + 1000) {
        deletedCustomerUids.add(uid);
        return;
      }
      allUsersByUid.set(uid, u);

      const isPrivilegedDoc = isStaffOrAdminUserDoc(u);
      const hasCustomerPortalSession =
        u.hasCustomerProfile === true ||
        Boolean(u.customerLastLoginAt) ||
        Boolean(u.customerLastActiveAt) ||
        Boolean(u.lastLoginAt) ||
        Boolean(u.lastLoginMethod);
      if (isPrivilegedDoc && !hasCustomerPortalSession) return;

      const normPhone = normalizePhoneStr(u.phone);
      const rawEmail = !isSyntheticCustomerEmail(u.email) ? String(u.email || '').toLowerCase().trim() : '';
      const customEmail = String(u.customEmail || '').toLowerCase().trim();
      if (normPhone && !customerByPhone.has(normPhone)) customerByPhone.set(normPhone, u);
      if (rawEmail && !customerByEmail.has(rawEmail)) customerByEmail.set(rawEmail, u);
      if (customEmail && !customerByEmail.has(customEmail)) customerByEmail.set(customEmail, u);

      const displayName = resolveAccountDisplayName(u);
      const accountLabel = resolveAccountIdentifier(u);
      const customerCode = getCustomerCode({
        customerCode: u.customerCode,
        userId: uid,
        email: rawEmail || customEmail,
        phone: u.phone,
        key: uid
      });

      map.set(uid, {
        key: uid,
        uid,
        hasAccount: true,
        customerCode,
        account: accountLabel,
        accountLabel,
        name: displayName,
        phone: String(u.phone || ''),
        email: rawEmail || customEmail,
        customEmail,
        registeredBy: String(u.registeredBy || ''),
        createdAt: u.createdAt || '',
        lastLoginAt: u.customerLastLoginAt || u.lastLoginAt || '',
        lastActiveAt: u.customerLastActiveAt || u.lastActiveAt || '',
        lastLoginMethod: u.customerLastLoginMethod || u.lastLoginMethod || '',
        loginCount: Math.max(0, Number(u.customerLoginCount ?? u.loginCount) || 0),
        role: u.role || 'customer',
        accountCoins: Math.max(0, Number(u.coins) || 0),
        netCoinsUsed: 0,
        expectedEarnedCoins: 0,
        address: Array.isArray(u.addresses) && u.addresses[0] ? (u.addresses[0].fullAddress || u.addresses[0].address || '') : '',
        ordersCount: 0,
        totalSpent: 0,
        boomedCount: 0,
        boomedAmount: 0,
        completedCount: 0,
        lastOrderDate: u.createdAt || '',
        orders: []
      });
    });

    orders.forEach(order => {
      if (isTestOrSampleOrder(order)) return;

      const customer = order.customer || {};
      const orderPhone = customer.phone || order.phone || order.shippingAddress?.phone || '';
      const orderEmail = customer.email || order.email || order.shippingAddress?.email || order.userEmail || '';
      const orderName = customer.name || order.customerName || order.shippingAddress?.name || 'Khách vãng lai';

      const validUid = order.userId && order.userId !== 'guest' ? String(order.userId).trim() : '';
      const normOrderPhone = normalizePhoneStr(orderPhone);
      const cleanEmailKey = String(orderEmail || '').toLowerCase().trim();

      if (validUid && deletedCustomerUids.has(validUid)) return;

      const matchedUser =
        (validUid && allUsersByUid.get(validUid)) ||
        (!validUid && normOrderPhone && customerByPhone.get(normOrderPhone)) ||
        (!validUid && cleanEmailKey && customerByEmail.get(cleanEmailKey)) ||
        null;

      if (matchedUser && isStaffOrAdminUserDoc(matchedUser) && !map.has(String(matchedUser.uid || matchedUser.id || '').trim())) {
        const matchedHasCustomerSession =
          matchedUser.hasCustomerProfile === true ||
          Boolean(matchedUser.customerLastLoginAt) ||
          Boolean(matchedUser.customerLastActiveAt) ||
          Boolean(matchedUser.lastLoginAt) ||
          Boolean(matchedUser.lastLoginMethod);
        if (!matchedHasCustomerSession && String(order.userId || '') !== String(matchedUser.uid || matchedUser.id || '')) {
          return;
        }
      }

      // Filter out deleted / revoked accounts so they never appear in Tiers, Coins, or Fraud
      if (!matchedUser) {
        if (validUid && (revokedUidDeletedAt.has(validUid) || customerUsersLoaded)) return;
        if (cleanEmailKey && revokedEmailDeletedAt.has(cleanEmailKey)) return;
        if (normOrderPhone && revokedPhoneDeletedAt.has(normOrderPhone)) return;
      }

      const matchedUid = matchedUser ? String(matchedUser.uid || matchedUser.id || '').trim() : '';
      const key = matchedUid || normOrderPhone || cleanEmailKey || `guest_${String(order.id)}`;

      if (!map.has(key)) {
        const displayName = matchedUser ? resolveAccountDisplayName(matchedUser, orderName) : orderName;
        const accountLabel = matchedUser
          ? resolveAccountIdentifier(matchedUser, cleanEmailKey || orderPhone || 'Khách vãng lai')
          : ((!isSyntheticCustomerEmail(cleanEmailKey) ? cleanEmailKey : '') || orderPhone || 'Khách vãng lai');
        const customerCode = getCustomerCode({
          customerCode: matchedUser?.customerCode || order.customerCode || customer.customerCode,
          userId: matchedUid || validUid,
          email: matchedUser ? (!isSyntheticCustomerEmail(matchedUser.email) ? matchedUser.email : matchedUser.customEmail) : cleanEmailKey,
          phone: matchedUser?.phone || orderPhone,
          key
        });

        map.set(key, {
          key,
          uid: matchedUid || undefined,
          hasAccount: Boolean(matchedUser),
          isPrivilegedAccount: Boolean(matchedUser && isStaffOrAdminUserDoc(matchedUser)),
          customerCode,
          account: accountLabel,
          accountLabel,
          name: displayName,
          phone: matchedUser ? String(matchedUser.phone || '') : String(orderPhone || ''),
          email: matchedUser
            ? (!isSyntheticCustomerEmail(matchedUser.email) ? String(matchedUser.email || '').toLowerCase().trim() : String(matchedUser.customEmail || '').toLowerCase().trim())
            : cleanEmailKey,
          customEmail: matchedUser ? String(matchedUser.customEmail || '').toLowerCase().trim() : '',
          registeredBy: matchedUser ? String(matchedUser.registeredBy || '') : '',
          createdAt: matchedUser?.createdAt || '',
          lastLoginAt: matchedUser?.customerLastLoginAt || matchedUser?.lastLoginAt || '',
          lastActiveAt: matchedUser?.customerLastActiveAt || matchedUser?.lastActiveAt || '',
          lastLoginMethod: matchedUser?.customerLastLoginMethod || matchedUser?.lastLoginMethod || '',
          loginCount: matchedUser ? Math.max(0, Number(matchedUser.customerLoginCount ?? matchedUser.loginCount) || 0) : 0,
          role: matchedUser?.role || 'customer',
          accountCoins: matchedUser ? Math.max(0, Number(matchedUser.coins) || 0) : null,
          netCoinsUsed: 0,
          expectedEarnedCoins: 0,
          address: customer.fullAddress || customer.address || order.shippingAddress?.address || '',
          ordersCount: 0,
          totalSpent: 0,
          boomedCount: 0,
          boomedAmount: 0,
          completedCount: 0,
          lastOrderDate: order.createdAt,
          orders: []
        });
      }

      const rec = map.get(key);
      rec.ordersCount += 1;
      rec.orders.push(order);

      const isBoomed = Boolean(order.isBoomed) ||
        order.status === 'Giao không thành công' ||
        order.status === 'Giao hàng không thành công' ||
        order.status === 'Giao thất bại' ||
        order.status === 'Boom hàng' ||
        Boolean(order.failedDeliveryReason) ||
        (order.cancelReason && order.cancelReason.toLowerCase().includes('boom'));

      const isCompleted = order.status === 'Đã giao đơn hàng' || order.status === 'Đã giao' || order.status === 'Đã giao hàng';
      const isCancelled = order.status === 'Đã hủy' || isBoomed;

      if (!isCancelled && !order.coinsRefunded && Number(order.coinsUsed) > 0) {
        rec.netCoinsUsed += Number(order.coinsUsed) || 0;
      }

      if (isBoomed) {
        rec.boomedCount += 1;
        rec.boomedAmount += Number(order.total || 0);
      }
      if (isCompleted) {
        rec.completedCount += 1;
        rec.totalSpent += (order.total || 0);
        rec.expectedEarnedCoins = (rec.expectedEarnedCoins || 0) + calculateEarnedCoins(Number(order.total) || 0, coinSettings);
      }

      if (!rec.lastOrderDate || new Date(order.createdAt).getTime() > new Date(rec.lastOrderDate).getTime()) {
        rec.lastOrderDate = order.createdAt;
      }
    });

    return Array.from(map.values()).map(c => {
      let calculatedTier = 'Đồng';
      if (c.totalSpent >= tierThresholds.diamondMin) calculatedTier = 'Kim Cương';
      else if (c.totalSpent >= tierThresholds.goldMin) calculatedTier = 'Vàng';
      else if (c.totalSpent >= tierThresholds.silverMin) calculatedTier = 'Bạc';

      // Auto Blacklist Condition Evaluation
      let isAutoBlacklisted = false;
      const reasons: string[] = [];
      const failureRate = c.ordersCount > 0 ? Math.round((c.boomedCount / c.ordersCount) * 100) : 0;

      if (blacklistConfig.enabled) {
        const cond1 = blacklistConfig.condFailedCountEnabled && c.boomedCount >= blacklistConfig.condFailedCount;
        if (cond1) reasons.push(`Thất bại >= ${blacklistConfig.condFailedCount} đơn (${c.boomedCount} đơn)`);

        const cond2 = blacklistConfig.condFailedAmountEnabled && c.boomedAmount >= blacklistConfig.condFailedAmount;
        if (cond2) reasons.push(`Tiền thất bại >= ${blacklistConfig.condFailedAmount.toLocaleString('vi-VN')}đ (${c.boomedAmount.toLocaleString('vi-VN')}đ)`);

        const cond3 = blacklistConfig.condFailedRateEnabled && c.ordersCount >= blacklistConfig.condFailedRateMinOrders && failureRate >= blacklistConfig.condFailedRate;
        if (cond3) reasons.push(`Tỷ lệ thất bại ${failureRate}% >= ${blacklistConfig.condFailedRate}% (tổng ${c.ordersCount} đơn)`);

        if (blacklistConfig.matchType === 'OR') {
          isAutoBlacklisted = Boolean(cond1 || cond2 || cond3);
        } else {
          const anyEnabled = blacklistConfig.condFailedCountEnabled || blacklistConfig.condFailedAmountEnabled || blacklistConfig.condFailedRateEnabled;
          isAutoBlacklisted = anyEnabled && (
            (!blacklistConfig.condFailedCountEnabled || cond1) &&
            (!blacklistConfig.condFailedAmountEnabled || cond2) &&
            (!blacklistConfig.condFailedRateEnabled || cond3)
          );
        }
      }

      const manualFlag = flaggedUsers[c.key]?.status;
      const isManualSafe = manualFlag === 'safe';
      const isManualBlacklist = manualFlag === 'blacklist';
      let fraudRisk: 'safe' | 'warning' | 'blacklist' = 'safe';
      let warningLevel: 'green' | 'yellow' | 'red' = 'green';

      if (isManualSafe) {
        fraudRisk = 'safe';
        warningLevel = 'green';
      } else if (isManualBlacklist || isAutoBlacklisted) {
        fraudRisk = 'blacklist';
        warningLevel = 'red';
      } else if (manualFlag === 'warning' || manualFlag === 'high_risk' || c.boomedCount >= 1) {
        fraudRisk = 'warning';
        warningLevel = 'yellow';
      }

      const coinsBalance = c.accountCoins !== null && c.accountCoins !== undefined
        ? c.accountCoins
        : (c.hasAccount ? (customerCoins[c.key] ?? 0) : 0);

      const expectedCoins = c.hasAccount
        ? Math.max(0, (c.expectedEarnedCoins || 0) - (c.netCoinsUsed || 0))
        : 0;

      return {
        ...c,
        tier: calculatedTier,
        calculatedTier,
        fraudRisk,
        warningLevel,
        isAutoBlacklisted,
        isManualBlacklist,
        violationReasons: reasons,
        failureRate,
        coinsBalance,
        expectedCoins,
        flagNote: flaggedUsers[c.key]?.note || ''
      };
    });
  }, [orders, customerUsers, customerUsersLoaded, revokedCustomerAccounts, tierThresholds, flaggedUsers, customerCoins, coinSettings, blacklistConfig]);

  // Registered customer accounts & recent session tracking
  const registeredAccounts = useMemo(() => {
    return customerList
      .filter(c => c.hasAccount && Boolean(c.uid))
      .map(c => {
        const lastLoginMs = toTimestampMs(c.lastLoginAt);
        const lastActiveMs = toTimestampMs(c.lastActiveAt);
        const latestSessionMs = Math.max(lastLoginMs, lastActiveMs);
        const createdMs = toTimestampMs(c.createdAt);
        return {
          ...c,
          lastLoginMs,
          lastActiveMs,
          latestSessionMs,
          createdMs
        };
      });
  }, [customerList]);

  const accountStats = useMemo(() => {
    const dayMs = 24 * 60 * 60 * 1000;
    const weekMs = 7 * dayMs;
    return {
      total: registeredAccounts.length,
      active24h: registeredAccounts.filter(a => a.latestSessionMs > 0 && nowTs - a.latestSessionMs <= dayMs).length,
      active7d: registeredAccounts.filter(a => a.latestSessionMs > 0 && nowTs - a.latestSessionMs <= weekMs).length,
      neverLogged: registeredAccounts.filter(a => a.latestSessionMs === 0).length
    };
  }, [registeredAccounts, nowTs]);

  const filteredAccounts = useMemo(() => {
    const q = customerSearch.toLowerCase().trim();
    const dayMs = 24 * 60 * 60 * 1000;
    const weekMs = 7 * dayMs;

    const items = registeredAccounts.filter(acc => {
      const matchQuery = !q ||
        (acc.customerCode || '').toLowerCase().includes(q) ||
        (acc.accountLabel || '').toLowerCase().includes(q) ||
        (acc.name || '').toLowerCase().includes(q) ||
        (acc.phone || '').includes(q) ||
        (acc.email || '').toLowerCase().includes(q) ||
        String(acc.uid || '').toLowerCase().includes(q);
      if (!matchQuery) return false;

      if (accountActivityFilter === 'today') {
        return acc.latestSessionMs > 0 && nowTs - acc.latestSessionMs <= dayMs;
      }
      if (accountActivityFilter === '7days') {
        return acc.latestSessionMs > 0 && nowTs - acc.latestSessionMs <= weekMs;
      }
      if (accountActivityFilter === 'inactive') {
        return acc.latestSessionMs > 0 && nowTs - acc.latestSessionMs > weekMs;
      }
      if (accountActivityFilter === 'never') {
        return acc.latestSessionMs === 0;
      }
      return true;
    });

    return [...items].sort((a, b) => {
      if (accountSortBy === 'newest_created') {
        return b.createdMs - a.createdMs;
      }
      if (accountSortBy === 'most_logins') {
        if ((b.loginCount || 0) !== (a.loginCount || 0)) {
          return (b.loginCount || 0) - (a.loginCount || 0);
        }
        return b.latestSessionMs - a.latestSessionMs;
      }
      if (b.latestSessionMs !== a.latestSessionMs) {
        return b.latestSessionMs - a.latestSessionMs;
      }
      return b.createdMs - a.createdMs;
    });
  }, [registeredAccounts, customerSearch, accountActivityFilter, accountSortBy, nowTs]);

  const handleConfirmDeleteAccount = async () => {
    if (!canDeleteAccounts || !deleteConfirmAccount || !onDeleteCustomerAccount) return;
    setIsDeletingAccount(true);
    try {
      await onDeleteCustomerAccount(deleteConfirmAccount);
      setDeleteConfirmAccount(null);
    } catch (err) {
      console.error('Lỗi khi xóa tài khoản khách hàng:', err);
    } finally {
      setIsDeletingAccount(false);
    }
  };

  // Filtered customer list
  const filteredCustomers = useMemo(() => {
    return customerList.filter(c => {
      const q = customerSearch.toLowerCase().trim();
      const matchQuery = !q ||
        (c.customerCode || '').toLowerCase().includes(q) ||
        (c.accountLabel || '').toLowerCase().includes(q) ||
        (c.account || '').toLowerCase().includes(q) ||
        (c.name || '').toLowerCase().includes(q) ||
        (c.phone || '').includes(q) ||
        (c.email || '').toLowerCase().includes(q);

      if (!matchQuery) return false;

      if (mgmtSection === 'tiers') {
        if (selectedTierFilter !== 'all' && c.tier !== selectedTierFilter) return false;
      } else if (mgmtSection === 'fraud') {
        if (fraudFilter !== 'all' && c.fraudRisk !== fraudFilter) return false;
      }

      return true;
    });
  }, [customerList, customerSearch, mgmtSection, selectedTierFilter, fraudFilter]);

  // Execute configuration & activation for each greeting card sub-section
  const handleSendMilestoneCard = async () => {
    if (!canCreateCards && !canEditCards) return;
    const nextCfg = buildCurrentGreetingConfig({
      milestones: {
        enabled: true,
        selectedYears: milestoneSelectedYears,
        voucherCode: milestoneVouchers[0] || '',
        voucherCodes: milestoneVouchers,
        message: milestoneMessage,
        updatedAt: new Date().toISOString(),
      }
    });
    await persistGreetingConfig(nextCfg);
    setCardSendSuccessMsg('Xác nhận thành công! Đã kích hoạt tự động thiệp tri ân kỷ niệm cho khách hàng khi đăng nhập đúng mốc gắn bó.');
    setTimeout(() => setCardSendSuccessMsg(''), 4500);
  };

  const handleSendBirthdayCard = async () => {
    if (!canCreateCards && !canEditCards) return;
    const nextCfg = buildCurrentGreetingConfig({
      birthday: {
        enabled: true,
        voucherCode: birthdayVouchers[0] || '',
        voucherCodes: birthdayVouchers,
        message: birthdayMessage,
        updatedAt: new Date().toISOString(),
      }
    });
    await persistGreetingConfig(nextCfg);
    setCardSendSuccessMsg('Kích hoạt thành công! Hệ thống sẽ tự động hiển thị thiệp chúc mừng kèm ưu đãi vào đúng ngày sinh nhật khi khách hàng đăng nhập.');
    setTimeout(() => setCardSendSuccessMsg(''), 4500);
  };

  const handleSaveAndSendVipCard = async (tier: 'silver' | 'gold' | 'diamond') => {
    if (!canEditCards) return;
    const tierName = tier === 'silver' ? 'Bạc' : (tier === 'gold' ? 'Vàng' : 'Kim Cương');
    const currentCodes = normalizeVoucherCodeList(vipCardsConfig[tier].voucherCodes, vipCardsConfig[tier].voucher);
    const nextCfg = buildCurrentGreetingConfig({
      vipUpgrade: {
        silver: { ...vipCardsConfig.silver, enabled: true },
        gold: { ...vipCardsConfig.gold, enabled: true },
        diamond: { ...vipCardsConfig.diamond, enabled: true },
        [tier]: {
          ...vipCardsConfig[tier],
          voucher: currentCodes[0] || '',
          voucherCodes: currentCodes,
          enabled: true,
          updatedAt: new Date().toISOString()
        },
      }
    });
    await persistGreetingConfig(nextCfg);
    setCardSendSuccessMsg(`Kích hoạt thành công! Đã thiết lập tự động thiệp vinh danh Hạng ${tierName} khi khách hàng đạt hạng.`);
    setTimeout(() => setCardSendSuccessMsg(''), 4500);
  };

  const renderMultiVoucherSelector = ({
    selectedCodes,
    onChange,
    disabled = false,
    accentColor = 'purple',
    filterPredicate,
    emptyMessage,
  }: {
    selectedCodes: string[];
    onChange: (nextCodes: string[]) => void;
    disabled?: boolean;
    accentColor?: 'purple' | 'pink' | 'amber' | 'indigo';
    filterPredicate?: (v: any) => boolean;
    emptyMessage?: string;
  }) => {
    const cleanSelected = normalizeVoucherCodeList(selectedCodes);
    const filteredList = filterPredicate ? vouchers.filter(filterPredicate) : vouchers;
    const filteredCodeSet = new Set(
      filteredList.map((v) => String(v?.code || '').trim().toUpperCase()).filter(Boolean)
    );
    const themeMap = {
      purple: {
        chip: 'bg-purple-50 text-purple-800 border-purple-200',
        activeRow: 'bg-purple-50/70 border-purple-300',
        accent: 'accent-purple-600',
      },
      pink: {
        chip: 'bg-pink-50 text-pink-800 border-pink-200',
        activeRow: 'bg-pink-50/70 border-pink-300',
        accent: 'accent-pink-600',
      },
      amber: {
        chip: 'bg-amber-50 text-amber-900 border-amber-200',
        activeRow: 'bg-amber-50/70 border-amber-300',
        accent: 'accent-amber-600',
      },
      indigo: {
        chip: 'bg-indigo-50 text-indigo-800 border-indigo-200',
        activeRow: 'bg-indigo-50/70 border-indigo-300',
        accent: 'accent-indigo-600',
      },
    }[accentColor];

    const toggleCode = (code: string) => {
      if (disabled) return;
      const targetUpper = code.trim().toUpperCase();
      const exists = cleanSelected.some((c) => c.toUpperCase() === targetUpper);
      if (exists) {
        onChange(cleanSelected.filter((c) => c.toUpperCase() !== targetUpper));
      } else {
        onChange([...cleanSelected, code.trim()]);
      }
    };

    return (
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-gray-500">
            Đã chọn <strong className="text-gray-900">{cleanSelected.length}</strong> mã ưu đãi
          </span>
          {cleanSelected.length > 0 && !disabled && (
            <button
              type="button"
              onClick={() => onChange([])}
              className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
            >
              Bỏ chọn tất cả
            </button>
          )}
        </div>

        {cleanSelected.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {cleanSelected.map((code) => {
              const isMismatch = filterPredicate && !filteredCodeSet.has(code.trim().toUpperCase());
              return (
                <span
                  key={code}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-mono font-bold ${
                    isMismatch ? 'bg-amber-50 text-amber-800 border-amber-300' : themeMap.chip
                  }`}
                >
                  <span>{code}</span>
                  {isMismatch && (
                    <span className="font-sans text-[10px] font-semibold text-amber-700">
                      (khác đối tượng)
                    </span>
                  )}
                  {!disabled && (
                    <button
                      type="button"
                      onClick={() => toggleCode(code)}
                      className="hover:text-rose-600 cursor-pointer"
                      aria-label={`Bỏ mã ${code}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </span>
              );
            })}
          </div>
        )}

        {filteredList.length === 0 ? (
          <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 text-[11px] text-gray-500 font-medium">
            {emptyMessage || 'Chưa có mã ưu đãi phù hợp. Bạn có thể tạo mã ở mục Quản lý Mã ưu đãi.'}
          </div>
        ) : (
          <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1 custom-scrollbar border border-gray-200 rounded-2xl p-2 bg-gray-50/50">
            {filteredList.map((v) => {
              const vCode = String(v.code || '').trim();
              if (!vCode) return null;
              const isChecked = cleanSelected.some((c) => c.toUpperCase() === vCode.toUpperCase());
              const isShip = getVoucherCategory(v) === 'shipping';
              const discountText = v.discountPercent
                ? `Giảm ${v.discountPercent}%`
                : `Giảm ${(Number(v.discount) || 0).toLocaleString('vi-VN')}đ`;

              return (
                <label
                  key={v.id || vCode}
                  className={`flex items-center gap-2.5 p-2.5 rounded-xl border transition-colors ${
                    disabled ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer hover:bg-white'
                  } ${isChecked ? themeMap.activeRow : 'bg-white border-gray-200'}`}
                >
                  <input
                    type="checkbox"
                    disabled={disabled}
                    checked={isChecked}
                    onChange={() => toggleCode(vCode)}
                    className={`w-4 h-4 shrink-0 ${themeMap.accent}`}
                  />
                  <div className="min-w-0 flex-1 flex flex-wrap items-center gap-1.5">
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-black border ${
                        isShip
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      {isShip ? 'Phí ship' : 'Giảm giá SP'}
                    </span>
                    <span className="font-mono font-black text-xs text-gray-900">{vCode}</span>
                    <span className="text-[11px] font-semibold text-gray-600">{discountText}</span>
                    {v.targetAudience === 'anniversary' && (
                      <span className="px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200 text-[10px] font-bold">
                        Mốc {v.anniversaryYears || 1} năm
                      </span>
                    )}
                    {v.name && (
                      <span className="text-[11px] text-gray-400 font-normal truncate max-w-[180px]">
                        ({v.name})
                      </span>
                    )}
                  </div>
                </label>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const handleSyncCoinsWithSettings = async () => {
    if (!canEditCoins || !onSyncAllCustomerCoins) return;
    const targets = registeredAccounts
      .filter(acc => acc.uid && acc.coinsBalance !== acc.expectedCoins)
      .map(acc => ({
        uid: String(acc.uid),
        coins: acc.expectedCoins,
        name: acc.name
      }));
    if (targets.length === 0) {
      setAdjustCoinSuccessMsg('Tất cả tài khoản khách hàng đã khớp với thiết lập điểm tích xu!');
      setTimeout(() => setAdjustCoinSuccessMsg(null), 3500);
      return;
    }
    setIsSyncingCoins(true);
    try {
      await onSyncAllCustomerCoins(targets);
      setAdjustCoinSuccessMsg(`Đã đồng bộ số dư xu theo thiết lập cho ${targets.length} tài khoản khách hàng!`);
      setTimeout(() => setAdjustCoinSuccessMsg(null), 4000);
    } catch (err) {
      console.error('Lỗi đồng bộ xu:', err);
    } finally {
      setIsSyncingCoins(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-pink-100 text-pink-700 flex items-center justify-center shrink-0">
            {isCustomerMgmt ? <Users className="w-6 h-6" /> : <HeartHandshake className="w-6 h-6" />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
                {isCustomerMgmt
                  ? mgmtSection === 'accounts'
                    ? 'Tài Khoản Khách Hàng & Phiên Đăng Nhập'
                    : mgmtSection === 'coins'
                    ? 'Quản Lý Điểm Tích Xu'
                    : mgmtSection === 'fraud'
                    ? 'Nghi Vấn Gian Lận & Boom Hàng'
                    : 'Hạng Thành Viên Khách Hàng'
                  : careSection === 'cards'
                  ? 'Quản Lý Thiệp Mừng Online'
                  : 'Trả Lời Đánh Giá Của Khách'}
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-pink-50 text-pink-700 border border-pink-200">
                Shop Sinh Viên Care
              </span>
            </div>
            <p className="text-xs text-gray-500 font-medium mt-0.5">
              {isCustomerMgmt
                ? mgmtSection === 'accounts'
                  ? 'Theo dõi phiên đăng nhập gần nhất, lịch sử hoạt động và quản lý xóa tài khoản khách hàng 🐾'
                  : 'Phân hạng thành viên, quản lý điểm tích xu và kiểm soát nghi vấn gian lận, boom hàng 🐾'
                : 'Phản hồi đánh giá của người mua và quản lý thiệp mừng online tự động gửi đến khách hàng 💌'}
            </p>
          </div>
        </div>

        {isCustomerMgmt && mgmtSection === 'tiers' && canEditTiers && (
          <button
            type="button"
            onClick={() => {
              setTempThresholds(tierThresholds);
              setShowEditTierModal(true);
            }}
            className="px-4 py-2.5 bg-primary/10 hover:bg-primary/20 text-primary-dark font-black rounded-xl text-xs flex items-center gap-2 transition-all cursor-pointer self-start sm:self-auto shrink-0 shadow-xs"
          >
            <Edit3 className="w-4 h-4" />
            <span>Sửa định mức tiền các hạng</span>
          </button>
        )}
      </div>

      {/* ============================================================== */}
      {/* 1. QUẢN LÝ KHÁCH HÀNG TAB                                      */}
      {/* ============================================================== */}
      {isCustomerMgmt && (
        <div className="space-y-6">

          {/* SECTION 0: TÀI KHOẢN KHÁCH HÀNG & THEO DÕI PHIÊN ĐĂNG NHẬP */}
          {mgmtSection === 'accounts' && (
            <div className="space-y-6">
              {/* Summary Activity KPIs */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-4 rounded-3xl border-2 border-indigo-200 bg-indigo-50/50 text-indigo-900 flex flex-col justify-between space-y-2 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-black text-xs flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-indigo-600" />
                      Tổng tài khoản
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/90 text-indigo-700">Đã đăng ký</span>
                  </div>
                  <div className="text-2xl font-black">
                    {accountStats.total} <span className="text-xs font-medium">tài khoản</span>
                  </div>
                </div>

                <div className="p-4 rounded-3xl border-2 border-emerald-200 bg-emerald-50/50 text-emerald-900 flex flex-col justify-between space-y-2 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-black text-xs flex items-center gap-1.5">
                      <Activity className="w-4 h-4 text-emerald-600" />
                      Hoạt động 24h qua
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/90 text-emerald-700">Mới nhất</span>
                  </div>
                  <div className="text-2xl font-black">
                    {accountStats.active24h} <span className="text-xs font-medium">tài khoản</span>
                  </div>
                </div>

                <div className="p-4 rounded-3xl border-2 border-sky-200 bg-sky-50/50 text-sky-900 flex flex-col justify-between space-y-2 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-black text-xs flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-sky-600" />
                      Hoạt động 7 ngày
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/90 text-sky-700">Thường xuyên</span>
                  </div>
                  <div className="text-2xl font-black">
                    {accountStats.active7d} <span className="text-xs font-medium">tài khoản</span>
                  </div>
                </div>

                <div className="p-4 rounded-3xl border-2 border-gray-200 bg-gray-50/80 text-gray-800 flex flex-col justify-between space-y-2 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-black text-xs flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-amber-600" />
                      Chưa ghi nhận phiên
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white text-gray-600">Chờ đăng nhập</span>
                  </div>
                  <div className="text-2xl font-black">
                    {accountStats.neverLogged} <span className="text-xs font-medium">tài khoản</span>
                  </div>
                </div>
              </div>

              {/* Accounts Table & Filters */}
              <div className="bg-white rounded-3xl border border-gray-200 overflow-hidden shadow-sm">
                <div className="p-4 bg-gray-50/70 border-b border-gray-200 space-y-3">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div>
                      <h4 className="font-black text-gray-900 text-xs uppercase tracking-wider">
                        Danh Sách Tài Khoản Khách Hàng & Theo Dõi Phiên Đăng Nhập ({filteredAccounts.length} / {registeredAccounts.length})
                      </h4>
                      <p className="text-[11px] text-gray-500 font-medium mt-0.5">
                        Khi xóa tài khoản, khách hàng bị đăng xuất ngay lập tức, không thể đăng nhập lại và phải đăng ký tài khoản mới.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative w-full sm:w-64">
                        <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={customerSearch}
                          onChange={e => setCustomerSearch(e.target.value)}
                          placeholder="Tìm mã KH, tên, SĐT, email..."
                          className="w-full pl-9 pr-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-medium outline-none focus:border-indigo-500"
                        />
                      </div>

                      <select
                        value={accountSortBy}
                        onChange={e => setAccountSortBy(e.target.value as any)}
                        className="px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-700 outline-none focus:border-indigo-500 cursor-pointer"
                      >
                        <option value="recent_session">Sắp xếp: Phiên gần nhất</option>
                        <option value="newest_created">Sắp xếp: Mới đăng ký</option>
                        <option value="most_logins">Sắp xếp: Nhiều lượt đăng nhập</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                    <span className="text-gray-500 mr-1">Lọc hoạt động:</span>
                    {[
                      { id: 'all', label: 'Tất cả' },
                      { id: 'today', label: 'Trong 24h qua' },
                      { id: '7days', label: '7 ngày qua' },
                      { id: 'inactive', label: 'Ít hoạt động (> 7 ngày)' },
                      { id: 'never', label: 'Chưa ghi nhận' }
                    ].map(opt => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setAccountActivityFilter(opt.id as any)}
                        className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                          accountActivityFilter === opt.id
                            ? 'bg-indigo-600 text-white shadow-2xs'
                            : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-100'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-gray-50/50 border-b text-[11px] font-black text-gray-500 uppercase">
                        <th className="py-3 px-4">Mã KH</th>
                        <th className="py-3 px-4">Khách hàng</th>
                        <th className="py-3 px-4">Tài khoản đăng nhập</th>
                        <th className="py-3 px-4">Ngày đăng ký</th>
                        <th className="py-3 px-4">Phiên đăng nhập gần nhất</th>
                        <th className="py-3 px-4 text-center">Đơn hàng / Xu</th>
                        <th className="py-3 px-4 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {filteredAccounts.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-10 text-center text-gray-400 font-medium">
                            Không tìm thấy tài khoản khách hàng phù hợp với bộ lọc hiện tại
                          </td>
                        </tr>
                      ) : (
                        filteredAccounts.map(acc => {
                          const isOnlineSoon = acc.latestSessionMs > 0 && nowTs - acc.latestSessionMs <= 15 * 60 * 1000;
                          const isRecent24h = acc.latestSessionMs > 0 && nowTs - acc.latestSessionMs <= 24 * 60 * 60 * 1000;
                          const sessionStatusColor = isOnlineSoon
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                            : isRecent24h
                            ? 'bg-sky-100 text-sky-800 border-sky-200'
                            : acc.latestSessionMs > 0
                            ? 'bg-gray-100 text-gray-700 border-gray-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200';
                          const dotColor = isOnlineSoon
                            ? 'bg-emerald-500'
                            : isRecent24h
                            ? 'bg-sky-500'
                            : acc.latestSessionMs > 0
                            ? 'bg-gray-400'
                            : 'bg-amber-400';
                          const primarySessionTs = acc.latestSessionMs;
                          const showActiveDiff = acc.lastActiveMs > acc.lastLoginMs + 60000 && acc.lastLoginMs > 0;

                          return (
                            <tr key={acc.key} className="hover:bg-indigo-50/20">
                              <td className="py-3.5 px-4">
                                <span className="inline-block px-2 py-0.5 rounded-md bg-sky-50 text-sky-700 border border-sky-200 font-mono font-bold text-[11px]">
                                  {acc.customerCode}
                                </span>
                              </td>
                              <td className="py-3.5 px-4">
                                <div className="flex items-center gap-2">
                                  <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`} />
                                  <div>
                                    <div className="font-bold text-gray-900">{acc.name}</div>
                                    <div className="text-[10px] font-mono text-gray-400">
                                      ID: {String(acc.uid).slice(0, 14)}{String(acc.uid).length > 14 ? '...' : ''}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="py-3.5 px-4">
                                <div className="font-mono text-gray-800 font-semibold">{acc.accountLabel}</div>
                                <div className="flex flex-wrap items-center gap-1 mt-0.5">
                                  <span className="inline-block px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-100 text-[10px] font-bold">
                                    {formatLoginMethodLabel(acc.lastLoginMethod, acc.registeredBy)}
                                  </span>
                                </div>
                              </td>
                              <td className="py-3.5 px-4 text-gray-600 font-medium whitespace-nowrap">
                                {acc.createdAt ? new Date(acc.createdAt).toLocaleDateString('vi-VN') : 'Chưa rõ'}
                              </td>
                              <td className="py-3.5 px-4">
                                <div className="space-y-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-black border ${sessionStatusColor}`}>
                                      <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
                                      {formatRelativeSession(primarySessionTs, nowTs)}
                                    </span>
                                    {(acc.loginCount || 0) > 0 && (
                                      <span className="text-[10px] font-bold text-gray-500">
                                        • {acc.loginCount} lượt đăng nhập
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] font-mono text-gray-500">
                                    {primarySessionTs ? formatExactDateTime(primarySessionTs) : 'Chưa có phiên đăng nhập'}
                                  </div>
                                  {showActiveDiff && (
                                    <div className="text-[10px] text-gray-400">
                                      Đăng nhập lúc: {formatExactDateTime(acc.lastLoginMs)}
                                    </div>
                                  )}
                                </div>
                              </td>
                              <td className="py-3.5 px-4 text-center whitespace-nowrap">
                                <div className="font-bold text-gray-800">{acc.ordersCount} đơn</div>
                                <div className="text-[11px] font-bold text-amber-700">
                                  {(acc.coinsBalance || 0).toLocaleString('vi-VN')} Xu
                                </div>
                              </td>
                              <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                {canDeleteAccounts ? (
                                  <button
                                    type="button"
                                    onClick={() => setDeleteConfirmAccount(acc)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white font-bold rounded-xl border border-rose-200 hover:border-rose-600 transition-colors cursor-pointer text-[11px]"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>Xóa tài khoản</span>
                                  </button>
                                ) : (
                                  <span className="text-[11px] text-gray-400 italic">Chỉ xem</span>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* SECTION B: QUẢN LÝ ĐIỂM TÍCH XU */}
          {mgmtSection === 'coins' && (
            <div className="space-y-6">
              {/* Coin Settings Card (Thu gọn mặc định, bấm Chỉnh sửa sẽ mở toàn bộ) */}
              <div className="bg-white p-5 sm:p-6 rounded-3xl border border-gray-200 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-gray-100">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold shrink-0">
                      🪙
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-black text-gray-900 text-sm">Thiết lập điểm tích xu</h3>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                          {coinSettings.rateMoneyPerCoin.toLocaleString('vi-VN')}đ = 1 Xu • Tối thiểu {coinSettings.minCoinsPerOrder} Xu • Tối đa {coinSettings.maxPercentOrderValue}%
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 font-medium mt-0.5">Cấu hình quy đổi tiền mua hàng thành xu và giới hạn khấu trừ khi thanh toán</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-start sm:self-auto">
                    {coinSettingsSuccess && (
                      <div className="px-3 py-1 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-xs font-bold flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>Đã lưu!</span>
                      </div>
                    )}
                    {!isEditingCoinSettings && canEditCoins && (
                      <button
                        type="button"
                        onClick={() => {
                          setDraftCoinSettings(coinSettings);
                          setIsEditingCoinSettings(true);
                        }}
                        className="px-4 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold text-xs rounded-xl border border-amber-200 transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Chỉnh sửa</span>
                      </button>
                    )}
                  </div>
                </div>

                {isEditingCoinSettings && (
                  <form onSubmit={handleSaveCoinSettings} className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs pt-1 animate-fade-in">
                    <div className="p-4 bg-gray-50 rounded-2xl border border-gray-200 space-y-1.5">
                      <label className="font-black text-gray-700 block">Tỷ lệ quy đổi tiền thành xu:</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min="100"
                          step="100"
                          value={draftCoinSettings.rateMoneyPerCoin}
                          onChange={e => setDraftCoinSettings({ ...draftCoinSettings, rateMoneyPerCoin: Number(e.target.value) })}
                          className="w-full px-3 py-2 bg-white rounded-xl border border-gray-300 font-black text-sm outline-none focus:border-amber-500"
                        />
                        <span className="font-bold text-gray-500 whitespace-nowrap">đ = 1 Xu</span>
                      </div>
                      <p className="text-[10px] text-gray-400">Ví dụ: 1.000đ chi tiêu sẽ tích lũy được 1 Xu vào tài khoản.</p>
                    </div>

                    <div className="p-4 bg-gray-50 rounded-2xl border border-gray-200 space-y-1.5">
                      <label className="font-black text-gray-700 block">Giới hạn sử dụng tối thiểu:</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min="10"
                          step="10"
                          value={draftCoinSettings.minCoinsPerOrder}
                          onChange={e => setDraftCoinSettings({ ...draftCoinSettings, minCoinsPerOrder: Number(e.target.value) })}
                          className="w-full px-3 py-2 bg-white rounded-xl border border-gray-300 font-black text-sm outline-none focus:border-amber-500"
                        />
                        <span className="font-bold text-gray-500 whitespace-nowrap">Xu / đơn</span>
                      </div>
                      <p className="text-[10px] text-gray-400">Số xu tối thiểu khách cần tích lũy để được sử dụng trừ tiền.</p>
                    </div>

                    <div className="p-4 bg-gray-50 rounded-2xl border border-gray-200 space-y-1.5">
                      <label className="font-black text-gray-700 block">Phần trăm tối đa giá trị đơn:</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min="5"
                          max="100"
                          step="5"
                          value={draftCoinSettings.maxPercentOrderValue}
                          onChange={e => setDraftCoinSettings({ ...draftCoinSettings, maxPercentOrderValue: Number(e.target.value) })}
                          className="w-full px-3 py-2 bg-white rounded-xl border border-gray-300 font-black text-sm outline-none focus:border-amber-500"
                        />
                        <span className="font-bold text-gray-500 whitespace-nowrap">% đơn</span>
                      </div>
                      <p className="text-[10px] text-gray-400">Giới hạn số tiền được khấu trừ bằng xu (tránh khấu trừ 100%).</p>
                    </div>

                    <div className="sm:col-span-3 flex items-center justify-end gap-3 pt-2 border-t border-gray-100">
                      <button
                        type="button"
                        onClick={() => {
                          setDraftCoinSettings(coinSettings);
                          setIsEditingCoinSettings(false);
                        }}
                        className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs rounded-xl transition-all cursor-pointer"
                      >
                        Hủy
                      </button>
                      <button
                        type="submit"
                        className="px-6 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-black rounded-xl text-xs shadow-md transition-all cursor-pointer flex items-center gap-2"
                      >
                        <Check className="w-4 h-4" /> Lưu Thiết Lập Điểm Tích Xu
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Customer Coins Balance Table */}
              <div className="bg-white rounded-3xl border border-gray-200 overflow-hidden shadow-sm">
                <div className="p-4 bg-gray-50 border-b border-gray-200 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="font-black text-gray-900 text-xs uppercase tracking-wider">
                      Danh Sách Số Dư Xu & Lịch Sử Tích Lũy Của Khách Hàng
                    </h4>
                    <span className="text-[11px] font-bold text-gray-500">
                      Hiển thị: {filteredCustomers.length} / {customerList.length} khách hàng
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {canEditCoins && onSyncAllCustomerCoins && (
                      <button
                        type="button"
                        disabled={isSyncingCoins}
                        onClick={handleSyncCoinsWithSettings}
                        className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isSyncingCoins ? 'animate-spin' : ''}`} />
                        <span>{isSyncingCoins ? 'Đang đồng bộ...' : 'Đồng bộ xu theo thiết lập'}</span>
                      </button>
                    )}
                    <div className="relative max-w-xs w-full sm:w-64">
                      <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={customerSearch}
                        onChange={e => setCustomerSearch(e.target.value)}
                        placeholder="Tìm mã KH, tên, SĐT..."
                        className="w-full pl-9 pr-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-medium outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>
                </div>

                {adjustCoinSuccessMsg && (
                  <div className="mx-4 mt-4 p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold text-xs flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{adjustCoinSuccessMsg}</span>
                  </div>
                )}

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-gray-50/50 border-b text-[11px] font-black text-gray-500 uppercase">
                        <th className="py-3 px-4">Mã KH</th>
                        <th className="py-3 px-4">Khách hàng</th>
                        <th className="py-3 px-4">Tài khoản</th>
                        <th className="py-3 px-4">Hạng thành viên</th>
                        <th className="py-3 px-4">Tổng chi tiêu</th>
                        <th className="py-3 px-4 text-center">Số dư xu hiện tại</th>
                        <th className="py-3 px-4 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {filteredCustomers.map(cust => {
                        const isMismatched = cust.hasAccount && cust.uid && cust.coinsBalance !== cust.expectedCoins;
                        return (
                        <tr key={cust.key} className="hover:bg-amber-50/20">
                          <td className="py-3.5 px-4">
                            <span className="inline-block px-2 py-0.5 rounded-md bg-sky-50 text-sky-700 border border-sky-200 font-mono font-bold text-[11px]">
                              {cust.customerCode}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-bold text-gray-900">{cust.name}</td>
                          <td className="py-3.5 px-4 text-gray-500 font-mono">{cust.accountLabel}</td>
                          <td className="py-3.5 px-4">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-orange-50 text-orange-700 border border-orange-200">
                              {cust.tier}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-bold text-gray-900">
                            {cust.totalSpent.toLocaleString('vi-VN')}đ
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <div className="inline-flex flex-col items-center gap-0.5">
                              <span className="inline-flex items-center gap-1 font-black text-amber-700 bg-amber-50 px-2.5 py-1 rounded-xl border border-amber-200 text-xs">
                                🪙 {cust.coinsBalance.toLocaleString('vi-VN')} Xu
                              </span>
                              {isMismatched && (
                                <span className="text-[10px] font-semibold text-gray-500">
                                  Theo thiết lập: {cust.expectedCoins.toLocaleString('vi-VN')} Xu
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            {!cust.uid ? (
                              <span className="text-[11px] text-gray-400 italic">Khách vãng lai</span>
                            ) : canEditCoins ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setAdjustCoinModal({
                                    customerKey: cust.key,
                                    uid: cust.uid,
                                    customerName: cust.name,
                                    currentCoins: cust.coinsBalance
                                  });
                                  setAdjustCoinAmount(50);
                                  setAdjustCoinType('add');
                                }}
                                className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold rounded-lg border border-amber-200 transition-colors cursor-pointer text-[11px]"
                              >
                                Điều chỉnh số dư xu
                              </button>
                            ) : (
                              <span className="text-[11px] text-gray-400 italic">Chỉ xem</span>
                            )}
                          </td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* SECTION A: HẠNG THÀNH VIÊN */}
          {mgmtSection === 'tiers' && (
            <div className="space-y-6">
              {/* Tier Overview Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {[
                  { 
                    tier: 'Đồng', 
                    badge: '🥉 Hạng Đồng', 
                    range: `< ${(tierThresholds.silverMin / 1000).toLocaleString('vi-VN')}K đ`, 
                    count: customerList.filter(c => c.tier === 'Đồng').length, 
                    color: 'border-amber-600 bg-amber-50/50 text-amber-800' 
                  },
                  { 
                    tier: 'Bạc', 
                    badge: '🥈 Hạng Bạc', 
                    range: `${(tierThresholds.silverMin / 1000).toLocaleString('vi-VN')}K - ${(tierThresholds.goldMin / 1000000).toLocaleString('vi-VN')}Tr đ`, 
                    count: customerList.filter(c => c.tier === 'Bạc').length, 
                    color: 'border-slate-400 bg-slate-50/50 text-slate-800' 
                  },
                  { 
                    tier: 'Vàng', 
                    badge: '🥇 Hạng Vàng', 
                    range: `${(tierThresholds.goldMin / 1000000).toLocaleString('vi-VN')}Tr - ${(tierThresholds.diamondMin / 1000000).toLocaleString('vi-VN')}Tr đ`, 
                    count: customerList.filter(c => c.tier === 'Vàng').length, 
                    color: 'border-yellow-500 bg-yellow-50/50 text-yellow-800' 
                  },
                  { 
                    tier: 'Kim Cương', 
                    badge: '💎 Kim Cương', 
                    range: `≥ ${(tierThresholds.diamondMin / 1000000).toLocaleString('vi-VN')}Tr đ`, 
                    count: customerList.filter(c => c.tier === 'Kim Cương').length, 
                    color: 'border-cyan-600 bg-cyan-50/50 text-cyan-800' 
                  }
                ].map(t => (
                  <div key={t.tier} className={`p-4 rounded-3xl border-2 ${t.color} flex flex-col justify-between space-y-2 shadow-xs`}>
                    <div className="flex items-center justify-between">
                      <span className="font-black text-xs">{t.badge}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/80">{t.range}</span>
                    </div>
                    <div className="text-2xl font-black">{t.count} <span className="text-xs font-normal">thành viên</span></div>
                  </div>
                ))}
              </div>

              {/* Customer Table */}
              <div className="bg-white rounded-3xl border border-gray-200 overflow-hidden shadow-sm">
                <div className="p-4 border-b border-gray-200 flex flex-wrap items-center justify-between gap-3">
                  <div className="relative max-w-xs w-full">
                    <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={customerSearch}
                      onChange={e => setCustomerSearch(e.target.value)}
                      placeholder="Tìm mã KH, tên, SĐT, tài khoản..."
                      className="w-full pl-9 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium outline-none focus:border-primary-dark"
                    />
                  </div>

                  <div className="flex items-center gap-1.5 text-xs font-bold text-gray-600">
                    <span>Lọc hạng:</span>
                    {['all', 'Đồng', 'Bạc', 'Vàng', 'Kim Cương'].map(t => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setSelectedTierFilter(t)}
                        className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                          selectedTierFilter === t ? 'bg-primary-dark text-white' : 'bg-gray-100 hover:bg-gray-200'
                        }`}
                      >
                        {t === 'all' ? 'Tất cả' : t}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-gray-50/50 border-b text-[11px] font-black text-gray-500 uppercase">
                        <th className="py-3 px-4">Mã KH</th>
                        <th className="py-3 px-4">Khách hàng</th>
                        <th className="py-3 px-4">Tài khoản</th>
                        <th className="py-3 px-4">Hạng thành viên</th>
                        <th className="py-3 px-4">Tổng chi tiêu</th>
                        <th className="py-3 px-4">Số đơn thành công</th>
                        <th className="py-3 px-4 text-right">Đơn gần nhất</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {filteredCustomers.map(cust => (
                        <tr key={cust.key} className="hover:bg-gray-50/50">
                          <td className="py-3.5 px-4">
                            <span className="inline-block px-2 py-0.5 rounded-md bg-sky-50 text-sky-700 border border-sky-200 font-mono font-bold text-[11px]">
                              {cust.customerCode}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-bold text-gray-900">{cust.name}</td>
                          <td className="py-3.5 px-4 text-gray-500 font-mono">{cust.accountLabel}</td>
                          <td className="py-3.5 px-4">
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-orange-100 text-[#ee4d2d]">
                              {cust.tier}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-bold text-gray-900">
                            {cust.totalSpent.toLocaleString('vi-VN')}đ
                          </td>
                          <td className="py-3.5 px-4 text-gray-700 font-semibold">{cust.completedCount} đơn</td>
                          <td className="py-3.5 px-4 text-right text-gray-400">
                            {cust.lastOrderDate ? new Date(cust.lastOrderDate).toLocaleDateString('vi-VN') : 'Mới'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* SECTION C: FRAUD & BOOM HÀNG */}
          {mgmtSection === 'fraud' && (
            <div className="space-y-6">
              {/* [⚙️ CÀI ĐẶT TỰ ĐỘNG ĐƯA VÀO DANH SÁCH ĐEN (BLACKLIST)] */}
              <div className="bg-white rounded-3xl border border-rose-200 shadow-sm p-5 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-gray-100">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center font-bold text-base shrink-0">
                      ⚙️
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-black text-gray-900 text-sm tracking-tight uppercase">
                          Cài Đặt Tự Động Đưa Vào Danh Sách Đen (Blacklist)
                        </h3>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                          blacklistConfig.enabled ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-500'
                        }`}>
                          {blacklistConfig.enabled ? '🟢 Đang bật' : '⚪ Tạm tắt'}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 font-medium mt-0.5">
                        Hệ thống tự động quét và phân loại khách hàng có rủi ro boom hàng / gian lận cao
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-start sm:self-auto">
                    {blacklistSaveSuccess && (
                      <div className="px-3 py-1 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-xs font-bold flex items-center gap-1.5 animate-fade-in">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>Đã lưu!</span>
                      </div>
                    )}
                    {!isEditingBlacklist && canEditFraud && (
                      <button
                        type="button"
                        onClick={() => {
                          setDraftBlacklistConfig(blacklistConfig);
                          setIsEditingBlacklist(true);
                        }}
                        className="px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs rounded-xl border border-rose-200 transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Chỉnh sửa</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Khi KHÔNG chỉnh sửa: Chỉ hiện tiêu đề và nút Chỉnh sửa */}
                {!isEditingBlacklist ? null : (
                  /* KHI BẤM CHỈNH SỬA: Bung toàn bộ form cấu hình */
                  <form onSubmit={handleSaveBlacklistConfig} className="space-y-5 text-xs pt-2 animate-fade-in">
                    {/* Master switch */}
                    <div className="flex items-center justify-between p-3.5 bg-rose-50/70 rounded-2xl border border-rose-200/80">
                      <label className="flex items-center gap-2.5 cursor-pointer font-black text-rose-950 text-sm">
                        <input
                          type="checkbox"
                          checked={draftBlacklistConfig.enabled}
                          onChange={e => setDraftBlacklistConfig({ ...draftBlacklistConfig, enabled: e.target.checked })}
                          className="w-4 h-4 accent-rose-600 rounded cursor-pointer"
                        />
                        <span>☑️ Kích hoạt tự động đưa khách hàng vào Danh sách đen</span>
                      </label>
                      <span className="text-[11px] font-bold text-rose-700">
                        {draftBlacklistConfig.enabled ? 'Đang hoạt động' : 'Tạm tắt'}
                      </span>
                    </div>

                    {/* Conditions header with OR / AND select */}
                    <div className="space-y-3 p-4 bg-gray-50/80 rounded-2xl border border-gray-200">
                      <div className="flex flex-wrap items-center gap-2 font-bold text-gray-800">
                        <span>Tự động chuyển khách hàng vào Blacklist khi thỏa mãn</span>
                        <select
                          value={draftBlacklistConfig.matchType}
                          onChange={e => setDraftBlacklistConfig({ ...draftBlacklistConfig, matchType: e.target.value as 'OR' | 'AND' })}
                          className="px-2.5 py-1 bg-white border border-gray-300 rounded-lg font-black text-xs text-rose-700 outline-none focus:border-rose-500 cursor-pointer shadow-2xs"
                        >
                          <option value="OR">BẤT KỲ (OR) 🔽</option>
                          <option value="AND">TẤT CẢ (AND) 🔽</option>
                        </select>
                        <span>điều kiện sau:</span>
                      </div>

                      {/* Condition 1 */}
                      <div className="flex flex-wrap items-center gap-3 p-2.5 bg-white rounded-xl border border-gray-200/80">
                        <label className="flex items-center gap-2 cursor-pointer font-bold text-gray-700">
                          <input
                            type="checkbox"
                            checked={draftBlacklistConfig.condFailedCountEnabled}
                            onChange={e => setDraftBlacklistConfig({ ...draftBlacklistConfig, condFailedCountEnabled: e.target.checked })}
                            className="w-4 h-4 accent-rose-600 rounded cursor-pointer"
                          />
                          <span>1. Số đơn giao thất bại</span>
                        </label>
                        <span className="font-bold text-gray-500">&gt;=</span>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min="1"
                            max="50"
                            value={draftBlacklistConfig.condFailedCount}
                            onChange={e => setDraftBlacklistConfig({ ...draftBlacklistConfig, condFailedCount: Math.max(1, parseInt(e.target.value, 10) || 1) })}
                            disabled={!draftBlacklistConfig.condFailedCountEnabled}
                            className="w-16 px-2.5 py-1 bg-gray-50 border border-gray-300 rounded font-black text-center text-xs outline-none focus:bg-white focus:border-rose-500 disabled:opacity-40"
                          />
                          <span className="font-bold text-gray-600">đơn</span>
                        </div>
                      </div>

                      {/* Condition 2 */}
                      <div className="flex flex-wrap items-center gap-3 p-2.5 bg-white rounded-xl border border-gray-200/80">
                        <label className="flex items-center gap-2 cursor-pointer font-bold text-gray-700">
                          <input
                            type="checkbox"
                            checked={draftBlacklistConfig.condFailedAmountEnabled}
                            onChange={e => setDraftBlacklistConfig({ ...draftBlacklistConfig, condFailedAmountEnabled: e.target.checked })}
                            className="w-4 h-4 accent-rose-600 rounded cursor-pointer"
                          />
                          <span>2. Tổng tiền đơn thất bại</span>
                        </label>
                        <span className="font-bold text-gray-500">&gt;=</span>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min="0"
                            step="50000"
                            value={draftBlacklistConfig.condFailedAmount}
                            onChange={e => setDraftBlacklistConfig({ ...draftBlacklistConfig, condFailedAmount: Math.max(0, parseInt(e.target.value, 10) || 0) })}
                            disabled={!draftBlacklistConfig.condFailedAmountEnabled}
                            className="w-32 px-2.5 py-1 bg-gray-50 border border-gray-300 rounded font-black text-right text-xs outline-none focus:bg-white focus:border-rose-500 disabled:opacity-40 font-mono"
                          />
                          <span className="font-bold text-gray-600">VNĐ</span>
                          <span className="text-[11px] text-gray-400">({(draftBlacklistConfig.condFailedAmount || 0).toLocaleString('vi-VN')}đ)</span>
                        </div>
                      </div>

                      {/* Condition 3 */}
                      <div className="flex flex-wrap items-center gap-3 p-2.5 bg-white rounded-xl border border-gray-200/80">
                        <label className="flex items-center gap-2 cursor-pointer font-bold text-gray-700">
                          <input
                            type="checkbox"
                            checked={draftBlacklistConfig.condFailedRateEnabled}
                            onChange={e => setDraftBlacklistConfig({ ...draftBlacklistConfig, condFailedRateEnabled: e.target.checked })}
                            className="w-4 h-4 accent-rose-600 rounded cursor-pointer"
                          />
                          <span>3. Tỷ lệ thất bại</span>
                        </label>
                        <span className="font-bold text-gray-500">&gt;=</span>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min="1"
                            max="100"
                            value={draftBlacklistConfig.condFailedRate}
                            onChange={e => setDraftBlacklistConfig({ ...draftBlacklistConfig, condFailedRate: Math.min(100, Math.max(1, parseInt(e.target.value, 10) || 1)) })}
                            disabled={!draftBlacklistConfig.condFailedRateEnabled}
                            className="w-16 px-2.5 py-1 bg-gray-50 border border-gray-300 rounded font-black text-center text-xs outline-none focus:bg-white focus:border-rose-500 disabled:opacity-40"
                          />
                          <span className="font-bold text-gray-600">%</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-gray-500">
                          <span>(áp dụng khi tổng đơn &gt;=</span>
                          <input
                            type="number"
                            min="1"
                            value={draftBlacklistConfig.condFailedRateMinOrders}
                            onChange={e => setDraftBlacklistConfig({ ...draftBlacklistConfig, condFailedRateMinOrders: Math.max(1, parseInt(e.target.value, 10) || 1) })}
                            disabled={!draftBlacklistConfig.condFailedRateEnabled}
                            className="w-14 px-2 py-0.5 bg-gray-50 border border-gray-300 rounded font-bold text-center text-xs outline-none focus:bg-white focus:border-rose-500 disabled:opacity-40"
                          />
                          <span>đơn)</span>
                        </div>
                      </div>
                    </div>

                    {/* Divider: Xử lý khi nằm trong Blacklist */}
                    <div className="border-t border-gray-200 pt-3">
                      <h4 className="font-black text-gray-900 text-xs uppercase tracking-wider mb-1.5">
                        [ XỬ LÝ KHI KHÁCH HÀNG NẰM TRONG BLACKLIST ]
                      </h4>
                      <p className="text-xs text-gray-500 font-medium mb-3">
                        Lựa chọn hành vi của hệ thống khi khách thuộc Blacklist đặt đơn mới:
                      </p>

                      <div className="space-y-2">
                        <label className={`flex items-start gap-3 p-3 rounded-xl border transition-all cursor-pointer ${
                          draftBlacklistConfig.action === 'disable_cod' ? 'bg-orange-50/70 border-orange-300 text-orange-950 font-bold' : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
                        }`}>
                          <input
                            type="radio"
                            name="blacklistAction"
                            value="disable_cod"
                            checked={draftBlacklistConfig.action === 'disable_cod'}
                            onChange={() => setDraftBlacklistConfig({ ...draftBlacklistConfig, action: 'disable_cod' })}
                            className="w-4 h-4 mt-0.5 accent-orange-600"
                          />
                          <div>
                            <div className="flex items-center gap-2">
                              <span>(•) Tắt phương thức thanh toán COD (Bắt buộc Chuyển khoản / Thẻ)</span>
                              <span className="px-2 py-0.5 bg-amber-100 text-amber-800 rounded font-black text-[10px]">
                                [Khuyên dùng]
                              </span>
                            </div>
                            <p className="text-[11px] font-normal text-gray-500 mt-0.5">
                              Khách hàng vẫn có thể mua sắm nhưng bắt buộc thanh toán trước, giảm 100% nguy cơ boom hàng giao tận nơi.
                            </p>
                          </div>
                        </label>

                        <label className={`flex items-start gap-3 p-3 rounded-xl border transition-all cursor-pointer ${
                          draftBlacklistConfig.action === 'staff_alert' ? 'bg-rose-50/70 border-rose-300 text-rose-950 font-bold' : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
                        }`}>
                          <input
                            type="radio"
                            name="blacklistAction"
                            value="staff_alert"
                            checked={draftBlacklistConfig.action === 'staff_alert'}
                            onChange={() => setDraftBlacklistConfig({ ...draftBlacklistConfig, action: 'staff_alert' })}
                            className="w-4 h-4 mt-0.5 accent-rose-600"
                          />
                          <div>
                            <div>(•) Cảnh báo đỏ cho Nhân viên khi duyệt đơn</div>
                            <p className="text-[11px] font-normal text-gray-500 mt-0.5">
                              Hiển thị nhãn cảnh báo đỏ nổi bật trong danh sách đơn hàng để nhân viên shop gọi xác nhận trước khi đóng gói gửi đi.
                            </p>
                          </div>
                        </label>

                        <label className={`flex items-start gap-3 p-3 rounded-xl border transition-all cursor-pointer ${
                          draftBlacklistConfig.action === 'block_website' ? 'bg-red-50/70 border-red-400 text-red-950 font-bold' : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
                        }`}>
                          <input
                            type="radio"
                            name="blacklistAction"
                            value="block_website"
                            checked={draftBlacklistConfig.action === 'block_website'}
                            onChange={() => setDraftBlacklistConfig({ ...draftBlacklistConfig, action: 'block_website' })}
                            className="w-4 h-4 mt-0.5 accent-red-600"
                          />
                          <div>
                            <div>(•) Chặn hoàn toàn không cho đặt hàng trên Website</div>
                            <p className="text-[11px] font-normal text-gray-500 mt-0.5">
                              Khách hàng thuộc Blacklist sẽ không thể nhấn đặt hàng và nhận thông báo liên hệ CSKH shop.
                            </p>
                          </div>
                        </label>
                      </div>
                    </div>

                    {/* DƯỚI CÙNG: ĐÚNG 2 NÚT HỦY VÀ LƯU CÀI ĐẶT THEO YÊU CẦU */}
                    <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
                      <button
                        type="button"
                        onClick={() => {
                          setDraftBlacklistConfig(blacklistConfig);
                          setIsEditingBlacklist(false);
                        }}
                        className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs rounded-xl transition-all cursor-pointer"
                      >
                        Hủy
                      </button>
                      <button
                        type="submit"
                        className="px-6 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-black text-xs rounded-xl shadow-md transition-all cursor-pointer flex items-center gap-2"
                      >
                        <Check className="w-4 h-4" />
                        <span>Lưu cài đặt</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Customer Blacklist & Fraud List Table */}
              <div className="bg-white rounded-3xl border border-gray-200 overflow-hidden shadow-sm">
                <div className="p-4 border-b border-gray-200 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="font-black text-gray-900 text-xs uppercase tracking-wider">
                      Danh Sách Theo Dõi Cảnh Báo & Danh Sách Đen ({filteredCustomers.length})
                    </h4>
                    <p className="text-[11px] text-gray-400 mt-0.5">
                      Phân cấp cảnh báo Xanh lá (An toàn) → Vàng (Cảnh báo) → Đỏ (Nguy hiểm / Blacklist)
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative w-56">
                      <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={customerSearch}
                        onChange={e => setCustomerSearch(e.target.value)}
                        placeholder="Tìm mã KH, tên, SĐT..."
                        className="w-full pl-8 pr-3 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium outline-none focus:border-rose-500"
                      />
                    </div>
                    <div className="flex items-center gap-1 text-[11px] font-bold">
                      {[
                        { id: 'all', label: 'Tất cả', activeClass: 'bg-gray-900 text-white' },
                        { id: 'safe', label: '🟢 Xanh', activeClass: 'bg-emerald-600 text-white' },
                        { id: 'warning', label: '🟡 Vàng', activeClass: 'bg-amber-500 text-white' },
                        { id: 'blacklist', label: '🔴 Đỏ', activeClass: 'bg-red-600 text-white' },
                      ].map(fBtn => (
                        <button
                          key={fBtn.id}
                          type="button"
                          onClick={() => setFraudFilter(fBtn.id as any)}
                          className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                            fraudFilter === fBtn.id ? fBtn.activeClass : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                          }`}
                        >
                          {fBtn.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-gray-50/50 border-b text-[11px] font-black text-gray-500 uppercase">
                        <th className="py-3 px-4">Mã KH</th>
                        <th className="py-3 px-4">Khách hàng</th>
                        <th className="py-3 px-4">Tài khoản</th>
                        <th className="py-3 px-4 text-center">Đơn thất bại / Tổng đơn</th>
                        <th className="py-3 px-4 text-right">Tổng tiền thất bại</th>
                        <th className="py-3 px-4 text-center">Tỷ lệ thất bại</th>
                        <th className="py-3 px-4">Mức cảnh báo & Lý do</th>
                        <th className="py-3 px-4 text-right">Thao tác mức cảnh báo</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {filteredCustomers.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-8 text-center text-gray-400 font-medium">
                            Không có khách hàng nào ở mức cảnh báo đang chọn
                          </td>
                        </tr>
                      ) : filteredCustomers.map(cust => {
                        const rowTintClass =
                          cust.fraudRisk === 'blacklist'
                            ? 'bg-red-50/40 hover:bg-red-50/70'
                            : cust.fraudRisk === 'warning'
                            ? 'bg-amber-50/35 hover:bg-amber-50/70'
                            : 'hover:bg-emerald-50/30';

                        return (
                          <tr key={cust.key} className={rowTintClass}>
                            <td className="py-3.5 px-4">
                              <span className="inline-block px-2 py-0.5 rounded-md bg-sky-50 text-sky-700 border border-sky-200 font-mono font-bold text-[11px]">
                                {cust.customerCode}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 font-bold text-gray-900">{cust.name}</td>
                            <td className="py-3.5 px-4 text-gray-500 font-mono">{cust.accountLabel}</td>
                            <td className="py-3.5 px-4 text-center">
                              <span className={`font-black ${
                                cust.fraudRisk === 'blacklist' ? 'text-red-600' : cust.boomedCount > 0 ? 'text-amber-600' : 'text-emerald-600'
                              }`}>
                                {cust.boomedCount}
                              </span>
                              <span className="text-gray-400"> / {cust.ordersCount} đơn</span>
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono font-bold text-rose-700">
                              {(cust.boomedAmount || 0).toLocaleString('vi-VN')}đ
                            </td>
                            <td className="py-3.5 px-4 text-center">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                cust.fraudRisk === 'blacklist'
                                  ? 'bg-red-100 text-red-700 font-black'
                                  : cust.fraudRisk === 'warning'
                                  ? 'bg-amber-100 text-amber-800 font-black'
                                  : 'bg-emerald-100 text-emerald-700'
                              }`}>
                                {cust.failureRate}%
                              </span>
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="space-y-1">
                                {cust.fraudRisk === 'blacklist' ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-red-600 text-white shadow-2xs">
                                    <span className="w-2 h-2 rounded-full bg-white" />
                                    <span>Mức Đỏ — Nguy hiểm / Blacklist</span>
                                    {cust.isAutoBlacklisted && <span className="text-[9px] text-red-100 font-normal">(Tự động)</span>}
                                  </span>
                                ) : cust.fraudRisk === 'warning' ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-900 border border-amber-300">
                                    <span className="w-2 h-2 rounded-full bg-amber-500" />
                                    <span>Mức Vàng — Cảnh báo</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-300">
                                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                                    <span>Mức Xanh Lá — An toàn</span>
                                  </span>
                                )}
                                {cust.violationReasons && cust.violationReasons.length > 0 && (
                                  <div className="text-[10px] text-red-600 font-medium">
                                    {cust.violationReasons.join('; ')}
                                  </div>
                                )}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              {canEditFraud ? (
                                <div className="inline-flex items-center gap-1.5">
                                  {cust.fraudRisk !== 'safe' && (
                                    <button
                                      type="button"
                                      onClick={() => handleToggleFlagUser(cust.key, 'safe', 'Xác minh an toàn (Mức Xanh)')}
                                      className="px-2.5 py-1 text-[11px] rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-bold cursor-pointer transition-colors"
                                    >
                                      Đặt Mức Xanh
                                    </button>
                                  )}
                                  {cust.fraudRisk !== 'warning' && (
                                    <button
                                      type="button"
                                      onClick={() => handleToggleFlagUser(cust.key, 'warning', 'Cảnh báo theo dõi (Mức Vàng)')}
                                      className="px-2.5 py-1 text-[11px] rounded-lg border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 font-bold cursor-pointer transition-colors"
                                    >
                                      Đặt Mức Vàng
                                    </button>
                                  )}
                                  {cust.fraudRisk !== 'blacklist' && (
                                    <button
                                      type="button"
                                      onClick={() => handleToggleFlagUser(cust.key, 'blacklist', 'Đưa vào Blacklist (Mức Đỏ)')}
                                      className="px-2.5 py-1 text-[11px] rounded-lg border border-red-300 bg-red-50 text-red-700 hover:bg-red-100 font-bold cursor-pointer transition-colors"
                                    >
                                      Đưa vào Blacklist
                                    </button>
                                  )}
                                </div>
                              ) : (
                                <span className="text-[11px] text-gray-400 italic">Chỉ xem</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* 2. CHĂM SÓC KHÁCH HÀNG (CSKH) TAB                               */}
      {/* ============================================================== */}
      {!isCustomerMgmt && (
        <div className="space-y-6">
          {/* REVIEWS SECTION */}
          {careSection === 'reviews' && (() => {
            const visibleReviews = (reviews || []).filter(rev => !isTestReviewRecord(rev));
            return (
            <div className="space-y-4">
              {visibleReviews.length === 0 ? (
                <div className="bg-white p-12 rounded-3xl border border-gray-200 text-center">
                  <MessageSquare className="w-12 h-12 text-gray-300 mx-auto mb-2" />
                  <p className="text-base font-bold text-gray-700">Chưa có đánh giá nào từ khách hàng</p>
                </div>
              ) : (
                visibleReviews.map(rev => {
                  const revProductId = rev.productId || rev.product?.id;
                  const matchedProd = (products || []).find((p: any) => String(p?.id) === String(revProductId));
                  const resolvedProductName = matchedProd?.name || rev.productName || rev.product?.name || rev.name || (revProductId ? `Sản phẩm #${revProductId}` : 'Sản phẩm mua tại shop');
                  const rawProdImg = matchedProd?.image || matchedProd?.images?.[0] || rev.productImage || rev.product?.image || rev.image || '';
                  const resolvedProductImage = cleanImageUrl(rawProdImg) || 'https://picsum.photos/seed/reviewprod/100/100';
                  const revImages = Array.isArray(rev.images) ? rev.images.filter((u: any) => typeof u === 'string' && u.trim()) : [];
                  const revRating = Math.min(5, Math.max(1, Math.round(Number(rev.rating) || 5)));
                  const revDateLabel = rev.date || formatSafeDateTime(rev.createdAt) || 'Gần đây';

                  return (
                  <div key={rev.id} className="bg-white p-6 sm:p-7 rounded-3xl border border-gray-200 shadow-xs space-y-4 hover:shadow-md transition-shadow">
                    {/* 1. THÔNG TIN & ĐƯỜNG DẪN SẢN PHẨM ĐƯỢC ĐÁNH GIÁ (HIỂN THỊ RÕ RÀNG, NỔI BẬT) */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-slate-50 hover:bg-pink-50/30 rounded-2xl border border-slate-200 transition-colors">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <img
                          src={resolvedProductImage}
                          alt={resolvedProductName}
                          className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border-2 border-white shadow-sm shrink-0 bg-white"
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = 'https://picsum.photos/seed/reviewprod/100/100';
                          }}
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-pink-700 bg-pink-100/90 px-2.5 py-0.5 rounded-lg border border-pink-200">
                            <ShoppingBag className="w-3.5 h-3.5" />
                            <span>Sản phẩm được đánh giá</span>
                          </span>
                          <h4 className="text-sm sm:text-base font-black text-gray-900 leading-snug line-clamp-2">
                            {resolvedProductName}
                          </h4>
                          {revProductId && (
                            <span className="text-[11px] font-mono text-gray-400 block">
                              Mã sản phẩm: #{revProductId}
                            </span>
                          )}
                        </div>
                      </div>

                      {onViewProduct && (matchedProd || revProductId) ? (
                        <button
                          type="button"
                          onClick={() => onViewProduct(matchedProd || revProductId)}
                          className="px-4 py-2.5 bg-white hover:bg-pink-600 text-pink-700 hover:text-white text-xs font-black rounded-xl border border-pink-200 hover:border-pink-600 transition-all flex items-center justify-center gap-2 shrink-0 shadow-xs cursor-pointer"
                          title="Xem chi tiết trang sản phẩm"
                        >
                          <ExternalLink className="w-4 h-4" />
                          <span>Xem sản phẩm</span>
                        </button>
                      ) : (
                        <a
                          href={rev.productUrl || (revProductId ? `#product-${revProductId}` : `/?product=${rev.id}`)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-4 py-2.5 bg-white hover:bg-pink-600 text-pink-700 hover:text-white text-xs font-black rounded-xl border border-pink-200 hover:border-pink-600 transition-all flex items-center justify-center gap-2 shrink-0 shadow-xs cursor-pointer"
                          title="Xem chi tiết sản phẩm trên shop"
                        >
                          <ExternalLink className="w-4 h-4" />
                          <span>Xem sản phẩm</span>
                        </a>
                      )}
                    </div>

                    {/* 2. NỘI DUNG & ẢNH ĐÁNH GIÁ CỦA KHÁCH HÀNG */}
                    <div className="p-4 sm:p-5 bg-gradient-to-r from-amber-50/70 via-orange-50/40 to-white border-l-4 border-amber-400 rounded-r-2xl space-y-3 shadow-2xs">
                      {/* Customer info & Stars */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200/60 pb-2">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-amber-200 text-amber-900 font-black text-xs flex items-center justify-center shadow-2xs">
                            {rev.userName ? rev.userName.charAt(0).toUpperCase() : 'K'}
                          </div>
                          <div>
                            <span className="font-black text-sm text-gray-900">{rev.userName || 'Khách hàng ẩn danh'}</span>
                            <span className="ml-2 text-[10px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full border border-amber-200">
                              Người mua đã xác thực
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="flex">
                            {[1, 2, 3, 4, 5].map(s => (
                              <Star key={s} className={`w-4 h-4 ${s <= revRating ? 'fill-amber-400 text-amber-400' : 'text-gray-300'}`} />
                            ))}
                          </div>
                          <span className="text-xs text-gray-400 font-medium">{revDateLabel}</span>
                        </div>
                      </div>

                      {/* Main comment text */}
                      {rev.comment && (
                        <p className="text-sm sm:text-base text-gray-900 font-semibold leading-relaxed">
                          "{rev.comment}"
                        </p>
                      )}

                      {/* Customer-uploaded review photos */}
                      {revImages.length > 0 && (
                        <div className="space-y-1.5 pt-1">
                          <span className="text-[11px] font-bold text-gray-500 block">
                            Ảnh khách hàng gửi kèm ({revImages.length}):
                          </span>
                          <div className="flex flex-wrap gap-2">
                            {revImages.map((imgUrl: string, idx: number) => {
                              const cleanedUrl = cleanImageUrl(imgUrl);
                              return (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => setPreviewReviewImageUrl(cleanedUrl)}
                                  className="w-20 h-20 rounded-xl overflow-hidden border-2 border-white shadow-sm hover:border-pink-400 transition-all cursor-pointer bg-white shrink-0"
                                  title="Nhấn để phóng to ảnh đánh giá"
                                >
                                  <img
                                    src={cleanedUrl}
                                    alt={`Ảnh đánh giá ${idx + 1}`}
                                    className="w-full h-full object-cover"
                                    referrerPolicy="no-referrer"
                                    onError={(e) => {
                                      (e.target as HTMLImageElement).src = 'https://picsum.photos/seed/review-ph/200/200';
                                    }}
                                  />
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 3. PHẢN HỒI CỦA SHOP */}
                    {rev.sellerReply?.text ? (
                      <div className="p-4 bg-pink-50/70 rounded-2xl text-xs text-pink-900 font-medium space-y-2 border border-pink-100">
                        <div className="flex items-center justify-between">
                          <strong className="text-pink-800 text-xs flex items-center gap-1.5">
                            <MessageSquare className="w-3.5 h-3.5 text-pink-600" />
                            <span>Phản hồi của Shop:</span>
                          </strong>
                          {canEditReviewReply && (
                            <button
                              type="button"
                              onClick={() => handleOpenReplyModal(rev)}
                              className="text-xs text-pink-700 hover:text-pink-900 font-bold hover:underline cursor-pointer"
                            >
                              Chỉnh sửa phản hồi
                            </button>
                          )}
                        </div>
                        <p className="text-gray-800 text-sm leading-relaxed pl-1">{rev.sellerReply.text}</p>
                      </div>
                    ) : canCreateReviewReply ? (
                      <div className="flex justify-end pt-1">
                        <button
                          type="button"
                          onClick={() => handleOpenReplyModal(rev)}
                          className="px-4 py-2.5 bg-pink-600 hover:bg-pink-700 text-white text-xs font-black rounded-xl transition-all cursor-pointer shadow-sm shadow-pink-200 flex items-center gap-2"
                        >
                          <MessageSquare className="w-4 h-4" />
                          <span>Trả lời đánh giá</span>
                        </button>
                      </div>
                    ) : null}
                  </div>
                  );
                })
              )}
            </div>
            );
          })()}

          {/* QUẢN LÝ THIỆP MỪNG ONLINE - 4 MỤC NHỎ */}
          {careSection === 'cards' && (
            <div className="space-y-6">
              {/* 4 Tabs for Thiệp mừng online */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {[
                  { id: 'milestones', label: '1. Thiệp Tri Ân Kỷ Niệm', icon: Heart, desc: 'Chọn mốc gắn bó 1, 2, 3 năm' },
                  { id: 'birthday', label: '2. Thiệp Chúc Mừng Sinh Nhật', icon: Cake, desc: 'Gửi đúng ngày sinh khách' },
                  { id: 'vip_upgrade', label: '3. Thiệp Đổi Hạng VIP', icon: Award, desc: 'Tự động khi nâng hạng VIP' },
                  { id: 'holidays', label: '4. Thiệp Chúc Mừng Mùa Lễ', icon: PartyPopper, desc: 'Quản lý ngày lễ VN & lặp lại' },
                ].map(t => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setCardSectionTab(t.id as any)}
                    className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                      cardSectionTab === t.id
                        ? 'border-purple-600 bg-purple-50/70 text-purple-900 shadow-sm'
                        : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <t.icon className={`w-4 h-4 ${cardSectionTab === t.id ? 'text-purple-600' : 'text-gray-400'}`} />
                      <span className="font-black text-xs">{t.label}</span>
                    </div>
                    <p className="text-[10px] text-gray-500 mt-1">{t.desc}</p>
                  </button>
                ))}
              </div>

              {cardSendSuccessMsg && (
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold text-xs flex items-center gap-2 animate-fade-in">
                  <Check className="w-4 h-4 text-emerald-600" />
                  {cardSendSuccessMsg}
                </div>
              )}

              {/* MỤC 1: THIỆP TRI ÂN KỶ NIỆM GẮN BÓ */}
              {cardSectionTab === 'milestones' && (
                <div className="bg-white p-6 sm:p-8 rounded-3xl border border-gray-200 shadow-sm space-y-5">
                  <div className="border-b pb-3">
                    <h3 className="text-base font-black text-gray-900 flex items-center gap-2">
                      <Heart className="w-5 h-5 text-purple-600" />
                      Thiệp Tri Ân Khách Hàng Cho Các Mốc Kỷ Niệm Gắn Bó
                    </h3>
                    <p className="text-xs text-gray-500 font-medium mt-1">
                      Cho phép Admin tự chọn các mốc kỷ niệm gắn bó của khách hàng cần gửi thiệp (ví dụ chỉ chọn mốc 1 năm, hoặc có thể chọn cả 2 năm, 3 năm) kèm mã giảm giá.
                    </p>
                  </div>

                  <div className="space-y-4 text-xs font-bold">
                    <div>
                      <label className="block text-gray-700 mb-2">Chọn các mốc kỷ niệm gắn bó cần gửi thiệp:</label>
                      <div className="flex flex-wrap gap-2">
                        {[
                          { years: 1, label: 'Mốc 1 năm gắn bó' },
                          { years: 2, label: 'Mốc 2 năm gắn bó' },
                          { years: 3, label: 'Mốc 3 năm gắn bó' },
                          { years: 5, label: 'Mốc 5 năm VIP' }
                        ].map(m => {
                          const isChecked = milestoneSelectedYears.includes(m.years);
                          return (
                            <label
                              key={m.years}
                              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border transition-all ${
                                (canCreateCards || canEditCards) ? 'cursor-pointer' : 'cursor-not-allowed opacity-75'
                              } ${
                                isChecked ? 'bg-purple-100 border-purple-400 text-purple-900' : 'bg-gray-50 border-gray-200 text-gray-600'
                              }`}
                            >
                              <input
                                type="checkbox"
                                disabled={!canCreateCards && !canEditCards}
                                checked={isChecked}
                                onChange={e => {
                                  if (e.target.checked) {
                                    setMilestoneSelectedYears([...milestoneSelectedYears, m.years]);
                                  } else {
                                    setMilestoneSelectedYears(milestoneSelectedYears.filter(y => y !== m.years));
                                  }
                                }}
                                className="accent-purple-600"
                              />
                              <span>{m.label}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <label className="block text-gray-700 mb-1.5">Chọn mã ưu đãi kèm theo thiệp (có thể chọn nhiều mã):</label>
                      {renderMultiVoucherSelector({
                        selectedCodes: milestoneVouchers,
                        onChange: setMilestoneVouchers,
                        disabled: !canCreateCards && !canEditCards,
                        accentColor: 'purple',
                        filterPredicate: (v) => v?.targetAudience === 'anniversary',
                        emptyMessage: 'Chưa có mã ưu đãi nào thuộc đối tượng "Tri ân khách hàng". Hãy tạo mã có đối tượng Tri ân khách hàng ở mục Quản lý Mã ưu đãi.',
                      })}
                    </div>

                    <div>
                      <label className="block text-gray-700 mb-1">Nội dung lời chúc tri ân:</label>
                      <textarea
                        rows={3}
                        disabled={!canCreateCards && !canEditCards}
                        value={milestoneMessage}
                        onChange={e => setMilestoneMessage(e.target.value)}
                        className="w-full p-3 rounded-xl border border-gray-300 outline-none font-medium text-xs disabled:bg-gray-50"
                      />
                    </div>

                    {(canCreateCards || canEditCards) && (
                      <button
                        type="button"
                        onClick={handleSendMilestoneCard}
                        className="w-full py-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-black text-xs shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Xác Nhận & Kích Hoạt Thiệp Tri Ân Kỷ Niệm ({milestoneSelectedYears.join(', ')} năm)</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* MỤC 2: THIỆP CHÚC MỪNG SINH NHẬT */}
              {cardSectionTab === 'birthday' && (
                <div className="bg-white p-6 sm:p-8 rounded-3xl border border-gray-200 shadow-sm space-y-5">
                  <div className="border-b pb-3">
                    <h3 className="text-base font-black text-gray-900 flex items-center gap-2">
                      <Cake className="w-5 h-5 text-pink-600" />
                      Thiệp Chúc Mừng Sinh Nhật Gửi Vào Đúng Ngày Sinh Kèm Mã Giảm Giá
                    </h3>
                    <p className="text-xs text-gray-500 font-medium mt-1">
                      Hệ thống tự động kích hoạt hiển thị thiệp chúc mừng sinh nhật kèm mã ưu đãi khi khách hàng đăng nhập vào đúng ngày sinh.
                    </p>
                  </div>

                  <div className="space-y-4 text-xs font-bold">
                    <div>
                      <label className="block text-gray-700 mb-1.5">Chọn mã ưu đãi sinh nhật độc quyền (có thể chọn nhiều mã):</label>
                      {renderMultiVoucherSelector({
                        selectedCodes: birthdayVouchers,
                        onChange: setBirthdayVouchers,
                        disabled: !canCreateCards && !canEditCards,
                        accentColor: 'pink',
                        filterPredicate: (v) => v?.targetAudience === 'birthday',
                        emptyMessage: 'Chưa có mã ưu đãi nào thuộc đối tượng "Mã Sinh Nhật". Hãy tạo mã có đối tượng Mã Sinh Nhật ở mục Quản lý Mã ưu đãi.',
                      })}
                    </div>

                    <div>
                      <label className="block text-gray-700 mb-1">Lời chúc mừng sinh nhật gửi khách:</label>
                      <textarea
                        rows={3}
                        disabled={!canCreateCards && !canEditCards}
                        value={birthdayMessage}
                        onChange={e => setBirthdayMessage(e.target.value)}
                        className="w-full p-3 rounded-xl border border-gray-300 outline-none font-medium text-xs disabled:bg-gray-50"
                      />
                    </div>

                    {(canCreateCards || canEditCards) && (
                      <button
                        type="button"
                        onClick={handleSendBirthdayCard}
                        className="w-full py-3 rounded-xl bg-pink-500 hover:bg-pink-600 text-white font-black text-xs shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Cake className="w-4 h-4" />
                        <span>Xác Nhận & Kích Hoạt Thiệp Sinh Nhật Tự Động</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* MỤC 3: THIỆP TRI ÂN KHÁCH VIP RIÊNG BIỆT 3 HẠNG (BẠC, VÀNG, KIM CƯƠNG) */}
              {cardSectionTab === 'vip_upgrade' && (
                <div className="bg-white p-6 sm:p-8 rounded-3xl border border-gray-200 shadow-sm space-y-6">
                  <div className="border-b pb-3">
                    <h3 className="text-base font-black text-gray-900 flex items-center gap-2">
                      <Award className="w-5 h-5 text-amber-500" />
                      Hệ Thống Thiệp Tri Ân Khách VIP - Phân Tách 3 Hạng Thành Viên
                    </h3>
                    <p className="text-xs text-gray-500 font-medium mt-1">
                      Mỗi hạng thành viên (Bạc, Vàng, Kim Cương) có thiệp mừng, voucher tri ân và lời chúc riêng biệt khi khách hàng được nâng hạng.
                    </p>
                  </div>

                  {/* 3 VIP TIER SELECTOR TABS */}
                  <div className="grid grid-cols-3 gap-2.5">
                    {[
                      { key: 'silver', name: 'Hạng Bạc (Silver VIP)', icon: '🥈', color: 'border-slate-300 bg-slate-50 text-slate-800', activeColor: 'bg-gradient-to-r from-slate-600 to-gray-700 text-white border-slate-500 shadow-md' },
                      { key: 'gold', name: 'Hạng Vàng (Gold VIP)', icon: '🥇', color: 'border-amber-300 bg-amber-50 text-amber-900', activeColor: 'bg-gradient-to-r from-amber-500 to-yellow-600 text-white border-amber-400 shadow-md' },
                      { key: 'diamond', name: 'Hạng Kim Cương (Diamond VIP)', icon: '💎', color: 'border-cyan-300 bg-cyan-50 text-cyan-950', activeColor: 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white border-cyan-400 shadow-md' },
                    ].map(t => {
                      const tierKey = t.key as 'silver' | 'gold' | 'diamond';
                      const tierCodes = normalizeVoucherCodeList(vipCardsConfig[tierKey].voucherCodes, vipCardsConfig[tierKey].voucher);
                      return (
                        <button
                          key={t.key}
                          type="button"
                          onClick={() => setVipActiveSubTab(tierKey)}
                          className={`p-3.5 rounded-2xl border-2 text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1 ${
                            vipActiveSubTab === t.key ? t.activeColor : `${t.color} hover:brightness-95`
                          }`}
                        >
                          <span className="text-xl">{t.icon}</span>
                          <span className="text-xs font-black tracking-tight">{t.name}</span>
                          <span className="text-[10px] opacity-80">
                            {tierCodes.length > 0 ? `${tierCodes.length} mã: ${tierCodes.join(', ')}` : 'Chưa gắn voucher'}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* CONFIG FORM FOR CURRENT ACTIVE VIP TIER */}
                  <div className="p-5 bg-gray-50 rounded-2xl border border-gray-200 space-y-4 text-xs font-bold">
                    <div className="flex items-center justify-between pb-2 border-b border-gray-200">
                      <span className="text-xs font-black uppercase text-gray-800 flex items-center gap-2">
                        <span>Thiết lập thiệp:</span>
                        <span className="px-2.5 py-0.5 rounded-full bg-white border border-gray-300 shadow-2xs text-gray-900">
                          {vipActiveSubTab === 'silver' ? '🥈 Hạng Bạc (Silver)' : (vipActiveSubTab === 'gold' ? '🥇 Hạng Vàng (Gold)' : '💎 Hạng Kim Cương (Diamond)')}
                        </span>
                      </span>
                      <span className="text-[11px] text-gray-400 font-normal">
                        Tự động gửi khi khách vượt ngưỡng chi tiêu quy định
                      </span>
                    </div>

                    <div>
                      <label className="block text-gray-700 mb-1">Tiêu đề thiệp chúc mừng:</label>
                      <input
                        type="text"
                        disabled={!canEditCards}
                        value={vipCardsConfig[vipActiveSubTab].title}
                        onChange={e => {
                          const val = e.target.value;
                          setVipCardsConfig(prev => ({
                            ...prev,
                            [vipActiveSubTab]: { ...prev[vipActiveSubTab], title: val }
                          }));
                        }}
                        className="w-full px-3 py-2 bg-white rounded-xl border border-gray-300 outline-none text-xs font-semibold focus:border-amber-500 disabled:bg-gray-100"
                        placeholder="Tiêu đề thiệp chúc mừng..."
                      />
                    </div>

                    <div>
                      <label className="block text-gray-700 mb-1.5">Mã voucher quà tặng tri ân khi thăng hạng (có thể chọn nhiều mã):</label>
                      {renderMultiVoucherSelector({
                        selectedCodes: normalizeVoucherCodeList(vipCardsConfig[vipActiveSubTab].voucherCodes, vipCardsConfig[vipActiveSubTab].voucher),
                        onChange: (codes) => {
                          setVipCardsConfig(prev => ({
                            ...prev,
                            [vipActiveSubTab]: {
                              ...prev[vipActiveSubTab],
                              voucherCodes: codes,
                              voucher: codes[0] || ''
                            }
                          }));
                        },
                        disabled: !canEditCards,
                        accentColor: 'amber',
                        filterPredicate: (v) => v?.targetAudience === vipActiveSubTab,
                        emptyMessage: `Chưa có mã ưu đãi nào thuộc đối tượng "Hội viên ${
                          vipActiveSubTab === 'silver' ? 'Bạc' : vipActiveSubTab === 'gold' ? 'Vàng' : 'Kim Cương'
                        }". Hãy tạo mã tương ứng ở mục Quản lý Mã ưu đãi.`,
                      })}
                    </div>

                    <div>
                      <label className="block text-gray-700 mb-1">Nội dung lời chúc mừng & vinh danh thăng hạng:</label>
                      <textarea
                        rows={3}
                        disabled={!canEditCards}
                        value={vipCardsConfig[vipActiveSubTab].message}
                        onChange={e => {
                          const val = e.target.value;
                          setVipCardsConfig(prev => ({
                            ...prev,
                            [vipActiveSubTab]: { ...prev[vipActiveSubTab], message: val }
                          }));
                        }}
                        className="w-full p-3 rounded-xl bg-white border border-gray-300 outline-none font-medium text-xs focus:border-amber-500 leading-relaxed disabled:bg-gray-100"
                      />
                    </div>

                    {/* LIVE CARD PREVIEW */}
                    <div className="space-y-1.5 pt-1">
                      <span className="text-[11px] font-black text-gray-500 uppercase tracking-wider block">
                        Xem trước thiệp online khách hàng sẽ nhận được:
                      </span>
                      <div className={`p-4 rounded-2xl border shadow-sm space-y-2 ${
                        vipActiveSubTab === 'silver'
                          ? 'bg-gradient-to-br from-slate-100 via-gray-50 to-slate-200 border-slate-300 text-slate-900'
                          : vipActiveSubTab === 'gold'
                            ? 'bg-gradient-to-br from-amber-50 via-yellow-50 to-amber-100 border-amber-300 text-amber-950'
                            : 'bg-gradient-to-br from-cyan-50 via-blue-50 to-cyan-100 border-cyan-300 text-cyan-950'
                      }`}>
                        <div className="flex items-center justify-between border-b border-black/10 pb-2">
                          <span className="font-black text-xs flex items-center gap-1.5">
                            {vipActiveSubTab === 'silver' ? '🥈' : (vipActiveSubTab === 'gold' ? '🥇' : '💎')}
                            {vipCardsConfig[vipActiveSubTab].title}
                          </span>
                          <span className="text-[10px] font-mono opacity-70">Gửi tự động</span>
                        </div>
                        <p className="text-xs font-normal leading-relaxed italic">
                          "{vipCardsConfig[vipActiveSubTab].message}"
                        </p>
                        {(() => {
                          const activeCodes = normalizeVoucherCodeList(vipCardsConfig[vipActiveSubTab].voucherCodes, vipCardsConfig[vipActiveSubTab].voucher);
                          if (activeCodes.length === 0) return null;
                          return (
                            <div className="p-2 bg-white/80 rounded-xl border border-black/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span className="font-bold flex flex-wrap items-center gap-1.5">
                                <span>🎁 Quà tặng thăng hạng:</span>
                                {activeCodes.map((c) => (
                                  <strong key={c} className="font-mono text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">
                                    {c}
                                  </strong>
                                ))}
                              </span>
                              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                                Đã kích hoạt
                              </span>
                            </div>
                          );
                        })()}
                      </div>
                    </div>

                    {canEditCards && (
                      <button
                        type="button"
                        onClick={() => handleSaveAndSendVipCard(vipActiveSubTab)}
                        className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-600 to-yellow-600 hover:from-amber-700 hover:to-yellow-700 text-white font-black text-xs shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Award className="w-4 h-4" />
                        <span>
                          Lưu Cài Đặt & Kích Hoạt Thiệp Hạng {vipActiveSubTab === 'silver' ? 'Bạc' : (vipActiveSubTab === 'gold' ? 'Vàng' : 'Kim Cương')} ✨
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* MỤC 4: THIỆP CHÚC MỪNG MÙA LỄ & QUẢN LÝ NGÀY LỄ VN */}
              {cardSectionTab === 'holidays' && (
                <div className="space-y-6">
                  {/* Quản lý danh sách ngày lễ Việt Nam */}
                  <div className="bg-white p-6 sm:p-8 rounded-3xl border border-gray-200 shadow-sm space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-3">
                      <div>
                        <h3 className="text-base font-black text-gray-900 flex items-center gap-2">
                          <PartyPopper className="w-5 h-5 text-indigo-600" />
                          Quản Lý Danh Sách Ngày Lễ Việt Nam (Tự động lặp lại hàng năm)
                        </h3>
                        <p className="text-xs text-gray-500 font-medium mt-0.5">
                          Admin có thể thêm mới, chỉnh sửa lời chúc & mã ưu đãi ngay trong từng ngày lễ hoặc xóa ngày lễ. Hệ thống tự động gửi lặp lại hàng năm.
                        </p>
                      </div>

                      {canCreateCards && (
                        <button
                          type="button"
                          onClick={() => {
                            setHolidayFormError('');
                            setEditingHoliday({
                              id: `holiday_${Date.now()}`,
                              name: '',
                              dateStr: '01/01',
                              description: '',
                              defaultMessage: '',
                              autoRepeatYearly: true,
                              active: true,
                              includeVoucher: false,
                              voucherCode: '',
                              voucherCodes: []
                            });
                            setShowHolidayModal(true);
                          }}
                          className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-xl text-xs flex items-center gap-1.5 transition-all cursor-pointer self-start sm:self-auto shrink-0 shadow-xs"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Thêm Ngày Lễ Mới</span>
                        </button>
                      )}
                    </div>

                    {/* Holidays List */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {holidaysList.map(h => {
                        const hCfg = holidaySettings?.[h.id];
                        const hCodes = normalizeVoucherCodeList(
                          hCfg?.voucherCodes !== undefined ? hCfg.voucherCodes : h.voucherCodes,
                          hCfg?.voucherCode || h.voucherCode
                        );
                        const hIncludeVoucher = hCfg?.includeVoucher !== undefined
                          ? Boolean(hCfg.includeVoucher)
                          : (h.includeVoucher !== undefined ? Boolean(h.includeVoucher) : hCodes.length > 0);
                        const displayMsg = (hCfg?.customMessage && hCfg.customMessage.trim()) ? hCfg.customMessage : h.defaultMessage;

                        return (
                          <div
                            key={h.id}
                            className="p-4 rounded-2xl border-2 border-gray-200 bg-white hover:border-indigo-300 transition-all flex flex-col justify-between"
                          >
                            <div>
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <span className="font-mono text-xs font-black bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded-lg">
                                    {h.dateStr}
                                  </span>
                                  <h4 className="font-black text-gray-900 text-sm mt-1">{h.name}</h4>
                                </div>

                                {(canEditCards || canDeleteCards) && (
                                  <div className="flex items-center gap-1 shrink-0">
                                    {canEditCards && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setHolidayFormError('');
                                          setEditingHoliday({
                                            ...h,
                                            defaultMessage: displayMsg,
                                            includeVoucher: hIncludeVoucher,
                                            voucherCode: hIncludeVoucher ? (hCodes[0] || '') : '',
                                            voucherCodes: hIncludeVoucher ? hCodes : []
                                          });
                                          setShowHolidayModal(true);
                                        }}
                                        className="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg cursor-pointer transition-colors"
                                        title="Sửa ngày lễ"
                                      >
                                        <Edit3 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                    {canDeleteCards && (
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteHoliday(h.id)}
                                        className="p-1.5 text-gray-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer transition-colors"
                                        title="Xóa ngày lễ"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>

                              <p className="text-xs text-gray-500 mt-2 line-clamp-2">{displayMsg || 'Chưa nhập lời chúc'}</p>
                            </div>

                            <div className="mt-3 pt-2.5 border-t space-y-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {hIncludeVoucher && hCodes.length > 0 ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                                    <Gift className="w-3 h-3" />
                                    Kèm {hCodes.length} mã: {hCodes.join(', ')}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-slate-200 text-[11px] font-semibold">
                                    Chỉ gửi lời chúc (không kèm mã)
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center justify-between text-[11px] text-gray-400">
                                <span className="flex items-center gap-1 text-indigo-600 font-bold">
                                  <RefreshCw className="w-3 h-3" /> Lặp lại hàng năm
                                </span>
                                {canEditCards && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setHolidayFormError('');
                                      setEditingHoliday({
                                        ...h,
                                        defaultMessage: displayMsg,
                                        includeVoucher: hIncludeVoucher,
                                        voucherCode: hIncludeVoucher ? (hCodes[0] || '') : '',
                                        voucherCodes: hIncludeVoucher ? hCodes : []
                                      });
                                      setShowHolidayModal(true);
                                    }}
                                    className="font-black text-indigo-600 hover:underline cursor-pointer"
                                  >
                                    Sửa ngày lễ
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* MODAL: ĐIỀU CHỈNH SỐ DƯ XU CỦA KHÁCH HÀNG */}
      {adjustCoinModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl overflow-hidden p-6 space-y-4 animate-fade-in">
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2">
                <Coins className="w-5 h-5 text-amber-500" />
                <h3 className="font-black text-gray-900 text-base">Điều chỉnh số dư Xu</h3>
              </div>
              <button
                type="button"
                onClick={() => setAdjustCoinModal(null)}
                className="w-7 h-7 rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200 flex items-center justify-center"
              >
                ✕
              </button>
            </div>

            <div className="p-3 bg-amber-50 rounded-2xl border border-amber-200 text-xs space-y-1">
              <p className="font-black text-amber-900">Khách hàng: {adjustCoinModal.customerName}</p>
              <p className="text-amber-700 font-medium">Số dư xu hiện tại: <strong>{adjustCoinModal.currentCoins} Xu</strong></p>
            </div>

            <div className="space-y-3 text-xs font-bold">
              <div>
                <label className="text-gray-700 block mb-1">Loại điều chỉnh:</label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setAdjustCoinType('add')}
                    className={`py-2 rounded-xl border text-[11px] font-black cursor-pointer transition-all ${
                      adjustCoinType === 'add' ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-gray-50 text-gray-700'
                    }`}
                  >
                    + Cộng Xu
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdjustCoinType('subtract')}
                    className={`py-2 rounded-xl border text-[11px] font-black cursor-pointer transition-all ${
                      adjustCoinType === 'subtract' ? 'bg-rose-600 text-white border-rose-600' : 'bg-gray-50 text-gray-700'
                    }`}
                  >
                    - Trừ Xu
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAdjustCoinType('set');
                      setAdjustCoinAmount(adjustCoinModal.currentCoins);
                    }}
                    className={`py-2 rounded-xl border text-[11px] font-black cursor-pointer transition-all ${
                      adjustCoinType === 'set' ? 'bg-blue-600 text-white border-blue-600' : 'bg-gray-50 text-gray-700'
                    }`}
                  >
                    ✏️ Đặt số xu mới
                  </button>
                </div>
              </div>

              <div>
                <label className="text-gray-700 block mb-1">
                  {adjustCoinType === 'set' ? 'Số dư Xu mới thiết lập trực tiếp:' : 'Số lượng Xu cần điều chỉnh:'}
                </label>
                <input
                  type="number"
                  min="0"
                  step="10"
                  value={adjustCoinAmount}
                  onChange={e => setAdjustCoinAmount(Math.max(0, Number(e.target.value)))}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-300 font-black text-sm outline-none"
                />
              </div>

              <div>
                <label className="text-gray-700 block mb-1">Lý do điều chỉnh:</label>
                <input
                  type="text"
                  value={adjustCoinReason}
                  onChange={e => setAdjustCoinReason(e.target.value)}
                  placeholder="VD: Bù lỗi vận chuyển, Thưởng tích điểm..."
                  className="w-full px-4 py-2 rounded-xl border border-gray-300 text-xs font-medium outline-none"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAdjustCoinModal(null)}
                  className="flex-1 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleExecuteAdjustCoins}
                  className="flex-1 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black shadow-md"
                >
                  Xác nhận điều chỉnh
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: THÊM / SỬA NGÀY LỄ */}
      {showHolidayModal && editingHoliday && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl p-6 space-y-4 animate-fade-in">
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2">
                <PartyPopper className="w-5 h-5 text-indigo-600" />
                <h3 className="font-black text-gray-900 text-base">
                  {holidaysList.some(h => h.id === editingHoliday.id) ? 'Sửa Ngày Lễ' : 'Thêm Ngày Lễ Mới'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setHolidayFormError('');
                  setShowHolidayModal(false);
                }}
                className="w-7 h-7 rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200 flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            {holidayFormError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
                {holidayFormError}
              </div>
            )}

            <div className="space-y-3.5 text-xs font-bold">
              <div>
                <label className="text-gray-700 block mb-1">Tên ngày lễ *</label>
                <input
                  type="text"
                  required
                  value={editingHoliday.name}
                  onChange={e => setEditingHoliday({ ...editingHoliday, name: e.target.value })}
                  placeholder="VD: Ngày Nhà Giáo Việt Nam"
                  className="w-full px-3 py-2 rounded-xl border border-gray-300 font-bold text-xs outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="text-gray-700 block mb-1">Ngày diễn ra (Định dạng DD/MM) *</label>
                <input
                  type="text"
                  required
                  value={editingHoliday.dateStr}
                  onChange={e => setEditingHoliday({ ...editingHoliday, dateStr: e.target.value })}
                  placeholder="VD: 20/11"
                  className="w-full px-3 py-2 rounded-xl border border-gray-300 font-bold text-xs outline-none font-mono focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="text-gray-700 block mb-1">Mô tả ngày lễ</label>
                <input
                  type="text"
                  value={editingHoliday.description}
                  onChange={e => setEditingHoliday({ ...editingHoliday, description: e.target.value })}
                  placeholder="VD: Tri ân thầy cô giáo"
                  className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs font-medium outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="text-gray-700 block mb-1">Lời chúc gửi khách hàng</label>
                <textarea
                  rows={3}
                  value={editingHoliday.defaultMessage}
                  onChange={e => setEditingHoliday({ ...editingHoliday, defaultMessage: e.target.value })}
                  placeholder="Nhập lời chúc mừng ngày lễ..."
                  className="w-full p-3 rounded-xl border border-gray-300 font-medium text-xs outline-none focus:border-indigo-500"
                />
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-2xl border border-indigo-200 bg-indigo-50/50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editingHoliday.includeVoucher)}
                  onChange={e => {
                    const checked = e.target.checked;
                    const prevCodes = normalizeVoucherCodeList(editingHoliday.voucherCodes, editingHoliday.voucherCode);
                    setEditingHoliday({
                      ...editingHoliday,
                      includeVoucher: checked,
                      voucherCodes: checked ? prevCodes : [],
                      voucherCode: checked ? (prevCodes[0] || '') : '',
                    });
                  }}
                  className="w-4 h-4 mt-0.5 accent-indigo-600 rounded shrink-0"
                />
                <div>
                  <div className="text-xs font-black text-indigo-950">Tích chọn mã ưu đãi cho ngày lễ này</div>
                  <div className="text-[11px] font-medium text-indigo-700 mt-0.5">
                    {editingHoliday.includeVoucher
                      ? 'Đang bật: Thiệp sẽ đính kèm các mã ưu đãi bạn tích chọn bên dưới.'
                      : 'Đang tắt: Thiệp chỉ gửi lời chúc mừng, không kèm mã ưu đãi.'}
                  </div>
                </div>
              </label>

              {editingHoliday.includeVoucher && (
                <div>
                  <label className="text-gray-700 block mb-1.5">Chọn mã ưu đãi tặng kèm (có thể chọn nhiều mã):</label>
                  {renderMultiVoucherSelector({
                    selectedCodes: normalizeVoucherCodeList(editingHoliday.voucherCodes, editingHoliday.voucherCode),
                    onChange: (codes) =>
                      setEditingHoliday({
                        ...editingHoliday,
                        voucherCodes: codes,
                        voucherCode: codes[0] || '',
                      }),
                    accentColor: 'indigo',
                    filterPredicate: (v) => !v?.targetAudience || v.targetAudience === 'all',
                    emptyMessage: 'Chưa có mã ưu đãi chung ("Tất cả thành viên") nào. Hãy tạo mã có đối tượng Tất cả thành viên ở mục Quản lý Mã ưu đãi.',
                  })}
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setHolidayFormError('');
                    setShowHolidayModal(false);
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveHoliday(editingHoliday)}
                  className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black shadow-md cursor-pointer"
                >
                  {holidaysList.some(h => h.id === editingHoliday.id) ? 'Xác nhận & Lưu ngày lễ' : 'Xác nhận & Thêm ngày lễ'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: SỬA ĐỊNH MỨC TIỀN CÁC HẠNG */}
      {showEditTierModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl overflow-hidden p-6 space-y-5 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2.5">
                <Award className="w-5 h-5 text-primary-dark" />
                <h3 className="font-black text-gray-900 text-base">Cấu hình định mức tiền các hạng</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowEditTierModal(false)}
                className="w-7 h-7 rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200 flex items-center justify-center"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveTierThresholds} className="space-y-4 text-xs font-bold">
              <div className="space-y-1.5">
                <label className="text-gray-700">🥉 Hạng Bạc - Chi tiêu tối thiểu (VNĐ):</label>
                <input
                  type="number"
                  step="50000"
                  value={tempThresholds.silverMin}
                  onChange={e => setTempThresholds(prev => ({ ...prev, silverMin: Number(e.target.value) }))}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-300 font-black text-sm outline-none focus:border-primary-dark"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-gray-700">🥇 Hạng Vàng - Chi tiêu tối thiểu (VNĐ):</label>
                <input
                  type="number"
                  step="100000"
                  value={tempThresholds.goldMin}
                  onChange={e => setTempThresholds(prev => ({ ...prev, goldMin: Number(e.target.value) }))}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-300 font-black text-sm outline-none focus:border-primary-dark"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-gray-700">💎 Hạng Kim Cương - Chi tiêu tối thiểu (VNĐ):</label>
                <input
                  type="number"
                  step="500000"
                  value={tempThresholds.diamondMin}
                  onChange={e => setTempThresholds(prev => ({ ...prev, diamondMin: Number(e.target.value) }))}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-300 font-black text-sm outline-none focus:border-primary-dark"
                />
              </div>

              <div className="flex gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowEditTierModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-primary-dark hover:bg-primary-dark/90 text-white font-black shadow-md cursor-pointer"
                >
                  Lưu định mức ✨
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: TRẢ LỜI ĐÁNH GIÁ CỦA KHÁCH HÀNG */}
      {replyingReview && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl overflow-hidden p-6 sm:p-7 space-y-5 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2.5">
                <MessageSquare className="w-5 h-5 text-pink-600" />
                <h3 className="font-black text-gray-900 text-base">
                  Trả lời đánh giá của {replyingReview.userName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReplyingReview(null)}
                className="w-7 h-7 rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200 flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Thông tin & Đường dẫn sản phẩm được đánh giá */}
            <div className="flex items-center gap-3 p-3 bg-pink-50/70 rounded-2xl border border-pink-200">
              <img
                src={replyingReview.productImage || 'https://picsum.photos/seed/reviewprod/100/100'}
                alt={replyingReview.productName || 'Sản phẩm'}
                className="w-14 h-14 rounded-xl object-cover border border-pink-200 shrink-0 bg-white"
                referrerPolicy="no-referrer"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = 'https://picsum.photos/seed/reviewprod/100/100';
                }}
              />
              <div className="min-w-0 flex-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-pink-700 bg-pink-100/80 px-2 py-0.5 rounded-md inline-block mb-0.5">
                  Sản phẩm được đánh giá
                </span>
                <p className="text-xs font-bold text-gray-900 line-clamp-2">
                  {replyingReview.productName || 'Sản phẩm mua tại shop'}
                </p>
              </div>
              {onViewProduct && replyingReview.productId ? (
                <button
                  type="button"
                  onClick={() => {
                    const target = (products || []).find((p: any) => String(p?.id) === String(replyingReview.productId)) || replyingReview.productId;
                    setReplyingReview(null);
                    onViewProduct(target);
                  }}
                  className="px-3 py-1.5 bg-white hover:bg-pink-100 text-pink-700 text-xs font-bold rounded-xl border border-pink-200 transition-colors flex items-center gap-1.5 shrink-0 shadow-2xs cursor-pointer"
                  title="Mở xem sản phẩm trên shop"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-pink-600" />
                  <span>Xem sản phẩm</span>
                </button>
              ) : (
                <a
                  href={replyingReview.productUrl || (replyingReview.productId ? `#product-${replyingReview.productId}` : '#')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 bg-white hover:bg-pink-100 text-pink-700 text-xs font-bold rounded-xl border border-pink-200 transition-colors flex items-center gap-1.5 shrink-0 shadow-2xs"
                  title="Mở xem sản phẩm trên shop"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-pink-600" />
                  <span>Xem sản phẩm</span>
                </a>
              )}
            </div>

            {/* Khách hàng nhận xét & hình ảnh đính kèm */}
            <div className="p-3.5 bg-gray-50 rounded-2xl border border-gray-200 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-gray-400">
                  Nhận xét của khách hàng:
                </span>
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map(s => (
                    <Star key={s} className={`w-3.5 h-3.5 ${s <= (replyingReview.rating || 5) ? 'fill-amber-400 text-amber-400' : 'text-gray-300'}`} />
                  ))}
                </div>
              </div>
              {replyingReview.comment && (
                <p className="text-xs text-gray-700 italic">"{replyingReview.comment}"</p>
              )}
              {replyingReview.images && replyingReview.images.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {replyingReview.images.map((imgUrl, idx) => {
                    const cleaned = cleanImageUrl(imgUrl);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setPreviewReviewImageUrl(cleaned)}
                        className="w-16 h-16 rounded-xl overflow-hidden border border-gray-200 hover:border-pink-400 transition-colors cursor-pointer bg-white shrink-0"
                        title="Phóng to ảnh"
                      >
                        <img
                          src={cleaned}
                          alt={`Ảnh khách gửi ${idx + 1}`}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = 'https://picsum.photos/seed/review-ph/200/200';
                          }}
                        />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <form onSubmit={handleSubmitReviewReply} className="space-y-4 text-xs font-bold">
              <div className="space-y-1.5">
                <label className="text-gray-700 block">Nội dung phản hồi của Shop *</label>
                <textarea
                  rows={4}
                  required
                  value={replyText}
                  onChange={e => setReplyText(e.target.value)}
                  placeholder="Cảm ơn bạn đã mua sắm và đánh giá sản phẩm của shop..."
                  className="w-full p-3.5 rounded-xl border border-gray-300 font-medium text-xs outline-none focus:border-pink-500 resize-none leading-relaxed"
                />
              </div>

              {/* Gợi ý mẫu câu trả lời nhanh */}
              <div className="space-y-1.5">
                <span className="text-[10px] font-bold text-gray-400 block">Mẫu trả lời nhanh:</span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    "Cảm ơn bạn đã tin tưởng và ủng hộ Cute Shop Sinh Viên ạ! Chúc bạn có trải nghiệm thật tuyệt vời 🌸",
                    "Dạ shop rất vui vì bạn hài lòng với sản phẩm. Hẹn gặp lại bạn ở các đơn hàng tiếp theo nhé! ✨",
                    "Cảm ơn đánh giá chân thành của bạn. Shop luôn nỗ lực hoàn thiện dịch vụ tốt nhất ạ! 🐾"
                  ].map((tpl, tIdx) => (
                    <button
                      key={tIdx}
                      type="button"
                      onClick={() => setReplyText(tpl)}
                      className="px-2.5 py-1 bg-pink-50 hover:bg-pink-100 text-pink-700 rounded-lg text-[10px] font-semibold text-left transition-colors cursor-pointer"
                    >
                      {tpl.slice(0, 38)}...
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReplyingReview(null)}
                  className="flex-1 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingReply || !replyText.trim()}
                  className="flex-1 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-700 disabled:opacity-50 text-white font-black shadow-md cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {isSubmittingReply ? (
                    <span>Đang gửi...</span>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>Gửi phản hồi ✨</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteConfirmAccount && (
        <div className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <UserX className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-black text-gray-900">Xác nhận xóa vĩnh viễn tài khoản</h3>
                <p className="text-xs text-gray-500 font-medium">Hành động này không thể hoàn tác</p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-rose-50/70 border border-rose-200 text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-gray-500 font-medium">Khách hàng:</span>
                <span className="font-black text-gray-900">{deleteConfirmAccount.name}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-500 font-medium">Mã KH:</span>
                <span className="font-mono font-bold text-sky-700">{deleteConfirmAccount.customerCode}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-500 font-medium">Tài khoản:</span>
                <span className="font-mono font-bold text-gray-900">{deleteConfirmAccount.accountLabel}</span>
              </div>
            </div>

            <p className="text-xs text-gray-600 leading-relaxed">
              Tài khoản khách hàng này sẽ bị xóa hoàn toàn khỏi hệ thống. Nếu khách hàng đang đăng nhập sẽ bị đăng xuất ngay lập tức, không thể đăng nhập lại bằng tài khoản cũ và buộc phải đăng ký lại từ đầu.
            </p>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                disabled={isDeletingAccount}
                onClick={() => setDeleteConfirmAccount(null)}
                className="flex-1 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs cursor-pointer disabled:opacity-50"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                disabled={isDeletingAccount}
                onClick={handleConfirmDeleteAccount}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs shadow-md cursor-pointer disabled:opacity-50"
              >
                {isDeletingAccount ? 'Đang xóa...' : 'Xóa vĩnh viễn tài khoản'}
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteConfirmHolidayId && (
        <div className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full shadow-2xl p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-black text-gray-900">Xác nhận xóa ngày lễ</h3>
            <p className="text-xs text-gray-600 leading-relaxed">
              Bạn có chắc muốn xóa ngày lễ này khỏi danh sách gửi thiệp tự động?
            </p>
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmHolidayId(null)}
                className="flex-1 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={confirmDeleteHoliday}
                className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs shadow-md cursor-pointer"
              >
                Xóa ngày lễ
              </button>
            </div>
          </div>
        </div>
      )}
      {previewReviewImageUrl && (
        <div
          onClick={() => setPreviewReviewImageUrl(null)}
          className="fixed inset-0 z-[130] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div onClick={e => e.stopPropagation()} className="relative max-w-2xl w-full flex flex-col items-center">
            <button
              type="button"
              onClick={() => setPreviewReviewImageUrl(null)}
              className="absolute -top-3 -right-3 w-9 h-9 rounded-full bg-white text-gray-800 hover:bg-rose-500 hover:text-white font-black shadow-lg flex items-center justify-center cursor-pointer z-10"
            >
              ✕
            </button>
            <img
              src={previewReviewImageUrl}
              alt="Ảnh đánh giá khách hàng"
              className="max-h-[80vh] w-auto rounded-2xl object-contain shadow-2xl border-2 border-white bg-white"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>
      )}
    </div>
  );
};
