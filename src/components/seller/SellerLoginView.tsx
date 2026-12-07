import { FormEvent, useState, useEffect } from "react";
import {
  ArrowLeft,
  Store,
  Mail,
  RefreshCw,
  Lock,
  EyeOff,
  Eye,
  Smartphone,
  ShieldCheck,
  Clock,
  CheckCircle2,
  XCircle,
  KeyRound,
  Send,
  ExternalLink
} from "lucide-react";
import { cleanImageUrl } from "../../utils/helpers";
import type { SellerForgotFlowState } from "../../types/sellerPasswordReset";

interface SellerLoginViewProps {
  logoUrl: string;
  user: any;
  currentAuthEmail?: string | null;
  isShopManager: (u: any) => boolean;
  onBackHome: () => void;
  onEnterAdminCenter: () => void;
  onSignOutCustomer: () => Promise<void>;
  showSellerForgot: boolean;
  setShowSellerForgot: (v: boolean) => void;
  sellerForgotSuccess: boolean;
  setSellerForgotSuccess: (v: boolean) => void;
  sellerForgotEmail: string;
  setSellerForgotEmail: (v: string) => void;
  sellerForgotError: string;
  setSellerForgotError: (v: string) => void;
  isSellerForgotLoading: boolean;
  sellerForgotFlow: SellerForgotFlowState;
  onResetSellerForgotFlow: () => void;
  onSellerForgotPassword: (e: FormEvent) => void;
  onAdminSwitchOtpChannel: (channel: 'email' | 'phone') => Promise<void>;
  onAdminVerifyOtp: (otpCode: string) => Promise<void>;
  onAdminResendOtp: () => Promise<void>;
  onAdminSubmitNewPassword: (newPwd: string, confirmPwd: string) => Promise<void>;
  onOpenStaffResetLink: (requestId: string, token: string) => Promise<void>;
  onStaffSubmitNewPassword: (newPwd: string, confirmPwd: string) => Promise<void>;
  sellerEmail: string;
  setSellerEmail: (v: string) => void;
  sellerPassword: string;
  setSellerPassword: (v: string) => void;
  showSellerPassword: boolean;
  setShowSellerPassword: (v: boolean) => void;
  sellerLoginError: string;
  isSellerLoggingIn: boolean;
  onSellerLogin: (e: FormEvent) => void;
  onSellerGoogleLogin: () => void;
}

