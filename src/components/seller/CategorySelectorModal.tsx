import React, { useState } from 'react';
import { X, Check, Search, Folder, ChevronRight } from 'lucide-react';

const FALLBACK_SHOP_CATEGORIES = [
  { id: 'pen', name: 'Bút viết', subCategories: ['Bút mực', 'Bút nước', 'Bút bi', 'Bút chì', 'Bút highlight', 'Bút gel xóa được'] },
  { id: 'notebook', name: 'Sổ tay & Vở ghi', subCategories: ['Sổ lò xo', 'Sổ còng', 'Vở kẻ ngang', 'Sổ kế hoạch', 'Sổ tay mini'] },
  { id: 'case', name: 'Hộp bút xinh xắn', subCategories: ['Hộp bút vải', 'Hộp bút silicon', 'Bóp viết đa năng', 'Hộp bút trong suốt'] },
  { id: 'sticker', name: 'Sticker & Washi Tape', subCategories: ['Set sticker', 'Washi tape', 'Decal trang trí', 'Hình dán nổi'] },
  { id: 'tool', name: 'Dụng cụ học tập', subCategories: ['Gôm tẩy', 'Thước kẻ', 'Gọt bút chì', 'Kéo thủ công', 'Dao rọc giấy mini'] },
  { id: 'storage', name: 'Bìa còng & Lưu trữ', subCategories: ['Bìa nút', 'Bìa lỗ', 'Cặp tài liệu', 'Kẹp giấy cute'] }
];

interface CategorySelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPath: string;
  categories?: any[];
  onSelectPath: (path: string, categoryId: string, subCategory: string) => void;
}

interface DialogContentProps {
  onClose: () => void;
  currentPath: string;
  availableCategories: any[];
  onSelectPath: (path: string, categoryId: string, subCategory: string) => void;
}

