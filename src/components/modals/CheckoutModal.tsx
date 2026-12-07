import { useState, type Dispatch, type FormEvent, type SetStateAction } from "react";
import {
  ShoppingBag, X, Sparkles, Copy, Truck, MapPin, ChevronRight,
  Plus, Gift, Tag
} from "lucide-react";
import { motion } from "../../lib/motion";
import { ShippingConfig } from "../../types/shipping";
import { cleanImageUrl } from "../../utils/helpers";
import {
  buildFallbackQrUrl,
  buildOrderPaymentQrUrl,
  getPaymentMethodLabel,
  resolveBankConfig
} from "../../utils/payment";
import { BankTransferPaymentView } from "./BankTransferPaymentView";
import { evaluateShippingDistance } from "../../utils/shippingDistance";
import { evaluateVoucher, getVoucherCategory, selectOptimalVouchers } from "../../utils/vouchers";
import {
  CoinSettings,
  DEFAULT_COIN_SETTINGS,
  calculateCoinRedemption,
  calculateEarnedCoins
} from "../../utils/coinsAndGreetings";

interface CheckoutModalProps {
  onClose: () => void;
  onContinueShopping: () => void;
  orderStatus: 'idle' | 'submitting' | 'success';
  lastPlacedOrderCode: string;
  user: any;
  onTrackOrder: (code: string) => void;
  showAlert: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  showQR: boolean;
  setShowQR: Dispatch<SetStateAction<boolean>>;
  customerInfo: any;
  setCustomerInfo: Dispatch<SetStateAction<any>>;
  cartTotal: number;
  vouchers: any[];
  getEffectiveShippingFee: (shippingMethod: string, total: number, cartItems?: any[], addressOverride?: any) => number;
  settings: any;
  executeCompleteCheckout: (isGuest: boolean) => void;
  handleInitiateCheckout: (e: FormEvent) => void;
  itemsToCheckout: any[];
  handleUpdateCheckoutOption: (item: any, optionName: string, newValue: string) => void;
  handleUpdateCheckoutQuantity: (item: any, delta: number) => void;
  handleSetCheckoutQuantity: (item: any, val: number) => void;
  showAddressPicker: boolean;
  setShowAddressPicker: Dispatch<SetStateAction<boolean>>;
  onOpenAddNewAddress: () => void;
  loadingLocations: { p: boolean; d: boolean; w: boolean };
  provinces: any[];
  districts: any[];
  wards: any[];
  shippingConfig: ShippingConfig;
  checkoutBlacklistStatus: { isBlacklisted: boolean; action?: string; reasons: string[] };
  onOpenVoucherModal: (tab?: 'all' | 'product' | 'shipping') => void;
  activeBankPaymentOrder?: any | null;
  onBackToOrderFromPayment?: (order: any) => void;
  onCheckPaymentStatus?: (order: any) => Promise<void>;
  isCheckingPaymentStatus?: boolean;
  coinSettings?: CoinSettings;
  userVoucherUsageMap?: Record<string, number>;
}

