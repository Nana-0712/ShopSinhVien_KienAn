import { lazy, Suspense, type Dispatch, type SetStateAction } from "react";
import { User, X, Award, MapPin, KeyRound, Plus, Trash2, Eye, EyeOff, Smartphone, Clock, Copy, Zap, Lock } from "lucide-react";
import { motion, AnimatePresence } from "../../lib/motion";
import { getBirthdayEditEligibility, type CoinSettings } from "../../utils/coinsAndGreetings";

const CustomerTierView = lazy(() => import("../CustomerTierView").then(m => ({ default: m.CustomerTierView })));

const PanelLoadingFallback = () => (
  <div className="bg-white rounded-3xl border border-pink-100 p-12 flex flex-col items-center justify-center gap-3 text-center shadow-xs">
    <div className="w-10 h-10 border-4 border-pink-200 border-t-pink-500 rounded-full animate-spin" />
    <p className="text-xs font-bold text-gray-500">Đang tải phân hệ...</p>
  </div>
);

interface UserProfileAndAddressModalsProps {
  showUserProfileModal: boolean;
  setShowUserProfileModal: Dispatch<SetStateAction<boolean>>;
  user: any;
  orders: any[];
  isGoogleOnlyUser: boolean;
  isPhoneRegisteredUser: boolean;
  hasPasswordProvider: boolean;
  userProfileTab: 'info' | 'addresses' | 'password' | 'tier';
  setUserProfileTab: Dispatch<SetStateAction<'info' | 'addresses' | 'password' | 'tier'>>;
  profileLastNameInput: string;
  setProfileLastNameInput: Dispatch<SetStateAction<string>>;
  profileFirstNameInput: string;
  setProfileFirstNameInput: Dispatch<SetStateAction<string>>;
  profileEmailInput: string;
  setProfileEmailInput: Dispatch<SetStateAction<string>>;
  profilePhoneInput: string;
  setProfilePhoneInput: Dispatch<SetStateAction<string>>;
  profileBirthdayInput: string;
  setProfileBirthdayInput: Dispatch<SetStateAction<string>>;
  handleUpdateProfile: () => void;
  onOpenAddAddressModal: () => void;
  handleSetDefaultAddress: (id: any) => void;
  handleDeleteAddress: (id: any) => void;
  showOldPassword: boolean;
  setShowOldPassword: Dispatch<SetStateAction<boolean>>;
  oldPasswordInput: string;
  setOldPasswordInput: Dispatch<SetStateAction<string>>;
  handleSendResetPasswordFromProfile: () => void;
  showNewPasswordProfile: boolean;
  setShowNewPasswordProfile: Dispatch<SetStateAction<boolean>>;
  newPasswordInput: string;
  setNewPasswordInput: Dispatch<SetStateAction<string>>;
  showConfirmNewPasswordProfile: boolean;
  setShowConfirmNewPasswordProfile: Dispatch<SetStateAction<boolean>>;
  confirmNewPasswordInput: string;
  setConfirmNewPasswordInput: Dispatch<SetStateAction<string>>;
  handleChangePassword: () => void;
  changePwdOtpInput: string;
  setChangePwdOtpInput: Dispatch<SetStateAction<string>>;
  changePwdOtpSent: boolean;
  changePwdOtpCountdown: number;
  changePwdResendCountdown: number;
  isSendingChangePwdOtp: boolean;
  isChangingPassword: boolean;
  handleSendChangePwdOtp: () => void;
  changePwdOtpSimulator: { show: boolean; target: string; code: string; message: string } | null;
  setChangePwdOtpSimulator: Dispatch<SetStateAction<{ show: boolean; target: string; code: string; message: string } | null>>;
  showAlert: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  showAddAddressModal: boolean;
  setShowAddAddressModal: Dispatch<SetStateAction<boolean>>;
  newAddressForm: any;
  setNewAddressForm: Dispatch<SetStateAction<any>>;
  loadingLocations: { p: boolean; d: boolean; w: boolean };
  provinces: any[];
  loadingNewAddrLocations: { d: boolean; w: boolean };
  newAddrDistricts: any[];
  newAddrWards: any[];
  handleAddNewAddress: () => void;
  coinSettings?: CoinSettings;
}

