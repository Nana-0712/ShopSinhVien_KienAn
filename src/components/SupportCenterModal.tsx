import React, { useState, useEffect, useRef } from 'react';
import { 
  X, HelpCircle, RotateCcw, Truck, Gift, Phone, Mail, 
  MapPin, Clock, ChevronRight, MessageCircle, 
  Sparkles, CheckCircle2
} from 'lucide-react';

export type SupportTab = 'return_policy' | 'shipping_policy' | 'gift_guide' | 'contact';

interface SupportCenterModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: SupportTab;
  settings: any;
}

export const SupportCenterModal: React.FC<SupportCenterModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'return_policy',
  settings = {}
}) => {
  const [userSelectedTab, setUserSelectedTab] = useState<SupportTab | null>(null);
  const [prevInitialTab, setPrevInitialTab] = useState<SupportTab>(initialTab);

  // Synchronize when initialTab prop changes from external link clicks
  if (initialTab !== prevInitialTab) {
    setPrevInitialTab(initialTab);
    setUserSelectedTab(null);
  }

  const activeTab = userSelectedTab ?? initialTab ?? 'return_policy';
  const contentRef = useRef<HTMLDivElement>(null);

  // Cuộn lên đầu trang nội dung mỗi khi mở modal hoặc đổi tab
  useEffect(() => {
    if (isOpen && contentRef.current) {
      contentRef.current.scrollTop = 0;
    }
  }, [isOpen, activeTab]);

  // Cuộn lên đầu trang nội dung mỗi khi chuyển tab
  const handleSelectTab = (tabId: SupportTab) => {
    setUserSelectedTab(tabId);
    if (contentRef.current) {
      contentRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  if (!isOpen) return null;

  const tabs = [
    { id: 'return_policy' as SupportTab, label: 'Chính sách đổi trả', icon: RotateCcw },
    { id: 'shipping_policy' as SupportTab, label: 'Phí & Thời gian vận chuyển', icon: Truck },
    { id: 'gift_guide' as SupportTab, label: 'Hướng dẫn chọn quà & Mua hàng', icon: Gift },
    { id: 'contact' as SupportTab, label: 'Liên hệ hỗ trợ & Cửa hàng', icon: Phone }
  ];

  // Đồng bộ hóa chuẩn xác dữ liệu với Kênh Quản trị Cửa Hàng (Admin Settings)
  const storeAddress = settings.storeAddress || settings.shopAddress || settings.address || "Trường Đại học Hải Phòng, quận Kiến An, Hải Phòng";
  const storePhone = settings.storePhone || settings.shopPhone || settings.phone || "039 6265 421";
  const storeEmail = settings.storeEmail || settings.shopEmail || settings.email || "hotro@shopsinhvien.vn";
  const storeHours = settings.storeHours || settings.shopHours || "08:00 - 22:00 (Thứ 2 - Chủ Nhật)";
  const giftGuideContent = settings.giftGuide || settings.shoppingGuide;
  const returnPolicyContent = settings.returnPolicy;
  const shippingPolicyContent = settings.shippingPolicy;

  return (
    <div className="fixed inset-0 z-[250] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in">
      <div className="bg-white w-full max-w-4xl rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col h-[650px] max-h-[90vh] animate-scale-in">
        {/* Header */}
        <div className="p-6 sm:p-7 border-b border-gray-100 flex items-center justify-between bg-gradient-to-r from-primary-light/20 to-white">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-primary-dark text-white flex items-center justify-center shadow-md">
              <HelpCircle className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-xl font-black text-gray-900 tracking-tight flex items-center gap-2">
                Trung Tâm Hỗ Trợ Khách Hàng 🌸
              </h3>
              <p className="text-xs text-gray-500 font-bold mt-0.5">
                Shop Sinh Viên luôn sẵn sàng đồng hành và giải đáp mọi thắc mắc của bạn
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-full transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body: Sidebar + Detail */}
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
          {/* Left Navigation */}
          <div className="w-full md:w-72 border-b md:border-b-0 md:border-r border-gray-100 bg-gray-50/70 p-3 sm:p-4 gap-2 flex flex-row md:flex-col overflow-x-auto md:overflow-y-auto shrink-0 custom-scrollbar">
            {tabs.map((t) => {
              const Icon = t.icon;
              const isActive = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleSelectTab(t.id)}
                  className={`flex items-center justify-between px-3.5 sm:px-4 py-3 rounded-2xl text-xs font-black transition-all text-left whitespace-nowrap shrink-0 md:shrink cursor-pointer ${
                    isActive 
                      ? 'bg-primary-dark text-white shadow-lg shadow-primary-dark/25 scale-[1.01]' 
                      : 'text-gray-600 hover:text-gray-900 hover:bg-white border border-transparent hover:border-gray-200'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-primary-dark'}`} />
                    <span>{t.label}</span>
                  </div>
                  <ChevronRight className={`w-3.5 h-3.5 hidden md:block opacity-75 ${isActive ? 'translate-x-1 font-black text-white' : ''}`} />
                </button>
              );
            })}
          </div>

          {/* Right Main Article */}
          <div ref={contentRef} className="flex-1 p-6 md:p-8 overflow-y-auto custom-scrollbar bg-white space-y-6">
            {activeTab === 'return_policy' && (
              <div className="space-y-4 animate-fade-in">
                <div className="flex items-center gap-2.5 text-primary-dark font-black text-lg border-b border-gray-100 pb-3">
                  <RotateCcw className="w-5 h-5" />
                  <h4>Chính sách đổi trả & Hoàn tiền</h4>
                </div>
                {returnPolicyContent ? (
                  <div className="text-xs text-gray-700 leading-relaxed whitespace-pre-line font-medium bg-gray-50 p-5 rounded-2xl border border-gray-100">
                    {returnPolicyContent}
                  </div>
                ) : (
                  <div className="text-xs text-gray-600 space-y-3 leading-relaxed">
                    <p className="font-bold text-gray-800">Shop Sinh Viên cam kết bảo vệ quyền lợi mua sắm tốt nhất cho bạn:</p>
                    <ul className="list-disc pl-5 space-y-2">
                      <li><strong>Thời gian đổi trả:</strong> Trong vòng <strong>7 ngày</strong> kể từ khi bạn nhận được hàng thành công.</li>
                      <li><strong>Điều kiện hợp lệ:</strong> Sản phẩm còn nguyên tem mác, chưa qua sử dụng, hoặc bị lỗi hư hỏng do vận chuyển, giao sai mẫu, thiếu số lượng.</li>
                      <li><strong>Cách thức gửi yêu cầu:</strong> Bạn chỉ cần vào mục <strong>Đơn mua của tôi</strong>, chọn đơn hàng cần đổi trả và ấn <strong>Yêu cầu trả hàng / hoàn tiền</strong>.</li>
                      <li><strong>Chi phí vận chuyển đổi trả:</strong> Shop hoàn toàn chịu 100% phí ship đổi trả nếu lỗi từ phía nhà bán hoặc đơn vị vận chuyển.</li>
                    </ul>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'shipping_policy' && (
              <div className="space-y-4 animate-fade-in">
                <div className="flex items-center gap-2.5 text-primary-dark font-black text-lg border-b border-gray-100 pb-3">
                  <Truck className="w-5 h-5" />
                  <h4>Phí vận chuyển & Thời gian giao hàng</h4>
                </div>
                {shippingPolicyContent ? (
                  <div className="text-xs text-gray-700 leading-relaxed whitespace-pre-line font-medium bg-gray-50 p-5 rounded-2xl border border-gray-100">
                    {shippingPolicyContent}
                  </div>
                ) : (
                  <div className="text-xs text-gray-600 space-y-3 leading-relaxed">
                    <p className="font-bold text-gray-800">Các phương thức giao hàng linh hoạt của shop:</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                      <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200">
                        <span className="font-black text-amber-900 block text-sm">⚡ Giao hàng Hoả Tốc (2h)</span>
                        <p className="text-[11px] text-gray-600 mt-1">Áp dụng nội thành. Nhận hàng siêu tốc trong 1-2 tiếng sau khi xác nhận đơn.</p>
                      </div>
                      <div className="p-4 rounded-2xl bg-blue-50/60 border border-blue-200">
                        <span className="font-black text-blue-900 block text-sm">🚚 Giao hàng Tiêu chuẩn (2-4 ngày)</span>
                        <p className="text-[11px] text-gray-600 mt-1">Giao toàn quốc qua SPX Express, GHN, Viettel Post, GHTK cước phí tối ưu.</p>
                      </div>
                    </div>
                    <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">
                      🎁 <strong>Ưu đãi Freeship:</strong> Miễn phí vận chuyển toàn quốc cho đơn hàng đạt hạn mức tối thiểu!
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'gift_guide' && (
              <div className="space-y-4 animate-fade-in">
                <div className="flex items-center gap-2.5 text-primary-dark font-black text-lg border-b border-gray-100 pb-3">
                  <Gift className="w-5 h-5" />
                  <h4>Hướng dẫn chọn quà & Mua sắm</h4>
                </div>
                {giftGuideContent ? (
                  <div className="text-xs text-gray-700 leading-relaxed whitespace-pre-line font-medium bg-pink-50/40 p-5 rounded-2xl border border-pink-100">
                    {giftGuideContent}
                  </div>
                ) : (
                  <div className="text-xs text-gray-600 space-y-3 leading-relaxed">
                    <p className="font-bold text-gray-800">Bí quyết chọn văn phòng phẩm & quà tặng học tập tại Shop Sinh Viên:</p>
                    <ul className="list-disc pl-5 space-y-2">
                      <li><strong>Gói Combo tiết kiệm:</strong> Lựa chọn các bộ combo bút highlight, sổ còng, sticker theo set giúp bạn tiết kiệm đến 30% so với mua lẻ.</li>
                      <li><strong>Thiệp viết tay ý nghĩa:</strong> Shop hỗ trợ gửi kèm thiệp chúc mừng, viết lời chúc sinh nhật hoặc nhắn gửi động viên học tập miễn phí.</li>
                      <li><strong>Đóng gói quà xinh xắn:</strong> Bạn chỉ cần ghi chú vào đơn hàng hoặc nhắn tin qua kênh hỗ trợ để shop bọc quà tặng nơ xinh xắn!</li>
                    </ul>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'contact' && (
              <div className="space-y-5 animate-fade-in">
                <div className="flex items-center gap-2.5 text-primary-dark font-black text-lg border-b border-gray-100 pb-3">
                  <Phone className="w-5 h-5" />
                  <h4>Thông tin liên hệ & Hỗ trợ khách hàng</h4>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200 flex items-start gap-3">
                    <MapPin className="w-5 h-5 text-primary-dark shrink-0 mt-0.5" />
                    <div>
                      <span className="text-[11px] font-black text-gray-400 uppercase">Địa chỉ cửa hàng</span>
                      <p className="text-xs font-bold text-gray-800 mt-0.5">
                        {storeAddress}
                      </p>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200 flex items-start gap-3">
                    <Phone className="w-5 h-5 text-primary-dark shrink-0 mt-0.5" />
                    <div>
                      <span className="text-[11px] font-black text-gray-400 uppercase">Hotline / Zalo hỗ trợ</span>
                      <p className="text-xs font-bold text-gray-800 mt-0.5">
                        <a href={`tel:${storePhone.replace(/\s+/g, '')}`} className="hover:text-primary-dark hover:underline">
                          {storePhone}
                        </a>
                      </p>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200 flex items-start gap-3">
                    <Mail className="w-5 h-5 text-primary-dark shrink-0 mt-0.5" />
                    <div>
                      <span className="text-[11px] font-black text-gray-400 uppercase">Email chăm sóc khách hàng</span>
                      <p className="text-xs font-bold text-gray-800 mt-0.5">
                        <a href={`mailto:${storeEmail}`} className="hover:text-primary-dark hover:underline">
                          {storeEmail}
                        </a>
                      </p>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200 flex items-start gap-3">
                    <Clock className="w-5 h-5 text-primary-dark shrink-0 mt-0.5" />
                    <div>
                      <span className="text-[11px] font-black text-gray-400 uppercase">Thời gian làm việc</span>
                      <p className="text-xs font-bold text-gray-800 mt-0.5">
                        {storeHours}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="p-5 rounded-3xl bg-pink-50/70 border border-pink-200 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-pink-500 text-white flex items-center justify-center shrink-0">
                      <MessageCircle className="w-5 h-5" />
                    </div>
                    <div>
                      <h5 className="font-bold text-gray-900 text-xs">Cần phản hồi trực tiếp ngay?</h5>
                      <p className="text-[11px] text-gray-500">Liên hệ trực tiếp qua Messenger hoặc Fanpage của chúng mình nha!</p>
                    </div>
                  </div>
                  {settings.messengerUrl && (
                    <a
                      href={settings.messengerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2 bg-pink-600 hover:bg-pink-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs shrink-0"
                    >
                      Chat Messenger
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
