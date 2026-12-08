// @ts-nocheck
import { withTimeout } from "@/lib/withTimeout";
import FadeText from "@/components/FadeText";
import { streamEdgeFunction } from "@/services/streamEdgeFunction";
import React, { useState, useMemo, useRef, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useAuthModal } from "@/contexts/AuthModalContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import {
  Gift,
  User,
  Users,
  Cake,
  Heart,
  Sparkle,
  PartyPopper,
  Wallet,
  ArrowLeft,
  ArrowRight,
  Check,
  Sparkles,
  MessageCircleHeart,
  MessageCircle,
  Send,
  ShoppingCart,
  Plus,
  Minus,
  X,
  ChevronDown,
  ChevronUp,
  Star,
  Trash2,
  Package
} from "lucide-react";
import { useUISound } from "@/contexts/SoundContext";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { OrderService } from "@/services/orderService";
import ProductImageFallback from "@/components/ProductImageFallback";
import NameCollectionDialog from "@/components/shop/NameCollectionDialog";
import CartModal from "@/components/CartModal";
import "@/styles/storefront.css";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import useSEO from "@/hooks/useSEO";
import { PAGE_SEO } from "@/utils/seo/seoConfig";
import { CATEGORY_ALIAS_MAP, MAIN_CATEGORIES } from "../../shared/catalog";

const ORANGE = "#FF6A00";
const TEAL = "#0F6E56";
const NAVY = "#12294B";
const BURST_EMOJIS = ["🌸", "🌷", "🌺", "💐", "✨"];

const T = {
  bg: "#FFFFFF",
  cardBg: "#FFFFFF",
  border: "#EFE7DD",
  text: "#1F1B16",
  subtext: "#6B645C",
  mutedBg: "#FAF8F5",
  activeBg: "#FFF4EA",
  activeText: "#B34700",
  trackBg: "#F0EBE3",
};

const OCCASIONS = [
  { id: "birthday", label: "Birthday", icon: Cake },
  { id: "anniversary", label: "Anniversary", icon: Heart },
  { id: "wedding", label: "Wedding", icon: Sparkles },
  { id: "holiday", label: "Holiday", icon: PartyPopper },
  { id: "graduation", label: "Graduation", icon: Sparkle },
  { id: "just_because", label: "Just because", icon: Gift },
];

const RELATIONSHIPS = [
  { id: "friend", label: "Friend" },
  { id: "family", label: "Family" },
  { id: "partner", label: "Partner" },
  { id: "colleague", label: "Colleague" },
  { id: "other", label: "Other" },
];

const GENDERS = [
  { id: "female", label: "Female" },
  { id: "male", label: "Male" },
  { id: "other", label: "Other" },
  { id: "prefer_not", label: "Prefer not to say" },
];

const INTERESTS = [
  "Fashion", "Tech", "Beauty", "Books", "Sports", "Home & Living",
  "Food & Drink", "Travel", "Gaming", "Art & Craft", "Fitness", "Music",
];

const BUDGETS = [
  { id: "u1k", label: "Below KSh 1,000", min: 0, max: 999.99 },
  { id: "5k", label: "Below KSh 5,000", min: 0, max: 5000 },
  { id: "10k", label: "Below KSh 10,000", min: 0, max: 10000 },
  { id: "20k", label: "Below KSh 20,000", min: 0, max: 20000 },
  { id: "50k", label: "Below KSh 50,000", min: 0, max: 50000 },
  { id: "100k", label: "Below KSh 100,000", min: 0, max: 100000 },
  { id: "200k", label: "Below KSh 200,000", min: 0, max: 200000 },
  { id: "all", label: "Any budget (up to KSh 1,000,000)", min: 0, max: 1000000 },
];

interface GiftCartItem {
  product: any;
  quantity: number;
}

interface GiftChatMessage {
  role: 'user' | 'assistant';
  content: string;
  streaming?: boolean;
  id?: string;
}

function GiftChatContent({ content }: { content: string }) {
  return <>{content.split(/\n/).map((line, lineIndex) => <React.Fragment key={lineIndex}>
    {lineIndex > 0 && <br />}
    {line.split(/(\*\*[^*]+\*\*)/g).map((part, partIndex) =>
      part.startsWith('**') && part.endsWith('**')
        ? <strong key={partIndex} className="font-bold">{part.slice(2, -2)}</strong>
        : <React.Fragment key={partIndex}>{part}</React.Fragment>
    )}
  </React.Fragment>)}</>;
}
export default function GiftPage() {
  const { user } = useAuth();
  const { openAuthModal } = useAuthModal();
  const navigate = useNavigate();
  const [started, setStarted] = useState(false);
  const username = (user?.name?.split?.(' ')?.[0]) || (user?.first_name) || (user?.email?.split?.('@')?.[0]) || "Friend";

  // SEO for gift page
  useSEO({
    title: PAGE_SEO.gift.title,
    description: PAGE_SEO.gift.description,
    keywords: PAGE_SEO.gift.keywords,
    url: 'https://www.myplug.co.ke/gift'
  });

  // Check for rejected vendors on page load
  useEffect(() => {
    const checkUserStatus = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const { data: profile } = await supabase
            .from('profiles')
            .select('user_type, status')
            .eq('id', user.id)
            .single();
          
          if (profile?.user_type === 'vendor' && profile.status === 'rejected') {
            navigate('/vendor-rejection');
          }
        }
      } catch (error) {
        console.error('Error checking user status:', error);
      }
    };
    checkUserStatus();
  }, [navigate]);

  return (
    <div className="storefront gift-page min-h-screen bg-[#faf9f6] py-6 sm:py-10">
      {!started ? (
        <IntroView username={username} imageSrc="/gifting-hero.jpg" onStart={() => user?.id ? setStarted(true) : openAuthModal({ context: 'gift', onSuccess: () => setStarted(true) })} />
      ) : (
        <GiftQuestionnaire user={user} onRestartIntro={() => setStarted(false)} />
      )}
    </div>
  );
}

