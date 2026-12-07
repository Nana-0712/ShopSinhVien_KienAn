import React, { useState } from 'react';
import { Award, Cake, Check, Copy, Gift, Heart, Mail, MailOpen, PartyPopper, Tag, Truck, X } from 'lucide-react';
import { PendingGreetingLetter } from '../../utils/coinsAndGreetings';
import { getVoucherCategory } from '../../utils/vouchers';

interface CustomerFlyingLetterModalProps {
  letter: PendingGreetingLetter;
  onCloseAndMarkSeen: (greetingKey: string) => void;
  onLetterOpened?: (letter: PendingGreetingLetter) => void;
  onCopyVoucher?: (code: string) => void;
}

export const CustomerFlyingLetterModal: React.FC<CustomerFlyingLetterModalProps> = ({
  letter,
  onCloseAndMarkSeen,
  onLetterOpened,
  onCopyVoucher,
}) => {
  const [stage, setStage] = useState<'flying' | 'opened' | 'closing'>('flying');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const handleOpenLetter = () => {
    if (stage !== 'flying') return;
    setStage('opened');
    onLetterOpened?.(letter);
  };

  const handleCloseLetter = () => {
    if (stage === 'closing') return;
    setStage('closing');
    window.setTimeout(() => {
      onCloseAndMarkSeen(letter.greetingKey);
    }, 260);
  };

  const handleCopy = (code: string) => {
    navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    onCopyVoucher?.(code);
    window.setTimeout(() => setCopiedCode(null), 2000);
  };

  const theme =
    letter.cardType === 'birthday'
      ? {
          accentBg: 'bg-rose-600',
          accentHover: 'hover:bg-rose-700',
          softBg: 'bg-rose-50',
          border: 'border-rose-200',
          sealText: 'text-rose-700',
          Icon: Cake,
        }
      : letter.cardType === 'vip_upgrade'
      ? {
          accentBg: 'bg-amber-600',
          accentHover: 'hover:bg-amber-700',
          softBg: 'bg-amber-50',
          border: 'border-amber-200',
          sealText: 'text-amber-700',
          Icon: Award,
        }
      : letter.cardType === 'holiday'
      ? {
          accentBg: 'bg-indigo-600',
          accentHover: 'hover:bg-indigo-700',
          softBg: 'bg-indigo-50',
          border: 'border-indigo-200',
          sealText: 'text-indigo-700',
          Icon: PartyPopper,
        }
      : {
          accentBg: 'bg-purple-600',
          accentHover: 'hover:bg-purple-700',
          softBg: 'bg-purple-50',
          border: 'border-purple-200',
          sealText: 'text-purple-700',
          Icon: Heart,
        };

  const OccasionIcon = theme.Icon;

  return (
    <div
      className={`fixed inset-0 z-[135] flex items-center justify-center p-4 transition-opacity duration-300 motion-reduce:transition-none ${
        stage === 'closing' ? 'opacity-0' : 'opacity-100'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label={stage === 'flying' ? 'Bạn vừa nhận được 1 lá thư từ Shop Sinh Viên' : letter.title}
    >
      <style>{`
        @keyframes letterFlyIn {
          0% {
            opacity: 0;
            transform: translate3d(-120px, -160px, 0) scale(0.55) rotate(-14deg);
          }
          62% {
            opacity: 1;
            transform: translate3d(10px, 12px, 0) scale(1.04) rotate(2deg);
          }
          100% {
            opacity: 1;
            transform: translate3d(0, 0, 0) scale(1) rotate(0deg);
          }
        }
        @keyframes envelopeFloat {
          0%, 100% {
            transform: translate3d(0, 0, 0);
          }
          50% {
            transform: translate3d(0, -6px, 0);
          }
        }
        @keyframes letterUnfold {
          0% {
            opacity: 0;
            transform: translate3d(0, 20px, 0) scale(0.94);
          }
          100% {
            opacity: 1;
            transform: translate3d(0, 0, 0) scale(1);
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .anim-letter-fly, .anim-envelope-float, .anim-letter-unfold {
            animation: none !important;
          }
        }
      `}</style>

      {/* Backdrop */}
      <div
        onClick={stage === 'opened' ? handleCloseLetter : undefined}
        className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs"
      />

      {stage === 'flying' ? (
        /* STAGE 1: ENVELOPE FLYING IN (bí ẩn nội dung cho tới khi mở thư) */
        <div
          className="anim-letter-fly relative w-full max-w-md z-10"
          style={{ animation: 'letterFlyIn 0.72s cubic-bezier(0.22, 1, 0.36, 1) forwards' }}
        >
          <div
            className="anim-envelope-float bg-[#fffdf9] rounded-3xl border border-amber-200/90 shadow-2xl overflow-hidden"
            style={{ animation: 'envelopeFloat 3.2s ease-in-out 0.75s infinite' }}
          >
            {/* Envelope Flap Visual */}
            <div className="relative px-6 pt-8 pb-6 bg-gradient-to-b from-amber-50 to-orange-50/60 border-b border-amber-200/80 text-center">
              <button
                type="button"
                onClick={handleCloseLetter}
                aria-label="Đóng thông báo thư"
                className="absolute top-3.5 right-3.5 p-1.5 rounded-full bg-white/90 text-slate-500 hover:text-slate-800 border border-slate-200 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="mx-auto w-16 h-16 rounded-2xl bg-white shadow-md border border-amber-100 flex items-center justify-center mb-3">
                <Mail className="w-8 h-8 text-amber-600" />
              </div>

              <h3 className="text-lg font-black text-slate-900 mt-1 leading-snug">
                Bạn vừa nhận được 1 lá thư từ Shop Sinh Viên
              </h3>
            </div>

            {/* Envelope Body CTA */}
            <div className="p-6 text-center space-y-4">
              <p className="text-xs text-slate-600 font-medium leading-relaxed">
                Thân gửi <strong className="text-slate-900">{letter.recipientName}</strong>, shop vừa gửi đến bạn một lá thư đặc biệt. Hãy mở thư để xem bất ngờ bên trong nhé!
              </p>

              <button
                type="button"
                onClick={handleOpenLetter}
                className="w-full py-3.5 px-5 rounded-2xl bg-slate-900 hover:bg-black text-white font-black text-sm shadow-lg transition-transform active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer"
              >
                <MailOpen className="w-4 h-4" />
                <span>Mở thư ngay</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* STAGE 2: OPENED LETTER WITH MESSAGE & VOUCHERS */
        <div
          className={`anim-letter-unfold relative w-full max-w-lg bg-[#fffdf9] rounded-3xl border border-amber-200/90 shadow-2xl overflow-hidden z-10 transition-transform duration-200 ${
            stage === 'closing' ? 'scale-90' : 'scale-100'
          }`}
          style={{ animation: 'letterUnfold 0.35s cubic-bezier(0.22, 1, 0.36, 1) forwards' }}
        >
          {/* Letter Header */}
          <div className={`px-6 py-5 ${theme.softBg} border-b ${theme.border} flex items-center justify-between gap-3`}>
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-white border border-slate-200/80 shadow-xs flex items-center justify-center shrink-0">
                <OccasionIcon className={`w-5 h-5 ${theme.sealText}`} />
              </div>
              <div className="min-w-0">
                <h3 className="text-base sm:text-lg font-black text-slate-900 leading-snug">
                  {letter.title}
                </h3>
              </div>
            </div>
            <button
              type="button"
              onClick={handleCloseLetter}
              aria-label="Đóng thư"
              className="p-1.5 rounded-full bg-white text-slate-500 hover:text-slate-900 border border-slate-200 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Letter Content */}
          <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto custom-scrollbar">
            <div className="p-4 sm:p-5 rounded-2xl bg-white border border-amber-100 shadow-2xs space-y-2.5">
              <p className="text-xs font-extrabold text-slate-800">
                Thân gửi {letter.recipientName},
              </p>
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line font-medium">
                {letter.message}
              </p>
              <p className="text-xs font-bold text-slate-500 pt-1 text-right">
                Trân trọng, Shop Sinh Viên
              </p>
            </div>

            {/* Attached Vouchers (chỉ hiển thị khi có mã ưu đãi đính kèm) */}
            {letter.vouchers.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <Gift className={`w-4 h-4 ${theme.sealText}`} />
                  <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                    Mã ưu đãi bạn được hưởng ({letter.vouchers.length})
                  </h4>
                </div>

                <div className="space-y-2.5">
                  {letter.vouchers.map((v) => {
                    const isShip = getVoucherCategory(v) === 'shipping';
                    const isPercent = v.discountType === 'percent';
                    const discountDesc = isShip
                      ? (isPercent
                          ? `Giảm ${v.discountPercent}% phí ship${v.maxDiscountLimit && v.maxDiscount ? ` (tối đa ${Number(v.maxDiscount).toLocaleString('vi-VN')}đ)` : ''}`
                          : `Hỗ trợ phí ship tối đa ${Number(v.discount || 0).toLocaleString('vi-VN')}đ`)
                      : (isPercent
                          ? `Giảm ${v.discountPercent}% đơn hàng${v.maxDiscountLimit && v.maxDiscount ? ` (tối đa ${Number(v.maxDiscount).toLocaleString('vi-VN')}đ)` : ''}`
                          : `Giảm trực tiếp ${Number(v.discount || 0).toLocaleString('vi-VN')}đ`);

                    return (
                      <div
                        key={v.id || v.code}
                        className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-2xs flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`inline-flex items-center gap-1 font-mono font-black text-xs px-2.5 py-1 rounded-lg ${isShip ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'}`}>
                              {isShip ? <Truck className="w-3.5 h-3.5" /> : <Tag className="w-3.5 h-3.5" />}
                              {v.code}
                            </span>
                            <span className="text-xs font-extrabold text-slate-900">
                              {discountDesc}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 font-medium">
                            {v.name ? `${v.name} · ` : ''}
                            Đơn tối thiểu {Number(v.minOrder || 0).toLocaleString('vi-VN')}đ
                            {!v.noExpiry && v.expiryDate ? ` · HSD: ${v.expiryDate}` : ' · Vô thời hạn'}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleCopy(v.code)}
                          className={`px-3 py-2 rounded-xl text-xs font-extrabold shrink-0 transition-colors cursor-pointer flex items-center gap-1.5 ${
                            copiedCode === v.code
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-900 hover:bg-slate-800 text-white'
                          }`}
                        >
                          {copiedCode === v.code ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Đã chép</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Sao chép</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Letter Footer */}
          <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end">
            <button
              type="button"
              onClick={handleCloseLetter}
              className={`w-full sm:w-auto px-6 py-2.5 rounded-xl ${theme.accentBg} ${theme.accentHover} text-white font-black text-xs shadow-sm transition-colors cursor-pointer`}
            >
              Đóng thư
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
