// @ts-nocheck
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Crown, DollarSign, TrendingUp, Users, Calendar, Edit, XCircle, Clock } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { VendorPlanService, Plan } from "@/services/vendorPlanService";
import { useAuth } from "@/hooks/useAuth";

const AdminSubscriptionManagement = () => {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showOnboardDialog, setShowOnboardDialog] = useState(false);
  const [showEditPlanDialog, setShowEditPlanDialog] = useState(false);
  const [editPlan, setEditPlan] = useState<Plan | null>(null);
  const [onboardForm, setOnboardForm] = useState({ email: '', amount: '', billingCycle: 'monthly', startDate: '', expiryDate: '' });
  const [editForm, setEditForm] = useState({ price_monthly: 0, price_annually: 0, product_limit: 0 });
  const [processing, setProcessing] = useState(false);
  const { toast } = useToast();
  const { user } = useAuth();

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    setLoading(true);
    const [allPlans, allSubs] = await Promise.all([VendorPlanService.getPlans(), VendorPlanService.getAllSubscriptions()]);
    setPlans(allPlans);
    setSubscriptions(allSubs);
    setLoading(false);
  };

  // Revenue calculations
  const totalRevenue = subscriptions.reduce((sum, s) => sum + (s.amount_paid || 0), 0);
  const revenueByPlan = plans.map(p => ({
    name: p.name,
    revenue: subscriptions.filter(s => s.plan_type === p.slug).reduce((sum, s) => sum + (s.amount_paid || 0), 0),
    count: subscriptions.filter(s => s.plan_type === p.slug).length,
  }));
  const monthlyRevenue = subscriptions.filter(s => s.billing_cycle === 'monthly').reduce((sum, s) => sum + (s.amount_paid || 0), 0);
  const annualRevenue = subscriptions.filter(s => s.billing_cycle === 'annually').reduce((sum, s) => sum + (s.amount_paid || 0), 0);
  const activeCount = subscriptions.filter(s => s.status === 'active').length;

  const handleOnboard = async () => {
    if (!onboardForm.email || !onboardForm.amount || !onboardForm.startDate || !onboardForm.expiryDate) {
      toast({ title: "Error", description: "All fields are required", variant: "destructive" }); return;
    }
    setProcessing(true);
    try {
      await VendorPlanService.adminOnboardEnterprise(
        onboardForm.email, parseFloat(onboardForm.amount), onboardForm.billingCycle,
        onboardForm.startDate, onboardForm.expiryDate, user?.id
      );
      toast({ title: "Success", description: "Enterprise vendor onboarded!" });
      setShowOnboardDialog(false);
      setOnboardForm({ email: '', amount: '', billingCycle: 'monthly', startDate: '', expiryDate: '' });
      loadData();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setProcessing(false);
    }
  };

  const handleEditPlan = async () => {
    if (!editPlan) return;
    setProcessing(true);
    try {
      await VendorPlanService.updatePlan(editPlan.id, editForm);
      toast({ title: "Plan Updated" });
      setShowEditPlanDialog(false);
      loadData();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setProcessing(false);
    }
  };

  const handleCancel = async (id: string) => {
    if (!confirm('Cancel this subscription?')) return;
    await VendorPlanService.cancelSubscription(id);
    toast({ title: "Subscription Cancelled" });
    loadData();
  };

  const handleExtend = async (id: string) => {
    const days = prompt('Extend by how many days?');
    if (!days) return;
    const sub = subscriptions.find(s => s.id === id);
    const newExpiry = new Date(sub?.expires_at || new Date());
    newExpiry.setDate(newExpiry.getDate() + parseInt(days));
    await VendorPlanService.extendSubscription(id, newExpiry.toISOString());
    toast({ title: "Subscription Extended" });
    loadData();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-2xl font-bold">Subscription Management</h2>
        <Button onClick={() => setShowOnboardDialog(true)}><Crown className="w-4 h-4 mr-2" /> Onboard Enterprise</Button>
      </div>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Revenue Overview</TabsTrigger>
          <TabsTrigger value="subscriptions">Active Subscriptions</TabsTrigger>
          <TabsTrigger value="plans">Plan Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          {/* Revenue Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card><CardContent className="pt-6">
              <div className="flex items-center gap-2"><DollarSign className="w-5 h-5 text-green-500" /><span className="text-sm text-muted-foreground">Total Revenue</span></div>
              <p className="text-2xl font-bold mt-1">KES {totalRevenue.toLocaleString()}</p>
            </CardContent></Card>
            <Card><CardContent className="pt-6">
              <div className="flex items-center gap-2"><Users className="w-5 h-5 text-blue-500" /><span className="text-sm text-muted-foreground">Active Subscribers</span></div>
              <p className="text-2xl font-bold mt-1">{activeCount}</p>
            </CardContent></Card>
            <Card><CardContent className="pt-6">
              <div className="flex items-center gap-2"><Calendar className="w-5 h-5 text-purple-500" /><span className="text-sm text-muted-foreground">Monthly Revenue</span></div>
              <p className="text-2xl font-bold mt-1">KES {monthlyRevenue.toLocaleString()}</p>
            </CardContent></Card>
            <Card><CardContent className="pt-6">
              <div className="flex items-center gap-2"><TrendingUp className="w-5 h-5 text-amber-500" /><span className="text-sm text-muted-foreground">Annual Revenue</span></div>
              <p className="text-2xl font-bold mt-1">KES {annualRevenue.toLocaleString()}</p>
            </CardContent></Card>
          </div>

          {/* Revenue by Plan */}
          <Card>
            <CardHeader><CardTitle className="text-lg">Revenue by Plan</CardTitle></CardHeader>
            <CardContent>
              <div className="space-y-3">
                {revenueByPlan.map(rp => (
                  <div key={rp.name} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{rp.name}</span>
                      <Badge variant="outline">{rp.count} vendors</Badge>
                    </div>
                    <span className="font-bold">KES {rp.revenue.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="subscriptions">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Vendor</TableHead>
                    <TableHead>Plan</TableHead>
                    <TableHead>Cycle</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Expires</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {subscriptions.map(s => (
                    <TableRow key={s.id}>
                      <TableCell>
                        <div className="text-sm font-medium">{s.profiles?.first_name} {s.profiles?.last_name}</div>
                        <div className="text-xs text-muted-foreground">{s.profiles?.email}</div>
                      </TableCell>
                      <TableCell><Badge>{s.plan_type}</Badge></TableCell>
                      <TableCell className="capitalize">{s.billing_cycle || 'N/A'}</TableCell>
                      <TableCell>KES {(s.amount_paid || 0).toLocaleString()}</TableCell>
                      <TableCell>
                        <Badge variant={s.status === 'active' ? 'default' : 'destructive'}>{s.status}</Badge>
                      </TableCell>
                      <TableCell className="text-sm">{s.expires_at ? new Date(s.expires_at).toLocaleDateString() : 'N/A'}</TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="sm" onClick={() => handleExtend(s.id)}><Clock className="w-4 h-4" /></Button>
                          <Button variant="ghost" size="sm" className="text-destructive" onClick={() => handleCancel(s.id)}><XCircle className="w-4 h-4" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="plans">
          <div className="grid gap-4 grid-cols-1 md:grid-cols-2">
            {plans.map(plan => (
              <Card key={plan.id}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">{plan.name}</CardTitle>
                    <Button variant="ghost" size="sm" onClick={() => {
                      setEditPlan(plan);
                      setEditForm({ price_monthly: plan.price_monthly, price_annually: plan.price_annually, product_limit: plan.product_limit });
                      setShowEditPlanDialog(true);
                    }}><Edit className="w-4 h-4" /></Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <div className="flex justify-between"><span className="text-muted-foreground">Monthly:</span><span className="font-medium">KES {plan.price_monthly}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Annually:</span><span className="font-medium">KES {plan.price_annually}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Product Limit:</span><span className="font-medium">{plan.product_limit === -1 ? 'Unlimited' : plan.product_limit}</span></div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      {/* Onboard Enterprise Dialog */}
      <Dialog open={showOnboardDialog} onOpenChange={setShowOnboardDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Onboard Enterprise Vendor</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div><Label>Vendor Email</Label><Input value={onboardForm.email} onChange={(e) => setOnboardForm(p => ({ ...p, email: e.target.value }))} /></div>
            <div><Label>Amount Paid (KES)</Label><Input type="number" value={onboardForm.amount} onChange={(e) => setOnboardForm(p => ({ ...p, amount: e.target.value }))} /></div>
            <div><Label>Billing Cycle</Label>
              <Select value={onboardForm.billingCycle} onValueChange={(v) => setOnboardForm(p => ({ ...p, billingCycle: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="monthly">Monthly</SelectItem><SelectItem value="annually">Annually</SelectItem><SelectItem value="custom">Custom</SelectItem></SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Start Date</Label><Input type="date" value={onboardForm.startDate} onChange={(e) => setOnboardForm(p => ({ ...p, startDate: e.target.value }))} /></div>
              <div><Label>Expiry Date</Label><Input type="date" value={onboardForm.expiryDate} onChange={(e) => setOnboardForm(p => ({ ...p, expiryDate: e.target.value }))} /></div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setShowOnboardDialog(false)} className="flex-1">Cancel</Button>
              <Button onClick={handleOnboard} disabled={processing} className="flex-1">{processing ? 'Processing...' : 'Onboard Vendor'}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Plan Dialog */}
      <Dialog open={showEditPlanDialog} onOpenChange={setShowEditPlanDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit {editPlan?.name} Plan</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div><Label>Monthly Price (KES)</Label><Input type="number" value={editForm.price_monthly} onChange={(e) => setEditForm(p => ({ ...p, price_monthly: parseFloat(e.target.value) || 0 }))} /></div>
            <div><Label>Annual Price (KES)</Label><Input type="number" value={editForm.price_annually} onChange={(e) => setEditForm(p => ({ ...p, price_annually: parseFloat(e.target.value) || 0 }))} /></div>
            <div><Label>Product Limit (-1 = unlimited)</Label><Input type="number" value={editForm.product_limit} onChange={(e) => setEditForm(p => ({ ...p, product_limit: parseInt(e.target.value) || 0 }))} /></div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setShowEditPlanDialog(false)} className="flex-1">Cancel</Button>
              <Button onClick={handleEditPlan} disabled={processing} className="flex-1">Save</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminSubscriptionManagement;
