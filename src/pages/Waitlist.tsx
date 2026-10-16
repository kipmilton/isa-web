// @ts-nocheck
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { getActiveAdminRoleForUser } from '@/lib/adminAccess';
import { WAITLIST_MODE, isCustomerPreviewUser } from '@/config/waitlistMode';
import { clearPreviousLocation } from '@/lib/navigationHistory';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Loader2, Sparkles, CheckCircle2 } from 'lucide-react';

const CATEGORIES = [
  'Electronics', 'Fashion', 'Beauty & Cosmetics', 'Home & Living',
  'Groceries', 'Books', 'Sports & Outdoors', 'Toys & Kids', 'Health', 'Automotive'
];

const COUNTIES = [
  "Baringo County","Bomet County","Bungoma County","Busia County","Elgeyo-Marakwet County",
  "Embu County","Garissa County","Homa Bay County","Isiolo County","Kajiado County",
  "Kakamega County","Kericho County","Kiambu County","Kilifi County","Kirinyaga County",
  "Kisii County","Kisumu County","Kitui County","Kwale County","Laikipia County",
  "Lamu County","Machakos County","Makueni County","Mandera County","Marsabit County",
  "Meru County","Migori County","Mombasa County","Murang'a County","Nairobi County",
  "Nakuru County","Nandi County","Narok County","Nyamira County","Nyandarua County",
  "Nyeri County","Samburu County","Siaya County","Taita-Taveta County","Tana River County",
  "Tharaka-Nithi County","Trans Nzoia County","Turkana County","Uasin Gishu County",
  "Vihiga County","Wajir County","West Pokot County",
];

const FULFILLMENT_OPTIONS = [
  'Same-day delivery',
  'Next-day delivery',
  'Standard (2-5 days)',
  'Pickup from a hub',
];

const VENDOR_VALUE_PROPS = [
  'More customer visibility',
  'More sales opportunities',
  'AI-powered product discovery',
  'Better product recommendations',
  'Access to new markets',
  'Customer insights and analytics',
  'Promotional opportunities',
  'Business networking opportunities',
];

const PRODUCT_COUNTS = ['1-10', '11-25', '26-50', '51-100', '100+'];
const PRELAUNCH_UPLOAD_OPTIONS = ['Yes', 'Maybe', 'No'];

