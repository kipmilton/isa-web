import { detectMainCategory } from "@/utils/categoryDetection";
import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Check, 
  X, 
  Eye, 
  ImageIcon, 
  Loader2, 
  Trash2, 
  Crop, 
  Star, 
  ChevronLeft, 
  ChevronRight, 
  Save, 
  Plus, 
  AlertCircle,
  Package,
  Layers,
  Sparkles,
  RefreshCw,
  Tag
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { ImageMigrationService } from "@/services/imageMigrationService";
import { ProductConditionBadge } from "@/utils/productCondition";
import { ImageUploadService } from "@/services/imageUploadService";
import ImageCropperModal from "@/components/common/ImageCropperModal";
import { resolveProductGallery } from "@/utils/productGallery";
import { CATEGORY_TREE } from "@/components/vendor/VendorProductManagement";

interface EditProductForm {
  name: string;
  description: string;
  price: number;
  original_price: string;
  stock_quantity: number;
  brand: string;
  brand_level: string;
  sku: string;
  main_category: string;
  subcategory: string;
  sub_subcategory: string;
  sizes: string;
  colors: string;
  styles: string;
  tags: string;
  weight_kg: string;
  length_cm: string;
  width_cm: string;
  height_cm: string;
  has_warranty: boolean;
  warranty_period: string;
  warranty_unit: 'months' | 'years';
  return_eligible: boolean;
  return_policy_guidelines: string;
  return_policy_reason: string;
  ram: string;
  storage: string;
  processor: string;
  display_size: string;
  display_resolution: string;
  plug_type: string;
  voltage: string;
  condition: string;
}

const INITIAL_EDIT_FORM: EditProductForm = {
  name: "",
  description: "",
  price: 0,
  original_price: "",
  stock_quantity: 0,
  brand: "",
  brand_level: "entry",
  sku: "",
  main_category: "",
  subcategory: "",
  sub_subcategory: "",
  sizes: "",
  colors: "",
  styles: "",
  tags: "",
  weight_kg: "",
  length_cm: "",
  width_cm: "",
  height_cm: "",
  has_warranty: false,
  warranty_period: "",
  warranty_unit: "months",
  return_eligible: true,
  return_policy_guidelines: "",
  return_policy_reason: "",
  ram: "",
  storage: "",
  processor: "",
  display_size: "",
  display_resolution: "",
  plug_type: "",
  voltage: "",
  condition: "brand_new",
};

