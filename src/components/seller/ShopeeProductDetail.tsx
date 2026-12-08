import React, { useState, useMemo } from 'react';
import { 
  ArrowLeft, 
  Upload, 
  Trash2, 
  Plus, 
  Info, 
  Edit3, 
  Video, 
  Image as ImageIcon,
  ShieldCheck,
  Star
} from 'lucide-react';
import { Product, ProductVariantItem, ProductShippingInfo, ProductDetailedAttributes } from '../../constants';
import { CategorySelectorModal } from './CategorySelectorModal';

interface ShopeeProductDetailProps {
  product: Partial<Product>;
  categories?: any[];
  shippingConfig?: any;
  onSave: (product: Product) => void;
  onCancel: () => void;
  readOnly?: boolean;
}

function formatVariantSku(baseSku: string | undefined, idx: number): string {
  const clean = String(baseSku || 'SP001').trim() || 'SP001';
  return `${clean} - ${idx + 1}`;
}

function getProductInitialVariants(product: Partial<Product>): ProductVariantItem[] {
  // 1. If product already has variantsList
  if (product.variantsList && product.variantsList.length > 0) {
    return product.variantsList.map((v, i) => {
      let img = v.image || '';
      // If image is missing, check product.options[0].images map
      if (!img && product.options?.[0]?.images) {
        const t1Val = v.tier1Value || v.name.split(',')[0]?.trim() || v.name;
        img = product.options[0].images[t1Val] || product.options[0].images[v.name] || '';
      }
      if (!img && i === 0 && product.image) {
        img = product.image;
      }
      const defaultCost = Number((product as any).costPrice) || Math.round((Number(v.price) || Number(product.price) || 0) * 0.65);
      return {
        ...v,
        id: v.id || `${product.id}-v-${i}`,
        name: v.name,
        tier1Value: v.tier1Value || v.name.split(',')[0]?.trim() || v.name,
        tier2Value: v.tier2Value || (v.name.includes(',') ? v.name.split(',')[1]?.trim() : undefined),
        image: img,
        price: Number(v.price) > 0 ? Number(v.price) : (Number(product.price) || 0),
        costPrice: v.costPrice !== undefined ? Number(v.costPrice) : defaultCost,
        stock: v.stock !== undefined ? Number(v.stock) : (Number(product.totalStock) || 10),
        sku: v.sku || formatVariantSku(product.sku, i),
        noGtin: true,
      };
    });
  }

  // 2. If product only has product.options with values (backward compatibility)
  if (product.options && product.options.length > 0 && product.options[0]?.values && product.options[0].values.length > 0) {
    const t1 = product.options[0];
    const t2 = product.options[1];
    const t1Vals = t1.values || [];
    const t2Vals = t2?.values || [];
    const t1Images = t1.images || {};
    const defaultCost = Number((product as any).costPrice) || Math.round(Number(product.price || 0) * 0.65);

    if (t2Vals.length > 0) {
      const generated: ProductVariantItem[] = [];
      let seqIdx = 0;
      t1Vals.forEach((opt1, i) => {
        t2Vals.forEach((opt2, j) => {
          const comboName = `${opt1}, ${opt2}`;
          generated.push({
            id: `${product.id}-v-${i}-${j}`,
            name: comboName,
            tier1Value: opt1,
            tier2Value: opt2,
            image: t1Images[opt1] || (i === 0 && j === 0 ? product.image : ''),
            price: Number(product.price) || 0,
            costPrice: defaultCost,
            stock: Math.floor((Number(product.totalStock) || 20) / (t1Vals.length * t2Vals.length)) || 10,
            sku: formatVariantSku(product.sku, seqIdx),
            noGtin: true
          });
          seqIdx += 1;
        });
      });
      return generated;
    } else {
      return t1Vals.map((opt1, i) => ({
        id: `${product.id}-v-${i}`,
        name: opt1,
        tier1Value: opt1,
        image: t1Images[opt1] || (i === 0 ? product.image : ''),
        price: Number(product.price) || 0,
        costPrice: defaultCost,
        stock: Math.floor((Number(product.totalStock) || 20) / t1Vals.length) || 10,
        sku: formatVariantSku(product.sku, i),
        noGtin: true
      }));
    }
  }

  return [];
}

