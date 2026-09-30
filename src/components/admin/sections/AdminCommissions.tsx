// @ts-nocheck
import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { 
  Percent, 
  Search, 
  Plus, 
  Edit, 
  Trash2, 
  RefreshCw, 
  Calculator, 
  CheckCircle2, 
  TrendingUp, 
  TrendingDown,
  Layers,
  Sparkles,
  DownloadCloud
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { COMMISSION_RATES_2026, CommissionService } from "@/services/commissionService";

export interface CommissionRecord {
  id: string;
  main_category: string;
  subcategory: string | null;
  standard_rate: number;
  premium_rate: number;
  is_active: boolean;
  updated_at?: string;
}

export default function AdminCommissions() {
  const [rates, setRates] = useState<CommissionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>("all");
  
  // Edit / Create Dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<CommissionRecord | null>(null);
  const [formData, setFormData] = useState({
    main_category: "",
    subcategory: "",
    standard_rate: 10.0,
    premium_rate: 5.0,
    is_active: true
  });
  const [isSaving, setIsSaving] = useState(false);

  // Quick Calculator state
  const [calcCategory, setCalcCategory] = useState("Electronics");
  const [calcSubcategory, setCalcSubcategory] = useState("Mobile Phones & Tablets");
  const [calcPrice, setCalcPrice] = useState(10000);

  const { toast } = useToast();

  // Load rates from DB or fallback to COMMISSION_RATES_2026
  useEffect(() => {
    loadRates();
  }, []);

  const buildBuiltInRatesList = (): CommissionRecord[] => {
    const list: CommissionRecord[] = [];
    let index = 1;

    Object.entries(COMMISSION_RATES_2026).forEach(([cat, conf]) => {
      // Category general default
      list.push({
        id: `default-${index++}`,
        main_category: cat,
        subcategory: null,
        standard_rate: conf.defaultRate,
        premium_rate: Math.max(3.0, conf.defaultRate - 5.0),
        is_active: true
      });

      // Subcategories
      if (conf.subcategories) {
        Object.entries(conf.subcategories).forEach(([sub, rate]) => {
          list.push({
            id: `sub-${index++}`,
            main_category: cat,
            subcategory: sub,
            standard_rate: rate,
            premium_rate: Math.max(3.0, rate - 5.0),
            is_active: true
          });
        });
      }
    });

    return list;
  };

  const loadRates = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('vendor_commissions')
        .select('*')
        .order('main_category', { ascending: true })
        .order('subcategory', { ascending: true });

      if (error || !data || data.length === 0) {
        const fallbackList = buildBuiltInRatesList();
        setRates(fallbackList);
      } else {
        // Map database records supporting freemium_commission_rate, standard_rate, and fallback defaults
        const mappedList: CommissionRecord[] = data.map((item: any, idx: number) => {
          const rawStd = item.freemium_commission_rate ?? item.standard_rate;
          const fallbackStd = CommissionService.getCategoryCommissionRate(item.main_category, item.subcategory);
          const stdRate = rawStd !== undefined && rawStd !== null && !isNaN(Number(rawStd)) 
            ? Number(rawStd) 
            : fallbackStd;

          const rawPrem = item.premium_commission_rate ?? item.premium_rate;
          const premRate = rawPrem !== undefined && rawPrem !== null && !isNaN(Number(rawPrem))
            ? Number(rawPrem)
            : Math.max(3.0, stdRate - 5.0);

          return {
            id: item.id || `rec-${idx}`,
            main_category: item.main_category || "Uncategorized",
            subcategory: item.subcategory || null,
            standard_rate: stdRate,
            premium_rate: premRate,
            is_active: item.is_active !== false,
            updated_at: item.updated_at
          };
        });

        setRates(mappedList);
      }
    } catch (err) {
      console.error("Error loading commissions:", err);
      setRates(buildBuiltInRatesList());
    } finally {
      setLoading(false);
    }
  };

  // Sync official 2026 rates to database
  const handleSyncOfficialRates = async () => {
    if (!confirm("This will update/sync the official 2026 commission rates to the Supabase database. Continue?")) {
      return;
    }

    setIsSyncing(true);
    try {
      const ratesToSync = [];
      Object.entries(COMMISSION_RATES_2026).forEach(([mainCat, conf]) => {
        // Main category default rate
        ratesToSync.push({
          main_category: mainCat,
          subcategory: null,
          category_path: mainCat,
          freemium_commission_rate: conf.defaultRate,
          premium_commission_rate: Math.max(3.0, conf.defaultRate - 5.0),
          is_active: true
        });

        if (conf.subcategories) {
          Object.entries(conf.subcategories).forEach(([subCat, rate]) => {
            ratesToSync.push({
              main_category: mainCat,
              subcategory: subCat,
              category_path: `${mainCat}/${subCat}`,
              freemium_commission_rate: rate,
              premium_commission_rate: Math.max(3.0, rate - 5.0),
              is_active: true
            });
          });
        }
      });

      // Clear existing records and re-insert fresh 2026 rate schedule
      await supabase.from('vendor_commissions').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      const { error } = await supabase.from('vendor_commissions').insert(ratesToSync);

      if (error) throw error;

      toast({
        title: "2026 Rates Synced",
        description: `Successfully synced ${ratesToSync.length} official commission rates to Supabase database.`
      });

      loadRates();
    } catch (err: any) {
      toast({
        title: "Sync Error",
        description: err.message || "Could not sync rates to Supabase database.",
        variant: "destructive"
      });
    } finally {
      setIsSyncing(false);
    }
  };

  const mainCategoriesList = useMemo(() => {
    const set = new Set<string>();
    rates.forEach(r => {
      if (r.main_category) set.add(r.main_category);
    });
    return Array.from(set).sort();
  }, [rates]);

  const filteredRates = useMemo(() => {
    return rates.filter(item => {
      const matchesCategory = selectedCategoryFilter === "all" || item.main_category === selectedCategoryFilter;
      const query = searchQuery.toLowerCase().trim();
      const matchesSearch = 
        !query ||
        item.main_category.toLowerCase().includes(query) ||
        (item.subcategory && item.subcategory.toLowerCase().includes(query));
      return matchesCategory && matchesSearch;
    });
  }, [rates, selectedCategoryFilter, searchQuery]);

  // Statistics
  const stats = useMemo(() => {
    if (rates.length === 0) return { total: 0, minRate: 10, maxRate: 10, defaultRate: 10 };
    const validRates = rates.map(r => r.standard_rate).filter(r => !isNaN(r));
    return {
      total: rates.length,
      minRate: validRates.length > 0 ? Math.min(...validRates) : 10,
      maxRate: validRates.length > 0 ? Math.max(...validRates) : 10,
      defaultRate: CommissionService.DEFAULT_COMMISSION_RATE
    };
  }, [rates]);

  // Open Create Dialog
  const handleOpenCreate = () => {
    setEditingItem(null);
    setFormData({
      main_category: mainCategoriesList[0] || "Electronics",
      subcategory: "",
      standard_rate: 10.0,
      premium_rate: 5.0,
      is_active: true
    });
    setDialogOpen(true);
  };

  // Open Edit Dialog
  const handleOpenEdit = (item: CommissionRecord) => {
    setEditingItem(item);
    setFormData({
      main_category: item.main_category,
      subcategory: item.subcategory || "",
      standard_rate: Number(item.standard_rate) || 10.0,
      premium_rate: Number(item.premium_rate) || 5.0,
      is_active: item.is_active !== false
    });
    setDialogOpen(true);
  };

  // Save Rate
  const handleSaveRate = async () => {
    if (!formData.main_category.trim()) {
      toast({ title: "Validation Error", description: "Main category is required.", variant: "destructive" });
      return;
    }

    setIsSaving(true);
    try {
      const cleanSub = formData.subcategory?.trim() || null;
      const stdRate = Number(formData.standard_rate) || 10.0;
      const premRate = Number(formData.premium_rate) || Math.max(3.0, stdRate - 5.0);

      const payload = {
        main_category: formData.main_category.trim(),
        subcategory: cleanSub,
        category_path: cleanSub ? `${formData.main_category.trim()}/${cleanSub}` : formData.main_category.trim(),
        freemium_commission_rate: stdRate,
        premium_commission_rate: premRate,
        is_active: formData.is_active,
        updated_at: new Date().toISOString()
      };

      if (editingItem && !editingItem.id.startsWith("default-") && !editingItem.id.startsWith("sub-") && !editingItem.id.startsWith("rec-")) {
        // Update existing record in Supabase
        const { error } = await supabase
          .from('vendor_commissions')
          .update(payload)
          .eq('id', editingItem.id);

        if (error) throw error;
      } else {
        // Upsert / Insert into Supabase
        const { error } = await supabase
          .from('vendor_commissions')
          .upsert([payload]);

        if (error) {
          console.warn("Could not upsert to Supabase vendor_commissions:", error);
        }
      }

      // Update in-memory reference table
      if (!COMMISSION_RATES_2026[formData.main_category]) {
        COMMISSION_RATES_2026[formData.main_category] = { defaultRate: stdRate };
      }
      if (cleanSub) {
        if (!COMMISSION_RATES_2026[formData.main_category].subcategories) {
          COMMISSION_RATES_2026[formData.main_category].subcategories = {};
        }
        COMMISSION_RATES_2026[formData.main_category].subcategories[cleanSub] = stdRate;
      } else {
        COMMISSION_RATES_2026[formData.main_category].defaultRate = stdRate;
      }

      toast({
        title: "Commission Rate Saved",
        description: `Rate for ${formData.main_category}${cleanSub ? ` - ${cleanSub}` : ' (Category Default)'} set to ${stdRate}%.`
      });

      setDialogOpen(false);
      loadRates();
    } catch (err: any) {
      toast({
        title: "Save Error",
        description: err.message || "Failed to update commission rate in database.",
        variant: "destructive"
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Delete Rate
  const handleDeleteRate = async (item: CommissionRecord) => {
    if (!confirm(`Are you sure you want to delete the commission rate for ${item.main_category} ${item.subcategory ? `(${item.subcategory})` : ''}?`)) {
      return;
    }

    try {
      if (!item.id.startsWith("default-") && !item.id.startsWith("sub-") && !item.id.startsWith("rec-")) {
        const { error } = await supabase
          .from('vendor_commissions')
          .delete()
          .eq('id', item.id);
        if (error) throw error;
      }

      // Update in memory
      if (COMMISSION_RATES_2026[item.main_category]) {
        if (item.subcategory && COMMISSION_RATES_2026[item.main_category].subcategories) {
          delete COMMISSION_RATES_2026[item.main_category].subcategories[item.subcategory];
        }
      }

      setRates(prev => prev.filter(r => r.id !== item.id));
      toast({ title: "Rate Removed", description: "Commission rate has been removed." });
    } catch (err: any) {
      toast({ title: "Delete Error", description: err.message, variant: "destructive" });
    }
  };

  // Calculator preview values
  const calcRate = useMemo(() => {
    return CommissionService.getCategoryCommissionRate(calcCategory, calcSubcategory);
  }, [calcCategory, calcSubcategory]);

  const calcCommissionAmount = (calcPrice * calcRate) / 100;
  const calcVendorPayout = calcPrice - calcCommissionAmount;

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <Percent className="w-8 h-8 text-primary" />
            Vendor Commission Rates
          </h1>
          <p className="text-slate-500 mt-1">
            Manage category-based commission percentages applied to vendor product sales and payouts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleSyncOfficialRates} disabled={isSyncing || loading}>
            <DownloadCloud className={`w-4 h-4 mr-2 ${isSyncing ? 'animate-bounce' : ''}`} />
            Sync 2026 Rates
          </Button>
          <Button variant="outline" size="sm" onClick={loadRates} disabled={loading}>
            <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button size="sm" onClick={handleOpenCreate} className="bg-primary hover:bg-primary/90">
            <Plus className="w-4 h-4 mr-2" />
            Add Custom Rate
          </Button>
        </div>
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-slate-200">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Configured Categories</CardTitle>
            <Layers className="w-4 h-4 text-slate-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900">{stats.total}</div>
            <p className="text-xs text-slate-500 mt-1">Active categories & subcategories</p>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Default Baseline Rate</CardTitle>
            <Sparkles className="w-4 h-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">{stats.defaultRate}%</div>
            <p className="text-xs text-slate-500 mt-1">Applied to any unlisted category</p>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Lowest Commission</CardTitle>
            <TrendingDown className="w-4 h-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600">{stats.minRate}%</div>
            <p className="text-xs text-slate-500 mt-1">e.g. Computers, Laptops & TVs</p>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Highest Commission</CardTitle>
            <TrendingUp className="w-4 h-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600">{stats.maxRate}%</div>
            <p className="text-xs text-slate-500 mt-1">e.g. Beauty & Personal Care, Fragrances</p>
          </CardContent>
        </Card>
      </div>

      {/* Live Calculator Card */}
      <Card className="bg-gradient-to-r from-blue-50/70 via-indigo-50/50 to-purple-50/70 border-blue-100">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Calculator className="w-5 h-5 text-blue-600" />
            <CardTitle className="text-base text-blue-900 font-semibold">Live Commission & Payout Calculator</CardTitle>
          </div>
          <CardDescription className="text-slate-600">
            Preview how vendor earnings and MyPlug revenue are calculated for any product price.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
            <div>
              <Label className="text-xs text-slate-600">Main Category</Label>
              <Select value={calcCategory} onValueChange={setCalcCategory}>
                <SelectTrigger className="bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {mainCategoriesList.map(cat => (
                    <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs text-slate-600">Subcategory (Optional)</Label>
              <Input
                value={calcSubcategory}
                onChange={e => setCalcSubcategory(e.target.value)}
                placeholder="e.g. Laptops"
                className="bg-white"
              />
            </div>

            <div>
              <Label className="text-xs text-slate-600">Product Price (KES)</Label>
              <Input
                type="number"
                value={calcPrice}
                onChange={e => setCalcPrice(Math.max(0, Number(e.target.value)))}
                className="bg-white font-medium"
              />
            </div>

            <div className="p-3 bg-white rounded-lg border border-blue-200 shadow-sm flex flex-col justify-center">
              <div className="flex justify-between text-xs text-slate-500">
                <span>Applied Rate:</span>
                <span className="font-bold text-blue-600">{calcRate}%</span>
              </div>
              <div className="flex justify-between text-xs text-slate-700 mt-1">
                <span>MyPlug Commission:</span>
                <span className="font-bold text-amber-700">KES {calcCommissionAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
              <div className="flex justify-between text-xs font-semibold text-emerald-700 mt-1 pt-1 border-t border-slate-100">
                <span>Vendor Payout:</span>
                <span>KES {calcVendorPayout.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Filter and Search Controls */}
      <Card className="border-slate-200">
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row gap-4 justify-between items-center">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
              <Input
                placeholder="Search category or subcategory..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto">
              <span className="text-xs font-medium text-slate-500 whitespace-nowrap">Filter Category:</span>
              <Select value={selectedCategoryFilter} onValueChange={setSelectedCategoryFilter}>
                <SelectTrigger className="w-full sm:w-60">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories ({rates.length})</SelectItem>
                  {mainCategoriesList.map(cat => (
                    <SelectItem key={cat} value={cat}>
                      {cat}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Commission Rates Table */}
      <Card className="border-slate-200 overflow-hidden">
        <CardHeader className="bg-slate-50/50 border-b border-slate-100">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-lg">Commission Rates Directory</CardTitle>
              <CardDescription>
                Showing {filteredRates.length} configured rates. Unlisted categories automatically use 10% default.
              </CardDescription>
            </div>
            <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
              2026 Rate Schedule
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50/50">
                  <TableHead className="font-semibold text-slate-700">Main Category</TableHead>
                  <TableHead className="font-semibold text-slate-700">Subcategory / Scope</TableHead>
                  <TableHead className="font-semibold text-slate-700 text-center">Standard Rate</TableHead>
                  <TableHead className="font-semibold text-slate-700 text-center">Premium Plan Rate</TableHead>
                  <TableHead className="font-semibold text-slate-700 text-center">Status</TableHead>
                  <TableHead className="font-semibold text-slate-700 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRates.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-32 text-center text-slate-400">
                      No commission rates match your filter.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredRates.map((item) => (
                    <TableRow key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      <TableCell className="font-medium text-slate-900">
                        <Badge variant="secondary" className="font-normal bg-slate-100 text-slate-800">
                          {item.main_category}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {item.subcategory ? (
                          <span className="text-slate-800 font-medium">{item.subcategory}</span>
                        ) : (
                          <span className="text-slate-400 italic text-xs">Category Default (All other subcategories)</span>
                        )}
                      </TableCell>
                      <TableCell className="text-center font-bold text-slate-900">
                        <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-100 font-semibold px-2.5 py-0.5">
                          {item.standard_rate}%
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center font-medium text-purple-700">
                        <Badge variant="outline" className="text-purple-700 border-purple-200 bg-purple-50">
                          {item.premium_rate}%
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center">
                        {item.is_active ? (
                          <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100 font-normal">
                            <CheckCircle2 className="w-3 h-3 mr-1" /> Active
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-slate-400">
                            Inactive
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleOpenEdit(item)}
                            className="h-8 w-8 p-0 text-slate-600 hover:text-blue-600 hover:bg-blue-50"
                            title="Edit Rate"
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteRate(item)}
                            className="h-8 w-8 p-0 text-slate-400 hover:text-red-600 hover:bg-red-50"
                            title="Delete Rate"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Edit / Create Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingItem ? "Edit Commission Rate" : "Add Commission Rate"}
            </DialogTitle>
            <DialogDescription>
              Set the commission percentage taken by MyPlug on sales in this category.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-3">
            <div>
              <Label className="text-sm font-medium">Main Category *</Label>
              <Input
                value={formData.main_category}
                onChange={e => setFormData(prev => ({ ...prev, main_category: e.target.value }))}
                placeholder="e.g. Electronics, Fashion, Beauty & Personal Care"
                className="mt-1"
              />
            </div>

            <div>
              <Label className="text-sm font-medium">Subcategory (Optional)</Label>
              <Input
                value={formData.subcategory}
                onChange={e => setFormData(prev => ({ ...prev, subcategory: e.target.value }))}
                placeholder="Leave blank to apply to all subcategories"
                className="mt-1"
              />
              <p className="text-xs text-slate-400 mt-1">
                If left empty, this rate serves as the category default.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-sm font-medium">Standard Rate (%) *</Label>
                <div className="relative mt-1">
                  <Input
                    type="number"
                    step="0.1"
                    min="0"
                    max="100"
                    value={formData.standard_rate === "" ? "" : formData.standard_rate}
                    onChange={e => {
                      const val = e.target.value === "" ? "" : parseFloat(e.target.value);
                      setFormData(prev => ({ ...prev, standard_rate: val }));
                    }}
                    className="pr-8"
                  />
                  <Percent className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                </div>
              </div>

              <div>
                <Label className="text-sm font-medium">Premium Rate (%) *</Label>
                <div className="relative mt-1">
                  <Input
                    type="number"
                    step="0.1"
                    min="0"
                    max="100"
                    value={formData.premium_rate === "" ? "" : formData.premium_rate}
                    onChange={e => {
                      const val = e.target.value === "" ? "" : parseFloat(e.target.value);
                      setFormData(prev => ({ ...prev, premium_rate: val }));
                    }}
                    className="pr-8"
                  />
                  <Percent className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t">
              <div>
                <Label className="text-sm font-medium">Active Status</Label>
                <p className="text-xs text-slate-500">Enable this rate for live calculation</p>
              </div>
              <Switch
                checked={formData.is_active}
                onCheckedChange={checked => setFormData(prev => ({ ...prev, is_active: checked }))}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={isSaving}>
              Cancel
            </Button>
            <Button onClick={handleSaveRate} disabled={isSaving} className="bg-primary hover:bg-primary/90">
              {isSaving ? "Saving..." : "Save Commission Rate"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