export function UserProfileAndAddressModals({
  showUserProfileModal,
  setShowUserProfileModal,
  user,
  orders,
  isGoogleOnlyUser,
  isPhoneRegisteredUser,
  hasPasswordProvider,
  userProfileTab,
  setUserProfileTab,
  profileLastNameInput,
  setProfileLastNameInput,
  profileFirstNameInput,
  setProfileFirstNameInput,
  profileEmailInput,
  setProfileEmailInput,
  profilePhoneInput,
  setProfilePhoneInput,
  profileBirthdayInput,
  setProfileBirthdayInput,
  handleUpdateProfile,
  onOpenAddAddressModal,
  handleSetDefaultAddress,
  handleDeleteAddress,
  showOldPassword,
  setShowOldPassword,
  oldPasswordInput,
  setOldPasswordInput,
  handleSendResetPasswordFromProfile,
  showNewPasswordProfile,
  setShowNewPasswordProfile,
  newPasswordInput,
  setNewPasswordInput,
  showConfirmNewPasswordProfile,
  setShowConfirmNewPasswordProfile,
  confirmNewPasswordInput,
  setConfirmNewPasswordInput,
  handleChangePassword,
  changePwdOtpInput,
  setChangePwdOtpInput,
  changePwdOtpSent,
  changePwdOtpCountdown,
  changePwdResendCountdown,
  isSendingChangePwdOtp,
  isChangingPassword,
  handleSendChangePwdOtp,
  changePwdOtpSimulator,
  setChangePwdOtpSimulator,
  showAlert,
  showAddAddressModal,
  setShowAddAddressModal,
  newAddressForm,
  setNewAddressForm,
  loadingLocations,
  provinces,
  loadingNewAddrLocations,
  newAddrDistricts,
  newAddrWards,
  handleAddNewAddress,
  coinSettings
}: UserProfileAndAddressModalsProps) {
  const birthdayEligibility = getBirthdayEditEligibility(user);
  const isBirthdayLocked = Boolean(user && !birthdayEligibility.canEdit);

  return (
    <>
      {/* User Profile Modal */}
      <AnimatePresence>
        {showUserProfileModal && user && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowUserProfileModal(false)} className="absolute inset-0 bg-black/60 backdrop-blur-md" />
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative bg-white w-full max-w-2xl rounded-[3rem] shadow-2xl overflow-hidden flex flex-col h-[650px] max-h-[90vh]"
            >
              <div className="p-8 pb-4 flex justify-between items-center border-b border-gray-100">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-primary-light/20 flex items-center justify-center text-primary-dark font-black">
                    <User className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-gray-900">Thông tin người dùng 🐾</h3>
                    <p className="text-xs text-gray-400 font-bold">
                      {(() => {
                        const rawE = (user.email || "").toLowerCase().trim();
                        const isSynthetic = rawE.endsWith("@phone.hanachibi.vn") || rawE.endsWith("@phone.shopsinhvien.vn") || rawE.endsWith("@staff.shopsinhvien.vn");
                        if (user.customEmail) return user.customEmail;
                        if (!isSynthetic && user.email) return user.email;
                        return user.phone ? `SĐT: ${user.phone}` : 'Tài khoản Số điện thoại';
                      })()}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowUserProfileModal(false)}
                  className="p-2 bg-gray-100 hover:bg-gray-200 rounded-full text-gray-500 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex border-b border-gray-100 px-8 gap-2 overflow-x-auto custom-scrollbar bg-gray-50/50 py-2">
                {[
                  { id: 'info', label: 'Tài khoản', icon: User },
                  { id: 'tier', label: 'Hạng thành viên', icon: Award },
                  { id: 'addresses', label: 'Sổ địa chỉ', icon: MapPin },
                  { id: 'password', label: 'Mật khẩu', icon: KeyRound }
                ].filter(tab => {
                  const isSellerAdminSession = user?.role === 'admin' && user?.portalMode !== 'customer';
                  if (isSellerAdminSession) {
                    return tab.id !== 'addresses';
                  }
                  if (isGoogleOnlyUser && tab.id === 'password') {
                    return false;
                  }
                  return true;
                }).map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => setUserProfileTab(tab.id as any)}
                    className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 whitespace-nowrap transition-all ${userProfileTab === tab.id ? 'bg-primary-dark text-white shadow-sm' : 'text-gray-500 hover:text-gray-800 hover:bg-gray-100'}`}
                  >
                    <tab.icon className="w-4 h-4" />
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="p-8 flex-grow overflow-y-auto custom-scrollbar space-y-6">
                {userProfileTab === 'tier' && (
                  <div className="py-2">
                    <Suspense fallback={<PanelLoadingFallback />}>
                      <CustomerTierView user={user} orders={orders} coinSettings={coinSettings} />
                    </Suspense>
                  </div>
                )}

                {userProfileTab === 'info' && (
                  <div className="space-y-6">
                    <div className="flex flex-col sm:flex-row items-center gap-6 p-6 bg-primary-light/10 rounded-3xl border border-primary-light/30">
                      <div className="relative group">
                        <img
                          src={user.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(user.email || user.phone || user.uid || 'user')}`}
                          alt="Avatar"
                          className="w-24 h-24 rounded-full object-cover border-4 border-white shadow-md"
                        />
                      </div>
                      <div className="text-center sm:text-left space-y-2 flex-grow">
                        <h4 className="text-lg font-black text-gray-900">
                          {user.name || ((user?.role === 'admin' && user?.portalMode !== 'customer') ? "Quản trị viên" : "Khách hàng thân thiết")}
                        </h4>
                        <div className="flex flex-wrap gap-2 justify-center sm:justify-start text-xs font-bold">
                          {(user?.role === 'admin' && user?.portalMode !== 'customer') ? (
                            <span className="px-3 py-1 bg-primary-dark text-white rounded-full text-xs font-black shadow-sm flex items-center gap-1.5">
                              🛡️ Quản trị viên hệ thống
                            </span>
                          ) : (
                            <span className="px-3 py-1 bg-white rounded-full text-amber-500 shadow-sm border border-amber-200">
                              ⭐ Xu tích lũy: {user.coins || 0}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-4">
                      {isGoogleOnlyUser && !(user?.role === 'admin' && user?.portalMode !== 'customer') ? (
                        <div className="space-y-1.5">
                          <label className="text-xs font-black text-gray-500 uppercase tracking-widest ml-1">Tên tài khoản</label>
                          <input
                            disabled
                            value={user.name || ""}
                            className="w-full px-5 py-3.5 rounded-2xl bg-gray-100 border border-gray-200 text-gray-600 font-bold text-sm cursor-not-allowed"
                          />
                          <p className="text-[10px] text-gray-400 ml-1 italic">
                            * Tên tài khoản được lấy trực tiếp từ Google và không thể chỉnh sửa
                          </p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="space-y-1">
                            <label className="text-xs font-black text-gray-500 uppercase tracking-widest ml-1">Họ</label>
                            <input
                              value={profileLastNameInput}
                              onChange={e => setProfileLastNameInput(e.target.value)}
                              className="w-full px-5 py-3.5 rounded-2xl bg-gray-50 border border-gray-200 focus:border-primary-dark focus:bg-white outline-none font-bold text-sm"
                              placeholder="Nhập họ..."
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-xs font-black text-gray-500 uppercase tracking-widest ml-1">Tên</label>
                            <input
                              value={profileFirstNameInput}
                              onChange={e => setProfileFirstNameInput(e.target.value)}
                              className="w-full px-5 py-3.5 rounded-2xl bg-gray-50 border border-gray-200 focus:border-primary-dark focus:bg-white outline-none font-bold text-sm"
                              placeholder="Nhập tên..."
                            />
                          </div>
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <label className="text-xs font-black text-gray-500 uppercase tracking-widest ml-1">
                          {(!isGoogleOnlyUser && isPhoneRegisteredUser)
                            ? 'Gmail nhận thông báo & liên hệ (không bắt buộc)'
                            : 'Email'}
                        </label>
                        {(!isGoogleOnlyUser && isPhoneRegisteredUser) ? (
                          <>
                            <input
                              type="email"
                              value={profileEmailInput}
                              onChange={e => setProfileEmailInput(e.target.value)}
                              className="w-full px-5 py-3.5 rounded-2xl bg-gray-50 border border-gray-200 focus:border-primary-dark focus:bg-white outline-none font-bold text-sm"
                              placeholder="Nhập Gmail để nhận thông báo đơn hàng (không bắt buộc)..."
                            />
                            <div className="p-2.5 rounded-xl bg-amber-50/90 border border-amber-200/80 text-[11px] text-amber-900 font-semibold leading-relaxed">
                              <span className="font-black">Lưu ý:</span> Gmail này <span className="font-black">chỉ dùng để nhận thông báo hoặc liên hệ</span>, không phải thông tin định danh đăng nhập và <span className="font-black">không liên kết với tài khoản Google khác</span> (tài khoản này vẫn đăng nhập bằng Số điện thoại).
                            </div>
                          </>
                        ) : (
                          <>
                            <input
                              disabled
                              value={user.email || ""}
                              className="w-full px-5 py-3.5 rounded-2xl bg-gray-100 border border-gray-200 text-gray-500 font-bold text-sm cursor-not-allowed"
                            />
                            <p className="text-[10px] text-gray-400 ml-1 italic">
                              {isGoogleOnlyUser
                                ? '* Tài khoản đăng nhập trực tiếp bằng Gmail'
                                : '* Email đăng ký tài khoản không thể thay đổi'}
                            </p>
                          </>
                        )}
                      </div>

                      <div className={`grid grid-cols-1 ${isGoogleOnlyUser ? '' : 'sm:grid-cols-2'} gap-4`}>
                        {!isGoogleOnlyUser && (
                          <div className="space-y-1">
                            <label className="text-xs font-black text-gray-500 uppercase tracking-widest ml-1">Số điện thoại (Sđt)</label>
                            <input
                              type="tel"
                              value={profilePhoneInput}
                              onChange={e => setProfilePhoneInput(e.target.value)}
                              className="w-full px-5 py-3.5 rounded-2xl bg-gray-50 border border-gray-200 focus:border-primary-dark focus:bg-white outline-none font-bold text-sm font-mono"
                              placeholder="0396265421"
                            />
                          </div>
                        )}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2 ml-1">
                            <label className="text-xs font-black text-gray-500 uppercase tracking-widest">Ngày sinh</label>
                            {isBirthdayLocked ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-black text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-lg">
                                <Lock className="w-3 h-3" />
                                Chờ đến {birthdayEligibility.nextAllowedDisplay}
                              </span>
                            ) : birthdayEligibility.hasSavedBirthday ? (
                              <span className="text-[10px] font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-lg">
                                Còn 1 lượt đổi
                              </span>
                            ) : null}
                          </div>
                          <input
                            type="date"
                            disabled={isBirthdayLocked}
                            value={profileBirthdayInput}
                            onChange={e => setProfileBirthdayInput(e.target.value)}
                            className={`w-full px-5 py-3.5 rounded-2xl border font-bold text-sm outline-none ${
                              isBirthdayLocked
                                ? 'bg-gray-100 border-gray-200 text-gray-500 cursor-not-allowed'
                                : 'bg-gray-50 border-gray-200 focus:border-primary-dark focus:bg-white'
                            }`}
                          />
                          <p className={`text-[10px] ml-1 leading-relaxed ${isBirthdayLocked ? 'text-amber-700 font-semibold' : 'text-gray-400 italic'}`}>
                            {isBirthdayLocked
                              ? `* Bạn đã dùng hết lượt đổi ngày/tháng sinh. Có thể đổi lại từ ngày ${birthdayEligibility.nextAllowedDisplay}.`
                              : birthdayEligibility.hasSavedBirthday
                                ? '* Bạn chỉ có 1 lượt đổi ngày/tháng sinh; sau khi đổi phải chờ đúng ngày/tháng đó năm sau mới đổi lại được.'
                                : '* Sau khi lưu ngày sinh, bạn có 1 lượt đổi ngày/tháng sinh (nếu đổi phải chờ đúng ngày/tháng năm sau mới đổi lại được).'}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleUpdateProfile}
                        className="w-full py-4 rounded-2xl bg-primary-dark text-white font-black shadow-lg shadow-primary-dark/20 hover:scale-[1.01] hover:bg-black transition-all cursor-pointer text-sm"
                      >
                        Lưu thông tin tài khoản
                      </button>
                    </div>
                  </div>
                )}

                {userProfileTab === 'addresses' && (
                  <div className="space-y-6">
                    <div className="flex justify-between items-center">
                      <div>
                        <h4 className="text-base font-black text-gray-900">Sổ địa chỉ nhận hàng</h4>
                        <p className="text-xs text-gray-400 font-bold">Quản lý các địa chỉ giao hàng để đặt hàng nhanh hơn (Số điện thoại nhận hàng không dùng làm định danh tài khoản)</p>
                      </div>
                      <button
                        type="button"
                        onClick={onOpenAddAddressModal}
                        className="btn-primary text-xs py-2.5 px-4 flex items-center gap-1.5"
                      >
                        <Plus className="w-4 h-4" /> Thêm địa chỉ mới
                      </button>
                    </div>

                    <div className="space-y-3">
                      {user.addresses && user.addresses.length > 0 ? (
                        [...(user.addresses || [])].sort((a: any, b: any) => (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0)).map((addr: any) => (
                          <div key={addr.id} className={`p-5 rounded-2xl border-2 transition-all flex flex-col sm:flex-row justify-between gap-4 ${addr.isDefault ? 'border-primary-dark bg-primary-light/5' : 'border-gray-100 bg-white'}`}>
                            <div className="space-y-1 flex-grow">
                              <div className="flex items-center gap-2">
                                <span className="font-black text-sm text-gray-900">{addr.name}</span>
                                <span className="text-xs text-gray-400 font-bold">({addr.phone})</span>
                                {addr.isDefault && (
                                  <span className="px-2 py-0.5 bg-primary-dark text-white rounded-lg text-[10px] font-black">
                                    Mặc định
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-gray-600 font-medium">
                                {addr.address}, {addr.ward}, {addr.district}, {addr.province}
                              </p>
                            </div>

                            <div className="flex items-center gap-2 self-end sm:self-center">
                              {!addr.isDefault && (
                                <button
                                  type="button"
                                  onClick={() => handleSetDefaultAddress(addr.id)}
                                  className="px-3 py-1.5 rounded-xl border border-gray-200 text-gray-600 hover:text-primary-dark text-xs font-bold"
                                >
                                  Đặt làm mặc định
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDeleteAddress(addr.id)}
                                className="p-2 text-red-500 hover:bg-red-50 rounded-xl transition-colors"
                                title="Xóa địa chỉ"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="text-center py-12 bg-gray-50 rounded-3xl border-2 border-dashed border-gray-200">
                          <MapPin className="w-12 h-12 mx-auto text-gray-300 mb-3" />
                          <p className="text-sm font-bold text-gray-500">Chưa có địa chỉ nào được lưu</p>
                          <p className="text-xs text-gray-400 mt-1">Hãy thêm địa chỉ để tự động điền khi thanh toán nhé!</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {userProfileTab === 'password' && (
                  <div className="space-y-6">
                    {!hasPasswordProvider && (
                      <div className="p-4 bg-amber-50/80 border border-amber-200/80 rounded-2xl text-xs text-amber-900 font-bold flex items-start gap-2.5">
                        <span className="text-base leading-none">💡</span>
                        <p>Tài khoản của bạn đang đăng nhập bằng Google. Bạn có thể thiết lập mật khẩu riêng bên dưới để đăng nhập bằng Email và Mật khẩu (không cần điền mật khẩu hiện tại).</p>
                      </div>
                    )}

                    <div className="space-y-4">
                      {hasPasswordProvider && (
                        <div className="space-y-1">
                          <label className="text-xs font-black text-gray-400 uppercase tracking-widest ml-2">Mật khẩu hiện tại</label>
                          <div className="relative">
                            <input
                              type={showOldPassword ? "text" : "password"}
                              value={oldPasswordInput}
                              onChange={e => setOldPasswordInput(e.target.value)}
                              placeholder="Nhập mật khẩu hiện tại"
                              className="w-full px-6 py-4 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-primary-light focus:bg-white outline-none font-bold pr-14"
                            />
                            <button
                              type="button"
                              onClick={() => setShowOldPassword(!showOldPassword)}
                              className="absolute right-4 top-1/2 -translate-y-1/2 p-2 text-gray-400 hover:text-primary-dark transition-colors focus:outline-none flex items-center justify-center rounded-xl hover:bg-gray-100"
                              title={showOldPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                            >
                              {showOldPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                            </button>
                          </div>
                          <div className="flex justify-end pt-1 pr-1">
                            <button
                              type="button"
                              onClick={handleSendResetPasswordFromProfile}
                              className="text-xs font-bold text-gray-500 hover:text-primary-dark transition-colors"
                            >
                              {isPhoneRegisteredUser
                                ? "Quên mật khẩu hiện tại? Xác thực OTP SMS 📲"
                                : "Quên mật khẩu hiện tại? Gửi email đặt lại ✉️"}
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="space-y-1">
                        <label className="text-xs font-black text-gray-400 uppercase tracking-widest ml-2">
                          {hasPasswordProvider ? "Mật khẩu mới" : "Thiết lập mật khẩu mới"}
                        </label>
                        <div className="relative">
                          <input
                            type={showNewPasswordProfile ? "text" : "password"}
                            value={newPasswordInput}
                            onChange={e => setNewPasswordInput(e.target.value)}
                            placeholder="Ít nhất 6 ký tự"
                            className="w-full px-6 py-4 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-primary-light focus:bg-white outline-none font-bold pr-14"
                          />
                          <button
                            type="button"
                            onClick={() => setShowNewPasswordProfile(!showNewPasswordProfile)}
                            className="absolute right-4 top-1/2 -translate-y-1/2 p-2 text-gray-400 hover:text-primary-dark transition-colors focus:outline-none flex items-center justify-center rounded-xl hover:bg-gray-100"
                            title={showNewPasswordProfile ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                          >
                            {showNewPasswordProfile ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-black text-gray-400 uppercase tracking-widest ml-2">Xác nhận mật khẩu mới</label>
                        <div className="relative">
                          <input
                            type={showConfirmNewPasswordProfile ? "text" : "password"}
                            value={confirmNewPasswordInput}
                            onChange={e => setConfirmNewPasswordInput(e.target.value)}
                            placeholder="Nhập lại mật khẩu mới"
                            className="w-full px-6 py-4 rounded-2xl bg-gray-50 border-2 border-transparent focus:border-primary-light focus:bg-white outline-none font-bold pr-14"
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirmNewPasswordProfile(!showConfirmNewPasswordProfile)}
                            className="absolute right-4 top-1/2 -translate-y-1/2 p-2 text-gray-400 hover:text-primary-dark transition-colors focus:outline-none flex items-center justify-center rounded-xl hover:bg-gray-100"
                            title={showConfirmNewPasswordProfile ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                          >
                            {showConfirmNewPasswordProfile ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                          </button>
                        </div>
                      </div>

                      {(isPhoneRegisteredUser || Boolean(user?.phone)) && (
                        <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="text-xs font-black text-gray-800 flex items-center gap-1.5">
                                <Smartphone className="w-4 h-4 text-primary-dark" /> Xác thực SMS OTP khi đổi mật khẩu
                              </p>
                              <p className="text-[11px] text-gray-500 font-medium mt-0.5">
                                Mã OTP gồm 6 chữ số có hiệu lực 5 phút sẽ được gửi về SĐT {user?.phone || profilePhoneInput}
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={isSendingChangePwdOtp || changePwdResendCountdown > 0}
                              onClick={handleSendChangePwdOtp}
                              className="px-3.5 py-2 rounded-xl bg-white border border-primary-dark/30 text-primary-dark hover:bg-primary-light/10 text-xs font-black disabled:opacity-50 cursor-pointer flex items-center gap-1.5 shadow-xs"
                            >
                              {isSendingChangePwdOtp ? (
                                <span className="w-3.5 h-3.5 border-2 border-primary-dark border-t-transparent rounded-full animate-spin" />
                              ) : (
                                <Smartphone className="w-3.5 h-3.5" />
                              )}
                              {changePwdResendCountdown > 0
                                ? `Gửi lại (${changePwdResendCountdown}s)`
                                : changePwdOtpSent
                                  ? 'Gửi lại mã OTP'
                                  : 'Gửi mã OTP SMS'}
                            </button>
                          </div>

                          {changePwdOtpSimulator?.show && (
                            <div className="p-3.5 rounded-2xl bg-amber-50 border-2 border-amber-200 shadow-xs text-left space-y-2">
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                                  <span className="text-[11px] font-black uppercase tracking-wider text-amber-900 flex items-center gap-1">
                                    <Smartphone className="w-3.5 h-3.5" />
                                    Tin nhắn SMS (Giả lập)
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setChangePwdOtpSimulator(null)}
                                  className="text-amber-500 hover:text-amber-800 p-1 rounded-lg hover:bg-amber-100"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              <p className="text-xs text-amber-800 font-medium">
                                Gửi tới: <strong className="font-bold text-amber-950">{changePwdOtpSimulator.target}</strong>
                              </p>
                              {changePwdOtpSimulator.message && (
                                <div className="p-2.5 rounded-xl bg-amber-100/70 border border-amber-200/80 text-[11px] text-amber-950 font-semibold leading-relaxed">
                                  {changePwdOtpSimulator.message}
                                </div>
                              )}
                              <div className="flex items-center justify-between bg-white/95 p-2.5 rounded-xl border border-amber-200 shadow-xs">
                                <div>
                                  <div className="text-[10px] text-gray-400 font-black uppercase tracking-wider">Mã xác thực OTP</div>
                                  <div className="text-xl font-black tracking-[0.25em] text-primary-dark">{changePwdOtpSimulator.code}</div>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      navigator.clipboard?.writeText(changePwdOtpSimulator.code);
                                    }}
                                    className="px-2.5 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-xl transition-colors flex items-center gap-1 cursor-pointer"
                                  >
                                    <Copy className="w-3.5 h-3.5" /> Chép
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setChangePwdOtpInput(changePwdOtpSimulator.code);
                                      showAlert("Đã điền tự động mã OTP vào ô! ⚡", "success");
                                    }}
                                    className="px-2.5 py-1.5 bg-primary-dark hover:bg-primary text-white text-xs font-black rounded-xl transition-colors shadow-xs flex items-center gap-1 cursor-pointer"
                                  >
                                    <Zap className="w-3.5 h-3.5" /> Điền nhanh
                                  </button>
                                </div>
                              </div>
                            </div>
                          )}

                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">
                                Mã xác thực OTP (6 chữ số) *
                              </label>
                              {changePwdOtpSent && (
                                <span className={`inline-flex items-center gap-1 text-[11px] font-bold ${changePwdOtpCountdown <= 30 ? 'text-red-600' : 'text-emerald-700'}`}>
                                  <Clock className="w-3 h-3" />
                                  {changePwdOtpCountdown > 0
                                    ? `Hiệu lực: ${Math.floor(changePwdOtpCountdown / 60).toString().padStart(2, '0')}:${(changePwdOtpCountdown % 60).toString().padStart(2, '0')}`
                                    : 'Mã OTP đã hết hạn!'}
                                </span>
                              )}
                            </div>
                            <input
                              type="text"
                              maxLength={6}
                              value={changePwdOtpInput}
                              onChange={e => setChangePwdOtpInput(e.target.value.replace(/\D/g, ''))}
                              placeholder="Nhập 6 chữ số OTP từ tin nhắn SMS..."
                              className="w-full px-5 py-3.5 rounded-2xl bg-white border border-gray-200 focus:border-primary-dark outline-none font-black text-base tracking-[0.3em] text-center"
                            />
                          </div>
                        </div>
                      )}

                      <button
                        type="button"
                        disabled={isChangingPassword}
                        onClick={handleChangePassword}
                        className="w-full py-4 rounded-2xl bg-primary-dark text-white font-black shadow-lg shadow-primary-dark/20 hover:scale-[1.01] transition-transform disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {isChangingPassword ? (
                          <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        ) : (
                          hasPasswordProvider ? "Xác nhận OTP & Đổi mật khẩu" : "Lưu mật khẩu mới"
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Add / Edit Delivery Address Modal */}
      <AnimatePresence>
        {showAddAddressModal && (
          <div className="fixed inset-0 z-[230] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowAddAddressModal(false)} className="absolute inset-0 bg-black/60 backdrop-blur-md" />
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative bg-white w-full max-w-lg rounded-[3rem] shadow-2xl p-8 md:p-10 space-y-6"
            >
              <div className="flex justify-between items-center">
                <h3 className="text-xl font-black text-gray-900 flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-primary-dark" /> Thêm địa chỉ mới
                </h3>
                <button
                  onClick={() => setShowAddAddressModal(false)}
                  className="p-2 bg-gray-100 hover:bg-gray-200 rounded-full text-gray-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4 max-h-[60vh] overflow-y-auto custom-scrollbar pr-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-2">Họ và tên</label>
                    <input
                      value={newAddressForm.name}
                      onChange={e => setNewAddressForm({ ...newAddressForm, name: e.target.value })}
                      className="w-full px-4 py-3 rounded-xl bg-gray-50 border-2 border-gray-100 focus:border-primary-light focus:bg-white outline-none font-bold text-sm"
                      placeholder="Nguyễn Văn A"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-2">Số điện thoại</label>
                    <input
                      value={newAddressForm.phone}
                      onChange={e => setNewAddressForm({ ...newAddressForm, phone: e.target.value })}
                      className="w-full px-4 py-3 rounded-xl bg-gray-50 border-2 border-gray-100 focus:border-primary-light focus:bg-white outline-none font-bold text-sm"
                      placeholder="09xx xxx xxx"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-2">Tỉnh / Thành phố {loadingLocations.p && "..."}</label>
                  <select
                    value={newAddressForm.province}
                    onChange={e => setNewAddressForm({ ...newAddressForm, province: e.target.value, district: "", ward: "" })}
                    className="w-full px-4 py-3 rounded-xl bg-gray-50 border-2 border-gray-100 focus:border-primary-light focus:bg-white outline-none font-bold text-sm"
                  >
                    <option value="">Chọn Tỉnh/TP</option>
                    {provinces.map((p, idx) => <option key={`${p.code || p.name}-${idx}`} value={p.name}>{p.name}</option>)}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-2">Quận / Huyện {loadingNewAddrLocations.d && "..."}</label>
                    <select
                      disabled={!newAddressForm.province || loadingNewAddrLocations.d}
                      value={newAddressForm.district}
                      onChange={e => setNewAddressForm({ ...newAddressForm, district: e.target.value, ward: "" })}
                      className="w-full px-3 py-3 rounded-xl bg-gray-50 border-2 border-gray-100 focus:border-primary-light focus:bg-white outline-none font-bold text-xs disabled:opacity-50"
                    >
                      <option value="">Chọn Quận/Huyện</option>
                      {newAddrDistricts.map((d, idx) => <option key={`${d.code || d.name}-${idx}`} value={d.name}>{d.name}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-2">Phường / Xã {loadingNewAddrLocations.w && "..."}</label>
                    <select
                      disabled={!newAddressForm.district || loadingNewAddrLocations.w}
                      value={newAddressForm.ward}
                      onChange={e => setNewAddressForm({ ...newAddressForm, ward: e.target.value })}
                      className="w-full px-3 py-3 rounded-xl bg-gray-50 border-2 border-gray-100 focus:border-primary-light focus:bg-white outline-none font-bold text-xs disabled:opacity-50"
                    >
                      <option value="">Chọn Phường/Xã</option>
                      {newAddrWards.map((w, idx) => <option key={`${w.code || w.name}-${idx}`} value={w.name}>{w.name}</option>)}
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-2">Địa chỉ chi tiết</label>
                  <input
                    value={newAddressForm.address}
                    onChange={e => setNewAddressForm({ ...newAddressForm, address: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl bg-gray-50 border-2 border-gray-100 focus:border-primary-light focus:bg-white outline-none font-bold text-sm"
                    placeholder="Số nhà, tên đường, thôn/xóm..."
                  />
                </div>

                <label className="flex items-center gap-2 cursor-pointer pt-2">
                  <input
                    type="checkbox"
                    checked={newAddressForm.isDefault}
                    onChange={e => setNewAddressForm({ ...newAddressForm, isDefault: e.target.checked })}
                    className="w-4 h-4 rounded text-primary-dark focus:ring-primary"
                  />
                  <span className="text-xs font-bold text-gray-700">Đặt làm địa chỉ giao hàng mặc định</span>
                </label>
              </div>

              <div className="flex gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddAddressModal(false)}
                  className="flex-1 py-3.5 rounded-2xl bg-gray-100 text-gray-500 font-bold text-sm"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleAddNewAddress}
                  className="flex-1 py-3.5 rounded-2xl bg-primary-dark text-white font-bold text-sm shadow-lg shadow-primary-dark/20 hover:scale-[1.02] transition-transform"
                >
                  Lưu địa chỉ
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
