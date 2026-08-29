// @ts-nocheck
import React from "react";
import { AlertTriangle, CheckCircle, PackageX, Boxes, ShieldAlert } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AnalyticsData, LowStockItem } from "@/services/vendorAnalyticsService";

interface AnalyticsInventoryProps {
  analytics: AnalyticsData;
}

export const AnalyticsInventory: React.FC<AnalyticsInventoryProps> = ({ analytics }) => {
  const lowStockItems: LowStockItem[] = analytics.low_stock_items || [];

  return (
    <div className="space-y-6">
      {/* Inventory KPI Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card className="border-gray-200 shadow-sm bg-white rounded-2xl">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Total Products</span>
              <Boxes className="w-4 h-4 text-gray-400" />
            </div>
            <div className="text-xl font-black text-gray-900 mt-2">
              {analytics.total_products_count}
            </div>
            <p className="text-[10px] text-gray-400 mt-1">{analytics.total_units_in_stock} total units</p>
          </CardContent>
        </Card>

        <Card className="border-emerald-200 bg-emerald-50/40 rounded-2xl">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">In Stock</span>
              <CheckCircle className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-xl font-black text-emerald-900 mt-2">
              {analytics.in_stock_count}
            </div>
            <p className="text-[10px] text-emerald-600 mt-1">Healthy inventory</p>
          </CardContent>
        </Card>

        <Card className="border-amber-200 bg-amber-50/40 rounded-2xl">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700">Low Stock</span>
              <AlertTriangle className="w-4 h-4 text-amber-600" />
            </div>
            <div className="text-xl font-black text-amber-900 mt-2">
              {analytics.low_stock_count}
            </div>
            <p className="text-[10px] text-amber-600 mt-1">Reorder suggested</p>
          </CardContent>
        </Card>

        <Card className="border-rose-200 bg-rose-50/40 rounded-2xl">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700">Out of Stock</span>
              <PackageX className="w-4 h-4 text-rose-600" />
            </div>
            <div className="text-xl font-black text-rose-900 mt-2">
              {analytics.out_of_stock_count}
            </div>
            <p className="text-[10px] text-rose-600 mt-1">Restock required</p>
          </CardContent>
        </Card>
      </div>

      {/* Low Stock Alert Table */}
      <Card className="border-gray-200 shadow-sm bg-white rounded-2xl overflow-hidden">
        <CardHeader className="border-b border-gray-100 pb-4">
          <CardTitle className="text-base font-bold text-gray-900 flex items-center justify-between">
            <span className="flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-amber-600" /> Inventory Alerts & Low Stock Items
            </span>
            {lowStockItems.length > 0 && (
              <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-800 text-[10px] font-bold">
                {lowStockItems.length} Needs Attention
              </Badge>
            )}
          </CardTitle>
        </CardHeader>

        <CardContent className="p-0">
          {lowStockItems.length === 0 ? (
            <div className="p-8 text-center text-xs text-gray-400 flex flex-col items-center gap-2">
              <CheckCircle className="w-8 h-8 text-emerald-500" />
              <p className="font-semibold text-gray-700">All products have healthy stock levels!</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 border-b border-gray-100 text-[11px] font-bold uppercase tracking-wider text-gray-500">
                  <tr>
                    <th className="py-3 px-4">Product Name</th>
                    <th className="py-3 px-4">SKU</th>
                    <th className="py-3 px-4 text-center">Current Stock</th>
                    <th className="py-3 px-4 text-center">Threshold</th>
                    <th className="py-3 px-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 font-medium">
                  {lowStockItems.map((item) => {
                    const isOutOfStock = item.status === "out_of_stock" || item.current_stock <= 0;
                    return (
                      <tr key={item.id} className="hover:bg-amber-50/30 transition-colors">
                        <td className="py-3 px-4 font-semibold text-gray-900">
                          {item.name}
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] text-gray-500">
                          {item.sku}
                        </td>
                        <td className="py-3 px-4 text-center font-bold">
                          <span className={isOutOfStock ? "text-rose-600" : "text-amber-600"}>
                            {item.current_stock}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center text-gray-500">
                          {item.threshold}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <Badge className={
                            isOutOfStock
                              ? "bg-rose-100 text-rose-800 border-rose-200 text-[10px] font-bold"
                              : "bg-amber-100 text-amber-800 border-amber-200 text-[10px] font-bold"
                          }>
                            {isOutOfStock ? "Out of Stock" : "Low Stock"}
                          </Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