function IntroView({ username, imageSrc, onStart }) {
  return (
    <div className="mx-auto flex min-h-[80vh] w-full max-w-4xl lg:max-w-5xl flex-col justify-center px-4 py-6 sm:py-8" style={{ backgroundColor: "transparent" }}>
      {/* Top Header with Home Arrow */}
      <div className="mb-4 sm:mb-6 flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-orange-600 transition-colors group"
        >
          <div className="w-9 h-9 rounded-full border border-slate-200 flex items-center justify-center bg-white shadow-2xs group-hover:border-orange-500 group-hover:bg-orange-50 transition-all">
            <ArrowLeft className="h-4 w-4" />
          </div>
          <span>Back to Home</span>
        </Link>
        <div className="flex items-center gap-2">
          <img src="/myplug-uploads/icon-orange-transparent.png" alt="MyPlug" className="h-5 w-5 object-contain" />
          <span className="text-sm font-bold text-slate-800">Gift Finder</span>
        </div>
      </div>

      <div
        className="overflow-hidden rounded-3xl border p-6 shadow-sm sm:p-10"
        style={{ backgroundColor: T.cardBg, borderColor: T.border }}
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-7 space-y-4">
            <span
              className="inline-block rounded-full px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-white shadow-sm"
              style={{ backgroundColor: ORANGE }}
            >
              THE GIFT EDIT
            </span>
            <p className="text-sm font-semibold sm:text-base" style={{ color: T.subtext }}>
              Hey {username}!
            </p>
            <h2 className="text-2xl sm:text-4xl font-extrabold leading-tight text-slate-900">
              A little thought. A lovely gift.
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Tell us a little about them. We will help you find something that fits their interests and your budget, from the MyPlug collection.
            </p>
            <div className="pt-2">
              <button
                onClick={onStart}
                className="inline-flex items-center justify-center gap-2.5 rounded-full px-8 py-4 text-base font-bold text-white shadow-sm transition-all duration-200 hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-orange-400"
                style={{ backgroundColor: ORANGE }}
              >
                <Gift className="h-5 w-5" />
                Find a gift
              </button>
            </div>
          </div>

          <div className="md:col-span-5 relative overflow-hidden rounded-2xl border border-orange-100 shadow-sm group">
            <img
              src={imageSrc}
              alt="Make their day special - Gift with MyPlug"
              className="w-full h-auto max-h-[360px] object-cover object-center transition-transform duration-700 group-hover:opacity-90"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function GiftQuestionnaire({ user, onRestartIntro }) {
  const navigate = useNavigate();
  const [collectionItem, setCollectionItem] = useState<{ product: any; type: "cart" | "wishlist" } | null>(null);
  const { openAuthModal } = useAuthModal();
  const [savingCart, setSavingCart] = useState(false);
  const playAddToCart = useUISound("add_to_cart");
  const playLike = useUISound("like_toggle");

  const [recipient, setRecipient] = useState(null);
  const [age, setAge] = useState(25);
  const [gender, setGender] = useState(null);
  const [relationship, setRelationship] = useState(null);
  const [occasion, setOccasion] = useState(null);
  const [interests, setInterests] = useState([]);
  const [notes, setNotes] = useState("");
  const [budget, setBudget] = useState(null);
  const [stepIndex, setStepIndex] = useState(0);

  const requestGeneration = useRef(0);
  useEffect(() => () => { requestGeneration.current += 1; }, []);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [submittedGiftContext, setSubmittedGiftContext] = useState<any | null>(null);

  const [giftCart, setGiftCart] = useState<GiftCartItem[]>([]);
  const [likedItems, setLikedItems] = useState<Set<string>>(new Set());
  const [showGiftCart, setShowGiftCart] = useState(false);
  const [showCheckout, setShowCheckout] = useState(false);
  const [deliveryOption, setDeliveryOption] = useState<'self' | 'isa'>('self');
  const [recipientDetails, setRecipientDetails] = useState({
    name: "",
    phone: "",
    whatsapp: "",
    address: "",
    message: ""
  });

  const [particles, setParticles] = useState([]);
  const particleId = useRef(0);

  const steps = useMemo(() => {
    const base = ["recipient", "age", "gender"];
    if (recipient === "someone") base.push("relationship");
    base.push("occasion", "interests", "notes", "budget", "review");
    return base;
  }, [recipient]);

  const current = steps[stepIndex];
  const isLast = stepIndex === steps.length - 1;

  const canAdvance = {
    recipient: !!recipient,
    age: true,
    gender: !!gender,
    relationship: !!relationship,
    occasion: !!occasion,
    interests: interests.length > 0,
    notes: true,
    budget: !!budget,
    review: true,
  }[current];

  function spawnBurst(big) {
    const count = big ? 12 : 6;
    const fresh = Array.from({ length: count }).map(() => {
      particleId.current += 1;
      return {
        id: particleId.current,
        emoji: BURST_EMOJIS[Math.floor(Math.random() * BURST_EMOJIS.length)],
        dx: (Math.random() - 0.5) * (big ? 180 : 100),
        rot: (Math.random() - 0.5) * 70,
        delay: Math.random() * 150,
        size: big ? 20 + Math.random() * 10 : 14 + Math.random() * 8,
      };
    });
    setParticles((p) => [...p, ...fresh]);
  }

  function removeParticle(id) {
    setParticles((p) => p.filter((pt) => pt.id !== id));
  }

  const handleFetchRecommendations = async () => {
    if (!user?.id) { openAuthModal({ context: 'gift' }); return; }
    if (submitting) return;
    const generation = ++requestGeneration.current;
    setSubmitting(true);
    setSubmittedGiftContext(null);

    const selectedBudgetObj = BUDGETS.find((b) => b.id === budget) || BUDGETS[1];
    const giftContext = {
      recipient,
      age: age.toString(),
      gender: GENDERS.find((g) => g.id === gender)?.label || 'Not specified',
      relationship: recipient === 'myself' ? 'Self' : RELATIONSHIPS.find((r) => r.id === relationship)?.label || 'Not specified',
      hobbies: interests.join(", "),
      additionalInfo: notes || undefined,
      budgetMin: selectedBudgetObj.min.toString(),
      budgetMax: selectedBudgetObj.max.toString(),
      occasion: OCCASIONS.find((o) => o.id === occasion)?.label || 'General',
      platform: 'website',
    };

    try {
      const { data, error } = await withTimeout(supabase.functions.invoke('gift-finder', { body: giftContext }));
      if (generation !== requestGeneration.current) return;
      if (error || !data?.success || !Array.isArray(data.products)) {
        throw error || new Error('Invalid gift recommendations response');
      }
      setSuggestions(data.products);
      setSubmittedGiftContext(giftContext);
      if (!data.products.length) toast.info('No suitable gifts in this range. Try changing your interests or budget.');
      setDone(true);
    } catch (error) {
      if (generation !== requestGeneration.current) return;
      console.error('Error fetching gift suggestions:', error);
      toast.error("Could not load gifts. Your answers are saved; please try again.");
    } finally {
      if (generation === requestGeneration.current) setSubmitting(false);
    }
  };

  function next() {

    if (isLast) {
      handleFetchRecommendations();
      return;
    }
    setStepIndex((i) => Math.min(i + 1, steps.length - 1));
  }

  function back() {
    requestGeneration.current += 1;
    setSubmitting(false);
    setStepIndex((i) => Math.max(i - 1, 0));
  }

  function toggleInterest(item) {
    setInterests((prev) =>
      prev.includes(item) ? prev.filter((i) => i !== item) : prev.length < 5 ? [...prev, item] : prev
    );
  }

  function restart() {
    requestGeneration.current += 1;
    setSubmitting(false);
    setRecipient(null);
    setAge(25);
    setGender(null);
    setRelationship(null);
    setOccasion(null);
    setInterests([]);
    setNotes("");
    setBudget(null);
    setStepIndex(0);
    setSuggestions([]);
    setDone(false);
  }

  const refreshGiftCollections = async () => {
    if (!user?.id) return;
    const [cart, wishlist] = await Promise.all([OrderService.getCartItems(user.id), OrderService.getWishlistItems(user.id)]);
    setGiftCart(cart.map(item => ({ product: item.product, quantity: item.quantity })));
    setLikedItems(new Set(wishlist.map(item => item.product_id)));
  };
  useEffect(() => { void refreshGiftCollections().catch(() => toast.error('Could not load your saved items.')); }, [user?.id]);

  const handleAddToCart = (product: any) => {
    if (!user?.id) { openAuthModal({ context: 'gift' }); return; }
    setCollectionItem({ product, type: 'cart' });
  };
  const handleToggleLike = async (productId: string) => {
    if (!user?.id) { openAuthModal({ context: 'gift' }); return; }
    try {
      if (likedItems.has(productId)) {
        await OrderService.removeFromWishlist(user.id, productId);
        await refreshGiftCollections();
      } else {
        const product = suggestions.find(item => item.id === productId);
        if (product) setCollectionItem({ product, type: 'wishlist' });
      }
    } catch { toast.error('Could not update your wishlist.'); }
  };

  const handleDismissProduct = (productId: string) => {
    setSuggestions((prev) => prev.filter((p) => p.id !== productId));
    toast.info("Item removed from your suggestions");
  };

  const getTotalCartPrice = () => {
    return giftCart.reduce((total, item) => total + Number(item.product.price || 0) * item.quantity, 0);
  };

  return (
    <div className="mx-auto w-full max-w-4xl lg:max-w-5xl px-4 py-6 sm:px-6">
      <style>{`
        @keyframes floatUp {
          0% { transform: translate(-50%, 0) scale(0.5) rotate(0deg); opacity: 0; }
          15% { opacity: 1; }
          100% { transform: translate(calc(-50% + var(--dx)), -110px) scale(1) rotate(var(--rot)); opacity: 0; }
        }
        @keyframes fallDown {
          0% { transform: translateY(-10%) rotate(0deg); opacity: 0; }
          10% { opacity: 1; }
          100% { transform: translateY(420px) rotate(var(--rot)); opacity: 0; }
        }
        input[type="range"].age-slider {
          -webkit-appearance: none;
          appearance: none;
          height: 6px;
          border-radius: 999px;
          background: linear-gradient(to right, ${ORANGE} 0%, ${ORANGE} var(--fill), ${T.trackBg} var(--fill), ${T.trackBg} 100%);
        }
        input[type="range"].age-slider::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          height: 26px;
          width: 26px;
          border-radius: 999px;
          background: ${ORANGE};
          border: 4px solid white;
          box-shadow: 0 2px 6px rgba(0,0,0,0.25);
          cursor: pointer;
        }
      `}</style>

      {/* Top Header with Back Arrow to Home */}
      <div className="mb-6 flex items-center justify-between pb-3 border-b border-border/60">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-orange-600 transition-colors group"
        >
          <div className="w-8 h-8 rounded-full border border-border flex items-center justify-center bg-card group-hover:border-orange-500 group-hover:bg-orange-50 transition-all shadow-2xs">
            <ArrowLeft className="h-4 w-4" />
          </div>
          <span>Back to Home</span>
        </Link>
        <div className="flex items-center gap-2">
          <img src="/myplug-uploads/icon-orange-transparent.png" alt="MyPlug" className="h-5 w-5 object-contain" />
          <span className="text-sm font-bold text-foreground">Gift Finder</span>
        </div>
      </div>

      {/* Floating Gift Cart Bar if items added */}
      {giftCart.length > 0 && !showGiftCart && (
        <div className="fixed bottom-6 right-6 z-50 ">
          <button
            onClick={() => setShowCheckout(true)}
            className="flex items-center gap-2 rounded-full px-5 py-3 text-sm font-bold text-white shadow-sm transition-transform hover:opacity-90"
            style={{ backgroundColor: ORANGE }}
          >
            <ShoppingCart className="h-5 w-5" />
            <span>Gift Cart ({giftCart.reduce((sum, item) => sum + item.quantity, 0)})</span>
            <span className="bg-white/20 px-2 py-0.5 rounded-full text-xs font-semibold">
              KES {getTotalCartPrice().toLocaleString()}
            </span>
          </button>
        </div>
      )}

      {done ? (
        <ResultsView
          suggestions={suggestions}
          submittedGiftContext={submittedGiftContext}
          user={user}
          likedItems={likedItems}
          giftCart={giftCart}
          onToggleLike={handleToggleLike}
          onAddToCart={handleAddToCart}
          onDismiss={handleDismissProduct}
          onOpenCart={() => setShowCheckout(true)}
          onRestart={restart}
        />
      ) : (
        <div className="px-2 sm:px-0">
          <div className="mb-6 flex items-center justify-between">
            <button
              onClick={onRestartIntro}
              className="flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-900"
            >
              <ArrowLeft className="h-4 w-4" /> Restart
            </button>
            <div className="text-xs font-semibold text-orange-600 flex items-center gap-1">
              <Gift className="h-4 w-4" /> Gift finder
            </div>
          </div>

          <div className="mb-8">
            <div className="mb-2 flex items-center justify-between text-xs font-medium" style={{ color: T.subtext }}>
              <span>Step {stepIndex + 1} of {steps.length}</span>
              <span style={{ color: ORANGE }}>Find their perfect gift</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: T.trackBg }}>
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${((stepIndex + 1) / steps.length) * 100}%`, backgroundColor: ORANGE }}
              />
            </div>
          </div>

          <div className="rounded-3xl border p-6 shadow-md sm:p-8" style={{ backgroundColor: T.cardBg, borderColor: T.border }}>
            {submitting ? (
              <LoadingView />
            ) : (
              <>
                {current === "recipient" && (
                  <StepShell title="Who are we shopping for?" subtitle="Let's start simple.">
                    <div className="grid grid-cols-2 gap-3">
                      <OptionCard active={recipient === "myself"} onClick={() => setRecipient("myself")} icon={User} label="Gift myself" />
                      <OptionCard active={recipient === "someone"} onClick={() => setRecipient("someone")} icon={Users} label="Gift someone else" />
                    </div>
                  </StepShell>
                )}

                {current === "age" && (
                  <StepShell title={recipient === "myself" ? "How old are you?" : "How old are they?"} subtitle="Drag to the right age.">
                    <div className="py-4">
                      <div className="mb-6 text-center">
                        <span className="text-6xl font-extrabold" style={{ color: ORANGE }}>{age}</span>
                        <span className="ml-2 text-lg font-medium" style={{ color: T.subtext }}>years old</span>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={90}
                        value={age}
                        onChange={(e) => setAge(Number(e.target.value))}
                        className="age-slider w-full"
                        style={{ ["--fill"]: `${((age - 1) / 89) * 100}%` }}
                      />
                      <div className="mt-2 flex justify-between text-xs font-semibold" style={{ color: T.subtext }}>
                        <span>1 yr</span>
                        <span>90+ yrs</span>
                      </div>
                    </div>
                  </StepShell>
                )}

                {current === "gender" && (
                  <StepShell title="Gender" subtitle="So we can fine-tune suggestions.">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {GENDERS.map((g) => (
                        <PillOption key={g.id} active={gender === g.id} onClick={() => setGender(g.id)} label={g.label} />
                      ))}
                    </div>
                  </StepShell>
                )}

                {current === "relationship" && (
                  <StepShell title="What's your relationship?" subtitle="Gifts for a partner hit differently than gifts for a colleague.">
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                      {RELATIONSHIPS.map((r) => (
                        <PillOption key={r.id} active={relationship === r.id} onClick={() => setRelationship(r.id)} label={r.label} />
                      ))}
                    </div>
                  </StepShell>
                )}

                {current === "occasion" && (
                  <StepShell title="What's the occasion?" subtitle="Pick the one closest to it.">
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                      {OCCASIONS.map((o) => (
                        <OptionCard key={o.id} active={occasion === o.id} onClick={() => setOccasion(o.id)} icon={o.icon} label={o.label} compact />
                      ))}
                    </div>
                  </StepShell>
                )}

                {current === "interests" && (
                  <StepShell title="What do they love?" subtitle={`Pick up to 5 — you've chosen ${interests.length}/5.`}>
                    <div className="flex flex-wrap gap-2.5">
                      {INTERESTS.map((item) => (
                        <Chip key={item} active={interests.includes(item)} onClick={() => toggleInterest(item)} label={item} />
                      ))}
                    </div>
                  </StepShell>
                )}

                {current === "notes" && (
                  <StepShell title="Tell us a little more" subtitle="The more you share, the better the surprise.">
                    <div
                      className="relative rounded-2xl border-2 border-dashed p-5"
                      style={{ borderColor: "#F2C08A", backgroundColor: "#FFF9F0" }}
                    >
                      <MessageCircleHeart className="absolute -top-3 -left-3 h-7 w-7 rotate-[-8deg]" style={{ color: ORANGE }} />
                      <span className="absolute -top-2 right-4 text-lg">✨</span>
                      <textarea
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        rows={4}
                        placeholder={
                          recipient === "myself"
                            ? "What do you love? What's been on your wishlist lately?"
                            : "What are they like? Favourite colour, a running joke, something they've mentioned wanting…"
                        }
                        className="w-full resize-none bg-transparent text-sm focus:outline-none text-slate-900 placeholder:text-slate-400"
                      />
                      <p className="mt-2 text-right text-[11px] font-medium" style={{ color: T.subtext }}>Optional, but it helps ✨</p>
                    </div>
                  </StepShell>
                )}

                {current === "budget" && (
                  <StepShell title="What's your budget?" subtitle="Choose the most you'd like to spend.">
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                      {BUDGETS.map((b) => (
                        <button
                          key={b.id}
                          onClick={() => setBudget(b.id)}
                          className="flex items-center justify-between rounded-2xl border px-4 py-4 text-left text-sm font-semibold transition hover:border-orange-300"
                          style={{
                            borderColor: budget === b.id ? ORANGE : T.border,
                            backgroundColor: budget === b.id ? T.activeBg : T.cardBg,
                            color: budget === b.id ? T.activeText : T.text,
                          }}
                        >
                          <span className="flex items-center gap-2.5"><Wallet className="h-4 w-4" />{b.label}</span>
                          {budget === b.id && <Check className="h-4 w-4" style={{ color: ORANGE }} />}
                        </button>
                      ))}
                    </div>
                  </StepShell>
                )}

                {current === "review" && (
                  <StepShell title="Ready to find the gift?" subtitle="Here's what we'll use.">
                    <div className="space-y-2.5 rounded-2xl p-5 text-sm" style={{ backgroundColor: T.mutedBg, color: T.text }}>
                      <ReviewRow label="For" value={recipient === "myself" ? "Myself" : "Someone else"} />
                      <ReviewRow label="Age" value={`${age} years old`} />
                      <ReviewRow label="Gender" value={GENDERS.find((g) => g.id === gender)?.label} />
                      {recipient === "someone" && (
                        <ReviewRow label="Relationship" value={RELATIONSHIPS.find((r) => r.id === relationship)?.label} />
                      )}
                      <ReviewRow label="Occasion" value={OCCASIONS.find((o) => o.id === occasion)?.label} />
                      <ReviewRow label="Interests" value={interests.join(", ")} />
                      {notes && <ReviewRow label="In your words" value={notes} />}
                      <ReviewRow label="Budget" value={BUDGETS.find((b) => b.id === budget)?.label} />
                    </div>
                  </StepShell>
                )}
              </>
            )}

            {!submitting && (
              <div className="mt-8 flex items-center justify-between">
                <button
                  onClick={back}
                  disabled={stepIndex === 0}
                  className="flex items-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-semibold transition disabled:opacity-0"
                  style={{ color: T.subtext }}
                >
                  <ArrowLeft className="h-4 w-4" /> Back
                </button>
                <div className="relative">
                  {particles.map((p) => (
                    <span
                      key={p.id}
                      onAnimationEnd={() => removeParticle(p.id)}
                      className="pointer-events-none absolute left-1/2 top-0 select-none"
                      style={{ fontSize: p.size, animation: `floatUp 900ms ease-out ${p.delay}ms forwards`, ["--dx"]: `${p.dx}px`, ["--rot"]: `${p.rot}deg` }}
                    >
                      {p.emoji}
                    </span>
                  ))}
                  <button
                    onClick={next}
                    disabled={!canAdvance}
                    className="flex items-center gap-2 rounded-full px-7 py-3 text-sm font-bold text-white shadow-md transition-all hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                    style={{ backgroundColor: isLast ? TEAL : ORANGE }}
                  >
                    {isLast ? "Find gifts" : "Next"}
                    {isLast ? <Sparkles className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Gift Cart Modal */}
      {collectionItem && user && <NameCollectionDialog key={`${collectionItem.type}-${collectionItem.product.id}`}
        userId={user.id} product={collectionItem.product} type={collectionItem.type}
        onClose={() => setCollectionItem(null)} onSaved={refreshGiftCollections} />}
      <CartModal isOpen={showCheckout} onClose={() => { setShowCheckout(false); void refreshGiftCollections().catch(() => {}); }} user={user} onRemoveFromCart={() => {}} onUpdateQuantity={() => {}} />
    </div>
  );
}

