export interface ProductOption {
  name: string; // e.g., "Màu sắc", "Kích thước"
  values: string[]; // e.g., ["Hồng", "Xanh", "Vàng"]
  images?: Record<string, string>; // mapping value to image URL
}

export interface ProductVariantItem {
  id?: string;
  name: string; // e.g., "5 cái Cơ Bản", "Capybara 5 cái"
  image?: string;
  price: number;
  originalPrice?: number; // Giá niêm yết phân loại
  costPrice?: number; // Giá nhập phân loại
  stock: number;
  sku?: string;
  gtin?: string;
  noGtin?: boolean;
  modelId?: string;
  salesCount?: string | number;
  tier1Value?: string;
  tier2Value?: string;
}

export interface ProductShippingInfo {
  weightGr?: number;
  lengthCm?: number;
  widthCm?: number;
  heightCm?: number;
  perVariant?: boolean;
  preOrder?: boolean;
  preOrderDays?: number;
  isBulky?: boolean;
  channels?: Record<string, { enabled: boolean; fee: number }>;
}

export interface ProductDetailedAttributes {
  brand?: string;
  material?: string;
  paperHolderType?: string;
  paperSize?: string;
  manufacturer?: string;
  manufacturerAddress?: string;
  customOrder?: string;
  [key: string]: any;
}

export interface Review {
  id: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  createdAt: string;
  images?: string[];
}

export interface Product {
  id: number | string;
  name: string;
  price: number;
  originalPrice?: number;
  costPrice?: number; // Giá nhập sản phẩm
  image: string;
  images?: string[];
  category: string;
  subCategory?: string;
  brand?: string;
  isHot?: boolean;
  isNew?: boolean;
  isFlashSale?: boolean;
  soldCount?: number;
  totalStock?: number;
  rating?: number;
  reviews?: number;
  description?: string;
  details?: string;
  options?: ProductOption[];
  minQuantity?: number;
  purchaseMode?: 'quantity' | 'combo';
  combos?: number[]; // e.g., [5, 10, 20]
  reviewsList?: Review[];
  createdAt?: string; 
  sku?: string;
  productIdNumber?: string;
  categoryPath?: string;
  video?: string;
  condition?: 'new' | 'used';
  attributes?: ProductDetailedAttributes;
  variantsList?: ProductVariantItem[];
  shipping?: ProductShippingInfo;
  sales30d?: number;
  views30d?: string;
  isLinkedStandard?: boolean;
  isStandardEligible?: boolean;
  isAuctionEligible?: boolean;
  isHighSalesBadge?: boolean;
  isBoosted?: boolean;
  boostExpiresAt?: number;
  isHidden?: boolean;
  hidden?: boolean;
  status?: string;
  warranty?: string;
  guarantee?: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
  selectedOptions?: Record<string, string>;
}

export const DECORATION_POSITIONS = [...Array(12)].map(() => ({
  top: `${Math.random() * 100}%`,
  left: `${Math.random() * 100}%`,
  rotation: `${Math.random() * 360}deg`,
  scale: 0.5 + Math.random()
}));

