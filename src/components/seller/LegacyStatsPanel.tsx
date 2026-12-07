import { Zap, ShoppingBag, Check, Heart as HeartIcon } from "lucide-react";
import { toSafeDate, toSafeMs, formatSafeDate, formatSafeTime, cleanImageUrl } from "../../utils/helpers";

const CustomSimpleAreaChart = ({ data }: { data: { name: string; value: number }[] }) => {
  const height = 400;
  const width = 800;
  const padding = { top: 20, right: 20, bottom: 40, left: 60 };

  if (!data || data.length === 0) return <div className="h-full flex items-center justify-center text-gray-400">Không có dữ liệu</div>;

  const maxValue = Math.max(...data.map(d => d.value), 1);
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  const points = data.map((d, i) => {
    const x = padding.left + (i / Math.max(data.length - 1, 1)) * chartWidth;
    const y = padding.top + chartHeight - (d.value / maxValue) * chartHeight;
    return { x, y };
  });

  const pathData = points.length > 1 ? `M ${points[0].x} ${points[0].y} ` + points.slice(1).map(p => `L ${p.x} ${p.y}`).join(' ') : `M ${points[0].x} ${points[0].y}`;
  const areaData = points.length > 1 ? pathData + ` L ${points[points.length - 1].x} ${padding.top + chartHeight} L ${points[0].x} ${padding.top + chartHeight} Z` : "";

  return (
    <div className="w-full h-full relative overflow-hidden">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full preserve-aspect-ratio-none">
        <defs>
          <linearGradient id="svgGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffb7c5" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#ffb7c5" stopOpacity="0" />
          </linearGradient>
        </defs>

        {[0, 0.25, 0.5, 0.75, 1].map((v, i) => {
          const y = padding.top + chartHeight - v * chartHeight;
          return (
            <g key={i}>
              <line x1={padding.left} y1={y} x2={width - padding.right} y2={y} stroke="#f3f4f6" strokeWidth="1" />
              <text x={padding.left - 10} y={y + 4} textAnchor="end" className="text-[10px] fill-gray-400 font-bold">
                {Math.round(maxValue * v).toLocaleString()}
              </text>
            </g>
          );
        })}

        {data.map((d, i) => {
          const x = padding.left + (i / Math.max(data.length - 1, 1)) * chartWidth;
          return (
            <text key={i} x={x} y={height - 10} textAnchor="middle" className="text-[10px] fill-gray-400 font-bold">
              {d.name}
            </text>
          );
        })}

        {areaData && <path d={areaData} fill="url(#svgGradient)" />}
        <path d={pathData} fill="none" stroke="#ffb7c5" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />

        {points.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r="6" fill="white" stroke="#ffb7c5" strokeWidth="3" />
        ))}
      </svg>
    </div>
  );
};

