import { useState } from "react";
import { Building2, QrCode, Upload, RefreshCw } from "lucide-react";
import {
  VIETNAM_BANKS,
  resolveBankConfig,
  buildOrderPaymentQrUrl,
  buildFallbackQrUrl
} from "../../utils/payment";

interface BankPaymentSettingsCardProps {
  settings: any;
  onChangeSettings: (updater: (prev: any) => any) => void;
  onSaveSettings: (newSettings: any) => Promise<void> | void;
  showAlert: (message: string, type?: "success" | "error" | "info" | "warning") => void;
  canEdit?: boolean;
}

export function BankPaymentSettingsCard({
  settings,
  onChangeSettings,
  onSaveSettings,
  showAlert,
  canEdit = true
}: BankPaymentSettingsCardProps) {
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingQr, setIsUploadingQr] = useState(false);

  const resolvedConfig = resolveBankConfig(settings);
  const matchedBank = VIETNAM_BANKS.find(
    b =>
      b.bin !== "OTHER" &&
      (b.bin === resolvedConfig.bankCode ||
        (resolvedConfig.bankName && b.shortName.toLowerCase() === resolvedConfig.bankName.toLowerCase()))
  );
  const selectedBankSelectValue =
    resolvedConfig.bankCode === "OTHER"
      ? "OTHER"
      : matchedBank
      ? matchedBank.bin
      : resolvedConfig.bankName
      ? "OTHER"
      : "";

  const hasQrPreviewData = Boolean(
    (resolvedConfig.bankName && resolvedConfig.bankAccountNumber) ||
    resolvedConfig.qrCode
  );
  const previewQrUrl = hasQrPreviewData
    ? buildOrderPaymentQrUrl({
        config: resolvedConfig,
        amount: 0,
        orderCode: "SHOPSV",
        transferContent: "THANH TOAN DON HANG"
      })
    : "";
  const previewFallbackQrUrl = hasQrPreviewData
    ? buildFallbackQrUrl({
        bankName: resolvedConfig.bankName,
        bankAccountNumber: resolvedConfig.bankAccountNumber,
        bankAccountHolder: resolvedConfig.bankAccountHolder,
        amount: 0,
        transferContent: "THANH TOAN DON HANG"
      })
    : "";

  const handleBankSelect = (binValue: string) => {
    if (!canEdit) {
      showAlert("Bạn chỉ có quyền xem mục này, không có quyền chỉnh sửa!", "warning");
      return;
    }
    const found = VIETNAM_BANKS.find(b => b.bin === binValue);
    if (!found || found.bin === "OTHER") {
      onChangeSettings(prev => ({
        ...prev,
        bankCode: "OTHER",
        bankName: prev.bankCode && prev.bankCode !== "OTHER" ? "" : (prev.bankName || "")
      }));
      return;
    }
    onChangeSettings(prev => ({
      ...prev,
      bankCode: found.bin,
      bankName: found.shortName
    }));
  };

  const handleUploadQrImage = async (file: File) => {
    if (!canEdit) {
      showAlert("Bạn chỉ có quyền xem mục này, không có quyền chỉnh sửa!", "warning");
      return;
    }
    setIsUploadingQr(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error("Không thể đọc file ảnh"));
        reader.onload = () => {
          const rawUrl = typeof reader.result === "string" ? reader.result : "";
          if (!rawUrl) {
            reject(new Error("Dữ liệu ảnh trống"));
            return;
          }
          const img = new Image();
          img.onload = () => {
            const maxDim = 600;
            const scale = Math.min(1, maxDim / Math.max(img.width || maxDim, img.height || maxDim));
            const w = Math.max(1, Math.round((img.width || maxDim) * scale));
            const h = Math.max(1, Math.round((img.height || maxDim) * scale));
            const canvas = document.createElement("canvas");
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext("2d");
            if (!ctx) {
              resolve(rawUrl);
              return;
            }
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, w, h);
            ctx.drawImage(img, 0, 0, w, h);
            const compressed = canvas.toDataURL("image/jpeg", 0.88);
            resolve(compressed.length < rawUrl.length ? compressed : rawUrl);
          };
          img.onerror = () => resolve(rawUrl);
          img.src = rawUrl;
        };
        reader.readAsDataURL(file);
      });

      onChangeSettings(prev => ({ ...prev, qrCode: dataUrl }));
      showAlert("Đã chọn ảnh mã QR! Hãy bấm \"Lưu cấu hình ngân hàng & QR\" để lưu lại.", "info");
    } catch (err: any) {
      showAlert(err?.message || "Tải ảnh mã QR thất bại!", "error");
    } finally {
      setIsUploadingQr(false);
    }
  };

  const handleSave = async () => {
    if (!canEdit) {
      showAlert("Bạn chỉ có quyền xem mục này, không có quyền chỉnh sửa!", "warning");
      return;
    }
    const bankName = (settings.bankName || "").trim();
    const accountNumber = (settings.bankAccountNumber || "").trim();
    const accountHolder = (settings.bankAccountHolder || "").trim();

    if (!bankName || !accountNumber || !accountHolder) {
      showAlert("Vui lòng điền đầy đủ Tên ngân hàng, Số tài khoản và Tên chủ tài khoản!", "warning");
      return;
    }

    setIsSaving(true);
    try {
      const nextSettings = {
        ...settings,
        bankCode: resolvedConfig.bankCode || "OTHER",
        bankName,
        bankAccountNumber: accountNumber.replace(/\s+/g, ""),
        bankAccountHolder: accountHolder.toUpperCase(),
        qrMode: settings.qrMode || "auto_vietqr"
      };
      await onSaveSettings(nextSettings);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="bg-white p-6 sm:p-8 rounded-3xl border border-gray-200 shadow-2xs space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-gray-100">
        <div>
          <h4 className="text-base sm:text-lg font-black text-gray-900 flex items-center gap-2">
            <Building2 className="w-5 h-5 text-emerald-600" />
            Cấu hình Ngân hàng &amp; Mã QR Thanh toán
          </h4>
          <p className="text-xs text-gray-500 font-medium mt-1">
            Thông tin ngân hàng và mã QR sẽ tự động điền số tiền &amp; mã đơn hàng khi khách đặt hàng qua Chuyển khoản ngân hàng.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-black shrink-0">
          <QrCode className="w-4 h-4" />
          Hỗ trợ VietQR tự động
        </span>
      </div>

      {!canEdit && (
        <div className="px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
          Bạn đang ở chế độ Chỉ xem (Nhìn thấy). Không thể chỉnh sửa thông tin ngân hàng hoặc mã QR.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Bank & QR Configuration Inputs */}
        <div className="lg:col-span-7 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs font-black text-gray-700 uppercase tracking-wider">
                Chọn ngân hàng nhận tiền *
              </label>
              <select
                value={selectedBankSelectValue}
                disabled={!canEdit}
                onChange={e => handleBankSelect(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-300 text-sm font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-primary-light focus:bg-white disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <option value="">-- Chọn ngân hàng nhận tiền --</option>
                {VIETNAM_BANKS.map(bank => (
                  <option key={bank.bin} value={bank.bin}>
                    {bank.shortName} {bank.bin !== "OTHER" ? `(${bank.name})` : ""}
                  </option>
                ))}
              </select>
            </div>

            {selectedBankSelectValue === "OTHER" && (
              <div className="space-y-1.5 sm:col-span-2">
                <label className="block text-xs font-black text-gray-700 uppercase tracking-wider">
                  Tên ngân hàng (nhập thủ công) *
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={settings.bankName || ""}
                  onChange={e => onChangeSettings(prev => ({ ...prev, bankName: e.target.value }))}
                  placeholder="Ví dụ: Ngân hàng Shinhan Bank, HSBC..."
                  className="w-full px-4 py-3 rounded-xl bg-white border border-gray-300 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary-light disabled:bg-gray-50 disabled:opacity-60"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-black text-gray-700 uppercase tracking-wider">
                Số tài khoản *
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={settings.bankAccountNumber ?? ""}
                onChange={e => onChangeSettings(prev => ({ ...prev, bankAccountNumber: e.target.value }))}
                placeholder="Nhập số tài khoản..."
                className="w-full px-4 py-3 rounded-xl bg-white border border-gray-300 text-sm font-mono font-black focus:outline-none focus:ring-2 focus:ring-primary-light disabled:bg-gray-50 disabled:opacity-60"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-black text-gray-700 uppercase tracking-wider">
                Tên chủ tài khoản *
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={settings.bankAccountHolder ?? ""}
                onChange={e => onChangeSettings(prev => ({ ...prev, bankAccountHolder: e.target.value }))}
                placeholder="VD: NGUYEN VAN A / SHOP SINH VIEN"
                className="w-full px-4 py-3 rounded-xl bg-white border border-gray-300 text-sm font-bold uppercase focus:outline-none focus:ring-2 focus:ring-primary-light disabled:bg-gray-50 disabled:opacity-60"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-black text-gray-700 uppercase tracking-wider">
              Ảnh / Link mã QR thanh toán (Dự phòng / Tùy chọn)
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                disabled={!canEdit}
                value={settings.qrCode || ""}
                onChange={e => onChangeSettings(prev => ({ ...prev, qrCode: e.target.value }))}
                placeholder="Dán link ảnh mã QR hoặc bấm Tải ảnh lên..."
                className="flex-1 px-4 py-3 rounded-xl bg-white border border-gray-300 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary-light disabled:bg-gray-50 disabled:opacity-60"
              />
              {canEdit && (
                <label className="px-4 py-3 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-black text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors shrink-0 border border-gray-300">
                  <Upload className="w-4 h-4" />
                  <span>{isUploadingQr ? "Đang tải..." : "Tải ảnh QR"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={e => {
                      const file = e.target.files?.[0];
                      if (file) handleUploadQrImage(file);
                      e.currentTarget.value = "";
                    }}
                  />
                </label>
              )}
            </div>
          </div>

          {canEdit && (
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={handleSave}
                disabled={isSaving}
                className="btn-primary px-6 py-3 text-xs sm:text-sm shadow-md flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {isSaving ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Đang lưu cấu hình...</span>
                  </>
                ) : (
                  <span>Lưu cấu hình ngân hàng &amp; QR ✨</span>
                )}
              </button>
            </div>
          )}
        </div>

        {/* Right: Live QR Preview */}
        <div className="lg:col-span-5 bg-gray-50/80 border border-gray-200 rounded-2xl p-5 flex flex-col items-center text-center space-y-4">
          <div className="w-full flex items-center justify-between border-b border-gray-200 pb-3">
            <span className="text-xs font-black text-gray-800 uppercase tracking-wider flex items-center gap-1.5">
              <QrCode className="w-4 h-4 text-emerald-600" />
              Xem trước mã QR
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-white border border-gray-200 text-[10px] font-bold text-gray-600">
              {resolvedConfig.qrCode && resolvedConfig.qrMode === "custom_qr" ? "QR Tùy chỉnh" : "VietQR Trực tiếp"}
            </span>
          </div>

          {hasQrPreviewData ? (
            <>
              <div className="bg-white p-3.5 rounded-2xl border border-gray-200 shadow-xs flex items-center justify-center">
                <img
                  src={previewQrUrl}
                  alt="Xem trước mã QR thanh toán"
                  className="w-52 h-52 object-contain rounded-lg"
                  referrerPolicy="no-referrer"
                  onError={e => {
                    const target = e.target as HTMLImageElement;
                    if (previewFallbackQrUrl && target.src !== previewFallbackQrUrl) {
                      target.src = previewFallbackQrUrl;
                    }
                  }}
                />
              </div>

              <div className="w-full bg-white rounded-xl border border-gray-200 p-3.5 text-left space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-gray-500 font-medium">Ngân hàng:</span>
                  <span className="font-black text-gray-900 truncate">{resolvedConfig.bankName || "Chưa chọn"}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-gray-500 font-medium">Số tài khoản:</span>
                  <span className="font-mono font-black text-emerald-700">{resolvedConfig.bankAccountNumber || "Chưa nhập"}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-gray-500 font-medium">Chủ tài khoản:</span>
                  <span className="font-bold text-gray-900 uppercase truncate">{resolvedConfig.bankAccountHolder || "Chưa nhập"}</span>
                </div>
              </div>
            </>
          ) : (
            <div className="w-full py-12 px-4 flex flex-col items-center justify-center text-gray-400 space-y-2">
              <div className="w-16 h-16 rounded-2xl bg-white border border-dashed border-gray-300 flex items-center justify-center">
                <QrCode className="w-8 h-8 text-gray-300" />
              </div>
              <p className="text-xs font-bold text-gray-500">Chưa có dữ liệu xem trước mã QR</p>
              <p className="text-[11px] text-gray-400 max-w-xs">
                Chọn ngân hàng và nhập số tài khoản (hoặc tải ảnh QR lên) để xem trước mã QR thanh toán.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

