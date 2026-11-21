// @ts-nocheck
import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Upload, FileSpreadsheet, FileArchive, Globe, Check, X, AlertCircle, ArrowLeft, ArrowRight,
  ImageIcon, Loader2, Trash2, Plus, Wand2, Search, Filter, Sparkles, ExternalLink, Download,
  CheckSquare, Square
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { ProductImportService, ImportedProduct, ZipImportProgress } from "@/services/productImportService";
import { VendorPlanService } from "@/services/vendorPlanService";
import { CategoryService, Category } from "@/services/categoryService";
import { CATEGORY_TREE, VENDOR_CATEGORY_TREE } from "./VendorProductManagement";
import { formatUserFriendlyError } from "@/utils/formatUserFriendlyError";
import { isElectronicsCategory } from "@/utils/productCondition";

interface VendorProductImportProps {
  vendorId: string;
  onComplete: () => void;
  onCancel: () => void;
}

const PAGE_SIZE = 24;

const VendorProductImport = ({ vendorId, onComplete, onCancel }: VendorProductImportProps) => {
  const [step, setStep] = useState<'import' | 'preview' | 'edit'>('import');
  const [importMethod, setImportMethod] = useState<'spreadsheet' | 'zip' | 'api'>('spreadsheet');
  const [zipProgress, setZipProgress] = useState<ZipImportProgress | null>(null);
  const [apiUrl, setApiUrl] = useState('');
  const [productSource, setProductSource] = useState<'normal_website' | 'woocommerce' | ''>('');
  const [wooStoreUrl, setWooStoreUrl] = useState('');
  const [wooConsumerKey, setWooConsumerKey] = useState('');
  const [wooConsumerSecret, setWooConsumerSecret] = useState('');
  const [loading, setLoading] = useState(false);
  const [sessionId] = useState(ProductImportService.generateSessionId());
  const [importedProducts, setImportedProducts] = useState<ImportedProduct[]>([]);
  const [planLimit, setPlanLimit] = useState(100);
  const [currentCount, setCurrentCount] = useState(0);
  const [planName, setPlanName] = useState('Freemium');
  const [categories, setCategories] = useState<Category[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [page, setPage] = useState(1);
  const [bulkOpen, setBulkOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Preview Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [subcategoryFilter, setSubcategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectionFilter, setSelectionFilter] = useState('all');

  const { toast } = useToast();

  useEffect(() => {
    (async () => {
      const info = await VendorPlanService.getVendorPlanLimit(vendorId);
      setPlanLimit(info.limit);
      setCurrentCount(info.currentCount);
      setPlanName(info.plan?.name || 'Freemium');
    })();
    CategoryService.getCategories().then(setCategories);
  }, [vendorId]);

  const selectedCount = importedProducts.filter(p => p.selected).length;
  const remainingSlots = planLimit === Infinity ? Infinity : planLimit - currentCount;
  const canSelectMore = planLimit === Infinity || selectedCount < remainingSlots;

  const mainCategories = useMemo(() => VENDOR_CATEGORY_TREE.map(category => ({
    id: category.name, name: category.name, parent_id: null, level: 0,
    is_active: true, sort_order: 0, created_at: ''
  })), []);

  const subcategoriesOf = useCallback((parentName: string) => {
    if (!parentName) return [];
    const treeNode = CATEGORY_TREE.find(c => c.name.toLowerCase() === parentName.toLowerCase());
    if (treeNode && treeNode.sub && treeNode.sub.length > 0) {
      return treeNode.sub.map(s => ({
        id: s.name,
        name: s.name,
        parent_id: treeNode.name,
        level: 1,
        is_active: true,
        sort_order: 0,
        created_at: ''
      } as any));
    }
    const parent = categories.find(c => !c.parent_id && c.name.toLowerCase() === parentName.toLowerCase());
    if (!parent) return [];
    return categories.filter(c => c.parent_id === parent.id);
  }, [categories]);

  const subSubsOf = useCallback((parentName: string, subName: string) => {
    if (!parentName || !subName) return [];
    const treeNode = CATEGORY_TREE.find(c => c.name.toLowerCase() === parentName.toLowerCase());
    const subNode = treeNode?.sub?.find(s => s.name.toLowerCase() === subName.toLowerCase());
    if (subNode && subNode.sub && subNode.sub.length > 0) {
      return subNode.sub.map(ss => ({
        id: ss.name,
        name: ss.name,
        parent_id: subNode.name,
        level: 2,
        is_active: true,
        sort_order: 0,
        created_at: ''
      } as any));
    }
    const parent = categories.find(c => !c.parent_id && c.name.toLowerCase() === parentName.toLowerCase());
    if (!parent) return [];
    const sub = categories.find(c => c.parent_id === parent.id && c.name.toLowerCase() === subName.toLowerCase());
    if (!sub) return [];
    return categories.filter(c => c.parent_id === sub.id);
  }, [categories]);

  // Unique categories found in the imported dataset
  const importedCategoryOptions = useMemo(() => {
    const set = new Set<string>();
    importedProducts.forEach(p => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set).sort();
  }, [importedProducts]);

  // Unique subcategories for selected category filter
  const importedSubcategoryOptions = useMemo(() => {
    const set = new Set<string>();
    importedProducts.forEach(p => {
      if (categoryFilter === 'all' || p.category === categoryFilter) {
        if (p.subcategory) set.add(p.subcategory);
      }
    });
    return Array.from(set).sort();
  }, [importedProducts, categoryFilter]);

  // Filtered Products computation for Preview
  const filteredProducts = useMemo(() => {
    return importedProducts.filter(p => {
      // Category filter
      if (categoryFilter !== 'all' && p.category !== categoryFilter) {
        return false;
      }
      // Subcategory filter
      if (subcategoryFilter !== 'all' && p.subcategory !== subcategoryFilter) {
        return false;
      }
      // Selection filter
      if (selectionFilter === 'selected' && !p.selected) return false;
      if (selectionFilter === 'unselected' && p.selected) return false;
      // Status filter
      if (statusFilter !== 'all') {
        const errors = ProductImportService.validate(p);
        if (statusFilter === 'ready' && errors.length > 0) return false;
        if (statusFilter === 'issues' && errors.length === 0) return false;
      }
      // Search filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = p.name?.toLowerCase().includes(q);
        const matchSku = p.sku?.toLowerCase().includes(q);
        const matchBrand = p.brand?.toLowerCase().includes(q);
        const matchCategory = p.category?.toLowerCase().includes(q);
        const matchSubcategory = p.subcategory?.toLowerCase().includes(q);
        if (!matchName && !matchSku && !matchBrand && !matchCategory && !matchSubcategory) {
          return false;
        }
      }
      return true;
    });
  }, [importedProducts, categoryFilter, subcategoryFilter, statusFilter, selectionFilter, searchQuery]);

  // ---------- Import (Step 1) ----------
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setZipProgress(null);
    try {
      const lowerName = file.name.toLowerCase();
      let products: any[] = [];
      let toastDescription = '';

      if (lowerName.endsWith('.zip') || importMethod === 'zip') {
        const result = await ProductImportService.importFromZip(vendorId, file, sessionId, setZipProgress);
        products = result.products;
        const { summary } = result;
        const parts: string[] = [`${products.length} product(s) loaded from ZIP`];
        if (summary.imagesUploaded > 0) parts.push(`${summary.imagesUploaded} image(s) uploaded`);
        if (summary.mode === 'images_only') parts.push('created from image filenames — add prices & details in Preview/Edit');
        if (summary.missingImageRefs > 0) parts.push(`${summary.missingImageRefs} image reference(s) not found in archive`);
        if (summary.imagesFailed > 0) parts.push(`${summary.imagesFailed} image(s) failed to upload`);
        toastDescription = `${parts.join(' · ')}.`;
      } else if (lowerName.endsWith('.xlsx') || lowerName.endsWith('.xls')) {
        const buffer = await file.arrayBuffer();
        products = await ProductImportService.importFromExcel(vendorId, buffer, sessionId);
        toastDescription = `${products.length} products loaded from Excel. All products are selected by default.`;
      } else {
        const text = await file.text();
        products = await ProductImportService.importFromCSV(vendorId, text, sessionId);
        toastDescription = `${products.length} products loaded from CSV. All products are selected by default.`;
      }

      const canTake = planLimit === Infinity ? products.length : Math.max(0, remainingSlots);
      const withSelection = products.map((p, idx) => ({ ...p, selected: idx < canTake }));
      setImportedProducts(withSelection);
      setStep('preview');
      toast({ title: "Imported & Selected", description: toastDescription });
    } catch (error: any) {
      toast({ title: "Import failed", description: formatUserFriendlyError(error), variant: "destructive" });
    } finally {
      setLoading(false);
      setZipProgress(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      e.target.value = '';
    }
  };

  const downloadSampleZip = async () => {
    try {
      const blob = await ProductImportService.generateSampleZipBlob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'myplug_product_import_template.zip');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error: any) {
      toast({ title: "Could not generate sample ZIP", description: formatUserFriendlyError(error), variant: "destructive" });
    }
  };

  const downloadSampleCSV = () => {
    const csvContent =
      `name,price,discount_price,condition,category,subcategory,brand,stock,description,main_image,weight_kg,length_cm,width_cm,height_cm\n` +
      `"iPhone 16 Pro Max",165000,158000,brand_new,Electronics,Mobile Phones & Tablets,Apple,10,"Brand new factory sealed iPhone 16 Pro Max 256GB with 1 year Apple warranty.",https://images.unsplash.com/photo-1695048133142-1a20484d2569,0.45,19.0,10.0,3.5\n` +
      `"Samsung Galaxy S24 Ultra",135000,,refurbished,Electronics,Mobile Phones & Tablets,Samsung,5,"Grade A+ certified renewed Galaxy S24 Ultra 512GB in pristine condition with 6-month warranty.",https://images.unsplash.com/photo-1610945415295-d9bbf067e59c,0.45,19.0,10.0,3.5\n` +
      `"Sony WH-1000XM5 Headphones",42000,38000,brand_new,Electronics,TV, Audio & Video,Sony,15,"Premium wireless noise-canceling headphones with 30-hour battery life.",https://images.unsplash.com/photo-1505740420928-5e560c06d30e,0.5,22.0,18.0,8.0\n` +
      `"Men's Casual Cotton Shirt",2500,1999,,Fashion,Apparel,MyPlug,25,"High quality breathable 100% cotton casual button-up shirt.",https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf,0.3,30.0,20.0,3.0\n`;

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'myplug_product_template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleApiImport = async () => {
    if (!apiUrl.trim()) {
      toast({ title: "Error", description: "Please enter an API URL", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const products = await ProductImportService.importFromAPI(vendorId, apiUrl, sessionId);
      const canTake = planLimit === Infinity ? products.length : Math.max(0, remainingSlots);
      const withSelection = products.map((p, idx) => ({ ...p, selected: idx < canTake }));
      setImportedProducts(withSelection);
      setStep('preview');
      toast({ title: "Imported & Selected", description: `${products.length} products loaded and selected.` });
    } catch (error: any) {
      toast({ title: "Import failed", description: formatUserFriendlyError(error), variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleWooCommerceImport = async () => {
    if (!wooStoreUrl.trim() || !wooConsumerKey.trim() || !wooConsumerSecret.trim()) {
      toast({
        title: "Validation error",
        description: "Store URL, consumer key, and consumer secret are all required.",
        variant: "destructive",
      });
      return;
    }
    setLoading(true);
    try {
      const products = await ProductImportService.importFromWooCommerce(
        vendorId,
        {
          storeUrl: wooStoreUrl.trim(),
          consumerKey: wooConsumerKey.trim(),
          consumerSecret: wooConsumerSecret.trim(),
        },
        sessionId
      );
      const canTake = planLimit === Infinity ? products.length : Math.max(0, remainingSlots);
      const withSelection = products.map((p, idx) => ({ ...p, selected: idx < canTake }));
      setImportedProducts(withSelection);
      setStep('preview');
      toast({
        title: "Imported & Selected",
        description: `${products.length} product(s) fetched from WooCommerce and selected.`,
      });
    } catch (error: any) {
      toast({
        title: "WooCommerce import failed",
        description: formatUserFriendlyError(error),
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  // ---------- Selection logic ----------
  const toggleProduct = (id: string, current: boolean) => {
    if (!current && !canSelectMore) {
      toast({ title: "Plan limit reached", description: `You can only select up to ${remainingSlots} products.`, variant: "destructive" });
      return;
    }
    const next = !current;
    setImportedProducts(prev => prev.map(p => p.id === id ? { ...p, selected: next } : p));
    ProductImportService.toggleSelection(id, next);
  };

  const selectAllVisible = (ids: string[]) => {
    const unselectedIds = ids.filter(id => !importedProducts.find(p => p.id === id)?.selected);
    const canTake = planLimit === Infinity ? unselectedIds.length : Math.max(0, remainingSlots - selectedCount);
    const toSelect = new Set(unselectedIds.slice(0, canTake));
    if (toSelect.size < unselectedIds.length && planLimit !== Infinity) {
      toast({ title: "Partial selection", description: `Selected ${toSelect.size} products (plan limit reached).` });
    }
    setImportedProducts(prev => prev.map(p => toSelect.has(p.id) ? { ...p, selected: true } : p));
    ids.forEach(id => { if (toSelect.has(id)) ProductImportService.toggleSelection(id, true); });
  };

  const deselectAll = () => {
    setImportedProducts(prev => prev.map(p => ({ ...p, selected: false })));
    importedProducts.forEach(p => ProductImportService.toggleSelection(p.id, false));
  };

  const removeProduct = async (id: string) => {
    await ProductImportService.deleteRow(id);
    setImportedProducts(prev => prev.filter(p => p.id !== id));
  };

  // ---------- Edit (Step 3) ----------
  const updateProduct = (id: string, patch: Partial<ImportedProduct>) => {
    setImportedProducts(prev => prev.map(p => p.id === id ? { ...p, ...patch } : p));
  };

  const persistProduct = async (id: string, patch: Partial<ImportedProduct>) => {
    await ProductImportService.updateImportedProduct(id, patch);
  };

  // ---------- Bulk Patch ----------
  const [bulkPatch, setBulkPatch] = useState<any>({
    category: '', subcategory: '', brand: '', condition: '', warranty_period: '', warranty_unit: 'months',
    price_multiplier: '', stock: '',
  });

  const applyBulkEdit = async () => {
    const selected = importedProducts.filter(p => p.selected);
    if (selected.length === 0) {
      toast({ title: "No products selected", variant: "destructive" });
      return;
    }
    const patch: any = {};
    if (bulkPatch.category) patch.category = bulkPatch.category;
    if (bulkPatch.subcategory) patch.subcategory = bulkPatch.subcategory;
    if (bulkPatch.brand) patch.brand = bulkPatch.brand;
    const electronicsOnly = bulkPatch.category
      ? isElectronicsCategory(bulkPatch.category)
      : selected.every(p => isElectronicsCategory(p.category));
    if (bulkPatch.condition && electronicsOnly) patch.condition = bulkPatch.condition;
    if (bulkPatch.category && !electronicsOnly) patch.condition = null;
    if (bulkPatch.warranty_period !== '') {
      patch.warranty_period = parseInt(bulkPatch.warranty_period) || 0;
      patch.warranty_unit = bulkPatch.warranty_unit || 'months';
    }
    if (bulkPatch.stock !== '') patch.stock = parseInt(bulkPatch.stock) || 0;

    const ids = selected.map(p => p.id);
    if (Object.keys(patch).length) await ProductImportService.bulkUpdate(ids, patch);

    let updated = importedProducts.map(p => p.selected ? { ...p, ...patch } : p);
    if (bulkPatch.price_multiplier !== '') {
      const mult = parseFloat(bulkPatch.price_multiplier);
      if (Number.isFinite(mult) && mult > 0) {
        const rowPatches = selected.map(p => ({ id: p.id, price: Math.round((p.price || 0) * mult) }));
        await Promise.all(rowPatches.map(rp => ProductImportService.updateImportedProduct(rp.id, { price: rp.price })));
        updated = updated.map(p => {
          const rp = rowPatches.find(r => r.id === p.id);
          return rp ? { ...p, price: rp.price } : p;
        });
      }
    }
    setImportedProducts(updated);
    toast({ title: "Bulk update applied", description: `${selected.length} products updated.` });
    setBulkOpen(false);
  };

  // ---------- Submit ----------
  const handleSubmit = async () => {
    const selected = importedProducts.filter(p => p.selected);
    const invalid = selected
      .map(p => ({ p, errors: ProductImportService.validate(p) }))
      .filter(x => x.errors.length > 0);
    if (invalid.length > 0) {
      setImportedProducts(prev => prev.map(p => {
        const found = invalid.find(i => i.p.id === p.id);
        return found ? { ...p, validation_errors: found.errors } : p;
      }));
      toast({
        title: `${invalid.length} product(s) need fixes`,
        description: `${invalid[0].p.name}: ${invalid[0].errors[0]}`,
        variant: "destructive",
      });
      return;
    }

    setSubmitting(true);
    try {
      const CHUNK = 50;
      for (let i = 0; i < selected.length; i += CHUNK) {
        const batch = selected.slice(i, i + CHUNK);
        await Promise.all(batch.map(p => {
          const isTech = (p.category || '').toLowerCase().includes('electron') || (p.name || '').toLowerCase().includes('phone');
          const safeWeight = (p.weight_kg && Number(p.weight_kg) > 0) ? Number(p.weight_kg) : (isTech ? 0.45 : 0.5);
          const safeLength = (p.length_cm && Number(p.length_cm) > 0) ? Number(p.length_cm) : (isTech ? 19.0 : 20.0);
          const safeWidth = (p.width_cm && Number(p.width_cm) > 0) ? Number(p.width_cm) : (isTech ? 10.0 : 15.0);
          const safeHeight = (p.height_cm && Number(p.height_cm) > 0) ? Number(p.height_cm) : (isTech ? 3.5 : 5.0);

          return ProductImportService.updateImportedProduct(p.id, {
            name: p.name, description: p.description, price: p.price,
            discount_price: p.discount_price ?? null, currency: p.currency || 'KES',
            sku: p.sku || null, brand: p.brand || null, condition: isElectronicsCategory(p.category) ? (p.condition || 'brand_new') : null,
            stock: p.stock, category: p.category, subcategory: p.subcategory,
            sub_subcategory: p.sub_subcategory, main_image: p.main_image || p.image_url,
            images: p.images || [], tags: p.tags || [], features: p.features || [],
            specifications: p.specifications || {}, attributes: p.attributes || {},
            weight_kg: safeWeight, length_cm: safeLength,
            width_cm: safeWidth, height_cm: safeHeight,
            warranty_period: p.warranty_period ?? null, warranty_unit: p.warranty_unit || null,
            barcode: p.barcode || null,
          });
        }));
      }
      await ProductImportService.submitSelectedProducts(vendorId, sessionId);
      toast({ title: "Submitted", description: `${selected.length} products submitted for approval.` });
      onComplete();
    } catch (error: any) {
      toast({ title: "Submission failed", description: formatUserFriendlyError(error), variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  // ---------- Render: Step 1 Import ----------
  if (step === 'import') {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-foreground">Import Products</h2>
          <Button variant="outline" onClick={onCancel}>Cancel</Button>
        </div>

        <Tabs value={importMethod} onValueChange={(v: any) => setImportMethod(v)}>
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="spreadsheet"><FileSpreadsheet className="w-4 h-4 mr-2" /> Excel / CSV</TabsTrigger>
            <TabsTrigger value="zip"><FileArchive className="w-4 h-4 mr-2" /> ZIP File</TabsTrigger>
            <TabsTrigger value="api"><Globe className="w-4 h-4 mr-2" /> Website / Store</TabsTrigger>
          </TabsList>

          <TabsContent value="spreadsheet">
            <Card>
              <CardContent className="pt-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-700">
                  <div className="text-xs text-slate-600 dark:text-slate-300">
                    <span className="font-semibold text-slate-900 dark:text-white">Need a spreadsheet template?</span>
                    <p className="text-[11px] text-muted-foreground mt-0.5">Download our pre-formatted sample with examples of Brand New, Refurbished, and Tech specs (opens in Excel or Google Sheets).</p>
                  </div>
                  <Button variant="outline" size="sm" onClick={downloadSampleCSV} className="text-xs shrink-0 self-start sm:self-auto">
                    <Download className="w-3.5 h-3.5 mr-1.5" /> Download Sample CSV
                  </Button>
                </div>
                <p className="text-sm text-muted-foreground">
                  Upload an Excel (<code>.xlsx</code>, <code>.xls</code>) or CSV (<code>.csv</code>) file. Supported columns: <code>name, description, price, discount_price, currency, sku, stock, brand, condition, size, color, style, material, gender, category, subcategory, sub_subcategory, main_image, images, tags, features, specifications, attributes</code>.
                </p>
                <input ref={fileInputRef} type="file" accept=".csv,.xlsx,.xls" onChange={handleFileUpload} disabled={loading}
                  className="block w-full text-sm file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:bg-primary file:text-primary-foreground hover:file:bg-primary/90 disabled:opacity-50" />
                {loading && <div className="flex items-center gap-2 text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" /> Processing spreadsheet...</div>}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="zip">
            <Card>
              <CardContent className="pt-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-700">
                  <div className="text-xs text-slate-600 dark:text-slate-300">
                    <span className="font-semibold text-slate-900 dark:text-white">Need a ZIP bundle template?</span>
                    <p className="text-[11px] text-muted-foreground mt-0.5">Includes a sample <code>products.csv</code>, an <code>images/</code> folder, and a quick README.</p>
                  </div>
                  <Button variant="outline" size="sm" onClick={downloadSampleZip} className="text-xs shrink-0 self-start sm:self-auto">
                    <Download className="w-3.5 h-3.5 mr-1.5" /> Download Sample ZIP
                  </Button>
                </div>
                <div className="text-sm text-muted-foreground space-y-1.5">
                  <p>Upload a <code>.zip</code> archive (up to 100MB) containing any of the following:</p>
                  <ul className="list-disc pl-5 text-xs space-y-1">
                    <li><strong>Spreadsheet + Local Images:</strong> One or more <code>.csv</code> / <code>.xlsx</code> files plus product photos (<code>JPG</code>, <code>PNG</code>, <code>WEBP</code>). Reference local filenames like <code>images/shoe.jpg</code> or <code>shoe.jpg</code> in <code>main_image</code> / <code>images</code>, or name photos after each product&apos;s <code>sku</code>.</li>
                    <li><strong>Images-Only ZIP:</strong> A folder of product photos to automatically generate draft listings from filenames.</li>
                  </ul>
                </div>
                <input type="file" accept=".zip,application/zip,application/x-zip-compressed" onChange={handleFileUpload} disabled={loading}
                  className="block w-full text-sm file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:bg-primary file:text-primary-foreground hover:file:bg-primary/90 disabled:opacity-50" />
                {loading && (
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span className="flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin text-primary" />
                        {zipProgress?.message || 'Processing ZIP archive...'}
                      </span>
                      {zipProgress && <span className="font-medium">{zipProgress.percent}%</span>}
                    </div>
                    {zipProgress && <Progress value={zipProgress.percent} className="h-2" />}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="api">
            <Card>
              <CardContent className="pt-6 space-y-5">
                <div>
                  <Label className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Select Website Platform <span className="text-red-500">*</span>
                  </Label>
                  <p className="text-xs text-muted-foreground mt-0.5 mb-2">
                    Choose whether you are importing from WordPress / WooCommerce or a normal custom website.
                  </p>
                  <Select value={productSource} onValueChange={(v: any) => setProductSource(v)}>
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="Choose website type..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="woocommerce">WordPress / WooCommerce Store</SelectItem>
                      <SelectItem value="normal_website">Normal Website (Non-WordPress / Custom Website)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {!productSource && (
                  <div className="p-8 border border-dashed rounded-xl text-center space-y-2 bg-slate-50/50 dark:bg-slate-800/40">
                    <div className="w-10 h-10 rounded-full bg-orange-100 dark:bg-orange-950/60 text-orange-600 flex items-center justify-center mx-auto">
                      <Globe className="w-5 h-5" />
                    </div>
                    <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                      Choose Your Website Type Above
                    </h4>
                    <p className="text-xs text-muted-foreground max-w-md mx-auto leading-relaxed">
                      Select <strong>WordPress / WooCommerce</strong> if your store has WooCommerce REST API keys, or select <strong>Normal Website</strong> for custom sites (e.g. Next.js, Shopify, or websites like shwariphones.africa).
                    </p>
                  </div>
                )}

                {productSource === 'normal_website' && (
                  <div className="space-y-4">
                    <div className="rounded-xl border border-orange-200 dark:border-orange-900/60 bg-orange-50/40 dark:bg-orange-950/20 p-4 space-y-4">
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-lg bg-orange-500 text-white flex items-center justify-center shrink-0 mt-0.5">
                          <Sparkles className="w-4 h-4" />
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                            How to Import Products from Normal (Non-WordPress) Websites
                          </h4>
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                            For websites without an open REST API (such as <strong>shwariphones.africa</strong>, Shopify, Next.js, or custom stores), follow these 3 quick steps to extract your entire catalog in under 2 minutes:
                          </p>
                        </div>
                      </div>

                      {/* Step-by-Step Instructions */}
                      <div className="space-y-3 pt-1">
                        {/* Step 1 */}
                        <div className="flex items-start gap-3 p-3.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 shadow-2xs">
                          <div className="w-6 h-6 rounded-full bg-orange-100 text-orange-700 dark:bg-orange-900/60 dark:text-orange-300 font-bold text-xs flex items-center justify-center shrink-0">
                            1
                          </div>
                          <div className="space-y-1.5 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="text-xs font-bold text-slate-900 dark:text-white">
                                Install Web Scraper (Free Chrome Extension)
                              </p>
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                                4.7 ★ · 900,000+ users · webscraper.io
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 leading-relaxed">
                              Add the official <strong>Web Scraper</strong> extension to Google Chrome. It extracts full product catalogs, high-res images, variations, and prices from dynamic websites in minutes.
                            </p>
                            <div className="flex items-center gap-3 pt-0.5 flex-wrap">
                              <a
                                href="https://chromewebstore.google.com/detail/web-scraper-free-web-sc/jnhgnonkfcipknblofcedlgihajfdhko"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-600 hover:text-orange-700 underline"
                              >
                                Get Web Scraper on Chrome Web Store <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                              <span className="text-slate-300 dark:text-slate-700">|</span>
                              <a
                                href="https://chromewebstore.google.com/detail/instant-data-scraper/ofaokhiedipichpaobibbnahnkdoiiah"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[11px] text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 underline"
                              >
                                Alternative: Instant Data Scraper
                              </a>
                            </div>
                          </div>
                        </div>

                        {/* Step 2 */}
                        <div className="flex items-start gap-3 p-3.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 shadow-2xs">
                          <div className="w-6 h-6 rounded-full bg-orange-100 text-orange-700 dark:bg-orange-900/60 dark:text-orange-300 font-bold text-xs flex items-center justify-center shrink-0">
                            2
                          </div>
                          <div className="space-y-1 flex-1">
                            <p className="text-xs font-bold text-slate-900 dark:text-white">
                              Open the Website &amp; Export Data as CSV
                            </p>
                            <p className="text-xs text-slate-500 leading-relaxed">
                              Open the website's catalog page (for example <code className="bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-xs text-orange-700 dark:text-orange-300">https://shwariphones.africa/all</code>). Open the extension, extract the product listings with prices and images, and click <strong>"Export data as CSV"</strong> (or <strong>"CSV"</strong>) to download.
                            </p>
                          </div>
                        </div>

                        {/* Step 3 */}
                        <div className="flex items-start gap-3 p-3.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 shadow-2xs">
                          <div className="w-6 h-6 rounded-full bg-orange-100 text-orange-700 dark:bg-orange-900/60 dark:text-orange-300 font-bold text-xs flex items-center justify-center shrink-0">
                            3
                          </div>
                          <div className="space-y-2.5 flex-1">
                            <div>
                              <p className="text-xs font-bold text-slate-900 dark:text-white">
                                Upload the Downloaded CSV File Here
                              </p>
                              <p className="text-xs text-slate-500 leading-relaxed mt-0.5">
                                MyPlug automatically maps device models, high-res photos, prices, categories, and condition (Brand New / Refurbished) seamlessly:
                              </p>
                            </div>
                            <input
                              type="file"
                              accept=".csv"
                              onChange={handleFileUpload}
                              className="block w-full text-xs file:mr-3 file:py-2 file:px-3.5 file:rounded-md file:border-0 file:bg-orange-600 file:text-white hover:file:bg-orange-700 cursor-pointer"
                            />
                            {loading && (
                              <div className="flex items-center gap-2 text-xs text-orange-600 font-medium">
                                <Loader2 className="w-4 h-4 animate-spin" /> Processing products...
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {productSource === 'woocommerce' && (
                  <div className="space-y-4">
                    <div>
                      <Label className="text-xs font-semibold">Store URL</Label>
                      <Input
                        placeholder="https://example.com"
                        value={wooStoreUrl}
                        onChange={(e) => setWooStoreUrl(e.target.value)}
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label className="text-xs font-semibold">Consumer Key</Label>
                      <Input
                        placeholder="ck_..."
                        value={wooConsumerKey}
                        onChange={(e) => setWooConsumerKey(e.target.value)}
                        className="mt-1"
                        autoComplete="off"
                      />
                    </div>
                    <div>
                      <Label className="text-xs font-semibold">Consumer Secret</Label>
                      <Input
                        type="password"
                        placeholder="cs_..."
                        value={wooConsumerSecret}
                        onChange={(e) => setWooConsumerSecret(e.target.value)}
                        className="mt-1"
                        autoComplete="off"
                      />
                    </div>
                    <Button onClick={handleWooCommerceImport} disabled={loading} className="bg-orange-600 hover:bg-orange-700 text-white">
                      {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Globe className="w-4 h-4 mr-2" />}
                      Fetch Products
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <Card className="border-dashed">
          <CardContent className="pt-6 text-center text-sm text-muted-foreground space-y-1">
            <p className="font-medium">Plan: <span className="text-primary">{planName}</span></p>
            <p>{currentCount} / {planLimit === Infinity ? '∞' : planLimit} products used · {remainingSlots === Infinity ? 'Unlimited' : remainingSlots} slots available</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ---------- Render: Step 2 Preview & Select ----------
  if (step === 'preview') {
    const totalFiltered = filteredProducts.length;
    const pages = Math.max(1, Math.ceil(totalFiltered / PAGE_SIZE));
    const currentPage = Math.min(page, pages);
    const start = (currentPage - 1) * PAGE_SIZE;
    const visible = filteredProducts.slice(start, start + PAGE_SIZE);
    const visibleIds = visible.map(p => p.id);
    const filteredIds = filteredProducts.map(p => p.id);

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" onClick={() => setStep('import')}>
              <ArrowLeft className="w-4 h-4 mr-1" /> Back
            </Button>
            <h2 className="text-xl font-bold text-foreground">Select & Filter Products</h2>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Button variant="outline" size="sm" onClick={() => selectAllVisible(filteredIds)}>
              <CheckSquare className="w-4 h-4 mr-1 text-primary" /> Select all ({filteredProducts.length})
            </Button>
            <Button variant="outline" size="sm" onClick={deselectAll} disabled={selectedCount === 0}>
              Deselect all
            </Button>
            <Button variant={bulkOpen ? "default" : "secondary"} size="sm" onClick={() => setBulkOpen(o => !o)} disabled={selectedCount === 0}>
              <Wand2 className="w-4 h-4 mr-1" /> Bulk edit ({selectedCount})
            </Button>
          </div>
        </div>

        {/* Plan Limit Progress Bar */}
        <Card className={`${selectedCount >= remainingSlots && planLimit !== Infinity ? 'border-destructive' : 'border-primary'}`}>
          <CardContent className="py-3">
            <div className="flex items-center justify-between gap-3">
              <span className="font-semibold text-sm">
                Selected: {selectedCount} / {planLimit === Infinity ? '∞' : remainingSlots}
              </span>
              <Progress value={planLimit === Infinity ? 0 : (selectedCount / Math.max(1, remainingSlots)) * 100} className="w-40" />
            </div>
            {!canSelectMore && planLimit !== Infinity && (
              <p className="text-destructive text-sm mt-1 flex items-center gap-1">
                <AlertCircle className="w-4 h-4" /> Plan limit reached.
              </p>
            )}
          </CardContent>
        </Card>

        {/* Filter & Search Toolbar */}
        <Card className="border-slate-200">
          <CardContent className="py-3 px-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 items-center">
              {/* Search Bar */}
              <div className="relative md:col-span-2">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <Input
                  placeholder="Search name, SKU, brand..."
                  value={searchQuery}
                  onChange={e => { setSearchQuery(e.target.value); setPage(1); }}
                  className="pl-9 h-9 text-xs"
                />
              </div>

              {/* Category Filter */}
              <div>
                <Select value={categoryFilter} onValueChange={v => { setCategoryFilter(v); setSubcategoryFilter('all'); setPage(1); }}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue placeholder="Category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Categories ({importedProducts.length})</SelectItem>
                    {importedCategoryOptions.map(cat => (
                      <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Subcategory Filter */}
              <div>
                <Select value={subcategoryFilter} onValueChange={v => { setSubcategoryFilter(v); setPage(1); }} disabled={importedSubcategoryOptions.length === 0}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue placeholder="Subcategory" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Subcategories</SelectItem>
                    {importedSubcategoryOptions.map(sub => (
                      <SelectItem key={sub} value={sub}>{sub}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Status / Readiness Filter */}
              <div>
                <Select value={statusFilter} onValueChange={v => { setStatusFilter(v); setPage(1); }}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Statuses</SelectItem>
                    <SelectItem value="ready">Ready to Submit</SelectItem>
                    <SelectItem value="issues">Needs Fixes</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {bulkOpen && (
          <Card className="border-primary/40">
            <CardHeader className="pb-2"><CardTitle className="text-sm">Bulk update {selectedCount} selected</CardTitle></CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <Label className="text-xs">Category</Label>
                <Select value={bulkPatch.category} onValueChange={v => setBulkPatch({ ...bulkPatch, category: v, subcategory: '' })}>
                  <SelectTrigger className="text-xs"><SelectValue placeholder="No change" /></SelectTrigger>
                  <SelectContent>
                    {mainCategories.map(c => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Subcategory</Label>
                <Select value={bulkPatch.subcategory} onValueChange={v => setBulkPatch({ ...bulkPatch, subcategory: v })}>
                  <SelectTrigger className="text-xs"><SelectValue placeholder="No change" /></SelectTrigger>
                  <SelectContent>
                    {subcategoriesOf(bulkPatch.category).map(c => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Brand</Label>
                <Input value={bulkPatch.brand} onChange={e => setBulkPatch({ ...bulkPatch, brand: e.target.value })} placeholder="e.g. Maya" className="text-xs" />
              </div>
              {(bulkPatch.category ? isElectronicsCategory(bulkPatch.category) : importedProducts.some(p => p.selected) && importedProducts.filter(p => p.selected).every(p => isElectronicsCategory(p.category))) && <div>
                <Label className="text-xs">Condition</Label>
                <Select value={bulkPatch.condition} onValueChange={v => setBulkPatch({ ...bulkPatch, condition: v })}>
                  <SelectTrigger className="text-xs"><SelectValue placeholder="No change" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="brand_new">Brand New</SelectItem>
                    <SelectItem value="refurbished">Refurbished</SelectItem>
                  </SelectContent>
                </Select>
              </div>}
              <div>
                <Label className="text-xs">Stock</Label>
                <Input type="number" value={bulkPatch.stock} onChange={e => setBulkPatch({ ...bulkPatch, stock: e.target.value })} placeholder="No change" className="text-xs" />
              </div>
              <div>
                <Label className="text-xs">Warranty period</Label>
                <Input type="number" value={bulkPatch.warranty_period} onChange={e => setBulkPatch({ ...bulkPatch, warranty_period: e.target.value })} placeholder="No change" className="text-xs" />
              </div>
              <div>
                <Label className="text-xs">Warranty unit</Label>
                <Select value={bulkPatch.warranty_unit} onValueChange={v => setBulkPatch({ ...bulkPatch, warranty_unit: v })}>
                  <SelectTrigger className="text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="days">Days</SelectItem>
                    <SelectItem value="months">Months</SelectItem>
                    <SelectItem value="years">Years</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Price multiplier (e.g. 1.2 = +20%)</Label>
                <Input type="number" step="0.01" value={bulkPatch.price_multiplier} onChange={e => setBulkPatch({ ...bulkPatch, price_multiplier: e.target.value })} placeholder="No change" className="text-xs" />
              </div>
              <div className="flex items-end sm:col-span-2 lg:col-span-4">
                <Button onClick={applyBulkEdit} className="w-full">Apply to {selectedCount} Selected</Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Master Selection Toolbar */}
        <div className="flex items-center justify-between flex-wrap gap-3 p-3.5 bg-card rounded-xl border shadow-xs">
          <div className="flex items-center gap-3">
            <Checkbox
              id="master-select-all"
              checked={filteredProducts.length > 0 && filteredProducts.every(p => p.selected)}
              onCheckedChange={(checked) => {
                if (checked) {
                  selectAllVisible(filteredIds);
                } else {
                  // Deselect all filtered products
                  setImportedProducts(prev => prev.map(p => filteredIds.includes(p.id) ? { ...p, selected: false } : p));
                  filteredIds.forEach(id => ProductImportService.toggleSelection(id, false));
                }
              }}
              className="w-5 h-5 data-[state=checked]:bg-primary"
            />
            <label htmlFor="master-select-all" className="text-sm font-bold text-foreground cursor-pointer select-none flex items-center gap-2">
              Select All Products ({totalFiltered})
              <Badge variant="secondary" className="text-xs font-normal">
                {selectedCount} of {importedProducts.length} selected
              </Badge>
            </label>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs font-medium"
              onClick={() => selectAllVisible(filteredIds)}
            >
              <CheckSquare className="w-3.5 h-3.5 mr-1.5 text-primary" />
              Select All ({totalFiltered})
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs font-medium"
              onClick={() => selectAllVisible(visibleIds)}
            >
              Select Page ({visible.length})
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 text-xs text-muted-foreground hover:text-foreground"
              onClick={deselectAll}
              disabled={selectedCount === 0}
            >
              <Square className="w-3.5 h-3.5 mr-1.5" />
              Deselect All
            </Button>
            {selectedCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="h-8 text-xs text-destructive hover:bg-destructive/10"
                onClick={async () => {
                  if (!confirm(`Delete ${selectedCount} selected imported product(s)?`)) return;
                  const toDelete = importedProducts.filter(p => p.selected);
                  for (const p of toDelete) {
                    await ProductImportService.deleteRow(p.id);
                  }
                  setImportedProducts(prev => prev.filter(p => !p.selected));
                  toast({ title: "Deleted", description: `Removed ${toDelete.length} product(s).` });
                }}
              >
                <Trash2 className="w-3.5 h-3.5 mr-1" />
                Delete Selected ({selectedCount})
              </Button>
            )}
          </div>
        </div>

        {/* Product Cards Grid */}
        <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {visible.length === 0 ? (
            <div className="col-span-full text-center py-12 bg-slate-50 rounded-lg border border-dashed text-slate-500">
              No products match the active filters.
            </div>
          ) : (
            visible.map(product => {
              const errors = ProductImportService.validate(product);
              const incomplete = errors.length > 0;
              const attrs = product.attributes || {};
              const displayAttrs = Object.entries(attrs).filter(([key, value]) => value && (isElectronicsCategory(product.category) || !['condition', 'product condition'].includes(key.toLowerCase().trim()))).slice(0, 3);

              return (
                <Card key={product.id}
                  className={`cursor-pointer transition-all ${product.selected ? 'ring-2 ring-primary bg-primary/5' : 'hover:shadow-md'} ${incomplete && product.selected ? 'border-destructive' : ''}`}
                  onClick={() => toggleProduct(product.id, product.selected)}>
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3">
                      <Checkbox checked={product.selected} className="mt-1" onCheckedChange={() => toggleProduct(product.id, product.selected)} onClick={e => e.stopPropagation()} />
                      <div className="flex-1 min-w-0">
                        {(product.main_image || product.image_url) ? (
                          <img src={product.main_image || product.image_url} alt={product.name}
                            className="w-full h-28 object-cover rounded mb-2 bg-slate-100" />
                        ) : (
                          <div className="w-full h-28 bg-muted rounded flex items-center justify-center mb-2">
                            <ImageIcon className="w-8 h-8 text-muted-foreground" />
                          </div>
                        )}
                        <h3 className="font-medium text-sm truncate">{product.name}</h3>
                        <p className="text-sm font-bold text-slate-900 mt-0.5">KES {Number(product.price || 0).toLocaleString()}</p>
                        
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {product.category && <Badge variant="outline" className="text-[10px]">{product.category}</Badge>}
                          {product.subcategory && <Badge variant="secondary" className="text-[10px]">{product.subcategory}</Badge>}
                          {product.brand && <Badge variant="secondary" className="text-[10px]">{product.brand}</Badge>}
                          {isElectronicsCategory(product.category) && product.condition && (
                            <Badge
                              variant="outline"
                              className={`text-[10px] font-semibold ${
                                product.condition === 'refurbished'
                                  ? 'bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-700/60'
                                  : 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-700/60'
                              }`}
                            >
                              {product.condition === 'refurbished' ? 'Refurbished' : 'Brand New'}
                            </Badge>
                          )}
                        </div>

                        {/* Attribute Badges (Size, Color, Style) */}
                        {displayAttrs.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1.5">
                            {displayAttrs.map(([k, v]) => (
                              <span key={k} className="text-[10px] bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">
                                {k}: {String(v)}
                              </span>
                            ))}
                          </div>
                        )}

                        {incomplete && product.selected && (
                          <div className="mt-2">
                            <Badge variant="destructive" className="text-xs">{errors.length} issue{errors.length > 1 ? 's' : ''}</Badge>
                          </div>
                        )}
                      </div>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={(e) => { e.stopPropagation(); removeProduct(product.id); }}>
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>

        {pages > 1 && (
          <div className="flex justify-center items-center gap-2 pt-2">
            <Button variant="outline" size="sm" disabled={currentPage === 1} onClick={() => setPage(p => Math.max(1, p - 1))}>Prev</Button>
            <span className="text-sm text-muted-foreground">Page {currentPage} / {pages} · {totalFiltered} filtered items</span>
            <Button variant="outline" size="sm" disabled={currentPage === pages} onClick={() => setPage(p => Math.min(pages, p + 1))}>Next</Button>
          </div>
        )}

        <div className="flex justify-between items-center flex-wrap gap-2 pt-4 border-t">
          <Button variant="outline" onClick={() => { ProductImportService.deleteSession(vendorId, sessionId); onCancel(); }}>
            Discard Import
          </Button>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => setStep('edit')} disabled={selectedCount === 0}>
              Refine Details ({selectedCount}) <ArrowRight className="w-4 h-4 ml-1" />
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={selectedCount === 0 || submitting}
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold"
            >
              {submitting ? (
                <><Loader2 className="w-4 h-4 animate-spin mr-2" /> Submitting...</>
              ) : (
                <>Submit {selectedCount} Selected for Approval</>
              )}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // ---------- Render: Step 3 Edit ----------
  const selectedProducts = importedProducts.filter(p => p.selected);
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => setStep('preview')}>
            <ArrowLeft className="w-4 h-4 mr-1" /> Back
          </Button>
          <h2 className="text-xl font-bold text-foreground">Refine Products ({selectedProducts.length})</h2>
        </div>
      </div>

      <div className="space-y-4">
        {selectedProducts.map(product => (
          <EditProductCard
            key={product.id}
            product={product}
            mainCategories={mainCategories}
            subcategoriesOf={subcategoriesOf}
            subSubsOf={subSubsOf}
            onChange={(patch) => updateProduct(product.id, patch)}
            onPersist={(patch) => persistProduct(product.id, patch)}
            onRemove={() => removeProduct(product.id)}
          />
        ))}
      </div>

      <div className="flex justify-end gap-2 pt-4 sticky bottom-0 bg-background py-4 border-t">
        <Button variant="outline" onClick={() => setStep('preview')}>Back to selection</Button>
        <Button onClick={handleSubmit} disabled={submitting}>
          {submitting
            ? <><Loader2 className="w-4 h-4 animate-spin mr-2" /> Submitting...</>
            : <>Submit {selectedProducts.length} for approval</>}
        </Button>
      </div>
    </div>
  );
};

// ---------- Edit Card ----------
interface EditProductCardProps {
  product: ImportedProduct;
  mainCategories: Category[];
  subcategoriesOf: (parent: string) => Category[];
  subSubsOf: (parent: string, sub: string) => Category[];
  onChange: (patch: Partial<ImportedProduct>) => void;
  onPersist: (patch: Partial<ImportedProduct>) => void;
  onRemove: () => void;
}

const EditProductCard = ({
  product, mainCategories, subcategoriesOf, subSubsOf, onChange, onPersist, onRemove,
}: EditProductCardProps) => {
  const { toast } = useToast();
  const [uploadingMain, setUploadingMain] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [newGalleryUrl, setNewGalleryUrl] = useState('');
  const [tagsInput, setTagsInput] = useState((product.tags || []).join(', '));
  const [featuresInput, setFeaturesInput] = useState((product.features || []).join(', '));

  const errors = ProductImportService.validate(product);
  const complete = errors.length === 0;

  const patch = (p: Partial<ImportedProduct>) => { onChange(p); };
  const blur = (p: Partial<ImportedProduct>) => { onPersist(p); };

  const uploadMain = async (file: File) => {
    const v = ImageUploadValidate(file);
    if (!v.ok) return toast({ title: "Invalid image", description: v.error, variant: "destructive" });
    setUploadingMain(true);
    try {
      const url = await ProductImportService.uploadImage(file);
      onChange({ main_image: url, image_url: url });
      onPersist({ main_image: url, image_url: url });
    } catch (e: any) {
      toast({ title: "Upload failed", description: e.message, variant: "destructive" });
    } finally { setUploadingMain(false); }
  };

  const uploadGallery = async (files: FileList) => {
    setUploadingGallery(true);
    try {
      const urls: string[] = [];
      for (const f of Array.from(files)) {
        const v = ImageUploadValidate(f);
        if (!v.ok) { toast({ title: "Skipped", description: v.error, variant: "destructive" }); continue; }
        urls.push(await ProductImportService.uploadImage(f));
      }
      const next = [...(product.images || []), ...urls];
      onChange({ images: next });
      onPersist({ images: next });
    } catch (e: any) {
      toast({ title: "Upload failed", description: e.message, variant: "destructive" });
    } finally { setUploadingGallery(false); }
  };

  const addGalleryUrl = () => {
    const url = newGalleryUrl.trim();
    if (!url) return;
    const next = [...(product.images || []), url];
    onChange({ images: next });
    onPersist({ images: next });
    setNewGalleryUrl('');
  };

  const removeGalleryAt = (idx: number) => {
    const next = (product.images || []).filter((_, i) => i !== idx);
    onChange({ images: next });
    onPersist({ images: next });
  };

  const subs = subcategoriesOf(product.category || '');
  const subSubs = subSubsOf(product.category || '', product.subcategory || '');

  return (
    <Card className={complete ? 'border-green-300' : 'border-destructive'}>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <CardTitle className="text-base truncate">{product.name || 'Unnamed'}</CardTitle>
          <div className="flex items-center gap-2">
            <Badge variant={complete ? "default" : "destructive"}>
              {complete ? <><Check className="w-3 h-3 mr-1" /> Ready</> : <><AlertCircle className="w-3 h-3 mr-1" /> {errors.length} issue{errors.length > 1 ? 's' : ''}</>}
            </Badge>
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onRemove}>
              <Trash2 className="w-4 h-4 text-destructive" />
            </Button>
          </div>
        </div>
        {!complete && (
          <ul className="text-xs text-destructive list-disc ml-5 mt-1">
            {errors.map((e, i) => <li key={i}>{e}</li>)}
          </ul>
        )}
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Core */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <Label className="text-xs">Name *</Label>
            <Input
              value={product.name || ''}
              onChange={(e) => patch({ name: e.target.value })}
              onBlur={(e) => blur({ name: e.target.value })}
              className={!product.name?.trim() ? 'border-destructive' : ''}
            />
            {!product.name?.trim() && (
              <p className="text-[11px] text-destructive mt-1 font-medium flex items-center gap-1">
                <AlertCircle className="w-3 h-3" /> Kindly fill in product name
              </p>
            )}
          </div>
          <div className="sm:col-span-2">
            <Label className="text-xs">Description *</Label>
            <Textarea
              rows={3}
              value={product.description || ''}
              onChange={(e) => patch({ description: e.target.value })}
              onBlur={(e) => blur({ description: e.target.value })}
              className={(!product.description || product.description.trim().length < 10) ? 'border-destructive' : ''}
            />
            {(!product.description || product.description.trim().length < 10) && (
              <p className="text-[11px] text-destructive mt-1 font-medium flex items-center gap-1">
                <AlertCircle className="w-3 h-3" /> Kindly fill in product description (at least 10 characters)
              </p>
            )}
          </div>
          <div>
            <Label className="text-xs">Price (KES) *</Label>
            <Input
              type="number"
              value={product.price || ''}
              onChange={(e) => patch({ price: parseFloat(e.target.value) || 0 })}
              onBlur={(e) => blur({ price: parseFloat(e.target.value) || 0 })}
              className={(!product.price || product.price <= 0) ? 'border-destructive' : ''}
            />
            {(!product.price || product.price <= 0) && (
              <p className="text-[11px] text-destructive mt-1 font-medium flex items-center gap-1">
                <AlertCircle className="w-3 h-3" /> Kindly enter a valid price
              </p>
            )}
          </div>
          <div>
            <Label className="text-xs">Discount price</Label>
            <Input type="number" value={product.discount_price ?? ''} onChange={(e) => patch({ discount_price: e.target.value ? parseFloat(e.target.value) : null })} onBlur={(e) => blur({ discount_price: e.target.value ? parseFloat(e.target.value) : null })} />
          </div>
          <div>
            <Label className="text-xs">Stock *</Label>
            <Input type="number" value={product.stock ?? 0} onChange={(e) => patch({ stock: parseInt(e.target.value) || 0 })} onBlur={(e) => blur({ stock: parseInt(e.target.value) || 0 })} />
          </div>
          <div>
            <Label className="text-xs">SKU</Label>
            <Input value={product.sku || ''} onChange={(e) => patch({ sku: e.target.value })} onBlur={(e) => blur({ sku: e.target.value })} />
          </div>
          <div>
            <Label className="text-xs">Brand</Label>
            <Input value={product.brand || ''} onChange={(e) => patch({ brand: e.target.value })} onBlur={(e) => blur({ brand: e.target.value })} />
          </div>
          {isElectronicsCategory(product.category) && <div>
            <Label className="text-xs">Condition</Label>
            <Select value={product.condition || 'brand_new'} onValueChange={v => { patch({ condition: v }); blur({ condition: v }); }}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="brand_new">Brand New</SelectItem>
                <SelectItem value="refurbished">Refurbished</SelectItem>
              </SelectContent>
            </Select>
          </div>}
        </div>

        {/* Categories */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <Label className="text-xs">Main category *</Label>
            <Select value={product.category || ''} onValueChange={v => { const change = { category: v, subcategory: '', sub_subcategory: '', condition: isElectronicsCategory(v) ? product.condition : null }; patch(change); blur(change); }}>
              <SelectTrigger className={!product.category ? 'border-destructive' : ''}><SelectValue placeholder="Select" /></SelectTrigger>
              <SelectContent>
                {mainCategories.map(c => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
            {!product.category && (
              <p className="text-[11px] text-destructive mt-1 font-medium flex items-center gap-1">
                <AlertCircle className="w-3 h-3" /> Kindly select a category
              </p>
            )}
          </div>
          <div>
            <Label className="text-xs">Subcategory</Label>
            <Select value={product.subcategory || ''} onValueChange={v => { patch({ subcategory: v, sub_subcategory: '' }); blur({ subcategory: v, sub_subcategory: '' }); }} disabled={!subs.length}>
              <SelectTrigger><SelectValue placeholder={subs.length ? "Select" : "—"} /></SelectTrigger>
              <SelectContent>
                {subs.map(c => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs">Sub-subcategory</Label>
            <Select value={product.sub_subcategory || ''} onValueChange={v => { patch({ sub_subcategory: v }); blur({ sub_subcategory: v }); }} disabled={!subSubs.length}>
              <SelectTrigger><SelectValue placeholder={subSubs.length ? "Select" : "—"} /></SelectTrigger>
              <SelectContent>
                {subSubs.map(c => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Images */}
        <div className="space-y-3">
          <Label className="text-xs">Main image *</Label>
          <div className="flex items-start gap-3 flex-wrap">
            {(product.main_image || product.image_url) ? (
              <img src={product.main_image || product.image_url} alt="" className="w-24 h-24 object-cover rounded border" />
            ) : (
              <div className="w-24 h-24 bg-muted rounded flex items-center justify-center border border-dashed border-destructive/50"><ImageIcon className="w-8 h-8 text-muted-foreground" /></div>
            )}
            <div className="flex flex-col gap-2 flex-1 min-w-0">
              <Input placeholder="Image URL" value={product.main_image || product.image_url || ''}
                onChange={e => patch({ main_image: e.target.value, image_url: e.target.value })}
                onBlur={e => blur({ main_image: e.target.value, image_url: e.target.value })}
                className={(!product.main_image && !product.image_url) ? 'border-destructive' : ''} />
              {!product.main_image && !product.image_url && (
                <p className="text-[11px] text-destructive font-medium flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" /> Kindly upload or provide a main image
                </p>
              )}
              <label className="text-xs">
                <input type="file" accept="image/*" className="hidden"
                  onChange={(e) => e.target.files?.[0] && uploadMain(e.target.files[0])} />
                <Button variant="outline" size="sm" type="button" disabled={uploadingMain} asChild>
                  <span className="cursor-pointer">{uploadingMain ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4 mr-1" />} Upload</span>
                </Button>
              </label>
            </div>
          </div>

          <Label className="text-xs">Gallery images</Label>
          <div
            className="border-2 border-dashed rounded p-3 space-y-3"
            onDragOver={e => { e.preventDefault(); }}
            onDrop={e => { e.preventDefault(); if (e.dataTransfer.files?.length) uploadGallery(e.dataTransfer.files); }}
          >
            <div className="flex flex-wrap gap-2">
              {(product.images || []).map((url, i) => (
                <div key={i} className="relative">
                  <img src={url} alt="" className="w-16 h-16 object-cover rounded border" />
                  <button type="button" onClick={() => removeGalleryAt(i)}
                    className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground rounded-full w-5 h-5 flex items-center justify-center text-xs">×</button>
                </div>
              ))}
              {(!product.images || product.images.length === 0) && (
                <span className="text-xs text-muted-foreground">Drop images here or add via URL/upload</span>
              )}
            </div>
            <div className="flex gap-2 flex-wrap">
              <Input placeholder="https://..." value={newGalleryUrl} onChange={e => setNewGalleryUrl(e.target.value)} className="flex-1 min-w-0" />
              <Button type="button" variant="outline" size="sm" onClick={addGalleryUrl}><Plus className="w-4 h-4 mr-1" /> Add URL</Button>
              <label>
                <input type="file" accept="image/*" multiple className="hidden"
                  onChange={(e) => e.target.files?.length && uploadGallery(e.target.files)} />
                <Button variant="outline" size="sm" type="button" disabled={uploadingGallery} asChild>
                  <span className="cursor-pointer">{uploadingGallery ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4 mr-1" />} Upload</span>
                </Button>
              </label>
            </div>
          </div>
        </div>

        {/* Product Attributes (Size, Color, Style, Material, Gender) */}
        <div className="space-y-2 pt-2 border-t">
          <Label className="text-xs font-semibold text-slate-800">Product Attributes & Variants</Label>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { key: 'Size', placeholder: 'e.g. 2T, 4T, 6, 8, S, M, L' },
              { key: 'Color', placeholder: 'e.g. Vibrant Multi' },
              { key: 'Style', placeholder: 'e.g. One Piece, Bikini' },
              { key: 'Material', placeholder: 'e.g. Nylon/Spandex' },
              { key: 'Gender', placeholder: 'e.g. Girls, Women' },
              { key: 'Age Group', placeholder: 'e.g. Kids, Toddler' },
            ].map(field => {
              const currentVal = (product.attributes as any)?.[field.key] || 
                                 (product.attributes as any)?.[field.key.toLowerCase()] || '';
              return (
                <div key={field.key}>
                  <Label className="text-[11px] text-slate-600">{field.key}</Label>
                  <Input 
                    value={currentVal}
                    placeholder={field.placeholder}
                    onChange={e => {
                      const next = { ...(product.attributes || {}), [field.key]: e.target.value, [field.key.toLowerCase()]: e.target.value };
                      patch({ attributes: next });
                    }}
                    onBlur={e => {
                      const next = { ...(product.attributes || {}), [field.key]: e.target.value, [field.key.toLowerCase()]: e.target.value };
                      blur({ attributes: next });
                    }} 
                    className="text-xs h-8"
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Shipping Package Dimensions & Weight */}
        <div>
          <Label className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            Package Dimensions &amp; Weight (for delivery)
          </Label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-1.5">
            <div>
              <Label className="text-[11px] text-slate-600 dark:text-slate-400">Weight (kg) *</Label>
              <Input
                type="number"
                step="0.01"
                placeholder="0.45"
                value={product.weight_kg ?? ''}
                onChange={e => patch({ weight_kg: e.target.value ? parseFloat(e.target.value) : null })}
                onBlur={e => blur({ weight_kg: e.target.value ? parseFloat(e.target.value) : null })}
                className={(!product.weight_kg || Number(product.weight_kg) <= 0) ? 'border-destructive' : ''}
              />
              {(!product.weight_kg || Number(product.weight_kg) <= 0) && (
                <p className="text-[10px] text-destructive mt-1 font-medium">Kindly fill weight</p>
              )}
            </div>
            <div>
              <Label className="text-[11px] text-slate-600 dark:text-slate-400">Length (cm) *</Label>
              <Input
                type="number"
                step="0.1"
                placeholder="19.0"
                value={product.length_cm ?? ''}
                onChange={e => patch({ length_cm: e.target.value ? parseFloat(e.target.value) : null })}
                onBlur={e => blur({ length_cm: e.target.value ? parseFloat(e.target.value) : null })}
                className={(!product.length_cm || Number(product.length_cm) <= 0) ? 'border-destructive' : ''}
              />
              {(!product.length_cm || Number(product.length_cm) <= 0) && (
                <p className="text-[10px] text-destructive mt-1 font-medium">Kindly fill length</p>
              )}
            </div>
            <div>
              <Label className="text-[11px] text-slate-600 dark:text-slate-400">Width (cm) *</Label>
              <Input
                type="number"
                step="0.1"
                placeholder="10.0"
                value={product.width_cm ?? ''}
                onChange={e => patch({ width_cm: e.target.value ? parseFloat(e.target.value) : null })}
                onBlur={e => blur({ width_cm: e.target.value ? parseFloat(e.target.value) : null })}
                className={(!product.width_cm || Number(product.width_cm) <= 0) ? 'border-destructive' : ''}
              />
              {(!product.width_cm || Number(product.width_cm) <= 0) && (
                <p className="text-[10px] text-destructive mt-1 font-medium">Kindly fill width</p>
              )}
            </div>
            <div>
              <Label className="text-[11px] text-slate-600 dark:text-slate-400">Height (cm) *</Label>
              <Input
                type="number"
                step="0.1"
                placeholder="3.5"
                value={product.height_cm ?? ''}
                onChange={e => patch({ height_cm: e.target.value ? parseFloat(e.target.value) : null })}
                onBlur={e => blur({ height_cm: e.target.value ? parseFloat(e.target.value) : null })}
                className={(!product.height_cm || Number(product.height_cm) <= 0) ? 'border-destructive' : ''}
              />
              {(!product.height_cm || Number(product.height_cm) <= 0) && (
                <p className="text-[10px] text-destructive mt-1 font-medium">Kindly fill height</p>
              )}
            </div>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Package measurements are required for calculating courier rider &amp; delivery fees.
          </p>
        </div>

        {/* Warranty + barcode */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div><Label className="text-xs">Warranty period</Label>
            <Input type="number" value={product.warranty_period ?? ''} onChange={e => patch({ warranty_period: e.target.value ? parseInt(e.target.value) : null })} onBlur={e => blur({ warranty_period: e.target.value ? parseInt(e.target.value) : null })} /></div>
          <div><Label className="text-xs">Warranty unit</Label>
            <Select value={product.warranty_unit || 'months'} onValueChange={v => { patch({ warranty_unit: v }); blur({ warranty_unit: v }); }}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="days">Days</SelectItem>
                <SelectItem value="months">Months</SelectItem>
                <SelectItem value="years">Years</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div><Label className="text-xs">Barcode</Label>
            <Input value={product.barcode || ''} onChange={e => patch({ barcode: e.target.value })} onBlur={e => blur({ barcode: e.target.value })} /></div>
        </div>

        {/* Tags / features */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <Label className="text-xs">Tags (comma separated)</Label>
            <Input value={tagsInput} onChange={e => setTagsInput(e.target.value)}
              onBlur={() => {
                const tags = tagsInput.split(',').map(s => s.trim()).filter(Boolean);
                patch({ tags }); blur({ tags });
              }} />
          </div>
          <div>
            <Label className="text-xs">Features (comma separated)</Label>
            <Input value={featuresInput} onChange={e => setFeaturesInput(e.target.value)}
              onBlur={() => {
                const features = featuresInput.split(',').map(s => s.trim()).filter(Boolean);
                patch({ features }); blur({ features });
              }} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

function ImageUploadValidate(file: File): { ok: boolean; error?: string } {
  const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  if (file.size > 10 * 1024 * 1024) return { ok: false, error: `File too large (${(file.size / 1024 / 1024).toFixed(1)}MB). Max 10MB.` };
  if (!allowed.includes(file.type)) return { ok: false, error: `Unsupported type ${file.type}` };
  return { ok: true };
}

export default VendorProductImport;