function StepShell({ title, subtitle, children }) {
  return (
    <div>
      <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900">{title}</h3>
      {subtitle && <p className="mt-1 text-xs sm:text-sm font-medium" style={{ color: T.subtext }}>{subtitle}</p>}
      <div className="mt-6">{children}</div>
    </div>
  );
}

function OptionCard({ active, onClick, icon: Icon, label, compact }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`flex flex-col items-center justify-center gap-2 rounded-2xl border-2 text-center transition ${compact ? "px-3 py-4" : "px-4 py-7"}`}
      style={{ borderColor: active ? ORANGE : T.border, backgroundColor: active ? T.activeBg : T.cardBg }}
    >
      <Icon className="h-6 w-6" style={{ color: active ? ORANGE : T.text }} />
      <span className="text-xs sm:text-sm font-bold" style={{ color: active ? T.activeText : T.text }}>{label}</span>
    </button>
  );
}

function PillOption({ active, onClick, label }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className="rounded-2xl border-2 px-4 py-3.5 text-xs sm:text-sm font-bold transition hover:border-orange-300"
      style={{ borderColor: active ? ORANGE : T.border, backgroundColor: active ? T.activeBg : T.cardBg, color: active ? T.activeText : T.text }}
    >
      {label}
    </button>
  );
}