export function SellerLoginView({
  logoUrl,
  onBackHome,
  showSellerForgot,
  setShowSellerForgot,
  setSellerForgotSuccess,
  sellerForgotEmail,
  setSellerForgotEmail,
  sellerForgotError,
  setSellerForgotError,
  isSellerForgotLoading,
  sellerForgotFlow,
  onResetSellerForgotFlow,
  onSellerForgotPassword,
  onAdminSwitchOtpChannel,
  onAdminVerifyOtp,
  onAdminResendOtp,
  onAdminSubmitNewPassword,
  onOpenStaffResetLink,
  onStaffSubmitNewPassword,
  sellerEmail,
  setSellerEmail,
  sellerPassword,
  setSellerPassword,
  showSellerPassword,
  setShowSellerPassword,
  sellerLoginError,
  isSellerLoggingIn,
  onSellerLogin,
  onSellerGoogleLogin
}: SellerLoginViewProps) {
  const [adminOtpInput, setAdminOtpInput] = useState("");
  const [newPwdInput, setNewPwdInput] = useState("");
  const [confirmPwdInput, setConfirmPwdInput] = useState("");
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [showConfirmNewPwd, setShowConfirmNewPwd] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (sellerForgotFlow.stage !== 'admin_verify_otp') return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [sellerForgotFlow.stage]);

  const clearForgotInputs = () => {
    setAdminOtpInput("");
    setNewPwdInput("");
    setConfirmPwdInput("");
  };

  const handleBackToLogin = (prefillIdentifier?: string) => {
    if (prefillIdentifier) {
      setSellerEmail(prefillIdentifier);
    }
    clearForgotInputs();
    setSellerPassword("");
    setShowSellerForgot(false);
    setSellerForgotSuccess(false);
    setSellerForgotError("");
    onResetSellerForgotFlow();
  };

  return (
    <div className="min-h-screen flex flex-col justify-center items-center py-10 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-[#fff7f9] via-white to-[#fbf7fd] relative">
      <div className="w-full max-w-md mx-auto">
        <div className="mb-6 flex items-center justify-between">
          <button
            onClick={onBackHome}
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-black text-gray-500 hover:text-primary-dark transition-colors px-3 py-1.5 rounded-xl hover:bg-white/80 border border-transparent hover:border-gray-200 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Quay lại trang chủ Shop
          </button>
          <span className="text-[11px] font-bold text-gray-400 uppercase tracking-widest">Kênh Quản Trị</span>
        </div>

        <div className="bg-white rounded-[2.5rem] shadow-2xl border-2 border-primary-light/40 p-6 sm:p-8 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-primary-light/10 rounded-full blur-2xl pointer-events-none" />

          <div className="text-center mb-7">
            <div className="w-16 h-16 bg-white rounded-3xl border-2 border-primary-light p-2 shadow-md mx-auto mb-4 flex items-center justify-center">
              <img
                src={cleanImageUrl(logoUrl)}
                alt="Shop Sinh Viên"
                className="w-full h-full object-contain"
                onError={(e) => ((e.target as HTMLImageElement).src = "https://picsum.photos/seed/hanachibi/200/200")}
              />
            </div>
            <h3 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">KÊNH BÁN HÀNG</h3>
            <p className="text-xs text-gray-500 font-bold mt-1">Đăng nhập tài khoản Quản trị viên & Nhân viên</p>
          </div>

          {showSellerForgot ? (
            <div className="space-y-5">
              {/* BƯỚC 2: NHẬP TÀI KHOẢN CẦN KHÔI PHỤC */}
              {sellerForgotFlow.stage === 'input' && (
                <form onSubmit={onSellerForgotPassword} autoComplete="off" className="space-y-4">
                  <div className="text-left space-y-1">
                    <h4 className="text-base font-black text-gray-800 flex items-center gap-2">
                      <KeyRound className="w-4 h-4 text-primary-dark" />
                      <span>Quên mật khẩu Kênh bán hàng</span>
                    </h4>
                    <p className="text-xs text-gray-500 font-medium leading-relaxed">
                      Nhập <strong>Gmail</strong> hoặc <strong>Số điện thoại</strong> tài khoản cần khôi phục.
                    </p>
                  </div>

                  <div className="space-y-1.5 text-left">
                    <label className="text-xs font-black text-gray-600 uppercase tracking-wider">
                      Gmail hoặc Số điện thoại tài khoản <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        name="seller_forgot_identifier"
                        autoComplete="off"
                        required
                        value={sellerForgotEmail}
                        onChange={(e) => {
                          setSellerForgotEmail(e.target.value);
                          if (sellerForgotError) setSellerForgotError("");
                        }}
                        placeholder="Nhập Gmail hoặc Số điện thoại tài khoản"
                        className="w-full px-4 py-3.5 pl-11 rounded-2xl bg-gray-50 border-2 border-gray-100 text-sm font-bold focus:bg-white focus:border-primary-light outline-none transition-all"
                      />
                      <Mail className="w-5 h-5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    </div>
                  </div>

                  {sellerForgotError && (
                    <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-600 text-xs font-bold text-center">
                      {sellerForgotError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isSellerForgotLoading}
                    className="w-full btn-primary py-4 rounded-2xl text-sm font-black shadow-lg shadow-primary/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {isSellerForgotLoading ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    <span>Tiếp tục xác thực</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleBackToLogin()}
                    className="w-full py-2 text-xs font-bold text-gray-500 hover:text-gray-800 transition-colors text-center cursor-pointer"
                  >
                    ← Quay lại Đăng nhập
                  </button>
                </form>
              )}

              {/* ADMIN FLOW - XÁC THỰC OTP QUA GMAIL / SĐT ĐÃ ĐĂNG KÝ */}
              {sellerForgotFlow.stage === 'admin_verify_otp' && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void onAdminVerifyOtp(adminOtpInput);
                  }}
                  autoComplete="off"
                  className="space-y-4"
                >
                  <div className="p-3.5 rounded-2xl bg-purple-50 border border-purple-200 space-y-1.5 text-left">
                    <div className="flex items-center gap-2 text-xs font-black text-purple-900">
                      <ShieldCheck className="w-4 h-4 text-purple-600 shrink-0" />
                      <span>Xác thực tài khoản Quản trị viên (Admin)</span>
                    </div>
                    <p className="text-xs text-purple-800 font-medium leading-relaxed">
                      Hệ thống đã gửi thông báo xác thực OTP đến{' '}
                      <strong>{sellerForgotFlow.channel === 'phone' ? 'SĐT' : 'Gmail'}</strong> Admin đã đăng ký:{' '}
                      <strong className="font-mono">{sellerForgotFlow.target}</strong>.
                    </p>
                    {sellerForgotFlow.resetEmailTriggered && (
                      <p className="text-[11px] text-purple-700">
                        Ngoài ra, liên kết đặt lại mật khẩu cũng đã được gửi về hộp thư Gmail của Admin.
                      </p>
                    )}
                  </div>

                  {sellerForgotFlow.adminEmail && sellerForgotFlow.adminPhone && (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={isSellerForgotLoading}
                        onClick={() => {
                          setAdminOtpInput("");
                          void onAdminSwitchOtpChannel('email');
                        }}
                        className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                          sellerForgotFlow.channel === 'email'
                            ? 'bg-primary-dark text-white border-primary-dark'
                            : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                        }`}
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>Qua Gmail</span>
                      </button>
                      <button
                        type="button"
                        disabled={isSellerForgotLoading}
                        onClick={() => {
                          setAdminOtpInput("");
                          void onAdminSwitchOtpChannel('phone');
                        }}
                        className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                          sellerForgotFlow.channel === 'phone'
                            ? 'bg-primary-dark text-white border-primary-dark'
                            : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                        }`}
                      >
                        <Smartphone className="w-3.5 h-3.5" />
                        <span>Qua SĐT</span>
                      </button>
                    </div>
                  )}

                  {sellerForgotFlow.simulatedNotice && sellerForgotFlow.simulatedNotice.channel === 'phone' && (
                    <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-left space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-black text-amber-900 flex items-center gap-1.5">
                          <Smartphone className="w-3.5 h-3.5" />
                          <span>Thông báo SMS gửi Admin (Giả lập)</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setAdminOtpInput(sellerForgotFlow.simulatedNotice!.code)}
                          className="text-[11px] font-black text-amber-800 hover:underline cursor-pointer"
                        >
                          Điền nhanh mã
                        </button>
                      </div>
                      <p className="text-[11px] text-amber-800 leading-relaxed">
                        {sellerForgotFlow.simulatedNotice.message}
                      </p>
                      <div className="px-3 py-1.5 rounded-xl bg-white border border-amber-200 text-center font-mono text-lg font-black tracking-[0.25em] text-primary-dark">
                        {sellerForgotFlow.simulatedNotice.code}
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5 text-left">
                    <label className="text-xs font-black text-gray-600 uppercase tracking-wider">
                      Nhập mã xác thực 6 chữ số
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={adminOtpInput}
                      onChange={(e) => {
                        setAdminOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                        if (sellerForgotError) setSellerForgotError("");
                      }}
                      placeholder="••••••"
                      className="w-full px-4 py-3.5 rounded-2xl bg-gray-50 border-2 border-gray-100 text-center font-mono text-lg font-black tracking-[0.35em] focus:bg-white focus:border-primary-light outline-none transition-all"
                    />
                  </div>

                  {sellerForgotError && (
                    <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-600 text-xs font-bold text-center">
                      {sellerForgotError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isSellerForgotLoading || adminOtpInput.length !== 6}
                    className="w-full btn-primary py-3.5 rounded-2xl text-sm font-black shadow-lg shadow-primary/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {isSellerForgotLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                    <span>Xác nhận OTP Admin</span>
                  </button>

                  <div className="flex items-center justify-between text-xs font-bold pt-1">
                    <button
                      type="button"
                      onClick={() => handleBackToLogin()}
                      className="text-gray-500 hover:text-gray-800 cursor-pointer"
                    >
                      ← Quay lại
                    </button>
                    {(() => {
                      const waitSec = Math.max(0, Math.ceil((sellerForgotFlow.resendAvailableAt - nowMs) / 1000));
                      return (
                        <button
                          type="button"
                          disabled={waitSec > 0 || isSellerForgotLoading}
                          onClick={() => void onAdminResendOtp()}
                          className="text-primary-dark hover:underline disabled:opacity-50 disabled:no-underline cursor-pointer"
                        >
                          {waitSec > 0 ? `Gửi lại OTP (${waitSec}s)` : 'Gửi lại mã OTP'}
                        </button>
                      );
                    })()}
                  </div>
                </form>
              )}

              {/* ADMIN FLOW - ĐẶT MẬT KHẨU MỚI */}
              {sellerForgotFlow.stage === 'admin_new_password' && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void onAdminSubmitNewPassword(newPwdInput, confirmPwdInput);
                  }}
                  autoComplete="off"
                  className="space-y-4"
                >
                  <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Đã xác thực Admin! Vui lòng đặt mật khẩu mới.</span>
                  </div>

                  <div className="space-y-1.5 text-left">
                    <label className="text-xs font-black text-gray-600 uppercase tracking-wider">Mật khẩu mới</label>
                    <div className="relative">
                      <input
                        type={showNewPwd ? "text" : "password"}
                        required
                        minLength={6}
                        value={newPwdInput}
                        onChange={(e) => setNewPwdInput(e.target.value)}
                        placeholder="Tối thiểu 6 ký tự"
                        className="w-full px-4 py-3.5 pl-11 pr-11 rounded-2xl bg-gray-50 border-2 border-gray-100 text-sm font-bold focus:bg-white focus:border-primary-light outline-none"
                      />
                      <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <button
                        type="button"
                        onClick={() => setShowNewPwd((v) => !v)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                      >
                        {showNewPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5 text-left">
                    <label className="text-xs font-black text-gray-600 uppercase tracking-wider">Nhập lại mật khẩu mới</label>
                    <div className="relative">
                      <input
                        type={showConfirmNewPwd ? "text" : "password"}
                        required
                        minLength={6}
                        value={confirmPwdInput}
                        onChange={(e) => setConfirmPwdInput(e.target.value)}
                        placeholder="Nhập lại mật khẩu mới"
                        className="w-full px-4 py-3.5 pl-11 pr-11 rounded-2xl bg-gray-50 border-2 border-gray-100 text-sm font-bold focus:bg-white focus:border-primary-light outline-none"
                      />
                      <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <button
                        type="button"
                        onClick={() => setShowConfirmNewPwd((v) => !v)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                      >
                        {showConfirmNewPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {sellerForgotError && (
                    <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-600 text-xs font-bold text-center">
                      {sellerForgotError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isSellerForgotLoading}
                    className="w-full btn-primary py-3.5 rounded-2xl text-sm font-black shadow-lg flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {isSellerForgotLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                    <span>Lưu mật khẩu Admin mới</span>
                  </button>
                </form>
              )}

              {/* ADMIN FLOW - HOÀN TẤT */}
              {sellerForgotFlow.stage === 'admin_done' && (
                <div className="p-5 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-900 text-xs font-bold leading-relaxed text-center space-y-3">
                  <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                  <p className="text-sm font-black">Đặt lại mật khẩu Admin thành công!</p>
                  <p>{sellerForgotFlow.message}</p>
                  <button
                    type="button"
                    onClick={() => handleBackToLogin(sellerForgotFlow.loginIdentifier)}
                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black text-xs transition-colors cursor-pointer"
                  >
                    Quay lại Đăng nhập ngay
                  </button>
                </div>
              )}

              {/* STAFF FLOW - BƯỚC 3 & 4 & 5: CHỜ ADMIN PHÊ DUYỆT & NHẬN LIÊN KẾT ĐẶT LẠI MẬT KHẨU */}
              {sellerForgotFlow.stage === 'staff_pending_approval' && (() => {
                const req = sellerForgotFlow.requestDoc;
                const status = req?.status || 'pending';

                return (
                  <div className="space-y-4">
                    {/* Thanh tiến trình 3 giai đoạn phía nhân viên */}
                    <div className="grid grid-cols-3 gap-1.5 text-[10px] font-black">
                      <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-center">
                        1. Gửi yêu cầu ✓
                      </div>
                      <div
                        className={`p-2 rounded-xl border text-center ${
                          status === 'approved' || status === 'completed'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : status === 'rejected'
                            ? 'bg-red-50 border-red-200 text-red-700'
                            : 'bg-amber-50 border-amber-300 text-amber-800'
                        }`}
                      >
                        {status === 'approved' || status === 'completed'
                          ? '2. Admin đã duyệt ✓'
                          : status === 'rejected'
                          ? '2. Bị từ chối ✕'
                          : '2. Chờ Admin duyệt'}
                      </div>
                      <div
                        className={`p-2 rounded-xl border text-center ${
                          status === 'approved'
                            ? 'bg-teal-50 border-teal-300 text-teal-800'
                            : 'bg-gray-50 border-gray-200 text-gray-400'
                        }`}
                      >
                        3. Nhận link đổi MK
                      </div>
                    </div>

                    {status === 'pending' && (
                      <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-2.5 text-left">
                        <div className="flex items-center gap-2 text-amber-900 font-black text-xs">
                          <Clock className="w-4 h-4 text-amber-600 animate-pulse shrink-0" />
                          <span>Đã gửi yêu cầu khôi phục mật khẩu đến Admin</span>
                        </div>
                        <p className="text-xs text-amber-800 leading-relaxed">
                          Tài khoản yêu cầu khôi phục:{' '}
                          <strong className="font-mono text-amber-950">{sellerForgotFlow.identifierEntered}</strong>.
                        </p>
                        <p className="text-[11px] text-amber-700 leading-relaxed">
                          Admin sẽ vào trang quản trị kiểm tra và xác minh đúng nhân viên của shop trước khi hệ thống gửi liên kết đặt lại mật khẩu. Vui lòng giữ màn hình này hoặc quay lại sau khi Admin phê duyệt.
                        </p>
                      </div>
                    )}

                    {status === 'rejected' && (
                      <div className="p-4 rounded-2xl bg-red-50 border border-red-200 space-y-2 text-left">
                        <div className="flex items-center gap-2 text-red-700 font-black text-xs">
                          <XCircle className="w-4 h-4 text-red-600 shrink-0" />
                          <span>Yêu cầu khôi phục mật khẩu đã bị Từ chối</span>
                        </div>
                        <p className="text-xs text-red-700 leading-relaxed">
                          {req?.rejectionReason || 'Quản trị viên phát hiện dấu hiệu giả mạo hoặc không xác nhận được danh tính nhân viên.'}
                        </p>
                      </div>
                    )}

                    {status === 'approved' && req && (
                      <div className="space-y-3">
                        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-1.5 text-left">
                          <div className="flex items-center gap-2 text-emerald-900 font-black text-xs">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span>Admin đã phê duyệt yêu cầu khôi phục mật khẩu!</span>
                          </div>
                          <p className="text-xs text-emerald-800 leading-relaxed">
                            Hệ thống đã gửi liên kết đặt lại mật khẩu đến{' '}
                            <strong>{req.deliveryChannel === 'phone' ? 'Số điện thoại (Giả lập)' : 'Gmail'}</strong> đã xác thực của nhân viên:{' '}
                            <strong className="font-mono">{req.deliveryTarget}</strong>.
                          </p>
                        </div>

                        {req.simulatedDelivery && req.simulatedDelivery.channel === 'phone' ? (
                          <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200 text-left space-y-2.5">
                            <div className="flex items-center gap-2 text-xs font-black text-sky-900">
                              <Smartphone className="w-4 h-4 text-sky-600 shrink-0" />
                              <span>Tin nhắn SMS đến SĐT nhân viên (Giả lập)</span>
                            </div>
                            <p className="text-[11px] text-sky-900 bg-white/80 p-2.5 rounded-xl border border-sky-100 leading-relaxed break-all">
                              {req.simulatedDelivery.message}
                            </p>
                            {req.resetToken && (
                              <button
                                type="button"
                                onClick={() => void onOpenStaffResetLink(req.id, req.resetToken!)}
                                className="w-full py-2.5 px-4 bg-[#00bfa5] hover:bg-[#00ab94] text-white rounded-xl font-black text-xs flex items-center justify-center gap-2 shadow-sm cursor-pointer transition"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                                <span>Mở liên kết đặt lại mật khẩu ngay</span>
                              </button>
                            )}
                          </div>
                        ) : (
                          req.resetToken && (
                            <div className="p-3.5 rounded-2xl bg-teal-50 border border-teal-200 text-left space-y-2">
                              <p className="text-xs font-bold text-teal-900">
                                Vui lòng kiểm tra hộp thư Gmail <strong>{req.deliveryTarget}</strong> và nhấn vào liên kết đặt lại mật khẩu.
                              </p>
                              <button
                                type="button"
                                onClick={() => void onOpenStaffResetLink(req.id, req.resetToken!)}
                                className="w-full py-2.5 px-4 bg-[#00bfa5] hover:bg-[#00ab94] text-white rounded-xl font-black text-xs flex items-center justify-center gap-2 shadow-sm cursor-pointer transition"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                                <span>Mở liên kết đặt lại mật khẩu</span>
                              </button>
                            </div>
                          )
                        )}
                      </div>
                    )}

                    {status === 'completed' && (
                      <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-2">
                        <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                        <p className="text-xs font-black text-emerald-900">
                          Liên kết đặt lại mật khẩu này đã được sử dụng thành công.
                        </p>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-1">
                      <button
                        type="button"
                        onClick={() => handleBackToLogin()}
                        className="text-xs font-bold text-gray-500 hover:text-gray-800 cursor-pointer"
                      >
                        ← Quay lại Đăng nhập
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          clearForgotInputs();
                          onResetSellerForgotFlow();
                        }}
                        className="text-xs font-bold text-primary-dark hover:underline cursor-pointer"
                      >
                        Gửi yêu cầu mới
                      </button>
                    </div>
                  </div>
                );
              })()}

              {/* STAFF FLOW - BƯỚC 5: ĐẶT MẬT KHẨU MỚI SAU KHI MỞ LIÊN KẾT */}
              {sellerForgotFlow.stage === 'staff_new_password' && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void onStaffSubmitNewPassword(newPwdInput, confirmPwdInput);
                  }}
                  autoComplete="off"
                  className="space-y-4"
                >
                  <div className="p-3.5 rounded-2xl bg-teal-50 border border-teal-200 text-left space-y-1">
                    <div className="flex items-center gap-2 text-xs font-black text-teal-900">
                      <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
                      <span>Đặt lại mật khẩu Nhân viên</span>
                    </div>
                    <p className="text-xs text-teal-800 font-medium">
                      Tài khoản: <strong>{sellerForgotFlow.staffName || 'Nhân viên'}</strong>
                      {sellerForgotFlow.staffCode ? ` (${sellerForgotFlow.staffCode})` : ''} •{' '}
                      <span className="font-mono">{sellerForgotFlow.loginIdentifier}</span>
                    </p>
                  </div>

                  <div className="space-y-1.5 text-left">
                    <label className="text-xs font-black text-gray-600 uppercase tracking-wider">Mật khẩu mới</label>
                    <div className="relative">
                      <input
                        type={showNewPwd ? "text" : "password"}
                        required
                        minLength={6}
                        value={newPwdInput}
                        onChange={(e) => setNewPwdInput(e.target.value)}
                        placeholder="Tối thiểu 6 ký tự"
                        className="w-full px-4 py-3.5 pl-11 pr-11 rounded-2xl bg-gray-50 border-2 border-gray-100 text-sm font-bold focus:bg-white focus:border-primary-light outline-none"
                      />
                      <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <button
                        type="button"
                        onClick={() => setShowNewPwd((v) => !v)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                      >
                        {showNewPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5 text-left">
                    <label className="text-xs font-black text-gray-600 uppercase tracking-wider">Nhập lại mật khẩu mới</label>
                    <div className="relative">
                      <input
                        type={showConfirmNewPwd ? "text" : "password"}
                        required
                        minLength={6}
                        value={confirmPwdInput}
                        onChange={(e) => setConfirmPwdInput(e.target.value)}
                        placeholder="Nhập lại mật khẩu mới"
                        className="w-full px-4 py-3.5 pl-11 pr-11 rounded-2xl bg-gray-50 border-2 border-gray-100 text-sm font-bold focus:bg-white focus:border-primary-light outline-none"
                      />
                      <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <button
                        type="button"
                        onClick={() => setShowConfirmNewPwd((v) => !v)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                      >
                        {showConfirmNewPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {sellerForgotError && (
                    <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-600 text-xs font-bold text-center">
                      {sellerForgotError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isSellerForgotLoading}
                    className="w-full btn-primary py-3.5 rounded-2xl text-sm font-black shadow-lg flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {isSellerForgotLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                    <span>Xác nhận đặt mật khẩu mới</span>
                  </button>
                </form>
              )}

              {/* STAFF FLOW - HOÀN TẤT */}
              {sellerForgotFlow.stage === 'staff_done' && (
                <div className="p-5 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-900 text-xs font-bold leading-relaxed text-center space-y-3">
                  <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                  <p className="text-sm font-black">Đổi mật khẩu nhân viên thành công!</p>
                  <p>{sellerForgotFlow.message}</p>
                  <button
                    type="button"
                    onClick={() => handleBackToLogin(sellerForgotFlow.loginIdentifier)}
                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black text-xs transition-colors cursor-pointer"
                  >
                    Đăng nhập ngay với mật khẩu mới
                  </button>
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={onSellerLogin} autoComplete="off" className="space-y-5">
              <div className="space-y-1.5 text-left">
                <label className="text-xs font-black text-gray-700 uppercase tracking-wider">Email hoặc Số điện thoại</label>
                <div className="relative">
                  <input
                    type="text"
                    name="seller_account_identifier"
                    autoComplete="off"
                    required
                    value={sellerEmail}
                    onChange={(e) => setSellerEmail(e.target.value)}
                    placeholder="Điền SĐT hoặc Email nhân viên"
                    className="w-full px-4 py-3.5 pl-11 rounded-2xl bg-gray-50 border-2 border-gray-100 text-sm font-bold focus:bg-white focus:border-primary-light outline-none transition-all"
                  />
                  <Mail className="w-5 h-5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              <div className="space-y-1.5 text-left">
                <label className="text-xs font-black text-gray-700 uppercase tracking-wider">Mật khẩu</label>
                <div className="relative">
                  <input
                    type={showSellerPassword ? "text" : "password"}
                    name="seller_account_secret"
                    autoComplete="new-password"
                    required
                    value={sellerPassword}
                    onChange={(e) => setSellerPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-4 py-3.5 pl-11 pr-11 rounded-2xl bg-gray-50 border-2 border-gray-100 text-sm font-bold focus:bg-white focus:border-primary-light outline-none transition-all"
                  />
                  <Lock className="w-5 h-5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <button
                    type="button"
                    onClick={() => setShowSellerPassword(!showSellerPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                  >
                    {showSellerPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      clearForgotInputs();
                      setShowSellerForgot(true);
                      setSellerForgotEmail(sellerEmail);
                      setSellerForgotError("");
                      setSellerForgotSuccess(false);
                      onResetSellerForgotFlow();
                    }}
                    className="text-xs font-black text-primary-dark hover:underline transition-all cursor-pointer"
                  >
                    Quên mật khẩu?
                  </button>
                </div>
              </div>

              {sellerLoginError && (
                <div
                  role="alert"
                  className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-red-600 text-xs font-bold text-center leading-relaxed"
                >
                  {sellerLoginError}
                </div>
              )}

              <button
                type="submit"
                disabled={isSellerLoggingIn}
                className="w-full btn-primary py-4 rounded-2xl text-base font-black shadow-xl shadow-primary/20 flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-[0.98]"
              >
                {isSellerLoggingIn ? (
                  <>
                    <RefreshCw className="w-5 h-5 animate-spin" /> Đang xác thực...
                  </>
                ) : (
                  <>
                    <Store className="w-5 h-5" /> Đăng nhập Kênh bán hàng ✨
                  </>
                )}
              </button>

              <div className="relative flex py-1 items-center">
                <div className="flex-grow border-t border-gray-200"></div>
                <span className="flex-shrink mx-3 text-xs font-bold text-gray-400">hoặc</span>
                <div className="flex-grow border-t border-gray-200"></div>
              </div>

              <button
                type="button"
                onClick={onSellerGoogleLogin}
                disabled={isSellerLoggingIn}
                className="w-full py-3.5 px-4 bg-white hover:bg-gray-50 border-2 border-gray-200 rounded-2xl font-bold text-xs text-gray-700 flex items-center justify-center gap-2.5 transition-all cursor-pointer shadow-xs active:scale-[0.98]"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                </svg>
                <span>Đăng nhập nhanh bằng Google </span>
              </button>

              <div className="pt-2 text-center text-xs text-gray-400 font-medium">
                Hệ thống tự động xác định vai trò <strong className="text-gray-700">Quản trị viên</strong> hoặc <strong className="text-gray-700">Nhân viên</strong> sau khi đăng nhập.
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
