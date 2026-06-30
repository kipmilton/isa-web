// @ts-nocheck
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Check, X, Eye, ImageIcon, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { ImageMigrationService } from "@/services/imageMigrationService";

const AdminProductApprovals = ({ adminRole }: { adminRole?: any }) => {
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [viewProduct, setViewProduct] = useState<any>(null);
  const [rejectDialog, setRejectDialog] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectProductId, setRejectProductId] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [migrationReports, setMigrationReports] = useState<Record<string, {
    status: 'idle' | 'success' | 'partial' | 'failed';
    completed: number;
    failed: number;
    errors: string[];
  }>>({});
  const { toast } = useToast();

  useEffect(() => { fetchPending(); }, []);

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
    const { error } = await supabase.from('products').update({ status: 'approved', is_active: true }).eq('id', id);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
      setProcessing(false);
      return;
    }

    const product = products.find(p => p.id === id);
    if (product?.vendor_id) {
      await supabase.from('notifications').insert({
        product_id: id,
        vendor_id: product.vendor_id,
        type: 'product_approved',
        message: `Your product "${product.name}" has been approved and is now live!`
      });
    }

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
      toast({ title: 'Product Approved', description: 'Images were migrated to storage successfully.' });
    } else if (report.status === 'partial') {
      toast({
        title: 'Product Approved',
        description: `Product approved. ${report.completed} image(s) migrated, ${report.failed} failed.`
      });
    } else {
      toast({
        title: 'Product Approved',
        description: 'Product was approved, but image migration failed. Please review the image URL or retry.',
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
    const { error } = await supabase.from('products')
      .update({ status: 'rejected', rejection_reason: rejectReason, is_active: false })
      .eq('id', rejectProductId);
    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); }
    else {
      const product = products.find(p => p.id === rejectProductId);
      if (product?.vendor_id) {
        await supabase.from('notifications').insert({
          product_id: rejectProductId, vendor_id: product.vendor_id,
          type: 'product_rejected', message: `Your product "${product.name}" was rejected. Reason: ${rejectReason}`
        });
      }
      toast({ title: "Product Rejected" });
      setRejectDialog(false);
      setRejectReason('');
      setRejectProductId(null);
      fetchPending();
    }
    setProcessing(false);
  };

  const bulkApprove = async () => {
    setProcessing(true);
    for (const id of selectedIds) { await approveProduct(id); }
    setSelectedIds(new Set());
    setProcessing(false);
  };

  const bulkReject = () => {
    if (selectedIds.size === 0) return;
    setRejectProductId(Array.from(selectedIds)[0]);
    setRejectDialog(true);
  };

  const toggleSelect = (id: string) => {
    const newSet = new Set(selectedIds);
    if (newSet.has(id)) newSet.delete(id); else newSet.add(id);
    setSelectedIds(newSet);
  };

  const toggleAll = () => {
    if (selectedIds.size === products.length) setSelectedIds(new Set());
    else setSelectedIds(new Set(products.map(p => p.id)));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h2 className="text-2xl font-bold">Product Approvals</h2>
          <p className="text-muted-foreground">{products.length} pending products</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={bulkApprove} disabled={selectedIds.size === 0 || processing}>
            <Check className="w-4 h-4 mr-1" /> Approve Selected ({selectedIds.size})
          </Button>
          <Button variant="destructive" size="sm" onClick={bulkReject} disabled={selectedIds.size === 0}>
            <X className="w-4 h-4 mr-1" /> Reject Selected
          </Button>
          {Object.values(migrationReports).some(report => report.failed > 0) && (
            <Button variant="ghost" size="sm" onClick={async () => {
              const failedIds = Object.entries(migrationReports)
                .filter(([, report]) => report.failed > 0)
                .map(([id]) => id);
              for (const id of failedIds) {
                await retryMigration(id);
              }
            }} disabled={processing}>
              Retry Failed Migrations
            </Button>
          )}
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-12"><Loader2 className="w-6 h-6 animate-spin" /></div>
          ) : products.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              {adminRole?.role === 'vendor_manager' ? (
                <div>
                  <div className="font-medium">No pending products returned</div>
                  <div className="text-sm text-gray-500 mt-2">
                    Your `vendor_manager` role can view the Product Approvals UI but the database returned no pending products. This is commonly caused by Supabase RLS blocking SELECTs for this role. Run the provided SQL migration to add SELECT permissions for `vendor_manager`.
                  </div>
                </div>
              ) : (
                <div>No pending products</div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {Object.keys(migrationReports).length > 0 && (
                <Card className="border border-gray-200 bg-gray-50 p-4">
                  <h3 className="text-lg font-semibold mb-3">Migration Report</h3>
                  <div className="grid gap-3">
                    {Object.entries(migrationReports).map(([productId, report]) => (
                      <div key={productId} className="rounded-lg border border-gray-200 bg-white p-3">
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <p className="font-medium">Product ID: {productId}</p>
                            <p className="text-sm text-gray-600">Status: {report.status === 'success' ? 'Success' : report.status === 'partial' ? 'Partial' : 'Failed'}</p>
                          </div>
                          <div className="text-right text-sm text-gray-700">
                            <p>{report.completed} migrated</p>
                            <p>{report.failed} failed</p>
                          </div>
                        </div>
                        {report.errors.length > 0 && (
                          <div className="mt-3 text-xs text-red-600 space-y-1">
                            {report.errors.slice(0, 3).map((error, index) => (
                              <div key={index}>• {error}</div>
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
                    <TableCell><Badge variant="outline">{p.category || 'N/A'}</Badge></TableCell>
                    <TableCell>
                      <div className="flex gap-1 items-center">
                        <Button variant="ghost" size="sm" onClick={() => setViewProduct(p)}><Eye className="w-4 h-4" /></Button>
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

      {/* View Product Dialog */}
      <Dialog open={!!viewProduct} onOpenChange={() => setViewProduct(null)}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{viewProduct?.name}</DialogTitle></DialogHeader>
          {viewProduct && (
            <div className="space-y-4">
              {viewProduct.main_image && <img src={viewProduct.main_image} alt="" className="w-full h-48 object-cover rounded" />}
              {viewProduct.images?.length > 0 && (
                <div className="flex gap-2 flex-wrap">
                  {viewProduct.images.map((img: string, i: number) => (
                    <img key={i} src={img} alt="" className="w-16 h-16 object-cover rounded border" />
                  ))}
                </div>
              )}
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div><span className="text-muted-foreground">Price:</span> KES {viewProduct.price?.toLocaleString()}</div>
                <div><span className="text-muted-foreground">Stock:</span> {viewProduct.stock_quantity}</div>
                <div><span className="text-muted-foreground">Category:</span> {viewProduct.category}</div>
                <div><span className="text-muted-foreground">Vendor:</span> {viewProduct.profiles?.first_name} {viewProduct.profiles?.last_name}</div>
              </div>
              <div><span className="text-muted-foreground text-sm">Description:</span><p className="text-sm mt-1">{viewProduct.description}</p></div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Reject Dialog */}
      <Dialog open={rejectDialog} onOpenChange={setRejectDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Reject Product</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <Textarea placeholder="Reason for rejection..." value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} rows={3} />
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setRejectDialog(false)} className="flex-1">Cancel</Button>
              <Button variant="destructive" onClick={rejectProduct} disabled={!rejectReason.trim() || processing} className="flex-1">Reject</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminProductApprovals;
