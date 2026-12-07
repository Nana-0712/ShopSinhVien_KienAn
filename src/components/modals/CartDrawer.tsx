import type { Dispatch, SetStateAction } from "react";
import { X, ShoppingBag } from "lucide-react";
import { motion } from "../../lib/motion";
import { Product } from "../../constants";
import { cleanImageUrl } from "../../utils/helpers";

interface CartDrawerProps {
  onClose: () => void;
  cart: { product: Product; quantity: number; selectedOptions?: Record<string, string> }[];
  setCart: Dispatch<SetStateAction<{ product: Product; quantity: number; selectedOptions?: Record<string, string> }[]>>;
  cartCount: number;
  cartTotal: number;
  selectedCartItems: string[];
  setSelectedCartItems: Dispatch<SetStateAction<string[]>>;
  getCartItemId: (item: { product: Product; selectedOptions?: Record<string, string> }) => string;
  onSelectProduct: (product: Product, selectedOptions?: Record<string, string>) => void;
  onCheckout: () => void;
}

export function CartDrawer({
  onClose,
  cart,
  setCart,
  cartCount,
  cartTotal,
  selectedCartItems,
  setSelectedCartItems,
  getCartItemId,
  onSelectProduct,
  onCheckout
}: CartDrawerProps) {
  return (
    <div className="fixed inset-0 z-[100]">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
      <motion.div
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        className="absolute top-0 right-0 bottom-0 w-full max-w-md bg-white shadow-2xl flex flex-col"
      >
        <div className="p-8 border-b flex justify-between items-center">
          <div className="flex items-center gap-4">
            <input
              type="checkbox"
              checked={cart.length > 0 && selectedCartItems.length === cart.length}
              onChange={(e) => {
                if (e.target.checked) {
                  setSelectedCartItems(cart.map(item => getCartItemId(item)));
                } else {
                  setSelectedCartItems([]);
                }
              }}
              className="w-5 h-5 rounded accent-primary-dark cursor-pointer"
            />
            <h3 className="text-2xl font-black text-gray-900">Giỏ hàng ({cartCount})</h3>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full transition-all">
            <X className="w-6 h-6" />
          </button>
        </div>
        <div className="flex-grow overflow-y-auto p-8">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center">
              <div className="w-24 h-24 bg-primary-light/20 rounded-full flex items-center justify-center mb-6">
                <ShoppingBag className="w-10 h-10 text-primary-dark" />
              </div>
              <p className="text-gray-400 font-bold">Giỏ hàng đang trống trơn~</p>
              <div className="flex justify-center w-full">
                <button
                  onClick={onClose}
                  className="mt-6 px-10 py-3 rounded-full bg-primary-light/30 text-primary-dark font-black hover:bg-primary-light transition-all flex items-center gap-2"
                >
                  Tiếp tục mua sắm 🛍️
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              {cart.filter(item => item && item.product).map(item => {
                const cartId = getCartItemId(item);
                return (
                  <div key={cartId} className="flex gap-4 items-center bg-white p-4 rounded-3xl border border-gray-100 shadow-sm">
                    <input
                      type="checkbox"
                      checked={selectedCartItems.includes(cartId)}
                      onChange={() => {
                        if (selectedCartItems.includes(cartId)) {
                          setSelectedCartItems(selectedCartItems.filter(id => id !== cartId));
                        } else {
                          setSelectedCartItems([...selectedCartItems, cartId]);
                        }
                      }}
                      className="w-5 h-5 rounded accent-primary-dark cursor-pointer shrink-0"
                    />
                    <img
                      src={cleanImageUrl(item.product?.image || '')}
                      onClick={() => onSelectProduct(item.product, item.selectedOptions)}
                      className="w-20 h-20 rounded-2xl object-cover border-2 border-primary-light/20 cursor-pointer hover:opacity-90 transition-opacity shrink-0"
                      title="Xem chi tiết sản phẩm"
                    />
                    <div className="flex-grow min-w-0">
                      <h4
                        onClick={() => onSelectProduct(item.product, item.selectedOptions)}
                        className="product-name-elegant font-bold text-gray-800 text-sm line-clamp-1 cursor-pointer hover:text-primary-dark transition-colors"
                        title="Xem chi tiết sản phẩm"
                      >
                        {item.product?.name || 'Sản phẩm'}
                      </h4>
                      {item.selectedOptions && Object.keys(item.selectedOptions).length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {Object.entries(item.selectedOptions).map(([name, value]) => (
                            <span key={name} className="text-[10px] px-2 py-0.5 bg-primary-light/30 text-primary-dark rounded-full font-bold">
                              {name}: {value}
                            </span>
                          ))}
                        </div>
                      )}
                      <p className="text-primary-dark font-black text-sm mt-1">{((Number(item.product?.price) || 0) * (Number(item.quantity) || 1)).toLocaleString('vi-VN')}đ</p>
                      <div className="flex items-center gap-3 mt-2">
                        <button
                          onClick={() => {
                            if (item.quantity > 1) {
                              setCart(prev => prev.map(c => getCartItemId(c) === cartId ? { ...c, quantity: c.quantity - 1 } : c));
                            }
                          }}
                          className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-600 hover:bg-primary-light transition-colors"
                        >
                          -
                        </button>
                        <span className="font-black text-sm w-4 text-center">{item.quantity}</span>
                        <button
                          onClick={() => setCart(prev => prev.map(c => getCartItemId(c) === cartId ? { ...c, quantity: c.quantity + 1 } : c))}
                          className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-600 hover:bg-primary-light transition-colors"
                        >
                          +
                        </button>
                      </div>
                    </div>
                    <button
                      onClick={() => setCart(prev => prev.filter(c => getCartItemId(c) !== cartId))}
                      className="text-gray-300 hover:text-red-400 transition-colors p-2"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        {cart.length > 0 && (
          <div className="p-8 bg-gray-50 border-t">
            <div className="flex justify-between items-center mb-6">
              <span className="text-gray-500 font-bold">Tổng cộng:</span>
              <span className="text-2xl font-black text-primary-dark">{cartTotal.toLocaleString('vi-VN')}đ</span>
            </div>
            <div className="flex flex-col gap-3">
              <button
                disabled={selectedCartItems.length === 0}
                onClick={onCheckout}
                className="w-full btn-primary py-5 text-lg disabled:opacity-50 disabled:cursor-not-allowed shadow-xl hover:shadow-2xl transition-all"
              >
                Thanh toán ngay ({selectedCartItems.length}) ✨
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}
