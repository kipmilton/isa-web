import React, { useState, useEffect, useRef } from "react";
import {
  MapPin,
  Navigation,
  Search,
  ChevronRight,
  Edit2,
  Clock,
  Truck,
  MessageSquare,
  CreditCard,
  Smartphone,
  ShieldCheck,
  CheckCircle2,
  ArrowLeft,
  Package,
  Loader2,
  X,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { OrderService } from "@/services/orderService";
import PesaPalPayment from "@/components/payments/PesaPalPayment";
import { fetchDeliveryEstimate, resolveVendorPickup } from "@/services/delivery/estimate";
import { CartItemWithProduct } from "@/types/order";
import { useUISound } from "@/contexts/SoundContext";
import ShoppingExperienceRating from "@/components/checkout/ShoppingExperienceRating";
import { useNavigate } from "react-router-dom";

const ORANGE = "#FF6A00";
const TEAL = "#0F6E56";

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: any;
  cartItems: CartItemWithProduct[];
  onOrderComplete: () => Promise<void> | void;
}

interface PlaceItem {
  id: string;
  label: string;
  latitude: number;
  longitude: number;
  county?: string;
  fee?: number;
}

const MOCK_PLACES: PlaceItem[] = [
  { id: "1", label: "Westlands, Nairobi", latitude: -1.265, longitude: 36.804, county: "Nairobi County" },
  { id: "2", label: "Kilimani, Nairobi", latitude: -1.290, longitude: 36.786, county: "Nairobi County" },
  { id: "3", label: "Karen, Nairobi", latitude: -1.320, longitude: 36.705, county: "Nairobi County" },
  { id: "4", label: "CBD, Nairobi", latitude: -1.286, longitude: 36.817, county: "Nairobi County" },
  { id: "5", label: "Lavington, Nairobi", latitude: -1.278, longitude: 36.768, county: "Nairobi County" },
  { id: "6", label: "Ngong Road, Nairobi", latitude: -1.300, longitude: 36.770, county: "Nairobi County" },
  { id: "7", label: "Thika Road, Nairobi", latitude: -1.220, longitude: 36.880, county: "Nairobi County" },
  { id: "8", label: "Nakuru Town, Nakuru", latitude: -0.283, longitude: 36.066, county: "Nakuru County" },
  { id: "9", label: "Milimani, Kisumu", latitude: -0.102, longitude: 34.752, county: "Kisumu County" },
  { id: "10", label: "Nyali, Mombasa", latitude: -4.030, longitude: 39.700, county: "Mombasa County" },
  { id: "11", label: "Eldoret CBD, Uasin Gishu", latitude: 0.514, longitude: 35.269, county: "Uasin Gishu County" },
];

const DELIVERY_WINDOW = "Within 24 hours";
const QUICK_NOTES = ["Call on arrival", "Leave at the gate", "Hand to security", "Ring the bell"];