const Waitlist = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [userType, setUserType] = useState<'customer' | 'vendor'>('customer');

  const [categories, setCategories] = useState<string[]>([]);
  const [expectedSolution, setExpectedSolution] = useState('');
  const [fulfillmentPreference, setFulfillmentPreference] = useState('');
  const [excitingFeature, setExcitingFeature] = useState('');
  const [additionalThoughts, setAdditionalThoughts] = useState('');
  const [vendorProducts, setVendorProducts] = useState('');
  const [vendorChallenge, setVendorChallenge] = useState('');
  const [vendorExpectation, setVendorExpectation] = useState('');
  const [vendorValueProps, setVendorValueProps] = useState<string[]>([]);
  const [vendorProductCount, setVendorProductCount] = useState('');
  const [vendorPrelaunchUpload, setVendorPrelaunchUpload] = useState('');
  const [vendorBrandName, setVendorBrandName] = useState('');
  const [vendorCounty, setVendorCounty] = useState('');
  const [vendorPhone, setVendorPhone] = useState('');

  const isVendor = userType === 'vendor';

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate('/');
      return;
    }

    if (isCustomerPreviewUser(user.email)) {
      clearPreviousLocation();
      navigate('/dashboard', { replace: true });
      return;
    }

    let mounted = true;
    const load = async () => {
      try {
        const [{ data: profile }, activeAdminRole] = await Promise.all([
          supabase
            .from('profiles')
            .select('user_type')
            .eq('id', user.id)
            .maybeSingle(),
          getActiveAdminRoleForUser(user.id),
        ]);

        const rawType = String(profile?.user_type || 'customer').toLowerCase();
        if (activeAdminRole || rawType === 'admin') {
          navigate('/admin', { replace: true });
          return;
        }
        if (rawType === 'vendor') {
          navigate('/vendor-onboarding', { replace: true });
          return;
        }
        if (rawType === 'delivery') {
          navigate('/delivery-pending', { replace: true });
          return;
        }
        setUserType('customer');

        const { data } = await supabase
          .from('customer_waitlist_surveys')
          .select('*')
          .eq('user_id', user.id)
          .maybeSingle();
        
        if (!mounted) return;
        
        if (data) {
          setCategories(data.categories || []);
          setExpectedSolution(data.expected_solution || '');
          setFulfillmentPreference(data.fulfillment_preference || '');
          setExcitingFeature(data.exciting_feature || '');
          setAdditionalThoughts(data.additional_thoughts || '');
          setVendorProducts(data.vendor_products || '');
          setVendorChallenge(data.vendor_challenge || '');
          setVendorExpectation(data.vendor_expectation || '');
          setVendorValueProps(data.vendor_value_props || []);
          setVendorProductCount(data.vendor_product_count || '');
          setVendorPrelaunchUpload(data.vendor_prelaunch_upload || '');
          setVendorBrandName(data.vendor_brand_name || '');
          setVendorCounty(data.vendor_county || '');
          setVendorPhone(data.vendor_phone || '');
          setCompleted(!!data.completed);
        }
      } catch (error) {
        console.error('Error loading waitlist data:', error);
      } finally {
        setLoading(false);
      }
    };
    
    load();
    return () => { mounted = false; };
  }, [user, authLoading, navigate]);

  const toggleCategory = (c: string) => {
    setCategories(prev => prev.includes(c) ? prev.filter(x => x !== c) : [...prev, c]);
  };

  const toggleVendorValueProp = (option: string) => {
    setVendorValueProps(prev => {
      if (prev.includes(option)) return prev.filter(x => x !== option);
      if (prev.length >= 3) return prev;
      return [...prev, option];
    });
  };

  const handleSubmit = async () => {
    if (!user?.id) return;
    
    if (isVendor) {
      if (
        !vendorBrandName.trim() ||
        !vendorCounty ||
        !vendorPhone.trim() ||
        !vendorProducts.trim() ||
        !vendorChallenge.trim() ||
        !vendorExpectation.trim() ||
        vendorValueProps.length === 0 ||
        !vendorProductCount ||
        !vendorPrelaunchUpload
      ) {
        toast({
          title: 'Please answer all vendor questions',
          variant: 'destructive'
        });
        return;
      }
    } else if (categories.length === 0 || !expectedSolution.trim() || !fulfillmentPreference) {
      toast({
        title: 'Please complete the required fields',
        variant: 'destructive'
      });
      return;
    }

    setSubmitting(true);
    const payload: any = {
      user_id: user.id,
      user_type: isVendor ? 'vendor' : 'customer',
      categories: isVendor ? [] : categories,
      expected_solution: isVendor ? (vendorExpectation.trim() || 'n/a') : expectedSolution.trim(),
      fulfillment_preference: isVendor ? 'n/a' : fulfillmentPreference,
      exciting_feature: isVendor ? null : (excitingFeature.trim() || null),
      additional_thoughts: isVendor ? null : (additionalThoughts.trim() || null),
      vendor_products: isVendor ? vendorProducts.trim() : null,
      vendor_challenge: isVendor ? vendorChallenge.trim() : null,
      vendor_expectation: isVendor ? vendorExpectation.trim() : null,
      vendor_value_props: isVendor ? vendorValueProps : null,
      vendor_product_count: isVendor ? vendorProductCount : null,
      vendor_prelaunch_upload: isVendor ? vendorPrelaunchUpload : null,
      vendor_brand_name: isVendor ? vendorBrandName.trim() : null,
      vendor_county: isVendor ? vendorCounty : null,
      vendor_phone: isVendor ? vendorPhone.trim() : null,
      source: 'web',
      completed: true,
    };

    // Also mirror brand/county/phone onto the vendor profile so other surfaces can use them.
    if (isVendor) {
      try {
        await supabase
          .from('profiles')
          .update({
            business_name: vendorBrandName.trim(),
            county: vendorCounty,
            phone_number: vendorPhone.trim(),
          } as any)
          .eq('id', user.id);
      } catch (e) {
        console.warn('Could not mirror vendor details to profile', e);
      }
    }

    
    const { error } = await supabase
      .from('customer_waitlist_surveys')
      .upsert(payload, { onConflict: 'user_id' });
    
    setSubmitting(false);
    
    if (error) {
      toast({ 
        title: 'Could not save your survey', 
        description: error.message, 
        variant: 'destructive' 
      });
      return;
    }
    
    setCompleted(true);
    toast({ title: 'Thank you! You\'re on the list 🎉' });
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    navigate('/');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-orange-50 via-background to-background px-4 py-8">
      <div className="max-w-xl mx-auto">
        {!WAITLIST_MODE && <Card className="p-4 mb-6 text-center space-y-3">
          <h2 className="font-semibold">MyPlug is now open</h2>
          <p className="text-sm">Your account and survey answers are saved. You can now explore MyPlug.</p>
          <Button onClick={() => navigate(isVendor ? '/vendor-dashboard' : '/dashboard')}>Continue to MyPlug</Button>
        </Card>}
        <div className="text-center mb-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-100 text-orange-700 text-xs font-semibold mb-3">
            <Sparkles className="w-3.5 h-3.5" /> Early Access
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {!WAITLIST_MODE ? "Founding member survey" : isVendor ? "Join the waitlist and be one of MyPlug's founding vendors" : "You're on the MyPlug waitlist"}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {!WAITLIST_MODE ? "Your founding member record is retained. This optional survey does not restrict access to MyPlug." : isVendor
              ? "Tell us about your business. Founding vendors get priority onboarding and launch-day visibility once we open the doors."
              : "We're opening access in waves. Help us tailor MyPlug to you and you'll be invited sooner."}
          </p>
        </div>

        {completed ? (
          <Card className="p-6 text-center space-y-5">
            <CheckCircle2 className="w-14 h-14 text-green-600 mx-auto" />
            <div>
              <h2 className="text-2xl font-semibold">You're In 🎉</h2>
              <p className="text-sm text-muted-foreground mt-2">
                Your preferences are saved. Thank you for helping shape MyPlug.
              </p>
            </div>
            <div className="rounded-lg border border-border bg-muted/40 p-4 space-y-3">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Follow us so you don't miss the launch
              </p>
              <div className="flex flex-col sm:flex-row gap-2 justify-center">
                <Button variant="outline" disabled className="opacity-90 cursor-default">
                  Follow @myplug.co.ke on TikTok
                </Button>
                <Button variant="outline" disabled className="opacity-90 cursor-default">
                  Follow @myplug.co.ke on Instagram
                </Button>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <Button variant="ghost" onClick={() => navigate('/')}>I'll come back later</Button>
              <button
                type="button"
                onClick={() => setCompleted(false)}
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                Update my answers
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                Sign out
              </button>
            </div>
          </Card>
        ) : (

          <Card className="p-5 sm:p-6 space-y-6">
            {isVendor ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <Label className="text-sm font-semibold">Brand / Company name *</Label>
                    <Input
                      value={vendorBrandName}
                      onChange={e => setVendorBrandName(e.target.value)}
                      placeholder="e.g. Amani Threads"
                      className="mt-2"
                    />
                  </div>
                  <div>
                    <Label className="text-sm font-semibold">County *</Label>
                    <Select value={vendorCounty} onValueChange={setVendorCounty}>
                      <SelectTrigger className="mt-2">
                        <SelectValue placeholder="Select County" />
                      </SelectTrigger>
                      <SelectContent>
                        {COUNTIES.map(c => (
                          <SelectItem key={c} value={c}>{c}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-sm font-semibold">Phone number *</Label>
                    <Input
                      value={vendorPhone}
                      onChange={e => setVendorPhone(e.target.value)}
                      placeholder="+2547xxxxxxxx"
                      className="mt-2"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-sm font-semibold">1. What products or services would you likely list on MyPlug? *</label>
                  <Textarea
                    value={vendorProducts}
                    onChange={e => setVendorProducts(e.target.value)}
                    placeholder="e.g. fashion accessories, refurbished electronics, fresh produce..."
                    className="mt-2 min-h-[90px]"
                  />
                </div>

                <div>
                  <label className="text-sm font-semibold">2. What would make MyPlug most valuable to your business? *</label>
                  <p className="text-xs text-muted-foreground mt-1">Select up to 3 options.</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {VENDOR_VALUE_PROPS.map(option => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => toggleVendorValueProp(option)}
                        className={`text-xs px-3 py-1.5 rounded-full border transition ${
                          vendorValueProps.includes(option)
                            ? 'bg-primary text-primary-foreground border-primary'
                            : 'bg-background border-border hover:bg-muted'
                        }`}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">{vendorValueProps.length}/3 selected</p>
                </div>

                <div>
                  <label className="text-sm font-semibold">3. How many products or services would you likely list on MyPlug? *</label>
                  <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {PRODUCT_COUNTS.map(option => (
                      <label key={option} className={`flex items-center gap-2 px-3 py-2 rounded-md border cursor-pointer text-sm ${
                        vendorProductCount === option ? 'border-primary bg-primary/5' : 'border-border'
                      }`}>
                        <input
                          type="radio"
                          name="vendor-count"
                          checked={vendorProductCount === option}
                          onChange={() => setVendorProductCount(option)}
                        />
                        <span>{option}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-sm font-semibold">4. Would you be willing to upload your products before launch to help us test the platform? *</label>
                  <div className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {PRELAUNCH_UPLOAD_OPTIONS.map(option => (
                      <label key={option} className={`flex items-center gap-2 px-3 py-2 rounded-md border cursor-pointer text-sm ${
                        vendorPrelaunchUpload === option ? 'border-primary bg-primary/5' : 'border-border'
                      }`}>
                        <input
                          type="radio"
                          name="vendor-prelaunch-upload"
                          checked={vendorPrelaunchUpload === option}
                          onChange={() => setVendorPrelaunchUpload(option)}
                        />
                        <span>{option}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-sm font-semibold">What's the biggest challenge you've been facing as a vendor? *</label>
                  <Textarea
                    value={vendorChallenge}
                    onChange={e => setVendorChallenge(e.target.value)}
                    placeholder="e.g. finding customers, payment delays, logistics, marketing..."
                    className="mt-2 min-h-[90px]"
                  />
                </div>

                <div>
                  <label className="text-sm font-semibold">What do you expect MyPlug to solve for you? *</label>
                  <Textarea
                    value={vendorExpectation}
                    onChange={e => setVendorExpectation(e.target.value)}
                    placeholder="Tell us how MyPlug can make your business better..."
                    className="mt-2 min-h-[90px]"
                  />
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="text-sm font-semibold">What categories do you shop most? *</label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {CATEGORIES.map(c => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => toggleCategory(c)}
                        className={`text-xs px-3 py-1.5 rounded-full border transition ${
                          categories.includes(c)
                            ? 'bg-primary text-primary-foreground border-primary'
                            : 'bg-background border-border hover:bg-muted'
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-sm font-semibold">What problem do you hope MyPlug solves for you? *</label>
                  <Textarea
                    value={expectedSolution}
                    onChange={e => setExpectedSolution(e.target.value)}
                    placeholder="e.g. finding trusted vendors near me, faster delivery, better prices..."
                    className="mt-2 min-h-[90px]"
                  />
                </div>

                <div>
                  <label className="text-sm font-semibold">Preferred fulfillment method *</label>
                  <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {FULFILLMENT_OPTIONS.map(o => (
                      <label key={o} className={`flex items-center gap-2 px-3 py-2 rounded-md border cursor-pointer text-sm ${
                        fulfillmentPreference === o ? 'border-primary bg-primary/5' : 'border-border'
                      }`}>
                        <input
                          type="radio"
                          name="fulfillment"
                          checked={fulfillmentPreference === o}
                          onChange={() => setFulfillmentPreference(o)}
                        />
                        <span>{o}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-sm font-semibold">Which MyPlug feature excites you most?</label>
                  <Input
                    value={excitingFeature}
                    onChange={e => setExcitingFeature(e.target.value)}
                    placeholder="Ask MyPlug, Gift Finder, vendor chat, etc."
                    className="mt-2"
                  />
                </div>

                <div>
                  <label className="text-sm font-semibold">Anything else you'd love us to know?</label>
                  <Textarea
                    value={additionalThoughts}
                    onChange={e => setAdditionalThoughts(e.target.value)}
                    placeholder="Optional"
                    className="mt-2 min-h-[80px]"
                  />
                </div>
              </>
            )}

            <Button
              className="w-full"
              size="lg"
              onClick={handleSubmit}
              disabled={submitting}
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Join the waitlist
            </Button>

            <button
              type="button"
              onClick={handleSignOut}
              className="block mx-auto text-xs text-muted-foreground hover:text-foreground"
            >
              Sign out
            </button>
          </Card>
        )}
      </div>
    </div>
  );
};

export default Waitlist;
