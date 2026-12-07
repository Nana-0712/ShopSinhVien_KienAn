import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, RotateCcw } from 'lucide-react';
import { safeRemoveItem } from '../utils/storage';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error in ErrorBoundary:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  private handleClearStateAndReload = () => {
    [
      'shop_admin_view',
      'hanachibi_admin_view',
      'shop_admin_tab',
      'hanachibi_show_cart',
      'hanachibi_show_checkout',
      'hanachibi_order_status',
      'shop_shipping_config',
      'hanachibi_flash_sale_config',
      'hanachibi_cart_guest',
      'hanachibi_favorites',
      'user_wishlist',
      'shop_customer_cards'
    ].forEach((k) => safeRemoveItem(k));
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      const errorText =
        typeof this.state.error?.message === 'string' && this.state.error.message
          ? this.state.error.message
          : String(this.state.error || 'Lỗi hiển thị không xác định');
      return (
        <div className="min-h-screen bg-pink-50/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-8 max-w-md w-full border border-pink-100 shadow-xl text-center space-y-4">
            <div className="w-16 h-16 bg-pink-100 text-[#ee4d2d] rounded-2xl flex items-center justify-center mx-auto shadow-inner">
              <AlertTriangle className="w-8 h-8" />
            </div>

            <div>
              <h2 className="text-xl font-bold text-gray-900 tracking-tight">
                Đã xảy ra sự cố hiển thị 🌸
              </h2>
              <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                Hệ thống Shop Sinh Viên đã ghi nhận vấn đề. Bạn vui lòng bấm nút tải lại hoặc đặt lại dữ liệu tạm để tiếp tục mua sắm nhé!
              </p>
            </div>

            {this.state.error && (
              <div className="bg-gray-50 p-3 rounded-xl border border-gray-200 text-left overflow-auto max-h-28 text-[11px] font-mono text-gray-600">
                {errorText}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <button
                type="button"
                onClick={this.handleReset}
                className="flex-1 py-2.5 px-4 bg-[#ee4d2d] hover:bg-[#d73211] text-white font-bold text-xs rounded-xl transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Tải lại trang</span>
              </button>
              <button
                type="button"
                onClick={this.handleClearStateAndReload}
                className="py-2.5 px-4 bg-pink-50 hover:bg-pink-100 text-pink-700 font-bold text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer border border-pink-200"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Đặt lại dữ liệu tạm</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