const CategorySelectorDialogContent: React.FC<DialogContentProps> = ({
  onClose,
  currentPath,
  availableCategories,
  onSelectPath,
}) => {
  const allCategories = availableCategories;

  const [selectedCatId, setSelectedCatId] = useState<string>(() => {
    if (currentPath) {
      const parts = currentPath.split('>').map(p => p.trim());
      const mainName = parts[0];
      const matched = availableCategories.find((c: any) => 
        c.name.toLowerCase() === mainName?.toLowerCase() ||
        c.id === mainName
      );
      if (matched) return matched.id;
    }
    return availableCategories[0]?.id || '';
  });

  const [selectedSubCat, setSelectedSubCat] = useState<string>(() => {
    if (currentPath) {
      const parts = currentPath.split('>').map(p => p.trim());
      return parts[1] || '';
    }
    return '';
  });

  const [searchQuery, setSearchQuery] = useState('');

  const currentCategory = allCategories.find((c: any) => c.id === selectedCatId) || allCategories[0];
  const subCategories: string[] = currentCategory?.subCategories || [];

  const filteredCategories = allCategories.filter((c: any) =>
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (c.subCategories && c.subCategories.some((sub: string) => sub.toLowerCase().includes(searchQuery.toLowerCase())))
  );

  const handleConfirm = (targetCat?: any, targetSub?: string) => {
    const catToUse = targetCat || currentCategory;
    if (!catToUse) return;
    const subToUse = targetSub !== undefined ? targetSub : selectedSubCat;
    const path = subToUse 
      ? `${catToUse.name} -> ${subToUse}`
      : catToUse.name;
    onSelectPath(path, catToUse.id, subToUse);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[160] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col border border-gray-200 animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 bg-white">
          <div>
            <h3 className="text-base font-bold text-gray-900">Danh mục sản phẩm</h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Chọn danh mục phù hợp từ các danh mục hiện có của shop
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search bar */}
        <div className="px-6 py-3 border-b border-gray-100 bg-gray-50 flex items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Tìm kiếm danh mục sản phẩm của shop..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-white border border-gray-200 rounded-lg text-xs outline-none focus:border-[#ee4d2d]"
            />
          </div>
        </div>

        {/* 2-Column Selector */}
        <div className="grid grid-cols-2 divide-x divide-gray-200 min-h-[300px] max-h-[380px] text-xs">
          {/* Column 1: Danh mục sản phẩm đang có */}
          <div className="p-3 overflow-y-auto space-y-1 bg-white">
            <div className="text-[11px] font-bold text-gray-400 px-2 py-1 uppercase tracking-wider">
              Danh mục ({filteredCategories.length})
            </div>
            {filteredCategories.length === 0 ? (
              <div className="p-4 text-center text-gray-400 text-xs">Không tìm thấy danh mục nào</div>
            ) : (
              filteredCategories.map((cat: any) => {
                const isSelected = (currentCategory?.id === cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setSelectedCatId(cat.id);
                      setSelectedSubCat('');
                    }}
                    onDoubleClick={() => {
                      handleConfirm(cat, '');
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-orange-50 text-[#ee4d2d] font-bold border border-orange-200'
                        : 'text-gray-700 hover:bg-gray-50 border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <Folder className={`w-4 h-4 shrink-0 ${isSelected ? 'text-[#ee4d2d]' : 'text-gray-400'}`} />
                      <span className="truncate">{cat.name}</span>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-gray-400 shrink-0 ml-1" />
                  </button>
                );
              })
            )}
          </div>

          {/* Column 2: Phân loại con / Chi tiết nhóm */}
          <div className="p-3 overflow-y-auto space-y-1 bg-gray-50/50">
            <div className="text-[11px] font-bold text-gray-400 px-2 py-1 uppercase tracking-wider">
              Nhóm chi tiết ({subCategories.length})
            </div>
            {subCategories.length === 0 ? (
              <div className="p-6 text-center text-gray-400 text-xs space-y-2">
                <p>Danh mục này không có nhóm phụ.</p>
                <p className="text-[11px] text-gray-500">Bạn có thể ấn <strong>Xác nhận</strong> bên dưới để chọn danh mục này.</p>
              </div>
            ) : (
              subCategories.map((sub: string, idx: number) => {
                const isSelected = selectedSubCat === sub;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedSubCat(sub)}
                    onDoubleClick={() => handleConfirm(currentCategory, sub)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-white text-[#ee4d2d] font-bold border border-[#ee4d2d] shadow-xs'
                        : 'text-gray-700 hover:bg-white border border-transparent'
                    }`}
                  >
                    <span className="truncate">{sub}</span>
                    {isSelected && <Check className="w-4 h-4 text-[#ee4d2d] shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Selected path display & Actions */}
        <div className="px-6 py-4 border-t border-gray-200 bg-gray-50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="text-xs">
            <span className="text-gray-500">Đã chọn: </span>
            <span className="font-bold text-gray-900">
              {currentCategory
                ? (selectedSubCat ? `${currentCategory.name} -> ${selectedSubCat}` : currentCategory.name)
                : (currentPath ? currentPath.replace(/\s*>\s*/g, ' -> ') : 'Chưa chọn')}
            </span>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-white border border-gray-300 rounded-lg text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="px-5 py-2 bg-[#ee4d2d] text-white rounded-lg text-xs font-bold hover:bg-[#d73211] transition-colors shadow-xs"
            >
              Xác nhận
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const CategorySelectorModal: React.FC<CategorySelectorModalProps> = ({
  isOpen,
  onClose,
  currentPath = '',
  categories = [],
  onSelectPath,
}) => {
  const availableCategories = React.useMemo(() => {
    const valid = categories.filter((c: any) => c.id !== 'all' && c.name);
    if (valid.length > 0) return valid;
    return FALLBACK_SHOP_CATEGORIES;
  }, [categories]);

  if (!isOpen) return null;

  return (
    <CategorySelectorDialogContent
      onClose={onClose}
      currentPath={currentPath}
      availableCategories={availableCategories}
      onSelectPath={onSelectPath}
    />
  );
};
