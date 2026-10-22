// @ts-nocheck
import { accountRecipientName, validateRecipientName, courierInstructions } from "@/lib/orderRecipient";
import { RecipientNameInput, PackagingInstructionsInput } from "@/components/checkout/OrderRecipientFields";
import DeliveryHoursNotice from "@/components/checkout/DeliveryHoursNotice";
import { rememberCheckoutCart } from "@/lib/checkoutCartSnapshot";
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
  Sparkles,
  Home,
  Briefcase,
  Gift
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { OrderService } from "@/services/orderService";
import { DeliveryService, determineCourierPartner, CarrierDetails } from "@/services/deliveryService";
import { AddressService, addressToPickedLocation } from "@/services/addressService";
import { getCurrentPosition, reverseGeocode } from "@/services/geolocationService";
import PesaPalPayment from "@/components/payments/PesaPalPayment";
import { CartItemWithProduct } from "@/types/order";
import { CustomerAddress, PickedLocation } from "@/types/delivery";
import { useUISound } from "@/contexts/SoundContext";
import ShoppingExperienceRating from "@/components/checkout/ShoppingExperienceRating";
import { useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { KENYA_REST_OF_COUNTRY, SUPPORTED_INTERNATIONAL_COUNTRIES, KenyaCountyData, KenyaTown } from "@/data/dhlLocations";
import { Globe, Compass } from "lucide-react";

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

const KENYA_POPULAR_PLACES: PlaceItem[] = [
  { id: "1", label: "Westlands, Nairobi", latitude: -1.265, longitude: 36.804, county: "Nairobi County" },
  { id: "2", label: "Kilimani / Kileleshwa, Nairobi", latitude: -1.290, longitude: 36.786, county: "Nairobi County" },
  { id: "3", label: "CBD & Downtown, Nairobi", latitude: -1.286, longitude: 36.817, county: "Nairobi County" },
  { id: "4", label: "Karen / Langata, Nairobi", latitude: -1.320, longitude: 36.705, county: "Nairobi County" },
  { id: "5", label: "Lavington / Hurlingham, Nairobi", latitude: -1.278, longitude: 36.768, county: "Nairobi County" },
  { id: "6", label: "Thika Road & Roysambu, Nairobi", latitude: -1.220, longitude: 36.880, county: "Nairobi County" },
  { id: "7", label: "South B / South C, Nairobi", latitude: -1.312, longitude: 36.833, county: "Nairobi County" },
  { id: "8", label: "Eastleigh / Parklands, Nairobi", latitude: -1.275, longitude: 36.845, county: "Nairobi County" },
  { id: "9", label: "Thika Town / Kiambu", latitude: -1.033, longitude: 37.069, county: "Kiambu County" },
  { id: "10", label: "Nakuru Town / Milimani", latitude: -0.283, longitude: 36.066, county: "Nakuru County" },
  { id: "11", label: "Mombasa Island & Nyali", latitude: -4.030, longitude: 39.700, county: "Mombasa County" },
  { id: "12", label: "Kisumu CBD & Milimani", latitude: -0.102, longitude: 34.752, county: "Kisumu County" },
  { id: "13", label: "Eldoret Town, Uasin Gishu", latitude: 0.514, longitude: 35.269, county: "Uasin Gishu County" },
  { id: "14", label: "Machakos Town, Machakos", latitude: -1.517, longitude: 37.263, county: "Machakos County" },
  { id: "15", label: "Nanyuki Town, Laikipia", latitude: 0.016, longitude: 37.072, county: "Laikipia County" },
];

const QUICK_NOTES = ["Call on arrival", "Leave at the gate", "Hand to security", "Ring the doorbell", "Deliver during business hours"];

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
  const [deliveryZone, setDeliveryZone] = useState<"nairobi" | "rest_of_kenya" | "international" | null>(null);
  const [selectedCounty, setSelectedCounty] = useState<string>("");
  const [selectedTown, setSelectedTown] = useState<string>("");
  const [streetBuilding, setStreetBuilding] = useState<string>("");
  const [selectedCountry, setSelectedCountry] = useState<string>("US");
  const [intlCity, setIntlCity] = useState<string>("");
  const [intlState, setIntlState] = useState<string>("");
  const [intlZip, setIntlZip] = useState<string>("");
  const [intlAddress, setIntlAddress] = useState<string>("");
  const [locationMode, setLocationMode] = useState<"current" | "search" | "saved" | null>(null);
  const [query, setQuery] = useState("");
  const [selectedLocation, setSelectedLocation] = useState<{
    label: string;
    latitude: number;
    longitude: number;
    county: string;
    fee: number;
    carrier: CarrierDetails;
  } | null>(null);
  const [locating, setLocating] = useState(false);
  const [customInstructions, setCustomInstructions] = useState("");
  const [recipientName, setRecipientName] = useState(accountRecipientName(user));
  const [packagingInstructions, setPackagingInstructions] = useState("");
  const [isGift, setIsGift] = useState(false);
  const [activeNotes, setActiveNotes] = useState<string[]>([]);
  const [paying, setPaying] = useState(false);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [orderNumber, setOrderNumber] = useState<string | null>(null);
  const [orderTotal, setOrderTotal] = useState<number | null>(null);
  const [estimateIds, setEstimateIds] = useState<string[]>([]);
  const [showPesaPal, setShowPesaPal] = useState(false);
  const [searchResults, setSearchResults] = useState<PlaceItem[]>(KENYA_POPULAR_PLACES);
  const [searching, setSearching] = useState(false);
  const [showRating, setShowRating] = useState(false);
  const [savedAddresses, setSavedAddresses] = useState<CustomerAddress[]>([]);
  const [loadingAddresses, setLoadingAddresses] = useState(false);
  const debounceRef = useRef<any>(null);
  const quoteRequestRef = useRef(0);
  const cartSignature = JSON.stringify(cartItems.map(item => [item.product_id, item.quantity, item.product?.price, item.product?.vendor_id]));

  const subtotal = cartItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const totalItemCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const deliveryFee = selectedLocation?.fee ?? 0;
  const grandTotal = subtotal + deliveryFee;

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("en-KE", {
      style: "currency",
      currency: "KES",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(price);
  };

  // Reset modal state when opened & load saved addresses
  useEffect(() => {
    if (isOpen) {
      setStep("location");
      setDeliveryZone(null);
      setSelectedCounty("");
      setSelectedTown("");
      setStreetBuilding("");
      setSelectedCountry("US");
      setIntlCity("");
      setIntlState("");
      setIntlZip("");
      setIntlAddress("");
      setLocationMode(null);
      setQuery("");
      setSelectedLocation(null);
      setCustomInstructions("");
      setRecipientName(accountRecipientName(user));
      setPackagingInstructions("");
      setActiveNotes([]);
      setIsGift(false);
      setPaying(false);
      setOrderId(null);
      setOrderNumber(null);
      setOrderTotal(null);
      setEstimateIds([]);
      setShowPesaPal(false);
      setShowRating(false);

      if (user?.id) {
        setLoadingAddresses(true);
        AddressService.list(user.id)
          .then((addrs) => {
            setSavedAddresses(addrs);
            if (addrs && addrs.length > 0) {
              setLocationMode("saved");
            }
          })
          .catch(() => { setSavedAddresses([]); toast({ title: "Saved addresses unavailable", description: "Search for your location or use current location." }); })
          .finally(() => setLoadingAddresses(false));
      }
    }
  }, [isOpen, user?.id]);

  // A different cart needs fresh vendor quotes; ignore requests from a closed checkout.
  useEffect(() => {
    quoteRequestRef.current += 1;
    if (step !== 'success') {
      setSelectedLocation(null);
      setEstimateIds([]);
      setOrderId(null);
      setOrderTotal(null);
      setShowPesaPal(false);
      setPaying(false);
      setLocating(false);
      setStep('location');
    }
    return () => { quoteRequestRef.current += 1; };
  }, [cartSignature, isOpen, user?.id]);

  // Live Location Search (Local + OpenStreetMap Nominatim API for Kenya)
  const handleSearchChange = (text: string) => {
    setQuery(text);
    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (!text || text.trim().length < 2) {
      setSearchResults(KENYA_POPULAR_PLACES);
      return;
    }

    const localFiltered = KENYA_POPULAR_PLACES.filter((p) =>
      p.label.toLowerCase().includes(text.toLowerCase()) || (p.county && p.county.toLowerCase().includes(text.toLowerCase()))
    );

    debounceRef.current = setTimeout(async () => {
      setSearching(true);
      try {
        const response = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(text)}&countrycodes=ke&limit=6`
        );
        if (response.ok) {
          const apiResults = await response.json();
          const mappedApi: PlaceItem[] = apiResults.map((r: any) => {
            const parts = (r.display_name || "").split(",");
            const label = parts.slice(0, 3).join(", ").trim() || text;
            const countyPart = parts.find((p: string) => p.toLowerCase().includes("county"))?.trim();
            return {
              id: String(r.place_id || Math.random()),
              label,
              latitude: parseFloat(r.lat),
              longitude: parseFloat(r.lon),
              county: countyPart || (label.toLowerCase().includes("nairobi") ? "Nairobi County" : "Kenya"),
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

  /** Queries real LittleCab estimate and routes to LittleCab or DHL Express */
  const calculateFeeForCoords = async (
    lat: number, 
    lng: number, 
    label: string, 
    countyHint?: string,
    zoneOverride?: "nairobi" | "rest_of_kenya" | "international"
  ): Promise<{ fee: number; estimateIds: string[]; carrier: CarrierDetails }> => {
    try {
      if (!cartItems.length || cartItems.some((item: any) => !item.product?.vendor_id)) throw new Error('Refresh your cart: a vendor is missing.');
      const vendorIds = Array.from(
        new Set(cartItems.map((i: any) => i.product?.vendor_id).filter(Boolean))
      ) as string[];

      const loc: PickedLocation = {
        address: label,
        latitude: lat,
        longitude: lng,
        source: "MANUAL",
      };

      const res = await DeliveryService.estimateCart({
        vendorIds,
        dropoff: loc,
      });

      const ids = Object.values(res.perVendor).map((e) => e.estimateId).filter(Boolean);
      const forcedPartner = (zoneOverride === "rest_of_kenya" || zoneOverride === "international") ? "dhl" : res.courierPartner;
      const carrier = determineCourierPartner(res.total, countyHint, label, forcedPartner);
      const quoteTiming = Object.values(res.perVendor).find(estimate => estimate.etaMessage)?.etaMessage;
      if (quoteTiming && !res.mixedCouriers) carrier.estimatedTime = quoteTiming;

      if (zoneOverride === "international") {
        carrier.name = "International Express Delivery";
        carrier.tagline = "International express air courier";
        carrier.estimatedTime = "3–5 business days";
      } else if (zoneOverride === "rest_of_kenya") {
        carrier.name = "Inter-County Doorstep Delivery";
        carrier.tagline = "Door-to-door domestic courier";
        carrier.estimatedTime = "1–2 business days";
      }

      return {
        fee: res.total,
        estimateIds: ids,
        carrier: res.mixedCouriers ? { ...carrier, name: "Direct Dispatch + Courier (separate parcels)", estimatedTime: "Arrival dates confirmed per parcel" } : carrier,
      };
    } catch (error) {
      throw error;
    }
  };

  const useCurrentLocation = async () => {
    const request = ++quoteRequestRef.current;
    setSelectedLocation(null);
    setEstimateIds([]);
    setLocationMode("current");
    setLocating(true);
    try {
      const gps = await getCurrentPosition();
      if (gps.lowAccuracy) throw new Error("GPS is not precise enough. Search for your delivery address or landmark instead.");
      const geo = await reverseGeocode(gps.latitude, gps.longitude);
      const { fee, estimateIds: ids, carrier } = await calculateFeeForCoords(gps.latitude, gps.longitude, geo.address);
      if (request !== quoteRequestRef.current) return;

      setSelectedLocation({
        label: geo.address,
        latitude: gps.latitude,
        longitude: gps.longitude,
        county: geo.address,
        fee,
        carrier,
      });
      setEstimateIds(ids);
      setStep("confirm");
    } catch (e: any) {
      if (request !== quoteRequestRef.current) return;
      toast({
        title: "Location Access",
        description: e?.message || "Could not retrieve GPS location. You can search your estate or town below.",
        variant: "destructive",
      });
      setLocationMode("search");
    } finally {
      if (request === quoteRequestRef.current) setLocating(false);
    }
  };

  const pickPlace = async (p: PlaceItem) => {
    const request = ++quoteRequestRef.current;
    setSelectedLocation(null);
    setEstimateIds([]);
    setLocating(true);
    try {
      const { fee, estimateIds: ids, carrier } = await calculateFeeForCoords(p.latitude, p.longitude, p.label, p.county);
      if (request !== quoteRequestRef.current) return;
      setSelectedLocation({
        label: p.label,
        latitude: p.latitude,
        longitude: p.longitude,
        county: p.county || p.label,
        fee,
        carrier,
      });
      setEstimateIds(ids);
      setStep("confirm");
    } catch (error: any) {
      if (request !== quoteRequestRef.current) return;
      toast({
        title: "Delivery quote unavailable",
        description: error?.message || "Please try again to get a delivery price.",
        variant: "destructive",
      });
    } finally {
      if (request === quoteRequestRef.current) setLocating(false);
    }
  };

  const pickSavedAddress = async (addr: CustomerAddress) => {
    const request = ++quoteRequestRef.current;
    setSelectedLocation(null);
    setEstimateIds([]);
    const picked = addressToPickedLocation(addr);
    if (!picked) {
      toast({
        title: "Incomplete Address",
        description: "Please select or search your address on the map.",
        variant: "destructive",
      });
      return;
    }
    setLocating(true);
    try {
      const { fee, estimateIds: ids, carrier } = await calculateFeeForCoords(picked.latitude, picked.longitude, picked.address, addr.county);
      if (request !== quoteRequestRef.current) return;
      setSelectedLocation({
        label: picked.address,
        latitude: picked.latitude,
        longitude: picked.longitude,
        county: addr.county || picked.address,
        fee,
        carrier,
      });
      setEstimateIds(ids);
      setStep("confirm");
    } catch (error: any) {
      if (request !== quoteRequestRef.current) return;
      toast({
        title: "Delivery quote unavailable",
        description: error?.message || "Please try again to get a delivery price.",
        variant: "destructive",
      });
    } finally {
      if (request === quoteRequestRef.current) setLocating(false);
    }
  };

  const confirmKenyaRestLocation = async () => {
    if (!selectedCounty || !selectedTown) {
      toast({ title: "Select town", description: "Please choose your county and town.", variant: "destructive" });
      return;
    }
    const countyObj = KENYA_REST_OF_COUNTRY.find(c => c.county === selectedCounty);
    const townObj = countyObj?.towns.find(t => t.name === selectedTown);
    if (!townObj) return;

    const fullLabel = [streetBuilding.trim(), townObj.name, selectedCounty, `Postal Code ${townObj.postalCode}`].filter(Boolean).join(", ");
    const request = ++quoteRequestRef.current;
    setSelectedLocation(null);
    setEstimateIds([]);
    setLocating(true);
    try {
      const { fee, estimateIds: ids, carrier } = await calculateFeeForCoords(
        townObj.latitude, 
        townObj.longitude, 
        fullLabel, 
        selectedCounty,
        "rest_of_kenya"
      );
      if (request !== quoteRequestRef.current) return;
      setSelectedLocation({
        label: fullLabel,
        latitude: townObj.latitude,
        longitude: townObj.longitude,
        county: selectedCounty,
        fee,
        carrier,
      });
      setEstimateIds(ids);
      setStep("confirm");
    } catch (error: any) {
      if (request !== quoteRequestRef.current) return;
      toast({
        title: "Delivery quote unavailable",
        description: error?.message || "Could not retrieve delivery rate. Please try again.",
        variant: "destructive",
      });
    } finally {
      if (request === quoteRequestRef.current) setLocating(false);
    }
  };

  const confirmInternationalLocation = async () => {
    if (!selectedCountry || !intlCity.trim() || !intlAddress.trim()) {
      toast({ title: "Incomplete Address", description: "Please enter your country, city, and street address.", variant: "destructive" });
      return;
    }
    const countryObj = SUPPORTED_INTERNATIONAL_COUNTRIES.find(c => c.code === selectedCountry) || { name: selectedCountry, code: selectedCountry };
    const fullLabel = [intlAddress.trim(), intlCity.trim(), intlState.trim(), intlZip.trim(), countryObj.name].filter(Boolean).join(", ");
    
    // We use a representative coordinate (0, 0 or default vendor offset) since DHL international rates by Country/City/Zip
    const request = ++quoteRequestRef.current;
    setSelectedLocation(null);
    setEstimateIds([]);
    setLocating(true);
    try {
      const { fee, estimateIds: ids, carrier } = await calculateFeeForCoords(
        0, 
        0, 
        fullLabel, 
        countryObj.name,
        "international"
      );
      if (request !== quoteRequestRef.current) return;
      setSelectedLocation({
        label: fullLabel,
        latitude: 0,
        longitude: 0,
        county: countryObj.name,
        fee,
        carrier,
      });
      setEstimateIds(ids);
      setStep("confirm");
    } catch (error: any) {
      if (request !== quoteRequestRef.current) return;
      toast({
        title: "Delivery quote unavailable",
        description: error?.message || "Could not retrieve delivery rate. Please try again.",
        variant: "destructive",
      });
    } finally {
      if (request === quoteRequestRef.current) setLocating(false);
    }
  };

  const toggleNote = (note: string) => {
    setActiveNotes((prev) =>
      prev.includes(note) ? prev.filter((n) => n !== note) : [...prev, note]
    );
  };

  const handleCreateAndPay = async () => {
    if (!selectedLocation || !user?.id || locating || paying) return;
    try { validateRecipientName(recipientName); } catch (error) {
      toast({ title: "Recipient name required", description: (error as Error).message, variant: "destructive" });
      return;
    }
    setPaying(true);
    if (orderId) {
      setShowPesaPal(true);
      return;
    }

    const fullNotes = courierInstructions(activeNotes, customInstructions);

    let shippingAddress = {
      street: selectedLocation.label,
      city: selectedLocation.county,
      state: selectedLocation.county,
      zip: "00100",
      country: "Kenya",
    };

    if (deliveryZone === "rest_of_kenya") {
      const countyObj = KENYA_REST_OF_COUNTRY.find((c) => c.county === selectedCounty);
      const townObj = countyObj?.towns.find((t) => t.name === selectedTown);
      shippingAddress = {
        street: streetBuilding.trim() || selectedLocation.label,
        city: selectedTown || selectedLocation.county,
        state: selectedCounty || selectedLocation.county,
        zip: townObj?.postalCode || "00100",
        country: "Kenya",
      };
    } else if (deliveryZone === "international") {
      const countryObj = SUPPORTED_INTERNATIONAL_COUNTRIES.find((c) => c.code === selectedCountry);
      shippingAddress = {
        street: intlAddress.trim() || selectedLocation.label,
        city: intlCity.trim(),
        state: intlState.trim() || intlCity.trim(),
        zip: intlZip.trim() || "00000",
        country: countryObj?.name || selectedCountry || "International",
      };
    }

    try {
      if (!estimateIds.length || !Number.isFinite(selectedLocation.fee) || selectedLocation.fee < 0) throw new Error('Request a saved delivery quote before payment.');
      const order = await OrderService.createOrder(user.id, {
        items: cartItems.map((item) => ({
          product_id: item.product_id,
          quantity: item.quantity,
          unit_price: item.product.price,
        })),
        subtotal,
        total_amount: grandTotal,
        delivery_fee: selectedLocation.fee,
        shipping_address: shippingAddress,
        billing_address: shippingAddress,
        customer_email: user.email || "",
        customer_phone: user.phone_number || "",
        notes: fullNotes,
        recipient_name: validateRecipientName(recipientName),
        delivery_instructions: fullNotes,
        packaging_instructions: packagingInstructions.trim(),
        payment_method: "pesapal",
        delivery_type: selectedLocation.carrier?.isCountrywide ? "countrywide_courier" : "delivery",
        delivery_location_lat: selectedLocation.latitude,
        delivery_location_lng: selectedLocation.longitude,
        delivery_location_address: selectedLocation.label,
        delivery_estimate_id: estimateIds[0] || null,
        delivery_estimate_ids: estimateIds,
        is_gift: isGift,
      });

      if (order?.id) {
        rememberCheckoutCart(order.id, user.id, cartItems);
        setOrderId(order.id);
        setOrderTotal(grandTotal);
        setOrderNumber(order.order_number || `ORD-${order.id.slice(0, 8).toUpperCase()}`);
        setShowPesaPal(true);
      } else {
        throw new Error("Order was not initialized");
      }
    } catch (err: any) {
      console.error("[checkout] Order creation error:", err);
      toast({
        title: "Order Failed",
        description: err.message || "Failed to initialize order. Please try again.",
        variant: "destructive",
      });
      setPaying(false);
    }
  };

  const handlePaymentSuccess = async (tx: { transaction_id: string; provider: string }) => {
    setShowPesaPal(false);
    setPaying(false);
    setStep("success");
    try {
      playCheckoutSuccess();
    } catch (e) {
      console.warn("Sound play error:", e);
    }
    setShowRating(true);
    await onOrderComplete();
  };

  const handlePaymentFailure = () => {
    setShowPesaPal(false);
    setPaying(false);
    toast({
      title: "Payment Not Completed",
      description: "Payment was not completed. You can try again anytime.",
      variant: "destructive",
    });
  };

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto">
        <div className="relative w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-7 shadow-2xl max-h-[92vh] overflow-y-auto text-slate-900 dark:text-white">
          
          {step === "location" && <DeliveryHoursNotice />}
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
              backDisabled={!!orderId || paying}
              onBack={() => {
                if (orderId || paying) return;
                if (step === "confirm") setStep("location");
                if (step === "instructions") setStep("confirm");
                if (step === "payment") setStep("instructions");
              }}
            />
          )}

          {/* STEP 1: LOCATION */}
          {step === "location" && (
            <LocationStep
              deliveryZone={deliveryZone}
              setDeliveryZone={setDeliveryZone}
              selectedCounty={selectedCounty}
              setSelectedCounty={setSelectedCounty}
              selectedTown={selectedTown}
              setSelectedTown={setSelectedTown}
              streetBuilding={streetBuilding}
              setStreetBuilding={setStreetBuilding}
              selectedCountry={selectedCountry}
              setSelectedCountry={setSelectedCountry}
              intlCity={intlCity}
              setIntlCity={setIntlCity}
              intlState={intlState}
              setIntlState={setIntlState}
              intlZip={intlZip}
              setIntlZip={setIntlZip}
              intlAddress={intlAddress}
              setIntlAddress={setIntlAddress}
              confirmKenyaRestLocation={confirmKenyaRestLocation}
              confirmInternationalLocation={confirmInternationalLocation}
              locationMode={locationMode}
              setLocationMode={setLocationMode}
              locating={locating}
              useCurrentLocation={useCurrentLocation}
              query={query}
              handleSearchChange={handleSearchChange}
              searchResults={searchResults}
              searching={searching}
              pickPlace={pickPlace}
              savedAddresses={savedAddresses}
              loadingAddresses={loadingAddresses}
              pickSavedAddress={pickSavedAddress}
            />
          )}

          {/* STEP 2: CONFIRM */}
          {step === "confirm" && selectedLocation && (
            <ConfirmStep
              selected={selectedLocation}
              formatPrice={formatPrice}
              onChangeLocation={() => setStep("location")}
              onNext={() => setStep("instructions")}
            />
          )}

          {/* STEP 3: INSTRUCTIONS & GIFTING */}
          {step === "instructions" && (
            <InstructionsStep
              recipientName={recipientName}
              setRecipientName={setRecipientName}
              packagingInstructions={packagingInstructions}
              setPackagingInstructions={setPackagingInstructions}
              instructions={customInstructions}
              setInstructions={setCustomInstructions}
              isGift={isGift}
              setIsGift={setIsGift}
              activeNotes={activeNotes}
              toggleNote={toggleNote}
              onNext={() => setStep("payment")}
            />
          )}

          {/* STEP 4: PAYMENT REVIEW */}
          {step === "payment" && (
            <PaymentStep
              subtotal={subtotal}
              itemCount={totalItemCount}
              deliveryFee={deliveryFee}
              carrier={selectedLocation?.carrier}
              total={orderTotal ?? grandTotal}
              paying={paying}
              formatPrice={formatPrice}
              onPay={handleCreateAndPay}
            />
          )}

          {/* STEP 5: SUCCESS & TRACKING */}
          {step === "success" && (
            <SuccessStep
              orderNumber={orderNumber || orderId || "MYPLUG-ORDER"}
              total={orderTotal ?? grandTotal}
              formatPrice={formatPrice}
              carrier={selectedLocation?.carrier}
              showRating={showRating}
              orderId={orderId}
              onTrack={() => {
                onClose();
                navigate("/my-orders");
              }}
              onContinue={() => {
                onClose();
                navigate("/shop");
              }}
            />
          )}
        </div>
      </div>

      {/* PesaPal Payment Modal */}
      {user?.id && orderId && (
        <PesaPalPayment
          key={orderId}
          open={showPesaPal}
          onOpenChange={(op) => {
            setShowPesaPal(op);
            if (!op) setPaying(false);
          }}
          userId={user.id}
          amount={orderTotal ?? grandTotal}
          currency="KES"
          orderId={orderId || undefined}
          description={`MyPlug Order #${orderNumber || ""}`}
          email={user.email}
          phoneNumber={user.phone_number}
          firstName={user.first_name || user.user_metadata?.first_name || "Customer"}
          lastName={user.last_name || user.user_metadata?.last_name || ""}
          onSuccess={handlePaymentSuccess}
          onFailure={handlePaymentFailure}
        />
      )}
    </>
  );
};

function ProgressBar({ step, onBack, backDisabled = false }: { step: string; onBack: () => void; backDisabled?: boolean }) {
  const order = ["location", "confirm", "instructions", "payment"];
  const labels: Record<string, string> = {
    location: "Location",
    confirm: "Courier & Route",
    instructions: "Instructions",
    payment: "Payment",
  };
  const idx = order.indexOf(step);

  return (
    <div className="mb-6">
      <div className="mb-2 flex items-center gap-2">
        {idx > 0 && !backDisabled && (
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
            className="h-1.5 flex-1 rounded-full transition-all duration-300"
            style={{ backgroundColor: i <= idx ? ORANGE : "rgba(226, 232, 240, 0.6)" }}
          />
        ))}
      </div>
    </div>
  );
}

