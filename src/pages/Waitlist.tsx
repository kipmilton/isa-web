// @ts-nocheck
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Sparkles, CheckCircle2 } from 'lucide-react';

const CATEGORIES = [
  'Electronics', 'Fashion', 'Beauty & Cosmetics', 'Home & Living',
  'Groceries', 'Books', 'Sports & Outdoors', 'Toys & Kids', 'Health', 'Automotive'
];

const FULFILLMENT_OPTIONS = [
  'Same-day delivery',
  'Next-day delivery',
  'Standard (2-5 days)',
  'Pickup from a hub',
];

const Waitlist = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [completed, setCompleted] = useState(false);

  const [categories, setCategories] = useState<string[]>([]);
  const [expectedSolution, setExpectedSolution] = useState('');
  const [fulfillmentPreference, setFulfillmentPreference] = useState('');
  const [excitingFeature, setExcitingFeature] = useState('');
  const [additionalThoughts, setAdditionalThoughts] = useState('');

  useEffect(() => {
    if (!user) {
      navigate('/');
      return;
    }

    let mounted = true;
    const load = async () => {
      try {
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
  }, [user, navigate]);

  const toggleCategory = (c: string) => {
    setCategories(prev => prev.includes(c) ? prev.filter(x => x !== c) : [...prev, c]);
  };

  const handleSubmit = async () => {
    if (!user?.id) return;
    
    if (categories.length === 0 || !expectedSolution.trim() || !fulfillmentPreference) {
      toast({ 
        title: 'Please complete the required fields', 
        variant: 'destructive' 
      });
      return;
    }
    
    setSubmitting(true);
    const payload = {
      user_id: user.id,
      categories,
      expected_solution: expectedSolution.trim(),
      fulfillment_preference: fulfillmentPreference,
      exciting_feature: excitingFeature.trim() || null,
      additional_thoughts: additionalThoughts.trim() || null,
      completed: true,
    };
    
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
        <div className="text-center mb-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-100 text-orange-700 text-xs font-semibold mb-3">
            <Sparkles className="w-3.5 h-3.5" /> Early Access
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">You're on the MyPlug waitlist</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            We're opening access in waves. Help us tailor MyPlug to you and you'll be invited sooner.
          </p>
        </div>

        {completed ? (
          <Card className="p-6 text-center space-y-5">
            <CheckCircle2 className="w-14 h-14 text-green-600 mx-auto" />
            <div>
              <h2 className="text-2xl font-semibold">You're In 🎉</h2>
              <p className="text-sm text-muted-foreground mt-2">
                We've saved your preferences. We'll email you the moment your spot opens up.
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
