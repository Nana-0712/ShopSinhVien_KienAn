import type { Dispatch, FormEvent, SetStateAction } from "react";
import {
  X, Mail, Smartphone, Copy, Zap, ArrowLeft, Clock, RefreshCw,
  CheckCircle2, Eye, EyeOff
} from "lucide-react";
import { motion } from "../../lib/motion";
import { cleanImageUrl } from "../../utils/helpers";

interface AuthModalProps {
  onClose: () => void;
  mascotImage: string;
  authMode: 'login' | 'register' | 'forgot_password' | 'reset_password';
  setAuthMode: Dispatch<SetStateAction<'login' | 'register' | 'forgot_password' | 'reset_password'>>;
  regStep: 'form' | 'verify_otp' | 'set_password';
  setRegStep: Dispatch<SetStateAction<'form' | 'verify_otp' | 'set_password'>>;
  forgotStep: 'input' | 'select_method' | 'verify_otp' | 'new_password';
  setForgotStep: Dispatch<SetStateAction<'input' | 'select_method' | 'verify_otp' | 'new_password'>>;
  otpSimulator: { show: boolean; title?: string; method: 'email' | 'phone'; target: string; code: string; message?: string; type: 'register' | 'forgot' } | null;
  setOtpSimulator: Dispatch<SetStateAction<{ show: boolean; title?: string; method: 'email' | 'phone'; target: string; code: string; message?: string; type: 'register' | 'forgot' } | null>>;
  setRegOtpInput: Dispatch<SetStateAction<string>>;
  setForgotOtpInput: Dispatch<SetStateAction<string>>;
  showAlert: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  handleForgotSearchAccount: (e: FormEvent) => void;
  forgotIdentifier: string;
  setForgotIdentifier: Dispatch<SetStateAction<string>>;
  authError: string;
  setAuthError: Dispatch<SetStateAction<string>>;
  isSearchingAccount: boolean;
  forgotAccount: any;
  forgotMethod: 'email' | 'phone';
  setForgotMethod: Dispatch<SetStateAction<'email' | 'phone'>>;
  handleSendForgotOtp: () => void;
  handleVerifyForgotOtp: (e: FormEvent) => void;
  forgotCountdown: number;
  forgotResendCountdown: number;
  formatTimer: (secs: number) => string;
  isVerifyingOtp: boolean;
  forgotOtpInput: string;
  handleSubmitForgotNewPassword: (e: FormEvent) => void;
  showForgotNewPassword: boolean;
  setShowForgotNewPassword: Dispatch<SetStateAction<boolean>>;
  forgotNewPassword: string;
  setForgotNewPassword: Dispatch<SetStateAction<string>>;
  showForgotConfirmPassword: boolean;
  setShowForgotConfirmPassword: Dispatch<SetStateAction<boolean>>;
  forgotConfirmNewPassword: string;
  setForgotConfirmNewPassword: Dispatch<SetStateAction<string>>;
  isSubmittingForgotNewPwd: boolean;
  maskEmail: (email: string) => string;
  maskPhone: (phone: string) => string;
  resetPasswordState: { verifying?: boolean; error?: string; email?: string; oobCode?: string } | null;
  handleConfirmPasswordReset: (e: FormEvent) => void;
  showNewPasswordReset: boolean;
  setShowNewPasswordReset: Dispatch<SetStateAction<boolean>>;
  newPasswordInputReset: string;
  setNewPasswordInputReset: Dispatch<SetStateAction<string>>;
  showConfirmNewPasswordReset: boolean;
  setShowConfirmNewPasswordReset: Dispatch<SetStateAction<boolean>>;
  confirmNewPasswordInputReset: string;
  setConfirmNewPasswordInputReset: Dispatch<SetStateAction<string>>;
  isSubmittingNewPassword: boolean;
  handleRegisterFormSubmit: (e: FormEvent) => void;
  loginForm: any;
  setLoginForm: Dispatch<SetStateAction<any>>;
  showPassword: boolean;
  setShowPassword: Dispatch<SetStateAction<boolean>>;
  showConfirmPassword: boolean;
  setShowConfirmPassword: Dispatch<SetStateAction<boolean>>;
  handleSendRegOtp: () => void;
  handleVerifyRegOtp: (e: FormEvent) => void;
  handleCompletePhoneRegister: (e: FormEvent) => void;
  regCountdown: number;
  regResendCountdown: number;
  isVerifyingRegOtp: boolean;
  regOtpInput: string;
  handleAuth: (e: FormEvent) => void;
  handleGoogleSignIn: (mode?: 'login' | 'register') => void;
  isSendingSmsOtp?: boolean;
  isAuthSubmitting?: boolean;
}