export const ShopeeProductDetail: React.FC<ShopeeProductDetailProps> = ({
  product,
  categories = [],
  shippingConfig,
  onSave,
  onCancel,
  readOnly = false,
}) => {
  // Current active tab
  const [activeTab, setActiveTab] = useState<number>(1);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);

  // Form State
  const [name, setName] = useState(product.name || '');
  const [categoryPath, setCategoryPath] = useState(() => {
    if (product.categoryPath && product.categoryPath.trim()) {
      return product.categoryPath.replace(/\s*>\s*/g, ' -> ');
    }
    const catObj = categories.find(c => c.id === product.category);
    if (catObj) {
      if (product.subCategory) {
        return `${catObj.name} -> ${product.subCategory}`;
      }
      return catObj.name;
    }
    return product.category ? String(product.category) : 'Văn Phòng Phẩm';
  });
  const [selectedCatId, setSelectedCatId] = useState(product.category || 'pen');
  const [selectedSubCat, setSelectedSubCat] = useState(product.subCategory || '');

  // Computed display category path (e.g., 'Bút viết -> Bút mực')
  const displayCategoryPath = useMemo(() => {
    if (categoryPath && categoryPath.includes('->')) {
      return categoryPath.replace(/\s*>\s*/g, ' -> ');
    }
    const catObj = categories.find(c => c.id === selectedCatId || c.id === product.category);
    const catName = catObj ? catObj.name : (categoryPath || 'Văn Phòng Phẩm');
    const sub = selectedSubCat || product.subCategory;
    return sub ? `${catName} -> ${sub}` : catName;
  }, [categoryPath, categories, selectedCatId, product.category, selectedSubCat, product.subCategory]);

  const [images, setImages] = useState<string[]>(
    product.images && product.images.length > 0 
      ? [...product.images] 
      : (product.image ? [product.image] : [])
  );
  const [newImageUrlInput, setNewImageUrlInput] = useState('');
  const [inlineNotice, setInlineNotice] = useState<string | null>(null);
  const [showDisableVariationsConfirm, setShowDisableVariationsConfirm] = useState(false);
  const [videoUrl, setVideoUrl] = useState(product.video || '');
  const [description, setDescription] = useState(product.description || '');
  const [condition, setCondition] = useState<'new' | 'used'>(product.condition || 'new');
  const [sku, setSku] = useState(product.sku || 'SP001');
  const [costPrice, setCostPrice] = useState<number>(() => {
    return Number((product as any).costPrice) || Math.round(Number(product.price || 0) * 0.65);
  });

  // Attribute dropdown option lists
  const [brandOptions, setBrandOptions] = useState<string[]>([
    'Thiên Long', 'Flexoffice', 'Hồng Hà', 'Campus', 'Deli', 'Plus', 'Muji', 'Điểm 10', 'Colokit'
  ]);
  const [materialOptions, setMaterialOptions] = useState<string[]>([
    'Nhựa PP', 'Nhựa PVC', 'Nhựa dẻo', 'Giấy bìa', 'Kim loại', 'Mica', 'Vải Canvas'
  ]);
  const [holderOptions, setHolderOptions] = useState<string[]>([
    'Kẹp rút gáy', 'Còng sắt', 'Khóa bấm', 'Ngăn nhiều tầng', 'Túi zip', 'Dây chun'
  ]);
  const [paperSizeOptions, setPaperSizeOptions] = useState<string[]>([
    'A4', 'A5', 'B5', 'A6', 'A7', 'Khác'
  ]);
  const [originOptions, setOriginOptions] = useState<string[]>([
    'Việt Nam', 'Nhật Bản', 'Hàn Quốc', 'Đài Loan', 'Trung Quốc', 'Đức', 'Mỹ', 'Khác'
  ]);
  const [warrantyOptions, setWarrantyOptions] = useState<string[]>([
    'Không bảo hành', '1 tháng', '3 tháng', '6 tháng', '12 tháng', 'Trọn đời'
  ]);

  // Quick-add inline input state for standard attributes
  const [addingAttrType, setAddingAttrType] = useState<string | null>(null);
  const [quickAttrValue, setQuickAttrValue] = useState('');

  // Detailed Attributes State - Default to empty if not selected
  const [attributes, setAttributes] = useState<ProductDetailedAttributes>({
    brand: (() => {
      const rawB = (product.attributes?.brand?.trim() || product.brand?.trim() || '');
      const lowB = rawB.toLowerCase();
      if (!rawB || lowB === 'no brand' || lowB === 'khác' || lowB.includes('hanachibi')) return '';
      return rawB;
    })(),
    material: product.attributes?.material?.trim() || '',
    paperHolderType: product.attributes?.paperHolderType?.trim() || '',
    paperSize: product.attributes?.paperSize?.trim() || '',
    manufacturer: product.attributes?.manufacturer?.trim() || '',
    manufacturerAddress: product.attributes?.manufacturerAddress?.trim() || '',
    warranty: (() => {
      const raw = ((product.attributes as any)?.warranty || (product.attributes as any)?.guarantee || (product as any)?.warranty || '').trim();
      if (!raw || ['không bảo hành', 'không', '0', 'none', 'để trống'].includes(raw.toLowerCase())) return '';
      return raw;
    })(),
    customOrder: '',
  });

  // Custom attributes list (attribute name + value pairs)
  const [customAttributesList, setCustomAttributesList] = useState<Array<{ id: string; name: string; value: string }>>(() => {
    if (product.attributes && (product.attributes as any).customList) {
      return (product.attributes as any).customList;
    }
    return [];
  });

  // Robust initialization of variants from either product.variantsList or product.options
  const initialVariants = getProductInitialVariants(product);

  // Variations State & Base Price / Stock
  const initialHasVariations = Boolean(
    initialVariants.length > 0 ||
    (product.options && product.options.length > 0 && product.options[0]?.values && product.options[0].values.length > 0) ||
    (product.variantsList && product.variantsList.length > 0)
  );

  const [enableVariations, setEnableVariations] = useState<boolean>(initialHasVariations);

  // Base price, originalPrice & stock (for non-variant products)
  const [basePrice, setBasePrice] = useState<number>(product.price || 0);
  const [baseOriginalPrice, setBaseOriginalPrice] = useState<number>(product.originalPrice || 0);
  const [baseStock, setBaseStock] = useState<number>(product.totalStock || 0);

  // Tier 1 Variation (e.g. Màu sắc)
  const [variationGroupName, setVariationGroupName] = useState<string>(() => {
    return product.options?.[0]?.name || (initialHasVariations ? 'Màu sắc' : '');
  });
  const [variationOptions, setVariationOptions] = useState<string[]>(() => {
    if (product.options?.[0]?.values && product.options[0].values.length > 0) {
      return [...product.options[0].values];
    }
    if (initialVariants.length > 0) {
      const names = initialVariants.map(v => v.tier1Value || v.name.split(',')[0].trim());
      return Array.from(new Set(names));
    }
    return [];
  });
  const [newOptionInput, setNewOptionInput] = useState('');

  // Tier 2 Variation (e.g. Size / Kích thước)
  const [tier2Options, setTier2Options] = useState<string[]>(() => {
    if (product.options?.[1]?.values && product.options[1].values.length > 0) {
      return [...product.options[1].values];
    }
    if (initialVariants.length > 0) {
      const vals = initialVariants.map(v => v.tier2Value).filter(Boolean) as string[];
      return Array.from(new Set(vals));
    }
    return [];
  });

  const [hasTier2, setHasTier2] = useState<boolean>(() => {
    if (product.options?.[1]?.values && product.options[1].values.length > 0) return true;
    return initialVariants.some(v => Boolean(v.tier2Value));
  });
  const [tier2GroupName, setTier2GroupName] = useState<string>(
    product.options?.[1]?.name || (initialVariants.some(v => Boolean(v.tier2Value)) ? 'Kích thước' : '')
  );
  const [newTier2Input, setNewTier2Input] = useState('');

  // Variants Table Data
  const [variantsList, setVariantsList] = useState<ProductVariantItem[]>(initialVariants);

  // Batch fill state
  const [batchCostPrice, setBatchCostPrice] = useState('');
  const [batchOriginalPrice, setBatchOriginalPrice] = useState('');
  const [batchPrice, setBatchPrice] = useState('');
  const [batchStock, setBatchStock] = useState('');
  const [batchSku, setBatchSku] = useState('');

  // Shipping State (with editable manual fee)
  const [shipping, setShipping] = useState<ProductShippingInfo>(() => {
    return product.shipping || {
      weightGr: 100,
      lengthCm: 25,
      widthCm: 18,
      heightCm: 2,
      channels: {
        standard: { enabled: true, fee: 22000 },
        express: { enabled: true, fee: 35000 },
        economy: { enabled: false, fee: 16000 },
      },
      preOrder: false,
      preOrderDays: 7,
    };
  });

  // Danh sách các phương thức vận chuyển đồng bộ với Cài đặt vận chuyển
  const effectiveMethods = useMemo(() => {
    if (shippingConfig?.methods && Array.isArray(shippingConfig.methods) && shippingConfig.methods.length > 0) {
      return shippingConfig.methods;
    }
    return [
      { id: 'standard', name: 'Giao hàng Nhanh', code: 'STANDARD', fee: 22000, baseWeightGr: 500, stepFee: 2500, deliveryTime: '2 - 4 ngày', carrierCodes: ['SPX', 'GHN', 'GHTK', 'VIETTEL'], enabled: true },
      { id: 'express', name: 'Giao hàng Hỏa tốc ⚡', code: 'EXPRESS', fee: 35000, baseWeightGr: 500, stepFee: 5000, deliveryTime: '1 - 2 giờ', carrierCodes: ['SPX', 'GHN'], enabled: true },
      { id: 'economy', name: 'Giao hàng Tiết kiệm (Hàng cồng kềnh)', code: 'ECONOMY', fee: 16000, baseWeightGr: 500, stepFee: 1500, deliveryTime: '3 - 6 ngày', carrierCodes: ['GHTK', 'VIETTEL', 'VNPOST'], enabled: true },
    ];
  }, [shippingConfig]);

  // Khối lượng quy đổi thể tích theo công thức logistics tiêu chuẩn: (Dài x Rộng x Cao)/5000 (kg -> gr)
  const volumetricWeightGr = useMemo(() => {
    const l = Number(shipping.lengthCm) || 0;
    const w = Number(shipping.widthCm) || 0;
    const h = Number(shipping.heightCm) || 0;
    if (l <= 0 || w <= 0 || h <= 0) return 0;
    return Math.round((l * w * h) / 5);
  }, [shipping.lengthCm, shipping.widthCm, shipping.heightCm]);

  const actualWeightGr = Number(shipping.weightGr) || 0;
  const chargeableWeightGr = Math.max(actualWeightGr, volumetricWeightGr);

  // Tính cước tự động dựa trên trọng lượng tính cước và bảng giá phương thức
  const calcAutoFeeForMethod = (method: any, weightGr: number) => {
    const baseFee = Number(method.fee) || 22000;
    const baseWeight = Number(method.baseWeightGr) || 500;
    const stepFee = Number(method.stepFee) || (method.id === 'express' ? 5000 : method.id === 'economy' ? 1500 : 2500);
    if (weightGr <= baseWeight) return baseFee;
    const extraWeight = weightGr - baseWeight;
    const steps = Math.ceil(extraWeight / 500);
    return baseFee + steps * stepFee;
  };

  // Nút áp dụng tính cước tự động cho toàn bộ kênh
  const handleApplyAutoFees = () => {
    const updatedChannels = { ...(shipping.channels || {}) };
    effectiveMethods.forEach((method: any) => {
      const calculated = calcAutoFeeForMethod(method, chargeableWeightGr);
      const prevChannel = updatedChannels[method.id] || (method.id === 'standard' ? updatedChannels.fast : method.id === 'express' ? updatedChannels.instant : undefined);
      updatedChannels[method.id] = {
        enabled: prevChannel?.enabled ?? method.enabled ?? true,
        fee: calculated
      };
    });
    setShipping(prev => ({
      ...prev,
      channels: updatedChannels
    }));
  };

  // Preview selection state (null = show all variants range, or variant index when clicked)
  const [previewImgIndex, setPreviewImgIndex] = useState(0);
  const [selectedPreviewVariantIdx, setSelectedPreviewVariantIdx] = useState<number | null>(null);

  // Handlers for Images
  const handleImageAdd = (url: string) => {
    if (!url.trim()) return;
    if (images.length >= 9) {
      setInlineNotice("Bạn chỉ có thể tải lên tối đa 9 hình ảnh.");
      return;
    }
    setImages(prev => [...prev, url.trim()]);
    setNewImageUrlInput('');
  };

  const handleRemoveImage = (index: number) => {
    setImages(prev => prev.filter((_, i) => i !== index));
    if (previewImgIndex >= index && previewImgIndex > 0) {
      setPreviewImgIndex(previewImgIndex - 1);
    }
  };

  const handleSetCoverImage = (index: number) => {
    if (index === 0) return;
    const target = images[index];
    const filtered = images.filter((_, i) => i !== index);
    setImages([target, ...filtered]);
    setPreviewImgIndex(0);
  };

  // Handlers for Variations
  const handleAddVariationOption = () => {
    if (!newOptionInput.trim()) return;
    const val = newOptionInput.trim();
    if (!variationOptions.includes(val)) {
      const nextOptions = [...variationOptions, val];
      setVariationOptions(nextOptions);
      regenerateVariantsList(nextOptions, hasTier2 ? tier2Options : []);
    }
    setNewOptionInput('');
  };

  const handleRemoveVariationOption = (idx: number) => {
    const nextOptions = variationOptions.filter((_, i) => i !== idx);
    setVariationOptions(nextOptions);
    regenerateVariantsList(nextOptions, hasTier2 ? tier2Options : []);
  };

  const handleAddTier2Option = () => {
    if (!newTier2Input.trim()) return;
    const val = newTier2Input.trim();
    if (!tier2Options.includes(val)) {
      const nextT2 = [...tier2Options, val];
      setTier2Options(nextT2);
      regenerateVariantsList(variationOptions, nextT2);
    }
    setNewTier2Input('');
  };

  const regenerateVariantsList = (t1Options: string[], t2Opts: string[]) => {
    const result: ProductVariantItem[] = [];
    if (t2Opts.length > 0) {
      let seqIdx = 0;
      t1Options.forEach((opt1, i) => {
        t2Opts.forEach((opt2, j) => {
          const comboName = `${opt1}, ${opt2}`;
          const existing = variantsList.find(v => v.name === comboName || (v.tier1Value === opt1 && v.tier2Value === opt2))
            || initialVariants.find(v => v.name === comboName || (v.tier1Value === opt1 && v.tier2Value === opt2));
          result.push({
            id: existing?.id || `v-${i}-${j}-${Date.now()}`,
            modelId: existing?.modelId || `246921${i}${j}${Math.floor(Math.random() * 89 + 10)}`,
            name: comboName,
            tier1Value: opt1,
            tier2Value: opt2,
            image: existing?.image || initialVariants.find(v => v.name === opt1 || v.tier1Value === opt1)?.image || product.options?.[0]?.images?.[opt1] || '',
            price: existing?.price ?? (basePrice || product.price || 0),
            costPrice: existing?.costPrice ?? (costPrice || Math.round((basePrice || product.price || 0) * 0.65)),
            stock: existing?.stock ?? (baseStock || 10),
            sku: formatVariantSku(sku, seqIdx),
            salesCount: existing?.salesCount || '0',
            noGtin: true
          });
          seqIdx += 1;
        });
      });
    } else {
      t1Options.forEach((opt1, i) => {
        const existing = variantsList.find(v => v.name === opt1 || v.tier1Value === opt1)
          || initialVariants.find(v => v.name === opt1 || v.tier1Value === opt1);
        result.push({
          id: existing?.id || `v-${i}-${Date.now()}`,
          modelId: existing?.modelId || `2469211315${i + 20}`,
          name: opt1,
          tier1Value: opt1,
          image: existing?.image || initialVariants.find(v => v.name === opt1 || v.tier1Value === opt1)?.image || product.options?.[0]?.images?.[opt1] || '',
          price: existing?.price ?? (basePrice || product.price || 0),
          costPrice: existing?.costPrice ?? (costPrice || Math.round((basePrice || product.price || 0) * 0.65)),
          stock: existing?.stock ?? (baseStock || 10),
          sku: formatVariantSku(sku, i),
          salesCount: existing?.salesCount || '0',
          noGtin: true
        });
      });
    }
    setVariantsList(result);
  };

  // Cập nhật SKU gốc và tự động cập nhật SKU phân loại theo dạng: <Mã SP> - 1, <Mã SP> - 2...
  const handleBaseSkuChange = (nextSku: string) => {
    const prevClean = (sku || 'SP001').trim();
    const nextClean = nextSku.trim();
    setSku(nextSku);
    if (enableVariations && variantsList.length > 0 && nextClean) {
      setVariantsList(prev => prev.map((v, idx) => {
        const cur = String(v.sku || '').trim();
        const escapedPrev = prevClean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const isAutoGenerated =
          !cur ||
          cur === formatVariantSku(prevClean, idx) ||
          cur === `${prevClean}-${idx + 1}` ||
          new RegExp(`^${escapedPrev}\\s*-\\s*\\d+$`, 'i').test(cur);
        return isAutoGenerated ? { ...v, sku: formatVariantSku(nextClean, idx) } : v;
      }));
    }
  };

  // Batch apply: Áp dụng nhanh giá nhập, giá niêm yết, giá bán, kho hàng, SKU cho tất cả phân loại
  const handleBatchApply = () => {
    setVariantsList(prev => prev.map((item, idx) => ({
      ...item,
      costPrice: batchCostPrice !== '' ? Math.max(0, parseInt(batchCostPrice, 10) || 0) : (item.costPrice ?? Math.round(item.price * 0.65)),
      originalPrice: batchOriginalPrice !== '' ? Math.max(0, parseInt(batchOriginalPrice, 10) || 0) : item.originalPrice,
      price: batchPrice !== '' ? Math.max(0, parseInt(batchPrice, 10) || 0) : item.price,
      stock: batchStock !== '' ? Math.max(0, parseInt(batchStock, 10) || 0) : item.stock,
      sku: batchSku.trim() ? formatVariantSku(batchSku, idx) : (item.sku || formatVariantSku(sku, idx)),
    })));
  };

  // Đồng bộ tất cả SKU phân loại theo SKU chính của sản phẩm (VD: SK001 - 1, SK001 - 2, ...)
  const handleSyncVariantSkusWithProductSku = () => {
    const base = (sku || 'SP001').trim();
    setVariantsList(prev => prev.map((item, idx) => ({
      ...item,
      sku: formatVariantSku(base, idx),
    })));
  };

  // Shipping channel toggling and manual fee change
  const toggleShippingChannel = (channelKey: string) => {
    setShipping(prev => {
      const current = prev.channels?.[channelKey];
      return {
        ...prev,
        channels: {
          ...prev.channels,
          [channelKey]: {
            enabled: current ? !current.enabled : true,
            fee: current?.fee ?? 22000,
          }
        }
      };
    });
  };

  const updateShippingFee = (channelKey: string, fee: number) => {
    setShipping(prev => ({
      ...prev,
      channels: {
        ...prev.channels,
        [channelKey]: {
          ...prev.channels?.[channelKey],
          fee: isNaN(fee) ? 0 : fee,
          enabled: prev.channels?.[channelKey]?.enabled ?? true,
        }
      }
    }));
  };

  // Smooth scroll to section
  const scrollToSection = (tabId: number) => {
    setActiveTab(tabId);
    const element = document.getElementById(`section-${tabId}`);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Quick add standard attribute value
  const handleSaveQuickAttr = () => {
    if (!quickAttrValue.trim() || !addingAttrType) return;
    const val = quickAttrValue.trim();

    if (addingAttrType === 'brand') {
      if (!brandOptions.includes(val)) setBrandOptions(prev => [...prev, val]);
      setAttributes(prev => ({ ...prev, brand: val }));
    } else if (addingAttrType === 'material') {
      if (!materialOptions.includes(val)) setMaterialOptions(prev => [...prev, val]);
      setAttributes(prev => ({ ...prev, material: val }));
    } else if (addingAttrType === 'holder') {
      if (!holderOptions.includes(val)) setHolderOptions(prev => [...prev, val]);
      setAttributes(prev => ({ ...prev, paperHolderType: val }));
    } else if (addingAttrType === 'paperSize') {
      if (!paperSizeOptions.includes(val)) setPaperSizeOptions(prev => [...prev, val]);
      setAttributes(prev => ({ ...prev, paperSize: val }));
    } else if (addingAttrType === 'manufacturer') {
      if (!originOptions.includes(val)) setOriginOptions(prev => [...prev, val]);
      setAttributes(prev => ({ ...prev, manufacturer: val }));
    } else if (addingAttrType === 'warranty') {
      if (!warrantyOptions.includes(val)) setWarrantyOptions(prev => [...prev, val]);
      setAttributes(prev => ({ ...prev, warranty: val }));
    }

    setAddingAttrType(null);
    setQuickAttrValue('');
  };

  const handleRemoveCustomAttribute = (id: string) => {
    setCustomAttributesList(prev => prev.filter(a => a.id !== id));
  };

  // Save product
  const handleSaveProduct = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (readOnly) return;
    if (!name.trim()) {
      setInlineNotice("Vui lòng nhập tên sản phẩm!");
      scrollToSection(1);
      return;
    }

    let finalPrice = Number(basePrice) || 0;
    let finalOriginalPrice: number | undefined = baseOriginalPrice > finalPrice ? baseOriginalPrice : undefined;
    let finalTotalStock = Number(baseStock) || 0;
    let finalOptions: any[] = [];
    let finalVariantsList: ProductVariantItem[] = [];

    if (enableVariations && variantsList.length > 0) {
      const prices = variantsList.map(v => Number(v.price) || 0);
      const minPrice = Math.min(...prices);
      finalPrice = minPrice;
      const explicitOrigs = variantsList
        .map(v => {
          const vp = Number(v.price) || 0;
          const vo = Number((v as any).originalPrice) || 0;
          return vo > vp ? vo : 0;
        })
        .filter(p => p > 0);
      finalOriginalPrice = explicitOrigs.length > 0 ? Math.max(...explicitOrigs) : undefined;
      finalTotalStock = variantsList.reduce((acc, curr) => acc + (Number(curr.stock) || 0), 0);

      const optionImages: Record<string, string> = {};
      variantsList.forEach(v => {
        if (v.image && (v.tier1Value || v.name)) {
          const key = v.tier1Value || v.name.split(',')[0].trim();
          if (!optionImages[key]) {
            optionImages[key] = v.image;
          }
        }
      });

      finalOptions = [
        {
          name: variationGroupName.trim() || 'Phân loại',
          values: variationOptions.length > 0 ? variationOptions : variantsList.map(v => v.tier1Value || v.name),
          images: optionImages,
        }
      ];

      if (hasTier2 && tier2Options.length > 0) {
        finalOptions.push({
          name: tier2GroupName.trim() || 'Kích thước',
          values: tier2Options,
        });
      }

      finalVariantsList = variantsList.map((v, idx) => ({
        ...v,
        sku: String(v.sku || '').trim() || formatVariantSku(sku, idx),
      }));
    }

    const resolvedCatObj = categories.find(c => c.id === (selectedCatId || product.category));
    const resolvedCatName = resolvedCatObj ? resolvedCatObj.name : 'Văn Phòng Phẩm';
    const resolvedSub = selectedSubCat || product.subCategory || '';
    const resolvedCategoryPath = categoryPath && categoryPath.includes('->')
      ? categoryPath
      : (resolvedSub ? `${resolvedCatName} -> ${resolvedSub}` : (categoryPath || resolvedCatName));

    const updatedProduct: Product = {
      ...product,
      id: product.id ?? "",
      name,
      category: selectedCatId || product.category || 'all',
      subCategory: resolvedSub,
      categoryPath: resolvedCategoryPath,
      image: images[0] || product.image || '',
      images: images.length > 0 ? images : (product.images || (product.image ? [product.image] : [])),
      price: finalPrice,
      originalPrice: finalOriginalPrice ?? null,
      costPrice: enableVariations && finalVariantsList.length > 0 ? (finalVariantsList[0]?.costPrice ?? costPrice) : costPrice,
      totalStock: finalTotalStock,
      sku: sku || '',
      condition: condition || 'new',
      brand: attributes.brand ? attributes.brand.trim() : '',
      warranty: (() => {
        const rawW = ((attributes as any).warranty || '').trim();
        if (!rawW || ['không bảo hành', 'không', '0', 'none', 'để trống'].includes(rawW.toLowerCase())) return '';
        return rawW;
      })(),
      guarantee: '',
      attributes: {
        brand: attributes.brand ? attributes.brand.trim() : '',
        material: attributes.material ? attributes.material.trim() : '',
        paperHolderType: attributes.paperHolderType ? attributes.paperHolderType.trim() : '',
        paperSize: attributes.paperSize ? attributes.paperSize.trim() : '',
        manufacturer: attributes.manufacturer ? attributes.manufacturer.trim() : '',
        manufacturerAddress: attributes.manufacturerAddress ? attributes.manufacturerAddress.trim() : '',
        warranty: (() => {
          const rawW = ((attributes as any).warranty || '').trim();
          if (!rawW || ['không bảo hành', 'không', '0', 'none', 'để trống'].includes(rawW.toLowerCase())) return '';
          return rawW;
        })(),
        customOrder: '',
        customList: customAttributesList.filter(a => a.name?.trim() && a.value?.trim()) as any,
      },
      video: videoUrl ? videoUrl.trim() : '',
      description: description || '',
      options: finalOptions,
      variantsList: finalVariantsList,
      shipping: shipping || { weightGr: 100, lengthCm: 15, widthCm: 10, heightCm: 2, isBulky: false },
    };

    onSave(updatedProduct);
  };

  // Live Price & Stock Calculation for Preview and Summary
  const livePrices = enableVariations && variantsList.length > 0
    ? variantsList.map(v => Number(v.price) || 0)
    : [Number(basePrice) || product.price || 0];
  const liveMinP = Math.min(...livePrices);
  const liveMaxP = Math.max(...livePrices);
  const livePriceRangeStr = liveMinP === liveMaxP 
    ? `₫${liveMinP.toLocaleString('vi-VN')}` 
    : `₫${liveMinP.toLocaleString('vi-VN')} - ₫${liveMaxP.toLocaleString('vi-VN')}`;

  const liveTotalStock = enableVariations && variantsList.length > 0
    ? variantsList.reduce((acc, curr) => acc + (Number(curr.stock) || 0), 0)
    : (Number(baseStock) || 0);

  const currentPreviewVariant = (selectedPreviewVariantIdx !== null && variantsList[selectedPreviewVariantIdx])
    ? variantsList[selectedPreviewVariantIdx]
    : null;
  const activePreviewImage = (currentPreviewVariant?.image && currentPreviewVariant.image.trim())
    ? currentPreviewVariant.image
    : (images[previewImgIndex] || images[0] || product.image || "https://images.unsplash.com/photo-1586075010923-2dd4570fb338?w=600");

  const tabs = [
    { id: 1, label: 'Thông tin cơ bản' },
    { id: 2, label: 'Thông tin chi tiết' },
    { id: 3, label: 'Mô tả' },
    { id: 4, label: 'Thông tin bán hàng' },
    { id: 5, label: 'Vận chuyển' },
    { id: 6, label: 'Thông tin khác' },
  ];

  return (
    <div className="min-h-screen bg-[#f6f6f6] pb-12 text-gray-800 text-xs font-sans">
      {/* 1. Top Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-gray-200 px-6 py-3 shadow-xs">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onCancel}
              className="p-1.5 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
              title="Quay lại danh sách"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-base font-bold text-gray-900 leading-tight">
                Chi tiết sản phẩm
              </h1>
              <span className="text-[11px] text-gray-400">
                {product.id ? `Mã SP: ${product.id}` : 'Thêm sản phẩm mới'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 border border-gray-300 rounded text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer"
            >
              {readOnly ? 'Đóng' : 'Hủy bỏ'}
            </button>
            {!readOnly && (
              <button
                type="button"
                onClick={handleSaveProduct}
                className="px-5 py-2 bg-[#ee4d2d] text-white rounded text-xs font-bold hover:bg-[#d73211] transition-colors shadow-sm cursor-pointer"
              >
                Lưu & Hiển thị
              </button>
            )}
          </div>
        </div>
      </header>

      {/* 2. Sticky Anchor Tabs Bar */}
      <nav className="sticky top-[57px] z-20 bg-white border-b border-gray-200 shadow-xs">
        <div className="max-w-7xl mx-auto px-6 flex items-center gap-8 overflow-x-auto scrollbar-none">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => scrollToSection(tab.id)}
              className={`py-3.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-all cursor-pointer ${
                activeTab === tab.id
                  ? 'border-[#ee4d2d] text-[#ee4d2d]'
                  : 'border-transparent text-gray-500 hover:text-gray-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </nav>

      {/* 3. Main Form Grid */}
      <div className="max-w-7xl mx-auto px-6 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Form Sections */}
          <div className="lg:col-span-8 min-w-0 space-y-6">
            {readOnly && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs font-bold text-amber-800 flex items-center gap-2">
                <Info className="w-4 h-4 shrink-0 text-amber-600" />
                <span>Bạn đang ở chế độ chỉ xem (Nhìn thấy) — không thể chỉnh sửa hoặc lưu thay đổi sản phẩm.</span>
              </div>
            )}
            <fieldset disabled={readOnly} className="space-y-6 min-w-0 w-full">
            
            {/* TAB 1: THÔNG TIN CƠ BẢN */}
            <div id="section-1" className="bg-white rounded-lg border border-gray-200 p-6 space-y-6 shadow-xs scroll-mt-28">
              <h2 className="text-sm font-bold text-gray-900 border-b border-gray-100 pb-3">
                Thông tin cơ bản
              </h2>

              {/* 1.1 Hình ảnh sản phẩm */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-gray-900 flex items-center gap-1">
                    <span className="text-red-500 font-bold">*</span> Hình ảnh sản phẩm
                    <span className="text-gray-400 font-normal">({images.length}/9)</span>
                  </label>
                  <span className="text-[11px] text-gray-400">Hình ảnh tỷ lệ 1:1, dung lượng tối đa 2MB</span>
                </div>

                {/* Paste direct Image URL */}
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Dán link ảnh trực tiếp (https://...)"
                    value={newImageUrlInput}
                    onChange={(e) => setNewImageUrlInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleImageAdd(newImageUrlInput);
                      }
                    }}
                    className="flex-1 px-3 py-2 bg-gray-50 border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d] focus:bg-white transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => handleImageAdd(newImageUrlInput)}
                    className="px-4 py-2 bg-[#ee4d2d] text-white rounded font-bold text-xs hover:bg-[#d73211] transition-colors cursor-pointer shrink-0"
                  >
                    Thêm ảnh
                  </button>
                </div>

                {/* Images grid */}
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-3 pt-2">
                  {images.map((img, idx) => (
                    <div
                      key={idx}
                      className="group relative aspect-square rounded-lg border border-gray-200 overflow-hidden bg-gray-50 flex items-center justify-center shadow-xs"
                    >
                      <img
                        src={img}
                        alt={`Ảnh ${idx + 1}`}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />

                      {idx === 0 && (
                        <div className="absolute top-1 left-1 bg-[#ee4d2d] text-white text-[9px] font-bold px-1.5 py-0.5 rounded shadow-xs">
                          Ảnh bìa
                        </div>
                      )}

                      {/* Action overlay on hover */}
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1.5 p-1">
                        {idx !== 0 && (
                          <button
                            type="button"
                            onClick={() => handleSetCoverImage(idx)}
                            className="px-2 py-0.5 bg-white text-gray-800 rounded text-[10px] font-medium hover:bg-gray-100"
                          >
                            Làm ảnh bìa
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemoveImage(idx)}
                          className="p-1 bg-red-600 text-white rounded-full hover:bg-red-700"
                          title="Xóa ảnh"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}

                  {/* Add image slot via File Upload */}
                  {images.length < 9 && (
                    <label className="aspect-square rounded-lg border-2 border-dashed border-[#ee4d2d]/60 hover:border-[#ee4d2d] bg-[#ee4d2d]/5 hover:bg-[#ee4d2d]/10 flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors p-2 text-center text-[#ee4d2d]">
                      <Upload className="w-5 h-5 text-[#ee4d2d]" />
                      <span className="font-semibold text-[11px]">Tải từ máy tính</span>
                      <span className="text-[10px] text-gray-500">({images.length}/9)</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            const reader = new FileReader();
                            reader.onload = () => handleImageAdd(reader.result as string);
                            reader.readAsDataURL(file);
                          }
                        }}
                      />
                    </label>
                  )}
                </div>
              </div>

              {/* 1.2 Video sản phẩm */}
              <div className="space-y-2 pt-2 border-t border-gray-100">
                <span className="font-semibold text-gray-900 block">Video sản phẩm</span>
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                  <div className="md:col-span-4 aspect-video rounded-lg border-2 border-dashed border-gray-300 hover:border-[#ee4d2d] bg-gray-50 flex flex-col items-center justify-center p-3 text-center relative overflow-hidden">
                    {videoUrl ? (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-gray-900 text-white p-2">
                        <Video className="w-6 h-6 text-[#ee4d2d] mb-1" />
                        <span className="text-[10px] truncate max-w-full text-gray-300">{videoUrl}</span>
                        <button
                          type="button"
                          onClick={() => setVideoUrl('')}
                          className="mt-1 text-[10px] text-red-400 hover:underline"
                        >
                          Xóa video
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center w-full">
                        <Video className="w-6 h-6 text-gray-400 mb-1" />
                        <span className="font-semibold text-gray-700 text-xs">Dán link video</span>
                        <input
                          type="text"
                          placeholder="https://..."
                          value={videoUrl}
                          onChange={(e) => setVideoUrl(e.target.value)}
                          className="mt-1 text-[10px] text-center w-full bg-white border border-gray-200 rounded px-1.5 py-1 outline-none focus:border-[#ee4d2d]"
                        />
                      </div>
                    )}
                  </div>
                  <div className="md:col-span-8 text-[11px] text-gray-500 space-y-1">
                    <p>• Kích thước: Tối đa 30MB, độ phân giải không vượt quá 1280x1280px</p>
                    <p>• Độ dài: 10s-60s | Định dạng: MP4</p>
                    <p className="text-gray-400 italic">
                      Hỗ trợ dán đường dẫn video hoặc nhúng video giới thiệu sản phẩm.
                    </p>
                  </div>
                </div>
              </div>

              {/* 1.3 Tên sản phẩm */}
              <div className="space-y-1.5 pt-2 border-t border-gray-100">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <span className="text-red-500 font-bold">*</span>
                    <span className="font-semibold text-gray-900">Tên sản phẩm</span>
                  </div>
                  <span className="text-gray-400 text-[11px]">{name.length}/120</span>
                </div>
                <input
                  type="text"
                  maxLength={120}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nhập tên sản phẩm..."
                  className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-lg text-xs outline-none focus:border-[#ee4d2d] transition-colors"
                />
              </div>

              {/* 1.4 Danh mục sản phẩm */}
              <div className="space-y-1.5 pt-2 border-t border-gray-100">
                <div className="flex items-center gap-1">
                  <span className="text-red-500 font-bold">*</span>
                  <span className="font-semibold text-gray-900">Danh mục sản phẩm</span>
                </div>
                
                <div 
                  onClick={() => {
                    if (!readOnly) setIsCategoryModalOpen(true);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 bg-gray-50 border border-gray-300 rounded-lg transition-colors group ${readOnly ? 'cursor-default opacity-80' : 'cursor-pointer hover:border-[#ee4d2d]'}`}
                >
                  <span className="font-medium text-gray-800 text-xs">
                    {displayCategoryPath || 'Chọn danh mục sản phẩm...'}
                  </span>
                  {!readOnly && (
                    <div className="flex items-center gap-1 text-[#ee4d2d] font-bold text-xs shrink-0 ml-2">
                      <span>Chọn danh mục</span>
                      <Edit3 className="w-3.5 h-3.5" />
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* TAB 2: THÔNG TIN CHI TIẾT (Interactive inline add & save attribute values) */}
            <div id="section-2" className="bg-white rounded-lg border border-gray-200 p-6 space-y-6 shadow-xs scroll-mt-28">
              <div className="space-y-2 border-b border-gray-100 pb-3">
                <h2 className="text-sm font-bold text-gray-900">Thông tin chi tiết</h2>
                <div className="bg-orange-50 border border-orange-200 rounded-lg p-3 text-[11px] text-orange-900 flex items-start gap-2">
                  <Info className="w-4 h-4 text-[#ee4d2d] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-[#ee4d2d]">Thuộc tính sản phẩm:</span> Chọn từ danh sách có sẵn hoặc ấn <strong>+ Thêm</strong> để điền vào ô nhỏ và lưu lại vào danh sách.
                  </div>
                </div>
              </div>

              {/* 2-Column Attributes Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
                
                {/* 1. Thương hiệu */}
                <div className="space-y-1.5 bg-gray-50/60 p-3 rounded-lg border border-gray-200">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-gray-900 flex items-center gap-1">
                      <span className="text-red-500">*</span> Thương hiệu
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setAddingAttrType(addingAttrType === 'brand' ? null : 'brand');
                        setQuickAttrValue('');
                      }}
                      className="text-[11px] text-[#ee4d2d] hover:underline font-bold"
                    >
                      {addingAttrType === 'brand' ? 'Đóng' : '+ Thêm mới'}
                    </button>
                  </div>
                  
                  {addingAttrType === 'brand' ? (
                    <div className="flex items-center gap-1.5 p-1 bg-white border border-[#ee4d2d] rounded">
                      <input
                        type="text"
                        placeholder="Nhập tên thương hiệu..."
                        value={quickAttrValue}
                        onChange={(e) => setQuickAttrValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleSaveQuickAttr();
                          }
                        }}
                        className="flex-1 px-2 py-1 text-xs outline-none"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={handleSaveQuickAttr}
                        className="px-2.5 py-1 bg-[#ee4d2d] text-white font-bold rounded text-xs hover:bg-[#d73211]"
                      >
                        Lưu
                      </button>
                    </div>
                  ) : (
                    <select
                      value={attributes.brand}
                      onChange={(e) => {
                        if (e.target.value === '__add_new__') {
                          setAddingAttrType('brand');
                          setQuickAttrValue('');
                        } else {
                          setAttributes({ ...attributes, brand: e.target.value });
                        }
                      }}
                      className="w-full px-3 py-2 bg-white border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d]"
                    >
                      <option value="">-- Để trống / Chưa chọn --</option>
                      {brandOptions.map(b => (
                        <option key={b} value={b}>{b}</option>
                      ))}
                      <option value="__add_new__">+ Thêm thương hiệu khác...</option>
                    </select>
                  )}
                </div>

                {/* 2. Chất liệu */}
                <div className="space-y-1.5 bg-gray-50/60 p-3 rounded-lg border border-gray-200">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-gray-900">Chất liệu</label>
                    <button
                      type="button"
                      onClick={() => {
                        setAddingAttrType(addingAttrType === 'material' ? null : 'material');
                        setQuickAttrValue('');
                      }}
                      className="text-[11px] text-[#ee4d2d] hover:underline font-bold"
                    >
                      {addingAttrType === 'material' ? 'Đóng' : '+ Thêm mới'}
                    </button>
                  </div>

                  {addingAttrType === 'material' ? (
                    <div className="flex items-center gap-1.5 p-1 bg-white border border-[#ee4d2d] rounded">
                      <input
                        type="text"
                        placeholder="Nhập chất liệu (ví dụ: Giấy Kraft)..."
                        value={quickAttrValue}
                        onChange={(e) => setQuickAttrValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleSaveQuickAttr();
                          }
                        }}
                        className="flex-1 px-2 py-1 text-xs outline-none"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={handleSaveQuickAttr}
                        className="px-2.5 py-1 bg-[#ee4d2d] text-white font-bold rounded text-xs hover:bg-[#d73211]"
                      >
                        Lưu
                      </button>
                    </div>
                  ) : (
                    <select
                      value={attributes.material}
                      onChange={(e) => {
                        if (e.target.value === '__add_new__') {
                          setAddingAttrType('material');
                          setQuickAttrValue('');
                        } else {
                          setAttributes({ ...attributes, material: e.target.value });
                        }
                      }}
                      className="w-full px-3 py-2 bg-white border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d]"
                    >
                      <option value="">-- Để trống / Chưa chọn --</option>
                      {materialOptions.map(m => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                      <option value="__add_new__">+ Thêm chất liệu khác...</option>
                    </select>
                  )}
                </div>

                {/* 3. Loại ngăn để giấy */}
                <div className="space-y-1.5 bg-gray-50/60 p-3 rounded-lg border border-gray-200">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-gray-900">Loại ngăn để giấy</label>
                    <button
                      type="button"
                      onClick={() => {
                        setAddingAttrType(addingAttrType === 'holder' ? null : 'holder');
                        setQuickAttrValue('');
                      }}
                      className="text-[11px] text-[#ee4d2d] hover:underline font-bold"
                    >
                      {addingAttrType === 'holder' ? 'Đóng' : '+ Thêm mới'}
                    </button>
                  </div>

                  {addingAttrType === 'holder' ? (
                    <div className="flex items-center gap-1.5 p-1 bg-white border border-[#ee4d2d] rounded">
                      <input
                        type="text"
                        placeholder="Nhập loại ngăn..."
                        value={quickAttrValue}
                        onChange={(e) => setQuickAttrValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleSaveQuickAttr();
                          }
                        }}
                        className="flex-1 px-2 py-1 text-xs outline-none"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={handleSaveQuickAttr}
                        className="px-2.5 py-1 bg-[#ee4d2d] text-white font-bold rounded text-xs hover:bg-[#d73211]"
                      >
                        Lưu
                      </button>
                    </div>
                  ) : (
                    <select
                      value={attributes.paperHolderType}
                      onChange={(e) => {
                        if (e.target.value === '__add_new__') {
                          setAddingAttrType('holder');
                          setQuickAttrValue('');
                        } else {
                          setAttributes({ ...attributes, paperHolderType: e.target.value });
                        }
                      }}
                      className="w-full px-3 py-2 bg-white border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d]"
                    >
                      <option value="">-- Để trống / Chưa chọn --</option>
                      {holderOptions.map(h => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                      <option value="__add_new__">+ Thêm loại ngăn khác...</option>
                    </select>
                  )}
                </div>

                {/* 4. Kích thước giấy */}
                <div className="space-y-1.5 bg-gray-50/60 p-3 rounded-lg border border-gray-200">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-gray-900">Kích thước giấy</label>
                    <button
                      type="button"
                      onClick={() => {
                        setAddingAttrType(addingAttrType === 'paperSize' ? null : 'paperSize');
                        setQuickAttrValue('');
                      }}
                      className="text-[11px] text-[#ee4d2d] hover:underline font-bold"
                    >
                      {addingAttrType === 'paperSize' ? 'Đóng' : '+ Thêm mới'}
                    </button>
                  </div>

                  {addingAttrType === 'paperSize' ? (
                    <div className="flex items-center gap-1.5 p-1 bg-white border border-[#ee4d2d] rounded">
                      <input
                        type="text"
                        placeholder="Nhập kích thước (ví dụ: A4, A5, B5)..."
                        value={quickAttrValue}
                        onChange={(e) => setQuickAttrValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleSaveQuickAttr();
                          }
                        }}
                        className="flex-1 px-2 py-1 text-xs outline-none"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={handleSaveQuickAttr}
                        className="px-2.5 py-1 bg-[#ee4d2d] text-white font-bold rounded text-xs hover:bg-[#d73211]"
                      >
                        Lưu
                      </button>
                    </div>
                  ) : (
                    <select
                      value={attributes.paperSize}
                      onChange={(e) => {
                        if (e.target.value === '__add_new__') {
                          setAddingAttrType('paperSize');
                          setQuickAttrValue('');
                        } else {
                          setAttributes({ ...attributes, paperSize: e.target.value });
                        }
                      }}
                      className="w-full px-3 py-2 bg-white border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d]"
                    >
                      <option value="">-- Để trống / Chưa chọn --</option>
                      {paperSizeOptions.map(s => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                      <option value="__add_new__">+ Thêm kích thước khác...</option>
                    </select>
                  )}
                </div>

                {/* 5. Xuất xứ */}
                <div className="space-y-1.5 bg-gray-50/60 p-3 rounded-lg border border-gray-200">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-gray-900">Xuất xứ / Sản xuất tại</label>
                    <button
                      type="button"
                      onClick={() => {
                        setAddingAttrType(addingAttrType === 'manufacturer' ? null : 'manufacturer');
                        setQuickAttrValue('');
                      }}
                      className="text-[11px] text-[#ee4d2d] hover:underline font-bold cursor-pointer"
                    >
                      {addingAttrType === 'manufacturer' ? 'Đóng' : '+ Thêm mới'}
                    </button>
                  </div>

                  {addingAttrType === 'manufacturer' ? (
                    <div className="flex items-center gap-1.5 p-1 bg-white border border-[#ee4d2d] rounded">
                      <input
                        type="text"
                        placeholder="Nhập xuất xứ (ví dụ: Thái Lan, Đức)..."
                        value={quickAttrValue}
                        onChange={(e) => setQuickAttrValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleSaveQuickAttr();
                          }
                        }}
                        className="flex-1 px-2 py-1 text-xs outline-none"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={handleSaveQuickAttr}
                        className="px-2.5 py-1 bg-[#ee4d2d] text-white font-bold rounded text-xs hover:bg-[#d73211]"
                      >
                        Lưu
                      </button>
                    </div>
                  ) : (
                    <select
                      value={attributes.manufacturer}
                      onChange={(e) => {
                        if (e.target.value === '__add_new__') {
                          setAddingAttrType('manufacturer');
                          setQuickAttrValue('');
                        } else {
                          setAttributes({ ...attributes, manufacturer: e.target.value });
                        }
                      }}
                      className="w-full px-3 py-2 bg-white border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d]"
                    >
                      <option value="">-- Để trống / Chưa chọn --</option>
                      {originOptions.map(o => (
                        <option key={o} value={o}>{o}</option>
                      ))}
                      <option value="__add_new__">+ Thêm xuất xứ khác...</option>
                    </select>
                  )}
                </div>

                {/* 6. Hạn bảo hành */}
                <div className="space-y-1.5 bg-gray-50/60 p-3 rounded-lg border border-gray-200">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-gray-900">Hạn bảo hành</label>
                    <button
                      type="button"
                      onClick={() => {
                        setAddingAttrType(addingAttrType === 'warranty' ? null : 'warranty');
                        setQuickAttrValue('');
                      }}
                      className="text-[11px] text-[#ee4d2d] hover:underline font-bold cursor-pointer"
                    >
                      {addingAttrType === 'warranty' ? 'Đóng' : '+ Thêm mới'}
                    </button>
                  </div>

                  {addingAttrType === 'warranty' ? (
                    <div className="flex items-center gap-1.5 p-1 bg-white border border-[#ee4d2d] rounded">
                      <input
                        type="text"
                        placeholder="Nhập bảo hành (ví dụ: 12 tháng)..."
                        value={quickAttrValue}
                        onChange={(e) => setQuickAttrValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleSaveQuickAttr();
                          }
                        }}
                        className="flex-1 px-2 py-1 text-xs outline-none"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={handleSaveQuickAttr}
                        className="px-2.5 py-1 bg-[#ee4d2d] text-white font-bold rounded text-xs hover:bg-[#d73211]"
                      >
                        Lưu
                      </button>
                    </div>
                  ) : (
                    <select
                      value={(attributes as any).warranty || ''}
                      onChange={(e) => {
                        if (e.target.value === '__add_new__') {
                          setAddingAttrType('warranty');
                          setQuickAttrValue('');
                        } else {
                          setAttributes({ ...attributes, warranty: e.target.value });
                        }
                      }}
                      className="w-full px-3 py-2 bg-white border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d]"
                    >
                      <option value="">-- Để trống / Không bảo hành --</option>
                      {warrantyOptions.map(w => (
                        <option key={w} value={w === 'Không bảo hành' ? '' : w}>{w}</option>
                      ))}
                      <option value="__add_new__">+ Thêm hạn bảo hành khác...</option>
                    </select>
                  )}
                </div>

                {/* 7. Địa chỉ nơi sản xuất */}
                <div className="space-y-1 md:col-span-2">
                  <label className="font-semibold text-gray-900">Địa chỉ tổ chức sản xuất</label>
                  <input
                    type="text"
                    value={attributes.manufacturerAddress || ''}
                    onChange={(e) => setAttributes({ ...attributes, manufacturerAddress: e.target.value })}
                    placeholder="Để trống nếu không có (hoặc ví dụ: Hà Nội, TP. Hồ Chí Minh...)"
                    className="w-full px-3 py-2 bg-white border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d]"
                  />
                </div>
              </div>

              {/* Custom Attributes List */}
              {customAttributesList.length > 0 && (
                <div className="pt-3 border-t border-gray-100 space-y-2">
                  <div className="font-semibold text-gray-900 text-xs">Các thuộc tính tùy chỉnh đã thêm:</div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {customAttributesList.map((attr) => (
                      <div key={attr.id} className="flex items-center justify-between p-2.5 bg-gray-50 rounded border border-gray-200">
                        <div className="truncate">
                          <span className="font-bold text-gray-700">{attr.name}: </span>
                          <span className="text-gray-900">{attr.value}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveCustomAttribute(attr.id)}
                          className="text-gray-400 hover:text-red-500 p-1 shrink-0 ml-2"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* TAB 3: MÔ TẢ */}
            <div id="section-3" className="bg-white rounded-lg border border-gray-200 p-6 space-y-4 shadow-xs scroll-mt-28">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <h2 className="text-sm font-bold text-gray-900">Mô tả sản phẩm</h2>
                <span className="text-gray-400 text-[11px]">{description.length}/3000 ký tự</span>
              </div>
              <textarea
                rows={10}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Nhập mô tả chi tiết sản phẩm: công dụng, đặc điểm nổi bật, hướng dẫn sử dụng, bảo quản..."
                className="w-full p-4 bg-white border border-gray-300 rounded-lg text-xs outline-none focus:border-[#ee4d2d] leading-relaxed"
              />
            </div>

            {/* TAB 4: THÔNG TIN BÁN HÀNG (Variants list with independent variant image link) */}
            <div id="section-4" className="bg-white rounded-lg border border-gray-200 p-6 space-y-6 shadow-xs scroll-mt-28">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <div>
                  <h2 className="text-sm font-bold text-gray-900">Thông tin bán hàng & Phân loại</h2>
                  <p className="text-[11px] text-gray-500 mt-0.5">
                    Quản lý giá, tồn kho và các biến thể phân loại hàng hóa
                  </p>
                </div>
                {enableVariations ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (variantsList.length > 0) {
                        setShowDisableVariationsConfirm(true);
                        return;
                      }
                      setEnableVariations(false);
                      setVariantsList([]);
                      setVariationOptions([]);
                    }}
                    className="text-xs text-gray-500 hover:text-red-600 font-medium cursor-pointer"
                  >
                    Tắt phân loại hàng
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setEnableVariations(true);
                      if (!variationGroupName) setVariationGroupName('Màu sắc');
                    }}
                    className="px-3 py-1.5 bg-orange-50 border border-orange-200 text-[#ee4d2d] rounded-lg text-xs font-bold hover:bg-orange-100 transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Thêm phân loại hàng (Màu sắc, kích cỡ...)</span>
                  </button>
                )}
              </div>

              {!enableVariations ? (
                /* Non-variant Single Product Price & Stock Form */
                <div className="space-y-4 bg-gray-50/60 p-5 rounded-lg border border-gray-200">
                  <div className="text-xs font-semibold text-gray-800">
                    Sản phẩm này không có phân loại hàng
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        * Giá nhập (₫)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={costPrice}
                        onChange={(e) => setCostPrice(Math.max(0, parseInt(e.target.value, 10) || 0))}
                        placeholder="Nhập giá nhập..."
                        className="w-full px-3 py-2 bg-white border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d] font-bold text-gray-900 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Giá niêm yết (₫)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={baseOriginalPrice || ''}
                        onChange={(e) => setBaseOriginalPrice(Math.max(0, parseInt(e.target.value, 10) || 0))}
                        placeholder="Ví dụ: 65.000"
                        className="w-full px-3 py-2 bg-white border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d] font-bold text-gray-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        * Giá bán (₫)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={basePrice}
                        onChange={(e) => setBasePrice(Math.max(0, parseInt(e.target.value, 10) || 0))}
                        placeholder="Nhập giá bán..."
                        className="w-full px-3 py-2 bg-white border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d] font-bold text-gray-900"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        * Tổng số lượng kho
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={baseStock}
                        onChange={(e) => setBaseStock(Math.max(0, parseInt(e.target.value, 10) || 0))}
                        placeholder="Nhập số lượng tồn kho..."
                        className={`w-full px-3 py-2 bg-white border rounded text-xs outline-none focus:border-[#ee4d2d] font-bold ${baseStock === 0 ? 'border-red-400 bg-red-50 text-red-600' : 'border-gray-300 text-gray-900'}`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Mã SKU sản phẩm
                      </label>
                      <input
                        type="text"
                        value={sku}
                        onChange={(e) => handleBaseSkuChange(e.target.value)}
                        placeholder="Ví dụ: SK001"
                        className="w-full px-3 py-2 bg-white border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d] font-mono font-bold text-gray-900"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                /* Variant Configuration Section */
                <div className="space-y-6">
                  {/* Mã SKU sản phẩm gốc (Tự động tạo SK001 - 1, SK001 - 2, ...) */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-orange-50/50 p-3.5 rounded-lg border border-orange-200/70">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-semibold text-gray-900 text-xs">Mã SKU sản phẩm:</span>
                      <input
                        type="text"
                        value={sku}
                        onChange={(e) => handleBaseSkuChange(e.target.value)}
                        placeholder="Ví dụ: SK001"
                        className="w-40 px-3 py-1.5 bg-white border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d] font-mono font-bold text-gray-900"
                      />
                    </div>
                    <span className="text-[11px] text-gray-600">
                      SKU phân loại tự động: <strong className="font-mono text-[#ee4d2d]">{formatVariantSku(sku, 0)}, {formatVariantSku(sku, 1)}...</strong>
                    </span>
                  </div>

                  {/* Nhóm phân loại 1 */}
                  <div className="space-y-3 bg-gray-50/70 p-4 rounded-lg border border-gray-200">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-gray-900">Nhóm phân loại 1:</span>
                        <input
                          type="text"
                          value={variationGroupName}
                          onChange={(e) => setVariationGroupName(e.target.value)}
                          placeholder="Tên nhóm (ví dụ: Màu sắc, Mẫu mã...)"
                          className="px-2.5 py-1 bg-white border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d] font-semibold"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex flex-wrap gap-2">
                        {variationOptions.map((opt, idx) => (
                          <span key={idx} className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-gray-300 rounded text-xs font-medium shadow-2xs">
                            {opt}
                            <button
                              type="button"
                              onClick={() => handleRemoveVariationOption(idx)}
                              className="text-gray-400 hover:text-red-500 font-bold ml-1"
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          placeholder="Nhập tên phân loại (ví dụ: Đen, Đỏ, Vàng...)"
                          value={newOptionInput}
                          onChange={(e) => setNewOptionInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddVariationOption();
                            }
                          }}
                          className="flex-1 px-3 py-1.5 bg-white border border-dashed border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d]"
                        />
                        <button
                          type="button"
                          onClick={handleAddVariationOption}
                          className="flex items-center gap-1 px-3.5 py-1.5 bg-[#ee4d2d] text-white rounded font-bold text-xs hover:bg-[#d73211] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Thêm phân loại</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Nhóm phân loại 2 (nếu có) */}
                  {!hasTier2 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setHasTier2(true);
                        regenerateVariantsList(variationOptions, tier2Options);
                      }}
                      className="px-3.5 py-2 border border-dashed border-gray-400 text-gray-700 hover:border-[#ee4d2d] hover:text-[#ee4d2d] rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>+ Thêm nhóm phân loại 2 (Kích thước / Dung tích)</span>
                    </button>
                  ) : (
                    <div className="space-y-3 bg-gray-50/70 p-4 rounded-lg border border-gray-200">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-gray-900">Nhóm phân loại 2:</span>
                          <input
                            type="text"
                            value={tier2GroupName}
                            onChange={(e) => setTier2GroupName(e.target.value)}
                            placeholder="Tên nhóm 2 (ví dụ: Kích thước...)"
                            className="px-2.5 py-1 bg-white border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d] font-semibold"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setHasTier2(false);
                            regenerateVariantsList(variationOptions, []);
                          }}
                          className="text-xs text-red-500 hover:underline cursor-pointer"
                        >
                          Xóa nhóm 2
                        </button>
                      </div>

                      <div className="space-y-2">
                        <div className="flex flex-wrap gap-2">
                          {tier2Options.map((t2, idx) => (
                            <span key={idx} className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-gray-300 rounded text-xs font-medium shadow-2xs">
                              {t2}
                              <button
                                type="button"
                                onClick={() => {
                                  const nextT2 = tier2Options.filter((_, i) => i !== idx);
                                  setTier2Options(nextT2);
                                  regenerateVariantsList(variationOptions, nextT2);
                                }}
                                className="text-gray-400 hover:text-red-500 font-bold ml-1"
                              >
                                ×
                              </button>
                            </span>
                          ))}
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            placeholder="Nhập tùy chọn nhóm 2 (ví dụ: Size A4, Hộp 20 cái...)"
                            value={newTier2Input}
                            onChange={(e) => setNewTier2Input(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddTier2Option();
                              }
                            }}
                            className="flex-1 px-3 py-1.5 bg-white border border-dashed border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d]"
                          />
                          <button
                            type="button"
                            onClick={handleAddTier2Option}
                            className="flex items-center gap-1 px-3.5 py-1.5 bg-gray-800 text-white rounded font-bold text-xs hover:bg-black cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Thêm</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Danh sách phân loại hàng Table (Independent variant image URL input) */}
                  <div className="space-y-3 pt-2">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="font-semibold text-gray-900">
                        Danh sách phân loại hàng ({variantsList.length})
                      </div>
                      <span className="text-[11px] text-gray-500">
                        Ảnh phân loại độc lập, admin dán link ảnh vào là được
                      </span>
                    </div>

                    {/* Live Summary Bar */}
                    {variantsList.length > 0 && (
                      <div className="p-3 bg-orange-50/70 border border-orange-200/80 rounded-lg flex flex-wrap items-center justify-between gap-3 text-xs">
                        <span className="text-gray-700">
                          Tổng tồn kho: <strong className="text-gray-900 font-bold">{liveTotalStock}</strong> (tổng số lượng {variantsList.length} phân loại cộng lại)
                        </span>
                        <span className="text-[#ee4d2d] font-bold text-sm">
                          Khoảng giá hiển thị: {livePriceRangeStr}
                        </span>
                      </div>
                    )}

                    {/* Batch fill bar */}
                    {variantsList.length > 0 && (
                      <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-gray-100 rounded-lg">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-gray-600 font-medium">Điền nhanh:</span>
                          <input
                            type="number"
                            placeholder="₫ Giá nhập"
                            value={batchCostPrice}
                            onChange={(e) => setBatchCostPrice(e.target.value)}
                            className="w-24 px-2 py-1 bg-white border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d]"
                          />
                          <input
                            type="number"
                            placeholder="₫ Giá niêm yết"
                            value={batchOriginalPrice}
                            onChange={(e) => setBatchOriginalPrice(e.target.value)}
                            className="w-24 px-2 py-1 bg-white border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d]"
                          />
                          <input
                            type="number"
                            placeholder="₫ Giá bán"
                            value={batchPrice}
                            onChange={(e) => setBatchPrice(e.target.value)}
                            className="w-24 px-2 py-1 bg-white border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d]"
                          />
                          <input
                            type="number"
                            placeholder="Kho hàng"
                            value={batchStock}
                            onChange={(e) => setBatchStock(e.target.value)}
                            className="w-20 px-2 py-1 bg-white border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d]"
                          />
                          <input
                            type="text"
                            placeholder="Tiền tố SKU..."
                            value={batchSku}
                            onChange={(e) => setBatchSku(e.target.value)}
                            className="w-28 px-2 py-1 bg-white border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d]"
                          />
                          <button
                            type="button"
                            onClick={handleBatchApply}
                            className="px-3 py-1 bg-[#ee4d2d] text-white rounded font-bold hover:bg-[#d73211] text-xs transition-colors cursor-pointer shadow-2xs"
                          >
                            Áp dụng cho tất cả
                          </button>
                        </div>

                        {/* Nút đồng bộ SKU phân loại theo SKU sản phẩm */}
                        <button
                          type="button"
                          onClick={handleSyncVariantSkusWithProductSku}
                          className="px-3 py-1 bg-white border border-orange-300 text-[#ee4d2d] rounded font-bold hover:bg-orange-50 text-xs transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs"
                          title="Tự động đồng bộ tiền tố SKU của tất cả phân loại theo SKU sản phẩm"
                        >
                          <span>🔄 Đồng bộ SKU theo mã SP ({sku || 'SP001'})</span>
                        </button>
                      </div>
                    )}

                    {/* Table of Variants */}
                    {variantsList.length > 0 ? (
                      <div className="w-full max-w-full border border-gray-200 rounded-lg overflow-x-auto">
                        <table className="w-full text-left border-collapse min-w-[920px]">
                          <thead>
                            <tr className="bg-gray-50 border-b border-gray-200 text-gray-500 font-semibold text-[11px]">
                              <th className="py-2.5 px-3 w-36">* Tên phân loại</th>
                              <th className="py-2.5 px-3 w-48">Link ảnh phân loại (Riêng)</th>
                              <th className="py-2.5 px-3 w-28 text-right">* Giá nhập (₫)</th>
                              <th className="py-2.5 px-3 w-28 text-right">Giá niêm yết (₫)</th>
                              <th className="py-2.5 px-3 w-28 text-right">* Giá bán (₫)</th>
                              <th className="py-2.5 px-3 w-24 text-right">* Kho hàng</th>
                              <th className="py-2.5 px-3 w-36">SKU phân loại</th>
                              <th className="py-2.5 px-3 w-12 text-center">Xóa</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100">
                            {variantsList.map((variant, vIdx) => (
                              <tr key={variant.id || vIdx} className="hover:bg-gray-50">
                                {/* Name */}
                                <td className="py-3 px-3 font-semibold text-gray-900">
                                  {variant.name}
                                </td>

                                {/* Independent Image: thumbnail + URL input */}
                                <td className="py-3 px-3">
                                  <div className="flex items-center gap-2">
                                    <div className="w-9 h-9 rounded border border-gray-200 overflow-hidden shrink-0 bg-gray-100 flex items-center justify-center">
                                      {variant.image ? (
                                        <img
                                          src={variant.image}
                                          alt={variant.name}
                                          className="w-full h-full object-cover"
                                          referrerPolicy="no-referrer"
                                          onError={(e) => {
                                            (e.target as HTMLElement).style.display = 'none';
                                          }}
                                        />
                                      ) : (
                                        <ImageIcon className="w-4 h-4 text-gray-400" />
                                      )}
                                    </div>
                                    <input
                                      type="text"
                                      placeholder="Dán link ảnh (https://...)"
                                      value={variant.image || ''}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setVariantsList(prev => prev.map((v, i) => i === vIdx ? { ...v, image: val } : v));
                                      }}
                                      className="flex-1 px-2 py-1 bg-white border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d]"
                                    />
                                  </div>
                                </td>

                                {/* Cost Price (Giá nhập) */}
                                <td className="py-3 px-3">
                                  <input
                                    type="number"
                                    min="0"
                                    value={variant.costPrice ?? Math.round(Number(variant.price || 0) * 0.65)}
                                    onChange={(e) => {
                                      const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                                      setVariantsList(prev => prev.map((v, i) => i === vIdx ? { ...v, costPrice: val } : v));
                                    }}
                                    placeholder="Giá nhập..."
                                    className="w-full px-2 py-1 border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d] font-bold text-gray-700 text-right font-mono"
                                  />
                                </td>

                                {/* Original Price (Giá niêm yết) */}
                                <td className="py-3 px-3">
                                  <input
                                    type="number"
                                    min="0"
                                    value={variant.originalPrice || ''}
                                    onChange={(e) => {
                                      const raw = e.target.value.trim();
                                      const val = raw ? Math.max(0, parseInt(raw, 10) || 0) : 0;
                                      setVariantsList(prev => prev.map((v, i) => i === vIdx ? { ...v, originalPrice: val > 0 ? val : undefined } : v));
                                    }}
                                    placeholder="Ví dụ: 65.000"
                                    className="w-full px-2 py-1 border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d] font-bold text-gray-600 text-right"
                                  />
                                </td>

                                {/* Sale Price (Giá bán) */}
                                <td className="py-3 px-3">
                                  <input
                                    type="number"
                                    min="0"
                                    value={variant.price}
                                    onChange={(e) => {
                                      const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                                      setVariantsList(prev => prev.map((v, i) => i === vIdx ? { ...v, price: val } : v));
                                    }}
                                    className="w-full px-2 py-1 border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d] font-bold text-gray-900 text-right"
                                  />
                                </td>

                                {/* Stock */}
                                <td className="py-3 px-3">
                                  <input
                                    type="number"
                                    min="0"
                                    value={variant.stock}
                                    onChange={(e) => {
                                      const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                                      setVariantsList(prev => prev.map((v, i) => i === vIdx ? { ...v, stock: val } : v));
                                    }}
                                    className={`w-full px-2 py-1 border rounded text-xs outline-none focus:border-[#ee4d2d] text-right font-bold ${variant.stock === 0 ? 'border-red-400 bg-red-50 text-red-600' : 'border-gray-300 text-gray-900'}`}
                                  />
                                </td>

                                {/* SKU */}
                                <td className="py-3 px-3">
                                  <input
                                    type="text"
                                    value={variant.sku || ''}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setVariantsList(prev => prev.map((v, i) => i === vIdx ? { ...v, sku: val } : v));
                                    }}
                                    placeholder={formatVariantSku(sku, vIdx)}
                                    className="w-full px-2 py-1 border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d] font-mono text-xs"
                                  />
                                </td>

                                {/* Delete action */}
                                <td className="py-3 px-3 text-center">
                                  <button
                                    type="button"
                                    onClick={() => setVariantsList(prev => prev.filter((_, i) => i !== vIdx))}
                                    className="p-1 text-gray-400 hover:text-red-600 rounded transition-colors cursor-pointer"
                                    title="Xóa phân loại này"
                                  >
                                    <Trash2 className="w-3.5 h-3.5 mx-auto" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="p-8 border border-dashed border-gray-300 rounded-lg text-center bg-gray-50/50 space-y-1">
                        <div className="text-gray-500 font-medium">Chưa có phân loại hàng nào</div>
                        <div className="text-[11px] text-gray-400">
                          Hãy thêm các tùy chọn ở nhóm phân loại phía trên (ví dụ: Đen, Đỏ, Vàng...)
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* TAB 5: VẬN CHUYỂN */}
            <div id="section-5" className="bg-white rounded-lg border border-gray-200 p-6 space-y-6 shadow-xs scroll-mt-28">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-3">
                <div>
                  <h2 className="text-sm font-bold text-gray-900">
                    Vận chuyển & Phí giao hàng
                  </h2>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Đồng bộ cước phí với Cài đặt vận chuyển dựa trên cân nặng thực tế và thể tích đóng gói quy đổi.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleApplyAutoFees}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#ee4d2d]/10 hover:bg-[#ee4d2d]/20 text-[#ee4d2d] text-xs font-bold transition-all cursor-pointer self-start sm:self-auto"
                >
                  <span>⚡ Tự động tính cước theo kích thước & cân nặng</span>
                </button>
              </div>

              {/* Cân nặng & Kích thước đóng gói */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Cân nặng */}
                <div className="space-y-1.5 p-3.5 bg-gray-50/70 rounded-xl border border-gray-200">
                  <label className="font-semibold text-gray-900 text-xs flex items-center justify-between">
                    <span><span className="text-red-500">*</span> Cân nặng sau khi đóng gói</span>
                    <span className="text-gray-400 font-normal text-[11px]">Cân nặng thực tế</span>
                  </label>
                  <div className="flex items-center gap-2 mt-1">
                    <input
                      type="number"
                      min={10}
                      step={50}
                      value={shipping.weightGr}
                      onChange={(e) => setShipping({ ...shipping, weightGr: Math.max(0, Number(e.target.value)) })}
                      className="w-32 px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-xs font-bold text-gray-900 outline-none focus:border-[#ee4d2d]"
                    />
                    <span className="text-gray-600 font-bold text-xs">gram (g)</span>
                  </div>
                </div>

                {/* Kích thước đóng gói */}
                <div className="space-y-1.5 p-3.5 bg-gray-50/70 rounded-xl border border-gray-200">
                  <label className="font-semibold text-gray-900 text-xs flex items-center justify-between">
                    <span>Kích thước đóng gói (cm)</span>
                    <span className="text-gray-400 font-normal text-[11px]">Rộng × Dài × Cao</span>
                  </label>
                  <div className="flex items-center gap-2 mt-1">
                    <div className="flex items-center gap-1">
                      <span className="text-[11px] text-gray-400 font-bold">R:</span>
                      <input
                        type="number"
                        min={1}
                        placeholder="Rộng"
                        value={shipping.widthCm}
                        onChange={(e) => setShipping({ ...shipping, widthCm: Math.max(0, Number(e.target.value)) })}
                        className="w-16 px-2 py-1.5 bg-white border border-gray-300 rounded-lg text-xs font-bold text-gray-900 outline-none focus:border-[#ee4d2d]"
                      />
                    </div>
                    <span className="text-gray-400 font-bold">×</span>
                    <div className="flex items-center gap-1">
                      <span className="text-[11px] text-gray-400 font-bold">D:</span>
                      <input
                        type="number"
                        min={1}
                        placeholder="Dài"
                        value={shipping.lengthCm}
                        onChange={(e) => setShipping({ ...shipping, lengthCm: Math.max(0, Number(e.target.value)) })}
                        className="w-16 px-2 py-1.5 bg-white border border-gray-300 rounded-lg text-xs font-bold text-gray-900 outline-none focus:border-[#ee4d2d]"
                      />
                    </div>
                    <span className="text-gray-400 font-bold">×</span>
                    <div className="flex items-center gap-1">
                      <span className="text-[11px] text-gray-400 font-bold">C:</span>
                      <input
                        type="number"
                        min={1}
                        placeholder="Cao"
                        value={shipping.heightCm}
                        onChange={(e) => setShipping({ ...shipping, heightCm: Math.max(0, Number(e.target.value)) })}
                        className="w-16 px-2 py-1.5 bg-white border border-gray-300 rounded-lg text-xs font-bold text-gray-900 outline-none focus:border-[#ee4d2d]"
                      />
                    </div>
                    <span className="text-gray-600 font-bold text-xs">cm</span>
                  </div>
                </div>
              </div>

              {/* Bảng phân tích cước & Trọng lượng quy đổi thể tích */}
              <div className="p-4 rounded-xl bg-gradient-to-r from-blue-50/60 to-indigo-50/60 border border-blue-100 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
                <div className="space-y-1">
                  <div className="font-bold text-blue-900 flex items-center gap-2">
                    <span>📐 Quy đổi cước theo chuẩn Logistics:</span>
                    <span className="font-mono text-blue-700 bg-blue-100/80 px-2 py-0.5 rounded text-[11px]">
                      (Dài × Rộng × Cao)/5000 = {volumetricWeightGr}g
                    </span>
                  </div>
                  <p className="text-[11px] text-blue-700">
                    {volumetricWeightGr > actualWeightGr ? (
                      <span className="font-semibold text-amber-700">
                        ⚠️ Kích thước cồng kềnh: Hãng vận chuyển sẽ tính cước theo <b>Thể tích quy đổi ({volumetricWeightGr}g)</b> thay vì Cân nặng thực ({actualWeightGr}g).
                      </span>
                    ) : (
                      <span>
                        Cân nặng thực tế ({actualWeightGr}g) lớn hơn thể tích quy đổi ({volumetricWeightGr}g). Hãng vận chuyển sẽ tính cước theo <b>Cân nặng thực</b>.
                      </span>
                    )}
                  </p>
                </div>

                <div className="bg-white px-4 py-2 rounded-xl border border-blue-200 text-center shrink-0 shadow-2xs">
                  <span className="text-[10px] font-bold text-gray-400 uppercase block">Trọng lượng tính cước</span>
                  <span className="text-base font-black text-blue-900 font-mono">{chargeableWeightGr.toLocaleString('vi-VN')} g</span>
                </div>
              </div>

              {/* Kênh vận chuyển & Phí giao hàng (Đồng bộ trực tiếp với Cài đặt vận chuyển) */}
              <div className="space-y-3 pt-2 border-t border-gray-100">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold text-gray-900 text-sm">Kênh vận chuyển & Phí giao hàng</span>
                    <p className="text-[11px] text-gray-400">
                      Cước phí tự động gợi ý theo trọng lượng ({chargeableWeightGr}g). Bạn có thể chỉnh sửa cước phí riêng cho sản phẩm này hoặc bật/tắt từng kênh.
                    </p>
                  </div>
                </div>

                <div className="space-y-3 border border-gray-200 rounded-xl p-4 divide-y divide-gray-100 bg-white">
                  {effectiveMethods.map((method: any) => {
                    const autoFee = calcAutoFeeForMethod(method, chargeableWeightGr);
                    const channelData = shipping.channels?.[method.id] || 
                      (method.id === 'standard' ? shipping.channels?.fast : method.id === 'express' ? shipping.channels?.instant : undefined);
                    const isEnabled = channelData?.enabled ?? (method.enabled ?? true);
                    const currentFee = channelData?.fee !== undefined ? channelData.fee : autoFee;

                    return (
                      <div key={method.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                        <div className="space-y-1.5 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-gray-900 text-sm">{method.name}</span>
                            <span className="text-[10px] font-mono font-bold bg-gray-100 text-gray-700 px-1.5 py-0.5 rounded">
                              {method.code}
                            </span>
                            {method.deliveryTime && (
                              <span className="text-[11px] text-gray-500 font-medium">
                                ({method.deliveryTime})
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-gray-500">
                            <span>ĐVVC:</span>
                            {(method.carrierCodes || ['SPX', 'GHN', 'GHTK', 'VIETTEL']).map((carrierCode: string) => (
                              <span key={carrierCode} className="bg-slate-100 text-slate-700 font-bold px-1.5 py-0.2 rounded text-[10px]">
                                {carrierCode}
                              </span>
                            ))}
                            <span className="text-gray-300">•</span>
                            <span className="text-gray-400">
                              Cước tự động theo {chargeableWeightGr}g: <b className="text-gray-700">{autoFee.toLocaleString('vi-VN')}₫</b>
                            </span>
                          </div>
                        </div>

                        {/* Controls: Cước tùy chỉnh và Toggle */}
                        <div className="flex items-center gap-3 self-end sm:self-center">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] text-gray-500 font-medium">Cước thu khách:</span>
                            <div className="relative">
                              <input
                                type="number"
                                step={500}
                                min={0}
                                value={currentFee}
                                onChange={(e) => updateShippingFee(method.id, Number(e.target.value))}
                                className="w-28 px-2.5 py-1.5 bg-white border border-gray-300 rounded-lg text-xs font-bold text-gray-900 outline-none focus:border-[#ee4d2d]"
                              />
                              <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-400">₫</span>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => toggleShippingChannel(method.id)}
                            className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors cursor-pointer ${
                              isEnabled ? 'bg-emerald-500' : 'bg-gray-300'
                            }`}
                            title={isEnabled ? 'Đang bật kênh này cho sản phẩm' : 'Đang tắt kênh này'}
                          >
                            <div
                              className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                                isEnabled ? 'translate-x-5' : ''
                              }`}
                            />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Hàng Đặt Trước */}
              <div className="space-y-2 pt-2 border-t border-gray-100">
                <span className="font-semibold text-gray-900 block">Hàng Đặt Trước</span>
                <div className="space-y-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="preOrder"
                      checked={!shipping.preOrder}
                      onChange={() => setShipping({ ...shipping, preOrder: false })}
                      className="text-[#ee4d2d] focus:ring-[#ee4d2d]"
                    />
                    <span>Không (Gửi hàng trong vòng 2 ngày)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="preOrder"
                      checked={Boolean(shipping.preOrder)}
                      onChange={() => setShipping({ ...shipping, preOrder: true })}
                      className="text-[#ee4d2d] focus:ring-[#ee4d2d]"
                    />
                    <span>Đồng ý (Cần tối đa {shipping.preOrderDays || 7} ngày để chuẩn bị gửi hàng)</span>
                  </label>
                </div>
              </div>
            </div>

            {/* TAB 6: THÔNG TIN KHÁC */}
            <div id="section-6" className="bg-white rounded-lg border border-gray-200 p-6 space-y-4 shadow-xs scroll-mt-28">
              <h2 className="text-sm font-bold text-gray-900 border-b border-gray-100 pb-3">
                Thông tin khác
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="space-y-1">
                  <label className="font-semibold text-gray-900">Tình trạng sản phẩm</label>
                  <select
                    value={condition}
                    onChange={(e: any) => setCondition(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d]"
                  >
                    <option value="new">Hàng mới 100%</option>
                    <option value="used">Đã qua sử dụng</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-gray-900">SKU sản phẩm (Mã quản lý)</label>
                  <input
                    type="text"
                    value={sku}
                    onChange={(e) => handleBaseSkuChange(e.target.value)}
                    placeholder="Ví dụ: SK001"
                    className="w-full px-3 py-2 bg-white border border-gray-300 rounded text-xs outline-none focus:border-[#ee4d2d]"
                  />
                </div>
              </div>
            </div>
            </fieldset>
          </div>

          {/* Right Column: High-Fidelity Unified Preview (Matches customer store view) */}
          <div className="lg:col-span-4 min-w-0 lg:sticky lg:top-[112px] flex flex-col max-h-[calc(100vh-132px)] bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
            {/* Preview Header */}
            <div className="shrink-0 flex items-center justify-between px-4 py-3 border-b border-gray-200 bg-gray-50">
              <div className="flex items-center gap-1.5 font-bold text-gray-900 text-xs">
                <span>Xem trước giao diện</span>
                <span className="text-emerald-600 font-semibold">• Trực tiếp</span>
              </div>
              <span className="text-[11px] text-gray-500 font-medium">Cuộn để xem tiếp ↓</span>
            </div>

            {/* Scrollable Preview Body */}
            <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-4 custom-scrollbar bg-gray-50/50">
              {/* Product Showcase Card */}
              <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-3.5 shadow-xs">
                {/* Active Image */}
                <div className="relative aspect-square rounded-lg border border-gray-200 overflow-hidden bg-gray-100 flex items-center justify-center">
                  <img
                    src={activePreviewImage}
                    alt={name || "Product Preview"}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      const target = e.target as HTMLImageElement;
                      target.src = "https://images.unsplash.com/photo-1586075010923-2dd4570fb338?w=600";
                    }}
                  />
                  {currentPreviewVariant && (
                    <div className="absolute top-2 left-2 bg-black/70 text-white text-[10px] px-2 py-0.5 rounded backdrop-blur-xs flex items-center gap-1">
                      <span>Phân loại:</span>
                      <strong className="font-bold text-amber-300">{currentPreviewVariant.name}</strong>
                    </div>
                  )}
                </div>

                {/* Image Gallery Thumbnails */}
                {images.length > 0 && (
                  <div className="flex gap-2 overflow-x-auto pb-1 custom-scrollbar">
                    {images.map((img, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => {
                          setSelectedPreviewVariantIdx(null);
                          setPreviewImgIndex(i);
                        }}
                        className={`w-12 h-12 rounded border-2 shrink-0 overflow-hidden transition-all cursor-pointer ${
                          selectedPreviewVariantIdx === null && previewImgIndex === i
                            ? 'border-[#ee4d2d] scale-105 shadow-xs'
                            : 'border-gray-200 opacity-70 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={img}
                          alt=""
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            const target = e.target as HTMLImageElement;
                            target.src = "https://images.unsplash.com/photo-1586075010923-2dd4570fb338?w=600";
                          }}
                        />
                      </button>
                    ))}
                  </div>
                )}

                {/* Product Name */}
                <h3 className="font-bold text-gray-900 text-sm leading-snug">
                  {name || 'Tên sản phẩm mẫu...'}
                </h3>

                {/* Rating & Sold */}
                <div className="flex items-center gap-3 text-[11px] text-gray-500 border-b border-gray-100 pb-2.5">
                  <div className="flex items-center gap-1 text-amber-500 font-bold">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    <span>5.0</span>
                  </div>
                  <span className="text-gray-300">|</span>
                  <span>128 Đánh giá</span>
                  <span className="text-gray-300">|</span>
                  <span>Đã bán {product.soldCount || 150}</span>
                </div>

                {/* Price Block: Shows exact range or selected variant price */}
                <div className="bg-orange-50/80 p-3 rounded-lg flex flex-col gap-1">
                  <div className="flex items-baseline gap-2">
                    <span className="text-lg font-black text-[#ee4d2d]">
                      {currentPreviewVariant
                        ? `₫${(Number(currentPreviewVariant.price) || 0).toLocaleString('vi-VN')}`
                        : livePriceRangeStr}
                    </span>
                    {(() => {
                      const activePriceForCompare = currentPreviewVariant ? (Number(currentPreviewVariant.price) || 0) : liveMinP;
                      let liveOrig: number;
                      if (currentPreviewVariant) {
                        const vOrig = Number((currentPreviewVariant as any).originalPrice) || 0;
                        liveOrig = vOrig > activePriceForCompare ? vOrig : 0;
                      } else if (enableVariations && variantsList.length > 0) {
                        const validOrigs = variantsList
                          .map(v => {
                            const vp = Number(v.price) || 0;
                            const vo = Number((v as any).originalPrice) || 0;
                            return vo > vp ? vo : 0;
                          })
                          .filter(vo => vo > 0);
                        liveOrig = validOrigs.length > 0 ? Math.max(...validOrigs) : 0;
                      } else {
                        liveOrig = baseOriginalPrice > activePriceForCompare ? baseOriginalPrice : 0;
                      }
                      return liveOrig > activePriceForCompare ? (
                        <span className="text-xs text-gray-400 line-through">
                          ₫{liveOrig.toLocaleString('vi-VN')}
                        </span>
                      ) : null;
                    })()}
                  </div>
                  {currentPreviewVariant && liveMinP !== liveMaxP && (
                    <span className="text-[10px] text-gray-500 font-medium">
                      Khoảng giá toàn bộ sản phẩm: <strong className="text-gray-800">{livePriceRangeStr}</strong>
                    </span>
                  )}
                </div>

                {/* Variations Selector: Interactive with proper prices and stock */}
                {enableVariations && variantsList.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-gray-100">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-gray-800">
                        {variationGroupName || 'Phân loại'}:
                      </span>
                      {selectedPreviewVariantIdx !== null && (
                        <button
                          type="button"
                          onClick={() => setSelectedPreviewVariantIdx(null)}
                          className="text-[#ee4d2d] hover:underline text-[10px] cursor-pointer"
                        >
                          Hiển thị khoảng giá chung
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {variantsList.map((v, i) => {
                        const isSelected = selectedPreviewVariantIdx === i;
                        return (
                          <button
                            key={v.id || i}
                            type="button"
                            onClick={() => setSelectedPreviewVariantIdx(isSelected ? null : i)}
                            className={`px-2.5 py-1.5 rounded text-[11px] font-medium border flex items-center gap-1.5 transition-all cursor-pointer ${
                              isSelected
                                ? 'border-[#ee4d2d] bg-orange-50 text-[#ee4d2d] font-bold shadow-xs ring-1 ring-[#ee4d2d]'
                                : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300'
                            }`}
                          >
                            {v.image && (
                              <img
                                src={v.image}
                                alt=""
                                className="w-4 h-4 rounded object-cover"
                                onError={(e) => {
                                  (e.target as HTMLElement).style.display = 'none';
                                }}
                              />
                            )}
                            <span>{v.name}</span>
                            <span className="text-[10px] text-gray-500 font-normal">
                              ₫{(v.price || 0).toLocaleString('vi-VN')}
                            </span>
                            {v.stock === 0 ? (
                              <span className="text-[9px] text-red-500 font-bold">(Hết hàng)</span>
                            ) : (
                              <span className="text-[9px] text-gray-400 font-normal">({v.stock})</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-gray-100">
                  <div className="py-2 px-3 border border-[#ee4d2d] bg-orange-50 text-[#ee4d2d] font-bold text-center rounded text-xs select-none">
                    🛒 Thêm vào giỏ
                  </div>
                  <div className="py-2 px-3 bg-[#ee4d2d] text-white font-bold text-center rounded text-xs shadow-xs select-none">
                    Mua ngay
                  </div>
                </div>
              </div>

              {/* Chi tiết sản phẩm Box */}
              <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-3 shadow-xs">
                <h4 className="font-bold text-gray-900 text-xs uppercase tracking-wider border-b border-gray-100 pb-2">
                  Chi tiết sản phẩm
                </h4>
                <div className="space-y-2 text-[11px]">
                  <div className="flex justify-between py-1 border-b border-dashed border-gray-100">
                    <span className="text-gray-500">Danh mục</span>
                    <span className="font-medium text-gray-800 text-right truncate max-w-[180px]">{displayCategoryPath}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-dashed border-gray-100">
                    <span className="text-gray-500">Kho hàng</span>
                    <span className="font-bold text-gray-900">{liveTotalStock}</span>
                  </div>
                  {attributes.brand && (
                    <div className="flex justify-between py-1 border-b border-dashed border-gray-100">
                      <span className="text-gray-500">Thương hiệu</span>
                      <span className="font-medium text-gray-800">{attributes.brand}</span>
                    </div>
                  )}
                  {attributes.material && (
                    <div className="flex justify-between py-1 border-b border-dashed border-gray-100">
                      <span className="text-gray-500">Chất liệu</span>
                      <span className="font-medium text-gray-800">{attributes.material}</span>
                    </div>
                  )}
                  {attributes.paperHolderType && (
                    <div className="flex justify-between py-1 border-b border-dashed border-gray-100">
                      <span className="text-gray-500">Loại ngăn</span>
                      <span className="font-medium text-gray-800">{attributes.paperHolderType}</span>
                    </div>
                  )}
                  {attributes.paperSize && (
                    <div className="flex justify-between py-1 border-b border-dashed border-gray-100">
                      <span className="text-gray-500">Kích thước giấy</span>
                      <span className="font-medium text-gray-800">{attributes.paperSize}</span>
                    </div>
                  )}
                  {attributes.manufacturer && (
                    <div className="flex justify-between py-1 border-b border-dashed border-gray-100">
                      <span className="text-gray-500">Xuất xứ</span>
                      <span className="font-medium text-gray-800">{attributes.manufacturer}</span>
                    </div>
                  )}
                  {attributes.manufacturerAddress && (
                    <div className="flex justify-between py-1 border-b border-dashed border-gray-100">
                      <span className="text-gray-500">Địa chỉ SX</span>
                      <span className="font-medium text-gray-800 truncate max-w-[180px]">{attributes.manufacturerAddress}</span>
                    </div>
                  )}
                  {attributes.warranty && (
                    <div className="flex justify-between py-1 border-b border-dashed border-gray-100">
                      <span className="text-gray-500">Hạn bảo hành</span>
                      <span className="font-medium text-gray-800">{attributes.warranty}</span>
                    </div>
                  )}
                  {customAttributesList.map(attr => (
                    <div key={attr.id} className="flex justify-between py-1 border-b border-dashed border-gray-100">
                      <span className="text-gray-500">{attr.name}</span>
                      <span className="font-medium text-gray-800">{attr.value}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Mô tả sản phẩm Box */}
              <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-2 shadow-xs">
                <h4 className="font-bold text-gray-900 text-xs uppercase tracking-wider border-b border-gray-100 pb-2">
                  Mô tả sản phẩm
                </h4>
                <div className="text-[11px] text-gray-700 leading-relaxed whitespace-pre-line">
                  {description || 'Chưa có mô tả cho sản phẩm này.'}
                </div>
              </div>

              {/* End of preview indicator */}
              <div className="py-2 text-center text-[10px] text-gray-400">
                — Đã hiển thị hết nội dung xem trước —
              </div>
            </div>

            {/* Preview Footer note */}
            <div className="shrink-0 p-3 bg-gray-50 border-t border-gray-200 text-[10px] text-gray-500 text-center flex items-center justify-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              <span>Giao diện đồng bộ trực quan với trang mua hàng của khách</span>
            </div>
          </div>
        </div>
      </div>

      {/* Category selector modal */}
      <CategorySelectorModal
        isOpen={isCategoryModalOpen && !readOnly}
        onClose={() => setIsCategoryModalOpen(false)}
        currentPath={categoryPath}
        categories={categories}
        onSelectPath={(fullPath, catId, subCat) => {
          setCategoryPath(fullPath);
          setSelectedCatId(catId);
          setSelectedSubCat(subCat);
        }}
      />

      {inlineNotice && (
        <div className="fixed top-20 right-4 z-[220] bg-rose-600 text-white px-4 py-2.5 rounded-xl shadow-lg text-xs font-bold flex items-center gap-3">
          <span>{inlineNotice}</span>
          <button type="button" onClick={() => setInlineNotice(null)} className="opacity-80 hover:opacity-100 cursor-pointer">✕</button>
        </div>
      )}

      {showDisableVariationsConfirm && (
        <div className="fixed inset-0 z-[220] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full shadow-2xl p-6 text-center space-y-4">
            <h3 className="text-base font-bold text-gray-900">Tắt phân loại hàng</h3>
            <p className="text-xs text-gray-600 leading-relaxed">
              Bạn có chắc muốn tắt phân loại hàng? Dữ liệu phân loại hiện tại sẽ được xóa.
            </p>
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowDisableVariationsConfirm(false)}
                className="flex-1 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => {
                  setEnableVariations(false);
                  setVariantsList([]);
                  setVariationOptions([]);
                  setShowDisableVariationsConfirm(false);
                }}
                className="flex-1 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs cursor-pointer"
              >
                Xác nhận tắt
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
