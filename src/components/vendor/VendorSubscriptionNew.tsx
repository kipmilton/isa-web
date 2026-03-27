// @ts-nocheck
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Check, Crown, Zap, Star, Rocket, Building, AlertTriangle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { VendorPlanService, Plan } from "@/services/vendorPlanService";

const VendorSubscriptionNew = () => {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [currentPlan, setCurrentPlan] = useState<Plan | null>(null);
  const [planLimit, setPlanLimit] = useState(40);
  const [currentCount, setCurrentCount] = useState(0);
  const [billingToggle, setBillingToggle] = useState<'monthly' | 'annually'>('monthly');
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);
  const [showContactDialog, setShowContactDialog] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'mpesa' | 'card'>('mpesa');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [processing, setProcessing] = useState(false);
  const [expiryDate, setExpiryDate] = useState<string | null>(null);
  const { toast } = useToast();
  const { user } = useAuth();

  useEffect(() => {
    if (user?.id) loadData();
  }, [user?.id]);

  const loadData = async () => {
    const allPlans = await VendorPlanService.getPlans();
    setPlans(allPlans);
    const info = await VendorPlanService.getVendorPlanLimit(user.id);
    setCurrentPlan(info.plan);
    setPlanLimit(info.limit);
    setCurrentCount(info.currentCount);
    const sub = await VendorPlanService.getVendorSubscription(user.id);
    if (sub?.expires_at) setExpiryDate(sub.expires_at);
  };

  const usagePercent = planLimit === Infinity ? 0 : Math.round((currentCount / planLimit) * 100);

  const handleSelectPlan = (plan: Plan) => {
    if (plan.slug === 'enterprise') {
      setShowContactDialog(true);
      return;
    }
    if (plan.slug === 'freemium') return;
    setSelectedPlan(plan);
    setShowPaymentDialog(true);
  };

  const handlePayment = async () => {
    if (!selectedPlan || !user?.id) return;
    if (paymentMethod === 'mpesa' && !phoneNumber) {
      toast({ title: "Error", description: "Please enter your phone number", variant: "destructive" });
      return;
    }
    setProcessing(true);
    try {
      const price = billingToggle === 'monthly' ? selectedPlan.price_monthly : selectedPlan.price_annually;
      await VendorPlanService.subscribe(user.id, selectedPlan.id, billingToggle, price);
      toast({ title: "Subscription Active!", description: `You're now on the ${selectedPlan.name} plan.` });
      setShowPaymentDialog(false);
      loadData();
    } catch (error: any) {
      toast({ title: "Payment Failed", description: error.message, variant: "destructive" });
    } finally {
      setProcessing(false);
    }
  };

  const handleContactSubmit = async () => {
    if (!user?.id) return;
    try {
      const { supabase } = await import("@/integrations/supabase/client");
      const { error } = await supabase.from('enterprise_contact_requests').insert({
        vendor_id: user.id,
        name: user.email?.split('@')[0] || '',
        email: user.email || '',
        message: contactMessage,
      });
      if (error) throw error;
      toast({ title: "Request Sent", description: "Our team will contact you about Enterprise pricing." });
      setShowContactDialog(false);
      setContactMessage('');
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const getPlanIcon = (slug: string) => {
    switch (slug) {
      case 'freemium': return <Zap className="w-6 h-6 text-blue-500" />;
      case 'starter': return <Star className="w-6 h-6 text-green-500" />;
      case 'pro': return <Rocket className="w-6 h-6 text-purple-500" />;
      case 'enterprise': return <Building className="w-6 h-6 text-amber-500" />;
      default: return <Crown className="w-6 h-6" />;
    }
  };

  const getAnnualSavings = (plan: Plan) => {
    if (plan.price_monthly === 0) return 0;
    return (plan.price_monthly * 12) - plan.price_annually;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Subscription & Plans</h1>
        <p className="text-muted-foreground">Manage your subscription and product limits</p>
      </div>

      {/* Current Plan Status */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Current Plan</p>
              <div className="flex items-center gap-2 mt-1">
                {currentPlan && getPlanIcon(currentPlan.slug)}
                <span className="text-lg font-bold">{currentPlan?.name || 'Freemium'}</span>
              </div>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Products Used</p>
              <p className="text-lg font-bold">{currentCount} / {planLimit === Infinity ? '∞' : planLimit}</p>
              <Progress value={usagePercent} className="mt-1" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Billing Cycle</p>
              <p className="text-lg font-bold capitalize">{billingToggle}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Expires</p>
              <p className="text-lg font-bold">{expiryDate ? new Date(expiryDate).toLocaleDateString() : 'Never'}</p>
            </div>
          </div>
          {usagePercent >= 80 && planLimit !== Infinity && (
            <div className="mt-4 bg-amber-50 border border-amber-200 rounded-lg p-3 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-500" />
              <span className="text-sm text-amber-800">You're using {usagePercent}% of your product limit. Consider upgrading your plan.</span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Billing Toggle */}
      <div className="flex items-center justify-center gap-3">
        <span className={`text-sm font-medium ${billingToggle === 'monthly' ? 'text-foreground' : 'text-muted-foreground'}`}>Monthly</span>
        <Switch checked={billingToggle === 'annually'} onCheckedChange={(v) => setBillingToggle(v ? 'annually' : 'monthly')} />
        <span className={`text-sm font-medium ${billingToggle === 'annually' ? 'text-foreground' : 'text-muted-foreground'}`}>
          Annually
          <Badge className="ml-2 bg-green-100 text-green-700">Save more</Badge>
        </span>
      </div>

      {/* Plans Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {plans.map(plan => {
          const isCurrent = currentPlan?.id === plan.id;
          const isPro = plan.slug === 'pro';
          const isEnterprise = plan.slug === 'enterprise';
          const price = billingToggle === 'monthly' ? plan.price_monthly : plan.price_annually;
          const savings = getAnnualSavings(plan);

          return (
            <Card key={plan.id} className={`relative ${isPro ? 'ring-2 ring-purple-500 shadow-lg' : ''} ${isCurrent ? 'ring-2 ring-primary' : ''} ${isEnterprise ? 'bg-gradient-to-br from-amber-50 to-orange-50' : ''}`}>
              {isPro && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <Badge className="bg-purple-600">Most Popular</Badge>
                </div>
              )}
              {isCurrent && (
                <div className="absolute -top-3 right-4">
                  <Badge className="bg-primary">Current</Badge>
                </div>
              )}
              <CardHeader className="text-center pb-2">
                <div className="mx-auto mb-2">{getPlanIcon(plan.slug)}</div>
                <CardTitle className="text-lg">{plan.name}</CardTitle>
                <div className="text-3xl font-bold mt-2">
                  {plan.slug === 'enterprise' ? 'Custom' : price === 0 ? 'Free' : `KES ${price.toLocaleString()}`}
                </div>
                {plan.slug !== 'enterprise' && plan.slug !== 'freemium' && (
                  <p className="text-xs text-muted-foreground">per {billingToggle === 'monthly' ? 'month' : 'year'}</p>
                )}
                {billingToggle === 'annually' && savings > 0 && (
                  <Badge variant="outline" className="mt-1 text-green-600 border-green-300">Save KES {savings.toLocaleString()}/year</Badge>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="text-center text-sm font-medium text-muted-foreground">
                  {plan.product_limit === -1 ? 'Unlimited products' : `Up to ${plan.product_limit} products`}
                </div>
                <ul className="space-y-2">
                  {plan.features.map((f, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm">
                      <Check className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <Button
                  className={`w-full ${isPro ? 'bg-purple-600 hover:bg-purple-700' : ''} ${isEnterprise ? 'bg-amber-600 hover:bg-amber-700' : ''}`}
                  variant={isCurrent ? "outline" : "default"}
                  disabled={isCurrent}
                  onClick={() => handleSelectPlan(plan)}
                >
                  {isCurrent ? 'Current Plan' : plan.slug === 'freemium' ? 'Get Started' : isEnterprise ? 'Contact Us' : 'Subscribe'}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Payment Dialog */}
      <Dialog open={showPaymentDialog} onOpenChange={setShowPaymentDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Subscribe to {selectedPlan?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="bg-muted p-4 rounded-lg">
              <p className="font-medium">{selectedPlan?.name} - {billingToggle === 'monthly' ? 'Monthly' : 'Annual'}</p>
              <p className="text-2xl font-bold">KES {(billingToggle === 'monthly' ? selectedPlan?.price_monthly : selectedPlan?.price_annually)?.toLocaleString()}</p>
            </div>
            <div>
              <Label>Payment Method</Label>
              <Select value={paymentMethod} onValueChange={(v: any) => setPaymentMethod(v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="mpesa">M-Pesa</SelectItem>
                  <SelectItem value="card">Card</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {paymentMethod === 'mpesa' && (
              <div>
                <Label>Phone Number</Label>
                <Input type="tel" placeholder="+254700000000" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} />
              </div>
            )}
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setShowPaymentDialog(false)} className="flex-1">Cancel</Button>
              <Button onClick={handlePayment} disabled={processing} className="flex-1">
                {processing ? 'Processing...' : 'Pay Now'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Enterprise Contact Dialog */}
      <Dialog open={showContactDialog} onOpenChange={setShowContactDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Contact Us for Enterprise</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Name</Label>
              <Input value={user?.email?.split('@')[0] || ''} disabled />
            </div>
            <div>
              <Label>Email</Label>
              <Input value={user?.email || ''} disabled />
            </div>
            <div>
              <Label>Message</Label>
              <Textarea
                placeholder="Tell us about your needs..."
                value={contactMessage}
                onChange={(e) => setContactMessage(e.target.value)}
                rows={4}
              />
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setShowContactDialog(false)} className="flex-1">Cancel</Button>
              <Button onClick={handleContactSubmit} className="flex-1" disabled={!contactMessage.trim()}>Send Request</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default VendorSubscriptionNew;
