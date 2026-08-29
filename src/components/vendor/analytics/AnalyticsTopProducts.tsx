// @ts-nocheck
import React from "react";
import { Award, Package } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TopProductItem } from "@/services/vendorAnalyticsService";

interface AnalyticsTopProductsProps {
  topProducts: TopProductItem[];
}

export const AnalyticsTopProducts: React.FC<AnalyticsTopProductsProps> = ({ topProducts = [] }) => {
  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("en-KE", {
      style: "currency",
      currency: "KES",
      maximumFractionDigits: 0,
    }).format(val || 0).replace("KES", "KSh");
  };

  return (
    <Card className="border-gray-200 shadow-sm bg-white rounded-2xl overflow-hidden">
      <CardHeader className="border-b border-gray-100 pb-4">
        <CardTitle className="text-base font-bold text-gray-900 flex items-center justify-between">
          <span className="flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-500" /> Top Selling Products
          </span>
          <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-800 text-[10px] font-bold">
            Best Performers
          </Badge>
        </CardTitle>
      </CardHeader>

      <CardContent className="p-0">
        {!Array.isArray(topProducts) || topProducts.length === 0 ? (
          <div className="p-8 text-center text-xs text-gray-400">
            No sales recorded by product yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 border-b border-gray-100 text-[11px] font-bold uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="py-3 px-4">#</th>
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-4 text-center">Units Sold</th>
                  <th className="py-3 px-4 text-center">Orders</th>
                  <th className="py-3 px-4 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 font-medium">
                {topProducts.map((item, index) => (
                  <tr key={item.id || index} className="hover:bg-orange-50/40 transition-colors">
                    <td className="py-3 px-4 text-gray-400 font-bold text-[11px]">
                      {index + 1}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-gray-100 border border-gray-200 overflow-hidden shrink-0 flex items-center justify-center">
                          {item.main_image ? (
                            <img
                              src={item.main_image}
                              alt={item.name}
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                (e.target as HTMLImageElement).style.display = "none";
                              }}
                            />
                          ) : (
                            <Package className="w-5 h-5 text-gray-400" />
                          )}
                        </div>
                        <span className="font-semibold text-gray-900 line-clamp-1 max-w-xs">
                          {item.name}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-center font-bold text-gray-800">
                      {item.units} units
                    </td>
                    <td className="py-3 px-4 text-center text-gray-600">
                      {item.ordersCount}
                    </td>
                    <td className="py-3 px-4 text-right font-black text-emerald-600">
                      {formatCurrency(item.revenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