const CustomComparativeLineChart = ({
  currentMonthData,
  previousMonthData,
  currentLabel = "Tháng này",
  previousLabel = "Tháng trước"
}: {
  currentMonthData: { day: number; value: number }[];
  previousMonthData: { day: number; value: number }[];
  currentLabel?: string;
  previousLabel?: string;
}) => {
  const height = 400;
  const width = 800;
  const padding = { top: 30, right: 30, bottom: 50, left: 70 };

  const allValues = [
    ...currentMonthData.map(d => d.value),
    ...previousMonthData.map(d => d.value)
  ];
  const maxValue = Math.max(...allValues, 1);
  const maxDays = Math.max(currentMonthData.length, previousMonthData.length, 28);
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  const getPoints = (data: { day: number; value: number }[]) => {
    return data.map((d) => {
      const x = padding.left + ((d.day - 1) / Math.max(maxDays - 1, 1)) * chartWidth;
      const y = padding.top + chartHeight - (d.value / maxValue) * chartHeight;
      return { x, y, value: d.value, day: d.day };
    });
  };

  const currPoints = getPoints(currentMonthData);
  const prevPoints = getPoints(previousMonthData);

  const currPath = currPoints.length > 1 ? `M ${currPoints[0].x} ${currPoints[0].y} ` + currPoints.slice(1).map(p => `L ${p.x} ${p.y}`).join(' ') : "";
  const prevPath = prevPoints.length > 1 ? `M ${prevPoints[0].x} ${prevPoints[0].y} ` + prevPoints.slice(1).map(p => `L ${p.x} ${p.y}`).join(' ') : "";
  const currArea = currPoints.length > 1 ? currPath + ` L ${currPoints[currPoints.length - 1].x} ${padding.top + chartHeight} L ${currPoints[0].x} ${padding.top + chartHeight} Z` : "";

  return (
    <div className="w-full h-full relative overflow-hidden flex flex-col">
      <div className="flex items-center justify-end gap-6 mb-4 px-2">
        <div className="flex items-center gap-2">
          <div className="w-4 h-1.5 bg-primary-dark rounded-full" />
          <span className="text-xs font-black text-gray-700">{currentLabel}</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-1.5 bg-gray-400 border border-dashed border-gray-500 rounded-full" />
          <span className="text-xs font-black text-gray-400">{previousLabel}</span>
        </div>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full preserve-aspect-ratio-none">
        <defs>
          <linearGradient id="compGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e11d48" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#e11d48" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {[0, 0.25, 0.5, 0.75, 1].map((v, i) => {
          const y = padding.top + chartHeight - v * chartHeight;
          return (
            <g key={i}>
              <line x1={padding.left} y1={y} x2={width - padding.right} y2={y} stroke="#f3f4f6" strokeWidth="1" />
              <text x={padding.left - 10} y={y + 4} textAnchor="end" className="text-[10px] fill-gray-400 font-bold">
                {Math.round(maxValue * v).toLocaleString()}đ
              </text>
            </g>
          );
        })}

        {[1, 5, 10, 15, 20, 25, maxDays].map((day) => {
          const x = padding.left + ((day - 1) / Math.max(maxDays - 1, 1)) * chartWidth;
          return (
            <text key={day} x={x} y={height - 15} textAnchor="middle" className="text-[10px] fill-gray-400 font-bold">
              Ngày {day}
            </text>
          );
        })}

        {prevPath && (
          <path d={prevPath} fill="none" stroke="#9ca3af" strokeWidth="2.5" strokeDasharray="6 4" strokeLinecap="round" />
        )}
        {prevPoints.filter((_, idx) => idx % 4 === 0 || idx === prevPoints.length - 1).map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r="4" fill="white" stroke="#9ca3af" strokeWidth="2" />
        ))}

        {currArea && <path d={currArea} fill="url(#compGradient)" />}
        {currPath && (
          <path d={currPath} fill="none" stroke="#e11d48" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        )}
        {currPoints.filter((_, idx) => idx % 3 === 0 || idx === currPoints.length - 1).map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r="5" fill="white" stroke="#e11d48" strokeWidth="3" />
        ))}
      </svg>
    </div>
  );
};

interface LegacyStatsPanelProps {
  orders: any[];
  statsPeriod: '7days' | 'monthly';
  setStatsPeriod: (period: '7days' | 'monthly') => void;
  onNavigateToOrders: () => void;
}

