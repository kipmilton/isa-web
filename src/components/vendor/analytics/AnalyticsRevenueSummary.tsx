// @ts-nocheck
import React from "react";
import { DollarSign, Percent, Tag, Truck, Receipt } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AnalyticsData } from "@/services/vendorAnalyticsService";

interface AnalyticsRevenueSummaryProps {
  analytics: AnalyticsData;
}

export const AnalyticsRevenueSummary: React.FC<AnalyticsRevenueSummaryProps> = ({ analytics }) => {
  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("en-KE", {
      style: "currency",
      currency: "KES",
      maximumFractionDigits: 0,
    }).format(val || 0).replace("KES", "KSh");
  };

  const metrics = [
    { label: "Gross Sales", value: analytics.gross_sales, icon: DollarSign, color: "text-emerald-600", desc: "Total sales before deductions" },
    { label: "Net Sales", value: analytics.net_sales, icon: Receipt, color: "text-blue-600", desc: "Sales after taxes & shipping" },
    { label: "Discounts Issued", value: analytics.total_discounts, icon: Tag, color: "text-amber-600", desc: "Coupons & promotional discounts" },
    { label: "Refunds Processed", value: analytics.total_refunds, icon: Percent, color: "text-rose-600", desc: "Total refunded customer payments" },
    { label: "Taxes Collected", value: analytics.total_tax, icon: Receipt, color: "text-purple-600", desc: "Sales tax & VAT collected" },
    { label: "Shipping Fees", value: analytics.total_shipping, icon: Truck, color: "text-cyan-600", desc: "Shipping & delivery fees" },
  ];

  return (
    <Card className="border-gray-200 shadow-sm bg-white rounded-2xl overflow-hidden">
      <CardHeader className="border-b border-gray-100 pb-4">
        <CardTitle className="text-base font-bold text-gray-900 flex items-center gap-2">
          <DollarSign className="w-5 h-5 text-emerald-600" /> Financial & Revenue Summary
        </CardTitle>
      </CardHeader>

      <CardContent className="pt-6 pb-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {metrics.map((item, idx) => {
            const Icon = item.icon;

            return (
              <div key={idx} className="p-4 rounded-xl border border-gray-100 bg-gray-50/50 hover:bg-white hover:shadow-md transition-all space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-gray-600">{item.label}</span>
                  <Icon className={`w-4 h-4 ${item.color}`} />
                </div>
                <div className={`text-xl font-black ${item.color}`}>
                  {formatCurrency(item.value)}
                </div>
                <p className="text-[10px] text-gray-400 font-medium">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
};