export function CheckoutModal({
  onClose,
  onContinueShopping,
  orderStatus,
  lastPlacedOrderCode,
  user,
  onTrackOrder,
  showAlert,
  showQR,
  setShowQR,
  customerInfo,
  setCustomerInfo,
  cartTotal,
  vouchers,
  getEffectiveShippingFee,
  settings,
  executeCompleteCheckout,
  handleInitiateCheckout,
  itemsToCheckout,
  handleUpdateCheckoutOption,
  handleUpdateCheckoutQuantity,
  handleSetCheckoutQuantity,
  showAddressPicker,
  setShowAddressPicker,
  onOpenAddNewAddress,
  loadingLocations,
  provinces,
  districts,
  wards,
  shippingConfig,
  checkoutBlacklistStatus,
  onOpenVoucherModal,
  activeBankPaymentOrder = null,
  onBackToOrderFromPayment,
  onCheckPaymentStatus,
  isCheckingPaymentStatus = false,
  coinSettings = DEFAULT_COIN_SETTINGS,
  userVoucherUsageMap
}: CheckoutModalProps) {
  const [qrImgFailed, setQrImgFailed] = useState(false);
  const configuredBank = resolveBankConfig(settings);
  const sortedUserAddrs = user?.addresses?.length
    ? [...user.addresses].sort((a: any, b: any) => (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0))
    : [];
  const selectedAddrFallback = sortedUserAddrs.length > 0
    ? (sortedUserAddrs.find((a: any) =>
        (a.address === customerInfo.address && a.phone === customerInfo.phone) ||
        (a.province === customerInfo.province && a.district === customerInfo.district && a.address === customerInfo.address)
      ) || sortedUserAddrs.find((a: any) => a.isDefault) || sortedUserAddrs[0])
    : null;
  const effProvince = String(customerInfo.province || selectedAddrFallback?.province || '').trim();
  const effDistrict = String(customerInfo.district || selectedAddrFallback?.district || '').trim();
  const effWard = String(customerInfo.ward || selectedAddrFallback?.ward || '').trim();
  const hasCompleteRegion = Boolean(effProvince && effDistrict && effWard);

  const distanceEval = evaluateShippingDistance(shippingConfig, customerInfo);
  const effShipping = hasCompleteRegion
    ? getEffectiveShippingFee(customerInfo.shippingMethod, cartTotal, itemsToCheckout, customerInfo)
    : 0;
  const voucherEvalCtx = {
    orderTotal: cartTotal,
    shippingFee: effShipping,
    items: itemsToCheckout,
    paymentMethod: customerInfo.paymentMethod,
    userUsageMap: userVoucherUsageMap,
  };
  const optimalVouchers = selectOptimalVouchers(vouchers, voucherEvalCtx);
  const activeProductVoucher = user && customerInfo.voucher
    ? vouchers.find(v => v.code === customerInfo.voucher && getVoucherCategory(v) === 'product') || null
    : null;
  const activeShippingVoucher = user && customerInfo.shippingVoucher
    ? vouchers.find(v => v.code === customerInfo.shippingVoucher && getVoucherCategory(v) === 'shipping') || null
    : null;
  const productDiscount = activeProductVoucher ? evaluateVoucher(activeProductVoucher, voucherEvalCtx).discountAmount : 0;
  const shippingDiscount = activeShippingVoucher ? evaluateVoucher(activeShippingVoucher, voucherEvalCtx).discountAmount : 0;
  const totalDiscount = productDiscount + shippingDiscount;
  const payableBeforeCoins = Math.max(0, cartTotal - productDiscount + effShipping - shippingDiscount);
  const coinEval = calculateCoinRedemption(user?.coins || 0, payableBeforeCoins, coinSettings);
  const previewCoinsDeduction = (user && customerInfo.useCoins && coinEval.usable) ? coinEval.maxRedeemableCoins : 0;
  const finalPayableForCoins = Math.max(0, payableBeforeCoins - previewCoinsDeduction);
  const estimatedEarnedCoins = calculateEarnedCoins(finalPayableForCoins, coinSettings);
  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="relative bg-white w-full max-w-5xl xl:max-w-6xl rounded-[2.5rem] shadow-2xl flex flex-col max-h-[92vh] overflow-hidden"
      >
        <div className="p-6 sm:p-8 pb-4 flex justify-between items-center border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-primary-light/30 flex items-center justify-center text-primary-dark shadow-sm">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">Thông tin đặt hàng 🐾</h3>
              <p className="text-xs text-gray-400 font-bold hidden sm:block">Vui lòng kiểm tra lại sản phẩm và địa chỉ nhận hàng của bạn</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2.5 bg-gray-100 hover:bg-red-50 hover:text-red-500 rounded-full text-gray-500 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-grow overflow-y-auto p-6 sm:p-8 md:p-10 custom-scrollbar">
          {activeBankPaymentOrder ? (
            <BankTransferPaymentView
              order={activeBankPaymentOrder}
              settings={settings}
              onBackToOrder={() => onBackToOrderFromPayment?.(activeBankPaymentOrder)}
              onCheckPaymentStatus={async (ord) => {
                if (onCheckPaymentStatus) await onCheckPaymentStatus(ord);
              }}
              isCheckingStatus={isCheckingPaymentStatus}
              isCheckoutMode={true}
              showAlert={showAlert}
            />
          ) : orderStatus === 'success' ? (
            <div className="text-center py-8">
              <div className="w-20 h-20 bg-green-100 text-green-500 rounded-full flex items-center justify-center mx-auto mb-6 shadow-md">
                <Sparkles className="w-10 h-10" />
              </div>
              <h3 className="text-3xl font-black text-gray-900 mb-2">Đặt hàng thành công! ✨</h3>
              <p className="text-gray-500 font-medium mb-6">Cảm ơn bạn đã ủng hộ Shop Sinh Viên. Shop sẽ sớm đóng gói và gửi hàng cho bạn nhé! 🐾</p>

              {lastPlacedOrderCode && (
                <div className="bg-primary-light/10 border-2 border-dashed border-primary-light p-6 rounded-3xl max-w-md mx-auto mb-8 text-center">
                  <span className="text-[10px] font-black uppercase tracking-widest text-primary-dark">Mã đơn hàng của bạn</span>
                  <div className="flex items-center justify-center gap-3 mt-1">
                    <span className="text-2xl font-black text-gray-900 tracking-wider font-mono">{lastPlacedOrderCode}</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(lastPlacedOrderCode);
                      }}
                      className="p-2 bg-white rounded-xl shadow-sm text-gray-600 hover:text-primary-dark transition-all"
                      title="Sao chép mã đơn"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                  </div>
                  {!user && (
                    <p className="text-xs text-gray-500 mt-2 font-medium">
                      💡 Bạn đã đặt hàng với tư cách <strong>Khách vãng lai</strong>. Hãy lưu lại mã đơn hoặc số điện thoại để tra cứu trạng thái đơn hàng nhé!
                    </p>
                  )}
                </div>
              )}

              <div className="flex flex-wrap justify-center gap-4">
                {lastPlacedOrderCode && (
                  <button
                    onClick={() => onTrackOrder(lastPlacedOrderCode)}
                    className="px-6 py-3.5 bg-primary-dark text-white rounded-2xl font-black text-sm hover:bg-black transition-all flex items-center gap-2 shadow-lg"
                  >
                    <Truck className="w-4 h-4" /> Tra cứu đơn hàng ngay
                  </button>
                )}
                <button
                  onClick={onContinueShopping}
                  className="px-8 py-3.5 bg-gray-100 text-gray-700 hover:bg-gray-200 rounded-2xl font-black text-sm transition-all"
                >
                  Tiếp tục mua sắm
                </button>
              </div>
            </div>
          ) : showQR ? (() => {
            const coinsDeduction = (user && customerInfo.useCoins && coinEval.usable) ? coinEval.maxRedeemableCoins : 0;
            const finalAmount = Math.max(0, payableBeforeCoins - coinsDeduction);
            const transferNote = customerInfo.phone ? `THANH TOAN ${customerInfo.phone}` : 'THANH TOAN DON HANG';
            const customerMethodLabel = getPaymentMethodLabel(customerInfo.paymentMethod);
            const primaryQrUrl = buildOrderPaymentQrUrl({
              config: configuredBank,
              amount: finalAmount,
              orderCode: transferNote,
              transferContent: transferNote
            });
            const fallbackQrUrl = configuredBank.qrCode
              ? cleanImageUrl(configuredBank.qrCode)
              : buildFallbackQrUrl({
                  bankName: configuredBank.bankName,
                  bankAccountNumber: configuredBank.bankAccountNumber,
                  bankAccountHolder: configuredBank.bankAccountHolder,
                  amount: finalAmount,
                  transferContent: transferNote
                });

            return (
            <div className="text-center space-y-6 max-w-xl mx-auto py-2">
              <div className="bg-primary-light/10 p-6 sm:p-8 rounded-[2.5rem] border-2 border-primary-light/30 shadow-sm">
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white shadow-sm text-xs font-black text-primary-dark mb-4 uppercase tracking-wider">
                  {customerInfo.paymentMethod === 'vnpay' ? '💳 Thanh toán bằng Cổng VNPay' :
                   customerInfo.paymentMethod === 'momo' ? '📱 Thanh toán bằng Ví MoMo' :
                   customerInfo.paymentMethod === 'zalopay' ? '📲 Thanh toán bằng Ví ZaloPay' :
                   '🏦 Chuyển khoản Ngân hàng (VietQR)'}
                </div>
                <h4 className="text-xl sm:text-2xl font-black text-gray-900 mb-2">
                  Quét mã QR bằng {customerMethodLabel}
                </h4>
                <p className="text-xs text-gray-600 font-medium mb-5">
                  {customerInfo.paymentMethod === 'zalopay'
                    ? 'Mở ứng dụng Ví ZaloPay (hoặc Zalo) trên điện thoại của bạn để quét mã VietQR và chuyển khoản đến tài khoản nhận tiền của shop bên dưới.'
                    : customerInfo.paymentMethod === 'momo'
                    ? 'Mở ứng dụng Ví MoMo trên điện thoại của bạn để quét mã VietQR và chuyển khoản đến tài khoản nhận tiền của shop bên dưới.'
                    : customerInfo.paymentMethod === 'vnpay'
                    ? 'Mở ứng dụng Ngân hàng hoặc Ví VNPAY hỗ trợ VNPAY-QR của bạn để quét mã thanh toán đến tài khoản nhận tiền của shop bên dưới.'
                    : 'Mở ứng dụng Ngân hàng bất kỳ của bạn để quét mã VietQR bên dưới.'}
                </p>
                <div className="bg-white p-5 rounded-3xl shadow-xl inline-block mb-6 border border-gray-100">
                  <img
                    src={qrImgFailed ? fallbackQrUrl : primaryQrUrl}
                    alt="QR Code thanh toán"
                    className="w-56 h-56 mx-auto object-contain"
                    onError={() => {
                      if (!qrImgFailed) setQrImgFailed(true);
                    }}
                  />
                  <p className="text-[11px] font-bold text-gray-400 mt-2">
                    Mở {customerMethodLabel} trên điện thoại để quét mã VietQR
                  </p>
                </div>

                <div className="space-y-2 text-left bg-white p-5 sm:p-6 rounded-2xl border border-primary-light/20 text-xs sm:text-sm">
                  <p className="font-bold text-gray-700 flex justify-between gap-2">
                    <span>Phương thức bạn thanh toán:</span>
                    <span className="text-primary-dark font-black text-right">{customerMethodLabel}</span>
                  </p>
                  <div className="pt-2 border-t border-gray-100 space-y-2">
                    <p className="text-[11px] font-black text-gray-400 uppercase tracking-wider">Tài khoản nhận tiền của Shop</p>
                    <p className="font-bold text-gray-700 flex justify-between gap-2">
                      <span>Ngân hàng:</span>
                      <span className="text-primary-dark font-black text-right">{configuredBank.bankName || "Chưa cấu hình"}</span>
                    </p>
                    <p className="font-bold text-gray-700 flex justify-between gap-2">
                      <span>Số tài khoản:</span>
                      <span className="text-primary-dark font-mono font-black">{configuredBank.bankAccountNumber || "—"}</span>
                    </p>
                    <p className="font-bold text-gray-700 flex justify-between gap-2">
                      <span>Chủ tài khoản:</span>
                      <span className="text-primary-dark font-black uppercase text-right">{configuredBank.bankAccountHolder || "—"}</span>
                    </p>
                  </div>
                  <p className="font-bold text-gray-700 flex justify-between pt-2 border-t border-gray-100">
                    <span>Số tiền thanh toán:</span>
                    <span className="text-red-500 font-black text-base">
                      {finalAmount.toLocaleString('vi-VN')}đ
                    </span>
                  </p>
                  <p className="font-bold text-gray-700 flex justify-between gap-2">
                    <span>Nội dung chuyển khoản:</span>
                    <span className="text-primary-dark font-black font-mono text-right">{transferNote}</span>
                  </p>
                </div>
              </div>
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-xs font-medium text-left">
                ⚠️ Lưu ý: Nếu bạn chưa chuyển khoản thành công, giao dịch chưa được tính là đã thanh toán và chưa thể tạo thành đơn hàng chính thức.
              </div>
              <div className="flex gap-4">
                <button
                  type="button"
                  onClick={() => {
                    setQrImgFailed(false);
                    setShowQR(false);
                  }}
                  className="flex-1 p-4 rounded-2xl bg-gray-100 text-gray-600 font-black hover:bg-gray-200 transition-all text-sm cursor-pointer"
                >
                  Quay lại
                </button>
                <button
                  type="button"
                  onClick={() => executeCompleteCheckout(!user)}
                  disabled={orderStatus === 'submitting'}
                  className="flex-1 btn-primary py-4 text-sm font-black shadow-xl cursor-pointer"
                >
                  {orderStatus === 'submitting' ? (
                    <div className="w-5 h-5 border-3 border-white border-t-transparent rounded-full animate-spin mx-auto" />
                  ) : (
                    'Tôi đã chuyển khoản • Kiểm tra trạng thái ✨'
                  )}
                </button>
              </div>
            </div>
            );
          })() : (
            <form onSubmit={handleInitiateCheckout} className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <div className="lg:col-span-7 space-y-6">
                  <div className="p-5 sm:p-6 bg-gray-50/80 rounded-3xl border border-gray-100">
                    <div className="flex items-center justify-between mb-4">
                      <h4 className="text-xs font-black text-gray-700 uppercase tracking-wider flex items-center gap-2">
                        <ShoppingBag className="w-4 h-4 text-primary-dark" /> Chi tiết đơn hàng ({itemsToCheckout.length} sản phẩm)
                      </h4>
                    </div>
                    <div className="space-y-3 max-h-64 overflow-y-auto custom-scrollbar pr-1">
                      {itemsToCheckout.filter(item => item && item.product).map((item, idx) => (
                        <div key={idx} className="bg-white p-3.5 sm:p-4 rounded-2xl border border-gray-100 shadow-sm">
                          <div className="flex items-start gap-3.5">
                            <img
                              src={cleanImageUrl(item.product?.image || '')}
                              className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover shrink-0 border border-gray-100 shadow-2xs"
                              referrerPolicy="no-referrer"
                              onError={(e) => {
                                (e.target as HTMLImageElement).src = "https://picsum.photos/seed/placeholder-prod/200/200";
                              }}
                            />
                            <div className="flex-grow min-w-0 space-y-2">
                              <div>
                                <h5 className="product-name-elegant font-bold text-gray-900 text-sm sm:text-base leading-snug break-words whitespace-normal">
                                  {item.product?.name || 'Sản phẩm'}
                                </h5>
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5">
                                {item.product.options && item.product.options.length > 0 ? (
                                  item.product.options.map((opt: any) => (
                                    <div key={opt.name} className="inline-flex items-center gap-1.5 bg-pink-50/90 border border-pink-200/90 px-2.5 py-1 rounded-xl">
                                      <span className="text-xs font-bold text-gray-600">Phân loại ({opt.name}):</span>
                                      <select
                                        value={item.selectedOptions?.[opt.name] || opt.values?.[0] || ""}
                                        onChange={(e) => handleUpdateCheckoutOption(item, opt.name, e.target.value)}
                                        className="text-xs font-black text-primary-dark bg-transparent outline-none cursor-pointer pr-1 focus:ring-0"
                                        title={`Thay đổi phân loại ${opt.name}`}
                                      >
                                        {opt.values?.map((val: string) => (
                                          <option key={val} value={val} className="text-gray-800 font-bold bg-white">
                                            {val}
                                          </option>
                                        ))}
                                      </select>
                                    </div>
                                  ))
                                ) : item.product.purchaseMode === 'combo' && item.product.combos?.length ? (
                                  <div className="inline-flex items-center gap-1.5 bg-pink-50/90 border border-pink-200/90 px-2.5 py-1 rounded-xl">
                                    <span className="text-xs font-bold text-gray-600">Phân loại (Gói Combo):</span>
                                    <select
                                      value={item.selectedOptions?.['Combo'] || item.product.combos[0]?.toString() || ""}
                                      onChange={(e) => handleUpdateCheckoutOption(item, 'Combo', e.target.value)}
                                      className="text-xs font-black text-primary-dark bg-transparent outline-none cursor-pointer focus:ring-0"
                                      title="Thay đổi gói Combo"
                                    >
                                      {Array.from(new Set<number>(item.product.combos)).sort((a, b) => a - b).map(c => (
                                        <option key={c} value={c.toString()} className="text-gray-800 font-bold bg-white">
                                          Combo {c}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                ) : item.selectedOptions && Object.keys(item.selectedOptions).length > 0 ? (
                                  <div className="inline-flex items-center gap-1.5 bg-pink-50/90 border border-pink-200/90 px-2.5 py-1 rounded-xl text-xs">
                                    <span className="font-bold text-gray-600">Phân loại:</span>
                                    <span className="font-black text-primary-dark">
                                      {Object.entries(item.selectedOptions).map(([k, v]) => `${k ? k + ': ' : ''}${v}`).join(', ')}
                                    </span>
                                  </div>
                                ) : (
                                  <div className="inline-flex items-center gap-1.5 bg-gray-50 border border-gray-200 px-2 py-0.5 rounded-lg text-xs">
                                    <span className="font-bold text-gray-400">Phân loại:</span>
                                    <span className="font-semibold text-gray-600">Tiêu chuẩn</span>
                                  </div>
                                )}
                              </div>

                              <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100">
                                <div className="flex items-baseline gap-1.5">
                                  <span className="text-xs font-bold text-gray-400">Giá:</span>
                                  <span className="text-sm sm:text-base font-black text-primary-dark">
                                    {((Number(item.product?.price) || 0) * (Number(item.quantity) || 1)).toLocaleString('vi-VN')}đ
                                  </span>
                                  {item.quantity > 1 && (
                                    <span className="text-[11px] text-gray-400 font-medium">
                                      ({(Number(item.product?.price) || 0).toLocaleString('vi-VN')}đ/sp)
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs font-bold text-gray-500">Số lượng:</span>
                                  <div className="flex items-center border border-gray-200 rounded-xl overflow-hidden bg-gray-50 shadow-2xs">
                                    <button
                                      type="button"
                                      onClick={() => handleUpdateCheckoutQuantity(item, -1)}
                                      disabled={item.quantity <= 1}
                                      className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center text-gray-600 hover:bg-gray-200 disabled:opacity-30 disabled:cursor-not-allowed font-black text-sm transition-colors cursor-pointer"
                                      title="Giảm số lượng"
                                    >
                                      -
                                    </button>
                                    <input
                                      type="number"
                                      min={1}
                                      max={999}
                                      value={item.quantity}
                                      onChange={(e) => {
                                        const val = parseInt(e.target.value, 10);
                                        if (!isNaN(val)) {
                                          handleSetCheckoutQuantity(item, val);
                                        }
                                      }}
                                      className="w-12 sm:w-14 text-center text-xs sm:text-sm font-black text-gray-800 bg-white border-x border-gray-200 py-1 focus:outline-none focus:ring-1 focus:ring-primary-dark"
                                      title="Nhập số lượng thủ công"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => handleUpdateCheckoutQuantity(item, 1)}
                                      className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center text-gray-600 hover:bg-gray-200 font-black text-sm transition-colors cursor-pointer"
                                      title="Tăng số lượng"
                                    >
                                      +
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {user?.addresses && user.addresses.length > 0 ? (
                    <div className="bg-white p-5 rounded-3xl border-2 border-primary-light/40 shadow-sm space-y-3">
                      {(() => {
                        const sortedAddrs = [...user.addresses].sort((a: any, b: any) => (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0));
                        const selectedAddress = sortedAddrs.find((a: any) =>
                          (a.address === customerInfo.address && a.phone === customerInfo.phone) ||
                          (a.province === customerInfo.province && a.district === customerInfo.district && a.address === customerInfo.address)
                        ) || sortedAddrs.find((a: any) => a.isDefault) || sortedAddrs[0];

                        return (
                          <>
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <MapPin className="w-4 h-4 text-primary-dark" />
                                <span className="text-xs font-black text-gray-900 uppercase tracking-wider">Địa chỉ nhận hàng</span>
                                {selectedAddress?.isDefault && (
                                  <span className="px-2 py-0.5 bg-primary-dark text-white rounded-md text-[10px] font-black">
                                    Mặc định
                                  </span>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => setShowAddressPicker(!showAddressPicker)}
                                className="px-3 py-1.5 rounded-xl bg-primary-light/20 hover:bg-primary-light/40 text-primary-dark font-black text-xs transition-all flex items-center gap-1 cursor-pointer"
                              >
                                <span>{showAddressPicker ? "Thu gọn" : "Thay đổi"}</span>
                                <ChevronRight className={`w-3.5 h-3.5 transition-transform ${showAddressPicker ? 'rotate-90' : ''}`} />
                              </button>
                            </div>

                            <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100 space-y-1">
                              <div className="flex items-baseline gap-2">
                                <span className="font-black text-gray-900 text-sm">{customerInfo.name || selectedAddress?.name}</span>
                                <span className="text-gray-400 font-bold text-xs">({customerInfo.phone || selectedAddress?.phone})</span>
                              </div>
                              <p className="text-gray-600 font-medium text-xs leading-relaxed">
                                {customerInfo.address || selectedAddress?.address}, {customerInfo.ward || selectedAddress?.ward}, {customerInfo.district || selectedAddress?.district}, {customerInfo.province || selectedAddress?.province}
                              </p>
                            </div>

                            {showAddressPicker && (
                              <div className="pt-3 border-t border-gray-100 space-y-2.5">
                                <div className="flex items-center justify-between">
                                  <p className="text-[11px] font-black text-gray-500 uppercase tracking-wider">Chọn địa chỉ khác từ sổ địa chỉ:</p>
                                  <button
                                    type="button"
                                    onClick={onOpenAddNewAddress}
                                    className="text-[11px] font-bold text-primary-dark hover:underline flex items-center gap-1"
                                  >
                                    <Plus className="w-3 h-3" /> Thêm địa chỉ mới
                                  </button>
                                </div>
                                <div className="space-y-2 max-h-56 overflow-y-auto custom-scrollbar pr-1">
                                  {sortedAddrs.map((addr: any) => {
                                    const isCurrent = (customerInfo.address === addr.address && customerInfo.phone === addr.phone) || (customerInfo.province === addr.province && customerInfo.address === addr.address);
                                    return (
                                      <div
                                        key={addr.id}
                                        onClick={() => {
                                          setCustomerInfo((prev: any) => ({
                                            ...prev,
                                            name: addr.name || prev.name,
                                            phone: addr.phone || prev.phone,
                                            province: addr.province || "",
                                            district: addr.district || "",
                                            ward: addr.ward || "",
                                            address: addr.address || ""
                                          }));
                                          setShowAddressPicker(false);
                                        }}
                                        className={`p-3.5 rounded-2xl border-2 cursor-pointer transition-all flex items-center justify-between gap-3 ${
                                          isCurrent
                                            ? 'border-primary-dark bg-primary-light/10 shadow-sm'
                                            : 'border-gray-100 hover:border-primary-light hover:bg-gray-50'
                                        }`}
                                      >
                                        <div className="space-y-0.5 text-left min-w-0">
                                          <div className="flex items-center gap-2">
                                            <span className="font-bold text-xs text-gray-900">{addr.name}</span>
                                            <span className="text-[11px] text-gray-400">({addr.phone})</span>
                                            {addr.isDefault && (
                                              <span className="text-[9px] bg-primary-dark text-white px-1.5 py-0.5 rounded font-bold">Mặc định</span>
                                            )}
                                          </div>
                                          <p className="text-[11px] text-gray-500 truncate">
                                            {addr.address}, {addr.ward}, {addr.district}, {addr.province}
                                          </p>
                                        </div>
                                        <button
                                          type="button"
                                          className={`text-xs font-bold px-3 py-1.5 rounded-xl shrink-0 ${
                                            isCurrent ? 'bg-primary-dark text-white' : 'bg-gray-100 text-gray-700'
                                          }`}
                                        >
                                          {isCurrent ? "Đang chọn" : "Chọn"}
                                        </button>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  ) : (
                    <div className="space-y-4 bg-gray-50/70 p-5 rounded-3xl border border-gray-100">
                      <div className="flex items-center gap-2 mb-1">
                        <MapPin className="w-4 h-4 text-primary-dark" />
                        <span className="text-xs font-black text-gray-900 uppercase tracking-wider">Thông tin người nhận hàng</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-2">Họ và tên</label>
                          <input
                            required
                            value={customerInfo.name}
                            onChange={e => setCustomerInfo({ ...customerInfo, name: e.target.value })}
                            className="w-full px-4 py-3 rounded-2xl bg-white border border-gray-200 focus:border-primary-light outline-none font-bold text-xs"
                            placeholder="Nguyễn Văn A"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-2">Số điện thoại</label>
                          <input
                            required
                            value={customerInfo.phone}
                            onChange={e => setCustomerInfo({ ...customerInfo, phone: e.target.value })}
                            className="w-full px-4 py-3 rounded-2xl bg-white border border-gray-200 focus:border-primary-light outline-none font-bold text-xs"
                            placeholder="09xx xxx xxx"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="space-y-1">
                          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-2">Tỉnh / Thành phố {loadingLocations.p && "..."}</label>
                          <div className="relative">
                            <select
                              required
                              value={customerInfo.province}
                              onChange={e => setCustomerInfo({ ...customerInfo, province: e.target.value, district: "", ward: "" })}
                              className="w-full px-3 py-3 rounded-2xl bg-white border border-gray-200 focus:border-primary-light outline-none font-bold appearance-none text-xs pr-8"
                            >
                              <option value="">Chọn Tỉnh/TP</option>
                              {provinces.map((p, idx) => <option key={`${p.code || p.name}-${idx}`} value={p.name}>{p.name}</option>)}
                            </select>
                            <ChevronRight className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 rotate-90 pointer-events-none" />
                          </div>
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-2">Quận / Huyện {loadingLocations.d && "..."}</label>
                          <div className="relative">
                            <select
                              required
                              disabled={!customerInfo.province || loadingLocations.d}
                              value={customerInfo.district}
                              onChange={e => setCustomerInfo({ ...customerInfo, district: e.target.value, ward: "" })}
                              className="w-full px-3 py-3 rounded-2xl bg-white border border-gray-200 focus:border-primary-light outline-none font-bold appearance-none text-xs pr-8 disabled:opacity-50"
                            >
                              <option value="">Chọn Quận/Huyện</option>
                              {districts.map((d, idx) => <option key={`${d.code || d.name}-${idx}`} value={d.name}>{d.name}</option>)}
                            </select>
                            <ChevronRight className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 rotate-90 pointer-events-none" />
                          </div>
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-2">Phường / Xã {loadingLocations.w && "..."}</label>
                          <div className="relative">
                            <select
                              required
                              disabled={!customerInfo.district || loadingLocations.w}
                              value={customerInfo.ward}
                              onChange={e => setCustomerInfo({ ...customerInfo, ward: e.target.value })}
                              className="w-full px-3 py-3 rounded-2xl bg-white border border-gray-200 focus:border-primary-light outline-none font-bold appearance-none text-xs pr-8 disabled:opacity-50"
                            >
                              <option value="">Chọn Phường/Xã</option>
                              {wards.map((w, idx) => <option key={`${w.code || w.name}-${idx}`} value={w.name}>{w.name}</option>)}
                            </select>
                            <ChevronRight className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 rotate-90 pointer-events-none" />
                          </div>
                        </div>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-2">Địa chỉ chi tiết (Số nhà, tên đường...)</label>
                        <input
                          required
                          value={customerInfo.address}
                          onChange={e => setCustomerInfo({ ...customerInfo, address: e.target.value })}
                          className="w-full px-4 py-3 rounded-2xl bg-white border border-gray-200 focus:border-primary-light outline-none font-bold text-xs"
                          placeholder="Số nhà, tên đường, thôn/xóm..."
                        />
                      </div>
                    </div>
                  )}

                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 ml-2">
                      <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest">
                        Phương thức vận chuyển
                      </label>
                      {hasCompleteRegion ? (
                        (shippingConfig.freeShippingEnabled && cartTotal >= (shippingConfig.freeShippingThreshold || 200000)) ? (
                          <span className="text-[10px] font-black text-emerald-600 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                            <Sparkles className="w-3 h-3" /> Miễn phí vận chuyển theo giá trị đơn
                          </span>
                        ) : distanceEval.isWithinFreeRadius ? (
                          <span className="text-[10px] font-black text-emerald-600 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                            <Sparkles className="w-3 h-3" /> Miễn phí ship (≤ {distanceEval.freeRadiusKm} km)
                          </span>
                        ) : null
                      ) : (
                        <span className="text-[10px] font-bold text-amber-600 italic">
                          Chọn đủ Tỉnh/TP, Quận/Huyện, Phường/Xã để xem phí vận chuyển
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {(Array.isArray(shippingConfig?.methods) ? shippingConfig.methods : []).filter(m => m && m.enabled).map((m) => {
                        const effMethodFee = hasCompleteRegion
                          ? getEffectiveShippingFee(m.id, cartTotal, itemsToCheckout, customerInfo)
                          : 0;
                        const isFree = effMethodFee === 0;
                        const isSelected = customerInfo.shippingMethod === m.id || (!customerInfo.shippingMethod && m.id === 'standard');
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setCustomerInfo({ ...customerInfo, shippingMethod: m.id })}
                            className={`p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                              isSelected
                                ? 'border-primary-dark bg-primary-light/10 shadow-sm'
                                : 'border-gray-100 bg-gray-50 text-gray-600 hover:border-gray-200'
                            }`}
                          >
                            <div className="flex justify-between items-center mb-1 gap-2">
                              <span className="font-black text-xs text-gray-900">{m.name}</span>
                              {hasCompleteRegion && (
                                <span className={`font-black text-xs shrink-0 ${isFree ? 'text-emerald-600' : 'text-primary-dark'}`}>
                                  {isFree ? '0đ (Free)' : `${effMethodFee.toLocaleString('vi-VN')}đ`}
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-gray-400 font-bold">{m.deliveryTime}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest ml-2">Phương thức thanh toán</label>

                    {checkoutBlacklistStatus.isBlacklisted && checkoutBlacklistStatus.action === 'disable_cod' && (
                      <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-2xl text-xs text-amber-950 flex items-start gap-2.5 shadow-2xs">
                        <span className="text-base shrink-0">⚠️</span>
                        <div>
                          <p className="font-bold text-amber-900">Phương thức COD không khả dụng cho tài khoản của bạn</p>
                          <p className="text-[11px] text-amber-800 mt-0.5 leading-relaxed">
                            Do lịch sử giao nhận đơn hàng có nhiều lần giao thất bại hoặc boom hàng ({checkoutBlacklistStatus.reasons.join(', ')}). Vui lòng lựa chọn thanh toán qua <strong>Chuyển khoản VietQR</strong> hoặc <strong>Ví điện tử / Thẻ</strong>.
                          </p>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        disabled={checkoutBlacklistStatus.isBlacklisted && checkoutBlacklistStatus.action === 'disable_cod'}
                        onClick={() => {
                          if (checkoutBlacklistStatus.isBlacklisted && checkoutBlacklistStatus.action === 'disable_cod') return;
                          setCustomerInfo({ ...customerInfo, paymentMethod: 'cod' });
                        }}
                        className={`p-3.5 rounded-2xl border-2 font-bold transition-all text-xs text-left flex items-center gap-2.5 ${
                          checkoutBlacklistStatus.isBlacklisted && checkoutBlacklistStatus.action === 'disable_cod'
                            ? 'border-gray-200 bg-gray-100 text-gray-400 opacity-60 cursor-not-allowed'
                            : customerInfo.paymentMethod === 'cod'
                              ? 'border-primary-dark bg-primary-light/10 text-primary-dark shadow-sm cursor-pointer'
                              : 'border-gray-100 bg-gray-50 text-gray-600 hover:border-gray-200 cursor-pointer'
                        }`}
                      >
                        <span className="text-base">💵</span>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <p className="font-black">Tiền mặt (COD)</p>
                            {checkoutBlacklistStatus.isBlacklisted && checkoutBlacklistStatus.action === 'disable_cod' && (
                              <span className="text-[9px] font-black bg-rose-100 text-rose-700 px-1.5 py-0.5 rounded">Tạm khóa</span>
                            )}
                          </div>
                          <p className="text-[10px] text-gray-400 font-medium">Thanh toán khi nhận hàng</p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setCustomerInfo({ ...customerInfo, paymentMethod: 'bank' })}
                        className={`p-3.5 rounded-2xl border-2 font-bold transition-all text-xs text-left flex items-center gap-2.5 ${customerInfo.paymentMethod === 'bank' ? 'border-primary-dark bg-primary-light/10 text-primary-dark shadow-sm' : 'border-gray-100 bg-gray-50 text-gray-600 hover:border-gray-200'}`}
                      >
                        <span className="text-base">🏦</span>
                        <div>
                          <p className="font-black">Chuyển khoản (QR code)</p>
                          <p className="text-[10px] text-gray-400 font-medium">Quét VietQR qua mọi ngân hàng</p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setCustomerInfo({ ...customerInfo, paymentMethod: 'vnpay' })}
                        className={`p-3.5 rounded-2xl border-2 font-bold transition-all text-xs text-left flex items-center gap-2.5 ${customerInfo.paymentMethod === 'vnpay' ? 'border-primary-dark bg-primary-light/10 text-primary-dark shadow-sm' : 'border-gray-100 bg-gray-50 text-gray-600 hover:border-gray-200'}`}
                      >
                        <span className="text-base">💳</span>
                        <div>
                          <p className="font-black">Cổng VNPay</p>
                          <p className="text-[10px] text-gray-400 font-medium">Thanh toán qua VNPAY-QR</p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setCustomerInfo({ ...customerInfo, paymentMethod: 'momo' })}
                        className={`p-3.5 rounded-2xl border-2 font-bold transition-all text-xs text-left flex items-center gap-2.5 ${customerInfo.paymentMethod === 'momo' ? 'border-primary-dark bg-primary-light/10 text-primary-dark shadow-sm' : 'border-gray-100 bg-gray-50 text-gray-600 hover:border-gray-200'}`}
                      >
                        <span className="text-base">📱</span>
                        <div>
                          <p className="font-black">Ví MoMo</p>
                          <p className="text-[10px] text-gray-400 font-medium">Quét mã qua ứng dụng MoMo</p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setCustomerInfo({ ...customerInfo, paymentMethod: 'zalopay' })}
                        className={`p-3.5 rounded-2xl border-2 font-bold transition-all text-xs text-left flex items-center gap-2.5 sm:col-span-2 ${customerInfo.paymentMethod === 'zalopay' ? 'border-primary-dark bg-primary-light/10 text-primary-dark shadow-sm' : 'border-gray-100 bg-gray-50 text-gray-600 hover:border-gray-200'}`}
                      >
                        <span className="text-base">📲</span>
                        <div>
                          <p className="font-black">Ví ZaloPay</p>
                          <p className="text-[10px] text-gray-400 font-medium">Quét mã tiện lợi qua ZaloPay hoặc Zalo</p>
                        </div>
                      </button>
                    </div>

                    {customerInfo.paymentMethod === 'bank' && (
                      <div className="p-4 bg-primary-light/10 rounded-2xl border border-primary-light/30 text-xs space-y-1">
                        <p className="font-black text-primary-dark uppercase">Bạn thanh toán qua Chuyển khoản Ngân hàng (VietQR):</p>
                        <p className="font-bold text-gray-700">
                          Ngân hàng nhận: <span className="font-black text-gray-900">{configuredBank.bankName || "Chưa cấu hình ngân hàng"}</span>
                          {configuredBank.bankAccountNumber ? (
                            <> • STK: <span className="font-mono font-black text-primary-dark">{configuredBank.bankAccountNumber}</span></>
                          ) : null}
                          {configuredBank.bankAccountHolder ? (
                            <> • Chủ TK: <span className="uppercase font-black">{configuredBank.bankAccountHolder}</span></>
                          ) : null}
                        </p>
                      </div>
                    )}
                    {customerInfo.paymentMethod === 'vnpay' && (
                      <div className="p-4 bg-blue-50 rounded-2xl border border-blue-200 text-xs space-y-1">
                        <p className="font-black text-blue-700 uppercase">Bạn chọn thanh toán bằng Cổng VNPay:</p>
                        <p className="font-bold text-gray-700">Bạn sẽ dùng ứng dụng ngân hàng hoặc Ví VNPAY để quét mã thanh toán đến tài khoản nhận tiền của shop.</p>
                        {configuredBank.bankAccountNumber && (
                          <p className="text-[11px] font-bold text-blue-900/80">
                            Tài khoản nhận của shop: {configuredBank.bankName} • STK <span className="font-mono font-black">{configuredBank.bankAccountNumber}</span> ({configuredBank.bankAccountHolder})
                          </p>
                        )}
                      </div>
                    )}
                    {customerInfo.paymentMethod === 'momo' && (
                      <div className="p-4 bg-pink-50 rounded-2xl border border-pink-200 text-xs space-y-1">
                        <p className="font-black text-pink-700 uppercase">Bạn chọn thanh toán bằng Ví MoMo:</p>
                        <p className="font-bold text-gray-700">Bạn sẽ mở ứng dụng Ví MoMo của bạn để quét mã VietQR và thanh toán trực tiếp cho đơn hàng.</p>
                        {configuredBank.bankAccountNumber && (
                          <p className="text-[11px] font-bold text-pink-900/80">
                            Tài khoản nhận của shop: {configuredBank.bankName} • STK <span className="font-mono font-black">{configuredBank.bankAccountNumber}</span> ({configuredBank.bankAccountHolder})
                          </p>
                        )}
                      </div>
                    )}
                    {customerInfo.paymentMethod === 'zalopay' && (
                      <div className="p-4 bg-sky-50 rounded-2xl border border-sky-200 text-xs space-y-1">
                        <p className="font-black text-sky-700 uppercase">Bạn chọn thanh toán bằng Ví ZaloPay:</p>
                        <p className="font-bold text-gray-700">Bạn sẽ mở ứng dụng Ví ZaloPay (hoặc Zalo) của bạn để quét mã QR thanh toán trực tiếp cho đơn hàng.</p>
                        {configuredBank.bankAccountNumber && (
                          <p className="text-[11px] font-bold text-sky-900/80">
                            Tài khoản nhận của shop: {configuredBank.bankName} • STK <span className="font-mono font-black">{configuredBank.bankAccountNumber}</span> ({configuredBank.bankAccountHolder})
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-black text-gray-400 uppercase tracking-widest ml-2">Ghi chú cho shop (nếu có)</label>
                    <textarea
                      value={customerInfo.note}
                      onChange={e => setCustomerInfo({ ...customerInfo, note: e.target.value })}
                      className="w-full px-4 py-3 rounded-2xl bg-gray-50 border border-gray-100 focus:border-primary-light focus:bg-white outline-none transition-all font-bold text-xs h-20 resize-none"
                      placeholder="Ví dụ: Giao giờ hành chính, gọi trước khi giao..."
                    />
                  </div>
                </div>

                <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-0">
                  {user ? (() => {
                    const hasAppliedProduct = Boolean(activeProductVoucher && productDiscount > 0);
                    const hasAppliedShipping = Boolean(effShipping > 0 && activeShippingVoucher && shippingDiscount > 0);
                    const hasAnyApplied = hasAppliedProduct || hasAppliedShipping;
                    return (
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => onOpenVoucherModal('all')}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onOpenVoucherModal('all');
                          }
                        }}
                        className="w-full p-5 bg-white rounded-3xl border-2 border-primary-light/30 hover:border-primary-light shadow-sm space-y-3 cursor-pointer transition-colors text-left"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-black text-gray-700 uppercase tracking-wider flex items-center gap-1.5">
                            <Gift className="w-3.5 h-3.5 text-primary-dark" /> Mã ưu đãi
                          </span>
                          <span className="text-xs font-black text-primary-dark flex items-center gap-0.5">
                            {hasAnyApplied ? 'Đổi / Nhập mã' : 'Chọn hoặc nhập mã'} <ChevronRight className="w-3.5 h-3.5" />
                          </span>
                        </div>

                        {hasAnyApplied && (
                          <div className="space-y-2">
                            {hasAppliedProduct && activeProductVoucher && (
                              <div className="w-full p-3 rounded-2xl border border-rose-200 bg-rose-50/50 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <Tag className="w-4 h-4 text-rose-600 shrink-0" />
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="px-2 py-0.5 rounded-lg bg-rose-600 text-white font-mono font-black text-[11px]">
                                        {activeProductVoucher.code}
                                      </span>
                                      {optimalVouchers.bestProductVoucher?.code === activeProductVoucher.code && (
                                        <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-black">
                                          Tốt nhất
                                        </span>
                                      )}
                                    </div>
                                    {activeProductVoucher.name && (
                                      <p className="text-[11px] text-gray-500 truncate mt-0.5">{activeProductVoucher.name}</p>
                                    )}
                                  </div>
                                </div>
                                <span className="text-xs font-black text-rose-600 shrink-0">
                                  -{productDiscount.toLocaleString('vi-VN')}đ
                                </span>
                              </div>
                            )}

                            {hasAppliedShipping && activeShippingVoucher && (
                              <div className="w-full p-3 rounded-2xl border border-emerald-200 bg-emerald-50/50 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <Truck className="w-4 h-4 text-emerald-700 shrink-0" />
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="px-2 py-0.5 rounded-lg bg-emerald-600 text-white font-mono font-black text-[11px]">
                                        {activeShippingVoucher.code}
                                      </span>
                                      {optimalVouchers.bestShippingVoucher?.code === activeShippingVoucher.code && (
                                        <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-black">
                                          Tốt nhất
                                        </span>
                                      )}
                                    </div>
                                    {activeShippingVoucher.name && (
                                      <p className="text-[11px] text-gray-500 truncate mt-0.5">{activeShippingVoucher.name}</p>
                                    )}
                                  </div>
                                </div>
                                <span className="text-xs font-black text-emerald-700 shrink-0">
                                  -{shippingDiscount.toLocaleString('vi-VN')}đ
                                </span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })() : null}

                  {user && coinEval.availableBalance > 0 ? (
                    <div className={`flex items-center justify-between gap-3 p-4 rounded-3xl border-2 ${
                      coinEval.usable
                        ? 'bg-pastel-yellow/20 border-pastel-yellow/50'
                        : 'bg-gray-50 border-gray-200'
                    }`}>
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 bg-pastel-yellow rounded-full flex items-center justify-center text-amber-800 font-black text-xs shadow-sm shrink-0">
                          Xu
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-black text-gray-900">Dùng xu tích điểm</p>
                          <p className="text-[11px] font-bold text-amber-800">
                            {coinEval.usable
                              ? `Đang có ${coinEval.availableBalance.toLocaleString('vi-VN')} xu (dùng tối đa ${coinEval.maxRedeemableCoins.toLocaleString('vi-VN')} xu)`
                              : coinEval.reasonIfDisabled}
                          </p>
                        </div>
                      </div>
                      <label className={`relative inline-flex items-center shrink-0 ${coinEval.usable ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'}`}>
                        <input
                          type="checkbox"
                          disabled={!coinEval.usable}
                          checked={coinEval.usable && Boolean(customerInfo.useCoins)}
                          onChange={e => setCustomerInfo({ ...customerInfo, useCoins: e.target.checked })}
                          className="sr-only peer"
                        />
                        <div className="w-12 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                      </label>
                    </div>
                  ) : null}

                  <div className="p-6 sm:p-7 bg-gray-900 rounded-[2.5rem] text-white shadow-2xl space-y-4">
                    <h4 className="text-xs font-black text-gray-400 uppercase tracking-widest pb-2 border-b border-gray-800">
                      Tóm tắt đơn hàng
                    </h4>
                    <div className="space-y-3 text-xs sm:text-sm">
                      <div className="flex justify-between font-bold text-gray-400">
                        <span>Tạm tính ({itemsToCheckout.length} sản phẩm):</span>
                        <span className="text-white font-black">{cartTotal.toLocaleString('vi-VN')}đ</span>
                      </div>
                      {(() => {
                        const selectedMethodObj = (shippingConfig.methods || []).find(m => m.id === customerInfo.shippingMethod);
                        const mName = selectedMethodObj ? selectedMethodObj.name : (customerInfo.shippingMethod === 'express' ? 'Hỏa tốc' : 'Tiêu chuẩn');
                        const coinsDeduction = (user && customerInfo.useCoins && coinEval.usable) ? coinEval.maxRedeemableCoins : 0;
                        const finalAmount = Math.max(0, payableBeforeCoins - coinsDeduction);

                        return (
                          <>
                            <div className="flex justify-between font-bold text-gray-400">
                              <span>Phí vận chuyển ({mName}):</span>
                              {hasCompleteRegion ? (
                                <span className={`font-black ${effShipping === 0 ? 'text-emerald-400' : 'text-white'}`}>
                                  {effShipping === 0 ? 'Miễn phí (0đ)' : `${effShipping.toLocaleString('vi-VN')}đ`}
                                </span>
                              ) : (
                                <span className="font-bold text-amber-300 text-xs">
                                  Chưa tính (chọn địa chỉ)
                                </span>
                              )}
                            </div>
                            {user && productDiscount > 0 && (
                              <div className="flex justify-between font-bold text-green-400">
                                <span>Mã giảm giá ({activeProductVoucher?.code}):</span>
                                <span>-{productDiscount.toLocaleString('vi-VN')}đ</span>
                              </div>
                            )}
                            {user && shippingDiscount > 0 && (
                              <div className="flex justify-between font-bold text-emerald-400">
                                <span>Ưu đãi phí vận chuyển ({activeShippingVoucher?.code}):</span>
                                <span>-{shippingDiscount.toLocaleString('vi-VN')}đ</span>
                              </div>
                            )}
                            {user && customerInfo.useCoins && coinsDeduction > 0 && (
                              <div className="flex justify-between font-bold text-pastel-yellow">
                                <span>Dùng xu tích điểm:</span>
                                <span>-{coinsDeduction.toLocaleString('vi-VN')}đ</span>
                              </div>
                            )}
                            <div className="pt-3 border-t border-gray-800 flex justify-between items-baseline">
                              <span className="text-base font-black">Tổng thanh toán:</span>
                              <span className="text-2xl sm:text-3xl font-black text-primary-light">
                                {finalAmount.toLocaleString('vi-VN')}đ
                              </span>
                            </div>
                          </>
                        );
                      })()}
                    </div>

                    <button
                      type="submit"
                      disabled={orderStatus === 'submitting'}
                      className="w-full bg-primary-dark text-white py-5 rounded-2xl font-black text-base hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50 disabled:grayscale flex items-center justify-center gap-2.5 shadow-xl shadow-primary-dark/30 group cursor-pointer"
                    >
                      {orderStatus === 'submitting' ? (
                        <>
                          <div className="w-6 h-6 border-3 border-white border-t-transparent rounded-full animate-spin" />
                          <span>ĐANG XỬ LÝ...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-5 h-5 group-hover:rotate-12 transition-transform" />
                          <span>
                            {['bank', 'vnpay', 'momo', 'zalopay'].includes(customerInfo.paymentMethod)
                              ? 'THANH TOÁN & TẠO MÃ QR ⚡'
                              : 'XÁC NHẬN ĐẶT HÀNG 🐾'}
                          </span>
                        </>
                      )}
                    </button>
                    {user && (
                      <p className="text-center text-[10px] font-black text-gray-500 uppercase tracking-widest pt-1">
                        Bạn sẽ nhận được +{estimatedEarnedCoins.toLocaleString('vi-VN')} xu sau khi đơn hàng hoàn tất
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </form>
          )}
        </div>
      </motion.div>
    </div>
  );
}