export function LegacyStatsPanel({
  orders,
  statsPeriod,
  setStatsPeriod,
  onNavigateToOrders
}: LegacyStatsPanelProps) {
  return (
    <div className="space-y-12">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-[2.5rem] border border-gray-100 shadow-sm">
        <div>
          <h3 className="text-2xl font-black text-gray-900">Báo cáo & Thống kê doanh thu</h3>
          <p className="text-xs text-gray-400 font-bold mt-0.5">Theo dõi dòng tiền, đơn hàng và so sánh tăng trưởng doanh số</p>
        </div>
        <div className="flex items-center gap-2 bg-gray-100 p-1.5 rounded-2xl">
          <button
            onClick={() => setStatsPeriod('7days')}
            className={`px-5 py-2 rounded-xl text-xs font-black transition-all ${statsPeriod === '7days' ? 'bg-white text-primary-dark shadow-sm' : 'text-gray-500 hover:text-gray-900'}`}
          >
            7 ngày gần nhất
          </button>
          <button
            onClick={() => setStatsPeriod('monthly')}
            className={`px-5 py-2 rounded-xl text-xs font-black transition-all ${statsPeriod === 'monthly' ? 'bg-white text-primary-dark shadow-sm' : 'text-gray-500 hover:text-gray-900'}`}
          >
            So sánh theo tháng
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        {[
          {
            label: "Doanh thu hôm nay",
            value: orders.filter(o => {
              const d = toSafeDate(o.createdAt);
              const today = new Date().toDateString();
              return d && d.toDateString() === today && o.status !== "Đã hủy";
            }).reduce((acc, o) => acc + (Number(o.total) || 0), 0).toLocaleString('vi-VN') + "đ",
            icon: Zap,
            color: "bg-orange-100 text-orange-600"
          },
          {
            label: "Đơn hàng mới",
            value: orders.filter(o => {
              const d = toSafeDate(o.createdAt);
              const today = new Date().toDateString();
              return d && d.toDateString() === today && o.status !== "Đã hủy";
            }).length.toLocaleString('vi-VN'),
            icon: ShoppingBag,
            color: "bg-blue-100 text-blue-600"
          },
          {
            label: "Sản phẩm đã bán",
            value: orders.filter(o => o.status !== "Đã hủy").reduce((acc, o) => acc + (o.items?.reduce((pacc: number, item: any) => pacc + (Number(item?.quantity) || 0), 0) || 0), 0).toLocaleString('vi-VN'),
            icon: Check,
            color: "bg-green-100 text-green-600"
          },
          {
            label: "Tổng lợi nhuận",
            value: (orders.filter(o => o.status !== "Đã hủy").reduce((acc, o) => acc + (Number(o.total) || 0), 0) * 0.4).toLocaleString('vi-VN') + "đ",
            icon: HeartIcon,
            color: "bg-pink-100 text-pink-600"
          }
        ].map((stat, i) => (
          <div key={i} className="bg-white p-8 rounded-[2.5rem] shadow-sm border-2 border-primary-light/10 flex items-center gap-6">
            <div className={`w-16 h-16 rounded-2xl flex items-center justify-center shrink-0 ${stat.color}`}>
              <stat.icon className="w-8 h-8" />
            </div>
            <div>
              <p className="text-xs font-black text-gray-400 uppercase tracking-widest mb-1">{stat.label}</p>
              <h4 className="text-2xl font-black text-gray-900">{stat.value}</h4>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-white p-10 rounded-[3rem] shadow-sm border-2 border-primary-light/10">
          {statsPeriod === '7days' ? (
            <>
              <h4 className="text-xl font-black text-gray-900 mb-8">Doanh thu 7 ngày qua 🐾</h4>
              <div className="h-[400px]">
                <CustomSimpleAreaChart data={[...Array(7)].map((_, i) => {
                  const date = new Date();
                  date.setDate(date.getDate() - (6 - i));
                  const dateStr = date.toDateString();
                  const revenue = orders
                    .filter(o => {
                      const d = toSafeDate(o.createdAt);
                      return d && d.toDateString() === dateStr && o.status !== "Đã hủy";
                    })
                    .reduce((acc, o) => acc + (Number(o.total) || 0), 0);
                  return { name: date.toLocaleDateString('vi-VN', { weekday: 'short', day: 'numeric' }), value: revenue };
                })} />
              </div>
            </>
          ) : (
            (() => {
              const now = new Date();
              const currMonth = now.getMonth();
              const currYear = now.getFullYear();
              const prevMonth = currMonth === 0 ? 11 : currMonth - 1;
              const prevYear = currMonth === 0 ? currYear - 1 : currYear;

              const daysInCurr = new Date(currYear, currMonth + 1, 0).getDate();
              const daysInPrev = new Date(prevYear, prevMonth + 1, 0).getDate();

              const currDaily = Array.from({ length: daysInCurr }, (_, i) => ({ day: i + 1, value: 0 }));
              const prevDaily = Array.from({ length: daysInPrev }, (_, i) => ({ day: i + 1, value: 0 }));

              orders.filter(o => o.status !== "Đã hủy").forEach(o => {
                const d = toSafeDate(o.createdAt);
                if (!d) return;
                if (d.getFullYear() === currYear && d.getMonth() === currMonth) {
                  const dayIdx = d.getDate() - 1;
                  if (currDaily[dayIdx]) currDaily[dayIdx].value += (Number(o.total) || 0);
                } else if (d.getFullYear() === prevYear && d.getMonth() === prevMonth) {
                  const dayIdx = d.getDate() - 1;
                  if (prevDaily[dayIdx]) prevDaily[dayIdx].value += (Number(o.total) || 0);
                }
              });

              const currTotal = currDaily.reduce((acc, d) => acc + d.value, 0);
              const prevTotal = prevDaily.reduce((acc, d) => acc + d.value, 0);
              const growth = prevTotal > 0 ? ((currTotal - prevTotal) / prevTotal) * 100 : (currTotal > 0 ? 100 : 0);

              return (
                <div className="space-y-6">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-gray-100">
                    <div>
                      <h4 className="text-xl font-black text-gray-900">So sánh doanh thu: Tháng {currMonth + 1}/{currYear} vs Tháng {prevMonth + 1}/{prevYear}</h4>
                      <p className="text-xs text-gray-400 font-bold mt-1">Biểu đồ đối sánh ngày theo ngày giữa hai tháng liên tiếp</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <p className="text-[10px] font-black text-gray-400 uppercase">Tăng trưởng</p>
                        <p className={`text-base font-black ${growth >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                          {growth >= 0 ? `+${growth.toFixed(1)}% 📈` : `${growth.toFixed(1)}% 📉`}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 bg-gray-50 p-4 rounded-2xl">
                    <div>
                      <span className="text-[10px] font-black text-primary-dark uppercase">Tháng này (T{currMonth + 1})</span>
                      <p className="text-lg font-black text-gray-900">{currTotal.toLocaleString('vi-VN')}đ</p>
                    </div>
                    <div>
                      <span className="text-[10px] font-black text-gray-400 uppercase">Tháng trước (T{prevMonth + 1})</span>
                      <p className="text-lg font-black text-gray-600">{prevTotal.toLocaleString('vi-VN')}đ</p>
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <span className="text-[10px] font-black text-gray-400 uppercase">Chênh lệch</span>
                      <p className={`text-lg font-black ${(currTotal - prevTotal) >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                        {(currTotal - prevTotal) >= 0 ? `+${(currTotal - prevTotal).toLocaleString('vi-VN')}đ` : `${(currTotal - prevTotal).toLocaleString('vi-VN')}đ`}
                      </p>
                    </div>
                  </div>

                  <div className="h-[340px]">
                    <CustomComparativeLineChart
                      currentMonthData={currDaily}
                      previousMonthData={prevDaily}
                      currentLabel={`Tháng ${currMonth + 1}/${currYear}`}
                      previousLabel={`Tháng ${prevMonth + 1}/${prevYear}`}
                    />
                  </div>
                </div>
              );
            })()
          )}
        </div>

        <div className="bg-white p-10 rounded-[3rem] shadow-sm border-2 border-primary-light/10">
          <h4 className="text-xl font-black text-gray-900 mb-8">Top 5 Bán Chạy 🎀</h4>
          <div className="space-y-6">
            {Array.from(
              orders.filter(o => o.status !== "Đã hủy").reduce((acc, o) => {
                (o.items || []).forEach((item: any) => {
                  if (!item?.product) return;
                  const id = item.product.id;
                  if (!acc.has(id)) acc.set(id, { name: item.product.name || "Sản phẩm", qty: 0, revenue: 0, image: item.product.image || "" });
                  const entry = acc.get(id)!;
                  entry.qty += Number(item.quantity) || 0;
                  entry.revenue += (Number(item.quantity) || 0) * (Number(item.product.price) || 0);
                });
                return acc;
              }, new Map<string | number, { name: string; qty: number; revenue: number; image: string }>()).values()
            )
              .sort((a: any, b: any) => b.qty - a.qty)
              .slice(0, 5)
              .map((p: any, i) => (
                <div key={i} className="flex items-center gap-4 group">
                  <div className="w-16 h-16 rounded-2xl bg-gray-50 overflow-hidden border-2 border-gray-50 shadow-sm relative shrink-0">
                    <img src={cleanImageUrl(p.image)} className="w-full h-full object-cover" />
                    <div className="absolute top-0 left-0 bg-primary-dark text-white text-[10px] font-black w-6 h-6 flex items-center justify-center rounded-br-xl">
                      {i + 1}
                    </div>
                  </div>
                  <div className="min-w-0 flex-grow">
                    <p className="font-black text-gray-900 text-sm line-clamp-1 group-hover:text-primary-dark transition-colors">{p.name}</p>
                    <p className="text-xs font-bold text-gray-400 mt-0.5">{p.qty} sản phẩm • <span className="text-primary-dark font-black">{(Number(p.revenue) || 0).toLocaleString('vi-VN')}đ</span></p>
                  </div>
                </div>
              ))}
            {orders.length === 0 && <p className="text-gray-400 font-bold text-center py-20 italic">Chưa có dữ liệu giao dịch...</p>}
          </div>
        </div>
      </div>

      <div className="bg-white p-10 rounded-[3rem] shadow-sm border-2 border-primary-light/10 overflow-hidden">
        <div className="flex justify-between items-center mb-8">
          <h4 className="text-xl font-black text-gray-900">Đơn hàng mới gần đây 🐾</h4>
          <button onClick={onNavigateToOrders} className="text-sm font-black text-primary-dark hover:underline">Xem tất cả</button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b-2 border-gray-50">
                <th className="pb-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">Thời gian</th>
                <th className="pb-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">Sản phẩm</th>
                <th className="pb-4 text-[10px] font-black text-gray-400 uppercase tracking-widest text-center">Số lượng</th>
                <th className="pb-4 text-[10px] font-black text-gray-400 uppercase tracking-widest text-right">Tổng tiền</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 font-bold">
              {[...orders].sort((a, b) => toSafeMs(b.createdAt) - toSafeMs(a.createdAt)).slice(0, 5).map(o => (
                <tr key={o.id} className="group hover:bg-gray-50/50 transition-colors">
                  <td className="py-6 pr-6">
                    <p className="text-gray-900 text-sm">{formatSafeDate(o.createdAt)}</p>
                    <p className="text-[10px] text-gray-400 italic">{formatSafeTime(o.createdAt)}</p>
                  </td>
                  <td className="py-6 pr-6">
                    <div className="space-y-1">
                      {(o.items || []).map((item: any, idx: number) => (
                        <p key={idx} className="text-xs text-gray-700 line-clamp-1 truncate max-w-[200px]">• {item?.product?.name || item?.name || 'Sản phẩm'}</p>
                      ))}
                    </div>
                  </td>
                  <td className="py-6 text-center font-black text-gray-900">
                    {(o.items || []).reduce((acc: number, item: any) => acc + (Number(item?.quantity) || 0), 0)}
                  </td>
                  <td className="py-6 text-right">
                    <p className="text-primary-dark font-black">{(Number(o.total) || 0).toLocaleString('vi-VN')}đ</p>
                    <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded-full ${
                      o.status === 'Đã giao' ? 'bg-green-100 text-green-600' :
                      o.status === 'Đã hủy' ? 'bg-red-100 text-red-600' :
                      'bg-primary-light/20 text-primary-dark'
                    }`}>{o.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