export function AuthModal({
  onClose,
  mascotImage,
  authMode,
  setAuthMode,
  regStep,
  setRegStep,
  forgotStep,
  setForgotStep,
  otpSimulator,
  setOtpSimulator,
  setRegOtpInput,
  setForgotOtpInput,
  showAlert,
  handleForgotSearchAccount,
  forgotIdentifier,
  setForgotIdentifier,
  authError,
  setAuthError,
  isSearchingAccount,
  forgotAccount,
  forgotMethod,
  setForgotMethod,
  handleSendForgotOtp,
  handleVerifyForgotOtp,
  forgotCountdown,
  forgotResendCountdown,
  formatTimer,
  isVerifyingOtp,
  forgotOtpInput,
  handleSubmitForgotNewPassword,
  showForgotNewPassword,
  setShowForgotNewPassword,
  forgotNewPassword,
  setForgotNewPassword,
  showForgotConfirmPassword,
  setShowForgotConfirmPassword,
  forgotConfirmNewPassword,
  setForgotConfirmNewPassword,
  isSubmittingForgotNewPwd,
  maskEmail,
  maskPhone,
  resetPasswordState,
  handleConfirmPasswordReset,
  showNewPasswordReset,
  setShowNewPasswordReset,
  newPasswordInputReset,
  setNewPasswordInputReset,
  showConfirmNewPasswordReset,
  setShowConfirmNewPasswordReset,
  confirmNewPasswordInputReset,
  setConfirmNewPasswordInputReset,
  isSubmittingNewPassword,
  handleRegisterFormSubmit,
  loginForm,
  setLoginForm,
  showPassword,
  setShowPassword,
  showConfirmPassword,
  setShowConfirmPassword,
  handleSendRegOtp,
  handleVerifyRegOtp,
  handleCompletePhoneRegister,
  regCountdown,
  regResendCountdown,
  isVerifyingRegOtp,
  regOtpInput,
  handleAuth,
  handleGoogleSignIn,
  isSendingSmsOtp = false,
  isAuthSubmitting = false
}: AuthModalProps) {
  const isSyntheticPhoneEmail = (emailStr?: string) => {
    const e = (emailStr || "").toLowerCase().trim();
    return e.endsWith("@phone.hanachibi.vn") || e.endsWith("@phone.shopsinhvien.vn") || e.endsWith("@staff.shopsinhvien.vn");
  };
  const forgotDisplayEmail = forgotAccount?.customEmail || (!isSyntheticPhoneEmail(forgotAccount?.email) ? forgotAccount?.email : "");
  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="relative w-full max-w-md bg-white rounded-[3rem] shadow-2xl p-7 md:p-8 max-h-[90vh] overflow-y-auto custom-scrollbar"
      >
        <button
          onClick={() => {
            onClose();
            setAuthError("");
          }}
          className="absolute top-6 right-6 p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-full transition-all"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="text-center mb-6">
          <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center mx-auto mb-3 overflow-hidden border-4 border-primary-light shadow-lg p-1">
            <div className="w-full h-full rounded-full overflow-hidden bg-white border-2 border-primary-light/20">
              <img
                key={mascotImage}
                src={cleanImageUrl(mascotImage)}
                className="w-full h-full object-contain p-1.5"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = "https://picsum.photos/seed/pink-panther/400/400";
                }}
              />
            </div>
          </div>
          <h3 className="text-2xl font-black text-gray-900 tracking-tight">
            {authMode === 'login' && 'Chào mừng trở lại!'}
            {authMode === 'register' && (
              regStep === 'form' ? 'Đăng ký tài khoản' :
              regStep === 'verify_otp' ? 'Xác thực mã OTP 📲' : 'Hoàn tất thông tin & Mật khẩu 🔐'
            )}
            {authMode === 'forgot_password' && (
              forgotStep === 'input' ? 'Quên mật khẩu? 🔑' :
              forgotStep === 'select_method' ? 'Phương thức nhận mã OTP 🛡️' :
              forgotStep === 'verify_otp' ? 'Xác minh mã OTP 🔑' : 'Tạo mật khẩu mới ✨'
            )}
            {authMode === 'reset_password' && 'Đặt lại mật khẩu mới ✨'}
          </h3>
          <p className="text-gray-500 font-bold mt-1 text-xs">
            {authMode === 'login' && 'Đăng nhập để xem tích xu, đơn hàng & ưu đãi độc quyền'}
            {authMode === 'register' && (
              regStep === 'form' ? 'Bước 1: Nhập số điện thoại và bấm gửi mã OTP xác thực' :
              regStep === 'verify_otp' ? 'Bước 2: Nhập mã OTP 6 số vừa gửi về số điện thoại của bạn' :
              'Bước 3: Điền Họ, Tên và tạo Mật khẩu (nhập 2 lần) để hoàn tất đăng ký'
            )}
            {authMode === 'forgot_password' && (
              forgotStep === 'input' ? 'Nhập Gmail hoặc Số điện thoại đã đăng ký để tìm tài khoản' :
              forgotStep === 'select_method' ? (
                forgotDisplayEmail && forgotAccount?.phone
                  ? 'Chọn phương thức nhận OTP qua Gmail hoặc Số điện thoại'
                  : forgotDisplayEmail
                    ? 'Xác nhận nhận OTP qua Gmail đã đăng ký'
                    : 'Xác nhận nhận OTP qua Số điện thoại (SMS)'
              ) :
              forgotStep === 'verify_otp' ? 'Nhập mã xác thực OTP để tiến hành đặt lại mật khẩu' :
              'Xác minh thành công! Vui lòng thiết lập mật khẩu mới cho tài khoản'
            )}
            {authMode === 'reset_password' && 'Tạo mật khẩu mới an toàn cho tài khoản của bạn'}
          </p>
        </div>

        {/* OTP NOTIFICATION SIMULATOR BANNER (CHỈ ÁP DỤNG CHO SMS ĐIỆN THOẠI) */}
        {otpSimulator?.show && otpSimulator.method === 'phone' && (
          <div className="mb-5 p-4 rounded-2xl bg-amber-50 border-2 border-amber-200 shadow-sm text-left relative overflow-hidden">
            <div className="flex items-start justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-2">
                <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[11px] font-black uppercase tracking-wider text-amber-900 flex items-center gap-1">
                  <Smartphone className="w-3.5 h-3.5" />
                  {otpSimulator.title || 'Tin nhắn SMS (Giả lập)'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setOtpSimulator(null)}
                className="text-amber-500 hover:text-amber-800 text-xs font-bold p-1 rounded-lg hover:bg-amber-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-amber-800 font-medium">
              Gửi tới: <strong className="font-bold text-amber-950">{otpSimulator.target}</strong>
            </p>
            {otpSimulator.message && (
              <div className="mt-2 p-2.5 rounded-xl bg-amber-100/70 border border-amber-200/80 text-[11px] text-amber-950 font-semibold leading-relaxed">
                {otpSimulator.message}
              </div>
            )}
            <div className="mt-2.5 flex items-center justify-between bg-white/95 p-3 rounded-xl border border-amber-200 shadow-xs">
              <div>
                <div className="text-[10px] text-gray-400 font-black uppercase tracking-wider">Mã xác thực OTP</div>
                <div className="text-2xl font-black tracking-[0.25em] text-primary-dark">{otpSimulator.code}</div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(otpSimulator.code);
                  }}
                  className="px-2.5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-xl transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" /> Chép
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (otpSimulator.type === 'register') {
                      setRegOtpInput(otpSimulator.code);
                    } else {
                      setForgotOtpInput(otpSimulator.code);
                    }
                    showAlert("Đã điền tự động mã OTP vào ô! ⚡", "success");
                  }}
                  className="px-3 py-2 bg-primary-dark hover:bg-primary text-white text-xs font-black rounded-xl transition-colors shadow-xs flex items-center gap-1 cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5" /> Điền nhanh
                </button>
              </div>
            </div>
          </div>
        )}

        {/* FORGOT PASSWORD MODE (OTP FLOW) */}
        {authMode === 'forgot_password' && (
          <div>
            {forgotStep === 'input' && (
              <form className="space-y-4" onSubmit={handleForgotSearchAccount}>
                <div>
                  <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 ml-4">
                    Gmail hoặc Số điện thoại đã đăng ký
                  </label>
                  <input
                    type="text"
                    required
                    value={forgotIdentifier}
                    onChange={e => setForgotIdentifier(e.target.value)}
                    className="w-full px-5 py-3.5 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-primary-light focus:bg-white outline-none font-bold transition-all text-sm"
                    placeholder="vidu@gmail.com hoặc 09xx xxx xxx"
                  />
                </div>

                {authError && (
                  <div className="bg-red-50 py-2.5 px-3.5 rounded-2xl border border-red-100 text-center">
                    <p className="text-red-600 text-xs font-bold leading-relaxed">{authError}</p>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSearchingAccount}
                  className="btn-primary w-full py-3.5 text-sm shadow-lg flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isSearchingAccount ? (
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>Tìm tài khoản & Tiếp tục 🚀</>
                  )}
                </button>

                <div className="text-center pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthError("");
                      setAuthMode('login');
                    }}
                    className="text-gray-500 hover:text-primary-dark font-bold text-xs inline-flex items-center gap-1 transition-colors"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> Quay lại Đăng nhập
                  </button>
                </div>
              </form>
            )}

            {forgotStep === 'select_method' && forgotAccount && (
              <div className="space-y-4">
                <div className="p-3.5 bg-pastel-pink/30 border border-primary-light/40 rounded-2xl text-left">
                  <p className="text-[10px] font-black uppercase tracking-wider text-gray-500">Tài khoản tìm thấy</p>
                  <p className="text-sm font-black text-gray-900 mt-0.5">{forgotAccount.name || 'Khách hàng Shop Sinh Viên'}</p>
                  <p className="text-xs text-gray-500 font-bold mt-0.5">
                    {forgotDisplayEmail ? maskEmail(forgotDisplayEmail) : ''}
                    {forgotDisplayEmail && forgotAccount.phone ? ' • ' : ''}
                    {forgotAccount.phone ? maskPhone(forgotAccount.phone) : ''}
                  </p>
                </div>

                <div className="space-y-2.5">
                  {Boolean(forgotDisplayEmail) && (
                    <div
                      onClick={() => setForgotMethod('email')}
                      className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex items-center gap-3.5 ${
                        forgotMethod === 'email'
                          ? 'border-primary-dark bg-pastel-pink/40 shadow-sm'
                          : 'border-gray-200 bg-gray-50 hover:bg-white hover:border-gray-300'
                      }`}
                    >
                      <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${forgotMethod === 'email' ? 'bg-primary-dark text-white' : 'bg-gray-200 text-gray-600'}`}>
                        <Mail className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-black text-gray-900">Nhận OTP qua Gmail</p>
                          {forgotMethod === 'email' && <span className="text-primary-dark text-xs font-black">✓ Đã chọn</span>}
                        </div>
                        <p className="text-xs font-bold text-gray-500 truncate mt-0.5">{maskEmail(forgotDisplayEmail)}</p>
                      </div>
                    </div>
                  )}

                  {Boolean(forgotAccount.phone) && (
                    <div
                      onClick={() => setForgotMethod('phone')}
                      className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex items-center gap-3.5 ${
                        forgotMethod === 'phone'
                          ? 'border-primary-dark bg-pastel-pink/40 shadow-sm'
                          : 'border-gray-200 bg-gray-50 hover:bg-white hover:border-gray-300'
                      }`}
                    >
                      <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${forgotMethod === 'phone' ? 'bg-primary-dark text-white' : 'bg-gray-200 text-gray-600'}`}>
                        <Smartphone className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-black text-gray-900">Nhận OTP qua Số điện thoại (SMS)</p>
                          {forgotMethod === 'phone' && <span className="text-primary-dark text-xs font-black">✓ Đã chọn</span>}
                        </div>
                        <p className="text-xs font-bold text-gray-500 truncate mt-0.5">
                          {maskPhone(forgotAccount.phone || '')}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {authError && (
                  <div className="bg-red-50 py-2.5 px-3 rounded-xl border border-red-100 text-center">
                    <p className="text-red-600 text-xs font-bold">{authError}</p>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleSendForgotOtp}
                  className="btn-primary w-full py-3.5 text-sm shadow-lg flex items-center justify-center gap-2"
                >
                  Gửi mã OTP đặt lại mật khẩu 🚀
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAuthError("");
                    setForgotStep('input');
                  }}
                  className="w-full py-2.5 text-gray-500 hover:text-gray-800 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Nhập lại Gmail / SĐT khác
                </button>
              </div>
            )}

            {forgotStep === 'verify_otp' && forgotAccount && (
              <form className="space-y-4" onSubmit={handleVerifyForgotOtp}>
                <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4 text-center">
                  <p className="text-xs text-gray-600 font-medium">
                    Mã OTP đã được gửi đến {forgotMethod === 'email' ? 'Gmail' : 'Số điện thoại'}:
                  </p>
                  <p className="text-sm font-black text-primary-dark mt-1">
                    {forgotMethod === 'email'
                      ? maskEmail(forgotDisplayEmail || forgotAccount.email)
                      : maskPhone(forgotAccount.phone || '')}
                  </p>

                  <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-gray-200 text-xs font-bold">
                    <Clock className={`w-3.5 h-3.5 ${forgotCountdown <= 30 ? 'text-red-500 animate-pulse' : 'text-gray-500'}`} />
                    <span className={forgotCountdown <= 30 ? 'text-red-600 font-black' : 'text-gray-700'}>
                      {forgotCountdown > 0 ? `Hiệu lực: ${formatTimer(forgotCountdown)}` : 'Mã đã hết hạn!'}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 text-center">
                    Nhập mã OTP gồm 6 chữ số
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    autoFocus
                    value={forgotOtpInput}
                    onChange={e => setForgotOtpInput(e.target.value.replace(/\D/g, ''))}
                    className="w-full px-4 py-3.5 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-primary-light focus:bg-white outline-none font-black transition-all text-2xl text-center tracking-[0.4em]"
                    placeholder="••••••"
                  />
                </div>

                {authError && (
                  <div className="bg-red-50 py-2.5 px-3.5 rounded-2xl border border-red-100 text-center">
                    <p className="text-red-600 text-xs font-bold leading-relaxed">{authError}</p>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isVerifyingOtp}
                  className="btn-primary w-full py-3.5 text-sm shadow-lg flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isVerifyingOtp ? (
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>Xác minh mã OTP 🔑</>
                  )}
                </button>

                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthError("");
                      setOtpSimulator(null);
                      setForgotStep('select_method');
                    }}
                    className="text-xs font-bold text-gray-500 hover:text-primary-dark flex items-center gap-1"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> Đổi phương thức
                  </button>

                  <button
                    type="button"
                    disabled={forgotResendCountdown > 0}
                    onClick={handleSendForgotOtp}
                    className="text-xs font-black text-primary-dark hover:underline disabled:opacity-50 disabled:no-underline flex items-center gap-1"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    {forgotResendCountdown > 0 ? `Gửi lại sau (${forgotResendCountdown}s)` : 'Gửi lại mã OTP'}
                  </button>
                </div>
              </form>
            )}

            {forgotStep === 'new_password' && forgotAccount && (
              <form className="space-y-4" autoComplete="off" onSubmit={handleSubmitForgotNewPassword}>
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl text-center flex items-center justify-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <p className="text-xs font-bold text-emerald-800">
                    Xác minh OTP thành công cho{' '}
                    {forgotDisplayEmail ? maskEmail(forgotDisplayEmail) : maskPhone(forgotAccount.phone || '')}
                  </p>
                </div>

                <div>
                  <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 ml-4">
                    Mật khẩu mới
                  </label>
                  <div className="relative">
                    <input
                      type={showForgotNewPassword ? "text" : "password"}
                      name="forgot_new_pwd"
                      autoComplete="new-password"
                      required
                      value={forgotNewPassword}
                      onChange={e => setForgotNewPassword(e.target.value)}
                      className="w-full px-5 py-3 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-primary-light focus:bg-white outline-none font-bold transition-all text-sm pr-12"
                      placeholder="Tối thiểu 6 ký tự..."
                    />
                    <button
                      type="button"
                      onClick={() => setShowForgotNewPassword(!showForgotNewPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-gray-400 hover:text-primary-dark transition-colors focus:outline-none flex items-center justify-center rounded-xl hover:bg-gray-100"
                      title={showForgotNewPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    >
                      {showForgotNewPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 ml-4">
                    Xác nhận mật khẩu mới
                  </label>
                  <div className="relative">
                    <input
                      type={showForgotConfirmPassword ? "text" : "password"}
                      name="forgot_confirm_pwd"
                      autoComplete="new-password"
                      required
                      value={forgotConfirmNewPassword}
                      onChange={e => setForgotConfirmNewPassword(e.target.value)}
                      className="w-full px-5 py-3 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-primary-light focus:bg-white outline-none font-bold transition-all text-sm pr-12"
                      placeholder="Nhập lại mật khẩu mới..."
                    />
                    <button
                      type="button"
                      onClick={() => setShowForgotConfirmPassword(!showForgotConfirmPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-gray-400 hover:text-primary-dark transition-colors focus:outline-none flex items-center justify-center rounded-xl hover:bg-gray-100"
                      title={showForgotConfirmPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    >
                      {showForgotConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                </div>

                {authError && (
                  <div className="bg-red-50 py-2.5 px-3.5 rounded-2xl border border-red-100 text-center">
                    <p className="text-red-600 text-xs font-bold leading-relaxed">{authError}</p>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmittingForgotNewPwd}
                  className="btn-primary w-full py-3.5 text-sm shadow-lg flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isSubmittingForgotNewPwd ? (
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>Lưu mật khẩu mới & Đăng nhập ✨</>
                  )}
                </button>
              </form>
            )}
          </div>
        )}

        {/* RESET PASSWORD MODE (Via Email Link) */}
        {authMode === 'reset_password' && (
          <div className="space-y-4">
            {resetPasswordState?.verifying ? (
              <div className="py-12 text-center">
                <div className="w-8 h-8 border-3 border-primary-dark border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                <p className="text-xs font-bold text-gray-500">Đang xác minh liên kết đổi mật khẩu...</p>
              </div>
            ) : resetPasswordState?.error ? (
              <div className="text-center py-6 space-y-4">
                <div className="w-14 h-14 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto border border-red-100">
                  <X className="w-6 h-6" />
                </div>
                <p className="text-xs font-bold text-red-600 px-4 leading-relaxed">
                  {resetPasswordState.error}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setAuthError("");
                    setAuthMode('forgot_password');
                  }}
                  className="btn-primary px-6 py-3 text-xs shadow-md"
                >
                  Gửi lại yêu cầu đổi mật khẩu
                </button>
              </div>
            ) : (
              <form className="space-y-4" autoComplete="off" onSubmit={handleConfirmPasswordReset}>
                {resetPasswordState?.email && (
                  <div className="p-3 bg-pastel-pink/40 border border-primary-light/40 rounded-2xl text-center">
                    <p className="text-[10px] font-black uppercase tracking-wider text-gray-500">Tài khoản</p>
                    <p className="text-xs font-black text-primary-dark mt-0.5">{resetPasswordState.email}</p>
                  </div>
                )}

                <div>
                  <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 ml-4">
                    Mật khẩu mới
                  </label>
                  <div className="relative">
                    <input
                      type={showNewPasswordReset ? "text" : "password"}
                      name="reset_new_pwd"
                      autoComplete="new-password"
                      required
                      value={newPasswordInputReset}
                      onChange={e => setNewPasswordInputReset(e.target.value)}
                      className="w-full px-5 py-3 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-primary-light focus:bg-white outline-none font-bold transition-all text-sm pr-12"
                      placeholder="Ít nhất 6 ký tự..."
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPasswordReset(!showNewPasswordReset)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-gray-400 hover:text-primary-dark transition-colors focus:outline-none flex items-center justify-center rounded-xl hover:bg-gray-100"
                      title={showNewPasswordReset ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    >
                      {showNewPasswordReset ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 ml-4">
                    Xác nhận mật khẩu mới
                  </label>
                  <div className="relative">
                    <input
                      type={showConfirmNewPasswordReset ? "text" : "password"}
                      name="reset_confirm_pwd"
                      autoComplete="new-password"
                      required
                      value={confirmNewPasswordInputReset}
                      onChange={e => setConfirmNewPasswordInputReset(e.target.value)}
                      className="w-full px-5 py-3 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-primary-light focus:bg-white outline-none font-bold transition-all text-sm pr-12"
                      placeholder="Nhập lại mật khẩu mới..."
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmNewPasswordReset(!showConfirmNewPasswordReset)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-gray-400 hover:text-primary-dark transition-colors focus:outline-none flex items-center justify-center rounded-xl hover:bg-gray-100"
                      title={showConfirmNewPasswordReset ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    >
                      {showConfirmNewPasswordReset ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                </div>

                {authError && (
                  <p className="text-red-500 text-xs font-bold text-center bg-red-50 py-2.5 px-3 rounded-xl border border-red-100">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isSubmittingNewPassword}
                  className="btn-primary w-full py-3.5 text-sm shadow-lg flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isSubmittingNewPassword ? (
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>Lưu mật khẩu mới & Đăng nhập ✨</>
                  )}
                </button>
              </form>
            )}
          </div>
        )}

        {/* ==================== REGISTER FLOW (PHONE -> OTP -> 2X PASSWORD) ==================== */}
        {authMode === 'register' && (
          <div>
            {/* Progress Stepper */}
            <div className="flex items-center justify-center gap-2 mb-5">
              {[
                { key: 'form', step: 1, label: 'Số ĐT' },
                { key: 'verify_otp', step: 2, label: 'Mã OTP' },
                { key: 'set_password', step: 3, label: 'Mật khẩu' }
              ].map((s, idx) => {
                const currentIdx = regStep === 'form' ? 0 : regStep === 'verify_otp' ? 1 : 2;
                const isActive = idx === currentIdx;
                const isDone = idx < currentIdx;
                return (
                  <div key={s.key} className="flex items-center gap-2">
                    <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black transition-all ${
                      isActive ? 'bg-primary-dark text-white shadow-xs' :
                      isDone ? 'bg-emerald-100 text-emerald-700' :
                      'bg-gray-100 text-gray-400'
                    }`}>
                      <span>{isDone ? '✓' : s.step}</span>
                      <span>{s.label}</span>
                    </div>
                    {idx < 2 && <div className={`w-4 h-0.5 rounded-full ${isDone ? 'bg-emerald-400' : 'bg-gray-200'}`} />}
                  </div>
                );
              })}
            </div>

            {regStep === 'form' && (
              <form className="space-y-4" onSubmit={handleRegisterFormSubmit}>
                <div>
                  <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 ml-3">
                    Số điện thoại (SĐT) *
                  </label>
                  <input
                    type="tel"
                    required
                    autoFocus
                    value={loginForm.phone}
                    onChange={e => setLoginForm({ ...loginForm, phone: e.target.value })}
                    className="w-full px-4 py-3.5 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-primary-light focus:bg-white outline-none font-bold transition-all text-sm"
                    placeholder="Nhập số điện thoại (VD: 09xx xxx xxx)"
                  />
                </div>

                {authError && (
                  <div className="bg-red-50 py-2.5 px-3.5 rounded-2xl border border-red-100 text-center">
                    <p className="text-red-600 text-xs font-bold leading-relaxed">{authError}</p>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSendingSmsOtp}
                  className="btn-primary w-full py-3.5 text-sm shadow-lg flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {isSendingSmsOtp ? (
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <Smartphone className="w-4 h-4" /> Gửi mã OTP 📲
                    </>
                  )}
                </button>

                <div className="text-center pt-1">
                  <p className="text-gray-500 font-bold text-xs">
                    Đã có tài khoản?{' '}
                    <span
                      className="text-primary-dark cursor-pointer underline underline-offset-4 font-black"
                      onClick={() => {
                        setAuthError("");
                        setShowPassword(false);
                        setShowConfirmPassword(false);
                        setOtpSimulator(null);
                        setAuthMode('login');
                      }}
                    >
                      Đăng nhập ngay
                    </span>
                  </p>
                </div>
              </form>
            )}

            {regStep === 'verify_otp' && (
              <form className="space-y-4" onSubmit={handleVerifyRegOtp}>
                <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4 text-center">
                  <p className="text-xs text-gray-600 font-medium">
                    Mã OTP 6 số đã được gửi đến Số điện thoại:
                  </p>
                  <p className="text-sm font-black text-primary-dark mt-1">
                    {loginForm.phone}
                  </p>

                  <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-gray-200 text-xs font-bold">
                    <Clock className={`w-3.5 h-3.5 ${regCountdown <= 30 ? 'text-red-500 animate-pulse' : 'text-gray-500'}`} />
                    <span className={regCountdown <= 30 ? 'text-red-600 font-black' : 'text-gray-700'}>
                      {regCountdown > 0 ? `Hiệu lực: ${formatTimer(regCountdown)}` : 'Mã đã hết hạn!'}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 text-center">
                    Nhập mã OTP gồm 6 chữ số
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    autoFocus
                    value={regOtpInput}
                    onChange={e => setRegOtpInput(e.target.value.replace(/\D/g, ''))}
                    className="w-full px-4 py-3.5 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-primary-light focus:bg-white outline-none font-black transition-all text-2xl text-center tracking-[0.4em]"
                    placeholder="••••••"
                  />
                </div>

                {authError && (
                  <div className="bg-red-50 py-2.5 px-3.5 rounded-2xl border border-red-100 text-center">
                    <p className="text-red-600 text-xs font-bold leading-relaxed">{authError}</p>
                  </div>
                )}

                <button
                  type="submit"
                  className="btn-primary w-full py-3.5 text-sm shadow-lg flex items-center justify-center gap-2 cursor-pointer"
                >
                  Xác nhận OTP & Tiếp tục 🔐
                </button>

                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthError("");
                      setOtpSimulator(null);
                      setRegStep('form');
                    }}
                    className="text-xs font-bold text-gray-500 hover:text-primary-dark flex items-center gap-1 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> Đổi số điện thoại
                  </button>

                  <button
                    type="button"
                    disabled={regResendCountdown > 0}
                    onClick={handleSendRegOtp}
                    className="text-xs font-black text-primary-dark hover:underline disabled:opacity-50 disabled:no-underline flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    {regResendCountdown > 0 ? `Gửi lại sau (${regResendCountdown}s)` : 'Gửi lại mã OTP'}
                  </button>
                </div>
              </form>
            )}

            {regStep === 'set_password' && (
              <form className="space-y-3.5" autoComplete="off" onSubmit={handleCompletePhoneRegister}>
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl text-center flex items-center justify-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <p className="text-xs font-bold text-emerald-800">
                    Xác thực OTP thành công cho SĐT <span className="font-black">{loginForm.phone}</span>
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1 ml-3">Họ *</label>
                    <input
                      type="text"
                      required
                      autoFocus
                      value={loginForm.lastName || ""}
                      onChange={e => setLoginForm({ ...loginForm, lastName: e.target.value })}
                      className="w-full px-4 py-3 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-primary-light focus:bg-white outline-none font-bold transition-all text-sm"
                      placeholder="Nguyễn"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1 ml-3">Tên *</label>
                    <input
                      type="text"
                      required
                      value={loginForm.firstName || ""}
                      onChange={e => setLoginForm({ ...loginForm, firstName: e.target.value })}
                      className="w-full px-4 py-3 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-primary-light focus:bg-white outline-none font-bold transition-all text-sm"
                      placeholder="Văn A"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1 ml-3">Mật khẩu *</label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      name="reg_new_password"
                      autoComplete="new-password"
                      required
                      value={loginForm.password}
                      onChange={e => setLoginForm({ ...loginForm, password: e.target.value })}
                      className="w-full px-5 py-3 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-primary-light focus:bg-white outline-none font-bold transition-all text-sm pr-12"
                      placeholder="Nhập mật khẩu (tối thiểu 6 ký tự)..."
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-gray-400 hover:text-primary-dark transition-colors focus:outline-none flex items-center justify-center rounded-xl hover:bg-gray-100"
                      title={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    >
                      {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1 ml-3">Nhập lại mật khẩu *</label>
                  <div className="relative">
                    <input
                      type={showConfirmPassword ? "text" : "password"}
                      name="reg_confirm_password"
                      autoComplete="new-password"
                      required
                      value={loginForm.confirmPassword}
                      onChange={e => setLoginForm({ ...loginForm, confirmPassword: e.target.value })}
                      className="w-full px-5 py-3 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-primary-light focus:bg-white outline-none font-bold transition-all text-sm pr-12"
                      placeholder="Xác nhận lại mật khẩu..."
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-gray-400 hover:text-primary-dark transition-colors focus:outline-none flex items-center justify-center rounded-xl hover:bg-gray-100"
                      title={showConfirmPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    >
                      {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                </div>

                {authError && (
                  <div className="bg-red-50 py-2.5 px-3.5 rounded-2xl border border-red-100 text-center">
                    <p className="text-red-600 text-xs font-bold leading-relaxed">{authError}</p>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isVerifyingRegOtp}
                  className="btn-primary w-full py-3.5 text-sm shadow-lg flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {isVerifyingRegOtp ? (
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>Xác nhận & Hoàn tất đăng ký ✨</>
                  )}
                </button>

                <p className="text-[11px] text-center text-gray-400 font-semibold leading-relaxed">
                  Sau khi đăng ký, bạn có thể bổ sung Gmail để nhận thông báo trong mục Tài khoản.
                </p>
              </form>
            )}
          </div>
        )}

        {/* ==================== LOGIN FLOW ==================== */}
        {authMode === 'login' && (
          <form className="space-y-3.5" autoComplete="off" onSubmit={handleAuth}>
            <div>
              <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 ml-4">
                Số điện thoại hoặc Email
              </label>
              <input
                type="text"
                name="customer_login_identifier"
                autoComplete="off"
                required
                value={loginForm.identifier}
                onChange={e => setLoginForm({ ...loginForm, identifier: e.target.value })}
                className="w-full px-5 py-3.5 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-primary-light focus:bg-white outline-none font-bold transition-all text-sm"
                placeholder="09xx xxx xxx hoặc email..."
              />
            </div>

            <div>
              <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1.5 ml-4">Mật khẩu</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  name="customer_login_secret"
                  autoComplete="new-password"
                  required
                  value={loginForm.password}
                  onChange={e => setLoginForm({ ...loginForm, password: e.target.value })}
                  className="w-full px-5 py-3 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-primary-light focus:bg-white outline-none font-bold transition-all text-sm pr-12"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-gray-400 hover:text-primary-dark transition-colors focus:outline-none flex items-center justify-center rounded-xl hover:bg-gray-100"
                  title={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
              <div className="flex justify-end pt-1.5 pr-2">
                <button
                  type="button"
                  onClick={() => {
                    setAuthError("");
                    setForgotStep('input');
                    setForgotIdentifier(loginForm.identifier || "");
                    setAuthMode('forgot_password');
                  }}
                  className="text-xs font-bold text-gray-500 hover:text-primary-dark transition-colors"
                >
                  Quên mật khẩu?
                </button>
              </div>
            </div>

            {authError && (
              <div className="bg-red-50 py-3 px-3.5 rounded-2xl border border-red-100 flex flex-col gap-1.5 items-center text-center">
                <p className="text-red-600 text-xs font-bold leading-relaxed">
                  {authError}
                </p>
                {(authError.includes('mật khẩu') || authError.includes('khóa') || authError.includes('chính xác')) && (
                  <button
                    type="button"
                    onClick={() => {
                      setAuthError("");
                      setForgotStep('input');
                      setForgotIdentifier(loginForm.identifier || "");
                      setAuthMode('forgot_password');
                    }}
                    className="text-xs font-black text-primary-dark hover:underline flex items-center gap-1 mt-0.5 bg-white py-1 px-3 rounded-xl border border-primary-light/40 shadow-xs"
                  >
                    🔑 Đặt lại mật khẩu qua OTP ngay
                  </button>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={isAuthSubmitting}
              className="btn-primary w-full py-3.5 text-sm shadow-lg cursor-pointer disabled:opacity-60 disabled:cursor-wait flex items-center justify-center gap-2"
            >
              {isAuthSubmitting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Đang đăng nhập...</span>
                </>
              ) : (
                <span>Đăng nhập ngay ✨</span>
              )}
            </button>

            <div className="text-center pt-1">
              <p className="text-gray-500 font-bold text-xs">
                Chưa có tài khoản?{' '}
                <span
                  className="text-primary-dark cursor-pointer ml-1.5 underline underline-offset-4 font-black"
                  onClick={() => {
                    setAuthError("");
                    setShowPassword(false);
                    setShowConfirmPassword(false);
                    setRegStep('form');
                    const prevIdent = (loginForm.identifier || "").trim();
                    const cleanP = prevIdent.replace(/\D/g, '');
                    setLoginForm((prev: any) => ({
                      ...prev,
                      email: "",
                      lastName: "",
                      firstName: "",
                      password: "",
                      confirmPassword: "",
                      phone: !prevIdent.includes('@') && cleanP.length >= 9 ? cleanP : prev.phone
                    }));
                    setAuthMode('register');
                  }}
                >
                  Đăng ký ngay
                </span>
              </p>
            </div>
          </form>
        )}

        {/* GOOGLE SIGN IN BUTTON AT THE BOTTOM - FOR LOGIN AND REGISTER STEP 1 */}
        {(authMode === 'login' || (authMode === 'register' && regStep === 'form')) && (
          <div className="mt-5 pt-4 border-t border-gray-100">
            <button
              type="button"
              disabled={isAuthSubmitting}
              onClick={() => handleGoogleSignIn(authMode === 'register' ? 'register' : 'login')}
              className="w-full py-3 px-4 rounded-2xl border-2 border-gray-200 hover:border-primary-dark/40 bg-white hover:bg-gray-50 flex items-center justify-center gap-2.5 transition-all font-black text-sm text-gray-700 shadow-sm active:scale-98 cursor-pointer disabled:opacity-60 disabled:cursor-wait"
            >
              {isAuthSubmitting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin text-primary-dark" />
                  <span>Đang kết nối Google...</span>
                </>
              ) : (
                <>
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                  </svg>
                  <span>
                    {authMode === 'register'
                      ? 'Đăng ký với Google'
                      : 'Đăng nhập với Google'}
                  </span>
                </>
              )}
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
}
