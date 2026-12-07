import { useState, useEffect, useCallback, useMemo, useRef, FormEvent, PointerEvent as ReactPointerEvent, lazy, Suspense } from "react";
import { 
  ShoppingBag, Search, X, User, ChevronRight, ChevronLeft, ChevronDown, Star,
  Sparkles, PenLine, BookOpen, Palette, Scissors, ArrowRight, ArrowLeft,
  Facebook, Instagram, Phone, Mail, MapPin, Eye, EyeOff, ShoppingCart,
  Heart, Heart as HeartIcon, HeartHandshake, Award, Upload, Printer, Zap, MoreVertical, Trash2, Check, CheckCircle2, Camera,
  Home, ShieldCheck, Truck, RotateCcw, Minus, Plus, Info, Package,
  KeyRound, Gift, Tag, Copy, Smartphone, Clock, RefreshCw, Sliders, Edit3,
  Store, Lock, Unlock, Briefcase, CreditCard, Users, Settings, Menu, LogOut,
  AlertTriangle, CheckSquare, Square, ShieldAlert, Send, Timer, Link as LinkIcon,
  MessageCircle, HelpCircle, ExternalLink, Video, Play, GripVertical
} from "lucide-react";
import { motion, AnimatePresence } from "./lib/motion";
import { Product, ProductVariantItem } from "./constants";
import { DEFAULT_SHIPPING_CONFIG, ShippingConfig } from "./types/shipping";
import { evaluateShippingDistance, mergeShippingConfig } from "./utils/shippingDistance";
import type { CustomerCardGreeting } from "./components/seller/ShopeeCustomerCareManager";
import type { SellerForgotFlowState, StaffPasswordResetRequest } from "./types/sellerPasswordReset";
import type { SupportTab } from "./components/SupportCenterModal";
import { buildUserVoucherUsageMap, evaluateVoucher, getVoucherCategory, selectOptimalVouchers } from "./utils/vouchers";
import { checkCustomerBlacklistStatus } from "./utils/blacklistHelper";
import { isPlainObject, safeGetItem, safeGetJsonArray, safeGetJsonObject, safeSetItem, safeRemoveItem } from "./utils/storage";
import { toSafeDate, toSafeMs, formatSafeDateTime, formatSafeDate, formatSafeTime, formatVietnamTime, formatVietnamDate, cleanImageUrl, getCustomerCode, getStaffCode, generateNextStaffCode } from "./utils/helpers";
import {
  CoinSettings,
  DEFAULT_COIN_SETTINGS,
  normalizeCoinSettings,
  calculateEarnedCoins,
  calculateCoinRedemption,
  GreetingCardsConfig,
  DEFAULT_GREETING_CARDS_CONFIG,
  normalizeGreetingCardsConfig,
  TierThresholds,
  DEFAULT_TIER_THRESHOLDS,
  PendingGreetingLetter,
  resolveNextUnseenGreetingLetter,
  formatLocalYmd,
  formatYmdToDdMmYyyy,
  computeNextYearlyDateYmd,
  getBirthdayEditEligibility,
  hasReceivedBirthdayVoucherForYear,
  parseMonthDayFromDateInput
} from "./utils/coinsAndGreetings";
import { resolveFlashSaleModes, isFlashSaleEventRunning } from "./utils/flashSaleMode";
import { isEffectiveCancelledOrder, isModificationReasonText } from "./utils/orderHelpers";
import {
  isTestOrSampleOrder,
  isTestReturnRequest,
  isTestReviewRecord,
  isTestUserRecord,
  isTestCustomerName,
  isTestCustomerEmail
} from "./utils/testDataFilter";
import { ProductDetailView } from "./components/ProductDetailView";
import { SellerLoginView } from "./components/seller/SellerLoginView";
import { LegacyStatsPanel } from "./components/seller/LegacyStatsPanel";
import { AuthModal } from "./components/modals/AuthModal";
import { MyOrdersModal } from "./components/modals/MyOrdersModal";
import { OrderTrackingModal, type GuestTrackingVerificationState } from "./components/modals/OrderTrackingModal";
import { ReturnAndReviewModals } from "./components/modals/ReturnAndReviewModals";
import { QuickViewModal } from "./components/modals/QuickViewModal";
import { CheckoutModal } from "./components/modals/CheckoutModal";
import { PinkPantherAssistantModal } from "./components/modals/PinkPantherAssistantModal";
import { CartDrawer } from "./components/modals/CartDrawer";
import { OrderDetailAndCancelModals } from "./components/modals/OrderDetailAndCancelModals";
import { UserProfileAndAddressModals } from "./components/modals/UserProfileAndAddressModals";
import { FlashSaleModals } from "./components/modals/FlashSaleModals";
import { BankTransferPaymentView } from "./components/modals/BankTransferPaymentView";
import { CustomerFlyingLetterModal } from "./components/modals/CustomerFlyingLetterModal";
import {
  resolveBankConfig,
  getOrderPaymentStatusInfo,
  isOnlinePaymentMethod,
  getPaymentMethodLabel
} from "./utils/payment";

const ShopeeProductList = lazy(() => import("./components/seller/ShopeeProductList").then(m => ({ default: m.ShopeeProductList })));
const ShopeeProductDetail = lazy(() => import("./components/seller/ShopeeProductDetail").then(m => ({ default: m.ShopeeProductDetail })));
const ShopeePromotionsManager = lazy(() => import("./components/seller/ShopeePromotionsManager").then(m => ({ default: m.ShopeePromotionsManager })));
const ShopeeInventoryManager = lazy(() => import("./components/seller/ShopeeInventoryManager").then(m => ({ default: m.ShopeeInventoryManager })));
const ShopeeShippingManager = lazy(() => import("./components/seller/ShopeeShippingManager").then(m => ({ default: m.ShopeeShippingManager })));
const ShopeeCustomerCareManager = lazy(() => import("./components/seller/ShopeeCustomerCareManager").then(m => ({ default: m.ShopeeCustomerCareManager })));
const ShopeeOrderManagement = lazy(() => import("./components/seller/ShopeeOrderManagement").then(m => ({ default: m.ShopeeOrderManagement })));
const ShopeeReturnsAndCancellations = lazy(() => import("./components/seller/ShopeeReturnsAndCancellations").then(m => ({ default: m.ShopeeReturnsAndCancellations })));
const ShopeeMassShipManager = lazy(() => import("./components/seller/ShopeeMassShipManager").then(m => ({ default: m.ShopeeMassShipManager })));
const ShopeeFlashSaleManager = lazy(() => import("./components/seller/ShopeeFlashSaleManager").then(m => ({ default: m.ShopeeFlashSaleManager })));
const ShopeeStaffPermissionManager = lazy(() => import("./components/seller/ShopeeStaffPermissionManager").then(m => ({ default: m.ShopeeStaffPermissionManager })));
const RevenueReportManager = lazy(() => import("./components/seller/RevenueReportManager").then(m => ({ default: m.RevenueReportManager })));
const SupportCenterModal = lazy(() => import("./components/SupportCenterModal").then(m => ({ default: m.SupportCenterModal })));
const FullCatalogModal = lazy(() => import("./components/FullCatalogModal").then(m => ({ default: m.FullCatalogModal })));
const WishlistModal = lazy(() => import("./components/WishlistModal").then(m => ({ default: m.WishlistModal })));
const BankPaymentSettingsCard = lazy(() => import("./components/seller/BankPaymentSettingsCard").then(m => ({ default: m.BankPaymentSettingsCard })));

const PanelLoadingFallback = () => (
  <div className="bg-white rounded-3xl border border-pink-100 p-12 flex flex-col items-center justify-center gap-3 text-center shadow-xs">
    <div className="w-10 h-10 border-4 border-pink-200 border-t-pink-500 rounded-full animate-spin" />
    <p className="text-xs font-bold text-gray-500">Đang tải phân hệ...</p>
  </div>
);

const ROLE_SUBMODULE_GROUPS: Record<string, string[]> = {
  shipping: ['shipping_manage', 'shipping_settings'],
  orders: ['orders_all', 'mass_ship', 'orders_returns'],
  products: ['products_list', 'inventory', 'categories'],
  marketing: ['promotions', 'flash_sale'],
  customer_mgmt: ['customer_mgmt_accounts', 'customer_mgmt_tiers', 'customer_mgmt_coins', 'customer_mgmt_fraud'],
  customer_service: ['customer_service_reviews', 'customer_service_cards'],
  finance: ['stats', 'finance_payments'],
  shop: ['settings_info', 'settings_appearance']
};

const SUBMODULE_TO_PARENT: Record<string, string> = {
  shipping_manage: 'shipping',
  shipping_settings: 'shipping',
  orders_all: 'orders',
  mass_ship: 'orders',
  orders_returns: 'orders',
  products_list: 'products',
  inventory: 'products',
  categories: 'products',
  promotions: 'marketing',
  flash_sale: 'marketing',
  customer_mgmt_accounts: 'customer_mgmt',
  customer_mgmt_tiers: 'customer_mgmt',
  customer_mgmt_coins: 'customer_mgmt',
  customer_mgmt_fraud: 'customer_mgmt',
  customer_service_reviews: 'customer_service',
  customer_service_cards: 'customer_service',
  stats: 'finance',
  finance_payments: 'finance',
  settings_info: 'shop',
  settings_appearance: 'shop'
};

const DEFAULT_INITIAL_VOUCHERS = [
  {
    id: "v-hana10",
    code: "HANA10",
    name: "Ưu đãi chào bạn mới",
    voucherType: "product",
    discountType: "fixed",
    discount: 10000,
    discountPercent: 0,
    maxDiscountLimit: false,
    maxDiscount: 0,
    minOrder: 50000,
    expiryDate: "",
    noExpiry: true,
    maxUsage: 100,
    usedCount: 12,
    applicableCategories: ["all"],
    applicablePayments: ["all"],
    status: "active"
  },
  {
    id: "v-chibi15",
    code: "CHIBI15",
    name: "Giảm 15% mùa tựu trường",
    voucherType: "product",
    discountType: "percent",
    discount: 0,
    discountPercent: 15,
    maxDiscountLimit: true,
    maxDiscount: 30000,
    minOrder: 80000,
    expiryDate: "",
    noExpiry: true,
    maxUsage: 80,
    usedCount: 25,
    applicableCategories: ["all"],
    applicablePayments: ["all"],
    status: "active"
  },
  {
    id: "v-freeship",
    code: "FREESHIP",
    name: "Hỗ trợ phí vận chuyển toàn quốc",
    voucherType: "shipping",
    discountType: "fixed",
    discount: 15000,
    discountPercent: 0,
    maxDiscountLimit: false,
    maxDiscount: 0,
    minOrder: 0,
    expiryDate: "",
    noExpiry: true,
    maxUsage: 200,
    usedCount: 47,
    applicableCategories: ["all"],
    applicablePayments: ["all"],
    status: "active"
  }
];
import { auth, db, storage, firebaseConfig } from "./lib/firebase";
import { initializeApp as initializeSecondaryApp, deleteApp as deleteSecondaryApp } from "firebase/app";
import { 
  onAuthStateChanged, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signInWithPopup,
  GoogleAuthProvider,
  EmailAuthProvider,
  reauthenticateWithCredential,
  signOut,
  deleteUser,
  updateProfile,
  updatePassword,
  sendPasswordResetEmail,
  verifyPasswordResetCode,
  confirmPasswordReset,
  getAuth as getSecondaryAuth
} from "firebase/auth";
import { 
  collection, 
  doc, 
  addDoc,
  setDoc, 
  getDoc,
  getDocs,
  getDocFromServer,
  onSnapshot, 
  query, 
  where, 
  updateDoc, 
  deleteDoc,
  deleteField,
  arrayUnion,
  increment,
  writeBatch
} from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { VIETNAM_PROVINCES } from "./data/provinces";
import { safeUpdateDoc, safeSetDoc, sanitizeFirestoreData } from "./lib/firestoreUtils";

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errCode = (error as any)?.code;
  const errMsg = error instanceof Error ? error.message : String(error);
  if (errCode === 'unavailable' || errMsg.includes('unavailable') || errMsg.includes('offline') || errMsg.includes('the client is offline')) {
    console.warn(`[Firestore Offline/Connecting] (${operationType} on ${path || 'unknown'}): ${errMsg}`);
    return;
  }
  const errInfo: FirestoreErrorInfo = {
    error: errMsg,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  };
  console.warn('Firestore Notice: ', JSON.stringify(errInfo));
  if (operationType === OperationType.CREATE || operationType === OperationType.UPDATE || operationType === OperationType.DELETE || operationType === OperationType.WRITE) {
    throw new Error(JSON.stringify(errInfo));
  }
}

const uploadImage = async (file: File, folder: string = "uploads"): Promise<string> => {
  console.log(`Starting upload to Firebase Storage ${folder}:`, file.name, file.size, file.type);
  try {
    const storageRef = ref(storage, `${folder}/${Date.now()}-${file.name}`);
    const snapshot = await uploadBytes(storageRef, file);
    const downloadURL = await getDownloadURL(snapshot.ref);
    console.log("Upload successful:", downloadURL);
    return downloadURL;
  } catch (error: any) {
    console.error("Upload Error details:", error);
    throw new Error(`Lỗi tải ảnh: ` + error.message, { cause: error });
  }
};

// Deterministic shuffle algorithm using Mulberry32 PRNG seeded with cycle key/endTime
function shuffleWithSeed<T>(array: T[], seedStr: string): T[] {
  if (!array || array.length <= 1) return [...array];
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let a = h >>> 0;
  const random = () => {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

const DECORATION_POSITIONS = [...Array(12)].map(() => ({
  top: `${Math.random() * 100}%`,
  left: `${Math.random() * 100}%`,
  rotation: `${Math.random() * 360}deg`,
  scale: 0.5 + Math.random()
}));

const PRODUCTS: Product[] = [
  { id: 1, name: 'Bút Gel Pastel Shop Sinh Viên - Set 5 màu', price: 45000, originalPrice: 55000, image: 'https://picsum.photos/seed/pen1/600/600', category: 'pen', subCategory: 'Bút nước', brand: 'Thiên Long', isHot: true, isFlashSale: true, soldCount: 45, totalStock: 100, rating: 5, reviews: 124, description: 'Dòng bút gel mực mượt mà, màu sắc pastel nhẹ nhàng phù hợp cho việc ghi chú và trang trí sổ tay.' },
  { id: 2, name: 'Sổ tay lò xo A5 - Pinky Dream', price: 32000, originalPrice: 45000, image: 'https://picsum.photos/seed/notebook1/600/600', category: 'notebook', subCategory: 'Sổ lò xo', brand: 'Shop Sinh Viên', isNew: true, isFlashSale: true, soldCount: 28, totalStock: 100, rating: 4.8, reviews: 89, description: 'Sổ tay bìa cứng cán màng mờ, giấy định lượng cao chống thấm mực, thiết kế Mascot Shop Sinh Viên độc quyền.' },
  { id: 3, name: 'Hộp bút silicon hình thú dễ thương', price: 55000, originalPrice: 65000, image: 'https://picsum.photos/seed/case1/600/600', category: 'case', subCategory: 'Hộp bút', brand: 'Flexoffice', isFlashSale: true, soldCount: 67, totalStock: 100, rating: 4.9, reviews: 210, description: 'Chất liệu silicon cao cấp, mềm mịn, dễ vệ sinh. Sức chứa lớn cho tất cả đồ dùng học tập của bạn.' },
  { id: 4, name: 'Set Sticker trang trí Bullet Journal', price: 15000, originalPrice: 25000, image: 'https://picsum.photos/seed/sticker1/600/600', category: 'sticker', subCategory: 'Set sticker', brand: 'Shop Sinh Viên', isNew: true, isFlashSale: true, soldCount: 12, totalStock: 100, rating: 5, reviews: 56, description: 'Hơn 50 sticker cắt sẵn với nhiều chủ đề dễ thương, màu sắc tươi sáng, độ bám dính tốt.' },
  { id: 5, name: 'Bút chì kim 0.5mm - Pastel Edition', price: 12000, image: 'https://picsum.photos/seed/pencil1/600/600', category: 'pen', subCategory: 'Bút chì', brand: 'Điểm 10', rating: 4.7, reviews: 45, description: 'Thiết kế công thái học giúp cầm nắm thoải mái, ngòi chì 0.5mm chắc chắn, không dễ gãy.' },
  { id: 6, name: 'Tập 200 trang - Shop Sinh Viên Mascot', price: 18000, image: 'https://picsum.photos/seed/notebook2/600/600', category: 'notebook', subCategory: 'Vở kẻ ngang', brand: 'Shop Sinh Viên', isHot: true, rating: 4.9, reviews: 312, description: 'Vở kẻ ngang chất lượng cao, độ trắng tự nhiên bảo vệ mắt, bìa in hình linh vật Shop Sinh Viên.' },
  { id: 7, name: 'Gôm tẩy hình bánh donut màu sắc', price: 8000, image: 'https://picsum.photos/seed/eraser1/600/600', category: 'tool', subCategory: 'Gôm tẩy', brand: 'Colokit', rating: 4.6, reviews: 78, description: 'Gôm tẩy sạch, không để lại bụi, hình dáng bánh donut sáng tạo và bắt mắt.' },
  { id: 8, name: 'Bút highlight 2 đầu - Soft Color', price: 25000, image: 'https://picsum.photos/seed/highlighter1/600/600', category: 'pen', subCategory: 'Bút highlight', brand: 'Thiên Long', rating: 4.8, reviews: 156, description: 'Một đầu dẹt và một đầu tròn tiện lợi, màu sắc nhẹ nhàng không gây lóa mắt khi đọc lại.' }
];

interface CartItem {
  product: Product;
  quantity: number;
  selectedOptions?: Record<string, string>;
}

const getCartItemIdHelper = (item: {product?: Product, selectedOptions?: Record<string, string>} | null | undefined) => {
  return `${item?.product?.id ?? 'unknown'}-${JSON.stringify(item?.selectedOptions || {})}`;
};

const sanitizeCartItems = (raw: any): CartItem[] => {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((it: any) => it && typeof it === 'object' && it.product && typeof it.product === 'object' && it.product.id !== undefined && it.product.id !== null)
    .map((it: any) => ({
      ...it,
      quantity: Math.max(1, Number(it.quantity) || 1),
      selectedOptions: it.selectedOptions && typeof it.selectedOptions === 'object' && !Array.isArray(it.selectedOptions) ? it.selectedOptions : undefined,
      product: {
        ...it.product,
        name: typeof it.product.name === 'string' ? it.product.name : String(it.product.name || 'Sản phẩm'),
        price: Number(it.product.price) || 0,
        image: typeof it.product.image === 'string' ? it.product.image : ''
      }
    }));
};

const SELLER_SESSION_KEY = 'shop_seller_session';
const CUSTOMER_SESSION_KEY = 'shop_customer_session';
const AUTH_OWNER_KEY = 'shop_auth_owner';

const sanitizeSessionUserForStorage = (u: any) => {
  if (!u || typeof u !== 'object') return null;
  const copy: Record<string, any> = { ...u };
  delete copy.password;
  delete copy.passwordHash;
  copy.coins = Number(copy.coins) || 0;
  copy.addresses = Array.isArray(copy.addresses) ? copy.addresses : [];
  copy.cart = sanitizeCartItems(copy.cart);
  return copy;
};

const mergeCarts = (baseCart: CartItem[], incomingCart: CartItem[]): CartItem[] => {
  const result = sanitizeCartItems(baseCart);
  sanitizeCartItems(incomingCart).forEach(inItem => {
    const inId = getCartItemIdHelper(inItem);
    const existingIdx = result.findIndex(item => getCartItemIdHelper(item) === inId);
    if (existingIdx >= 0) {
      result[existingIdx] = {
        ...result[existingIdx],
        quantity: result[existingIdx].quantity + inItem.quantity
      };
    } else {
      result.push(inItem);
    }
  });
  return result;
};

const DEFAULT_CATEGORIES = [
  { id: 'all', name: 'Tất cả', icon: 'Sparkles', banner: 'https://images.unsplash.com/photo-1513542789411-b6a5d4f31634?auto=format&fit=crop&w=1920&q=80', image: 'https://images.unsplash.com/photo-1513542789411-b6a5d4f31634?auto=format&fit=crop&w=600&q=80' },
  { id: 'pen', name: 'Bút viết', icon: 'PenLine', banner: 'https://images.unsplash.com/photo-1585336261026-871d87560e20?auto=format&fit=crop&w=1920&q=80', image: 'https://images.unsplash.com/photo-1585336261026-871d87560e20?auto=format&fit=crop&w=600&q=80', subCategories: ['Bút mực', 'Bút nước', 'Bút bi', 'Bút chì', 'Bút highlight'] },
  { id: 'notebook', name: 'Sổ tay & Vở ghi', icon: 'BookOpen', banner: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=1920&q=80', image: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=600&q=80', subCategories: ['Sổ lò xo', 'Sổ còng', 'Vở kẻ ngang', 'Sổ kế hoạch'] },
  { id: 'case', name: 'Hộp bút xinh xắn', icon: 'Sparkles', banner: 'https://images.unsplash.com/photo-1583485088034-697b5bc54ccd?auto=format&fit=crop&w=1920&q=80', image: 'https://images.unsplash.com/photo-1583485088034-697b5bc54ccd?auto=format&fit=crop&w=600&q=80', subCategories: ['Hộp bút vải', 'Hộp bút silicon', 'Bóp viết đa năng'] },
  { id: 'sticker', name: 'Sticker & Washi Tape', icon: 'Sparkles', banner: 'https://images.unsplash.com/photo-1579783902614-a3fb3927b675?auto=format&fit=crop&w=1920&q=80', image: 'https://images.unsplash.com/photo-1579783902614-a3fb3927b675?auto=format&fit=crop&w=600&q=80', subCategories: ['Set sticker', 'Washi tape', 'Decal trang trí'] },
  { id: 'tool', name: 'Dụng cụ học tập', icon: 'Sparkles', banner: 'https://images.unsplash.com/photo-1456735190827-d1262f71b8a3?auto=format&fit=crop&w=1920&q=80', image: 'https://images.unsplash.com/photo-1456735190827-d1262f71b8a3?auto=format&fit=crop&w=600&q=80', subCategories: ['Gôm tẩy', 'Thước kẻ', 'Gọt bút chì', 'Kéo thủ công'] }
];

type AppRouteMode = 'customer_home' | 'seller_login' | 'seller_dashboard';

const normalizeAppPathname = (pathname: string): string => {
  const trimmed = (pathname || '/').replace(/\/+$/, '');
  return trimmed || '/';
};

const getRouteModeFromPath = (pathname: string): AppRouteMode => {
  const p = normalizeAppPathname(pathname).toLowerCase();
  if (p === '/seller/login') return 'seller_login';
  if (p === '/seller' || p === '/seller/dashboard' || p === '/admin') return 'seller_dashboard';
  return 'customer_home';
};

export default function App() {
  // HanaChiBi Stationery - Local Server Version (Updated)
  const [categories, setCategories] = useState<any[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedSubCategory, setSelectedSubCategory] = useState("all");
  const [liveProducts, setLiveProducts] = useState<Product[]>([]);
  const [allReviews, setAllReviews] = useState<any[]>([]);
  const [, setHasLoadedReviews] = useState(false);
  const [hasLoadedProducts, setHasLoadedProducts] = useState(false);
  const [orders, setOrders] = useState<any[]>([]);
  const [selectedCartItems, setSelectedCartItems] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [scrolled, setScrolled] = useState(false);
  const [sortBy, setSortBy] = useState("newest");
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [quickViewOptions, setQuickViewOptions] = useState<Record<string, string>>({});
  const [quickViewQuantity, setQuickViewQuantity] = useState(1);
  const [selectedQuickViewImage, setSelectedQuickViewImage] = useState<string | null>(null);
  const [productPage, setProductPage] = useState<Product | null>(null);
  const [productPageQuantity, setProductPageQuantity] = useState(1);
  const [productPageOptions, setProductPageOptions] = useState<Record<string, string>>({});
  const [productPageImageIndex, setProductPageImageIndex] = useState(0);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewImages, setReviewImages] = useState<string[]>([]);
  const [reviewImageUrlInput, setReviewImageUrlInput] = useState("");
  const [reviewFilterTab, setReviewFilterTab] = useState<'all' | '5' | '4' | '3' | '2' | '1' | 'has_comment' | 'has_media'>('all');
  const [reviewPage, setReviewPage] = useState(1);
  const [showWriteReview, setShowWriteReview] = useState(false);
  const [productListPage, setProductListPage] = useState(1);

  // Helper sinh các trang phân trang dạng < 1 2 3 ... >
  const generatePaginationPages = useCallback((current: number, total: number): (number | '...')[] => {
    if (total <= 7) {
      return Array.from({ length: total }, (_, i) => i + 1);
    }
    if (current <= 4) {
      return [1, 2, 3, 4, 5, '...', total];
    }
    if (current >= total - 3) {
      return [1, '...', total - 4, total - 3, total - 2, total - 1, total];
    }
    return [1, '...', current - 1, current, current + 1, '...', total];
  }, []);
  const [showCart, setShowCart] = useState(() => safeGetItem('hanachibi_show_cart') === 'true');
  const [showCheckout, setShowCheckout] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'forgot_password' | 'reset_password'>('login');
  const [priceRange, setPriceRange] = useState<[number, number] | null>(null);
  const [isAdminView, setIsAdminView] = useState(() => {
    if (typeof window === 'undefined') return false;
    const routeMode = getRouteModeFromPath(window.location.pathname);
    if (routeMode === 'seller_dashboard') return true;
    if (routeMode === 'seller_login') return false;
    return safeGetItem('shop_admin_view') === 'true' && safeGetItem('shop_auth_portal') === 'seller';
  });
  const [isUploading, setIsUploading] = useState(false);
  const [reviewingContext, setReviewingContext] = useState<{ orderId: string, productId: string } | null>(null);
  const [showProductReviewSelector, setShowProductReviewSelector] = useState<any | null>(null);
  const [returnRequests, setReturnRequests] = useState<any[]>([]);
  const [showReturnModal, setShowReturnModal] = useState<any | null>(null);
  const [showReturnDetailModal, setShowReturnDetailModal] = useState<any | null>(null);
  const [adminReturnTab, setAdminReturnTab] = useState<'orders' | 'returns'>('orders');

  useEffect(() => {
    if (!productPage) {
      setReviewingContext(null);
    }
    setReviewPage(1);
    setReviewFilterTab('all');
    setReviewImages([]);
    setReviewImageUrlInput("");
    setShowWriteReview(false);
  }, [productPage]);

  useEffect(() => {
    setProductListPage(1);
  }, [selectedCategory, selectedSubCategory, searchQuery, selectedBrands, priceRange, sortBy]);

  // Requirement 1: Khi chọn loại sản phẩm/danh mục, chỉ áp dụng cho danh mục đó, không ảnh hưởng danh mục khác hoặc trang chủ
  useEffect(() => {
    setSelectedSubCategory("all");
    setSelectedBrands([]);
    setPriceRange(null);
  }, [selectedCategory]);

  // Khi chưa có đánh giá từ khách hàng: 0/5; khi có đánh giá: công thức trung bình có trọng số (5*n5 + 4*n4 + 3*n3 + 2*n2 + 1*n1) / tổng lượt
  const getProductReviewStats = useCallback((productId: string | number) => {
    const pReviews = allReviews.filter(r => !isTestReviewRecord(r) && String(r.productId) === String(productId));
    const count = pReviews.length;
    if (count === 0) {
      return { count: 0, rating: 0, display: "Đánh giá 0/5 từ 0 khách", shortDisplay: "0/5 (0)" };
    }
    const count5 = pReviews.filter(r => Math.min(5, Math.max(1, Math.round(Number(r.rating) || 0))) === 5).length;
    const count4 = pReviews.filter(r => Math.round(Number(r.rating) || 0) === 4).length;
    const count3 = pReviews.filter(r => Math.round(Number(r.rating) || 0) === 3).length;
    const count2 = pReviews.filter(r => Math.round(Number(r.rating) || 0) === 2).length;
    const count1 = pReviews.filter(r => Math.round(Number(r.rating) || 0) === 1).length;
    const weightedSum = 5 * count5 + 4 * count4 + 3 * count3 + 2 * count2 + 1 * count1;
    const avg = weightedSum / count;
    const rounded = Math.round(avg * 10) / 10;
    const formatted = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1).replace('.', ',');
    return {
      count,
      rating: avg,
      display: `Đánh giá ${formatted}/5 từ ${count} khách`,
      shortDisplay: `${formatted}/5 (${count})`
    };
  }, [allReviews]);

  const handleAddReviewImageUrl = () => {
    const url = reviewImageUrlInput.trim();
    if (!url) return;
    if (reviewImages.length >= 5) {
      showAlert("Bạn chỉ có thể thêm tối đa 5 hình ảnh!", "error");
      return;
    }
    setReviewImages(prev => [...prev, url]);
    setReviewImageUrlInput("");
  };

  const syncBrowserPath = useCallback((targetPath: string, replace = false) => {
    if (typeof window === 'undefined') return;
    const currentPath = normalizeAppPathname(window.location.pathname);
    const nextPath = normalizeAppPathname(targetPath);
    if (currentPath !== nextPath) {
      if (replace) {
        window.history.replaceState({}, '', nextPath);
      } else {
        window.history.pushState({}, '', nextPath);
      }
    }
  }, []);

  const navigateToCustomerHome = useCallback((replace = false) => {
    setIsAdminView(false);
    setIsSellerLoginView(false);
    safeSetItem('shop_admin_view', 'false');
    safeSetItem('hanachibi_admin_view', 'false');
    safeSetItem('shop_seller_login_view', 'false');
    safeSetItem('shop_auth_portal', 'customer');
    authPortalRef.current = 'customer';
    setAuthPortal('customer');
    syncBrowserPath('/', replace);
  }, [syncBrowserPath]);

  const navigateToSellerLogin = useCallback((options?: { replace?: boolean; error?: string; clearError?: boolean; preserveForgot?: boolean }) => {
    setIsAdminView(false);
    setIsSellerLoginView(true);
    setSellerEmail("");
    setSellerPassword("");
    setShowSellerPassword(false);
    if (!options?.preserveForgot) {
      setShowSellerForgot(false);
      setSellerForgotEmail("");
      setSellerForgotSuccess(false);
      setSellerForgotError("");
      setSellerForgotFlow({ stage: 'input' });
    }
    safeSetItem('shop_admin_view', 'false');
    safeSetItem('hanachibi_admin_view', 'false');
    safeSetItem('shop_seller_login_view', 'true');
    if (options?.error !== undefined) {
      setSellerLoginError(options.error);
    } else if (options?.clearError) {
      setSellerLoginError("");
    }
    syncBrowserPath('/seller/login', Boolean(options?.replace));
  }, [syncBrowserPath]);

  const navigateToSellerDashboard = useCallback((replace = false) => {
    setIsSellerLoginView(false);
    setIsAdminView(true);
    safeSetItem('shop_admin_view', 'true');
    safeSetItem('hanachibi_admin_view', 'true');
    safeSetItem('shop_seller_login_view', 'false');
    safeSetItem('shop_auth_portal', 'seller');
    authPortalRef.current = 'seller';
    setAuthPortal('seller');
    syncBrowserPath('/seller/dashboard', replace);
  }, [syncBrowserPath]);

  const toggleAdminView = useCallback((val: boolean) => {
    if (val) {
      navigateToSellerDashboard();
    } else {
      navigateToCustomerHome();
    }
  }, [navigateToSellerDashboard, navigateToCustomerHome]);
  type AdminTabType = 'orders' | 'mass_ship' | 'products' | 'inventory' | 'categories' | 'settings' | 'settings_info' | 'settings_appearance' | 'stats' | 'promotions' | 'flash_sale' | 'staff' | 'staff_management' | 'staff_permissions' | 'shipping' | 'shipping_manage' | 'shipping_settings' | 'customer_mgmt' | 'customer_mgmt_accounts' | 'customer_mgmt_tiers' | 'customer_mgmt_coins' | 'customer_mgmt_fraud' | 'customer_service' | 'customer_service_reviews' | 'customer_service_cards' | 'finance_payments';
  const [adminTab, setAdminTab] = useState<AdminTabType>(() => {
    const validTabs: AdminTabType[] = ['orders', 'mass_ship', 'products', 'inventory', 'categories', 'settings', 'settings_info', 'settings_appearance', 'stats', 'promotions', 'flash_sale', 'staff', 'staff_management', 'staff_permissions', 'shipping', 'shipping_manage', 'shipping_settings', 'customer_mgmt', 'customer_mgmt_accounts', 'customer_mgmt_tiers', 'customer_mgmt_coins', 'customer_mgmt_fraud', 'customer_service', 'customer_service_reviews', 'customer_service_cards', 'finance_payments'];
    const saved = safeGetItem('shop_admin_tab') as AdminTabType | null;
    return saved && validTabs.includes(saved) ? saved : 'orders';
  });
  const [shopSettingsTab, setShopSettingsTab] = useState<'appearance' | 'store_info'>('appearance');

  // Shopee Seller Center Navigation & Sidebar states
  const [sellerOpenSections, setSellerOpenSections] = useState<{ [key: string]: boolean }>({
    shipping: true,
    orders: true,
    products: true,
    marketing: true,
    crm_mgmt: true,
    crm_care: true,
    finance: true,
    staff: true,
    shop: true,
  });
  const [mobileSellerSidebarOpen, setMobileSellerSidebarOpen] = useState(false);
  const [sellerAdminMenuOpen, setSellerAdminMenuOpen] = useState(false);
  const toggleSellerSection = (sectionKey: string) => {
    setSellerOpenSections(prev => ({ ...prev, [sectionKey]: !prev[sectionKey] }));
  };

  // Kênh bán hàng & Quản trị States
  const [isSellerLoginView, setIsSellerLoginView] = useState(() => {
    if (typeof window === 'undefined') return false;
    const routeMode = getRouteModeFromPath(window.location.pathname);
    if (routeMode === 'seller_login') return true;
    if (routeMode === 'seller_dashboard') return false;
    return safeGetItem('shop_seller_login_view') === 'true' && safeGetItem('shop_admin_view') !== 'true';
  });
  const [sellerEmail, setSellerEmail] = useState("");
  const [sellerPassword, setSellerPassword] = useState("");
  const [showSellerPassword, setShowSellerPassword] = useState(false);
  const [isSellerLoggingIn, setIsSellerLoggingIn] = useState(false);
  const [sellerLoginError, setSellerLoginError] = useState("");
  const [showSellerForgot, setShowSellerForgot] = useState(false);
  const [sellerForgotEmail, setSellerForgotEmail] = useState("");
  const [sellerForgotSuccess, setSellerForgotSuccess] = useState(false);
  const [isSellerForgotLoading, setIsSellerForgotLoading] = useState(false);
  const [sellerForgotError, setSellerForgotError] = useState("");
  const [sellerForgotFlow, setSellerForgotFlow] = useState<SellerForgotFlowState>({ stage: 'input' });
  const [staffPasswordResetRequests, setStaffPasswordResetRequests] = useState<StaffPasswordResetRequest[]>([]);
  const syncedStaffLookupHashesRef = useRef<Record<string, string>>({});

  // Auth portal origin state & refs to strictly separate Customer vs Seller sessions
  type AuthPortalMode = 'customer' | 'seller';
  const [authPortal, setAuthPortal] = useState<AuthPortalMode>(() => {
    if (typeof window !== 'undefined') {
      const mode = getRouteModeFromPath(window.location.pathname);
      if (mode === 'seller_dashboard' || mode === 'seller_login') return 'seller';
      const saved = safeGetItem('shop_auth_portal');
      if (saved === 'seller' || saved === 'customer') return saved;
    }
    return 'customer';
  });
  const authPortalRef = useRef<AuthPortalMode>(authPortal);
  const updateAuthPortal = useCallback((portal: AuthPortalMode) => {
    authPortalRef.current = portal;
    setAuthPortal(portal);
    safeSetItem('shop_auth_portal', portal);
  }, []);

  const sellerAuthInProgressRef = useRef(false);
  const customerAuthInProgressRef = useRef(false);

  // User & Auth State (declared first to avoid Temporal Dead Zone ReferenceError)
  const [user, setUser] = useState<any>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const routeMode = getRouteModeFromPath(window.location.pathname);
      const storedPortal = safeGetItem('shop_auth_portal');
      const isSellerDashboardReload =
        routeMode === 'seller_dashboard' ||
        (routeMode !== 'seller_login' && storedPortal === 'seller' && safeGetItem('shop_admin_view') === 'true');
      if (isSellerDashboardReload) {
        const storedSeller = safeGetItem(SELLER_SESSION_KEY) || safeGetItem('shop_user_session');
        if (storedSeller) {
          const parsed = JSON.parse(storedSeller);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && parsed.uid && parsed.portalMode === 'seller') {
            return {
              ...sanitizeSessionUserForStorage(parsed),
              portalMode: 'seller' as const
            };
          }
        }
      }
    } catch {
      /* ignore */
    }
    return null;
  });
  const [isAuthReady, setIsAuthReady] = useState(false);

  // Danh sách các quyền hạn chi tiết cho Nhân viên (Permission Checklist)
  const STAFF_PERMISSIONS_LIST = [
    {
      id: 'orders_view',
      name: 'Xem đơn hàng',
      desc: 'Xem danh sách và chi tiết các đơn hàng của khách',
      category: 'Đơn hàng'
    },
    {
      id: 'orders_update',
      name: 'Cập nhật & Xử lý đơn hàng',
      desc: 'Xác nhận đơn, chuyển trạng thái (Đang giao, Đã giao, Hủy) và In phiếu giao hàng',
      category: 'Đơn hàng'
    },
    {
      id: 'products_view',
      name: 'Xem sản phẩm & Tồn kho',
      desc: 'Xem danh mục sản phẩm, biến thể và số lượng tồn',
      category: 'Sản phẩm'
    },
    {
      id: 'products_manage',
      name: 'Thêm & Chỉnh sửa sản phẩm',
      desc: 'Tạo sản phẩm mới, cập nhật giá bán, thông số kỹ thuật, hình ảnh và phân loại hàng',
      category: 'Sản phẩm'
    },
    {
      id: 'categories_manage',
      name: 'Quản lý danh mục & Ngành hàng',
      desc: 'Thêm, sửa, xóa các nhóm danh mục phân loại sản phẩm',
      category: 'Sản phẩm'
    },
    {
      id: 'promotions_manage',
      name: 'Voucher & Flash Sale',
      desc: 'Tạo mã giảm giá, chương trình Flash Sale và ưu đãi cửa hàng',
      category: 'Marketing'
    },
    {
      id: 'customers_view',
      name: 'Xem khách hàng & Đánh giá',
      desc: 'Xem danh sách khách hàng, xem và phản hồi các đánh giá sản phẩm',
      category: 'Khách hàng'
    },
    {
      id: 'finance_view',
      name: 'Doanh thu & Báo cáo tài chính',
      desc: 'Xem biểu đồ thống kê, doanh thu, lợi nhuận và đơn hàng thành công',
      category: 'Tài chính'
    },
    {
      id: 'shipping_manage',
      name: 'Cài đặt & Vận chuyển',
      desc: 'Cấu hình đơn vị vận chuyển và phương thức giao hàng',
      category: 'Vận chuyển'
    }
  ];
  const ALL_STAFF_PERMISSION_IDS = STAFF_PERMISSIONS_LIST.map(p => p.id);
  const DEFAULT_STAFF_PERMISSION_IDS = [
    'orders_view',
    'orders_update',
    'products_view',
    'products_manage',
    'categories_manage',
    'promotions_manage'
  ];

  // Quản lý Nhân viên & Phân quyền trong Cài đặt
  const [staffList, setStaffList] = useState<any[]>([]);
  const [customerUsers, setCustomerUsers] = useState<any[]>([]);
  const [customerUsersLoaded, setCustomerUsersLoaded] = useState(false);
  const [revokedCustomerAccounts, setRevokedCustomerAccounts] = useState<any[]>([]);
  const [staffActivityLogs, setStaffActivityLogs] = useState<any[]>([]);
  const [staffRoleGroups, setStaffRoleGroups] = useState<any[]>(() =>
    safeGetJsonArray<any>('shop_custom_role_groups_v4', [], isPlainObject)
  );
  const [newStaffEmail, setNewStaffEmail] = useState("");
  const [newStaffPassword, setNewStaffPassword] = useState("");
  const [showNewStaffPassword, setShowNewStaffPassword] = useState(false);
  const [newStaffName, setNewStaffName] = useState("");
  const [selectedStaffRoleTab, setSelectedStaffRoleTab] = useState<'Nhân viên' | null>('Nhân viên');
  const [newStaffPermissions, setNewStaffPermissions] = useState<string[]>(DEFAULT_STAFF_PERMISSION_IDS);
  const [isUpdatingStaffRole, setIsUpdatingStaffRole] = useState(false);

  // OTP Activation Modal States
  const [otpModalData, setOtpModalData] = useState<{
    isOpen: boolean;
    staffId: string;
    email: string;
    name: string;
    role: string;
    initialPassword?: string;
    otpCode: string;
    otpExpiresAt: number;
    permissions: string[];
  } | null>(null);
  const [otpInput, setOtpInput] = useState("");
  const [otpError, setOtpError] = useState("");
  const [otpCountdown, setOtpCountdown] = useState(300); // 5 phút (300 giây)
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [isResendingOtp, setIsResendingOtp] = useState(false);

  // Modal xác nhận thay đổi / thu hồi quyền (Confirm Modal)
  const [confirmModalData, setConfirmModalData] = useState<{
    isOpen: boolean;
    type: 'update_permissions' | 'revoke_access' | 'change_role';
    staff: any;
    targetRole?: string;
    newPermissions?: string[];
    title: string;
    message: string;
    confirmButtonText?: string;
  } | null>(null);

  // Modal chỉnh sửa quyền cho nhân viên hiện có
  const [editingStaff, setEditingStaff] = useState<any | null>(null);
  const [editingPermissions, setEditingPermissions] = useState<string[]>([]);

  // Đếm ngược 5 phút cho OTP Modal
  useEffect(() => {
    if (!otpModalData) return;
    const interval = setInterval(() => {
      setOtpCountdown(prev => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [otpModalData]);

  // Quản trị viên gốc duy nhất của hệ thống
  const ROOT_ADMIN_EMAIL = "dinhthinguyetnga.11a6hd@gmail.com";

  // Xác định Quản trị viên gốc (Chỉ duy nhất 1 Admin của hệ thống; luôn false nếu phiên đang ở cổng Khách hàng)
  const isRootAdmin = useCallback((u: any) => {
    if (!u) return false;
    if (u.portalMode === 'customer') return false;
    const userEmail = (u.email || "").toLowerCase().trim();
    if (userEmail === "lequan1995.ub@gmail.com") return false;
    return userEmail === ROOT_ADMIN_EMAIL;
  }, [ROOT_ADMIN_EMAIL]);

  // Xác định quyền Admin (Quản trị viên) - tách biệt nghiêm ngặt giữa cổng Khách hàng và cổng Người bán
  const isShopAdmin = useCallback((u: any) => {
    if (!u) return false;
    if (u.portalMode === 'customer') return false;
    if (u === user && authPortal !== 'seller') return false;
    if (isRootAdmin(u)) return true;
    const userEmail = (u.email || "").toLowerCase().trim();
    if (userEmail === "lequan1995.ub@gmail.com") return false;
    if (userEmail === ROOT_ADMIN_EMAIL) return true;
    const roleLower = (u.role || "").toLowerCase().trim();
    const isAdminRole = roleLower === 'admin' || roleLower === 'superadmin' || roleLower === 'quản trị viên' || u.isRootAdmin === true;
    const status = (u.status || 'active').toLowerCase().trim();
    const isLocked = u.isLocked === true || status === 'locked';
    return isAdminRole && !isLocked;
  }, [isRootAdmin, ROOT_ADMIN_EMAIL, authPortal, user]);

  const isUserRoleGroupLocked = useCallback((u: any) => {
    if (!u || isShopAdmin(u)) return false;
    if (u.staffRole || u.roleGroupId) {
      const groups = staffRoleGroups.length > 0
        ? staffRoleGroups
        : safeGetJsonArray<any>('shop_custom_role_groups_v4', [], isPlainObject);
      const matched = groups.find((g: any) => (u.roleGroupId && g.id === u.roleGroupId) || (u.staffRole && g.name === u.staffRole));
      if (matched?.isLocked) return true;
    }
    return false;
  }, [isShopAdmin, staffRoleGroups]);

  const isShopStaff = useCallback((u: any) => {
    if (!u) return false;
    if (u.portalMode === 'customer') return false;
    if (u === user && authPortal !== 'seller') return false;
    const userEmail = (u.email || "").toLowerCase().trim();
    // Nana (lequan1995.ub@gmail.com) chỉ là khách hàng thôi
    if (userEmail === "lequan1995.ub@gmail.com") return false;
    if (isShopAdmin(u)) return false;
    const roleLower = (u.role || "").toLowerCase().trim();
    const isStaffRole = roleLower === 'employee' || roleLower === 'staff' || roleLower === 'nhân viên' || Boolean(u.staffRole);
    const status = (u.status || 'active').toLowerCase().trim();
    const isPending = status === 'pending' || status === 'chờ xác thực' || u.isPendingVerification === true;
    const isLocked = u.isLocked === true || status === 'locked' || isUserRoleGroupLocked(u);
    return isStaffRole && (status === 'active' || status === 'kích hoạt') && !isPending && !isLocked;
  }, [isShopAdmin, isUserRoleGroupLocked, authPortal, user]);

  const isShopManager = useCallback((u: any) => {
    return isShopAdmin(u) || isShopStaff(u);
  }, [isShopAdmin, isShopStaff]);

  // Đồng bộ URL với trạng thái Kênh bán hàng khi tải lại trang (đặc biệt trong iframe)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mode = getRouteModeFromPath(window.location.pathname);
    if (isAdminView && mode !== 'seller_dashboard') {
      syncBrowserPath('/seller/dashboard', true);
    } else if (!isAdminView && isSellerLoginView && mode !== 'seller_login') {
      syncBrowserPath('/seller/login', true);
    }
  }, [isAdminView, isSellerLoginView, syncBrowserPath]);

  // Đồng bộ Browser History (popstate) cho các route: /, /seller/login, /seller/dashboard
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePopState = () => {
      const mode = getRouteModeFromPath(window.location.pathname);
      if (mode === 'seller_login') {
        setIsAdminView(false);
        setIsSellerLoginView(true);
        safeSetItem('shop_admin_view', 'false');
        safeSetItem('hanachibi_admin_view', 'false');
        safeSetItem('shop_seller_login_view', 'true');
      } else if (mode === 'seller_dashboard') {
        if (isShopManager(user)) {
          setIsSellerLoginView(false);
          setIsAdminView(true);
          safeSetItem('shop_admin_view', 'true');
          safeSetItem('hanachibi_admin_view', 'true');
          safeSetItem('shop_seller_login_view', 'false');
        } else {
          navigateToSellerLogin({
            replace: true,
            error: user && user.portalMode !== 'customer'
              ? "Tài khoản của bạn chưa được cấp quyền truy cập Kênh Người Bán"
              : ""
          });
        }
      } else {
        setIsAdminView(false);
        setIsSellerLoginView(false);
        safeSetItem('shop_admin_view', 'false');
        safeSetItem('hanachibi_admin_view', 'false');
        safeSetItem('shop_seller_login_view', 'false');
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [user, isShopManager, navigateToSellerLogin]);

  // Router Guard: Bảo vệ trang Dashboard (/seller/dashboard, /seller, /admin) khỏi khách hàng hoặc chưa đăng nhập
  useEffect(() => {
    if (!isAuthReady || sellerAuthInProgressRef.current) return;
    if (isAdminView && !isShopManager(user)) {
      navigateToSellerLogin({
        replace: true,
        error: user && user.portalMode !== 'customer'
          ? "Tài khoản của bạn chưa được cấp quyền truy cập Kênh Người Bán"
          : ""
      });
    } else if (isSellerLoginView && !showSellerForgot && isShopManager(user) && user?.portalMode === 'seller' && !isSellerLoggingIn) {
      const sp = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
      if (sp?.get('staffResetId') && sp?.get('token')) return;
      navigateToSellerDashboard(true);
    }
  }, [isAuthReady, isAdminView, isSellerLoginView, showSellerForgot, isSellerLoggingIn, user, isShopManager, navigateToSellerLogin, navigateToSellerDashboard]);

  const resolveStaffOverrides = useCallback((u: any) => {
    if (!u) return null;
    const groups = staffRoleGroups.length > 0
      ? staffRoleGroups
      : safeGetJsonArray<any>('shop_custom_role_groups_v4', [], isPlainObject);
    const matchedGroup = groups.find((g: any) =>
      (u.roleGroupId && g.id === u.roleGroupId) ||
      ((u.staffRole || u.roleGroupName) && g.name === (u.staffRole || u.roleGroupName))
    );
    if (matchedGroup && isPlainObject(matchedGroup.permissions)) {
      return matchedGroup.permissions;
    }
    if (u.permissionsOverrides && typeof u.permissionsOverrides === 'object' && Object.keys(u.permissionsOverrides).length > 0) {
      return u.permissionsOverrides;
    }
    return null;
  }, [staffRoleGroups]);

  const isPrivilegedUserRecord = useCallback((rec: any) => {
    if (!rec) return false;
    const r = String(rec.role || "").toLowerCase().trim();
    const em = String(rec.email || "").toLowerCase().trim();
    return (
      r === 'admin' ||
      r === 'superadmin' ||
      r === 'quản trị viên' ||
      r === 'nhân viên' ||
      r === 'staff' ||
      r === 'employee' ||
      rec.isRootAdmin === true ||
      Boolean(rec.staffRole) ||
      em.endsWith('@staff.shopsinhvien.vn')
    );
  }, []);

  const isCustomerPhoneEmail = useCallback((emailStr?: string) => {
    const e = String(emailStr || "").toLowerCase().trim();
    return e.endsWith("@phone.hanachibi.vn") || e.endsWith("@phone.shopsinhvien.vn");
  }, []);

  const getCurrentStaffActor = useCallback(() => {
    const actorUid = String(user?.uid || auth.currentUser?.uid || '');
    const actorName = String(user?.name || user?.email || auth.currentUser?.displayName || 'Quản trị viên').trim();
    const actorEmail = String(user?.email || auth.currentUser?.email || '').trim();
    const actorRole = isShopAdmin(user) ? 'Quản trị viên' : String(user?.staffRole || 'Nhân viên');
    return { actorUid, actorName, actorEmail, actorRole };
  }, [user, isShopAdmin]);

  const recordStaffAction = useCallback((action: string, details: string, orderId?: string | number) => {
    const actor = getCurrentStaffActor();
    addDoc(collection(db, "activity_logs"), {
      userId: actor.actorUid || 'admin',
      userEmail: actor.actorEmail,
      actorName: actor.actorName,
      actorRole: actor.actorRole,
      orderId: orderId ? String(orderId) : '',
      action,
      details,
      timestamp: new Date().toISOString()
    }).catch(() => {});
  }, [getCurrentStaffActor]);

  const checkOverridesAction = useCallback((
    overrides: any,
    targetId: string,
    action: 'view' | 'create' | 'edit' | 'delete'
  ): boolean => {
    if (!overrides || typeof overrides !== 'object') return false;
    const hasOwn = (k: string) => Object.prototype.hasOwnProperty.call(overrides, k);
    const hasAny = (p: any) => Boolean(p && (p.view || p.create || p.edit || p.delete));

    if (targetId === 'staff' || targetId.startsWith('staff_')) {
      return action === 'view' ? hasAny(overrides.staff) : Boolean(overrides.staff?.[action]);
    }

    const parentId = SUBMODULE_TO_PARENT[targetId];
    if (parentId) {
      const groupChildren = ROLE_SUBMODULE_GROUPS[parentId] || [];
      const hasHierarchicalChildren =
        parentId === 'products'
          ? hasOwn('products_list') || hasOwn('categories')
          : parentId === 'customer_mgmt' || parentId === 'customer_service'
          ? hasOwn(parentId) || groupChildren.some(hasOwn)
          : groupChildren.some(hasOwn);

      if (hasHierarchicalChildren) {
        if (hasOwn(parentId) && overrides[parentId]?.view === false) {
          return false;
        }
        return action === 'view' ? hasAny(overrides[targetId]) : Boolean(overrides[targetId]?.[action]);
      }

      // Tương thích ngược cho nhóm quyền cũ chưa tách mục con
      if (targetId === 'inventory') {
        return action === 'view' ? hasAny(overrides.inventory) : Boolean(overrides.inventory?.[action]);
      }
      if (parentId === 'products') {
        return action === 'view' ? hasAny(overrides.products) : Boolean(overrides.products?.[action]);
      }
      if (parentId === 'customer_mgmt' || parentId === 'customer_service') {
        const legacyCrm = overrides.crm || overrides.customers;
        return action === 'view' ? hasAny(legacyCrm) : Boolean(legacyCrm?.[action]);
      }
      if (parentId === 'finance') {
        const legacyFin = overrides.finance || overrides.reports;
        return action === 'view' ? hasAny(legacyFin) : Boolean(legacyFin?.[action]);
      }
      const legacyParent = overrides[parentId];
      return action === 'view' ? hasAny(legacyParent) : Boolean(legacyParent?.[action]);
    }

    if (targetId === 'crm') {
      return checkOverridesAction(overrides, 'customer_mgmt', action) || checkOverridesAction(overrides, 'customer_service', action);
    }

    if (ROLE_SUBMODULE_GROUPS[targetId]) {
      return ROLE_SUBMODULE_GROUPS[targetId].some(childId => checkOverridesAction(overrides, childId, action));
    }

    return action === 'view' ? hasAny(overrides[targetId]) : Boolean(overrides[targetId]?.[action]);
  }, []);

  const hasModuleAction = useCallback((moduleId: string, action: 'view' | 'create' | 'edit' | 'delete') => {
    if (isShopAdmin(user)) return true;
    if (!isShopStaff(user)) return false;
    const overrides = resolveStaffOverrides(user);
    return checkOverridesAction(overrides, moduleId, action);
  }, [user, isShopAdmin, isShopStaff, resolveStaffOverrides, checkOverridesAction]);

  // Kiểm tra quyền hạn cụ thể của nhân viên hiện tại (hỗ trợ cả phân hệ cha & từng mục con)
  const hasPermission = useCallback((permId: string) => {
    if (isShopAdmin(user)) return true;
    if (!isShopStaff(user)) return false;

    const overrides = resolveStaffOverrides(user);
    if (overrides && typeof overrides === 'object') {
      if (permId === 'orders_update') {
        return (
          checkOverridesAction(overrides, 'orders_all', 'edit') ||
          checkOverridesAction(overrides, 'orders_all', 'create') ||
          checkOverridesAction(overrides, 'orders_all', 'delete') ||
          checkOverridesAction(overrides, 'mass_ship', 'edit') ||
          checkOverridesAction(overrides, 'orders_returns', 'edit')
        );
      }
      if (permId === 'orders_view') return checkOverridesAction(overrides, 'orders', 'view');
      if (permId === 'products_view' || permId === 'products_manage') {
        return checkOverridesAction(overrides, 'products_list', 'view') || checkOverridesAction(overrides, 'categories', 'view');
      }
      if (permId === 'categories_manage') return checkOverridesAction(overrides, 'categories', 'view');
      if (permId === 'inventory_manage') return checkOverridesAction(overrides, 'inventory', 'view');
      if (permId === 'promotions_manage') return checkOverridesAction(overrides, 'marketing', 'view');
      if (permId === 'customers_view') return checkOverridesAction(overrides, 'crm', 'view');
      if (permId === 'finance_view') return checkOverridesAction(overrides, 'finance', 'view');
      if (permId === 'settings') return checkOverridesAction(overrides, 'shop', 'view');
      return checkOverridesAction(overrides, permId, 'view');
    }

    // Nếu không có permissionsOverrides (tài khoản cũ), đối chiếu mảng permissions
    if (Array.isArray(user.permissions)) {
      if (user.permissions.includes(permId)) return true;
      if ((permId === 'orders_all' || permId === 'mass_ship' || permId === 'orders_returns' || permId.startsWith('orders_')) && (user.permissions.includes('orders_manage') || user.permissions.includes('orders_view'))) return true;
      if ((permId === 'shipping_manage' || permId === 'shipping_settings') && user.permissions.includes('shipping_manage')) return true;
      if ((permId === 'products_list' || permId.startsWith('products_')) && (user.permissions.includes('products_manage') || user.permissions.includes('products_view'))) return true;
      if ((permId === 'inventory' || permId === 'inventory_manage') && (user.permissions.includes('inventory_manage') || user.permissions.includes('products_view'))) return true;
      if ((permId === 'categories' || permId === 'categories_manage') && (user.permissions.includes('categories_manage') || user.permissions.includes('products_manage'))) return true;
      if ((permId === 'promotions' || permId === 'flash_sale') && user.permissions.includes('promotions_manage')) return true;
      if ((permId.startsWith('customer_mgmt') || permId.startsWith('customer_service') || permId === 'customers_view') && (user.permissions.includes('customers_manage') || user.permissions.includes('customers_view'))) return true;
      if ((permId === 'stats' || permId === 'finance_payments' || permId === 'finance_view') && (user.permissions.includes('finance_manage') || user.permissions.includes('finance_view'))) return true;
      return false;
    }
    return false;
  }, [user, isShopAdmin, isShopStaff, resolveStaffOverrides, checkOverridesAction]);

  // Kiểm tra quyền hạn truy cập tab quản trị & mục con hiện tại
  const isTabPermitted = useCallback((tab: string) => {
    if (isShopAdmin(user)) return true;
    if (tab === 'orders') {
      return adminReturnTab === 'returns'
        ? hasPermission('orders_returns')
        : hasPermission('orders_all') || hasPermission('orders_returns');
    }
    if (tab === 'mass_ship') return hasPermission('mass_ship');
    if (tab === 'shipping' || tab === 'shipping_manage') return hasPermission('shipping_manage');
    if (tab === 'shipping_settings') return hasPermission('shipping_settings');
    if (tab === 'products') return hasPermission('products_list');
    if (tab === 'inventory') return hasPermission('inventory');
    if (tab === 'categories') return hasPermission('categories');
    if (tab === 'promotions') return hasPermission('promotions');
    if (tab === 'flash_sale') return hasPermission('flash_sale');
    if (tab === 'customer_mgmt_accounts') return hasPermission('customer_mgmt_accounts');
    if (tab === 'customer_mgmt' || tab === 'customer_mgmt_tiers') return hasPermission('customer_mgmt_tiers');
    if (tab === 'customer_mgmt_coins') return hasPermission('customer_mgmt_coins');
    if (tab === 'customer_mgmt_fraud') return hasPermission('customer_mgmt_fraud');
    if (tab === 'customer_service' || tab === 'customer_service_reviews') return hasPermission('customer_service_reviews');
    if (tab === 'customer_service_cards') return hasPermission('customer_service_cards');
    if (tab === 'stats') return hasPermission('stats');
    if (tab === 'finance_payments') return hasPermission('finance_payments');
    if (tab === 'staff' || tab === 'staff_management' || tab === 'staff_permissions') return isShopAdmin(user) || hasPermission('staff');
    if (tab === 'settings_info') return isShopAdmin(user) || hasPermission('settings_info');
    if (tab === 'settings_appearance') return isShopAdmin(user) || hasPermission('settings_appearance');
    if (tab === 'settings') return isShopAdmin(user) || hasPermission('settings_info') || hasPermission('settings_appearance');
    return false;
  }, [user, isShopAdmin, hasPermission, adminReturnTab]);

  const getFirstPermittedAdminTab = useCallback((u: any): AdminTabType => {
    if (!u || isShopAdmin(u)) return 'orders';
    const ov = resolveStaffOverrides(u) || {};
    if (checkOverridesAction(ov, 'shipping_manage', 'view')) return 'shipping_manage';
    if (checkOverridesAction(ov, 'shipping_settings', 'view')) return 'shipping_settings';
    if (checkOverridesAction(ov, 'orders_all', 'view')) return 'orders';
    if (checkOverridesAction(ov, 'mass_ship', 'view')) return 'mass_ship';
    if (checkOverridesAction(ov, 'orders_returns', 'view')) return 'orders';
    if (checkOverridesAction(ov, 'products_list', 'view')) return 'products';
    if (checkOverridesAction(ov, 'inventory', 'view')) return 'inventory';
    if (checkOverridesAction(ov, 'categories', 'view')) return 'categories';
    if (checkOverridesAction(ov, 'promotions', 'view')) return 'promotions';
    if (checkOverridesAction(ov, 'flash_sale', 'view')) return 'flash_sale';
    if (checkOverridesAction(ov, 'customer_mgmt_accounts', 'view')) return 'customer_mgmt_accounts';
    if (checkOverridesAction(ov, 'customer_mgmt_tiers', 'view')) return 'customer_mgmt_tiers';
    if (checkOverridesAction(ov, 'customer_mgmt_coins', 'view')) return 'customer_mgmt_coins';
    if (checkOverridesAction(ov, 'customer_mgmt_fraud', 'view')) return 'customer_mgmt_fraud';
    if (checkOverridesAction(ov, 'customer_service_reviews', 'view')) return 'customer_service_reviews';
    if (checkOverridesAction(ov, 'customer_service_cards', 'view')) return 'customer_service_cards';
    if (checkOverridesAction(ov, 'stats', 'view')) return 'stats';
    if (checkOverridesAction(ov, 'finance_payments', 'view')) return 'finance_payments';
    if (checkOverridesAction(ov, 'staff', 'view')) return 'staff';
    if (checkOverridesAction(ov, 'settings_info', 'view')) return 'settings_info';
    if (checkOverridesAction(ov, 'settings_appearance', 'view')) return 'settings_appearance';
    return 'orders';
  }, [isShopAdmin, resolveStaffOverrides, checkOverridesAction]);

  useEffect(() => {
    safeSetItem('shop_admin_tab', adminTab);
  }, [adminTab]);

  useEffect(() => {
    if (!isAuthReady || !isAdminView || !isShopStaff(user)) return;
    if (adminTab === 'orders') {
      if (adminReturnTab === 'orders' && !hasPermission('orders_all') && hasPermission('orders_returns')) {
        setAdminReturnTab('returns');
        return;
      }
      if (adminReturnTab === 'returns' && !hasPermission('orders_returns') && hasPermission('orders_all')) {
        setAdminReturnTab('orders');
        return;
      }
    }
    if (!isTabPermitted(adminTab)) {
      const targetTab = getFirstPermittedAdminTab(user);
      if (targetTab !== adminTab && isTabPermitted(targetTab)) {
        setAdminTab(targetTab);
      }
    }
  }, [isAuthReady, isAdminView, user, adminTab, adminReturnTab, isShopStaff, isTabPermitted, getFirstPermittedAdminTab, hasPermission]);
  const [showMyOrders, setShowMyOrders] = useState(false);
  const [myOrdersTab, setMyOrdersTab] = useState("Tất cả");
  const [showOutOfStockModal, setShowOutOfStockModal] = useState<{orderId: string, productId: string} | null>(null);
  const [affectedOrders, setAffectedOrders] = useState<any[]>([]);
  const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(null);
  const [editingCategory, setEditingCategory] = useState<any | null>(null);
  const [orderedCategoriesDraft, setOrderedCategoriesDraft] = useState<any[]>([]);
  const [isCategoryOrderDirty, setIsCategoryOrderDirty] = useState(false);
  const [isSavingCategoryOrder, setIsSavingCategoryOrder] = useState(false);
  const [draggingCategoryId, setDraggingCategoryId] = useState<string | null>(null);
  const categoryRowRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const orderedCategoriesDraftRef = useRef<any[]>([]);
  orderedCategoriesDraftRef.current = orderedCategoriesDraft;

  const checkCategoryOrderChanged = useCallback((nextList: any[], liveList: any[]) => {
    if (nextList.length !== liveList.length) return true;
    return nextList.some((item, idx) => String(item.id) !== String(liveList[idx]?.id));
  }, []);

  useEffect(() => {
    if (!isCategoryOrderDirty) {
      setOrderedCategoriesDraft(categories);
      return;
    }
    setOrderedCategoriesDraft(prev => {
      const liveMap = new Map(categories.map(c => [String(c.id), c]));
      const kept = prev
        .filter(c => liveMap.has(String(c.id)))
        .map(c => liveMap.get(String(c.id))!);
      const keptIds = new Set(kept.map(c => String(c.id)));
      const added = categories.filter(c => !keptIds.has(String(c.id)));
      return [...kept, ...added];
    });
  }, [categories, isCategoryOrderDirty]);
  const [orderStatus, setOrderStatus] = useState<'idle' | 'submitting' | 'success'>('idle');
  const [isSettingsLoaded, setIsSettingsLoaded] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [customAlert, setCustomAlert] = useState<{message: string, type: 'success' | 'error' | 'info' | 'warning'} | null>(null);
  const [customConfirm, setCustomConfirm] = useState<{
    message: string;
    onConfirm: () => void;
    note?: string;
    confirmLabel?: string;
    confirmTone?: 'danger' | 'primary';
  } | null>(null);
  const [directBuyItem, setDirectBuyItem] = useState<{product: Product, quantity: number, selectedOptions?: Record<string, string>} | null>(null);
  const [previewImageModal, setPreviewImageModal] = useState<string | null>(null);
  const [viewingReviewOrder, setViewingReviewOrder] = useState<any | null>(null);

  const handleReorder = (order: any) => {
    if (!order || !Array.isArray(order.items) || order.items.length === 0) return;
    const preparedItems: { product: Product; quantity: number; selectedOptions: Record<string, string>; itemId: string }[] = [];
    order.items.forEach((item: any) => {
      if (!item?.product || item.product.id === undefined) return;
      const liveProd = liveProducts.find(p => String(p.id) === String(item.product.id));
      const normalizedOptions = item.selectedOptions && typeof item.selectedOptions === 'object' ? item.selectedOptions : {};
      const matchedLiveVar = liveProd ? getSelectedProductVariant(liveProd, normalizedOptions) : null;
      const normalizedProduct: Product = liveProd
        ? {
            ...liveProd,
            price: matchedLiveVar?.price ?? liveProd.price,
            image: matchedLiveVar?.image || liveProd.image
          }
        : item.product;
      const qtyToAdd = Math.max(1, Number(item.quantity) || 1);
      const itemId = getCartItemIdHelper({ product: normalizedProduct, selectedOptions: normalizedOptions });
      preparedItems.push({
        product: normalizedProduct,
        quantity: qtyToAdd,
        selectedOptions: normalizedOptions,
        itemId
      });
    });
    if (preparedItems.length === 0) return;

    const reorderedIds = preparedItems.map(p => p.itemId);
    setCart(prev => {
      const nextCart = sanitizeCartItems(prev);
      preparedItems.forEach(({ product, quantity, selectedOptions, itemId }) => {
        const existingIdx = nextCart.findIndex(ci => getCartItemIdHelper(ci) === itemId);
        if (existingIdx >= 0) {
          nextCart[existingIdx] = {
            ...nextCart[existingIdx],
            product,
            quantity: nextCart[existingIdx].quantity + quantity
          };
        } else {
          nextCart.push({
            product,
            quantity,
            selectedOptions
          });
        }
      });
      return nextCart;
    });
    setSelectedCartItems(prev => {
      const nextSet = new Set(prev);
      reorderedIds.forEach(id => nextSet.add(id));
      return Array.from(nextSet);
    });
    showAlert("Đã thêm sản phẩm vào giỏ hàng và chọn sẵn cho bạn! 🌸", "success");
    setShowMyOrders(false);
    setOrderDetail(null);
    setShowCart(true);
  };

  const showAlert = useCallback((message: string, type: 'success' | 'error' | 'info' | 'warning' = 'info') => {
    setCustomAlert({ message, type });
  }, []);

  const showConfirm = useCallback((
    message: string,
    onConfirm: () => void,
    options?: { note?: string; confirmLabel?: string; confirmTone?: 'danger' | 'primary' }
  ) => {
    setCustomConfirm({ message, onConfirm, ...options });
  }, []);
  const [settings, setSettings] = useState<{
    logo: string;
    loginBanner: string;
    loginBannerText: string;
    mascotImage: string;
    mascotText: string;
    bankCode?: string;
    bankName?: string;
    bankAccountNumber?: string;
    bankAccountHolder?: string;
    qrCode: string;
    qrMode?: 'auto_vietqr' | 'custom_qr';
    facebookUrl: string;
    instagramUrl: string;
    messengerUrl: string;
    storeAddress: string;
    storePhone: string;
    storeEmail: string;
    storeHours: string;
    shippingPolicy: string;
    returnPolicy: string;
    giftGuide: string;
    phone?: string;
    shoppingGuide?: string;
    shopPhone?: string;
    shopEmail?: string;
    shopAddress?: string;
    shopHours?: string;
  }>({
    logo: "/logo.png",
    loginBanner: "https://images.unsplash.com/photo-1513542789411-b6a5d4f31634?auto=format&fit=crop&w=1920&q=80",
    loginBannerText: "Cùng Shop Sinh Viên viết nên ước mơ",
    mascotImage: "https://i.postimg.cc/j5ZxMGq8/3.jpg",
    mascotText: "Pink panther đang đợi bạn đây nhé",
    bankCode: "",
    bankName: "",
    bankAccountNumber: "",
    bankAccountHolder: "",
    qrCode: "",
    qrMode: "auto_vietqr",
    facebookUrl: "https://facebook.com",
    instagramUrl: "https://instagram.com",
    messengerUrl: "https://m.me",
    storeAddress: "Trường Đại học Hải Phòng, quận Kiến An",
    storePhone: "039 6265 421",
    storeEmail: "hotro@shopsinhvien.vn",
    storeHours: "08:00 - 22:00 (Thứ 2 - Chủ Nhật)",
    shippingPolicy: "",
    returnPolicy: "",
    giftGuide: ""
  });
  const [showSearchTrends, setShowSearchTrends] = useState(false);
  const [showMobileSearch, setShowMobileSearch] = useState(false);
  const trendingKeywords = ["Bút gel", "Sổ tay", "Sticker", "Washi tape", "Hộp bút"];

  // Shipping Configuration State (synced with admin settings and customer checkout)
  const [shippingConfig, setShippingConfig] = useState<ShippingConfig>(() => {
    try {
      const s = safeGetItem('shop_shipping_config');
      if (s) {
        const parsed = JSON.parse(s);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          return mergeShippingConfig(parsed);
        }
      }
      return mergeShippingConfig(DEFAULT_SHIPPING_CONFIG);
    } catch {
      return mergeShippingConfig(DEFAULT_SHIPPING_CONFIG);
    }
  });

  const handleSaveShippingConfig = async (newConfig: ShippingConfig, options?: { fromMassShip?: boolean }) => {
    const canSaveSettings = hasModuleAction('shipping_settings', 'edit') || hasModuleAction('shipping_settings', 'create');
    const canSaveFromMassShip = Boolean(options?.fromMassShip) && hasModuleAction('mass_ship', 'edit');
    if (!canSaveSettings && !canSaveFromMassShip) {
      showAlert("Bạn không có quyền chỉnh sửa cài đặt vận chuyển!", "error");
      return;
    }
    const mergedConfig = mergeShippingConfig(
      options?.fromMassShip
        ? { ...shippingConfig, pickupAddress: newConfig.pickupAddress }
        : newConfig
    );
    setShippingConfig(mergedConfig);
    safeSetItem('shop_shipping_config', JSON.stringify(mergedConfig));
    if (mergedConfig.pickupAddress) {
      safeSetItem('shop_pickup_address', JSON.stringify(mergedConfig.pickupAddress));
    }
    try {
      await setDoc(doc(db, "settings", "shipping_config"), sanitizeFirestoreData(mergedConfig), { merge: true });
    } catch (e) {
      console.warn("Sync shipping config to Firestore note:", e);
    }
    if (!options?.fromMassShip) {
      showAlert("Cài đặt vận chuyển đã được lưu và đồng bộ thành công! 🌸", "success");
    }
  };

  // Wishlist State (Danh sách yêu thích)
  const [wishlistIds, setWishlistIds] = useState<(number | string)[]>(() => {
    try {
      const s = safeGetItem('user_wishlist');
      const parsed = s ? JSON.parse(s) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [showWishlistModal, setShowWishlistModal] = useState(false);

  const handleToggleWishlist = (productId: number | string) => {
    setWishlistIds(prev => {
      const isLiked = prev.includes(productId) || prev.includes(String(productId)) || prev.includes(Number(productId));
      const next = isLiked 
        ? prev.filter(id => String(id) !== String(productId)) 
        : [...prev, productId];
      safeSetItem('user_wishlist', JSON.stringify(next));
      if (!isLiked) {
        showAlert("Đã thêm vào danh sách yêu thích 💖", "success");
      } else {
        showAlert("Đã bỏ khỏi danh sách yêu thích", "info");
      }
      return next;
    });
  };

  const [coinSettings, setCoinSettings] = useState<CoinSettings>(() =>
    normalizeCoinSettings(safeGetJsonObject('shop_coin_settings', DEFAULT_COIN_SETTINGS))
  );
  const [greetingConfig, setGreetingConfig] = useState<GreetingCardsConfig>(() =>
    normalizeGreetingCardsConfig(safeGetJsonObject('shop_greeting_cards_config', DEFAULT_GREETING_CARDS_CONFIG))
  );
  const [tierThresholds, setTierThresholds] = useState<TierThresholds>(() => {
    const saved = safeGetJsonObject<Partial<TierThresholds>>('shop_tier_thresholds', DEFAULT_TIER_THRESHOLDS);
    return {
      silverMin: Number(saved?.silverMin) || DEFAULT_TIER_THRESHOLDS.silverMin,
      goldMin: Number(saved?.goldMin) || DEFAULT_TIER_THRESHOLDS.goldMin,
      diamondMin: Number(saved?.diamondMin) || DEFAULT_TIER_THRESHOLDS.diamondMin
    };
  });
  const [dismissedGreetingKeys, setDismissedGreetingKeys] = useState<string[]>([]);
  const [sessionClosedGreetingUid, setSessionClosedGreetingUid] = useState<string | null>(null);
  const [activeOpenedLetter, setActiveOpenedLetter] = useState<PendingGreetingLetter | null>(null);

  // Greeting Cards State (Thiệp cảm ơn & Sinh nhật)
  const [customerCardsList, setCustomerCardsList] = useState<CustomerCardGreeting[]>(() => {
    try {
      const s = safeGetItem('shop_customer_cards');
      const parsed = s ? JSON.parse(s) : [];
      if (!Array.isArray(parsed)) return [];
      return parsed.filter((c: any) => !isTestCustomerName(c?.recipientName) && !isTestCustomerEmail(c?.recipientAccount));
    } catch {
      return [];
    }
  });

  const handleSendCardToCustomer = async (card: CustomerCardGreeting) => {
    if (!hasModuleAction('customer_service_cards', 'create') && !hasModuleAction('customer_service_cards', 'edit')) {
      showAlert("Bạn không có quyền gửi thiệp chăm sóc khách hàng!", "error");
      return;
    }
    setCustomerCardsList(prev => {
      const next = [card, ...prev];
      safeSetItem('shop_customer_cards', JSON.stringify(next));
      return next;
    });
    try {
      await setDoc(doc(collection(db, "customer_cards")), card);
    } catch (err) {
      console.warn("Firestore save card note:", err);
    }
    showAlert(`Đã gửi thiệp tới tài khoản ${card.recipientAccount} thành công! 💌`, "success");
  };

  const handleGrantVoucherToCustomer = async (customerAccount: string, voucherCode: string, note: string) => {
    if (!hasModuleAction('customer_mgmt_tiers', 'create') && !hasModuleAction('customer_mgmt_tiers', 'edit')) {
      showAlert("Bạn không có quyền tặng voucher cho khách hàng!", "error");
      return;
    }
    const grantRecord = {
      customerAccount,
      voucherCode,
      note,
      grantedAt: new Date().toISOString()
    };
    try {
      await setDoc(doc(collection(db, "granted_vouchers")), grantRecord);
    } catch (err) {
      console.warn("Firestore grant voucher note:", err);
    }
    showAlert(`Đã tặng mã ${voucherCode} cho khách hàng ${customerAccount}! 🎁`, "success");
  };

  const handleReplyReview = async (reviewId: string, replyText: string) => {
    if (!hasModuleAction('customer_service_reviews', 'create') && !hasModuleAction('customer_service_reviews', 'edit')) {
      showAlert("Bạn không có quyền phản hồi đánh giá khách hàng!", "error");
      return;
    }
    const replyData = {
      text: replyText,
      repliedAt: new Date().toISOString(),
      shopName: "Cute Shop Sinh Viên"
    };
    try {
      await updateDoc(doc(db, "reviews", reviewId), {
        sellerReply: replyData
      });
      setAllReviews(prev => prev.map(r => r.id === reviewId ? { ...r, sellerReply: replyData } : r));
      showAlert("Đã gửi lời cảm ơn & phản hồi đánh giá cho khách hàng thành công! 🌸", "success");
    } catch (err) {
      console.error("Error replying to review:", err);
      showAlert("Không thể lưu phản hồi lên hệ thống. Vui lòng đăng nhập lại bằng tài khoản quản trị/nhân viên hợp lệ và thử lại!", "error");
      throw err;
    }
  };

  // Product Review Eligibility check:
  // Chỉ khi khách mua & đã nhận hàng trong vòng 7 ngày và chưa đánh giá đơn đó mới được đánh giá (1 lần duy nhất)
  const canUserReviewProduct = useCallback((productId: number | string) => {
    if (!user) return { canReview: false, reason: 'not_logged_in' };

    const targetPid = String(productId);
    const userOrders = orders.filter(o =>
      (o.userId === user.uid || (user.phone && o.customer?.phone === user.phone) || (user.email && o.customer?.email === user.email))
    );

    const ordersWithProduct = userOrders.filter(o =>
      (o.items || []).some((it: any) => String(it.product?.id) === targetPid)
    );

    if (ordersWithProduct.length === 0) {
      return { canReview: false, reason: 'not_purchased' };
    }

    const hasUserReviewedOrderProduct = (orderId: string | number) => {
      return allReviews.some((r: any) =>
        !isTestReviewRecord(r) &&
        String(r.productId) === targetPid &&
        String(r.userId || '') === String(user.uid || '') &&
        (r.orderId ? String(r.orderId) === String(orderId) : true)
      );
    };

    const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
    const isWithin7Days = (ord: any) => {
      const refMs = toSafeMs(ord.receivedAt || ord.deliveredAt || ord.createdAt);
      if (!refMs) return true;
      return (Date.now() - refMs) <= SEVEN_DAYS_MS;
    };

    const confirmedOrders = ordersWithProduct.filter(o => o.status === 'Đã giao');
    if (confirmedOrders.length > 0) {
      const eligibleOrders = confirmedOrders.filter(o => !hasUserReviewedOrderProduct(o.id) && isWithin7Days(o));
      if (eligibleOrders.length > 0) {
        return { canReview: true, reason: 'eligible', order: eligibleOrders[0] };
      }
      const hasUnreviewedExpired = confirmedOrders.some(o => !hasUserReviewedOrderProduct(o.id) && !isWithin7Days(o));
      if (hasUnreviewedExpired) {
        return { canReview: false, reason: 'review_expired' };
      }
      return { canReview: false, reason: 'already_reviewed' };
    }

    const pendingReceiptOrders = ordersWithProduct.filter(o =>
      o.status === 'Đã giao đơn hàng' || o.status === 'Đang giao hàng' || o.status === 'Chờ giao hàng' || o.status === 'Chờ xác nhận' || o.status === 'Chờ lấy hàng'
    );
    if (pendingReceiptOrders.length > 0) {
      return { canReview: false, reason: 'awaiting_receipt_confirmation', order: pendingReceiptOrders[0] };
    }

    return { canReview: false, reason: 'not_delivered' };
  }, [user, orders, allReviews]);
  const [customerInfo, setCustomerInfo] = useState({ 
    name: "", 
    phone: "", 
    email: "",
    province: "",
    district: "",
    ward: "",
    address: "", 
    note: "",
    voucher: "",
    shippingVoucher: "",
    paymentMethod: "cod",
    shippingMethod: "standard",
    useCoins: false
  });
  const [showAddressPicker, setShowAddressPicker] = useState(false);
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [isSubscribingNewsletter, setIsSubscribingNewsletter] = useState(false);
  const prevShowCheckoutRef = useRef(showCheckout);

  const getEffectiveShippingFee = useCallback((
    methodId: string,
    subtotal: number,
    cartItems?: any[],
    addressOverride?: { province?: string; city?: string; district?: string; ward?: string; address?: string; lat?: number; lng?: number }
  ) => {
    if (shippingConfig.freeShippingEnabled && subtotal >= (shippingConfig.freeShippingThreshold || 200000)) {
      return 0;
    }

    const targetAddr = addressOverride || {
      province: customerInfo.province,
      district: customerInfo.district,
      ward: customerInfo.ward,
      address: customerInfo.address
    };
    const distanceEval = evaluateShippingDistance(shippingConfig, targetAddr);
    if (distanceEval.isWithinFreeRadius) {
      return 0;
    }

    const found = (shippingConfig.methods || []).find(m => m.id === methodId || m.code?.toLowerCase() === methodId?.toLowerCase());
    const baseFee = (found && found.enabled) ? found.fee : (methodId === 'express' ? 35000 : methodId === 'economy' ? 16000 : 22000);
    const baseWeight = found?.baseWeightGr || 500;
    const stepFee = found?.stepFee || (methodId === 'express' ? 5000 : methodId === 'economy' ? 1500 : 2500);

    // Giữ nguyên cơ chế tính cước theo cân nặng và thể tích đóng gói hiện tại
    let packageFee = baseFee;
    if (cartItems && Array.isArray(cartItems) && cartItems.length > 0) {
      let totalActualWeight = 0;
      let totalVolumetricWeight = 0;
      cartItems.forEach(item => {
        const qty = Number(item.quantity) || 1;
        const w = Number(item.shipping?.weightGr || item.weightGr || 100);
        const l = Number(item.shipping?.lengthCm || 20);
        const wid = Number(item.shipping?.widthCm || 15);
        const h = Number(item.shipping?.heightCm || 2);
        totalActualWeight += w * qty;
        totalVolumetricWeight += ((l * wid * h) / 5) * qty;
      });
      const chargeableWeight = Math.max(totalActualWeight, totalVolumetricWeight);
      if (chargeableWeight > baseWeight) {
        const extraWeight = chargeableWeight - baseWeight;
        const steps = Math.ceil(extraWeight / 500);
        packageFee = baseFee + steps * stepFee;
      }
    }

    return packageFee + Math.max(0, Number(distanceEval.surchargeFee) || 0);
  }, [shippingConfig, customerInfo.province, customerInfo.district, customerInfo.ward, customerInfo.address]);
  const [provinces, setProvinces] = useState<any[]>(VIETNAM_PROVINCES);
  const [districts, setDistricts] = useState<any[]>([]);
  const [wards, setWards] = useState<any[]>([]);
  const [loadingLocations, setLoadingLocations] = useState({ p: false, d: false, w: false });

  useEffect(() => {
    let isMounted = true;
    const fetchProvinces = async () => {
      setLoadingLocations(prev => ({ ...prev, p: true }));
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);
      try {
        const res = await fetch('https://provinces.open-api.vn/api/v1/p/', { signal: controller.signal });
        clearTimeout(timeoutId);
        if (!res.ok) throw new Error(`HTTP status ${res.status}`);
        const data = await res.json();
        if (isMounted && Array.isArray(data) && data.length > 0) {
          setProvinces(data);
        }
      } catch {
        // Gracefully keep embedded VIETNAM_PROVINCES without throwing an error
      } finally {
        if (isMounted) setLoadingLocations(prev => ({ ...prev, p: false }));
      }
    };
    fetchProvinces();
    return () => { isMounted = false; };
  }, []);

  useEffect(() => {
    if (!customerInfo.province) {
      setDistricts([]);
      setWards([]);
      return;
    }
    let isMounted = true;
    const fetchDistricts = async () => {
      const p = provinces.find(p => p.name === customerInfo.province);
      if (!p) return;
      setLoadingLocations(prev => ({ ...prev, d: true }));
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);
      try {
        const res = await fetch(`https://provinces.open-api.vn/api/v1/p/${p.code}?depth=2`, { signal: controller.signal });
        clearTimeout(timeoutId);
        if (!res.ok) throw new Error(`HTTP status ${res.status}`);
        const data = await res.json();
        if (isMounted) {
          setDistricts(data.districts || []);
        }
      } catch {
        if (isMounted) {
          setDistricts([
            { code: 1, name: "Quận / Huyện Trung tâm" },
            { code: 2, name: "Quận / Huyện Khu vực 1" },
            { code: 3, name: "Quận / Huyện Khu vực 2" },
            { code: 4, name: "Khác (ghi rõ trong địa chỉ)" }
          ]);
        }
      } finally {
        if (isMounted) setLoadingLocations(prev => ({ ...prev, d: false }));
      }
    };
    fetchDistricts();
    return () => { isMounted = false; };
  }, [customerInfo.province, provinces]);

  useEffect(() => {
    if (!customerInfo.district) {
      setWards([]);
      return;
    }
    let isMounted = true;
    const fetchWards = async () => {
      const d = districts.find(d => d.name === customerInfo.district);
      if (!d || !d.code || d.code < 10) {
        setWards([
          { code: 1, name: "Phường / Xã Trung tâm" },
          { code: 2, name: "Phường / Xã Khu vực" },
          { code: 3, name: "Khác (ghi rõ trong địa chỉ)" }
        ]);
        return;
      }
      setLoadingLocations(prev => ({ ...prev, w: true }));
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);
      try {
        const res = await fetch(`https://provinces.open-api.vn/api/v1/d/${d.code}?depth=2`, { signal: controller.signal });
        clearTimeout(timeoutId);
        if (!res.ok) throw new Error(`HTTP status ${res.status}`);
        const data = await res.json();
        if (isMounted) {
          setWards(data.wards || []);
        }
      } catch {
        if (isMounted) {
          setWards([
            { code: 1, name: "Phường / Xã Trung tâm" },
            { code: 2, name: "Phường / Xã Khu vực" },
            { code: 3, name: "Khác (ghi rõ trong địa chỉ)" }
          ]);
        }
      } finally {
        if (isMounted) setLoadingLocations(prev => ({ ...prev, w: false }));
      }
    };
    fetchWards();
    return () => { isMounted = false; };
  }, [customerInfo.district, districts]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [hasLoadedCart, setHasLoadedCart] = useState(false);
  const lastUserRef = useRef<string | undefined>(undefined);

  // Return Form States
  const [returnSelectedItems, setReturnSelectedItems] = useState<string[]>([]);
  const [returnReason, setReturnReason] = useState<string>("Giao sai sản phẩm");
  const [returnNotes, setReturnNotes] = useState<string>("");
  const [returnRefundMethod, setReturnRefundMethod] = useState<string>("Chuyển khoản");
  const [returnProofImage, setReturnProofImage] = useState<string>("");
  const [returnProofImages, setReturnProofImages] = useState<string[]>([]);
  const [newProofImageInput, setNewProofImageInput] = useState<string>("");
  const [returnProofVideo, setReturnProofVideo] = useState<string>("");
  const [isUploadingReturnProof, setIsUploadingReturnProof] = useState<boolean>(false);
  const [returnRejectingId, setReturnRejectingId] = useState<string | null>(null);
  const [returnRejectNote, setReturnRejectNote] = useState<string>("");

  useEffect(() => {
    if (showReturnModal?.order) {
      const orderItems = showReturnModal.order.items || [];
      const itemIds = orderItems.map((item: any, idx: number) => item.product?.id?.toString() || idx.toString());
      setReturnSelectedItems(itemIds);
      setReturnReason("Giao sai sản phẩm");
      setReturnNotes("");
      setReturnRefundMethod(user ? "Ví Chibi" : "Chuyển khoản");
      setReturnProofImage("");
      setReturnProofImages([]);
      setNewProofImageInput("");
      setReturnProofVideo("");
    }
  }, [showReturnModal, user]);

  useEffect(() => {
    if (!isAuthReady) return;

    const currentUid = user?.uid;

    if (currentUid !== lastUserRef.current) {
      if (currentUid) {
        // User logged in: Check for guest cart to merge
        let guestItems: CartItem[] = [];
        try {
          const guestRaw = safeGetItem('hanachibi_cart_guest');
          if (guestRaw) guestItems = sanitizeCartItems(JSON.parse(guestRaw));
        } catch (err) {
          console.warn("Guest cart parse error:", err);
        }

        let userItems: CartItem[] = [];
        try {
          const userRaw = safeGetItem(`hanachibi_cart_${currentUid}`);
          if (userRaw) {
            userItems = sanitizeCartItems(JSON.parse(userRaw));
          } else if (user?.cart && Array.isArray(user.cart)) {
            userItems = sanitizeCartItems(user.cart);
          }
        } catch (err) {
          console.warn("User cart parse error:", err);
        }

        if (guestItems.length > 0) {
          const merged = mergeCarts(userItems, guestItems);
          safeRemoveItem('hanachibi_cart_guest');
          safeSetItem(`hanachibi_cart_${currentUid}`, JSON.stringify(merged));
          setCart(merged);
          safeUpdateDoc(doc(db, "users", currentUid), { cart: merged });
          showAlert("Đã hợp nhất giỏ hàng tạm thời vào tài khoản của bạn! 🌸", "success");
        } else {
          setCart(userItems);
        }

        // Chỉ đồng bộ đơn hàng vãng lai nếu có email thật trùng khớp với tài khoản đã xác thực (không tự động liên kết chỉ dựa vào số điện thoại)
        try {
          const rawEmailVal = user?.email || auth.currentUser?.email;
          const emailVal = !isSyntheticPhoneEmail(rawEmailVal) ? rawEmailVal : "";
          if (emailVal) {
            getDocs(query(
              collection(db, "orders"),
              where("userId", "==", "guest"),
              where("customer.email", "==", emailVal.toLowerCase().trim())
            )).then(snap => {
              snap.forEach(d => {
                updateDoc(doc(db, "orders", d.id), {
                  userId: currentUid,
                  isGuest: false,
                  userEmail: emailVal,
                  linkedAt: new Date().toISOString()
                }).catch(() => {});
              });
            }).catch(() => {});
          }
        } catch (err) {
          console.warn("Guest orders sync error:", err);
        }
      } else {
        // User is guest (or logged out): Load guest cart
        try {
          const guestRaw = safeGetItem('hanachibi_cart_guest');
          setCart(guestRaw ? sanitizeCartItems(JSON.parse(guestRaw)) : []);
        } catch {
          setCart([]);
        }
      }
      lastUserRef.current = currentUid;
      setHasLoadedCart(true);
    } else if (hasLoadedCart) {
      // Cart content updated: persist to appropriate storage
      if (currentUid) {
        safeSetItem(`hanachibi_cart_${currentUid}`, JSON.stringify(cart));
        safeUpdateDoc(doc(db, "users", currentUid), { cart });
      } else {
        safeSetItem('hanachibi_cart_guest', JSON.stringify(cart));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart, user?.uid, isAuthReady, hasLoadedCart]);

  const [favorites, setFavorites] = useState<number[]>(() => {
    try {
      const saved = safeGetItem('hanachibi_favorites');
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    safeSetItem('hanachibi_favorites', JSON.stringify(favorites));
  }, [favorites]);

  const toggleFavorite = (productId: number) => {
    setFavorites(prev => 
      prev.includes(productId) 
        ? prev.filter(id => id !== productId) 
        : [...prev, productId]
    );
  };

  const checkCustomerAccountRevoked = useCallback(async (ident: { uid?: string; email?: string; phone?: string }) => {
    try {
      const revokedSnap = await getDoc(doc(db, "settings", "revoked_customer_accounts"));
      if (!revokedSnap.exists()) return null;
      const items: any[] = Array.isArray(revokedSnap.data()?.items) ? revokedSnap.data()!.items : [];
      const targetUid = String(ident.uid || '').trim();
      const targetEmail = String(ident.email || '').toLowerCase().trim();
      let targetPhone = String(ident.phone || '').replace(/\D/g, '');
      if (targetPhone.startsWith('84') && targetPhone.length >= 11) {
        targetPhone = '0' + targetPhone.slice(2);
      }
      const matched = items.find((r: any) => {
        if (!r || typeof r !== 'object') return false;
        if (targetUid && r.uid && String(r.uid).trim() === targetUid) return true;
        if (targetEmail && r.email && String(r.email).toLowerCase().trim() === targetEmail) return true;
        if (targetEmail && r.customEmail && String(r.customEmail).toLowerCase().trim() === targetEmail) return true;
        if (targetPhone && r.phone && String(r.phone).replace(/\D/g, '') === targetPhone) return true;
        return false;
      });
      return matched || null;
    } catch {
      return null;
    }
  }, []);

  const clearCustomerRevocationEntry = useCallback(async (ident: { uid?: string; email?: string; phone?: string }) => {
    try {
      const targetUid = String(ident.uid || '').trim();
      const targetEmail = String(ident.email || '').toLowerCase().trim();
      let targetPhone = String(ident.phone || '').replace(/\D/g, '');
      if (targetPhone.startsWith('84') && targetPhone.length >= 11) {
        targetPhone = '0' + targetPhone.slice(2);
      }
      const revokedRef = doc(db, "settings", "revoked_customer_accounts");
      const revokedSnap = await getDoc(revokedRef);
      if (!revokedSnap.exists()) return;
      const items: any[] = Array.isArray(revokedSnap.data()?.items) ? revokedSnap.data()!.items : [];
      const nextItems = items.filter((r: any) => {
        if (!r || typeof r !== 'object') return false;
        if (targetUid && r.uid && String(r.uid).trim() === targetUid) return false;
        if (targetEmail && (
          String(r.email || '').toLowerCase().trim() === targetEmail ||
          String(r.customEmail || '').toLowerCase().trim() === targetEmail
        )) return false;
        let rp = String(r.phone || '').replace(/\D/g, '');
        if (rp.startsWith('84') && rp.length >= 11) rp = '0' + rp.slice(2);
        if (targetPhone && rp && rp === targetPhone) return false;
        return true;
      });
      if (nextItems.length !== items.length) {
        await setDoc(revokedRef, { items: nextItems, updatedAt: new Date().toISOString() }, { merge: true });
        setRevokedCustomerAccounts(nextItems);
      }
    } catch {
      /* non-blocking */
    }
  }, []);

  const recordCustomerSessionActivity = useCallback(async (uid: string, methodLabel?: string, isNewLogin = false) => {
    const cleanUid = String(uid || '').trim();
    if (!cleanUid || cleanUid === 'guest') return;
    const nowIso = new Date().toISOString();
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        window.sessionStorage.setItem(`shop_cust_session_ping_${cleanUid}`, String(Date.now()));
      }
    } catch {
      /* ignore */
    }
    try {
      await updateDoc(doc(db, "users", cleanUid), {
        hasCustomerProfile: true,
        customerDeletedAt: deleteField(),
        lastActiveAt: nowIso,
        customerLastActiveAt: nowIso,
        updatedAt: nowIso,
        ...(isNewLogin ? {
          lastLoginAt: nowIso,
          customerLastLoginAt: nowIso,
          loginCount: increment(1),
          customerLoginCount: increment(1),
          ...(methodLabel ? { lastLoginMethod: methodLabel, customerLastLoginMethod: methodLabel } : {})
        } : {})
      });
    } catch {
      /* non-blocking */
    }
  }, []);

  useEffect(() => {
    let unsubscribeDoc: (() => void) | undefined;
    
    const unsubscribeAuth = onAuthStateChanged(auth, (firebaseUser) => {
      // Cleanup previous doc listener if it exists
      if (unsubscribeDoc) {
        unsubscribeDoc();
        unsubscribeDoc = undefined;
      }

      if (firebaseUser) {
        const currentAuthOwner = safeGetItem(AUTH_OWNER_KEY);
        const storedPortalInitial = safeGetItem('shop_auth_portal');
        const activePortalInitial: AuthPortalMode = (authPortalRef.current === 'seller' || storedPortalInitial === 'seller') ? 'seller' : 'customer';

        // Tách biệt tuyệt đối phiên Khách hàng và phiên Quản trị/Nhân viên
        if (activePortalInitial === 'customer' && currentAuthOwner === 'seller') {
          let customerRestored = false;
          try {
            const custStored = safeGetItem(CUSTOMER_SESSION_KEY);
            if (custStored) {
              const parsedCust = JSON.parse(custStored);
              if (parsedCust && typeof parsedCust === 'object' && !Array.isArray(parsedCust) && parsedCust.uid && parsedCust.portalMode !== 'seller') {
                setUser({
                  ...sanitizeSessionUserForStorage(parsedCust),
                  role: 'user',
                  portalMode: 'customer' as const,
                  isRootAdmin: false,
                  staffRole: undefined
                });
                customerRestored = true;
              }
            }
          } catch {
            /* ignore */
          }
          if (!customerRestored) {
            setUser(null);
          }
          setIsAuthReady(true);
          return;
        }

        if (activePortalInitial === 'seller' && currentAuthOwner === 'customer') {
          let sellerRestored = false;
          try {
            const sellerStored = safeGetItem(SELLER_SESSION_KEY);
            if (sellerStored) {
              const parsedSeller = JSON.parse(sellerStored);
              if (parsedSeller && typeof parsedSeller === 'object' && !Array.isArray(parsedSeller) && parsedSeller.uid && parsedSeller.portalMode === 'seller') {
                setUser({
                  ...sanitizeSessionUserForStorage(parsedSeller),
                  portalMode: 'seller' as const
                });
                sellerRestored = true;
              }
            }
          } catch {
            /* ignore */
          }
          if (!sellerRestored) {
            setUser(null);
          }
          setIsAuthReady(true);
          return;
        }

        // Correctly handle the potential async doc snap logic inside the listener
        let hadExistingUserDoc = false;
        unsubscribeDoc = onSnapshot(doc(db, "users", firebaseUser.uid), (docSnap) => {
          const currentEmail = (firebaseUser.email || "").toLowerCase().trim();
          const isAdminEmail = currentEmail === ROOT_ADMIN_EMAIL;
          const isNana = currentEmail === "lequan1995.ub@gmail.com";
          const storedPortal = safeGetItem('shop_auth_portal');
          const activePortal: AuthPortalMode = (authPortalRef.current === 'seller' || storedPortal === 'seller') ? 'seller' : 'customer';

          if (docSnap.exists()) {
            hadExistingUserDoc = true;
            const uData = docSnap.data() || {};
            const dbRole = isAdminEmail ? 'admin' : (isNana ? 'user' : (uData.role || 'user'));
            const dbRoleLower = String(dbRole || 'user').toLowerCase().trim();
            const hasSellerPrivilege = !isNana && (
              isAdminEmail ||
              ['admin', 'superadmin', 'quản trị viên', 'nhân viên', 'staff', 'employee'].includes(dbRoleLower) ||
              uData.isRootAdmin === true ||
              Boolean(uData.staffRole)
            );

            // Nếu đăng nhập ở Cổng Khách Hàng -> phiên hiện tại luôn là Khách hàng thuần túy (không gắn quyền Admin/Staff)
            const isSellerSession = activePortal === 'seller' && hasSellerPrivilege;
            const rawResolvedEmail = (currentEmail || uData.email || '').toLowerCase().trim();
            const isLegacySyntheticEmail = rawResolvedEmail.endsWith("@phone.hanachibi.vn") || rawResolvedEmail.endsWith("@phone.shopsinhvien.vn");
            const cleanCustomerEmail = isLegacySyntheticEmail ? '' : rawResolvedEmail;
            const resolvedCustomerCode = getCustomerCode({
              customerCode: uData.customerCode,
              userId: uData.uid || firebaseUser.uid,
              email: cleanCustomerEmail,
              phone: uData.phone
            });
            const isGoogleProviderCustomer = !isSellerSession &&
              Boolean(firebaseUser.providerData?.some(p => p.providerId === 'google.com')) &&
              uData.registeredBy !== 'phone' &&
              !isLegacySyntheticEmail;
            const googleDisplayName = (firebaseUser.displayName || '').trim();
            const resolvedCustomerName = isGoogleProviderCustomer
              ? (googleDisplayName || (typeof uData.name === 'string' && uData.name.trim() ? uData.name.trim() : 'Khách hàng'))
              : (typeof uData.name === 'string' ? uData.name : (firebaseUser.displayName || 'Người dùng'));

            const resolvedUser = isSellerSession
              ? {
                  ...uData,
                  uid: uData.uid || firebaseUser.uid,
                  email: currentEmail || uData.email || '',
                  name: typeof uData.name === 'string' ? uData.name : (firebaseUser.displayName || 'Người dùng'),
                  coins: Number(uData.coins) || 0,
                  addresses: Array.isArray(uData.addresses) ? uData.addresses : [],
                  cart: sanitizeCartItems(uData.cart),
                  role: dbRole,
                  portalMode: 'seller' as const
                }
              : {
                  ...uData,
                  uid: uData.uid || firebaseUser.uid,
                  customerCode: resolvedCustomerCode,
                  email: cleanCustomerEmail,
                  name: resolvedCustomerName,
                  coins: Number(uData.coins) || 0,
                  addresses: Array.isArray(uData.addresses) ? uData.addresses : [],
                  cart: sanitizeCartItems(uData.cart),
                  registeredBy: isLegacySyntheticEmail ? 'phone' : uData.registeredBy,
                  role: 'user',
                  portalMode: 'customer' as const,
                  isRootAdmin: false,
                  staffRole: undefined
                };

            // Nếu tài khoản khách hàng đã bị Admin xóa trên Cổng Khách Hàng (hasCustomerProfile === false)
            if (!isSellerSession && uData.hasCustomerProfile === false) {
              if (!customerAuthInProgressRef.current) {
                safeRemoveItem(CUSTOMER_SESSION_KEY);
                safeRemoveItem('shop_user_session');
                if (safeGetItem(AUTH_OWNER_KEY) === 'customer') {
                  safeRemoveItem(AUTH_OWNER_KEY);
                }
                setUser(null);
                if (safeGetItem(AUTH_OWNER_KEY) !== 'seller' && !hasSellerPrivilege) {
                  signOut(auth).catch(() => {});
                }
                if (hadExistingUserDoc) {
                  showAlert("Tài khoản khách hàng của bạn đã bị xóa khỏi hệ thống. Vui lòng đăng ký lại nếu muốn tiếp tục sử dụng!", "warning");
                }
                setIsAuthReady(true);
                return;
              }
            }

            hadExistingUserDoc = true;
            setUser(resolvedUser);
            if (!isSellerSession) {
              const backfillUpdates: Record<string, any> = {};
              if (isGoogleProviderCustomer && googleDisplayName && uData.name !== googleDisplayName) {
                backfillUpdates.name = googleDisplayName;
              }
              if (uData.hasCustomerProfile !== true && uData.hasCustomerProfile !== false) {
                const nowIso = new Date().toISOString();
                backfillUpdates.hasCustomerProfile = true;
                backfillUpdates.customerLastActiveAt = uData.customerLastActiveAt || uData.lastActiveAt || nowIso;
                if (!uData.customerLastLoginAt) {
                  backfillUpdates.customerLastLoginAt = uData.lastLoginAt || nowIso;
                }
                if (!uData.customerLastLoginMethod) {
                  backfillUpdates.customerLastLoginMethod =
                    uData.lastLoginMethod || (isGoogleProviderCustomer ? 'Google' : 'Email & Mật khẩu');
                }
                if (!uData.customerLoginCount) {
                  backfillUpdates.customerLoginCount = Math.max(1, Number(uData.loginCount) || 1);
                }
              }
              if (Object.keys(backfillUpdates).length > 0) {
                safeUpdateDoc(doc(db, "users", firebaseUser.uid), backfillUpdates);
              }
            }
            if (isSellerSession) {
              const safeSeller = sanitizeSessionUserForStorage(resolvedUser);
              if (safeSeller) {
                safeSetItem(SELLER_SESSION_KEY, JSON.stringify(safeSeller));
                safeSetItem(AUTH_OWNER_KEY, 'seller');
              }
            }
            if (isAdminEmail && uData.role !== 'admin') {
              safeUpdateDoc(doc(db, "users", firebaseUser.uid), { role: 'admin' });
            }
            if (isNana && uData.role === 'admin') {
              safeUpdateDoc(doc(db, "users", firebaseUser.uid), { role: 'user' });
            }
            // Tách biệt tuyệt đối lookup Nhân viên (staff_phone_lookup) và Khách hàng (phone_lookup)
            if (uData.phone) {
              const cleanP = String(uData.phone).replace(/\D/g, '');
              const emailVal = (uData.email || firebaseUser.email || "").toLowerCase().trim();
              const isCustomerSynthetic = emailVal.endsWith("@phone.hanachibi.vn") || emailVal.endsWith("@phone.shopsinhvien.vn");
              const isStaffSynthetic = emailVal.endsWith("@staff.shopsinhvien.vn");
              const isSyntheticEmail = isCustomerSynthetic || isStaffSynthetic;
              const isStaffUserRecord =
                isStaffSynthetic ||
                ['staff', 'nhân viên', 'employee', 'admin', 'superadmin', 'quản trị viên'].includes(String(uData.role || '').toLowerCase().trim()) ||
                uData.isRootAdmin === true ||
                Boolean(uData.staffRole);

              if (isStaffUserRecord && isSellerSession && cleanP.length >= 9) {
                const staffSyncPayload: Record<string, any> = {
                  email: emailVal,
                  uid: firebaseUser.uid,
                  role: uData.role || 'Nhân viên',
                  staffRole: uData.staffRole || '',
                  ...(uData.staffCode ? { staffCode: uData.staffCode } : {}),
                  updatedAt: new Date().toISOString()
                };
                if (uData.passwordHash) staffSyncPayload.passwordHash = uData.passwordHash;
                setDoc(doc(db, "staff_phone_lookup", cleanP), staffSyncPayload, { merge: true }).catch(() => {});
                if (cleanP.startsWith('0')) {
                  setDoc(doc(db, "staff_phone_lookup", '84' + cleanP.slice(1)), staffSyncPayload, { merge: true }).catch(() => {});
                }
              } else if (!isStaffUserRecord && (uData.registeredBy === 'phone' || isCustomerSynthetic) && cleanP.length >= 9) {
                const lookupSyncPayload: Record<string, any> = {
                  email: isCustomerSynthetic ? "" : emailVal,
                  uid: firebaseUser.uid,
                  updatedAt: new Date().toISOString()
                };
                if (uData.passwordHash) {
                  lookupSyncPayload.passwordHash = uData.passwordHash;
                }
                setDoc(doc(db, "phone_lookup", cleanP), lookupSyncPayload, { merge: true }).catch(() => {});
                if (cleanP.startsWith('0')) {
                  setDoc(doc(db, "phone_lookup", '84' + cleanP.slice(1)), lookupSyncPayload, { merge: true }).catch(() => {});
                }
              }

              if (!isStaffUserRecord && emailVal && !isSyntheticEmail) {
                const emailKey = emailVal.replace(/[^a-zA-Z0-9]/g, '_');
                const isCustomerPhoneOwner = uData.registeredBy === 'phone' || isCustomerSynthetic;
                setDoc(doc(db, "email_lookup", emailKey), {
                  email: emailVal,
                  isContactOnly: false,
                  phone: isCustomerPhoneOwner ? (cleanP || "") : "",
                  name: uData.name || firebaseUser.displayName || "",
                  uid: firebaseUser.uid,
                  updatedAt: new Date().toISOString()
                }, { merge: true }).catch(() => {});
              }
            }
          } else {
            // Tránh ghi đè / tái tạo bản ghi đã xóa khi đang xác thực hoặc nếu là tài khoản nhân viên đã bị xóa
            if (sellerAuthInProgressRef.current || customerAuthInProgressRef.current) {
              setIsAuthReady(true);
              return;
            }
            if (activePortal === 'seller' && currentEmail !== ROOT_ADMIN_EMAIL) {
              // Không tự động tạo lại user doc cho tài khoản không tồn tại ở Kênh bán hàng
              safeRemoveItem(SELLER_SESSION_KEY);
              safeRemoveItem(AUTH_OWNER_KEY);
              setUser(null);
              signOut(auth).catch(() => {});
              setIsAuthReady(true);
              return;
            }
            if (activePortal === 'customer') {
              void (async () => {
                const revokedEntry = await checkCustomerAccountRevoked({ uid: firebaseUser.uid, email: currentEmail });
                if (hadExistingUserDoc || revokedEntry) {
                  safeRemoveItem(CUSTOMER_SESSION_KEY);
                  safeRemoveItem('shop_user_session');
                  if (safeGetItem(AUTH_OWNER_KEY) === 'customer') {
                    safeRemoveItem(AUTH_OWNER_KEY);
                  }
                  setUser(null);
                  if (currentEmail !== ROOT_ADMIN_EMAIL) {
                    await deleteUser(firebaseUser).catch(() => {});
                  }
                  if (safeGetItem(AUTH_OWNER_KEY) !== 'seller') {
                    await signOut(auth).catch(() => {});
                  }
                  showAlert("Tài khoản của bạn đã bị xóa khỏi hệ thống. Vui lòng đăng ký lại nếu muốn tiếp tục sử dụng!", "warning");
                  setIsAuthReady(true);
                  return;
                }
                const nowIso = new Date().toISOString();
                const generatedCustomerCode = getCustomerCode({
                  userId: firebaseUser.uid,
                  email: firebaseUser.email || ''
                });
                const userData = {
                  uid: firebaseUser.uid,
                  email: firebaseUser.email,
                  name: firebaseUser.displayName || "Người dùng",
                  customerCode: generatedCustomerCode,
                  coins: 0,
                  role: (currentEmail === ROOT_ADMIN_EMAIL ? "admin" : "user"),
                  hasCustomerProfile: true,
                  createdAt: nowIso,
                  updatedAt: nowIso,
                  lastLoginAt: nowIso,
                  lastActiveAt: nowIso,
                  lastLoginMethod: 'Google',
                  loginCount: 1,
                  customerLastLoginAt: nowIso,
                  customerLastActiveAt: nowIso,
                  customerLastLoginMethod: 'Google',
                  customerLoginCount: 1
                };
                setDoc(doc(db, "users", firebaseUser.uid), userData).catch(err => {
                  console.error("Error creating user document:", err);
                });
                const resolvedNewUser = { ...userData, role: 'user', portalMode: 'customer' as const, isRootAdmin: false };
                setUser(resolvedNewUser);
                setIsAuthReady(true);
              })();
              return;
            }
            const nowIso = new Date().toISOString();
            const generatedCustomerCode = getCustomerCode({
              userId: firebaseUser.uid,
              email: firebaseUser.email || ''
            });
            const userData = {
              uid: firebaseUser.uid,
              email: firebaseUser.email,
              name: firebaseUser.displayName || "Người dùng",
              customerCode: generatedCustomerCode,
              coins: 0,
              role: (currentEmail === ROOT_ADMIN_EMAIL ? "admin" : "user"),
              createdAt: nowIso,
              updatedAt: nowIso
            };
            // Note: fire and forget the setDoc here, or handle it in a separate effect
            setDoc(doc(db, "users", firebaseUser.uid), userData).catch(err => {
              console.error("Error creating user document:", err);
            });
            const isSellerSession = activePortal === 'seller' && currentEmail === ROOT_ADMIN_EMAIL;
            const resolvedNewUser = isSellerSession
              ? { ...userData, portalMode: 'seller' as const }
              : { ...userData, role: 'user', portalMode: 'customer' as const, isRootAdmin: false };
            setUser(resolvedNewUser);
            if (isSellerSession) {
              const safeSeller = sanitizeSessionUserForStorage(resolvedNewUser);
              if (safeSeller) {
                safeSetItem(SELLER_SESSION_KEY, JSON.stringify(safeSeller));
                safeSetItem(AUTH_OWNER_KEY, 'seller');
              }
            }
          }
          setIsAuthReady(true);
        }, (error) => {
          console.error("User document subscription error:", error);
          setIsAuthReady(true);
        });
      } else {
        if (sellerAuthInProgressRef.current) {
          setIsAuthReady(true);
          return;
        }
        // Tách biệt tuyệt đối khôi phục phiên Kênh bán hàng và Khách hàng
        let restored = false;
        try {
          const storedPortal = safeGetItem('shop_auth_portal');
          const activePortal: AuthPortalMode = (authPortalRef.current === 'seller' || storedPortal === 'seller') ? 'seller' : 'customer';

          if (activePortal === 'seller') {
            const storedSeller = safeGetItem(SELLER_SESSION_KEY) || safeGetItem('shop_user_session');
            if (storedSeller) {
              const parsed = JSON.parse(storedSeller);
              const isSellerStored = parsed && typeof parsed === 'object' && !Array.isArray(parsed) && parsed.portalMode === 'seller' && parsed.uid;
              if (isSellerStored) {
                const sanitizedSeller = {
                  ...parsed,
                  coins: Number(parsed.coins) || 0,
                  addresses: Array.isArray(parsed.addresses) ? parsed.addresses : [],
                  cart: sanitizeCartItems(parsed.cart),
                  portalMode: 'seller' as const
                };
                setUser(sanitizedSeller);
                restored = true;

                unsubscribeDoc = onSnapshot(doc(db, "users", String(parsed.uid)), (uSnap) => {
                  if (!uSnap.exists()) {
                    safeRemoveItem(SELLER_SESSION_KEY);
                    safeRemoveItem('shop_user_session');
                    setUser(null);
                    return;
                  }
                  const uD = uSnap.data() || {};
                  const uEmailLower = String(uD.email || parsed.email || '').toLowerCase().trim();
                  const statusLower = String(uD.status || 'active').toLowerCase().trim();
                  const isRevoked =
                    uEmailLower !== ROOT_ADMIN_EMAIL &&
                    (statusLower === 'revoked' || String(uD.role || '').toLowerCase().trim() === 'user');
                  if (isRevoked) {
                    safeRemoveItem(SELLER_SESSION_KEY);
                    safeRemoveItem('shop_user_session');
                    setUser(null);
                    return;
                  }
                  const mergedSeller = {
                    ...sanitizedSeller,
                    ...uD,
                    uid: uD.uid || String(parsed.uid),
                    id: uD.uid || String(parsed.uid),
                    coins: Number(uD.coins) || 0,
                    addresses: Array.isArray(uD.addresses) ? uD.addresses : [],
                    cart: sanitizeCartItems(uD.cart),
                    portalMode: 'seller' as const
                  };
                  const safeSeller = sanitizeSessionUserForStorage(mergedSeller);
                  if (safeSeller) {
                    safeSetItem(SELLER_SESSION_KEY, JSON.stringify(safeSeller));
                  }
                  setUser(mergedSeller);
                }, () => {
                  // non-blocking
                });
              }
            }
          } else {
            const storedCust = safeGetItem(CUSTOMER_SESSION_KEY) || safeGetItem('shop_user_session');
            if (storedCust) {
              const parsed = JSON.parse(storedCust);
              if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && parsed.phone && parsed.portalMode !== 'seller') {
                const rawParsedEmail = String(parsed.email || "").toLowerCase().trim();
                const isParsedSynthetic = rawParsedEmail.endsWith("@phone.hanachibi.vn") || rawParsedEmail.endsWith("@phone.shopsinhvien.vn");
                const sanitizedParsed = {
                  ...parsed,
                  customerCode: getCustomerCode({
                    customerCode: parsed.customerCode,
                    userId: parsed.uid,
                    email: isParsedSynthetic ? "" : (parsed.email || ""),
                    phone: parsed.phone
                  }),
                  email: isParsedSynthetic ? "" : (parsed.email || ""),
                  coins: Number(parsed.coins) || 0,
                  addresses: Array.isArray(parsed.addresses) ? parsed.addresses : [],
                  cart: sanitizeCartItems(parsed.cart),
                  portalMode: 'customer' as const
                };
                setUser(sanitizedParsed);
                restored = true;

                // Đồng bộ realtime từ Firestore nếu có uid của tài khoản SĐT
                if (parsed.uid && String(parsed.uid).startsWith('phone_')) {
                  let hadPhoneDoc = false;
                  unsubscribeDoc = onSnapshot(doc(db, "users", String(parsed.uid)), (uSnap) => {
                    if (!uSnap.exists()) {
                      safeRemoveItem(CUSTOMER_SESSION_KEY);
                      safeRemoveItem('shop_user_session');
                      if (safeGetItem(AUTH_OWNER_KEY) === 'customer') {
                        safeRemoveItem(AUTH_OWNER_KEY);
                      }
                      setUser(null);
                      if (hadPhoneDoc) {
                        showAlert("Tài khoản của bạn đã bị xóa khỏi hệ thống!", "warning");
                      }
                      return;
                    }
                    hadPhoneDoc = true;
                    const uD = uSnap.data() || {};
                    const uRawE = String(uD.email || "").toLowerCase().trim();
                    const uSyn = uRawE.endsWith("@phone.hanachibi.vn") || uRawE.endsWith("@phone.shopsinhvien.vn");
                    const mergedUser = {
                      ...sanitizedParsed,
                      ...uD,
                      uid: uD.uid || String(parsed.uid),
                      id: uD.uid || String(parsed.uid),
                      customerCode: getCustomerCode({
                        customerCode: uD.customerCode,
                        userId: uD.uid || String(parsed.uid),
                        email: uSyn ? "" : (uD.email || ""),
                        phone: uD.phone || parsed.phone
                      }),
                      email: uSyn ? "" : (uD.email || ""),
                      coins: Number(uD.coins) || 0,
                      addresses: Array.isArray(uD.addresses) ? uD.addresses : [],
                      cart: sanitizeCartItems(uD.cart),
                      registeredBy: 'phone',
                      role: 'user',
                      portalMode: 'customer' as const,
                      isRootAdmin: false,
                      staffRole: undefined
                    };
                    const safeCust = sanitizeSessionUserForStorage(mergedUser);
                    if (safeCust) {
                      safeSetItem(CUSTOMER_SESSION_KEY, JSON.stringify(safeCust));
                    }
                    setUser(mergedUser);
                  }, () => {
                    // non-blocking
                  });
                }
              }
            }
          }
        } catch {
          /* ignore */
        }
        if (!restored) {
          setUser(null);
        }
        setIsAuthReady(true);
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeDoc) unsubscribeDoc();
    };
  }, [checkCustomerAccountRevoked, showAlert]);

  // Đồng bộ realtime số dư xu và hồ sơ cho tài khoản khách hàng đăng nhập bằng SĐT hoặc khi Auth chính thuộc Kênh người bán
  useEffect(() => {
    const uidStr = user?.uid ? String(user.uid) : '';
    if (!uidStr || user?.portalMode !== 'customer') return;
    const needsCustomDocSync =
      uidStr.startsWith('phone_') || auth.currentUser?.uid !== uidStr;
    if (!needsCustomDocSync) return;

    const unsubCustDoc = onSnapshot(
      doc(db, "users", uidStr),
      (uSnap) => {
        if (!uSnap.exists() || uSnap.data()?.hasCustomerProfile === false) {
          safeRemoveItem(CUSTOMER_SESSION_KEY);
          safeRemoveItem('shop_user_session');
          if (safeGetItem(AUTH_OWNER_KEY) === 'customer') {
            safeRemoveItem(AUTH_OWNER_KEY);
          }
          setUser(null);
          return;
        }
        const uD = uSnap.data() || {};
        const nextCoins = Number(uD.coins) || 0;
        setUser((prev: any) => {
          if (!prev || String(prev.uid) !== uidStr) return prev;
          const nextAddresses = Array.isArray(uD.addresses) ? uD.addresses : prev.addresses;
          const nextName = typeof uD.name === 'string' && uD.name.trim() ? uD.name : prev.name;
          const nextBirthday = typeof uD.birthday === 'string' ? uD.birthday : prev.birthday;
          const nextBirthdayLastChangedAt = typeof uD.birthdayLastChangedAt === 'string' ? uD.birthdayLastChangedAt : prev.birthdayLastChangedAt;
          const nextBirthdayNextChangeAt = typeof uD.birthdayNextChangeAt === 'string' ? uD.birthdayNextChangeAt : prev.birthdayNextChangeAt;
          const nextClaimedYears = Array.isArray(uD.birthdayVoucherClaimedYears) ? uD.birthdayVoucherClaimedYears : prev.birthdayVoucherClaimedYears;
          const nextCreatedAt = uD.createdAt ?? prev.createdAt;
          const nextSeenGreetings = Array.isArray(uD.seenGreetingKeys) ? uD.seenGreetingKeys : prev.seenGreetingKeys;
          if (
            prev.coins === nextCoins &&
            prev.name === nextName &&
            prev.birthday === nextBirthday &&
            prev.birthdayLastChangedAt === nextBirthdayLastChangedAt &&
            prev.birthdayNextChangeAt === nextBirthdayNextChangeAt &&
            prev.createdAt === nextCreatedAt &&
            JSON.stringify(prev.addresses || []) === JSON.stringify(nextAddresses || []) &&
            JSON.stringify(prev.seenGreetingKeys || []) === JSON.stringify(nextSeenGreetings || []) &&
            JSON.stringify(prev.birthdayVoucherClaimedYears || []) === JSON.stringify(nextClaimedYears || [])
          ) {
            return prev;
          }
          const updatedUser = {
            ...prev,
            name: nextName,
            coins: nextCoins,
            addresses: nextAddresses,
            birthday: nextBirthday,
            birthdayLastChangedAt: nextBirthdayLastChangedAt,
            birthdayNextChangeAt: nextBirthdayNextChangeAt,
            birthdayVoucherClaimedYears: nextClaimedYears,
            createdAt: nextCreatedAt,
            seenGreetingKeys: nextSeenGreetings
          };
          const safeCust = sanitizeSessionUserForStorage(updatedUser);
          if (safeCust) {
            safeSetItem(CUSTOMER_SESSION_KEY, JSON.stringify(safeCust));
          }
          return updatedUser;
        });
      },
      () => {
        /* non-blocking */
      }
    );

    return () => unsubCustDoc();
  }, [user?.uid, user?.portalMode]);

  // Ghi nhận phiên hoạt động / đăng nhập gần nhất của khách hàng (1 lần mỗi phiên trình duyệt hoặc mỗi 5 phút hoạt động)
  const isCurrentUserPrivileged = isPrivilegedUserRecord(user);
  const hasCurrentUserLastLoginAt = Boolean(user?.lastLoginAt);
  useEffect(() => {
    const uidStr = user?.uid ? String(user.uid).trim() : '';
    if (!uidStr || uidStr === 'guest' || user?.portalMode !== 'customer') return;
    if (isCurrentUserPrivileged) return;

    const pingStorageKey = `shop_cust_session_ping_${uidStr}`;
    let lastPing = 0;
    try {
      lastPing = Number(window.sessionStorage?.getItem(pingStorageKey) || 0);
    } catch {
      /* ignore sessionStorage error */
    }

    const now = Date.now();
    const isFreshBrowserSession = lastPing === 0;
    const methodLabel =
      user?.registeredBy === 'phone' || uidStr.startsWith('phone_')
        ? 'Số điện thoại'
        : user?.registeredBy === 'google'
          ? 'Google'
          : 'Email';

    if (isFreshBrowserSession || now - lastPing > 5 * 60 * 1000) {
      void recordCustomerSessionActivity(uidStr, methodLabel, isFreshBrowserSession || !hasCurrentUserLastLoginAt);
    }

    const interval = window.setInterval(() => {
      void recordCustomerSessionActivity(uidStr, methodLabel, false);
    }, 5 * 60 * 1000);

    return () => window.clearInterval(interval);
  }, [user?.uid, user?.portalMode, user?.registeredBy, hasCurrentUserLastLoginAt, isCurrentUserPrivileged, recordCustomerSessionActivity]);

  useEffect(() => {
    // Real-time products
    const unsubProducts = onSnapshot(collection(db, "products"), (snapshot) => {
      const productsData = snapshot.docs.map(doc => {
        const data = doc.data() || {};
        return {
          id: doc.id,
          ...data,
          name: typeof data.name === 'string' ? data.name : String(data.name || ''),
          price: Number(data.price) || 0,
          originalPrice: data.originalPrice !== undefined && data.originalPrice !== null ? (Number(data.originalPrice) || 0) : undefined,
          image: typeof data.image === 'string' ? data.image : '',
          category: typeof data.category === 'string' ? data.category : '',
          brand: typeof data.brand === 'string' ? data.brand : '',
          totalStock: data.totalStock !== undefined && data.totalStock !== null ? (Number(data.totalStock) || 0) : 0,
          ...(Array.isArray(data.reviewsList) ? { reviewsList: data.reviewsList.filter((r: any) => !isTestReviewRecord(r)) } : {}),
        } as Product;
      });
      setLiveProducts(productsData);
      setHasLoadedProducts(true);
      setConnectionError(null);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, "products");
    });

    // Real-time categories
    const unsubCategories = onSnapshot(collection(db, "categories"), (snapshot) => {
      const categoriesData = snapshot.docs
        .filter(docSnap => docSnap.id !== 'cat-1776615525691')
        .map(docSnap => {
          const data = docSnap.data() || {};
          return {
            id: docSnap.id,
            ...data,
            name: typeof data.name === 'string' ? data.name : String(data.name || ''),
            subCategories: Array.isArray(data.subCategories) ? data.subCategories : [],
          };
        });
      // Sort categories: 'all' first, then by priority, then by name
      categoriesData.sort((a: any, b: any) => {
        if (a.id === 'all') return -1;
        if (b.id === 'all') return 1;
        const hasPA = a.priority !== undefined && a.priority !== null && a.priority !== '' && !Number.isNaN(Number(a.priority));
        const hasPB = b.priority !== undefined && b.priority !== null && b.priority !== '' && !Number.isNaN(Number(b.priority));
        const pA = hasPA ? Number(a.priority) : Number.MAX_SAFE_INTEGER;
        const pB = hasPB ? Number(b.priority) : Number.MAX_SAFE_INTEGER;
        if (pA !== pB) {
          return pA - pB;
        }
        return (a.name || "").localeCompare(b.name || "");
      });
      setCategories(categoriesData);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, "categories");
    });

    // Real-time settings
    const unsubSettings = onSnapshot(doc(db, "settings", "global"), (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        // Only update if fields are present to avoid overwriting defaults with undefined
        setSettings(prev => ({
          ...prev,
          logo: data.logo || prev.logo,
          loginBanner: data.loginBanner || prev.loginBanner,
          loginBannerText: (data.loginBannerText || prev.loginBannerText || "Cùng Shop Sinh Viên viết nên ước mơ").replace(/hanachibi/gi, "Shop Sinh Viên"),
          mascotImage: data.mascotImage || prev.mascotImage,
          mascotText: (data.mascotText || prev.mascotText || "").replace(/hanachibi/gi, "Shop Sinh Viên"),
          bankCode: data.bankCode !== undefined ? data.bankCode : prev.bankCode,
          bankName: data.bankName !== undefined ? data.bankName : prev.bankName,
          bankAccountNumber: data.bankAccountNumber !== undefined ? data.bankAccountNumber : prev.bankAccountNumber,
          bankAccountHolder: data.bankAccountHolder !== undefined ? data.bankAccountHolder : prev.bankAccountHolder,
          qrCode: data.qrCode !== undefined ? data.qrCode : prev.qrCode,
          qrMode: data.qrMode !== undefined ? data.qrMode : prev.qrMode,
          facebookUrl: data.facebookUrl || prev.facebookUrl,
          instagramUrl: data.instagramUrl || prev.instagramUrl,
          messengerUrl: data.messengerUrl || prev.messengerUrl,
          storeAddress: data.storeAddress || data.shopAddress || prev.storeAddress,
          storePhone: data.storePhone || data.shopPhone || prev.storePhone,
          storeEmail: data.storeEmail || data.shopEmail || prev.storeEmail,
          storeHours: data.storeHours || data.shopHours || prev.storeHours,
          shippingPolicy: data.shippingPolicy ?? prev.shippingPolicy,
          returnPolicy: data.returnPolicy ?? prev.returnPolicy,
          giftGuide: (data.giftGuide || data.shoppingGuide) ?? prev.giftGuide
        }));
      }
      setIsSettingsLoaded(true);
    }, (error) => {
      console.error("Error loading settings:", error);
      handleFirestoreError(error, OperationType.GET, "settings/global");
      setIsSettingsLoaded(true); // Allow UI to show even if settings fail
    });

    // Real-time reviews
    const unsubReviews = onSnapshot(collection(db, "reviews"), (snapshot) => {
      const reviewsData = snapshot.docs.map(doc => {
        const d = doc.data() || {};
        return {
          id: doc.id,
          ...d,
          rating: Number(d.rating) || 5,
          comment: typeof d.comment === 'string' ? d.comment : String(d.comment || ''),
          userName: typeof d.userName === 'string' ? d.userName : String(d.userName || 'Khách hàng')
        };
      }).filter((r) => !isTestReviewRecord(r));
      setAllReviews(reviewsData);
      setHasLoadedReviews(true);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, "reviews");
    });

    // Real-time staff role groups
    const unsubStaffRoleGroups = onSnapshot(doc(db, "settings", "staff_role_groups"), (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        if (Array.isArray(data?.groups)) {
          setStaffRoleGroups(data.groups);
          try {
            safeSetItem('shop_custom_role_groups_v4', JSON.stringify(data.groups));
          } catch {
            /* ignore */
          }
        }
      }
    }, (error) => {
      console.warn("Staff role groups listener note:", error);
    });

    // Real-time shipping config (bao gồm địa chỉ lấy hàng của shop & bảng phí khoảng cách / khu vực)
    const unsubShippingConfig = onSnapshot(doc(db, "settings", "shipping_config"), (snapshot) => {
      if (snapshot.exists()) {
        const merged = mergeShippingConfig(snapshot.data());
        setShippingConfig(merged);
        try {
          safeSetItem('shop_shipping_config', JSON.stringify(merged));
          if (merged.pickupAddress) {
            safeSetItem('shop_pickup_address', JSON.stringify(merged.pickupAddress));
          }
        } catch {
          /* ignore */
        }
      }
    }, (error) => {
      console.warn("Shipping config listener note:", error);
    });

    // Real-time coin settings, greeting cards config, and tier thresholds
    const unsubCoinSettings = onSnapshot(doc(db, "settings", "coin_settings"), (snapshot) => {
      if (snapshot.exists()) {
        const normalized = normalizeCoinSettings(snapshot.data() as any);
        setCoinSettings(normalized);
        try {
          safeSetItem('shop_coin_settings', JSON.stringify(normalized));
        } catch {
          /* ignore */
        }
      }
    }, () => {});

    const unsubGreetingConfig = onSnapshot(doc(db, "settings", "greeting_cards_config"), (snapshot) => {
      if (snapshot.exists()) {
        const normalized = normalizeGreetingCardsConfig(snapshot.data() as any);
        setGreetingConfig(normalized);
        try {
          safeSetItem('shop_greeting_cards_config', JSON.stringify(normalized));
        } catch {
          /* ignore */
        }
      }
    }, () => {});

    const unsubTierThresholds = onSnapshot(doc(db, "settings", "tier_thresholds"), (snapshot) => {
      if (snapshot.exists()) {
        const d = snapshot.data() as any;
        const normalized: TierThresholds = {
          silverMin: Number(d?.silverMin) || DEFAULT_TIER_THRESHOLDS.silverMin,
          goldMin: Number(d?.goldMin) || DEFAULT_TIER_THRESHOLDS.goldMin,
          diamondMin: Number(d?.diamondMin) || DEFAULT_TIER_THRESHOLDS.diamondMin
        };
        setTierThresholds(normalized);
        try {
          safeSetItem('shop_tier_thresholds', JSON.stringify(normalized));
        } catch {
          /* ignore */
        }
      }
    }, () => {});

    return () => {
      unsubProducts();
      unsubCategories();
      unsubSettings();
      unsubReviews();
      unsubStaffRoleGroups();
      unsubShippingConfig();
      unsubCoinSettings();
      unsubGreetingConfig();
      unsubTierThresholds();
    };
  }, []);

  // Fallback safety timer: tránh treo giao diện nếu settings/Firebase phản hồi chậm, không cắt ngang onAuthStateChanged sớm
  useEffect(() => {
    const settingsTimer = setTimeout(() => {
      setIsSettingsLoaded(true);
    }, 1200);
    const authTimer = setTimeout(() => {
      setIsAuthReady(true);
    }, 6000);
    return () => {
      clearTimeout(settingsTimer);
      clearTimeout(authTimer);
    };
  }, []);

  // Validate Connection to Firestore per Firebase Skill guidelines
  useEffect(() => {
    async function testConnection() {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch (error) {
        if (error instanceof Error && error.message.includes('the client is offline')) {
          console.warn("Please check your Firebase configuration or network status.");
        }
      }
    }
    testConnection();
  }, []);

  // Loại bỏ hoàn toàn đơn mẫu, đơn Test Bank QR và khách hàng test (như Nguyễn Văn Test)
  const isTestBankQrOrder = useCallback((o: any) => {
    return isTestOrSampleOrder(o);
  }, []);

  // Check if an order is valid (has valid items, positive total, customer info, and is not Test Bank QR/sample or unpaid draft)
  const isOrderValid = useCallback((o: any) => {
    if (!o || !o.id) return false;
    if (isTestBankQrOrder(o)) return false;
    if (o.isPendingPayment === true || o.orderCreated === false || o.paymentStatus === 'unpaid') return false;
    if (typeof o.status === 'string' && o.status.toLowerCase().startsWith('chưa thanh toán')) return false;
    // Check items array
    if (!o.items || !Array.isArray(o.items) || o.items.length === 0) return false;
    const hasValidItem = o.items.some((it: any) => it && (it.product?.name || it.name) && (Number(it.quantity) > 0));
    if (!hasValidItem) return false;
    // Check total
    const totalVal = Number(o.total);
    if (isNaN(totalVal) || totalVal <= 0) return false;
    // Check customer info
    if (!o.customer || (!o.customer.name && !o.customer.phone)) return false;
    return true;
  }, [isTestBankQrOrder]);

  useEffect(() => {
    if (user) {
      const q = isShopManager(user) 
        ? collection(db, "orders")
        : query(collection(db, "orders"), where("userId", "==", user.uid));
      
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const ordersData = snapshot.docs.map(doc => {
          const data = doc.data() as any || {};
          const orderCode = data.orderCode || (doc.id.startsWith('HNCB-') ? doc.id : `HNCB-${doc.id.slice(0, 6).toUpperCase()}`);
          return {
            id: doc.id,
            ...data,
            orderCode,
            total: Number(data.total) || 0,
            shipping: Number(data.shipping) || 0,
            discount: Number(data.discount) || 0,
            coinsUsed: Number(data.coinsUsed) || 0,
            items: Array.isArray(data.items) ? data.items : []
          };
        });
        ordersData.sort((a: any, b: any) => toSafeMs(b.createdAt) - toSafeMs(a.createdAt));
        
        // Filter out invalid & Test Bank QR orders for both admin and customer views
        const validOrders = ordersData.filter(isOrderValid);
        setOrders(validOrders);

        // If manager/admin, automatically clean invalid or Test Bank QR orders from Firestore
        if (isShopManager(user) && auth.currentUser) {
          const invalidOrders = ordersData.filter(o => !isOrderValid(o));
          if (invalidOrders.length > 0) {
            invalidOrders.forEach(inv => {
              deleteDoc(doc(db, "orders", inv.id)).catch(err => {
                console.warn("Auto-deleted invalid order:", inv.id, err);
              });
            });
          }
        }
      }, (error) => {
        handleFirestoreError(error, OperationType.LIST, "orders");
      });
      return () => unsubscribe();
    } else {
      setOrders([]);
    }
  }, [user, isShopManager, isOrderValid]);

  const revokedUidDeletedAtMap = useMemo(() => {
    const map = new Map<string, number>();
    (revokedCustomerAccounts || []).forEach((r: any) => {
      const uid = String(r?.uid || '').trim();
      if (!uid || uid === 'guest') return;
      const ms = toSafeMs(r?.deletedAt);
      const prev = map.get(uid) || 0;
      if (ms >= prev) map.set(uid, ms);
    });
    return map;
  }, [revokedCustomerAccounts]);

  const activeUserMapForOrders = useMemo(() => {
    const map = new Map<string, any>();
    (customerUsers || []).forEach((u: any) => {
      const uid = String(u?.uid || '').trim();
      const id = String(u?.id || '').trim();
      if (uid) map.set(uid, u);
      if (id) map.set(id, u);
    });
    return map;
  }, [customerUsers]);

  const isOrphanedAdminOrder = useCallback((o: any) => {
    if (!o) return true;
    const uid = String(o.userId || '').trim();
    if (!uid || uid === 'guest' || (o.isGuest === true && uid === 'guest')) {
      return false;
    }
    const orderCreatedMs = toSafeMs(o.createdAt);
    if (revokedUidDeletedAtMap.has(uid)) {
      const deletedMs = revokedUidDeletedAtMap.get(uid) || 0;
      if (!deletedMs || !orderCreatedMs || orderCreatedMs <= deletedMs) {
        return true;
      }
    }
    if (customerUsersLoaded) {
      const matchedUser = activeUserMapForOrders.get(uid);
      if (!matchedUser) {
        return true;
      }
      if (matchedUser.hasCustomerProfile === false) {
        const profileDeletedMs = toSafeMs(matchedUser.customerDeletedAt);
        if (!profileDeletedMs || !orderCreatedMs || orderCreatedMs <= profileDeletedMs) {
          return true;
        }
      }
    }
    return false;
  }, [revokedUidDeletedAtMap, customerUsersLoaded, activeUserMapForOrders]);

  const activeOrdersForAdmin = useMemo(() => {
    return orders.filter(o => !isOrphanedAdminOrder(o));
  }, [orders, isOrphanedAdminOrder]);

  useEffect(() => {
    if (!isAdminView || !user || !isShopManager(user) || !customerUsersLoaded || customerUsers.length === 0 || !auth.currentUser) return;
    const orphaned = orders.filter(o => {
      if (!isOrphanedAdminOrder(o)) return false;
      const createdMs = toSafeMs(o.createdAt);
      return !createdMs || (Date.now() - createdMs) > 15000;
    });
    if (orphaned.length === 0) return;
    orphaned.forEach((o: any) => {
      deleteDoc(doc(db, "orders", String(o.id))).catch(() => {});
    });
  }, [isAdminView, user, isShopManager, customerUsersLoaded, customerUsers.length, orders, isOrphanedAdminOrder]);

  useEffect(() => {
    if (user) {
      const q = isShopManager(user) 
        ? collection(db, "return_requests")
        : query(collection(db, "return_requests"), where("userId", "==", user.uid));
      
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const returnRequestsData = snapshot.docs.map(doc => {
          const d = doc.data() || {};
          return {
            id: doc.id,
            ...d,
            refundAmount: Number(d.refundAmount) || 0,
            items: Array.isArray(d.items) ? d.items : []
          };
        });
        returnRequestsData.sort((a: any, b: any) => toSafeMs(b.createdAt) - toSafeMs(a.createdAt));
        const validReturnRequests = returnRequestsData.filter((r: any) => !isTestReturnRequest(r));
        setReturnRequests(validReturnRequests);

        if (isShopManager(user) && auth.currentUser) {
          const testReturnRequests = returnRequestsData.filter((r: any) => isTestReturnRequest(r));
          testReturnRequests.forEach((tr: any) => {
            deleteDoc(doc(db, "return_requests", tr.id)).catch(() => {});
          });
        }
      }, (error) => {
        handleFirestoreError(error, OperationType.LIST, "return_requests");
      });
      return () => unsubscribe();
    } else {
      setReturnRequests([]);
    }
  }, [user, isShopManager]);

  // Dọn dẹp mọi bản ghi test (Nguyễn Văn Test, Test Bank QR, mẫu thử) trên Firestore và bộ nhớ tạm khi quản lý truy cập
  useEffect(() => {
    if (!user || !isShopManager(user)) return;

    // Dọn dẹp localStorage cache nếu còn sót tên test
    try {
      const guestOrders = safeGetJsonArray<any>('hanachibi_guest_orders', [], isPlainObject);
      const cleanedGuestOrders = guestOrders.filter((go: any) => !isTestOrSampleOrder(go));
      if (cleanedGuestOrders.length !== guestOrders.length) {
        safeSetItem('hanachibi_guest_orders', JSON.stringify(cleanedGuestOrders));
      }
      const savedCards = safeGetJsonArray<any>('shop_customer_cards', [], isPlainObject);
      const cleanedCards = savedCards.filter((c: any) => !isTestCustomerName(c?.recipientName) && !isTestCustomerEmail(c?.recipientAccount));
      if (cleanedCards.length !== savedCards.length) {
        safeSetItem('shop_customer_cards', JSON.stringify(cleanedCards));
      }
    } catch {
      /* ignore local cleanup errors */
    }

    if (!auth.currentUser) return;

    getDocs(collection(db, "pending_payments"))
      .then((snapshot) => {
        snapshot.docs.forEach((d) => {
          const data = { id: d.id, ...(d.data() as any) };
          if (isTestBankQrOrder(data)) {
            deleteDoc(doc(db, "pending_payments", d.id)).catch(() => {});
          }
        });
      })
      .catch(() => {});

    getDocs(collection(db, "reviews"))
      .then((snapshot) => {
        snapshot.docs.forEach((d) => {
          const data = { id: d.id, ...(d.data() as any) };
          if (isTestReviewRecord(data)) {
            deleteDoc(doc(db, "reviews", d.id)).catch(() => {});
          }
        });
      })
      .catch(() => {});

    getDocs(collection(db, "users"))
      .then((snapshot) => {
        snapshot.docs.forEach((d) => {
          if (d.id === user.uid) return;
          const data = { id: d.id, ...(d.data() as any) };
          if (isTestUserRecord(data)) {
            deleteDoc(doc(db, "users", d.id)).catch(() => {});
          }
        });
      })
      .catch(() => {});

    deleteDoc(doc(db, "categories", "cat-1776615525691")).catch(() => {});
  }, [user, isShopManager, isTestBankQrOrder]);

  // Tải nhật ký hoạt động thật của nhân viên cho mục Doanh thu -> Theo nhân viên
  useEffect(() => {
    if (!isAdminView || adminTab !== 'stats' || !user || !isShopManager(user)) return;
    const unsubscribe = onSnapshot(
      collection(db, "activity_logs"),
      (snapshot) => {
        const logs = snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as any) }));
        logs.sort((a: any, b: any) => toSafeMs(b.timestamp) - toSafeMs(a.timestamp));
        setStaffActivityLogs(logs);
      },
      () => {
        getDocs(collection(db, "activity_logs"))
          .then((snap) => {
            const logs = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }));
            logs.sort((a: any, b: any) => toSafeMs(b.timestamp) - toSafeMs(a.timestamp));
            setStaffActivityLogs(logs);
          })
          .catch(() => {});
      }
    );
    return () => unsubscribe();
  }, [isAdminView, adminTab, user, isShopManager]);
  const [vouchers, setVouchers] = useState<any[]>(DEFAULT_INITIAL_VOUCHERS);
  const [showVoucherModal, setShowVoucherModal] = useState(false);

  // Flash Sale persistence helpers
  const DEFAULT_FS_HOURS = 2;
  const DEFAULT_FS_MINS = 45;

  const computeTimeRemaining = (endTimeStr?: any, autoRepeat = true, durationHours = 2, durationMinutes = 45) => {
    if (!endTimeStr) return { hours: durationHours, minutes: durationMinutes, seconds: 0, isExpired: false };
    const endMs = toSafeMs(endTimeStr);
    if (!endMs) return { hours: durationHours, minutes: durationMinutes, seconds: 0, isExpired: false };
    const now = Date.now();
    let diff = endMs - now;
    if (diff <= 0) {
      if (autoRepeat) {
        const durMins = (durationHours || 2) * 60 + (durationMinutes !== undefined ? durationMinutes : 45);
        const durMs = Math.max(5 * 60 * 1000, durMins * 60 * 1000);
        const cycles = Math.floor(Math.abs(diff) / durMs) + 1;
        const nextEndMs = endMs + cycles * durMs;
        diff = nextEndMs - now;
      } else {
        return { hours: 0, minutes: 0, seconds: 0, isExpired: true };
      }
    }
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((diff % (1000 * 60)) / 1000);
    return { hours, minutes, seconds, isExpired: false };
  };

  const getInitialFlashSaleConfig = () => {
    if (typeof window !== 'undefined') {
      try {
        const stored = safeGetItem("hanachibi_flash_sale_config");
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && parsed.endTime) {
            const endMs = toSafeMs(parsed.endTime);
            if (endMs > 0) {
              if (parsed.autoRepeat === false && endMs <= Date.now()) {
                parsed.isActive = false;
              }
              return parsed;
            }
          }
        }
        const storedEndTime = safeGetItem("hanachibi_flash_sale_endTime");
        if (storedEndTime) {
          const endMs = toSafeMs(storedEndTime);
          if (endMs > 0) {
            const isPassed = endMs <= Date.now();
            return {
              isActive: !isPassed,
              title: "FLASH SALE GIÁ SỐC ⚡",
              durationHours: DEFAULT_FS_HOURS,
              durationMinutes: DEFAULT_FS_MINS,
              endTime: storedEndTime,
              autoRepeat: true,
              repeatIntervalHours: 2,
              lastResetAt: new Date().toISOString()
            };
          }
        }
      } catch (err) {
        console.warn("Lỗi đọc flash sale config từ storage:", err);
      }
    }

    const initialEnd = new Date(Date.now() + (DEFAULT_FS_HOURS * 60 + DEFAULT_FS_MINS) * 60 * 1000).toISOString();
    if (typeof window !== 'undefined') {
      try {
        safeSetItem("hanachibi_flash_sale_endTime", initialEnd);
      } catch (err) {
        console.warn("Lỗi lưu endTime ban đầu:", err);
      }
    }
    return {
      isActive: true,
      title: "FLASH SALE GIÁ SỐC ⚡",
      durationHours: DEFAULT_FS_HOURS,
      durationMinutes: DEFAULT_FS_MINS,
      endTime: initialEnd,
      autoRepeat: true,
      repeatIntervalHours: 2,
      lastResetAt: new Date().toISOString()
    };
  };

  // Flash Sale state & Real-time configuration
  const [flashSaleConfig, setFlashSaleConfig] = useState(() => getInitialFlashSaleConfig());
  const [flashSales, setFlashSales] = useState<any[]>([]);
  const [newFlashSale, setNewFlashSale] = useState({
    productId: "",
    flashPrice: 0,
    saleQuantity: 20,
    startTime: "",
    endTime: ""
  });
  const [isAddingFlashSale, setIsAddingFlashSale] = useState(false);
  const [isFlashSaleSettingsModalOpen, setIsFlashSaleSettingsModalOpen] = useState(false);
  const [editingFlashSaleItem, setEditingFlashSaleItem] = useState<any | null>(null);
  const [showAllFlashSalesModal, setShowAllFlashSalesModal] = useState(false);
  const [statsPeriod, setStatsPeriod] = useState<'7days' | 'monthly'>('7days');
  const [flashSaleSyncTick, setFlashSaleSyncTick] = useState(0);
  const [flashSaleClockKey, setFlashSaleClockKey] = useState(() => Math.floor(Date.now() / 60000));

  useEffect(() => {
    const handleSync = () => setFlashSaleSyncTick(t => t + 1);
    window.addEventListener('shop_flashsale_updated', handleSync);
    window.addEventListener('storage', handleSync);
    return () => {
      window.removeEventListener('shop_flashsale_updated', handleSync);
      window.removeEventListener('storage', handleSync);
    };
  }, []);

  // Sync Flash Sale Configuration from Firestore
  useEffect(() => {
    const unsubFlashSaleConfig = onSnapshot(doc(db, "settings", "flash_sale"), (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data() || {};
        setFlashSaleConfig(prev => {
          const parsedEndDate = toSafeDate(data.endTime);
          const rawEndTime = parsedEndDate ? parsedEndDate.toISOString() : (typeof data.endTime === 'string' ? data.endTime : prev.endTime);
          const rawAutoRepeat = data.autoRepeat !== undefined ? Boolean(data.autoRepeat) : prev.autoRepeat;

          const resolvedModes = resolveFlashSaleModes({ ...prev, ...data });
          const updated = {
            ...prev,
            ...data,
            isActive: resolvedModes.periodicEnabled || resolvedModes.eventsEnabled,
            isMasterEnabled: resolvedModes.isAllModesEnabled,
            periodicEnabled: resolvedModes.periodicEnabled,
            eventsEnabled: resolvedModes.eventsEnabled,
            activeMode: resolvedModes.activeMode,
            autoRepeat: rawAutoRepeat,
            durationHours: Number(data.durationHours) || prev.durationHours || 2,
            durationMinutes: data.durationMinutes !== undefined ? (Number(data.durationMinutes) || 0) : (prev.durationMinutes || 45),
            endTime: rawEndTime
          };
          if (typeof window !== 'undefined') {
            try {
              safeSetItem("hanachibi_flash_sale_config", JSON.stringify(updated));
              if (updated.endTime) {
                safeSetItem("hanachibi_flash_sale_endTime", updated.endTime);
              }
              if (data.dailySlots && Array.isArray(data.dailySlots)) {
                safeSetItem('shop_flashsale_daily_slots', JSON.stringify(data.dailySlots));
              }
              if (data.events && Array.isArray(data.events)) {
                safeSetItem('shop_flashsale_events', JSON.stringify(data.events));
              }
              safeSetItem('shop_flashsale_master_enabled', String(resolvedModes.isAllModesEnabled));
              safeSetItem('shop_flashsale_periodic_enabled', String(resolvedModes.periodicEnabled));
              safeSetItem('shop_flashsale_events_enabled', String(resolvedModes.eventsEnabled));
              safeSetItem('shop_flashsale_active_mode', resolvedModes.activeMode);
              window.dispatchEvent(new CustomEvent('shop_flashsale_updated'));
            } catch (err) {
              console.warn("Lỗi lưu flash sale config vào storage:", err);
            }
          }
          return updated;
        });
      } else {
        // If settings/flash_sale doc does NOT exist yet in Firestore, and current user is admin in seller mode, seed it!
        if (isShopAdmin(user)) {
          const initial = getInitialFlashSaleConfig();
          setDoc(doc(db, "settings", "flash_sale"), initial, { merge: true }).catch(() => {});
        }
      }
    }, (error) => {
      console.warn("Flash sale config sync warning:", error);
    });
    return () => unsubFlashSaleConfig();
  }, [user, isShopAdmin]);

  // Sync vouchers from Firestore
  useEffect(() => {
    const unsubVouchers = onSnapshot(collection(db, "vouchers"), (snapshot) => {
      if (!snapshot.empty) {
        const seenCodes = new Set<string>();
        const vouchersData: any[] = [];
        snapshot.docs.forEach(docSnap => {
          const d = docSnap.data() || {};
          const codeStr = (typeof d.code === 'string' ? d.code : String(d.code || '')).trim().toUpperCase();
          if (codeStr && seenCodes.has(codeStr)) return;
          if (codeStr) seenCodes.add(codeStr);
          vouchersData.push({
            id: docSnap.id,
            ...d,
            voucherType: getVoucherCategory(d),
            code: codeStr,
            name: typeof d.name === 'string' ? d.name : String(d.name || ''),
            discount: Number(d.discount) || 0,
            discountPercent: Number(d.discountPercent) || 0,
            maxDiscount: Number(d.maxDiscount) || 0,
            minOrder: Number(d.minOrder) || 0,
            maxUsage: Number(d.maxUsage) || 100,
            usedCount: Number(d.usedCount) || 0,
            maxUsagePerCustomer: Math.max(1, Number(d.maxUsagePerCustomer) || 1),
            applicableCategories: Array.isArray(d.applicableCategories) ? d.applicableCategories : ['all'],
            applicablePayments: Array.isArray(d.applicablePayments) ? d.applicablePayments : ['all']
          });
        });
        setVouchers(vouchersData);
      }
    }, (error) => {
      console.warn("Vouchers sync warning:", error);
    });
    return () => unsubVouchers();
  }, []);

  // Sync flash sales from Firestore
  useEffect(() => {
    const unsubFlashSales = onSnapshot(collection(db, "flash_sales"), (snapshot) => {
      const flashData = snapshot.docs.map(doc => {
        const d = doc.data() || {};
        return {
          id: doc.id,
          ...d,
          flashPrice: Number(d.flashPrice) || 0,
          originalPrice: Number(d.originalPrice) || 0,
          saleQuantity: Number(d.saleQuantity) || 0,
          soldCount: Number(d.soldCount) || 0
        };
      });
      setFlashSales(flashData);
    }, (error) => {
      console.warn("Flash sales sync warning:", error);
    });
    return () => unsubFlashSales();
  }, []);

  const [selectedOrderStatus, setSelectedOrderStatus] = useState("Tất cả");
  const [loginForm, setLoginForm] = useState({ 
    email: "", 
    password: "", 
    name: "", 
    confirmPassword: "", 
    phone: "", 
    identifier: "",
    lastName: "",
    firstName: ""
  });
  const [resetPasswordState, setResetPasswordState] = useState<{
    oobCode: string;
    email: string;
    verified: boolean;
    verifying: boolean;
    error: string;
  } | null>(null);
  const [newPasswordInputReset, setNewPasswordInputReset] = useState("");
  const [confirmNewPasswordInputReset, setConfirmNewPasswordInputReset] = useState("");
  const [showNewPasswordReset, setShowNewPasswordReset] = useState(false);
  const [showConfirmNewPasswordReset, setShowConfirmNewPasswordReset] = useState(false);
  const [isSubmittingNewPassword, setIsSubmittingNewPassword] = useState(false);

  // ===================== OTP REGISTRATION STATE =====================
  const [regStep, setRegStep] = useState<'form' | 'verify_otp' | 'set_password'>('form');
  const [regOtpVerified, setRegOtpVerified] = useState<boolean>(false);
  const [, setRegOtpCode] = useState<string>("");
  const [regOtpExpiresAt, setRegOtpExpiresAt] = useState<number>(0);
  const [regCountdown, setRegCountdown] = useState<number>(0);
  const [regResendCountdown, setRegResendCountdown] = useState<number>(0);
  const [regOtpInput, setRegOtpInput] = useState<string>("");
  const [isVerifyingRegOtp, setIsVerifyingRegOtp] = useState<boolean>(false);
  const [isSendingSmsOtp, setIsSendingSmsOtp] = useState<boolean>(false);
  const [isAuthSubmitting, setIsAuthSubmitting] = useState<boolean>(false);
  const [changePwdOtpInput, setChangePwdOtpInput] = useState<string>("");
  const [changePwdOtpSent, setChangePwdOtpSent] = useState<boolean>(false);
  const [changePwdOtpCountdown, setChangePwdOtpCountdown] = useState<number>(0);
  const [changePwdResendCountdown, setChangePwdResendCountdown] = useState<number>(0);
  const [isSendingChangePwdOtp, setIsSendingChangePwdOtp] = useState<boolean>(false);
  const [isChangingPassword, setIsChangingPassword] = useState<boolean>(false);
  const [changePwdOtpSimulator, setChangePwdOtpSimulator] = useState<{
    show: boolean;
    target: string;
    code: string;
    message: string;
  } | null>(null);
  const [pendingGoogleConflict, setPendingGoogleConflict] = useState<{
    gUser: any;
    gEmail: string;
  } | null>(null);

  // ===================== OTP FORGOT PASSWORD STATE =====================
  const [forgotStep, setForgotStep] = useState<'input' | 'select_method' | 'verify_otp' | 'new_password'>('input');
  const [forgotIdentifier, setForgotIdentifier] = useState<string>("");
  const [forgotAccount, setForgotAccount] = useState<{ email: string; phone?: string; name?: string; uid?: string } | null>(null);
  const [forgotMethod, setForgotMethod] = useState<'email' | 'phone'>('email');
  const [forgotOtpCode, setForgotOtpCode] = useState<string>("");
  const [forgotOtpExpiresAt, setForgotOtpExpiresAt] = useState<number>(0);
  const [forgotCountdown, setForgotCountdown] = useState<number>(0);
  const [forgotResendCountdown, setForgotResendCountdown] = useState<number>(0);
  const [forgotOtpInput, setForgotOtpInput] = useState<string>("");
  const [forgotOtpVerified, setForgotOtpVerified] = useState<boolean>(false);
  const [forgotOtpVerifiedAt, setForgotOtpVerifiedAt] = useState<number>(0);
  const [forgotNewPassword, setForgotNewPassword] = useState<string>("");
  const [forgotConfirmNewPassword, setForgotConfirmNewPassword] = useState<string>("");
  const [showForgotNewPassword, setShowForgotNewPassword] = useState<boolean>(false);
  const [showForgotConfirmPassword, setShowForgotConfirmPassword] = useState<boolean>(false);
  const [isSearchingAccount, setIsSearchingAccount] = useState<boolean>(false);
  const [isSubmittingForgotNewPwd, setIsSubmittingForgotNewPwd] = useState<boolean>(false);

  // ===================== OTP SIMULATOR BANNER =====================
  const [otpSimulator, setOtpSimulator] = useState<{
    show: boolean;
    title: string;
    target: string;
    code: string;
    message?: string;
    type: 'register' | 'forgot';
    method: 'email' | 'phone';
  } | null>(null);

  // Helper format countdown timer (mm:ss)
  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  // Helper password hashing for verified reset synchronization
  const safeHashPassword = async (pwd: string): Promise<string> => {
    try {
      if (typeof window !== 'undefined' && window.crypto && window.crypto.subtle) {
        const enc = new TextEncoder();
        const hashBuf = await window.crypto.subtle.digest("SHA-256", enc.encode("hanachibi_salt_" + pwd));
        return Array.from(new Uint8Array(hashBuf)).map(b => b.toString(16).padStart(2, '0')).join('');
      }
    } catch (e) {
      console.warn("Crypto subtle fallback", e);
    }
    let h = 0x811c9dc5;
    for (let i = 0; i < pwd.length; i++) {
      h ^= pwd.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return "fb_" + (h >>> 0).toString(16);
  };

  // Helper to mask sensitive information
  const maskEmail = (emailStr: string) => {
    if (!emailStr || !emailStr.includes('@')) return emailStr;
    const [name, domain] = emailStr.split('@');
    if (name.length <= 2) return `${name}***@${domain}`;
    return `${name.slice(0, 2)}****${name.slice(-1)}@${domain}`;
  };

  const maskPhone = (phoneStr: string) => {
    if (!phoneStr) return "";
    const clean = phoneStr.replace(/\D/g, '');
    if (clean.length <= 4) return clean;
    return `${clean.slice(0, 3)}****${clean.slice(-3)}`;
  };

  // Countdown timer effect
  useEffect(() => {
    if (
      regCountdown <= 0 &&
      regResendCountdown <= 0 &&
      forgotCountdown <= 0 &&
      forgotResendCountdown <= 0 &&
      changePwdOtpCountdown <= 0 &&
      changePwdResendCountdown <= 0
    ) {
      return;
    }
    const timer = setInterval(() => {
      setRegCountdown(prev => (prev > 0 ? prev - 1 : 0));
      setRegResendCountdown(prev => (prev > 0 ? prev - 1 : 0));
      setForgotCountdown(prev => (prev > 0 ? prev - 1 : 0));
      setForgotResendCountdown(prev => (prev > 0 ? prev - 1 : 0));
      setChangePwdOtpCountdown(prev => (prev > 0 ? prev - 1 : 0));
      setChangePwdResendCountdown(prev => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [regCountdown, regResendCountdown, forgotCountdown, forgotResendCountdown, changePwdOtpCountdown, changePwdResendCountdown]);

  useEffect(() => {
    // Tự động chuyển đến màn hình đặt lại mật khẩu khi người dùng nhấp vào link trong email
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const mode = urlParams.get('mode');
      const oobCode = urlParams.get('oobCode');

      if (mode === 'resetPassword' && oobCode) {
        setShowLogin(true);
        setAuthMode('reset_password');
        setResetPasswordState({
          oobCode,
          email: '',
          verified: false,
          verifying: true,
          error: ''
        });

        verifyPasswordResetCode(auth, oobCode)
          .then((userEmail) => {
            setResetPasswordState({
              oobCode,
              email: userEmail,
              verified: true,
              verifying: false,
              error: ''
            });
          })
          .catch((err: any) => {
            console.error("Lỗi xác minh mã đổi mật khẩu:", err);
            let errorMsg = 'Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn. Vui lòng gửi lại yêu cầu!';
            if (err.code === 'auth/expired-action-code') {
              errorMsg = 'Liên kết đặt lại mật khẩu đã hết hạn. Vui lòng gửi lại yêu cầu đổi mật khẩu mới!';
            } else if (err.code === 'auth/invalid-action-code') {
              errorMsg = 'Liên kết này đã được sử dụng hoặc không hợp lệ!';
            }
            setResetPasswordState({
              oobCode,
              email: '',
              verified: false,
              verifying: false,
              error: errorMsg
            });
          });
      }
    } catch (e) {
      console.error("Lỗi phân tích URL reset password:", e);
    }
  }, []);
  const [showOrderTracking, setShowOrderTracking] = useState(false);
  const [orderTrackingInput, setOrderTrackingInput] = useState("");
  const [orderTrackingResults, setOrderTrackingResults] = useState<any[]>([]);
  const [orderTrackingPendingResults, setOrderTrackingPendingResults] = useState<any[]>([]);
  const [isSearchingOrder, setIsSearchingOrder] = useState(false);
  const [hasSearchedOrder, setHasSearchedOrder] = useState(false);
  const [accountLinkedNotice, setAccountLinkedNotice] = useState<string>("");
  const [trackingVerification, setTrackingVerification] = useState<GuestTrackingVerificationState | null>(null);
  const [verifiedTrackingPhones, setVerifiedTrackingPhones] = useState<string[]>([]);
  const [lastPlacedOrderCode, setLastPlacedOrderCode] = useState<string>("");
  const [authError, setAuthError] = useState("");
  const [timeLeft, setTimeLeft] = useState<{ hours: number; minutes: number; seconds: number; isExpired?: boolean }>(() => 
    computeTimeRemaining(flashSaleConfig.endTime, flashSaleConfig.autoRepeat, flashSaleConfig.durationHours, flashSaleConfig.durationMinutes)
  );
  const [adminOrderSearch, setAdminOrderSearch] = useState("");
  const [showCancelModal, setShowCancelModal] = useState<{ orderId: string, type: 'admin' | 'customer' } | null>(null);
  const [cancelStep, setCancelStep] = useState<'confirm' | 'reason' | 'products' | 'quick_edit_address' | 'quick_edit_items'>('confirm');
  const [cancelReason, setCancelReason] = useState("");
  const [cancellingOrder, setCancellingOrder] = useState<any>(null);
  const [quickEditOrderAddress, setQuickEditOrderAddress] = useState({ name: "", phone: "", province: "", district: "", ward: "", address: "" });
  const [quickEditOrderItems, setQuickEditOrderItems] = useState<any[]>([]);
  const [outOfStockItems, setOutOfStockItems] = useState<(string | number)[]>([]);
  const [showQR, setShowQR] = useState(false);
  const [activeBankPaymentOrder, setActiveBankPaymentOrder] = useState<any | null>(null);
  const [standaloneBankPaymentOrder, setStandaloneBankPaymentOrder] = useState<any | null>(null);
  const [isCheckingPaymentStatus, setIsCheckingPaymentStatus] = useState(false);
  const [activeAdminMenu, setActiveAdminMenu] = useState<number | null>(null);
  const [activeStatusMenu, setActiveStatusMenu] = useState<number | null>(null);

  useEffect(() => {
    if (!orders || orders.length === 0) return;
    setActiveBankPaymentOrder(prev => {
      if (!prev) return prev;
      const fresh = orders.find(o => String(o.id) === String(prev.id));
      return fresh || prev;
    });
    setStandaloneBankPaymentOrder(prev => {
      if (!prev) return prev;
      const fresh = orders.find(o => String(o.id) === String(prev.id));
      return fresh || prev;
    });
    setOrderDetail((prev: any) => {
      if (!prev) return prev;
      const fresh = orders.find(o => String(o.id) === String(prev.id));
      return fresh || prev;
    });
  }, [orders]);

  const trackedPendingPaymentId = useMemo(() => {
    const activeTarget = activeBankPaymentOrder || standaloneBankPaymentOrder;
    if (!activeTarget?.id) return null;
    const isUnpaidPending = Boolean(
      activeTarget.isPendingPayment || (activeTarget.paymentStatus === 'unpaid' && !activeTarget.orderCreated)
    );
    return isUnpaidPending ? String(activeTarget.id) : null;
  }, [activeBankPaymentOrder, standaloneBankPaymentOrder]);

  useEffect(() => {
    if (!trackedPendingPaymentId) return;
    const unsubPending = onSnapshot(doc(db, "pending_payments", trackedPendingPaymentId), async (snap) => {
      if (!snap.exists()) return;
      const pData = (snap.data() as any) || {};
      if (pData.paymentStatus === 'paid' && pData.orderCreated && pData.orderId) {
        let officialOrder: any = { id: pData.orderId, ...pData, status: 'Chờ lấy hàng', isPendingPayment: false };
        try {
          const ordSnap = await getDocFromServer(doc(db, "orders", String(pData.orderId)));
          if (ordSnap.exists()) {
            officialOrder = { id: ordSnap.id, ...ordSnap.data(), isPendingPayment: false };
          }
        } catch {
          /* keep merged payload */
        }
        const orderedIds = Array.isArray(pData.orderedCartItemIds) ? pData.orderedCartItemIds : [];
        if (pData.isDirectBuy) {
          setDirectBuyItem(null);
        } else if (orderedIds.length > 0) {
          setCart(prev => {
            const updated = prev.filter(item => !orderedIds.includes(getCartItemIdHelper(item)));
            if (!user) safeSetItem('hanachibi_cart_guest', JSON.stringify(updated));
            return updated;
          });
          setSelectedCartItems(prev => prev.filter(id => !orderedIds.includes(id)));
        }
        setActiveBankPaymentOrder(prev => (prev && String(prev.id) === trackedPendingPaymentId ? officialOrder : prev));
        setStandaloneBankPaymentOrder(prev => (prev && String(prev.id) === trackedPendingPaymentId ? officialOrder : prev));
        setOrderTrackingPendingResults(prev => prev.filter(p => String(p.id) !== trackedPendingPaymentId));
        showAlert(`🎉 Chuyển khoản thành công! Đơn hàng #${officialOrder.orderCode || pData.paymentCode} đã tự động duyệt sang "Chờ lấy hàng"!`, "success");
      }
    }, () => {});
    return () => unsubPending();
  }, [trackedPendingPaymentId, user, showAlert]);

  // User Profile Modal States
  const [showUserProfileModal, setShowUserProfileModal] = useState(false);
  const [userProfileTab, setUserProfileTab] = useState<'info' | 'tier' | 'password' | 'addresses'>('info');
  const [profileNameInput, setProfileNameInput] = useState("");
  const [profileLastNameInput, setProfileLastNameInput] = useState("");
  const [profileFirstNameInput, setProfileFirstNameInput] = useState("");
  const [profileEmailInput, setProfileEmailInput] = useState("");
  const [profilePhoneInput, setProfilePhoneInput] = useState("");
  const [profileBirthdayInput, setProfileBirthdayInput] = useState("");

  const isSyntheticPhoneEmail = useCallback((emailStr?: string) => {
    const e = (emailStr || "").toLowerCase().trim();
    return e.endsWith("@phone.hanachibi.vn") || e.endsWith("@phone.shopsinhvien.vn") || e.endsWith("@staff.shopsinhvien.vn");
  }, []);

  const isGoogleLoginCustomer = useMemo(() => {
    if (!user || user.portalMode === 'seller') return false;
    const isGoogleProvider = Boolean(auth.currentUser?.providerData?.some(p => p.providerId === 'google.com'));
    const isPhoneRegistered = user.registeredBy === 'phone' || isSyntheticPhoneEmail(user.email);
    return isGoogleProvider && !isPhoneRegistered;
  }, [user, isSyntheticPhoneEmail]);

  useEffect(() => {
    if (isGoogleLoginCustomer && userProfileTab === 'password') {
      setUserProfileTab('info');
    }
  }, [isGoogleLoginCustomer, userProfileTab]);

  useEffect(() => {
    if (user && showUserProfileModal) {
      setProfileNameInput(user.name || "");
      setProfileLastNameInput(user.lastName || "");
      setProfileFirstNameInput(user.firstName || "");
      setProfileEmailInput(
        user.customEmail || (!isSyntheticPhoneEmail(user.email) ? (user.email || "") : "")
      );
      setProfilePhoneInput(user.phone || "");
      setProfileBirthdayInput(user.birthday || "");
    } else if (!showUserProfileModal) {
      setChangePwdOtpSimulator(null);
    }
  }, [user, showUserProfileModal, isSyntheticPhoneEmail]);

  useEffect(() => {
    if (isAdminView && showUserProfileModal) {
      setShowUserProfileModal(false);
    }
  }, [isAdminView, showUserProfileModal]);

  // Pink Panther AI Assistant States
  const [showPinkPantherAssistant, setShowPinkPantherAssistant] = useState(false);
  const [aiAssistantMessages, setAiAssistantMessages] = useState<Array<{ role: 'user' | 'assistant'; text: string; time?: string; products?: Product[] }>>([
    {
      role: 'assistant',
      text: 'Chào bạn iu nha! 🐾 Mình là Pink Panther - Trợ lý mua sắm & tư vấn của Shop Sinh Viên nè ✨ Bạn cần tìm bút viết, sổ tay, combo học tập tiết kiệm hay cần hỗ trợ gì cứ nhắn mình nhé! 🌸🎒',
      time: formatVietnamTime()
    }
  ]);
  const [aiAssistantInput, setAiAssistantInput] = useState("");
  const [isAiLoading, setIsAiLoading] = useState(false);
  const chatMessagesEndRef = useRef<HTMLDivElement>(null);
  const aiStreamIntervalRef = useRef<number | null>(null);
  const aiStreamAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (showPinkPantherAssistant) {
      chatMessagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [aiAssistantMessages, isAiLoading, showPinkPantherAssistant]);

  useEffect(() => {
    return () => {
      if (aiStreamIntervalRef.current) {
        window.clearInterval(aiStreamIntervalRef.current);
      }
      if (aiStreamAbortRef.current) {
        aiStreamAbortRef.current.abort();
      }
    };
  }, []);

  // Support Center Modal State (Footer Hỗ Trợ & Liên Hệ)
  const [showSupportModal, setShowSupportModal] = useState(false);
  const [supportInitialTab, setSupportInitialTab] = useState<SupportTab>('return_policy');
  const [voucherModalTab, setVoucherModalTab] = useState<'all' | 'product' | 'shipping'>('all');
  const [manualVoucherOverrides, setManualVoucherOverrides] = useState<{ product: boolean; shipping: boolean }>({
    product: false,
    shipping: false,
  });

  // Full Catalog Modal State (Footer Khám Phá: Sản phẩm mới, Bán chạy nhất, etc.)
  const [fullCatalogConfig, setFullCatalogConfig] = useState<{
    isOpen: boolean;
    type: 'newest' | 'best_selling' | 'combo' | 'gifts';
  }>({
    isOpen: false,
    type: 'newest'
  });

  // Logout Confirm Modal State
  const [showLogoutConfirmModal, setShowLogoutConfirmModal] = useState(false);
  const [oldPasswordInput, setOldPasswordInput] = useState("");
  const [newPasswordInput, setNewPasswordInput] = useState("");
  const [confirmNewPasswordInput, setConfirmNewPasswordInput] = useState("");
  const [showOldPassword, setShowOldPassword] = useState(false);
  const [showNewPasswordProfile, setShowNewPasswordProfile] = useState(false);
  const [showConfirmNewPasswordProfile, setShowConfirmNewPasswordProfile] = useState(false);
  const [showAddAddressModal, setShowAddAddressModal] = useState(false);
  const [newAddressForm, setNewAddressForm] = useState({ name: "", phone: "", province: "", district: "", ward: "", address: "", isDefault: false });
  const [newAddrDistricts, setNewAddrDistricts] = useState<any[]>([]);
  const [newAddrWards, setNewAddrWards] = useState<any[]>([]);
  const [loadingNewAddrLocations, setLoadingNewAddrLocations] = useState({ d: false, w: false });

  // Cascading address fetch for newAddressForm
  useEffect(() => {
    if (!newAddressForm.province) {
      setNewAddrDistricts([]);
      setNewAddrWards([]);
      return;
    }
    const fetchNewAddrDistricts = async () => {
      const p = provinces.find(item => item.name === newAddressForm.province);
      if (!p) return;
      setLoadingNewAddrLocations(prev => ({ ...prev, d: true }));
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);
      try {
        const res = await fetch(`https://provinces.open-api.vn/api/v1/p/${p.code}?depth=2`, { signal: controller.signal });
        clearTimeout(timeoutId);
        if (!res.ok) throw new Error(`HTTP status ${res.status}`);
        const data = await res.json();
        setNewAddrDistricts(data.districts || []);
      } catch {
        setNewAddrDistricts([
          { code: 1, name: "Quận / Huyện Trung tâm" },
          { code: 2, name: "Quận / Huyện Khu vực 1" },
          { code: 3, name: "Khác (ghi rõ trong địa chỉ)" }
        ]);
      } finally {
        setLoadingNewAddrLocations(prev => ({ ...prev, d: false }));
      }
    };
    fetchNewAddrDistricts();
  }, [newAddressForm.province, provinces]);

  useEffect(() => {
    if (!newAddressForm.district) {
      setNewAddrWards([]);
      return;
    }
    const fetchNewAddrWards = async () => {
      const d = newAddrDistricts.find(item => item.name === newAddressForm.district);
      if (!d || !d.code || d.code < 10) {
        setNewAddrWards([
          { code: 1, name: "Phường / Xã Trung tâm" },
          { code: 2, name: "Khác (ghi rõ trong địa chỉ)" }
        ]);
        return;
      }
      setLoadingNewAddrLocations(prev => ({ ...prev, w: true }));
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);
      try {
        const res = await fetch(`https://provinces.open-api.vn/api/v1/d/${d.code}?depth=2`, { signal: controller.signal });
        clearTimeout(timeoutId);
        if (!res.ok) throw new Error(`HTTP status ${res.status}`);
        const data = await res.json();
        setNewAddrWards(data.wards || []);
      } catch {
        setNewAddrWards([
          { code: 1, name: "Phường / Xã Trung tâm" },
          { code: 2, name: "Khác (ghi rõ trong địa chỉ)" }
        ]);
      } finally {
        setLoadingNewAddrLocations(prev => ({ ...prev, w: false }));
      }
    };
    fetchNewAddrWards();
  }, [newAddressForm.district, newAddrDistricts]);

  // Sync user profile inputs when user loads
  useEffect(() => {
    if (user) {
      if (user.name) setProfileNameInput(user.name);
      if (user.phone) setProfilePhoneInput(user.phone);
      if (user.lastName) {
        setProfileLastNameInput(user.lastName);
      } else if (user.name) {
        const parts = user.name.trim().split(' ');
        setProfileLastNameInput(parts.length > 1 ? parts.slice(0, -1).join(' ') : parts[0] || '');
      } else {
        setProfileLastNameInput('');
      }

      if (user.firstName) {
        setProfileFirstNameInput(user.firstName);
      } else if (user.name) {
        const parts = user.name.trim().split(' ');
        setProfileFirstNameInput(parts.length > 1 ? parts[parts.length - 1] : '');
      } else {
        setProfileFirstNameInput('');
      }

      if (user.birthday) setProfileBirthdayInput(user.birthday);
    }
  }, [user]);

  // Luôn đồng bộ địa chỉ mặc định khi tải lại trang, thoát khỏi Thông tin đặt hàng, hoặc thay đổi địa chỉ mặc định
  useEffect(() => {
    const wasOpen = prevShowCheckoutRef.current;
    prevShowCheckoutRef.current = showCheckout;

    const getDefaultAddress = () => {
      if (!user?.addresses || user.addresses.length === 0) return null;
      return user.addresses.find((a: any) => a.isDefault) || user.addresses[0];
    };

    const isTransition = wasOpen !== showCheckout;
    if (isTransition) {
      setShowAddressPicker(false);
      setManualVoucherOverrides({ product: false, shipping: false });
      safeRemoveItem('hanachibi_show_checkout');

      const defaultAddr = getDefaultAddress();
      if (defaultAddr) {
        setCustomerInfo(prev => ({
          ...prev,
          name: defaultAddr.name || user?.name || "",
          phone: defaultAddr.phone || user?.phone || "",
          province: defaultAddr.province || "",
          district: defaultAddr.district || "",
          ward: defaultAddr.ward || "",
          address: defaultAddr.address || "",
          ...(!showCheckout ? { voucher: "", shippingVoucher: "" } : {}),
        }));
      } else {
        // Khách hàng mới chưa có sổ địa chỉ: không tự điền sẵn thông tin người nhận
        setCustomerInfo(prev => ({
          ...prev,
          name: "",
          phone: "",
          email: "",
          province: "",
          district: "",
          ward: "",
          address: "",
          ...(!showCheckout ? { voucher: "", shippingVoucher: "" } : {}),
        }));
      }
      return;
    }

    const defaultAddr = getDefaultAddress();
    if (!showCheckout) {
      if (defaultAddr) {
        setCustomerInfo(prev => {
          const nextName = defaultAddr.name || user?.name || "";
          const nextPhone = defaultAddr.phone || user?.phone || "";
          const nextProvince = defaultAddr.province || "";
          const nextDistrict = defaultAddr.district || "";
          const nextWard = defaultAddr.ward || "";
          const nextAddress = defaultAddr.address || "";
          if (
            prev.name === nextName &&
            prev.phone === nextPhone &&
            prev.province === nextProvince &&
            prev.district === nextDistrict &&
            prev.ward === nextWard &&
            prev.address === nextAddress
          ) {
            return prev;
          }
          return {
            ...prev,
            name: nextName,
            phone: nextPhone,
            province: nextProvince,
            district: nextDistrict,
            ward: nextWard,
            address: nextAddress,
          };
        });
      } else {
        setCustomerInfo(prev => (
          !prev.name && !prev.phone && !prev.province && !prev.district && !prev.ward && !prev.address
            ? prev
            : { ...prev, name: "", phone: "", email: "", province: "", district: "", ward: "", address: "" }
        ));
      }
    } else if (defaultAddr) {
      // Đang mở Checkout: chỉ fallback về mặc định nếu chưa có địa chỉ hoặc địa chỉ đang chọn không còn tồn tại
      setCustomerInfo(prev => {
        const stillExists = (user?.addresses || []).some(
          (a: any) => a.address === prev.address && a.phone === prev.phone && a.province === prev.province
        );
        if (stillExists && prev.address) return prev;
        return {
          ...prev,
          name: defaultAddr.name || prev.name || user?.name || "",
          phone: defaultAddr.phone || prev.phone || user?.phone || "",
          province: defaultAddr.province || "",
          district: defaultAddr.district || "",
          ward: defaultAddr.ward || "",
          address: defaultAddr.address || "",
        };
      });
    }
  }, [showCheckout, user?.addresses, user?.name, user?.phone]);


  const handleSaveSettings = async (newSettings: any) => {
    if (!isSettingsLoaded) return;
    const canSaveCurrentTarget =
      adminTab === 'finance_payments'
        ? hasModuleAction('finance_payments', 'edit')
        : adminTab === 'settings_appearance'
        ? hasModuleAction('settings_appearance', 'edit')
        : adminTab === 'settings_info'
        ? hasModuleAction('settings_info', 'edit')
        : adminTab === 'settings'
        ? (shopSettingsTab === 'appearance' ? hasModuleAction('settings_appearance', 'edit') : hasModuleAction('settings_info', 'edit'))
        : (hasModuleAction('settings_info', 'edit') || hasModuleAction('settings_appearance', 'edit') || hasModuleAction('finance_payments', 'edit'));
    if (!canSaveCurrentTarget) {
      showAlert("Bạn không có quyền chỉnh sửa cài đặt cửa hàng hoặc thanh toán!", "error");
      return;
    }
    try {
      const cleanedSettings = {
        ...newSettings,
        loginBannerText: (newSettings.loginBannerText || "").replace(/hanachibi/gi, "Shop Sinh Viên"),
        mascotText: (newSettings.mascotText || "").replace(/hanachibi/gi, "Shop Sinh Viên"),
        logo: cleanImageUrl(newSettings.logo),
        loginBanner: cleanImageUrl(newSettings.loginBanner),
        mascotImage: cleanImageUrl(newSettings.mascotImage),
        qrCode: newSettings.qrCode ? cleanImageUrl(newSettings.qrCode) : "",
        bankCode: newSettings.bankCode !== undefined ? newSettings.bankCode : "",
        bankName: (newSettings.bankName || "").trim(),
        bankAccountNumber: (newSettings.bankAccountNumber || "").replace(/\s+/g, ""),
        bankAccountHolder: (newSettings.bankAccountHolder || "").trim().toUpperCase(),
        qrMode: newSettings.qrMode === 'custom_qr' ? 'custom_qr' : 'auto_vietqr'
      };
      await setDoc(doc(db, "settings", "global"), sanitizeFirestoreData(cleanedSettings));
      setSettings(cleanedSettings);
      showAlert("Đã lưu cài đặt hệ thống thành công! ✨", "success");
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, "settings/global");
    }
  };

  const updateSettings = async (updates: Partial<typeof settings>) => {
    const nextSettings = { ...settings, ...updates };
    setSettings(nextSettings);
    await handleSaveSettings(nextSettings);
  };

  const handleSubmitReview = async () => {
    if (!user) {
      showAlert("Opps! Bạn cần đăng nhập để gửi đánh giá nhé 🐾", "info");
      setLoginForm({ email: "", password: "", name: "", confirmPassword: "", phone: "", identifier: "", lastName: "", firstName: "" });
      setShowPassword(false);
      setShowConfirmPassword(false);
      setShowLogin(true);
      return;
    }

    if (!reviewComment.trim()) {
      showAlert("Vui lòng nhập cảm nhận của bạn trước khi gửi nhé! ✨", "info");
      return;
    }

    if (!productPage) return;

    const targetPid = productPage.id.toString();
    const reviewCheck = canUserReviewProduct(productPage.id);
    const contextOrderId = reviewingContext?.orderId ? String(reviewingContext.orderId) : "";
    const targetOrder = contextOrderId
      ? orders.find(o => String(o.id) === contextOrderId && o.status === 'Đã giao')
      : reviewCheck.order;

    if (!reviewCheck.canReview || !targetOrder) {
      if (reviewCheck.reason === 'already_reviewed') {
        showAlert("Bạn đã đánh giá sản phẩm này rồi và không thể chỉnh sửa hoặc viết thêm nhé! 🌸", "info");
      } else if (reviewCheck.reason === 'review_expired') {
        showAlert("Đã quá thời hạn 7 ngày kể từ khi nhận hàng để đánh giá sản phẩm này!", "info");
      } else if (reviewCheck.reason === 'awaiting_receipt_confirmation') {
        showAlert("Đơn hàng của bạn đang được giao. Vui lòng bấm 'Xác nhận đã nhận hàng' sau khi nhận kiện để mở khóa viết đánh giá nhé! 🌸", "info");
      } else {
        showAlert("Chỉ khách hàng đã đặt mua và xác nhận đã nhận hàng mới có thể đánh giá sản phẩm này bạn nhé! 🎀", "error");
      }
      return;
    }

    const resolvedOrderId = String(targetOrder.id || contextOrderId || "");
    const alreadyReviewedThisOrder = allReviews.some((r: any) =>
      !isTestReviewRecord(r) &&
      String(r.productId) === targetPid &&
      String(r.userId || '') === String(user.uid || '') &&
      (r.orderId ? String(r.orderId) === resolvedOrderId : true)
    );
    if (alreadyReviewedThisOrder) {
      showAlert("Bạn đã đánh giá sản phẩm này rồi và không thể chỉnh sửa hoặc viết thêm nhé! 🌸", "info");
      setShowWriteReview(false);
      setReviewingContext(null);
      return;
    }

    const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
    const orderRefMs = toSafeMs(targetOrder.receivedAt || targetOrder.deliveredAt || targetOrder.createdAt);
    if (orderRefMs && (Date.now() - orderRefMs) > SEVEN_DAYS_MS) {
      showAlert("Đã quá thời hạn 7 ngày kể từ khi nhận hàng để đánh giá sản phẩm này!", "info");
      setShowWriteReview(false);
      setReviewingContext(null);
      return;
    }

    try {
      const reviewData = {
        productId: targetPid,
        productName: productPage.name || "",
        productImage: cleanImageUrl(productPage.image || productPage.images?.[0] || ""),
        userId: user.uid,
        userName: user.name || "Người dùng",
        rating: reviewRating,
        comment: reviewComment.trim(),
        images: reviewImages,
        createdAt: new Date().toISOString(),
        orderId: resolvedOrderId
      };

      await setDoc(doc(collection(db, "reviews")), reviewData);

      setReviewRating(5);
      setReviewComment("");
      setReviewImages([]);
      setReviewImageUrlInput("");
      setShowWriteReview(false);
      setReviewingContext(null);
      showAlert("Cảm ơn bạn đã gửi đánh giá nhé! 🌸", "success");
    } catch (error) {
      console.error("Error submitting review:", error);
      showAlert("Có lỗi xảy ra khi gửi đánh giá. Thử lại sau nhé!", "error");
    }
  };

  const handleConfirmReceived = async (orderId: string | number) => {
    try {
      const nowIso = new Date().toISOString();
      const orderRef = doc(db, "orders", String(orderId));
      const existingSnap = await getDoc(orderRef).catch(() => null);
      const existingData: any =
        existingSnap && existingSnap.exists()
          ? existingSnap.data()
          : orders.find(o => String(o.id) === String(orderId)) || null;

      const targetCustomerUid =
        existingData?.userId && existingData.userId !== 'guest'
          ? String(existingData.userId)
          : '';
      const alreadyAwardedCoins = Boolean(existingData?.earnedCoinsAwarded);
      let awardedCoinsAmount = 0;

      if (!alreadyAwardedCoins && targetCustomerUid) {
        const coinsToAward = calculateEarnedCoins(Number(existingData?.total) || 0, coinSettings);
        if (coinsToAward > 0) {
          try {
            const custRef = doc(db, "users", targetCustomerUid);
            const custSnap = await getDoc(custRef);
            if (custSnap.exists()) {
              const currentCoins = Math.max(0, Number(custSnap.data()?.coins) || 0);
              const updatedCoins = currentCoins + coinsToAward;
              await updateDoc(custRef, { coins: updatedCoins, updatedAt: nowIso });
              awardedCoinsAmount = coinsToAward;
              if (user?.uid === targetCustomerUid) {
                setUser((prev: any) => (prev ? { ...prev, coins: updatedCoins } : prev));
              }
            }
          } catch (awardErr) {
            console.warn("Coin award on confirm received warning:", awardErr);
          }
        }
      }

      const updateFields = sanitizeFirestoreData({
        status: 'Đã giao',
        receivedAt: nowIso,
        deliveredAt: nowIso,
        ...(!alreadyAwardedCoins
          ? {
              earnedCoinsAwarded: true,
              earnedCoinsAwardedAmount: awardedCoinsAmount,
              earnedCoinsAwardedAt: nowIso
            }
          : {})
      });
      await updateDoc(orderRef, updateFields);
      setOrderDetail(prev => (prev && String(prev.id) === String(orderId)) ? { ...prev, ...updateFields } : prev);
      setOrderTrackingResults(prev => prev.map(o => String(o.id) === String(orderId) ? { ...o, ...updateFields } : o));
      showAlert(
        awardedCoinsAmount > 0
          ? `Xác nhận đã nhận hàng thành công! Bạn được cộng +${awardedCoinsAmount.toLocaleString('vi-VN')} Xu tích lũy 🌸`
          : "Xác nhận đã nhận hàng thành công! Đơn hàng đã chuyển sang mục Đã giao. Cảm ơn bạn rất nhiều 🌸",
        "success"
      );
    } catch (error) {
      console.error("Error confirming order receipt:", error);
      showAlert("Có lỗi xảy ra khi xác nhận nhận hàng. Thử lại sau nhé!", "error");
    }
  };

  const handleToggleReturnItem = (itemId: string) => {
    setReturnSelectedItems(prev => 
      prev.includes(itemId) 
        ? prev.filter(id => id !== itemId) 
        : [...prev, itemId]
    );
  };

  const handleSubmitReturnRequest = async () => {
    if (!user) {
      showAlert("Opps! Bạn cần đăng nhập để gửi yêu cầu nhé 🐾", "info");
      setLoginForm({ email: "", password: "", name: "", confirmPassword: "", phone: "", identifier: "", lastName: "", firstName: "" });
      setShowPassword(false);
      setShowConfirmPassword(false);
      setShowLogin(true);
      return;
    }
    if (!showReturnModal || !showReturnModal.order) {
      showAlert("Không tìm thấy thông tin đơn hàng cần trả! 🌸", "error");
      return;
    }
    if (returnSelectedItems.length === 0) {
      showAlert("Vui lòng chọn ít nhất một sản phẩm để trả hàng! 🌸", "error");
      return;
    }

    try {
      const order = showReturnModal.order;
      const filteredItems = (order.items || []).filter((item: any, idx: number) => {
        const itemId = item.product?.id ? String(item.product.id) : idx.toString();
        return returnSelectedItems.includes(itemId);
      });

      // Calculate proportional refund amount matching total paid exactly
      const originalTotalItemValue = (order.items || []).reduce((acc: number, item: any) => acc + (item.product?.price || 0) * (item.quantity || 1), 0);
      const refundTotalItemValue = filteredItems.reduce((acc: number, item: any) => acc + (item.product?.price || 0) * (item.quantity || 1), 0);
      const proportion = originalTotalItemValue > 0 ? (refundTotalItemValue / originalTotalItemValue) : 1;
      const refundAmount = Math.round((order.total || 0) * proportion);

      const allProofImages = [...returnProofImages];
      if (newProofImageInput.trim() && allProofImages.length < 5 && !allProofImages.includes(newProofImageInput.trim())) {
        allProofImages.push(newProofImageInput.trim());
      }
      const primaryProofImg = allProofImages[0] || returnProofImage || "";
      const primaryProofLink = returnProofVideo.trim() || primaryProofImg || "";

      const returnRequestData = {
        orderId: order.id ? String(order.id) : "",
        userId: user.uid,
        customerName: order.customer?.name || user.name || "Khách hàng",
        items: filteredItems,
        reason: returnReason || "Giao sai sản phẩm",
        notes: returnNotes || "",
        proofImage: primaryProofImg,
        proofImages: allProofImages,
        proofVideo: returnProofVideo.trim(),
        proofLink: primaryProofLink,
        refundMethod: returnRefundMethod || "Ví Chibi",
        status: "Chờ xử lý", // Trạng thái: Chờ xử lý, Đã duyệt, Đang gửi trả hàng, Đã nhận hàng hoàn, Đã hoàn tiền, Từ chối
        adminNote: "",
        refundAmount, // exact proportional total paid
        createdAt: new Date().toISOString()
      };

      const returnRequestRef = doc(collection(db, "return_requests"));
      await setDoc(returnRequestRef, returnRequestData);

      // Force the order to transition to Trả hàng immediately
      if (order.id) {
        await updateDoc(doc(db, "orders", String(order.id)), { status: "Trả hàng" });
      }
      
      setShowReturnModal(null);
      showAlert("Gửi yêu cầu trả hàng/hoàn tiền thành công! Vui lòng chờ phản hồi từ Shop Sinh Viên nhé 🌸", "success");
    } catch (error) {
      console.error("Error submitting return request:", error);
      showAlert("Đã xảy ra lỗi khi gửi yêu cầu. Thử lại sau nhé!", "error");
    }
  };

  const handleApproveReturnRequest = async (requestId: string) => {
    if (!hasModuleAction('orders_returns', 'edit')) {
      showAlert("Bạn không có quyền xử lý yêu cầu trả hàng/hoàn tiền!", "error");
      return;
    }
    try {
      const targetReq = returnRequests.find(r => String(r.id) === String(requestId));
      await updateDoc(doc(db, "return_requests", requestId), { status: "Đã duyệt" });
      const actor = getCurrentStaffActor();
      if (targetReq?.orderId) {
        await updateDoc(doc(db, "orders", String(targetReq.orderId)), {
          handledByUid: actor.actorUid,
          handledByName: actor.actorName,
          handledByEmail: actor.actorEmail,
          handledByRole: actor.actorRole,
          lastAction: "Duyệt yêu cầu trả hàng",
          staffActionHistory: arrayUnion({ ...actor, action: "Duyệt yêu cầu trả hàng", timestamp: new Date().toISOString() })
        }).catch(() => {});
      }
      recordStaffAction("Duyệt trả hàng/hoàn tiền", `Duyệt yêu cầu #${requestId}`, targetReq?.orderId || requestId);
      showAlert("Đã duyệt yêu cầu hoàn trả thành công! 🌸", "success");
    } catch (error) {
      console.error("Error approving return request:", error);
      showAlert("Đã xảy ra lỗi khi duyệt yêu cầu.", "error");
    }
  };

  const handleUpdateReturnStatus = async (requestId: string, newStatus: string) => {
    if (!hasModuleAction('orders_returns', 'edit')) {
      showAlert("Bạn không có quyền cập nhật trạng thái trả hàng!", "error");
      return;
    }
    try {
      const targetReq = returnRequests.find(r => String(r.id) === String(requestId));
      await updateDoc(doc(db, "return_requests", requestId), { status: newStatus });
      const actor = getCurrentStaffActor();
      if (targetReq?.orderId) {
        await updateDoc(doc(db, "orders", String(targetReq.orderId)), {
          handledByUid: actor.actorUid,
          handledByName: actor.actorName,
          handledByEmail: actor.actorEmail,
          handledByRole: actor.actorRole,
          lastAction: `Trả hàng: ${newStatus}`,
          staffActionHistory: arrayUnion({ ...actor, action: `Trả hàng: ${newStatus}`, timestamp: new Date().toISOString() })
        }).catch(() => {});
      }
      recordStaffAction("Cập nhật trả hàng", `Chuyển yêu cầu #${requestId} sang "${newStatus}"`, targetReq?.orderId || requestId);
      showAlert(`Đã chuyển đổi trạng thái yêu cầu sang: ${newStatus}! ✨`, "success");
    } catch (error) {
      console.error("Error updating return status:", error);
      showAlert("Đã xảy ra lỗi khi cập nhật trạng thái.", "error");
    }
  };

  const handleUpdateReturnRequest = async (requestId: string | number, updates: any) => {
    if (!hasModuleAction('orders_returns', 'edit')) {
      showAlert("Bạn không có quyền cập nhật yêu cầu trả hàng!", "error");
      return;
    }
    try {
      await updateDoc(doc(db, "return_requests", String(requestId)), sanitizeFirestoreData(updates));
      setReturnRequests(prev => prev.map(r => String(r.id) === String(requestId) ? { ...r, ...updates } : r));
      const targetReq = returnRequests.find(r => String(r.id) === String(requestId));
      recordStaffAction("Cập nhật yêu cầu trả hàng", `Cập nhật yêu cầu #${requestId}`, targetReq?.orderId || requestId);
    } catch (error) {
      console.error("Error updating return request:", error);
    }
  };

  const handleRejectReturnRequest = async (requestId: string) => {
    if (!hasModuleAction('orders_returns', 'edit')) {
      showAlert("Bạn không có quyền từ chối yêu cầu hoàn tiền!", "error");
      return;
    }
    if (!returnRejectNote.trim()) {
      showAlert("Vui lòng nhập lý do từ chối bồi hoàn! 🐾", "info");
      return;
    }
    try {
      const targetReq = returnRequests.find(r => String(r.id) === String(requestId));
      await updateDoc(doc(db, "return_requests", requestId), {
        status: "Từ chối",
        adminNote: returnRejectNote
      });
      const actor = getCurrentStaffActor();
      if (targetReq?.orderId) {
        await updateDoc(doc(db, "orders", String(targetReq.orderId)), {
          handledByUid: actor.actorUid,
          handledByName: actor.actorName,
          handledByEmail: actor.actorEmail,
          handledByRole: actor.actorRole,
          lastAction: "Từ chối trả hàng",
          staffActionHistory: arrayUnion({ ...actor, action: "Từ chối trả hàng", timestamp: new Date().toISOString() })
        }).catch(() => {});
      }
      recordStaffAction("Từ chối trả hàng", `Từ chối yêu cầu #${requestId}: ${returnRejectNote}`, targetReq?.orderId || requestId);
      setReturnRejectingId(null);
      setReturnRejectNote("");
      showAlert("Đã từ chối yêu cầu bổi hoàn và ghi nhận lý do! 🌸", "success");
    } catch (error) {
      console.error("Error rejecting return request:", error);
      showAlert("Đã xảy ra lỗi khi từ chối yêu cầu.", "error");
    }
  };

  const handleRefundReturnRequest = async (request: any) => {
    if (!hasModuleAction('orders_returns', 'edit')) {
      showAlert("Bạn không có quyền thực hiện bồi hoàn!", "error");
      return;
    }
    try {
      const refundAmount = typeof request.refundAmount === 'number'
        ? request.refundAmount
        : (request.items || []).reduce((acc: number, item: any) => {
            return acc + ((item.product?.price || 0) * (item.quantity || 1));
          }, 0);

      if (request.refundMethod === "Ví Chibi") {
        const userRef = doc(db, "users", request.userId);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          const userData = userSnap.data();
          const currentBalance = userData?.balance || 0;
          await updateDoc(userRef, { balance: currentBalance + refundAmount });
        } else {
          await setDoc(userRef, {
            uid: request.userId,
            email: "",
            name: request.customerName || "Khách hàng",
            coins: 0,
            balance: refundAmount,
            role: "user"
          });
        }
      }

      const actor = getCurrentStaffActor();
      if (request.orderId) {
        await updateDoc(doc(db, "orders", String(request.orderId)), {
          status: "Trả hàng",
          handledByUid: actor.actorUid,
          handledByName: actor.actorName,
          handledByEmail: actor.actorEmail,
          handledByRole: actor.actorRole,
          lastAction: "Hoàn tiền đơn hàng",
          staffActionHistory: arrayUnion({ ...actor, action: "Hoàn tiền đơn hàng", timestamp: new Date().toISOString() })
        });
      }

      await updateDoc(doc(db, "return_requests", request.id), { status: "Đã hoàn tiền" });
      recordStaffAction("Hoàn tiền đơn hàng", `Hoàn ${refundAmount.toLocaleString('vi-VN')}đ cho yêu cầu #${request.id}`, request.orderId || request.id);
      showAlert(`Đã hoàn tất bồi hoàn thành công số tiền ${refundAmount.toLocaleString('vi-VN')}đ! 🌸`, "success");
    } catch (error) {
      console.error("Error completing refund:", error);
      showAlert("Đã xảy ra lỗi khi bồi hoàn.", "error");
    }
  };

  const handleReviewProductsOfOrder = (order: any) => {
    if (!order.items || order.items.length === 0) return;

    const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
    const refMs = toSafeMs(order.receivedAt || order.deliveredAt || order.createdAt);
    if (refMs && (Date.now() - refMs) > SEVEN_DAYS_MS) {
      showAlert("Đã quá thời hạn 7 ngày kể từ ngày nhận hàng để đánh giá đơn hàng này.", "info");
      return;
    }

    const isItemReviewed = (it: any) => {
      const pid = String(it?.product?.id || '');
      return allReviews.some((r: any) =>
        !isTestReviewRecord(r) &&
        String(r.productId) === pid &&
        String(r.orderId || '') === String(order.id || '')
      );
    };

    const unreviewedItems = order.items.filter((it: any) => it?.product && !isItemReviewed(it));
    if (unreviewedItems.length === 0) {
      setViewingReviewOrder(order);
      return;
    }

    // If multiple products, open the selector modal
    if (order.items.length > 1) {
      setShowProductReviewSelector(order);
    } else {
      // If only one product, open it directly!
      const item = unreviewedItems[0];
      if (item?.product) {
        setProductPage(item.product);
        setProductPageQuantity(item.product.minQuantity || 1);
        setProductPageOptions({});
        setReviewingContext({ orderId: order.id, productId: item.product.id.toString() });
        setShowMyOrders(false); // Close orders modal
        
        // Scroll to the reviews section after a short delay to let DOM render
        setTimeout(() => {
          const reviewsSection = document.getElementById("product-reviews");
          if (reviewsSection) {
            reviewsSection.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        }, 300);
      }
    }
  };

  const [subCategoriesInput, setSubCategoriesInput] = useState("");
  const [orderDetail, setOrderDetail] = useState<any>(null);
  const [orderDetailFailedReason, setOrderDetailFailedReason] = useState<string>("Khách từ chối nhận (Boom hàng)");
  const [orderDetailFailedNote, setOrderDetailFailedNote] = useState<string>("");
  const [showOrderDetailFailedPicker, setShowOrderDetailFailedPicker] = useState<boolean>(false);

  useEffect(() => {
    if (productPage && !selectedQuickViewImage) {
      const timer = setInterval(() => {
        setProductPageImageIndex(prev => {
          const images = [productPage.image, ...(productPage.images || [])].filter(Boolean);
          if (images.length === 0) return 0;
          return (prev + 1) % images.length;
        });
      }, 5000);
      return () => clearInterval(timer);
    }
  }, [productPage, selectedQuickViewImage]);

  const handleGoogleSignIn = async (mode: 'login' | 'register' = 'login') => {
    setAuthError("");
    setIsAuthSubmitting(true);
    customerAuthInProgressRef.current = true;
    updateAuthPortal('customer');
    let keepingPendingConflict = false;
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const res = await signInWithPopup(auth, provider);
      const gUser = res.user;
      const gEmail = (gUser.email || "").toLowerCase().trim();
      const googleDisplayName = (gUser.displayName || "").trim();
      const isRootEmail = gEmail === ROOT_ADMIN_EMAIL;
      const isNana = gEmail === "lequan1995.ub@gmail.com";

      const userRef = doc(db, "users", gUser.uid);
      const snap = await getDoc(userRef);
      let resolvedUserData: any = snap.exists() ? snap.data() : null;
      const nowIso = new Date().toISOString();

      if (!resolvedUserData) {
        const emailKey = gEmail ? gEmail.replace(/[^a-zA-Z0-9]/g, '_') : '';
        const [revokedEntry, emailSnap, customEmailSnap, lookupSnap] = await Promise.all([
          mode !== 'register'
            ? checkCustomerAccountRevoked({ uid: gUser.uid, email: gEmail })
            : Promise.resolve(null),
          gEmail
            ? getDocs(query(collection(db, "users"), where("email", "==", gEmail))).catch(() => null)
            : Promise.resolve(null),
          gEmail
            ? getDocs(query(collection(db, "users"), where("customEmail", "==", gEmail))).catch(() => null)
            : Promise.resolve(null),
          emailKey
            ? getDoc(doc(db, "email_lookup", emailKey)).catch(() => null)
            : Promise.resolve(null),
        ]);

        if (revokedEntry) {
          if (!isRootEmail) {
            await deleteUser(gUser).catch(() => {});
          }
          if (safeGetItem(AUTH_OWNER_KEY) !== 'seller') {
            await signOut(auth).catch(() => {});
          }
          setAuthError("Tài khoản này đã bị xóa khỏi hệ thống và không còn tồn tại. Vui lòng chuyển sang mục Đăng ký để tạo lại tài khoản mới!");
          return;
        }

        let existingByEmail: any = null;
        if (emailSnap && !emailSnap.empty) {
          const privilegedDoc = emailSnap.docs.find((d) => {
            const r = (d.data()?.role || "").toLowerCase().trim();
            return ['admin', 'superadmin', 'quản trị viên', 'nhân viên', 'staff', 'employee'].includes(r) || Boolean(d.data()?.staffRole);
          });
          existingByEmail = (privilegedDoc || emailSnap.docs[0]).data();
        }

        if (!existingByEmail && gEmail) {
          let usedAsContactOnly = Boolean(customEmailSnap && customEmailSnap.docs.some((d) => d.id !== gUser.uid));
          if (!usedAsContactOnly && lookupSnap && lookupSnap.exists()) {
            const lookupData = lookupSnap.data();
            if (lookupData && (lookupData.isContactOnly === true || Boolean(lookupData.loginEmail)) && lookupData.uid !== gUser.uid) {
              usedAsContactOnly = true;
            }
          }
          if (usedAsContactOnly) {
            keepingPendingConflict = true;
            setPendingGoogleConflict({ gUser, gEmail });
            return;
          }
        }

        resolvedUserData = {
          ...(existingByEmail || {}),
          uid: gUser.uid,
          email: gEmail,
          customerCode: getCustomerCode({
            customerCode: existingByEmail?.customerCode,
            userId: gUser.uid,
            email: gEmail
          }),
          registeredBy: existingByEmail?.registeredBy || 'google',
          name: googleDisplayName || existingByEmail?.name || "Khách hàng",
          phone: "",
          avatar: existingByEmail?.avatar || gUser.photoURL || "",
          coins: Number(existingByEmail?.coins) || 0,
          role: isNana ? "user" : (isRootEmail ? "admin" : (existingByEmail?.role || "user")),
          hasCustomerProfile: true,
          createdAt: existingByEmail?.createdAt || nowIso,
          updatedAt: nowIso,
          lastLoginAt: nowIso,
          lastActiveAt: nowIso,
          lastLoginMethod: 'Google',
          loginCount: 1,
          customerLastLoginAt: nowIso,
          customerLastActiveAt: nowIso,
          customerLastLoginMethod: 'Google',
          customerLoginCount: 1
        };

        void setDoc(userRef, resolvedUserData, { merge: true }).catch(() => {});
        void clearCustomerRevocationEntry({ uid: gUser.uid, email: gEmail });
      } else {
        const isCustomerDeleted = resolvedUserData.hasCustomerProfile === false;
        if (isCustomerDeleted && mode !== 'register') {
          if (!isRootEmail && !isPrivilegedUserRecord(resolvedUserData)) {
            await deleteUser(gUser).catch(() => {});
          }
          if (safeGetItem(AUTH_OWNER_KEY) !== 'seller') {
            await signOut(auth).catch(() => {});
          }
          setAuthError("Tài khoản khách hàng này đã bị xóa khỏi hệ thống và không còn tồn tại. Vui lòng chuyển sang mục Đăng ký để tạo lại tài khoản mới!");
          return;
        }

        if (mode !== 'register') {
          const revokedEntry = await checkCustomerAccountRevoked({ uid: gUser.uid, email: gEmail });
          const custFreshMs = Math.max(
            new Date(resolvedUserData.customerLastLoginAt || resolvedUserData.lastLoginAt || 0).getTime() || 0,
            new Date(resolvedUserData.customerLastActiveAt || resolvedUserData.lastActiveAt || 0).getTime() || 0
          );
          const revokedAtMs = revokedEntry?.deletedAt ? (new Date(revokedEntry.deletedAt).getTime() || 0) : 0;
          if (revokedEntry && (!custFreshMs || custFreshMs <= revokedAtMs + 1000)) {
            if (safeGetItem(AUTH_OWNER_KEY) !== 'seller') {
              await signOut(auth).catch(() => {});
            }
            setAuthError("Tài khoản khách hàng này đã bị xóa khỏi hệ thống và không còn tồn tại. Vui lòng chuyển sang mục Đăng ký để tạo lại tài khoản mới!");
            return;
          }
        }

        const syncedName = googleDisplayName || (typeof resolvedUserData?.name === 'string' && resolvedUserData.name.trim() ? resolvedUserData.name.trim() : "Khách hàng");
        const freshCustomerCode = resolvedUserData.customerCode || getCustomerCode({
          userId: gUser.uid,
          email: gEmail,
          phone: resolvedUserData.phone
        });
        resolvedUserData = {
          ...resolvedUserData,
          customerCode: freshCustomerCode,
          hasCustomerProfile: true,
          createdAt: isCustomerDeleted ? nowIso : (resolvedUserData.createdAt || nowIso),
          name: syncedName,
          avatar: resolvedUserData?.avatar || gUser.photoURL || "",
          lastLoginAt: nowIso,
          lastActiveAt: nowIso,
          lastLoginMethod: 'Google',
          loginCount: isCustomerDeleted ? 1 : (Number(resolvedUserData.loginCount) || 0) + 1,
          customerLastLoginAt: nowIso,
          customerLastActiveAt: nowIso,
          customerLastLoginMethod: 'Google',
          customerLoginCount: isCustomerDeleted ? 1 : (Number(resolvedUserData.customerLoginCount ?? resolvedUserData.loginCount) || 0) + 1
        };

        if (isCustomerDeleted && mode === 'register') {
          await updateDoc(userRef, {
            hasCustomerProfile: true,
            customerDeletedAt: deleteField(),
            customerCode: freshCustomerCode,
            name: syncedName,
            coins: 0,
            createdAt: nowIso,
            updatedAt: nowIso,
            lastLoginAt: nowIso,
            lastActiveAt: nowIso,
            lastLoginMethod: 'Google',
            loginCount: 1,
            customerLastLoginAt: nowIso,
            customerLastActiveAt: nowIso,
            customerLastLoginMethod: 'Google',
            customerLoginCount: 1,
          }).catch(() => {});
          void clearCustomerRevocationEntry({ uid: gUser.uid, email: gEmail });
        } else {
          void recordCustomerSessionActivity(gUser.uid, 'Google', true);
          if (googleDisplayName && snap.data()?.name !== googleDisplayName) {
            void safeUpdateDoc(userRef, { name: googleDisplayName });
          }
          if (mode === 'register') {
            void clearCustomerRevocationEntry({ uid: gUser.uid, email: gEmail });
          }
        }
      }

      const customerSessionUser = {
        ...resolvedUserData,
        uid: gUser.uid,
        customerCode: getCustomerCode({
          customerCode: resolvedUserData?.customerCode,
          userId: gUser.uid,
          email: gEmail,
          phone: resolvedUserData?.phone
        }),
        email: gEmail,
        name: googleDisplayName || (typeof resolvedUserData?.name === 'string' && resolvedUserData.name.trim() ? resolvedUserData.name.trim() : "Khách hàng"),
        avatar: resolvedUserData?.avatar || gUser.photoURL || "",
        coins: Number(resolvedUserData?.coins) || 0,
        addresses: Array.isArray(resolvedUserData?.addresses) ? resolvedUserData.addresses : [],
        cart: sanitizeCartItems(resolvedUserData?.cart),
        role: 'user',
        portalMode: 'customer' as const,
        isRootAdmin: false,
        staffRole: undefined
      };

      safeRemoveItem(CUSTOMER_SESSION_KEY);
      safeRemoveItem('shop_user_session');
      safeSetItem(AUTH_OWNER_KEY, 'customer');
      setUser(customerSessionUser);
      setShowLogin(false);
      setShowPassword(false);
      setShowConfirmPassword(false);
      setLoginForm({ email: "", password: "", name: "", confirmPassword: "", phone: "", identifier: "", lastName: "", firstName: "" });
      navigateToCustomerHome();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error: any) {
      console.warn("Google Auth notice:", error?.code || error?.message);
      if (error.code !== "auth/popup-closed-by-user" && error.code !== "auth/cancelled-popup-request") {
        setAuthError(error.message || "Đăng nhập Gmail thất bại. Vui lòng thử lại!");
      }
    } finally {
      setIsAuthSubmitting(false);
      if (!keepingPendingConflict) {
        customerAuthInProgressRef.current = false;
      }
    }
  };

  const handleCancelGoogleConflict = async () => {
    setPendingGoogleConflict(null);
    try {
      await signOut(auth);
    } catch {
      // ignore
    } finally {
      customerAuthInProgressRef.current = false;
    }
  };

  const handleContinueGoogleConflict = async () => {
    if (!pendingGoogleConflict) return;
    const { gUser, gEmail } = pendingGoogleConflict;
    const isRootEmail = gEmail === ROOT_ADMIN_EMAIL;
    const isNana = gEmail === "lequan1995.ub@gmail.com";

    try {
      const nowIso = new Date().toISOString();
      const userRef = doc(db, "users", gUser.uid);
      const independentUserData = {
        uid: gUser.uid,
        email: gEmail,
        registeredBy: 'google',
        name: (gUser.displayName || "").trim() || "Khách hàng",
        phone: "",
        avatar: gUser.photoURL || "",
        coins: 0,
        role: isNana ? "user" : (isRootEmail ? "admin" : "user"),
        hasCustomerProfile: true,
        createdAt: nowIso,
        updatedAt: nowIso,
        lastLoginAt: nowIso,
        lastActiveAt: nowIso,
        lastLoginMethod: 'Google',
        loginCount: 1,
        customerLastLoginAt: nowIso,
        customerLastActiveAt: nowIso,
        customerLastLoginMethod: 'Google',
        customerLoginCount: 1
      };
      void setDoc(userRef, independentUserData, { merge: true }).catch(() => {});
      void clearCustomerRevocationEntry({ uid: gUser.uid, email: gEmail });

      if (gEmail) {
        const emailKey = gEmail.replace(/[^a-zA-Z0-9]/g, '_');
        void setDoc(doc(db, "email_lookup", emailKey), {
          email: gEmail,
          isContactOnly: false,
          uid: gUser.uid,
          name: independentUserData.name,
          updatedAt: new Date().toISOString()
        }, { merge: true }).catch(() => {});
      }

      const customerSessionUser = {
        ...independentUserData,
        customerCode: getCustomerCode({ userId: gUser.uid, email: gEmail }),
        addresses: [],
        cart: [],
        role: 'user',
        portalMode: 'customer' as const,
        isRootAdmin: false,
        staffRole: undefined
      };

      safeRemoveItem(CUSTOMER_SESSION_KEY);
      safeRemoveItem('shop_user_session');
      safeSetItem(AUTH_OWNER_KEY, 'customer');
      setUser(customerSessionUser);
      setPendingGoogleConflict(null);
      setShowLogin(false);
      navigateToCustomerHome();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      showAlert("Đăng ký và đăng nhập bằng Google thành công! ✨", "success");
    } catch (error: any) {
      console.warn("Continue Google conflict error:", error);
      setAuthError(error?.message || "Không thể hoàn tất đăng ký bằng Google. Vui lòng thử lại!");
      setPendingGoogleConflict(null);
      await signOut(auth).catch(() => {});
    } finally {
      customerAuthInProgressRef.current = false;
    }
  };

  const handleConfirmPasswordReset = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError("");
    if (!resetPasswordState || !resetPasswordState.oobCode) {
      setAuthError("Mã xác thực đổi mật khẩu không hợp lệ!");
      return;
    }
    if (!newPasswordInputReset || newPasswordInputReset.length < 6) {
      setAuthError("Mật khẩu mới phải có ít nhất 6 ký tự!");
      return;
    }
    if (newPasswordInputReset !== confirmNewPasswordInputReset) {
      setAuthError("Xác nhận mật khẩu mới không trùng khớp!");
      return;
    }

    setIsSubmittingNewPassword(true);
    try {
      await confirmPasswordReset(auth, resetPasswordState.oobCode, newPasswordInputReset);
      showAlert("Đặt lại mật khẩu thành công! Hãy đăng nhập bằng mật khẩu mới ✨", "success");
      window.history.replaceState({}, document.title, window.location.pathname);
      const emailFilled = resetPasswordState.email;
      setResetPasswordState(null);
      setNewPasswordInputReset("");
      setConfirmNewPasswordInputReset("");
      setLoginForm(prev => ({ ...prev, identifier: emailFilled, password: "" }));
      setAuthMode('login');
    } catch (error: any) {
      console.warn("Confirm reset password notice:", error?.code || error?.message);
      if (error.code === "auth/expired-action-code") {
        setAuthError("Liên kết đặt lại mật khẩu đã hết hạn. Vui lòng gửi lại yêu cầu mới!");
      } else if (error.code === "auth/invalid-action-code") {
        setAuthError("Liên kết không hợp lệ hoặc đã được sử dụng!");
      } else {
        setAuthError(error.message || "Đặt lại mật khẩu thất bại. Vui lòng thử lại!");
      }
    } finally {
      setIsSubmittingNewPassword(false);
    }
  };

  // ===================== REGISTRATION REAL SMS OTP HANDLERS (PHONE -> REAL SMS OTP -> NAME & 2X PASSWORD) =====================
  const handleRegisterFormSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError("");

    let cleanPhone = (loginForm.phone || "").trim().replace(/\D/g, '');
    if (cleanPhone.startsWith('84') && cleanPhone.length >= 11) {
      cleanPhone = '0' + cleanPhone.slice(2);
    }
    if (!cleanPhone || cleanPhone.length < 9 || cleanPhone.length > 11) {
      setAuthError("Vui lòng nhập số điện thoại hợp lệ (9 - 11 chữ số)!");
      return;
    }

    // Kiểm tra xem SĐT đã đăng ký tài khoản chưa (không tính SĐT trong sổ địa chỉ)
    try {
      let phoneSnap = await getDoc(doc(db, "phone_lookup", cleanPhone));
      if (!phoneSnap.exists() && cleanPhone.startsWith('0')) {
        phoneSnap = await getDoc(doc(db, "phone_lookup", '84' + cleanPhone.slice(1)));
      }
      if (phoneSnap.exists()) {
        setAuthError("Số điện thoại này đã được đăng ký tài khoản! Vui lòng đăng nhập hoặc sử dụng SĐT khác.");
        return;
      }
    } catch {
      // non-blocking
    }

    // Gửi mã OTP mã hóa thực sự qua tin nhắn SMS về SĐT thật (hiệu lực 5 phút)
    setIsSendingSmsOtp(true);
    try {
      const resp = await fetch("/api/otp/send-sms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: cleanPhone, purpose: "register" })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data?.success) {
        setAuthError(data?.error || "Không thể gửi tin nhắn OTP đến số điện thoại này. Vui lòng kiểm tra cấu hình cổng SMS hoặc thử lại sau!");
        return;
      }

      setRegOtpVerified(false);
      if (data.simulated && data.simulatedSms?.code) {
        setOtpSimulator({
          show: true,
          title: "Tin nhắn SMS (Giả lập)",
          target: cleanPhone,
          code: data.simulatedSms.code,
          message: data.simulatedSms.message,
          type: 'register',
          method: 'phone'
        });
      } else {
        setOtpSimulator(null);
      }
      setRegOtpCode("");
      const ttlSeconds = Number(data.expiresInSeconds) || 300;
      setRegOtpExpiresAt(Date.now() + ttlSeconds * 1000);
      setRegCountdown(ttlSeconds);
      setRegResendCountdown(Number(data.resendAfterSeconds) || 60);
      setRegOtpInput("");
      setRegStep('verify_otp');
    } catch {
      setAuthError("Không thể kết nối đến máy chủ gửi tin nhắn SMS OTP. Vui lòng thử lại!");
    } finally {
      setIsSendingSmsOtp(false);
    }
  };

  const handleSendRegOtp = async () => {
    setAuthError("");
    let cleanPhone = (loginForm.phone || "").trim().replace(/\D/g, '');
    if (cleanPhone.startsWith('84') && cleanPhone.length >= 11) {
      cleanPhone = '0' + cleanPhone.slice(2);
    }
    if (!cleanPhone || cleanPhone.length < 9 || cleanPhone.length > 11) {
      setAuthError("Số điện thoại không hợp lệ!");
      return;
    }

    setIsSendingSmsOtp(true);
    try {
      const resp = await fetch("/api/otp/send-sms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: cleanPhone, purpose: "register" })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data?.success) {
        setAuthError(data?.error || "Không thể gửi lại mã OTP SMS. Vui lòng thử lại sau!");
        return;
      }

      if (data.simulated && data.simulatedSms?.code) {
        setOtpSimulator({
          show: true,
          title: "Tin nhắn SMS (Giả lập)",
          target: cleanPhone,
          code: data.simulatedSms.code,
          message: data.simulatedSms.message,
          type: 'register',
          method: 'phone'
        });
      } else {
        setOtpSimulator(null);
      }
      setRegOtpCode("");
      const ttlSeconds = Number(data.expiresInSeconds) || 300;
      setRegOtpExpiresAt(Date.now() + ttlSeconds * 1000);
      setRegCountdown(ttlSeconds);
      setRegResendCountdown(Number(data.resendAfterSeconds) || 60);
      setRegOtpInput("");
      setRegStep('verify_otp');
    } catch {
      setAuthError("Không thể kết nối đến máy chủ gửi SMS OTP. Vui lòng thử lại!");
    } finally {
      setIsSendingSmsOtp(false);
    }
  };

  const handleVerifyRegOtp = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError("");

    const cleanCode = regOtpInput.trim().replace(/\D/g, '');
    if (cleanCode.length !== 6) {
      setAuthError("Vui lòng nhập đầy đủ mã xác thực OTP gồm 6 chữ số!");
      return;
    }

    if (regOtpExpiresAt > 0 && (Date.now() > regOtpExpiresAt || regCountdown <= 0)) {
      setAuthError("Mã xác thực OTP đã hết hiệu lực (quá 5 phút)! Vui lòng nhấn 'Gửi lại mã OTP' để nhận mã mới.");
      return;
    }

    let cleanPhone = (loginForm.phone || "").trim().replace(/\D/g, '');
    if (cleanPhone.startsWith('84') && cleanPhone.length >= 11) {
      cleanPhone = '0' + cleanPhone.slice(2);
    }

    setIsVerifyingRegOtp(true);
    try {
      const resp = await fetch("/api/otp/verify-sms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: cleanPhone, code: cleanCode, purpose: "register" })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data?.verified) {
        setAuthError(data?.error || "Mã xác thực OTP không chính xác hoặc đã hết hạn!");
        return;
      }

      // OTP HỢP LỆ -> Chuyển sang bước điền Họ, Tên và tạo mật khẩu (nhập 2 lần)
      setRegOtpVerified(true);
      setRegOtpCode("");
      setRegOtpInput("");
      setOtpSimulator(null);
      setShowPassword(false);
      setShowConfirmPassword(false);
      setLoginForm(prev => ({ ...prev, password: "", confirmPassword: "" }));
      showAlert("Xác thực OTP thành công! Vui lòng điền Họ, Tên và tạo mật khẩu ✨", "success");
      setRegStep('set_password');
    } catch {
      setAuthError("Không thể xác thực mã OTP với máy chủ. Vui lòng thử lại!");
    } finally {
      setIsVerifyingRegOtp(false);
    }
  };

  const handleCompletePhoneRegister = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError("");

    if (!regOtpVerified) {
      setAuthError("Vui lòng xác thực mã OTP trước khi tạo mật khẩu!");
      setRegStep('form');
      return;
    }

    const lastName = (loginForm.lastName || "").trim();
    const firstName = (loginForm.firstName || "").trim();
    if (!lastName || !firstName) {
      setAuthError("Vui lòng nhập đầy đủ Họ và Tên!");
      return;
    }

    if (!loginForm.password || loginForm.password.length < 6) {
      setAuthError("Mật khẩu phải có tối thiểu 6 ký tự!");
      return;
    }
    if (loginForm.password !== loginForm.confirmPassword) {
      setAuthError("Mật khẩu xác nhận không trùng khớp! Vui lòng nhập lại đúng 2 lần.");
      return;
    }

    setIsVerifyingRegOtp(true);
    try {
      let cleanPhone = (loginForm.phone || "").trim().replace(/\D/g, '');
      if (cleanPhone.startsWith('84') && cleanPhone.length >= 11) {
        cleanPhone = '0' + cleanPhone.slice(2);
      }

      // Kiểm tra lần cuối để tránh ghi đè tài khoản SĐT đã tồn tại
      const existPhoneSnap = await getDoc(doc(db, "phone_lookup", cleanPhone));
      if (existPhoneSnap.exists()) {
        setAuthError("Số điện thoại này đã được đăng ký tài khoản! Vui lòng đăng nhập hoặc bấm Quên mật khẩu.");
        return;
      }

      const fullName = `${lastName} ${firstName}`.trim() || "Khách hàng";
      const passwordHash = await safeHashPassword(loginForm.password);
      const nowIso = new Date().toISOString();
      const uid = `phone_${cleanPhone}`;

      updateAuthPortal('customer');
      if (auth.currentUser) {
        await signOut(auth).catch(() => {});
      }

      // Không tự tạo email/gmail giả lập khi khách hàng chưa điền Gmail
      const customerCode = getCustomerCode({ userId: uid, phone: cleanPhone });
      const userData = {
        uid,
        customerCode,
        email: "",
        customEmail: "",
        hasCustomEmail: false,
        registeredBy: 'phone',
        phone: cleanPhone,
        firstName,
        lastName,
        name: fullName,
        passwordHash,
        passwordUpdatedAt: nowIso,
        coins: 0,
        role: "user",
        hasCustomerProfile: true,
        createdAt: nowIso,
        updatedAt: nowIso,
        lastLoginAt: nowIso,
        lastActiveAt: nowIso,
        lastLoginMethod: 'Số điện thoại',
        loginCount: 1,
        customerLastLoginAt: nowIso,
        customerLastActiveAt: nowIso,
        customerLastLoginMethod: 'Số điện thoại',
        customerLoginCount: 1
      };
      await setDoc(doc(db, "users", uid), userData);
      void clearCustomerRevocationEntry({ uid, phone: cleanPhone });

      const phoneLookupPayload = {
        email: "",
        customEmail: "",
        uid,
        customerCode,
        name: fullName,
        registeredBy: 'phone',
        passwordHash,
        passwordUpdatedAt: nowIso,
        createdAt: nowIso,
        updatedAt: nowIso
      };
      await setDoc(doc(db, "phone_lookup", cleanPhone), phoneLookupPayload, { merge: true });
      if (cleanPhone.startsWith('0')) {
        await setDoc(doc(db, "phone_lookup", '84' + cleanPhone.slice(1)), phoneLookupPayload, { merge: true }).catch(() => {});
      }

      const loggedUser = {
        ...userData,
        id: uid,
        addresses: [],
        cart: [],
        portalMode: 'customer' as const,
        isRootAdmin: false,
        staffRole: undefined,
        status: 'active',
        isLocked: false
      };
      const safeCustReg = sanitizeSessionUserForStorage(loggedUser);
      if (safeCustReg) {
        safeSetItem(CUSTOMER_SESSION_KEY, JSON.stringify(safeCustReg));
      }
      safeSetItem(AUTH_OWNER_KEY, 'customer');
      setUser(loggedUser);

      // Reset state
      setRegStep('form');
      setRegOtpVerified(false);
      setRegOtpCode("");
      setRegOtpInput("");
      setOtpSimulator(null);
      setShowLogin(false);
      setShowPassword(false);
      setShowConfirmPassword(false);
      setLoginForm({ email: "", password: "", name: "", confirmPassword: "", phone: "", identifier: "", lastName: "", firstName: "" });
      navigateToCustomerHome();
      showAlert(`Đăng ký tài khoản thành công! Chào mừng ${fullName} ✨ Bạn có thể bổ sung Gmail nhận thông báo sau trong mục Tài khoản.`, "success");
    } catch (err: any) {
      console.warn("Register complete error:", err);
      setAuthError(err?.message || "Đã có lỗi xảy ra khi tạo tài khoản. Vui lòng thử lại!");
    } finally {
      setIsVerifyingRegOtp(false);
    }
  };

  // ===================== FORGOT PASSWORD OTP HANDLERS =====================
  const handleForgotSearchAccount = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError("");
    const raw = forgotIdentifier.trim();
    if (!raw) {
      setAuthError("Vui lòng nhập Gmail hoặc Số điện thoại đã đăng ký!");
      return;
    }

    setIsSearchingAccount(true);
    try {
      let foundData: { email: string; customEmail?: string; phone?: string; name?: string; uid?: string } | null = null;

      if (raw.includes('@')) {
        const cleanE = raw.toLowerCase().trim();
        const emailKey = cleanE.replace(/[^a-zA-Z0-9]/g, '_');
        const emailSnap = await getDoc(doc(db, "email_lookup", emailKey));
        const eData = emailSnap.exists() ? (emailSnap.data() as any) : null;
        if (eData && eData.email && eData.isContactOnly !== true && !eData.loginEmail && !isPrivilegedUserRecord(eData)) {
          foundData = {
            ...eData,
            email: eData.email,
            customEmail: !isSyntheticPhoneEmail(eData.email) ? eData.email : ""
          };
        } else {
          try {
            const uSnap = await getDocs(query(collection(db, "users"), where("email", "==", cleanE)));
            const matchedCustDoc = uSnap.docs.find((docItem) => !isPrivilegedUserRecord(docItem.data()));
            if (matchedCustDoc) {
              const d = matchedCustDoc.data();
              foundData = {
                email: d.email || cleanE,
                customEmail: !isSyntheticPhoneEmail(d.email) ? d.email : "",
                phone: d.phone || "",
                name: d.name || "",
                uid: matchedCustDoc.id
              };
            }
          } catch {
            // ignore
          }
          if (!foundData && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanE)) {
            const revokedEmailEntry = await checkCustomerAccountRevoked({ email: cleanE });
            if (revokedEmailEntry) {
              setAuthError("Tài khoản này đã bị xóa khỏi hệ thống và không còn tồn tại. Vui lòng đăng ký lại tài khoản mới!");
              setIsSearchingAccount(false);
              return;
            }
            foundData = { email: cleanE, customEmail: cleanE };
          }
        }
      } else {
        let cleanP = raw.replace(/\D/g, '');
        if (cleanP.startsWith('84') && cleanP.length >= 11) {
          cleanP = '0' + cleanP.slice(2);
        }
        if (cleanP.length < 9 || cleanP.length > 11) {
          setAuthError("Số điện thoại không hợp lệ (cần từ 9 - 11 chữ số)!");
          setIsSearchingAccount(false);
          return;
        }

        let pSnap = await getDoc(doc(db, "phone_lookup", cleanP));
        if (!pSnap.exists() && cleanP.startsWith('0')) {
          pSnap = await getDoc(doc(db, "phone_lookup", '84' + cleanP.slice(1)));
        }
        const pLookupRaw = pSnap.exists() ? pSnap.data() : null;
        if (pLookupRaw && !isPrivilegedUserRecord(pLookupRaw) && (pLookupRaw?.uid || pLookupRaw?.email || pLookupRaw?.passwordHash)) {
          const pData = pLookupRaw;
          const realEmail = (pData.email && !isSyntheticPhoneEmail(pData.email)) ? pData.email : "";
          const realCustomEmail = (pData.customEmail && !isSyntheticPhoneEmail(pData.customEmail)) ? pData.customEmail : realEmail;
          foundData = {
            email: realEmail,
            customEmail: realCustomEmail,
            phone: cleanP,
            name: pData.name || "",
            uid: pData.uid
          };
          if (pData.uid) {
            try {
              const uDoc = await getDoc(doc(db, "users", pData.uid));
              if (uDoc.exists() && !isPrivilegedUserRecord(uDoc.data())) {
                const uD = uDoc.data();
                foundData.name = uD?.name || foundData.name;
                if (!foundData.phone && uD?.phone) foundData.phone = uD.phone;
                const uRealEmail = (uD?.email && !isSyntheticPhoneEmail(uD.email)) ? uD.email : "";
                const uCustomEmail = (uD?.customEmail && !isSyntheticPhoneEmail(uD.customEmail)) ? uD.customEmail : uRealEmail;
                if (!foundData.customEmail && uCustomEmail) foundData.customEmail = uCustomEmail;
                if (!foundData.email && uRealEmail) foundData.email = uRealEmail;
              }
            } catch {
              // ignore
            }
          }
        } else {
          // Chỉ tìm tài khoản khách hàng đăng ký bằng SĐT (tách biệt hoàn toàn với tài khoản nhân viên)
          try {
            const uByPhoneSnap = await getDocs(query(collection(db, "users"), where("phone", "==", cleanP)));
            const matchedAccountDoc = uByPhoneSnap.docs.find((d) => {
              const data = d.data();
              return !isPrivilegedUserRecord(data) && (data?.registeredBy === 'phone' || isCustomerPhoneEmail(data?.email));
            });
            if (matchedAccountDoc) {
              const uD = matchedAccountDoc.data();
              const uRealEmail = (uD.email && !isSyntheticPhoneEmail(uD.email)) ? uD.email : "";
              const uCustomEmail = (uD.customEmail && !isSyntheticPhoneEmail(uD.customEmail)) ? uD.customEmail : uRealEmail;
              foundData = {
                email: uRealEmail,
                customEmail: uCustomEmail,
                phone: cleanP,
                name: uD.name || "",
                uid: matchedAccountDoc.id
              };
            }
          } catch {
            // ignore
          }
        }
      }

      if (!foundData || (!foundData.email && !foundData.customEmail && !foundData.phone)) {
        const cleanRawPhone = raw.includes('@') ? '' : raw.replace(/\D/g, '');
        const revokedEntry = await checkCustomerAccountRevoked({
          email: raw.includes('@') ? raw.toLowerCase().trim() : '',
          phone: cleanRawPhone
        });
        if (revokedEntry) {
          setAuthError("Tài khoản này đã bị xóa khỏi hệ thống và không còn tồn tại. Vui lòng đăng ký lại tài khoản mới!");
        } else {
          setAuthError("Không tìm thấy tài khoản nào khớp với Gmail hoặc Số điện thoại này. Vui lòng kiểm tra lại!");
        }
        return;
      }

      setForgotAccount(foundData);
      const hasRealEmail = Boolean(foundData.customEmail || (foundData.email && !isSyntheticPhoneEmail(foundData.email)));
      if (!hasRealEmail && foundData.phone) {
        setForgotMethod('phone');
      } else if (!foundData.phone && !raw.replace(/\D/g, '')) {
        setForgotMethod('email');
      } else if (!raw.includes('@')) {
        setForgotMethod('phone');
      }
      setForgotStep('select_method');
    } catch (err: any) {
      console.warn("Search account notice:", err);
      setAuthError("Có lỗi xảy ra khi tìm tài khoản. Vui lòng thử lại!");
    } finally {
      setIsSearchingAccount(false);
    }
  };

  const handleSendForgotOtp = async () => {
    if (!forgotAccount) return;
    setAuthError("");

    const displayForgotEmail = (forgotAccount as any).customEmail || (!isSyntheticPhoneEmail(forgotAccount.email) ? forgotAccount.email : "");
    const effectiveForgotMethod = forgotMethod === 'email' && displayForgotEmail ? 'email' : 'phone';
    const targetDestination = effectiveForgotMethod === 'email'
      ? displayForgotEmail
      : (forgotAccount.phone || forgotIdentifier.replace(/\D/g, ''));

    if (effectiveForgotMethod === 'email') {
      try {
        await sendPasswordResetEmail(auth, targetDestination, {
          url: window.location.origin,
          handleCodeInApp: true
        });
        showAlert(`Đã gửi email đặt lại mật khẩu đến ${targetDestination}! Vui lòng kiểm tra hộp thư Gmail.`, "success");
        setForgotStep('input');
        setAuthMode('login');
      } catch (err: any) {
        setAuthError(err?.message || "Không thể gửi email đặt lại mật khẩu. Vui lòng thử lại sau!");
      }
      return;
    }

    let cleanPhone = String(targetDestination || "").replace(/\D/g, '');
    if (cleanPhone.startsWith('84') && cleanPhone.length >= 11) {
      cleanPhone = '0' + cleanPhone.slice(2);
    }
    if (!cleanPhone || cleanPhone.length < 9 || cleanPhone.length > 11) {
      setAuthError("Số điện thoại tài khoản không hợp lệ!");
      return;
    }

    try {
      const resp = await fetch("/api/otp/send-sms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: cleanPhone, purpose: "forgot" })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data?.success) {
        setAuthError(data?.error || "Không thể gửi tin nhắn OTP đến số điện thoại này. Vui lòng thử lại sau!");
        return;
      }

      if (data.simulated && data.simulatedSms?.code) {
        setOtpSimulator({
          show: true,
          title: "Tin nhắn SMS (Giả lập)",
          target: cleanPhone,
          code: data.simulatedSms.code,
          message: data.simulatedSms.message,
          type: 'forgot',
          method: 'phone'
        });
      } else {
        setOtpSimulator(null);
      }
      setForgotOtpCode("");
      const ttlSeconds = Number(data.expiresInSeconds) || 300;
      setForgotOtpExpiresAt(Date.now() + ttlSeconds * 1000);
      setForgotCountdown(ttlSeconds);
      setForgotResendCountdown(Number(data.resendAfterSeconds) || 60);
      setForgotOtpInput("");
      setForgotStep('verify_otp');
    } catch {
      setAuthError("Không thể kết nối đến máy chủ gửi SMS OTP. Vui lòng thử lại!");
    }
  };

  const handleVerifyForgotOtp = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError("");

    const cleanCode = forgotOtpInput.trim().replace(/\D/g, '');
    if (cleanCode.length !== 6) {
      setAuthError("Vui lòng nhập mã xác thực OTP gồm 6 chữ số!");
      return;
    }

    if (forgotOtpExpiresAt > 0 && (Date.now() > forgotOtpExpiresAt || forgotCountdown <= 0)) {
      setAuthError("Mã xác thực OTP đã hết hiệu lực (quá 5 phút)! Vui lòng nhấn 'Gửi lại mã OTP' để nhận mã mới.");
      return;
    }

    let cleanPhone = String(forgotAccount?.phone || forgotIdentifier || "").replace(/\D/g, '');
    if (cleanPhone.startsWith('84') && cleanPhone.length >= 11) {
      cleanPhone = '0' + cleanPhone.slice(2);
    }

    setIsVerifyingOtp(true);
    try {
      const resp = await fetch("/api/otp/verify-sms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: cleanPhone, code: cleanCode, purpose: "forgot" })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data?.verified) {
        setAuthError(data?.error || "Mã xác thực OTP không chính xác! Không thể tiếp tục đặt lại mật khẩu.");
        return;
      }

      setForgotOtpVerified(true);
      setForgotOtpVerifiedAt(Date.now());
      setForgotOtpCode("");
      setForgotOtpInput("");
      setOtpSimulator(null);
      showAlert("Xác minh OTP thành công! Vui lòng tạo mật khẩu mới cho tài khoản ✨", "success");
      setForgotStep('new_password');
    } catch {
      setAuthError("Không thể xác thực mã OTP với máy chủ. Vui lòng thử lại!");
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const handleSubmitForgotNewPassword = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError("");

    if (!forgotOtpVerified || (!forgotAccount?.email && !forgotAccount?.phone)) {
      setAuthError("Phiên xác thực không hợp lệ. Vui lòng xác minh lại mã OTP!");
      return;
    }
    if (Date.now() - forgotOtpVerifiedAt > 10 * 60 * 1000) {
      setAuthError("Phiên xác thực đã hết hạn (quá 10 phút). Vui lòng thực hiện lại từ đầu!");
      return;
    }
    if (!forgotNewPassword || forgotNewPassword.length < 6) {
      setAuthError("Mật khẩu mới phải có tối thiểu 6 ký tự!");
      return;
    }
    if (forgotNewPassword !== forgotConfirmNewPassword) {
      setAuthError("Xác nhận mật khẩu mới không trùng khớp!");
      return;
    }

    setIsSubmittingForgotNewPwd(true);
    try {
      const rawEmailVal = (forgotAccount.email || "").toLowerCase().trim();
      const emailVal = isSyntheticPhoneEmail(rawEmailVal) ? "" : rawEmailVal;
      const nowIso = new Date().toISOString();
      const hashHex = await safeHashPassword(forgotNewPassword);

      if (emailVal) {
        const emailKey = emailVal.replace(/[^a-zA-Z0-9]/g, '_');
        await setDoc(doc(db, "password_resets", emailKey), {
          email: emailVal,
          hash: hashHex,
          updatedAt: nowIso,
          uid: forgotAccount.uid || ""
        });
      }

      if (forgotAccount.phone) {
        let cleanP = forgotAccount.phone.replace(/\D/g, '');
        if (cleanP.startsWith('84') && cleanP.length >= 11) {
          cleanP = '0' + cleanP.slice(2);
        }
        if (cleanP) {
          await setDoc(doc(db, "password_resets", cleanP), {
            email: emailVal,
            hash: hashHex,
            uid: forgotAccount.uid || "",
            updatedAt: nowIso
          }).catch(() => {});

          // Đồng bộ ngay passwordHash vào phone_lookup để đăng nhập bằng SĐT + mật khẩu mới hoạt động 100%
          const lookupUpdates = {
            email: emailVal,
            uid: forgotAccount.uid || "",
            passwordHash: hashHex,
            passwordUpdatedAt: nowIso,
            updatedAt: nowIso
          };
          await setDoc(doc(db, "phone_lookup", cleanP), lookupUpdates, { merge: true }).catch(() => {});
          if (cleanP.startsWith('0')) {
            await setDoc(doc(db, "phone_lookup", '84' + cleanP.slice(1)), lookupUpdates, { merge: true }).catch(() => {});
          }
        }
      }

      if (forgotAccount.uid) {
        await safeUpdateDoc(doc(db, "users", String(forgotAccount.uid)), {
          passwordHash: hashHex,
          passwordUpdatedAt: nowIso
        }).catch(() => {});
      }

      if (emailVal && !isSyntheticPhoneEmail(emailVal)) {
        try {
          await sendPasswordResetEmail(auth, emailVal, {
            url: window.location.origin,
            handleCodeInApp: true,
          });
        } catch {
          // non-blocking
        }
      }

      showAlert("Đặt mật khẩu mới thành công! Bạn có thể đăng nhập ngay với mật khẩu mới ✨", "success");

      // Chuyển về màn hình đăng nhập với thông tin đã điền sẵn
      setLoginForm(prev => ({
        ...prev,
        identifier: forgotAccount.phone || emailVal,
        password: ""
      }));
      setForgotStep('input');
      setForgotIdentifier("");
      setForgotAccount(null);
      setForgotOtpVerified(false);
      setForgotNewPassword("");
      setForgotConfirmNewPassword("");
      setAuthMode('login');
    } catch (err: any) {
      console.warn("Submit new password notice:", err);
      setAuthError("Đã có lỗi xảy ra khi lưu mật khẩu mới. Vui lòng thử lại!");
    } finally {
      setIsSubmittingForgotNewPwd(false);
    }
  };

  const handleAuth = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setIsAuthSubmitting(true);
    try {
      if (authMode === 'login') {
        const rawIdent = (loginForm.identifier || loginForm.email || "").trim();
        if (!rawIdent) {
          setAuthError("Vui lòng nhập Số điện thoại hoặc Email!");
          return;
        }
        if (!loginForm.password) {
          setAuthError("Vui lòng nhập mật khẩu!");
          return;
        }

        const isPhone = !rawIdent.includes('@');
        let cleanPhone = rawIdent.replace(/\D/g, '');
        if (cleanPhone.startsWith('84') && cleanPhone.length >= 11) {
          cleanPhone = '0' + cleanPhone.slice(2);
        }

        // ============================================================
        // 1. ĐĂNG NHẬP BẰNG SỐ ĐIỆN THOẠI (KHÁCH HÀNG / NHÂN VIÊN)
        // ============================================================
        if (isPhone) {
          if (cleanPhone.length < 9 || cleanPhone.length > 11) {
            setAuthError("Số điện thoại không hợp lệ (cần từ 9 - 11 chữ số)!");
            return;
          }

          let lookupSnap = await getDoc(doc(db, "phone_lookup", cleanPhone));
          if (!lookupSnap.exists() && cleanPhone.startsWith('0')) {
            lookupSnap = await getDoc(doc(db, "phone_lookup", '84' + cleanPhone.slice(1)));
          } else if (!lookupSnap.exists() && cleanPhone.startsWith('84')) {
            lookupSnap = await getDoc(doc(db, "phone_lookup", '0' + cleanPhone.slice(2)));
          }

          let pData: any = lookupSnap.exists() ? lookupSnap.data() : null;
          if (pData && isPrivilegedUserRecord(pData)) {
            pData = null;
          }
          let matchedUserDoc: any = null;

          // Fallback tìm đúng tài khoản KHÁCH HÀNG đăng ký bằng SĐT (tách biệt hoàn toàn với tài khoản nhân viên và sổ địa chỉ)
          if (!pData) {
            try {
              const uByPhone = await getDocs(query(collection(db, "users"), where("phone", "==", cleanPhone)));
              const foundDoc = uByPhone.docs.find((d) => {
                const dData = d.data();
                return !isPrivilegedUserRecord(dData) && (dData?.registeredBy === 'phone' || isCustomerPhoneEmail(dData?.email));
              });
              if (foundDoc) {
                matchedUserDoc = foundDoc.data();
                pData = {
                  uid: foundDoc.id,
                  email: (matchedUserDoc.email && !isSyntheticPhoneEmail(matchedUserDoc.email)) ? matchedUserDoc.email : "",
                  name: matchedUserDoc.name || 'Khách hàng',
                  passwordHash: matchedUserDoc.passwordHash,
                  passwordUpdatedAt: matchedUserDoc.passwordUpdatedAt,
                  role: matchedUserDoc.role,
                  status: matchedUserDoc.status,
                  isLocked: matchedUserDoc.isLocked
                };
              }
            } catch {
              // ignore
            }
          }

          if (pData) {
            // Kiểm tra trạng thái khóa tài khoản khách hàng
            if (pData.isLocked === true || (pData.status || '').toLowerCase() === 'locked') {
              setAuthError("Tài khoản này đã bị khóa bởi người quản trị. Vui lòng liên hệ quản lý shop!");
              return;
            }

            if (!matchedUserDoc && pData.uid) {
              try {
                const uSnap = await getDoc(doc(db, "users", String(pData.uid)));
                if (uSnap.exists() && !isPrivilegedUserRecord(uSnap.data())) {
                  matchedUserDoc = uSnap.data();
                }
              } catch {
                // ignore
              }
            }
            const legacyAuthEmail = (pData.email || matchedUserDoc?.email || "").toLowerCase().trim();

            let inputHash = "";
            try {
              inputHash = await safeHashPassword(loginForm.password);
            } catch {
              /* ignore */
            }

            // Kiểm tra password_resets cho SĐT hoặc email nội bộ của SĐT đó
            let resetData: any = null;
            try {
              const resetPhoneSnap = await getDoc(doc(db, "password_resets", cleanPhone));
              if (resetPhoneSnap.exists()) {
                resetData = resetPhoneSnap.data();
              } else if (legacyAuthEmail) {
                const emailKey = legacyAuthEmail.replace(/[^a-zA-Z0-9]/g, '_');
                const resetEmailSnap = await getDoc(doc(db, "password_resets", emailKey));
                if (resetEmailSnap.exists()) resetData = resetEmailSnap.data();
              }
            } catch {
              // ignore
            }

            // Thử đăng nhập Firebase Auth nếu là tài khoản cũ có authEmail thật/cũ
            let fbAuthSuccess = false;
            if (legacyAuthEmail) {
              try {
                await signInWithEmailAndPassword(auth, legacyAuthEmail, loginForm.password);
                fbAuthSuccess = true;
              } catch {
                // Nếu khách đã đổi/đặt lại mật khẩu thì tiếp tục kiểm tra passwordHash đã đồng bộ
              }
            }

            const storedHash = pData.passwordHash || matchedUserDoc?.passwordHash || "";
            const storedUpdatedAt = String(pData.passwordUpdatedAt || matchedUserDoc?.passwordUpdatedAt || "");
            const resetUpdatedAt = String(resetData?.updatedAt || "");
            const hasNewerReset = Boolean(resetData?.hash && (!storedUpdatedAt || resetUpdatedAt >= storedUpdatedAt));
            const effectiveHash = hasNewerReset ? resetData.hash : (storedHash || resetData?.hash || "");

            const isPlainMatch = Boolean(pData.password && pData.password === loginForm.password);
            const isHashMatch = Boolean(inputHash && (
              (effectiveHash && effectiveHash === inputHash) ||
              (storedHash && storedHash === inputHash && !hasNewerReset) ||
              (pData.passwordHash && pData.passwordHash === loginForm.password)
            ));
            // Chỉ dùng fbAuthSuccess nếu tài khoản chưa có hash mới hơn từ luồng đặt lại/đổi mật khẩu
            const isPasswordMatch = isPlainMatch || isHashMatch || (fbAuthSuccess && (!effectiveHash || effectiveHash === inputHash));

            if (isPasswordMatch) {
              updateAuthPortal('customer');
              if (!fbAuthSuccess && auth.currentUser) {
                await signOut(auth).catch(() => {});
              }

              const visibleEmail = (matchedUserDoc?.email && !isSyntheticPhoneEmail(matchedUserDoc.email))
                ? matchedUserDoc.email
                : ((pData.email && !isSyntheticPhoneEmail(pData.email)) ? pData.email : "");

              const loggedUid = String(pData.uid || matchedUserDoc?.uid || `phone_${cleanPhone}`);
              const loginNowIso = new Date().toISOString();

              const loggedUser = {
                ...(matchedUserDoc || {}),
                uid: loggedUid,
                id: loggedUid,
                customerCode: getCustomerCode({
                  customerCode: matchedUserDoc?.customerCode || pData.customerCode,
                  userId: loggedUid,
                  email: visibleEmail,
                  phone: cleanPhone
                }),
                name: matchedUserDoc?.name || pData.name || 'Khách hàng',
                lastName: matchedUserDoc?.lastName || "",
                firstName: matchedUserDoc?.firstName || "",
                customEmail: (matchedUserDoc?.customEmail && !isSyntheticPhoneEmail(matchedUserDoc.customEmail)) ? matchedUserDoc.customEmail : "",
                phone: cleanPhone,
                email: visibleEmail,
                coins: Number(matchedUserDoc?.coins) || 0,
                addresses: Array.isArray(matchedUserDoc?.addresses) ? matchedUserDoc.addresses : [],
                cart: sanitizeCartItems(matchedUserDoc?.cart),
                lastLoginAt: loginNowIso,
                lastActiveAt: loginNowIso,
                lastLoginMethod: 'Số điện thoại',
                registeredBy: 'phone',
                role: 'user',
                portalMode: 'customer' as const,
                isRootAdmin: false,
                staffRole: undefined,
                status: 'active',
                isLocked: false
              };

              // Lưu phiên khách hàng bền vững vào storage riêng biệt của Khách hàng
              const safeCustLogin = sanitizeSessionUserForStorage(loggedUser);
              if (safeCustLogin) {
                safeSetItem(CUSTOMER_SESSION_KEY, JSON.stringify(safeCustLogin));
              }
              safeRemoveItem('shop_user_session');
              safeSetItem(AUTH_OWNER_KEY, 'customer');

              setUser(loggedUser);
              setShowLogin(false);
              setShowPassword(false);
              setShowConfirmPassword(false);
              setLoginForm({ email: "", password: "", name: "", confirmPassword: "", phone: "", identifier: "", lastName: "", firstName: "" });
              navigateToCustomerHome();
              showAlert(`Đăng nhập thành công! Chào mừng ${loggedUser.name} ✨`, "success");

              if (!matchedUserDoc) {
                void setDoc(doc(db, "users", loggedUid), {
                  uid: loggedUid,
                  customerCode: loggedUser.customerCode,
                  name: loggedUser.name,
                  lastName: loggedUser.lastName,
                  firstName: loggedUser.firstName,
                  phone: cleanPhone,
                  email: visibleEmail,
                  customEmail: loggedUser.customEmail,
                  coins: 0,
                  role: 'user',
                  registeredBy: 'phone',
                  hasCustomerProfile: true,
                  createdAt: loginNowIso,
                  updatedAt: loginNowIso,
                  lastLoginAt: loginNowIso,
                  lastActiveAt: loginNowIso,
                  lastLoginMethod: 'Số điện thoại',
                  loginCount: 1,
                  customerLastLoginAt: loginNowIso,
                  customerLastActiveAt: loginNowIso,
                  customerLastLoginMethod: 'Số điện thoại',
                  customerLoginCount: 1
                }, { merge: true }).catch(() => {});
              } else {
                void recordCustomerSessionActivity(loggedUid, 'Số điện thoại', true);
              }
              return;
            } else {
              if (fbAuthSuccess && auth.currentUser) {
                await signOut(auth).catch(() => {});
              }
              setAuthError("Mật khẩu không chính xác! Vui lòng kiểm tra lại.");
              return;
            }
          } else {
            const revokedPhoneEntry = await checkCustomerAccountRevoked({ phone: cleanPhone });
            if (revokedPhoneEntry) {
              setAuthError("Tài khoản này đã bị xóa khỏi hệ thống và không còn tồn tại. Vui lòng đăng ký lại tài khoản mới!");
            } else {
              setAuthError("Số điện thoại này chưa được đăng ký tài khoản!");
            }
            return;
          }
        }

        // ============================================================
        // 2. ĐĂNG NHẬP BẰNG GMAIL / EMAIL TẠI CỔNG KHÁCH HÀNG
        // (Gmail bổ sung trên tài khoản SĐT chỉ dùng liên hệ, không dùng đăng nhập)
        // ============================================================
        updateAuthPortal('customer');
        const emailToUse = rawIdent.toLowerCase().trim();
        customerAuthInProgressRef.current = true;
        try {
          const emailCred = await signInWithEmailAndPassword(auth, emailToUse, loginForm.password);
          const signedUid = emailCred.user.uid;
          const [uDocSnap, revokedEmailEntry] = await Promise.all([
            getDoc(doc(db, "users", signedUid)).catch(() => null),
            checkCustomerAccountRevoked({ uid: signedUid, email: emailToUse }),
          ]);
          const docExists = Boolean(uDocSnap && uDocSnap.exists());
          const existingDocData = docExists ? (uDocSnap!.data() || {}) : {};
          if (
            (!docExists && revokedEmailEntry) ||
            (docExists && existingDocData.hasCustomerProfile === false)
          ) {
            if (!docExists && emailToUse !== ROOT_ADMIN_EMAIL) {
              await deleteUser(emailCred.user).catch(() => {});
            }
            if (safeGetItem(AUTH_OWNER_KEY) !== 'seller') {
              await signOut(auth).catch(() => {});
            }
            setAuthError("Tài khoản này đã bị xóa khỏi hệ thống và không còn tồn tại. Vui lòng đăng ký lại tài khoản mới!");
            return;
          }

          const nowIso = new Date().toISOString();
          const uData = existingDocData;
          const isGoogleLinked = Boolean(emailCred.user.providerData?.some(p => p.providerId === 'google.com')) && uData.registeredBy !== 'phone';
          const googleDisplayName = (emailCred.user.displayName || '').trim();
          const resolvedName = isGoogleLinked
            ? (googleDisplayName || (typeof uData.name === 'string' && uData.name.trim() ? uData.name.trim() : 'Khách hàng'))
            : (typeof uData.name === 'string' && uData.name.trim() ? uData.name.trim() : (googleDisplayName || 'Khách hàng'));

          const resolvedCustomerCode = getCustomerCode({
            customerCode: uData.customerCode,
            userId: signedUid,
            email: emailToUse,
            phone: uData.phone
          });

          const resolvedEmailUser = {
            ...uData,
            uid: signedUid,
            customerCode: resolvedCustomerCode,
            email: emailToUse,
            name: resolvedName,
            coins: Number(uData.coins) || 0,
            addresses: Array.isArray(uData.addresses) ? uData.addresses : [],
            cart: sanitizeCartItems(uData.cart),
            lastLoginAt: nowIso,
            lastActiveAt: nowIso,
            lastLoginMethod: 'Email & Mật khẩu',
            role: 'user',
            portalMode: 'customer' as const,
            isRootAdmin: false,
            staffRole: undefined
          };

          safeRemoveItem(CUSTOMER_SESSION_KEY);
          safeRemoveItem('shop_user_session');
          safeSetItem(AUTH_OWNER_KEY, 'customer');
          setUser(resolvedEmailUser);
          setShowLogin(false);
          setShowPassword(false);
          setShowConfirmPassword(false);
          setLoginForm({ email: "", password: "", name: "", confirmPassword: "", phone: "", identifier: "", lastName: "", firstName: "" });
          navigateToCustomerHome();

          if (!docExists) {
            void setDoc(doc(db, "users", signedUid), {
              uid: signedUid,
              email: emailToUse,
              customerCode: resolvedCustomerCode,
              name: resolvedName,
              coins: 0,
              role: emailToUse === ROOT_ADMIN_EMAIL ? "admin" : "user",
              registeredBy: isGoogleLinked ? 'google' : 'email',
              hasCustomerProfile: true,
              createdAt: nowIso,
              updatedAt: nowIso,
              lastLoginAt: nowIso,
              lastActiveAt: nowIso,
              lastLoginMethod: 'Email & Mật khẩu',
              loginCount: 1,
              customerLastLoginAt: nowIso,
              customerLastActiveAt: nowIso,
              customerLastLoginMethod: 'Email & Mật khẩu',
              customerLoginCount: 1
            }, { merge: true }).catch(() => {});
            void clearCustomerRevocationEntry({ uid: signedUid, email: emailToUse });
          } else {
            void recordCustomerSessionActivity(signedUid, 'Email & Mật khẩu', true);
            if (isGoogleLinked && googleDisplayName && uData.name !== googleDisplayName) {
              void safeUpdateDoc(doc(db, "users", signedUid), { name: googleDisplayName });
            }
          }
          return;
        } catch (signInError: any) {
          // Kiểm tra xem mật khẩu có khớp với mật khẩu mới được đặt lại qua OTP không
          let loginSuccessViaReset = false;
          try {
            const inputHash = await safeHashPassword(loginForm.password);
            const emailKey = emailToUse.replace(/[^a-zA-Z0-9]/g, '_');
            const resetDoc = await getDoc(doc(db, "password_resets", emailKey));

            if (resetDoc.exists() && resetDoc.data()?.hash === inputHash) {
              const userUid = resetDoc.data()?.uid;
              let foundUserDoc = null;
              if (userUid) {
                const uSnap = await getDoc(doc(db, "users", userUid));
                if (uSnap.exists() && !isPrivilegedUserRecord(uSnap.data())) foundUserDoc = uSnap.data();
              }
              if (!foundUserDoc) {
                const q = query(collection(db, "users"), where("email", "==", emailToUse));
                const uSnap = await getDocs(q);
                const custEmailDoc = uSnap.docs.find((d) => !isPrivilegedUserRecord(d.data()));
                if (custEmailDoc) foundUserDoc = custEmailDoc.data();
              }
              if (foundUserDoc) {
                loginSuccessViaReset = true;
                const resetUid = String(foundUserDoc.uid || userUid || '');
                if (resetUid) {
                  void recordCustomerSessionActivity(resetUid, 'Email & Mật khẩu', true);
                }
                setUser({
                  ...foundUserDoc,
                  uid: resetUid || foundUserDoc.uid,
                  role: 'user',
                  portalMode: 'customer' as const,
                  isRootAdmin: false,
                  staffRole: undefined
                });
                setShowLogin(false);
                setShowPassword(false);
                setShowConfirmPassword(false);
                setLoginForm({ email: "", password: "", name: "", confirmPassword: "", phone: "", identifier: "", lastName: "", firstName: "" });
                navigateToCustomerHome();
                return;
              }
            }
          } catch (resetErr) {
            console.warn("Password reset check notice:", resetErr);
          }

          if (!loginSuccessViaReset) {
            const revokedEmailEntry = await checkCustomerAccountRevoked({ email: emailToUse });
            if (revokedEmailEntry) {
              setAuthError("Tài khoản này đã bị xóa khỏi hệ thống và không còn tồn tại. Vui lòng đăng ký lại tài khoản mới!");
              return;
            }
            throw signInError;
          }
        } finally {
          customerAuthInProgressRef.current = false;
        }
      }
      setShowLogin(false);
      setShowPassword(false);
      setShowConfirmPassword(false);
      setLoginForm({ email: "", password: "", name: "", confirmPassword: "", phone: "", identifier: "", lastName: "", firstName: "" });
    } catch (error: any) {
      console.warn("Auth Notice:", error?.code || error?.message);
      if (error.code === "auth/email-already-in-use") {
        setAuthError("Email này đã được đăng ký tài khoản! Vui lòng sử dụng email khác hoặc Đăng nhập.");
      } else if (error.code === "auth/wrong-password" || error.code === "auth/user-not-found" || error.code === "auth/invalid-credential") {
        if (!loginForm.identifier.includes('@')) {
          setAuthError("Mật khẩu không chính xác hoặc Số điện thoại chưa được liên kết. Bạn có thể đăng nhập bằng Email/Gmail hoặc bấm 'Quên mật khẩu' bên dưới!");
        } else {
          setAuthError("Email hoặc mật khẩu không chính xác! Vui lòng kiểm tra lại hoặc bấm 'Quên mật khẩu' bên dưới.");
        }
      } else if (error.code === "auth/weak-password") {
        setAuthError("Mật khẩu quá yếu! Vui lòng chọn mật khẩu từ 6 ký tự trở lên.");
      } else if (error.code === "auth/too-many-requests") {
        setAuthError("Bạn đã thử đăng nhập sai quá nhiều lần nên hệ thống tạm khóa để bảo vệ tài khoản. Vui lòng bấm 'Quên mật khẩu' bên dưới để đặt lại mật khẩu mới ngay hoặc thử lại sau ít phút!");
      } else {
        setAuthError(error.message || "Đã có lỗi xảy ra trong quá trình xử lý");
      }
    } finally {
      setIsAuthSubmitting(false);
    }
  };

  const normalizeTrackingPhone = useCallback((rawVal: any): string => {
    let digits = String(rawVal || '').replace(/\D/g, '');
    if (digits.startsWith('84') && digits.length >= 11) {
      digits = '0' + digits.slice(2);
    }
    return digits;
  }, []);

  const maskTrackingPhone = useCallback((phone: string): string => {
    const clean = normalizeTrackingPhone(phone);
    if (clean.length <= 4) return clean || '***';
    if (clean.length <= 6) return `${clean.slice(0, 2)}***${clean.slice(-2)}`;
    return `${clean.slice(0, 3)}****${clean.slice(-3)}`;
  }, [normalizeTrackingPhone]);

  const hasTrackingOtpCountdown = Boolean(trackingVerification && trackingVerification.resendCountdown > 0);
  useEffect(() => {
    if (!hasTrackingOtpCountdown) return;
    const timer = window.setInterval(() => {
      setTrackingVerification(prev => {
        if (!prev || prev.resendCountdown <= 0) return prev;
        return { ...prev, resendCountdown: Math.max(0, prev.resendCountdown - 1) };
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [hasTrackingOtpCountdown]);

  const sendTrackingVerificationOtp = async (targetPhone: string) => {
    const cleanTarget = normalizeTrackingPhone(targetPhone);
    if (!cleanTarget) return;

    setTrackingVerification(prev =>
      prev && prev.targetPhone === cleanTarget
        ? { ...prev, isSendingOtp: true, error: '' }
        : prev
    );

    try {
      const resp = await fetch("/api/otp/send-sms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: cleanTarget, purpose: "order_tracking" })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data?.success) {
        setTrackingVerification(prev => {
          if (!prev || prev.targetPhone !== cleanTarget) return prev;
          return {
            ...prev,
            isSendingOtp: false,
            resendCountdown: resp.status === 429 && data?.retryAfterSeconds ? Number(data.retryAfterSeconds) : prev.resendCountdown,
            error: resp.status === 429
              ? `Mã OTP đã được gửi trước đó. Vui lòng nhập mã OTP hoặc đợi ${data?.retryAfterSeconds || 60} giây để gửi lại.`
              : (data?.error || "Không thể gửi mã OTP xác minh lúc này. Vui lòng thử lại!")
          };
        });
        return;
      }

      setTrackingVerification(prev => {
        if (!prev || prev.targetPhone !== cleanTarget) return prev;
        return {
          ...prev,
          isSendingOtp: false,
          error: '',
          resendCountdown: Number(data.resendAfterSeconds) || 60,
          simulatedOtpCode: data.simulated && data.simulatedSms?.code ? String(data.simulatedSms.code) : undefined,
          simulatedOtpMessage: data.simulated && data.simulatedSms?.message ? String(data.simulatedSms.message) : undefined
        };
      });
    } catch {
      setTrackingVerification(prev =>
        prev && prev.targetPhone === cleanTarget
          ? { ...prev, isSendingOtp: false, error: "Không thể kết nối máy chủ gửi OTP. Vui lòng thử lại!" }
          : prev
      );
    }
  };

  const handleVerifyTrackingAccess = async () => {
    if (!trackingVerification) return;
    const currentVerification = trackingVerification;

    if (currentVerification.mode === 'order_phone_confirm') {
      const enteredPhone = normalizeTrackingPhone(currentVerification.phoneConfirmInput);
      if (!enteredPhone || enteredPhone.length < 9) {
        setTrackingVerification(prev => prev ? { ...prev, error: "Vui lòng nhập đúng số điện thoại đã dùng khi đặt hàng!" } : prev);
        return;
      }
      if (enteredPhone !== currentVerification.targetPhone) {
        setTrackingVerification(prev => prev ? { ...prev, error: "Số điện thoại không khớp với đơn hàng này. Vui lòng kiểm tra lại!" } : prev);
        return;
      }

      setVerifiedTrackingPhones(prev =>
        prev.includes(currentVerification.targetPhone) ? prev : [...prev, currentVerification.targetPhone]
      );
      setOrderTrackingResults(prev => {
        const merged = [...prev, ...currentVerification.pendingOrders];
        const uniq = new Map<string, any>();
        merged.forEach(item => { if (item?.id && !uniq.has(String(item.id))) uniq.set(String(item.id), item); });
        return Array.from(uniq.values()).sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
      });
      setOrderTrackingPendingResults(prev => {
        const merged = [...prev, ...currentVerification.pendingPayments];
        const uniq = new Map<string, any>();
        merged.forEach(item => { if (item?.id && !uniq.has(String(item.id))) uniq.set(String(item.id), item); });
        return Array.from(uniq.values()).sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
      });
      setTrackingVerification(null);
      return;
    }

    const cleanOtp = (currentVerification.otpInput || '').replace(/\D/g, '');
    if (cleanOtp.length !== 6) {
      setTrackingVerification(prev => prev ? { ...prev, error: "Vui lòng nhập đầy đủ mã OTP gồm 6 chữ số." } : prev);
      return;
    }

    setTrackingVerification(prev => prev ? { ...prev, isVerifying: true, error: '' } : prev);
    try {
      const resp = await fetch("/api/otp/verify-sms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: currentVerification.targetPhone,
          code: cleanOtp,
          purpose: "order_tracking"
        })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data?.verified) {
        setTrackingVerification(prev => prev ? {
          ...prev,
          isVerifying: false,
          error: data?.error || "Mã OTP không chính xác hoặc đã hết hạn!"
        } : prev);
        return;
      }

      setVerifiedTrackingPhones(prev =>
        prev.includes(currentVerification.targetPhone) ? prev : [...prev, currentVerification.targetPhone]
      );
      setOrderTrackingResults(prev => {
        const merged = [...prev, ...currentVerification.pendingOrders];
        const uniq = new Map<string, any>();
        merged.forEach(item => { if (item?.id && !uniq.has(String(item.id))) uniq.set(String(item.id), item); });
        return Array.from(uniq.values()).sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
      });
      setOrderTrackingPendingResults(prev => {
        const merged = [...prev, ...currentVerification.pendingPayments];
        const uniq = new Map<string, any>();
        merged.forEach(item => { if (item?.id && !uniq.has(String(item.id))) uniq.set(String(item.id), item); });
        return Array.from(uniq.values()).sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
      });
      setTrackingVerification(null);
    } catch {
      setTrackingVerification(prev => prev ? {
        ...prev,
        isVerifying: false,
        error: "Không thể xác minh OTP lúc này. Vui lòng thử lại!"
      } : prev);
    }
  };

  const handleResendTrackingOtp = () => {
    if (!trackingVerification || trackingVerification.mode !== 'phone_otp') return;
    if (trackingVerification.isSendingOtp || trackingVerification.resendCountdown > 0) return;
    sendTrackingVerificationOtp(trackingVerification.targetPhone);
  };

  const handleSearchOrder = async (queryInput?: string) => {
    const raw = (queryInput !== undefined ? queryInput : orderTrackingInput).trim();
    if (!raw) {
      showAlert("Vui lòng nhập Mã đơn hàng hoặc Số điện thoại để tra cứu!", "info");
      return;
    }
    const cleanQuery = raw.replace(/^#+/, '').trim();
    setIsSearchingOrder(true);
    setHasSearchedOrder(true);
    setOrderTrackingResults([]);
    setOrderTrackingPendingResults([]);
    setAccountLinkedNotice("");
    setTrackingVerification(null);

    try {
      const rawDigits = cleanQuery.replace(/\D/g, '');
      const normalizedPhone = normalizeTrackingPhone(cleanQuery);
      const isPhoneLike =
        normalizedPhone.length >= 9 &&
        normalizedPhone.length <= 11 &&
        (cleanQuery.startsWith('0') || cleanQuery.startsWith('+84') || !/[a-zA-Z]/.test(cleanQuery));

      const phoneCandidates = isPhoneLike
        ? Array.from(
            new Set(
              [
                normalizedPhone,
                rawDigits,
                cleanQuery,
                normalizedPhone.startsWith('0') ? `+84${normalizedPhone.slice(1)}` : '',
                normalizedPhone.startsWith('0') ? `84${normalizedPhone.slice(1)}` : '',
                normalizedPhone.length === 10
                  ? `${normalizedPhone.slice(0, 4)} ${normalizedPhone.slice(4, 7)} ${normalizedPhone.slice(7)}`
                  : '',
                normalizedPhone.length === 10
                  ? `${normalizedPhone.slice(0, 4)}.${normalizedPhone.slice(4, 7)}.${normalizedPhone.slice(7)}`
                  : '',
                normalizedPhone.length === 10
                  ? `${normalizedPhone.slice(0, 3)} ${normalizedPhone.slice(3, 6)} ${normalizedPhone.slice(6)}`
                  : ''
              ].filter(Boolean)
            )
          ).slice(0, 10)
        : [];

      const collectedOrdersMap = new Map<string, any>();
      const collectedPendingsMap = new Map<string, any>();

      const addOrderCandidate = (id: string, data: any) => {
        if (!id || !data) return;
        const candidate = { id, ...data };
        if (!collectedOrdersMap.has(id) && isOrderValid(candidate)) {
          collectedOrdersMap.set(id, candidate);
        }
      };

      const addPendingCandidate = (id: string, data: any) => {
        if (!id || !data) return;
        if (data.paymentStatus === 'unpaid' && !data.orderCreated && !collectedPendingsMap.has(id)) {
          collectedPendingsMap.set(id, { id, ...data, isPendingPayment: true });
        }
      };

      // 1. Tra cứu theo số điện thoại trên Firebase Firestore (hiển thị tất cả đơn hàng tương ứng)
      if (isPhoneLike && phoneCandidates.length > 0) {
        try {
          const qPhone = query(
            collection(db, "orders"),
            where("customer.phone", "in", phoneCandidates)
          );
          const snap = await getDocs(qPhone);
          snap.forEach(d => addOrderCandidate(d.id, d.data()));
        } catch (err) {
          console.warn("Phone query warning:", err);
        }

        // Quét bổ sung toàn bộ đơn vãng lai trong Firestore để đảm bảo không bỏ sót đơn nào có định dạng SĐT khác nhau (khoảng trắng, dấu chấm, +84...)
        try {
          const qGuestOrders = query(
            collection(db, "orders"),
            where("userId", "==", "guest")
          );
          const gSnap = await getDocs(qGuestOrders);
          gSnap.forEach(d => {
            const data = d.data();
            const orderPhone = normalizeTrackingPhone(data?.customer?.phone || data?.phone || data?.shippingAddress?.phone);
            if (orderPhone && orderPhone === normalizedPhone) {
              addOrderCandidate(d.id, data);
            }
          });
        } catch (err) {
          console.warn("Guest phone fallback query warning:", err);
        }

        // Tra cứu các giao dịch chuyển khoản đang chờ (userId == 'guest') cho số điện thoại này
        try {
          const qPendingGuest = query(
            collection(db, "pending_payments"),
            where("userId", "==", "guest")
          );
          const pSnap = await getDocs(qPendingGuest);
          pSnap.forEach(d => {
            const pData = d.data();
            const pPhone = normalizeTrackingPhone(pData?.customer?.phone || pData?.phone);
            if (pPhone && pPhone === normalizedPhone) {
              addPendingCandidate(d.id, pData);
            }
          });
        } catch {
          /* ignore */
        }

        if (user?.uid) {
          try {
            const qPendingUser = query(
              collection(db, "pending_payments"),
              where("userId", "==", user.uid)
            );
            const puSnap = await getDocs(qPendingUser);
            puSnap.forEach(d => {
              const pData = d.data();
              const pPhone = normalizeTrackingPhone(pData?.customer?.phone || pData?.phone);
              if (pPhone && pPhone === normalizedPhone) {
                addPendingCandidate(d.id, pData);
              }
            });
          } catch {
            /* ignore */
          }

          if (orders && orders.length > 0) {
            orders.forEach(o => {
              const oPhone = normalizeTrackingPhone(o.customer?.phone || o.phone || o.shippingAddress?.phone);
              if (oPhone && oPhone === normalizedPhone) {
                addOrderCandidate(String(o.id), o);
              }
            });
          }
        }
      }

      // 2. Tra cứu theo Mã đơn hàng (HNCB-...)
      const upperQuery = cleanQuery.toUpperCase();
      try {
        const qCode = query(
          collection(db, "orders"),
          where("orderCode", "==", upperQuery)
        );
        const snap = await getDocs(qCode);
        snap.forEach(d => addOrderCandidate(d.id, d.data()));
      } catch (err) {
        console.warn("Order code query warning:", err);
      }

      try {
        const qPendingGuestCode = query(
          collection(db, "pending_payments"),
          where("userId", "==", "guest"),
          where("paymentCode", "==", upperQuery)
        );
        const pCodeSnap = await getDocs(qPendingGuestCode);
        pCodeSnap.forEach(d => addPendingCandidate(d.id, d.data()));
      } catch {
        /* ignore */
      }

      if (user?.uid) {
        try {
          const qPendingUserCode = query(
            collection(db, "pending_payments"),
            where("userId", "==", user.uid),
            where("paymentCode", "==", upperQuery)
          );
          const puCodeSnap = await getDocs(qPendingUserCode);
          puCodeSnap.forEach(d => addPendingCandidate(d.id, d.data()));
        } catch {
          /* ignore */
        }
      }

      // 3. Tra cứu trực tiếp theo Document ID trên Firebase
      if (cleanQuery.length >= 10 && !cleanQuery.includes(' ')) {
        try {
          const docSnap = await getDoc(doc(db, "orders", cleanQuery));
          if (docSnap.exists()) {
            addOrderCandidate(docSnap.id, docSnap.data());
          }
        } catch (err) {
          console.warn("Doc ID lookup note:", err);
        }
      }

      // 4. Đối chiếu thêm các mã đơn vãng lai lưu tạm trên trình duyệt (vẫn kiểm tra dữ liệu thực tế trên Firebase)
      try {
        const localGuestOrders: any[] = safeGetJsonArray<any>('hanachibi_guest_orders', [], isPlainObject);
        for (const lo of localGuestOrders) {
          const loPhone = normalizeTrackingPhone(lo?.phone);
          const loCode = String(lo?.orderCode || '').toUpperCase();
          if (
            lo?.id &&
            !collectedOrdersMap.has(String(lo.id)) &&
            (loCode === upperQuery || String(lo.id) === cleanQuery || (isPhoneLike && loPhone === normalizedPhone))
          ) {
            try {
              const dSnap = await getDoc(doc(db, "orders", String(lo.id)));
              if (dSnap.exists()) {
                addOrderCandidate(dSnap.id, dSnap.data());
              }
            } catch (err) {
              console.warn("Guest order check error:", err);
            }
          }
        }
      } catch (err) {
        console.warn("Local guest order parsing error:", err);
      }

      // Phân loại kết quả: Đơn của tài khoản đang đăng nhập | Đơn đã liên kết tài khoản khác | Đơn vãng lai chưa liên kết
      const ownAccountOrders: any[] = [];
      const guestOrders: any[] = [];
      let linkedOtherAccountCount = 0;

      collectedOrdersMap.forEach((orderItem) => {
        const orderUid = orderItem?.userId ? String(orderItem.userId) : '';
        const hasAccountOwner = Boolean(orderUid && orderUid !== 'guest');
        if (hasAccountOwner) {
          if (user?.uid && String(user.uid) === orderUid) {
            ownAccountOrders.push(orderItem);
          } else {
            linkedOtherAccountCount += 1;
          }
        } else {
          guestOrders.push(orderItem);
        }
      });

      const ownPendings: any[] = [];
      const guestPendings: any[] = [];
      collectedPendingsMap.forEach((pendingItem) => {
        const pUid = pendingItem?.userId ? String(pendingItem.userId) : '';
        if (pUid && pUid !== 'guest') {
          if (user?.uid && String(user.uid) === pUid) {
            ownPendings.push(pendingItem);
          } else {
            linkedOtherAccountCount += 1;
          }
        } else {
          guestPendings.push(pendingItem);
        }
      });

      ownAccountOrders.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
      guestOrders.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
      ownPendings.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
      guestPendings.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());

      const hasGuestMatches = guestOrders.length > 0 || guestPendings.length > 0;
      if (linkedOtherAccountCount > 0) {
        if (hasGuestMatches || ownAccountOrders.length > 0) {
          setAccountLinkedNotice("Ngoài đơn hàng hiển thị bên dưới, thông tin tra cứu này còn có đơn hàng đã liên kết với tài khoản thành viên. Vui lòng Đăng nhập để xem đầy đủ trong mục Lịch sử mua hàng!");
        } else {
          setAccountLinkedNotice("Đơn hàng này đã được liên kết với tài khoản thành viên. Để bảo mật thông tin, vui lòng Đăng nhập tài khoản để xem chi tiết trong mục Lịch sử mua hàng!");
        }
      } else {
        setAccountLinkedNotice("");
      }

      if (!hasGuestMatches) {
        setOrderTrackingResults(ownAccountOrders);
        setOrderTrackingPendingResults(ownPendings);
        return;
      }

      const guestPhone = isPhoneLike
        ? normalizedPhone
        : normalizeTrackingPhone(
            guestOrders[0]?.customer?.phone ||
            guestOrders[0]?.phone ||
            guestOrders[0]?.shippingAddress?.phone ||
            guestPendings[0]?.customer?.phone ||
            guestPendings[0]?.phone ||
            ''
          );

      // Nếu SĐT này đã được xác minh trong phiên tra cứu hiện tại, hoặc đơn cũ không có SĐT -> hiển thị trực tiếp
      if (!guestPhone || verifiedTrackingPhones.includes(guestPhone)) {
        const allVisibleOrders = [...ownAccountOrders, ...guestOrders].sort(
          (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
        );
        const allVisiblePendings = [...ownPendings, ...guestPendings].sort(
          (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
        );
        setOrderTrackingResults(allVisibleOrders);
        setOrderTrackingPendingResults(allVisiblePendings);
        return;
      }

      // Nếu tìm thấy đơn vãng lai chưa liên kết: yêu cầu xác minh trước khi hiển thị chi tiết
      if (ownAccountOrders.length > 0) setOrderTrackingResults(ownAccountOrders);
      if (ownPendings.length > 0) setOrderTrackingPendingResults(ownPendings);

      const verificationMode: 'phone_otp' | 'order_phone_confirm' = isPhoneLike ? 'phone_otp' : 'order_phone_confirm';
      setTrackingVerification({
        mode: verificationMode,
        targetPhone: guestPhone,
        maskedPhone: maskTrackingPhone(guestPhone),
        orderCount: guestOrders.length + guestPendings.length,
        pendingOrders: guestOrders,
        pendingPayments: guestPendings,
        otpInput: '',
        phoneConfirmInput: '',
        error: '',
        isSendingOtp: verificationMode === 'phone_otp',
        isVerifying: false,
        resendCountdown: 0
      });

      if (verificationMode === 'phone_otp') {
        void sendTrackingVerificationOtp(guestPhone);
      }
    } catch (error) {
      console.error("Error tracking orders:", error);
      showAlert("Có lỗi khi tra cứu đơn hàng. Vui lòng thử lại!", "error");
    } finally {
      setIsSearchingOrder(false);
    }
  };

  const handleLogout = async () => {
    try {
      const wasSellerPortal =
        isAdminView ||
        isSellerLoginView ||
        user?.portalMode === 'seller' ||
        authPortalRef.current === 'seller';

      // Xóa sạch phiên trước khi gọi signOut(auth) để onAuthStateChanged không bao giờ khôi phục nhầm phiên
      safeRemoveItem('shop_user_session');
      if (wasSellerPortal) {
        safeRemoveItem(SELLER_SESSION_KEY);
        safeSetItem('shop_admin_view', 'false');
        safeSetItem('hanachibi_admin_view', 'false');
        if (safeGetItem(AUTH_OWNER_KEY) === 'seller') {
          safeRemoveItem(AUTH_OWNER_KEY);
        }
        updateAuthPortal('seller');
      } else {
        safeRemoveItem(CUSTOMER_SESSION_KEY);
        safeRemoveItem('hanachibi_guest_orders');
        if (safeGetItem(AUTH_OWNER_KEY) !== 'seller') {
          safeRemoveItem(AUTH_OWNER_KEY);
        }
        updateAuthPortal('customer');
      }

      setUser(null);
      setDismissedGreetingKeys([]);
      setSessionClosedGreetingUid(null);

      // Tách riêng đăng xuất: chỉ signOut Firebase Auth khi phiên đó thuộc portal đang đăng xuất (tránh đăng xuất Admin lại rơi sang phiên Khách hàng)
      const currentOwner = safeGetItem(AUTH_OWNER_KEY);
      if (wasSellerPortal || currentOwner !== 'seller') {
        await signOut(auth).catch(() => {});
      }

      setSellerEmail("");
      setSellerPassword("");
      setShowSellerPassword(false);
      setSellerLoginError("");
      setShowSellerForgot(false);
      setSellerForgotEmail("");
      setSellerForgotSuccess(false);
      setSellerForgotError("");
      setLoginForm({ email: "", password: "", name: "", confirmPassword: "", phone: "", identifier: "", lastName: "", firstName: "" });
      setShowPassword(false);
      setShowConfirmPassword(false);
      setAuthError("");
      setForgotIdentifier("");
      setForgotOtpInput("");
      setForgotNewPassword("");
      setForgotConfirmNewPassword("");
      setOldPasswordInput("");
      setNewPasswordInput("");
      setConfirmNewPasswordInput("");
      setActiveBankPaymentOrder(null);
      setStandaloneBankPaymentOrder(null);
      setSelectedCategory("all");
      setSearchQuery("");
      setProductPage(null);
      setShowCart(false);
      setShowCheckout(false);
      setShowMyOrders(false);
      setOrderTrackingResults([]);
      setOrderTrackingPendingResults([]);
      setAccountLinkedNotice("");
      setTrackingVerification(null);
      setVerifiedTrackingPhones([]);
      setHasSearchedOrder(false);
      setOtpSimulator(null);
      setChangePwdOtpSimulator(null);
      setShowUserProfileModal(false);

      if (wasSellerPortal) {
        navigateToSellerLogin({ clearError: true, replace: true });
      } else {
        navigateToCustomerHome();
      }
    } catch (error) {
      console.error("Logout error:", error);
      showAlert("Có lỗi xảy ra khi đăng xuất", "error");
    }
  };

  const handleSubscribeNewsletter = async (e: FormEvent) => {
    e.preventDefault();
    const email = newsletterEmail.trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showAlert("Vui lòng nhập đúng định dạng email để nhận thông tin nhé! 📧", "info");
      return;
    }
    setIsSubscribingNewsletter(true);
    try {
      await addDoc(collection(db, "newsletter_subscribers"), {
        email,
        createdAt: new Date().toISOString()
      });
    } catch (err) {
      console.warn("Newsletter subscribe error:", err);
    } finally {
      setIsSubscribingNewsletter(false);
      setNewsletterEmail("");
      showAlert(`🎉 Đăng ký thành công! Bạn sẽ nhận được thông tin về sản phẩm mới và mã giảm giá độc quyền qua email ${email} nhé! 🌸`, "success");
    }
  };

  const handleUpdateCheckoutQuantity = (item: CartItem, delta: number) => {
    if (directBuyItem) {
      const newQty = Math.max(1, directBuyItem.quantity + delta);
      setDirectBuyItem({ ...directBuyItem, quantity: newQty });
    } else {
      const itemId = getCartItemId(item);
      const existing = cart.find(c => getCartItemId(c) === itemId);
      if (existing) {
        const newQty = Math.max(1, existing.quantity + delta);
        setCart(prev => prev.map(c => getCartItemId(c) === itemId ? { ...c, quantity: newQty } : c));
      }
    }
  };

  const handleSetCheckoutQuantity = (item: CartItem, exactQty: number) => {
    const qty = Math.max(1, Math.min(999, Math.floor(exactQty) || 1));
    if (directBuyItem) {
      setDirectBuyItem({ ...directBuyItem, quantity: qty });
    } else {
      const itemId = getCartItemId(item);
      setCart(prev => prev.map(c => getCartItemId(c) === itemId ? { ...c, quantity: qty } : c));
    }
  };

  const handleUpdateCheckoutOption = (item: CartItem, optionName: string, newValue: string) => {
    const updatedOptions = { ...(item.selectedOptions || {}), [optionName]: newValue };
    
    // Check if new options match a variant with a specific price or image
    const matchedVariant = getSelectedProductVariant(item.product, updatedOptions);
    const updatedProduct = matchedVariant ? {
      ...item.product,
      price: matchedVariant.price,
      image: matchedVariant.image || item.product.image
    } : item.product;

    if (directBuyItem) {
      setDirectBuyItem({
        ...directBuyItem,
        product: updatedProduct,
        selectedOptions: updatedOptions
      });
    } else {
      const oldId = getCartItemId(item);
      const updatedItem: CartItem = {
        ...item,
        product: updatedProduct,
        selectedOptions: updatedOptions
      };
      const newId = getCartItemId(updatedItem);

      setCart(prev => {
        // If another item in cart already has the same options, merge their quantities
        const existingIdx = prev.findIndex(c => getCartItemId(c) === newId);
        if (existingIdx !== -1 && getCartItemId(prev[existingIdx]) !== oldId) {
          return prev
            .filter(c => getCartItemId(c) !== oldId)
            .map((c, i) => i === existingIdx ? { ...c, quantity: c.quantity + item.quantity } : c);
        }
        return prev.map(c => getCartItemId(c) === oldId ? updatedItem : c);
      });

      setSelectedCartItems(prev => {
        const withoutOld = prev.filter(id => id !== oldId);
        return withoutOld.includes(newId) ? withoutOld : [...withoutOld, newId];
      });
    }
  };


  const handleInitiateCheckout = (e: FormEvent) => {
    e.preventDefault();

    if (!customerInfo.name.trim() || !customerInfo.phone.trim() || !customerInfo.province || !customerInfo.district || !customerInfo.ward || !customerInfo.address.trim()) {
      showAlert("Vui lòng điền đầy đủ Tên, Số điện thoại và Địa chỉ nhận hàng nhé! ✨", "info");
      return;
    }

    // Blacklist enforcement on checkout
    const blCheck = checkCustomerBlacklistStatus({
      phone: customerInfo.phone,
      email: customerInfo.email || user?.email,
      userId: user?.uid,
      name: customerInfo.name
    }, orders);

    if (blCheck.isBlacklisted) {
      if (blCheck.action === 'block_website') {
        showAlert("🚫 Tài khoản của bạn đã bị khóa tính năng đặt hàng do lịch sử boom hàng / giao thất bại. Vui lòng liên hệ CSKH để được hỗ trợ!", "error");
        return;
      }
      if (blCheck.action === 'disable_cod' && customerInfo.paymentMethod === 'cod') {
        setCustomerInfo(prev => ({ ...prev, paymentMethod: 'bank' }));
        showAlert("⚠️ Tài khoản của bạn không khả dụng phương thức COD do lịch sử boom hàng. Vui lòng thanh toán Chuyển khoản QR hoặc Thẻ!", "warning");
        return;
      }
    }

    if (isOnlinePaymentMethod(customerInfo.paymentMethod)) {
      const itemsToOrder = directBuyItem ? [directBuyItem] : cart.filter(item => item?.product && selectedCartItems.includes(getCartItemId(item)));
      if (itemsToOrder.length === 0) {
        showAlert("Vui lòng chọn ít nhất một sản phẩm để đặt hàng!", "error");
        return;
      }
      executePendingTransferCheckout(!user);
      return;
    }

    const itemsToOrder = directBuyItem ? [directBuyItem] : cart.filter(item => selectedCartItems.includes(getCartItemId(item)));
    if (itemsToOrder.length === 0) {
      showAlert("Vui lòng chọn ít nhất một sản phẩm để đặt hàng!", "error");
      return;
    }

    executeCompleteCheckout(!user);
  };

  // Giao dịch chuyển khoản QR chưa xác minh tiền vào -> CHỈ lưu ở pending_payments (chưa tính đã thanh toán, chưa tạo đơn hàng, chưa trừ giỏ/xu/voucher)
  const executePendingTransferCheckout = async (isGuestOrder = false) => {
    const isGuest = isGuestOrder || !user;
    if (!user && !isGuest) return;
    setOrderStatus('submitting');

    const itemsToOrder = directBuyItem ? [directBuyItem] : cart.filter(item => item?.product && selectedCartItems.includes(getCartItemId(item)));
    if (itemsToOrder.length === 0) {
      setOrderStatus('idle');
      return;
    }

    const cartTotalVal = itemsToOrder.reduce((acc, item) => acc + (Number(item?.product?.price) || 0) * (Number(item?.quantity) || 1), 0);
    const shipping = getEffectiveShippingFee(customerInfo.shippingMethod, cartTotalVal, itemsToOrder, customerInfo);
    const voucherEvalCtx = {
      orderTotal: cartTotalVal,
      shippingFee: shipping,
      items: itemsToOrder,
      paymentMethod: customerInfo.paymentMethod,
      userUsageMap: userVoucherUsageMap,
    };
    const rawProductVoucher = (!isGuest && customerInfo.voucher)
      ? vouchers.find(v => v.code === customerInfo.voucher && getVoucherCategory(v) === 'product') || null
      : null;
    const rawShippingVoucher = (!isGuest && customerInfo.shippingVoucher)
      ? vouchers.find(v => v.code === customerInfo.shippingVoucher && getVoucherCategory(v) === 'shipping') || null
      : null;
    const productEval = (!isGuest && rawProductVoucher) ? evaluateVoucher(rawProductVoucher, voucherEvalCtx) : null;
    const shippingEval = (!isGuest && rawShippingVoucher) ? evaluateVoucher(rawShippingVoucher, voucherEvalCtx) : null;
    const productVoucher = productEval?.eligible ? rawProductVoucher : null;
    const shippingVoucher = shippingEval?.eligible ? rawShippingVoucher : null;
    const productDiscount = productEval?.eligible ? productEval.discountAmount : 0;
    const shippingDiscount = shippingEval?.eligible ? shippingEval.discountAmount : 0;
    const discount = productDiscount + shippingDiscount;
    const shippingDistanceInfo = evaluateShippingDistance(shippingConfig, customerInfo);
    const payableBeforeCoins = Math.max(0, cartTotalVal - discount + shipping);
    const coinRedemption = !isGuest ? calculateCoinRedemption(user?.coins || 0, payableBeforeCoins, coinSettings) : null;
    const coinsUsed = (!isGuest && customerInfo.useCoins && coinRedemption?.usable) ? coinRedemption.maxRedeemableCoins : 0;
    const finalTotal = Math.max(0, payableBeforeCoins - coinsUsed);
    const earnedCoins = isGuest ? 0 : calculateEarnedCoins(finalTotal, coinSettings);
    const currentUid = isGuest ? 'guest' : (user?.uid || auth.currentUser?.uid || 'guest');
    const paymentCode = 'HNCB-' + Math.floor(100000 + Math.random() * 900000);

    try {
      const fullAddr = `${customerInfo.address}, ${customerInfo.ward}, ${customerInfo.district}, ${customerInfo.province}`;
      const effectivePaymentMethod = customerInfo.paymentMethod || 'bank';
      const bankSnapshot = resolveBankConfig(settings);

      const blCheck = checkCustomerBlacklistStatus({
        phone: customerInfo.phone,
        email: customerInfo.email || user?.email,
        userId: user?.uid,
        name: customerInfo.name
      }, orders);

      const orderCustomerCode = getCustomerCode({
        customerCode: !isGuest ? user?.customerCode : undefined,
        userId: currentUid,
        email: customerInfo.email || (!isGuest ? user?.email : ''),
        phone: customerInfo.phone
      });

      const pendingData = {
        paymentCode,
        orderCode: paymentCode,
        isGuest,
        userId: currentUid,
        customerCode: orderCustomerCode,
        isBlacklistAlert: Boolean(blCheck.isBlacklisted),
        blacklistReasons: blCheck.reasons,
        customer: {
          ...customerInfo,
          customerCode: orderCustomerCode,
          voucher: isGuest ? "" : (productVoucher?.code || ""),
          shippingVoucher: isGuest ? "" : (shippingVoucher?.code || ""),
          paymentMethod: effectivePaymentMethod,
          fullAddress: fullAddr
        },
        paymentMethod: effectivePaymentMethod,
        paymentStatus: 'unpaid' as const,
        orderCreated: false,
        paymentTransferContent: paymentCode,
        bankSnapshot,
        items: itemsToOrder,
        orderedCartItemIds: directBuyItem ? [] : itemsToOrder.map(it => getCartItemId(it)),
        isDirectBuy: Boolean(directBuyItem),
        voucherId: productVoucher?.id || "",
        shippingVoucherId: shippingVoucher?.id || "",
        voucherCode: isGuest ? "" : (productVoucher?.code || ""),
        shippingVoucherCode: isGuest ? "" : (shippingVoucher?.code || ""),
        total: finalTotal,
        discount,
        productDiscount,
        shippingDiscount,
        shipping,
        shippingDistanceInfo,
        coinsUsed,
        earnedCoins,
        earnedCoinsAwarded: false,
        status: "Chưa thanh toán (Chưa tạo đơn hàng)",
        createdAt: new Date().toISOString()
      };

      const cleanPendingData = sanitizeFirestoreData(pendingData);
      const pendingRef = doc(collection(db, "pending_payments"));
      await setDoc(pendingRef, cleanPendingData);

      setShowQR(false);
      setOrderStatus('idle');
      setActiveBankPaymentOrder({ id: pendingRef.id, ...cleanPendingData, isPendingPayment: true });
    } catch (error) {
      console.error("Pending payment creation error:", error);
      setOrderStatus('idle');
      handleFirestoreError(error, OperationType.WRITE, "pending_payments");
    }
  };

  const executeCompleteCheckout = async (isGuestOrder = false) => {
    // Với mọi phương thức chuyển khoản / QR trực tuyến, không tạo đơn hàng khi chưa chuyển khoản!
    if (isOnlinePaymentMethod(customerInfo.paymentMethod)) {
      await executePendingTransferCheckout(isGuestOrder);
      return;
    }

    const isGuest = isGuestOrder || !user;
    if (!user && !isGuest) return;
    setOrderStatus('submitting');
    
    const itemsToOrder = directBuyItem ? [directBuyItem] : cart.filter(item => item?.product && selectedCartItems.includes(getCartItemId(item)));
    if (itemsToOrder.length === 0) {
      setOrderStatus('idle');
      return;
    }

    const cartTotalVal = itemsToOrder.reduce((acc, item) => acc + (Number(item?.product?.price) || 0) * (Number(item?.quantity) || 1), 0);
    const shipping = getEffectiveShippingFee(customerInfo.shippingMethod, cartTotalVal, itemsToOrder, customerInfo);
    const voucherEvalCtx = {
      orderTotal: cartTotalVal,
      shippingFee: shipping,
      items: itemsToOrder,
      paymentMethod: customerInfo.paymentMethod,
      userUsageMap: userVoucherUsageMap,
    };
    const rawProductVoucher = (!isGuest && customerInfo.voucher)
      ? vouchers.find(v => v.code === customerInfo.voucher && getVoucherCategory(v) === 'product') || null
      : null;
    const rawShippingVoucher = (!isGuest && customerInfo.shippingVoucher)
      ? vouchers.find(v => v.code === customerInfo.shippingVoucher && getVoucherCategory(v) === 'shipping') || null
      : null;
    const productEval = (!isGuest && rawProductVoucher) ? evaluateVoucher(rawProductVoucher, voucherEvalCtx) : null;
    const shippingEval = (!isGuest && rawShippingVoucher) ? evaluateVoucher(rawShippingVoucher, voucherEvalCtx) : null;
    const productVoucher = productEval?.eligible ? rawProductVoucher : null;
    const shippingVoucher = shippingEval?.eligible ? rawShippingVoucher : null;
    const productDiscount = productEval?.eligible ? productEval.discountAmount : 0;
    const shippingDiscount = shippingEval?.eligible ? shippingEval.discountAmount : 0;
    const discount = productDiscount + shippingDiscount;
    const shippingDistanceInfo = evaluateShippingDistance(shippingConfig, customerInfo);
    const payableBeforeCoins = Math.max(0, cartTotalVal - discount + shipping);
    const coinRedemption = !isGuest ? calculateCoinRedemption(user?.coins || 0, payableBeforeCoins, coinSettings) : null;
    const coinsUsed = (!isGuest && customerInfo.useCoins && coinRedemption?.usable) ? coinRedemption.maxRedeemableCoins : 0;
    const finalTotal = Math.max(0, payableBeforeCoins - coinsUsed);
    const earnedCoins = isGuest ? 0 : calculateEarnedCoins(finalTotal, coinSettings);
    const currentUid = isGuest ? 'guest' : (user?.uid || auth.currentUser?.uid || 'guest');
    const orderCode = 'HNCB-' + Math.floor(100000 + Math.random() * 900000);
    setLastPlacedOrderCode(orderCode);

    try {
      const fullAddr = `${customerInfo.address}, ${customerInfo.ward}, ${customerInfo.district}, ${customerInfo.province}`;
      
      if (!isGuest && user) {
        // If user has no saved addresses, save this as default address
        let currentAddresses = Array.isArray(user.addresses) ? user.addresses : [];
        const addressExists = currentAddresses.some((a: any) => a.fullAddress === fullAddr || (a.address === customerInfo.address && a.province === customerInfo.province));
        
        if (!addressExists) {
          const newAddrObj = {
            id: `addr-${Date.now()}`,
            name: customerInfo.name,
            phone: customerInfo.phone,
            province: customerInfo.province,
            district: customerInfo.district,
            ward: customerInfo.ward,
            address: customerInfo.address,
            fullAddress: fullAddr,
            isDefault: currentAddresses.length === 0
          };
          currentAddresses = [...currentAddresses, newAddrObj];
        }

        // Trừ xu đã dùng ngay khi đặt hàng; xu tích lũy mới sẽ được cộng khi đơn hàng giao thành công
        const userUpdates: any = {
          uid: currentUid,
          coins: Math.max(0, Math.floor(Number(user.coins) || 0) - coinsUsed),
          addresses: currentAddresses
        };
        await safeSetDoc(doc(db, "users", currentUid), userUpdates, { merge: true });
        setUser((prev: any) => ({ ...prev, ...userUpdates }));
      }

      const effectivePaymentMethod = customerInfo.paymentMethod;
      const bankSnapshot = effectivePaymentMethod === 'bank' ? resolveBankConfig(settings) : null;

      const blCheck = checkCustomerBlacklistStatus({
        phone: customerInfo.phone,
        email: customerInfo.email || user?.email,
        userId: user?.uid,
        name: customerInfo.name
      }, orders);

      const orderCustomerCode = getCustomerCode({
        customerCode: !isGuest ? user?.customerCode : undefined,
        userId: currentUid,
        email: customerInfo.email || (!isGuest ? user?.email : ''),
        phone: customerInfo.phone
      });

      const orderData = {
        orderCode,
        isGuest,
        userId: currentUid,
        customerCode: orderCustomerCode,
        isBlacklistAlert: Boolean(blCheck.isBlacklisted),
        blacklistReasons: blCheck.reasons,
        customer: {
          ...customerInfo,
          customerCode: orderCustomerCode,
          voucher: isGuest ? "" : (productVoucher?.code || ""),
          shippingVoucher: isGuest ? "" : (shippingVoucher?.code || ""),
          paymentMethod: effectivePaymentMethod,
          fullAddress: fullAddr
        },
        paymentMethod: effectivePaymentMethod,
        paymentStatus: 'pending' as const,
        paymentTransferContent: orderCode,
        bankSnapshot,
        items: itemsToOrder,
        voucherId: productVoucher?.id || "",
        shippingVoucherId: shippingVoucher?.id || "",
        voucherCode: isGuest ? "" : (productVoucher?.code || ""),
        shippingVoucherCode: isGuest ? "" : (shippingVoucher?.code || ""),
        total: finalTotal,
        discount,
        productDiscount,
        shippingDiscount,
        shipping,
        shippingDistanceInfo,
        coinsUsed,
        earnedCoins,
        earnedCoinsAwarded: false,
        status: "Chờ xác nhận",
        createdAt: new Date().toISOString()
      };

      const cleanOrderData = sanitizeFirestoreData(orderData);
      const orderRef = doc(collection(db, "orders"));
      await setDoc(orderRef, cleanOrderData);
      
      // Update voucher usedCount if applied (cả mã giảm giá SP & mã ưu đãi phí ship)
      const appliedVouchersToUpdate = [productVoucher, shippingVoucher].filter(
        (v, idx, arr) => v && v.id && arr.findIndex(x => x?.id === v.id) === idx
      );
      for (const usedV of appliedVouchersToUpdate) {
        try {
          await updateDoc(doc(db, "vouchers", usedV.id), {
            usedCount: (usedV.usedCount || 0) + 1
          });
        } catch (vErr) {
          console.warn("Voucher usage counter update note:", vErr);
        }
      }

      // If guest order, save to local storage for quick access in order tracking
      if (isGuest) {
        try {
          const existingGuestOrders = safeGetJsonArray<any>('hanachibi_guest_orders', [], isPlainObject);
          existingGuestOrders.unshift({
            id: orderRef.id,
            orderCode,
            createdAt: orderData.createdAt,
            total: finalTotal,
            phone: customerInfo.phone
          });
          safeSetItem('hanachibi_guest_orders', JSON.stringify(existingGuestOrders.slice(0, 10)));
        } catch (err) {
          console.warn("Saving guest order to storage err:", err);
        }
      }

      if (directBuyItem) {
        setDirectBuyItem(null);
      } else {
        if (isGuest) {
          setCart(prev => {
            const updated = prev.filter(item => !selectedCartItems.includes(getCartItemId(item)));
            safeSetItem('hanachibi_cart_guest', JSON.stringify(updated));
            return updated;
          });
        } else {
          setCart(prev => prev.filter(item => !selectedCartItems.includes(getCartItemId(item))));
        }
        setSelectedCartItems([]);
      }

      setShowQR(false);

      setOrderStatus('success');
      showAlert(`Đặt hàng thành công! Mã đơn: ${orderCode} 🌸`, "success");
      setTimeout(() => {
        setShowCheckout(false);
        setOrderStatus('idle');
      }, 3500);
    } catch (error) {
      console.error("Checkout execution error:", error);
      setOrderStatus('idle');
      handleFirestoreError(error, OperationType.WRITE, "orders");
    }
  };

  const handleCheckPaymentStatus = async (orderToCheck: any) => {
    if (!orderToCheck?.id) return;
    setIsCheckingPaymentStatus(true);
    try {
      // Nếu là giao dịch chờ chuyển khoản (chưa thành đơn hàng)
      if (orderToCheck.isPendingPayment || (orderToCheck.paymentStatus === 'unpaid' && !orderToCheck.orderCreated)) {
        const pendingSnap = await getDocFromServer(doc(db, "pending_payments", String(orderToCheck.id)));
        if (!pendingSnap.exists()) {
          showAlert("Không tìm thấy giao dịch chờ chuyển khoản này hoặc giao dịch đã bị hủy!", "error");
          return;
        }
        const pData = (pendingSnap.data() as any) || {};
        if (pData.paymentStatus === 'paid' && pData.orderCreated && pData.orderId) {
          let officialOrder: any = { id: pData.orderId, ...pData, isPendingPayment: false };
          try {
            const ordSnap = await getDocFromServer(doc(db, "orders", String(pData.orderId)));
            if (ordSnap.exists()) {
              officialOrder = { id: ordSnap.id, ...ordSnap.data(), isPendingPayment: false };
            }
          } catch {
            /* keep merged payload */
          }
          const orderedIds = Array.isArray(pData.orderedCartItemIds) ? pData.orderedCartItemIds : [];
          if (pData.isDirectBuy) {
            setDirectBuyItem(null);
          } else if (orderedIds.length > 0) {
            setCart(prev => {
              const updated = prev.filter(item => !orderedIds.includes(getCartItemId(item)));
              if (!user) safeSetItem('hanachibi_cart_guest', JSON.stringify(updated));
              return updated;
            });
            setSelectedCartItems(prev => prev.filter(id => !orderedIds.includes(id)));
          }
          setActiveBankPaymentOrder(prev => (prev && String(prev.id) === String(pendingSnap.id) ? officialOrder : prev));
          setStandaloneBankPaymentOrder(prev => (prev && String(prev.id) === String(pendingSnap.id) ? officialOrder : prev));
          setOrderTrackingPendingResults(prev => prev.filter(p => String(p.id) !== String(pendingSnap.id)));
          showAlert(`🎉 Chuyển khoản đã được xác nhận! Đơn hàng #${officialOrder.orderCode || pData.paymentCode} đã tự động duyệt sang "Chờ lấy hàng"!`, "success");
        } else {
          showAlert(
            "⏳ Giao dịch hiện CHƯA THANH TOÁN. Vì bạn chưa chuyển khoản thành công, đơn hàng chưa được tính là đã thanh toán và chưa thể tạo thành đơn hàng chính thức.",
            "info"
          );
        }
        return;
      }

      const snap = await getDocFromServer(doc(db, "orders", String(orderToCheck.id)));
      if (!snap.exists()) {
        showAlert("Không tìm thấy thông tin đơn hàng trên hệ thống!", "error");
        return;
      }
      const freshOrder = { id: snap.id, ...snap.data() } as any;
      setActiveBankPaymentOrder(prev => (prev && String(prev.id) === String(freshOrder.id) ? freshOrder : prev));
      setStandaloneBankPaymentOrder(prev => (prev && String(prev.id) === String(freshOrder.id) ? freshOrder : prev));
      setOrderDetail((prev: any) => (prev && String(prev.id) === String(freshOrder.id) ? freshOrder : prev));
      setOrderTrackingResults(prev => prev.map(item => (String(item.id) === String(freshOrder.id) ? freshOrder : item)));
      setOrders(prev => prev.map(item => (String(item.id) === String(freshOrder.id) ? freshOrder : item)));

      const statusInfo = getOrderPaymentStatusInfo(freshOrder);
      if (statusInfo.isPaid) {
        showAlert("🎉 Thanh toán đã được xác nhận thành công (Đã thanh toán)!", "success");
      } else {
        showAlert(
          "Đơn hàng hiện đang ở trạng thái Chờ thanh toán. Hệ thống sẽ tự động duyệt sang 'Chờ lấy hàng' ngay khi nhận được xác nhận chuyển khoản từ SePay Webhook (hoặc quản trị viên xác nhận thủ công).",
          "info"
        );
      }
    } catch (error) {
      console.error("Error checking payment status:", error);
      showAlert("Không thể kiểm tra trạng thái thanh toán lúc này. Vui lòng thử lại sau!", "error");
    } finally {
      setIsCheckingPaymentStatus(false);
    }
  };

  const handleBackToOrderFromPayment = (order: any) => {
    const isUnpaidPreOrder = Boolean(
      order?.isPendingPayment || (order?.paymentStatus === 'unpaid' && !order?.orderCreated)
    );
    const isReturningFromCheckout = Boolean(
      showCheckout && activeBankPaymentOrder && String(activeBankPaymentOrder.id) === String(order?.id)
    );
    setActiveBankPaymentOrder(null);
    setStandaloneBankPaymentOrder(null);
    setOrderStatus('idle');
    setShowQR(false);
    if (isUnpaidPreOrder) {
      // Nếu người dùng bấm Quay lại khi đang ở Checkout để sửa thông tin -> dọn sạch bản nháp tạm, không hiện/lưu trạng thái chưa thanh toán
      if (isReturningFromCheckout && order?.id) {
        const draftId = String(order.id);
        setOrderTrackingPendingResults(prev => prev.filter(p => String(p.id) !== draftId));
        deleteDoc(doc(db, "pending_payments", draftId)).catch(() => {});
      }
      return;
    }
    setShowCheckout(false);
    if (order) {
      setOrderDetail(order);
    }
  };

  // User Profile & Address Handlers
  const executeProfileUpdate = async (options?: { isConfirmedBirthdayChange?: boolean }) => {
    if (!user) return;
    const lastName = profileLastNameInput.trim();
    const firstName = profileFirstNameInput.trim();
    const combinedName = (lastName && firstName) 
      ? `${lastName} ${firstName}` 
      : (firstName || lastName || profileNameInput.trim());

    if (!isGoogleLoginCustomer && !firstName && !lastName && !profileNameInput.trim()) {
      showAlert("Vui lòng nhập họ và tên!", "error");
      return;
    }

    const isPhoneRegisteredAccount = Boolean(
      user.registeredBy === 'phone' || isSyntheticPhoneEmail(user.email)
    );
    const cleanCustomEmail = profileEmailInput.trim().toLowerCase();
    if (!isGoogleLoginCustomer && isPhoneRegisteredAccount && cleanCustomEmail) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanCustomEmail)) {
        showAlert("Địa chỉ Email / Gmail bổ sung không đúng định dạng!", "error");
        return;
      }
    }

    const nextBirthday = (profileBirthdayInput || "").trim();

    try {
      const updates: any = isGoogleLoginCustomer
        ? {
            name: (auth.currentUser?.displayName || "").trim() || user.name || "Khách hàng",
            birthday: nextBirthday
          }
        : { 
            name: combinedName || "",
            lastName: lastName || "",
            firstName: firstName || "",
            birthday: nextBirthday
          };

      if (options?.isConfirmedBirthdayChange) {
        const now = new Date();
        updates.birthdayLastChangedAt = formatLocalYmd(now);
        updates.birthdayNextChangeAt = computeNextYearlyDateYmd(now);
      }

      if (!isGoogleLoginCustomer) {
        updates.phone = profilePhoneInput.trim() || "";
      }

      if (!isGoogleLoginCustomer && isPhoneRegisteredAccount) {
        updates.customEmail = cleanCustomEmail;
        updates.hasCustomEmail = Boolean(cleanCustomEmail);
      }

      await safeUpdateDoc(doc(db, "users", user.uid), updates);
      if (!isGoogleLoginCustomer && auth.currentUser) {
        await updateProfile(auth.currentUser, { displayName: combinedName });
      }
      setUser((prev: any) => ({ ...prev, ...updates }));

      // Đồng bộ phiên localStorage nếu đang lưu phiên SĐT
      try {
        const stored = safeGetItem(CUSTOMER_SESSION_KEY) || safeGetItem('shop_user_session');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed && typeof parsed === 'object') {
            const safeCust = sanitizeSessionUserForStorage({ ...parsed, ...updates });
            if (safeCust) safeSetItem(CUSTOMER_SESSION_KEY, JSON.stringify(safeCust));
          }
        }
      } catch {
        /* ignore */
      }

      const phoneForLookup = (!isGoogleLoginCustomer && isPhoneRegisteredAccount) ? profilePhoneInput.trim() : "";
      if (phoneForLookup) {
        let cleanP = phoneForLookup.replace(/\D/g, '');
        if (cleanP.startsWith('84') && cleanP.length >= 11) {
          cleanP = '0' + cleanP.slice(2);
        }
        if (cleanP.length >= 9) {
          const safeLookupEmail = (user.email && !isSyntheticPhoneEmail(user.email)) ? user.email.toLowerCase().trim() : "";
          const lookupUpdates: Record<string, any> = {
            email: safeLookupEmail,
            customEmail: cleanCustomEmail || "",
            uid: user.uid,
            name: combinedName,
            registeredBy: 'phone',
            updatedAt: new Date().toISOString()
          };
          if (user.passwordHash) lookupUpdates.passwordHash = user.passwordHash;
          setDoc(doc(db, "phone_lookup", cleanP), lookupUpdates, { merge: true }).catch(() => {});
          if (cleanP.startsWith('0')) {
            setDoc(doc(db, "phone_lookup", '84' + cleanP.slice(1)), lookupUpdates, { merge: true }).catch(() => {});
          }
        }
      }

      if (!isGoogleLoginCustomer && isPhoneRegisteredAccount && cleanCustomEmail) {
        const emailKey = cleanCustomEmail.replace(/[^a-zA-Z0-9]/g, '_');
        try {
          const existingLookupSnap = await getDoc(doc(db, "email_lookup", emailKey));
          const existingData = existingLookupSnap.exists() ? existingLookupSnap.data() : null;
          // Chỉ ghi đánh dấu contact-only nếu email chưa thuộc sở hữu tài khoản đăng nhập chính nào; không ghi loginEmail và không liên kết tài khoản
          if (!existingLookupSnap.exists() || existingData?.isContactOnly === true) {
            setDoc(doc(db, "email_lookup", emailKey), {
              email: cleanCustomEmail,
              customEmail: cleanCustomEmail,
              isContactOnly: true,
              name: combinedName,
              uid: user.uid,
              updatedAt: new Date().toISOString()
            }, { merge: true }).catch(() => {});
          }
        } catch {
          // non-blocking
        }
      }

      showAlert(
        options?.isConfirmedBirthdayChange && updates.birthdayNextChangeAt
          ? `Đã cập nhật ngày sinh thành công! Bạn có thể đổi lại từ ngày ${formatYmdToDdMmYyyy(updates.birthdayNextChangeAt)}. ✨`
          : "Đã cập nhật thông tin tài khoản thành công! ✨",
        "success"
      );
    } catch (error) {
      console.warn("Update profile notice:", error);
      showAlert("Không thể cập nhật thông tin người dùng.", "error");
    }
  };

  const handleUpdateProfile = async () => {
    if (!user) return;
    const lastName = profileLastNameInput.trim();
    const firstName = profileFirstNameInput.trim();
    if (!isGoogleLoginCustomer && !firstName && !lastName && !profileNameInput.trim()) {
      showAlert("Vui lòng nhập họ và tên!", "error");
      return;
    }

    const isPhoneRegisteredAccount = Boolean(
      user.registeredBy === 'phone' || isSyntheticPhoneEmail(user.email)
    );
    const cleanCustomEmail = profileEmailInput.trim().toLowerCase();
    if (!isGoogleLoginCustomer && isPhoneRegisteredAccount && cleanCustomEmail) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanCustomEmail)) {
        showAlert("Địa chỉ Email / Gmail bổ sung không đúng định dạng!", "error");
        return;
      }
    }

    const savedBirthday = typeof user.birthday === 'string' ? user.birthday.trim() : '';
    const nextBirthday = (profileBirthdayInput || '').trim();

    if (savedBirthday && !nextBirthday) {
      showAlert("Không thể xóa ngày sinh đã lưu trên tài khoản!", "warning");
      setProfileBirthdayInput(savedBirthday);
      return;
    }

    if (savedBirthday && nextBirthday !== savedBirthday) {
      if (!parseMonthDayFromDateInput(nextBirthday)) {
        showAlert("Ngày sinh không hợp lệ!", "error");
        return;
      }
      const now = new Date();
      const eligibility = getBirthdayEditEligibility(user, now);
      if (!eligibility.canEdit) {
        showAlert(
          `Bạn đã hết lượt đổi ngày/tháng sinh. Vui lòng chờ đến đúng ngày ${eligibility.nextAllowedDisplay} mới có thể đổi lại!`,
          "warning"
        );
        setProfileBirthdayInput(savedBirthday);
        return;
      }

      const nextAllowedYmd = computeNextYearlyDateYmd(now);
      const nextAllowedDisplay = formatYmdToDdMmYyyy(nextAllowedYmd) || nextAllowedYmd;
      const currentYear = now.getFullYear();
      const uidStr = String(user.uid || '');
      const localSeen = safeGetJsonArray<string>(`shop_seen_greetings_${uidStr}`, [], (x) => typeof x === 'string');
      const localClaimed = safeGetJsonArray<number>(`shop_birthday_claimed_${uidStr}`, [], (x) => typeof x === 'number' && Number.isFinite(x));
      const alreadyClaimedThisYear = hasReceivedBirthdayVoucherForYear(user, localSeen, currentYear, localClaimed);

      const noteLines = [
        `Lưu ý: Khách hàng chỉ có 1 lượt đổi ngày/tháng sinh. Sau khi đổi, bạn phải chờ đến đúng ngày ${nextAllowedDisplay} (năm sau) mới được đổi lại.`,
        alreadyClaimedThisYear
          ? `Bạn đã nhận voucher sinh nhật năm ${currentYear}, nên sau khi đổi ngày sinh sẽ KHÔNG được nhận lại voucher sinh nhật trong năm ${currentYear} nữa.`
          : `Nếu bạn chưa nhận voucher sinh nhật năm ${currentYear}, bạn vẫn sẽ nhận được ưu đãi vào ngày sinh mới trong năm ${currentYear}; nếu đã nhận rồi thì sẽ không được nhận lại trong năm nay.`
      ];

      showConfirm(
        "Bạn có chắc chắn muốn đổi ngày sinh?",
        () => {
          void executeProfileUpdate({ isConfirmedBirthdayChange: true });
        },
        {
          note: noteLines.join('\n'),
          confirmLabel: 'Chắc chắn đổi',
          confirmTone: 'primary'
        }
      );
      return;
    }

    await executeProfileUpdate({ isConfirmedBirthdayChange: false });
  };

  const handleSendResetPasswordFromProfile = async () => {
    const isPhoneUser = Boolean(user?.registeredBy === 'phone' || isSyntheticPhoneEmail(user?.email || auth.currentUser?.email || ""));
    if (isPhoneUser) {
      setShowUserProfileModal(false);
      setAuthError("");
      setOtpSimulator(null);
      setForgotStep('input');
      setForgotIdentifier(user?.phone || "");
      setLoginForm(prev => ({ ...prev, password: "", confirmPassword: "" }));
      setShowPassword(false);
      setShowConfirmPassword(false);
      setAuthMode('forgot_password');
      setShowLogin(true);
      return;
    }
    if (!auth.currentUser?.email) {
      showAlert("Không tìm thấy địa chỉ email của tài khoản!", "error");
      return;
    }
    try {
      await sendPasswordResetEmail(auth, auth.currentUser.email);
      showAlert(`Đã gửi email đặt lại mật khẩu đến ${auth.currentUser.email}. Vui lòng kiểm tra hộp thư! ✉️✨`, "success");
    } catch (err: any) {
      console.warn("Send reset email error:", err);
      showAlert("Không thể gửi email đặt lại mật khẩu. Vui lòng thử lại sau!", "error");
    }
  };

  const handleSendChangePwdOtp = async () => {
    if (!user) return;
    let cleanPhone = String(user.phone || profilePhoneInput || "").replace(/\D/g, '');
    if (cleanPhone.startsWith('84') && cleanPhone.length >= 11) {
      cleanPhone = '0' + cleanPhone.slice(2);
    }
    if (!cleanPhone || cleanPhone.length < 9 || cleanPhone.length > 11) {
      showAlert("Tài khoản chưa có số điện thoại hợp lệ để nhận mã OTP SMS!", "error");
      return;
    }

    setIsSendingChangePwdOtp(true);
    try {
      const resp = await fetch("/api/otp/send-sms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: cleanPhone, purpose: "change_password" })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data?.success) {
        showAlert(data?.error || "Không thể gửi tin nhắn SMS OTP. Vui lòng thử lại sau!", "error");
        return;
      }

      setChangePwdOtpSent(true);
      setChangePwdOtpCountdown(Number(data.expiresInSeconds) || 300);
      setChangePwdResendCountdown(Number(data.resendAfterSeconds) || 60);
      setChangePwdOtpInput("");
      if (data.simulated && data.simulatedSms?.code) {
        setChangePwdOtpSimulator({
          show: true,
          target: cleanPhone,
          code: data.simulatedSms.code,
          message: data.simulatedSms.message || ""
        });
      } else {
        setChangePwdOtpSimulator(null);
      }
    } catch {
      showAlert("Không thể kết nối đến máy chủ gửi tin nhắn SMS OTP!", "error");
    } finally {
      setIsSendingChangePwdOtp(false);
    }
  };

  const handleChangePassword = async () => {
    if (!user) {
      showAlert("Vui lòng đăng nhập để thực hiện đổi mật khẩu!", "error");
      return;
    }

    const isPhoneAccount = Boolean(user.registeredBy === 'phone' || isSyntheticPhoneEmail(user.email));
    const isGoogleUser = Boolean(auth.currentUser?.providerData?.some(p => p.providerId === 'google.com')) && !isPhoneAccount;
    const hasPasswordProvider = isPhoneAccount || Boolean(auth.currentUser?.providerData?.some(p => p.providerId === 'password'));

    if (hasPasswordProvider && !oldPasswordInput) {
      showAlert("Vui lòng nhập mật khẩu hiện tại của bạn!", "error");
      return;
    }

    if (!newPasswordInput || newPasswordInput.length < 6) {
      showAlert("Mật khẩu mới phải có ít nhất 6 ký tự!", "error");
      return;
    }

    if (newPasswordInput !== confirmNewPasswordInput) {
      showAlert("Xác nhận mật khẩu không trùng khớp!", "error");
      return;
    }

    if (oldPasswordInput && newPasswordInput === oldPasswordInput) {
      showAlert("Mật khẩu mới không được trùng với mật khẩu hiện tại!", "error");
      return;
    }

    let cleanPhone = String(user.phone || profilePhoneInput || "").replace(/\D/g, '');
    if (cleanPhone.startsWith('84') && cleanPhone.length >= 11) {
      cleanPhone = '0' + cleanPhone.slice(2);
    }

    if (isPhoneAccount && cleanPhone) {
      const cleanOtp = changePwdOtpInput.trim().replace(/\D/g, '');
      if (cleanOtp.length !== 6) {
        showAlert("Vui lòng gửi và nhập đầy đủ mã xác thực OTP gồm 6 chữ số từ tin nhắn SMS!", "error");
        return;
      }
      if (changePwdOtpSent && changePwdOtpCountdown <= 0) {
        showAlert("Mã OTP đã hết hiệu lực (quá 5 phút)! Vui lòng bấm gửi lại mã OTP.", "error");
        return;
      }
    }

    setIsChangingPassword(true);
    try {
      // Nếu tài khoản chỉ đăng nhập Google và chưa có mật khẩu
      if (isGoogleUser && !hasPasswordProvider && auth.currentUser) {
        try {
          await updatePassword(auth.currentUser, newPasswordInput);
          setOldPasswordInput("");
          setNewPasswordInput("");
          setConfirmNewPasswordInput("");
          showAlert("Đã thiết lập mật khẩu thành công cho tài khoản của bạn! 🔒✨", "success");
          return;
        } catch (gErr: any) {
          if (gErr.code === "auth/requires-recent-login" && auth.currentUser.email) {
            await sendPasswordResetEmail(auth, auth.currentUser.email).catch(() => {});
            showAlert("Đã gửi email thiết lập mật khẩu đến " + auth.currentUser.email + ". Vui lòng kiểm tra hộp thư!", "success");
          } else {
            showAlert(gErr.message || "Không thể thiết lập mật khẩu. Vui lòng thử lại sau!", "error");
          }
          return;
        }
      }

      // 1. Xác thực mật khẩu hiện tại (hỗ trợ cả Firebase Auth lẫn mật khẩu đã đặt lại qua OTP)
      let reauthSucceeded = false;
      if (hasPasswordProvider && oldPasswordInput) {
        const oldHash = await safeHashPassword(oldPasswordInput);
        let hashMatched = false;
        let hasStoredHash = false;

        if (cleanPhone) {
          const pSnap = await getDoc(doc(db, "phone_lookup", cleanPhone));
          const rSnap = await getDoc(doc(db, "password_resets", cleanPhone));
          const uSnap = await getDoc(doc(db, "users", user.uid)).catch(() => null);
          const pHash = pSnap.exists() ? pSnap.data()?.passwordHash : (uSnap?.exists() ? uSnap.data()?.passwordHash : "");
          const pUpdated = String(pSnap.exists() ? (pSnap.data()?.passwordUpdatedAt || "") : (uSnap?.exists() ? (uSnap.data()?.passwordUpdatedAt || "") : ""));
          const rHash = rSnap.exists() ? rSnap.data()?.hash : "";
          const rUpdated = String(rSnap.exists() ? (rSnap.data()?.updatedAt || "") : "");
          const latestStored = (rHash && (!pUpdated || rUpdated >= pUpdated)) ? rHash : (pHash || rHash);
          if (latestStored) {
            hasStoredHash = true;
            if (latestStored === oldHash) hashMatched = true;
          }
        }

        if (auth.currentUser?.email) {
          try {
            const credential = EmailAuthProvider.credential(auth.currentUser.email, oldPasswordInput);
            await reauthenticateWithCredential(auth.currentUser, credential);
            reauthSucceeded = true;
          } catch {
            reauthSucceeded = false;
          }
        }

        if (!reauthSucceeded && !(hashMatched && hasStoredHash)) {
          showAlert("Mật khẩu hiện tại không chính xác! Bạn có thể bấm 'Quên mật khẩu hiện tại' bên dưới.", "error");
          return;
        }
      }

      // 2. Xác thực mã OTP SMS thật cho tài khoản SĐT
      if (isPhoneAccount && cleanPhone) {
        const cleanOtp = changePwdOtpInput.trim().replace(/\D/g, '');
        const verifyResp = await fetch("/api/otp/verify-sms", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ phone: cleanPhone, code: cleanOtp, purpose: "change_password" })
        });
        const verifyData = await verifyResp.json().catch(() => ({}));
        if (!verifyResp.ok || !verifyData?.verified) {
          showAlert(verifyData?.error || "Mã xác thực OTP không chính xác hoặc đã hết hạn!", "error");
          return;
        }
      }

      // 3. Cập nhật mật khẩu mới đồng bộ lên Firebase Auth (nếu khả dụng) + Firestore
      const nowIso = new Date().toISOString();
      const newHash = await safeHashPassword(newPasswordInput);
      const rawAccEmail = (user.email || auth.currentUser?.email || "").toLowerCase().trim();
      const accountEmail = isSyntheticPhoneEmail(rawAccEmail) ? "" : rawAccEmail;

      if (auth.currentUser && reauthSucceeded) {
        await updatePassword(auth.currentUser, newPasswordInput).catch(() => {});
      }

      if (cleanPhone) {
        const lookupUpdates = {
          email: accountEmail,
          uid: user.uid,
          passwordHash: newHash,
          passwordUpdatedAt: nowIso,
          updatedAt: nowIso
        };
        await setDoc(doc(db, "phone_lookup", cleanPhone), lookupUpdates, { merge: true }).catch(() => {});
        if (cleanPhone.startsWith('0')) {
          await setDoc(doc(db, "phone_lookup", '84' + cleanPhone.slice(1)), lookupUpdates, { merge: true }).catch(() => {});
        }
        await setDoc(doc(db, "password_resets", cleanPhone), {
          email: accountEmail,
          hash: newHash,
          uid: user.uid,
          updatedAt: nowIso
        }).catch(() => {});
      }

      if (accountEmail) {
        const emailKey = accountEmail.replace(/[^a-zA-Z0-9]/g, '_');
        await setDoc(doc(db, "password_resets", emailKey), {
          email: accountEmail,
          hash: newHash,
          uid: user.uid,
          updatedAt: nowIso
        }).catch(() => {});
      }

      await safeUpdateDoc(doc(db, "users", user.uid), {
        passwordHash: newHash,
        passwordUpdatedAt: nowIso
      }).catch(() => {});

      setUser((prev: any) => prev ? ({ ...prev, passwordHash: newHash, passwordUpdatedAt: nowIso }) : prev);
      try {
        const stored = safeGetItem(CUSTOMER_SESSION_KEY) || safeGetItem('shop_user_session');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed && typeof parsed === 'object') {
            const safeCust = sanitizeSessionUserForStorage({ ...parsed, passwordUpdatedAt: nowIso });
            if (safeCust) safeSetItem(CUSTOMER_SESSION_KEY, JSON.stringify(safeCust));
          }
        }
      } catch {
        /* ignore */
      }

      setOldPasswordInput("");
      setNewPasswordInput("");
      setConfirmNewPasswordInput("");
      setChangePwdOtpInput("");
      setChangePwdOtpSent(false);
      setChangePwdOtpCountdown(0);
      setChangePwdResendCountdown(0);
      setChangePwdOtpSimulator(null);
      showAlert("Đổi mật khẩu thành công! 🔒✨", "success");
    } catch (error: any) {
      console.warn("Change password status:", error?.code);
      showAlert(error?.message || "Không thể đổi mật khẩu. Vui lòng thử lại sau!", "error");
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleAddNewAddress = async () => {
    if (!user) return;
    if (!newAddressForm.name || !newAddressForm.phone || !newAddressForm.province || !newAddressForm.district || !newAddressForm.ward || !newAddressForm.address) {
      showAlert("Vui lòng điền đầy đủ thông tin địa chỉ!", "error");
      return;
    }

    const fullAddress = `${newAddressForm.address}, ${newAddressForm.ward}, ${newAddressForm.district}, ${newAddressForm.province}`;
    const newAddr = {
      id: `addr-${Date.now()}`,
      ...newAddressForm,
      fullAddress
    };

    let updatedAddresses = [...(user.addresses || [])];
    if (newAddressForm.isDefault || updatedAddresses.length === 0) {
      updatedAddresses = updatedAddresses.map(a => ({ ...a, isDefault: false }));
      newAddr.isDefault = true;
    }
    updatedAddresses.push(newAddr);
    // Địa chỉ nào được để làm mặc định thì sẽ được đứng đầu tiên
    updatedAddresses.sort((a: any, b: any) => (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0));

    try {
      await safeUpdateDoc(doc(db, "users", user.uid), { addresses: updatedAddresses });
      setUser((prev: any) => ({ ...prev, addresses: updatedAddresses }));
      if (showCheckout) {
        setCustomerInfo(prev => ({
          ...prev,
          name: newAddr.name,
          phone: newAddr.phone,
          province: newAddr.province,
          district: newAddr.district,
          ward: newAddr.ward,
          address: newAddr.address
        }));
        setShowAddressPicker(false);
      }
      setShowAddAddressModal(false);
      setNewAddressForm({ name: "", phone: "", province: "", district: "", ward: "", address: "", isDefault: false });
      showAlert("Đã thêm địa chỉ giao hàng mới! 📍", "success");
    } catch (error) {
      console.error("Save address error:", error);
      showAlert("Không thể lưu địa chỉ mới.", "error");
    }
  };

  const handleDeleteAddress = async (addrId: string) => {
    if (!user) return;
    const updatedAddresses = (user.addresses || []).filter((a: any) => a.id !== addrId);
    if (updatedAddresses.length > 0 && !updatedAddresses.some((a: any) => a.isDefault)) {
      updatedAddresses[0].isDefault = true;
    }
    updatedAddresses.sort((a: any, b: any) => (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0));
    try {
      await safeUpdateDoc(doc(db, "users", user.uid), { addresses: updatedAddresses });
      setUser((prev: any) => ({ ...prev, addresses: updatedAddresses }));
      showAlert("Đã xóa địa chỉ thành công!", "success");
    } catch (error) {
      console.error("Delete address error:", error);
      showAlert("Không thể xóa địa chỉ.", "error");
    }
  };

  const handleSetDefaultAddress = async (addrId: string) => {
    if (!user) return;
    const updatedAddresses = (user.addresses || []).map((a: any) => ({
      ...a,
      isDefault: a.id === addrId
    }));
    // Địa chỉ nào được để làm mặc định thì sẽ được đứng đầu tiên
    updatedAddresses.sort((a: any, b: any) => (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0));
    try {
      await safeUpdateDoc(doc(db, "users", user.uid), { addresses: updatedAddresses });
      setUser((prev: any) => ({ ...prev, addresses: updatedAddresses }));
      showAlert("Đã đặt làm địa chỉ mặc định! 🌟", "success");
    } catch (error) {
      console.error("Set default address error:", error);
      showAlert("Không thể đặt địa chỉ mặc định.", "error");
    }
  };

  // Quick Order Modifications from Cancellation Modal (not an order cancellation)
  const handleQuickUpdateOrderAddress = async () => {
    if (!cancellingOrder) return;
    if (!quickEditOrderAddress.name || !quickEditOrderAddress.phone || !quickEditOrderAddress.province || !quickEditOrderAddress.district || !quickEditOrderAddress.ward || !quickEditOrderAddress.address) {
      showAlert("Vui lòng nhập đầy đủ thông tin nhận hàng!", "error");
      return;
    }
    const fullAddress = `${quickEditOrderAddress.address}, ${quickEditOrderAddress.ward}, ${quickEditOrderAddress.district}, ${quickEditOrderAddress.province}`;
    const updatedCustomer = {
      ...cancellingOrder.customer,
      ...quickEditOrderAddress,
      fullAddress
    };
    const updatePayload: any = {
      customer: updatedCustomer,
      cancelReason: "",
      cancelledBy: "",
      cancelledByType: "",
      adminCancelReason: "",
      modifiedWithoutCancel: true,
      lastModifiedAt: new Date().toISOString(),
      ...(cancellingOrder.status === 'Đã hủy' ? { status: cancellingOrder.previousStatus || 'Chờ xác nhận' } : {})
    };
    try {
      await updateDoc(doc(db, "orders", String(cancellingOrder.id)), updatePayload);
      setOrderTrackingResults(prev => prev.map(o => String(o.id) === String(cancellingOrder.id) ? { ...o, ...updatePayload } : o));
      setOrderDetail((prev: any) => prev && String(prev.id) === String(cancellingOrder.id) ? { ...prev, ...updatePayload } : prev);
      setShowCancelModal(null);
      setCancellingOrder(null);
      setCancelReason("");
      setCancelStep('confirm');
      showAlert("Đã cập nhật thông tin nhận hàng của đơn thành công! ✨", "success");
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${cancellingOrder.id}`);
    }
  };

  const handleQuickUpdateOrderItems = async () => {
    if (!cancellingOrder || quickEditOrderItems.length === 0) return;
    const newItems = [...quickEditOrderItems];
    const subtotal = newItems.reduce((sum, it) => sum + (it.product.price * it.quantity), 0);
    const shipping = cancellingOrder.shipping || 20000;
    const discount = cancellingOrder.discount || 0;
    const coinsUsed = cancellingOrder.coinsUsed || 0;
    const newTotal = Math.max(0, subtotal - discount + shipping - coinsUsed);
    const updatePayload: any = {
      items: newItems,
      total: newTotal,
      cancelReason: "",
      cancelledBy: "",
      cancelledByType: "",
      adminCancelReason: "",
      modifiedWithoutCancel: true,
      lastModifiedAt: new Date().toISOString(),
      ...(cancellingOrder.status === 'Đã hủy' ? { status: cancellingOrder.previousStatus || 'Chờ xác nhận' } : {})
    };

    try {
      await updateDoc(doc(db, "orders", String(cancellingOrder.id)), updatePayload);
      setOrderTrackingResults(prev => prev.map(o => String(o.id) === String(cancellingOrder.id) ? { ...o, ...updatePayload } : o));
      setOrderDetail((prev: any) => prev && String(prev.id) === String(cancellingOrder.id) ? { ...prev, ...updatePayload } : prev);
      setShowCancelModal(null);
      setCancellingOrder(null);
      setCancelReason("");
      setCancelStep('confirm');
      showAlert("Đã cập nhật sản phẩm trong đơn hàng thành công! ✨", "success");
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${cancellingOrder.id}`);
    }
  };

  // Voucher Management (Admin - Enhanced Shopee Promotions)
  const handleSavePromotionVoucher = async (vData: any): Promise<boolean> => {
    const actionType = vData?.id ? 'edit' : 'create';
    if (!hasModuleAction('promotions', actionType)) {
      showAlert("Bạn không có quyền tạo hoặc chỉnh sửa mã ưu đãi!", "error");
      return false;
    }

    const normalizedCode = String(vData?.code || '').trim().toUpperCase();
    if (!normalizedCode || normalizedCode.length < 3) {
      showAlert("Mã Voucher phải có ít nhất 3 ký tự hợp lệ!", "error");
      return false;
    }

    const vId = vData?.id ? String(vData.id) : '';
    const isDuplicateCode = vouchers.some(
      (item) => String(item.code || '').trim().toUpperCase() === normalizedCode && String(item.id || '') !== vId
    );
    if (isDuplicateCode) {
      showAlert(`Mã Voucher "${normalizedCode}" đã tồn tại! Vui lòng nhập mã khác.`, "error");
      return false;
    }

    try {
      const resolvedDiscountType = vData?.discountType === 'fixed' ? 'fixed' : 'percent';
      const resolvedMaxDiscountLimit = resolvedDiscountType === 'percent' ? vData?.maxDiscountLimit !== false : false;
      const nowIso = new Date().toISOString();

      const cleanData = sanitizeFirestoreData({
        name: String(vData?.name || '').trim() || `Ưu đãi ${normalizedCode}`,
        code: normalizedCode,
        voucherType: vData?.voucherType === 'shipping' ? 'shipping' : 'product',
        discountType: resolvedDiscountType,
        discount: resolvedDiscountType === 'fixed' ? Math.max(0, Number(vData?.discount) || 0) : 0,
        discountPercent: resolvedDiscountType === 'percent' ? Math.min(100, Math.max(0, Number(vData?.discountPercent) || 0)) : 0,
        maxDiscountLimit: resolvedMaxDiscountLimit,
        maxDiscount: resolvedDiscountType === 'percent' && resolvedMaxDiscountLimit ? Math.max(0, Number(vData?.maxDiscount) || 0) : 0,
        minOrder: Math.max(0, Number(vData?.minOrder) || 0),
        startDate: String(vData?.startDate || ''),
        expiryDate: vData?.noExpiry ? '' : String(vData?.expiryDate || ''),
        noExpiry: Boolean(vData?.noExpiry),
        maxUsage: Math.max(1, Number(vData?.maxUsage) || 100),
        usedCount: Math.max(0, Number(vData?.usedCount) || 0),
        maxUsagePerCustomer: Math.max(1, Number(vData?.maxUsagePerCustomer) || 1),
        applicableCategories: Array.isArray(vData?.applicableCategories) && vData.applicableCategories.length > 0 ? vData.applicableCategories : ['all'],
        applicablePayments: Array.isArray(vData?.applicablePayments) && vData.applicablePayments.length > 0 ? vData.applicablePayments : ['all'],
        targetAudience: String(vData?.targetAudience || 'all'),
        anniversaryYears: Math.max(1, Number(vData?.anniversaryYears) || 1),
        status: vData?.status === 'inactive' ? 'inactive' : 'active',
        description: String(vData?.description || ''),
        updatedAt: nowIso
      });

      // Nếu Firestore collection "vouchers" đang rỗng, lưu các mã mặc định trước để không bị mất khi thêm mã mới đầu tiên
      const existingSnap = await getDocs(collection(db, "vouchers")).catch(() => null);
      if (existingSnap && existingSnap.empty) {
        for (const defV of DEFAULT_INITIAL_VOUCHERS) {
          if (defV.id !== vId && defV.code !== normalizedCode) {
            await setDoc(doc(db, "vouchers", defV.id), sanitizeFirestoreData({ ...defV, updatedAt: nowIso }), { merge: true });
          }
        }
      }

      if (vId) {
        await setDoc(doc(db, "vouchers", vId), { ...cleanData, id: vId }, { merge: true });
        setVouchers(prev => prev.map(item => (String(item.id) === vId || String(item.code || '').toUpperCase() === normalizedCode) ? { ...item, ...cleanData, id: vId } : item));
        showAlert("Đã cập nhật chương trình ưu đãi thành công! ✨", "success");
      } else {
        const vRef = doc(collection(db, "vouchers"));
        const newRecord = sanitizeFirestoreData({ ...cleanData, id: vRef.id, createdAt: nowIso });
        await setDoc(vRef, newRecord);
        setVouchers(prev => {
          const filtered = prev.filter(item => String(item.code || '').toUpperCase() !== normalizedCode && String(item.id) !== vRef.id);
          return [newRecord, ...filtered];
        });
        showAlert("Đã hoàn tất & đăng chương trình khuyến mãi mới! 🎉", "success");
      }
      return true;
    } catch (error) {
      console.error("Save voucher error:", error);
      showAlert("Không thể lưu mã ưu đãi lên hệ thống. Vui lòng thử lại!", "error");
      return false;
    }
  };

  const handleToggleVoucherStatus = async (v: any) => {
    if (!hasModuleAction('promotions', 'edit')) {
      showAlert("Bạn không có quyền thay đổi trạng thái mã ưu đãi!", "error");
      return;
    }
    const newStatus = v.status === 'inactive' ? 'active' : 'inactive';
    try {
      if (v.id) {
        await updateDoc(doc(db, "vouchers", v.id), { status: newStatus });
      }
    } catch (error) {
      console.warn("Firestore status toggle warning:", error);
    }
    setVouchers(prev => prev.map(item => (item.id === v.id || item.code === v.code) ? { ...item, status: newStatus } : item));
    showAlert(`Đã ${newStatus === 'active' ? 'bật lại' : 'tạm dừng'} mã ưu đãi ${v.code}!`, "info");
  };

  const handleDeleteVoucher = async (vId: string, code: string) => {
    if (!hasModuleAction('promotions', 'delete')) {
      showAlert("Bạn không có quyền xóa mã ưu đãi!", "error");
      return;
    }
    try {
      if (vId) {
        await deleteDoc(doc(db, "vouchers", vId));
      }
    } catch (error) {
      console.warn("Firestore delete warning:", error);
    }
    setVouchers(prev => prev.filter(v => (v.id ? v.id !== vId : v.code !== code)));
    showAlert("Đã xóa mã ưu đãi thành công!", "success");
  };

  // Flash Sale Management (Admin & Sync)
  const handleRepeatFlashSaleTimer = async (customHours?: number, customMinutes?: number) => {
    if (!hasModuleAction('flash_sale', 'edit')) {
      showAlert("Bạn không có quyền kích hoạt lại Flash Sale!", "error");
      return;
    }
    const hours = customHours !== undefined ? customHours : (flashSaleConfig.durationHours || 2);
    const minutes = customMinutes !== undefined ? customMinutes : (flashSaleConfig.durationMinutes || 45);
    const totalMs = (hours * 60 + minutes) * 60 * 1000;
    const newEndTime = new Date(Date.now() + Math.max(60000, totalMs)).toISOString();

    const updatedConfig = {
      ...flashSaleConfig,
      isActive: true,
      durationHours: hours,
      durationMinutes: minutes,
      endTime: newEndTime,
      lastResetAt: new Date().toISOString()
    };

    if (typeof window !== 'undefined') {
      try {
        safeSetItem("hanachibi_flash_sale_config", JSON.stringify(updatedConfig));
        safeSetItem("hanachibi_flash_sale_endTime", newEndTime);
      } catch (err) {
        console.warn("Lỗi lưu flash sale repeat vào storage:", err);
      }
    }

    setFlashSaleConfig(updatedConfig);
    setTimeLeft(computeTimeRemaining(newEndTime, updatedConfig.autoRepeat, hours, minutes));

    try {
      await setDoc(doc(db, "settings", "flash_sale"), updatedConfig, { merge: true });
      showAlert(`Đã bật lại đợt Flash Sale thành công! ⚡ Đếm ngược ${hours}h ${minutes > 0 ? `${minutes}p` : ''} và đã tự động đảo danh sách sản phẩm`, "success");
    } catch (error) {
      console.error("Error resetting flash sale timer:", error);
      showAlert("Không thể cập nhật đồng hồ Flash Sale.", "error");
    }
  };

  const handleSaveFlashSaleConfig = async (
    newConfig: Partial<typeof flashSaleConfig>,
    options?: { silent?: boolean }
  ) => {
    if (!hasModuleAction('flash_sale', 'edit') && !hasModuleAction('flash_sale', 'create') && !hasModuleAction('flash_sale', 'delete')) {
      showAlert("Bạn không có quyền chỉnh sửa cấu hình Flash Sale!", "error");
      return;
    }
    let targetEndTime = newConfig.endTime || flashSaleConfig.endTime;
    const targetHours = newConfig.durationHours ?? flashSaleConfig.durationHours ?? 2;
    const targetMinutes = newConfig.durationMinutes ?? flashSaleConfig.durationMinutes ?? 45;
    const targetAutoRepeat = newConfig.autoRepeat !== undefined ? newConfig.autoRepeat : flashSaleConfig.autoRepeat;

    const resolvedModes = resolveFlashSaleModes({
      ...flashSaleConfig,
      ...newConfig
    });
    const targetIsActive = newConfig.isActive !== undefined
      ? Boolean(newConfig.isActive)
      : (resolvedModes.periodicEnabled || resolvedModes.eventsEnabled);

    // If activating and previous timer has already passed, compute fresh countdown
    if (targetIsActive) {
      const endMs = targetEndTime ? new Date(targetEndTime).getTime() : 0;
      if (isNaN(endMs) || endMs <= Date.now()) {
        const totalMs = (targetHours * 60 + targetMinutes) * 60 * 1000;
        targetEndTime = new Date(Date.now() + Math.max(60000, totalMs)).toISOString();
      }
    }

    const merged = {
      ...flashSaleConfig,
      ...newConfig,
      dailySlots: newConfig.dailySlots || flashSaleConfig.dailySlots || [],
      events: newConfig.events || flashSaleConfig.events || [],
      isMasterEnabled: resolvedModes.isAllModesEnabled,
      periodicEnabled: resolvedModes.periodicEnabled,
      eventsEnabled: resolvedModes.eventsEnabled,
      activeMode: resolvedModes.activeMode,
      isActive: targetIsActive,
      autoRepeat: targetAutoRepeat,
      durationHours: targetHours,
      durationMinutes: targetMinutes,
      endTime: targetEndTime,
      lastResetAt: new Date().toISOString()
    };

    if (typeof window !== 'undefined') {
      try {
        safeSetItem("hanachibi_flash_sale_config", JSON.stringify(merged));
        if (merged.endTime) {
          safeSetItem("hanachibi_flash_sale_endTime", merged.endTime);
        }
        if (merged.dailySlots && Array.isArray(merged.dailySlots)) {
          safeSetItem('shop_flashsale_daily_slots', JSON.stringify(merged.dailySlots));
        }
        if (merged.events && Array.isArray(merged.events)) {
          safeSetItem('shop_flashsale_events', JSON.stringify(merged.events));
        }
        safeSetItem('shop_flashsale_master_enabled', String(resolvedModes.isAllModesEnabled));
        safeSetItem('shop_flashsale_periodic_enabled', String(resolvedModes.periodicEnabled));
        safeSetItem('shop_flashsale_events_enabled', String(resolvedModes.eventsEnabled));
        safeSetItem('shop_flashsale_active_mode', resolvedModes.activeMode);
        window.dispatchEvent(new CustomEvent('shop_flashsale_updated'));
      } catch (err) {
        console.warn("Lỗi lưu flash sale config vào storage:", err);
      }
    }

    setFlashSaleConfig(merged);
    setTimeLeft(computeTimeRemaining(targetEndTime, targetAutoRepeat, targetHours, targetMinutes));

    try {
      await setDoc(doc(db, "settings", "flash_sale"), merged, { merge: true });
      if (!options?.silent) {
        showAlert(
          targetIsActive
            ? "Đã lưu cài đặt Flash Sale & kích hoạt thành công! ✨"
            : "Đã lưu cài đặt Flash Sale (Đang ở trạng thái Tắt/Ẩn)",
          "success"
        );
      }
      setIsFlashSaleSettingsModalOpen(false);
    } catch (error) {
      console.error("Error saving flash sale config:", error);
      showAlert("Không thể lưu cài đặt Flash Sale.", "error");
    }
  };

  const handleAddFlashSale = async (e: FormEvent) => {
    e.preventDefault();
    if (!hasModuleAction('flash_sale', 'create')) {
      showAlert("Bạn không có quyền thêm sản phẩm Flash Sale!", "error");
      return;
    }
    if (!newFlashSale.productId) {
      showAlert("Vui lòng chọn sản phẩm cho Flash Sale!", "error");
      return;
    }
    const productList = (hasLoadedProducts && liveProducts.length > 0 ? liveProducts : PRODUCTS);
    const targetProduct = productList.find(p => String(p.id) === String(newFlashSale.productId));
    if (!targetProduct) {
      showAlert("Sản phẩm không hợp lệ!", "error");
      return;
    }

    const fsPrice = Number(newFlashSale.flashPrice) > 0 
      ? Number(newFlashSale.flashPrice) 
      : Math.round(targetProduct.price * 0.7);

    const fsData = {
      productId: targetProduct.id,
      productName: targetProduct.name,
      productImage: targetProduct.image,
      originalPrice: targetProduct.originalPrice || targetProduct.price,
      flashPrice: fsPrice,
      saleQuantity: Number(newFlashSale.saleQuantity) || 20,
      soldCount: 0,
      startTime: newFlashSale.startTime || new Date().toISOString(),
      endTime: newFlashSale.endTime || flashSaleConfig.endTime || new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      createdAt: new Date().toISOString()
    };

    try {
      const fsRef = doc(collection(db, "flash_sales"));
      await setDoc(fsRef, fsData);
      // Also ensure product document has isFlashSale flag and flash price
      try {
        await setDoc(doc(db, "products", String(targetProduct.id)), {
          ...targetProduct,
          isFlashSale: true,
          originalPrice: targetProduct.originalPrice || targetProduct.price,
          price: fsPrice,
          flashSaleQuantity: Number(newFlashSale.saleQuantity) || 20
        }, { merge: true });
      } catch (err) {
        console.warn("Product flash sale flag update warning:", err);
      }

      setNewFlashSale({ productId: "", flashPrice: 0, saleQuantity: 20, startTime: "", endTime: "" });
      setIsAddingFlashSale(false);
      showAlert("Đã thêm chương trình Flash Sale thành công! ⚡", "success");
    } catch (error) {
      console.error("Add flash sale error:", error);
      showAlert("Không thể tạo Flash Sale.", "error");
    }
  };

  const handleUpdateFlashSaleItem = async (fsId: string, updates: { flashPrice?: number; saleQuantity?: number; soldCount?: number }) => {
    if (!hasModuleAction('flash_sale', 'edit')) {
      showAlert("Bạn không có quyền chỉnh sửa Flash Sale!", "error");
      return;
    }
    try {
      await updateDoc(doc(db, "flash_sales", fsId), updates);
      showAlert("Đã cập nhật sản phẩm Flash Sale! ✨", "success");
      setEditingFlashSaleItem(null);
    } catch (error) {
      console.error("Error updating flash sale item:", error);
      showAlert("Không thể cập nhật sản phẩm Flash Sale.", "error");
    }
  };

  const handleDeleteFlashSale = async (fsId: string, productId?: string | number) => {
    if (!hasModuleAction('flash_sale', 'delete')) {
      showAlert("Bạn không có quyền xóa Flash Sale!", "error");
      return;
    }
    try {
      if (fsId) {
        await deleteDoc(doc(db, "flash_sales", fsId));
      }
      setFlashSales(prev => prev.filter(f => f.id !== fsId));
      if (productId) {
        try {
          const productList = (hasLoadedProducts && liveProducts.length > 0 ? liveProducts : PRODUCTS);
          const prod = productList.find(p => String(p.id) === String(productId));
          if (prod) {
            const restoredPrice = prod.originalPrice || prod.price;
            await setDoc(doc(db, "products", String(productId)), {
              isFlashSale: false,
              price: restoredPrice
            }, { merge: true });
          }
        } catch (err) {
          console.warn("Reset flash sale flag error:", err);
        }
      }
      showAlert("Đã gỡ chương trình Flash Sale!", "success");
    } catch (error) {
      console.error("Delete flash sale error:", error);
      showAlert("Không thể xóa Flash Sale.", "error");
    }
  };

  const handleSyncDefaultFlashSales = async () => {
    if (!hasModuleAction('flash_sale', 'create') && !hasModuleAction('flash_sale', 'edit')) {
      showAlert("Bạn không có quyền đồng bộ Flash Sale!", "error");
      return;
    }
    try {
      const candidates = (hasLoadedProducts && liveProducts.length > 0 ? liveProducts : PRODUCTS)
        .filter(p => p.isFlashSale);
      
      const listToSync = candidates.length > 0 ? candidates : PRODUCTS.slice(0, 4);
      let count = 0;
      for (const p of listToSync) {
        const fsDocRef = doc(collection(db, "flash_sales"));
        const orig = p.originalPrice || p.price;
        const flPrice = p.price < orig ? p.price : Math.round(p.price * 0.7);
        const fsData = {
          productId: p.id,
          productName: p.name,
          productImage: p.image,
          originalPrice: orig,
          flashPrice: flPrice,
          saleQuantity: p.totalStock || 50,
          soldCount: p.soldCount || 0,
          startTime: new Date().toISOString(),
          endTime: flashSaleConfig.endTime,
          createdAt: new Date().toISOString()
        };
        await setDoc(fsDocRef, fsData);
        await setDoc(doc(db, "products", String(p.id)), {
          isFlashSale: true,
          price: flPrice,
          originalPrice: orig
        }, { merge: true });
        count++;
      }
      showAlert(`Đã đồng bộ ${count} sản phẩm vào Flash Sale! ⚡`, "success");
    } catch (error) {
      console.error("Error syncing default flash sales:", error);
      showAlert("Không thể đồng bộ Flash Sale.", "error");
    }
  };

  const openMessenger = () => {
    let url = (settings.messengerUrl || "").trim();
    if (!url || url === "https://m.me" || url === "https://m.me/") {
      if (settings.facebookUrl) {
        const fb = settings.facebookUrl.trim();
        if (fb.includes('m.me/')) {
          url = fb;
        } else if (fb.includes('facebook.com/')) {
          const handle = fb.replace(/.*facebook\.com\//, '').replace(/\/$/, '');
          if (handle) {
            url = `https://m.me/${handle}`;
          }
        }
      }
    }
    if (!url || url === "https://m.me" || url === "https://m.me/") {
      url = "https://m.me/shopsinhvien.vn";
    }
    const link = document.createElement('a');
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.click();
  };

  const handleSendPinkPantherMessage = async (customPrompt?: string) => {
    const textToSend = (customPrompt || aiAssistantInput).trim();
    if (!textToSend || isAiLoading) return;

    if (aiStreamIntervalRef.current) {
      window.clearInterval(aiStreamIntervalRef.current);
      aiStreamIntervalRef.current = null;
    }
    if (aiStreamAbortRef.current) {
      aiStreamAbortRef.current.abort();
      aiStreamAbortRef.current = null;
    }

    const abortController = new AbortController();
    aiStreamAbortRef.current = abortController;
    const clientTimeoutId = window.setTimeout(() => {
      abortController.abort();
    }, 42000);

    // Giữ ngữ cảnh hội thoại kèm sản phẩm đã gợi ý trước đó để AI hiểu câu hỏi nối tiếp ("cái thứ 2", "mẫu đầu", ...)
    const recentMsgs = aiAssistantMessages.slice(-8);
    const historySnapshot = recentMsgs.map(m => {
      let content = m.text;
      if (m.role === 'assistant' && Array.isArray(m.products) && m.products.length > 0) {
        const cardNote = m.products
          .map((p, i) => `${i + 1}.[${p.id}] ${p.name} (${(Number(p.price) || 0).toLocaleString('vi-VN')}đ)`)
          .join('; ');
        content = `${content}\n[Đã hiển thị thẻ SP: ${cardNote}]`;
      }
      return { role: m.role, content };
    });

    const previouslyRecommendedIds = new Set<string>();
    recentMsgs.forEach(m => {
      if (m.role === 'assistant' && Array.isArray(m.products)) {
        m.products.forEach(p => {
          if (p?.id !== undefined && p?.id !== null) {
            previouslyRecommendedIds.add(String(p.id));
          }
        });
      }
    });

    const userMsg = {
      role: 'user' as const,
      text: textToSend,
      time: formatVietnamTime()
    };
    setAiAssistantMessages(prev => [...prev, userMsg]);
    setAiAssistantInput("");
    setIsAiLoading(true);

    setTimeout(() => {
      chatMessagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 50);

    try {
      const normalizeViText = (str: string) =>
        String(str || '')
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/đ/g, 'd')
          .replace(/Đ/g, 'D')
          .toLowerCase();

      const rawProducts = hasLoadedProducts && liveProducts.length > 0 ? liveProducts : PRODUCTS;
      const currentProducts = rawProducts.filter(p => !p.isHidden && !p.hidden && p.status !== 'hidden');
      const lowerQuery = textToSend.toLowerCase();
      const normQuery = normalizeViText(textToSend);

      const tokenize = (s: string) =>
        normalizeViText(s)
          .replace(/[^\p{L}\p{N}\s]/gu, ' ')
          .split(/\s+/)
          .filter(t => t.length >= 2);

      // Mở rộng từ đồng nghĩa & từ lóng mua sắm tiếng Việt
      const SYNONYM_MAP: Record<string, string[]> = {
        viet: ['but', 'gel', 'bi'],
        but: ['viet', 'gel', 'highlight', 'chi'],
        tap: ['vo', 'so'],
        vo: ['tap', 'so'],
        so: ['tap', 'vo', 'bullet', 'lo xo'],
        gom: ['tay', 'donut'],
        tay: ['gom'],
        bop: ['hop but', 'tui'],
        tui: ['hop but', 'bop'],
        hop: ['hop but', 'bop'],
        note: ['giay', 'sticker', 'trang tri'],
        da: ['highlight'],
        quang: ['highlight'],
        ke: ['ngang', 'vo'],
        qua: ['sticker', 'combo', 'set', 'gau', 'capybara', 'cute', 'pastel'],
        xinh: ['pastel', 'cute', 'de thuong'],
        cute: ['pastel', 'de thuong', 'hinh thu']
      };

      const baseQueryTokens = tokenize(textToSend);
      const expandedQueryTokens = Array.from(
        new Set(
          baseQueryTokens.flatMap(t => [t, ...(SYNONYM_MAP[t] || [])])
        )
      );

      const recentContextText = recentMsgs
        .slice(-3)
        .map(m => m.text)
        .join(' ');
      const historyTokens = tokenize(recentContextText).filter(t => !expandedQueryTokens.includes(t));

      // Nhận diện ngân sách chính xác (tránh nhầm số lượng kiểu "2 cây bút" thành 2.000đ)
      let parsedBudget = 0;
      const explicitUnitMatches = Array.from(
        normQuery.matchAll(/(\d+(?:[.,]\d+)?)\s*(k|nghin|ngan|vnd|d\b|đ)/gi)
      );
      if (explicitUnitMatches.length > 0) {
        const lastM = explicitUnitMatches[explicitUnitMatches.length - 1];
        const rawNum = Number(lastM[1].replace(/[.,]/g, ''));
        const unit = (lastM[2] || '').toLowerCase();
        if (!Number.isNaN(rawNum) && rawNum > 0) {
          parsedBudget = ['k', 'nghin', 'ngan'].includes(unit) || rawNum < 1000
            ? rawNum * 1000
            : rawNum;
        }
      } else {
        const prepMatch = normQuery.match(/(?:duoi|tam|khoang|toi da|ngan sach|gia|<=|<)\s*(\d+(?:[.,]\d+)?)/i);
        if (prepMatch) {
          const rawNum = Number(prepMatch[1].replace(/[.,]/g, ''));
          if (!Number.isNaN(rawNum) && rawNum >= 10) {
            parsedBudget = rawNum < 1000 ? rawNum * 1000 : rawNum;
          }
        }
      }

      const wantsCheap = /\b(re|re nhat|gia re|tiet kiem|hat de|binh dan|thap nhat)\b/i.test(normQuery);
      const wantsDiscount = /giam|sale|khuyen mai|flash|uu dai|voucher/i.test(normQuery);
      const wantsHot = /hot|ban chay|noi bat|goi y|mua gi|pho bien|tot nhat|de xuat/i.test(normQuery);
      const wantsGift = /qua|tang|sinh nhat|xinh|de thuong|cute|pastel/i.test(normQuery);

      const getStockNumber = (p: Product): number => {
        if (typeof p.totalStock === 'number') return p.totalStock;
        if (Array.isArray(p.variantsList) && p.variantsList.length > 0) {
          return p.variantsList.reduce((sum, v) => sum + (Number(v.stock) || 0), 0);
        }
        return 50; // Mặc định còn hàng nếu chưa cấu hình giới hạn tồn kho
      };

      const activeViewProd = productPage || quickViewProduct || null;

      // Xếp hạng sản phẩm thông minh: top 14 có đầy đủ phân loại/mô tả + phần còn lại tóm tắt 1 dòng để AI nắm toàn bộ shop
      const scoredProducts = [...currentProducts]
        .map(p => {
          const catName = categories.find(c => c.id === p.category)?.name || p.category || '';
          const variantText = Array.isArray(p.variantsList)
            ? p.variantsList.map(v => v.name).join(' ')
            : '';
          const optionsText = Array.isArray(p.options)
            ? p.options.map(o => `${o.name} ${(o.values || []).join(' ')}`).join(' ')
            : '';
          const normTitleAndCat = normalizeViText(`${p.name || ''} ${catName} ${p.subCategory || ''} ${p.brand || ''}`);
          const normHaystack = normalizeViText(
            `${p.name || ''} ${catName} ${p.subCategory || ''} ${p.brand || ''} ${variantText} ${optionsText} ${p.description || ''} ${p.details || ''}`
          );
          const haystackWords = new Set(tokenize(normHaystack));
          const stockNum = getStockNumber(p);
          const priceNum = Number(p.price) || 0;

          let score = 0;
          if (activeViewProd && String(p.id) === String(activeViewProd.id)) {
            score += 140;
          }
          if (previouslyRecommendedIds.has(String(p.id))) {
            score += 55;
          }
          for (const tk of baseQueryTokens) {
            if (normTitleAndCat.includes(tk)) score += 22;
            else if (haystackWords.has(tk) || (tk.length >= 3 && normHaystack.includes(tk))) score += 14;
          }
          for (const tk of expandedQueryTokens) {
            if (!baseQueryTokens.includes(tk) && (haystackWords.has(tk) || (tk.length >= 3 && normHaystack.includes(tk)))) {
              score += 10;
            }
          }
          for (const htk of historyTokens) {
            if (haystackWords.has(htk)) score += 5;
          }
          if (parsedBudget > 0 && priceNum > 0 && priceNum <= parsedBudget) {
            score += 10;
          }
          if (wantsCheap && stockNum > 0 && priceNum > 0) {
            score += Math.max(0, Math.round((60000 - priceNum) / 3000));
          }
          if (wantsDiscount && (p.isFlashSale || (p.originalPrice && Number(p.originalPrice) > priceNum))) {
            score += 14;
          }
          if (wantsHot && (p.isHot || Number(p.soldCount) > 30)) {
            score += 10;
          }
          if (wantsGift && /(sticker|washi|combo|set|qua|pastel|cute|capybara|gau|meo|hop but|so|donut)/i.test(normHaystack)) {
            score += 12;
          }
          if (stockNum <= 0) score -= 80;
          else score += 10;
          if (p.isFlashSale) score += 2;
          score += Math.min(6, (Number(p.soldCount) || 0) / 50);
          return { p, score, stockNum, priceNum, catName };
        })
        .sort((a, b) => b.score - a.score);

      const detailedCount = 14;
      const catalogProducts = scoredProducts.slice(0, 48);

      const productsSummary = catalogProducts
        .map(({ p, stockNum, priceNum, catName }, idx) => {
          const stockTxt = stockNum <= 0 ? 'Hết hàng' : `Còn ${stockNum}`;
          const origNum = Number(p.originalPrice) || 0;
          const discountPct = origNum > priceNum ? Math.round(((origNum - priceNum) / origNum) * 100) : 0;
          const priceTxt = origNum > priceNum
            ? `${priceNum.toLocaleString('vi-VN')}đ (gốc ${origNum.toLocaleString('vi-VN')}đ, -${discountPct}%${p.isFlashSale ? ', Flash Sale' : ''})`
            : `${priceNum.toLocaleString('vi-VN')}đ`;

          if (idx >= detailedCount) {
            return `[${p.id}] ${p.name || 'SP'} | ${priceNum.toLocaleString('vi-VN')}đ | ${stockTxt} | ${catName}`;
          }

          const rawBrand = String(p.attributes?.brand || p.brand || '').trim();
          const brandTxt = rawBrand && rawBrand.toLowerCase() !== 'no brand' && rawBrand.toLowerCase() !== 'khác'
            ? `Hãng:${rawBrand}`
            : '';
          const ratingTxt = p.rating ? `${p.rating}★` : '';
          const metaTxt = [brandTxt, ratingTxt, p.soldCount ? `Bán:${p.soldCount}` : ''].filter(Boolean).join(', ');
          const variantSummary = Array.isArray(p.variantsList) && p.variantsList.length > 0
            ? p.variantsList.slice(0, 4).map(v => `${v.name}(${(Number(v.price) || priceNum).toLocaleString('vi-VN')}đ${typeof v.stock === 'number' && v.stock <= 0 ? ',hết' : ''})`).join(', ')
            : Array.isArray(p.options) && p.options.length > 0
              ? p.options.slice(0, 2).map(o => `${o.name}:${(o.values || []).slice(0, 4).join('/')}`).join('; ')
              : '';
          const rawDesc = String(p.details || p.description || '').replace(/\s+/g, ' ').trim();
          const shortDesc = rawDesc ? rawDesc.slice(0, 85) : '';
          return [
            `[${p.id}] ${p.name || 'Sản phẩm'}`,
            priceTxt,
            stockTxt,
            `${catName}${p.subCategory ? `/${p.subCategory}` : ''}`,
            metaTxt,
            variantSummary ? `Phân loại:${variantSummary}` : '',
            shortDesc ? `Mô tả:${shortDesc}` : ''
          ].filter(Boolean).join(' | ');
        })
        .join('\n');

      // Gợi ý ngân sách chính xác để Gemini không cộng sai
      const budgetCandidates = parsedBudget > 0
        ? currentProducts
            .filter(p => getStockNumber(p) > 0 && Number(p.price) > 0 && Number(p.price) <= parsedBudget)
            .sort((a, b) => (Number(b.soldCount) || 0) - (Number(a.soldCount) || 0))
            .slice(0, 8)
            .map(p => `[${p.id}] ${p.name} (${(Number(p.price) || 0).toLocaleString('vi-VN')}đ)`)
            .join(', ')
        : '';

      const nowMs = Date.now();
      const activeVouchersCount = vouchers.filter(v => {
        if (!v || v.status === 'inactive' || v.status === 'expired') return false;
        if (!v.noExpiry && v.expiryDate) {
          const expMs = new Date(v.expiryDate).getTime();
          if (!Number.isNaN(expMs) && expMs + 86400000 < nowMs) return false;
        }
        if (Number(v.maxUsage) > 0 && Number(v.usedCount || 0) >= Number(v.maxUsage)) return false;
        return true;
      }).length;
      const activeVouchersTxt = activeVouchersCount > 0
        ? 'Shop hiện có các chương trình mã giảm giá đơn hàng, ưu đãi freeship và tích xu thành viên (chỉ giới thiệu đại khái, khách tự xem và chọn mã tại Kho Voucher hoặc bước thanh toán khi đăng nhập; KHÔNG liệt kê chi tiết các mã code).'
        : 'Shop thường xuyên có các chương trình ưu đãi thành viên và dùng xu tích điểm tại bước thanh toán.';

      const freeshipThreshold = Number(shippingConfig?.freeShippingThreshold) || 0;
      const freeshipEnabled = Boolean(shippingConfig?.freeShippingEnabled && freeshipThreshold > 0);
      const freeshipGap = freeshipEnabled ? Math.max(0, freeshipThreshold - cartTotal) : 0;
      const cartInfoTxt = cart.length > 0
        ? `${cart.reduce((s, i) => s + (Number(i.quantity) || 1), 0)} sản phẩm, tạm tính ${cartTotal.toLocaleString('vi-VN')}đ (${cart.slice(0, 5).map(i => `${i.product?.name || 'Sản phẩm'} x${i.quantity} (${(Number(i.product?.price) || 0).toLocaleString('vi-VN')}đ)`).join(', ')})${freeshipEnabled ? (freeshipGap > 0 ? ` — còn thiếu ${freeshipGap.toLocaleString('vi-VN')}đ để được Freeship` : ' — đã đủ điều kiện Freeship') : ''}`
        : 'Giỏ hàng hiện đang trống';

      const userInfoTxt = user
        ? `Đã đăng nhập: ${user.name || user.email || 'Thành viên'} | Số dư Xu: ${Number(user.coins) || 0} xu`
        : 'Khách chưa đăng nhập';

      const cleanUserPhone = String(user?.phone || '').replace(/\D/g, '');
      const cleanUserEmail = String(user?.email || '').toLowerCase().trim();
      const mentionedCodeMatch = lowerQuery.match(/(?:#|đơn|mã|dh)\s*([a-z0-9_-]{4,24})/i);
      const mentionedCode = mentionedCodeMatch ? mentionedCodeMatch[1].toUpperCase() : '';

      const myOrders = user
        ? orders
            .filter(o => {
              if (!o) return false;
              const oPhone = String(o.customer?.phone || o.phone || o.shippingAddress?.phone || '').replace(/\D/g, '');
              const oEmail = String(o.customer?.email || o.email || o.userEmail || '').toLowerCase().trim();
              return (
                (user.uid && o.userId === user.uid) ||
                (cleanUserEmail && !cleanUserEmail.endsWith('@phone.shopsinhvien.vn') && oEmail === cleanUserEmail) ||
                (cleanUserPhone && oPhone === cleanUserPhone)
              );
            })
            .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
            .slice(0, 6)
        : [];

      const exactCodeOrder = !user && mentionedCode
        ? orders.find(o => {
            const codeUpper = String(o.orderCode || '').toUpperCase();
            const idUpper = String(o.id || '').toUpperCase();
            return codeUpper === mentionedCode || idUpper === mentionedCode || codeUpper.endsWith(mentionedCode);
          })
        : null;

      const formatOrderLine = (o: any) => {
        const code = o.orderCode || o.id;
        const itemsSummary = (o.items || []).slice(0, 4).map((it: any) => `${it.product?.name || it.name || 'SP'} x${it.quantity || 1}`).join(', ');
        const pStatus = getOrderPaymentStatusInfo(o).label;
        const dateStr = o.createdAt ? formatVietnamDate(o.createdAt) : '';
        const trackingTxt = o.trackingCode ? ` | Mã vận đơn:${o.trackingCode}` : '';
        return `Đơn ${code}${dateStr ? ` (${dateStr})` : ''}: Trạng thái="${o.status || 'Chờ xác nhận'}" | Thanh toán="${getPaymentMethodLabel(o.paymentMethod)} (${pStatus})" | Tổng=${(Number(o.total) || 0).toLocaleString('vi-VN')}đ${trackingTxt} | SP: ${itemsSummary}`;
      };

      const ordersInfoTxt = myOrders.length > 0
        ? myOrders.map(formatOrderLine).join(' ; ')
        : exactCodeOrder
          ? formatOrderLine(exactCodeOrder)
          : (user ? 'Tài khoản này chưa có đơn hàng nào.' : 'Khách chưa đăng nhập nên chưa xem được lịch sử đơn hàng cá nhân (hãy hướng dẫn khách nhập SĐT hoặc mã đơn vào mục "Tra cứu đơn hàng" hoặc đăng nhập).');

      const viewingProductTxt = activeViewProd
        ? `[${activeViewProd.id}] ${activeViewProd.name} | Giá ${(Number(activeViewProd.price) || 0).toLocaleString('vi-VN')}đ | Tồn kho: ${getStockNumber(activeViewProd) <= 0 ? 'Hết hàng' : `Còn ${getStockNumber(activeViewProd)}`}${Array.isArray(activeViewProd.variantsList) && activeViewProd.variantsList.length > 0 ? ` | Phân loại: ${activeViewProd.variantsList.map(v => `${v.name}(${(Number(v.price) || Number(activeViewProd.price) || 0).toLocaleString('vi-VN')}đ)`).join(', ')}` : ''}`
        : '';

      const bankCfg = resolveBankConfig(settings);
      const enabledMethods = (shippingConfig?.methods || [])
        .filter(m => m && m.enabled !== false)
        .map(m => `${m.name}: ${(Number(m.fee) || 0).toLocaleString('vi-VN')}đ (${m.deliveryTime || '2 - 4 ngày'})`);
      const shippingInfoTxt = [
        ...enabledMethods,
        shippingConfig?.distanceShipping?.enabled ? `Miễn phí ship trong phạm vi <= ${shippingConfig.distanceShipping.freeRadiusKm || 5} km theo khu vực lấy hàng của shop` : '',
        freeshipEnabled ? `Freeship đơn từ ${freeshipThreshold.toLocaleString('vi-VN')}đ` : ''
      ].filter(Boolean).join(' • ');

      const categoriesListTxt = categories
        .filter(c => c && c.id !== 'all' && c.name)
        .map(c => c.name)
        .join(', ');

      const payload = {
        message: textToSend,
        history: historySnapshot,
        productsSummary,
        storeContext: {
          address: settings.storeAddress,
          phone: settings.storePhone || settings.phone,
          email: settings.storeEmail,
          hours: settings.storeHours,
          returnPolicy: settings.returnPolicy,
          shippingInfo: shippingInfoTxt,
          bankName: bankCfg.bankName,
          categoriesList: categoriesListTxt,
          vouchersInfo: activeVouchersTxt,
          cartInfo: cartInfoTxt,
          userInfo: userInfoTxt,
          ordersInfo: ordersInfoTxt,
          viewingProduct: viewingProductTxt,
          budgetHint: parsedBudget > 0 && budgetCandidates ? `Ngân sách <= ${parsedBudget.toLocaleString('vi-VN')}đ | SP phù hợp còn hàng: ${budgetCandidates}` : ''
        }
      };

      const msgTime = formatVietnamTime();

      // Khớp sản phẩm từ danh sách ID hoặc tự động dò theo tên sản phẩm được **in đậm** trong câu trả lời
      const resolveMatchedProducts = (recIds: string[], replyTextForMatch?: string): Product[] => {
        const matched: Product[] = [];
        const seenIds = new Set<string>();
        const addProd = (p?: Product) => {
          if (!p) return;
          const sid = String(p.id);
          if (!seenIds.has(sid)) {
            seenIds.add(sid);
            matched.push(p);
          }
        };

        for (const rawId of recIds) {
          const cleanId = String(rawId || '').replace(/^[[\]#"'`\s]+|[[\]"'`\s]+$/g, '').trim();
          if (!cleanId) continue;
          const found = currentProducts.find(p => String(p.id) === cleanId);
          if (found) addProd(found);
        }

        if (matched.length === 0 && replyTextForMatch) {
          const boldMatches = Array.from(replyTextForMatch.matchAll(/\*\*([^*]{3,80})\*\*/g)).map(m => normalizeViText(m[1]));
          for (const bm of boldMatches) {
            if (matched.length >= 4) break;
            const found = currentProducts.find(p => {
              const pNorm = normalizeViText(p.name || '');
              return pNorm === bm || (bm.length >= 6 && (pNorm.includes(bm) || bm.includes(pNorm)));
            });
            if (found) addProd(found);
          }
        }
        return matched.slice(0, 4);
      };

      const attachRecommendations = (recIds: string[], replyTextForMatch?: string) => {
        const matchedProds = resolveMatchedProducts(recIds, replyTextForMatch);
        if (matchedProds.length === 0) return;

        setAiAssistantMessages(prev => {
          const next = [...prev];
          const lastIdx = next.length - 1;
          if (lastIdx >= 0 && next[lastIdx].role === 'assistant') {
            next[lastIdx] = {
              ...next[lastIdx],
              products: matchedProds
            };
          }
          return next;
        });
      };

      // Ưu tiên SSE streaming (/api/ai/chat-stream) để phản hồi tức thì theo thời gian thực
      const streamRes = await fetch("/api/ai/chat-stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: abortController.signal
      });

      const contentType = streamRes.headers.get("content-type") || "";
      if (!streamRes.ok && contentType.includes("application/json")) {
        const errData = await streamRes.json().catch(() => ({}));
        if (streamRes.status === 400 || streamRes.status === 503 || streamRes.status === 401 || streamRes.status === 403) {
          throw new Error(errData?.error || "Không thể kết nối tới trợ lý AI.");
        }
      }
      if (streamRes.ok && contentType.includes("text/event-stream") && streamRes.body) {
        const reader = streamRes.body.getReader();
        const decoder = new TextDecoder("utf-8");
        let sseBuffer = "";
        let bubbleCreated = false;
        let streamedText = "";
        let streamErrorMsg = "";
        let receivedDone = false;

        const ensureBubble = () => {
          if (!bubbleCreated) {
            bubbleCreated = true;
            setIsAiLoading(false);
            setAiAssistantMessages(prev => [
              ...prev,
              { role: 'assistant', text: '', time: msgTime }
            ]);
          }
        };

        const processEventBlock = (rawBlock: string) => {
          const lines = rawBlock.split(/\r?\n/);
          let evtName = "message";
          const dataLines: string[] = [];
          for (const ln of lines) {
            if (ln.startsWith(":") || !ln.trim()) continue;
            if (ln.startsWith("event:")) {
              evtName = ln.slice(6).trim();
            } else if (ln.startsWith("data:")) {
              dataLines.push(ln.slice(5).trim());
            }
          }
          if (dataLines.length === 0) return;
          let parsedData: any;
          try {
            parsedData = JSON.parse(dataLines.join("\n"));
          } catch {
            return;
          }

          if (evtName === "delta" && typeof parsedData?.text === "string" && parsedData.text) {
            ensureBubble();
            streamedText += parsedData.text;
            setAiAssistantMessages(prev => {
              const next = [...prev];
              if (next.length > 0 && next[next.length - 1].role === 'assistant') {
                next[next.length - 1] = {
                  ...next[next.length - 1],
                  text: streamedText
                };
              }
              return next;
            });
            chatMessagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
          } else if (evtName === "done") {
            receivedDone = true;
            const recIds: string[] = Array.isArray(parsedData?.recommendedProductIds)
              ? parsedData.recommendedProductIds.map((id: any) => String(id).trim()).filter(Boolean)
              : [];
            ensureBubble();
            attachRecommendations(recIds, streamedText);
          } else if (evtName === "error" && typeof parsedData?.error === "string") {
            streamErrorMsg = parsedData.error;
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          sseBuffer += decoder.decode(value, { stream: true });
          const blocks = sseBuffer.split(/\r?\n\r?\n/);
          sseBuffer = blocks.pop() || "";
          for (const blk of blocks) {
            if (blk.trim()) processEventBlock(blk);
          }
        }
        if (sseBuffer.trim()) {
          processEventBlock(sseBuffer);
        }

        if (streamErrorMsg && !streamedText.trim()) {
          throw new Error(streamErrorMsg);
        }
        if (receivedDone || streamedText.trim()) {
          setIsAiLoading(false);
          chatMessagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
          return;
        }
      }

      // Fallback về /api/ai/chat (JSON) nếu stream không khả dụng
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: abortController.signal
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || "Không thể kết nối tới trợ lý AI.");
      }

      const replyText = String(data.reply || "").trim() || "Pink Panther đây ạ! Bạn cần mình tư vấn thêm gì không nè? 🐾✨";
      const recIds: string[] = Array.isArray(data.recommendedProductIds)
        ? data.recommendedProductIds.map((id: any) => String(id).trim()).filter(Boolean)
        : [];

      const matchedProds = resolveMatchedProducts(recIds, replyText);

      setIsAiLoading(false);

      setAiAssistantMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          text: replyText,
          time: msgTime,
          products: matchedProds.length > 0 ? matchedProds : undefined
        }
      ]);
      setTimeout(() => {
        chatMessagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 40);
    } catch (err: any) {
      if (err?.name === "AbortError") {
        setIsAiLoading(false);
        return;
      }
      console.warn("Pink Panther Assistant query error:", err);
      setIsAiLoading(false);
      setAiAssistantMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          text: err?.message || "Kết nối tới trợ lý AI tạm thời bị gián đoạn. Bạn thử gửi lại câu hỏi giúp mình nhé! 🐾",
          time: formatVietnamTime()
        }
      ]);
    } finally {
      window.clearTimeout(clientTimeoutId);
      if (aiStreamAbortRef.current === abortController) {
        aiStreamAbortRef.current = null;
      }
    }
  };

  const handleCancelOrder = async () => {
    if (!showCancelModal) return;
    const { orderId, type } = showCancelModal;
    if (isModificationReasonText(cancelReason)) return;
    if (type === 'admin' && !hasModuleAction('orders_all', 'edit') && !hasModuleAction('orders_all', 'delete') && !hasModuleAction('orders_returns', 'edit')) {
      showAlert("Bạn không có quyền hủy đơn hàng trên hệ thống quản trị!", "error");
      return;
    }
    
    const nowIso = new Date().toISOString();
    const orderRef = doc(db, "orders", String(orderId));

    try {
      const existingOrderSnap = await getDoc(orderRef).catch(() => null);
      const existingOrderData: any =
        existingOrderSnap && existingOrderSnap.exists()
          ? existingOrderSnap.data()
          : orders.find(o => String(o.id) === String(orderId)) || null;

      const coinsUsedOnOrder = Number(existingOrderData?.coinsUsed) || 0;
      const alreadyRefundedCoins = Boolean(existingOrderData?.coinsRefunded);
      const targetCustomerUid =
        existingOrderData?.userId && existingOrderData.userId !== 'guest'
          ? String(existingOrderData.userId)
          : '';
      let refundedCoinsAmount = 0;

      if (!alreadyRefundedCoins && coinsUsedOnOrder > 0 && targetCustomerUid) {
        try {
          const custRef = doc(db, "users", targetCustomerUid);
          const custSnap = await getDoc(custRef);
          if (custSnap.exists()) {
            const currentCoins = Math.max(0, Number(custSnap.data()?.coins) || 0);
            const updatedCoins = currentCoins + coinsUsedOnOrder;
            await updateDoc(custRef, {
              coins: updatedCoins,
              updatedAt: nowIso
            });
            refundedCoinsAmount = coinsUsedOnOrder;
            if (user?.uid === targetCustomerUid) {
              setUser((prev: any) => (prev ? { ...prev, coins: updatedCoins } : prev));
            }
          }
        } catch (refundErr) {
          console.warn("Coin refund on cancel warning:", refundErr);
        }
      }

      const actor = getCurrentStaffActor();
      const adminActorDisplay = actor.actorName ? `Admin / Nhân viên (${actor.actorName})` : 'Admin / Nhân viên';
      const updateData: any = sanitizeFirestoreData({
        status: 'Đã hủy',
        cancelledBy: type === 'admin' ? adminActorDisplay : 'Khách hàng',
        cancelledByType: type === 'admin' ? 'admin' : 'customer',
        cancelReason: cancelReason,
        ...(type === 'admin' ? { adminCancelReason: cancelReason } : {}),
        outOfStockItems: cancelReason === 'Hết hàng' ? outOfStockItems : [],
        ...(refundedCoinsAmount > 0
          ? {
              coinsRefunded: true,
              coinsRefundedAmount: refundedCoinsAmount,
              coinsRefundedAt: nowIso
            }
          : {}),
        ...(type === 'admin'
          ? {
              handledByUid: actor.actorUid,
              handledByName: actor.actorName,
              handledByEmail: actor.actorEmail,
              handledByRole: actor.actorRole,
              lastAction: 'Hủy đơn hàng',
              staffActionHistory: arrayUnion({
                ...actor,
                action: 'Hủy đơn hàng',
                timestamp: nowIso
              })
            }
          : {})
      });

      await updateDoc(orderRef, updateData);
      if (type === 'admin') {
        recordStaffAction('Hủy đơn hàng', `Hủy đơn #${orderId}${cancelReason ? ` (${cancelReason})` : ''}`, orderId);
      }
      setOrderTrackingResults(prev => prev.map(o => String(o.id) === String(orderId) ? { ...o, ...updateData } : o));
      setShowCancelModal(null);
      setOrderDetail(null);
      setCancelReason("");
      setOutOfStockItems([]);
      setCancelStep('confirm');
      showAlert(
        refundedCoinsAmount > 0
          ? `Đã hủy đơn hàng thành công và hoàn lại ${refundedCoinsAmount.toLocaleString('vi-VN')} Xu! 🪙`
          : "Đã hủy đơn hàng thành công!",
        "success"
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  // Mở Kênh bán hàng (chuyển thẳng nếu đang ở phiên Quản trị hợp lệ, hoặc mở trang đăng nhập /seller/login)
  const handleOpenSellerChannel = () => {
    const isManager = isShopManager(user);

    if (isManager && (user?.email || "").toLowerCase().trim() !== "lequan1995.ub@gmail.com") {
      setAdminTab(getFirstPermittedAdminTab(user));
      navigateToSellerDashboard();
      setProductPage(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      navigateToSellerLogin({ clearError: true });
      setSellerEmail("");
      setSellerPassword("");
      setShowSellerPassword(false);
      setShowSellerForgot(false);
      setProductPage(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Đăng nhập nhanh bằng Google cho Cổng Kênh Người Bán (/seller/login)
  const handleSellerGoogleLogin = async () => {
    setIsSellerLoggingIn(true);
    setSellerLoginError("");
    sellerAuthInProgressRef.current = true;
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const res = await signInWithPopup(auth, provider);
      const gUser = res.user;
      const gEmail = (gUser.email || "").toLowerCase().trim();
      const isAdmEmail = gEmail === ROOT_ADMIN_EMAIL;
      const isNana = gEmail === "lequan1995.ub@gmail.com";

      // Tra cứu toàn diện trong Firestore users theo cả UID và Email
      // (tránh trường hợp tài khoản đã có doc UID role='user' hoặc doc staff tạo trước theo email/SĐT)
      const userRef = doc(db, "users", gUser.uid);
      const uidSnap = await getDoc(userRef);
      const uidData = uidSnap.exists() ? uidSnap.data() : null;

      const candidateRecords: any[] = [];
      if (uidData) candidateRecords.push(uidData);

      if (gEmail) {
        const qEmail = query(collection(db, "users"), where("email", "==", gEmail));
        const emailSnap = await getDocs(qEmail);
        emailSnap.forEach((d) => {
          candidateRecords.push({ id: d.id, ...d.data() });
        });
      }

      const isPrivilegedRecord = (rec: any) => {
        if (!rec) return false;
        const r = (rec.role || "").toLowerCase().trim();
        return (
          r === 'admin' ||
          r === 'superadmin' ||
          r === 'quản trị viên' ||
          r === 'nhân viên' ||
          r === 'staff' ||
          r === 'employee' ||
          rec.isRootAdmin === true ||
          Boolean(rec.staffRole)
        );
      };

      const userData =
        candidateRecords.find((rec) => isPrivilegedRecord(rec)) ||
        uidData ||
        candidateRecords[0] ||
        null;

      const roleLower = (userData?.role || "").toLowerCase().trim();
      const shouldBeAdmin =
        !isNana &&
        (isAdmEmail ||
          roleLower === 'admin' ||
          roleLower === 'superadmin' ||
          roleLower === 'quản trị viên' ||
          userData?.isRootAdmin === true);

      const isStf =
        !isNana &&
        !shouldBeAdmin &&
        (roleLower === 'nhân viên' ||
          roleLower === 'staff' ||
          roleLower === 'employee' ||
          Boolean(userData?.staffRole));

      const staffStatus = (userData?.status || 'active').toLowerCase().trim();
      const isActive = staffStatus === 'active' || staffStatus === 'kích hoạt';
      const isPending =
        staffStatus === 'pending' ||
        staffStatus === 'chờ xác thực' ||
        userData?.isPendingVerification === true;
      const isLocked =
        userData?.isLocked === true ||
        staffStatus === 'locked' ||
        isUserRoleGroupLocked(userData);

      const isAuthorized = !isNana && (shouldBeAdmin || (isStf && isActive && !isPending && !isLocked));

      // Chặn tài khoản nhân viên đã bị xóa khỏi hệ thống
      try {
        const revokedSnap = await getDoc(doc(db, "settings", "revoked_staff_accounts"));
        const revokedList: any[] = revokedSnap.exists() && Array.isArray(revokedSnap.data()?.items) ? revokedSnap.data()!.items : [];
        const isExplicitlyRevoked = revokedList.some((r: any) =>
          (gEmail && r?.email && String(r.email).toLowerCase() === gEmail) ||
          (gUser.uid && r?.uid && String(r.uid) === gUser.uid)
        );
        if (isExplicitlyRevoked && !isAdmEmail) {
          safeRemoveItem(SELLER_SESSION_KEY);
          safeRemoveItem('shop_user_session');
          safeRemoveItem(AUTH_OWNER_KEY);
          await deleteUser(gUser).catch(() => {});
          await signOut(auth).catch(() => {});
          setUser(null);
          navigateToSellerLogin({
            replace: true,
            error: "Tài khoản nhân viên này đã bị xóa khỏi hệ thống và không còn tồn tại!"
          });
          return;
        }
      } catch {
        /* non-blocking */
      }

      // BẢO VỆ CỔNG KÊNH NGƯỜI BÁN:
      // Nếu tài khoản Gmail KHÁCH HÀNG (chưa được cấp quyền) bấm đăng nhập -> Chặn lại, đăng xuất và báo lỗi
      if (!isAuthorized) {
        safeRemoveItem(SELLER_SESSION_KEY);
        safeRemoveItem('shop_user_session');
        safeRemoveItem(AUTH_OWNER_KEY);
        await signOut(auth).catch(() => {});
        setUser(null);
        navigateToSellerLogin({
          replace: true,
          error: isLocked
            ? "Tài khoản nhân viên hoặc nhóm vai trò của bạn đang bị tạm khóa!"
            : "Tài khoản của bạn chưa được cấp quyền truy cập Kênh Người Bán"
        });
        return;
      }

      // Hợp lệ -> Đồng bộ dữ liệu quản trị, bật phiên Kênh Người Bán & chuyển thẳng vào Dashboard
      const finalUserData = {
        ...(userData || {}),
        uid: gUser.uid,
        email: gEmail,
        name: gUser.displayName || userData?.name || (shouldBeAdmin ? "Quản trị viên" : "Nhân viên"),
        avatar: userData?.avatar || gUser.photoURL || "",
        role: shouldBeAdmin ? "admin" : (userData?.role || "Nhân viên"),
        status: "active",
        isPendingVerification: false,
        permissions: userData?.permissions || (shouldBeAdmin ? ALL_STAFF_PERMISSION_IDS : DEFAULT_STAFF_PERMISSION_IDS),
        updatedAt: new Date().toISOString()
      };

      try {
        if (!uidSnap.exists() || uidData?.role === finalUserData.role || shouldBeAdmin || isStf) {
          await setDoc(userRef, finalUserData, { merge: true });
        }
      } catch (syncErr) {
        console.warn("Seller Google profile sync notice:", syncErr);
      }

      const normalizeVnPhoneLocal = (rawPhone?: string): string => {
        let p = String(rawPhone || "").replace(/\D/g, "");
        if (p.startsWith("84") && p.length >= 11) {
          p = "0" + p.slice(2);
        }
        return p;
      };
      const toStaffEmailKey = (em: string) => em.trim().toLowerCase().replace(/[^a-zA-Z0-9]/g, "_");
      const finalEmailLower = String(finalUserData.email || "").toLowerCase().trim();
      const finalCleanPhone = normalizeVnPhoneLocal(finalUserData.phone);
      const lookupSync = sanitizeFirestoreData({
        uid: finalUserData.uid,
        email: finalEmailLower,
        phone: finalCleanPhone,
        name: finalUserData.name || "",
        role: finalUserData.role || "Nhân viên",
        staffRole: finalUserData.staffRole || "",
        staffCode: finalUserData.staffCode || "",
        roleGroupId: finalUserData.roleGroupId || "",
        registeredBy: finalUserData.registeredBy || "gmail",
        isRootAdmin: isAdmEmail || finalUserData.isRootAdmin === true,
        isLocked: finalUserData.isLocked === true,
        status: finalUserData.status || "active",
        updatedAt: new Date().toISOString()
      });
      if (finalEmailLower && !finalEmailLower.endsWith("@staff.shopsinhvien.vn")) {
        setDoc(doc(db, "staff_email_lookup", toStaffEmailKey(finalEmailLower)), lookupSync, { merge: true }).catch(() => {});
      }
      if (finalCleanPhone.length >= 9) {
        setDoc(doc(db, "staff_phone_lookup", finalCleanPhone), lookupSync, { merge: true }).catch(() => {});
        if (finalCleanPhone.startsWith("0")) {
          setDoc(doc(db, "staff_phone_lookup", "84" + finalCleanPhone.slice(1)), lookupSync, { merge: true }).catch(() => {});
        }
      }

      updateAuthPortal('seller');
      const sellerSessionUser = { ...finalUserData, portalMode: 'seller' as const };
      const safeSeller = sanitizeSessionUserForStorage(sellerSessionUser);
      if (safeSeller) {
        safeSetItem(SELLER_SESSION_KEY, JSON.stringify(safeSeller));
      }
      safeRemoveItem('shop_user_session');
      safeSetItem(AUTH_OWNER_KEY, 'seller');
      setUser(sellerSessionUser);
      setAdminTab(getFirstPermittedAdminTab(sellerSessionUser));
      navigateToSellerDashboard();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      console.warn("Google Seller Login error:", err);
      if (err.code !== "auth/popup-closed-by-user" && err.code !== "auth/cancelled-popup-request") {
        setSellerLoginError(err.message || "Đăng nhập Google thất bại. Vui lòng thử lại!");
      }
    } finally {
      sellerAuthInProgressRef.current = false;
      setIsSellerLoggingIn(false);
    }
  };

  // Chuẩn hóa SĐT & key tra cứu cho tài khoản Kênh bán hàng
  const normalizeSellerPhone = useCallback((raw?: string): string => {
    let clean = String(raw || "").replace(/\D/g, "");
    if (clean.startsWith("84") && clean.length >= 11) {
      clean = "0" + clean.slice(2);
    }
    return clean;
  }, []);

  const toStaffEmailKey = useCallback((email: string): string => {
    return String(email || "").trim().toLowerCase().replace(/[^a-zA-Z0-9]/g, "_");
  }, []);

  const syncStaffDirectoryLookups = useCallback(async (staffData: any, forceWrite = false) => {
    if (!staffData) return;
    const rawEmail = String(staffData.email || "").trim().toLowerCase();
    const cleanPhone = normalizeSellerPhone(staffData.phone);
    const isAdminRec = rawEmail === ROOT_ADMIN_EMAIL || staffData.isRootAdmin === true || ['admin', 'superadmin', 'quản trị viên'].includes(String(staffData.role || "").toLowerCase().trim());
    const signature = [
      String(staffData.uid || staffData.id || ""),
      rawEmail,
      cleanPhone,
      String(staffData.name || ""),
      isAdminRec ? "admin" : String(staffData.role || "Nhân viên"),
      String(staffData.staffRole || ""),
      String(staffData.staffCode || ""),
      staffData.isLocked === true || String(staffData.status || "").toLowerCase() === "locked" ? "1" : "0",
      String(staffData.status || "active")
    ].join("|");
    const cacheKey = `${rawEmail}|${cleanPhone}|${String(staffData.uid || staffData.id || "")}`;
    if (!forceWrite && syncedStaffLookupHashesRef.current[cacheKey] === signature) {
      return;
    }
    syncedStaffLookupHashesRef.current[cacheKey] = signature;

    const payload = sanitizeFirestoreData({
      uid: String(staffData.uid || staffData.id || ""),
      email: rawEmail,
      phone: cleanPhone,
      name: String(staffData.name || (isAdminRec ? "Quản trị viên" : "Nhân viên")),
      role: isAdminRec ? "admin" : String(staffData.role || "Nhân viên"),
      staffRole: String(staffData.staffRole || ""),
      staffCode: String(staffData.staffCode || ""),
      roleGroupId: String(staffData.roleGroupId || ""),
      registeredBy: String(staffData.registeredBy || (rawEmail.endsWith("@staff.shopsinhvien.vn") ? "phone" : "gmail")),
      isRootAdmin: isAdminRec,
      isLocked: staffData.isLocked === true || String(staffData.status || "").toLowerCase() === "locked",
      status: String(staffData.status || "active"),
      updatedAt: new Date().toISOString()
    });
    if (rawEmail && !rawEmail.endsWith("@staff.shopsinhvien.vn")) {
      const eKey = toStaffEmailKey(rawEmail);
      if (eKey) {
        await setDoc(doc(db, "staff_email_lookup", eKey), payload, { merge: true }).catch(() => {});
      }
    }
    if (cleanPhone.length >= 9 && cleanPhone.length <= 11) {
      await setDoc(doc(db, "staff_phone_lookup", cleanPhone), payload, { merge: true }).catch(() => {});
      if (cleanPhone.startsWith("0")) {
        await setDoc(doc(db, "staff_phone_lookup", "84" + cleanPhone.slice(1)), payload, { merge: true }).catch(() => {});
      }
    }
  }, [ROOT_ADMIN_EMAIL, normalizeSellerPhone, toStaffEmailKey]);

  // Đăng nhập Kênh bán hàng & Xác định vai trò Admin / Nhân viên
  const handleSellerLogin = async (e: FormEvent) => {
    e.preventDefault();
    const rawIdent = sellerEmail.trim();
    if (!rawIdent || !sellerPassword) {
      setSellerLoginError("Vui lòng điền đầy đủ Email hoặc Số điện thoại và Mật khẩu!");
      return;
    }

    setIsSellerLoggingIn(true);
    setSellerLoginError("");
    sellerAuthInProgressRef.current = true;

    const cleanPhone = normalizeSellerPhone(rawIdent);
    const isPhone = cleanPhone.length >= 9 && cleanPhone.length <= 11 && !rawIdent.includes("@");

    const isPrivilegedRecord = (rec: any) => {
      if (!rec) return false;
      const r = (rec.role || "").toLowerCase().trim();
      return (
        r === 'admin' ||
        r === 'superadmin' ||
        r === 'quản trị viên' ||
        r === 'nhân viên' ||
        r === 'staff' ||
        r === 'employee' ||
        rec.isRootAdmin === true ||
        Boolean(rec.staffRole)
      );
    };

    let targetEmail = rawIdent.toLowerCase();
    let phoneLookupRecord: any = null;
    let emailLookupRecord: any = null;
    const candidateRecords: any[] = [];
    if (isPhone) {
      try {
        // Chỉ tra cứu bảng nhân viên (staff_phone_lookup), tuyệt đối không dùng lookup khách hàng
        let pSnap = await getDoc(doc(db, "staff_phone_lookup", cleanPhone));
        if (!pSnap.exists() && cleanPhone.startsWith('0')) {
          pSnap = await getDoc(doc(db, "staff_phone_lookup", '84' + cleanPhone.slice(1)));
        }
        if (pSnap.exists()) {
          phoneLookupRecord = { id: pSnap.data()?.uid || pSnap.id, ...pSnap.data() };
          if (isPrivilegedRecord(phoneLookupRecord)) {
            candidateRecords.push(phoneLookupRecord);
          }
        }
        try {
          const qUserPhone = query(collection(db, "users"), where("phone", "==", cleanPhone));
          const sUserPhone = await getDocs(qUserPhone);
          sUserPhone.forEach((d) => {
            const dData = { id: d.id, ...d.data() };
            if (isPrivilegedRecord(dData) && !candidateRecords.some((c) => c.id === dData.id)) {
              candidateRecords.push(dData);
            }
          });
        } catch {
          /* unauthenticated list users denied by rules - lookup doc still handles this cleanly */
        }
        const adminDefaultPhone = normalizeSellerPhone(settings.storePhone || settings.shopPhone || settings.phone || "0396265421");
        const privilegedPhoneDoc = candidateRecords.find(isPrivilegedRecord);
        if (privilegedPhoneDoc?.email) {
          targetEmail = String(privilegedPhoneDoc.email).toLowerCase().trim();
        } else if (phoneLookupRecord?.email) {
          targetEmail = String(phoneLookupRecord.email).toLowerCase().trim();
        } else if (adminDefaultPhone && cleanPhone === adminDefaultPhone) {
          targetEmail = ROOT_ADMIN_EMAIL;
        } else {
          targetEmail = `${cleanPhone}@staff.shopsinhvien.vn`;
        }
      } catch {
        targetEmail = `${cleanPhone}@staff.shopsinhvien.vn`;
      }
    } else if (targetEmail && targetEmail.includes("@")) {
      try {
        const eSnap = await getDoc(doc(db, "staff_email_lookup", toStaffEmailKey(targetEmail)));
        if (eSnap.exists()) {
          emailLookupRecord = { id: eSnap.data()?.uid || eSnap.id, ...eSnap.data() };
          if (isPrivilegedRecord(emailLookupRecord) && !candidateRecords.some((c) => c.id === emailLookupRecord.id)) {
            candidateRecords.push(emailLookupRecord);
          }
        }
      } catch {
        /* ignore lookup notice */
      }
    }

    const isEmailInAdminList = targetEmail === ROOT_ADMIN_EMAIL || rawIdent.toLowerCase() === ROOT_ADMIN_EMAIL;
    const isNana = targetEmail === "lequan1995.ub@gmail.com" || rawIdent.toLowerCase() === "lequan1995.ub@gmail.com";

    try {
      // Nếu trước đó có phiên khách hàng trên Firebase Auth, đăng xuất khỏi auth để tách biệt hoàn toàn
      if (safeGetItem(AUTH_OWNER_KEY) === 'customer' && auth.currentUser) {
        await signOut(auth).catch(() => {});
      }

      // Kiểm tra danh sách tài khoản nhân viên đã bị xóa trước khi cho đăng nhập
      if (!isEmailInAdminList) {
        try {
          const revokedSnap = await getDoc(doc(db, "settings", "revoked_staff_accounts"));
          const revokedList: any[] = revokedSnap.exists() && Array.isArray(revokedSnap.data()?.items) ? revokedSnap.data()!.items : [];
          const isExplicitlyRevoked = revokedList.some((r: any) =>
            (targetEmail && r?.email && String(r.email).toLowerCase() === targetEmail) ||
            (cleanPhone && r?.phone && String(r.phone) === cleanPhone)
          );
          if (isExplicitlyRevoked) {
            safeRemoveItem(SELLER_SESSION_KEY);
            safeRemoveItem('shop_user_session');
            setSellerLoginError("Tài khoản nhân viên này đã bị xóa khỏi hệ thống và không còn tồn tại!");
            setIsSellerLoggingIn(false);
            return;
          }
        } catch {
          /* non-blocking */
        }
      }

      // 1. Tìm thông tin nhân viên / admin trong Firestore users (tuyệt đối chỉ nhận bản ghi có vai trò Quản trị viên / Nhân viên)
      if (targetEmail) {
        try {
          const qE = query(collection(db, "users"), where("email", "==", targetEmail));
          const sE = await getDocs(qE);
          sE.forEach((d) => {
            const dData = { id: d.id, ...d.data() };
            if (isPrivilegedRecord(dData) && !candidateRecords.some((c) => c.id === d.id)) {
              candidateRecords.push(dData);
            }
          });
        } catch {
          /* ignore unauthenticated query error - lookup records cover unauthenticated pre-auth */
        }
      }

      const matchedDocRecord = candidateRecords.find(isPrivilegedRecord) || null;
      const matchedDoc = matchedDocRecord ? { id: matchedDocRecord.id } : null;
      const matchedUserData: any = matchedDocRecord || null;

      let pHash = "";
      try {
        pHash = await safeHashPassword(sellerPassword);
      } catch {
        /* ignore hashing fallback */
      }

      // 2. Kiểm tra mật khẩu vừa được đặt lại qua luồng Quên mật khẩu Kênh bán hàng (tách biệt hoàn toàn khỏi password_resets của Khách hàng)
      let matchedResetRecord: any = null;
      let hasNewerReset = false;
      try {
        const candidateResetKeys: string[] = [];
        const knownUid = String(matchedUserData?.uid || matchedDoc?.id || "");
        if (knownUid) candidateResetKeys.push(`staff_uid_${knownUid}`);
        if (isPhone && cleanPhone) candidateResetKeys.push(`staff_phone_${cleanPhone}`);
        if (isEmailInAdminList) {
          candidateResetKeys.push(`staff_admin_${toStaffEmailKey(ROOT_ADMIN_EMAIL)}`);
        }
        if (targetEmail && !targetEmail.endsWith("@staff.shopsinhvien.vn")) {
          candidateResetKeys.push(`staff_email_${toStaffEmailKey(targetEmail)}`);
        }
        const resetSnaps = await Promise.all(
          Array.from(new Set(candidateResetKeys)).map((k) => getDoc(doc(db, "password_resets", k)).catch(() => null))
        );
        const validResetDocs = resetSnaps
          .filter((s): s is NonNullable<typeof s> => Boolean(s && s.exists() && s.data()?.hash))
          .map((s) => s.data()!)
          .sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));

        if (validResetDocs.length > 0) {
          matchedResetRecord = validResetDocs[0];
          const userPwdUpdatedAt = String(matchedUserData?.passwordUpdatedAt || matchedUserData?.updatedAt || "");
          hasNewerReset = !userPwdUpdatedAt || String(matchedResetRecord.updatedAt || "") >= userPwdUpdatedAt;
        }
      } catch {
        /* non-blocking */
      }

      const matchesResetHash = Boolean(matchedResetRecord && hasNewerReset && pHash && matchedResetRecord.hash === pHash);
      const passwordMatchesFirestore = Boolean(
        (matchedUserData && (
          matchedUserData.password === sellerPassword ||
          matchedUserData.passwordHash === pHash
        )) ||
        matchesResetHash
      );

      // Nếu nhân viên đã đặt mật khẩu mới qua luồng Admin duyệt và mật khẩu cũ vẫn lưu trong Firestore, đồng bộ lại Firebase Auth một cách âm thầm
      if (matchesResetHash && matchedUserData?.password && matchedUserData.password !== sellerPassword && targetEmail) {
        try {
          const syncCred = await signInWithEmailAndPassword(auth, targetEmail, String(matchedUserData.password));
          await updatePassword(syncCred.user, sellerPassword).catch(() => {});
          await setDoc(doc(db, "users", syncCred.user.uid), {
            password: sellerPassword,
            passwordHash: pHash,
            passwordUpdatedAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          }, { merge: true }).catch(() => {});
        } catch {
          /* fallback to Firestore hash session if auth provider is Google-only or mismatch */
        }
      }

      let credUser: any = null;
      if (auth.currentUser && String(auth.currentUser.email || "").toLowerCase().trim() === targetEmail && matchesResetHash) {
        credUser = auth.currentUser;
      } else {
        try {
          const cred = await signInWithEmailAndPassword(auth, targetEmail, sellerPassword);
          credUser = cred.user;
        } catch (signInErr: any) {
          const fallbackUid =
            matchedUserData?.uid ||
            matchedDoc?.id ||
            matchedResetRecord?.uid ||
            emailLookupRecord?.uid ||
            phoneLookupRecord?.uid ||
            (isEmailInAdminList ? `admin_${toStaffEmailKey(ROOT_ADMIN_EMAIL)}` : "");
          // Nếu mật khẩu khớp với Firestore (hoặc bản ghi reset mới duyệt) hoặc là email chủ shop chưa từng tạo Auth password
          if (passwordMatchesFirestore || (isEmailInAdminList && (signInErr.code === "auth/user-not-found" || signInErr.code === "auth/invalid-credential"))) {
            try {
              const createCred = await createUserWithEmailAndPassword(auth, targetEmail, sellerPassword);
              credUser = createCred.user;
            } catch (createErr: any) {
              if (createErr.code === "auth/email-already-in-use") {
                if (passwordMatchesFirestore) {
                  credUser = {
                    uid: fallbackUid || `staff_${Date.now()}`,
                    email: targetEmail,
                    displayName: matchedUserData?.name || (isEmailInAdminList ? "Quản trị viên" : "Nhân viên")
                  };
                } else {
                  throw new Error("Mật khẩu không chính xác!", { cause: createErr });
                }
              } else if (passwordMatchesFirestore) {
                credUser = {
                  uid: fallbackUid || `staff_${Date.now()}`,
                  email: targetEmail,
                  displayName: matchedUserData?.name || (isEmailInAdminList ? "Quản trị viên" : "Nhân viên")
                };
              } else {
                throw createErr;
              }
            }
          } else {
            throw signInErr;
          }
        }
      }

      let userData = matchedUserData;
      if (credUser?.uid) {
        try {
          const userRef = doc(db, "users", credUser.uid);
          const userSnap = await getDoc(userRef);
          if (userSnap.exists()) {
            const authDocData = { id: userSnap.id, ...userSnap.data() };
            if (!userData || isPrivilegedRecord(authDocData)) {
              userData = authDocData;
            }
          }
        } catch {
          /* fallback if firestore rules restrict unauthenticated doc read */
        }
      }

      // Nếu tài khoản Auth không có hồ sơ nhân viên/admin trong Firestore (ví dụ đã bị xóa), tự xóa luôn Auth user nếu vừa đăng nhập
      if (!isEmailInAdminList && !userData && auth.currentUser) {
        await deleteUser(auth.currentUser).catch(() => {});
        await signOut(auth).catch(() => {});
        safeRemoveItem(SELLER_SESSION_KEY);
        safeRemoveItem('shop_user_session');
        setUser(null);
        setSellerLoginError("Tài khoản nhân viên này đã bị xóa hoặc không tồn tại trên hệ thống!");
        setIsSellerLoggingIn(false);
        return;
      }

      const roleLower = (userData?.role || "").toLowerCase().trim();
      const shouldBeAdmin = !isNana && (
        isEmailInAdminList ||
        roleLower === 'admin' ||
        roleLower === 'superadmin' ||
        roleLower === 'quản trị viên' ||
        userData?.isRootAdmin === true
      );
      const isStaff = !isNana && !shouldBeAdmin && (
        roleLower === 'nhân viên' ||
        roleLower === 'staff' ||
        roleLower === 'employee' ||
        Boolean(userData?.staffRole)
      );
      const staffStatus = (userData?.status || 'active').toLowerCase().trim();
      const isActive = staffStatus === 'active' || staffStatus === 'kích hoạt';
      const isPending = staffStatus === 'pending' || staffStatus === 'chờ xác thực' || userData?.isPendingVerification === true;
      const isLocked =
        userData?.isLocked === true ||
        staffStatus === 'locked' ||
        isUserRoleGroupLocked(userData);

      if (isNana || (!shouldBeAdmin && (!isStaff || !isActive || isPending || isLocked))) {
        safeRemoveItem(SELLER_SESSION_KEY);
        safeRemoveItem('shop_user_session');
        safeRemoveItem(AUTH_OWNER_KEY);
        await signOut(auth).catch(() => {});
        setUser(null);
        navigateToSellerLogin({
          replace: true,
          error: isLocked
            ? "Tài khoản nhân viên hoặc nhóm vai trò của bạn đang bị tạm khóa!"
            : "Tài khoản của bạn chưa được cấp quyền truy cập Kênh Người Bán"
        });
        setIsSellerLoggingIn(false);
        return;
      }

      const resolvedUid = credUser?.uid || userData?.uid || matchedDoc?.id || `staff_${Date.now()}`;
      const nowIso = new Date().toISOString();
      if (!userData || shouldBeAdmin) {
        userData = {
          ...(userData || {}),
          uid: resolvedUid,
          email: targetEmail,
          name: credUser?.displayName || userData?.name || (shouldBeAdmin ? "Quản trị viên" : "Nhân viên"),
          role: shouldBeAdmin ? "admin" : (userData?.role || "Nhân viên"),
          isRootAdmin: shouldBeAdmin && (isEmailInAdminList || userData?.isRootAdmin === true),
          status: "active",
          isPendingVerification: false,
          permissions: userData?.permissions || (shouldBeAdmin ? ALL_STAFF_PERMISSION_IDS : DEFAULT_STAFF_PERMISSION_IDS),
          staffRole: userData?.staffRole,
          roleGroupId: userData?.roleGroupId,
          permissionsOverrides: userData?.permissionsOverrides,
          ...(matchesResetHash && pHash ? { passwordHash: pHash, passwordUpdatedAt: nowIso } : {}),
          updatedAt: nowIso
        };
      } else {
        userData = {
          ...userData,
          uid: resolvedUid,
          ...(matchesResetHash && pHash ? {
            passwordHash: pHash,
            passwordUpdatedAt: nowIso,
            ...(userData.registeredBy === 'phone' ? { password: sellerPassword } : {}),
            updatedAt: nowIso
          } : {})
        };
      }

      if (auth.currentUser && auth.currentUser.uid === resolvedUid) {
        await setDoc(doc(db, "users", resolvedUid), sanitizeFirestoreData(userData), { merge: true }).catch(() => {});
        await syncStaffDirectoryLookups(userData);
      }

      updateAuthPortal('seller');
      const sellerSessionUser = { ...userData, portalMode: 'seller' as const };
      const safeSeller = sanitizeSessionUserForStorage(sellerSessionUser);
      if (safeSeller) {
        safeSetItem(SELLER_SESSION_KEY, JSON.stringify(safeSeller));
      }
      safeRemoveItem('shop_user_session');
      safeSetItem(AUTH_OWNER_KEY, 'seller');
      setUser(sellerSessionUser);
      setSellerEmail("");
      setSellerPassword("");
      setShowSellerPassword(false);
      setAdminTab(getFirstPermittedAdminTab(sellerSessionUser));
      navigateToSellerDashboard();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      console.warn("Lỗi đăng nhập Kênh bán hàng:", err);
      if (err.message && err.message.includes("Google")) {
        setSellerLoginError(err.message);
      } else if (err.code === "auth/invalid-credential" || err.code === "auth/wrong-password" || err.code === "auth/user-not-found") {
        setSellerLoginError("Email/SĐT hoặc mật khẩu không chính xác! Vui lòng kiểm tra lại hoặc sử dụng Quên mật khẩu.");
      } else if (err.code === "auth/too-many-requests") {
        setSellerLoginError("Đăng nhập sai quá nhiều lần. Vui lòng thử lại sau vài phút hoặc dùng chức năng Quên mật khẩu!");
      } else {
        setSellerLoginError(err.message || "Đăng nhập thất bại. Vui lòng thử lại!");
      }
    } finally {
      sellerAuthInProgressRef.current = false;
      setIsSellerLoggingIn(false);
    }
  };

  // Helper tạo token ngẫu nhiên an toàn cho liên kết đặt lại mật khẩu nhân viên
  const generateSecureResetToken = (): string => {
    const bytes = new Uint8Array(18);
    if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
      window.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i += 1) {
        bytes[i] = Math.floor(Math.random() * 256);
      }
    }
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  };

  const resetSellerForgotFlow = useCallback(() => {
    setSellerForgotFlow({ stage: 'input' });
    setSellerForgotError("");
    setSellerForgotSuccess(false);
    safeRemoveItem('shop_seller_reset_req_id');
  }, []);

  // Helper gửi thông báo OTP xác thực cho Quản trị viên (Gmail hoặc SĐT đã đăng ký)
  const dispatchAdminOtpChallenge = useCallback(async (params: {
    channel: 'email' | 'phone';
    adminUid?: string;
    adminName: string;
    adminEmail: string;
    adminPhone: string;
    triggerFirebaseResetEmail?: boolean;
  }) => {
    const { channel, adminUid, adminName, adminEmail, adminPhone, triggerFirebaseResetEmail } = params;
    const effectiveChannel: 'email' | 'phone' = channel === 'phone' && adminPhone ? 'phone' : 'email';
    const target = effectiveChannel === 'phone' ? adminPhone : adminEmail;
    if (!target) {
      throw new Error("Không tìm thấy Gmail hoặc SĐT đã đăng ký của Quản trị viên!");
    }

    const endpoint = effectiveChannel === 'phone' ? "/api/otp/send-sms" : "/api/otp/send-email";
    const bodyPayload = effectiveChannel === 'phone'
      ? { phone: target, purpose: "forgot" }
      : { email: target, purpose: "forgot" };

    const resp = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(bodyPayload)
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data?.success) {
      throw new Error(data?.error || "Không thể gửi thông báo xác thực đến tài khoản Admin. Vui lòng thử lại!");
    }

    let resetEmailTriggered = false;
    if (triggerFirebaseResetEmail && effectiveChannel === 'email' && adminEmail) {
      try {
        await sendPasswordResetEmail(auth, adminEmail, {
          url: `${window.location.origin}/seller/login`,
          handleCodeInApp: true
        });
        resetEmailTriggered = true;
      } catch {
        /* non-blocking */
      }
    }

    const ttlSec = Number(data.expiresInSeconds) || 300;
    const resendSec = Number(data.resendAfterSeconds) || 60;
    const simulatedRaw = effectiveChannel === 'phone' ? data.simulatedSms : null;

    setSellerForgotFlow({
      stage: 'admin_verify_otp',
      adminUid,
      adminName,
      adminEmail,
      adminPhone,
      channel: effectiveChannel,
      target,
      otpExpiresAt: Date.now() + ttlSec * 1000,
      resendAvailableAt: Date.now() + resendSec * 1000,
      simulatedNotice: effectiveChannel === 'phone' && data.simulated && simulatedRaw?.code
        ? {
            channel: 'phone',
            target,
            code: simulatedRaw.code,
            message: simulatedRaw.message
          }
        : null,
      resetEmailTriggered
    });
  }, []);

  // Bước 2: Kiểm tra tài khoản là của ai — Admin (gửi OTP đến Gmail/SĐT Admin đăng ký) hay Nhân viên (chỉ khi xác định là nhân viên mới gửi yêu cầu đến Admin)
  const handleSellerForgotPassword = async (e: FormEvent) => {
    e.preventDefault();
    const rawIdent = (sellerForgotEmail || sellerEmail).trim();
    if (!rawIdent || rawIdent.length < 3) {
      setSellerForgotError("Vui lòng nhập Gmail hoặc Số điện thoại tài khoản cần khôi phục!");
      return;
    }
    setIsSellerForgotLoading(true);
    setSellerForgotError("");

    const cleanLower = rawIdent.toLowerCase();
    const cleanPhone = normalizeSellerPhone(rawIdent);
    const isPhoneInput = cleanPhone.length >= 9 && cleanPhone.length <= 11 && !rawIdent.includes("@");

    try {
      // Đọc thông tin Admin gốc từ lookup (nếu đã đồng bộ) hoặc fallback cài đặt cửa hàng
      let rootAdminLookup: any = null;
      try {
        const rootSnap = await getDoc(doc(db, "staff_email_lookup", toStaffEmailKey(ROOT_ADMIN_EMAIL)));
        if (rootSnap.exists()) rootAdminLookup = rootSnap.data();
      } catch {
        /* ignore */
      }

      const configuredAdminPhone = normalizeSellerPhone(
        rootAdminLookup?.phone || settings.storePhone || settings.shopPhone || settings.phone || "0396265421"
      );

      let matchedLookup: any = null;
      if (isPhoneInput) {
        try {
          let pSnap = await getDoc(doc(db, "staff_phone_lookup", cleanPhone));
          if (!pSnap.exists() && cleanPhone.startsWith("0")) {
            pSnap = await getDoc(doc(db, "staff_phone_lookup", "84" + cleanPhone.slice(1)));
          }
          if (pSnap.exists()) matchedLookup = pSnap.data();
        } catch {
          /* ignore */
        }
      } else if (cleanLower.includes("@")) {
        try {
          const eSnap = await getDoc(doc(db, "staff_email_lookup", toStaffEmailKey(cleanLower)));
          if (eSnap.exists()) matchedLookup = eSnap.data();
        } catch {
          /* ignore */
        }
      }

      const matchedRoleLower = String(matchedLookup?.role || "").toLowerCase().trim();
      const isAdminAccount =
        cleanLower === ROOT_ADMIN_EMAIL ||
        (isPhoneInput && configuredAdminPhone && cleanPhone === configuredAdminPhone) ||
        matchedLookup?.isRootAdmin === true ||
        matchedRoleLower === 'admin' ||
        matchedRoleLower === 'superadmin' ||
        matchedRoleLower === 'quản trị viên';

      if (isAdminAccount) {
        const resolvedAdminEmail = (matchedLookup?.email && !String(matchedLookup.email).endsWith("@staff.shopsinhvien.vn"))
          ? String(matchedLookup.email).toLowerCase().trim()
          : ROOT_ADMIN_EMAIL;
        const resolvedAdminPhone = normalizeSellerPhone(matchedLookup?.phone || configuredAdminPhone);
        const preferredChannel: 'email' | 'phone' = isPhoneInput && resolvedAdminPhone ? 'phone' : 'email';

        await dispatchAdminOtpChallenge({
          channel: preferredChannel,
          adminUid: String(matchedLookup?.uid || rootAdminLookup?.uid || ""),
          adminName: String(matchedLookup?.name || rootAdminLookup?.name || "Quản trị viên"),
          adminEmail: resolvedAdminEmail,
          adminPhone: resolvedAdminPhone,
          triggerFirebaseResetEmail: preferredChannel === 'email'
        });

        showAlert(
          preferredChannel === 'phone'
            ? `Đã gửi thông báo xác thực OTP đến SĐT Admin (${resolvedAdminPhone})!`
            : `Đã gửi thông báo xác thực OTP đến Gmail Admin (${resolvedAdminEmail})!`,
          "success"
        );
        return;
      }

      // Kiểm tra nếu tài khoản nhân viên từng bị xóa khỏi hệ thống
      try {
        const revokedSnap = await getDoc(doc(db, "settings", "revoked_staff_accounts"));
        const revokedList: any[] = revokedSnap.exists() && Array.isArray(revokedSnap.data()?.items) ? revokedSnap.data()!.items : [];
        const isRevokedStaff = revokedList.some((r: any) =>
          (cleanLower && r?.email && String(r.email).toLowerCase().trim() === cleanLower) ||
          (isPhoneInput && cleanPhone && r?.phone && normalizeSellerPhone(r.phone) === cleanPhone)
        );
        if (isRevokedStaff) {
          setSellerForgotError("Tài khoản nhân viên này đã bị xóa khỏi hệ thống và không còn tồn tại!");
          return;
        }
      } catch {
        /* non-blocking */
      }

      // Xác định rõ tài khoản có thực sự thuộc Nhân viên của shop không trước khi gửi yêu cầu đến Admin
      const matchedEmailLower = String(matchedLookup?.email || "").toLowerCase().trim();
      const isNanaAccount = cleanLower === "lequan1995.ub@gmail.com" || matchedEmailLower === "lequan1995.ub@gmail.com";
      const isStaffAccount =
        Boolean(matchedLookup) &&
        !isNanaAccount &&
        (
          matchedRoleLower === 'nhân viên' ||
          matchedRoleLower === 'staff' ||
          matchedRoleLower === 'employee' ||
          Boolean(matchedLookup?.staffRole)
        );

      if (!isStaffAccount) {
        setSellerForgotError(
          "Không tìm thấy tài khoản Quản trị viên hoặc Nhân viên Kênh bán hàng khớp với Gmail hoặc Số điện thoại này!"
        );
        return;
      }

      const isLockedStaff =
        matchedLookup?.isLocked === true ||
        String(matchedLookup?.status || "").toLowerCase().trim() === "locked";
      if (isLockedStaff) {
        setSellerForgotError("Tài khoản nhân viên này đang bị tạm khóa. Vui lòng liên hệ trực tiếp Quản trị viên!");
        return;
      }

      // NHÂN VIÊN BƯỚC 3: Xác nhận đúng là tài khoản Nhân viên -> Gửi yêu cầu đến Admin phê duyệt
      const reqId = `req_${Date.now()}_${generateSecureResetToken().slice(0, 12)}`;
      const nowIso = new Date().toISOString();
      const requestPayload = sanitizeFirestoreData({
        identifierEntered: rawIdent.slice(0, 200),
        status: 'pending',
        createdAt: nowIso,
        updatedAt: nowIso
      });

      await setDoc(doc(db, "staff_password_reset_requests", reqId), requestPayload);
      safeSetItem('shop_seller_reset_req_id', reqId);

      setSellerForgotFlow({
        stage: 'staff_pending_approval',
        requestId: reqId,
        identifierEntered: rawIdent,
        requestDoc: {
          id: reqId,
          ...requestPayload
        } as StaffPasswordResetRequest
      });
      showAlert("Đã xác định tài khoản nhân viên và gửi yêu cầu khôi phục mật khẩu đến Quản trị viên!", "info");
    } catch (err: any) {
      console.warn("Lỗi khôi phục mật khẩu Kênh bán hàng:", err);
      setSellerForgotError(err?.message || "Gửi yêu cầu thất bại. Vui lòng thử lại!");
    } finally {
      setIsSellerForgotLoading(false);
    }
  };

  const handleAdminSwitchOtpChannel = useCallback(async (channel: 'email' | 'phone') => {
    if (sellerForgotFlow.stage !== 'admin_verify_otp') return;
    setIsSellerForgotLoading(true);
    setSellerForgotError("");
    try {
      await dispatchAdminOtpChallenge({
        channel,
        adminUid: sellerForgotFlow.adminUid,
        adminName: sellerForgotFlow.adminName,
        adminEmail: sellerForgotFlow.adminEmail,
        adminPhone: sellerForgotFlow.adminPhone,
        triggerFirebaseResetEmail: channel === 'email'
      });
      showAlert(
        channel === 'phone'
          ? `Đã chuyển xác thực sang SĐT Admin (${sellerForgotFlow.adminPhone}).`
          : `Đã chuyển xác thực sang Gmail Admin (${sellerForgotFlow.adminEmail}).`,
        "info"
      );
    } catch (err: any) {
      setSellerForgotError(err?.message || "Không thể chuyển kênh nhận OTP Admin.");
    } finally {
      setIsSellerForgotLoading(false);
    }
  }, [sellerForgotFlow, dispatchAdminOtpChallenge, showAlert]);

  const handleAdminResendOtp = useCallback(async () => {
    if (sellerForgotFlow.stage !== 'admin_verify_otp') return;
    setIsSellerForgotLoading(true);
    setSellerForgotError("");
    try {
      await dispatchAdminOtpChallenge({
        channel: sellerForgotFlow.channel,
        adminUid: sellerForgotFlow.adminUid,
        adminName: sellerForgotFlow.adminName,
        adminEmail: sellerForgotFlow.adminEmail,
        adminPhone: sellerForgotFlow.adminPhone,
        triggerFirebaseResetEmail: sellerForgotFlow.channel === 'email'
      });
      showAlert("Đã gửi lại mã xác thực OTP mới cho Admin!", "success");
    } catch (err: any) {
      setSellerForgotError(err?.message || "Không thể gửi lại mã OTP lúc này.");
    } finally {
      setIsSellerForgotLoading(false);
    }
  }, [sellerForgotFlow, dispatchAdminOtpChallenge, showAlert]);

  const handleAdminVerifyOtp = useCallback(async (otpCode: string) => {
    if (sellerForgotFlow.stage !== 'admin_verify_otp') return;
    const cleanCode = otpCode.trim().replace(/\D/g, "");
    if (cleanCode.length !== 6) {
      setSellerForgotError("Vui lòng nhập đầy đủ mã xác thực gồm 6 chữ số!");
      return;
    }
    if (sellerForgotFlow.otpExpiresAt > 0 && Date.now() > sellerForgotFlow.otpExpiresAt) {
      setSellerForgotError("Mã xác thực OTP đã hết hiệu lực (quá 5 phút). Vui lòng bấm Gửi lại mã OTP!");
      return;
    }

    setIsSellerForgotLoading(true);
    setSellerForgotError("");
    try {
      const isPhone = sellerForgotFlow.channel === 'phone';
      const resp = await fetch(isPhone ? "/api/otp/verify-sms" : "/api/otp/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isPhone
            ? { phone: sellerForgotFlow.target, code: cleanCode, purpose: "forgot" }
            : { email: sellerForgotFlow.target, code: cleanCode, purpose: "forgot" }
        )
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data?.verified) {
        setSellerForgotError(data?.error || "Mã xác thực OTP không chính xác!");
        return;
      }

      setSellerForgotFlow({
        stage: 'admin_new_password',
        adminUid: sellerForgotFlow.adminUid,
        adminEmail: sellerForgotFlow.adminEmail,
        adminPhone: sellerForgotFlow.adminPhone,
        verifiedChannel: sellerForgotFlow.channel,
        verifiedAt: Date.now()
      });
      showAlert("Xác thực Admin thành công! Vui lòng đặt mật khẩu mới ✨", "success");
    } catch {
      setSellerForgotError("Không thể kết nối máy chủ xác thực OTP. Vui lòng thử lại!");
    } finally {
      setIsSellerForgotLoading(false);
    }
  }, [sellerForgotFlow, showAlert]);

  const handleAdminSubmitNewPassword = useCallback(async (newPwd: string, confirmPwd: string) => {
    if (sellerForgotFlow.stage !== 'admin_new_password') return;
    if (!newPwd || newPwd.length < 6) {
      setSellerForgotError("Mật khẩu mới phải có tối thiểu 6 ký tự!");
      return;
    }
    if (newPwd !== confirmPwd) {
      setSellerForgotError("Xác nhận mật khẩu mới không trùng khớp!");
      return;
    }
    if (Date.now() - sellerForgotFlow.verifiedAt > 15 * 60 * 1000) {
      setSellerForgotError("Phiên xác thực đã hết hạn. Vui lòng thực hiện lại từ đầu!");
      return;
    }

    setIsSellerForgotLoading(true);
    setSellerForgotError("");
    try {
      const nowIso = new Date().toISOString();
      const hashHex = await safeHashPassword(newPwd);
      const emailKey = toStaffEmailKey(sellerForgotFlow.adminEmail || ROOT_ADMIN_EMAIL);

      await setDoc(doc(db, "password_resets", `staff_admin_${emailKey}`), {
        email: sellerForgotFlow.adminEmail || ROOT_ADMIN_EMAIL,
        hash: hashHex,
        uid: sellerForgotFlow.adminUid || "",
        portal: 'seller',
        role: 'admin',
        updatedAt: nowIso
      });

      if (sellerForgotFlow.adminUid) {
        await setDoc(doc(db, "password_resets", `staff_uid_${sellerForgotFlow.adminUid}`), {
          email: sellerForgotFlow.adminEmail || ROOT_ADMIN_EMAIL,
          hash: hashHex,
          uid: sellerForgotFlow.adminUid,
          portal: 'seller',
          role: 'admin',
          updatedAt: nowIso
        });
      }

      if (sellerForgotFlow.adminPhone) {
        await setDoc(doc(db, "password_resets", `staff_phone_${sellerForgotFlow.adminPhone}`), {
          email: sellerForgotFlow.adminEmail || ROOT_ADMIN_EMAIL,
          hash: hashHex,
          uid: sellerForgotFlow.adminUid || "",
          portal: 'seller',
          role: 'admin',
          updatedAt: nowIso
        });
      }

      if (sellerForgotFlow.adminEmail) {
        try {
          await sendPasswordResetEmail(auth, sellerForgotFlow.adminEmail, {
            url: `${window.location.origin}/seller/login`,
            handleCodeInApp: true
          });
        } catch {
          /* non-blocking */
        }
      }

      const loginIdent = sellerForgotFlow.adminEmail || sellerForgotFlow.adminPhone;
      setSellerForgotFlow({
        stage: 'admin_done',
        loginIdentifier: loginIdent,
        message: "Mật khẩu Quản trị viên mới đã được cập nhật cho Kênh bán hàng. Bạn có thể đăng nhập ngay bằng mật khẩu vừa đặt."
      });
      showAlert("Đặt lại mật khẩu Admin thành công! ✨", "success");
    } catch (err: any) {
      setSellerForgotError(err?.message || "Không thể lưu mật khẩu mới. Vui lòng thử lại!");
    } finally {
      setIsSellerForgotLoading(false);
    }
  }, [sellerForgotFlow, ROOT_ADMIN_EMAIL, toStaffEmailKey, showAlert]);

  const openStaffResetLink = useCallback(async (requestId: string, token: string) => {
    const cleanReqId = String(requestId || "").trim();
    const cleanToken = String(token || "").trim();
    if (!cleanReqId || !cleanToken) {
      setSellerForgotError("Liên kết đặt lại mật khẩu không hợp lệ hoặc thiếu mã xác thực!");
      return;
    }

    setIsSellerForgotLoading(true);
    setSellerForgotError("");
    try {
      const reqSnap = await getDoc(doc(db, "staff_password_reset_requests", cleanReqId));
      if (!reqSnap.exists()) {
        setSellerForgotFlow({ stage: 'input' });
        setSellerForgotError("Không tìm thấy yêu cầu đặt lại mật khẩu tương ứng với liên kết này!");
        return;
      }
      const data = { id: reqSnap.id, ...(reqSnap.data() as any) } as StaffPasswordResetRequest;
      if (data.status === 'completed') {
        setSellerForgotFlow({
          stage: 'staff_pending_approval',
          requestId: data.id,
          identifierEntered: data.identifierEntered,
          requestDoc: data
        });
        setSellerForgotError("Liên kết đặt lại mật khẩu này đã được sử dụng trước đó!");
        return;
      }
      if (data.status === 'rejected') {
        setSellerForgotFlow({
          stage: 'staff_pending_approval',
          requestId: data.id,
          identifierEntered: data.identifierEntered,
          requestDoc: data
        });
        setSellerForgotError(data.rejectionReason || "Yêu cầu khôi phục mật khẩu này đã bị Quản trị viên từ chối!");
        return;
      }
      if (data.status !== 'approved' || !data.resetToken || data.resetToken !== cleanToken) {
        setSellerForgotFlow({
          stage: 'staff_pending_approval',
          requestId: data.id,
          identifierEntered: data.identifierEntered,
          requestDoc: data
        });
        setSellerForgotError("Mã liên kết đặt lại mật khẩu không khớp hoặc yêu cầu chưa được Admin phê duyệt!");
        return;
      }
      if (data.resetTokenExpiresAt && Date.now() > new Date(data.resetTokenExpiresAt).getTime()) {
        setSellerForgotFlow({
          stage: 'staff_pending_approval',
          requestId: data.id,
          identifierEntered: data.identifierEntered,
          requestDoc: data
        });
        setSellerForgotError("Liên kết đặt lại mật khẩu đã hết hạn (quá 30 phút). Vui lòng gửi yêu cầu mới!");
        return;
      }

      const rawLoginIdent =
        data.verifiedPhone && data.registeredBy === 'phone'
          ? data.verifiedPhone
          : (data.verifiedEmail && !String(data.verifiedEmail).endsWith("@staff.shopsinhvien.vn")
              ? data.verifiedEmail
              : (data.verifiedPhone || data.identifierEntered));

      setSellerForgotFlow({
        stage: 'staff_new_password',
        requestId: data.id,
        resetToken: cleanToken,
        staffUid: data.staffUid,
        staffName: data.staffName,
        staffCode: data.staffCode,
        verifiedEmail: data.verifiedEmail,
        verifiedPhone: data.verifiedPhone,
        loginIdentifier: rawLoginIdent
      });
    } catch (err: any) {
      setSellerForgotError(err?.message || "Không thể xác minh liên kết đặt lại mật khẩu!");
    } finally {
      setIsSellerForgotLoading(false);
    }
  }, []);

  const handleStaffSubmitNewPassword = useCallback(async (newPwd: string, confirmPwd: string) => {
    if (sellerForgotFlow.stage !== 'staff_new_password') return;
    if (!newPwd || newPwd.length < 6) {
      setSellerForgotError("Mật khẩu mới phải có tối thiểu 6 ký tự!");
      return;
    }
    if (newPwd !== confirmPwd) {
      setSellerForgotError("Xác nhận mật khẩu mới không trùng khớp!");
      return;
    }

    setIsSellerForgotLoading(true);
    setSellerForgotError("");
    try {
      const nowIso = new Date().toISOString();
      const hashHex = await safeHashPassword(newPwd);
      const staffUid = String(sellerForgotFlow.staffUid || "").trim();
      const verifiedEmail = String(sellerForgotFlow.verifiedEmail || "").trim().toLowerCase();
      const verifiedPhone = normalizeSellerPhone(sellerForgotFlow.verifiedPhone);

      const resetBasePayload = {
        email: verifiedEmail && !verifiedEmail.endsWith("@staff.shopsinhvien.vn") ? verifiedEmail : "",
        phone: verifiedPhone,
        uid: staffUid,
        hash: hashHex,
        portal: 'seller',
        role: 'Nhân viên',
        requestId: sellerForgotFlow.requestId,
        updatedAt: nowIso
      };

      if (staffUid) {
        await setDoc(doc(db, "password_resets", `staff_uid_${staffUid}`), resetBasePayload);
      }
      if (verifiedPhone && verifiedPhone.length >= 9) {
        await setDoc(doc(db, "password_resets", `staff_phone_${verifiedPhone}`), resetBasePayload);
      }
      if (verifiedEmail && !verifiedEmail.endsWith("@staff.shopsinhvien.vn")) {
        await setDoc(doc(db, "password_resets", `staff_email_${toStaffEmailKey(verifiedEmail)}`), resetBasePayload);
      }

      // Đánh dấu yêu cầu đã dùng (chỉ cập nhật 4 field đúng Firestore Security Rules)
      await updateDoc(doc(db, "staff_password_reset_requests", sellerForgotFlow.requestId), {
        status: 'completed',
        completedAt: nowIso,
        usedAt: nowIso,
        updatedAt: nowIso
      });

      safeRemoveItem('shop_seller_reset_req_id');
      if (typeof window !== 'undefined' && window.location.search.includes('staffResetId=')) {
        window.history.replaceState({}, '', '/seller/login');
      }

      setSellerForgotFlow({
        stage: 'staff_done',
        loginIdentifier: sellerForgotFlow.loginIdentifier,
        message: "Mật khẩu tài khoản nhân viên đã được cập nhật. Bạn có thể đăng nhập Kênh bán hàng ngay bây giờ."
      });
      showAlert("Đặt lại mật khẩu nhân viên thành công! ✨", "success");
    } catch (err: any) {
      setSellerForgotError(err?.message || "Không thể cập nhật mật khẩu mới. Vui lòng thử lại!");
    } finally {
      setIsSellerForgotLoading(false);
    }
  }, [sellerForgotFlow, normalizeSellerPhone, toStaffEmailKey, showAlert]);

  // Kiểm tra URL param ?staffResetId=...&token=... hoặc khôi phục trạng thái chờ Admin duyệt khi tải trang
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const urlReqId = params.get('staffResetId');
    const urlToken = params.get('token');
    if (urlReqId && urlToken) {
      navigateToSellerLogin({ replace: true, preserveForgot: true });
      setShowSellerForgot(true);
      void openStaffResetLink(urlReqId, urlToken);
      return;
    }

    const mode = getRouteModeFromPath(window.location.pathname);
    const savedReqId = safeGetItem('shop_seller_reset_req_id');
    if (mode === 'seller_login' && savedReqId) {
      getDoc(doc(db, "staff_password_reset_requests", savedReqId))
        .then((snap) => {
          if (!snap.exists()) {
            safeRemoveItem('shop_seller_reset_req_id');
            return;
          }
          const data = { id: snap.id, ...(snap.data() as any) } as StaffPasswordResetRequest;
          if (data.status === 'pending' || data.status === 'approved' || data.status === 'rejected') {
            setShowSellerForgot(true);
            setSellerForgotFlow({
              stage: 'staff_pending_approval',
              requestId: data.id,
              identifierEntered: data.identifierEntered,
              requestDoc: data
            });
          } else {
            safeRemoveItem('shop_seller_reset_req_id');
          }
        })
        .catch(() => {});
    }
  }, [navigateToSellerLogin, openStaffResetLink]);

  // Theo dõi realtime trạng thái yêu cầu khôi phục mật khẩu phía Nhân viên (Bước 3 -> Bước 4 -> Bước 5)
  const pendingResetRequestId = sellerForgotFlow.stage === 'staff_pending_approval' ? sellerForgotFlow.requestId : '';
  useEffect(() => {
    if (!pendingResetRequestId) return;
    const unsub = onSnapshot(
      doc(db, "staff_password_reset_requests", pendingResetRequestId),
      (snap) => {
        if (!snap.exists()) return;
        const nextDoc = { id: snap.id, ...(snap.data() as any) } as StaffPasswordResetRequest;
        setSellerForgotFlow((prev) =>
          prev.stage === 'staff_pending_approval' && prev.requestId === nextDoc.id
            ? { ...prev, requestDoc: nextDoc }
            : prev
        );
      },
      () => {}
    );
    return () => unsub();
  }, [pendingResetRequestId]);

  // Theo dõi realtime danh sách yêu cầu khôi phục mật khẩu nhân viên dành riêng cho Admin
  useEffect(() => {
    if (!isAdminView || !isShopAdmin(user)) {
      setStaffPasswordResetRequests([]);
      return;
    }
    const unsub = onSnapshot(
      collection(db, "staff_password_reset_requests"),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as any) }) as StaffPasswordResetRequest)
          .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
        setStaffPasswordResetRequests(list);
      },
      (err) => {
        console.warn("Staff password reset requests listener notice:", err);
      }
    );
    return () => unsub();
  }, [isAdminView, user, isShopAdmin]);

  // Bước 4 & 5 (Admin): Phê duyệt yêu cầu và gửi liên kết đặt lại mật khẩu đến Gmail/SĐT đã xác thực của nhân viên
  const handleApproveStaffPasswordReset = useCallback(async (req: StaffPasswordResetRequest, matchedStaff: any) => {
    if (!isShopAdmin(user)) {
      showAlert("Chỉ Quản trị viên mới có quyền phê duyệt yêu cầu khôi phục mật khẩu nhân viên!", "error");
      return;
    }
    if (!matchedStaff) {
      showAlert("Không tìm thấy nhân viên khớp trong danh sách của shop. Vui lòng từ chối nếu nghi ngờ giả mạo!", "warning");
      return;
    }

    const nowIso = new Date().toISOString();
    const resetToken = generateSecureResetToken();
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    const resetUrl = `${window.location.origin}/seller/login?staffResetId=${encodeURIComponent(req.id)}&token=${encodeURIComponent(resetToken)}`;

    const staffUid = String(matchedStaff.uid || matchedStaff.id || "");
    const staffName = String(matchedStaff.name || "Nhân viên");
    const staffCode = String(matchedStaff.staffCode || getStaffCode(matchedStaff) || "");
    const staffRole = String(matchedStaff.staffRole || matchedStaff.role || "Nhân viên");

    const rawStaffEmail = String(matchedStaff.email || "").trim().toLowerCase();
    const verifiedEmail = rawStaffEmail && !rawStaffEmail.endsWith("@staff.shopsinhvien.vn") ? rawStaffEmail : "";
    const verifiedPhone = normalizeSellerPhone(matchedStaff.phone);

    const enteredLooksLikePhone = !req.identifierEntered.includes("@") && normalizeSellerPhone(req.identifierEntered).length >= 9;
    const shouldSendViaPhone =
      Boolean(verifiedPhone) &&
      (matchedStaff.registeredBy === 'phone' || !verifiedEmail || enteredLooksLikePhone);
    const deliveryChannel: 'gmail' | 'phone' = shouldSendViaPhone ? 'phone' : 'gmail';
    const deliveryTarget = deliveryChannel === 'phone' ? verifiedPhone : verifiedEmail;
    if (!deliveryTarget) {
      showAlert("Tài khoản nhân viên này chưa có Gmail hoặc SĐT đã xác thực để gửi liên kết!", "error");
      return;
    }

    let simulatedDelivery: StaffPasswordResetRequest['simulatedDelivery'] | undefined;
    if (deliveryChannel === 'phone') {
      try {
        const resp = await fetch("/api/staff/send-reset-link-sms", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            phone: verifiedPhone,
            staffName,
            staffCode,
            resetUrl,
            expiresInMinutes: 30
          })
        });
        const data = await resp.json().catch(() => ({}));
        simulatedDelivery = data?.simulatedSms
          ? {
              channel: 'phone',
              target: verifiedPhone,
              message: data.simulatedSms.message,
              resetUrl,
              sentAt: nowIso
            }
          : {
              channel: 'phone',
              target: verifiedPhone,
              message: `[Shop Sinh Vien - Kênh bán hàng (Giả lập)] Yêu cầu đặt lại mật khẩu cho NV ${staffName} đã được Admin duyệt. Mở liên kết: ${resetUrl}`,
              resetUrl,
              sentAt: nowIso
            };
      } catch {
        simulatedDelivery = {
          channel: 'phone',
          target: verifiedPhone,
          message: `[Shop Sinh Vien - Kênh bán hàng (Giả lập)] Yêu cầu đặt lại mật khẩu cho NV ${staffName} đã được Admin duyệt. Mở liên kết: ${resetUrl}`,
          resetUrl,
          sentAt: nowIso
        };
      }
    } else {
      let gmailSent = false;
      let gmailError = "";
      try {
        const resp = await fetch("/api/staff/send-reset-link-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: verifiedEmail,
            staffName,
            staffCode,
            resetUrl,
            expiresInMinutes: 30
          })
        });
        const data = await resp.json().catch(() => ({}));
        if (resp.ok && data?.success) {
          gmailSent = true;
        } else {
          gmailError = data?.error || "Không thể gửi email liên kết đặt lại mật khẩu đến Gmail.";
        }
      } catch {
        gmailError = "Lỗi kết nối máy chủ khi gửi liên kết đặt lại mật khẩu đến Gmail.";
      }

      if (!gmailSent) {
        try {
          await sendPasswordResetEmail(auth, verifiedEmail, {
            url: resetUrl,
            handleCodeInApp: true
          });
          gmailSent = true;
        } catch {
          /* ignore */
        }
      }

      if (!gmailSent) {
        showAlert(gmailError || "Không thể gửi liên kết đặt lại mật khẩu đến Gmail nhân viên!", "error");
        return;
      }
    }

    await updateDoc(doc(db, "staff_password_reset_requests", req.id), sanitizeFirestoreData({
      status: 'approved',
      staffUid,
      staffCode,
      staffName,
      staffRole,
      registeredBy: matchedStaff.registeredBy || (verifiedEmail ? 'gmail' : 'phone'),
      verifiedEmail,
      verifiedPhone,
      deliveryChannel,
      deliveryTarget,
      resetToken,
      resetTokenExpiresAt: expiresAt,
      resetUrl,
      ...(simulatedDelivery ? { simulatedDelivery } : {}),
      approvedBy: user?.email || user?.name || ROOT_ADMIN_EMAIL,
      approvedAt: nowIso,
      updatedAt: nowIso
    }));

    recordStaffAction(
      "Phê duyệt khôi phục mật khẩu NV",
      `Phê duyệt yêu cầu của ${staffName} (${staffCode || deliveryTarget}) và gửi link qua ${deliveryChannel === 'phone' ? 'SĐT (Giả lập)' : 'Gmail'}`
    );
    showAlert(
      `Đã phê duyệt & gửi liên kết đặt lại mật khẩu đến ${deliveryChannel === 'phone' ? 'SĐT (giả lập)' : 'Gmail'} ${deliveryTarget}!`,
      "success"
    );
  }, [user, isShopAdmin, ROOT_ADMIN_EMAIL, normalizeSellerPhone, recordStaffAction, showAlert]);

  const handleRejectStaffPasswordReset = useCallback(async (req: StaffPasswordResetRequest, reason: string) => {
    if (!isShopAdmin(user)) {
      showAlert("Chỉ Quản trị viên mới có quyền từ chối yêu cầu!", "error");
      return;
    }
    const nowIso = new Date().toISOString();
    const cleanReason = reason.trim() || "Phát hiện dấu hiệu giả mạo hoặc không xác minh được nhân viên thuộc shop.";
    await updateDoc(doc(db, "staff_password_reset_requests", req.id), sanitizeFirestoreData({
      status: 'rejected',
      rejectionReason: cleanReason,
      rejectedBy: user?.email || user?.name || ROOT_ADMIN_EMAIL,
      rejectedAt: nowIso,
      updatedAt: nowIso
    }));
    recordStaffAction(
      "Từ chối khôi phục mật khẩu NV",
      `Từ chối yêu cầu cho "${req.identifierEntered}": ${cleanReason}`
    );
    showAlert(`Đã từ chối yêu cầu khôi phục mật khẩu cho "${req.identifierEntered}".`, "info");
  }, [user, isShopAdmin, ROOT_ADMIN_EMAIL, recordStaffAction, showAlert]);

  // Danh sách nhân viên & phân quyền
  const fetchStaffList = useCallback(async () => {
    try {
      const snap = await getDocs(collection(db, "users"));
      const list: any[] = [];
      snap.forEach(d => {
        const u = d.data();
        if (isTestUserRecord(u)) return;
        const emailLower = (u.email || "").toLowerCase().trim();
        // Nana (lequan1995.ub@gmail.com) chỉ là khách hàng thôi
        if (emailLower === "lequan1995.ub@gmail.com") return;
        const isAdm = emailLower === ROOT_ADMIN_EMAIL || u.isRootAdmin === true;
        const isStf = !isAdm && (u.role === 'employee' || u.role === 'staff' || u.role === 'Nhân viên');
        if (isAdm || isStf) {
          const isLck = !isAdm && (u.isLocked === true || (u.status || '').toLowerCase() === 'locked');
          const staffEntry = {
            id: d.id,
            ...u,
            isRoot: isAdm,
            effectiveRole: isAdm ? 'admin' : 'Nhân viên',
            isLocked: isLck,
            status: isLck ? 'locked' : (u.status || (isAdm ? 'active' : 'active'))
          };
          list.push(staffEntry);
          if (isShopAdmin(user)) {
            void syncStaffDirectoryLookups(staffEntry);
          }
        }
      });
      // Đưa Quản trị viên gốc lên đầu danh sách
      list.sort((a, b) => (b.isRoot ? 1 : 0) - (a.isRoot ? 1 : 0));
      setStaffList(list);
    } catch (err) {
      console.warn("Lỗi tải danh sách nhân viên:", err);
    }
  }, [ROOT_ADMIN_EMAIL, isShopAdmin, user, syncStaffDirectoryLookups]);

  useEffect(() => {
    if (isAdminView && (isShopAdmin(user) || adminTab === 'staff' || adminTab === 'staff_management' || adminTab === 'staff_permissions' || adminTab === 'stats' || adminTab === 'settings' || adminTab === 'settings_info' || adminTab === 'settings_appearance')) {
      fetchStaffList();
    }
  }, [isAdminView, adminTab, user, isShopAdmin, fetchStaffList]);

  // Đồng bộ realtime danh sách tài khoản khách hàng & tài khoản đã xóa từ Firestore cho Quản lý Khách hàng / Xu / Hạng / Gian lận
  useEffect(() => {
    if (!isAdminView || !user || !isShopManager(user)) {
      return;
    }
    const unsubscribeCustomers = onSnapshot(
      collection(db, "users"),
      (snapshot) => {
        const list = snapshot.docs
          .map((d) => ({ id: d.id, uid: (d.data() as any)?.uid || d.id, ...(d.data() as any) }))
          .filter((u: any) => !isTestUserRecord(u));
        setCustomerUsers(list);
        setCustomerUsersLoaded(true);
      },
      () => {
        getDocs(collection(db, "users"))
          .then((snap) => {
            const list = snap.docs
              .map((d) => ({ id: d.id, uid: (d.data() as any)?.uid || d.id, ...(d.data() as any) }))
              .filter((u: any) => !isTestUserRecord(u));
            setCustomerUsers(list);
            setCustomerUsersLoaded(true);
          })
          .catch(() => {});
      }
    );
    const unsubscribeRevoked = onSnapshot(
      doc(db, "settings", "revoked_customer_accounts"),
      (snap) => {
        if (snap.exists() && Array.isArray(snap.data()?.items)) {
          setRevokedCustomerAccounts(snap.data()!.items);
        } else {
          setRevokedCustomerAccounts([]);
        }
      },
      () => {}
    );
    return () => {
      unsubscribeCustomers();
      unsubscribeRevoked();
    };
  }, [isAdminView, adminTab, user, isShopManager]);

  const handleSaveCoinSettings = async (nextSettings: CoinSettings) => {
    if (!hasModuleAction('customer_mgmt_coins', 'edit')) {
      showAlert("Bạn không có quyền cập nhật thiết lập điểm tích xu!", "error");
      return;
    }
    const normalized = normalizeCoinSettings(nextSettings);
    setCoinSettings(normalized);
    safeSetItem('shop_coin_settings', JSON.stringify(normalized));
    try {
      await setDoc(
        doc(db, "settings", "coin_settings"),
        sanitizeFirestoreData({ ...normalized, updatedAt: new Date().toISOString() }),
        { merge: true }
      );
      recordStaffAction(
        "Cập nhật thiết lập tích xu",
        `${normalized.rateMoneyPerCoin.toLocaleString('vi-VN')}đ = 1 Xu, tối thiểu ${normalized.minCoinsPerOrder} Xu, tối đa ${normalized.maxPercentOrderValue}%`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, "settings/coin_settings");
    }
  };

  const handleSyncAllCustomerCoins = async (targets: Array<{ uid: string; coins: number; name: string }>) => {
    if (!hasModuleAction('customer_mgmt_coins', 'edit')) {
      showAlert("Bạn không có quyền đồng bộ số dư xu của khách hàng!", "error");
      return;
    }
    if (!targets || targets.length === 0) return;
    const nowIso = new Date().toISOString();
    try {
      for (const target of targets) {
        const cleanUid = String(target.uid || '').trim();
        if (!cleanUid || cleanUid === 'guest') continue;
        const cleanCoins = Math.max(0, Math.round(Number(target.coins) || 0));
        await updateDoc(doc(db, "users", cleanUid), {
          coins: cleanCoins,
          updatedAt: nowIso
        });
        if (user?.uid === cleanUid) {
          setUser((prev: any) => (prev ? { ...prev, coins: cleanCoins } : prev));
        }
      }
      recordStaffAction(
        "Đồng bộ xu theo thiết lập",
        `Đã đồng bộ số dư xu cho ${targets.length} tài khoản khách hàng theo mức quy đổi hiện tại`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, "users");
    }
  };

  const handleSaveGreetingConfig = async (nextConfig: GreetingCardsConfig) => {
    if (!hasModuleAction('customer_service_cards', 'create') && !hasModuleAction('customer_service_cards', 'edit')) {
      showAlert("Bạn không có quyền lưu cấu hình thiệp mừng online!", "error");
      return;
    }
    const normalized = normalizeGreetingCardsConfig(nextConfig);
    setGreetingConfig(normalized);
    safeSetItem('shop_greeting_cards_config', JSON.stringify(normalized));
    try {
      await setDoc(
        doc(db, "settings", "greeting_cards_config"),
        sanitizeFirestoreData({ ...normalized, updatedAt: new Date().toISOString() }),
        { merge: true }
      );
      recordStaffAction("Cập nhật thiệp mừng online", "Cập nhật và kích hoạt cấu hình gửi thiệp mừng tự động");
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, "settings/greeting_cards_config");
    }
  };

  const handleSaveTierThresholds = async (nextThresholds: TierThresholds) => {
    if (!hasModuleAction('customer_mgmt_tiers', 'edit')) {
      showAlert("Bạn không có quyền cập nhật ngưỡng hạng thành viên!", "error");
      return;
    }
    const normalized: TierThresholds = {
      silverMin: Number(nextThresholds?.silverMin) || DEFAULT_TIER_THRESHOLDS.silverMin,
      goldMin: Number(nextThresholds?.goldMin) || DEFAULT_TIER_THRESHOLDS.goldMin,
      diamondMin: Number(nextThresholds?.diamondMin) || DEFAULT_TIER_THRESHOLDS.diamondMin
    };
    setTierThresholds(normalized);
    safeSetItem('shop_tier_thresholds', JSON.stringify(normalized));
    try {
      await setDoc(
        doc(db, "settings", "tier_thresholds"),
        sanitizeFirestoreData({ ...normalized, updatedAt: new Date().toISOString() }),
        { merge: true }
      );
      recordStaffAction(
        "Cập nhật ngưỡng hạng thành viên",
        `Bạc: ${normalized.silverMin.toLocaleString('vi-VN')}đ, Vàng: ${normalized.goldMin.toLocaleString('vi-VN')}đ, Kim Cương: ${normalized.diamondMin.toLocaleString('vi-VN')}đ`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, "settings/tier_thresholds");
    }
  };

  const handleAdjustCustomerCoins = async (
    customerUid: string,
    newCoins: number,
    reason: string,
    customerName: string
  ) => {
    if (!hasModuleAction('customer_mgmt_coins', 'edit')) {
      showAlert("Bạn không có quyền điều chỉnh số dư xu của khách hàng!", "error");
      return;
    }
    const cleanUid = String(customerUid || '').trim();
    if (!cleanUid || cleanUid === 'guest') {
      showAlert("Không thể điều chỉnh xu cho khách vãng lai chưa có tài khoản!", "error");
      return;
    }
    const cleanCoins = Math.max(0, Math.round(Number(newCoins) || 0));
    try {
      await updateDoc(doc(db, "users", cleanUid), {
        coins: cleanCoins,
        updatedAt: new Date().toISOString()
      });
      if (user?.uid === cleanUid) {
        setUser((prev: any) => (prev ? { ...prev, coins: cleanCoins } : prev));
      }
      recordStaffAction(
        "Điều chỉnh xu khách hàng",
        `Cập nhật số dư xu cho "${customerName}" thành ${cleanCoins.toLocaleString('vi-VN')} xu (${reason || 'Admin điều chỉnh'})`,
        cleanUid
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${cleanUid}`);
    }
  };

  const handleDeleteCustomerAccount = async (customerTarget: any) => {
    if (!hasModuleAction('customer_mgmt_accounts', 'delete')) {
      showAlert("Bạn không có quyền xóa tài khoản khách hàng!", "error");
      return;
    }
    const targetUid = String(customerTarget?.uid || customerTarget?.id || '').trim();
    if (!targetUid || targetUid === 'guest') {
      showAlert("Không thể xóa tài khoản khách vãng lai!", "error");
      return;
    }

    const emailLower = String(customerTarget?.email || '').toLowerCase().trim();
    const customEmailLower = String(customerTarget?.customEmail || '').toLowerCase().trim();
    const isSyntheticCustEmail =
      emailLower.endsWith('@phone.hanachibi.vn') ||
      emailLower.endsWith('@phone.shopsinhvien.vn') ||
      emailLower.endsWith('@staff.shopsinhvien.vn');
    const cleanEmail = isSyntheticCustEmail ? '' : emailLower;

    let cleanPhone = String(customerTarget?.phone || '').replace(/\D/g, '');
    if (cleanPhone.startsWith('84') && cleanPhone.length >= 11) {
      cleanPhone = '0' + cleanPhone.slice(2);
    }

    const nowIso = new Date().toISOString();
    try {
      const targetSnap = await getDoc(doc(db, "users", targetUid)).catch(() => null);
      const targetDocData = targetSnap?.exists() ? targetSnap.data() : customerTarget;
      const isSharedSellerDoc =
        cleanEmail === ROOT_ADMIN_EMAIL ||
        isPrivilegedUserRecord(targetDocData) ||
        isPrivilegedUserRecord(customerTarget) ||
        targetUid === user?.uid;

      if (isSharedSellerDoc) {
        // Chỉ xóa hồ sơ khách hàng bên trang khách, giữ nguyên tài khoản quản trị/nhân viên ở Kênh Người Bán
        await updateDoc(doc(db, "users", targetUid), {
          hasCustomerProfile: false,
          customerDeletedAt: nowIso,
          customerCode: deleteField(),
          customerLastLoginAt: deleteField(),
          customerLastActiveAt: deleteField(),
          customerLastLoginMethod: deleteField(),
          customerLoginCount: 0,
          lastLoginAt: deleteField(),
          lastActiveAt: deleteField(),
          lastLoginMethod: deleteField(),
          loginCount: 0,
          coins: 0,
          addresses: [],
          cart: [],
          birthday: '',
          birthdayLastChangedAt: deleteField(),
          birthdayNextChangeAt: deleteField(),
          seenGreetingKeys: [],
          updatedAt: nowIso,
        });

        try {
          const custRaw = safeGetItem(CUSTOMER_SESSION_KEY);
          if (custRaw) {
            const parsedCust = JSON.parse(custRaw);
            if (parsedCust && String(parsedCust.uid || '') === targetUid) {
              safeRemoveItem(CUSTOMER_SESSION_KEY);
            }
          }
        } catch {
          /* ignore */
        }
      } else {
        // 1. Xóa document tài khoản khách hàng chính trong Firestore users
        await deleteDoc(doc(db, "users", targetUid));
      }

      // 2. Dọn các bản ghi users khách hàng trùng lặp nếu có (không đụng tài khoản nhân viên / admin)
      if (cleanPhone) {
        const qDupPhone = await getDocs(query(collection(db, "users"), where("phone", "==", cleanPhone))).catch(() => null);
        if (qDupPhone) {
          for (const d of qDupPhone.docs) {
            const dData = d.data();
            if (!isPrivilegedUserRecord(dData) && (dData?.email || '').toLowerCase() !== ROOT_ADMIN_EMAIL) {
              await deleteDoc(doc(db, "users", d.id)).catch(() => {});
            }
          }
        }
      }
      if (cleanEmail) {
        const qDupEmail = await getDocs(query(collection(db, "users"), where("email", "==", cleanEmail))).catch(() => null);
        if (qDupEmail) {
          for (const d of qDupEmail.docs) {
            const dData = d.data();
            if (!isPrivilegedUserRecord(dData) && (dData?.email || '').toLowerCase() !== ROOT_ADMIN_EMAIL) {
              await deleteDoc(doc(db, "users", d.id)).catch(() => {});
            }
          }
        }
      }

      // 3. Xóa bảng tra cứu đăng nhập & đặt lại mật khẩu khách hàng (không đụng staff_phone_lookup)
      if (cleanPhone && !isSharedSellerDoc) {
        await deleteDoc(doc(db, "phone_lookup", cleanPhone)).catch(() => {});
        if (cleanPhone.startsWith('0')) {
          await deleteDoc(doc(db, "phone_lookup", '84' + cleanPhone.slice(1))).catch(() => {});
        }
        await deleteDoc(doc(db, "password_resets", cleanPhone)).catch(() => {});
      }

      const emailsToClean = Array.from(new Set([cleanEmail, customEmailLower].filter(Boolean)));
      for (const em of emailsToClean) {
        const emailKey = em.replace(/[^a-zA-Z0-9]/g, '_');
        if (!isSharedSellerDoc) {
          await deleteDoc(doc(db, "password_resets", emailKey)).catch(() => {});
        }
        try {
          const emailLookupRef = doc(db, "email_lookup", emailKey);
          const emailLookupSnap = await getDoc(emailLookupRef);
          if (emailLookupSnap.exists()) {
            const lData = emailLookupSnap.data();
            if (!lData?.uid || String(lData.uid) === targetUid) {
              await deleteDoc(emailLookupRef).catch(() => {});
            }
          }
        } catch {
          /* non-blocking */
        }
      }

      // 4. Lưu vào danh sách thu hồi khách hàng để chặn đăng nhập lại ở trang khách cho tới khi đăng ký mới
      try {
        const revokedRef = doc(db, "settings", "revoked_customer_accounts");
        const revokedSnap = await getDoc(revokedRef);
        const prevItems: any[] =
          revokedSnap.exists() && Array.isArray(revokedSnap.data()?.items)
            ? revokedSnap.data()!.items
            : [];
        const entry = {
          uid: targetUid,
          email: cleanEmail,
          customEmail: customEmailLower,
          phone: cleanPhone,
          name: customerTarget?.name || 'Khách hàng',
          deletedAt: nowIso,
          customerOnly: isSharedSellerDoc,
          deletedBy: user?.email || user?.name || 'Admin'
        };
        const filteredPrev = prevItems.filter((item: any) => {
          if (!item) return false;
          if (String(item.uid || '') === targetUid) return false;
          if (cleanPhone && String(item.phone || '') === cleanPhone) return false;
          if (cleanEmail && String(item.email || '').toLowerCase() === cleanEmail) return false;
          return true;
        });
        const nextRevokedItems = [...filteredPrev, entry];
        await setDoc(
          revokedRef,
          {
            items: nextRevokedItems,
            updatedAt: nowIso
          },
          { merge: true }
        );
        setRevokedCustomerAccounts(nextRevokedItems);
      } catch {
        /* non-blocking */
      }

      // 4.5. Xóa đơn hàng / giao dịch chờ thanh toán / yêu cầu hoàn trả gắn với tài khoản khách hàng bị xóa (tránh sót đơn ảo)
      try {
        const nowMs = toSafeMs(nowIso);
        const shouldRemoveSharedRecord = (data: any) =>
          !isSharedSellerDoc || !nowMs || toSafeMs(data?.createdAt) <= nowMs;

        const [userOrdersSnap, userPendingSnap, userReturnSnap] = await Promise.all([
          getDocs(query(collection(db, "orders"), where("userId", "==", targetUid))).catch(() => null),
          getDocs(query(collection(db, "pending_payments"), where("userId", "==", targetUid))).catch(() => null),
          getDocs(query(collection(db, "return_requests"), where("userId", "==", targetUid))).catch(() => null),
        ]);

        const deletedOrderIds = new Set<string>();
        if (userOrdersSnap) {
          for (const d of userOrdersSnap.docs) {
            if (shouldRemoveSharedRecord(d.data())) {
              deletedOrderIds.add(d.id);
              await deleteDoc(doc(db, "orders", d.id)).catch(() => {});
            }
          }
        }
        if (userPendingSnap) {
          for (const d of userPendingSnap.docs) {
            if (shouldRemoveSharedRecord(d.data())) {
              await deleteDoc(doc(db, "pending_payments", d.id)).catch(() => {});
            }
          }
        }
        const deletedReturnIds = new Set<string>();
        if (userReturnSnap) {
          for (const d of userReturnSnap.docs) {
            if (shouldRemoveSharedRecord(d.data())) {
              deletedReturnIds.add(d.id);
              await deleteDoc(doc(db, "return_requests", d.id)).catch(() => {});
            }
          }
        }
        if (deletedOrderIds.size > 0) {
          setOrders((prev) => prev.filter((o: any) => !deletedOrderIds.has(String(o.id))));
        }
        if (deletedReturnIds.size > 0) {
          setReturnRequests((prev) => prev.filter((r: any) => !deletedReturnIds.has(String(r.id))));
        }
      } catch {
        /* non-blocking */
      }

      setCustomerUsers((prev) =>
        isSharedSellerDoc
          ? prev.map((u: any) =>
              String(u.uid || u.id) === targetUid
                ? { ...u, hasCustomerProfile: false, customerDeletedAt: nowIso }
                : u
            )
          : prev.filter((u: any) => String(u.uid || u.id) !== targetUid)
      );
      recordStaffAction(
        "Xóa tài khoản khách hàng",
        `Xóa tài khoản khách hàng "${customerTarget?.name || 'Khách hàng'}" (${cleanPhone || cleanEmail || targetUid})`,
        targetUid
      );
      showAlert(`Đã xóa tài khoản khách hàng "${customerTarget?.name || 'Khách hàng'}"!`, "success");
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${targetUid}`);
    }
  };

  // Thêm nhân sự mới & Gửi mã OTP kích hoạt (5 phút)
  const handleAssignStaffRole = async (e: FormEvent) => {
    e.preventDefault();
    const targetEmail = newStaffEmail.trim().toLowerCase();
    const targetPassword = newStaffPassword.trim();
    const targetName = newStaffName.trim();

    if (!targetEmail || !targetEmail.includes("@")) {
      showAlert("Vui lòng nhập địa chỉ Gmail nhân viên hợp lệ!", "error");
      return;
    }
    if (!targetName) {
      showAlert("Vui lòng nhập Họ tên nhân viên!", "error");
      return;
    }
    if (!targetPassword || targetPassword.length < 6) {
      showAlert("Mật khẩu khởi tạo phải có ít nhất 6 ký tự!", "error");
      return;
    }
    if (!isShopAdmin(user)) {
      showAlert("Chỉ Quản trị viên (Chủ shop) mới có quyền thêm và kích hoạt nhân sự!", "error");
      return;
    }

    setIsUpdatingStaffRole(true);
    try {
      // 1. Tạo mã OTP 6 chữ số ngẫu nhiên & thời hạn 5 phút (300 giây)
      const otp = Math.floor(100000 + Math.random() * 900000).toString();
      const expiresAt = Date.now() + 5 * 60 * 1000;

      // 2. Tạo tài khoản trong Firebase Auth thông qua secondary app instance (không làm đăng xuất Admin hiện tại)
      let staffUid = "";
      try {
        const tempApp = initializeSecondaryApp(firebaseConfig, `staff_create_${Date.now()}`);
        const tempAuth = getSecondaryAuth(tempApp);
        const userCred = await createUserWithEmailAndPassword(tempAuth, targetEmail, targetPassword);
        staffUid = userCred.user.uid;
        await updateProfile(userCred.user, { displayName: targetName });
        await signOut(tempAuth);
      } catch (authErr: any) {
        if (authErr.code === "auth/email-already-in-use") {
          const snap = await getDocs(query(collection(db, "users"), where("email", "==", targetEmail)));
          if (!snap.empty) {
            staffUid = snap.docs[0].id;
          }
        } else {
          console.warn("Lưu ý tạo Auth phụ:", authErr.message);
        }
      }

      // 3. Tạo/Cập nhật document Firestore users với trạng thái 'pending' (Chờ xác thực) - Luôn là vai trò 'Nhân viên'
      const staffDocRef = staffUid ? doc(db, "users", staffUid) : doc(collection(db, "users"));
      const assignedPermissions = newStaffPermissions;

      await setDoc(staffDocRef, {
        email: targetEmail,
        name: targetName,
        role: 'Nhân viên',
        status: 'pending', // Chờ xác thực
        isPendingVerification: true,
        permissions: assignedPermissions,
        otpCode: otp,
        otpExpiresAt: expiresAt,
        createdAt: new Date().toISOString(),
        createdBy: user?.email || auth.currentUser?.email || "Admin",
        updatedAt: new Date().toISOString()
      }, { merge: true });

      // 4. Gửi mã OTP trực tiếp về Gmail qua API backend (không giả lập)
      let staffOtpSent = false;
      let staffOtpSendError = "";
      try {
        const otpResp = await fetch("/api/staff/send-otp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: targetEmail,
            name: targetName,
            otpCode: otp,
            role: 'Nhân viên'
          })
        });
        const otpData = await otpResp.json().catch(() => ({}));
        if (otpResp.ok && otpData?.success) {
          staffOtpSent = true;
        } else {
          staffOtpSendError = otpData?.error || "Không thể gửi mã OTP trực tiếp đến Gmail nhân viên.";
        }
      } catch (sendErr) {
        console.warn("Lỗi gửi email OTP backend:", sendErr);
        staffOtpSendError = "Lỗi kết nối máy chủ khi gửi mã OTP về Gmail.";
      }

      // 5. Hiển thị Popup Modal trên màn hình của Admin để nhập mã OTP
      setOtpModalData({
        isOpen: true,
        staffId: staffDocRef.id,
        email: targetEmail,
        name: targetName,
        role: 'Nhân viên',
        initialPassword: targetPassword,
        otpCode: otp,
        otpExpiresAt: expiresAt,
        permissions: assignedPermissions
      });
      setOtpInput("");
      setOtpError(staffOtpSent ? "" : staffOtpSendError);
      setOtpCountdown(300); // 5 phút

      // Reset form
      setNewStaffEmail("");
      setNewStaffPassword("");
      setNewStaffName("");
      setNewStaffPermissions(DEFAULT_STAFF_PERMISSION_IDS);

      await fetchStaffList();
      if (staffOtpSent) {
        showAlert(`✨ Đã tạo tài khoản ở trạng thái 'Chờ xác thực' và gửi mã OTP (6 số, 5 phút) trực tiếp đến Gmail: ${targetEmail}!`, "success");
      } else {
        showAlert(staffOtpSendError || "Tạo tài khoản chờ xác thực thành công nhưng chưa gửi được Gmail OTP!", "warning");
      }
    } catch (err: any) {
      console.error("Lỗi khi thêm nhân sự:", err);
      showAlert(err.message || "Lỗi khi tạo tài khoản nhân viên!", "error");
    } finally {
      setIsUpdatingStaffRole(false);
    }
  };

  // Xác thực mã OTP trong Popup Admin
  const handleVerifyOtp = async () => {
    if (!otpModalData) return;
    const cleanInput = otpInput.trim();
    if (!cleanInput || cleanInput.length < 6) {
      setOtpError("Vui lòng nhập đủ 6 chữ số mã OTP!");
      return;
    }
    if (otpCountdown <= 0 || Date.now() > otpModalData.otpExpiresAt) {
      setOtpError("Mã OTP đã hết hiệu lực (quá 5 phút). Vui lòng bấm 'Gửi lại mã OTP'!");
      return;
    }
    if (cleanInput !== otpModalData.otpCode) {
      setOtpError("Mã OTP không chính xác. Vui lòng kiểm tra lại mã đã nhận trong Gmail của nhân viên!");
      return;
    }

    setIsVerifyingOtp(true);
    setOtpError("");
    try {
      await safeUpdateDoc(doc(db, "users", otpModalData.staffId), {
        status: 'active',
        isPendingVerification: false,
        verifiedAt: new Date().toISOString(),
        otpCode: null,
        otpExpiresAt: null
      });

      const staffName = otpModalData.name;
      const staffEmail = otpModalData.email;
      setOtpModalData(null);
      setOtpInput("");
      await fetchStaffList();
      showAlert(`🎉 Kích hoạt tài khoản thành công cho nhân viên ${staffName}! Nhân viên có thể dùng Gmail (${staffEmail}) và Mật khẩu vừa được cấp để đăng nhập vào Kênh Quản Trị.`, "success");
    } catch (err: any) {
      console.error("Lỗi xác thực OTP:", err);
      setOtpError(err.message || "Lỗi khi kích hoạt tài khoản!");
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  // Gửi lại mã OTP trong Popup Admin
  const handleResendOtp = async () => {
    if (!otpModalData) return;
    setIsResendingOtp(true);
    setOtpError("");
    try {
      const newOtp = Math.floor(100000 + Math.random() * 900000).toString();
      const newExpiresAt = Date.now() + 5 * 60 * 1000;

      await safeUpdateDoc(doc(db, "users", otpModalData.staffId), {
        otpCode: newOtp,
        otpExpiresAt: newExpiresAt,
        status: 'pending',
        isPendingVerification: true
      });

      const resendResp = await fetch("/api/staff/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: otpModalData.email,
          name: otpModalData.name,
          otpCode: newOtp,
          role: otpModalData.role
        })
      });
      const resendData = await resendResp.json().catch(() => ({}));
      if (!resendResp.ok || !resendData?.success) {
        throw new Error(resendData?.error || "Không thể gửi mã OTP trực tiếp đến Gmail nhân viên.");
      }

      setOtpModalData(prev => prev ? {
        ...prev,
        otpCode: newOtp,
        otpExpiresAt: newExpiresAt
      } : null);
      setOtpCountdown(300);
      setOtpInput("");
    } catch (err: any) {
      setOtpError("Không thể gửi lại mã OTP: " + (err.message || "Vui lòng thử lại"));
    } finally {
      setIsResendingOtp(false);
    }
  };

  // Mở Popup OTP cho nhân viên đang ở trạng thái 'Chờ xác thực'
  const handleOpenPendingStaffOtp = (staff: any) => {
    const expiresAt = staff.otpExpiresAt && staff.otpExpiresAt > Date.now() ? staff.otpExpiresAt : (Date.now() + 5 * 60 * 1000);
    const code = staff.otpCode || Math.floor(100000 + Math.random() * 900000).toString();
    const remainingSeconds = Math.max(1, Math.round((expiresAt - Date.now()) / 1000));

    setOtpModalData({
      isOpen: true,
      staffId: staff.id,
      email: staff.email,
      name: staff.name || staff.email.split('@')[0],
      role: staff.role || 'Nhân viên',
      otpCode: code,
      otpExpiresAt: expiresAt,
      permissions: staff.permissions || DEFAULT_STAFF_PERMISSION_IDS
    });
    setOtpInput("");
    setOtpError("");
    setOtpCountdown(remainingSeconds);
  };

  // Mở Confirm Modal khi thu hồi quyền nhân viên (bảo vệ Quản trị viên gốc)
  const handlePromptRevokeStaff = (staff: any) => {
    if (isRootAdmin(staff)) {
      showAlert("Tài khoản Quản trị viên gốc được bảo vệ và không thể bị thu hồi quyền!", "error");
      return;
    }
    setConfirmModalData({
      isOpen: true,
      type: 'revoke_access',
      staff,
      title: "Xác nhận thu hồi quyền nhân viên",
      message: `Bạn có chắc chắn muốn thu hồi toàn bộ quyền của nhân viên ${staff.name || staff.email}? Sau khi thu hồi, tài khoản này sẽ chuyển về Khách hàng thông thường và không thể đăng nhập vào Kênh Bán Hàng nữa.`,
      confirmButtonText: "Xác nhận thu hồi"
    });
  };

  // Mở Modal chỉnh sửa quyền cho nhân viên
  const handleOpenEditPermissions = (staff: any) => {
    if (isRootAdmin(staff)) {
      showAlert("Quản trị viên gốc luôn có toàn bộ quyền hệ thống!", "info");
      return;
    }
    setEditingStaff(staff);
    setEditingPermissions(Array.isArray(staff.permissions) && staff.permissions.length > 0 ? staff.permissions : DEFAULT_STAFF_PERMISSION_IDS);
  };

  // Kích hoạt Confirm Modal trước khi lưu quyền đã sửa
  const handleSaveEditedPermissions = () => {
    if (!editingStaff) return;
    setConfirmModalData({
      isOpen: true,
      type: 'update_permissions',
      staff: editingStaff,
      newPermissions: editingPermissions,
      title: "Xác nhận thay đổi quyền hạn nhân sự",
      message: `Bạn có chắc chắn muốn lưu cấu hình ${editingPermissions.length} quyền hạn đã chọn cho nhân viên ${editingStaff.name || editingStaff.email}?`,
      confirmButtonText: "Lưu thay đổi quyền"
    });
  };

  // Thực thi hành động từ Confirm Modal
  const handleConfirmAction = async () => {
    if (!confirmModalData || !confirmModalData.staff) return;
    const staff = confirmModalData.staff;
    const type = confirmModalData.type;

    try {
      if (type === 'revoke_access') {
        if (isRootAdmin(staff)) {
          showAlert("Không thể thu hồi quyền của Quản trị viên gốc!", "error");
          setConfirmModalData(null);
          return;
        }
        await safeUpdateDoc(doc(db, "users", staff.id), {
          role: 'user',
          status: 'revoked',
          isPendingVerification: false,
          permissions: [],
          updatedAt: new Date().toISOString()
        });
        showAlert(`Đã thu hồi quyền quản trị của ${staff.name || staff.email}!`, "success");
      } else if (type === 'update_permissions' && confirmModalData.newPermissions) {
        await safeUpdateDoc(doc(db, "users", staff.id), {
          permissions: confirmModalData.newPermissions,
          updatedAt: new Date().toISOString()
        });
        showAlert(`Đã cập nhật ${confirmModalData.newPermissions.length} quyền hạn cho ${staff.name || staff.email}! ✨`, "success");
        setEditingStaff(null);
      }
      setConfirmModalData(null);
      await fetchStaffList();
    } catch (err: any) {
      console.error("Lỗi thực hiện hành động xác nhận:", err);
      showAlert(err.message || "Lỗi cập nhật!", "error");
    }
  };

  const handleUpdateOrderStatus = async (orderId: number | string, updateData: any) => {
    const canUpdateForCurrentContext = isAdminView
      ? adminTab === 'mass_ship'
        ? hasModuleAction('mass_ship', 'edit') || hasModuleAction('mass_ship', 'delete')
        : (adminTab === 'shipping' || adminTab === 'shipping_manage')
        ? hasModuleAction('shipping_manage', 'edit')
        : adminTab === 'orders'
        ? (adminReturnTab === 'returns' ? hasModuleAction('orders_returns', 'edit') : (hasModuleAction('orders_all', 'edit') || hasModuleAction('orders_all', 'delete')))
        : (
            hasModuleAction('orders_all', 'edit') ||
            hasModuleAction('mass_ship', 'edit') ||
            hasModuleAction('orders_returns', 'edit') ||
            hasModuleAction('shipping_manage', 'edit')
          )
      : (
          hasModuleAction('orders_all', 'edit') ||
          hasModuleAction('mass_ship', 'edit') ||
          hasModuleAction('orders_returns', 'edit') ||
          hasModuleAction('shipping_manage', 'edit')
        );
    if (!canUpdateForCurrentContext) {
      showAlert("Bạn không có quyền cập nhật trạng thái đơn hàng hoặc vận chuyển!", "error");
      return;
    }
    try {
      const orderRef = doc(db, "orders", String(orderId));
      const existingOrderSnap = await getDoc(orderRef).catch(() => null);
      const localOrder: any = orders.find(o => String(o.id) === String(orderId)) || null;
      const existingOrderData: any =
        existingOrderSnap && existingOrderSnap.exists()
          ? existingOrderSnap.data()
          : localOrder;

      const nextStatusLower = String(updateData?.status || '').toLowerCase().trim();
      const isFailedDelivery =
        nextStatusLower === 'giao không thành công' ||
        nextStatusLower === 'giao hàng không thành công' ||
        nextStatusLower === 'giao thất bại' ||
        nextStatusLower === 'boom hàng' ||
        Boolean(updateData?.isBoomed);
      const isDeliveredStatus =
        !isFailedDelivery && (
          nextStatusLower === 'đã giao' ||
          nextStatusLower === 'đã giao đơn hàng'
        );
      const isCancelledStatus = nextStatusLower === 'đã hủy';

      const coinsUsedOnOrder = Number(existingOrderData?.coinsUsed ?? localOrder?.coinsUsed) || 0;
      const alreadyRefundedCoins = Boolean(existingOrderData?.coinsRefunded ?? localOrder?.coinsRefunded);
      const alreadyAwardedCoins = Boolean(existingOrderData?.earnedCoinsAwarded ?? localOrder?.earnedCoinsAwarded);
      const previouslyAwardedAmount = Math.max(
        0,
        Number(existingOrderData?.earnedCoinsAwardedAmount ?? localOrder?.earnedCoinsAwardedAmount) || 0
      );
      const targetCustomerUid =
        (existingOrderData?.userId || localOrder?.userId) && (existingOrderData?.userId || localOrder?.userId) !== 'guest'
          ? String(existingOrderData?.userId || localOrder?.userId)
          : '';

      let refundedCoinsAmount = 0;
      let awardedCoinsAmount = 0;
      let revokedAwardedCoins = false;
      const nowIso = new Date().toISOString();

      if ((isFailedDelivery || isCancelledStatus) && targetCustomerUid) {
        const shouldRefundUsed = !alreadyRefundedCoins && coinsUsedOnOrder > 0;
        const shouldRevokeAward = isFailedDelivery && alreadyAwardedCoins && previouslyAwardedAmount > 0;
        if (shouldRefundUsed || shouldRevokeAward) {
          try {
            const custRef = doc(db, "users", targetCustomerUid);
            const custSnap = await getDoc(custRef);
            if (custSnap.exists()) {
              let updatedCoins = Math.max(0, Number(custSnap.data()?.coins) || 0);
              if (shouldRevokeAward) {
                updatedCoins = Math.max(0, updatedCoins - previouslyAwardedAmount);
                revokedAwardedCoins = true;
              }
              if (shouldRefundUsed) {
                updatedCoins += coinsUsedOnOrder;
                refundedCoinsAmount = coinsUsedOnOrder;
              }
              await updateDoc(custRef, {
                coins: updatedCoins,
                updatedAt: nowIso
              });
              if (user?.uid === targetCustomerUid) {
                setUser((prev: any) => (prev ? { ...prev, coins: updatedCoins } : prev));
              }
            }
          } catch (refundErr) {
            console.warn("Coin refund/revoke on failed delivery/cancel warning:", refundErr);
          }
        }
      }

      if (isDeliveredStatus && !alreadyAwardedCoins && targetCustomerUid) {
        const coinsToAward = calculateEarnedCoins(Number(existingOrderData?.total ?? localOrder?.total) || 0, coinSettings);
        if (coinsToAward > 0) {
          try {
            const custRef = doc(db, "users", targetCustomerUid);
            const custSnap = await getDoc(custRef);
            if (custSnap.exists()) {
              const currentCoins = Math.max(0, Number(custSnap.data()?.coins) || 0);
              const updatedCoins = currentCoins + coinsToAward;
              await updateDoc(custRef, {
                coins: updatedCoins,
                updatedAt: nowIso
              });
              awardedCoinsAmount = coinsToAward;
              if (user?.uid === targetCustomerUid) {
                setUser((prev: any) => (prev ? { ...prev, coins: updatedCoins } : prev));
              }
            }
          } catch (awardErr) {
            console.warn("Coin award on delivery warning:", awardErr);
          }
        }
      }

      const actor = getCurrentStaffActor();
      const actionLabel = updateData?.status
        ? `Cập nhật trạng thái đơn: ${updateData.status}`
        : updateData?.paymentStatus === 'paid'
        ? 'Xác nhận thanh toán đơn hàng'
        : 'Cập nhật đơn hàng';
      const refundFields = refundedCoinsAmount > 0
        ? {
            coinsRefunded: true,
            coinsRefundedAmount: refundedCoinsAmount,
            coinsRefundedAt: nowIso
          }
        : {};
      const awardFields = isFailedDelivery
        ? (revokedAwardedCoins || alreadyAwardedCoins
            ? {
                earnedCoinsAwarded: false,
                earnedCoinsAwardedAmount: 0
              }
            : {})
        : (isDeliveredStatus && !alreadyAwardedCoins
            ? {
                earnedCoinsAwarded: true,
                earnedCoinsAwardedAmount: awardedCoinsAmount,
                earnedCoinsAwardedAt: nowIso
              }
            : {});
      const enrichedUpdate = sanitizeFirestoreData({
        ...updateData,
        ...refundFields,
        ...awardFields,
        handledByUid: actor.actorUid,
        handledByName: actor.actorName,
        handledByEmail: actor.actorEmail,
        handledByRole: actor.actorRole,
        lastAction: actionLabel,
        staffActionHistory: arrayUnion({
          ...actor,
          action: actionLabel,
          timestamp: nowIso
        })
      });
      await updateDoc(orderRef, enrichedUpdate);
      recordStaffAction(
        actionLabel,
        refundedCoinsAmount > 0
          ? `Đơn #${orderId} (Hoàn ${refundedCoinsAmount} Xu)`
          : awardedCoinsAmount > 0
          ? `Đơn #${orderId} (Cộng +${awardedCoinsAmount} Xu)`
          : `Đơn #${orderId}`,
        orderId
      );
      setOrderDetail((prev: any) =>
        prev && String(prev.id) === String(orderId)
          ? {
              ...prev,
              ...updateData,
              ...refundFields,
              ...awardFields,
              handledByUid: actor.actorUid,
              handledByName: actor.actorName,
              handledByEmail: actor.actorEmail,
              handledByRole: actor.actorRole,
              lastAction: actionLabel
            }
          : prev
      );
      showAlert(
        refundedCoinsAmount > 0
          ? `Đã cập nhật đơn và hoàn lại ${refundedCoinsAmount.toLocaleString('vi-VN')} Xu về tài khoản khách hàng! 🪙✨`
          : awardedCoinsAmount > 0
          ? `Đã giao đơn hàng thành công và cộng +${awardedCoinsAmount.toLocaleString('vi-VN')} Xu cho khách hàng! 🪙✨`
          : "Đã cập nhật đơn hàng thành công! ✨",
        "success"
      );
      setActiveStatusMenu(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
    }
  };


  // Helper to remove any undefined fields recursively to prevent Firestore errors
  const sanitizeForFirestore = (obj: any): any => {
    if (obj === undefined) return null;
    if (obj === null || typeof obj !== 'object') return obj;
    if (Array.isArray(obj)) {
      return obj
        .filter(item => item !== undefined)
        .map(item => sanitizeForFirestore(item));
    }
    const cleaned: Record<string, any> = {};
    for (const [key, value] of Object.entries(obj)) {
      if (value !== undefined) {
        cleaned[key] = sanitizeForFirestore(value);
      }
    }
    return cleaned;
  };

  const handleSaveShopeeProduct = async (productData: Product) => {
    const requiredAction = productData.id ? 'edit' : 'create';
    if (!hasModuleAction('products_list', requiredAction)) {
      showAlert(
        productData.id
          ? "Bạn không có quyền chỉnh sửa sản phẩm!"
          : "Bạn không có quyền thêm sản phẩm mới!",
        "error"
      );
      return;
    }
    // Cập nhật ngay state liveProducts để người dùng thấy giá nhập, giá bán và SKU mới tức thì
    setLiveProducts(prev => {
      const exists = prev.some(p => String(p.id) === String(productData.id));
      if (exists) {
        return prev.map(p => String(p.id) === String(productData.id) ? productData : p);
      }
      return [productData, ...prev];
    });

    try {
      const dataToSave = sanitizeForFirestore({ ...productData });
      if (dataToSave.originalPrice === undefined) {
        dataToSave.originalPrice = null;
      }
      
      if (dataToSave.id) {
        const id = String(dataToSave.id);
        delete dataToSave.id;
        await setDoc(doc(db, "products", id), dataToSave, { merge: true });
        recordStaffAction("Cập nhật sản phẩm", `Sửa sản phẩm: ${productData.name}`);
      } else {
        const productRef = doc(collection(db, "products"));
        await setDoc(productRef, { ...dataToSave, createdAt: new Date().toISOString() });
        recordStaffAction("Thêm sản phẩm", `Thêm sản phẩm mới: ${productData.name}`);
      }
      setEditingProduct(null);
      showAlert("Đã lưu chi tiết sản phẩm thành công! ✨", "success");
    } catch (error: any) {
      handleFirestoreError(error, OperationType.WRITE, "products");
    }
  };

  const handleQuickUpdateProduct = async (productData: Product) => {
    if (!hasModuleAction('products_list', 'edit') && !hasModuleAction('inventory', 'edit')) {
      showAlert("Bạn không có quyền cập nhật sản phẩm!", "error");
      return;
    }
    setLiveProducts(prev => prev.map(p => String(p.id) === String(productData.id) ? productData : p));
    try {
      const id = String(productData.id);
      const dataToSave = sanitizeForFirestore({ ...productData });
      delete dataToSave.id;
      await updateDoc(doc(db, "products", id), dataToSave);
      recordStaffAction("Cập nhật nhanh sản phẩm", `Cập nhật ${productData.name}`);
      showAlert("Đã cập nhật trạng thái sản phẩm!", "success");
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `products/${productData.id}`);
    }
  };

  const handleUpdateProductStock = async (productId: string | number, newTotalStock: number, updatedVariants?: ProductVariantItem[]) => {
    if (!hasModuleAction('inventory', 'edit') && !hasModuleAction('products_list', 'edit')) {
      showAlert("Bạn không có quyền cập nhật tồn kho sản phẩm!", "error");
      return;
    }
    const pId = String(productId);
    const productList = hasLoadedProducts && liveProducts.length > 0 ? liveProducts : PRODUCTS;
    const targetProd = productList.find(p => String(p.id) === pId);
    if (!targetProd) return;

    const updatedProduct: Product = {
      ...targetProd,
      totalStock: newTotalStock,
      ...(updatedVariants ? { variantsList: updatedVariants } : {})
    };

    setLiveProducts(prev => {
      const exists = prev.some(p => String(p.id) === pId);
      if (exists) {
        return prev.map(p => String(p.id) === pId ? updatedProduct : p);
      }
      return [updatedProduct, ...prev];
    });

    try {
      const dataToSave = sanitizeForFirestore({
        totalStock: newTotalStock,
        ...(updatedVariants ? { variantsList: updatedVariants } : {}),
        updatedAt: new Date().toISOString()
      });
      await updateDoc(doc(db, "products", pId), dataToSave);
      recordStaffAction("Cập nhật tồn kho", `Cập nhật tồn kho "${targetProd.name}" (${newTotalStock})`);
    } catch (error) {
      console.warn("Firestore update product stock warning, local state updated:", error);
    }
  };

  const handleDeleteProduct = async (id: number | string) => {
    if (!hasModuleAction('products_list', 'delete')) {
      showAlert("Bạn không có quyền xóa sản phẩm!", "error");
      return;
    }
    showConfirm("Bạn có chắc muốn xóa sản phẩm này?", async () => {
      try {
        await deleteDoc(doc(db, "products", String(id)));
        showAlert("Đã xóa sản phẩm thành công!", "success");
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `products/${id}`);
      }
    });
  };

  // Real-time Flash Sale countdown synchronized with Firestore
  useEffect(() => {
    const DEFAULT_PERIODIC_SLOTS = [
      { id: 'slot-1', name: 'Đêm muộn săn deal', startTime: '00:00', endTime: '02:00', enabled: true, repeatDaily: true, discountPercent: 30, productIds: [] },
      { id: 'slot-2', name: 'Khung giờ vàng ngày mới', startTime: '09:00', endTime: '12:00', enabled: true, repeatDaily: true, discountPercent: 25, productIds: [] },
      { id: 'slot-3', name: 'Nghỉ trưa chớp nhoáng', startTime: '12:00', endTime: '15:00', enabled: true, repeatDaily: true, discountPercent: 35, productIds: [] },
      { id: 'slot-4', name: 'Giờ vàng tan trường', startTime: '18:00', endTime: '21:00', enabled: true, repeatDaily: true, discountPercent: 40, productIds: [] },
      { id: 'slot-5', name: 'Sale xả kho trước đêm', startTime: '21:00', endTime: '23:59', enabled: true, repeatDaily: true, discountPercent: 30, productIds: [] },
    ];

    const updateCountdown = () => {
      const nextClockKey = Math.floor(Date.now() / 60000);
      setFlashSaleClockKey(prev => (prev === nextClockKey ? prev : nextClockKey));

      const modes = resolveFlashSaleModes(flashSaleConfig);
      if (!modes.periodicEnabled && !modes.eventsEnabled) {
        setTimeLeft({ hours: 0, minutes: 0, seconds: 0, isExpired: true });
        return;
      }

      const now = Date.now();
      const endTimeMs = new Date(flashSaleConfig.endTime || "").getTime();

      // Kiểm tra xem có sự kiện Flash Sale nào đang hoạt động (nếu hình thức Sự kiện được bật)
      let eventTargetMs = 0;
      if (modes.eventsEnabled) {
        try {
          const events = (flashSaleConfig?.events && Array.isArray(flashSaleConfig.events) && flashSaleConfig.events.length > 0)
            ? flashSaleConfig.events.filter(isPlainObject)
            : safeGetJsonArray<any>('shop_flashsale_events', [], isPlainObject);
          if (events.length > 0) {
            const activeEvent = events.find((e: any) => isFlashSaleEventRunning(e, now));
            if (activeEvent && activeEvent.endTime) {
              const evEnd = new Date(activeEvent.endTime).getTime();
              if (!isNaN(evEnd) && evEnd > now) {
                eventTargetMs = evEnd;
              }
            } else {
              const upcomingEvent = events.find((e: any) => {
                if (!e || e.active === false || !e.startTime) return false;
                const st = new Date(e.startTime).getTime();
                const en = e.endTime ? new Date(e.endTime).getTime() : Infinity;
                return !isNaN(st) && st > now && (isNaN(en) || en >= now);
              });
              if (upcomingEvent?.startTime) {
                const evStart = new Date(upcomingEvent.startTime).getTime();
                if (!isNaN(evStart) && evStart > now) {
                  eventTargetMs = evStart;
                }
              }
            }
          }
        } catch {
          /* ignore */
        }
      }

      // Kiểm tra khung giờ định kỳ (nếu hình thức Định kỳ được bật)
      let slotTargetMs = 0;
      if (modes.periodicEnabled) {
        try {
          const cfgSlots = (flashSaleConfig?.dailySlots && Array.isArray(flashSaleConfig.dailySlots) && flashSaleConfig.dailySlots.length > 0)
            ? flashSaleConfig.dailySlots.filter(isPlainObject)
            : [];
          const storedSlots = safeGetJsonArray<any>('shop_flashsale_daily_slots', [], isPlainObject);
          const slots = cfgSlots.length > 0 ? cfgSlots : (storedSlots.length > 0 ? storedSlots : DEFAULT_PERIODIC_SLOTS);

          if (slots.length > 0) {
            const nowDate = new Date();
            const curTimeStr = `${String(nowDate.getHours()).padStart(2, '0')}:${String(nowDate.getMinutes()).padStart(2, '0')}`;
            const enabledSlots = slots
              .filter((s: any) => s && s.enabled !== false && typeof s.startTime === 'string' && typeof s.endTime === 'string')
              .sort((a: any, b: any) => a.startTime.localeCompare(b.startTime));
            const currentSlot = enabledSlots.find((s: any) => s.startTime <= curTimeStr && s.endTime > curTimeStr);
            if (currentSlot && currentSlot.endTime) {
              const [endH, endM] = currentSlot.endTime.split(':').map(Number);
              const slotEndDate = new Date();
              slotEndDate.setHours(endH, endM, 0, 0);
              if (slotEndDate.getTime() > now) {
                slotTargetMs = slotEndDate.getTime();
              }
            } else {
              const upcomingSlot = enabledSlots.find((s: any) => s.startTime > curTimeStr) || enabledSlots[0];
              if (upcomingSlot && upcomingSlot.startTime) {
                const [startH, startM] = upcomingSlot.startTime.split(':').map(Number);
                const upcomingStartDate = new Date();
                upcomingStartDate.setHours(startH, startM, 0, 0);
                if (upcomingSlot.startTime <= curTimeStr) {
                  upcomingStartDate.setDate(upcomingStartDate.getDate() + 1);
                }
                if (upcomingStartDate.getTime() > now) {
                  slotTargetMs = upcomingStartDate.getTime();
                }
              }
            }
          }
        } catch {
          /* ignore */
        }
      }

      const effectiveEndMs =
        eventTargetMs > 0 && slotTargetMs > 0
          ? Math.min(eventTargetMs, slotTargetMs)
          : eventTargetMs > 0
            ? eventTargetMs
            : slotTargetMs > 0
              ? slotTargetMs
              : endTimeMs;

      if (isNaN(effectiveEndMs) || effectiveEndMs === 0) {
        setTimeLeft({ hours: 2, minutes: 45, seconds: 0, isExpired: false });
        return;
      }

      let diff = effectiveEndMs - now;

      if (diff <= 0) {
        if (flashSaleConfig.autoRepeat) {
          const durMins = (flashSaleConfig.durationHours || 2) * 60 + (flashSaleConfig.durationMinutes || 45);
          const durMs = Math.max(5 * 60 * 1000, durMins * 60 * 1000);
          const cycles = Math.floor(Math.abs(diff) / durMs) + 1;
          const nextEndTimeMs = endTimeMs + cycles * durMs;
          const nextEndTimeIso = new Date(nextEndTimeMs).toISOString();
          diff = nextEndTimeMs - now;

          if (typeof window !== 'undefined') {
            try {
              safeSetItem("hanachibi_flash_sale_endTime", nextEndTimeIso);
              safeSetItem("hanachibi_flash_sale_config", JSON.stringify({
                ...flashSaleConfig,
                endTime: nextEndTimeIso,
                lastResetAt: new Date().toISOString()
              }));
            } catch (err) {
              console.warn("Lỗi lưu auto-repeat endTime vào storage:", err);
            }
          }

          // Trigger local state update to start next cycle & automatically rotate/shuffle products
          if (flashSaleConfig.endTime !== nextEndTimeIso) {
            setFlashSaleConfig(prev => ({
              ...prev,
              endTime: nextEndTimeIso,
              lastResetAt: new Date().toISOString()
            }));
          }

          // If current user is admin in seller mode, sync the next cycle endTime to Firestore
          if (isShopAdmin(user) && Math.abs(endTimeMs - now) > 2000) {
            setDoc(doc(db, "settings", "flash_sale"), {
              endTime: nextEndTimeIso,
              lastResetAt: new Date().toISOString()
            }, { merge: true }).catch(() => {});
          }
        } else {
          setTimeLeft({ hours: 0, minutes: 0, seconds: 0, isExpired: true });
          // If autoRepeat is turned off, automatically deactivate Flash Sale until admin turns it back on
          if (flashSaleConfig.isActive) {
            setFlashSaleConfig(prev => {
              if (!prev.isActive) return prev;
              const deactivated = { ...prev, isActive: false };
              if (typeof window !== 'undefined') {
                try {
                  safeSetItem("hanachibi_flash_sale_config", JSON.stringify(deactivated));
                } catch (err) {
                  console.warn("Lỗi lưu deactivated flash sale:", err);
                }
              }
              return deactivated;
            });

            if (isShopAdmin(user)) {
              setDoc(doc(db, "settings", "flash_sale"), {
                isActive: false,
                lastExpiredAt: new Date().toISOString()
              }, { merge: true }).catch(() => {});
            }
          }
          return;
        }
      }

      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      setTimeLeft({ hours, minutes, seconds, isExpired: false });
    };

    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);
    return () => clearInterval(timer);
  }, [flashSaleConfig, user, isShopAdmin]);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 50);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleSaveCategory = async (categoryData: any) => {
    if (!categoryData) return;
    const isExisting = Boolean(categoryData.id && categories.some(c => String(c.id) === String(categoryData.id)));
    if (!hasModuleAction('categories', isExisting ? 'edit' : 'create')) {
      showAlert("Bạn không có quyền thêm hoặc chỉnh sửa danh mục sản phẩm!", "error");
      return;
    }
    try {
      const existingCat = categories.find(c => String(c.id) === String(categoryData.id));
      const maxPriority = categories.reduce((max, c) => {
        if (c.id === 'all') return max;
        const p = Number(c.priority);
        return Number.isFinite(p) ? Math.max(max, p) : max;
      }, 0);
      const data = { ...categoryData };
      if (!isExisting && (data.priority === undefined || data.priority === null || data.priority === '')) {
        data.priority = maxPriority + 1;
      } else if (isExisting && (data.priority === undefined || data.priority === null) && existingCat?.priority !== undefined) {
        data.priority = existingCat.priority;
      }
      const id = data.id || `cat-${Date.now()}`;
      delete data.id;
      await setDoc(doc(db, "categories", String(id)), data);
      setEditingCategory(null);
      setSubCategoriesInput("");
      showAlert("Đã lưu danh mục thành công! ✨", "success");
    } catch (error: any) {
      handleFirestoreError(error, OperationType.WRITE, "categories");
    }
  };

  const handleCategoryGripPointerDown = useCallback((e: ReactPointerEvent<HTMLElement>, categoryId: string) => {
    if (!hasModuleAction('categories', 'edit')) return;
    if (String(categoryId) === 'all') return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();

    const dragId = String(categoryId);
    setDraggingCategoryId(dragId);
    const prevUserSelect = document.body.style.userSelect;
    document.body.style.userSelect = 'none';

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const currentList = orderedCategoriesDraftRef.current;
      const currentIdx = currentList.findIndex(c => String(c.id) === dragId);
      if (currentIdx === -1) return;

      const firstDraggableIdx = currentList.findIndex(c => String(c.id) !== 'all');
      if (firstDraggableIdx === -1) return;

      const pointerY = moveEvent.clientY;
      let targetIdx = -1;

      const firstEl = categoryRowRefs.current.get(String(currentList[firstDraggableIdx]?.id));
      const lastEl = categoryRowRefs.current.get(String(currentList[currentList.length - 1]?.id));

      if (firstEl && pointerY < firstEl.getBoundingClientRect().top) {
        targetIdx = firstDraggableIdx;
      } else if (lastEl && pointerY > lastEl.getBoundingClientRect().bottom) {
        targetIdx = currentList.length - 1;
      } else {
        for (let i = firstDraggableIdx; i < currentList.length; i++) {
          if (i === currentIdx) continue;
          const rowEl = categoryRowRefs.current.get(String(currentList[i].id));
          if (!rowEl) continue;
          const rect = rowEl.getBoundingClientRect();
          if (pointerY < rect.top || pointerY > rect.bottom) continue;
          if (i < currentIdx && pointerY <= rect.top + rect.height * 0.55) {
            targetIdx = i;
            break;
          }
          if (i > currentIdx && pointerY >= rect.top + rect.height * 0.45) {
            targetIdx = i;
            break;
          }
        }
      }

      if (targetIdx !== -1 && targetIdx !== currentIdx) {
        const nextList = [...currentList];
        const [movedItem] = nextList.splice(currentIdx, 1);
        nextList.splice(targetIdx, 0, movedItem);
        orderedCategoriesDraftRef.current = nextList;
        setOrderedCategoriesDraft(nextList);
        setIsCategoryOrderDirty(checkCategoryOrderChanged(nextList, categories));
      }
    };

    const handlePointerEnd = () => {
      setDraggingCategoryId(null);
      document.body.style.userSelect = prevUserSelect;
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerEnd);
      window.removeEventListener('pointercancel', handlePointerEnd);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerEnd);
    window.addEventListener('pointercancel', handlePointerEnd);
  }, [categories, checkCategoryOrderChanged, hasModuleAction]);

  const handleResetCategoryOrder = useCallback(() => {
    setOrderedCategoriesDraft(categories);
    setIsCategoryOrderDirty(false);
  }, [categories]);

  const handleSaveCategoryOrder = useCallback(async () => {
    if (!hasModuleAction('categories', 'edit')) {
      showAlert("Bạn không có quyền sắp xếp thứ tự danh mục sản phẩm!", "error");
      return;
    }
    if (!isCategoryOrderDirty || isSavingCategoryOrder) return;
    setIsSavingCategoryOrder(true);
    try {
      const batch = writeBatch(db);
      let orderCounter = 1;
      orderedCategoriesDraftRef.current.forEach((cat) => {
        const priorityValue = cat.id === 'all' ? 0 : orderCounter++;
        batch.set(
          doc(db, "categories", String(cat.id)),
          { priority: priorityValue },
          { merge: true }
        );
      });
      await batch.commit();
      setIsCategoryOrderDirty(false);
      recordStaffAction(
        "Sắp xếp thứ tự danh mục",
        `Cập nhật thứ tự hiển thị ${orderedCategoriesDraftRef.current.length} danh mục`
      );
      showAlert("Đã lưu thứ tự danh mục thành công! ✨", "success");
    } catch (error: any) {
      handleFirestoreError(error, OperationType.WRITE, "categories");
    } finally {
      setIsSavingCategoryOrder(false);
    }
  }, [hasModuleAction, isCategoryOrderDirty, isSavingCategoryOrder, recordStaffAction, showAlert]);

  const handleDeleteCategory = async (id: string) => {
    if (!hasModuleAction('categories', 'delete')) {
      showAlert("Bạn không có quyền xóa danh mục sản phẩm!", "error");
      return;
    }
    showConfirm("Bạn có chắc muốn xóa danh mục này?", async () => {
      try {
        await deleteDoc(doc(db, "categories", id));
        if (selectedCategory === id) setSelectedCategory("all");
        showAlert("Đã xóa danh mục thành công!", "success");
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `categories/${id}`);
      }
    });
  };

  const flashSaleModes = useMemo(() => {
    void flashSaleSyncTick;
    return resolveFlashSaleModes(flashSaleConfig);
  }, [flashSaleConfig, flashSaleSyncTick]);

  // Merge active flash sales from Admin slots, events and Firestore into product catalog
  const effectiveProducts = useMemo(() => {
    void flashSaleSyncTick;
    void flashSaleClockKey;
    const raw = (hasLoadedProducts && liveProducts.length > 0 ? liveProducts : PRODUCTS);
    // Filter out hidden or banned products so they never appear on customer store
    const base = raw.filter(p => !p.isHidden && !p.hidden && p.status !== 'banned');

    if (!flashSaleModes.periodicEnabled && !flashSaleModes.eventsEnabled) {
      return base.map(p => ({ ...p, isFlashSale: false }));
    }

    // Read admin slots and events for dynamic flash sale mapping
    const slotDiscountMap = new Map<string, number>();
    const eventItemMap = new Map<string, any>();

    if (flashSaleModes.periodicEnabled) {
      try {
        const slots = (flashSaleConfig?.dailySlots && Array.isArray(flashSaleConfig.dailySlots) && flashSaleConfig.dailySlots.length > 0)
          ? flashSaleConfig.dailySlots.filter(isPlainObject)
          : safeGetJsonArray<any>('shop_flashsale_daily_slots', [], isPlainObject);

        if (slots.length > 0) {
          const now = new Date();
          const curTimeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
          const enabledSlots = slots.filter((s: any) => s && s.enabled !== false && typeof s.startTime === 'string' && typeof s.endTime === 'string');
          const activeSlot = enabledSlots.find((s: any) => s.startTime <= curTimeStr && s.endTime > curTimeStr);
          if (activeSlot && Array.isArray(activeSlot.productIds)) {
            activeSlot.productIds.forEach((id: string) => {
              slotDiscountMap.set(String(id), Number(activeSlot.discountPercent) || 30);
            });
          }
        }
      } catch {
        /* ignore */
      }
    }

    if (flashSaleModes.eventsEnabled) {
      try {
        const events = (flashSaleConfig?.events && Array.isArray(flashSaleConfig.events) && flashSaleConfig.events.length > 0)
          ? flashSaleConfig.events.filter(isPlainObject)
          : safeGetJsonArray<any>('shop_flashsale_events', [], isPlainObject);

        if (events.length > 0) {
          const nowMs = Date.now();
          events.filter((e: any) => isFlashSaleEventRunning(e, nowMs)).forEach((e: any) => {
            const prods = Array.isArray(e.products) && e.products.length > 0 ? e.products : (Array.isArray(e.selectedProducts) ? e.selectedProducts : []);
            prods.forEach((ep: any) => {
              if (ep && ep.productId !== undefined) {
                eventItemMap.set(String(ep.productId), ep);
              }
            });
          });
        }
      } catch {
        /* ignore */
      }
    }

    return base.map(p => {
      const pId = String(p.id);
      const ep = eventItemMap.get(pId);
      const slotDiscount = slotDiscountMap.get(pId);

      if (ep) {
        const flashPrice = Number(ep.flashPrice) > 0 ? Number(ep.flashPrice) : Math.round(p.price * 0.75);
        return {
          ...p,
          isFlashSale: true,
          price: flashPrice,
          originalPrice: p.price,
          totalStock: Number(ep.quantity) || p.totalStock || 100,
          saleQuantity: Number(ep.quantity) || 50
        };
      }

      if (slotDiscount !== undefined) {
        const flashPrice = Math.round(p.price * (1 - slotDiscount / 100));
        return {
          ...p,
          isFlashSale: true,
          price: flashPrice,
          originalPrice: p.price,
          saleQuantity: 50
        };
      }

      return {
        ...p,
        isFlashSale: false
      };
    });
  }, [
    liveProducts,
    hasLoadedProducts,
    flashSaleSyncTick,
    flashSaleClockKey,
    flashSaleModes,
    flashSaleConfig?.dailySlots,
    flashSaleConfig?.events
  ]);

  // Active Flash Sale products displayed across client and admin, strictly synchronized with admin configuration
  const activeFlashSaleProducts = useMemo(() => {
    void flashSaleSyncTick;
    void flashSaleClockKey;

    if (!flashSaleModes.periodicEnabled && !flashSaleModes.eventsEnabled) {
      return [];
    }

    const slots = (Array.isArray(flashSaleConfig?.dailySlots) && flashSaleConfig.dailySlots.length > 0)
      ? flashSaleConfig.dailySlots.filter(isPlainObject)
      : safeGetJsonArray<any>('shop_flashsale_daily_slots', [], isPlainObject);

    const events = (Array.isArray(flashSaleConfig?.events) && flashSaleConfig.events.length > 0)
      ? flashSaleConfig.events.filter(isPlainObject)
      : safeGetJsonArray<any>('shop_flashsale_events', [], isPlainObject);

    const now = new Date();
    const nowMs = now.getTime();
    const curTimeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    const collectedEventProducts: Product[] = [];
    const collectedSlotProducts: Product[] = [];

    // 1. Hình thức Flash Sale Theo Sự Kiện (khi được bật)
    if (flashSaleModes.eventsEnabled && Array.isArray(events) && events.length > 0) {
      const runningEvents = events.filter((e: any) => isFlashSaleEventRunning(e, nowMs));
      runningEvents.forEach((activeEvent: any) => {
        const evProducts = Array.isArray(activeEvent.products) && activeEvent.products.length > 0
          ? activeEvent.products
          : (Array.isArray(activeEvent.selectedProducts) ? activeEvent.selectedProducts : []);
        evProducts.filter((ep: any) => ep && ep.productId !== undefined).forEach((ep: any) => {
          const matched = effectiveProducts.find(p => String(p.id) === String(ep.productId));
          if (matched) {
            const flashPrice = Number(ep.flashPrice) > 0 ? Number(ep.flashPrice) : Math.round((Number(matched.price) || 0) * 0.75);
            collectedEventProducts.push({
              ...matched,
              isFlashSale: true,
              price: flashPrice,
              originalPrice: Number(ep.originalPrice) || matched.originalPrice || matched.price,
              totalStock: Number(ep.quantity) || matched.totalStock || 100,
              saleQuantity: Number(ep.quantity) || 50,
              soldCount: Number(ep.sold) || 0
            });
          } else {
            collectedEventProducts.push({
              id: ep.productId,
              name: ep.productName || "Sản phẩm Flash Sale",
              image: cleanImageUrl(ep.productImage || "https://picsum.photos/seed/flash/600/600"),
              price: Number(ep.flashPrice) || 0,
              originalPrice: Number(ep.originalPrice) || Math.round((Number(ep.flashPrice) || 0) * 1.3),
              soldCount: Number(ep.sold) || 0,
              totalStock: Number(ep.quantity) || 50,
              saleQuantity: Number(ep.quantity) || 50,
              isFlashSale: true,
              category: ep.category || "all",
              rating: 5,
              reviews: 100
            } as Product);
          }
        });
      });
    }

    // 2. Hình thức Flash Sale Định Kỳ hàng ngày (chỉ hiện sản phẩm khi đang ở trong khung giờ sale)
    if (flashSaleModes.periodicEnabled && Array.isArray(slots) && slots.length > 0) {
      const enabledSlots = slots.filter((s: any) => s && s.enabled !== false && typeof s.startTime === 'string' && typeof s.endTime === 'string');
      const currentSlot = enabledSlots.find((s: any) => s.startTime <= curTimeStr && s.endTime > curTimeStr);

      if (currentSlot && Array.isArray(currentSlot.productIds) && currentSlot.productIds.length > 0) {
        const discountPct = Number(currentSlot.discountPercent) || 30;
        currentSlot.productIds.forEach((id: string) => {
          const matched = effectiveProducts.find(p => String(p.id) === String(id));
          if (!matched) return;
          const origPrice = Number(matched.originalPrice) || Number(matched.price) || 0;
          const flashPrice = Math.round(origPrice * (1 - discountPct / 100));
          collectedSlotProducts.push({
            ...matched,
            isFlashSale: true,
            price: flashPrice,
            originalPrice: origPrice,
            totalStock: matched.totalStock || 100,
            saleQuantity: 50
          });
        });
      }
    }

    // Gộp sản phẩm từ các hình thức đang bật (ưu tiên giữ không trùng lặp ID)
    const mergedList: Product[] = [];
    const seenIds = new Set<string>();
    for (const item of [...collectedEventProducts, ...collectedSlotProducts]) {
      const key = String(item.id);
      if (!seenIds.has(key)) {
        seenIds.add(key);
        mergedList.push(item);
      }
    }

    // Chỉ hiển thị sản phẩm thực sự được Admin thêm vào khung giờ định kỳ hoặc sự kiện đang chạy
    return mergedList;
  }, [
    effectiveProducts,
    flashSaleModes,
    flashSaleConfig?.dailySlots,
    flashSaleConfig?.events,
    flashSaleSyncTick,
    flashSaleClockKey
  ]);

  // Info about upcoming periodic Flash Sale slot when waiting between slots (renders mystery "?" cards)
  const upcomingPeriodicMysteryState = useMemo(() => {
    void flashSaleSyncTick;
    void flashSaleClockKey;

    if (!flashSaleModes.periodicEnabled) return null;

    const events = (Array.isArray(flashSaleConfig?.events) && flashSaleConfig.events.length > 0)
      ? flashSaleConfig.events.filter(isPlainObject)
      : safeGetJsonArray<any>('shop_flashsale_events', [], isPlainObject);
    const now = new Date();
    const nowMs = now.getTime();
    const hasRunningEvent = flashSaleModes.eventsEnabled && events.some((e: any) => isFlashSaleEventRunning(e, nowMs));
    if (hasRunningEvent) return null;

    const storedSlots = safeGetJsonArray<any>('shop_flashsale_daily_slots', [], isPlainObject);
    const DEFAULT_FALLBACK_SLOTS = [
      { id: 'slot-1', name: 'Đêm muộn săn deal', startTime: '00:00', endTime: '02:00', enabled: true, discountPercent: 30, productIds: [] },
      { id: 'slot-2', name: 'Khung giờ vàng ngày mới', startTime: '09:00', endTime: '12:00', enabled: true, discountPercent: 25, productIds: [] },
      { id: 'slot-3', name: 'Nghỉ trưa chớp nhoáng', startTime: '12:00', endTime: '15:00', enabled: true, discountPercent: 35, productIds: [] },
      { id: 'slot-4', name: 'Giờ vàng tan trường', startTime: '18:00', endTime: '21:00', enabled: true, discountPercent: 40, productIds: [] },
      { id: 'slot-5', name: 'Sale xả kho trước đêm', startTime: '21:00', endTime: '23:59', enabled: true, discountPercent: 30, productIds: [] },
    ];
    const slots = (Array.isArray(flashSaleConfig?.dailySlots) && flashSaleConfig.dailySlots.length > 0)
      ? flashSaleConfig.dailySlots.filter(isPlainObject)
      : (storedSlots.length > 0 ? storedSlots : DEFAULT_FALLBACK_SLOTS);

    const curTimeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const enabledSlots = slots
      .filter((s: any) => s && s.enabled !== false && typeof s.startTime === 'string' && typeof s.endTime === 'string')
      .sort((a: any, b: any) => a.startTime.localeCompare(b.startTime));

    const currentSlot = enabledSlots.find((s: any) => s.startTime <= curTimeStr && s.endTime > curTimeStr);
    if (currentSlot) return null;

    const upcomingSlot = enabledSlots.find((s: any) => s.startTime > curTimeStr) || enabledSlots[0];
    if (!upcomingSlot) return null;

    const catalogList = hasLoadedProducts && liveProducts.length > 0 ? liveProducts : PRODUCTS;
    const validIds = new Set(catalogList.map(p => String(p.id)));
    const validUpcomingProducts = Array.isArray(upcomingSlot.productIds)
      ? upcomingSlot.productIds.filter((pid: any) => validIds.has(String(pid)))
      : [];

    return {
      slot: upcomingSlot,
      productCount: validUpcomingProducts.length
    };
  }, [
    flashSaleModes,
    flashSaleConfig?.dailySlots,
    flashSaleConfig?.events,
    liveProducts,
    hasLoadedProducts,
    flashSaleSyncTick,
    flashSaleClockKey
  ]);

  // Dynamic context (title, subtitle, slot, teaserText) reflecting exactly what Admin configured
  const activeFlashSaleContext = useMemo(() => {
    void flashSaleSyncTick;
    void flashSaleClockKey;

    const DEFAULT_FALLBACK_SLOTS = [
      { id: 'slot-1', name: 'Đêm muộn săn deal', startTime: '00:00', endTime: '02:00', enabled: true, repeatDaily: true, discountPercent: 30, productIds: [] },
      { id: 'slot-2', name: 'Khung giờ vàng ngày mới', startTime: '09:00', endTime: '12:00', enabled: true, repeatDaily: true, discountPercent: 25, productIds: [] },
      { id: 'slot-3', name: 'Nghỉ trưa chớp nhoáng', startTime: '12:00', endTime: '15:00', enabled: true, repeatDaily: true, discountPercent: 35, productIds: [] },
      { id: 'slot-4', name: 'Giờ vàng tan trường', startTime: '18:00', endTime: '21:00', enabled: true, repeatDaily: true, discountPercent: 40, productIds: [] },
      { id: 'slot-5', name: 'Sale xả kho trước đêm', startTime: '21:00', endTime: '23:59', enabled: true, repeatDaily: true, discountPercent: 30, productIds: [] },
    ];

    const storedSlots = safeGetJsonArray<any>('shop_flashsale_daily_slots', [], isPlainObject);
    const slots = (Array.isArray(flashSaleConfig?.dailySlots) && flashSaleConfig.dailySlots.length > 0)
      ? flashSaleConfig.dailySlots.filter(isPlainObject)
      : (storedSlots.length > 0 ? storedSlots : DEFAULT_FALLBACK_SLOTS);

    const events = (Array.isArray(flashSaleConfig?.events) && flashSaleConfig.events.length > 0)
      ? flashSaleConfig.events.filter(isPlainObject)
      : safeGetJsonArray<any>('shop_flashsale_events', [], isPlainObject);

    const now = new Date();
    const nowMs = now.getTime();
    const curTimeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const baseDefaultTitle = (flashSaleConfig?.title || "FLASH SALE GIÁ SỐC").replace(/⚡/g, '').trim() || "FLASH SALE GIÁ SỐC";

    const activeEvent = flashSaleModes.eventsEnabled && Array.isArray(events)
      ? events.find((e: any) => isFlashSaleEventRunning(e, nowMs))
      : undefined;

    const upcomingEvent = !activeEvent && flashSaleModes.eventsEnabled && Array.isArray(events)
      ? events.find((e: any) => {
          if (!e || e.active === false) return false;
          if (!e.endTime) return true;
          const endMs = new Date(e.endTime).getTime();
          return Number.isNaN(endMs) || endMs >= nowMs;
        })
      : undefined;

    const enabledSlots = flashSaleModes.periodicEnabled && Array.isArray(slots)
      ? slots
          .filter((s: any) => s && s.enabled !== false && typeof s.startTime === 'string' && typeof s.endTime === 'string')
          .sort((a: any, b: any) => a.startTime.localeCompare(b.startTime))
      : [];
    const currentSlot = enabledSlots.find((s: any) => s.startTime <= curTimeStr && s.endTime > curTimeStr);
    const upcomingSlot = !currentSlot
      ? (enabledSlots.find((s: any) => s.startTime > curTimeStr) || enabledSlots[0])
      : undefined;

    // 1. Khi có sự kiện đang chạy (ưu tiên hiển thị đúng tên chương trình khuyến mãi theo sự kiện)
    if (activeEvent) {
      return {
        title: (activeEvent.name || "FLASH SALE SỰ KIỆN").trim(),
        subtitle: currentSlot
          ? `${activeEvent.description || "Ưu đãi sự kiện đặc biệt"} • Song song cùng khung giờ "${currentSlot.name}"`
          : (activeEvent.description || "Ưu đãi chớp nhoáng theo chương trình sự kiện đặc biệt!"),
        teaserText: "",
        isUpcoming: false
      };
    }

    // 2. Khi bật Flash Sale Theo Sự Kiện (chưa đến giờ bắt đầu sự kiện, và không có khung giờ định kỳ đang chạy)
    if (upcomingEvent && !currentSlot) {
      const startLabel = upcomingEvent.startTime && !Number.isNaN(new Date(upcomingEvent.startTime).getTime())
        ? new Date(upcomingEvent.startTime).toLocaleString('vi-VN')
        : '';
      return {
        title: (upcomingEvent.name || "FLASH SALE SỰ KIỆN").trim(),
        subtitle: upcomingEvent.description || (startLabel ? `Sắp diễn ra lúc ${startLabel} - cùng đón chờ các sản phẩm lên sàn nhé` : "Sắp diễn ra - cùng đón chờ các sản phẩm lên sàn nhé"),
        teaserText: "",
        isUpcoming: true
      };
    }

    // 3. Khi đang trong khung giờ Flash Sale định kỳ: hiện đúng tên khung giờ (bỏ giờ cụ thể) + báo trước 30 phút cuối
    if (currentSlot) {
      let teaserText = "";
      if (currentSlot.endTime) {
        const [endH, endM] = currentSlot.endTime.split(':').map(Number);
        const slotEndDate = new Date();
        slotEndDate.setHours(endH, endM, 0, 0);
        const remainingMs = slotEndDate.getTime() - nowMs;
        const hasOtherEnabledSlot = enabledSlots.some(
          (s: any) => s.id !== currentSlot.id && (s.startTime >= currentSlot.endTime || s.repeatDaily !== false)
        );
        if (remainingMs > 0 && remainingMs <= 30 * 60 * 1000 && hasOtherEnabledSlot) {
          teaserText = "Sắp diễn ra đợt Flash Sale mới, mọi người cùng đón chờ nhé!";
        }
      }

      return {
        title: (currentSlot.name || baseDefaultTitle).trim(),
        subtitle: `Săn deal chớp nhoáng • Giảm giá sốc lên đến ${currentSlot.discountPercent || 30}% • Số lượng có hạn`,
        teaserText,
        isUpcoming: false
      };
    }

    // 4. Khi hết thời gian 1 khung giờ định kỳ và đang chờ khung giờ tiếp theo:
    //    Tiêu đề = "FLASH SALE GIÁ SỐC", dưới tiêu đề = "Sắp diễn ra lúc ... - cùng đón chờ các sản phẩm lên sàn nhé"
    if (upcomingSlot) {
      return {
        title: baseDefaultTitle,
        subtitle: `Sắp diễn ra lúc ${upcomingSlot.startTime} - cùng đón chờ các sản phẩm lên sàn nhé`,
        teaserText: "",
        isUpcoming: true
      };
    }

    return {
      title: baseDefaultTitle,
      subtitle: "Săn deal chớp nhoáng • Số lượng có hạn • Giảm giá sốc lên đến 50%",
      teaserText: "",
      isUpcoming: false
    };
  }, [
    flashSaleModes,
    flashSaleConfig?.dailySlots,
    flashSaleConfig?.events,
    flashSaleConfig?.title,
    flashSaleSyncTick,
    flashSaleClockKey
  ]);

  // Exact count of distinct real products configured by Admin across active Flash Sale modes
  const configuredFlashSaleProductCount = useMemo(() => {
    void flashSaleSyncTick;
    if (!flashSaleModes.periodicEnabled && !flashSaleModes.eventsEnabled) return 0;

    const catalogList = hasLoadedProducts && liveProducts.length > 0 ? liveProducts : PRODUCTS;
    const validIds = new Set(catalogList.map(p => String(p.id)));
    const configuredIds = new Set<string>();

    if (flashSaleModes.periodicEnabled) {
      const slots = Array.isArray(flashSaleConfig?.dailySlots)
        ? flashSaleConfig.dailySlots.filter(isPlainObject)
        : safeGetJsonArray<any>('shop_flashsale_daily_slots', [], isPlainObject);
      slots
        .filter((s: any) => s && s.enabled !== false && Array.isArray(s.productIds))
        .forEach((s: any) => {
          s.productIds.forEach((pid: any) => {
            const key = String(pid);
            if (validIds.has(key)) configuredIds.add(key);
          });
        });
    }

    if (flashSaleModes.eventsEnabled) {
      const events = Array.isArray(flashSaleConfig?.events)
        ? flashSaleConfig.events.filter(isPlainObject)
        : safeGetJsonArray<any>('shop_flashsale_events', [], isPlainObject);
      events
        .filter((e: any) => e && e.active !== false)
        .forEach((e: any) => {
          const evProducts = Array.isArray(e.products) && e.products.length > 0
            ? e.products
            : (Array.isArray(e.selectedProducts) ? e.selectedProducts : []);
          evProducts.forEach((ep: any) => {
            if (ep && ep.productId !== undefined) {
              const key = String(ep.productId);
              if (validIds.has(key)) configuredIds.add(key);
            }
          });
        });
    }

    return configuredIds.size;
  }, [
    flashSaleModes,
    flashSaleConfig?.dailySlots,
    flashSaleConfig?.events,
    liveProducts,
    hasLoadedProducts,
    flashSaleSyncTick
  ]);

  // Dynamic brands list based on current selected category (excluding Hanachibi, normalizing unspecified to 'Khác')
  const dynamicCategoryBrands = useMemo(() => {
    const prodsInCat = effectiveProducts.filter(p => selectedCategory === "all" || p.category === selectedCategory);
    const brandSet = new Set<string>();
    let hasUnbranded = false;

    prodsInCat.forEach(p => {
      const rawB = (p.attributes?.brand || p.brand || '').trim();
      const lowerB = rawB.toLowerCase();
      if (
        rawB &&
        lowerB !== 'khác' &&
        lowerB !== 'no brand' &&
        lowerB !== 'nobrand' &&
        lowerB !== 'không rõ thương hiệu' &&
        !lowerB.includes('hanachibi')
      ) {
        brandSet.add(rawB);
      } else {
        hasUnbranded = true;
      }
    });

    const list = Array.from(brandSet).sort((a, b) => a.localeCompare(b, 'vi'));
    if (hasUnbranded || list.length === 0) {
      list.push('Khác');
    }
    return list;
  }, [effectiveProducts, selectedCategory]);

  const filteredProducts = effectiveProducts
    .filter(p => {
      const pName = String(p.name || '');
      const pPrice = Number(p.price) || 0;
      const matchesCategory = selectedCategory === "all" || p.category === selectedCategory;
      const matchesSubCategory = selectedCategory === "all" || selectedSubCategory === "all" || p.subCategory === selectedSubCategory;
      const matchesSearch = pName.toLowerCase().includes(searchQuery.toLowerCase());
      const resolvedProdBrand = (p.attributes?.brand || p.brand || '').trim();
      const lowerProdBrand = resolvedProdBrand.toLowerCase();
      const isProdUnbranded = !resolvedProdBrand || lowerProdBrand === 'khác' || lowerProdBrand === 'no brand' || lowerProdBrand === 'nobrand' || lowerProdBrand.includes('hanachibi');
      const matchesBrand = selectedBrands.length === 0 || selectedBrands.some(b => {
        if (b === 'Khác') {
          return isProdUnbranded;
        }
        return resolvedProdBrand === b;
      });
      const matchesPrice = !priceRange || (pPrice >= priceRange[0] && pPrice <= priceRange[1]);
      return matchesCategory && matchesSubCategory && matchesSearch && matchesBrand && matchesPrice;
    })
    .sort((a, b) => {
      if (sortBy === "price-asc") return (Number(a.price) || 0) - (Number(b.price) || 0);
      if (sortBy === "price-desc") return (Number(b.price) || 0) - (Number(a.price) || 0);
      if (sortBy === "name-asc") return String(a.name || '').localeCompare(String(b.name || ''));
      if (sortBy === "name-desc") return String(b.name || '').localeCompare(String(a.name || ''));
      // Newest first (using createdAt or ID as fallback)
      const dateA = toSafeMs(a.createdAt);
      const dateB = toSafeMs(b.createdAt);
      if (dateA && dateB) return dateB - dateA;
      return String(b.id).localeCompare(String(a.id));
    });

  const PRODUCTS_PER_PAGE = 20;
  const totalProductPages = Math.ceil(filteredProducts.length / PRODUCTS_PER_PAGE) || 1;
  const paginatedProducts = filteredProducts.slice(
    (productListPage - 1) * PRODUCTS_PER_PAGE,
    productListPage * PRODUCTS_PER_PAGE
  );

  const toggleBrand = (brand: string) => {
    setSelectedBrands(prev => 
      prev.includes(brand) ? prev.filter(b => b !== brand) : [...prev, brand]
    );
  };

  const getSelectedProductVariant = useCallback((prod?: Product | null, selectedOpts?: Record<string, string>) => {
    if (!prod || !prod.variantsList || prod.variantsList.length === 0 || !selectedOpts) return null;
    const optValues = Object.values(selectedOpts).filter(Boolean);
    if (optValues.length === 0) return null;
    return prod.variantsList.find(v => {
      if (v.tier1Value && v.tier2Value) {
        return optValues.includes(v.tier1Value) && optValues.includes(v.tier2Value);
      }
      return optValues.includes(v.tier1Value || v.name) || v.name === optValues.join(', ');
    }) || null;
  }, []);

  const formatProductPriceDisplay = useCallback((product: Product) => {
    if (product.variantsList && product.variantsList.length > 0) {
      const prices = product.variantsList.map(v => Number(v.price) || 0);
      const minP = Math.min(...prices);
      const maxP = Math.max(...prices);
      if (minP !== maxP) {
        return `${minP.toLocaleString('vi-VN')}đ - ${maxP.toLocaleString('vi-VN')}đ`;
      }
      return `${minP.toLocaleString('vi-VN')}đ`;
    }
    return `${(Number(product.price) || 0).toLocaleString('vi-VN')}đ`;
  }, []);

  const getCartItemId = useCallback((item: {product?: Product | null, selectedOptions?: Record<string, string>} | null | undefined) => {
    const pid = item?.product?.id ?? 'unknown';
    return `${pid}-${JSON.stringify(item?.selectedOptions || {})}`;
  }, []);

  const handleBuyNow = (product: Product, options?: Record<string, string>, quantity: number = 1) => {
    if (product.totalStock === 0) {
      showAlert("Sản phẩm này hiện đã hết hàng, bạn vui lòng chọn sản phẩm khác nhé! 🌸", "error");
      return;
    }
    const matchedVariant = getSelectedProductVariant(product, options);
    if (matchedVariant && matchedVariant.stock === 0) {
      showAlert(`Phân loại "${matchedVariant.name}" hiện đã hết hàng, bạn vui lòng chọn phân loại khác nhé! 🌸`, "error");
      return;
    }
    const minQty = product.minQuantity || 1;
    if (quantity < minQty) {
      showAlert(`Sản phẩm này cần mua tối thiểu ${minQty} cái nhé! 🌸`, "error");
      return;
    }
    const effectiveProduct = matchedVariant ? {
      ...product,
      price: matchedVariant.price,
      image: matchedVariant.image || product.image
    } : product;

    setDirectBuyItem({ product: effectiveProduct, quantity, selectedOptions: options });
    setShowCart(false);
    setShowCheckout(true);
  };

  const addToCart = (product: Product, options?: Record<string, string>, quantity: number = 1) => {
    if (product.totalStock === 0) {
      showAlert("Sản phẩm này hiện đã hết hàng, bạn vui lòng chọn sản phẩm khác nhé! 🌸", "error");
      return;
    }
    const matchedVariant = getSelectedProductVariant(product, options);
    if (matchedVariant && matchedVariant.stock === 0) {
      showAlert(`Phân loại "${matchedVariant.name}" hiện đã hết hàng, bạn vui lòng chọn phân loại khác nhé! 🌸`, "error");
      return;
    }
    const minQty = product.minQuantity || 1;
    if (quantity < minQty) {
      showAlert(`Sản phẩm này cần mua tối thiểu ${minQty} cái nhé! 🌸`, "error");
      return;
    }
    const finalQty = quantity;
    const effectiveProduct = matchedVariant ? {
      ...product,
      price: matchedVariant.price,
      image: matchedVariant.image || product.image
    } : product;
    
    const newItem = { product: effectiveProduct, quantity: finalQty, selectedOptions: options };
    const newItemId = getCartItemId(newItem);
    
    setCart(prev => {
      const existing = prev.find(item => getCartItemId(item) === newItemId);
      if (existing) {
        return prev.map(item => getCartItemId(item) === newItemId ? { ...item, quantity: item.quantity + finalQty } : item);
      }
      return [...prev, newItem];
    });
    
    setSelectedCartItems(prev => prev.includes(newItemId) ? prev : [...prev, newItemId]);
    showAlert(`Đã thêm ${finalQty} sản phẩm vào giỏ hàng! ✨`, "success");
  };

  const openQuickView = (product: Product) => {
    setQuickViewProduct(product);
    const initialOptions: Record<string, string> = {};
    if (product.options && product.options.length > 0) {
      product.options.forEach(opt => {
        if (opt.values && opt.values.length > 0) {
          initialOptions[opt.name] = opt.values[0];
        }
      });
    }
    if (product.purchaseMode === 'combo' && product.combos && product.combos.length > 0) {
      initialOptions['Combo'] = String(product.combos[0]);
    }
    setQuickViewOptions(initialOptions);
    setQuickViewQuantity(product.minQuantity || 1);
    setSelectedQuickViewImage(product.image);
  };

  const getDefaultProductOptions = useCallback((product: Product): Record<string, string> | undefined => {
    const opts: Record<string, string> = {};
    if (product.variantsList && product.variantsList.length > 0) {
      const preferredVariant = product.variantsList.find(v => v.stock === undefined || v.stock > 0) || product.variantsList[0];
      if (product.options && product.options.length > 0) {
        if (preferredVariant.tier1Value && product.options[0]?.name) {
          opts[product.options[0].name] = preferredVariant.tier1Value;
        }
        if (preferredVariant.tier2Value && product.options[1]?.name) {
          opts[product.options[1].name] = preferredVariant.tier2Value;
        }
        product.options.forEach(opt => {
          if (!opts[opt.name] && opt.values && opt.values.length > 0) {
            opts[opt.name] = opt.values[0];
          }
        });
      } else {
        opts['Phân loại'] = preferredVariant.tier1Value || preferredVariant.name;
      }
    } else if (product.options && product.options.length > 0) {
      product.options.forEach(opt => {
        if (opt.values && opt.values.length > 0) {
          opts[opt.name] = opt.values[0];
        }
      });
    }
    if (product.purchaseMode === 'combo' && product.combos && product.combos.length > 0) {
      opts['Combo'] = String(product.combos[0]);
    }
    return Object.keys(opts).length > 0 ? opts : undefined;
  }, []);

  const handleAddToCartClick = (product: Product) => {
    if (product.totalStock === 0) {
      showAlert("Sản phẩm này hiện đã hết hàng! 🌸", "error");
      return;
    }
    const defaultOptions = getDefaultProductOptions(product);
    addToCart(product, defaultOptions, product.minQuantity || 1);
  };

  const handleBuyNowClick = (product: Product) => {
    if (product.totalStock === 0) {
      showAlert("Sản phẩm này hiện đã hết hàng! 🌸", "error");
      return;
    }
    if ((product.options && product.options.length > 0) || (product.variantsList && product.variantsList.length > 0) || (product.purchaseMode === 'combo' && product.combos && product.combos.length > 0)) {
      openQuickView(product);
    } else {
      handleBuyNow(product, undefined, product.minQuantity || 1);
    }
  };

  const [showAccountMenu, setShowAccountMenu] = useState(false);

  // Close menus when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (!(event.target as Element).closest('.account-menu-container')) {
        setShowAccountMenu(false);
      }
      if (!(event.target as Element).closest('.seller-admin-menu-container')) {
        setSellerAdminMenuOpen(false);
      }
      // Close admin menus if clicking outside the relative containers
      if (!(event.target as Element).closest('.relative')) {
        setActiveAdminMenu(null);
        setActiveStatusMenu(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const [currentSlide, setCurrentSlide] = useState(0);
  const [isBannerPaused, setIsBannerPaused] = useState(false);
  const effectiveCategories = categories.length > 0 ? categories : DEFAULT_CATEGORIES;
  // Banner slider sau khi đăng nhập: Các banner danh mục nổi bật (bỏ qua danh mục bị khóa)
  const bannerSlides = effectiveCategories.filter(c => c.id !== 'all' && !c.isLocked);
  const safeCurrentSlide = bannerSlides.length > 0 ? currentSlide % bannerSlides.length : 0;

  // Tự động chuyển về 'all' nếu danh mục đang chọn bị admin khóa
  useEffect(() => {
    if (selectedCategory !== 'all') {
      const currentCat = categories.find(c => c.id === selectedCategory);
      if (currentCat?.isLocked) {
        setSelectedCategory('all');
      }
    }
  }, [selectedCategory, categories]);

  useEffect(() => {
    // Tự động chuyển slide mượt mà khi đã đăng nhập, đang ở trang chủ, không hover và có > 1 banner
    if (user && selectedCategory === 'all' && bannerSlides.length > 1 && !isBannerPaused) {
      const timer = setInterval(() => {
        setCurrentSlide((prev) => (prev + 1) % bannerSlides.length);
      }, 5500);
      return () => clearInterval(timer);
    }
  }, [user, selectedCategory, bannerSlides.length, currentSlide, isBannerPaused]);

  const cartCount = cart.reduce((acc, item) => acc + (Number(item?.quantity) || 0), 0);
  const itemsToCheckout = useMemo(
    () => (directBuyItem ? [directBuyItem] : cart.filter(item => item?.product && selectedCartItems.includes(getCartItemIdHelper(item)))),
    [directBuyItem, cart, selectedCartItems]
  );
  const cartTotal = itemsToCheckout.reduce((acc, item) => acc + (Number(item?.product?.price) || 0) * (Number(item?.quantity) || 0), 0);
  const checkoutShippingFee = useMemo(
    () => getEffectiveShippingFee(customerInfo.shippingMethod, cartTotal, itemsToCheckout, customerInfo),
    [getEffectiveShippingFee, customerInfo, cartTotal, itemsToCheckout]
  );

  const userVoucherUsageMap = useMemo(
    () => buildUserVoucherUsageMap(orders, user),
    [orders, user]
  );

  // Tự động chọn mã giảm giá sản phẩm & ưu đãi phí vận chuyển tối ưu nhất khi đặt hàng
  useEffect(() => {
    if (!showCheckout) return;
    if (!user) {
      if (customerInfo.voucher || customerInfo.shippingVoucher) {
        setCustomerInfo(prev => ({ ...prev, voucher: "", shippingVoucher: "" }));
      }
      return;
    }

    const evalCtx = {
      orderTotal: cartTotal,
      shippingFee: checkoutShippingFee,
      items: itemsToCheckout,
      paymentMethod: customerInfo.paymentMethod,
      userUsageMap: userVoucherUsageMap,
    };
    const optimal = selectOptimalVouchers(vouchers, evalCtx);

    setCustomerInfo(prev => {
      let nextProduct = prev.voucher || "";
      let nextShipping = prev.shippingVoucher || "";

      if (manualVoucherOverrides.product) {
        if (nextProduct) {
          const matchedP = vouchers.find(v => v.code === nextProduct && getVoucherCategory(v) === 'product');
          if (!matchedP || !evaluateVoucher(matchedP, evalCtx).eligible) {
            nextProduct = optimal.bestProductVoucher?.code || "";
          }
        }
      } else {
        nextProduct = optimal.bestProductVoucher?.code || "";
      }

      if (manualVoucherOverrides.shipping) {
        if (nextShipping) {
          const matchedS = vouchers.find(v => v.code === nextShipping && getVoucherCategory(v) === 'shipping');
          if (!matchedS || !evaluateVoucher(matchedS, evalCtx).eligible) {
            nextShipping = optimal.bestShippingVoucher?.code || "";
          }
        }
      } else {
        nextShipping = optimal.bestShippingVoucher?.code || "";
      }

      if (nextProduct === prev.voucher && nextShipping === prev.shippingVoucher) {
        return prev;
      }
      return {
        ...prev,
        voucher: nextProduct,
        shippingVoucher: nextShipping,
      };
    });
  }, [
    showCheckout,
    user,
    cartTotal,
    checkoutShippingFee,
    itemsToCheckout,
    customerInfo.paymentMethod,
    customerInfo.voucher,
    customerInfo.shippingVoucher,
    vouchers,
    userVoucherUsageMap,
    manualVoucherOverrides.product,
    manualVoucherOverrides.shipping,
  ]);

  const checkoutBlacklistStatus = useMemo(() => {
    return checkCustomerBlacklistStatus({
      phone: customerInfo.phone,
      email: customerInfo.email || user?.email,
      userId: user?.uid,
      name: customerInfo.name
    }, orders);
  }, [customerInfo.phone, customerInfo.email, user?.email, user?.uid, customerInfo.name, orders]);

  useEffect(() => {
    if (!user) {
      setDismissedGreetingKeys([]);
      setSessionClosedGreetingUid(null);
      setActiveOpenedLetter(null);
    }
  }, [user]);

  const recordBirthdayVoucherClaimForYear = useCallback(async (uidStr: string, year: number) => {
    if (!uidStr || uidStr === 'guest' || !Number.isFinite(year)) return;
    const claimedLocalKey = `shop_birthday_claimed_${uidStr}`;
    const localClaimed = safeGetJsonArray<number>(claimedLocalKey, [], (x) => typeof x === 'number' && Number.isFinite(x));
    if (!localClaimed.includes(year)) {
      safeSetItem(claimedLocalKey, JSON.stringify([...localClaimed, year]));
    }

    setUser((prev: any) => {
      if (!prev || String(prev.uid) !== uidStr) return prev;
      const existingYears = Array.isArray(prev.birthdayVoucherClaimedYears)
        ? prev.birthdayVoucherClaimedYears.map((y: any) => Number(y)).filter(Number.isFinite)
        : [];
      if (existingYears.includes(year)) return prev;
      const updated = { ...prev, birthdayVoucherClaimedYears: [...existingYears, year] };
      const safeCust = sanitizeSessionUserForStorage(updated);
      if (safeCust) safeSetItem(CUSTOMER_SESSION_KEY, JSON.stringify(safeCust));
      return updated;
    });

    try {
      await updateDoc(doc(db, "users", uidStr), {
        birthdayVoucherClaimedYears: arrayUnion(year),
        updatedAt: new Date().toISOString()
      });
    } catch {
      /* non-blocking */
    }
  }, []);

  const activeFlyingLetter: PendingGreetingLetter | null = useMemo(() => {
    if (
      !isAuthReady ||
      !user ||
      !user.uid ||
      user.uid === 'guest' ||
      user.portalMode === 'seller' ||
      isShopManager(user) ||
      isAdminView ||
      isSellerLoginView ||
      showLogin ||
      sessionClosedGreetingUid === String(user.uid)
    ) {
      return null;
    }
    const uidStr = String(user.uid);
    const localSeen = safeGetJsonArray<string>(`shop_seen_greetings_${uidStr}`, [], (x) => typeof x === 'string');
    const dbSeen = Array.isArray(user.seenGreetingKeys) ? user.seenGreetingKeys.filter((x: any) => typeof x === 'string') : [];
    const seenKeys = Array.from(new Set([...dbSeen, ...localSeen, ...dismissedGreetingKeys]));

    const localClaimedYears = safeGetJsonArray<number>(
      `shop_birthday_claimed_${uidStr}`,
      [],
      (x) => typeof x === 'number' && Number.isFinite(x)
    );
    const birthdayVoucherCodes = new Set(
      (vouchers || [])
        .filter((v: any) => v && v.targetAudience === 'birthday' && v.code)
        .map((v: any) => String(v.code).trim().toUpperCase())
    );
    const rejoinedMs = user.customerRejoinedAt ? toSafeMs(user.customerRejoinedAt) : 0;
    const orderClaimedYears = (orders || []).reduce<number[]>((acc, o: any) => {
      if (!o || o.isTestOrder || String(o.userId || '') !== uidStr) return acc;
      if (isEffectiveCancelledOrder(o)) return acc;
      const orderMs = toSafeMs(o.createdAt);
      if (rejoinedMs > 0 && orderMs > 0 && orderMs < rejoinedMs) return acc;
      const pCode = String(o.voucherCode || o.customer?.voucher || '').trim().toUpperCase();
      const sCode = String(o.shippingVoucherCode || o.customer?.shippingVoucher || '').trim().toUpperCase();
      if ((pCode && birthdayVoucherCodes.has(pCode)) || (sCode && birthdayVoucherCodes.has(sCode))) {
        const orderDate = toSafeDate(o.createdAt);
        if (orderDate) acc.push(orderDate.getFullYear());
      }
      return acc;
    }, []);
    const claimedBirthdayYears = Array.from(new Set([...localClaimedYears, ...orderClaimedYears]));

    return resolveNextUnseenGreetingLetter({
      user,
      orders,
      vouchers,
      greetingConfig,
      tierThresholds,
      seenKeys,
      claimedBirthdayYears
    });
  }, [
    isAuthReady,
    user,
    isShopManager,
    isAdminView,
    isSellerLoginView,
    showLogin,
    sessionClosedGreetingUid,
    dismissedGreetingKeys,
    orders,
    vouchers,
    greetingConfig,
    tierThresholds
  ]);

  const handleGreetingLetterOpened = useCallback((letter: PendingGreetingLetter) => {
    if (!user?.uid || user.uid === 'guest') return;
    setActiveOpenedLetter(letter);
    if (letter.cardType === 'birthday') {
      const m = letter.greetingKey.match(/^birthday_(\d{4})$/);
      const year = m ? Number(m[1]) : new Date().getFullYear();
      void recordBirthdayVoucherClaimForYear(String(user.uid), year);
    }
  }, [user, recordBirthdayVoucherClaimForYear]);

  const handleCloseFlyingGreetingLetter = useCallback(async (greetingKey: string) => {
    setActiveOpenedLetter(null);
    if (!user?.uid || user.uid === 'guest') return;
    const uidStr = String(user.uid);
    setSessionClosedGreetingUid(uidStr);
    setDismissedGreetingKeys(prev => (prev.includes(greetingKey) ? prev : [...prev, greetingKey]));

    const localKey = `shop_seen_greetings_${uidStr}`;
    const localSeen = safeGetJsonArray<string>(localKey, [], (x) => typeof x === 'string');
    if (!localSeen.includes(greetingKey)) {
      safeSetItem(localKey, JSON.stringify([...localSeen, greetingKey]));
    }

    const birthdayMatch = greetingKey.match(/^birthday_(\d{4})$/);
    if (birthdayMatch) {
      await recordBirthdayVoucherClaimForYear(uidStr, Number(birthdayMatch[1]));
    }

    setUser((prev: any) => {
      if (!prev || String(prev.uid) !== uidStr) return prev;
      const existingSeen = Array.isArray(prev.seenGreetingKeys) ? prev.seenGreetingKeys : [];
      if (existingSeen.includes(greetingKey)) return prev;
      const updated = { ...prev, seenGreetingKeys: [...existingSeen, greetingKey] };
      const safeCust = sanitizeSessionUserForStorage(updated);
      if (safeCust) safeSetItem(CUSTOMER_SESSION_KEY, JSON.stringify(safeCust));
      return updated;
    });

    try {
      await updateDoc(doc(db, "users", uidStr), {
        seenGreetingKeys: arrayUnion(greetingKey),
        updatedAt: new Date().toISOString()
      });
    } catch {
      /* non-blocking */
    }
  }, [user, recordBirthdayVoucherClaimForYear]);

  // If customer is blacklisted with disable_cod action, auto switch payment method from COD to bank
  useEffect(() => {
    if (checkoutBlacklistStatus.isBlacklisted && checkoutBlacklistStatus.action === 'disable_cod' && customerInfo.paymentMethod === 'cod') {
      setCustomerInfo(prev => ({ ...prev, paymentMethod: 'bank' }));
    }
  }, [checkoutBlacklistStatus.isBlacklisted, checkoutBlacklistStatus.action, customerInfo.paymentMethod]);

  const getIcon = (iconName: string) => {
    const props = { className: "w-5 h-5" };
    switch (iconName) {
      case 'Sparkles': return <Sparkles {...props} />;
      case 'PenLine': return <PenLine {...props} />;
      case 'BookOpen': return <BookOpen {...props} />;
      case 'Palette': return <Palette {...props} />;
      case 'Scissors': return <Scissors {...props} />;
      default: return <Sparkles {...props} />;
    }
  };

  const renderSellerSidebar = (isMobile = false) => (
    <div className={`space-y-1.5 text-sm select-none ${isMobile ? 'p-4' : ''}`}>
      {/* 1. Vận chuyển */}
      {(hasPermission('shipping_manage') || hasPermission('shipping_settings')) && (
        <div className="border-b border-gray-100 pb-1.5">
          <div 
            onClick={() => toggleSellerSection('shipping')}
            className="flex items-center justify-between px-3 py-2 rounded-xl cursor-pointer font-bold text-gray-800 hover:bg-gray-100 transition-colors"
          >
            <div className="flex items-center gap-2.5">
              <Truck className="w-4 h-4 text-emerald-600" />
              <span className="font-bold text-xs uppercase tracking-wider text-gray-700">Vận chuyển</span>
            </div>
            <ChevronDown className={`w-3.5 h-3.5 text-gray-400 transition-transform ${sellerOpenSections.shipping ? 'rotate-180' : ''}`} />
          </div>
          {sellerOpenSections.shipping && (
            <div className="ml-6 mt-1 space-y-0.5">
              {hasPermission('shipping_manage') && (
                <button
                  onClick={() => {
                    setAdminTab('shipping_manage');
                    if (isMobile) setMobileSellerSidebarOpen(false);
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                    adminTab === 'shipping_manage' || adminTab === 'shipping' ? 'text-primary-dark font-black bg-primary/10' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50 font-medium'
                  }`}
                >
                  Quản lý vận chuyển
                </button>
              )}
              {hasPermission('shipping_settings') && (
                <button
                  onClick={() => {
                    setAdminTab('shipping_settings');
                    if (isMobile) setMobileSellerSidebarOpen(false);
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                    adminTab === 'shipping_settings' ? 'text-primary-dark font-black bg-primary/10' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50 font-medium'
                  }`}
                >
                  Cài đặt vận chuyển
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* 2. Quản Lý Đơn Hàng */}
      {(hasPermission('orders_all') || hasPermission('mass_ship') || hasPermission('orders_returns')) && (
        <div className="border-b border-gray-100 pb-1.5">
          <div 
            onClick={() => toggleSellerSection('orders')}
            className="flex items-center justify-between px-3 py-2 rounded-xl cursor-pointer font-bold text-gray-800 hover:bg-gray-100 transition-colors"
          >
            <div className="flex items-center gap-2.5">
              <Package className="w-4 h-4 text-blue-600" />
              <span className="font-bold text-xs uppercase tracking-wider text-gray-700">Quản Lý Đơn Hàng</span>
            </div>
            <ChevronDown className={`w-3.5 h-3.5 text-gray-400 transition-transform ${sellerOpenSections.orders ? 'rotate-180' : ''}`} />
          </div>
          {sellerOpenSections.orders && (
            <div className="ml-6 mt-1 space-y-0.5">
              {hasPermission('orders_all') && (
                <button
                  onClick={() => {
                    setAdminTab('orders');
                    setAdminReturnTab('orders');
                    setSelectedOrderStatus('Tất cả');
                    if (isMobile) setMobileSellerSidebarOpen(false);
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                    adminTab === 'orders' && adminReturnTab === 'orders' && selectedOrderStatus === 'Tất cả' ? 'text-primary-dark font-black bg-primary/10' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50 font-medium'
                  }`}
                >
                  Tất cả ({activeOrdersForAdmin.length})
                </button>
              )}
              {hasPermission('mass_ship') && (
                <button
                  onClick={() => {
                    setAdminTab('mass_ship');
                    if (isMobile) setMobileSellerSidebarOpen(false);
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer flex items-center justify-between ${
                    adminTab === 'mass_ship' ? 'text-primary-dark font-black bg-primary/10' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50 font-medium'
                  }`}
                >
                  <span>Giao Hàng Loạt</span>
                  <span className="px-1.5 py-0.2 rounded-full bg-orange-100 text-[#ee4d2d] text-[10px] font-black">
                    Mới
                  </span>
                </button>
              )}
              {hasPermission('orders_returns') && (
                <button
                  onClick={() => {
                    setAdminTab('orders');
                    setAdminReturnTab('returns');
                    if (isMobile) setMobileSellerSidebarOpen(false);
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer flex items-center justify-between ${
                    adminTab === 'orders' && adminReturnTab === 'returns' ? 'text-primary-dark font-black bg-primary/10' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50 font-medium'
                  }`}
                >
                  <span>Trả Hàng / Hoàn Tiền / Đơn Hủy</span>
                  {(returnRequests.length > 0 || activeOrdersForAdmin.filter(isEffectiveCancelledOrder).length > 0) && (
                    <span className="px-1.5 py-0.5 rounded-full bg-red-100 text-red-600 text-[10px] font-black">
                      {returnRequests.length + activeOrdersForAdmin.filter(isEffectiveCancelledOrder).length}
                    </span>
                  )}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* 3. Quản Lý Sản Phẩm & Tồn Kho */}
      {(hasPermission('products_list') || hasPermission('inventory') || hasPermission('categories')) && (
        <div className="border-b border-gray-100 pb-1.5">
          <div 
            onClick={() => toggleSellerSection('products')}
            className="flex items-center justify-between px-3 py-2 rounded-xl cursor-pointer font-bold text-gray-800 hover:bg-gray-100 transition-colors"
          >
            <div className="flex items-center gap-2.5">
              <ShoppingBag className="w-4 h-4 text-amber-600" />
              <span className="font-bold text-xs uppercase tracking-wider text-gray-700">Quản Lý Sản Phẩm</span>
            </div>
            <ChevronDown className={`w-3.5 h-3.5 text-gray-400 transition-transform ${sellerOpenSections.products ? 'rotate-180' : ''}`} />
          </div>
          {sellerOpenSections.products && (
            <div className="ml-6 mt-1 space-y-0.5">
              {hasPermission('products_list') && (
                <button
                  onClick={() => {
                    setAdminTab('products');
                    setEditingProduct(null);
                    if (isMobile) setMobileSellerSidebarOpen(false);
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                    adminTab === 'products' && !editingProduct ? 'text-[#ee4d2d] font-black bg-orange-50' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50 font-medium'
                  }`}
                >
                  Tất Cả Sản Phẩm
                </button>
              )}
              {hasPermission('inventory') && (
                <button
                  onClick={() => {
                    setAdminTab('inventory');
                    setEditingProduct(null);
                    if (isMobile) setMobileSellerSidebarOpen(false);
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                    adminTab === 'inventory' ? 'text-[#ee4d2d] font-black bg-orange-50' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50 font-medium'
                  }`}
                >
                  Quản Lý Tồn Kho
                </button>
              )}
              {hasPermission('categories') && (
                <button
                  onClick={() => {
                    setAdminTab('categories');
                    if (isMobile) setMobileSellerSidebarOpen(false);
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                    adminTab === 'categories' ? 'text-primary-dark font-black bg-primary/10' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50 font-medium'
                  }`}
                >
                  Danh Mục Sản Phẩm ({categories.length})
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* 4. Ưu Đãi & Flash Sale */}
      {(hasPermission('promotions') || hasPermission('flash_sale')) && (
        <div className="border-b border-gray-100 pb-1.5">
          <div 
            onClick={() => toggleSellerSection('marketing')}
            className="flex items-center justify-between px-3 py-2 rounded-xl cursor-pointer font-bold text-gray-800 hover:bg-gray-100 transition-colors"
          >
            <div className="flex items-center gap-2.5">
              <Zap className="w-4 h-4 text-rose-500 fill-rose-500/20" />
              <span className="font-bold text-xs uppercase tracking-wider text-gray-700">Ưu Đãi & Flash Sale</span>
            </div>
            <ChevronDown className={`w-3.5 h-3.5 text-gray-400 transition-transform ${sellerOpenSections.marketing ? 'rotate-180' : ''}`} />
          </div>
          {sellerOpenSections.marketing && (
            <div className="ml-6 mt-1 space-y-0.5">
              {hasPermission('promotions') && (
                <button
                  onClick={() => {
                    setAdminTab('promotions');
                    if (isMobile) setMobileSellerSidebarOpen(false);
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer flex items-center justify-between ${
                    adminTab === 'promotions' ? 'text-primary-dark font-black bg-primary/10' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50 font-medium'
                  }`}
                >
                  <span>Ưu Đãi & Khuyến Mãi</span>
                  <span className="text-[10px] px-1.5 py-0.2 bg-rose-100 text-rose-600 rounded-full font-bold">{vouchers.length}</span>
                </button>
              )}
              {hasPermission('flash_sale') && (
                <button
                  onClick={() => {
                    setAdminTab('flash_sale');
                    if (isMobile) setMobileSellerSidebarOpen(false);
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer flex items-center justify-between ${
                    adminTab === 'flash_sale' ? 'text-primary-dark font-black bg-primary/10' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50 font-medium'
                  }`}
                >
                  <span>Flash Sale ⚡</span>
                  <span className="text-[10px] px-1.5 py-0.2 bg-red-100 text-red-600 rounded-full font-bold">{configuredFlashSaleProductCount}</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* 5. Quản Lý Khách Hàng (Tách riêng) */}
      {(isShopAdmin(user) || hasPermission('customer_mgmt_accounts') || hasPermission('customer_mgmt_tiers') || hasPermission('customer_mgmt_coins') || hasPermission('customer_mgmt_fraud')) && (
        <div className="border-b border-gray-100 pb-1.5">
          <div 
            onClick={() => toggleSellerSection('crm_mgmt')}
            className="flex items-center justify-between px-3 py-2 rounded-xl cursor-pointer font-bold text-gray-800 hover:bg-gray-100 transition-colors"
          >
            <div className="flex items-center gap-2.5">
              <Users className="w-4 h-4 text-pink-600" />
              <span className="font-bold text-xs uppercase tracking-wider text-gray-700">Quản Lý Khách Hàng</span>
            </div>
            <ChevronDown className={`w-3.5 h-3.5 text-gray-400 transition-transform ${sellerOpenSections.crm_mgmt ? 'rotate-180' : ''}`} />
          </div>
          {sellerOpenSections.crm_mgmt && (
            <div className="ml-6 mt-1 space-y-0.5">
              {(isShopAdmin(user) || hasPermission('customer_mgmt_accounts')) && (
                <button
                  onClick={() => {
                    setAdminTab('customer_mgmt_accounts');
                    if (isMobile) setMobileSellerSidebarOpen(false);
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer flex items-center justify-between ${
                    adminTab === 'customer_mgmt_accounts'
                      ? 'text-primary-dark font-black bg-primary/10'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50 font-medium'
                  }`}
                >
                  <span>Tài Khoản Khách Hàng</span>
                </button>
              )}
              {(isShopAdmin(user) || hasPermission('customer_mgmt_tiers')) && (
                <button
                  onClick={() => {
                    setAdminTab('customer_mgmt_tiers');
                    if (isMobile) setMobileSellerSidebarOpen(false);
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer flex items-center justify-between ${
                    adminTab === 'customer_mgmt_tiers' || adminTab === 'customer_mgmt'
                      ? 'text-primary-dark font-black bg-primary/10'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50 font-medium'
                  }`}
                >
                  <span>Hạng Thành Viên Khách Hàng</span>
                </button>
              )}
              {(isShopAdmin(user) || hasPermission('customer_mgmt_coins')) && (
                <button
                  onClick={() => {
                    setAdminTab('customer_mgmt_coins');
                    if (isMobile) setMobileSellerSidebarOpen(false);
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer flex items-center justify-between ${
                    adminTab === 'customer_mgmt_coins'
                      ? 'text-primary-dark font-black bg-primary/10'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50 font-medium'
                  }`}
                >
                  <span>Quản Lý Điểm Tích Xu</span>
                </button>
              )}
              {(isShopAdmin(user) || hasPermission('customer_mgmt_fraud')) && (
                <button
                  onClick={() => {
                    setAdminTab('customer_mgmt_fraud');
                    if (isMobile) setMobileSellerSidebarOpen(false);
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer flex items-center justify-between ${
                    adminTab === 'customer_mgmt_fraud'
                      ? 'text-primary-dark font-black bg-primary/10'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50 font-medium'
                  }`}
                >
                  <span>Nghi Vấn Gian Lận &amp; Boom Hàng</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* 6. Chăm Sóc Khách Hàng (CSKH) (Tách riêng) */}
      {(isShopAdmin(user) || hasPermission('customer_service_reviews') || hasPermission('customer_service_cards')) && (
        <div className="border-b border-gray-100 pb-1.5">
          <div 
            onClick={() => toggleSellerSection('crm_care')}
            className="flex items-center justify-between px-3 py-2 rounded-xl cursor-pointer font-bold text-gray-800 hover:bg-gray-100 transition-colors"
          >
            <div className="flex items-center gap-2.5">
              <HeartHandshake className="w-4 h-4 text-purple-600" />
              <span className="font-bold text-xs uppercase tracking-wider text-gray-700">Chăm Sóc Khách Hàng (CSKH)</span>
            </div>
            <ChevronDown className={`w-3.5 h-3.5 text-gray-400 transition-transform ${sellerOpenSections.crm_care ? 'rotate-180' : ''}`} />
          </div>
          {sellerOpenSections.crm_care && (
            <div className="ml-6 mt-1 space-y-0.5">
              {(isShopAdmin(user) || hasPermission('customer_service_reviews')) && (
                <button
                  onClick={() => {
                    setAdminTab('customer_service_reviews');
                    if (isMobile) setMobileSellerSidebarOpen(false);
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer flex items-center justify-between ${
                    adminTab === 'customer_service_reviews' || adminTab === 'customer_service'
                      ? 'text-primary-dark font-black bg-primary/10'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50 font-medium'
                  }`}
                >
                  <span>Trả Lời Đánh Giá Của Khách</span>
                </button>
              )}
              {(isShopAdmin(user) || hasPermission('customer_service_cards')) && (
                <button
                  onClick={() => {
                    setAdminTab('customer_service_cards');
                    if (isMobile) setMobileSellerSidebarOpen(false);
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer flex items-center justify-between ${
                    adminTab === 'customer_service_cards'
                      ? 'text-primary-dark font-black bg-primary/10'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50 font-medium'
                  }`}
                >
                  <span>Quản Lý Thiệp Mừng Online</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* 7. Tài Chính */}
      {(hasPermission('stats') || hasPermission('finance_payments')) && (
        <div className="border-b border-gray-100 pb-1.5">
          <div 
            onClick={() => toggleSellerSection('finance')}
            className="flex items-center justify-between px-3 py-2 rounded-xl cursor-pointer font-bold text-gray-800 hover:bg-gray-100 transition-colors"
          >
            <div className="flex items-center gap-2.5">
              <CreditCard className="w-4 h-4 text-emerald-600" />
              <span className="font-bold text-xs uppercase tracking-wider text-gray-700">Tài Chính</span>
            </div>
            <ChevronDown className={`w-3.5 h-3.5 text-gray-400 transition-transform ${sellerOpenSections.finance ? 'rotate-180' : ''}`} />
          </div>
          {sellerOpenSections.finance && (
            <div className="ml-6 mt-1 space-y-0.5">
              {hasPermission('stats') && (
                <button
                  onClick={() => {
                    setAdminTab('stats');
                    if (isMobile) setMobileSellerSidebarOpen(false);
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                    adminTab === 'stats' ? 'text-primary-dark font-black bg-primary/10' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50 font-medium'
                  }`}
                >
                  Doanh Thu
                </button>
              )}
              {hasPermission('finance_payments') && (
                <button
                  onClick={() => {
                    setAdminTab('finance_payments');
                    if (isMobile) setMobileSellerSidebarOpen(false);
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                    adminTab === 'finance_payments' ? 'text-primary-dark font-black bg-primary/10' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50 font-medium'
                  }`}
                >
                  Thiết Lập Thanh Toán
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* 8. Quản lý và phân quyền nhân viên (Không có mục con) */}
      {(isShopAdmin(user) || hasPermission('staff')) && (
        <div className="border-b border-gray-100 pb-1.5">
          <button
            type="button"
            onClick={() => {
              setAdminTab('staff');
              fetchStaffList();
              if (isMobile) setMobileSellerSidebarOpen(false);
            }}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-xl cursor-pointer transition-colors ${
              adminTab === 'staff' || adminTab === 'staff_management' || adminTab === 'staff_permissions'
                ? 'text-purple-700 bg-purple-50 font-black'
                : 'text-gray-800 hover:bg-gray-100 font-bold'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Users className="w-4 h-4 text-purple-600" />
              <span className="font-bold text-xs uppercase tracking-wider text-gray-700">Phân quyền nhân viên</span>
            </div>
            <div className="flex items-center gap-1.5">
              {isShopAdmin(user) && staffPasswordResetRequests.filter(r => r.status === 'pending').length > 0 && (
                <span
                  title="Yêu cầu khôi phục mật khẩu nhân viên đang chờ duyệt"
                  className="text-[10px] px-2 py-0.5 bg-amber-500 text-white rounded-full font-black animate-pulse"
                >
                  {staffPasswordResetRequests.filter(r => r.status === 'pending').length}
                </span>
              )}
              <span className="text-[10px] px-2 py-0.5 bg-purple-100 text-purple-700 rounded-full font-bold">
                {staffList.length}
              </span>
            </div>
          </button>
        </div>
      )}

      {/* 9. Thiết Lập Shop */}
      {(isShopAdmin(user) || hasPermission('settings_info') || hasPermission('settings_appearance')) && (
        <div>
          <div 
            onClick={() => toggleSellerSection('shop')}
            className="flex items-center justify-between px-3 py-2 rounded-xl cursor-pointer font-bold text-gray-800 hover:bg-gray-100 transition-colors"
          >
            <div className="flex items-center gap-2.5">
              <Settings className="w-4 h-4 text-gray-600" />
              <span className="font-bold text-xs uppercase tracking-wider text-gray-700">Thiết Lập</span>
            </div>
            <ChevronDown className={`w-3.5 h-3.5 text-gray-400 transition-transform ${sellerOpenSections.shop ? 'rotate-180' : ''}`} />
          </div>
          {sellerOpenSections.shop && (
            <div className="ml-6 mt-1 space-y-0.5">
              {(isShopAdmin(user) || hasPermission('settings_info')) && (
                <button
                  onClick={() => {
                    setAdminTab('settings_info');
                    setShopSettingsTab('store_info');
                    if (isMobile) setMobileSellerSidebarOpen(false);
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                    adminTab === 'settings_info' || (adminTab === 'settings' && shopSettingsTab === 'store_info')
                      ? 'text-primary-dark font-black bg-primary/10'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50 font-medium'
                  }`}
                >
                  Thông tin cửa hàng
                </button>
              )}
              {(isShopAdmin(user) || hasPermission('settings_appearance')) && (
                <button
                  onClick={() => {
                    setAdminTab('settings_appearance');
                    setShopSettingsTab('appearance');
                    if (isMobile) setMobileSellerSidebarOpen(false);
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                    adminTab === 'settings_appearance' || (adminTab === 'settings' && shopSettingsTab === 'appearance')
                      ? 'text-primary-dark font-black bg-primary/10'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50 font-medium'
                  }`}
                >
                  Cài đặt giao diện
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className={isAdminView ? "min-h-screen bg-[#f6f6f6] font-sans text-gray-800" : "min-h-screen flex flex-col font-sans bg-[#fffcfd] selection:bg-primary/30 selection:text-primary-dark relative overflow-x-clip"}>
      {connectionError && (
        <div className="bg-red-50 border-b border-red-200 px-4 py-2.5 text-center text-xs font-bold text-red-700 flex items-center justify-center gap-3 z-50">
          <span>{connectionError}</span>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-3 py-1 bg-red-600 text-white rounded-full text-[11px] font-black hover:bg-red-700 transition cursor-pointer"
          >
            Thử lại
          </button>
        </div>
      )}
      {isAdminView && (!isAuthReady || !isShopManager(user)) ? (
        <div className="min-h-screen flex items-center justify-center p-6">
          <PanelLoadingFallback />
        </div>
      ) : isAdminView && isShopManager(user) ? (
        <div className="min-h-screen bg-[#f6f6f6] pb-16">
          {/* Top Bar for Seller Center */}
          <header className="sticky top-0 z-40 bg-white border-b border-gray-200 shadow-2xs">
            <div className="max-w-[1600px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
              {/* Left */}
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileSellerSidebarOpen(!mobileSellerSidebarOpen)}
                  className="lg:hidden p-2 text-gray-600 hover:text-gray-900 rounded-xl hover:bg-gray-100 transition-colors"
                  aria-label="Mở menu kênh người bán"
                >
                  <Menu className="w-5 h-5" />
                </button>
                <div 
                  className="flex items-center gap-3 cursor-pointer select-none"
                  onClick={() => {
                    setAdminTab(getFirstPermittedAdminTab(user));
                    setAdminReturnTab('orders');
                    setSelectedOrderStatus('Tất cả');
                  }}
                >
                  <div className="w-9 h-9 bg-primary/10 rounded-xl flex items-center justify-center p-1.5 border border-primary/20">
                    <img 
                      src={cleanImageUrl(settings.logo)} 
                      alt="Logo" 
                      className="w-full h-full object-contain"
                      onError={(e) => (e.target as HTMLImageElement).src = "https://picsum.photos/seed/pink-logo/200/200"}
                    />
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-base sm:text-lg font-black text-gray-900 tracking-tight">Shop Sinh Viên</span>
                    <span className="hidden sm:inline-block border-l-2 border-gray-300 pl-2 text-sm font-black text-primary-dark">
                      Kênh Quản Trị Cửa Hàng
                    </span>
                  </div>
                </div>
              </div>

              {/* Right */}
              <div className="flex items-center gap-2.5 sm:gap-4">
                {/* Admin - Quản trị viên (Chủ shop) dropdown */}
                <div className="relative seller-admin-menu-container">
                  <button
                    type="button"
                    onClick={() => setSellerAdminMenuOpen(!sellerAdminMenuOpen)}
                    className="flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-gray-50 hover:bg-gray-100 border border-gray-200 cursor-pointer transition-colors shadow-2xs group"
                    title="Menu tài khoản Quản trị viên (Chủ shop)"
                  >
                    <div className="w-7 h-7 rounded-full bg-primary/20 text-primary-dark flex items-center justify-center font-black text-xs overflow-hidden shrink-0">
                      {user?.avatar ? (
                        <img src={user.avatar} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                      ) : (
                        user?.name?.charAt(0)?.toUpperCase() || 'A'
                      )}
                    </div>
                    <div className="hidden md:block text-left text-xs leading-tight">
                      <p className="font-bold text-gray-900 max-w-[140px] truncate">{user?.name || (isShopAdmin(user) ? 'Quản trị viên' : 'Nhân viên')}</p>
                      <p className="text-[10px] font-black text-primary-dark">
                        {isShopAdmin(user) ? '👑 Quản trị viên (Chủ shop)' : '💼 Nhân viên cửa hàng'}
                      </p>
                    </div>
                    <ChevronDown className={`w-3.5 h-3.5 text-gray-400 group-hover:text-gray-600 transition-transform ${sellerAdminMenuOpen ? 'rotate-180' : ''}`} />
                  </button>

                  <AnimatePresence>
                    {sellerAdminMenuOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 8, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 8, scale: 0.95 }}
                        className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-xl border border-gray-200 p-2 z-50 overflow-hidden"
                      >
                        <div className="px-3 py-2 border-b border-gray-100 mb-1">
                          <p className="text-xs font-black text-gray-900 truncate">{user?.name || (isShopAdmin(user) ? 'Quản trị viên' : 'Nhân viên')}</p>
                          <span className="inline-block mt-1 px-2 py-0.5 bg-primary/10 text-primary-dark rounded-md font-bold text-[10px]">
                            {isShopAdmin(user) ? '👑 Quản trị viên (Chủ shop)' : '💼 Nhân viên cửa hàng'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSellerAdminMenuOpen(false);
                            setShowLogoutConfirmModal(true);
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold text-red-600 hover:bg-red-50 transition-colors text-left cursor-pointer"
                        >
                          <LogOut className="w-4 h-4 text-red-500" />
                          <span>Đăng xuất</span>
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </header>

          {/* Mobile Drawer */}
          <AnimatePresence>
            {mobileSellerSidebarOpen && (
              <div className="fixed inset-0 z-50 lg:hidden flex">
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setMobileSellerSidebarOpen(false)}
                  className="fixed inset-0 bg-black/50 backdrop-blur-xs"
                />
                <motion.div 
                  initial={{ x: -280 }}
                  animate={{ x: 0 }}
                  exit={{ x: -280 }}
                  transition={{ type: "spring", damping: 25, stiffness: 250 }}
                  className="relative w-72 max-w-[85vw] bg-white h-full shadow-2xl overflow-y-auto flex flex-col z-10"
                >
                  <div className="p-4 border-b border-gray-100 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-black text-gray-900 text-sm">Danh mục Quản trị</span>
                    </div>
                    <button 
                      onClick={() => setMobileSellerSidebarOpen(false)}
                      className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                  <div className="flex-1 overflow-y-auto">
                    {renderSellerSidebar(true)}
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>

          {/* Main 2-Column Body */}
          <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-6 flex gap-6 items-start">
            {/* Desktop Left Sidebar */}
            <aside className="w-64 shrink-0 bg-white border border-gray-200 rounded-2xl p-3 shadow-2xs sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto hidden lg:block">
              {renderSellerSidebar(false)}
            </aside>

            {/* Right Main Content */}
            <main className="flex-1 min-w-0">
              <Suspense fallback={<PanelLoadingFallback />}>
              {!isAuthReady && !user ? (
                <PanelLoadingFallback />
              ) : isAuthReady && !isShopManager(user) ? (
                <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center space-y-4 shadow-sm">
                  <div className="w-14 h-14 rounded-2xl bg-pink-50 text-pink-600 flex items-center justify-center mx-auto text-2xl border border-pink-200">
                    🛍️
                  </div>
                  <h3 className="text-base font-bold text-gray-900">
                    Vui lòng đăng nhập tài khoản Quản trị viên hoặc Nhân viên
                  </h3>
                  <p className="text-xs text-gray-500 max-w-md mx-auto">
                    Phiên làm việc Kênh Quản Trị đã kết thúc hoặc tài khoản hiện tại chưa có quyền quản trị.
                  </p>
                  <div className="flex flex-wrap justify-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => navigateToCustomerHome()}
                      className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition cursor-pointer"
                    >
                      Quay lại trang mua sắm
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigateToSellerLogin({ clearError: true });
                      }}
                      className="px-5 py-2.5 bg-primary-dark hover:bg-primary-dark/90 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
                    >
                      Đăng nhập Kênh Người Bán
                    </button>
                  </div>
                </div>
              ) : !isShopAdmin(user) && (user?.isLocked === true || (user?.status || '').toLowerCase() === 'locked' || isUserRoleGroupLocked(user)) ? (
                <div className="bg-white rounded-2xl border border-red-200 p-10 text-center space-y-4 shadow-sm">
                  <div className="w-16 h-16 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto text-3xl border border-red-200 shadow-xs">
                    🔒
                  </div>
                  <h3 className="text-lg font-bold text-gray-900">
                    {user?.isLocked || (user?.status || '').toLowerCase() === 'locked' 
                      ? "Tài khoản nhân viên của bạn đã bị khóa" 
                      : "Nhóm quyền của bạn đang bị tạm khóa"}
                  </h3>
                  <p className="text-xs sm:text-sm text-gray-600 max-w-md mx-auto leading-relaxed">
                    {user?.isLocked || (user?.status || '').toLowerCase() === 'locked'
                      ? "Tài khoản của bạn đã bị Quản trị viên tạm khóa quyền truy cập. Bạn không thể thực hiện các thao tác quản trị trên hệ thống lúc này."
                      : `Nhóm quyền "${user?.staffRole}" hiện đang bị Quản trị viên tạm khóa. Tất cả thành viên trực thuộc nhóm tạm thời không thể thao tác.`}
                  </p>
                  <p className="text-xs text-gray-400">
                    Vui lòng liên hệ Chủ cửa hàng (Admin) để biết thêm chi tiết và mở khóa tài khoản.
                  </p>
                  <div className="pt-2 flex justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        navigateToCustomerHome();
                      }}
                      className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition cursor-pointer"
                    >
                      Quay lại trang mua sắm
                    </button>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
                    >
                      Đăng xuất
                    </button>
                  </div>
                </div>
              ) : !isTabPermitted(adminTab) ? (
                <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center space-y-4 shadow-sm">
                  <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto text-2xl border border-amber-200">
                    🔒
                  </div>
                  <h3 className="text-base font-bold text-gray-900">
                    Không có quyền truy cập chức năng này
                  </h3>
                  <p className="text-xs text-gray-500 max-w-md mx-auto">
                    Tài khoản nhân viên của bạn chưa được cấp quyền xem hoặc thao tác trên phân hệ này. Vui lòng liên hệ Quản trị viên cửa hàng để được cấu hình quyền hạn phù hợp.
                  </p>
                  <button
                    type="button"
                    onClick={() => setAdminTab(getFirstPermittedAdminTab(user))}
                    className="px-5 py-2.5 bg-primary-dark hover:bg-primary-dark/90 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <span>Quay về phân hệ được phân quyền</span>
                  </button>
                </div>
              ) : adminTab === 'orders' ? (
                <div className="space-y-6">
                  {adminReturnTab === 'orders' ? (
                    <ShopeeOrderManagement
                      orders={activeOrdersForAdmin}
                      onUpdateOrderStatus={handleUpdateOrderStatus}
                      onOpenOrderDetail={(ord) => setOrderDetail(ord)}
                      shippingConfig={shippingConfig}
                      initialTab={selectedOrderStatus}
                      onNavigateToReturns={() => setAdminReturnTab('returns')}
                      onNavigateToMassShip={() => setAdminTab('mass_ship')}
                      canEdit={hasModuleAction('orders_all', 'edit')}
                    />
                  ) : (
                    <ShopeeReturnsAndCancellations
                      orders={activeOrdersForAdmin}
                      returnRequests={returnRequests}
                      onUpdateOrderStatus={handleUpdateOrderStatus}
                      onUpdateReturnRequest={handleUpdateReturnRequest}
                      onOpenOrderDetail={(ord) => setOrderDetail(ord)}
                      showAlert={showAlert}
                      canEdit={hasModuleAction('orders_returns', 'edit')}
                    />
                  )}
                </div>
              ) : adminTab === 'mass_ship' ? (
            <ShopeeMassShipManager
              orders={activeOrdersForAdmin}
              onUpdateOrderStatus={handleUpdateOrderStatus}
              onOpenOrderDetail={(ord) => setOrderDetail(ord)}
              shippingConfig={shippingConfig}
              onSaveShippingConfig={(cfg) => handleSaveShippingConfig(cfg, { fromMassShip: true })}
              onNavigateToShippingSettings={() => {
                setAdminTab('shipping_settings');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              showAlert={showAlert}
              canEdit={hasModuleAction('mass_ship', 'edit')}
              canDelete={hasModuleAction('mass_ship', 'delete')}
            />
          ) : adminTab === 'promotions' ? (
        <ShopeePromotionsManager
          vouchers={vouchers}
          categories={effectiveCategories}
          onSaveVoucher={handleSavePromotionVoucher}
          onDeleteVoucher={handleDeleteVoucher}
          onToggleVoucherStatus={handleToggleVoucherStatus}
          showAlert={showAlert}
          canCreate={hasModuleAction('promotions', 'create')}
          canEdit={hasModuleAction('promotions', 'edit')}
          canDelete={hasModuleAction('promotions', 'delete')}
        />
      ) : adminTab === 'flash_sale' ? (
        <ShopeeFlashSaleManager
          products={hasLoadedProducts && liveProducts.length > 0 ? liveProducts : PRODUCTS}
          categories={effectiveCategories}
          flashSales={flashSales}
          flashSaleConfig={flashSaleConfig}
          onSaveConfig={handleSaveFlashSaleConfig}
          onAddFlashSale={handleAddFlashSale}
          onUpdateFlashSale={handleUpdateFlashSaleItem}
          onDeleteFlashSale={handleDeleteFlashSale}
          onSyncDefaults={handleSyncDefaultFlashSales}
          showAlert={showAlert}
          canCreate={hasModuleAction('flash_sale', 'create')}
          canEdit={hasModuleAction('flash_sale', 'edit')}
          canDelete={hasModuleAction('flash_sale', 'delete')}
        />
      ) : adminTab === 'stats' ? (
        <RevenueReportManager
          orders={activeOrdersForAdmin}
          products={hasLoadedProducts && liveProducts.length > 0 ? liveProducts : PRODUCTS}
          categories={effectiveCategories}
          staffList={staffList}
          activityLogs={staffActivityLogs}
          currentUser={user}
        />
      ) : (adminTab as string) === 'legacy_stats' ? (
            <LegacyStatsPanel
              orders={activeOrdersForAdmin}
              statsPeriod={statsPeriod}
              setStatsPeriod={setStatsPeriod}
              onNavigateToOrders={() => setAdminTab('orders')}
            />
          ) : adminTab === 'products' ? (
            <ShopeeProductList
              products={liveProducts}
              categories={categories}
              orders={activeOrdersForAdmin}
              onEditProduct={(p) => setEditingProduct(p)}
              onDeleteProduct={handleDeleteProduct}
              onAddNewProduct={() => {
                if (!hasModuleAction('products_list', 'create')) return;
                const firstCat = categories.find(c => c.id !== 'all');
                setEditingProduct({
                  name: "",
                  price: 0,
                  category: firstCat?.id || "tool",
                  categoryPath: "...",
                  image: "https://images.unsplash.com/photo-1586075010923-2dd4570fb338?w=500",
                  images: ["https://images.unsplash.com/photo-1586075010923-2dd4570fb338?w=500"],
                  description: "",
                  condition: "new",
                  totalStock: 0,
                  sku: "SP" + Math.floor(1000 + Math.random() * 9000),
                  rating: 5,
                  reviews: 0
                });
              }}
              onUpdateProduct={handleQuickUpdateProduct}
              canCreate={hasModuleAction('products_list', 'create')}
              canEdit={hasModuleAction('products_list', 'edit')}
              canDelete={hasModuleAction('products_list', 'delete')}
            />
          ) : adminTab === 'inventory' ? (
            <ShopeeInventoryManager
              products={hasLoadedProducts && liveProducts.length > 0 ? liveProducts : PRODUCTS}
              categories={categories}
              onUpdateProductStock={handleUpdateProductStock}
              onUpdateProduct={handleQuickUpdateProduct}
              onEditProduct={(p) => setEditingProduct(p)}
              showAlert={showAlert}
              canEdit={hasModuleAction('inventory', 'edit')}
              canEditProduct={hasModuleAction('products_list', 'edit')}
            />
          ) : (adminTab === 'settings' || adminTab === 'settings_info' || adminTab === 'settings_appearance') ? (
            <div className="max-w-4xl mx-auto space-y-12">
              {!isSettingsLoaded ? (
                <div className="bg-white p-20 rounded-[3rem] shadow-sm border-2 border-primary-light/20 flex flex-col items-center justify-center gap-6">
                  <div className="w-16 h-16 border-4 border-primary-light border-t-primary rounded-full animate-spin"></div>
                  <p className="text-gray-500 font-black animate-pulse">Đang tải cài đặt hệ thống... 🐾</p>
                </div>
              ) : (() => {
                const canEditCurrentSettings =
                  adminTab === 'settings_appearance' || (adminTab === 'settings' && shopSettingsTab === 'appearance')
                    ? hasModuleAction('settings_appearance', 'edit')
                    : hasModuleAction('settings_info', 'edit');
                return (
                <div className="bg-white p-10 rounded-[3rem] shadow-sm border-2 border-primary-light/20">
                  {!canEditCurrentSettings && (
                    <div className="mb-6 px-4 py-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-800">
                      Chế độ chỉ xem: Bạn chỉ có quyền xem mục cài đặt này và không thể chỉnh sửa hoặc lưu thay đổi.
                    </div>
                  )}
                  {/* Section Title Header based on active setting item */}
                  {((adminTab === 'settings_info') || (adminTab === 'settings' && shopSettingsTab === 'store_info')) ? (
                    <div className="border-b border-gray-100 pb-5 mb-8">
                      <h3 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight flex items-center gap-2.5">
                        <Store className="w-6 h-6 text-primary-dark" />
                        Thông Tin Cửa Hàng
                      </h3>
                      <p className="text-xs sm:text-sm text-gray-500 font-medium mt-1">
                        Quản lý liên kết mạng xã hội, hotline, địa chỉ và trung tâm hỗ trợ khách hàng.
                      </p>
                    </div>
                  ) : (
                    <div className="border-b border-gray-100 pb-5 mb-8">
                      <h3 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight flex items-center gap-2.5">
                        <Sparkles className="w-6 h-6 text-primary-dark" />
                        Cài Đặt Giao Diện
                      </h3>
                      <p className="text-xs sm:text-sm text-gray-500 font-medium mt-1">
                        Tùy chỉnh logo, linh vật mascot Pink Panther và banner nhận diện thương hiệu của shop.
                      </p>
                    </div>
                  )}

                  <fieldset disabled={!canEditCurrentSettings} className="space-y-10 border-0 p-0 m-0 min-w-0">
                    {(adminTab === 'settings_appearance' || (adminTab !== 'settings_info' && shopSettingsTab === 'appearance')) && (
                      <div className="space-y-10">
                    {/* Debug Info for Admin */}
                    <div className="bg-blue-50 p-4 rounded-2xl text-[10px] font-mono text-blue-600 flex justify-between items-center">
                      <span>ADMIN DEBUG: {user?.email} | Role: {user?.role}</span>
                      <span className="bg-blue-200 px-2 py-0.5 rounded-full">Verified: {user?.emailVerified ? 'YES' : 'NO'}</span>
                    </div>

                    {/* Logo Upload */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
                    <div className="space-y-2">
                      <label className="text-xs font-black text-gray-400 uppercase tracking-widest">Logo cửa hàng</label>
                      <p className="text-sm text-gray-500 font-medium">Logo hiển thị trên thanh điều hướng và các trang chính.</p>
                      <div className="mt-4 flex items-center gap-6">
                        <div className="w-24 h-24 bg-white rounded-3xl border-2 border-primary-light shadow-sm flex items-center justify-center overflow-hidden relative group transition-all hover:shadow-md">
                          {isUploading ? (
                            <div className="w-full h-full flex items-center justify-center bg-gray-50">
                              <Sparkles className="w-6 h-6 text-primary-dark animate-spin" />
                            </div>
                          ) : (
                            <>
                              <img src={cleanImageUrl(settings.logo)} className="w-full h-full object-contain p-3" referrerPolicy="no-referrer" onError={(e) => (e.target as HTMLImageElement).src = 'https://picsum.photos/seed/hanachibi/200/200'} />
                              {canEditCurrentSettings && (
                                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                  <Upload className="w-6 h-6 text-white" />
                                </div>
                              )}
                            </>
                          )}
                            <input 
                              type="file" 
                              accept="image/*"
                              disabled={!canEditCurrentSettings || isUploading}
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  setIsUploading(true);
                                  try {
                                    const imageUrl = await uploadImage(file, "settings");
                                    await updateSettings({ logo: imageUrl });
                                    showAlert("Tải logo thành công! ✨", "success");
                                  } catch (error) {
                                    handleFirestoreError(error, OperationType.WRITE, "settings");
                                  } finally {
                                    setIsUploading(false);
                                  }
                                }
                              }}
                              className="absolute inset-0 opacity-0 cursor-pointer"
                            />
                        </div>
                        <input 
                          value={settings.logo}
                          onChange={e => setSettings(prev => ({...prev, logo: e.target.value}))}
                          className="flex-grow px-6 py-4 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-primary-light outline-none font-bold"
                          placeholder="Link logo..."
                        />
                      </div>
                    </div>
                  </div>

                  <hr className="border-gray-50" />

                  {/* Unauthenticated / Login Banner */}
                  <div className="space-y-6">
                    <div className="space-y-2">
                      <label className="text-xs font-black text-gray-400 uppercase tracking-widest">Banner trang chưa đăng nhập</label>
                      <p className="text-sm text-gray-500 font-medium">Hình ảnh và slogan hiển thị trên trang chủ khi khách hàng chưa đăng nhập tài khoản.</p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                      <div className="space-y-4">
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Ảnh banner chưa đăng nhập</label>
                        <div className="flex gap-4">
                          <input 
                            value={settings.loginBanner}
                            onChange={e => setSettings(prev => ({...prev, loginBanner: e.target.value}))}
                            className="flex-1 px-6 py-4 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-primary-light outline-none font-bold"
                            placeholder="Link banner chưa đăng nhập..."
                          />
                          <div className="relative">
                            <button type="button" disabled={!canEditCurrentSettings || isUploading} className="h-full px-6 rounded-2xl bg-gray-100 text-gray-600 hover:bg-gray-200 transition-all flex items-center gap-2 disabled:opacity-50">
                              {isUploading ? <Sparkles className="w-5 h-5 animate-spin" /> : <Upload className="w-5 h-5" />} Tải lên
                            </button>
                            <input 
                              type="file" 
                              accept="image/*"
                              disabled={!canEditCurrentSettings || isUploading}
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  setIsUploading(true);
                                  try {
                                    const imageUrl = await uploadImage(file, "settings");
                                    await updateSettings({ loginBanner: imageUrl });
                                    showAlert("Tải banner thành công! ✨", "success");
                                  } catch (error: any) {
                                    handleFirestoreError(error, OperationType.WRITE, "settings");
                                  } finally {
                                    setIsUploading(false);
                                  }
                                }
                              }}
                              className="absolute inset-0 opacity-0 cursor-pointer"
                            />
                          </div>
                        </div>
                        {settings.loginBanner && (
                          <div className="relative aspect-video rounded-3xl overflow-hidden border-2 border-primary-light">
                            <img 
                              src={cleanImageUrl(settings.loginBanner)} 
                              className="w-full h-full object-cover" 
                              referrerPolicy="no-referrer"
                              onError={(e) => {
                                const target = e.target as HTMLImageElement;
                                target.onerror = null;
                                target.src = "https://images.unsplash.com/photo-1513542789411-b6a5d4f31634?auto=format&fit=crop&w=1920&q=80";
                              }}
                            />
                          </div>
                        )}
                      </div>
                      <div className="space-y-4">
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Câu khẩu hiệu (Slogan)</label>
                        <textarea 
                          value={settings.loginBannerText}
                          onChange={e => setSettings(prev => ({...prev, loginBannerText: e.target.value}))}
                          className="w-full px-6 py-4 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-primary-light outline-none font-bold h-32 resize-none"
                          placeholder="Chào bạn! Pink Panther đang đợi bạn đây nhé..."
                        />
                      </div>
                    </div>
                  </div>

                  <hr className="border-gray-50" />

                  {/* Mascot Settings */}
                  <div className="space-y-6">
                    <div className="space-y-2">
                      <label className="text-xs font-black text-gray-400 uppercase tracking-widest">Linh vật (Mascot)</label>
                      <p className="text-sm text-gray-500 font-medium">Hình ảnh linh vật và lời chào hiển thị trong form đăng nhập.</p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                      <div className="space-y-4">
                         <div className="relative w-40 h-40 rounded-full bg-white border-4 border-primary-light shadow-xl flex items-center justify-center overflow-hidden group mx-auto md:mx-0">
                          <div className="w-full h-full rounded-full overflow-hidden bg-white border-2 border-primary-light/20">
                            {isUploading ? (
                              <div className="w-full h-full flex items-center justify-center">
                                <Sparkles className="w-8 h-8 text-primary-dark animate-spin" />
                              </div>
                            ) : (
                              <img 
                                key={settings.mascotImage} 
                                src={cleanImageUrl(settings.mascotImage)} 
                                className="w-full h-full object-contain p-2" 
                                referrerPolicy="no-referrer"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).src = "https://picsum.photos/seed/pink-panther/400/400";
                                }}
                              />
                            )}
                          </div>
                          {canEditCurrentSettings && (
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                              <Upload className="w-8 h-8 text-white" />
                            </div>
                          )}
                            <input 
                              type="file" 
                              accept="image/*"
                              disabled={!canEditCurrentSettings || isUploading}
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  setIsUploading(true);
                                  try {
                                    const imageUrl = await uploadImage(file, "settings");
                                    await updateSettings({ mascotImage: imageUrl });
                                    showAlert("Tải linh vật thành công! ✨", "success");
                                  } catch (error: any) {
                                    handleFirestoreError(error, OperationType.WRITE, "settings");
                                  } finally {
                                    setIsUploading(false);
                                  }
                                }
                              }}
                              className="absolute inset-0 opacity-0 cursor-pointer"
                            />
                        </div>
                        <input 
                          value={settings.mascotImage}
                          onChange={e => setSettings(prev => ({ ...prev, mascotImage: e.target.value }))}
                          className="w-full px-6 py-4 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-primary-light outline-none font-bold"
                          placeholder="Link ảnh linh vật..."
                        />
                      </div>
                      <div className="space-y-4">
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Lời chào linh vật</label>
                        <textarea 
                          value={settings.mascotText}
                          onChange={e => setSettings(prev => ({ ...prev, mascotText: e.target.value }))}
                          className="w-full px-6 py-4 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-primary-light outline-none font-bold h-32 resize-none"
                          placeholder="Chào bạn! Pink Panther đang đợi bạn đây nhé~ 🐾"
                        />
                      </div>
                    </div>
                  </div>

                      </div>
                    )}

                    {(adminTab === 'settings_info' || (adminTab !== 'settings_appearance' && shopSettingsTab === 'store_info')) && (
                      <div className="space-y-10">
                  {/* Thiết lập Liên kết Mạng Xã Hội (Footer Social Links) */}
                  <div className="pt-8 border-t border-gray-100 space-y-6">
                    <div>
                      <h4 className="text-base font-black text-gray-900 flex items-center gap-2">
                        <LinkIcon className="w-5 h-5 text-primary-dark" /> Liên kết Mạng Xã Hội (Footer)
                      </h4>
                      <p className="text-xs text-gray-400 font-medium mt-1">
                        Khi khách hàng click vào các biểu tượng ở chân trang, hệ thống sẽ chuyển hướng đến các link này.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      <div className="space-y-2">
                        <label className="text-xs font-black text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
                          <Facebook className="w-4 h-4 text-blue-600" /> Link Facebook
                        </label>
                        <input
                          value={settings.facebookUrl || ""}
                          onChange={e => setSettings(prev => ({ ...prev, facebookUrl: e.target.value }))}
                          placeholder="https://facebook.com/..."
                          className="w-full px-5 py-3.5 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-blue-400 focus:bg-white outline-none font-bold text-xs"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-black text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
                          <Instagram className="w-4 h-4 text-pink-600" /> Link Instagram
                        </label>
                        <input
                          value={settings.instagramUrl || ""}
                          onChange={e => setSettings(prev => ({ ...prev, instagramUrl: e.target.value }))}
                          placeholder="https://instagram.com/..."
                          className="w-full px-5 py-3.5 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-pink-400 focus:bg-white outline-none font-bold text-xs"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-black text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
                          <MessageCircle className="w-4 h-4 text-indigo-600" /> Link Messenger
                        </label>
                        <input
                          value={settings.messengerUrl || ""}
                          onChange={e => setSettings(prev => ({ ...prev, messengerUrl: e.target.value }))}
                          placeholder="https://m.me/..."
                          className="w-full px-5 py-3.5 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-indigo-400 focus:bg-white outline-none font-bold text-xs"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Thông tin Liên hệ Cửa hàng (Footer Contact) */}
                  <div className="pt-8 border-t border-gray-100 space-y-6">
                    <div>
                      <h4 className="text-base font-black text-gray-900 flex items-center gap-2">
                        <Store className="w-5 h-5 text-primary-dark" /> Thông Tin Liên Hệ Cửa Hàng
                      </h4>
                      <p className="text-xs text-gray-400 font-medium mt-1">
                        Quản trị viên có thể tự do cập nhật địa chỉ, số hotline và email hỗ trợ của shop.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                      <div className="space-y-2">
                        <label className="text-xs font-black text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
                          <MapPin className="w-4 h-4 text-primary" /> Địa chỉ cửa hàng
                        </label>
                        <input
                          value={settings.storeAddress || ""}
                          onChange={e => setSettings(prev => ({ ...prev, storeAddress: e.target.value }))}
                          placeholder="Nhập địa chỉ shop..."
                          className="w-full px-5 py-3.5 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-primary-light focus:bg-white outline-none font-bold text-xs"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-black text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
                          <Phone className="w-4 h-4 text-primary" /> Hotline / Điện thoại
                        </label>
                        <input
                          value={settings.storePhone || ""}
                          onChange={e => setSettings(prev => ({ ...prev, storePhone: e.target.value }))}
                          placeholder="Nhập số điện thoại..."
                          className="w-full px-5 py-3.5 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-primary-light focus:bg-white outline-none font-bold text-xs"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-black text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
                          <Mail className="w-4 h-4 text-primary" /> Email hỗ trợ
                        </label>
                        <input
                          value={settings.storeEmail || ""}
                          onChange={e => setSettings(prev => ({ ...prev, storeEmail: e.target.value }))}
                          placeholder="hotro@shopsinhvien.vn"
                          className="w-full px-5 py-3.5 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-primary-light focus:bg-white outline-none font-bold text-xs"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-black text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
                          <Clock className="w-4 h-4 text-primary" /> Giờ làm việc / Mở cửa
                        </label>
                        <input
                          value={settings.storeHours || ""}
                          onChange={e => setSettings(prev => ({ ...prev, storeHours: e.target.value }))}
                          placeholder="08:00 - 22:00 (Thứ 2 - Chủ Nhật)"
                          className="w-full px-5 py-3.5 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-primary-light focus:bg-white outline-none font-bold text-xs"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Nội dung Hỗ Trợ & Chính Sách (Support Center) */}
                  <div className="pt-8 border-t border-gray-100 space-y-6">
                    <div>
                      <h4 className="text-base font-black text-gray-900 flex items-center gap-2">
                        <HelpCircle className="w-5 h-5 text-primary-dark" /> Nội Dung Trang Hỗ Trợ Khách Hàng
                      </h4>
                      <p className="text-xs text-gray-400 font-medium mt-1">
                        Tùy chỉnh nội dung hiển thị trong Trung tâm hỗ trợ cho khách hàng xem.
                      </p>
                    </div>
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <label className="text-xs font-black text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
                          <RotateCcw className="w-4 h-4 text-primary" /> Nội dung Chính sách Đổi Trả
                        </label>
                        <textarea
                          rows={3}
                          value={settings.returnPolicy || ""}
                          onChange={e => setSettings(prev => ({ ...prev, returnPolicy: e.target.value }))}
                          placeholder="Quy định đổi trả hàng trong vòng 7 ngày, điều kiện áp dụng..."
                          className="w-full p-4 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-primary-light focus:bg-white outline-none font-medium text-xs leading-relaxed"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-black text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
                          <Truck className="w-4 h-4 text-primary" /> Phí & Thời gian Vận chuyển
                        </label>
                        <textarea
                          rows={3}
                          value={settings.shippingPolicy || ""}
                          onChange={e => setSettings(prev => ({ ...prev, shippingPolicy: e.target.value }))}
                          placeholder="Phí giao hàng Tiêu chuẩn 20.000đ (2-4 ngày), Hỏa tốc 35.000đ, miễn phí vận chuyển cho đơn hàng..."
                          className="w-full p-4 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-primary-light focus:bg-white outline-none font-medium text-xs leading-relaxed"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-black text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
                          <Gift className="w-4 h-4 text-primary" /> Hướng dẫn Chọn Quà & Mua Hàng
                        </label>
                        <textarea
                          rows={3}
                          value={settings.giftGuide || ""}
                          onChange={e => setSettings(prev => ({ ...prev, giftGuide: e.target.value }))}
                          placeholder="Gợi ý cách chọn combo quà tặng pastel, đóng gói xinh xắn..."
                          className="w-full p-4 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-primary-light focus:bg-white outline-none font-medium text-xs leading-relaxed"
                        />
                      </div>
                    </div>
                  </div>

                      </div>
                    )}
                  {canEditCurrentSettings && (
                    <div className="pt-10">
                      <button 
                        type="button"
                        onClick={() => handleSaveSettings(settings)}
                        className="w-full btn-primary py-5 text-lg shadow-2xl shadow-primary/30"
                      >
                        Lưu tất cả thay đổi ✨
                      </button>
                    </div>
                  )}
                </fieldset>
              </div>
                );
              })()}
          </div>
        ) : adminTab === 'categories' ? (
            <div className="space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h3 className="text-2xl font-black text-gray-800">Quản lý danh mục ({categories.length})</h3>
                  {hasModuleAction('categories', 'edit') && (
                    <p className="text-xs font-bold text-gray-500 mt-1">
                      Nhấn giữ biểu tượng <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-gray-100 text-gray-700 font-black">⋮⋮</span> bên cạnh danh mục rồi kéo lên hoặc xuống để sắp xếp vị trí hiển thị.
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {hasModuleAction('categories', 'edit') && isCategoryOrderDirty && (
                    <button
                      type="button"
                      onClick={handleResetCategoryOrder}
                      disabled={isSavingCategoryOrder}
                      className="px-5 py-3.5 rounded-2xl border-2 border-gray-200 bg-white text-gray-700 hover:bg-gray-50 font-black text-xs uppercase tracking-wider transition-all cursor-pointer disabled:opacity-50"
                    >
                      Hoàn tác
                    </button>
                  )}
                  {hasModuleAction('categories', 'edit') && (
                    <button
                      type="button"
                      onClick={handleSaveCategoryOrder}
                      disabled={!isCategoryOrderDirty || isSavingCategoryOrder}
                      className={`px-6 py-3.5 rounded-2xl font-black text-xs uppercase tracking-wider flex items-center gap-2 transition-all ${
                        isCategoryOrderDirty && !isSavingCategoryOrder
                          ? 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-lg shadow-emerald-200 cursor-pointer'
                          : 'bg-gray-100 text-gray-400 border border-gray-200 cursor-not-allowed'
                      }`}
                    >
                      {isSavingCategoryOrder ? (
                        <RefreshCw className="w-4 h-4 animate-spin" />
                      ) : (
                        <Check className="w-4 h-4" />
                      )}
                      <span>{isSavingCategoryOrder ? 'Đang lưu...' : 'Lưu thứ tự'}</span>
                    </button>
                  )}
                  {hasModuleAction('categories', 'create') && (
                    <button 
                      onClick={() => {
                        setEditingCategory({ id: `cat-${Date.now()}`, name: "", icon: "Sparkles", image: "", banner: "", subCategories: [] });
                        setSubCategoriesInput("");
                      }}
                      className="btn-primary px-6 py-3.5 flex items-center gap-2.5 shadow-xl"
                    >
                      <Sparkles className="w-5 h-5" /> Thêm danh mục mới
                    </button>
                  )}
                </div>
              </div>

              {isCategoryOrderDirty && (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-xs font-bold text-amber-800">
                  <span>Thứ tự danh mục đã được thay đổi. Bấm nút "Lưu thứ tự" để áp dụng lên giao diện khách hàng.</span>
                </div>
              )}

              <div className="space-y-3.5">
                {(orderedCategoriesDraft.length > 0 ? orderedCategoriesDraft : categories).map((cat, idx) => {
                  const isDraggingThis = draggingCategoryId === String(cat.id);
                  const canDragThis = hasModuleAction('categories', 'edit') && String(cat.id) !== 'all';
                  return (
                    <div
                      key={cat.id}
                      ref={(el) => {
                        if (el) {
                          categoryRowRefs.current.set(String(cat.id), el);
                        } else {
                          categoryRowRefs.current.delete(String(cat.id));
                        }
                      }}
                      className={`bg-white p-5 sm:p-6 rounded-[2rem] border-2 transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-5 ${
                        isDraggingThis
                          ? 'border-primary ring-4 ring-primary-light/30 bg-pink-50/40 shadow-2xl scale-[1.01] relative z-10'
                          : 'border-primary-light/20 shadow-sm hover:border-primary-light'
                      }`}
                    >
                      <div className="flex items-start sm:items-center gap-4 min-w-0 flex-1">
                        {canDragThis && (
                          <button
                            type="button"
                            onPointerDown={(e) => handleCategoryGripPointerDown(e, String(cat.id))}
                            title="Nhấn giữ và kéo lên hoặc xuống để đổi vị trí"
                            aria-label={`Kéo để sắp xếp danh mục ${cat.name}`}
                            className={`w-10 h-12 rounded-2xl border flex items-center justify-center shrink-0 touch-none select-none transition-colors ${
                              isDraggingThis
                                ? 'bg-primary text-white border-primary cursor-grabbing'
                                : 'bg-gray-50 hover:bg-primary-light/25 border-gray-200 hover:border-primary-light text-gray-500 hover:text-primary-dark cursor-grab active:cursor-grabbing'
                            }`}
                          >
                            <GripVertical className="w-5 h-5" />
                          </button>
                        )}
                        <div className="w-14 h-14 bg-primary-light/20 rounded-2xl flex items-center justify-center text-primary-dark overflow-hidden border-2 border-gray-50 shrink-0">
                          {cat.image ? (
                            <img src={cleanImageUrl(cat.image)} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                          ) : (
                            getIcon(cat.icon)
                          )}
                        </div>
                        <div className="min-w-0 flex-1 space-y-2">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="px-2.5 py-0.5 rounded-lg bg-gray-100 text-gray-600 text-[11px] font-black">
                              #{idx + 1}
                            </span>
                            <h4 className="text-lg sm:text-xl font-black text-gray-900 truncate">{cat.name}</h4>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-black text-gray-400 uppercase tracking-wider mr-1">Danh mục con:</span>
                            {(cat.subCategories || []).length > 0 ? (
                              (cat.subCategories || []).map((sub: string) => (
                                <span key={sub} className="px-2.5 py-0.5 bg-gray-50 border border-gray-100 rounded-lg text-[11px] font-bold text-gray-600">{sub}</span>
                              ))
                            ) : (
                              <span className="text-[11px] font-medium text-gray-400 italic">Chưa có danh mục con</span>
                            )}
                          </div>
                        </div>
                      </div>

                      {(hasModuleAction('categories', 'edit') || hasModuleAction('categories', 'delete') || cat.isLocked) && (
                        <div className="flex flex-wrap items-center justify-end gap-3 border-t lg:border-t-0 border-gray-100 pt-3 lg:pt-0 shrink-0">
                          {hasModuleAction('categories', 'edit') && (
                            <button 
                              onClick={() => {
                                setEditingCategory(cat);
                                setSubCategoriesInput(cat.subCategories?.join(", ") || "");
                              }}
                              className="px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-xs font-black text-blue-600 uppercase tracking-wider transition-colors cursor-pointer"
                            >
                              Sửa
                            </button>
                          )}
                          {hasModuleAction('categories', 'delete') && (
                            <button 
                              onClick={() => handleDeleteCategory(cat.id)}
                              className="px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-xs font-black text-red-500 hover:text-red-600 uppercase tracking-wider transition-colors cursor-pointer"
                            >
                              Xóa
                            </button>
                          )}
                          {hasModuleAction('categories', 'edit') ? (
                            <button
                              type="button"
                              onClick={async () => {
                                if (!hasModuleAction('categories', 'edit')) {
                                  showAlert("Bạn không có quyền khóa/mở danh mục sản phẩm!", "error");
                                  return;
                                }
                                const newLocked = !cat.isLocked;
                                await setDoc(doc(db, "categories", String(cat.id)), { isLocked: newLocked }, { merge: true });
                                showAlert(newLocked ? `Đã khóa danh mục "${cat.name}"!` : `Đã mở khóa danh mục "${cat.name}"!`, "success");
                              }}
                              className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer border ${
                                cat.isLocked
                                  ? 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'
                                  : 'bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100'
                              }`}
                              title={cat.isLocked ? "Danh mục đang bị khóa, bấm để mở" : "Bấm để khóa danh mục"}
                            >
                              {cat.isLocked ? (
                                <>
                                  <Lock className="w-3.5 h-3.5 text-rose-600" />
                                  <span>Đã khóa</span>
                                </>
                              ) : (
                                <>
                                  <Unlock className="w-3.5 h-3.5 text-gray-400" />
                                  <span>Khóa danh mục</span>
                                </>
                              )}
                            </button>
                          ) : cat.isLocked ? (
                            <span className="px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 border bg-rose-50 border-rose-200 text-rose-700">
                              <Lock className="w-3.5 h-3.5 text-rose-600" />
                              <span>Đã khóa</span>
                            </span>
                          ) : null}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Category Edit Modal */}
              <AnimatePresence>
                {editingCategory && (
                  <div className="fixed inset-0 z-[130] flex items-center justify-center p-4">
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setEditingCategory(null)} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
                    <motion.div 
                      initial={{ scale: 0.9, opacity: 0 }} 
                      animate={{ scale: 1, opacity: 1 }} 
                      exit={{ scale: 0.9, opacity: 0 }}
                      className="relative bg-white w-full max-w-lg rounded-[3rem] shadow-2xl p-10"
                    >
                      <h3 className="text-2xl font-black text-gray-900 mb-8">Danh mục 🐾</h3>
                      <form onSubmit={(e) => {
                        e.preventDefault();
                        handleSaveCategory({
                          ...editingCategory,
                          subCategories: subCategoriesInput.split(",").map(s => s.trim()).filter(s => s !== "")
                        });
                      }} className="space-y-6">
                        <div className="space-y-2">
                          <label className="text-xs font-black text-gray-400 uppercase tracking-widest">Tên danh mục</label>
                          <input 
                            required
                            value={editingCategory.name}
                            onChange={e => setEditingCategory({...editingCategory, name: e.target.value})}
                            className="w-full px-6 py-4 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-primary-light outline-none font-bold"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-xs font-black text-gray-400 uppercase tracking-widest">Danh mục con (cách nhau bằng dấu phẩy)</label>
                          <input 
                            value={subCategoriesInput}
                            onChange={e => setSubCategoriesInput(e.target.value)}
                            className="w-full px-6 py-4 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-primary-light outline-none font-bold"
                            placeholder="Bút bi, Bút chì..."
                          />
                        </div>
                        <div>
                          {/* Banner danh mục */}
                          <div className="space-y-4">
                            <label className="text-xs font-black text-gray-400 uppercase tracking-widest">Banner danh mục</label>
                            <div className="flex gap-2">
                              <input 
                                placeholder="Link banner..."
                                value={editingCategory.banner || ""}
                                onChange={e => setEditingCategory({...editingCategory, banner: cleanImageUrl(e.target.value)})}
                                className="flex-1 px-6 py-4 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-primary-light outline-none font-bold"
                              />
                              <div className="relative">
                                <button 
                                  type="button" 
                                  disabled={isUploading}
                                  className="h-full px-4 rounded-2xl bg-gray-100 text-gray-600 hover:bg-gray-200 transition-all disabled:opacity-50"
                                >
                                  {isUploading ? <Sparkles className="w-5 h-5 animate-spin" /> : <Upload className="w-5 h-5" />}
                                </button>
                                <input 
                                  type="file" 
                                  accept="image/*"
                                  disabled={isUploading}
                                  onChange={async (e) => {
                                    const file = e.target.files?.[0];
                                    if (file) {
                                      setIsUploading(true);
                                      try {
                                        const url = await uploadImage(file, 'categories');
                                        setEditingCategory(prev => prev ? {...prev, banner: url} : null);
                                      } finally {
                                        setIsUploading(false);
                                      }
                                    }
                                  }}
                                  className="absolute inset-0 opacity-0 cursor-pointer"
                                />
                              </div>
                            </div>
                            {editingCategory.banner && (
                              <div className="w-full h-24 rounded-2xl overflow-hidden border-2 border-primary-light/20 bg-gray-50">
                                <img src={cleanImageUrl(editingCategory.banner)} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="flex gap-4 pt-4">
                          <button type="button" onClick={() => setEditingCategory(null)} className="flex-1 p-4 rounded-2xl bg-gray-100 text-gray-500 font-bold">Hủy</button>
                          <button type="submit" className="flex-1 btn-primary">Lưu lại</button>
                        </div>
                      </form>
                    </motion.div>
                  </div>
                )}
              </AnimatePresence>
            </div>
          ) : (adminTab === 'staff' || adminTab === 'staff_management' || adminTab === 'staff_permissions') ? (
            <ShopeeStaffPermissionManager
              staffList={staffList}
              currentUser={user}
              activeSubTab={adminTab === 'staff_permissions' ? 'permissions' : 'management'}
              onSubTabChange={(tab) => setAdminTab(tab)}
              initialRoleGroups={staffRoleGroups}
              canCreate={hasModuleAction('staff', 'create')}
              canEdit={hasModuleAction('staff', 'edit')}
              canDelete={hasModuleAction('staff', 'delete')}
              isAdminReviewer={isShopAdmin(user)}
              passwordResetRequests={staffPasswordResetRequests}
              onApprovePasswordReset={handleApproveStaffPasswordReset}
              onRejectPasswordReset={handleRejectStaffPasswordReset}
              onSyncRoleGroups={async (groups, opts) => {
                const requiredAction = opts?.deletedGroup ? 'delete' : opts?.updatedGroup ? 'edit' : 'create';
                if (!hasModuleAction('staff', requiredAction)) {
                  showAlert("Bạn không có quyền thay đổi nhóm phân quyền nhân viên!", "error");
                  return;
                }
                setStaffRoleGroups(groups);
                try {
                  await setDoc(doc(db, "settings", "staff_role_groups"), sanitizeFirestoreData({
                    groups,
                    updatedAt: new Date().toISOString()
                  }), { merge: true });
                  if (opts?.updatedGroup) {
                    const ug = opts.updatedGroup;
                    const affectedStaff = staffList.filter(
                      (s) => !isRootAdmin(s) && ((s.roleGroupId && s.roleGroupId === ug.id) || s.staffRole === ug.name)
                    );
                    await Promise.all(
                      affectedStaff.map((s) =>
                        updateDoc(doc(db, "users", String(s.id || s.uid)), sanitizeFirestoreData({
                          staffRole: ug.name,
                          roleGroupId: ug.id,
                          permissionsOverrides: ug.permissions,
                          updatedAt: new Date().toISOString()
                        })).catch(() => {})
                      )
                    );
                    fetchStaffList();
                  }
                } catch (syncGroupErr) {
                  console.warn("Staff role groups Firestore sync warning:", syncGroupErr);
                }
              }}
              onSaveStaffPermissions={async (staffId, role, overrides) => {
                if (!hasModuleAction('staff', 'edit')) {
                  showAlert("Bạn không có quyền chỉnh sửa phân quyền nhân viên!", "error");
                  return;
                }
                const targetStaff = staffList.find((s) => String(s.id || s.uid) === String(staffId));
                if (isRootAdmin(targetStaff)) {
                  showAlert("Không thể thay đổi quyền của Quản trị viên gốc!", "error");
                  return;
                }
                const matchedGroup = staffRoleGroups.find((g: any) => g.name === role);
                try {
                  await updateDoc(doc(db, "users", String(staffId)), sanitizeFirestoreData({
                    staffRole: role,
                    ...(matchedGroup?.id ? { roleGroupId: matchedGroup.id } : {}),
                    permissionsOverrides: overrides,
                    updatedAt: new Date().toISOString()
                  }));
                  fetchStaffList();
                  showAlert("Đã lưu cập nhật phân quyền thành công! ✨", "success");
                } catch {
                  showAlert("Lỗi khi lưu phân quyền.", "error");
                }
              }}
              onAddNewStaff={async (data) => {
                if (!hasModuleAction('staff', 'create')) {
                  showAlert("Bạn không có quyền thêm nhân viên mới!", "error");
                  throw new Error("Không có quyền thêm nhân viên mới");
                }
                let cleanPhone = (data.phone || "").replace(/\D/g, '');
                if (cleanPhone.startsWith('84') && cleanPhone.length >= 11) {
                  cleanPhone = '0' + cleanPhone.slice(2);
                }
                const rawEmail = (data.email || "").trim().toLowerCase();
                const isPhoneMode = data.registeredBy === 'phone' || (!rawEmail && Boolean(cleanPhone));
                const staffEmail = rawEmail || (cleanPhone ? `${cleanPhone}@staff.shopsinhvien.vn` : `staff_${Date.now()}@staff.shopsinhvien.vn`);
                let pHash = "";
                try {
                  pHash = await safeHashPassword(data.password || "123456");
                } catch {
                  /* ignore hashing fallback */
                }

                let existingDocUid = "";
                try {
                  // Chỉ tìm bản ghi NHÂN VIÊN hiện có, không bao giờ đụng chạm tài khoản Khách hàng cùng SĐT/Gmail
                  if (rawEmail) {
                    const qEmailExist = query(collection(db, "users"), where("email", "==", rawEmail));
                    const sEmailExist = await getDocs(qEmailExist);
                    const staffDocMatch = sEmailExist.docs.find((d) => isPrivilegedUserRecord(d.data()));
                    if (staffDocMatch) {
                      existingDocUid = staffDocMatch.id;
                    }
                  }
                  if (!existingDocUid && cleanPhone) {
                    const staffLookupSnap = await getDoc(doc(db, "staff_phone_lookup", cleanPhone)).catch(() => null);
                    if (staffLookupSnap && staffLookupSnap.exists() && staffLookupSnap.data()?.uid) {
                      existingDocUid = String(staffLookupSnap.data()?.uid);
                    }
                  }
                  if (!existingDocUid && cleanPhone) {
                    const qPhoneExist = query(collection(db, "users"), where("phone", "==", cleanPhone));
                    const sPhoneExist = await getDocs(qPhoneExist);
                    const staffPhoneMatch = sPhoneExist.docs.find((d) => isPrivilegedUserRecord(d.data()));
                    if (staffPhoneMatch) {
                      existingDocUid = staffPhoneMatch.id;
                    }
                  }
                } catch {
                  /* ignore lookup failure */
                }

                const staffCode = generateNextStaffCode(staffList);
                let authUid = "";
                if (data.password && staffEmail) {
                  try {
                    const secApp = initializeSecondaryApp(firebaseConfig, `SecAuth_${Date.now()}`);
                    const secAuth = getSecondaryAuth(secApp);
                    try {
                      const cred = await createUserWithEmailAndPassword(secAuth, staffEmail, data.password);
                      authUid = cred.user.uid;
                    } catch (createAuthErr: any) {
                      if (createAuthErr?.code === "auth/email-already-in-use") {
                        try {
                          const existingCred = await signInWithEmailAndPassword(secAuth, staffEmail, data.password);
                          // Chỉ dùng authUid nếu chưa thuộc về tài khoản khách hàng riêng biệt
                          const existingUidSnap = await getDoc(doc(db, "users", existingCred.user.uid)).catch(() => null);
                          if (!existingUidSnap || !existingUidSnap.exists() || isPrivilegedUserRecord(existingUidSnap.data())) {
                            authUid = existingCred.user.uid;
                          }
                        } catch {
                          // Giữ tài khoản staff tách biệt khỏi customer auth user
                        }
                      } else {
                        console.warn("Secondary auth user creation notice:", createAuthErr?.code || createAuthErr?.message);
                      }
                    }
                    await signOut(secAuth).catch(() => {});
                    await deleteSecondaryApp(secApp).catch(() => {});
                  } catch (secErr: any) {
                    console.warn("Secondary auth init notice:", secErr?.code || secErr?.message);
                  }
                }
                const uid = authUid || existingDocUid || (cleanPhone ? `staff_${cleanPhone}` : `staff_${Date.now()}`);

                const staffPayload = sanitizeFirestoreData({
                  uid,
                  staffCode,
                  name: data.name,
                  firstName: data.firstName || "",
                  lastName: data.lastName || "",
                  email: staffEmail,
                  phone: cleanPhone || data.phone || "",
                  registeredBy: isPhoneMode ? 'phone' : 'gmail',
                  password: data.password || "",
                  passwordHash: pHash,
                  role: 'Nhân viên',
                  staffRole: data.role,
                  roleGroupId: data.roleGroupId || "",
                  permissionsOverrides: data.permissionsOverrides || {},
                  status: 'active',
                  isLocked: false,
                  isPendingVerification: false,
                  createdBy: user?.email || auth.currentUser?.email || "Admin",
                  createdAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString()
                });

                // Lưu vào users collection
                await setDoc(doc(db, "users", uid), staffPayload, { merge: true });

                // Lưu riêng vào staff_phone_lookup & staff_email_lookup cho Kênh bán hàng (tuyệt đối tách biệt với lookup của khách hàng)
                await syncStaffDirectoryLookups(staffPayload, true);

                // Nếu trước đó email/SĐT này từng nằm trong danh sách bị thu hồi/xóa, gỡ khỏi danh sách thu hồi để cho phép tạo lại
                try {
                  const revokedRef = doc(db, "settings", "revoked_staff_accounts");
                  const revokedSnap = await getDoc(revokedRef);
                  if (revokedSnap.exists() && Array.isArray(revokedSnap.data()?.items)) {
                    const filteredItems = revokedSnap.data()!.items.filter((r: any) =>
                      (!staffEmail || String(r?.email || '').toLowerCase() !== staffEmail) &&
                      (!cleanPhone || String(r?.phone || '') !== cleanPhone) &&
                      String(r?.uid || '') !== uid
                    );
                    await setDoc(revokedRef, { items: filteredItems, updatedAt: new Date().toISOString() }, { merge: true });
                  }
                } catch {
                  /* non-blocking */
                }

                recordStaffAction("Thêm nhân viên mới", `Tạo tài khoản nhân viên "${data.name}" (${staffCode} • ${data.role})`);
                await fetchStaffList();
                return { staffCode };
              }}
              onRevokeStaff={async (staff) => {
                if (!hasModuleAction('staff', 'delete')) {
                  showAlert("Bạn không có quyền xóa nhân viên!", "error");
                  return;
                }
                if (isRootAdmin(staff)) {
                  showAlert("Tài khoản Quản trị viên gốc được bảo vệ và không thể xóa!", "error");
                  return;
                }
                try {
                  const staffDocId = String(staff.id || staff.uid || '');
                  const staffUid = String(staff.uid || staffDocId || '');
                  const cleanPhone = String(staff.phone || "").replace(/\D/g, '');
                  const staffEmailLower = String(staff.email || "").toLowerCase().trim();
                  const storedPwd = String(staff.password || "");

                  // 1. Xóa luôn tài khoản đăng nhập trên Firebase Auth bằng secondary app (không ảnh hưởng phiên Admin hiện tại)
                  if (staffEmailLower && storedPwd) {
                    try {
                      const secDelApp = initializeSecondaryApp(firebaseConfig, `SecDel_${Date.now()}`);
                      const secDelAuth = getSecondaryAuth(secDelApp);
                      try {
                        const delCred = await signInWithEmailAndPassword(secDelAuth, staffEmailLower, storedPwd);
                        await deleteUser(delCred.user);
                      } catch (delAuthErr) {
                        console.warn("Secondary auth user deletion notice:", delAuthErr);
                      } finally {
                        await signOut(secDelAuth).catch(() => {});
                        await deleteSecondaryApp(secDelApp).catch(() => {});
                      }
                    } catch {
                      /* non-blocking */
                    }
                  }

                  // 2. Xóa hồ sơ nhân viên trong Firestore users & mọi bản ghi đặc quyền trùng lặp (không đụng tài khoản Khách hàng)
                  if (staffDocId) {
                    await deleteDoc(doc(db, "users", staffDocId)).catch(() => {});
                  }
                  if (staffUid && staffUid !== staffDocId) {
                    await deleteDoc(doc(db, "users", staffUid)).catch(() => {});
                  }
                  if (staffEmailLower) {
                    const qDupEmail = await getDocs(query(collection(db, "users"), where("email", "==", staffEmailLower))).catch(() => null);
                    qDupEmail?.forEach((d) => {
                      if (isPrivilegedUserRecord(d.data()) && (d.data()?.email || '').toLowerCase() !== ROOT_ADMIN_EMAIL) {
                        deleteDoc(doc(db, "users", d.id)).catch(() => {});
                      }
                    });
                  }

                  // 3. Xóa khỏi staff_phone_lookup & staff_email_lookup
                  if (cleanPhone) {
                    await deleteDoc(doc(db, "staff_phone_lookup", cleanPhone)).catch(() => {});
                    if (cleanPhone.startsWith('0')) {
                      await deleteDoc(doc(db, "staff_phone_lookup", '84' + cleanPhone.slice(1))).catch(() => {});
                    }
                  }
                  if (staffEmailLower && !staffEmailLower.endsWith('@staff.shopsinhvien.vn')) {
                    await deleteDoc(doc(db, "staff_email_lookup", toStaffEmailKey(staffEmailLower))).catch(() => {});
                  }

                  // 4. Lưu vào danh sách thu hồi để chặn đăng nhập lại nếu nhân viên từng đổi mật khẩu hoặc dùng Google
                  try {
                    const revokedRef = doc(db, "settings", "revoked_staff_accounts");
                    const revokedSnap = await getDoc(revokedRef);
                    const prevItems: any[] = revokedSnap.exists() && Array.isArray(revokedSnap.data()?.items)
                      ? revokedSnap.data()!.items
                      : [];
                    const entry = {
                      uid: staffUid,
                      email: staffEmailLower,
                      phone: cleanPhone,
                      deletedAt: new Date().toISOString()
                    };
                    await setDoc(revokedRef, {
                      items: [...prevItems.filter((x: any) => x?.uid !== staffUid), entry],
                      updatedAt: new Date().toISOString()
                    }, { merge: true });
                  } catch {
                    /* non-blocking */
                  }

                  recordStaffAction("Xóa nhân viên", `Xóa nhân viên & tài khoản "${staff.name || staff.phone || staff.email}"`);
                  fetchStaffList();
                  showAlert("Đã xóa nhân viên và tài khoản liên kết thành công!", "success");
                } catch {
                  showAlert("Lỗi khi xóa nhân viên.", "error");
                }
              }}
              onToggleLockStaff={async (staff, isLocked) => {
                if (!hasModuleAction('staff', 'edit')) {
                  showAlert("Bạn không có quyền khóa/mở khóa tài khoản nhân viên!", "error");
                  return;
                }
                if (isRootAdmin(staff)) {
                  showAlert("Tài khoản Quản trị viên gốc không thể bị khóa!", "error");
                  return;
                }
                try {
                  const newStatus = isLocked ? 'locked' : 'active';
                  await updateDoc(doc(db, "users", String(staff.id)), {
                    isLocked,
                    status: newStatus,
                    updatedAt: new Date().toISOString()
                  });
                  const cleanPhone = (staff.phone || "").replace(/\D/g, '');
                  if (cleanPhone) {
                    await setDoc(doc(db, "staff_phone_lookup", cleanPhone), {
                      isLocked,
                      status: newStatus,
                      updatedAt: new Date().toISOString()
                    }, { merge: true }).catch(() => {});
                    if (cleanPhone.startsWith('0')) {
                      await setDoc(doc(db, "staff_phone_lookup", '84' + cleanPhone.slice(1)), {
                        isLocked,
                        status: newStatus,
                        updatedAt: new Date().toISOString()
                      }, { merge: true }).catch(() => {});
                    }
                  }
                  const staffEmailLower = String(staff.email || "").toLowerCase().trim();
                  if (staffEmailLower && !staffEmailLower.endsWith('@staff.shopsinhvien.vn')) {
                    await setDoc(doc(db, "staff_email_lookup", toStaffEmailKey(staffEmailLower)), {
                      isLocked,
                      status: newStatus,
                      updatedAt: new Date().toISOString()
                    }, { merge: true }).catch(() => {});
                  }
                  recordStaffAction(isLocked ? "Khóa nhân viên" : "Mở khóa nhân viên", `${isLocked ? 'Khóa' : 'Mở khóa'} nhân viên "${staff.name || staff.phone || staff.email}"`);
                  fetchStaffList();
                  showAlert(
                    isLocked
                      ? `Đã khóa tài khoản nhân viên "${staff.name || staff.phone || staff.email}".`
                      : `Đã mở khóa tài khoản nhân viên "${staff.name || staff.phone || staff.email}".`,
                    "success"
                  );
                } catch {
                  showAlert("Lỗi khi cập nhật trạng thái nhân viên.", "error");
                }
              }}
              showAlert={showAlert}
            />
          ) : (adminTab === 'shipping' || adminTab === 'shipping_manage' || adminTab === 'shipping_settings') ? (
            <ShopeeShippingManager
              orders={activeOrdersForAdmin}
              onUpdateOrderStatus={handleUpdateOrderStatus}
              subTab={adminTab === 'shipping_settings' ? 'settings' : 'manage'}
              onSelectSubTab={(newSubTab) => setAdminTab(newSubTab === 'settings' ? 'shipping_settings' : 'shipping_manage')}
              shippingConfig={shippingConfig}
              onSaveShippingConfig={handleSaveShippingConfig}
              onOpenOrderDetail={(ord) => setOrderDetail(ord)}
              canEditManage={hasModuleAction('shipping_manage', 'edit')}
              canEditSettings={hasModuleAction('shipping_settings', 'edit')}
            />
          ) : (adminTab.startsWith('customer_mgmt') || adminTab.startsWith('customer_service')) ? (
            <ShopeeCustomerCareManager
              orders={activeOrdersForAdmin}
              reviews={allReviews}
              vouchers={vouchers}
              products={hasLoadedProducts && liveProducts.length > 0 ? liveProducts : PRODUCTS}
              onViewProduct={(prodOrId) => {
                const allProds = hasLoadedProducts && liveProducts.length > 0 ? liveProducts : PRODUCTS;
                const matched = typeof prodOrId === 'object' && prodOrId?.id
                  ? prodOrId
                  : allProds.find(p => String(p.id) === String(prodOrId));
                if (matched) {
                  setEditingProduct(matched);
                } else {
                  showAlert("Không tìm thấy thông tin sản phẩm này trong cửa hàng!", "info");
                }
              }}
              customerUsers={customerUsers}
              customerUsersLoaded={customerUsersLoaded}
              revokedCustomerAccounts={revokedCustomerAccounts}
              coinSettings={coinSettings}
              onSaveCoinSettings={handleSaveCoinSettings}
              onSyncAllCustomerCoins={handleSyncAllCustomerCoins}
              greetingConfig={greetingConfig}
              onSaveGreetingConfig={handleSaveGreetingConfig}
              tierThresholds={tierThresholds}
              onSaveTierThresholds={handleSaveTierThresholds}
              onAdjustCustomerCoins={handleAdjustCustomerCoins}
              onDeleteCustomerAccount={handleDeleteCustomerAccount}
              subTab={adminTab as any}
              onSelectSubTab={(newSubTab) => setAdminTab(newSubTab)}
              onReplyReview={handleReplyReview}
              onGrantVoucherToCustomer={handleGrantVoucherToCustomer}
              onSendCardToCustomer={handleSendCardToCustomer}
              cardsList={customerCardsList}
              canDeleteAccounts={hasModuleAction('customer_mgmt_accounts', 'delete')}
              canEditTiers={hasModuleAction('customer_mgmt_tiers', 'edit')}
              canEditCoins={hasModuleAction('customer_mgmt_coins', 'edit')}
              canEditFraud={hasModuleAction('customer_mgmt_fraud', 'edit')}
              canCreateReviewReply={hasModuleAction('customer_service_reviews', 'create')}
              canEditReviewReply={hasModuleAction('customer_service_reviews', 'edit')}
              canCreateCards={hasModuleAction('customer_service_cards', 'create')}
              canEditCards={hasModuleAction('customer_service_cards', 'edit')}
              canDeleteCards={hasModuleAction('customer_service_cards', 'delete')}
            />
          ) : adminTab === 'finance_payments' ? (
            <div className="space-y-8">
              {/* Header */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-3xl border border-gray-100 shadow-2xs">
                <div>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                      <CreditCard className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">Tài chính & Thiết lập thanh toán</h3>
                      <p className="text-xs text-gray-500 font-bold mt-0.5">Quản lý phương thức thanh toán, số tài khoản ngân hàng và mã QR</p>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAdminTab('stats')}
                  className="px-4 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-black text-xs transition-colors flex items-center gap-2 cursor-pointer border border-emerald-200"
                >
                  <Sliders className="w-4 h-4" /> Báo cáo doanh thu chi tiết
                </button>
              </div>

              {/* Finance Overview */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-2xs">
                  <span className="text-xs font-bold text-gray-400">Doanh thu tích lũy hoàn tất</span>
                  <div className="flex items-baseline justify-between mt-2">
                    <span className="text-2xl font-black text-emerald-600">
                      {activeOrdersForAdmin
                        .filter(o => o.status === 'Đã giao hàng' || o.status === 'Đã giao đơn hàng' || o.status === 'Đã giao')
                        .reduce((sum, o) => sum + (o.total || 0), 0)
                        .toLocaleString()}đ
                    </span>
                  </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-2xs">
                  <span className="text-xs font-bold text-gray-400">Đơn chờ thu COD / Chuyển khoản</span>
                  <div className="flex items-baseline justify-between mt-2">
                    <span className="text-2xl font-black text-amber-600">
                      {activeOrdersForAdmin
                        .filter(o => o.status === 'Chờ xác nhận' || o.status === 'Đang giao hàng')
                        .reduce((sum, o) => sum + (o.total || 0), 0)
                        .toLocaleString()}đ
                    </span>
                  </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-2xs">
                  <span className="text-xs font-bold text-gray-400">Phương thức thanh toán hỗ trợ</span>
                  <div className="flex flex-wrap items-center gap-1.5 mt-2">
                    <span className="px-2 py-1 bg-gray-100 text-gray-700 rounded-lg text-xs font-bold">COD</span>
                    <span className="px-2 py-1 bg-blue-100 text-blue-700 rounded-lg text-xs font-bold">Chuyển khoản QR</span>
                    <span className="px-2 py-1 bg-sky-100 text-sky-700 rounded-lg text-xs font-bold">VNPAY</span>
                    <span className="px-2 py-1 bg-pink-100 text-pink-700 rounded-lg text-xs font-bold">MoMo</span>
                    <span className="px-2 py-1 bg-indigo-100 text-indigo-700 rounded-lg text-xs font-bold">ZaloPay</span>
                  </div>
                </div>
              </div>

              {/* Bank & QR Configuration */}
              <BankPaymentSettingsCard
                settings={settings}
                onChangeSettings={setSettings}
                onSaveSettings={handleSaveSettings}
                showAlert={showAlert}
                canEdit={hasModuleAction('finance_payments', 'edit')}
              />
            </div>
          ) : null}
            </Suspense>
            </main>
          </div>

          {/* Shopee Product Edit / Detail View (Images 2-9) */}
          <AnimatePresence>
            {editingProduct && (
              <div className="fixed inset-0 z-[150] bg-[#f6f6f6] overflow-y-auto">
                <Suspense fallback={<PanelLoadingFallback />}>
                  <ShopeeProductDetail
                    product={editingProduct}
                    categories={categories}
                    shippingConfig={shippingConfig}
                    readOnly={editingProduct?.id ? !hasModuleAction('products_list', 'edit') : !hasModuleAction('products_list', 'create')}
                    onSave={handleSaveShopeeProduct}
                    onCancel={() => {
                      setEditingProduct(null);
                    }}
                  />
                </Suspense>
              </div>
            )}
          </AnimatePresence>

        </div>
      ) : isSellerLoginView ? (
        <SellerLoginView
          logoUrl={settings.logo}
          user={user}
          currentAuthEmail={auth.currentUser?.email}
          isShopManager={isShopManager}
          onBackHome={() => {
            setSellerLoginError("");
            setShowSellerForgot(false);
            resetSellerForgotFlow();
            navigateToCustomerHome();
          }}
          onEnterAdminCenter={() => {
            setSellerLoginError("");
            setAdminTab(getFirstPermittedAdminTab(user));
            navigateToSellerDashboard();
          }}
          onSignOutCustomer={async () => {
            safeRemoveItem(CUSTOMER_SESSION_KEY);
            safeRemoveItem(SELLER_SESSION_KEY);
            safeRemoveItem('shop_user_session');
            safeRemoveItem(AUTH_OWNER_KEY);
            await signOut(auth).catch(() => {});
            setUser(null);
            setSellerLoginError("");
            setSellerEmail("");
            setSellerPassword("");
          }}
          showSellerForgot={showSellerForgot}
          setShowSellerForgot={setShowSellerForgot}
          sellerForgotSuccess={sellerForgotSuccess}
          setSellerForgotSuccess={setSellerForgotSuccess}
          sellerForgotEmail={sellerForgotEmail}
          setSellerForgotEmail={setSellerForgotEmail}
          sellerForgotError={sellerForgotError}
          setSellerForgotError={setSellerForgotError}
          isSellerForgotLoading={isSellerForgotLoading}
          sellerForgotFlow={sellerForgotFlow}
          onResetSellerForgotFlow={resetSellerForgotFlow}
          onSellerForgotPassword={handleSellerForgotPassword}
          onAdminSwitchOtpChannel={handleAdminSwitchOtpChannel}
          onAdminVerifyOtp={handleAdminVerifyOtp}
          onAdminResendOtp={handleAdminResendOtp}
          onAdminSubmitNewPassword={handleAdminSubmitNewPassword}
          onOpenStaffResetLink={openStaffResetLink}
          onStaffSubmitNewPassword={handleStaffSubmitNewPassword}
          sellerEmail={sellerEmail}
          setSellerEmail={setSellerEmail}
          sellerPassword={sellerPassword}
          setSellerPassword={setSellerPassword}
          showSellerPassword={showSellerPassword}
          setShowSellerPassword={setShowSellerPassword}
          sellerLoginError={sellerLoginError}
          isSellerLoggingIn={isSellerLoggingIn}
          onSellerLogin={handleSellerLogin}
          onSellerGoogleLogin={handleSellerGoogleLogin}
        />
      ) : (
        <>
          {/* Background Paw Prints Decoration */}
      <div className="fixed inset-0 pointer-events-none opacity-[0.03] z-0">
        {DECORATION_POSITIONS.map((pos, i) => (
          <div 
            key={i} 
            className="absolute"
            style={{ 
              top: pos.top, 
              left: pos.left,
              transform: `rotate(${pos.rotation}) scale(${pos.scale})`
            }}
          >
            <div className="w-10 h-10 bg-primary rounded-full mb-2 ml-5" />
            <div className="flex gap-2">
              <div className="w-8 h-8 bg-primary rounded-full" />
              <div className="w-8 h-8 bg-primary rounded-full" />
              <div className="w-8 h-8 bg-primary rounded-full" />
            </div>
          </div>
        ))}
      </div>

      {/* Top Bar */}
      <div className="bg-primary-dark text-white py-1.5 px-4 text-xs font-bold text-center">
        <div className="max-w-[1800px] mx-auto flex items-center justify-center">
          <div className="hidden sm:block text-[11px] md:text-xs tracking-wide">
            🌸 CHÀO MỪNG BẠN ĐẾN VỚI THẾ GIỚI CUTE SHOP SINH VIÊN! • ĐỒ DÙNG HỌC TẬP & QUÀ TẶNG SIÊU DỄ THƯƠNG 🌸
          </div>

          <div className="sm:hidden text-[11px] truncate">
            🌸 Shop Sinh Viên - Phụ kiện & Quà tặng cute 🌸
          </div>
        </div>
      </div>

      {/* Header */}
      <header className={`sticky top-0 z-50 transition-all duration-300 ${scrolled ? "bg-white shadow-lg py-2" : "bg-white py-4"}`}>
        <div className="max-w-[1800px] mx-auto px-6">
          <div className="flex items-center justify-between gap-4 md:gap-8">
            {/* Logo Section - Standard navigation, hidden click counter removed */}
            <div className="flex items-center gap-4 cursor-pointer group shrink-0" onClick={() => {
              setSelectedCategory("all");
              setProductPage(null);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}>
              <div className="w-10 h-10 md:w-12 md:h-12 bg-white flex items-center justify-center rounded-2xl shadow-md group-hover:shadow-xl group-hover:scale-110 transition-all duration-500 overflow-hidden border-2 border-primary-light">
                <img src={cleanImageUrl(settings.logo)} alt="Shop Sinh Viên" className="w-full h-full object-contain p-1.5" onError={(e) => (e.target as HTMLImageElement).src = "https://picsum.photos/seed/hanachibi/200/200"} />
              </div>
              <div className="hidden sm:block">
                <h1 className="text-xl md:text-2xl font-black text-primary-dark leading-none tracking-tight uppercase italic">Shop Sinh Viên</h1>
              </div>
            </div>

            {/* Search Bar (Desktop) */}
            <div className="flex-grow max-w-2xl hidden md:block relative">
              <div className="flex items-center bg-gray-100 rounded-lg px-4 py-2 border-2 border-transparent focus-within:border-primary-dark/30 transition-all">
                <input 
                  type="text" 
                  placeholder="Tìm kiếm sản phẩm..." 
                  className="bg-transparent border-none focus:outline-none text-sm w-full font-medium"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (e.target.value) setProductPage(null);
                  }}
                  onFocus={() => setShowSearchTrends(true)}
                  onBlur={() => setTimeout(() => setShowSearchTrends(false), 200)}
                />
                <Search className="w-5 h-5 text-gray-500 cursor-pointer" />
              </div>

              <AnimatePresence>
                {showSearchTrends && !searchQuery && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl shadow-2xl border border-gray-100 p-6 z-[60]"
                  >
                    <h4 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-4">Xu hướng tìm kiếm 🐾</h4>
                    <div className="flex flex-wrap gap-2">
                      {trendingKeywords.map(keyword => (
                        <button 
                          key={keyword}
                          onClick={() => setSearchQuery(keyword)}
                          className="px-4 py-2 bg-gray-50 hover:bg-primary-light/20 text-gray-600 hover:text-primary-dark rounded-xl text-xs font-bold transition-all"
                        >
                          {keyword}
                        </button>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Mobile Search Trigger */}
            <button 
              className="md:hidden p-2 text-gray-600 hover:text-primary-dark transition-colors"
              onClick={() => setShowMobileSearch(!showMobileSearch)}
            >
              <Search className="w-6 h-6" />
            </button>

            {/* Actions */}
            <div className="flex items-center gap-4 sm:gap-6 shrink-0">
              {!isShopAdmin(user) && (
                <a 
                  href={`tel:${(settings.storePhone || settings.phone || "0396265421").replace(/\s+/g, '')}`}
                  className="hidden lg:flex items-center gap-3 cursor-pointer hover:opacity-80 transition-opacity"
                  title="Gọi điện tư vấn trực tiếp ngay"
                >
                  <div className="w-10 h-10 bg-primary-light/20 rounded-full flex items-center justify-center text-primary-dark">
                    <Phone className="w-5 h-5" />
                  </div>
                  <div className="text-left">
                    <p className="text-[10px] font-black text-gray-400 uppercase">Hỗ trợ tư vấn</p>
                    <p className="text-sm font-black text-gray-900">{settings.storePhone || settings.phone || "039 6265 421"}</p>
                  </div>
                </a>
              )}
              
              {/* Only show "Quay lại kênh quản trị" when actively logged in through Seller Portal */}
              {isShopAdmin(user) ? (
                <button 
                  type="button"
                  onClick={() => {
                    toggleAdminView(true);
                    setAdminTab('orders');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl bg-[#ee4d2d] hover:bg-[#d73211] text-white text-xs sm:text-sm font-bold shadow-md hover:shadow-lg transition-all cursor-pointer"
                  title="Quay lại Kênh Quản Trị Cửa Hàng"
                >
                  <Store className="w-4 h-4" />
                  <span>Quay lại kênh quản trị</span>
                </button>
              ) : (
                <div className="relative account-menu-container">
                  <div 
                    className="flex items-center gap-3 cursor-pointer group"
                    onClick={() => setShowAccountMenu(!showAccountMenu)}
                  >
                    <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center group-hover:bg-primary-light transition-colors overflow-hidden border-2 border-transparent group-hover:border-primary-light shrink-0">
                      {user?.avatar ? (
                        <img 
                          src={user.avatar} 
                          className="w-full h-full object-cover" 
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}&background=random&color=fff&bold=true`;
                          }}
                        />
                      ) : (
                        <User className="w-5 h-5 text-gray-600" />
                      )}
                    </div>
                    <div className="hidden sm:block text-left">
                      {user ? (
                        <>
                          <p className="text-[10px] font-black text-gray-400 uppercase">Chào bạn,</p>
                          <p className="text-sm font-black text-gray-900 flex items-center gap-1.5">
                            <span className="max-w-[120px] truncate">{user.name}</span>
                          </p>
                        </>
                      ) : (
                        <div className="flex items-center gap-1.5 py-1">
                          <span className="text-sm font-black text-gray-800 tracking-tight group-hover:text-primary-dark transition-colors">Tài khoản</span>
                          <ChevronDown className="w-3.5 h-3.5 text-gray-400 group-hover:text-primary-dark transition-transform group-hover:translate-y-0.5" />
                        </div>
                      )}
                    </div>
                  </div>

                  <AnimatePresence>
                    {showAccountMenu && (
                      <motion.div 
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 10 }}
                        className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden z-50"
                      >
                        {user ? (
                          <div className="p-2">
                            <div className="px-4 py-2 border-b border-gray-50 mb-1">
                              <p className="text-[10px] font-black text-gray-400 uppercase">Đang đăng nhập</p>
                              <p className="text-sm font-black text-primary-dark truncate">{user.name}</p>
                              {user.coins !== undefined && (
                                <div className="mt-1">
                                  <span className="text-[10px] text-yellow-600 font-extrabold flex items-center gap-1">🪙 {(Number(user.coins) || 0).toLocaleString('vi-VN')} xu tích lũy</span>
                                </div>
                              )}
                            </div>
                            <div className="p-1 border-b border-gray-50 mb-1 space-y-0.5">
                              <button 
                                onClick={() => {
                                  setProfileNameInput(user.name || "");
                                  setProfileLastNameInput(user.lastName || "");
                                  setProfileFirstNameInput(user.firstName || "");
                                  setProfileEmailInput(
                                    user.customEmail || (!isSyntheticPhoneEmail(user.email) ? (user.email || "") : "")
                                  );
                                  setProfilePhoneInput(user.phone || "");
                                  setProfileBirthdayInput(user.birthday || "");
                                  setUserProfileTab('info');
                                  setShowUserProfileModal(true);
                                  setShowAccountMenu(false);
                                }}
                                className="w-full flex items-center gap-3 px-3 py-2 text-xs font-bold text-gray-700 hover:bg-primary-light/20 rounded-xl transition-colors text-left cursor-pointer"
                              >
                                <User className="w-4 h-4 text-primary-dark" /> Thông tin người dùng
                              </button>

                              <button 
                                onClick={() => {
                                  setShowWishlistModal(true);
                                  setShowAccountMenu(false);
                                }}
                                className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-gray-700 hover:bg-rose-50 rounded-xl transition-colors text-left cursor-pointer"
                              >
                                <div className="flex items-center gap-3">
                                  <Heart className="w-4 h-4 text-rose-500 fill-rose-500" />
                                  <span>Danh sách yêu thích</span>
                                </div>
                                <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-600 text-[10px] font-black">
                                  {wishlistIds.length}
                                </span>
                              </button>
                            </div>
                            <button 
                              onClick={() => {
                                setShowAccountMenu(false);
                                setShowLogoutConfirmModal(true);
                              }}
                              className="w-full flex items-center gap-3 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50 rounded-xl transition-colors cursor-pointer"
                            >
                              <LogOut className="w-4 h-4 text-red-500" /> Đăng xuất
                            </button>
                          </div>
                        ) : (
                          <div className="p-2 space-y-1">
                            <button 
                              onClick={() => {
                                setAuthError("");
                                setOtpSimulator(null);
                                setLoginForm({ email: "", password: "", name: "", confirmPassword: "", phone: "", identifier: "", lastName: "", firstName: "" });
                                setShowPassword(false);
                                setShowConfirmPassword(false);
                                setAuthMode('login');
                                setShowLogin(true);
                                setShowAccountMenu(false);
                              }}
                              className="w-full flex items-center gap-3 px-4 py-3 text-sm font-bold text-gray-700 hover:bg-primary-light/20 rounded-xl transition-colors cursor-pointer"
                            >
                              <User className="w-4 h-4" /> Đăng nhập
                            </button>
                            <button 
                              onClick={() => {
                                setAuthError("");
                                setRegStep('form');
                                setRegOtpVerified(false);
                                setOtpSimulator(null);
                                setLoginForm({ email: "", password: "", name: "", confirmPassword: "", phone: "", identifier: "", lastName: "", firstName: "" });
                                setShowPassword(false);
                                setShowConfirmPassword(false);
                                setAuthMode('register');
                                setShowLogin(true);
                                setShowAccountMenu(false);
                              }}
                              className="w-full flex items-center gap-3 px-4 py-3 text-sm font-bold text-gray-700 hover:bg-primary-light/20 rounded-xl transition-colors cursor-pointer"
                            >
                              <Sparkles className="w-4 h-4" /> Đăng ký
                            </button>
                            <button 
                              onClick={() => {
                                setShowAccountMenu(false);
                                handleOpenSellerChannel();
                              }}
                              className="w-full flex items-center gap-3 px-4 py-3 text-sm font-bold text-amber-800 hover:bg-amber-50 rounded-xl transition-colors text-left cursor-pointer border-t border-gray-100"
                            >
                              <Store className="w-4 h-4 text-amber-600" /> Kênh bán hàng
                            </button>
                          </div>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              {!isShopAdmin(user) && (
                <>
                  <button 
                    className="relative p-2 text-gray-600 hover:text-primary-dark transition-colors flex flex-col items-center justify-center text-center group cursor-pointer"
                    onClick={() => {
                      if (!user) {
                        setShowOrderTracking(true);
                      } else {
                        setShowMyOrders(true);
                      }
                    }}
                    title={user ? "Đơn hàng của tôi" : "Tra cứu đơn hàng"}
                  >
                    {user ? (
                      <Package className="w-6 h-6 mx-auto group-hover:scale-110 transition-transform" />
                    ) : (
                      <Truck className="w-6 h-6 mx-auto group-hover:scale-110 transition-transform" />
                    )}
                    <span className="hidden sm:block text-[10px] font-black text-gray-400 uppercase mt-1 text-center">
                      {user ? "Đơn hàng" : "Tra cứu đơn"}
                    </span>
                  </button>

                  <button 
                    className="relative p-2 text-gray-600 hover:text-primary-dark transition-colors flex flex-col items-center justify-center text-center group cursor-pointer"
                    onClick={() => setShowCart(true)}
                    title="Giỏ hàng"
                  >
                    <div className="relative flex items-center justify-center">
                      <ShoppingBag className="w-6 h-6 mx-auto group-hover:scale-110 transition-transform" />
                      {cartCount > 0 && (
                        <span className="absolute -top-2 -right-2 bg-red-500 text-white text-[10px] font-black w-5 h-5 rounded-full flex items-center justify-center border-2 border-white">
                          {cartCount}
                        </span>
                      )}
                    </div>
                    <span className="hidden sm:block text-[10px] font-black text-gray-400 uppercase mt-1 text-center">Giỏ hàng</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Mobile Search Bar */}
          <AnimatePresence>
            {showMobileSearch && (
              <motion.div 
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="md:hidden mt-4 overflow-hidden"
              >
                <div className="relative">
                  <input 
                    type="text" 
                    placeholder="Tìm kiếm sản phẩm..." 
                    className="w-full pl-12 pr-4 py-3 bg-gray-100 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary-light"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      if (e.target.value) setProductPage(null);
                    }}
                    autoFocus
                  />
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Sub Nav */}
          <nav className="mt-4 border-t pt-4 flex items-center gap-4 overflow-x-auto no-scrollbar lg:gap-8">
            <button 
                onClick={() => {
                  setSelectedCategory("all");
                  setSelectedSubCategory("all");
                  setProductPage(null);
                }}
                className={`text-sm font-black uppercase tracking-wider flex items-center gap-3 transition-colors shrink-0 ${selectedCategory === "all" && !productPage ? 'text-primary-dark' : 'text-gray-600 hover:text-primary'}`}
              >
                <div className="w-6 h-6 bg-primary-light/20 rounded-lg flex items-center justify-center text-primary-dark">
                  <Home className="w-4 h-4" />
                </div>
                <span className="whitespace-nowrap">Trang chủ</span>
            </button>
            {categories.filter(cat => !cat.isLocked).map(cat => (
              <button 
                key={cat.id} 
                onClick={() => {
                  setSelectedCategory(cat.id);
                  setSelectedSubCategory("all");
                  setProductPage(null);
                }}
                className={`text-sm font-black uppercase tracking-wider flex items-center gap-3 transition-colors shrink-0 ${selectedCategory === cat.id ? 'text-primary-dark' : 'text-gray-600 hover:text-primary'}`}
              >
                {cat.image ? (
                  <img 
                    src={cleanImageUrl(cat.image)} 
                    className="w-6 h-6 rounded-lg object-cover border border-gray-100" 
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = "https://picsum.photos/seed/hanachibi/200/200";
                    }}
                  />
                ) : (
                  getIcon(cat.icon)
                )}
                <span className="whitespace-nowrap">{cat.name}</span>
                <ChevronRight className={`w-3 h-3 transition-transform ${selectedCategory === cat.id ? 'rotate-90' : ''}`} />
              </button>
            ))}
          </nav>
        </div>
      </header>

      {/* Breadcrumbs */}
      <div className="bg-gray-50 py-3 border-b">
        <div className="container mx-auto px-4 flex items-center gap-2 text-xs font-bold text-gray-400">
          <span className="hover:text-primary-dark cursor-pointer" onClick={() => { setSelectedCategory("all"); setSelectedSubCategory("all"); }}>Trang chủ</span>
          <ChevronRight className="w-3 h-3" />
          <span className="hover:text-primary-dark cursor-pointer" onClick={() => setSelectedSubCategory("all")}>
            {categories.find(c => c.id === selectedCategory)?.name || "Tất cả"}
          </span>
          {selectedSubCategory !== "all" && (
            <>
              <ChevronRight className="w-3 h-3" />
              <span className="hover:text-primary-dark cursor-pointer" onClick={() => setProductPage(null)}>{selectedSubCategory}</span>
            </>
          )}
          {productPage && (
            <>
              <ChevronRight className="w-3 h-3" />
              <span className="text-primary-dark line-clamp-1">{productPage.name}</span>
            </>
          )}
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-grow">
        {productPage ? (
          <ProductDetailView
            productPage={productPage}
            onBack={() => setProductPage(null)}
            productPageImageIndex={productPageImageIndex}
            setProductPageImageIndex={setProductPageImageIndex}
            selectedQuickViewImage={selectedQuickViewImage}
            setSelectedQuickViewImage={setSelectedQuickViewImage}
            productPageOptions={productPageOptions}
            setProductPageOptions={setProductPageOptions}
            productPageQuantity={productPageQuantity}
            setProductPageQuantity={setProductPageQuantity}
            getProductReviewStats={getProductReviewStats}
            getSelectedProductVariant={getSelectedProductVariant}
            formatProductPriceDisplay={formatProductPriceDisplay}
            addToCart={addToCart}
            handleBuyNow={handleBuyNow}
            showAlert={showAlert}
            wishlistIds={wishlistIds}
            handleToggleWishlist={handleToggleWishlist}
            canUserReviewProduct={canUserReviewProduct}
            showWriteReview={showWriteReview}
            setShowWriteReview={setShowWriteReview}
            setShowMyOrders={setShowMyOrders}
            user={user}
            setShowLogin={setShowLogin}
            allReviews={allReviews}
            reviewFilterTab={reviewFilterTab}
            setReviewFilterTab={setReviewFilterTab}
            reviewPage={reviewPage}
            setReviewPage={setReviewPage}
            reviewingContext={reviewingContext}
            reviewRating={reviewRating}
            setReviewRating={setReviewRating}
            reviewComment={reviewComment}
            setReviewComment={setReviewComment}
            reviewImages={reviewImages}
            setReviewImages={setReviewImages}
            reviewImageUrlInput={reviewImageUrlInput}
            setReviewImageUrlInput={setReviewImageUrlInput}
            handleAddReviewImageUrl={handleAddReviewImageUrl}
            handleSubmitReview={handleSubmitReview}
            generatePaginationPages={generatePaginationPages}
          />
        ) : (
          <>
            {/* Banner trang CHƯA ĐĂNG NHẬP (Hiển thị slogan Cùng Shop Sinh Viên viết nên ước mơ) */}
            {!user && selectedCategory === "all" && !searchQuery && (
              <section className="relative overflow-hidden bg-white">
                <div className="relative h-[400px] sm:h-[480px] md:h-[580px] lg:h-[620px]">
                  <div className="w-full h-full overflow-hidden relative bg-pink-50/50">
                    <img 
                      src={cleanImageUrl(settings.loginBanner)} 
                      alt="Shop Sinh Viên Banner" 
                      className="w-full h-full object-cover object-center"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        const target = e.target as HTMLImageElement;
                        target.onerror = null;
                        target.src = "https://images.unsplash.com/photo-1513542789411-b6a5d4f31634?auto=format&fit=crop&w=1920&q=80";
                      }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/70 to-transparent flex items-center">
                      <div className="w-full px-6 sm:px-12 md:px-16 lg:px-20">
                        <motion.div
                          initial={{ x: -30, opacity: 0 }}
                          animate={{ x: 0, opacity: 1 }}
                          transition={{ delay: 0.3 }}
                          className="text-left max-w-2xl"
                        >
                          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#ffb7c5]/90 text-white font-black text-xs uppercase tracking-widest mb-4 backdrop-blur-sm shadow-sm">
                            <Sparkles className="w-3.5 h-3.5" /> Chào mừng bạn đến với Shop Sinh Viên
                          </div>
                          <div className="mb-6">
                            <h2 className="text-3xl sm:text-5xl md:text-6xl font-black text-[#c5b4e3] leading-[1.15] tracking-tight drop-shadow-sm whitespace-pre-wrap">
                              {settings.loginBannerText || "Cùng Shop Sinh Viên viết nên ước mơ"}
                            </h2>
                          </div>
                          
                          <p className="text-gray-600 font-semibold text-sm sm:text-base md:text-lg mb-8 max-w-lg leading-relaxed">
                            Khám phá bộ sưu tập văn phòng phẩm pastel ngọt ngào, chất lượng vượt trội dành riêng cho các bạn học sinh, sinh viên.
                          </p>

                          <button 
                            onClick={() => {
                              setAuthError("");
                              setLoginForm({ email: "", password: "", name: "", confirmPassword: "", phone: "", identifier: "", lastName: "", firstName: "" });
                              setShowPassword(false);
                              setShowConfirmPassword(false);
                              setShowLogin(true);
                            }}
                            className="px-8 sm:px-12 py-4 bg-[#ffb7c5] text-white rounded-full font-black text-xs sm:text-base uppercase tracking-widest hover:bg-[#ff8fa3] transition-all hover:scale-105 active:scale-95 shadow-xl shadow-pink-200/50 flex items-center gap-2"
                          >
                            KHÁM PHÁ NGAY ✨
                          </button>
                        </motion.div>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Hero Banner Slider (Các banner danh mục - CHỈ HIỂN THỊ SAU KHI ĐĂNG NHẬP) */}
            {user && selectedCategory === "all" && !searchQuery && (
              <section
                className="relative overflow-hidden bg-white"
                onMouseEnter={() => setIsBannerPaused(true)}
                onMouseLeave={() => setIsBannerPaused(false)}
              >
                <div className="relative h-[400px] sm:h-[480px] md:h-[580px] lg:h-[620px]">
                  <div className="w-full h-full overflow-hidden relative bg-gray-900">
                    {bannerSlides.length > 0 ? (
                      <div className="relative w-full h-full">
                        {bannerSlides.map((slide, idx) => {
                          const isActive = idx === safeCurrentSlide;
                          return (
                            <div
                              key={slide.id || idx}
                              aria-hidden={!isActive}
                              className={`absolute inset-0 w-full h-full overflow-hidden transition-[opacity,transform] duration-[1200ms] ease-[cubic-bezier(0.25,0.1,0.25,1)] will-change-[opacity,transform] motion-reduce:transition-none ${
                                isActive
                                  ? 'opacity-100 scale-100 z-10 pointer-events-auto'
                                  : 'opacity-0 scale-[1.03] z-0 pointer-events-none'
                              }`}
                            >
                              <img
                                src={cleanImageUrl(slide.banner || slide.image || `https://picsum.photos/seed/${slide.id}-hero/1920/800`)}
                                alt={slide.name}
                                className={`w-full h-full object-cover object-center brightness-95 transition-transform duration-[6500ms] ease-out will-change-transform motion-reduce:transition-none ${
                                  isActive ? 'scale-[1.04]' : 'scale-100'
                                }`}
                                referrerPolicy="no-referrer"
                                onError={(e) => {
                                  const target = e.target as HTMLImageElement;
                                  target.onerror = null;
                                  target.src = "https://images.unsplash.com/photo-1585336261026-871d87560e20?auto=format&fit=crop&w=1920&q=80";
                                }}
                              />
                              <div className="absolute inset-0 bg-black/38 flex items-center justify-center">
                                <div
                                  className={`text-center px-4 max-w-3xl transition-[opacity,transform] duration-[900ms] ease-[cubic-bezier(0.25,0.1,0.25,1)] motion-reduce:transition-none ${
                                    isActive ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3 pointer-events-none'
                                  }`}
                                >
                                  <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/20 text-white font-black text-xs uppercase tracking-widest mb-4 backdrop-blur-md border border-white/30">
                                    <Sparkles className="w-3.5 h-3.5" /> Danh mục nổi bật
                                  </div>
                                  <h2 className="text-3xl sm:text-5xl md:text-7xl font-black text-white mb-6 uppercase tracking-tight italic drop-shadow-2xl">
                                    {slide.name}
                                  </h2>
                                  <button
                                    type="button"
                                    onClick={() => setSelectedCategory(slide.id)}
                                    className="px-10 py-4 bg-white hover:bg-primary-light text-gray-900 hover:text-primary-dark rounded-full font-black text-xs sm:text-sm uppercase tracking-widest transition-all duration-300 shadow-2xl hover:scale-105 active:scale-95 inline-flex items-center gap-2 cursor-pointer"
                                  >
                                    Khám phá ngay ✨
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-gray-100">
                        <div className="text-center">
                          <Sparkles className="w-12 h-12 text-primary-dark mx-auto mb-4 animate-bounce" />
                          <p className="text-gray-400 font-black uppercase tracking-widest">Đang tải banner... 🐾</p>
                        </div>
                      </div>
                    )}

                    {bannerSlides.length > 1 && (
                      <>
                        {/* Slider Indicators */}
                        <div className="absolute bottom-6 md:bottom-8 left-1/2 -translate-x-1/2 flex gap-2 sm:gap-3 z-20">
                          {bannerSlides.map((_, index) => (
                            <button
                              key={index}
                              type="button"
                              onClick={() => setCurrentSlide(index)}
                              className={`h-2 rounded-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer ${
                                safeCurrentSlide === index ? 'w-8 sm:w-12 bg-white shadow-lg' : 'w-2 bg-white/50 hover:bg-white/80'
                              }`}
                              title={`Slide ${index + 1}`}
                              aria-label={`Chuyển đến banner ${index + 1}`}
                            />
                          ))}
                        </div>

                        {/* Navigation Arrows */}
                        <button
                          type="button"
                          onClick={() => setCurrentSlide((prev) => (prev - 1 + bannerSlides.length) % bannerSlides.length)}
                          className="absolute left-4 sm:left-6 top-1/2 -translate-y-1/2 w-10 h-10 sm:w-12 sm:h-12 bg-white/20 hover:bg-white/40 backdrop-blur-md rounded-full flex items-center justify-center text-white transition-all duration-300 hover:scale-105 active:scale-95 z-20 border border-white/30 cursor-pointer"
                          aria-label="Previous slide"
                        >
                          <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6 rotate-180" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setCurrentSlide((prev) => (prev + 1) % bannerSlides.length)}
                          className="absolute right-4 sm:right-6 top-1/2 -translate-y-1/2 w-10 h-10 sm:w-12 sm:h-12 bg-white/20 hover:bg-white/40 backdrop-blur-md rounded-full flex items-center justify-center text-white transition-all duration-300 hover:scale-105 active:scale-95 z-20 border border-white/30 cursor-pointer"
                          aria-label="Next slide"
                        >
                          <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </section>
            )}


        {/* Flash Sale Section: Hiển thị khi có ít nhất 1 hình thức Flash Sale đang bật */}
        {selectedCategory === "all" && !searchQuery && (flashSaleModes.periodicEnabled || flashSaleModes.eventsEnabled) && (flashSaleConfig.autoRepeat || !timeLeft.isExpired || activeFlashSaleProducts.length === 0) && (
          <section className="py-12 bg-white relative overflow-hidden">
            <div className="max-w-[1800px] mx-auto px-6">
              <div className="bg-gradient-to-r from-red-50 to-orange-50 rounded-[3rem] p-8 md:p-12 border-2 border-red-100 shadow-2xl relative overflow-hidden">
                <div className="flex flex-col lg:flex-row items-center justify-between mb-10 gap-6 relative z-10 w-full">
                  {/* Bên trái: Tên chương trình Flash Sale & Dòng mô tả lùi vào trong dưới tiêu đề */}
                  <div className="flex items-start gap-2.5 sm:gap-3.5 text-left">
                    <Zap className="w-8 h-8 sm:w-10 sm:h-10 md:w-12 md:h-12 fill-current text-red-500 animate-pulse shrink-0 mt-0.5" />
                    <div className="flex flex-col items-start">
                      <h3 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-black text-red-600 italic tracking-tighter uppercase leading-tight mb-1.5">
                        {activeFlashSaleContext.title}
                      </h3>
                      <p className="text-xs sm:text-sm md:text-base font-bold text-gray-600 tracking-wide pl-2 sm:pl-3">
                        {activeFlashSaleContext.subtitle}
                      </p>
                      {activeFlashSaleContext.teaserText && (
                        <p className="mt-1.5 pl-2 sm:pl-3 text-xs sm:text-sm font-extrabold text-orange-600 flex items-center gap-1.5 animate-pulse">
                          <Sparkles className="w-3.5 h-3.5 shrink-0" />
                          <span>{activeFlashSaleContext.teaserText}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Bên phải: Thời gian đếm ngược */}
                  <div className="flex items-center gap-2.5 sm:gap-3.5 bg-white/95 backdrop-blur-md px-4 sm:px-5 py-2.5 sm:py-3 rounded-2xl sm:rounded-3xl border border-red-200/90 shadow-md shadow-red-500/5 shrink-0">
                    <div className="flex items-center gap-1.5 px-3 py-1 bg-red-50 rounded-full border border-red-100">
                      <Clock className="w-3.5 h-3.5 text-red-600 animate-spin" style={{ animationDuration: '6s' }} />
                      <span className="text-[10px] sm:text-xs font-black text-red-600 uppercase tracking-wider whitespace-nowrap">
                        {activeFlashSaleContext.isUpcoming ? "Bắt đầu sau..." : (timeLeft.isExpired ? "Đã kết thúc" : "Kết thúc sau")}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 sm:gap-2">
                      {[
                        { val: timeLeft.hours, label: 'Giờ' },
                        { val: timeLeft.minutes, label: 'Phút' },
                        { val: timeLeft.seconds, label: 'Giây' }
                      ].map((item, i) => (
                        <div key={i} className="flex items-center gap-1.5 sm:gap-2">
                          <div className="flex flex-col items-center">
                            <div className="w-9 h-9 sm:w-11 sm:h-11 bg-gradient-to-b from-red-600 via-red-600 to-red-700 rounded-xl flex items-center justify-center font-black text-base sm:text-xl text-white font-mono shadow-sm border border-red-400/40">
                              {String(item.val).padStart(2, '0')}
                            </div>
                            <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-red-600 mt-0.5">
                              {item.label}
                            </span>
                          </div>
                          {i < 2 && (
                            <span className="text-base sm:text-xl font-black text-red-500 mb-3 select-none">
                              :
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {activeFlashSaleProducts.length === 0 ? (
                  upcomingPeriodicMysteryState && upcomingPeriodicMysteryState.productCount > 0 ? (
                    <div className="space-y-6">
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
                        {Array.from({ length: Math.min(5, upcomingPeriodicMysteryState.productCount) }).map((_, idx) => (
                          <div
                            key={`mystery-slot-${upcomingPeriodicMysteryState.slot.id}-${idx}`}
                            className="bg-white rounded-[2.5rem] p-5 shadow-xl relative border-2 border-red-100 flex flex-col justify-between select-none"
                          >
                            <div className="absolute top-4 right-4 z-10 bg-red-500 text-white font-black text-xs px-3 py-1 rounded-xl shadow-md">
                              -??%
                            </div>
                            <div>
                              <div className="aspect-square rounded-[2rem] overflow-hidden mb-5 bg-gradient-to-br from-red-50 via-orange-50 to-amber-50 border-2 border-dashed border-red-200 flex flex-col items-center justify-center relative">
                                <HelpCircle className="w-16 h-16 text-red-400 animate-pulse" />
                                <span className="mt-2 text-[11px] font-black uppercase tracking-widest text-red-400">
                                  Bí mật
                                </span>
                              </div>
                              <h4 className="font-bold text-gray-700 text-sm mb-2 line-clamp-1">
                                Sản phẩm bí ẩn #{idx + 1}
                              </h4>
                              <div className="flex items-baseline gap-2 mb-3">
                                <span className="text-xl font-black text-red-500">???đ</span>
                                <span className="text-xs text-gray-300 line-through font-bold">???đ</span>
                              </div>
                              <div className="h-4 bg-red-100 rounded-full overflow-hidden relative mb-4">
                                <div className="h-full bg-gradient-to-r from-red-300 to-orange-300 w-1/3" />
                                <div className="absolute inset-0 flex items-center justify-center">
                                  <span className="text-[10px] font-black text-red-700 uppercase tracking-tighter">
                                    Sắp mở bán lúc {upcomingPeriodicMysteryState.slot.startTime}
                                  </span>
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled
                              className="w-full py-3 bg-gray-100 text-gray-500 rounded-2xl font-black text-xs uppercase tracking-widest cursor-not-allowed border border-gray-200"
                            >
                              Mở bán lúc {upcomingPeriodicMysteryState.slot.startTime} 🔒
                            </button>
                          </div>
                        ))}
                      </div>
                      {upcomingPeriodicMysteryState.productCount > 5 && (
                        <p className="text-center text-xs sm:text-sm font-bold text-red-600">
                          Tổng cộng {upcomingPeriodicMysteryState.productCount} sản phẩm bí ẩn sẽ đồng loạt mở bán lúc {upcomingPeriodicMysteryState.slot.startTime}!
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="bg-white/85 backdrop-blur-sm rounded-[2rem] border-2 border-dashed border-red-200 py-10 px-6 text-center space-y-2">
                      <Zap className="w-8 h-8 text-red-400 mx-auto" />
                      <p className="text-sm sm:text-base font-black text-gray-800">
                        Chương trình Flash Sale đang được kích hoạt
                      </p>
                      <p className="text-xs sm:text-sm font-medium text-gray-500">
                        Hiện chưa có sản phẩm giảm giá nào được thêm vào khung giờ hoặc sự kiện này.
                      </p>
                    </div>
                  )
                ) : (
                  <>
                    {/* Only display 5 items on homepage Flash Sale grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
                      {activeFlashSaleProducts.slice(0, 5).map((product) => {
                        const origPrice = Number(product.originalPrice) || Math.round(product.price * 1.3);
                        const discountPercent = origPrice > product.price 
                          ? Math.round((1 - product.price / origPrice) * 100) 
                          : 0;

                        return (
                          <div key={product.id} className="bg-white rounded-[2.5rem] p-5 shadow-xl relative group hover:-translate-y-2 transition-all duration-500 border-2 border-transparent hover:border-red-200 flex flex-col justify-between">
                            {discountPercent > 0 && (
                              <div className="absolute top-4 right-4 z-10 bg-red-600 text-white font-black text-xs px-3 py-1 rounded-xl shadow-lg">
                                -{discountPercent}%
                              </div>
                            )}
                            <div>
                              <div className="aspect-square rounded-[2rem] overflow-hidden mb-5 bg-gray-50 relative">
                                <img 
                                  src={cleanImageUrl(product.image)} 
                                  alt={product.name} 
                                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" 
                                  referrerPolicy="no-referrer"
                                  onError={(e) => {
                                    (e.target as HTMLImageElement).src = "https://picsum.photos/seed/placeholder-prod/600/600";
                                  }}
                                />
                                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
                                  <button 
                                    onClick={() => openQuickView(product)}
                                    className="w-11 h-11 bg-white text-red-600 rounded-2xl flex items-center justify-center hover:scale-110 transition-transform shadow-xl"
                                    title="Xem nhanh"
                                  >
                                    <Eye className="w-5 h-5" />
                                  </button>
                                  <button 
                                    onClick={() => handleAddToCartClick(product)}
                                    className="w-11 h-11 bg-red-600 text-white rounded-2xl flex items-center justify-center hover:scale-110 transition-transform shadow-xl"
                                    title="Thêm vào giỏ"
                                  >
                                    <ShoppingCart className="w-5 h-5" />
                                  </button>
                                </div>
                              </div>
                              <h4 className="font-bold text-gray-800 text-sm mb-2 line-clamp-1 group-hover:text-red-600 transition-colors">{product.name}</h4>
                              <div className="flex items-baseline gap-2 mb-3">
                                <span className="text-xl font-black text-red-600">{Number(product.price).toLocaleString('vi-VN')}đ</span>
                                {origPrice > 0 && (
                                  <span className="text-xs text-gray-400 line-through font-bold">{Number(origPrice).toLocaleString('vi-VN')}đ</span>
                                )}
                              </div>
                              <div className="h-4 bg-red-100 rounded-full overflow-hidden relative mb-4">
                                <div 
                                  className="h-full bg-gradient-to-r from-red-500 to-orange-500"
                                  style={{ width: `${Math.min(100, Math.max(15, ((product.soldCount || 0) / (product.totalStock || product.saleQuantity || 50)) * 100))}%` }}
                                />
                                <div className="absolute inset-0 flex items-center justify-center">
                                  <span className="text-[10px] font-black text-white uppercase tracking-tighter drop-shadow-sm">
                                    {((product.soldCount || 0) / (product.totalStock || product.saleQuantity || 50)) * 100 > 80 ? 'Sắp cháy 🔥' : `Đã bán ${product.soldCount || 0}/${product.totalStock || product.saleQuantity || 50}`}
                                  </span>
                                </div>
                              </div>
                            </div>
                            <button 
                              onClick={() => {
                                if ((product.options && product.options.length > 0) || product.purchaseMode === 'combo') {
                                  openQuickView(product);
                                } else {
                                  addToCart(product);
                                  setShowCheckout(true);
                                }
                              }}
                              className="w-full py-3 bg-red-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-red-700 transition-all shadow-lg active:scale-95"
                            >
                              Đặt hàng ngay ⚡
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    {/* Button to view all sale items if more than 5 products exist */}
                    {activeFlashSaleProducts.length > 5 && (
                      <div className="mt-8 flex justify-center">
                        <button
                          type="button"
                          onClick={() => setShowAllFlashSalesModal(true)}
                          className="px-8 py-3.5 bg-white hover:bg-red-50 text-red-600 border-2 border-red-200 hover:border-red-300 rounded-2xl font-black text-xs uppercase tracking-wider flex items-center gap-2.5 shadow-md hover:shadow-lg transition-all active:scale-95 group"
                        >
                          <Zap className="w-4 h-4 fill-current text-red-500" />
                          <span>Xem tất cả {activeFlashSaleProducts.length} mặt hàng đang Flash Sale</span>
                          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Products Section */}
        <section className="py-12 bg-white">
          <div className="max-w-[1800px] mx-auto px-6">
            {selectedCategory === "all" && !searchQuery && selectedBrands.length === 0 && priceRange === null ? (
              /* Home Layout: Full-width framed categories matching Flash Sale */
              <div className="space-y-24">
                {categories.filter(c => c.id !== 'all').map(category => {
                  const categoryProducts = (hasLoadedProducts && liveProducts.length > 0 ? liveProducts : PRODUCTS)
                    .filter(p => p.category === category.id)
                    .slice(0, 5);

                  return (
                    <div key={category.id} className="bg-gray-50/50 rounded-[3rem] p-8 md:p-12 border-2 border-gray-100 shadow-xl relative overflow-hidden">
                      <div className="space-y-12">
                        {/* Category Banner - Framed like Flash Sale */}
                        <div className="relative h-[250px] md:h-[450px] rounded-[2rem] overflow-hidden group shadow-lg">
                          <img 
                            src={cleanImageUrl(category.banner || category.image || `https://picsum.photos/seed/${category.id}-banner/1200/400`)} 
                            alt={category.name} 
                            className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-1000"
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              const target = e.target as HTMLImageElement;
                              target.onerror = null;
                              target.src = "https://images.unsplash.com/photo-1585336261026-871d87560e20?auto=format&fit=crop&w=1200&q=80";
                            }}
                          />
                          <div className="absolute inset-0 bg-black/20 flex items-center justify-center px-6">
                            <div className="text-center">
                              <h3 className="text-4xl md:text-7xl font-black text-white mb-8 uppercase tracking-tight italic drop-shadow-2xl">
                                {category.name}
                              </h3>
                              <button 
                                onClick={() => setSelectedCategory(category.id)}
                                className="px-12 py-4 bg-white text-gray-900 rounded-full font-black text-sm uppercase tracking-widest hover:bg-primary-light hover:text-primary-dark transition-all shadow-2xl hover:scale-110 active:scale-95"
                              >
                                Khám phá ngay
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Sub-categories & Products */}
                        <div className="space-y-8">
                          <div className="flex items-center justify-between border-b-2 border-gray-100 pb-4">
                            <div className="flex items-center gap-4 overflow-x-auto no-scrollbar">
                              <button 
                                onClick={() => setSelectedCategory(category.id)}
                                className="px-6 py-2 bg-primary-dark text-white rounded-full text-xs font-black uppercase tracking-widest shadow-lg"
                              >
                                Sản phẩm HOT
                              </button>
                              {(category.subCategories || []).map((sub: string) => (
                                <button 
                                  key={sub}
                                  onClick={() => {
                                    setSelectedCategory(category.id);
                                    setSelectedSubCategory(sub);
                                  }}
                                  className="px-6 py-2 bg-white border-2 border-gray-100 text-gray-400 rounded-full text-xs font-black uppercase tracking-widest hover:border-primary-light hover:text-primary-dark transition-all whitespace-nowrap"
                                >
                                  {sub}
                                </button>
                              ))}
                            </div>
                            <button 
                              onClick={() => setSelectedCategory(category.id)}
                              className="text-xs font-black text-primary-dark uppercase tracking-widest hover:underline underline-offset-4"
                            >
                              Xem tất cả
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
                            {categoryProducts.map((product) => (
                              <div key={product.id} className="bg-white rounded-[2rem] p-4 border-2 border-gray-50 hover:border-primary-light/30 transition-all group flex flex-col h-full shadow-sm hover:shadow-xl relative overflow-hidden">
                                <div className="relative aspect-square rounded-[1.5rem] overflow-hidden mb-4 bg-gray-50">
                                  <img 
                                    src={cleanImageUrl(product.image)} 
                                    alt={product.name} 
                                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" 
                                    referrerPolicy="no-referrer"
                                    onError={(e) => {
                                      (e.target as HTMLImageElement).src = "https://picsum.photos/seed/placeholder-prod/600/600";
                                    }}
                                  />
                                </div>
                                <h4 className="product-name-elegant font-bold text-gray-800 mb-1 line-clamp-1 text-xs group-hover:text-primary-dark transition-colors">{product.name}</h4>
                                <div className="flex items-center justify-between mt-auto">
                                  <span className="text-lg font-black text-primary-dark">{(Number(product.price) || 0).toLocaleString('vi-VN')}đ</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col lg:flex-row gap-12">
                {/* Sidebar Filters */}
                {selectedCategory !== "all" && !searchQuery && (
                <aside className="w-full lg:w-64 shrink-0 space-y-10 lg:sticky lg:top-24 self-start max-h-[calc(100vh-7rem)] overflow-y-auto pr-2 custom-scrollbar">
                  <div>
                    <h4 className="text-sm font-black text-primary-dark uppercase tracking-widest mb-6 border-b-2 border-primary-light pb-2">Loại sản phẩm</h4>
                    <div className="space-y-3">
                      <label className="flex items-center gap-3 cursor-pointer group">
                        <input 
                          type="radio" 
                          name="subcategory"
                          checked={selectedSubCategory === "all"}
                          onChange={() => setSelectedSubCategory("all")}
                          className="w-5 h-5 accent-primary-dark" 
                        />
                        <span className={`text-sm font-bold transition-colors ${selectedSubCategory === "all" ? 'text-primary-dark' : 'text-gray-500 group-hover:text-primary'}`}>
                          {selectedCategory === "all" ? "Tất cả sản phẩm" : `Tất cả ${categories.find(c => c.id === selectedCategory)?.name}`}
                        </span>
                      </label>
                      {Array.from(new Set<string>(selectedCategory === "all" 
                        ? categories.flatMap(c => c.subCategories || [])
                        : categories.find(c => c.id === selectedCategory)?.subCategories || []
                      )).map(sub => (
                        <label key={sub} className="flex items-center gap-3 cursor-pointer group">
                          <input 
                            type="radio" 
                            name="subcategory"
                            checked={selectedSubCategory === sub}
                            onChange={() => setSelectedSubCategory(sub)}
                            className="w-5 h-5 accent-primary-dark" 
                          />
                          <span className={`text-sm font-bold transition-colors ${selectedSubCategory === sub ? 'text-primary-dark' : 'text-gray-500 group-hover:text-primary'}`}>{sub}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h4 className="text-sm font-black text-primary-dark uppercase tracking-widest mb-6 border-b-2 border-primary-light pb-2">Thương hiệu</h4>
                    <div className="space-y-3">
                      {dynamicCategoryBrands.map(brand => (
                        <label key={brand} className="flex items-center gap-3 cursor-pointer group">
                          <input 
                            type="checkbox" 
                            checked={selectedBrands.includes(brand)}
                            onChange={() => toggleBrand(brand)}
                            className="w-5 h-5 accent-primary-dark" 
                          />
                          <span className={`text-sm font-bold transition-colors ${selectedBrands.includes(brand) ? 'text-primary-dark' : 'text-gray-500 group-hover:text-primary'}`}>{brand}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h4 className="text-sm font-black text-primary-dark uppercase tracking-widest mb-6 border-b-2 border-primary-light pb-2">Mức giá</h4>
                    <div className="space-y-3">
                      {[
                        { label: "Tất cả mức giá", range: null },
                        { label: "Dưới 20.000đ", range: [0, 20000] },
                        { label: "20.000đ - 50.000đ", range: [20000, 50000] },
                        { label: "50.000đ - 100.000đ", range: [50000, 100000] },
                        { label: "Trên 100.000đ", range: [100000, 1000000] }
                      ].map((item, i) => (
                        <label key={i} className="flex items-center gap-3 cursor-pointer group">
                          <input 
                            type="radio" 
                            name="priceRange"
                            checked={JSON.stringify(priceRange) === JSON.stringify(item.range)}
                            onChange={() => setPriceRange(item.range as [number, number] | null)}
                            className="w-5 h-5 accent-primary-dark" 
                          />
                          <span className={`text-sm font-bold transition-colors ${JSON.stringify(priceRange) === JSON.stringify(item.range) ? 'text-primary-dark' : 'text-gray-500 group-hover:text-primary'}`}>
                            {item.label}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                </aside>
              )}

              {/* Main Products Area */}
              <div className="flex-grow">
                <div className="flex flex-col md:flex-row md:items-center justify-between mb-10 gap-6">
                  <h3 className="text-3xl font-black text-gray-900 uppercase italic">
                    {searchQuery ? `Kết quả tìm kiếm cho: "${searchQuery}"` : (categories.find(c => c.id === selectedCategory)?.name || "Danh mục")}
                  </h3>
                  <div className="flex items-center gap-4 overflow-x-auto pb-2 md:pb-0">
                    <span className="text-xs font-black text-gray-400 uppercase whitespace-nowrap">Sắp xếp:</span>
                    {[
                      { id: 'name-asc', label: 'Tên A → Z' },
                      { id: 'name-desc', label: 'Tên Z → A' },
                      { id: 'price-asc', label: 'Giá tăng dần' },
                      { id: 'price-desc', label: 'Giá giảm dần' },
                      { id: 'newest', label: 'Hàng mới' }
                    ].map(sort => (
                      <button 
                        key={sort.id}
                        onClick={() => setSortBy(sort.id as any)}
                        className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider transition-all whitespace-nowrap ${sortBy === sort.id ? 'bg-primary-dark text-white shadow-lg' : 'bg-gray-100 text-gray-400 hover:bg-gray-200'}`}
                      >
                        {sort.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
                  {paginatedProducts.map((product) => (
                    <div key={product.id} className="bg-white rounded-[2.5rem] p-6 border-2 border-gray-50 hover:border-primary-light shadow-sm hover:shadow-2xl transition-all group flex flex-col h-full relative overflow-hidden">
                      {/* Status Tags */}
                      <div className="absolute top-4 left-4 z-10 flex flex-col gap-2">
                        {product.isFlashSale && (
                          <span className="bg-red-600 text-white text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-tighter flex items-center gap-1 shadow-lg">
                            <Zap className="w-3 h-3 fill-current" /> SALE
                          </span>
                        )}
                        {product.isNew && (
                          <span className="bg-primary-dark text-white text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-tighter shadow-lg">NEW</span>
                        )}
                      </div>

                      <div 
                        className="relative aspect-square rounded-[2rem] overflow-hidden mb-6 bg-gray-50 cursor-pointer group/img"
                        onClick={() => {
                          setProductPage(product);
                          setProductPageQuantity(product.minQuantity || 1);
                          setProductPageOptions({});
                          setSelectedQuickViewImage(null); // Reset to allow auto-slide to start
                          window.scrollTo(0, 0);
                        }}
                      >
                        <img 
                          src={cleanImageUrl(product.image) || "https://picsum.photos/seed/pink-panther/400/400"} 
                          alt={product.name} 
                          className="w-full h-full object-cover group-hover/img:scale-110 transition-transform duration-700" 
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            const target = e.target as HTMLImageElement;
                            if (!target.src.includes("pink-panther")) {
                              target.src = "https://picsum.photos/seed/pink-panther/400/400";
                            }
                          }}
                        />
                        {product.totalStock === 0 && (
                          <div className="absolute top-3 left-3 bg-red-600/90 backdrop-blur-xs text-white text-[10px] font-black px-2.5 py-1 rounded-lg uppercase tracking-wider shadow-md">
                            Hết hàng
                          </div>
                        )}
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center gap-3">
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              openQuickView(product);
                            }}
                            className="w-12 h-12 bg-white text-gray-900 rounded-2xl flex items-center justify-center hover:scale-110 transition-transform shadow-xl cursor-pointer"
                          >
                            <Eye className="w-6 h-6" />
                          </button>
                          <button 
                            disabled={product.totalStock === 0}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (product.totalStock === 0) {
                                showAlert("Sản phẩm này hiện đã hết hàng! 🌸", "error");
                                return;
                              }
                              handleAddToCartClick(product);
                            }}
                            className={`w-12 h-12 rounded-2xl flex items-center justify-center hover:scale-110 transition-transform shadow-xl ${
                              product.totalStock === 0 
                                ? 'bg-gray-400 text-white cursor-not-allowed opacity-60' 
                                : 'bg-primary-dark text-white cursor-pointer'
                            }`}
                          >
                            <ShoppingCart className="w-6 h-6" />
                          </button>
                        </div>
                      </div>

                      <div className="flex-grow">
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-[10px] font-black text-primary-dark uppercase tracking-widest px-2 py-0.5 bg-primary-light/30 rounded-md">
                            {categories.find(c => c.id === product.category)?.name}
                          </span>
                          <span className="text-[10px] font-bold text-gray-400 capitalize">{product.brand}</span>
                        </div>
                        <h4 
                          className="product-name-elegant font-bold text-gray-800 mb-1 line-clamp-2 text-sm sm:text-base hover:text-primary-dark transition-colors cursor-pointer"
                          onClick={() => {
                            setProductPage(product);
                            setProductPageQuantity(product.minQuantity || 1);
                            setProductPageOptions({});
                            setSelectedQuickViewImage(null); // Reset to allow auto-slide to start
                            window.scrollTo(0, 0);
                          }}
                        >
                          {product.name}
                        </h4>
                        
                        {(() => {
                          const stats = getProductReviewStats(product.id);
                          return (
                            <div className="flex items-center gap-1 mb-4">
                              {[1, 2, 3, 4, 5].map((s) => (
                                <Star 
                                  key={s} 
                                  className={`w-3 h-3 ${stats.count > 0 && s <= Math.round(stats.rating) ? 'fill-yellow-400 text-yellow-400' : 'text-gray-200'}`} 
                                />
                              ))}
                              <span className="text-[10px] text-gray-400 font-bold ml-1">
                                {stats.shortDisplay}
                              </span>
                            </div>
                          );
                        })()}
                      </div>

                      <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-50">
                        <div className="flex flex-col">
                          {product.originalPrice && (
                            <span className="text-xs text-gray-400 line-through font-bold">
                              {(Number(product.originalPrice) || 0).toLocaleString('vi-VN')}đ
                            </span>
                          )}
                          <span className="text-xl font-black text-primary-dark tracking-tighter">
                            {formatProductPriceDisplay(product)}
                          </span>
                        </div>
                        <button 
                          disabled={product.totalStock === 0}
                          onClick={() => {
                            if (product.totalStock === 0) {
                              showAlert("Sản phẩm này hiện đã hết hàng! 🌸", "error");
                              return;
                            }
                            handleBuyNowClick(product);
                          }}
                          className={`px-6 py-2.5 rounded-2xl font-black text-xs uppercase tracking-widest transition-all shadow-lg active:scale-95 ${
                            product.totalStock === 0 
                              ? 'bg-gray-300 text-gray-500 cursor-not-allowed shadow-none' 
                              : 'bg-primary-dark text-white hover:bg-black cursor-pointer'
                          }`}
                        >
                          {product.totalStock === 0 ? 'Hết hàng' : 'Mua ngay'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Product Pagination (< 1 2 3 ... >) - 20 products per page */}
                {totalProductPages > 1 && (
                  <div className="flex items-center justify-center gap-2 mt-12 pt-8 border-t border-gray-100">
                    <button
                      type="button"
                      onClick={() => {
                        setProductListPage(prev => Math.max(prev - 1, 1));
                        window.scrollTo({ top: 400, behavior: 'smooth' });
                      }}
                      disabled={productListPage === 1}
                      className="p-2.5 rounded-xl border border-gray-200 text-gray-500 hover:border-primary-dark hover:text-primary-dark disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                      title="Trang trước"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>

                    <div className="flex items-center gap-1.5">
                      {generatePaginationPages(productListPage, totalProductPages).map((p, idx) => (
                        typeof p === 'number' ? (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              setProductListPage(p);
                              window.scrollTo({ top: 400, behavior: 'smooth' });
                            }}
                            className={`w-10 h-10 rounded-xl font-black text-sm transition-all ${
                              productListPage === p
                                ? 'bg-primary-dark text-white shadow-md'
                                : 'bg-white border border-gray-200 text-gray-700 hover:border-primary-light hover:text-primary-dark'
                            }`}
                          >
                            {p}
                          </button>
                        ) : (
                          <span key={idx} className="w-8 text-center text-gray-400 font-black">...</span>
                        )
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setProductListPage(prev => Math.min(prev + 1, totalProductPages));
                        window.scrollTo({ top: 400, behavior: 'smooth' });
                      }}
                      disabled={productListPage === totalProductPages}
                      className="p-2.5 rounded-xl border border-gray-200 text-gray-500 hover:border-primary-dark hover:text-primary-dark disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                      title="Trang sau"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </div>
                )}

                {filteredProducts.length === 0 && (
                  <div className="text-center py-20 bg-gray-50 rounded-[4rem] border-2 border-dashed border-gray-200">
                    <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center mx-auto mb-6 shadow-xl">
                      <Sparkles className="w-10 h-10 text-gray-200" />
                    </div>
                    <p className="text-gray-400 font-black uppercase tracking-widest">Không tìm thấy sản phẩm phù hợp 🐾</p>
                    <button 
                      onClick={() => {
                        setSelectedCategory("all");
                        setSearchQuery("");
                        setPriceRange(null);
                      }}
                      className="mt-6 text-primary-dark font-black uppercase text-xs tracking-widest hover:underline"
                    >
                      Thiết lập lại bộ lọc
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

        {/* Why Choose Us & Newsletter - Chỉ hiện ở phần trang chủ */}
        {selectedCategory === "all" && !searchQuery && selectedBrands.length === 0 && priceRange === null && !productPage && (
          <>
            {/* Why Choose Us */}
            <section className="py-24 sm:py-32 bg-white relative overflow-hidden">
              <div className="container mx-auto px-4">
                <div className="text-center mb-16 sm:mb-20">
                  <h3 className="text-3xl sm:text-4xl font-black text-gray-900 mb-4 tracking-tight">Tại Sao Chọn Shop Sinh Viên?</h3>
                  <p className="text-primary-dark font-bold uppercase tracking-[0.3em] text-xs">Cam kết chất lượng từ tâm</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8 sm:gap-12">
                  {[
                    { title: "Thiết kế độc quyền", desc: "Sản phẩm mang đậm phong cách Pink Panther & Shop Sinh Viên.", icon: Sparkles, color: "bg-pastel-pink" },
                    { title: "Chất lượng cao cấp", desc: "Tuyển chọn kỹ lưỡng từ những nhà cung cấp uy tín nhất.", icon: Star, color: "bg-pastel-yellow" },
                    { title: "Giao hàng siêu tốc", desc: "Nhận hàng trong vòng 2h tại khu vực nội thành.", icon: ShoppingBag, color: "bg-pastel-blue" }
                  ].map((item, i) => (
                    <div key={i} className="flex flex-col items-center text-center p-8 sm:p-12 rounded-[3.5rem] bg-gray-50 hover:bg-white hover:shadow-2xl transition-all duration-500 group border-2 border-transparent hover:border-primary-light/20">
                      <div className={`w-20 sm:w-24 h-20 sm:h-24 ${item.color} rounded-[2rem] flex items-center justify-center mb-6 sm:mb-8 shadow-lg group-hover:rotate-12 transition-transform`}>
                        <item.icon className="w-9 sm:w-10 h-9 sm:h-10 text-primary-dark" />
                      </div>
                      <h4 className="text-lg sm:text-xl font-black text-gray-900 mb-3 sm:mb-4">{item.title}</h4>
                      <p className="text-gray-500 font-medium leading-relaxed text-sm">{item.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Newsletter */}
            <section className="py-24 sm:py-32 bg-primary-dark relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-full opacity-10 pointer-events-none">
                <div className="absolute top-10 left-10 w-20 h-20 bg-white rounded-full blur-3xl" />
                <div className="absolute bottom-10 right-10 w-40 h-40 bg-white rounded-full blur-3xl" />
              </div>
              <div className="container mx-auto px-4 relative z-10">
                <div className="max-w-4xl mx-auto bg-white/10 backdrop-blur-md rounded-[3.5rem] p-8 sm:p-16 md:p-20 text-center border border-white/20 shadow-2xl">
                  <h3 className="text-3xl sm:text-4xl md:text-5xl font-black text-white mb-6 sm:mb-8 tracking-tight">Nhận Ưu Đãi Từ Báo Hồng! 🐾</h3>
                  <p className="text-white/90 text-sm sm:text-lg mb-8 sm:mb-12 font-medium max-w-2xl mx-auto">
                    Đăng ký nhận tin để không bỏ lỡ các bộ sưu tập mới nhất cùng mã giảm giá độc quyền dành riêng cho bạn.
                  </p>
                  <form onSubmit={handleSubscribeNewsletter} className="flex flex-col sm:flex-row gap-3 max-w-xl mx-auto">
                    <input 
                      type="email" 
                      required
                      value={newsletterEmail}
                      onChange={e => setNewsletterEmail(e.target.value)}
                      placeholder="Nhập email của bạn tại đây..." 
                      className="flex-grow px-8 py-4 sm:py-5 rounded-full bg-white/15 border-2 border-white/30 text-white placeholder:text-white/60 focus:outline-none focus:border-white transition-all font-bold text-sm sm:text-base backdrop-blur-sm"
                    />
                    <button 
                      type="submit"
                      disabled={isSubscribingNewsletter}
                      className="px-8 sm:px-10 py-4 sm:py-5 rounded-full bg-white text-primary-dark font-black hover:bg-black hover:text-white hover:scale-105 transition-all shadow-xl text-sm sm:text-base uppercase tracking-wider shrink-0 disabled:opacity-50"
                    >
                      {isSubscribingNewsletter ? "Đang gửi..." : "Đăng ký ngay"}
                    </button>
                  </form>
                  <p className="text-white/70 text-xs mt-4 font-semibold">
                    * Nhận tin về các sản phẩm mới và mã voucher giảm giá độc quyền qua hòm thư điện tử.
                  </p>
                </div>
              </div>
            </section>
          </>
        )}
      </>
    )}
  </main>

      {/* Login Modal */}
      <AnimatePresence>
        {showLogin && (
          <AuthModal
            onClose={() => {
              setShowLogin(false);
              setAuthError("");
              setRegStep('form');
              setRegOtpVerified(false);
              setOtpSimulator(null);
            }}
            mascotImage={settings.mascotImage}
            authMode={authMode}
            setAuthMode={setAuthMode}
            regStep={regStep}
            setRegStep={setRegStep}
            forgotStep={forgotStep}
            setForgotStep={setForgotStep}
            otpSimulator={otpSimulator}
            setOtpSimulator={setOtpSimulator}
            setRegOtpInput={setRegOtpInput}
            setForgotOtpInput={setForgotOtpInput}
            showAlert={showAlert}
            handleForgotSearchAccount={handleForgotSearchAccount}
            forgotIdentifier={forgotIdentifier}
            setForgotIdentifier={setForgotIdentifier}
            authError={authError}
            setAuthError={setAuthError}
            isSearchingAccount={isSearchingAccount}
            forgotAccount={forgotAccount}
            forgotMethod={forgotMethod}
            setForgotMethod={setForgotMethod}
            handleSendForgotOtp={handleSendForgotOtp}
            handleVerifyForgotOtp={handleVerifyForgotOtp}
            forgotCountdown={forgotCountdown}
            forgotResendCountdown={forgotResendCountdown}
            formatTimer={formatTimer}
            isVerifyingOtp={isVerifyingOtp}
            forgotOtpInput={forgotOtpInput}
            handleSubmitForgotNewPassword={handleSubmitForgotNewPassword}
            showForgotNewPassword={showForgotNewPassword}
            setShowForgotNewPassword={setShowForgotNewPassword}
            forgotNewPassword={forgotNewPassword}
            setForgotNewPassword={setForgotNewPassword}
            showForgotConfirmPassword={showForgotConfirmPassword}
            setShowForgotConfirmPassword={setShowForgotConfirmPassword}
            forgotConfirmNewPassword={forgotConfirmNewPassword}
            setForgotConfirmNewPassword={setForgotConfirmNewPassword}
            isSubmittingForgotNewPwd={isSubmittingForgotNewPwd}
            maskEmail={maskEmail}
            maskPhone={maskPhone}
            resetPasswordState={resetPasswordState}
            handleConfirmPasswordReset={handleConfirmPasswordReset}
            showNewPasswordReset={showNewPasswordReset}
            setShowNewPasswordReset={setShowNewPasswordReset}
            newPasswordInputReset={newPasswordInputReset}
            setNewPasswordInputReset={setNewPasswordInputReset}
            showConfirmNewPasswordReset={showConfirmNewPasswordReset}
            setShowConfirmNewPasswordReset={setShowConfirmNewPasswordReset}
            confirmNewPasswordInputReset={confirmNewPasswordInputReset}
            setConfirmNewPasswordInputReset={setConfirmNewPasswordInputReset}
            isSubmittingNewPassword={isSubmittingNewPassword}
            handleRegisterFormSubmit={handleRegisterFormSubmit}
            loginForm={loginForm}
            setLoginForm={setLoginForm}
            showPassword={showPassword}
            setShowPassword={setShowPassword}
            showConfirmPassword={showConfirmPassword}
            setShowConfirmPassword={setShowConfirmPassword}
            handleSendRegOtp={handleSendRegOtp}
            handleVerifyRegOtp={handleVerifyRegOtp}
            handleCompletePhoneRegister={handleCompletePhoneRegister}
            regCountdown={regCountdown}
            regResendCountdown={regResendCountdown}
            isVerifyingRegOtp={isVerifyingRegOtp}
            regOtpInput={regOtpInput}
            handleAuth={handleAuth}
            handleGoogleSignIn={handleGoogleSignIn}
            isSendingSmsOtp={isSendingSmsOtp}
            isAuthSubmitting={isAuthSubmitting}
          />
        )}
      </AnimatePresence>
      {/* My Orders Modal */}
      <AnimatePresence>
        {showMyOrders && (
          <MyOrdersModal
            onClose={() => setShowMyOrders(false)}
            user={user}
            orders={orders}
            myOrdersTab={myOrdersTab}
            setMyOrdersTab={setMyOrdersTab}
            returnRequests={returnRequests}
            allReviews={allReviews}
            onOpenOrderTracking={() => {
              setShowMyOrders(false);
              setShowOrderTracking(true);
            }}
            onOpenLogin={() => {
              setShowMyOrders(false);
              setLoginForm({ email: "", password: "", name: "", confirmPassword: "", phone: "", identifier: "", lastName: "", firstName: "" });
              setShowPassword(false);
              setShowConfirmPassword(false);
              setShowLogin(true);
            }}
            onOpenCancelModal={(order) => {
              setCancellingOrder(order);
              setShowCancelModal({ orderId: order.id, type: 'customer' });
              setCancelStep('confirm');
            }}
            onOpenReturnDetailModal={(req) => setShowReturnDetailModal(req)}
            onOpenReturnModal={(order) => setShowReturnModal({ order })}
            onConfirmReceived={handleConfirmReceived}
            onReviewProductsOfOrder={handleReviewProductsOfOrder}
            onViewOrderReview={(order) => setViewingReviewOrder(order)}
            onReorder={handleReorder}
            onOpenOrderDetail={(order) => setOrderDetail(order)}
            onOpenBankPayment={(order) => {
              setShowMyOrders(false);
              setStandaloneBankPaymentOrder(order);
            }}
          />
        )}
      </AnimatePresence>

      {/* Shared Modals */}

      <ReturnAndReviewModals
        showProductReviewSelector={showProductReviewSelector}
        setShowProductReviewSelector={setShowProductReviewSelector}
        allReviews={allReviews}
        onStartReviewProduct={(product, orderId) => {
          setProductPage(product);
          setProductPageQuantity(product.minQuantity || 1);
          setProductPageOptions({});
          setReviewingContext({
            orderId,
            productId: product.id.toString()
          });
          setShowProductReviewSelector(null);
          setShowMyOrders(false);
          setTimeout(() => {
            const reviewsSection = document.getElementById("product-reviews");
            if (reviewsSection) {
              reviewsSection.scrollIntoView({ behavior: "smooth", block: "start" });
            }
          }, 300);
        }}
        showOutOfStockModal={showOutOfStockModal}
        setShowOutOfStockModal={setShowOutOfStockModal}
        affectedOrders={affectedOrders}
        setAffectedOrders={setAffectedOrders}
        handleUpdateOrderStatus={handleUpdateOrderStatus}
        showReturnModal={showReturnModal}
        setShowReturnModal={setShowReturnModal}
        returnSelectedItems={returnSelectedItems}
        handleToggleReturnItem={handleToggleReturnItem}
        returnReason={returnReason}
        setReturnReason={setReturnReason}
        returnNotes={returnNotes}
        setReturnNotes={setReturnNotes}
        returnProofImages={returnProofImages}
        setReturnProofImages={setReturnProofImages}
        newProofImageInput={newProofImageInput}
        setNewProofImageInput={setNewProofImageInput}
        returnProofVideo={returnProofVideo}
        setReturnProofVideo={setReturnProofVideo}
        returnRefundMethod={returnRefundMethod}
        setReturnRefundMethod={setReturnRefundMethod}
        user={user}
        handleSubmitReturnRequest={handleSubmitReturnRequest}
        showReturnDetailModal={showReturnDetailModal}
        setShowReturnDetailModal={setShowReturnDetailModal}
        viewingReviewOrder={viewingReviewOrder}
        setViewingReviewOrder={setViewingReviewOrder}
        previewImageModal={previewImageModal}
        setPreviewImageModal={setPreviewImageModal}
      />

      {/* Order Tracking Modal for Guests and Users */}
      <AnimatePresence>
        {showOrderTracking && (
          <OrderTrackingModal
            onClose={() => {
              setShowOrderTracking(false);
              setTrackingVerification(null);
              setVerifiedTrackingPhones([]);
            }}
            orderTrackingInput={orderTrackingInput}
            setOrderTrackingInput={setOrderTrackingInput}
            handleSearchOrder={handleSearchOrder}
            isSearchingOrder={isSearchingOrder}
            hasSearchedOrder={hasSearchedOrder}
            orderTrackingResults={orderTrackingResults}
            accountLinkedNotice={accountLinkedNotice}
            onOpenLogin={() => {
              setShowOrderTracking(false);
              setTrackingVerification(null);
              setLoginForm({ email: "", password: "", name: "", confirmPassword: "", phone: "", identifier: "", lastName: "", firstName: "" });
              setShowPassword(false);
              setShowConfirmPassword(false);
              setShowLogin(true);
            }}
            showAlert={showAlert}
            onConfirmReceived={handleConfirmReceived}
            onOpenBankPayment={(order) => {
              setShowOrderTracking(false);
              setStandaloneBankPaymentOrder(order);
            }}
            onCheckPaymentStatus={handleCheckPaymentStatus}
            pendingPaymentResults={orderTrackingPendingResults}
            trackingVerification={trackingVerification}
            setTrackingVerification={setTrackingVerification}
            onVerifyTrackingAccess={handleVerifyTrackingAccess}
            onResendTrackingOtp={handleResendTrackingOtp}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {quickViewProduct && (
          <QuickViewModal
            quickViewProduct={quickViewProduct}
            onClose={() => setQuickViewProduct(null)}
            selectedQuickViewImage={selectedQuickViewImage}
            setSelectedQuickViewImage={setSelectedQuickViewImage}
            quickViewOptions={quickViewOptions}
            setQuickViewOptions={setQuickViewOptions}
            quickViewQuantity={quickViewQuantity}
            setQuickViewQuantity={setQuickViewQuantity}
            getProductReviewStats={getProductReviewStats}
            getSelectedProductVariant={getSelectedProductVariant}
            formatProductPriceDisplay={formatProductPriceDisplay}
            showAlert={showAlert}
            addToCart={addToCart}
            handleBuyNow={handleBuyNow}
            wishlistIds={wishlistIds}
            handleToggleWishlist={handleToggleWishlist}
          />
        )}
      </AnimatePresence>

      {/* Checkout Modal */}
      <AnimatePresence>
        {showCheckout && (
          <CheckoutModal
            onClose={() => {
              setShowCheckout(false);
              setOrderStatus('idle');
              setDirectBuyItem(null);
              setShowAddressPicker(false);
              setShowQR(false);
              setActiveBankPaymentOrder(null);
            }}
            onContinueShopping={() => {
              setShowCheckout(false);
              setOrderStatus('idle');
              setActiveBankPaymentOrder(null);
            }}
            orderStatus={orderStatus}
            lastPlacedOrderCode={lastPlacedOrderCode}
            user={user}
            onTrackOrder={(code) => {
              setShowCheckout(false);
              setOrderStatus('idle');
              setActiveBankPaymentOrder(null);
              setOrderTrackingInput(code);
              setShowOrderTracking(true);
              handleSearchOrder(code);
            }}
            showAlert={showAlert}
            showQR={showQR}
            setShowQR={setShowQR}
            customerInfo={customerInfo}
            setCustomerInfo={setCustomerInfo}
            cartTotal={cartTotal}
            vouchers={vouchers}
            userVoucherUsageMap={userVoucherUsageMap}
            getEffectiveShippingFee={getEffectiveShippingFee}
            settings={settings}
            executeCompleteCheckout={executeCompleteCheckout}
            handleInitiateCheckout={handleInitiateCheckout}
            itemsToCheckout={itemsToCheckout}
            handleUpdateCheckoutOption={handleUpdateCheckoutOption}
            handleUpdateCheckoutQuantity={handleUpdateCheckoutQuantity}
            handleSetCheckoutQuantity={handleSetCheckoutQuantity}
            showAddressPicker={showAddressPicker}
            setShowAddressPicker={setShowAddressPicker}
            onOpenAddNewAddress={() => {
              setNewAddressForm({
                name: user?.name || "",
                phone: user?.phone || "",
                province: "",
                district: "",
                ward: "",
                address: "",
                isDefault: false
              });
              setShowAddAddressModal(true);
            }}
            loadingLocations={loadingLocations}
            provinces={provinces}
            districts={districts}
            wards={wards}
            shippingConfig={shippingConfig}
            checkoutBlacklistStatus={checkoutBlacklistStatus}
            onOpenVoucherModal={(tab = 'all') => {
              setVoucherModalTab(tab);
              setShowVoucherModal(true);
            }}
            activeBankPaymentOrder={activeBankPaymentOrder}
            onBackToOrderFromPayment={handleBackToOrderFromPayment}
            onCheckPaymentStatus={handleCheckPaymentStatus}
            isCheckingPaymentStatus={isCheckingPaymentStatus}
            coinSettings={coinSettings}
          />
        )}
      </AnimatePresence>

      {/* Floating Messenger Button (Chat với shop) */}
      <button 
        type="button"
        onClick={openMessenger}
        className="fixed bottom-6 right-6 sm:bottom-8 sm:right-8 z-[80] w-14 h-14 sm:w-16 sm:h-16 rounded-full shadow-2xl flex items-center justify-center hover:scale-110 active:scale-95 transition-all group cursor-pointer bg-gradient-to-tr from-[#0084FF] via-[#7B3FE4] to-[#FF4571] border-2 border-white"
        title="Chat với shop qua Messenger"
      >
        <svg viewBox="0 0 24 24" className="w-8 h-8 fill-white drop-shadow-sm" xmlns="http://www.w3.org/2000/svg">
          <path d="M12 2C6.36 2 2 6.13 2 11.7c0 2.91 1.19 5.43 3.14 7.15.16.14.26.35.26.57l-.07 1.78c-.03.73.71 1.25 1.37.95l1.98-.89c.18-.08.38-.09.57-.03.88.25 1.82.38 2.75.38 5.64 0 10-4.13 10-9.7S17.64 2 12 2zm1.19 12.06l-2.58-2.75-5.04 2.75 5.54-5.88 2.65 2.75 4.97-2.75-5.54 5.88z"/>
        </svg>
        <div className="absolute right-18 sm:right-20 bg-white px-3.5 py-2 rounded-2xl shadow-xl text-xs font-black text-[#0084FF] opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap border-2 border-[#0084FF]/20 pointer-events-none">
          Chat Messenger với shop💬
        </div>
      </button>

      {/* Floating Pink Panther Mascot - Trợ lý mua sắm & tư vấn của Shop Sinh Viên */}
      {/* Đặt ở bên phải, bên trên phần chat với shop */}
      <div className="fixed bottom-24 right-6 sm:bottom-28 sm:right-8 z-[85]">
        <motion.div 
          animate={{ y: [0, -6, 0] }} 
          transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}
          className="relative group"
        >
          <div className="absolute right-18 sm:right-20 top-1/2 -translate-y-1/2 bg-white px-3.5 py-2 rounded-2xl shadow-xl text-xs font-black text-pink-600 opacity-0 group-hover:opacity-100 transition-opacity duration-300 whitespace-nowrap border-2 border-pink-200 pointer-events-none flex items-center gap-1.5 shadow-pink-100">
            <span>🐾 Pink Panther</span>
          </div>

          <button
            type="button"
            onClick={() => setShowPinkPantherAssistant(prev => !prev)}
            className="w-14 h-14 sm:w-16 sm:h-16 bg-white rounded-full border-3 border-pink-400 shadow-2xl flex items-center justify-center overflow-hidden hover:scale-110 active:scale-95 transition-all cursor-pointer relative group-hover:ring-4 group-hover:ring-pink-200"
            title="Trợ lý mua sắm & tư vấn Pink Panther"
          >
            <img 
              src={cleanImageUrl(settings.mascotImage)} 
              alt="Pink Panther" 
              className="w-full h-full object-cover"
              onError={(e) => {
                (e.target as HTMLImageElement).src = "https://picsum.photos/seed/hanachibi-mascot/200/200";
              }}
            />
            {/* Cute AI badge */}
            <span className="absolute -bottom-0.5 right-0 bg-pink-500 text-white text-[9px] font-black px-1.5 py-0.2 rounded-full border border-white shadow-sm flex items-center gap-0.5">
              AI 🐾
            </span>
          </button>
        </motion.div>
      </div>

      {/* Pink Panther AI Shopping & Consulting Assistant Dialog */}
      <AnimatePresence>
        {showPinkPantherAssistant && (
          <PinkPantherAssistantModal
            onClose={() => setShowPinkPantherAssistant(false)}
            mascotImage={settings.mascotImage}
            aiAssistantMessages={aiAssistantMessages}
            setAiAssistantMessages={(updater) => {
              if (aiStreamIntervalRef.current) {
                window.clearInterval(aiStreamIntervalRef.current);
                aiStreamIntervalRef.current = null;
              }
              if (aiStreamAbortRef.current) {
                aiStreamAbortRef.current.abort();
                aiStreamAbortRef.current = null;
              }
              setAiAssistantMessages(updater);
            }}
            isAiLoading={isAiLoading}
            chatMessagesEndRef={chatMessagesEndRef}
            aiAssistantInput={aiAssistantInput}
            setAiAssistantInput={setAiAssistantInput}
            handleSendPinkPantherMessage={handleSendPinkPantherMessage}
            onSelectProduct={(prod) => {
              setProductPage(prod);
              setProductPageQuantity(prod.minQuantity || 1);
              setProductPageOptions({});
              setShowPinkPantherAssistant(false);
            }}
            onAddToCart={(prod) => {
              handleAddToCartClick(prod);
            }}
          />
        )}
      </AnimatePresence>

      {/* Cart Drawer */}
      <AnimatePresence>
        {showCart && (
          <CartDrawer
            onClose={() => setShowCart(false)}
            cart={cart}
            setCart={setCart}
            cartCount={cartCount}
            cartTotal={cartTotal}
            selectedCartItems={selectedCartItems}
            setSelectedCartItems={setSelectedCartItems}
            getCartItemId={getCartItemId}
            onSelectProduct={(product, selectedOptions) => {
              setProductPage(product);
              setProductPageQuantity(product.minQuantity || 1);
              setProductPageOptions(selectedOptions || {});
              setShowCart(false);
            }}
            onCheckout={() => {
              setShowCart(false);
              setShowCheckout(true);
            }}
          />
        )}
      </AnimatePresence>


        </>
      )}

      <OrderDetailAndCancelModals
        orderDetail={orderDetail}
        setOrderDetail={setOrderDetail}
        isAdminView={isAdminView}
        adminTab={adminTab}
        handleUpdateOrderStatus={handleUpdateOrderStatus}
        onOpenProductDetail={(prod) => {
          if (!prod) return;
          const allProds = hasLoadedProducts && liveProducts.length > 0 ? liveProducts : PRODUCTS;
          const liveMatch = allProds.find(p => String(p.id) === String(prod.id)) || prod;
          setOrderDetail(null);
          setShowMyOrders(false);
          setProductPage(liveMatch);
          setProductPageQuantity(liveMatch.minQuantity || 1);
          setProductPageOptions({});
          setSelectedQuickViewImage(null);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        showAlert={showAlert}
        canEditAdminOrder={
          adminTab === 'mass_ship'
            ? hasModuleAction('mass_ship', 'edit')
            : (adminTab === 'shipping' || adminTab === 'shipping_manage')
            ? hasModuleAction('shipping_manage', 'edit')
            : adminTab === 'orders'
            ? (adminReturnTab === 'returns' ? hasModuleAction('orders_returns', 'edit') : hasModuleAction('orders_all', 'edit'))
            : false
        }
        canCancelAdminOrder={
          adminTab === 'mass_ship'
            ? hasModuleAction('mass_ship', 'delete')
            : adminTab === 'orders'
            ? (adminReturnTab === 'returns' ? false : (hasModuleAction('orders_all', 'edit') || hasModuleAction('orders_all', 'delete')))
            : false
        }
        handleConfirmReceived={handleConfirmReceived}
        showOrderDetailFailedPicker={showOrderDetailFailedPicker}
        setShowOrderDetailFailedPicker={setShowOrderDetailFailedPicker}
        orderDetailFailedReason={orderDetailFailedReason}
        setOrderDetailFailedReason={setOrderDetailFailedReason}
        orderDetailFailedNote={orderDetailFailedNote}
        setOrderDetailFailedNote={setOrderDetailFailedNote}
        onOpenCancelForOrder={(order) => {
          setCancellingOrder(order);
          setShowCancelModal({ orderId: order.id, type: isAdminView ? 'admin' : 'customer' });
          setCancelStep('confirm');
        }}
        showVoucherModal={showVoucherModal}
        setShowVoucherModal={setShowVoucherModal}
        user={user}
        cartTotal={cartTotal}
        shippingFee={checkoutShippingFee}
        itemsToCheckout={itemsToCheckout}
        initialVoucherTab={voucherModalTab}
        onVoucherManualSelect={(category, code) => {
          setManualVoucherOverrides(prev => ({ ...prev, [category]: true }));
          setCustomerInfo(prev =>
            category === 'shipping'
              ? { ...prev, shippingVoucher: code }
              : { ...prev, voucher: code }
          );
        }}
        vouchers={vouchers}
        customerInfo={customerInfo}
        setCustomerInfo={setCustomerInfo}
        showCancelModal={showCancelModal}
        setShowCancelModal={setShowCancelModal}
        cancellingOrder={cancellingOrder}
        cancelStep={cancelStep}
        setCancelStep={setCancelStep}
        cancelReason={cancelReason}
        setCancelReason={setCancelReason}
        handleCancelOrder={handleCancelOrder}
        quickEditOrderAddress={quickEditOrderAddress}
        setQuickEditOrderAddress={setQuickEditOrderAddress}
        handleQuickUpdateOrderAddress={handleQuickUpdateOrderAddress}
        provinces={provinces}
        districts={districts}
        wards={wards}
        quickEditOrderItems={quickEditOrderItems}
        setQuickEditOrderItems={setQuickEditOrderItems}
        handleQuickUpdateOrderItems={handleQuickUpdateOrderItems}
        outOfStockItems={outOfStockItems}
        setOutOfStockItems={setOutOfStockItems}
        onOpenBankPayment={(order) => {
          setOrderDetail(null);
          setStandaloneBankPaymentOrder(order);
        }}
        onCheckPaymentStatus={handleCheckPaymentStatus}
        isCheckingPaymentStatus={isCheckingPaymentStatus}
        coinSettings={coinSettings}
        allReviews={allReviews}
        userVoucherUsageMap={userVoucherUsageMap}
      />

      <UserProfileAndAddressModals
        showUserProfileModal={showUserProfileModal && !isAdminView}
        setShowUserProfileModal={setShowUserProfileModal}
        user={user}
        orders={orders}
        isGoogleOnlyUser={isGoogleLoginCustomer}
        isPhoneRegisteredUser={Boolean(
          user && (user.registeredBy === 'phone' || isSyntheticPhoneEmail(user.email))
        )}
        hasPasswordProvider={Boolean(
          !isGoogleLoginCustomer ||
          auth.currentUser?.providerData?.some(p => p.providerId === 'password')
        )}
        userProfileTab={userProfileTab}
        setUserProfileTab={setUserProfileTab}
        profileLastNameInput={profileLastNameInput}
        setProfileLastNameInput={setProfileLastNameInput}
        profileFirstNameInput={profileFirstNameInput}
        setProfileFirstNameInput={setProfileFirstNameInput}
        profileEmailInput={profileEmailInput}
        setProfileEmailInput={setProfileEmailInput}
        profilePhoneInput={profilePhoneInput}
        setProfilePhoneInput={setProfilePhoneInput}
        profileBirthdayInput={profileBirthdayInput}
        setProfileBirthdayInput={setProfileBirthdayInput}
        handleUpdateProfile={handleUpdateProfile}
        onOpenAddAddressModal={() => {
          setNewAddressForm({
            name: "",
            phone: "",
            province: "",
            district: "",
            ward: "",
            address: "",
            isDefault: !(user.addresses && user.addresses.length > 0)
          });
          setShowAddAddressModal(true);
        }}
        handleSetDefaultAddress={handleSetDefaultAddress}
        handleDeleteAddress={handleDeleteAddress}
        showOldPassword={showOldPassword}
        setShowOldPassword={setShowOldPassword}
        oldPasswordInput={oldPasswordInput}
        setOldPasswordInput={setOldPasswordInput}
        handleSendResetPasswordFromProfile={handleSendResetPasswordFromProfile}
        showNewPasswordProfile={showNewPasswordProfile}
        setShowNewPasswordProfile={setShowNewPasswordProfile}
        newPasswordInput={newPasswordInput}
        setNewPasswordInput={setNewPasswordInput}
        showConfirmNewPasswordProfile={showConfirmNewPasswordProfile}
        setShowConfirmNewPasswordProfile={setShowConfirmNewPasswordProfile}
        confirmNewPasswordInput={confirmNewPasswordInput}
        setConfirmNewPasswordInput={setConfirmNewPasswordInput}
        handleChangePassword={handleChangePassword}
        changePwdOtpInput={changePwdOtpInput}
        setChangePwdOtpInput={setChangePwdOtpInput}
        changePwdOtpSent={changePwdOtpSent}
        changePwdOtpCountdown={changePwdOtpCountdown}
        changePwdResendCountdown={changePwdResendCountdown}
        isSendingChangePwdOtp={isSendingChangePwdOtp}
        isChangingPassword={isChangingPassword}
        handleSendChangePwdOtp={handleSendChangePwdOtp}
        changePwdOtpSimulator={changePwdOtpSimulator}
        setChangePwdOtpSimulator={setChangePwdOtpSimulator}
        showAlert={showAlert}
        showAddAddressModal={showAddAddressModal}
        setShowAddAddressModal={setShowAddAddressModal}
        newAddressForm={newAddressForm}
        setNewAddressForm={setNewAddressForm}
        loadingLocations={loadingLocations}
        provinces={provinces}
        loadingNewAddrLocations={loadingNewAddrLocations}
        newAddrDistricts={newAddrDistricts}
        newAddrWards={newAddrWards}
        handleAddNewAddress={handleAddNewAddress}
        coinSettings={coinSettings}
      />

      {!isAdminView && !isSellerLoginView && (
      <footer className="bg-white pt-24 pb-12 border-t-8 border-primary-light/20">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-16 mb-20">
            <div className="space-y-8">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center shadow-lg overflow-hidden border-2 border-primary-light">
                  <img 
                    src={cleanImageUrl(settings.logo)} 
                    alt="Shop Sinh Viên Logo" 
                    className="w-full h-full object-contain p-1"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = "https://picsum.photos/seed/hanachibi-logo/200/200";
                    }}
                  />
                </div>
                <h2 className="text-2xl font-black text-primary-dark">Shop Sinh Viên</h2>
              </div>
              <p className="text-gray-400 font-medium leading-relaxed">
                Shop Sinh Viên - Nơi hội tụ những món đồ dùng học tập xinh xắn nhất, giúp bạn tự tin tỏa sáng trên con đường tri thức.
              </p>
              <div className="flex gap-4">
                <a 
                  href={settings.facebookUrl || "https://facebook.com"} 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="w-12 h-12 rounded-2xl bg-blue-50 flex items-center justify-center text-blue-600 hover:bg-blue-600 hover:text-white transition-all shadow-sm cursor-pointer"
                  title="Facebook Fanpage"
                >
                  <Facebook className="w-5 h-5" />
                </a>
                <a 
                  href={settings.instagramUrl || "https://instagram.com"} 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="w-12 h-12 rounded-2xl bg-pink-50 flex items-center justify-center text-pink-600 hover:bg-pink-600 hover:text-white transition-all shadow-sm cursor-pointer"
                  title="Instagram"
                >
                  <Instagram className="w-5 h-5" />
                </a>
              </div>
            </div>

            <div>
              <h4 className="font-black text-gray-900 mb-8 uppercase text-xs tracking-[0.2em]">Khám phá</h4>
              <ul className="space-y-4">
                <li>
                  <button 
                    type="button" 
                    onClick={() => setFullCatalogConfig({ isOpen: true, type: 'newest' })}
                    className="text-gray-500 font-bold hover:text-primary transition-colors text-left cursor-pointer"
                  >
                    Sản phẩm mới
                  </button>
                </li>
                <li>
                  <button 
                    type="button" 
                    onClick={() => setFullCatalogConfig({ isOpen: true, type: 'best_selling' })}
                    className="text-gray-500 font-bold hover:text-primary transition-colors text-left cursor-pointer"
                  >
                    Bán chạy nhất
                  </button>
                </li>
                <li>
                  <button 
                    type="button" 
                    onClick={() => setFullCatalogConfig({ isOpen: true, type: 'combo' })}
                    className="text-gray-500 font-bold hover:text-primary transition-colors text-left cursor-pointer"
                  >
                    Combo tiết kiệm
                  </button>
                </li>
                <li>
                  <button 
                    type="button" 
                    onClick={() => setFullCatalogConfig({ isOpen: true, type: 'gifts' })}
                    className="text-gray-500 font-bold hover:text-primary transition-colors text-left cursor-pointer"
                  >
                    Quà tặng xinh
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-black text-gray-900 mb-8 uppercase text-xs tracking-[0.2em]">Hỗ trợ</h4>
              <ul className="space-y-4">
                <li>
                  <button 
                    type="button" 
                    onClick={() => { setSupportInitialTab('return_policy'); setShowSupportModal(true); }}
                    className="text-gray-500 font-bold hover:text-primary transition-colors text-left cursor-pointer"
                  >
                    Chính sách đổi trả
                  </button>
                </li>
                <li>
                  <button 
                    type="button" 
                    onClick={() => { setSupportInitialTab('shipping_policy'); setShowSupportModal(true); }}
                    className="text-gray-500 font-bold hover:text-primary transition-colors text-left cursor-pointer"
                  >
                    Phí vận chuyển
                  </button>
                </li>
                <li>
                  <button 
                    type="button" 
                    onClick={() => { setSupportInitialTab('gift_guide'); setShowSupportModal(true); }}
                    className="text-gray-500 font-bold hover:text-primary transition-colors text-left cursor-pointer"
                  >
                    Hướng dẫn chọn quà
                  </button>
                </li>
                <li>
                  <button 
                    type="button" 
                    onClick={() => { setSupportInitialTab('contact'); setShowSupportModal(true); }}
                    className="text-gray-500 font-bold hover:text-primary transition-colors text-left cursor-pointer"
                  >
                    Liên hệ hỗ trợ
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-black text-gray-900 mb-8 uppercase text-xs tracking-[0.2em]">Liên hệ</h4>
              <ul className="space-y-5">
                <li className="flex items-start gap-4 text-gray-500 font-medium">
                  <MapPin className="w-5 h-5 text-primary shrink-0" />
                  <span>{settings.storeAddress || "Trường Đại học Hải Phòng, quận Kiến An"}</span>
                </li>
                <li className="flex items-center gap-4 text-gray-500 font-medium">
                  <Phone className="w-5 h-5 text-primary shrink-0" />
                  <a href={`tel:${(settings.storePhone || "0396265421").replace(/\s+/g, '')}`} className="hover:text-primary font-bold transition-colors">
                    {settings.storePhone || "039 6265 421"}
                  </a>
                </li>
                <li className="flex items-center gap-4 text-gray-500 font-medium">
                  <Mail className="w-5 h-5 text-primary shrink-0" />
                  <a href={`mailto:${settings.storeEmail || "hotro@shopsinhvien.vn"}`} className="hover:text-primary font-bold transition-colors">
                    {settings.storeEmail || "hotro@shopsinhvien.vn"}
                  </a>
                </li>
              </ul>
            </div>
          </div>
          <div className="pt-12 border-t border-gray-100 flex flex-col md:flex-row justify-between items-center gap-6">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 text-center md:text-left">
              <p className="text-gray-400 text-xs font-bold uppercase tracking-widest">© 2026 Shop Sinh Viên Stationery. Made with 💖</p>
            </div>
            <div className="flex gap-8 items-center grayscale opacity-40">
              <img src="https://upload.wikimedia.org/wikipedia/commons/5/5e/Visa_Inc._logo.svg" alt="Visa" className="h-4" />
              <img src="https://upload.wikimedia.org/wikipedia/commons/2/2a/Mastercard-logo.svg" alt="Mastercard" className="h-5" />
            </div>
          </div>
        </div>
      </footer>
      )}

      {/* Custom Alert Modal */}
      <AnimatePresence>
        {customAlert && (
          <div className="fixed inset-0 z-[300] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              onClick={() => setCustomAlert(null)} 
              className="absolute inset-0 bg-black/40 backdrop-blur-sm" 
            />
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative bg-white rounded-[2rem] shadow-2xl p-8 max-w-sm w-full text-center"
            >
              <div className={`w-16 h-16 rounded-full mx-auto mb-6 flex items-center justify-center ${
                customAlert.type === 'success' ? 'bg-green-100 text-green-500' : 
                customAlert.type === 'error' ? 'bg-red-100 text-red-500' : 
                customAlert.type === 'warning' ? 'bg-amber-100 text-amber-500' : 'bg-blue-100 text-blue-500'
              }`}>
                {customAlert.type === 'success' ? <Check className="w-8 h-8" /> : 
                 customAlert.type === 'error' ? <X className="w-8 h-8" /> : 
                 customAlert.type === 'warning' ? <AlertTriangle className="w-8 h-8" /> : <Sparkles className="w-8 h-8" />}
              </div>
              <p className="text-gray-900 font-black text-lg mb-8">{customAlert.message}</p>
              <button
                onClick={() => setCustomAlert(null)}
                className="w-full py-4 bg-gray-900 text-white rounded-2xl font-black uppercase tracking-widest hover:bg-gray-800 transition-all"
              >
                Đóng
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Custom Confirm Modal */}
      <AnimatePresence>
        {customConfirm && (
          <div className="fixed inset-0 z-[300] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              onClick={() => setCustomConfirm(null)} 
              className="absolute inset-0 bg-black/40 backdrop-blur-sm" 
            />
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className={`relative bg-white rounded-[2rem] shadow-2xl p-8 w-full text-center ${
                customConfirm.note ? 'max-w-md' : 'max-w-sm'
              }`}
            >
              <div className="w-16 h-16 bg-yellow-100 text-yellow-500 rounded-full mx-auto mb-6 flex items-center justify-center">
                <Sparkles className="w-8 h-8" />
              </div>
              <p className={`text-gray-900 font-black text-lg whitespace-pre-line ${customConfirm.note ? 'mb-3' : 'mb-8'}`}>
                {customConfirm.message}
              </p>
              {customConfirm.note && (
                <div className="mb-6 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-left text-xs text-amber-900 font-semibold leading-relaxed whitespace-pre-line">
                  {customConfirm.note}
                </div>
              )}
              <div className="flex gap-4">
                <button
                  type="button"
                  onClick={() => setCustomConfirm(null)}
                  className="flex-1 py-4 bg-gray-100 text-gray-500 rounded-2xl font-black uppercase tracking-widest hover:bg-gray-200 transition-all cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={() => {
                    customConfirm.onConfirm();
                    setCustomConfirm(null);
                  }}
                  className={`flex-1 py-4 text-white rounded-2xl font-black uppercase tracking-widest transition-all shadow-lg cursor-pointer ${
                    customConfirm.confirmTone === 'primary'
                      ? 'bg-primary-dark hover:bg-black shadow-primary-dark/20'
                      : 'bg-red-500 hover:bg-red-600 shadow-red-200'
                  }`}
                >
                  {customConfirm.confirmLabel || 'Xác nhận'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <FlashSaleModals
        isFlashSaleSettingsModalOpen={isFlashSaleSettingsModalOpen}
        setIsFlashSaleSettingsModalOpen={setIsFlashSaleSettingsModalOpen}
        flashSaleConfig={flashSaleConfig}
        setFlashSaleConfig={setFlashSaleConfig}
        handleRepeatFlashSaleTimer={handleRepeatFlashSaleTimer}
        handleSaveFlashSaleConfig={handleSaveFlashSaleConfig}
        editingFlashSaleItem={editingFlashSaleItem}
        setEditingFlashSaleItem={setEditingFlashSaleItem}
        handleUpdateFlashSaleItem={handleUpdateFlashSaleItem}
        showAllFlashSalesModal={showAllFlashSalesModal}
        setShowAllFlashSalesModal={setShowAllFlashSalesModal}
        activeFlashSaleProducts={activeFlashSaleProducts}
        onOpenQuickView={(product) => openQuickView(product)}
        onBuyFlashSaleNow={(product) => {
          if ((product.options && product.options.length > 0) || product.purchaseMode === 'combo') {
            setShowAllFlashSalesModal(false);
            openQuickView(product);
          } else {
            addToCart(product);
            setShowAllFlashSalesModal(false);
            setShowCheckout(true);
          }
        }}
      />

      {/* Danh Sách Yêu Thích Modal */}
      {showWishlistModal && (
        <Suspense fallback={null}>
          <WishlistModal
            isOpen={showWishlistModal}
            onClose={() => setShowWishlistModal(false)}
            wishlistIds={wishlistIds}
            products={effectiveProducts}
            onToggleWishlist={handleToggleWishlist}
            onAddToCart={(prod) => handleAddToCartClick(prod)}
            onSelectProduct={(prod) => {
              setProductPage(prod);
              setShowWishlistModal(false);
            }}
          />
        </Suspense>
      )}

      {/* Trung Tâm Hỗ Trợ Khách Hàng Modal */}
      {showSupportModal && (
        <Suspense fallback={null}>
          <SupportCenterModal
            isOpen={showSupportModal}
            onClose={() => setShowSupportModal(false)}
            initialTab={supportInitialTab}
            settings={settings}
          />
        </Suspense>
      )}

      {/* Bộ Sưu Tập / Danh Mục Đầy Đủ Modal (Sản phẩm mới & Bán chạy nhất) */}
      {fullCatalogConfig.isOpen && (
        <Suspense fallback={null}>
          <FullCatalogModal
            isOpen={fullCatalogConfig.isOpen}
            onClose={() => setFullCatalogConfig(prev => ({ ...prev, isOpen: false }))}
            catalogType={fullCatalogConfig.type}
            products={effectiveProducts}
            onAddToCart={(prod) => handleAddToCartClick(prod)}
            onOpenProduct={(prod) => {
              setProductPage(prod);
              setFullCatalogConfig(prev => ({ ...prev, isOpen: false }));
            }}
            onQuickView={(prod) => {
              openQuickView(prod);
            }}
            categories={categories}
          />
        </Suspense>
      )}

      {/* Modal Xác Nhận Đăng Xuất */}
      <AnimatePresence>
        {showLogoutConfirmModal && (
          <div className="fixed inset-0 z-[350] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              onClick={() => setShowLogoutConfirmModal(false)} 
              className="absolute inset-0 bg-black/60 backdrop-blur-xs" 
            />
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative bg-white rounded-[2.5rem] shadow-2xl p-7 sm:p-8 max-w-sm w-full text-center z-10"
            >
              <div className="w-16 h-16 bg-rose-100 text-rose-500 rounded-2xl mx-auto mb-5 flex items-center justify-center shadow-inner">
                <LogOut className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-black text-gray-900 mb-2">Đăng xuất tài khoản?</h3>
              <p className="text-gray-500 font-bold text-xs mb-7 leading-relaxed">
                Bạn có chắc chắn muốn đăng xuất?
              </p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowLogoutConfirmModal(false)}
                  className="flex-1 py-3 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-black text-xs uppercase tracking-wider transition-all cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setShowLogoutConfirmModal(false);
                    await handleLogout();
                  }}
                  className="flex-1 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs uppercase tracking-wider transition-all shadow-md shadow-rose-200 cursor-pointer"
                >
                  Đăng xuất
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal Thanh Toán Chuyển Khoản Ngân Hàng (Mở từ đơn hàng / tra cứu) */}
      <AnimatePresence>
        {standaloneBankPaymentOrder && (
          <div className="fixed inset-0 z-[260] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setStandaloneBankPaymentOrder(null)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative bg-white w-full max-w-2xl rounded-[2.5rem] shadow-2xl flex flex-col max-h-[92vh] overflow-hidden z-10"
            >
              <div className="p-5 sm:p-6 border-b border-gray-100 flex items-center justify-between">
                <div>
                  <h3 className="text-lg sm:text-xl font-black text-gray-900">
                    Thanh toán chuyển khoản ngân hàng
                  </h3>
                  <p className="text-xs text-gray-500 font-bold">
                    Đơn hàng #{standaloneBankPaymentOrder.orderCode || standaloneBankPaymentOrder.id}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStandaloneBankPaymentOrder(null)}
                  className="p-2 rounded-full bg-gray-100 hover:bg-rose-50 hover:text-rose-500 text-gray-500 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-5 sm:p-7 overflow-y-auto custom-scrollbar">
                <BankTransferPaymentView
                  order={standaloneBankPaymentOrder}
                  settings={settings}
                  onBackToOrder={() => handleBackToOrderFromPayment(standaloneBankPaymentOrder)}
                  onCheckPaymentStatus={handleCheckPaymentStatus}
                  isCheckingStatus={isCheckingPaymentStatus}
                  showAlert={showAlert}
                />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Google Conflict Confirmation Modal (Gmail đã được thêm làm thông tin liên hệ ở tài khoản SĐT khác) */}
      <AnimatePresence>
        {pendingGoogleConflict && (
          <div className="fixed inset-0 z-[320] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={handleCancelGoogleConflict}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative bg-white w-full max-w-md rounded-3xl shadow-2xl p-6 sm:p-7 z-10 border border-amber-100"
            >
              <div className="flex items-start gap-3 mb-4">
                <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-gray-900">
                    Gmail đã được sử dụng
                  </h3>
                  <p className="text-xs font-bold text-amber-700 mt-0.5 break-all">
                    {pendingGoogleConflict.gEmail}
                  </p>
                </div>
              </div>

              <p className="text-sm font-medium text-gray-700 leading-relaxed mb-3">
                Gmail này đã được thêm vào thông tin liên hệ của một tài khoản khác. Bạn có muốn tiếp tục đăng ký tài khoản bằng Google không?
              </p>

              <p className="text-xs text-gray-500 bg-gray-50 border border-gray-200 rounded-xl p-3 leading-relaxed mb-6">
                Nếu tiếp tục, hệ thống sẽ tạo một tài khoản Google mới hoàn toàn độc lập và không liên kết dữ liệu với tài khoản Số điện thoại trước đó.
              </p>

              <div className="flex flex-col-reverse sm:flex-row gap-2.5 sm:justify-end">
                <button
                  type="button"
                  onClick={handleCancelGoogleConflict}
                  className="px-5 py-2.5 rounded-xl border-2 border-gray-200 bg-white text-gray-700 hover:bg-gray-50 font-bold text-sm transition-colors cursor-pointer"
                >
                  Huỷ
                </button>
                <button
                  type="button"
                  onClick={handleContinueGoogleConflict}
                  className="px-5 py-2.5 rounded-xl bg-primary text-white hover:bg-primary-dark font-bold text-sm shadow-md shadow-primary/20 transition-colors cursor-pointer"
                >
                  Tiếp tục sử dụng tài khoản này
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Thư mừng online bay tới cho khách hàng (hiện duy nhất 1 lần theo dịp) */}
      {(activeOpenedLetter || activeFlyingLetter) && (() => {
        const displayLetter = activeOpenedLetter || activeFlyingLetter!;
        return (
          <CustomerFlyingLetterModal
            key={displayLetter.greetingKey}
            letter={displayLetter}
            onLetterOpened={handleGreetingLetterOpened}
            onCloseAndMarkSeen={handleCloseFlyingGreetingLetter}
          />
        );
      })()}
    </div>
  );
}
