import React from 'react';
import type { CoinSettings } from '../utils/coinsAndGreetings';

interface CustomerTierViewProps {
  user: any;
  orders: any[];
  vouchers?: any[];
  onApplyVoucher?: (code: string) => void;
  coinSettings?: CoinSettings;
}

export const CustomerTierView: React.FC<CustomerTierViewProps> = ({ 
  user, 
  orders
}) => {
  // Calculate total spent from completed orders
  const completedOrders = orders.filter(
    o => o.userId === user?.uid && (o.status === 'Đã giao' || o.status === 'Đã giao hàng' || o.status === 'Đã giao đơn hàng')
  );

  const totalSpent = completedOrders.reduce((sum, o) => sum + (o.total || 0), 0);

  // Determine current tier
  let currentTier = 'Đồng';
  let nextTier = 'Bạc';
  let targetAmount = 500000;
  let currentTierColor = 'from-amber-600 via-amber-700 to-yellow-800';
  let tierIcon = '🥉';

  if (totalSpent >= 5000000) {
    currentTier = 'Kim Cương';
    nextTier = 'Tối Đa';
    targetAmount = 5000000;
    currentTierColor = 'from-cyan-600 via-sky-600 to-blue-700';
    tierIcon = '💎';
  } else if (totalSpent >= 2000000) {
    currentTier = 'Vàng';
    nextTier = 'Kim Cương';
    targetAmount = 5000000;
    currentTierColor = 'from-yellow-500 via-amber-500 to-orange-600';
    tierIcon = '🥇';
  } else if (totalSpent >= 500000) {
    currentTier = 'Bạc';
    nextTier = 'Vàng';
    targetAmount = 2000000;
    currentTierColor = 'from-slate-400 via-gray-500 to-zinc-600';
    tierIcon = '🥈';
  }

  // Progress percentage
  let progressPercent = 100;
  let remainingAmount = 0;
  if (currentTier === 'Đồng') {
    progressPercent = Math.min(100, Math.round((totalSpent / 500000) * 100));
    remainingAmount = Math.max(0, 500000 - totalSpent);
  } else if (currentTier === 'Bạc') {
    const range = 2000000 - 500000;
    progressPercent = Math.min(100, Math.round(((totalSpent - 500000) / range) * 100));
    remainingAmount = Math.max(0, 2000000 - totalSpent);
  } else if (currentTier === 'Vàng') {
    const range = 5000000 - 2000000;
    progressPercent = Math.min(100, Math.round(((totalSpent - 2000000) / range) * 100));
    remainingAmount = Math.max(0, 5000000 - totalSpent);
  }

  // Membership progress calculation finished
  return (
    <div className="space-y-6 animate-fade-in">
      {/* Luxury Membership Card */}
      <div className={`p-6 sm:p-7 rounded-3xl bg-gradient-to-r ${currentTierColor} text-white shadow-xl relative overflow-hidden`}>
        <div className="absolute top-0 right-0 -mt-6 -mr-6 w-36 h-36 bg-white/10 rounded-full blur-xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 -mb-6 -ml-6 w-32 h-32 bg-black/10 rounded-full blur-xl pointer-events-none" />

        <div className="relative z-10 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-3xl">{tierIcon}</span>
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-white/70 block">
                  Thẻ Khách Hàng Thân Thiết
                </span>
                <h3 className="text-xl font-black tracking-tight text-white">
                  Hạng {currentTier}
                </h3>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-black bg-white/20 backdrop-blur-xs border border-white/30 text-white">
              VIP MEMBER
            </span>
          </div>

          <div className="pt-2">
            <div className="flex justify-between text-xs font-bold text-white/80 mb-1.5">
              <span>Chi tiêu tích lũy:</span>
              <span className="text-white font-black text-sm">{totalSpent.toLocaleString('vi-VN')}đ</span>
            </div>

            {/* Progress Bar */}
            <div className="w-full h-2.5 bg-black/20 rounded-full overflow-hidden p-0.5 border border-white/20">
              <div 
                className="h-full bg-white rounded-full transition-all duration-500 shadow-sm"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            <div className="flex justify-between items-center text-[11px] font-bold text-white/80 mt-2">
              {nextTier !== 'Tối Đa' ? (
                <span>Còn {(remainingAmount).toLocaleString('vi-VN')}đ để nâng lên hạng <strong>{nextTier}</strong></span>
              ) : (
                <span>Bạn đã đạt cấp độ hạng thành viên cao quý nhất! 🌟</span>
              )}
              <span>{progressPercent}%</span>
            </div>
          </div>
        </div>
      </div>

      {/* Tier Levels Comparison Table */}
      <div className="bg-white rounded-3xl border border-gray-200 p-5 space-y-3">
        <h5 className="font-black text-xs text-gray-900 uppercase tracking-wider">
          Bảng tiêu chuẩn các hạng thành viên
        </h5>
        <div className="space-y-2 text-xs">
          {[
            { name: '🥉 Hạng Đồng', threshold: 'Chi tiêu < 500K đ', perk: 'Tích xu cơ bản, ưu đãi chào bạn mới' },
            { name: '🥈 Hạng Bạc', threshold: 'Chi tiêu từ 500K - 2Tr đ', perk: 'Giảm 2% đơn hàng, voucher sinh nhật 50K' },
            { name: '🥇 Hạng Vàng', threshold: 'Chi tiêu từ 2Tr - 5Tr đ', perk: 'Giảm 5% đơn hàng, freeship từ 150K, voucher 100K' },
            { name: '💎 Hạng Kim Cương', threshold: 'Chi tiêu trên 5Tr đ', perk: 'Giảm 8% đơn hàng, freeship toàn bộ, CSKH VIP ưu tiên' }
          ].map(lvl => (
            <div 
              key={lvl.name} 
              className={`p-3 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-1 border ${
                lvl.name.includes(currentTier) ? 'bg-primary-light/10 border-primary-dark/30 font-bold' : 'bg-gray-50/50 border-gray-100 text-gray-600'
              }`}
            >
              <span className="font-black text-gray-900">{lvl.name}</span>
              <span className="text-[11px] text-gray-500">{lvl.threshold}</span>
              <span className="text-[11px] text-primary-dark font-medium">{lvl.perk}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