function Chip({ active, onClick, label }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className="rounded-full border-2 px-4 py-2 text-xs sm:text-sm font-bold transition hover:opacity-90"
      style={{ borderColor: active ? TEAL : T.border, backgroundColor: active ? TEAL : T.cardBg, color: active ? "white" : T.text }}
    >
      {label}
    </button>
  );
}

function ReviewRow({ label, value }) {
  return (
    <div className="flex items-start justify-between gap-4 py-1 border-b border-slate-100 last:border-0">
      <span className="text-xs font-semibold text-slate-500">{label}</span>
      <span className="text-xs font-bold text-slate-900 text-right">{value || "—"}</span>
    </div>
  );
}

function LoadingView() {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-14 text-center">
      <div className="h-14 w-14 animate-spin rounded-full border-[3.5px] border-t-transparent" style={{ borderColor: ORANGE, borderTopColor: "transparent" }} />
      <p className="text-sm font-bold text-slate-700">MyPlug is matching your preferences to top African gift items…</p>
    </div>
  );
}

function ResultsView({
  suggestions,
  submittedGiftContext,
  user,
  likedItems,
  giftCart,
  onToggleLike,
  onAddToCart,
  onDismiss,
  onOpenCart,
  onRestart
}) {
  const [rain, setRain] = useState([]);
  const [chatOpen, setChatOpen] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<GiftChatMessage[]>([
    { role: "assistant", content: "Here are the top gifts I found for you! Want me to compare any of them, suggest budget options, or help with checkout?" },
  ]);
  const [input, setInput] = useState("");
  const [loadingChat, setLoadingChat] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const chatStreamRef = useRef<AbortController | null>(null);
  useEffect(() => () => chatStreamRef.current?.abort(), []);

  useEffect(() => {
    const drops = Array.from({ length: 0 }).map((_, i) => ({
      id: i,
      emoji: BURST_EMOJIS[Math.floor(Math.random() * BURST_EMOJIS.length)],
      left: Math.random() * 100,
      delay: Math.random() * 600,
      duration: 1800 + Math.random() * 900,
      size: 14 + Math.random() * 12,
      rot: (Math.random() - 0.5) * 200,
    }));
    setRain(drops);
    const clear = setTimeout(() => setRain([]), 3000);
    return () => clearTimeout(clear);
  }, []);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, chatOpen]);

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || input).trim();
    if (!text || loadingChat) return;

    const userMsg: GiftChatMessage = { role: "user", content: text };
    setInput("");
    const assistantId = crypto.randomUUID();
    setMessages((m) => [...m, userMsg, { role: 'assistant', content: '', streaming: true, id: assistantId }]);
    setLoadingChat(true);

    try {
      const productContextString = suggestions.slice(0, 8).map((p, i) => `${i + 1}. ${p.name} (KES ${Number(p.price).toLocaleString()}). ${p.gift_reason || ""}`).join('\n');
      chatStreamRef.current?.abort();
      const controller = new AbortController();
      chatStreamRef.current = controller;
      await streamEdgeFunction('gpt-shopping', {
          stream: true,
          constrainToProvidedProducts: true,
          userId: user ? user.id : 'guest',
          message: text,
          mode: 'gift',
          giftContext: submittedGiftContext,
          giftProductContext: productContextString,
          conversationHistory: messages.slice(-4),
        }, (piece) => setMessages((m) => m.map(message => message.id === assistantId ? { ...message, content: message.content + piece } : message)), controller.signal);
      setMessages((m) => m.map(message => message.id === assistantId ? { ...message, streaming: false } : message));
    } catch (err) {
      console.error("Gift chat error:", err);
      setMessages((m) => m.map(message => message.id === assistantId ? { ...message, content: message.content || "Couldn't reach MyPlug. Try again.", streaming: false } : message));
    } finally {
      setLoadingChat(false);
    }
  };

  return (
    <div className="relative overflow-hidden rounded-3xl border p-5 shadow-sm sm:p-8" style={{ backgroundColor: T.cardBg, borderColor: T.border }}>
      {/* Floating confetti rain */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden select-none">
        {rain.map((d) => (
          <span
            key={d.id}
            className="absolute top-0 select-none"
            style={{ left: `${d.left}%`, fontSize: d.size, animation: `fallDown ${d.duration}ms ease-in ${d.delay}ms forwards`, ["--rot"]: `${d.rot}deg` }}
          >
            {d.emoji}
          </span>
        ))}
      </div>

      {!chatOpen ? (
        <>
          <div className="mb-6 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-6 w-6 text-orange-500" />
              <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900">Here's what we found</h3>
            </div>
            <Badge className="bg-orange-100 text-orange-700 hover:bg-orange-100 font-bold">
              {suggestions.length} Top Suggestions
            </Badge>
          </div>

          {suggestions.length === 0 ? (
            <div className="py-12 text-center text-slate-500">
              <Package className="h-10 w-10 mx-auto text-slate-400 mb-2" />
              <p className="text-sm font-semibold">No gifts to show just yet.</p>
              <button onClick={onRestart} className="mt-3 text-xs font-bold text-orange-600 underline">
                Start over to find new gifts
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {suggestions.map((item) => {
                const isExpanded = expandedId === item.id;
                const isLiked = likedItems.has(item.id);
                const cartQty = giftCart.find((c) => c.product.id === item.id)?.quantity || 0;

                return (
                  <SwipeableProductCard
                    key={item.id}
                    item={item}
                    isExpanded={isExpanded}
                    isLiked={isLiked}
                    cartQty={cartQty}
                    onToggleExpand={() => setExpandedId(isExpanded ? null : item.id)}
                    onToggleLike={() => onToggleLike(item.id)}
                    onAddToCart={() => onAddToCart(item)}
                    onDismiss={() => onDismiss(item.id)}
                  />
                );
              })}
            </div>
          )}

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <button
              onClick={() => setChatOpen(true)}
              className="flex flex-1 items-center justify-center gap-2 rounded-full py-3.5 px-4 text-sm font-bold text-white shadow-lg transition-transform hover:opacity-90"
              style={{ backgroundColor: ORANGE }}
            >
              <MessageCircle className="h-4 w-4" /> Ask about these gifts
            </button>
            <button
              onClick={onRestart}
              className="flex-1 rounded-full py-3.5 px-4 text-sm font-bold text-white shadow-md transition-transform hover:opacity-90"
              style={{ backgroundColor: NAVY }}
            >
              Start over
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="mb-4 flex items-center justify-between border-b pb-3" style={{ borderColor: T.border }}>
            <div className="flex items-center gap-2">
              <button onClick={() => setChatOpen(false)} className="rounded-full p-1.5 text-slate-600 hover:bg-slate-100">
                <ArrowLeft className="h-5 w-5" />
              </button>
              <h3 className="text-base font-bold text-slate-900">Comparing your gift ideas</h3>
            </div>
            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
              MyPlug Gift Assistant
            </span>
          </div>

          {/* Quick Preset Buttons */}
          <div className="mb-3 flex gap-2 overflow-x-auto pb-1 text-xs">
            {["Compare top 2 options", "Any cheaper alternatives?", "Which is best for this age?"].map((preset) => (
              <button
                key={preset}
                onClick={() => handleSendMessage(preset)}
                className="whitespace-nowrap rounded-full border border-orange-200 bg-orange-50 px-3 py-1.5 font-semibold text-orange-700 hover:bg-orange-100 transition"
              >
                {preset}
              </button>
            ))}
          </div>

          <div ref={scrollRef} className="h-72 space-y-3 overflow-y-auto pr-1">
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className="max-w-[85%] rounded-2xl px-4 py-3 text-xs sm:text-sm font-medium shadow-sm leading-relaxed"
                  style={{
                    backgroundColor: m.role === "user" ? ORANGE : T.mutedBg,
                    color: m.role === "user" ? "white" : T.text,
                    borderBottomRightRadius: m.role === "user" ? "4px" : "16px",
                    borderBottomLeftRadius: m.role === "assistant" ? "4px" : "16px"
                  }}
                >
                  {m.role === "assistant" ? <FadeText text={m.content} streaming={m.streaming} /> : <GiftChatContent content={m.content} />}
                </div>
              </div>
            ))}
            {loadingChat && !messages.some(message => message.streaming) && (
              <div className="flex justify-start">
                <div className="rounded-2xl bg-slate-100 px-4 py-2.5 text-xs text-slate-500 font-semibold animate-pulse">
                  MyPlug is thinking...
                </div>
              </div>
            )}
          </div>

          <div className="mt-4 flex items-center gap-2 border-t pt-4" style={{ borderColor: T.border }}>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSendMessage()}
              placeholder="Ask MyPlug to compare or refine gifts…"
              className="flex-1 rounded-full border border-slate-200 px-4 py-2.5 text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-400"
            />
            <button
              onClick={() => handleSendMessage()}
              disabled={loadingChat || !input.trim()}
              className="flex h-10 w-10 items-center justify-center rounded-full text-white shadow-md transition hover:opacity-90 disabled:opacity-40"
              style={{ backgroundColor: TEAL }}
            >
              <Send className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 text-center">
            <button onClick={onRestart} className="text-xs font-semibold text-slate-500 underline hover:text-slate-900">
              Start over with new details
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function SwipeableProductCard({
  item,
  isExpanded,
  isLiked,
  cartQty,
  onToggleExpand,
  onToggleLike,
  onAddToCart,
  onDismiss
}) {
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [touchEnd, setTouchEnd] = useState<number | null>(null);

  const minSwipeDistance = 50;

  const onTouchStart = (e: React.TouchEvent) => {
    setTouchEnd(null);
    setTouchStart(e.targetTouches[0].clientX);
  };

  const onTouchMove = (e: React.TouchEvent) => {
    setTouchEnd(e.targetTouches[0].clientX);
  };

  const onTouchEnd = () => {
    if (!touchStart || !touchEnd) return;
    const distance = touchStart - touchEnd;
    const isLeftSwipe = distance > minSwipeDistance;
    const isRightSwipe = distance < -minSwipeDistance;

    if (isLeftSwipe || isRightSwipe) {
      onDismiss();
    }
  };

  return (
    <div

      className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm transition-all duration-200 hover:shadow-md"
    >
      {/* Top Header Row */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <ProductImageFallback
            product={item}
            alt={item.name}
            className="h-28 w-24 sm:h-36 sm:w-32 rounded-xl object-cover border border-slate-100 flex-shrink-0"
          />
          <div className="min-w-0">
            <p className="text-base font-semibold text-slate-900 line-clamp-2 leading-snug">{item.name}</p>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-sm font-bold text-orange-600">KES {Number(item.price || 0).toLocaleString()}</span>
              {item.main_category && (
                <span className="rounded-full bg-teal-50 text-teal-700 text-[10px] font-bold px-2 py-0.5 border border-teal-200">
                  {item.main_category}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Quick Dismiss Button */}
        <button
          onClick={onDismiss}
          title="Remove from suggestions"
          className="text-slate-300 hover:text-slate-500 p-1 transition"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {item.gift_reason && <p className="mt-3 text-sm leading-relaxed text-slate-600">{item.gift_reason}</p>}
      {/* Expandable Dropdown Content */}
      {isExpanded && (
        <div className="mt-3 border-t border-slate-100 pt-3 text-xs text-slate-600 space-y-2 animate-fade-in">
          {item.description && (
            <p className="leading-relaxed text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
              {item.description}
            </p>
          )}
          <div className="flex flex-wrap gap-3 text-[11px] font-semibold text-slate-500">
            {item.brand && <span>Brand: <strong className="text-slate-900">{item.brand}</strong></span>}
            {item.subcategory && <span>Type: <strong className="text-slate-900">{item.subcategory}</strong></span>}
            {item.rating && (
              <span className="flex items-center gap-1 text-amber-600">
                <Star className="h-3 w-3 fill-current" /> {item.rating}/5
              </span>
            )}
          </div>
        </div>
      )}

      {/* Bottom Action Controls */}
      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
        <button
          onClick={onToggleExpand}
          className="flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-900 transition"
        >
          <span>{isExpanded ? "Hide Details" : "View Details"}</span>
          {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>

        <div className="flex items-center gap-2">
          {/* Like Button */}
          <button
            onClick={onToggleLike}
            aria-label={isLiked ? "Unsave gift" : "Save gift"} aria-pressed={isLiked}
            className={`p-2 rounded-xl border transition ${isLiked ? 'bg-rose-50 border-rose-200 text-rose-500' : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'}`}
          >
            <Heart className={`h-4 w-4 ${isLiked ? 'fill-current' : ''}`} />
          </button>

          {/* Add to Cart Button */}
          <button
            onClick={onAddToCart}
            className="flex items-center gap-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs px-3.5 py-2 shadow-sm transition hover:opacity-90"
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            <span>{cartQty > 0 ? `In Cart (${cartQty})` : "Add to Cart"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
