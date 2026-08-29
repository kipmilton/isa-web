// @ts-nocheck
import React from "react";
import { TrendingUp, TrendingDown, DollarSign, ShoppingBag, ShoppingCart, Layers } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { AnalyticsData } from "@/services/vendorAnalyticsService";

interface AnalyticsOverviewCardsProps {
  analytics: AnalyticsData;
}

export const AnalyticsOverviewCards: React.FC<AnalyticsOverviewCardsProps> = ({ analytics }) => {
  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("en-KE", {
      style: "currency",
      currency: "KES",
      maximumFractionDigits: 0,
    }).format(val || 0).replace("KES", "KSh");
  };

  const salesTrendUp = (analytics.sales_change_percent || 0) >= 0;
  const ordersTrendUp = (analytics.orders_change_percent || 0) >= 0;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* Today's Sales */}
      <Card className="border-gray-200 shadow-sm hover:shadow-md transition-shadow bg-white rounded-2xl overflow-hidden">
        <CardContent className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-gray-500">
              Today's Sales
            </span>
            <div className="w-9 h-9 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>

          <div className="mt-3">
            <div className="text-2xl font-black text-gray-900 tracking-tight">
              {formatCurrency(analytics.today_sales)}
            </div>
            <div className="flex items-center gap-1.5 mt-1.5">
              <span className={`inline-flex items-center gap-0.5 text-xs font-bold px-2 py-0.5 rounded-md ${
                salesTrendUp ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
              }`}>
                {salesTrendUp ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                {Math.abs(analytics.sales_change_percent || 0)}%
              </span>
              <span className="text-[11px] text-gray-400 font-medium">vs yesterday</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Orders Today */}
      <Card className="border-gray-200 shadow-sm hover:shadow-md transition-shadow bg-white rounded-2xl overflow-hidden">
        <CardContent className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-gray-500">
              Orders Today
            </span>
            <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center">
              <ShoppingCart className="w-5 h-5" />
            </div>
          </div>

          <div className="mt-3">
            <div className="text-2xl font-black text-gray-900 tracking-tight">
              {analytics.today_orders}
            </div>
            <div className="flex items-center gap-1.5 mt-1.5">
              <span className={`inline-flex items-center gap-0.5 text-xs font-bold px-2 py-0.5 rounded-md ${
                ordersTrendUp ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
              }`}>
                {ordersTrendUp ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                {Math.abs(analytics.orders_change_percent || 0)}%
              </span>
              <span className="text-[11px] text-gray-400 font-medium">vs yesterday</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Average Order Value */}
      <Card className="border-gray-200 shadow-sm hover:shadow-md transition-shadow bg-white rounded-2xl overflow-hidden">
        <CardContent className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-gray-500">
              Average Order Value
            </span>
            <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center">
              <ShoppingBag className="w-5 h-5" />
            </div>
          </div>

          <div className="mt-3">
            <div className="text-2xl font-black text-gray-900 tracking-tight">
              {formatCurrency(analytics.avg_order_value)}
            </div>
            <p className="text-[11px] text-gray-400 font-medium mt-2">
              Based on overall store sales
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Products Sold Today */}
      <Card className="border-gray-200 shadow-sm hover:shadow-md transition-shadow bg-white rounded-2xl overflow-hidden">
        <CardContent className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-gray-500">
              Units Sold Today
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
              <Layers className="w-5 h-5" />
            </div>
          </div>

          <div className="mt-3">
            <div className="text-2xl font-black text-gray-900 tracking-tight">
              {analytics.today_units_sold} <span className="text-xs font-bold text-gray-400">units</span>
            </div>
            <p className="text-[11px] text-gray-400 font-medium mt-2">
              Items dispatched & sold today
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
