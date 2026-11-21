// @ts-nocheck
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { 
  Plus, 
  Edit, 
  Trash2, 
  Eye, 
  EyeOff, 
  Sparkles,
  ShoppingBag,
  Store,
  Search,
  Check,
  Image as ImageIcon,
  Tag,
  Layers,
  ArrowRight
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { PromotionService, Promotion, CreatePromotionData } from "@/services/promotionService";
import { supabase } from "@/integrations/supabase/client";
import LaunchPromoPanel from "./LaunchPromoPanel";

interface AdminPromotionsProps {
  user?: any;
}

const AdminPromotions = ({ user }: AdminPromotionsProps) => {
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [selectedPromo, setSelectedPromo] = useState<Promotion | null>(null);

  // Vendor & Product Picker State
  const [vendors, setVendors] = useState<any[]>([]);
  const [selectedVendorFilter, setSelectedVendorFilter] = useState<string>("all");
  const [vendorProducts, setVendorProducts] = useState<any[]>([]);
  const [productSearch, setProductSearch] = useState<string>("");
  const [loadingProducts, setLoadingProducts] = useState(false);

  const { toast } = useToast();

  const [formData, setFormData] = useState<CreatePromotionData>({
    title: '',
    description: '',
    badge_text: 'Weekend deal',
    button_text: 'Shop now',
    images: ['', '', ''],
    product_ids: [],
    vendor_id: null,
    is_active: true,
    sort_order: 0
  });

  useEffect(() => {
    loadPromotions();
    loadVendors();
  }, []);

  const loadPromotions = async () => {
    try {
      setLoading(true);
      const data = await PromotionService.getAllPromotions();
      setPromotions(data);
    } catch (error) {
      console.error('Error loading promotions:', error);
      toast({
        title: "Error",
        description: "Failed to load promotions",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const loadVendors = async () => {
    try {
      const vList = await PromotionService.getVendors();
      setVendors(vList);
    } catch (e) {
      console.error("Error loading vendors:", e);
    }
  };

  const loadProducts = async (vendorId: string) => {
    try {
      setLoadingProducts(true);
      const prods = await PromotionService.getProductsByVendor(vendorId);
      setVendorProducts(prods);
    } catch (e) {
      console.error("Error loading vendor products:", e);
    } finally {
      setLoadingProducts(false);
    }
  };

  useEffect(() => {
    if (showCreateDialog || showEditDialog) {
      loadProducts(selectedVendorFilter);
    }
  }, [selectedVendorFilter, showCreateDialog, showEditDialog]);

  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      badge_text: 'Weekend deal',
      button_text: 'Shop now',
      images: ['', '', ''],
      product_ids: [],
      vendor_id: null,
      is_active: true,
      sort_order: 0
    });
    setSelectedVendorFilter("all");
    setProductSearch("");
  };

  const handleOpenCreate = () => {
    resetForm();
    setShowCreateDialog(true);
  };

  const handleOpenEdit = (promo: Promotion) => {
    setSelectedPromo(promo);
    const rawImages = promo.images || [];
    const paddedImages = [
      rawImages[0] || '',
      rawImages[1] || '',
      rawImages[2] || ''
    ];
    setFormData({
      title: promo.title || '',
      description: promo.description || '',
      badge_text: promo.badge_text || 'Weekend deal',
      button_text: promo.button_text || 'Shop now',
      images: paddedImages,
      product_ids: promo.product_ids || [],
      vendor_id: promo.vendor_id || null,
      is_active: promo.is_active !== false,
      sort_order: promo.sort_order || 0
    });
    setSelectedVendorFilter(promo.vendor_id || "all");
    setProductSearch("");
    setShowEditDialog(true);
  };

  const handleToggleProductSelection = (productId: string) => {
    const current = formData.product_ids || [];
    if (current.includes(productId)) {
      setFormData({
        ...formData,
        product_ids: current.filter(id => id !== productId)
      });
    } else {
      setFormData({
        ...formData,
        product_ids: [...current, productId]
      });
    }
  };

  const handleImageChange = (index: number, val: string) => {
    const imgs = [...(formData.images || ['', '', ''])];
    imgs[index] = val;
    setFormData({ ...formData, images: imgs });
  };

  const handleCreatePromo = async () => {
    if (!formData.title || !formData.description) {
      toast({
        title: "Missing Fields",
        description: "Please enter both title and description.",
        variant: "destructive"
      });
      return;
    }

    const cleanImages = (formData.images || []).filter(img => Boolean(img?.trim()));
    if (cleanImages.length === 0) {
      toast({
        title: "Images required",
        description: "Please provide at least 1 image URL (up to 3 images).",
        variant: "destructive"
      });
      return;
    }

    setSaving(true);
    try {
      await PromotionService.createPromotion({
        ...formData,
        images: cleanImages,
        vendor_id: selectedVendorFilter !== "all" ? selectedVendorFilter : null
      });

      toast({
        title: "Promotion Created",
        description: "New promotion banner created successfully."
      });
      setShowCreateDialog(false);
      resetForm();
      loadPromotions();
    } catch (e: any) {
      toast({
        title: "Error Creating Promotion",
        description: e.message || "Failed to create promotion.",
        variant: "destructive"
      });
    } finally {
      setSaving(false);
    }
  };

  const handleUpdatePromo = async () => {
    if (!selectedPromo) return;
    if (!formData.title || !formData.description) {
      toast({
        title: "Missing Fields",
        description: "Please enter title and description.",
        variant: "destructive"
      });
      return;
    }

    const cleanImages = (formData.images || []).filter(img => Boolean(img?.trim()));

    setSaving(true);
    try {
      await PromotionService.updatePromotion(selectedPromo.id, {
        ...formData,
        images: cleanImages.length > 0 ? cleanImages : selectedPromo.images,
        vendor_id: selectedVendorFilter !== "all" ? selectedVendorFilter : null
      });

      toast({
        title: "Promotion Updated",
        description: "Promotion details updated successfully."
      });
      setShowEditDialog(false);
      setSelectedPromo(null);
      loadPromotions();
    } catch (e: any) {
      toast({
        title: "Error Updating Promotion",
        description: e.message || "Failed to update promotion.",
        variant: "destructive"
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePromo = async () => {
    if (!selectedPromo) return;
    setSaving(true);
    try {
      await PromotionService.deletePromotion(selectedPromo.id);
      toast({
        title: "Promotion Deleted",
        description: "Promotion banner removed successfully."
      });
      setShowDeleteDialog(false);
      setSelectedPromo(null);
      loadPromotions();
    } catch (e: any) {
      toast({
        title: "Delete Failed",
        description: e.message || "Could not delete promotion.",
        variant: "destructive"
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (promo: Promotion) => {
    try {
      await PromotionService.updatePromotion(promo.id, {
        is_active: !promo.is_active
      });
      setPromotions(promos => promos.map(p => p.id === promo.id ? { ...p, is_active: !p.is_active } : p));
      toast({
        title: !promo.is_active ? "Promotion Activated" : "Promotion Deactivated",
        description: `"${promo.title}" is now ${!promo.is_active ? 'live on customer home' : 'hidden'}.`
      });
    } catch (e: any) {
      toast({
        title: "Status Update Failed",
        description: e.message,
        variant: "destructive"
      });
    }
  };

  const filteredProducts = vendorProducts.filter(p => {
    if (!productSearch) return true;
    const q = productSearch.toLowerCase();
    return (
      (p.name && p.name.toLowerCase().includes(q)) ||
      (p.category && p.category.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-orange-500/10 text-orange-600 dark:text-orange-400">
              <Sparkles className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Promotions & Deal Banners</h1>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Create hero banners displayed on the customer dashboard, add alternating product images, and attach curated products for the "Shop now" action.
          </p>
        </div>
        <Button 
          onClick={handleOpenCreate}
          className="bg-orange-500 hover:bg-orange-600 text-white shadow-sm flex items-center gap-2 rounded-xl"
        >
          <Plus className="w-4 h-4" />
          Create Promotion
        </Button>
      </div>

      {/* Launch Campaign Links & Promo Code */}
      <LaunchPromoPanel />

      {/* Promotions List */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map(i => (
            <div key={i} className="h-56 rounded-2xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
          ))}
        </div>
      ) : promotions.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-12 text-center">
          <div className="w-14 h-14 mx-auto rounded-full bg-orange-50 dark:bg-orange-950/40 text-orange-500 flex items-center justify-center mb-3">
            <Tag className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white">No promotions yet</h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto mt-1 mb-4">
            Create your first deal banner with 3 alternating photos and attached products for shoppers.
          </p>
          <Button onClick={handleOpenCreate} className="bg-orange-500 hover:bg-orange-600 text-white rounded-xl">
            <Plus className="w-4 h-4 mr-2" /> Add Promotion
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {promotions.map((promo) => {
            const images = Array.isArray(promo.images) ? promo.images : [];
            const attachedCount = Array.isArray(promo.product_ids) ? promo.product_ids.length : 0;

            return (
              <Card key={promo.id} className="overflow-hidden border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-sm hover:shadow-md transition-shadow">
                {/* Visual Banner Preview */}
                <div className="relative h-44 bg-[#FF6A00] p-5 flex items-center justify-between text-white overflow-hidden">
                  {/* Alternating images grid preview on right */}
                  <div className="absolute inset-y-0 right-0 w-1/2 flex">
                    {images.slice(0, 3).map((img, idx) => (
                      <div key={idx} className="flex-1 h-full relative overflow-hidden bg-black/10 border-l border-white/20">
                        {img ? (
                          <img src={img} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-white/40">
                            <ImageIcon className="w-6 h-6" />
                          </div>
                        )}
                      </div>
                    ))}
                    <div className="absolute inset-0 bg-gradient-to-r from-[#FF6A00] via-[#FF6A00]/70 to-transparent pointer-events-none" />
                  </div>

                  {/* Left Content */}
                  <div className="relative z-10 max-w-[60%]">
                    <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wide bg-white/20 backdrop-blur-sm text-white mb-1.5">
                      {promo.badge_text || "Weekend deal"}
                    </span>
                    <h3 className="text-lg font-extrabold leading-snug line-clamp-2">{promo.title}</h3>
                    <p className="text-xs text-white/90 line-clamp-2 mt-1 leading-relaxed">{promo.description}</p>
                    <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 bg-white text-[#FF6A00] rounded-full text-xs font-bold shadow-sm">
                      {promo.button_text || "Shop now"} <ArrowRight className="w-3 h-3" />
                    </div>
                  </div>

                  {/* Status badge */}
                  <div className="absolute top-3 right-3 z-20">
                    <Badge className={promo.is_active ? "bg-emerald-500 text-white" : "bg-slate-700 text-white"}>
                      {promo.is_active ? "Active" : "Hidden"}
                    </Badge>
                  </div>
                </div>

                {/* Details & Controls */}
                <CardContent className="p-4 bg-white dark:bg-slate-900 flex items-center justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                      <span className="flex items-center gap-1">
                        <Layers className="w-3.5 h-3.5 text-orange-500" />
                        {images.length} Image{images.length !== 1 ? 's' : ''}
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <ShoppingBag className="w-3.5 h-3.5 text-emerald-500" />
                        {attachedCount} Attached Product{attachedCount !== 1 ? 's' : ''}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1.5 mr-2">
                      <span className="text-xs text-slate-500">Live</span>
                      <Switch
                        checked={promo.is_active}
                        onCheckedChange={() => handleToggleStatus(promo)}
                      />
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleOpenEdit(promo)}
                      className="rounded-xl h-8 px-2.5"
                    >
                      <Edit className="w-3.5 h-3.5 mr-1" /> Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setSelectedPromo(promo);
                        setShowDeleteDialog(true);
                      }}
                      className="rounded-xl h-8 px-2 text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Dialog */}
      <Dialog open={showCreateDialog || showEditDialog} onOpenChange={(open) => {
        if (!open) {
          setShowCreateDialog(false);
          setShowEditDialog(false);
        }
      }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-orange-500" />
              {showCreateDialog ? "Create New Promotion Banner" : "Edit Promotion Banner"}
            </DialogTitle>
            <DialogDescription>
              Configure the banner text, 3 alternating images, and select products from vendors.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Title & Badge */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Banner Badge Text</Label>
                <Input
                  value={formData.badge_text}
                  onChange={(e) => setFormData({ ...formData, badge_text: e.target.value })}
                  placeholder="e.g. Weekend deal, Flash Sale, 50% Off"
                  className="rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Button Action Text</Label>
                <Input
                  value={formData.button_text}
                  onChange={(e) => setFormData({ ...formData, button_text: e.target.value })}
                  placeholder="e.g. Shop now, Explore Deals"
                  className="rounded-xl"
                />
              </div>
            </div>

            {/* Title */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Headline / Title *</Label>
              <Input
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="e.g. 20% off swimwear this week only"
                className="rounded-xl font-medium"
              />
            </div>

            {/* Description */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Description / Subtitle *</Label>
              <Textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="e.g. Upgrade your summer wardrobe with premium swimwear sets, quick-dry shorts, and beach accessories."
                rows={2}
                className="rounded-xl"
              />
            </div>

            {/* 3 Images Inputs */}
            <div className="space-y-2 p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200/70 dark:border-slate-700">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-orange-500" />
                  3 Alternating Images for Banner (Right Side)
                </Label>
                <span className="text-[11px] text-slate-500">Image URLs (fades every 4s)</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-1">
                {[0, 1, 2].map((idx) => {
                  const val = (formData.images || [])[idx] || '';
                  return (
                    <div key={idx} className="space-y-1.5">
                      <div className="relative h-20 w-full rounded-lg overflow-hidden bg-slate-200 dark:bg-slate-700 border flex items-center justify-center">
                        {val ? (
                          <img src={val} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-[11px] text-slate-400">Photo {idx + 1}</span>
                        )}
                      </div>
                      <Input
                        value={val}
                        onChange={(e) => handleImageChange(idx, e.target.value)}
                        placeholder={`Photo ${idx + 1} URL`}
                        className="text-xs rounded-lg h-8"
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Vendor Filter & Product Selection */}
            <div className="space-y-2.5 p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200/70 dark:border-slate-700">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-emerald-500" />
                  <Label className="text-xs font-semibold">
                    Attach Products for "Shop Now" Action
                  </Label>
                  <Badge variant="secondary" className="text-[11px] bg-orange-100 dark:bg-orange-950/50 text-orange-700 dark:text-orange-300 font-bold">
                    {(formData.product_ids || []).length} Selected
                  </Badge>
                </div>

                {/* Vendor filter dropdown */}
                <div className="flex items-center gap-2">
                  <Store className="w-3.5 h-3.5 text-slate-400" />
                  <select
                    value={selectedVendorFilter}
                    onChange={(e) => setSelectedVendorFilter(e.target.value)}
                    className="text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5 focus:outline-none"
                  >
                    <option value="all">All Vendors</option>
                    {vendors.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.store_name || `${v.first_name || ''} ${v.last_name || ''}`.trim() || v.email}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Product search */}
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-slate-400" />
                <Input
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Search products by name or category..."
                  className="pl-8 text-xs rounded-lg h-8 bg-white dark:bg-slate-900"
                />
              </div>

              {/* Products list selection */}
              <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1 divide-y divide-slate-100 dark:divide-slate-700/50">
                {loadingProducts ? (
                  <p className="text-xs text-slate-400 py-4 text-center">Loading products...</p>
                ) : filteredProducts.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center">No products found for this vendor.</p>
                ) : (
                  filteredProducts.map((prod) => {
                    const isSelected = (formData.product_ids || []).includes(prod.id);
                    const pImg = prod.image_url || (Array.isArray(prod.images) ? prod.images[0] : null);

                    return (
                      <div
                        key={prod.id}
                        onClick={() => handleToggleProductSelection(prod.id)}
                        className={`flex items-center justify-between p-2 rounded-lg cursor-pointer transition-colors ${
                          isSelected 
                            ? 'bg-orange-50/80 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-800' 
                            : 'hover:bg-slate-100 dark:hover:bg-slate-700/50'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <div className={`w-4 h-4 rounded border flex items-center justify-center ${isSelected ? 'bg-orange-500 border-orange-500 text-white' : 'border-slate-300'}`}>
                            {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                          </div>
                          {pImg ? (
                            <img src={pImg} alt="" className="w-8 h-8 rounded object-cover border" />
                          ) : (
                            <div className="w-8 h-8 rounded bg-slate-200 dark:bg-slate-700" />
                          )}
                          <div>
                            <p className="text-xs font-semibold line-clamp-1">{prod.name}</p>
                            <p className="text-[10px] text-slate-400">{prod.category || 'General'} • KSh {Number(prod.price || 0).toLocaleString()}</p>
                          </div>
                        </div>

                        <span className="text-[11px] font-bold text-orange-600 dark:text-orange-400">
                          KSh {Number(prod.price || 0).toLocaleString()}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Active Switch */}
            <div className="flex items-center justify-between pt-1">
              <div>
                <Label className="text-xs font-semibold">Active Status</Label>
                <p className="text-[11px] text-slate-400">Enable banner visibility on the customer mobile home screen</p>
              </div>
              <Switch
                checked={formData.is_active}
                onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setShowCreateDialog(false);
                setShowEditDialog(false);
              }}
              className="rounded-xl"
            >
              Cancel
            </Button>
            <Button
              onClick={showCreateDialog ? handleCreatePromo : handleUpdatePromo}
              disabled={saving}
              className="bg-orange-500 hover:bg-orange-600 text-white rounded-xl"
            >
              {saving ? "Saving..." : showCreateDialog ? "Create Promotion" : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-red-600">Delete Promotion</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this promotion banner? This will remove it from the customer home screen.
            </DialogDescription>
          </DialogHeader>
          <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl text-xs font-medium">
            "{selectedPromo?.title}"
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowDeleteDialog(false)} className="rounded-xl">
              Cancel
            </Button>
            <Button
              onClick={handleDeletePromo}
              disabled={saving}
              variant="destructive"
              className="rounded-xl"
            >
              {saving ? "Deleting..." : "Delete Promotion"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminPromotions;