const AdminProductApprovals = ({ adminRole }: { adminRole?: any }) => {
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [viewProduct, setViewProduct] = useState<any>(null);
  const [editForm, setEditForm] = useState<EditProductForm>(INITIAL_EDIT_FORM);
  const [editingImages, setEditingImages] = useState<string[]>([]);
  const [adminCropperOpen, setAdminCropperOpen] = useState(false);
  const [adminCropSrc, setAdminCropSrc] = useState<string | null>(null);
  const [adminCropIndex, setAdminCropIndex] = useState<number | null>(null);
  const [isSavingProduct, setIsSavingProduct] = useState(false);
  const adminFileInputRef = useRef<HTMLInputElement>(null);
  const [rejectDialog, setRejectDialog] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectProductId, setRejectProductId] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [migrationReports, setMigrationReports] = useState<Record<string, {
    productName?: string;
    status: 'idle' | 'success' | 'partial' | 'failed';
    completed: number;
    failed: number;
    errors: string[];
  }>>({});
  const { toast } = useToast();

  useEffect(() => { fetchPending(); }, []);

  // When a product is selected for review, load full form fields and attributes
  useEffect(() => {
    if (viewProduct) {
      const allImgs = resolveProductGallery(viewProduct).map(image => image.image_url);
      setEditingImages(allImgs);

      // Extract existing attributes or specifications
      const specs = (typeof viewProduct.specifications === 'object' && viewProduct.specifications) ? viewProduct.specifications : {};
      const specAttrs = specs.attributes || specs;
      const detected = detectMainCategory(viewProduct.main_category || viewProduct.category, viewProduct.name);
      const initialMainCat = detected.main_category || viewProduct.main_category || viewProduct.category || "";
      const initialSubCat = viewProduct.subcategory || detected.subcategory || "";

      // Prioritize vendor's chosen condition from condition, specifications, or attributes
      const rawCondition = String(
        viewProduct.condition ||
        specs.condition ||
        specs.Condition ||
        specs['Product Condition'] ||
        specs['product_condition'] ||
        specAttrs?.condition ||
        specAttrs?.Condition ||
        specAttrs?.['Product Condition'] ||
        ''
      ).toLowerCase().trim();

      const isElectronics = initialMainCat === 'Electronics' || viewProduct.category === 'Electronics' || viewProduct.main_category === 'Electronics';

      let resolvedCondition = '';
      if (rawCondition.includes('refurbish') || rawCondition.includes('renew') || rawCondition.includes('ex-uk') || rawCondition.includes('used') || rawCondition.includes('pre-owned') || rawCondition.includes('open-box')) {
        resolvedCondition = 'refurbished';
      } else if (rawCondition.includes('brand_new') || rawCondition.includes('new')) {
        resolvedCondition = 'brand_new';
      } else if (isElectronics) {
        // Fallback heuristic: check name or description for refurbished markers
        const scan = `${viewProduct.name || ''} ${viewProduct.description || ''}`.toLowerCase();
        if (scan.includes('refurbish') || scan.includes('renewed') || scan.includes('ex-uk') || scan.includes('pre-owned') || scan.includes('grade a')) {
          resolvedCondition = 'refurbished';
        } else {
          resolvedCondition = 'brand_new';
        }
      }

      setEditForm({
        name: viewProduct.name || "",
        description: viewProduct.description || "",
        price: Number(viewProduct.price) || 0,
        original_price: viewProduct.original_price ? String(viewProduct.original_price) : "",
        stock_quantity: Number(viewProduct.stock_quantity) || 0,
        brand: viewProduct.brand || "",
        brand_level: viewProduct.brand_level || "entry",
        sku: viewProduct.sku || "",
        main_category: initialMainCat,
        subcategory: initialSubCat,
        sub_subcategory: viewProduct.sub_subcategory || "",
        sizes: specAttrs?.Size || specAttrs?.size || "",
        colors: specAttrs?.Color || specAttrs?.color || "",
        styles: specAttrs?.Style || specAttrs?.style || "",
        tags: Array.isArray(viewProduct.tags) ? viewProduct.tags.join(", ") : (viewProduct.tags || ""),
        weight_kg: viewProduct.weight_kg ? String(viewProduct.weight_kg) : "",
        length_cm: viewProduct.length_cm ? String(viewProduct.length_cm) : "",
        width_cm: viewProduct.width_cm ? String(viewProduct.width_cm) : "",
        height_cm: viewProduct.height_cm ? String(viewProduct.height_cm) : "",
        has_warranty: Boolean(viewProduct.has_warranty),
        warranty_period: viewProduct.warranty_period ? String(viewProduct.warranty_period) : "",
        warranty_unit: viewProduct.warranty_unit || "months",
        return_eligible: viewProduct.return_eligible !== undefined ? Boolean(viewProduct.return_eligible) : true,
        return_policy_guidelines: viewProduct.return_policy_guidelines || "",
        return_policy_reason: viewProduct.return_policy_reason || "",
        ram: viewProduct.ram || specAttrs?.RAM || "",
        storage: viewProduct.storage || specAttrs?.Storage || "",
        processor: viewProduct.processor || specAttrs?.Processor || "",
        display_size: viewProduct.display_size || specAttrs?.['Display Size'] || "",
        display_resolution: viewProduct.display_resolution || "",
        plug_type: viewProduct.plug_type || "",
        voltage: viewProduct.voltage || "",
        condition: resolvedCondition,
      });

      // Also query product_images table to get the latest ordered gallery
      supabase
        .from('product_images')
        .select('image_url, display_order')
        .eq('product_id', viewProduct.id)
        .order('display_order', { ascending: true })
        .then(({ data: imgData }) => {
          if (imgData && imgData.length > 0) {
            setEditingImages(resolveProductGallery(viewProduct, imgData).map(image => image.image_url));
          }
        });

      // Also query product_attributes table
      supabase
        .from('product_attributes')
        .select('attribute_name, attribute_value')
        .eq('product_id', viewProduct.id)
        .then(({ data: attrs }) => {
          if (attrs && attrs.length > 0) {
            let sizeVal = "";
            let colorVal = "";
            let styleVal = "";
            let condVal = "";
            attrs.forEach((a: any) => {
              const nameLower = (a.attribute_name || "").toLowerCase().trim();
              if (['size', 'sizes', 'shoe size', 'clothing size'].includes(nameLower)) {
                sizeVal = a.attribute_value;
              } else if (['color', 'colors', 'colour'].includes(nameLower)) {
                colorVal = a.attribute_value;
              } else if (['style', 'styles', 'fit', 'type'].includes(nameLower)) {
                styleVal = a.attribute_value;
              } else if (['condition', 'product condition'].includes(nameLower)) {
                const valLower = (a.attribute_value || "").toLowerCase().trim();
                if (valLower.includes('refurbish') || valLower.includes('renew') || valLower.includes('ex-uk') || valLower.includes('used')) {
                  condVal = 'refurbished';
                } else if (valLower.includes('new')) {
                  condVal = 'brand_new';
                }
              }
            });

            setEditForm(prev => ({
              ...prev,
              sizes: sizeVal || prev.sizes,
              colors: colorVal || prev.colors,
              styles: styleVal || prev.styles,
              ...(condVal ? { condition: condVal } : {}),
            }));
          }
        });
    } else {
      setEditingImages([]);
      setEditForm(INITIAL_EDIT_FORM);
    }
  }, [viewProduct]);

  const fetchPending = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('products')
      .select(`*, profiles!products_vendor_id_fkey(first_name, last_name, company, email)`)
      .eq('status', 'pending')
      .order('created_at', { ascending: false });
    if (!error) setProducts(data || []);
    setLoading(false);
  };

  const approveProduct = async (id: string) => {
    setProcessing(true);
    const product = products.find(p => p.id === id);
    const productName = product?.name || 'Product';

    // Auto-detect & normalize category if needed
    const detected = product ? detectMainCategory(product.main_category || product.category, product.name) : null;
    const updatePayload: Record<string, any> = {
      status: 'approved',
      is_active: true,
      updated_at: new Date().toISOString()
    };
    if (detected && detected.main_category) {
      updatePayload.main_category = detected.main_category;
      updatePayload.category = detected.main_category;
      if (detected.subcategory && (!product.subcategory || product.subcategory === '')) {
        updatePayload.subcategory = detected.subcategory;
      }
    }
    const curSpecs = typeof product?.specifications === 'object' && product?.specifications ? product.specifications : {};
    const existingCond = String(product?.condition || curSpecs.condition || curSpecs.Condition || '').toLowerCase().trim();
    if ((product?.category === 'Electronics' || product?.main_category === 'Electronics' || detected?.main_category === 'Electronics')) {
      if (existingCond.includes('refurbish') || existingCond.includes('renew') || existingCond.includes('ex-uk') || existingCond.includes('used')) {
        updatePayload.specifications = { ...curSpecs, condition: 'refurbished' };
      } else if (existingCond.includes('new')) {
        updatePayload.specifications = { ...curSpecs, condition: 'brand_new' };
      } else {
        const scan = `${product?.name || ''} ${product?.description || ''}`.toLowerCase();
        const cond = (scan.includes('refurbish') || scan.includes('renewed') || scan.includes('ex-uk') || scan.includes('pre-owned')) ? 'refurbished' : 'brand_new';
        updatePayload.specifications = { ...curSpecs, condition: cond };
      }
    }

    let { data: updated, error } = await supabase.from('products').update(updatePayload).eq('id', id).select();
    if (error && error.message && error.message.includes('condition')) {
      delete updatePayload.condition;
      const retry = await supabase.from('products').update(updatePayload).eq('id', id).select();
      updated = retry.data;
      error = retry.error;
    }
    if (error || !updated || updated.length === 0) {
      // Fallback to RPC
      const { data: rpcData, error: rpcErr } = await (supabase as any).rpc('admin_approve_product', {
        p_product_id: id,
        p_category: updatePayload.category || null,
        p_main_category: updatePayload.main_category || null,
        p_subcategory: updatePayload.subcategory || null
      });
      if (rpcErr && (!updated || updated.length === 0)) {
        toast({
          title: "Approval Failed",
          description: error?.message || rpcErr?.message || "Database permission denied. Please run the SQL migration in Supabase.",
          variant: "destructive"
        });
        setProcessing(false);
        return;
      }
    }

    if (product?.vendor_id) {
      await supabase.from('notifications').insert({
        product_id: id,
        vendor_id: product.vendor_id,
        type: 'product_approved',
        message: `Your product "${productName}" has been approved and is now live!`
      });
    }

    const migrationResult = await ImageMigrationService.migrateProductImages(id);
    const isClean = migrationResult.failed === 0;
    const report = {
      productName,
      status: (isClean ? 'success' : migrationResult.completed > 0 ? 'partial' : 'failed') as 'success' | 'partial' | 'failed',
      completed: migrationResult.completed,
      failed: migrationResult.failed,
      errors: migrationResult.errors.map((item) => `${item.url}: ${item.error}`)
    };

    if (report.failed > 0) {
      setMigrationReports(prev => ({ ...prev, [id]: report }));
    }

    if (report.status === 'success') {
      toast({ title: 'Product Approved', description: `"${productName}" is now live!` });
    } else if (report.status === 'partial') {
      toast({
        title: 'Product Approved',
        description: `Product approved. ${report.completed} image(s) migrated, ${report.failed} failed.`
      });
    } else {
      toast({
        title: 'Product Approved with Warning',
        description: 'The product is live with its original image links. Some remote images could not be copied.',
        variant: 'destructive'
      });
    }

    fetchPending();
    setProcessing(false);
  };

  const retryMigration = async (id: string) => {
    setProcessing(true);
    const migrationResult = await ImageMigrationService.migrateProductImages(id);
    const report = {
      status: migrationResult.status === 'completed' && migrationResult.failed === 0
        ? 'success'
        : migrationResult.completed > 0
          ? 'partial'
          : 'failed',
      completed: migrationResult.completed,
      failed: migrationResult.failed,
      errors: migrationResult.errors.map((item) => `${item.url}: ${item.error}`)
    };

    setMigrationReports(prev => ({ ...prev, [id]: report }));

    if (report.status === 'success') {
      toast({ title: 'Migration Retry Success', description: 'All images migrated successfully.' });
    } else if (report.status === 'partial') {
      toast({ title: 'Migration Retry Partial', description: `Retry completed with ${report.failed} failures.`, variant: 'warning' });
    } else {
      toast({ title: 'Migration Retry Failed', description: 'Image migration could not complete.', variant: 'destructive' });
    }

    setProcessing(false);
  };

  const rejectProduct = async () => {
    if (!rejectProductId || !rejectReason.trim()) return;
    setProcessing(true);
    const { error } = await supabase.from('products').update({
      status: 'rejected',
      is_active: false,
      rejection_reason: rejectReason.trim()
    }).eq('id', rejectProductId);

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
      setProcessing(false);
      return;
    }

    const product = products.find(p => p.id === rejectProductId);
    if (product?.vendor_id) {
      await supabase.from('notifications').insert({
        product_id: rejectProductId,
        vendor_id: product.vendor_id,
        type: 'product_rejected',
        message: `Your product "${product.name}" was not approved. Reason: ${rejectReason.trim()}`
      });
    }

    toast({ title: "Product Rejected", description: "The vendor has been notified." });
    setRejectDialog(false);
    setRejectReason('');
    setRejectProductId(null);
    if (viewProduct?.id === rejectProductId) {
      setViewProduct(null);
    }
    fetchPending();
    setProcessing(false);
  };

  const approveSelected = async () => {
    setProcessing(true);
    for (const id of selectedIds) {
      await approveProduct(id);
    }
    setSelectedIds(new Set());
    setProcessing(false);
  };

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selectedIds.size === products.length) setSelectedIds(new Set());
    else setSelectedIds(new Set(products.map(p => p.id)));
  };

  // Image Manipulation Methods
  const handleAdminMoveImage = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= editingImages.length || fromIndex === toIndex) return;
    const next = [...editingImages];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    setEditingImages(next);
  };

  const handleAdminDeleteImage = (index: number) => {
    const next = editingImages.filter((_, i) => i !== index);
    setEditingImages(next);
    toast({ title: "Image removed from list", description: "Click 'Save Changes' or 'Save & Approve' to apply." });
  };

  const handleAdminFileSelect = (files: FileList) => {
    const file = files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setAdminCropIndex(null);
      setAdminCropSrc(reader.result as string);
      setAdminCropperOpen(true);
    };
    reader.readAsDataURL(file);
  };

  const handleAdminReCrop = (index: number) => {
    const target = editingImages[index];
    if (!target) return;
    setAdminCropIndex(index);
    setAdminCropSrc(target);
    setAdminCropperOpen(true);
  };

  const handleAdminCropComplete = async (croppedFile: File) => {
    setProcessing(true);
    try {
      const result = await ImageUploadService.uploadImage(croppedFile);
      if (result.error) throw new Error(result.error);
      
      if (adminCropIndex !== null && adminCropIndex >= 0 && adminCropIndex < editingImages.length) {
        const next = [...editingImages];
        next[adminCropIndex] = result.url;
        setEditingImages(next);
        toast({ title: "Image Replaced", description: "Image was replaced and cropped successfully." });
      } else {
        setEditingImages(prev => [...prev, result.url]);
        toast({ title: "Image Added", description: "New cropped image was added." });
      }
    } catch (err: any) {
      toast({ title: "Upload Failed", description: err.message, variant: "destructive" });
    } finally {
      setProcessing(false);
      setAdminCropIndex(null);
      setAdminCropSrc(null);
      if (adminFileInputRef.current) adminFileInputRef.current.value = "";
    }
  };

  // Category change cascading handlers
  const handleMainCategoryChange = (val: string) => {
    setEditForm(prev => ({
      ...prev,
      main_category: val,
      subcategory: "",
      sub_subcategory: ""
    }));
  };

  const handleSubcategoryChange = (val: string) => {
    setEditForm(prev => ({
      ...prev,
      subcategory: val,
      sub_subcategory: ""
    }));
  };

  // Get current subcategories and sub-subcategories for dropdowns
  const currentMainNode = CATEGORY_TREE.find(c => c.name.toLowerCase() === (editForm.main_category || "").toLowerCase());
  const availableSubcategories = currentMainNode?.sub || [];
  const currentSubNode = availableSubcategories.find(s => s.name.toLowerCase() === (editForm.subcategory || "").toLowerCase());
  const availableSubSubcategories = currentSubNode?.sub || [];

  // Save all Product Fields & Images to Database
  const handleSaveProductChanges = async (productId: string, autoApprove = false) => {
    if (!editForm.name.trim()) {
      toast({ title: "Product Name Required", description: "Please provide a valid product name.", variant: "destructive" });
      return;
    }
    if (editingImages.length === 0) {
      toast({ title: "Image Required", description: "A product must have at least 1 image.", variant: "destructive" });
      return;
    }

    setIsSavingProduct(true);
    try {
      const mainImg = editingImages[0];
      const otherImgs = editingImages;

      // Build updated specifications object
      const updatedSpecs = {
        ...(viewProduct?.specifications || {}),
        attributes: {
          ...((viewProduct?.specifications as any)?.attributes || {}),
          ...(editForm.sizes ? { Size: editForm.sizes.trim() } : {}),
          ...(editForm.colors ? { Color: editForm.colors.trim() } : {}),
          ...(editForm.styles ? { Style: editForm.styles.trim() } : {}),
        }
      };

      const tagsArray = editForm.tags
        ? editForm.tags.split(",").map(t => t.trim()).filter(Boolean)
        : (Array.isArray(viewProduct?.tags) ? viewProduct.tags : []);

      const updatePayload: any = {
        name: editForm.name.trim(),
        description: editForm.description.trim(),
        price: Number(editForm.price) || 0,
        original_price: editForm.original_price ? Number(editForm.original_price) : null,
        stock_quantity: Number(editForm.stock_quantity) || 0,
        brand: editForm.brand.trim() || null,
        brand_level: editForm.brand_level || "entry",
        sku: editForm.sku.trim() || null,
        main_category: editForm.main_category.trim() || null,
        category: editForm.main_category.trim() || null,
        condition: editForm.main_category === "Electronics" ? (editForm.condition || "brand_new") : null,
        subcategory: editForm.subcategory.trim() || null,
        sub_subcategory: editForm.sub_subcategory.trim() || null,
        tags: tagsArray,
        main_image: mainImg,
        images: otherImgs,
        return_eligible: Boolean(editForm.return_eligible),
        return_policy_guidelines: editForm.return_policy_guidelines?.trim() || null,
        return_policy_reason: editForm.return_policy_reason?.trim() || null,
        has_warranty: Boolean(editForm.has_warranty),
        warranty_period: editForm.warranty_period ? parseInt(editForm.warranty_period) : null,
        warranty_unit: editForm.warranty_unit || null,
        weight_kg: editForm.weight_kg ? parseFloat(editForm.weight_kg) : null,
        length_cm: editForm.length_cm ? parseFloat(editForm.length_cm) : null,
        width_cm: editForm.width_cm ? parseFloat(editForm.width_cm) : null,
        height_cm: editForm.height_cm ? parseFloat(editForm.height_cm) : null,
        ram: editForm.ram?.trim() || null,
        storage: editForm.storage?.trim() || null,
        processor: editForm.processor?.trim() || null,
        display_size: editForm.display_size?.trim() || null,
        display_resolution: editForm.display_resolution?.trim() || null,
        plug_type: editForm.plug_type || null,
        voltage: editForm.voltage?.trim() || null,
        specifications: {
          ...(typeof viewProduct?.specifications === 'object' && viewProduct?.specifications ? viewProduct.specifications : {}),
          ...updatedSpecs,
          condition: editForm.main_category === "Electronics" ? (editForm.condition || "brand_new") : null,
        },
        updated_at: new Date().toISOString()
      };

      if (autoApprove) {
        updatePayload.status = 'approved';
        updatePayload.is_active = true;
        updatePayload.rejection_reason = null;
      } else {
        updatePayload.status = 'pending';
        updatePayload.is_active = false;
      }

      // 1. Update products table
      let { data: updatedProductData, error: pErr } = await supabase
        .from('products')
        .update(updatePayload)
        .eq('id', productId)
        .select();

      if (pErr || !updatedProductData || updatedProductData.length === 0) {
        // Fallback to RPC
        const { data: rpcData, error: rpcErr } = await (supabase as any).rpc('admin_update_product', {
          p_product_id: productId,
          p_updates: updatePayload,
          p_auto_approve: autoApprove
        });
        if (rpcErr && (pErr || !updatedProductData || updatedProductData.length === 0)) {
          console.error("Products update error:", pErr || rpcErr);
          throw new Error(pErr?.message || rpcErr?.message || "Failed to update product details due to database RLS policy.");
        }
      }

      // 2. Update product_images table (sync secondary table)
      try {
        const { error: delImgErr } = await supabase.from('product_images').delete().eq('product_id', productId);
        if (delImgErr) console.warn("product_images delete error:", delImgErr.message);

        const imageRows = editingImages.map((url, idx) => ({
          product_id: productId,
          image_url: url,
          display_order: idx,
          is_main: idx === 0,
          is_main_image: idx === 0,
          image_description: `Image ${idx + 1}`
        }));
        if (imageRows.length > 0) {
          const { error: insImgErr } = await supabase.from('product_images').insert(imageRows);
          if (insImgErr) console.warn("product_images insert error:", insImgErr.message);
        }
      } catch (imgError: any) {
        console.warn("Sync product_images table warning:", imgError?.message);
      }

      // 3. Update product_attributes table (Sizes, Colors, Styles)
      try {
        const { error: delAttrErr } = await supabase.from('product_attributes').delete().eq('product_id', productId);
        if (delAttrErr) console.warn("product_attributes delete error:", delAttrErr.message);

        const attributeRows: any[] = [];
        if (editForm.sizes.trim()) {
          attributeRows.push({ product_id: productId, attribute_name: 'Size', attribute_value: editForm.sizes.trim() });
        }
        if (editForm.colors.trim()) {
          attributeRows.push({ product_id: productId, attribute_name: 'Color', attribute_value: editForm.colors.trim() });
        }
        if (editForm.styles.trim()) {
          attributeRows.push({ product_id: productId, attribute_name: 'Style', attribute_value: editForm.styles.trim() });
        }
        if (editForm.main_category === "Electronics" && editForm.condition) {
          attributeRows.push({
            product_id: productId,
            attribute_name: 'Condition',
            attribute_value: editForm.condition === 'refurbished' ? 'Refurbished' : 'Brand New'
          });
        }
        if (attributeRows.length > 0) {
          const { error: insAttrErr } = await supabase.from('product_attributes').insert(attributeRows);
          if (insAttrErr) console.warn("product_attributes insert error:", insAttrErr.message);
        }
      } catch (attrError: any) {
        console.warn("Sync product_attributes table warning:", attrError?.message);
      }

      // 4. If auto-approving, trigger image migration to Supabase storage & vendor notification
      if (autoApprove) {
        try {
          const migration = await ImageMigrationService.migrateProductImages(productId);
          setMigrationReports(prev => ({ ...prev, [productId]: {
            status: migration.status === 'completed' ? 'success' : migration.completed > 0 ? 'partial' : 'failed',
            completed: migration.completed,
            failed: migration.failed,
            errors: migration.errors.map(item => `${item.url}: ${item.error}`)
          } }));
          if (migration.status === 'error') {
            toast({ title: 'Some images could not be copied', description: 'The product was approved with its original image links. Use Retry Migration after resolving the image source issue.', variant: 'destructive' });
          }
        } catch (migErr) {
          console.error("Migration error on auto-approve:", migErr);
        }

        if (viewProduct?.vendor_id) {
          await supabase.from('notifications').insert({
            product_id: productId,
            vendor_id: viewProduct.vendor_id,
            type: 'product_approved',
            message: `Your product "${editForm.name.trim()}" has been approved and is now live!`
          });
        }
      }

      toast({ 
        title: autoApprove ? "Product Saved & Approved!" : "Changes Saved (Pending)", 
        description: autoApprove 
          ? `"${editForm.name.trim()}" has been saved and is now live for customers!` 
          : `All updates and photos for "${editForm.name.trim()}" were saved to the database and kept pending approval.` 
      });
      
      // Update local state and table list
      setProducts(prev => prev.map(p => p.id === productId ? { ...p, ...updatePayload } : p));

      if (autoApprove) {
        setViewProduct(null);
        fetchPending();
      } else {
        setViewProduct((prev: any) => prev ? { ...prev, ...updatePayload } : null);
      }
    } catch (err: any) {
      toast({ title: "Save Failed", description: err.message, variant: "destructive" });
    } finally {
      setIsSavingProduct(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Product Approvals</CardTitle>
            <p className="text-sm text-muted-foreground mt-1">
              Review, edit product fields (name, categories, price, variations), inspect images, and approve.
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={fetchPending} disabled={loading}>Refresh</Button>
            {selectedIds.size > 0 && (
              <Button size="sm" onClick={approveSelected} disabled={processing}>
                Approve Selected ({selectedIds.size})
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center p-8"><Loader2 className="w-8 h-8 animate-spin" /></div>
          ) : (
            <div className="space-y-4">
              {products.length === 0 && <div className="text-center p-8 text-muted-foreground">No pending products to review</div>}
              {Object.entries(migrationReports).filter(([_, r]) => r.failed > 0).length > 0 && (
                <Card className="p-3 bg-amber-500/10 border-amber-300 border-dashed">
                  <div className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400 mb-2">Image Migration Issues</div>
                  <div className="space-y-2">
                    {Object.entries(migrationReports).filter(([_, r]) => r.failed > 0).map(([prodId, report]) => (
                      <div key={prodId} className="text-xs flex items-center justify-between border-b pb-1 last:border-b-0">
                        <div className="truncate max-w-[200px] font-medium">{report.productName || products.find(p => p.id === prodId)?.name || prodId}</div>
                        <div className="flex items-center gap-2">
                          <Badge variant={report.status === 'success' ? 'default' : report.status === 'partial' ? 'secondary' : 'destructive'} className="text-[10px]">
                            {report.status === 'success' ? 'Migrated' : report.status === 'partial' ? 'Partial' : 'Failed'}
                          </Badge>
                          <span className="text-muted-foreground">({report.completed}/{report.completed + report.failed})</span>
                          {report.status !== 'success' && (
                            <Button variant="outline" size="sm" disabled={processing} onClick={() => retryMigration(prodId)}>
                              Retry Migration
                            </Button>
                          )}
                        </div>
                        {report.errors.length > 0 && (
                          <div className="text-[11px] text-destructive mt-1">
                            {report.errors.slice(0, 3).map((err, i) => (
                              <div key={i}>• {err}</div>
                            ))}
                            {report.errors.length > 3 && <div>• and {report.errors.length - 3} more...</div>}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </Card>
              )}
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10"><Checkbox checked={selectedIds.size === products.length} onCheckedChange={toggleAll} /></TableHead>
                    <TableHead>Image</TableHead>
                    <TableHead>Product</TableHead>
                    <TableHead>Vendor</TableHead>
                    <TableHead>Price</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {products.map(p => (
                    <TableRow key={p.id}>
                      <TableCell><Checkbox checked={selectedIds.has(p.id)} onCheckedChange={() => toggleSelect(p.id)} /></TableCell>
                      <TableCell>
                        {p.main_image ? (
                          <img src={p.main_image} alt="" className="w-12 h-12 rounded object-cover" />
                        ) : (
                          <div className="w-12 h-12 bg-muted rounded flex items-center justify-center"><ImageIcon className="w-5 h-5 text-muted-foreground" /></div>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="font-medium text-sm">{p.name}</div>
                        <div className="text-xs text-muted-foreground truncate max-w-[200px]">{p.description}</div>
                      </TableCell>
                      <TableCell className="text-sm">
                        {p.profiles?.first_name} {p.profiles?.last_name}
                        <div className="text-xs text-muted-foreground">{p.profiles?.company}</div>
                      </TableCell>
                      <TableCell className="font-medium">KES {p.price?.toLocaleString()}</TableCell>
                      <TableCell>
                        <div className="flex flex-col items-start gap-1">
                          <Badge variant="outline">{p.category || 'N/A'}</Badge>
                          <ProductConditionBadge product={p} size="xs" />
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1 items-center">
                          <Button variant="ghost" size="sm" onClick={() => setViewProduct(p)} title="Inspect & Edit Product Details">
                            <Eye className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="sm" className="text-green-600" onClick={() => approveProduct(p.id)} disabled={processing}>
                            <Check className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="sm" className="text-destructive" onClick={() => { setRejectProductId(p.id); setRejectDialog(true); }}>
                            <X className="w-4 h-4" />
                          </Button>
                          {migrationReports[p.id] && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="text-xs"
                              onClick={() => retryMigration(p.id)}
                              disabled={processing}
                            >
                              Retry Migration
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Full Product Management & Editing Dialog */}
      <Dialog open={!!viewProduct} onOpenChange={() => setViewProduct(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto p-0 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
          <DialogHeader className="p-4 border-b border-slate-200 dark:border-slate-800 sticky top-0 bg-white dark:bg-slate-900 z-20">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Package className="w-5 h-5 text-orange-500" />
                <DialogTitle className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Edit & Review Product: <span className="text-orange-600 font-bold">{viewProduct?.name}</span>
                </DialogTitle>
              </div>
              <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">
                Pending Approval
              </Badge>
            </div>
            <DialogDescription>Review product details and photos, then save changes or approve the product.</DialogDescription>
          </DialogHeader>

          {viewProduct && (
            <div className="p-5 space-y-6">
              {/* SECTION 1: Product Photos Manager */}
              <div className="space-y-3 bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200/80 dark:border-slate-700/80">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <ImageIcon className="w-4 h-4 text-orange-500" />
                      Product Photos ({editingImages.length})
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Reorder rankings, delete bad photos, or crop/replace images before approving. Image #1 is Primary.
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => adminFileInputRef.current?.click()}
                    className="text-xs h-8 gap-1.5 border-orange-200 text-orange-600 hover:bg-orange-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add / Upload Photo
                  </Button>
                </div>

                <input
                  ref={adminFileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => e.target.files && handleAdminFileSelect(e.target.files)}
                  className="hidden"
                />

                {editingImages.length === 0 ? (
                  <div className="p-6 text-center border-2 border-dashed border-red-200 rounded-lg bg-red-50/50 text-red-600 text-xs">
                    <AlertCircle className="w-6 h-6 mx-auto mb-1 text-red-500" />
                    This product has no photos. Upload at least one image.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                    {editingImages.map((imgUrl, idx) => (
                      <div
                        key={idx}
                        className={`relative group rounded-lg overflow-hidden border bg-white dark:bg-slate-900 shadow-sm transition-all ${
                          idx === 0 ? 'border-orange-500 ring-2 ring-orange-200 dark:ring-orange-900/40' : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {/* Image Preview */}
                        <div className="relative aspect-square w-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex items-center justify-center">
                          <img
                            src={imgUrl}
                            alt=""
                            className="w-full h-full object-contain p-1"
                          />

                          {/* Top Badges */}
                          <div className="absolute top-1 left-1 z-10 flex items-center gap-1">
                            <Badge className={`text-[10px] px-1.5 py-0.5 ${idx === 0 ? 'bg-orange-500 text-white font-bold' : 'bg-slate-800/80 text-white'}`}>
                              #{idx + 1} {idx === 0 ? '(Main)' : ''}
                            </Badge>
                          </div>

                          {/* Action Overlay */}
                          <div className="absolute top-1 right-1 z-10 flex items-center gap-1">
                            <Button
                              type="button"
                              size="icon"
                              variant="secondary"
                              className="w-7 h-7 bg-white/95 hover:bg-white text-slate-700 shadow-sm border border-slate-200"
                              title="Re-Crop / Replace"
                              onClick={() => handleAdminReCrop(idx)}
                            >
                              <Crop className="w-3.5 h-3.5 text-orange-600" />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="destructive"
                              className="w-7 h-7 bg-red-500 hover:bg-red-600 shadow-sm"
                              title="Delete Photo"
                              onClick={() => handleAdminDeleteImage(idx)}
                            >
                              <Trash2 className="w-3.5 h-3.5 text-white" />
                            </Button>
                          </div>
                        </div>

                        {/* Ranking Controls Footer */}
                        <div className="p-1 flex items-center justify-between border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/70">
                          <div className="flex items-center gap-0.5">
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="w-5 h-5"
                              disabled={idx === 0}
                              title="Move Left / Earlier"
                              onClick={() => handleAdminMoveImage(idx, idx - 1)}
                            >
                              <ChevronLeft className="w-3 h-3" />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="w-5 h-5"
                              disabled={idx === editingImages.length - 1}
                              title="Move Right / Later"
                              onClick={() => handleAdminMoveImage(idx, idx + 1)}
                            >
                              <ChevronRight className="w-3 h-3" />
                            </Button>
                          </div>

                          {idx !== 0 ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="text-[10px] h-5 px-1 text-orange-600 hover:bg-orange-50 font-medium"
                              onClick={() => handleAdminMoveImage(idx, 0)}
                            >
                              <Star className="w-2.5 h-2.5 mr-0.5" /> Make #1
                            </Button>
                          ) : (
                            <span className="text-[10px] text-orange-600 font-bold px-1">
                              ★ Main
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* SECTION 2: Core Details Form */}
              <div className="space-y-4">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 border-b pb-2">
                  <Package className="w-4 h-4 text-orange-500" />
                  Basic Information
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Product Name */}
                  <div className="md:col-span-2">
                    <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Product Name *
                    </Label>
                    <Input
                      value={editForm.name}
                      onChange={(e) => setEditForm(prev => ({ ...prev, name: e.target.value }))}
                      placeholder="e.g. Classic Slim Fit Denim Jacket"
                      className="mt-1 text-sm font-medium"
                    />
                  </div>

                  {/* Price */}
                  <div>
                    <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Price (KES) *
                    </Label>
                    <Input
                      type="number"
                      value={editForm.price || ""}
                      onChange={(e) => setEditForm(prev => ({ ...prev, price: Number(e.target.value) }))}
                      placeholder="e.g. 2500"
                      className="mt-1 text-sm font-semibold"
                    />
                  </div>

                  {/* Original / MSRP Price */}
                  <div>
                    <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Original Price (KES) (Optional)
                    </Label>
                    <Input
                      type="number"
                      value={editForm.original_price}
                      onChange={(e) => setEditForm(prev => ({ ...prev, original_price: e.target.value }))}
                      placeholder="e.g. 3500 (Shows discount)"
                      className="mt-1 text-sm"
                    />
                  </div>

                  {/* Stock Quantity */}
                  <div>
                    <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Stock Quantity *
                    </Label>
                    <Input
                      type="number"
                      value={editForm.stock_quantity || ""}
                      onChange={(e) => setEditForm(prev => ({ ...prev, stock_quantity: Number(e.target.value) }))}
                      placeholder="e.g. 50"
                      className="mt-1 text-sm"
                    />
                  </div>

                  {/* Brand */}
                  <div>
                    <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Brand / Manufacturer
                    </Label>
                    <Input
                      value={editForm.brand}
                      onChange={(e) => setEditForm(prev => ({ ...prev, brand: e.target.value }))}
                      placeholder="e.g. Nike, Samsung, Zara, Generic"
                      className="mt-1 text-sm"
                    />
                  </div>

                  {/* Brand Level / Tier */}
                  <div>
                    <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Brand Tier / Positioning
                    </Label>
                    <Select
                      value={editForm.brand_level || "entry"}
                      onValueChange={(val) => setEditForm(prev => ({ ...prev, brand_level: val }))}
                    >
                      <SelectTrigger className="mt-1 text-xs">
                        <SelectValue placeholder="Select Brand Tier" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="entry" className="text-xs">Entry / Affordable</SelectItem>
                        <SelectItem value="mid" className="text-xs">Mid-Range</SelectItem>
                        <SelectItem value="premium" className="text-xs">Premium</SelectItem>
                        <SelectItem value="luxury" className="text-xs">Luxury / Designer</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* SKU / Barcode */}
                  <div>
                    <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      SKU / Product Code (Optional)
                    </Label>
                    <Input
                      value={editForm.sku}
                      onChange={(e) => setEditForm(prev => ({ ...prev, sku: e.target.value }))}
                      placeholder="e.g. PRD-8942"
                      className="mt-1 text-sm font-mono text-xs"
                    />
                  </div>

                  {/* Search Tags */}
                  <div>
                    <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Search Tags (Comma-separated)
                    </Label>
                    <Input
                      value={editForm.tags}
                      onChange={(e) => setEditForm(prev => ({ ...prev, tags: e.target.value }))}
                      placeholder="e.g. fashion, summer, cotton, stylish"
                      className="mt-1 text-xs"
                    />
                  </div>

                  {/* Vendor Info (Read-only reference) */}
                  <div className="md:col-span-2">
                    <Label className="text-xs font-medium text-slate-500">
                      Vendor / Partner
                    </Label>
                    <div className="mt-1 p-2 bg-slate-100 dark:bg-slate-800 rounded-md text-xs text-slate-700 dark:text-slate-300 flex items-center justify-between">
                      <span>{viewProduct.profiles?.company || `${viewProduct.profiles?.first_name || ''} ${viewProduct.profiles?.last_name || ''}`} ({viewProduct.profiles?.email || 'Vendor'})</span>
                      <Badge variant="outline" className="text-[10px]">Vendor ID: {viewProduct.vendor_id?.slice(0, 8)}...</Badge>
                    </div>
                  </div>
                </div>
              </div>

              {/* SECTION 3: Category Hierarchy */}
              <div className="space-y-4">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 border-b pb-2">
                  <Layers className="w-4 h-4 text-orange-500" />
                  Category & Classification
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {/* Main Category */}
                  <div>
                    <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Main Category *
                    </Label>
                    <Select
                      value={editForm.main_category}
                      onValueChange={handleMainCategoryChange}
                    >
                      <SelectTrigger className="mt-1 text-xs">
                        <SelectValue placeholder="Select Main Category" />
                      </SelectTrigger>
                      <SelectContent>
                        {CATEGORY_TREE.map(cat => (
                          <SelectItem key={cat.name} value={cat.name} className="text-xs">
                            {cat.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Subcategory */}
                  <div>
                    <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Subcategory
                    </Label>
                    <Select
                      value={editForm.subcategory}
                      onValueChange={handleSubcategoryChange}
                      disabled={availableSubcategories.length === 0}
                    >
                      <SelectTrigger className="mt-1 text-xs">
                        <SelectValue placeholder={availableSubcategories.length === 0 ? "No Subcategories" : "Select Subcategory"} />
                      </SelectTrigger>
                      <SelectContent>
                        {availableSubcategories.map(sub => (
                          <SelectItem key={sub.name} value={sub.name} className="text-xs">
                            {sub.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Sub-subcategory */}
                  <div>
                    <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Sub-subcategory
                    </Label>
                    <Select
                      value={editForm.sub_subcategory}
                      onValueChange={(val) => setEditForm(prev => ({ ...prev, sub_subcategory: val }))}
                      disabled={availableSubSubcategories.length === 0}
                    >
                      <SelectTrigger className="mt-1 text-xs">
                        <SelectValue placeholder={availableSubSubcategories.length === 0 ? "None" : "Select Specific Item"} />
                      </SelectTrigger>
                      <SelectContent>
                        {availableSubSubcategories.map(subsub => (
                          <SelectItem key={subsub.name} value={subsub.name} className="text-xs">
                            {subsub.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Condition applies only to electronics. */}
                {editForm.main_category === "Electronics" && <div className="p-3.5 rounded-xl border border-orange-200 dark:border-orange-900/50 bg-orange-50/40 dark:bg-orange-950/20 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                        Product Condition (New / Refurbished)
                      </Label>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Edit or verify whether this product appears as Brand New or Refurbished for customers.
                      </p>
                    </div>
                    <span className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                      editForm.condition === 'refurbished'
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200'
                        : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200'
                    }`}>
                      {editForm.condition === 'refurbished' ? 'Refurbished' : 'Brand New'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => setEditForm(prev => ({ ...prev, condition: 'brand_new' }))}
                      className={`flex items-center justify-between px-3 py-2.5 rounded-lg border text-xs font-semibold transition-all ${
                        editForm.condition !== 'refurbished'
                          ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-100 ring-2 ring-emerald-500/20 shadow-xs'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-emerald-600" />
                        Brand New (Factory Sealed)
                      </span>
                      {editForm.condition !== 'refurbished' && <Check className="w-4 h-4 text-emerald-600" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditForm(prev => ({ ...prev, condition: 'refurbished' }))}
                      className={`flex items-center justify-between px-3 py-2.5 rounded-lg border text-xs font-semibold transition-all ${
                        editForm.condition === 'refurbished'
                          ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-100 ring-2 ring-amber-500/20 shadow-xs'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <RefreshCw className="w-4 h-4 text-amber-600" />
                        Refurbished (Certified & Restored)
                      </span>
                      {editForm.condition === 'refurbished' && <Check className="w-4 h-4 text-amber-600" />}
                    </button>
                  </div>
                </div>}
              </div>

              {/* SECTION 4: Product Attributes & Variations */}
              <div className="space-y-4">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 border-b pb-2">
                  <Tag className="w-4 h-4 text-orange-500" />
                  Variations & Attributes (Comma-separated)
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Available Sizes
                    </Label>
                    <Input
                      value={editForm.sizes}
                      onChange={(e) => setEditForm(prev => ({ ...prev, sizes: e.target.value }))}
                      placeholder="e.g. S, M, L, XL or 38, 40, 42"
                      className="mt-1 text-xs"
                    />
                    <span className="text-[10px] text-muted-foreground">Separate multiple sizes with commas</span>
                  </div>

                  <div>
                    <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Available Colors
                    </Label>
                    <Input
                      value={editForm.colors}
                      onChange={(e) => setEditForm(prev => ({ ...prev, colors: e.target.value }))}
                      placeholder="e.g. Black, White, Navy Blue"
                      className="mt-1 text-xs"
                    />
                    <span className="text-[10px] text-muted-foreground">Separate colors with commas</span>
                  </div>

                  <div>
                    <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Styles / Fits
                    </Label>
                    <Input
                      value={editForm.styles}
                      onChange={(e) => setEditForm(prev => ({ ...prev, styles: e.target.value }))}
                      placeholder="e.g. Slim Fit, Oversized, Casual"
                      className="mt-1 text-xs"
                    />
                    <span className="text-[10px] text-muted-foreground">Separate styles with commas</span>
                  </div>
                </div>
              </div>

              {/* SECTION 5: Package Dimensions & Weight */}
              <div className="space-y-4">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 border-b pb-2">
                  <Package className="w-4 h-4 text-orange-500" />
                  Shipping & Package Dimensions (Optional)
                </h4>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div>
                    <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">Weight (kg)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={editForm.weight_kg}
                      onChange={(e) => setEditForm(prev => ({ ...prev, weight_kg: e.target.value }))}
                      placeholder="e.g. 0.5"
                      className="mt-1 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">Length (cm)</Label>
                    <Input
                      type="number"
                      step="0.1"
                      value={editForm.length_cm}
                      onChange={(e) => setEditForm(prev => ({ ...prev, length_cm: e.target.value }))}
                      placeholder="e.g. 20"
                      className="mt-1 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">Width (cm)</Label>
                    <Input
                      type="number"
                      step="0.1"
                      value={editForm.width_cm}
                      onChange={(e) => setEditForm(prev => ({ ...prev, width_cm: e.target.value }))}
                      placeholder="e.g. 15"
                      className="mt-1 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">Height (cm)</Label>
                    <Input
                      type="number"
                      step="0.1"
                      value={editForm.height_cm}
                      onChange={(e) => setEditForm(prev => ({ ...prev, height_cm: e.target.value }))}
                      placeholder="e.g. 5"
                      className="mt-1 text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* SECTION 6: Warranty & Return Policy */}
              <div className="space-y-4">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 border-b pb-2">
                  <Sparkles className="w-4 h-4 text-orange-500" />
                  Warranty & Return Policy
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Warranty */}
                  <div className="p-3 border rounded-lg bg-slate-50/50 dark:bg-slate-800/40 space-y-3">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-semibold cursor-pointer">Warranty Offered</Label>
                      <Switch
                        checked={editForm.has_warranty}
                        onCheckedChange={(checked) => setEditForm(prev => ({ ...prev, has_warranty: checked }))}
                      />
                    </div>
                    {editForm.has_warranty && (
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <div>
                          <Label className="text-[11px] text-muted-foreground">Duration</Label>
                          <Input
                            type="number"
                            value={editForm.warranty_period}
                            onChange={(e) => setEditForm(prev => ({ ...prev, warranty_period: e.target.value }))}
                            placeholder="e.g. 12"
                            className="mt-1 text-xs"
                          />
                        </div>
                        <div>
                          <Label className="text-[11px] text-muted-foreground">Unit</Label>
                          <Select
                            value={editForm.warranty_unit || "months"}
                            onValueChange={(val: any) => setEditForm(prev => ({ ...prev, warranty_unit: val }))}
                          >
                            <SelectTrigger className="mt-1 text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="months" className="text-xs">Months</SelectItem>
                              <SelectItem value="years" className="text-xs">Years</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Return Policy */}
                  <div className="p-3 border rounded-lg bg-slate-50/50 dark:bg-slate-800/40 space-y-3">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-semibold cursor-pointer">Eligible for Returns</Label>
                      <Switch
                        checked={editForm.return_eligible}
                        onCheckedChange={(checked) => setEditForm(prev => ({ ...prev, return_eligible: checked }))}
                      />
                    </div>
                    {editForm.return_eligible ? (
                      <div>
                        <Label className="text-[11px] text-muted-foreground">Return Policy Guidelines (Optional)</Label>
                        <Input
                          value={editForm.return_policy_guidelines}
                          onChange={(e) => setEditForm(prev => ({ ...prev, return_policy_guidelines: e.target.value }))}
                          placeholder="e.g. 7-day hassle-free returns with original tags"
                          className="mt-1 text-xs"
                        />
                      </div>
                    ) : (
                      <div>
                        <Label className="text-[11px] text-muted-foreground">Non-Returnable Reason</Label>
                        <Input
                          value={editForm.return_policy_reason}
                          onChange={(e) => setEditForm(prev => ({ ...prev, return_policy_reason: e.target.value }))}
                          placeholder="e.g. Intimates / Personal hygiene product"
                          className="mt-1 text-xs"
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* SECTION 7: Electronics Specifications (If applicable) */}
              <div className="space-y-4">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 border-b pb-2">
                  <Sparkles className="w-4 h-4 text-orange-500" />
                  Electronics / Technical Specifications (Optional)
                </h4>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <Label className="text-[11px] text-slate-700 dark:text-slate-300">RAM</Label>
                    <Input
                      value={editForm.ram}
                      onChange={(e) => setEditForm(prev => ({ ...prev, ram: e.target.value }))}
                      placeholder="e.g. 8GB"
                      className="mt-1 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] text-slate-700 dark:text-slate-300">Storage</Label>
                    <Input
                      value={editForm.storage}
                      onChange={(e) => setEditForm(prev => ({ ...prev, storage: e.target.value }))}
                      placeholder="e.g. 256GB SSD"
                      className="mt-1 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] text-slate-700 dark:text-slate-300">Processor</Label>
                    <Input
                      value={editForm.processor}
                      onChange={(e) => setEditForm(prev => ({ ...prev, processor: e.target.value }))}
                      placeholder="e.g. Intel Core i7 / M2"
                      className="mt-1 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] text-slate-700 dark:text-slate-300">Display Size</Label>
                    <Input
                      value={editForm.display_size}
                      onChange={(e) => setEditForm(prev => ({ ...prev, display_size: e.target.value }))}
                      placeholder="e.g. 6.7 inch"
                      className="mt-1 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] text-slate-700 dark:text-slate-300">Resolution</Label>
                    <Input
                      value={editForm.display_resolution}
                      onChange={(e) => setEditForm(prev => ({ ...prev, display_resolution: e.target.value }))}
                      placeholder="e.g. 1080 x 2400"
                      className="mt-1 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] text-slate-700 dark:text-slate-300">Plug Type</Label>
                    <Input
                      value={editForm.plug_type}
                      onChange={(e) => setEditForm(prev => ({ ...prev, plug_type: e.target.value }))}
                      placeholder="e.g. UK 3-Pin / Type G"
                      className="mt-1 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] text-slate-700 dark:text-slate-300">Voltage</Label>
                    <Input
                      value={editForm.voltage}
                      onChange={(e) => setEditForm(prev => ({ ...prev, voltage: e.target.value }))}
                      placeholder="e.g. 220-240V"
                      className="mt-1 text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* SECTION 8: Description */}
              <div className="space-y-2">
                <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Product Description *
                </Label>
                <Textarea
                  value={editForm.description}
                  onChange={(e) => setEditForm(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Detailed description of features, materials, and usage..."
                  rows={4}
                  className="text-sm leading-relaxed"
                />
              </div>
            </div>
          )}

          {/* Dialog Action Buttons */}
          <DialogFooter className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 sticky bottom-0 z-20 flex items-center justify-between">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setViewProduct(null)}
              className="text-xs"
            >
              Close
            </Button>
            <div className="flex gap-2">
              <Button
                variant="destructive"
                size="sm"
                onClick={() => {
                  setRejectProductId(viewProduct.id);
                  setRejectDialog(true);
                }}
                className="text-xs"
              >
                <X className="w-3.5 h-3.5 mr-1" />
                Reject
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={isSavingProduct}
                onClick={() => handleSaveProductChanges(viewProduct.id, false)}
                className="text-xs gap-1.5"
              >
                {isSavingProduct ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                Save Changes (Keep Pending)
              </Button>
              <Button
                size="sm"
                className="bg-green-600 hover:bg-green-700 text-white text-xs font-medium"
                disabled={processing || isSavingProduct || editingImages.length === 0}
                onClick={() => handleSaveProductChanges(viewProduct.id, true)}
              >
                {processing || isSavingProduct ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" />
                ) : (
                  <Check className="w-3.5 h-3.5 mr-1" />
                )}
                Save & Approve Product
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Dialog */}
      <Dialog open={rejectDialog} onOpenChange={setRejectDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Reject Product</DialogTitle><DialogDescription>Provide a rejection reason for the vendor.</DialogDescription></DialogHeader>
          <div className="space-y-4">
            <Textarea placeholder="Reason for rejection..." value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} rows={3} />
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setRejectDialog(false)} className="flex-1">Cancel</Button>
              <Button variant="destructive" onClick={rejectProduct} disabled={!rejectReason.trim() || processing} className="flex-1">Reject</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Admin Image Cropper Modal */}
      <ImageCropperModal
        open={adminCropperOpen}
        imageSrc={adminCropSrc}
        onClose={() => {
          setAdminCropperOpen(false);
          setAdminCropSrc(null);
          setAdminCropIndex(null);
        }}
        onCropComplete={handleAdminCropComplete}
        title="Admin: Crop & Center Product Image"
      />
    </div>
  );
};

export default AdminProductApprovals;
