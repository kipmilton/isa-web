// @ts-nocheck
import { accountRecipientName, validateRecipientName, courierInstructions } from "@/lib/orderRecipient";
import { RecipientNameInput, PackagingInstructionsInput } from "@/components/checkout/OrderRecipientFields";
import DhlDestinationForm, { ShippingDestination, DeliveryZoneChoices } from '@/components/checkout/DhlDestinationForm';
import FargoDestinationForm from '@/components/checkout/FargoDestinationForm';
import CountrywideSpeedChoices from '@/components/checkout/CountrywideSpeedChoices';
import { getDhlCheckoutQuote } from '@/services/dhlCheckoutService';
import DeliveryHoursNotice from "@/components/checkout/DeliveryHoursNotice";
import { rememberCheckoutCart } from "@/lib/checkoutCartSnapshot";
import { getFriendlyErrorMessage } from "@/lib/friendlyErrors";
import React, { useState, useEffect, useRef } from "react";
import {
  MapPin,
  Crosshair,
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
  Gift,
  Mail,
  User
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { OrderService } from "@/services/orderService";
import { PromoCodeService } from "@/services/promoCodeService";
import { VendorTempOfflineService } from "@/services/vendorTempOfflineService";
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

const NAIROBI_POPULAR_PLACES: PlaceItem[] = [
  { id: "pop-1", label: "Westlands, Nairobi", latitude: -1.265, longitude: 36.804, county: "Nairobi County" },
  { id: "pop-2", label: "Kilimani and Kileleshwa, Nairobi", latitude: -1.290, longitude: 36.786, county: "Nairobi County" },
  { id: "pop-3", label: "Karen, Nairobi", latitude: -1.320, longitude: 36.705, county: "Nairobi County" },
  { id: "pop-4", label: "CBD, Nairobi", latitude: -1.286, longitude: 36.817, county: "Nairobi County" },
  { id: "pop-5", label: "Lavington, Nairobi", latitude: -1.278, longitude: 36.768, county: "Nairobi County" },
  { id: "pop-6", label: "Ngong Road, Nairobi", latitude: -1.300, longitude: 36.770, county: "Nairobi County" },
  { id: "pop-7", label: "Thika Road & Roysambu, Nairobi", latitude: -1.220, longitude: 36.880, county: "Nairobi County" },
  { id: "pop-8", label: "South B / South C, Nairobi", latitude: -1.312, longitude: 36.833, county: "Nairobi County" },
  { id: "pop-9", label: "Parklands, Nairobi", latitude: -1.261, longitude: 36.821, county: "Nairobi County" },
];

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
  const [countrywideSpeed, setCountrywideSpeed] = useState<"standard" | "express" | null>(null);
  const [highFarePrompt, setHighFarePrompt] = useState<{ fare: number; pendingLocation: any; ids: string[] } | null>(null);
  const [selectedCounty, setSelectedCounty] = useState<string>("");
  const [selectedTown, setSelectedTown] = useState<string>("");
  const [streetBuilding, setStreetBuilding] = useState<string>("");
  const [locationMode, setLocationMode] = useState<"current" | "search" | "saved" | null>(null);
  const [query, setQuery] = useState("");
  const [selectedLocation, setSelectedLocation] = useState<{
    label: string;
    latitude: number;
    longitude: number;
    county: string;
    fee: number;
    carrier: CarrierDetails;
    destination?: ShippingDestination;
  } | null>(null);
  const [locating, setLocating] = useState(false);
  const [customInstructions, setCustomInstructions] = useState("");
  const [recipientName, setRecipientName] = useState(accountRecipientName(user));
  const [recipientPhone, setRecipientPhone] = useState(user?.phone_number || "");
  const [customerEmail, setCustomerEmail] = useState(user?.email || "");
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

  const changeDeliveryZone=(zone: 'nairobi'|'rest_of_kenya'|'international'|null)=>{quoteRequestRef.current++;setDeliveryZone(zone);setCountrywideSpeed(null);setHighFarePrompt(null);setSelectedLocation(null);setEstimateIds([]);setLocating(false);};
  const subtotal = cartItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const totalItemCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const deliveryFee = selectedLocation?.fee ?? 0;

  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<{ code: string; discountPercent: number; discountAmount: number } | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [applyingPromo, setApplyingPromo] = useState(false);

  const discountAmount = appliedPromo?.discountAmount ?? 0;
  const grandTotal = Math.round((Math.max(0, subtotal - discountAmount) + deliveryFee) * 100) / 100;

  useEffect(() => {
    if (!isOpen) return;
    setPromoInput(PromoCodeService.getRememberedPromoCode());
    setAppliedPromo(null);
    setPromoError(null);
    setRecipientName((prev) => prev || accountRecipientName(user));
    setRecipientPhone((prev) => prev || user?.phone_number || "");
    setCustomerEmail((prev) => prev || user?.email || "");

    if (!user?.id) return;
    let active = true;
    void supabase
      .from("profiles")
      .select("first_name, last_name, phone_number, email")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!active || !data) return;
        const fullName = [data.first_name, data.last_name].filter(Boolean).join(" ").trim();
        if (fullName) setRecipientName((prev) => prev || fullName);
        if (data.phone_number) setRecipientPhone((prev) => prev || String(data.phone_number).trim());
        if (data.email) setCustomerEmail((prev) => prev || String(data.email).trim());
      });
    return () => { active = false; };
  }, [isOpen, cartSignature, user?.id, user?.email, user?.phone_number]);

  const handleApplyPromo = async () => {
    setPromoError(null);
    setApplyingPromo(true);
    try {
      const result = await PromoCodeService.validatePromoCode(promoInput, subtotal);
      if (result.valid && result.code && result.discount_amount != null) {
        setAppliedPromo({
          code: result.code,
          discountPercent: result.discount_percent ?? 5,
          discountAmount: result.discount_amount,
        });
        setPromoInput(result.code);
      } else {
        setAppliedPromo(null);
        setPromoError(result.message);
      }
    } finally {
      setApplyingPromo(false);
    }
  };

  const handleRemovePromo = () => {
    setAppliedPromo(null);
    setPromoError(null);
    setPromoInput("");
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("en-KE", {
      style: "currency",
      currency: "KES",
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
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
    zoneOverride?: "nairobi" | "rest_of_kenya" | "international",
    destination?: ShippingDestination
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
        shippingZone: zoneOverride || "nairobi",
        destination,
      });

      const ids = Object.values(res.perVendor).map((e) => e.estimateId).filter(Boolean);
      const forcedPartner = res.courierPartner;
      const carrier = determineCourierPartner(res.total, countyHint, label, forcedPartner);
      const quoteTiming = Object.values(res.perVendor).find(estimate => estimate.etaMessage)?.etaMessage;
      if (quoteTiming && !res.mixedCouriers) carrier.estimatedTime = quoteTiming;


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

  const handleFargoQuoteConfirmed = (quoteResult: {
    total: number;
    destination: ShippingDestination;
    carrier: any;
    estimateIds: string[];
  }) => {
    const validName = (quoteResult.destination.name || recipientName || accountRecipientName(user) || '').trim();
    const validPhone = (quoteResult.destination.phone || recipientPhone || user?.phone_number || '').trim();
    if (validName) {
      try {
        setRecipientName(validateRecipientName(validName));
      } catch {
        setRecipientName(validName);
      }
    }
    if (validPhone) setRecipientPhone(validPhone);
    setEstimateIds(quoteResult.estimateIds);
    setSelectedLocation({
      label: [quoteResult.destination.street, quoteResult.destination.city, quoteResult.destination.stateOrProvince || quoteResult.destination.county].filter(Boolean).join(', '),
      latitude: null,
      longitude: null,
      county: quoteResult.destination.stateOrProvince || quoteResult.destination.county || 'Rest of Kenya',
      fee: quoteResult.total,
      carrier: quoteResult.carrier,
      destination: {
        ...quoteResult.destination,
        name: validName,
        phone: validPhone,
      },
    });
    setStep('confirm');
  };

  const requestShippingQuote = async (destination:ShippingDestination,name:string,phone:string) => {
    if(!user?.id)throw Error('Sign in to request a shipping quote.');
    const request=++quoteRequestRef.current;
    const quote=await getDhlCheckoutQuote(destination,cartItems.map(item=>({product_id:item.product_id,quantity:item.quantity})));
    if(request!==quoteRequestRef.current)throw Error('Delivery options changed. Try again.');
    if(quote){
      if (name?.trim()) setRecipientName(validateRecipientName(name));
      if (phone?.trim()) setRecipientPhone(phone.trim());
      setEstimateIds(quote.ids);
      let eta = destination.countryCode === 'KE' ? '1–2 business days' : '3–5 business days';
      if (quote.estimatedDelivery) {
        try {
          const d = new Date(quote.estimatedDelivery);
          if (!isNaN(d.getTime())) {
            eta = d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
          }
        } catch {}
      }
      setSelectedLocation({label:[destination.street,destination.city,destination.postalCode].filter(Boolean).join(', '),latitude:null,longitude:null,county:destination.state || destination.county || '',fee:quote.total,carrier:{...determineCourierPartner(quote.total,undefined,undefined,'dhl'),name:'DHL Express',tagline:destination.countryCode==='KE'?'Countrywide delivery':'International delivery',estimatedTime:eta},destination});
      setStep('confirm');return;
    }
    throw Error('Delivery rates are temporarily unavailable. Please try again.');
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
    // Check if any cart items belong to vendors who are currently offline
    const offlineCheck = await VendorTempOfflineService.checkCartItemsAvailability(cartItems.map((item) => item.product_id));
    if (offlineCheck.hasOfflineItems) {
      const names = offlineCheck.unavailableProducts.map((p) => `"${p.name}"`).join(", ");
      toast({
        title: "Vendor Temporarily Offline",
        description: `${names} is currently unavailable because the vendor is temporarily away. Please remove it from your cart to proceed.`,
        variant: "destructive"
      });
      return;
    }

    setPaying(true);
    if (orderId) {
      setShowPesaPal(true);
      return;
    }

    const fullNotes = courierInstructions(activeNotes, customInstructions);

    const destination=selectedLocation.destination;
    const shippingAddress = {
      street: destination?.street || selectedLocation.label,
      city: destination?.city || destination?.town || selectedLocation.county,
      state: destination?.state || destination?.county || selectedLocation.county,
      zip: destination ? destination.postalCode || '' : '00100',country:destination?.country || destination?.countryCode || 'Kenya',
    };

    try {
      if (!estimateIds.length || !Number.isFinite(selectedLocation.fee) || selectedLocation.fee < 0) throw new Error('Request a saved delivery quote before payment.');
      const cleanRecipientName = validateRecipientName(recipientName);
      const effectivePhone = (recipientPhone || selectedLocation.destination?.phone || user.phone_number || "").trim();
      const trimmedEmail = customerEmail.trim();
      const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail);
      const effectiveEmail = emailValid ? trimmedEmail : (user.email || "");

      if (user?.id) {
        const profileUpdates: Record<string, string> = {};
        if (effectivePhone && effectivePhone !== String(user.phone_number || "").trim()) {
          profileUpdates.phone_number = effectivePhone;
        }
        if (emailValid && trimmedEmail.toLowerCase() !== String(user.email || "").toLowerCase()) {
          profileUpdates.email = trimmedEmail;
          void supabase.auth.updateUser({ email: trimmedEmail }).catch(() => {});
        }
        if (!user.first_name && cleanRecipientName) {
          const parts = cleanRecipientName.trim().split(/\s+/);
          profileUpdates.first_name = parts[0];
          if (parts.length > 1) profileUpdates.last_name = parts.slice(1).join(" ");
        }
        if (Object.keys(profileUpdates).length > 0) {
          void supabase.from("profiles").update(profileUpdates).eq("id", user.id);
        }
      }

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
        customer_email: effectiveEmail,
        customer_phone: effectivePhone,
        notes: fullNotes,
        recipient_name: cleanRecipientName,
        delivery_instructions: fullNotes,
        packaging_instructions: packagingInstructions.trim(),
        payment_method: "pesapal",
        delivery_type: "delivery",
        delivery_location_lat: selectedLocation.latitude,
        delivery_location_lng: selectedLocation.longitude,
        delivery_location_address: selectedLocation.label,
        delivery_estimate_id: estimateIds[0] || null,
        delivery_estimate_ids: estimateIds,
        is_gift: isGift,
        promo_code: appliedPromo?.code || undefined,
      });

      if (order?.id) {
        rememberCheckoutCart(order.id, user.id, cartItems);
        setOrderId(order.id);
        setOrderTotal(Number(order.total_amount ?? grandTotal));
        setOrderNumber(order.order_number || `ORD-${order.id.slice(0, 8).toUpperCase()}`);
        setShowPesaPal(true);
      } else {
        throw new Error("Order was not initialized");
      }
    } catch (err: any) {
      console.error("[checkout] Order creation error:", err);
      toast({
        title: "Couldn't Start Checkout",
        description: getFriendlyErrorMessage(
          err,
          "We couldn't start your order right now. Please check your details and try again.",
          "checkout"
        ),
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
              initialName={recipientName || accountRecipientName(user)}
              initialPhone={recipientPhone || user?.phone_number || ""}
              deliveryZone={deliveryZone}
              setDeliveryZone={changeDeliveryZone}
              countrywideSpeed={countrywideSpeed}
              setCountrywideSpeed={setCountrywideSpeed}
              cartItems={cartItems}
              customerId={user?.id || ""}
              onFargoQuoteConfirmed={handleFargoQuoteConfirmed}
              highFarePrompt={highFarePrompt}
              onSwitchToCountrywide={() => {
                setHighFarePrompt(null);
                setDeliveryZone('rest_of_kenya');
                setCountrywideSpeed(null);
              }}
              formatPrice={formatPrice}
              requestShippingQuote={requestShippingQuote}
              savedAddresses={savedAddresses}
              locating={locating}
              useCurrentLocation={useCurrentLocation}
              query={query}
              handleSearchChange={handleSearchChange}
              searchResults={searchResults}
              searching={searching}
              pickPlace={pickPlace}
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
              onSwitchToCountrywide={() => {
                setHighFarePrompt(null);
                setDeliveryZone('rest_of_kenya');
                setCountrywideSpeed(null);
                setStep("location");
              }}
            />
          )}

          {/* STEP 3: INSTRUCTIONS & GIFTING */}
          {step === "instructions" && (
            <InstructionsStep
              recipientName={recipientName}
              setRecipientName={setRecipientName}
              recipientPhone={recipientPhone}
              setRecipientPhone={setRecipientPhone}
              customerEmail={customerEmail}
              setCustomerEmail={setCustomerEmail}
              packagingInstructions={packagingInstructions}
              setPackagingInstructions={setPackagingInstructions}
              instructions={customInstructions}
              setInstructions={setCustomInstructions}
              isGift={isGift}
              setIsGift={setIsGift}
              activeNotes={activeNotes}
              toggleNote={toggleNote}
              onNext={() => {
                if (!recipientName.trim()) {
                  toast({ title: "Recipient name required", description: "Please enter the recipient's name.", variant: "destructive" });
                  return;
                }
                if (!recipientPhone.trim()) {
                  toast({ title: "Phone number required", description: "Please enter a phone number for delivery updates.", variant: "destructive" });
                  return;
                }
                setStep("payment");
              }}
            />
          )}

          {/* STEP 4: PAYMENT REVIEW */}
          {step === "payment" && (
            <PaymentStep
              subtotal={subtotal}
              itemCount={totalItemCount}
              deliveryFee={deliveryFee}
              discountAmount={discountAmount}
              appliedPromoCode={appliedPromo?.code ?? null}
              appliedDiscountPercent={appliedPromo?.discountPercent ?? null}
              promoInput={promoInput}
              promoError={promoError}
              applyingPromo={applyingPromo}
              onPromoInputChange={setPromoInput}
              onApplyPromo={handleApplyPromo}
              onRemovePromo={handleRemovePromo}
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
          email={customerEmail.trim() || user.email}
          phoneNumber={recipientPhone.trim() || user.phone_number}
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
  initialName,
  initialPhone,
  deliveryZone,
  setDeliveryZone,
  countrywideSpeed,
  setCountrywideSpeed,
  cartItems,
  customerId,
  onFargoQuoteConfirmed,
  highFarePrompt,
  onSwitchToCountrywide,
  formatPrice,
  requestShippingQuote,
  savedAddresses,
  locating,
  useCurrentLocation,
  query,
  handleSearchChange,
  searchResults,
  searching,
  pickPlace,
  pickSavedAddress,
}: {
  initialName: string;
  initialPhone: string;
  deliveryZone: "nairobi" | "rest_of_kenya" | "international" | null;
  setDeliveryZone: (zone: "nairobi" | "rest_of_kenya" | "international" | null) => void;
  countrywideSpeed: "standard" | "express" | null;
  setCountrywideSpeed: (speed: "standard" | "express" | null) => void;
  cartItems: any[];
  customerId: string;
  onFargoQuoteConfirmed: (res: any) => void;
  highFarePrompt: { fare: number; pendingLocation: any; ids: string[] } | null;
  onSwitchToCountrywide: () => void;
  formatPrice: (p: number) => string;
  requestShippingQuote: (dest: ShippingDestination, name: string, phone: string) => Promise<any>;
  savedAddresses: CustomerAddress[];
  locating: boolean;
  useCurrentLocation: () => void;
  query: string;
  handleSearchChange: (q: string) => void;
  searchResults: PlaceItem[];
  searching: boolean;
  pickPlace: (p: PlaceItem) => void;
  pickSavedAddress: (a: CustomerAddress) => void;
}) {
  // If no zone selected yet, display the clean DeliveryZoneChoices
  if (!deliveryZone) {
    return <DeliveryZoneChoices onSelect={(zone) => setDeliveryZone(zone)} />;
  }

  // FLOW 2: REST OF KENYA (STANDARD FARGO OR EXPRESS DHL)
  if (deliveryZone === 'rest_of_kenya') {
    if (!countrywideSpeed) {
      return (
        <CountrywideSpeedChoices
          onSelect={(speed) => setCountrywideSpeed(speed)}
          onBack={() => setDeliveryZone(null)}
        />
      );
    }
    if (countrywideSpeed === 'standard') {
      return (
        <FargoDestinationForm
          cartItems={cartItems}
          customerId={customerId}
          initialName={initialName}
          initialPhone={initialPhone}
          onBack={() => setCountrywideSpeed(null)}
          onQuoteConfirmed={onFargoQuoteConfirmed}
        />
      );
    }
    return (
      <DhlDestinationForm
        zone="rest_of_kenya"
        onBack={() => setCountrywideSpeed(null)}
        onQuoteRequest={requestShippingQuote}
        initialName={initialName}
        initialPhone={initialPhone}
      />
    );
  }

  // FLOW 3: INTERNATIONAL
  if (deliveryZone === 'international') {
    return (
      <DhlDestinationForm
        zone="international"
        onBack={() => setDeliveryZone(null)}
        onQuoteRequest={requestShippingQuote}
        initialName={initialName}
        initialPhone={initialPhone}
      />
    );
  }

  // FLOW 1: NAIROBI & ENVIRONS - MATCHING SCREENSHOT UI
  const placesToShow = query.trim() ? searchResults : NAIROBI_POPULAR_PLACES;

  return (
    <div className="space-y-4">
      {highFarePrompt && (
        <div className="flex items-center justify-between rounded-2xl border border-orange-200/80 bg-[#FFF5ED] dark:border-orange-900/50 dark:bg-orange-950/30 p-4 shadow-sm">
          <div>
            <h4 className="font-bold text-slate-900 dark:text-white text-base">Save up to KES 600</h4>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">Send nationwide instead</p>
          </div>
          <button
            type="button"
            onClick={onSwitchToCountrywide}
            className="rounded-full border border-[#FF6A00] bg-transparent px-5 py-2 text-sm font-semibold text-[#FF6A00] hover:bg-[#FF6A00] hover:text-white transition-colors"
          >
            Switch
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setDeliveryZone(null)}
          className="p-1 -ml-1 rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title="Back to delivery zones"
        >
          <ArrowLeft className="w-5 h-5 text-slate-700 dark:text-slate-300" />
        </button>
        <div>
          <h3 className="text-2xl font-bold text-slate-900 dark:text-white leading-tight">Where in Nairobi?</h3>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">Doorstep delivery</p>
        </div>
      </div>

      {/* "Use current location" Card */}
      <button
        type="button"
        onClick={useCurrentLocation}
        disabled={locating}
        className="flex w-full items-center justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/60 p-4 text-left transition-all hover:border-[#FF6A00] hover:bg-orange-50/20 dark:hover:bg-slate-800 shadow-sm group"
      >
        <div className="flex items-center gap-3.5">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FF6A00] text-white shrink-0 shadow-sm">
            {locating ? <Loader2 className="h-5 w-5 animate-spin" /> : <Crosshair className="h-5 w-5" />}
          </span>
          <div>
            <p className="font-bold text-slate-900 dark:text-white text-base">Use current location</p>
            {locating && <p className="text-xs text-orange-600 font-medium">Pinpointing GPS…</p>}
          </div>
        </div>
        <ChevronRight className="h-5 w-5 text-slate-400 group-hover:text-slate-600 transition-colors shrink-0" />
      </button>

      {/* Pill Search Input */}
      <div className="relative">
        <div className="flex items-center gap-2.5 rounded-full border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/60 px-4 py-3 shadow-sm focus-within:border-[#FF6A00]">
          <Search className="h-4 w-4 text-slate-400 shrink-0" />
          <input
            value={query}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Estate, mall or landmark"
            className="flex-1 bg-transparent text-sm focus:outline-none text-slate-900 dark:text-white placeholder:text-slate-400"
          />
          {searching && <Loader2 className="h-4 w-4 animate-spin text-[#FF6A00]" />}
        </div>
      </div>

      {/* Pin on map link */}
      <div className="px-1">
        <button
          type="button"
          onClick={useCurrentLocation}
          className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline"
        >
          <MapPin className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          <span>Pin on map</span>
        </button>
      </div>

      {/* Saved Addresses Section */}
      {!query.trim() && savedAddresses.length > 0 && (
        <div className="space-y-1 pt-1">
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium px-1">Saved</p>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {savedAddresses.map((addr) => (
              <button
                key={addr.id}
                type="button"
                onClick={() => pickSavedAddress(addr)}
                disabled={locating}
                className="flex w-full items-start gap-3 py-3 px-1 text-left hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors"
              >
                <Home className="w-5 h-5 text-slate-600 dark:text-slate-400 shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 dark:text-white text-sm">
                      {addr.address_label || "Custom"}
                    </span>
                    {addr.is_default && (
                      <span className="text-xs text-slate-400 font-normal">Default</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {addr.address || addr.county}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Popular areas or Search Results */}
      <div className="space-y-1 pt-1">
        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium px-1">
          {query.trim() ? "Search results" : "Popular areas"}
        </p>

        <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto">
          {placesToShow.map((p) => {
            const parts = p.label.split(",");
            const areaName = parts[0]?.trim() || p.label;
            const subName = parts.slice(1).join(",").trim() || p.county || "Nairobi";
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => pickPlace(p)}
                disabled={locating}
                className="flex w-full items-center justify-between py-3 px-1 text-left hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors"
              >
                <div>
                  <p className="font-bold text-slate-900 dark:text-white text-sm">{areaName}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subName}</p>
                </div>
              </button>
            );
          })}
          {query.trim() && searchResults.length === 0 && !searching && (
            <p className="py-4 text-center text-xs text-slate-500">No matching areas found — try a different search query.</p>
          )}
        </div>
      </div>
    </div>
  );
}

function ConfirmStep({
  selected,
  formatPrice,
  onChangeLocation,
  onNext,
  onSwitchToCountrywide,
}: {
  selected: { label: string; fee: number; carrier: CarrierDetails; destination?: {countryCode:string} };
  formatPrice: (val: number) => string;
  onChangeLocation: () => void;
  onNext: () => void;
  onSwitchToCountrywide?: () => void;
}) {

  return (
    <div className="space-y-5">
      {selected.fee > 1000 && onSwitchToCountrywide && (
        <div className="flex items-center justify-between rounded-2xl border border-orange-200/80 bg-[#FFF5ED] dark:border-orange-900/50 dark:bg-orange-950/30 p-4 shadow-sm">
          <div>
            <h4 className="font-bold text-slate-900 dark:text-white text-base">Save up to KES 600</h4>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">Send nationwide instead</p>
          </div>
          <button
            type="button"
            onClick={onSwitchToCountrywide}
            className="rounded-full border border-[#FF6A00] bg-transparent px-5 py-2 text-sm font-semibold text-[#FF6A00] hover:bg-[#FF6A00] hover:text-white transition-colors"
          >
            Switch
          </button>
        </div>
      )}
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
              <p className="text-[11px] text-slate-500 dark:text-slate-400">ETA</p>
              <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white break-words leading-tight">{selected.carrier?.estimatedTime || "Arrival date confirmed"}</p>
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
  recipientName, setRecipientName, recipientPhone = "", setRecipientPhone, customerEmail = "", setCustomerEmail, packagingInstructions, setPackagingInstructions,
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
  recipientPhone?: string;
  setRecipientPhone?: (value: string) => void;
  customerEmail?: string;
  setCustomerEmail?: (value: string) => void;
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
        <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">Add optional rider notes and confirm your contact details.</p>
      </div>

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

      {/* Contact Details at bottom */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 p-4 space-y-3">
        <p className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Recipient &amp; Contact Details
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Recipient Name
            </label>
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 focus-within:border-[#FF6A00] transition-colors">
              <User className="h-4 w-4 text-slate-400 shrink-0" />
              <input
                type="text"
                autoComplete="name"
                maxLength={120}
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="Full name"
                className="w-full bg-transparent text-sm focus:outline-none text-slate-900 dark:text-white placeholder:text-slate-400"
              />
              <Edit2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Phone Number
            </label>
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 focus-within:border-[#FF6A00] transition-colors">
              <Smartphone className="h-4 w-4 text-slate-400 shrink-0" />
              <input
                type="tel"
                autoComplete="tel"
                value={recipientPhone}
                onChange={(e) => setRecipientPhone?.(e.target.value)}
                placeholder="+254 7..."
                className="w-full bg-transparent text-sm focus:outline-none text-slate-900 dark:text-white placeholder:text-slate-400"
              />
              <Edit2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            </div>
          </div>
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Email Address
          </label>
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 focus-within:border-[#FF6A00] transition-colors">
            <Mail className="h-4 w-4 text-slate-400 shrink-0" />
            <input
              type="email"
              autoComplete="email"
              value={customerEmail}
              onChange={(e) => setCustomerEmail?.(e.target.value)}
              placeholder="you@example.com"
              className="w-full bg-transparent text-sm focus:outline-none text-slate-900 dark:text-white placeholder:text-slate-400"
            />
            <Edit2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
          </div>
        </div>
      </div>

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
  discountAmount = 0,
  appliedPromoCode = null,
  appliedDiscountPercent = null,
  promoInput = "",
  promoError = null,
  applyingPromo = false,
  onPromoInputChange,
  onApplyPromo,
  onRemovePromo,
  carrier,
  total,
  paying,
  formatPrice,
  onPay,
}: {
  subtotal: number;
  itemCount: number;
  deliveryFee: number;
  discountAmount?: number;
  appliedPromoCode?: string | null;
  appliedDiscountPercent?: number | null;
  promoInput?: string;
  promoError?: string | null;
  applyingPromo?: boolean;
  onPromoInputChange?: (val: string) => void;
  onApplyPromo?: () => void;
  onRemovePromo?: () => void;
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

      {/* Promo Code Input */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/60 p-3.5 space-y-2">
        <label className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Promo code
        </label>
        {appliedPromoCode ? (
          <div className="flex items-center justify-between rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-3 py-2 text-sm">
            <span className="font-semibold text-emerald-700 dark:text-emerald-300">
              {appliedPromoCode} ({appliedDiscountPercent}% off)
            </span>
            <button
              type="button"
              disabled={paying}
              onClick={onRemovePromo}
              className="text-xs font-semibold text-slate-500 hover:text-red-600 disabled:opacity-50"
            >
              Remove
            </button>
          </div>
        ) : (
          <div className="flex gap-2">
            <input
              type="text"
              value={promoInput}
              disabled={paying || applyingPromo}
              onChange={(e) => onPromoInputChange?.(e.target.value.toUpperCase())}
              placeholder="Enter promo code (e.g. MYPLUG5)"
              className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm uppercase focus:outline-none focus:ring-2 focus:ring-[#FF6A00]"
            />
            <button
              type="button"
              disabled={paying || applyingPromo || !promoInput.trim()}
              onClick={onApplyPromo}
              className="rounded-lg bg-[#FF6A00] px-4 py-2 text-sm font-semibold text-white hover:bg-[#e85f00] disabled:opacity-50"
            >
              {applyingPromo ? "..." : "Apply"}
            </button>
          </div>
        )}
        {promoError && <p className="text-xs text-red-600 dark:text-red-400">{promoError}</p>}
      </div>

      <div className="space-y-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-4 text-sm">
        <div className="flex justify-between text-slate-600 dark:text-slate-400">
          <span>Subtotal ({itemCount} item{itemCount > 1 ? 's' : ''})</span>
          <span className="text-slate-900 dark:text-white font-medium">{formatPrice(subtotal)}</span>
        </div>
        {discountAmount > 0 && (
          <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-medium">
            <span>Promo discount ({appliedPromoCode})</span>
            <span>-{formatPrice(discountAmount)}</span>
          </div>
        )}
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