const CheckoutModal: React.FC<CheckoutModalProps> = ({
  isOpen,
  onClose,
  user,
  cartItems,
  onOrderComplete,
}) => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const playCheckoutSuccess = useUISound("checkout_success");

  const [step, setStep] = useState<"location" | "confirm" | "instructions" | "payment" | "success">("location");
  const [locationMode, setLocationMode] = useState<"current" | "search" | null>(null);
  const [query, setQuery] = useState("");
  const [selectedLocation, setSelectedLocation] = useState<{
    label: string;
    latitude: number;
    longitude: number;
    county: string;
    fee: number;
    estimateId?: string;
  } | null>(null);
  const [locating, setLocating] = useState(false);
  const [customInstructions, setCustomInstructions] = useState("");
  const [activeNotes, setActiveNotes] = useState<string[]>([]);
  const [paying, setPaying] = useState(false);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [orderNumber, setOrderNumber] = useState<string | null>(null);
  const [showPesaPal, setShowPesaPal] = useState(false);
  const [searchResults, setSearchResults] = useState<PlaceItem[]>(MOCK_PLACES);
  const [searching, setSearching] = useState(false);
  const [showRating, setShowRating] = useState(false);
  const debounceRef = useRef<any>(null);

  const subtotal = cartItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const totalItemCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const deliveryFee = selectedLocation?.fee || 200;
  const grandTotal = subtotal + deliveryFee;

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("en-KE", {
      style: "currency",
      currency: "KES",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(price);
  };

  // Reset modal state when opened
  useEffect(() => {
    if (isOpen) {
      setStep("location");
      setLocationMode(null);
      setQuery("");
      setSelectedLocation(null);
      setCustomInstructions("");
      setActiveNotes([]);
      setPaying(false);
      setOrderId(null);
      setOrderNumber(null);
      setShowPesaPal(false);
      setShowRating(false);
    }
  }, [isOpen]);

  // Live Location Search (Local + OpenStreetMap Nominatim API for Kenya)
  const handleSearchChange = (text: string) => {
    setQuery(text);
    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (!text || text.trim().length < 2) {
      setSearchResults(MOCK_PLACES);
      return;
    }

    const localFiltered = MOCK_PLACES.filter((p) =>
      p.label.toLowerCase().includes(text.toLowerCase())
    );

    debounceRef.current = setTimeout(async () => {
      setSearching(true);
      try {
        const response = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(text)}&countrycodes=ke&limit=5`
        );
        if (response.ok) {
          const apiResults = await response.json();
          const mappedApi: PlaceItem[] = apiResults.map((r: any) => {
            const parts = (r.display_name || "").split(",");
            const label = parts.slice(0, 3).join(",").trim() || text;
            return {
              id: String(r.place_id || Math.random()),
              label,
              latitude: parseFloat(r.lat),
              longitude: parseFloat(r.lon),
              county: parts.find((p: string) => p.toLowerCase().includes("county"))?.trim() || "Nairobi County",
            };
          });

          const combined = [...localFiltered];
          for (const item of mappedApi) {
            if (!combined.some((c) => c.label.toLowerCase() === item.label.toLowerCase())) {
              combined.push(item);
            }
          }
          setSearchResults(combined);
        } else {
          setSearchResults(localFiltered);
        }
      } catch {
        setSearchResults(localFiltered);
      } finally {
        setSearching(false);
      }
    }, 300);
  };

  const calculateFeeForCoords = async (lat: number, lng: number, label: string) => {
    try {
      const pickup = await resolveVendorPickup(cartItems.map((i) => i.product_id));
      if (!pickup) return { fee: 200 };
      const res = await fetchDeliveryEstimate({
        pickup: { lat: pickup.lat, lng: pickup.lng, address: pickup.address },
        dropoff: { lat, lng, address: label },
        vendorId: pickup.vendorId,
      });
      return { fee: res.fee || 200, estimateId: res.estimateId };
    } catch {
      return { fee: 200 };
    }
  };

  const useCurrentLocation = async () => {
    setLocationMode("current");
    setLocating(true);
    if (!navigator.geolocation) {
      toast({
        title: "Geolocation not supported",
        description: "Your browser does not support GPS location.",
        variant: "destructive",
      });
      setLocating(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const label = "Current Location";
        const { fee, estimateId } = await calculateFeeForCoords(lat, lng, label);

        setSelectedLocation({
          label,
          latitude: lat,
          longitude: lng,
          county: "Nairobi County",
          fee,
          estimateId,
        });

        setLocating(false);
        setStep("confirm");
      },
      (err) => {
        toast({
          title: "Location error",
          description: err.message || "Could not fetch GPS location.",
          variant: "destructive",
        });
        setLocating(false);
      }
    );
  };

  const pickPlace = async (p: PlaceItem) => {
    setLocating(true);
    const { fee, estimateId } = await calculateFeeForCoords(p.latitude, p.longitude, p.label);
    setSelectedLocation({
      label: p.label,
      latitude: p.latitude,
      longitude: p.longitude,
      county: p.county || "Nairobi County",
      fee,
      estimateId,
    });
    setLocating(false);
    setStep("confirm");
  };

  const toggleNote = (note: string) => {
    setActiveNotes((prev) =>
      prev.includes(note) ? prev.filter((n) => n !== note) : [...prev, note]
    );
  };

  const handleCreateAndPay = async () => {
    if (!selectedLocation || !user?.id) return;
    setPaying(true);

    const fullNotes = [
      ...activeNotes,
      customInstructions.trim() ? `Instructions: ${customInstructions.trim()}` : "",
    ]
      .filter(Boolean)
      .join(" | ");

    const shippingAddress = {
      street: selectedLocation.label,
      city: selectedLocation.county,
      state: selectedLocation.county,
      zip: "00100",
      country: "Kenya",
    };

    try {
      const order = await OrderService.createOrder(user.id, {
        items: cartItems.map((item) => ({
          product_id: item.product_id,
          quantity: item.quantity,
          unit_price: item.product.price,
        })),
        subtotal,
        total_amount: grandTotal,
        shipping_address: shippingAddress,
        billing_address: shippingAddress,
        customer_email: user.email || "",
        customer_phone: user.phone_number || "",
        notes: fullNotes,
        payment_method: "pesapal",
        delivery_type: "delivery",
        delivery_location_lat: selectedLocation.latitude,
        delivery_location_lng: selectedLocation.longitude,
        delivery_location_address: selectedLocation.label,
        delivery_estimate_id: selectedLocation.estimateId || null,
        delivery_fee: selectedLocation.fee,
      } as any);

      setOrderId(order.id);
      setOrderNumber(order.order_number);
      setShowPesaPal(true);
    } catch (err: any) {
      console.error("[website checkout] Order creation error", err);
      toast({
        title: "Could not create order",
        description: err?.message || "Please check your connection and try again.",
        variant: "destructive",
      });
      setPaying(false);
    }
  };

  const handlePaymentSuccess = async (tx: { transaction_id: string; provider: string }) => {
    if (!orderId) return;
    try {
      await OrderService.updateOrderStatus(orderId, {
        order_id: orderId,
        status: "paid",
        notes: `Payment confirmed via ${tx.provider}. Transaction ID: ${tx.transaction_id}`,
      });

      setShowPesaPal(false);
      setPaying(false);
      setStep("success");
      playCheckoutSuccess();
      await onOrderComplete();
    } catch (err) {
      console.error("[website checkout] Order status update error", err);
      setShowPesaPal(false);
      setPaying(false);
      setStep("success");
      await onOrderComplete();
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto">
        <div className="relative w-full max-w-xl rounded-2xl border border-slate-200 dark:border-border bg-white dark:bg-card p-5 sm:p-7 shadow-2xl max-h-[92vh] overflow-y-auto text-slate-900 dark:text-foreground">
          {/* Close Header */}
          <button
            onClick={onClose}
            className="absolute right-4 top-4 rounded-full p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>

          {/* Progress Header */}
          {step !== "success" && (
            <ProgressBar
              step={step}
              onBack={() => {
                if (step === "confirm") setStep("location");
                if (step === "instructions") setStep("confirm");
                if (step === "payment") setStep("instructions");
              }}
            />
          )}

          {/* Step 1: Location */}
          {step === "location" && (
            <LocationStep
              locationMode={locationMode}
              setLocationMode={setLocationMode}
              locating={locating}
              useCurrentLocation={useCurrentLocation}
              query={query}
              handleSearchChange={handleSearchChange}
              searchResults={searchResults}
              searching={searching}
              pickPlace={pickPlace}
            />
          )}

          {/* Step 2: Confirm */}
          {step === "confirm" && selectedLocation && (
            <ConfirmStep
              selected={selectedLocation}
              formatPrice={formatPrice}
              onChangeLocation={() => setStep("location")}
              onNext={() => setStep("instructions")}
            />
          )}

          {/* Step 3: Instructions */}
          {step === "instructions" && (
            <InstructionsStep
              instructions={customInstructions}
              setInstructions={setCustomInstructions}
              activeNotes={activeNotes}
              toggleNote={toggleNote}
              onNext={() => setStep("payment")}
            />
          )}

          {/* Step 4: Payment */}
          {step === "payment" && (
            <PaymentStep
              subtotal={subtotal}
              itemCount={totalItemCount}
              deliveryFee={deliveryFee}
              total={grandTotal}
              paying={paying}
              formatPrice={formatPrice}
              onPay={handleCreateAndPay}
            />
          )}

          {/* Step 5: Success */}
          {step === "success" && (
            <>
              <SuccessStep
                orderNumber={orderNumber || orderId || "MP-SUCCESS"}
                total={grandTotal}
                formatPrice={formatPrice}
                onTrack={() => {
                  onClose();
                  navigate("/my-orders");
                }}
                onContinue={() => {
                  setShowRating(true);
                }}
              />

              {showRating && (
                <div className="mt-6 border-t border-slate-200 dark:border-border pt-4">
                  <ShoppingExperienceRating
                    orderId={orderId || undefined}
                    userId={user?.id}
                    onCompleted={() => onClose()}
                  />
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Real PesaPal Gateway Modal */}
      {user?.id && (
        <PesaPalPayment
          open={showPesaPal}
          onOpenChange={(op) => {
            setShowPesaPal(op);
            if (!op) setPaying(false);
          }}
          userId={user.id}
          amount={grandTotal}
          currency="KES"
          orderId={orderId || undefined}
          description={`MyPlug Order #${orderNumber || ""}`}
          email={user.email}
          phoneNumber={user.phone_number}
          onSuccess={handlePaymentSuccess}
          onFailure={() => {
            setShowPesaPal(false);
            setPaying(false);
            toast({
              title: "Payment Failed",
              description: "Your payment was not completed. Please try again.",
              variant: "destructive",
            });
          }}
        />
      )}
    </>
  );
};

