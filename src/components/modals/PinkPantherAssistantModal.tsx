import type { Dispatch, RefObject, SetStateAction } from "react";
import { RefreshCw, X, Send } from "lucide-react";
import { motion } from "../../lib/motion";
import { Product } from "../../constants";
import { cleanImageUrl, formatVietnamTime } from "../../utils/helpers";

export interface AiAssistantMessage {
  role: 'user' | 'assistant';
  text: string;
  products?: Product[];
  time?: string;
}

interface PinkPantherAssistantModalProps {
  onClose: () => void;
  mascotImage: string;
  aiAssistantMessages: AiAssistantMessage[];
  setAiAssistantMessages: Dispatch<SetStateAction<AiAssistantMessage[]>>;
  isAiLoading: boolean;
  chatMessagesEndRef: RefObject<HTMLDivElement | null>;
  aiAssistantInput: string;
  setAiAssistantInput: Dispatch<SetStateAction<string>>;
  handleSendPinkPantherMessage: (overrideText?: string) => void;
  onSelectProduct: (prod: Product) => void;
  onAddToCart?: (prod: Product) => void;
}

export function PinkPantherAssistantModal({
  onClose,
  mascotImage,
  aiAssistantMessages,
  setAiAssistantMessages,
  isAiLoading,
  chatMessagesEndRef,
  aiAssistantInput,
  setAiAssistantInput,
  handleSendPinkPantherMessage,
  onSelectProduct,
  onAddToCart
}: PinkPantherAssistantModalProps) {
  const lastMsg = aiAssistantMessages[aiAssistantMessages.length - 1];
  const isWaitingFirstToken = isAiLoading && (!lastMsg || lastMsg.role !== 'assistant' || !lastMsg.text);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9, y: 20 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.9, y: 20 }}
      className="fixed bottom-24 sm:bottom-28 right-4 sm:right-8 z-[120] w-[350px] sm:w-[420px] max-w-[calc(100vw-2rem)] h-[540px] max-h-[82vh] bg-white rounded-[2.5rem] shadow-2xl border-2 border-pink-200 flex flex-col overflow-hidden"
    >
      <div className="bg-gradient-to-r from-pink-500 via-rose-400 to-pink-500 text-white p-4 sm:p-5 flex items-center justify-between shadow-md shrink-0">
        <div className="flex items-center gap-3">
          <div className="relative">
            <img
              src={cleanImageUrl(mascotImage)}
              alt="Pink Panther"
              className="w-10 h-10 rounded-full object-cover border-2 border-white shadow-sm bg-white"
              onError={(e) => {
                (e.target as HTMLImageElement).src = "https://picsum.photos/seed/hanachibi-mascot/200/200";
              }}
            />
            <span className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-400 border-2 border-white rounded-full animate-pulse"></span>
          </div>
          <div>
            <h4 className="font-black text-sm sm:text-base flex items-center gap-1.5">
              Pink Panther <span className="text-xs">🐾</span>
            </h4>
            <p className="text-[11px] font-bold text-pink-100 flex items-center gap-1">
              Trợ lý AI tư vấn mua sắm Shop Sinh Viên
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setAiAssistantMessages([
                {
                  role: 'assistant',
                  text: 'Chào bạn iu nha! 🐾 Mình là Pink Panther - Trợ lý mua sắm AI của Shop Sinh Viên nè ✨ Bạn cần tìm bút viết, sổ tay, phối combo theo ngân sách, tìm mã giảm giá hay kiểm tra đơn hàng cứ nhắn mình nhé! 🌸🎒',
                  time: formatVietnamTime()
                }
              ]);
            }}
            className="p-2 hover:bg-white/20 rounded-full text-white transition-colors cursor-pointer"
            title="Làm mới cuộc trò chuyện"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-2 hover:bg-white/20 rounded-full text-white transition-colors cursor-pointer"
            title="Đóng trợ lý"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-gray-50/50 custom-scrollbar text-xs">
        {aiAssistantMessages.map((msg, mIdx) => {
          const isStreamingThisBubble = isAiLoading && mIdx === aiAssistantMessages.length - 1 && msg.role === 'assistant';
          if (msg.role === 'assistant' && !msg.text && isStreamingThisBubble) {
            return null;
          }
          return (
            <div
              key={mIdx}
              className={`flex gap-2.5 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.role === 'assistant' && (
                <img
                  src={cleanImageUrl(mascotImage)}
                  alt="Pink Panther"
                  className="w-7 h-7 rounded-full object-cover border border-pink-200 shrink-0 mt-0.5"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = "https://picsum.photos/seed/hanachibi-mascot/200/200";
                  }}
                />
              )}
              <div className="max-w-[82%] space-y-1.5">
                <div
                  className={`p-3.5 rounded-2xl font-medium leading-relaxed shadow-xs whitespace-pre-line ${
                    msg.role === 'user'
                      ? 'bg-primary-dark text-white rounded-tr-none font-bold'
                      : 'bg-white border border-pink-100 text-gray-800 rounded-tl-none font-medium'
                  }`}
                >
                  {msg.role === 'assistant'
                    ? msg.text
                        .replace(/\[{1,2}\s*RECOMMEND[\s\S]*$/gi, '')
                        .replace(/(^|\n)\s*[-*]\s+/g, '$1• ')
                        .split(/(\*\*[^*]+\*\*)/g)
                        .map((part, pIdx) =>
                          part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
                            <strong key={pIdx} className="font-black text-gray-900">
                              {part.slice(2, -2)}
                            </strong>
                          ) : (
                            <span key={pIdx}>{part}</span>
                          )
                        )
                    : msg.text}
                </div>

                {msg.products && msg.products.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <p className="text-[10px] font-black text-pink-600 uppercase tracking-wider">
                      Sản phẩm gợi ý cho bạn:
                    </p>
                    {msg.products.map(prod => (
                      <div
                        key={prod.id}
                        onClick={() => onSelectProduct(prod)}
                        className="flex items-center gap-2 p-2 bg-white rounded-xl border border-pink-200 hover:border-pink-400 hover:shadow-sm cursor-pointer transition-all"
                      >
                        <img
                          src={cleanImageUrl(prod.image)}
                          alt={prod.name}
                          className="w-10 h-10 rounded-lg object-cover border border-gray-100 shrink-0"
                        />
                        <div className="flex-grow min-w-0">
                          <p className="font-bold text-gray-800 truncate text-[11px]">{prod.name}</p>
                          <p className="font-black text-primary-dark text-[11px]">{(Number(prod.price) || 0).toLocaleString('vi-VN')}đ</p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {onAddToCart && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onAddToCart(prod);
                              }}
                              className="text-[10px] font-black text-white bg-pink-500 hover:bg-pink-600 px-2 py-1 rounded-lg transition-colors cursor-pointer"
                              title="Thêm vào giỏ hàng"
                            >
                              + Giỏ
                            </button>
                          )}
                          <span className="text-[10px] font-black text-pink-600 bg-pink-50 px-2 py-1 rounded-lg">
                            Xem 🔍
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {msg.time && (
                  <p className={`text-[9px] text-gray-400 font-medium ${msg.role === 'user' ? 'text-right' : 'text-left'}`}>
                    {msg.time}
                  </p>
                )}
              </div>
            </div>
          );
        })}

        {isWaitingFirstToken && (
          <div className="flex gap-2.5 items-center text-xs text-pink-500 font-bold bg-pink-50/70 p-3 rounded-2xl w-fit border border-pink-200">
            <div className="flex gap-1">
              <span className="w-1.5 h-1.5 bg-pink-500 rounded-full animate-bounce"></span>
              <span className="w-1.5 h-1.5 bg-pink-500 rounded-full animate-bounce [animation-delay:0.2s]"></span>
              <span className="w-1.5 h-1.5 bg-pink-500 rounded-full animate-bounce [animation-delay:0.4s]"></span>
            </div>
            <span>Pink Panther đang phân tích & tư vấn... 🐾</span>
          </div>
        )}
        <div ref={chatMessagesEndRef} />
      </div>

      <div className="px-3 py-2 bg-white border-t border-pink-100 flex gap-1.5 overflow-x-auto custom-scrollbar shrink-0">
        {[
          "🎒 Combo dưới 100k",
          "✍️ Bút viết & Sổ hot",
          "🚚 Phí ship & Giao nhanh",
          "🎟️ Mã giảm giá & Freeship",
          "📦 Tra cứu đơn hàng"
        ].map((chip, cIdx) => (
          <button
            key={cIdx}
            type="button"
            onClick={() => handleSendPinkPantherMessage(chip)}
            disabled={isAiLoading}
            className="px-2.5 py-1 rounded-full bg-pink-50 hover:bg-pink-100 text-pink-700 font-bold text-[11px] whitespace-nowrap transition-colors border border-pink-200 shrink-0 cursor-pointer disabled:opacity-50"
          >
            {chip}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSendPinkPantherMessage();
        }}
        className="p-3 bg-white border-t border-gray-100 flex gap-2 items-center shrink-0"
      >
        <input
          type="text"
          value={aiAssistantInput}
          onChange={e => setAiAssistantInput(e.target.value)}
          placeholder="Nhắn cho Pink Panther nhé... 🐾"
          disabled={isAiLoading}
          className="flex-grow px-4 py-2.5 rounded-2xl bg-gray-100 border border-transparent focus:border-pink-300 focus:bg-white outline-none font-bold text-xs"
        />
        <button
          type="submit"
          disabled={!aiAssistantInput.trim() || isAiLoading}
          className="p-2.5 bg-pink-500 hover:bg-pink-600 disabled:opacity-40 text-white rounded-2xl transition-all cursor-pointer shrink-0 shadow-sm"
          title="Gửi câu hỏi"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </motion.div>
  );
}