function LocationStep({
  deliveryZone,
  setDeliveryZone,
  selectedCounty,
  setSelectedCounty,
  selectedTown,
  setSelectedTown,
  streetBuilding,
  setStreetBuilding,
  selectedCountry,
  setSelectedCountry,
  intlCity,
  setIntlCity,
  intlState,
  setIntlState,
  intlZip,
  setIntlZip,
  intlAddress,
  setIntlAddress,
  confirmKenyaRestLocation,
  confirmInternationalLocation,
  locationMode,
  setLocationMode,
  locating,
  useCurrentLocation,
  query,
  handleSearchChange,
  searchResults,
  searching,
  pickPlace,
  savedAddresses,
  loadingAddresses,
  pickSavedAddress,
}: {
  deliveryZone: "nairobi" | "rest_of_kenya" | "international" | null;
  setDeliveryZone: (z: "nairobi" | "rest_of_kenya" | "international" | null) => void;
  selectedCounty: string;
  setSelectedCounty: (c: string) => void;
  selectedTown: string;
  setSelectedTown: (t: string) => void;
  streetBuilding: string;
  setStreetBuilding: (s: string) => void;
  selectedCountry: string;
  setSelectedCountry: (c: string) => void;
  intlCity: string;
  setIntlCity: (c: string) => void;
  intlState: string;
  setIntlState: (s: string) => void;
  intlZip: string;
  setIntlZip: (z: string) => void;
  intlAddress: string;
  setIntlAddress: (a: string) => void;
  confirmKenyaRestLocation: () => Promise<void>;
  confirmInternationalLocation: () => Promise<void>;
  locationMode: string | null;
  setLocationMode: (m: "current" | "search" | "saved") => void;
  locating: boolean;
  useCurrentLocation: () => void;
  query: string;
  handleSearchChange: (t: string) => void;
  searchResults: PlaceItem[];
  searching: boolean;
  pickPlace: (p: PlaceItem) => void;
  savedAddresses: CustomerAddress[];
  loadingAddresses: boolean;
  pickSavedAddress: (a: CustomerAddress) => void;
}) {
  const currentCountyObj = KENYA_REST_OF_COUNTRY.find(c => c.county === selectedCounty);
  const townsList = currentCountyObj?.towns || [];
  const selectedTownObj = townsList.find(t => t.name === selectedTown);

  // If no zone selected yet, display the 3 Destination Cards
  if (!deliveryZone) {
    return (
      <div className="space-y-4">
        <div>
          <h3 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">Where are you delivering to?</h3>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Choose your delivery destination to view available courier services and rates.
          </p>
        </div>

        <div className="space-y-3 pt-2">
          {/* OPTION 1: NAIROBI & ENVIRONS */}
          <button
            type="button"
            onClick={() => setDeliveryZone("nairobi")}
            className="group flex w-full items-center justify-between rounded-2xl border-2 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/60 p-4 text-left transition-all hover:border-[#FF6A00] hover:bg-orange-50/30 dark:hover:bg-slate-800 shadow-sm"
          >
            <div className="flex items-start gap-3.5">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-100 dark:bg-orange-950/60 text-[#FF6A00] shrink-0 font-bold text-xl">
                🛵
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="font-bold text-slate-900 dark:text-white text-base">Nairobi & Environs</h4>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Nairobi, Kiambu, Rongai, Kitengela, Syokimau, Thika, Ruiru, Ruaka, Ngong
                </p>
                <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 mt-0.5">
                  Deliveries within 24hrs
                </p>
              </div>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 group-hover:bg-[#FF6A00] group-hover:text-white shrink-0 ml-3 transition-colors">
              <ChevronRight className="h-5 w-5" />
            </div>
          </button>

          {/* OPTION 2: REST OF KENYA */}
          <button
            type="button"
            onClick={() => setDeliveryZone("rest_of_kenya")}
            className="group flex w-full items-center justify-between rounded-2xl border-2 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/60 p-4 text-left transition-all hover:border-[#FF6A00] hover:bg-orange-50/30 dark:hover:bg-slate-800 shadow-sm"
          >
            <div className="flex items-start gap-3.5">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 shrink-0 font-bold text-xl">
                📦
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="font-bold text-slate-900 dark:text-white text-base">Rest of Kenya</h4>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Nakuru, Mombasa, Kisumu, Eldoret, Nanyuki, Naivasha, Malindi & other counties
                </p>
                <p className="text-[11px] font-medium text-amber-700 dark:text-amber-400 mt-0.5">
                  Inter-county door-to-door parcel delivery
                </p>
              </div>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 group-hover:bg-[#FF6A00] group-hover:text-white shrink-0 ml-3 transition-colors">
              <ChevronRight className="h-5 w-5" />
            </div>
          </button>

          {/* OPTION 3: INTERNATIONAL */}
          <button
            type="button"
            onClick={() => setDeliveryZone("international")}
            className="group flex w-full items-center justify-between rounded-2xl border-2 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/60 p-4 text-left transition-all hover:border-[#FF6A00] hover:bg-orange-50/30 dark:hover:bg-slate-800 shadow-sm"
          >
            <div className="flex items-start gap-3.5">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 shrink-0 font-bold text-xl">
                ✈️
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="font-bold text-slate-900 dark:text-white text-base">International</h4>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Deliveries abroad: USA, United Kingdom, Canada, UAE, Europe & more
                </p>
                <p className="text-[11px] font-medium text-blue-600 dark:text-blue-400 mt-0.5">
                  Fast international air shipping door-to-door
                </p>
              </div>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 group-hover:bg-[#FF6A00] group-hover:text-white shrink-0 ml-3 transition-colors">
              <ChevronRight className="h-5 w-5" />
            </div>
          </button>
        </div>
      </div>
    );
  }

  // FLOW 2: REST OF KENYA (DHL DOMESTIC)
  if (deliveryZone === "rest_of_kenya") {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between pb-1 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <span className="text-xl">📦</span>
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Rest of Kenya Delivery</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Inter-county courier delivery to your doorstep</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDeliveryZone(null)}
            className="text-xs font-semibold text-[#FF6A00] hover:underline"
          >
            Change Zone
          </button>
        </div>

        <div className="space-y-3 pt-1">
          {/* County Dropdown */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
              Select County *
            </label>
            <select
              value={selectedCounty}
              onChange={(e) => {
                setSelectedCounty(e.target.value);
                setSelectedTown("");
              }}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:border-[#FF6A00]"
            >
              <option value="">-- Choose destination county --</option>
              {KENYA_REST_OF_COUNTRY.map((c) => (
                <option key={c.county} value={c.county}>
                  {c.county} County
                </option>
              ))}
            </select>
          </div>

          {/* Town Dropdown (populated based on county) */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
              Select Town / Center *
            </label>
            <select
              disabled={!selectedCounty}
              value={selectedTown}
              onChange={(e) => setSelectedTown(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:border-[#FF6A00] disabled:opacity-50"
            >
              <option value="">{selectedCounty ? "-- Choose town --" : "-- Select county first --"}</option>
              {townsList.map((t) => (
                <option key={t.name} value={t.name}>
                  {t.name} (Postal Code {t.postalCode})
                </option>
              ))}
            </select>
          </div>

          {selectedTownObj && (
            <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40 p-2.5 text-xs text-amber-800 dark:text-amber-300 flex items-center justify-between">
              <span>Delivery Hub: <strong>{selectedTownObj.name}</strong></span>
              <span>Postal Code: <strong>{selectedTownObj.postalCode}</strong></span>
            </div>
          )}

          {/* Street & Building info */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
              Street, Building or Delivery Landmark *
            </label>
            <input
              value={streetBuilding}
              onChange={(e) => setStreetBuilding(e.target.value)}
              placeholder="e.g. Kenyatta Avenue, Stanbank House, 2nd Floor, Room 4"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#FF6A00]"
            />
          </div>

          <button
            type="button"
            disabled={!selectedCounty || !selectedTown || !streetBuilding.trim() || locating}
            onClick={confirmKenyaRestLocation}
            className="w-full mt-2 flex items-center justify-center gap-2 rounded-full py-3.5 text-sm font-semibold text-white bg-[#FF6A00] hover:bg-[#E05D00] disabled:opacity-50 disabled:cursor-not-allowed shadow-md transition-all"
          >
            {locating ? <Loader2 className="h-4 w-4 animate-spin" /> : "Calculate Delivery Rate"}
            {!locating && <ChevronRight className="h-4 w-4" />}
          </button>
        </div>
      </div>
    );
  }

  // FLOW 3: INTERNATIONAL (DHL WORLDWIDE)
  if (deliveryZone === "international") {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between pb-1 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <span className="text-xl">✈️</span>
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">International Delivery</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Worldwide express air delivery to your doorstep</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDeliveryZone(null)}
            className="text-xs font-semibold text-[#FF6A00] hover:underline"
          >
            Change Zone
          </button>
        </div>

        <div className="space-y-3 pt-1">
          {/* Destination Country */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
              Destination Country *
            </label>
            <select
              value={selectedCountry}
              onChange={(e) => setSelectedCountry(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:border-[#FF6A00]"
            >
              {SUPPORTED_INTERNATIONAL_COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name} ({c.code})
                </option>
              ))}
            </select>
          </div>

          {/* City & State */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                City / Town *
              </label>
              <input
                value={intlCity}
                onChange={(e) => setIntlCity(e.target.value)}
                placeholder="e.g. Dallas, London"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#FF6A00]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                State / Province
              </label>
              <input
                value={intlState}
                onChange={(e) => setIntlState(e.target.value)}
                placeholder="e.g. TX, Ontario"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#FF6A00]"
              />
            </div>
          </div>

          {/* ZIP / Postal Code */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
              ZIP / Postal Code *
            </label>
            <input
              value={intlZip}
              onChange={(e) => setIntlZip(e.target.value)}
              placeholder="e.g. 75001 or EC1A 1BB"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#FF6A00]"
            />
          </div>

          {/* Street Address */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
              Street Address & Apartment / Suite *
            </label>
            <input
              value={intlAddress}
              onChange={(e) => setIntlAddress(e.target.value)}
              placeholder="e.g. 452 Elm Street, Apt 3B"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#FF6A00]"
            />
          </div>

          <button
            type="button"
            disabled={!selectedCountry || !intlCity.trim() || !intlAddress.trim() || locating}
            onClick={confirmInternationalLocation}
            className="w-full mt-2 flex items-center justify-center gap-2 rounded-full py-3.5 text-sm font-semibold text-white bg-[#FF6A00] hover:bg-[#E05D00] disabled:opacity-50 disabled:cursor-not-allowed shadow-md transition-all"
          >
            {locating ? <Loader2 className="h-4 w-4 animate-spin" /> : "Calculate Delivery Rate"}
            {!locating && <ChevronRight className="h-4 w-4" />}
          </button>
        </div>
      </div>
    );
  }

  // FLOW 1: NAIROBI & ENVIRONS (ORIGINAL LITTLE CAB FLOW - 100% PRESERVED)
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between pb-1 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h3 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">Nairobi & Environs</h3>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Pinpoint GPS or search destination for instant delivery rates.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDeliveryZone(null)}
          className="text-xs font-semibold text-[#FF6A00] hover:underline"
        >
          Change Zone
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={useCurrentLocation}
          disabled={locating}
          className={`flex items-center gap-3 rounded-xl border-2 p-4 text-left transition-all ${
            locationMode === "current"
              ? "border-[#FF6A00] bg-orange-500/10 dark:bg-orange-950/30"
              : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800"
          }`}
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FF6A00] text-white shrink-0 shadow-sm">
            {locating ? <Loader2 className="h-5 w-5 animate-spin" /> : <Navigation className="h-5 w-5" />}
          </span>
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">Use current location</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">{locating ? "Pinpointing GPS…" : "Fastest option via GPS"}</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setLocationMode("search")}
          className={`flex items-center gap-3 rounded-xl border-2 p-4 text-left transition-all ${
            locationMode === "search"
              ? "border-[#FF6A00] bg-orange-500/10 dark:bg-orange-950/30"
              : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800"
          }`}
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#12294B] dark:bg-slate-700 text-white shrink-0 shadow-sm">
            <Search className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">Search location</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Search estate, town or landmark</p>
          </div>
        </button>
      </div>

      {/* Saved Addresses Section (if available) */}
      {savedAddresses.length > 0 && (
        <div className="pt-1">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Saved Addresses</span>
            <Badge variant="outline" className="text-[10px]">{savedAddresses.length} saved</Badge>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-36 overflow-y-auto">
            {savedAddresses.map((addr) => (
              <button
                key={addr.id}
                type="button"
                onClick={() => pickSavedAddress(addr)}
                disabled={locating}
                className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-left hover:border-orange-500 hover:bg-orange-50/50 dark:hover:bg-orange-950/20 transition-all text-xs"
              >
                <Home className="w-4 h-4 text-orange-600 dark:text-orange-400 shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-slate-900 dark:text-white truncate">
                    {addr.address_label || "Saved Address"}
                    {addr.is_default && <span className="ml-1 text-[10px] text-orange-600 font-bold">(Default)</span>}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">{addr.address || addr.county}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Search Input and Suggestions */}
      {(locationMode === "search" || savedAddresses.length === 0) && (
        <div className="space-y-3 pt-2">
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-3 bg-slate-50 dark:bg-slate-800/50">
            <Search className="h-4 w-4 text-slate-400 shrink-0" />
            <input
              autoFocus
              value={query}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Type area, estate, mall, or town in Kenya…"
              className="flex-1 bg-transparent text-sm focus:outline-none text-slate-900 dark:text-white placeholder:text-slate-400"
            />
            {searching && <Loader2 className="h-4 w-4 animate-spin text-[#FF6A00]" />}
          </div>

          <div className="flex items-start gap-2 rounded-xl bg-orange-500/10 dark:bg-orange-950/30 p-3">
            <Navigation className="mt-0.5 h-4 w-4 text-[#FF6A00] shrink-0" />
            <p className="text-xs leading-snug text-orange-800 dark:text-orange-300">
              Pick your delivery location. Each vendor parcel receives an instant delivery quote. Delivery is arranged swiftly after payment and vendor acceptance directly to your door.
            </p>
          </div>

          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {searchResults.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => pickPlace(p)}
                disabled={locating}
                className="flex w-full items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-left transition-all hover:border-[#FF6A00] hover:bg-slate-50 dark:hover:bg-slate-800/80"
              >
                <span className="flex items-center gap-2.5 text-xs sm:text-sm font-medium text-slate-900 dark:text-white truncate">
                  <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
                  <span className="truncate">{p.label}</span>
                </span>
                <ChevronRight className="h-4 w-4 text-slate-400 shrink-0 ml-2" />
              </button>
            ))}
            {searchResults.length === 0 && (
              <p className="py-4 text-center text-sm text-slate-500">No matching areas found — try a different search query.</p>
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
  selected: { label: string; fee: number; carrier: CarrierDetails };
  formatPrice: (val: number) => string;
  onChangeLocation: () => void;
  onNext: () => void;
}) {

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">Confirm delivery details</h3>
        <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          Review your destination and delivery estimate before continuing.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-5 space-y-4">
        {/* Address */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <MapPin className="mt-0.5 h-5 w-5 text-[#FF6A00] shrink-0" />
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">{selected.label}</p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Delivery destination</p>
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

        {/* Metrics */}
        <div className="grid grid-cols-3 gap-3 border-t border-slate-200 dark:border-slate-800 pt-4">
          <div className="flex items-center gap-2">
            <Truck className="h-4 w-4 text-[#FF6A00] shrink-0" />
            <div className="min-w-0">
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">Carrier</p>
              <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">{selected.carrier?.name || "Courier"}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">KES</span>
            <div className="min-w-0">
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">Fee</p>
              <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">{formatPrice(selected.fee)}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#0F6E56] dark:text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">ETA</p>
              <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">{selected.carrier?.estimatedTime || "Arrival date confirmed"}</p>
            </div>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={onNext}
        className="flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-sm font-semibold text-white bg-[#FF6A00] hover:bg-[#E05D00] shadow-md transition-all"
      >
        Continue to instructions <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}

function InstructionsStep({
  recipientName, setRecipientName, packagingInstructions, setPackagingInstructions,
  isGift,
  setIsGift,
  instructions,
  setInstructions,
  activeNotes,
  toggleNote,
  onNext,
}: {
  recipientName: string;
  setRecipientName: (value: string) => void;
  packagingInstructions: string;
  setPackagingInstructions: (value: string) => void;
  isGift: boolean;
  setIsGift: (value: boolean) => void;
  instructions: string;
  setInstructions: (s: string) => void;
  activeNotes: string[];
  toggleNote: (n: string) => void;
  onNext: () => void;
}) {
  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">Delivery instructions</h3>
        <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">Help the rider find you faster. (Optional)</p>
      </div>

      {/* Gift option */}
      <RecipientNameInput value={recipientName} onChange={setRecipientName} />

      <label className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 cursor-pointer hover:border-orange-500 transition-colors">
        <div className="flex items-center gap-3">
          <Gift className="w-5 h-5 text-orange-600 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">Package this as a gift</p>
            <p className="text-xs text-slate-500">We'll include special gift packaging without prices displayed.</p>
          </div>
        </div>
        <input 
          type="checkbox" 
          checked={isGift} 
          onChange={(e) => setIsGift(e.target.checked)} 
          className="h-5 w-5 accent-orange-500 rounded cursor-pointer" 
        />
      </label>

      {/* Quick Chips */}
      <div className="space-y-1.5">
        <span className="text-xs font-semibold text-slate-500">Quick rider notes:</span>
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
                    ? "border-[#0F6E56] bg-[#0F6E56] text-white shadow-sm"
                    : "border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 hover:bg-slate-100"
                }`}
              >
                {note}
              </button>
            );
          })}
        </div>
      </div>

      {/* Freeform instructions */}
      <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 bg-slate-50 dark:bg-slate-800/50">
        <MessageSquare className="mt-1 h-4 w-4 text-slate-400 shrink-0" />
        <textarea
          maxLength={800}
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          rows={3}
          placeholder="Any specific instructions for the rider (e.g. house number, apartment name, recipient landmark, preferred delivery time)…"
          className="w-full resize-none bg-transparent text-sm focus:outline-none text-slate-900 dark:text-white placeholder:text-slate-400"
        />
      </div>

      <PackagingInstructionsInput value={packagingInstructions} onChange={setPackagingInstructions} />

      <button
        type="button"
        onClick={onNext}
        className="flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-sm font-semibold text-white bg-[#FF6A00] hover:bg-[#E05D00] shadow-md transition-all"
      >
        Proceed to review & payment <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}

function PaymentStep({
  subtotal,
  itemCount,
  deliveryFee,
  carrier,
  total,
  paying,
  formatPrice,
  onPay,
}: {
  subtotal: number;
  itemCount: number;
  deliveryFee: number;
  carrier?: CarrierDetails;
  total: number;
  paying: boolean;
  formatPrice: (v: number) => string;
  onPay: () => void;
}) {
  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">Order Summary & Payment</h3>
        <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">Review your final order and checkout securely via Pesapal.</p>
      </div>

      <div className="space-y-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-4 text-sm">
        <div className="flex justify-between text-slate-600 dark:text-slate-400">
          <span>Subtotal ({itemCount} item{itemCount > 1 ? 's' : ''})</span>
          <span className="text-slate-900 dark:text-white font-medium">{formatPrice(subtotal)}</span>
        </div>
        <div className="flex justify-between text-slate-600 dark:text-slate-400 items-center">
          <span className="flex items-center gap-1.5">
            Delivery Fee
            {carrier && (
              <Badge variant="outline" className="text-[10px] px-1 py-0 font-normal">
                {carrier.partner === 'dhl' ? 'Countrywide Delivery' : 'Standard Delivery'}
              </Badge>
            )}
          </span>
          <span className="text-slate-900 dark:text-white font-medium">{formatPrice(deliveryFee)}</span>
        </div>
        <div className="flex justify-between border-t border-slate-200 dark:border-slate-800 pt-2.5 font-bold text-base">
          <span className="text-slate-900 dark:text-white">Total Amount</span>
          <span className="text-[#FF6A00] text-lg">{formatPrice(total)}</span>
        </div>
      </div>

      {!paying ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 bg-white dark:bg-slate-800/60">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-900 dark:text-white">Pesapal Secure Gateway</span>
              <ShieldCheck className="h-4 w-4 text-[#0F6E56] dark:text-emerald-400" />
            </div>
            <div className="flex flex-wrap gap-2">
              <span className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                <Smartphone className="h-4 w-4 text-emerald-600" /> M-Pesa / Airtel Money
              </span>
              <span className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                <CreditCard className="h-4 w-4 text-blue-600" /> Visa / Mastercard
              </span>
            </div>
            <p className="text-[11px] text-slate-500">
              Safe & encrypted transaction. Your payment will be verified directly via Pesapal.
            </p>
          </div>

          <button
            type="button"
            onClick={onPay}
            className="flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-sm font-bold text-white bg-[#0F6E56] hover:bg-[#0B5442] shadow-lg hover:shadow-xl transition-all"
          >
            Pay {formatPrice(total)} with Pesapal
          </button>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center gap-3 py-8 text-center">
          <Loader2 className="h-10 w-10 animate-spin text-[#FF6A00]" />
          <p className="text-sm font-medium text-slate-900 dark:text-white">Connecting to Pesapal gateway…</p>
          <p className="text-xs text-slate-500">Please do not refresh or close this window.</p>
        </div>
      )}
    </div>
  );
}

function SuccessStep({
  orderNumber,
  total,
  formatPrice,
  carrier,
  showRating,
  orderId,
  onTrack,
  onContinue,
}: {
  orderNumber: string;
  total: number;
  formatPrice: (v: number) => string;
  carrier?: CarrierDetails;
  showRating: boolean;
  orderId: string | null;
  onTrack: () => void;
  onContinue: () => void;
}) {
  return (
    <div className="flex flex-col items-center py-4 text-center space-y-4 animate-in fade-in duration-300">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-[#0F6E56] dark:text-emerald-400 shadow-sm">
        <CheckCircle2 className="h-9 w-9" />
      </span>
      <div>
        <h3 className="text-2xl font-bold text-slate-900 dark:text-white">Order Confirmed!</h3>
        <p className="mt-1 max-w-sm text-xs sm:text-sm text-slate-500 dark:text-slate-400 mx-auto">
          Your payment of {formatPrice(total)} was received. Your package will be delivered via <strong>{carrier?.name || 'our verified courier'}</strong> ({carrier?.estimatedTime || 'Within 24-48 hours'}).
        </p>
      </div>

      <div className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-4">
        <div className="flex items-center justify-between text-sm">
          <span className="text-slate-500">Order Number</span>
          <span className="font-mono font-bold text-slate-900 dark:text-white">{orderNumber}</span>
        </div>
      </div>

      {showRating && (
        <div className="w-full py-2">
          <ShoppingExperienceRating orderId={orderId || undefined} />
        </div>
      )}

      <div className="flex w-full flex-col gap-2.5 sm:flex-row pt-2">
        <button
          type="button"
          onClick={onTrack}
          className="flex flex-1 items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold text-white bg-[#FF6A00] hover:bg-[#E05D00] shadow-md transition-all"
        >
          <Package className="h-4 w-4" /> Track Order
        </button>
        <button
          type="button"
          onClick={onContinue}
          className="flex-1 rounded-full py-3 text-sm font-semibold text-white bg-[#12294B] dark:bg-slate-800 hover:bg-[#0A182E] transition-all"
        >
          Continue Shopping
        </button>
      </div>
    </div>
  );
}

export default CheckoutModal;