export default CheckoutModal;

function ProgressBar({ step, onBack }: { step: string; onBack: () => void }) {
  const order = ["location", "confirm", "instructions", "payment"];
  const labels: Record<string, string> = {
    location: "Location",
    confirm: "Confirm",
    instructions: "Instructions",
    payment: "Payment",
  };
  const idx = order.indexOf(step);

  return (
    <div className="mb-6">
      <div className="mb-2 flex items-center gap-2">
        {idx > 0 && (
          <button
            onClick={onBack}
            className="rounded-full p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
        )}
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Step {idx + 1} of {order.length} — {labels[step]}
        </span>
      </div>
      <div className="flex gap-1.5">
        {order.map((s, i) => (
          <div
            key={s}
            className="h-1.5 flex-1 rounded-full transition-all"
            style={{ backgroundColor: i <= idx ? ORANGE : "var(--border-subtle, #EFE7DD)" }}
          />
        ))}
      </div>
    </div>
  );
}

function LocationStep({
  locationMode,
  setLocationMode,
  locating,
  useCurrentLocation,
  query,
  handleSearchChange,
  searchResults,
  searching,
  pickPlace,
}: {
  locationMode: string | null;
  setLocationMode: (m: "current" | "search") => void;
  locating: boolean;
  useCurrentLocation: () => void;
  query: string;
  handleSearchChange: (t: string) => void;
  searchResults: PlaceItem[];
  searching: boolean;
  pickPlace: (p: PlaceItem) => void;
}) {
  return (
    <div className="space-y-5">
      <h3 className="text-2xl font-bold text-slate-900 dark:text-foreground">Where should we deliver?</h3>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={useCurrentLocation}
          disabled={locating}
          className={`flex items-center gap-3 rounded-xl border-2 p-4 text-left transition-all ${
            locationMode === "current"
              ? "border-[#FF6A00] bg-orange-500/10 dark:bg-orange-950/30"
              : "border-slate-200 dark:border-border bg-white dark:bg-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800"
          }`}
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FF6A00] text-white shrink-0">
            {locating ? <Loader2 className="h-5 w-5 animate-spin" /> : <Navigation className="h-5 w-5" />}
          </span>
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-foreground">Use current location</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">{locating ? "Locating you…" : "Fastest option via GPS"}</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setLocationMode("search")}
          className={`flex items-center gap-3 rounded-xl border-2 p-4 text-left transition-all ${
            locationMode === "search"
              ? "border-[#FF6A00] bg-orange-500/10 dark:bg-orange-950/30"
              : "border-slate-200 dark:border-border bg-white dark:bg-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800"
          }`}
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#12294B] dark:bg-slate-700 text-white shrink-0">
            <Search className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-foreground">Choose another location</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Search on the map</p>
          </div>
        </button>
      </div>

      {locationMode === "search" && (
        <div className="space-y-3 pt-2">
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-border px-3.5 py-3 bg-slate-50 dark:bg-muted/40">
            <Search className="h-4 w-4 text-slate-400 shrink-0" />
            <input
              autoFocus
              value={query}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Search area, estate, or landmark…"
              className="flex-1 bg-transparent text-sm focus:outline-none text-slate-900 dark:text-foreground placeholder:text-slate-400"
            />
            {searching && <Loader2 className="h-4 w-4 animate-spin text-[#FF6A00]" />}
          </div>

          <div className="flex items-start gap-2 rounded-xl bg-orange-500/10 dark:bg-orange-950/30 p-3">
            <Navigation className="mt-0.5 h-4 w-4 text-[#FF6A00] shrink-0" />
            <p className="text-xs leading-snug text-orange-700 dark:text-orange-300">
              Pick the landmark or place nearest to the delivery address — it doesn't need to be exact.
              Our rider will call the recipient once they arrive there.
            </p>
          </div>

          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {searchResults.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => pickPlace(p)}
                className="flex w-full items-center justify-between rounded-xl border border-slate-200 dark:border-border p-3.5 text-left transition-all hover:border-[#FF6A00] hover:bg-slate-50 dark:hover:bg-slate-800/80"
              >
                <span className="flex items-center gap-2.5 text-sm font-medium text-slate-900 dark:text-foreground">
                  <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
                  {p.label}
                </span>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </button>
            ))}
            {searchResults.length === 0 && (
              <p className="py-4 text-center text-sm text-slate-500 dark:text-slate-400">No matches — try a different search.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ConfirmStep({
  selected,
  formatPrice,
  onChangeLocation,
  onNext,
}: {
  selected: { label: string; fee: number };
  formatPrice: (val: number) => string;
  onChangeLocation: () => void;
  onNext: () => void;
}) {
  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-2xl font-bold text-slate-900 dark:text-foreground">Confirm delivery details</h3>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Here's where your order is headed.</p>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-border bg-slate-50 dark:bg-muted/30 p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <MapPin className="mt-0.5 h-5 w-5 text-[#FF6A00] shrink-0" />
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-foreground">{selected.label}</p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Delivery address</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onChangeLocation}
            className="flex items-center gap-1 text-xs font-semibold text-[#FF6A00] hover:underline shrink-0"
          >
            <Edit2 className="h-3.5 w-3.5" /> Change
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4 border-t border-slate-200 dark:border-border pt-4">
          <div className="flex items-center gap-2.5">
            <Truck className="h-4 w-4 text-[#0F6E56] dark:text-emerald-400 shrink-0" />
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Delivery fee</p>
              <p className="text-sm font-semibold text-slate-900 dark:text-foreground">{formatPrice(selected.fee)}</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <Clock className="h-4 w-4 text-[#0F6E56] dark:text-emerald-400 shrink-0" />
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Estimated time</p>
              <p className="text-sm font-semibold text-slate-900 dark:text-foreground">{DELIVERY_WINDOW}</p>
            </div>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={onNext}
        className="flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-sm font-semibold text-white bg-[#FF6A00] hover:bg-[#E05D00] shadow-md transition-all"
      >
        Continue <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}

function InstructionsStep({
  instructions,
  setInstructions,
  activeNotes,
  toggleNote,
  onNext,
}: {
  instructions: string;
  setInstructions: (s: string) => void;
  activeNotes: string[];
  toggleNote: (n: string) => void;
  onNext: () => void;
}) {
  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-2xl font-bold text-slate-900 dark:text-foreground">Order Notes & Inquiries</h3>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Add any additional message, delivery instructions, or questions. Our support admins and riders will review your note.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {QUICK_NOTES.map((note) => {
          const active = activeNotes.includes(note);
          return (
            <button
              key={note}
              type="button"
              onClick={() => toggleNote(note)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all ${
                active
                  ? "border-[#0F6E56] bg-[#0F6E56] text-white"
                  : "border-slate-200 dark:border-border bg-slate-50 dark:bg-muted/40 text-slate-700 dark:text-slate-300 hover:bg-slate-100"
              }`}
            >
              {note}
            </button>
          );
        })}
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-border p-3.5 bg-slate-50 dark:bg-muted/40">
        <MessageSquare className="mt-1 h-4 w-4 text-slate-400 shrink-0" />
        <textarea
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          rows={3}
          placeholder="Type any additional message, special requests, or delivery inquiries..."
          className="w-full resize-none bg-transparent text-sm focus:outline-none text-slate-900 dark:text-foreground placeholder:text-slate-400"
        />
      </div>

      <button
        type="button"
        onClick={onNext}
        className="flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-sm font-semibold text-white bg-[#FF6A00] hover:bg-[#E05D00] shadow-md transition-all"
      >
        Proceed to payment <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}

function PaymentStep({
  subtotal,
  itemCount,
  deliveryFee,
  total,
  paying,
  formatPrice,
  onPay,
}: {
  subtotal: number;
  itemCount: number;
  deliveryFee: number;
  total: number;
  paying: boolean;
  formatPrice: (v: number) => string;
  onPay: () => void;
}) {
  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-2xl font-bold text-slate-900 dark:text-foreground">Payment</h3>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Review your order, then pay securely with Pesapal.</p>
      </div>

      <div className="space-y-2.5 rounded-xl border border-slate-200 dark:border-border bg-slate-50 dark:bg-muted/30 p-4 text-sm">
        <div className="flex justify-between text-slate-600 dark:text-slate-400">
          <span>Subtotal ({itemCount} items)</span>
          <span className="text-slate-900 dark:text-foreground font-medium">{formatPrice(subtotal)}</span>
        </div>
        <div className="flex justify-between text-slate-600 dark:text-slate-400">
          <span>Delivery fee</span>
          <span className="text-slate-900 dark:text-foreground font-medium">{formatPrice(deliveryFee)}</span>
        </div>
        <div className="flex justify-between border-t border-slate-200 dark:border-border pt-2.5 font-bold text-base">
          <span className="text-slate-900 dark:text-foreground">Total</span>
          <span className="text-[#FF6A00]">{formatPrice(total)}</span>
        </div>
      </div>

      {!paying ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-border p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-900 dark:text-foreground">Pesapal Secure Checkout</span>
              <ShieldCheck className="h-4 w-4 text-[#0F6E56] dark:text-emerald-400" />
            </div>
            <div className="flex flex-wrap gap-2">
              <span className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-border px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                <CreditCard className="h-4 w-4" /> Card
              </span>
              <span className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-border px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                <Smartphone className="h-4 w-4" /> M-Pesa / Airtel Money
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              You'll choose your exact payment method inside the Pesapal gateway that opens next.
            </p>
          </div>

          <button
            type="button"
            onClick={onPay}
            className="flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-sm font-semibold text-white bg-[#0F6E56] hover:bg-[#0B5442] shadow-md transition-all"
          >
            Pay {formatPrice(total)}
          </button>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center gap-3 py-8 text-center">
          <Loader2 className="h-10 w-10 animate-spin text-[#FF6A00]" />
          <p className="text-sm font-medium text-slate-900 dark:text-foreground">Waiting for Pesapal to confirm your payment…</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">Don't close this window.</p>
        </div>
      )}
    </div>
  );
}

function SuccessStep({
  orderNumber,
  total,
  formatPrice,
  onTrack,
  onContinue,
}: {
  orderNumber: string;
  total: number;
  formatPrice: (v: number) => string;
  onTrack: () => void;
  onContinue: () => void;
}) {
  return (
    <div className="flex flex-col items-center py-4 text-center space-y-4">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-[#0F6E56] dark:text-emerald-400">
        <CheckCircle2 className="h-9 w-9" />
      </span>
      <div>
        <h3 className="text-2xl font-bold text-slate-900 dark:text-foreground">Order successful!</h3>
        <p className="mt-1 max-w-xs text-sm text-slate-500 dark:text-slate-400 mx-auto">
          Your payment of {formatPrice(total)} went through. We'll notify you the moment your rider is on the way.
        </p>
      </div>

      <div className="w-full rounded-xl border border-slate-200 dark:border-border bg-slate-50 dark:bg-muted/30 p-4">
        <div className="flex items-center justify-between text-sm">
          <span className="text-slate-500 dark:text-slate-400">Order ID</span>
          <span className="font-semibold text-slate-900 dark:text-foreground">{orderNumber}</span>
        </div>
      </div>

      <div className="flex w-full flex-col gap-2.5 sm:flex-row pt-2">
        <button
          type="button"
          onClick={onTrack}
          className="flex flex-1 items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold text-white bg-[#FF6A00] hover:bg-[#E05D00] shadow-md transition-all"
        >
          <Package className="h-4 w-4" /> Track order
        </button>
        <button
          type="button"
          onClick={onContinue}
          className="flex-1 rounded-full py-3 text-sm font-semibold text-white bg-[#12294B] dark:bg-slate-800 hover:bg-[#0A182E] transition-all"
        >
          Continue shopping
        </button>
      </div>
    </div>
  );
}
