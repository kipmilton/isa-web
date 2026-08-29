// @ts-nocheck
import React from "react";
import { ShoppingCart, CheckCircle2, Clock, XCircle, RefreshCw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AnalyticsData } from "@/services/vendorAnalyticsService";

interface AnalyticsOrderBreakdownProps {
  analytics: AnalyticsData;
}

export const AnalyticsOrderBreakdown: React.FC<AnalyticsOrderBreakdownProps> = ({ analytics }) => {
  const statusCounts = analytics.order_status_counts || {};
  
  const totalOrders = Object.values(statusCounts).reduce((acc, curr) => acc + (curr || 0), 0) || 1;

  const statuses = [
    { key: "completed", label: "Completed", count: statusCounts.completed || 0, color: "bg-emerald-500", text: "text-emerald-700", bg: "bg-emerald-50" },
    { key: "processing", label: "Processing", count: statusCounts.processing || 0, color: "bg-blue-500", text: "text-blue-700", bg: "bg-blue-50" },
    { key: "pending", label: "Pending Payment", count: statusCounts.pending || 0, color: "bg-amber-500", text: "text-amber-700", bg: "bg-amber-50" },
    { key: "on_hold", label: "On Hold", count: statusCounts.on_hold || 0, color: "bg-purple-500", text: "text-purple-700", bg: "bg-purple-50" },
    { key: "cancelled", label: "Cancelled", count: statusCounts.cancelled || 0, color: "bg-rose-500", text: "text-rose-700", bg: "bg-rose-50" },
    { key: "refunded", label: "Refunded", count: statusCounts.refunded || 0, color: "bg-gray-500", text: "text-gray-700", bg: "bg-gray-100" },
  ];

  return (
    <Card className="border-gray-200 shadow-sm bg-white rounded-2xl overflow-hidden">
      <CardHeader className="border-b border-gray-100 pb-4">
        <CardTitle className="text-base font-bold text-gray-900 flex items-center justify-between">
          <span className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5 text-blue-600" /> Order Fulfillment Status
          </span>
          <span className="text-xs font-semibold text-gray-500">
            Total Orders: <strong className="text-gray-900">{totalOrders}</strong>
          </span>
        </CardTitle>
      </CardHeader>

      <CardContent className="pt-6 pb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {statuses.map((item) => {
            const percent = Math.round((item.count / totalOrders) * 100);

            return (
              <div key={item.key} className={`p-4 rounded-xl border border-gray-100 ${item.bg} space-y-2`}>
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-bold ${item.text}`}>{item.label}</span>
                  <span className="text-xs font-black text-gray-900">
                    {item.count} <span className="text-[10px] font-semibold text-gray-500">({percent}%)</span>
                  </span>
                </div>

                <div className="h-2 w-full bg-gray-200/80 rounded-full overflow-hidden">
                  <div
                    style={{ width: `${percent}%` }}
                    className={`h-full ${item.color} transition-all duration-500 rounded-full`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
};
