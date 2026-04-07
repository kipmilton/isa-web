// @ts-nocheck
import { useState, useRef } from "react";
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
import { Upload, FileSpreadsheet, Globe, Check, X, AlertCircle, ArrowLeft, ArrowRight, ImageIcon, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { ProductImportService, ImportedProduct } from "@/services/productImportService";
import { VendorPlanService } from "@/services/vendorPlanService";
import { CategoryService, Category } from "@/services/categoryService";
import { useAuth } from "@/hooks/useAuth";
import { useEffect } from "react";
import * as XLSX from "xlsx";

interface VendorProductImportProps {
  vendorId: string;
  onComplete: () => void;
  onCancel: () => void;
}

const VendorProductImport = ({ vendorId, onComplete, onCancel }: VendorProductImportProps) => {
  const [step, setStep] = useState<'import' | 'preview' | 'edit'>('import');
  const [importMethod, setImportMethod] = useState<'csv' | 'excel' | 'api'>('csv');
  const [apiUrl, setApiUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [sessionId] = useState(ProductImportService.generateSessionId());
  const [importedProducts, setImportedProducts] = useState<ImportedProduct[]>([]);
  const [planLimit, setPlanLimit] = useState(40);
  const [currentCount, setCurrentCount] = useState(0);
  const [planName, setPlanName] = useState('Freemium');
  const [categories, setCategories] = useState<Category[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  useEffect(() => {
    loadPlanInfo();
    loadCategories();
  }, []);

  const loadPlanInfo = async () => {
    const info = await VendorPlanService.getVendorPlanLimit(vendorId);
    setPlanLimit(info.limit);
    setCurrentCount(info.currentCount);
    setPlanName(info.plan?.name || 'Freemium');
  };

  const loadCategories = async () => {
    const cats = await CategoryService.getCategories();
    setCategories(cats);
  };

  const selectedCount = importedProducts.filter(p => p.selected).length;
  const remainingSlots = planLimit === Infinity ? Infinity : planLimit - currentCount;
  const canSelectMore = planLimit === Infinity || selectedCount < remainingSlots;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    try {
      if (importMethod === 'csv') {
        const text = await file.text();
        const products = await ProductImportService.importFromCSV(vendorId, text, sessionId);
        setImportedProducts(products);
      } else {
        // Excel
        const buffer = await file.arrayBuffer();
        const workbook = XLSX.read(buffer, { type: 'array' });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const jsonData = XLSX.utils.sheet_to_json(sheet);
        const products = await ProductImportService.importFromJSON(vendorId, jsonData, sessionId);
        setImportedProducts(products);
      }
      setStep('preview');
      toast({ title: "Import Successful", description: "Products imported successfully. Select products to add." });
    } catch (error: any) {
      toast({ title: "Import Failed", description: error.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleApiImport = async () => {
    if (!apiUrl.trim()) { toast({ title: "Error", description: "Please enter an API URL", variant: "destructive" }); return; }
    setLoading(true);
    try {
      const products = await ProductImportService.importFromAPI(vendorId, apiUrl, sessionId);
      setImportedProducts(products);
      setStep('preview');
      toast({ title: "Import Successful", description: `${products.length} products imported from API.` });
    } catch (error: any) {
      toast({ title: "Import Failed", description: error.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const toggleProduct = async (id: string, currentSelected: boolean) => {
    if (!currentSelected && !canSelectMore) {
      toast({ title: "Limit Reached", description: "You've reached your product limit. Upgrade your plan to add more.", variant: "destructive" });
      return;
    }
    await ProductImportService.toggleSelection(id, !currentSelected);
    setImportedProducts(prev => prev.map(p => p.id === id ? { ...p, selected: !p.selected } : p));
  };

  const selectAll = () => {
    const maxToSelect = planLimit === Infinity ? importedProducts.length : Math.min(importedProducts.length, remainingSlots);
    const updated = importedProducts.map((p, i) => ({ ...p, selected: i < maxToSelect }));
    setImportedProducts(updated);
    updated.forEach(p => ProductImportService.toggleSelection(p.id, p.selected));
  };

  const deselectAll = () => {
    setImportedProducts(prev => prev.map(p => ({ ...p, selected: false })));
    importedProducts.forEach(p => ProductImportService.toggleSelection(p.id, false));
  };

  const updateProduct = (id: string, field: string, value: any) => {
    setImportedProducts(prev => prev.map(p => p.id === id ? { ...p, [field]: value } : p));
  };

  const isProductComplete = (p: ImportedProduct) => {
    return p.name && p.price > 0 && p.stock > 0 && p.category && p.description;
  };

  const handleSubmit = async () => {
    const selected = importedProducts.filter(p => p.selected);
    const incomplete = selected.filter(p => !isProductComplete(p));
    if (incomplete.length > 0) {
      toast({ title: "Incomplete Products", description: `${incomplete.length} products have missing required fields. Please complete them.`, variant: "destructive" });
      return;
    }

    setSubmitting(true);
    try {
      // Update all selected products in DB first
      for (const p of selected) {
        await ProductImportService.updateImportedProduct(p.id, {
          name: p.name,
          description: p.description,
          price: p.price,
          stock: p.stock,
          category: p.category,
          subcategory: p.subcategory,
          sub_subcategory: p.sub_subcategory,
        });
      }
      await ProductImportService.submitSelectedProducts(vendorId, sessionId);
      toast({ title: "Products Submitted", description: `${selected.length} products submitted for approval.` });
      onComplete();
    } catch (error: any) {
      toast({ title: "Submission Failed", description: error.message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const mainCategories = CategoryService.getMainCategories(categories);

  // STEP 1: Import
  if (step === 'import') {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-foreground">Import Products</h2>
          <Button variant="outline" onClick={onCancel}>Cancel</Button>
        </div>

        <Tabs value={importMethod} onValueChange={(v: any) => setImportMethod(v)}>
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="csv"><Upload className="w-4 h-4 mr-2" /> CSV File</TabsTrigger>
            <TabsTrigger value="excel"><FileSpreadsheet className="w-4 h-4 mr-2" /> Excel File</TabsTrigger>
            <TabsTrigger value="api"><Globe className="w-4 h-4 mr-2" /> API Link</TabsTrigger>
          </TabsList>

          <TabsContent value="csv">
            <Card>
              <CardContent className="pt-6 space-y-4">
                <p className="text-sm text-muted-foreground">Upload a CSV file with columns: name, price, stock, category, description, image_url</p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv"
                  onChange={handleFileUpload}
                  className="block w-full text-sm file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:bg-primary file:text-primary-foreground hover:file:bg-primary/90"
                />
                {loading && <div className="flex items-center gap-2 text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" /> Processing...</div>}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="excel">
            <Card>
              <CardContent className="pt-6 space-y-4">
                <p className="text-sm text-muted-foreground">Upload an Excel (.xlsx) file with product data</p>
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleFileUpload}
                  className="block w-full text-sm file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:bg-primary file:text-primary-foreground hover:file:bg-primary/90"
                />
                {loading && <div className="flex items-center gap-2 text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" /> Processing...</div>}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="api">
            <Card>
              <CardContent className="pt-6 space-y-4">
                <p className="text-sm text-muted-foreground">
                  Enter a public REST API endpoint that returns product data as JSON. Regular shop pages like `/shop/` or marketplace category pages will not work here.
                </p>
                <div className="flex gap-2">
                  <Input
                    placeholder="https://api.example.com/products"
                    value={apiUrl}
                    onChange={(e) => setApiUrl(e.target.value)}
                    className="flex-1"
                  />
                  <Button onClick={handleApiImport} disabled={loading}>
                    {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Globe className="w-4 h-4 mr-2" />}
                    Fetch
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Supported response shapes: a JSON array, or an object containing `products`, `data`, or `items`.
                </p>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <Card className="border-dashed">
          <CardContent className="pt-6">
            <div className="text-center text-sm text-muted-foreground space-y-2">
              <p className="font-medium">Current Plan: <span className="text-primary">{planName}</span></p>
              <p>Products Used: {currentCount} / {planLimit === Infinity ? '∞' : planLimit}</p>
              <p>Available Slots: {remainingSlots === Infinity ? 'Unlimited' : remainingSlots}</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // STEP 2: Preview & Select
  if (step === 'preview') {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" onClick={() => setStep('import')}><ArrowLeft className="w-4 h-4 mr-1" /> Back</Button>
            <h2 className="text-xl font-bold text-foreground">Select Products</h2>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={selectAll}>Select All</Button>
            <Button variant="outline" size="sm" onClick={deselectAll}>Deselect All</Button>
          </div>
        </div>

        {/* Selection Counter */}
        <Card className={`${selectedCount >= remainingSlots && planLimit !== Infinity ? 'border-destructive' : 'border-primary'}`}>
          <CardContent className="py-3">
            <div className="flex items-center justify-between">
              <span className="font-semibold">
                Selected: {selectedCount} / {planLimit === Infinity ? '∞' : remainingSlots} products
              </span>
              <Progress value={planLimit === Infinity ? 0 : (selectedCount / remainingSlots) * 100} className="w-40" />
            </div>
            {!canSelectMore && planLimit !== Infinity && (
              <p className="text-destructive text-sm mt-1 flex items-center gap-1">
                <AlertCircle className="w-4 h-4" /> You've reached your product limit. Upgrade your plan to add more.
              </p>
            )}
          </CardContent>
        </Card>

        {/* Product Grid */}
        <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {importedProducts.map(product => (
            <Card key={product.id} className={`cursor-pointer transition-all ${product.selected ? 'ring-2 ring-primary bg-primary/5' : 'hover:shadow-md'}`}
              onClick={() => toggleProduct(product.id, product.selected)}>
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <Checkbox checked={product.selected} className="mt-1" />
                  <div className="flex-1 min-w-0">
                    {product.image_url ? (
                      <img src={product.image_url} alt={product.name} className="w-full h-24 object-cover rounded mb-2" />
                    ) : (
                      <div className="w-full h-24 bg-muted rounded flex items-center justify-center mb-2">
                        <ImageIcon className="w-8 h-8 text-muted-foreground" />
                      </div>
                    )}
                    <h3 className="font-medium text-sm truncate">{product.name}</h3>
                    <p className="text-sm text-muted-foreground">KES {product.price?.toLocaleString()}</p>
                    {product.category && <Badge variant="outline" className="mt-1 text-xs">{product.category}</Badge>}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="flex justify-end gap-2 pt-4">
          <Button variant="outline" onClick={() => { ProductImportService.deleteSession(vendorId, sessionId); onCancel(); }}>
            Discard All
          </Button>
          <Button onClick={() => setStep('edit')} disabled={selectedCount === 0}>
            Continue with {selectedCount} Products <ArrowRight className="w-4 h-4 ml-1" />
          </Button>
        </div>
      </div>
    );
  }

  // STEP 3: Edit
  const selectedProducts = importedProducts.filter(p => p.selected);
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => setStep('preview')}><ArrowLeft className="w-4 h-4 mr-1" /> Back</Button>
          <h2 className="text-xl font-bold text-foreground">Edit Products ({selectedProducts.length})</h2>
        </div>
      </div>

      <div className="space-y-4">
        {selectedProducts.map(product => {
          const complete = isProductComplete(product);
          return (
            <Card key={product.id} className={`${complete ? 'border-green-300' : 'border-destructive'}`}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">{product.name}</CardTitle>
                  <Badge variant={complete ? "default" : "destructive"}>
                    {complete ? <><Check className="w-3 h-3 mr-1" /> Complete</> : <><AlertCircle className="w-3 h-3 mr-1" /> Incomplete</>}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label>Name *</Label>
                    <Input value={product.name} onChange={(e) => updateProduct(product.id, 'name', e.target.value)} />
                  </div>
                  <div>
                    <Label>Price (KES) *</Label>
                    <Input type="number" value={product.price} onChange={(e) => updateProduct(product.id, 'price', parseFloat(e.target.value) || 0)} />
                  </div>
                  <div>
                    <Label>Stock *</Label>
                    <Input type="number" value={product.stock} onChange={(e) => updateProduct(product.id, 'stock', parseInt(e.target.value) || 0)} />
                  </div>
                  <div>
                    <Label>Category *</Label>
                    <Select value={product.category || ''} onValueChange={(v) => updateProduct(product.id, 'category', v)}>
                      <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                      <SelectContent>
                        {mainCategories.map(c => (
                          <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div>
                  <Label>Description *</Label>
                  <Textarea
                    value={product.description || ''}
                    onChange={(e) => updateProduct(product.id, 'description', e.target.value)}
                    placeholder="Enter product description..."
                    rows={2}
                  />
                </div>
                {product.image_url && (
                  <div>
                    <Label>Image Preview</Label>
                    <img src={product.image_url} alt={product.name} className="w-20 h-20 object-cover rounded border" />
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="flex justify-end gap-2 pt-4 sticky bottom-0 bg-background py-4 border-t">
        <Button variant="outline" onClick={() => setStep('preview')}>Back to Selection</Button>
        <Button onClick={handleSubmit} disabled={submitting}>
          {submitting ? <><Loader2 className="w-4 h-4 animate-spin mr-2" /> Submitting...</> : <>Submit {selectedProducts.length} Products for Approval</>}
        </Button>
      </div>
    </div>
  );
};

export default VendorProductImport;