export const PRODUCTS: Product[] = [
  {
    id: '19771440317',
    productIdNumber: '19771440317',
    sku: 'TTL17',
    name: 'Bìa kẹp hồ sơ tài liệu A4 tiện dụng dày dặn cho học sinh',
    price: 24000,
    originalPrice: 30000,
    image: 'https://images.unsplash.com/photo-1586075010923-2dd4570fb338?w=600&auto=format&fit=crop&q=80',
    images: [
      'https://images.unsplash.com/photo-1586075010923-2dd4570fb338?w=600&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=600&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1585776245991-cf89dd7fc73a?w=600&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1517842645767-c639042777db?w=600&auto=format&fit=crop&q=80',
      'https://images.unsplash.com/photo-1568667256549-094345857637?w=600&auto=format&fit=crop&q=80'
    ],
    category: 'tool',
    subCategory: 'Dụng Cụ Lưu Trữ Giấy Tờ',
    categoryPath: '...',
    brand: 'Khác',
    soldCount: 13500,
    sales30d: 88,
    views30d: '25k',
    totalStock: 0,
    rating: 4.9,
    reviews: 1350,
    isStandardEligible: true,
    isLinkedStandard: true,
    isAuctionEligible: false,
    isHighSalesBadge: true,
    description: `Mô tả sản phẩm : Bìa kẹp hồ sơ tài liệu A4 tiện dụng dày dặn cho học sinh
- Sản phẩm Bìa kẹp hồ sơ tài liệu A4 tiện dụng dày dặn cho học sinh giúp bạn lưu trữ các tài liệu hồ sơ 1 cách đơn giản và tiện dụng, bảo vệ tài liệu của bạn luôn phẳng phiu
- Quy cách đóng gói bao gồm : 1 đầu chặn nhựa, 1 bìa trong suốt
- Kích thước : Size A4
#keptrongsuot #keptailieu #biatailieua4 #bialuutrutailieu`,
    details: 'Chất liệu nhựa PP cao cấp, bìa trong suốt dày dặn, thanh kẹp gáy chắc chắn giữ tài liệu phẳng phiu.',
    condition: 'new',
    attributes: {
      brand: 'Khác',
      material: 'Nhựa PP',
      paperHolderType: 'Kẹp rút gáy',
      paperSize: 'A4',
      manufacturer: 'Việt Nam',
      manufacturerAddress: 'Hà Nội',
      customOrder: 'Không'
    },
    options: [
      {
        name: 'Phân loại',
        values: ['5 cái Cơ Bản', 'Capybara 5 cái']
      }
    ],
    variantsList: [
      {
        id: 'var-1',
        modelId: '246921131523',
        name: '5 cái Cơ Bản',
        image: 'https://images.unsplash.com/photo-1586075010923-2dd4570fb338?w=600&auto=format&fit=crop&q=80',
        price: 24000,
        stock: 0,
        sku: 'TTL17-CB',
        salesCount: '6.3k',
        noGtin: true
      },
      {
        id: 'var-2',
        modelId: '246921131524',
        name: 'Capybara 5 cái',
        image: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=600&auto=format&fit=crop&q=80',
        price: 30000,
        stock: 0,
        sku: 'TTL17-CP',
        salesCount: '560',
        noGtin: true
      }
    ],
    shipping: {
      weightGr: 10,
      widthCm: 22,
      lengthCm: 31,
      heightCm: 1,
      preOrder: false,
      channels: {
        pickup: { enabled: true, fee: 16500 },
        spx_locker: { enabled: true, fee: 16500 },
        bulky: { enabled: true, fee: 16500 },
        express: { enabled: true, fee: 16500 },
        instant: { enabled: true, fee: 22000 },
        viettel_box: { enabled: true, fee: 16500 }
      }
    }
  },
  {
    id: '11365238330',
    productIdNumber: '11365238330',
    sku: 'BX2',
    name: 'Bút xóa nước cute, bút xóa nước nhiều mẫu dễ thương (15mn)',
    price: 12000,
    originalPrice: 15000,
    image: 'https://images.unsplash.com/photo-1585776245991-cf89dd7fc73a?w=600&auto=format&fit=crop&q=80',
    images: [
      'https://images.unsplash.com/photo-1585776245991-cf89dd7fc73a?w=600&auto=format&fit=crop&q=80'
    ],
    category: 'tool',
    subCategory: 'Bút xóa',
    categoryPath: 'Văn Phòng Phẩm > Dụng Cụ Học Tập > Bút Xóa',
    brand: 'Khác',
    soldCount: 3000,
    sales30d: 92,
    views30d: '23.4k',
    totalStock: 50,
    rating: 4.8,
    reviews: 420,
    isStandardEligible: true,
    isLinkedStandard: true,
    isHighSalesBadge: true,
    description: 'Bút xóa nước cute, bút xóa nước nhiều mẫu dễ thương (15mn) khô nhanh, độ che phủ tốt.',
    condition: 'new',
    attributes: {
      brand: 'Khác',
      material: 'Nhựa',
      paperSize: 'Đa năng',
      customOrder: 'Không'
    },
    options: [
      {
        name: 'Mẫu mã',
        values: ['B37']
      }
    ],
    variantsList: [
      {
        id: 'var-bx2-1',
        modelId: '47662612750',
        name: 'B37',
        image: 'https://images.unsplash.com/photo-1585776245991-cf89dd7fc73a?w=600&auto=format&fit=crop&q=80',
        price: 12000,
        stock: 50,
        sku: 'BX2-1',
        salesCount: '3k',
        noGtin: true
      }
    ],
    shipping: {
      weightGr: 25,
      widthCm: 3,
      lengthCm: 10,
      heightCm: 2,
      preOrder: false,
      channels: {
        pickup: { enabled: true, fee: 16500 },
        express: { enabled: true, fee: 16500 }
      }
    }
  },
  { id: 1, name: 'Bút Gel Pastel Sinh Viên - Set 5 màu', price: 45000, originalPrice: 55000, image: 'https://picsum.photos/seed/pen1/600/600', category: 'pen', subCategory: 'Bút nước', brand: 'Thiên Long', isHot: true, isFlashSale: true, soldCount: 45, totalStock: 100, rating: 5, reviews: 124, description: 'Dòng bút gel mực mượt mà, màu sắc pastel nhẹ nhàng phù hợp cho việc ghi chú và trang trí sổ tay.' },
  { id: 2, name: 'Sổ tay lò xo A5 - Pinky Dream', price: 32000, originalPrice: 45000, image: 'https://picsum.photos/seed/notebook1/600/600', category: 'notebook', subCategory: 'Sổ lò xo', brand: 'Deli', isNew: true, isFlashSale: true, soldCount: 28, totalStock: 100, rating: 4.8, reviews: 89, description: 'Sổ tay bìa cứng cán màng mờ, giấy định lượng cao chống thấm mực, thiết kế độc quyền.' },
  { id: 3, name: 'Hộp bút silicon hình thú dễ thương', price: 55000, originalPrice: 65000, image: 'https://picsum.photos/seed/case1/600/600', category: 'case', subCategory: 'Hộp bút', brand: 'Flexoffice', isFlashSale: true, soldCount: 67, totalStock: 100, rating: 4.9, reviews: 210, description: 'Chất liệu silicon cao cấp, mềm mịn, dễ vệ sinh. Sức chứa lớn cho tất cả đồ dùng học tập của bạn.' },
  { id: 4, name: 'Set Sticker trang trí Bullet Journal', price: 15000, originalPrice: 25000, image: 'https://picsum.photos/seed/sticker1/600/600', category: 'sticker', subCategory: 'Set sticker', brand: 'Khác', isNew: true, isFlashSale: true, soldCount: 12, totalStock: 100, rating: 5, reviews: 56, description: 'Hơn 50 sticker cắt sẵn với nhiều chủ đề dễ thương, màu sắc tươi sáng, độ bám dính tốt.' },
  { id: 5, name: 'Bút chì kim 0.5mm - Pastel Edition', price: 12000, image: 'https://picsum.photos/seed/pencil1/600/600', category: 'pen', subCategory: 'Bút chì', brand: 'Điểm 10', rating: 4.7, reviews: 45, description: 'Thiết kế công thái học giúp cầm nắm thoải mái, ngòi chì 0.5mm chắc chắn, không dễ gãy.' },
  { id: 6, name: 'Tập 200 trang sinh viên kẻ ngang', price: 18000, image: 'https://picsum.photos/seed/notebook2/600/600', category: 'notebook', subCategory: 'Vở kẻ ngang', brand: 'Hồng Hà', isHot: true, rating: 4.9, reviews: 312, description: 'Vở kẻ ngang chất lượng cao, độ trắng tự nhiên bảo vệ mắt cho học sinh - sinh viên.' },
  { id: 7, name: 'Gôm tẩy hình bánh donut màu sắc', price: 8000, image: 'https://picsum.photos/seed/eraser1/600/600', category: 'tool', subCategory: 'Gôm tẩy', brand: 'Colokit', rating: 4.6, reviews: 78, description: 'Gôm tẩy sạch, không để lại bụi, hình dáng bánh donut sáng tạo và bắt mắt.' },
  { id: 8, name: 'Bút highlight 2 đầu - Soft Color', price: 25000, image: 'https://picsum.photos/seed/highlighter1/600/600', category: 'pen', subCategory: 'Bút highlight', brand: 'Thiên Long', rating: 4.8, reviews: 156, description: 'Một đầu dẹt và một đầu tròn tiện lợi, màu sắc nhẹ nhàng không gây lóa mắt khi đọc lại.' }
];

export const FLASH_SALE_PRODUCTS = PRODUCTS.filter(p => p.isFlashSale);
