// @ts-nocheck
import React, { useState } from "react";
import { BarChart2, Calendar, TrendingUp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface AnalyticsSalesChartProps {
  salesTrend: Array<{ date: string; sales: number }>;
}

export const AnalyticsSalesChart: React.FC<AnalyticsSalesChartProps> = ({ salesTrend = [] }) => {
  const [rangeFilter, setRangeFilter] = useState<"7d" | "30d" | "90d">("30d");
  const [hoveredPoint, setHoveredPoint] = useState<{ date: string; sales: number } | null>(null);

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("en-KE", {
      style: "currency",
      currency: "KES",
      maximumFractionDigits: 0,
    }).format(val || 0).replace("KES", "KSh");
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  };

  const filteredTrend = React.useMemo(() => {
    if (!Array.isArray(salesTrend) || salesTrend.length === 0) return [];
    if (rangeFilter === "7d") return salesTrend.slice(-7);
    if (rangeFilter === "90d") return salesTrend.slice(-90);
    return salesTrend.slice(-30);
  }, [salesTrend, rangeFilter]);

  const maxSales = React.useMemo(() => {
    if (filteredTrend.length === 0) return 1000;
    const max = Math.max(...filteredTrend.map((t) => t.sales));
    return max > 0 ? max : 1000;
  }, [filteredTrend]);

  const totalPeriodRevenue = React.useMemo(() => {
    return filteredTrend.reduce((sum, item) => sum + (item.sales || 0), 0);
  }, [filteredTrend]);

  return (
    <Card className="border-gray-200 shadow-sm bg-white rounded-2xl overflow-hidden">
      <CardHeader className="border-b border-gray-100 pb-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base font-bold text-gray-900 flex items-center gap-2">
              <BarChart2 className="w-5 h-5 text-orange-600" /> Revenue & Sales Trends
            </CardTitle>
            <p className="text-xs text-gray-500 mt-0.5">
              Total Revenue in Period: <strong className="text-gray-900 font-bold">{formatCurrency(totalPeriodRevenue)}</strong>
            </p>
          </div>

          {/* Range Selector Buttons */}
          <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl self-start sm:self-auto">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setRangeFilter("7d")}
              className={`h-7 px-3 text-xs font-semibold rounded-lg transition-all ${
                rangeFilter === "7d" ? "bg-white text-orange-600 shadow-sm" : "text-gray-600 hover:text-gray-900"
              }`}
            >
              7 Days
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setRangeFilter("30d")}
              className={`h-7 px-3 text-xs font-semibold rounded-lg transition-all ${
                rangeFilter === "30d" ? "bg-white text-orange-600 shadow-sm" : "text-gray-600 hover:text-gray-900"
              }`}
            >
              30 Days
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setRangeFilter("90d")}
              className={`h-7 px-3 text-xs font-semibold rounded-lg transition-all ${
                rangeFilter === "90d" ? "bg-white text-orange-600 shadow-sm" : "text-gray-600 hover:text-gray-900"
              }`}
            >
              90 Days
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-6 pb-4">
        {filteredTrend.length === 0 ? (
          <div className="h-64 flex items-center justify-center text-xs text-gray-400">
            No sales data available for this range.
          </div>
        ) : (
          <div className="space-y-4">
            {/* Interactive Visual Bar Chart */}
            <div className="h-56 flex items-end gap-1.5 sm:gap-2 pt-6 pb-2 px-2 relative border-b border-gray-100">
              {filteredTrend.map((item, idx) => {
                const heightPercent = Math.max(8, Math.round((item.sales / maxSales) * 100));
                const isHovered = hoveredPoint?.date === item.date;

                return (
                  <div
                    key={item.date || idx}
                    onMouseEnter={() => setHoveredPoint(item)}
                    onMouseLeave={() => setHoveredPoint(null)}
                    className="flex-1 flex flex-col items-center group relative cursor-pointer"
                  >
                    {/* Tooltip */}
                    {isHovered && (
                      <div className="absolute -top-12 z-20 bg-gray-900 text-white text-[10px] font-bold py-1 px-2.5 rounded-lg shadow-xl whitespace-nowrap pointer-events-none animate-in fade-in zoom-in-95">
                        {formatDate(item.date)}: {formatCurrency(item.sales)}
                      </div>
                    )}

                    {/* Bar */}
                    <div
                      style={{ height: `${heightPercent}%` }}
                      className={`w-full max-w-[28px] rounded-t-lg transition-all duration-300 ${
                        isHovered || item.sales === maxSales
                          ? "bg-gradient-to-t from-orange-600 to-amber-500 shadow-md shadow-orange-500/30"
                          : "bg-orange-500/80 hover:bg-orange-600"
                      }`}
                    />
                  </div>
                );
              })}
            </div>

            {/* X-Axis Date Labels */}
            <div className="flex justify-between px-2 text-[10px] font-semibold text-gray-400">
              <span>{formatDate(filteredTrend[0]?.date)}</span>
              <span>{formatDate(filteredTrend[Math.floor(filteredTrend.length / 2)]?.date)}</span>
              <span>{formatDate(filteredTrend[filteredTrend.length - 1]?.date)}</span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
