import React, { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { X, Check, Truck } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { OrderService } from '@/services/orderService';
import { NotificationService } from '@/services/notificationService';
import { DeliveryCostService, DeliveryCostCalculation } from '@/services/deliveryCostService';
import PesaPalPayment from '@/components/payments/PesaPalPayment';
import GeoapifyLocationPicker, { PickedLocation } from '@/components/location/GeoapifyLocationPicker';
import { CustomerAddressService, CustomerAddress } from '@/services/customerAddressService';
import { fetchDeliveryEstimate, resolveVendorPickup } from '@/services/delivery/estimate';
import { CartItemWithProduct } from '@/types/order';
import { useUISound } from '@/contexts/SoundContext';
import { supabase } from '@/integrations/supabase/client';
import ShoppingExperienceRating from '@/components/checkout/ShoppingExperienceRating';
import { useNavigate } from 'react-router-dom';

const TEST_DELIVERY_FEE_KES = 1;

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: any;
  cartItems: CartItemWithProduct[];
  onOrderComplete: () => Promise<void> | void;
}

const CheckoutModal: React.FC<CheckoutModalProps> = ({
  isOpen,
  onClose,
  user,
  cartItems,
  onOrderComplete
}) => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [orderComplete, setOrderComplete] = useState(false);
  const [orderNumber, setOrderNumber] = useState('');
  const [orderId, setOrderId] = useState('');
  const [currentStep, setCurrentStep] = useState<'delivery' | 'pay' | 'complete' | 'rating'>('delivery');
  const [showRating, setShowRating] = useState(false);
  const isInitiatingPayment = useRef(false);

  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [contactInfo, setContactInfo] = useState({
    email: user?.email || '',
    phone: '',
    whatsapp: ''
  });
  const [showPesaPal, setShowPesaPal] = useState(false);
  const [notes, setNotes] = useState('');
  const [isGift, setIsGift] = useState(false);
  const [paymentErrorMessage, setPaymentErrorMessage] = useState('');
  const [deliveryLocation, setDeliveryLocation] = useState({ county: '', constituency: '', ward: '' });
  const [savedAddresses, setSavedAddresses] = useState<CustomerAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [pickedLocation, setPickedLocation] = useState<PickedLocation | null>(null);
  const [showPicker, setShowPicker] = useState(false);
  const [saveNewAddress, setSaveNewAddress] = useState(true);
  const [estimate, setEstimate] = useState<{ id?: string; fee: number; etaMessage?: string } | null>(null);
  const [estimateLoading, setEstimateLoading] = useState(false);
  const [estimateError, setEstimateError] = useState('');
  const [deliveryCosts, setDeliveryCosts] = useState<DeliveryCostCalculation[]>([]);
  const [vendorDeliveryGroups, setVendorDeliveryGroups] = useState<Array<{
    vendorId: string;
    vendorName?: string;
    vendorLocation?: { county: string; constituency?: string; ward?: string };
    products: Array<{ product: { id: string; name: string; price?: number } }>;
    deliveryCost: DeliveryCostCalculation;
  }>>([]);
  const [totalDeliveryCost, setTotalDeliveryCost] = useState(0);
  const [deliveryTimeMessage, setDeliveryTimeMessage] = useState('');
  const [deliveryCostLoading, setDeliveryCostLoading] = useState(false);
  const { toast } = useToast();
  const playCheckoutSuccess = useUISound('checkout_success');
  const navigate = useNavigate();

  const subtotal = cartItems.reduce((sum, item) => sum + (item.product.price * item.quantity), 0);
  const deliveryFee = estimate?.fee ?? TEST_DELIVERY_FEE_KES;
  const totalAmount = subtotal + deliveryFee;

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-KE', {
      style: 'currency',
      currency: 'KES',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(price);
  };

  // Delivery time estimate is now computed from the service

  useEffect(() => {
    if (user) {
      fetchCustomerLocation();
    }
  }, [user]);

  useEffect(() => {
    if (!user?.id) return;
    (async () => {
      try {
        const list = await CustomerAddressService.list(user.id);
        setSavedAddresses(list);
        const def = list.find(a => a.is_default) ?? list[0];
        if (def) selectSavedAddress(def);
        else setShowPicker(true);
      } catch (e) {
        console.error('Error loading addresses:', e);
        setShowPicker(true);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Debounced Little Cab estimate whenever the drop-off location changes.
  useEffect(() => {
    if (!pickedLocation || cartItems.length === 0) return;
    let cancelled = false;
    setEstimateLoading(true);
    setEstimateError('');
    const t = setTimeout(async () => {
      try {
        const pickup = await resolveVendorPickup(cartItems.map(i => i.product_id));
        if (!pickup) {
          if (!cancelled) {
            setEstimate(null);
            setEstimateError('This vendor has not set a pickup location yet. Delivery cost will be confirmed by support.');
          }
          return;
        }
        const res = await fetchDeliveryEstimate({
          pickup: { lat: pickup.lat, lng: pickup.lng, address: pickup.address },
          dropoff: { lat: pickedLocation.latitude, lng: pickedLocation.longitude, address: pickedLocation.address },
          vendorId: pickup.vendorId,
        });
        if (!cancelled) setEstimate({ id: res.estimateId, fee: res.fee, etaMessage: res.etaMessage });
      } catch (e: any) {
        if (!cancelled) {
          setEstimate(null);
          setEstimateError('Could not fetch the delivery fee. Please try again.');
        }
      } finally {
        if (!cancelled) setEstimateLoading(false);
      }
    }, 500);
    return () => { cancelled = true; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickedLocation?.latitude, pickedLocation?.longitude, cartItems.length]);

  const selectSavedAddress = (a: CustomerAddress) => {
    setSelectedAddressId(a.id);
    setShowPicker(false);
    setDeliveryAddress(a.address || '');
    setDeliveryLocation({ county: a.county || '', constituency: a.constituency || '', ward: a.ward || '' });
    if (a.latitude && a.longitude) {
      setPickedLocation({
        address: a.address || '',
        latitude: Number(a.latitude),
        longitude: Number(a.longitude),
        source: (a.location_source as any) || 'MANUAL',
        county: a.county || undefined,
        constituency: a.constituency || undefined,
        ward: a.ward || undefined,
      });
    }
  };

  const handlePicked = (loc: PickedLocation) => {
    setSelectedAddressId(null);
    setPickedLocation(loc);
    setDeliveryAddress(loc.address);
    setDeliveryLocation({ county: loc.county || '', constituency: loc.constituency || '', ward: loc.ward || '' });
  };

  const fetchCustomerLocation = async () => {
    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user?.id)
        .single();

      if (profile) {
        setDeliveryLocation({
          county: (profile as any).county || '',
          constituency: (profile as any).constituency || '',
          ward: (profile as any).ward || ''
        });
      }
    } catch (error) {
      console.error('Error fetching customer location:', error);
    }
  };

  const calculateDeliveryCosts = async () => {
    if (!deliveryLocation.county || cartItems.length === 0) return;

    setDeliveryCostLoading(true);
    try {
      const result = await DeliveryCostService.calculateVendorGroupedDeliveryCosts(
        cartItems,
        deliveryLocation
      );

      setVendorDeliveryGroups(result.vendorGroups);
      setTotalDeliveryCost(result.totalDeliveryCost);
      setDeliveryTimeMessage(result.deliveryTimeMessage);

      const allCosts = result.vendorGroups.map(group => group.deliveryCost);
      setDeliveryCosts(allCosts);
    } catch (error) {
      console.error('Error calculating delivery costs:', error);
    } finally {
      setDeliveryCostLoading(false);
    }
  };

  const handleLocationChange = async (county: string, constituency: string, ward?: string) => {
    setDeliveryLocation({ county, constituency, ward: ward || '' });
    
    // Update customer's main profile location when they change it at checkout
    if (user?.id) {
      try {
        await supabase
          .from('profiles')
          .update({
            county,
            constituency,
            ward: ward || null
          } as any)
          .eq('id', user.id);
      } catch (error) {
        console.error('Error updating profile location:', error);
      }
    }
  };

  const handleNextStep = () => {
    if (currentStep === 'delivery') {
      if (!contactInfo.email || !contactInfo.phone) {
        toast({ title: 'Missing Information', description: 'Please provide your email and phone number.', variant: 'destructive' });
        return;
      }
      if (!pickedLocation) {
        toast({ title: 'Missing Delivery Location', description: 'Choose a saved address or pick your delivery location on the map.', variant: 'destructive' });
        return;
      }
      if (estimateLoading) {
        toast({ title: 'Calculating delivery', description: 'Hold on while we confirm your delivery fee.' });
        return;
      }
      setPaymentErrorMessage('');
      setCurrentStep('pay');
    }
  };

  const handleBackStep = () => {
    if (currentStep === 'pay') setCurrentStep('delivery');
  };

  const createOrder = async (transactionId?: string) => {
    let addressId = selectedAddressId;
    if (!addressId && saveNewAddress && pickedLocation && user?.id) {
      try {
        const saved = await CustomerAddressService.create({
          user_id: user.id,
          address_label: 'Home',
          address: pickedLocation.address,
          county: pickedLocation.county ?? null,
          constituency: pickedLocation.constituency ?? null,
          ward: pickedLocation.ward ?? null,
          latitude: pickedLocation.latitude,
          longitude: pickedLocation.longitude,
          google_place_id: pickedLocation.placeId ?? null,
          gps_accuracy_m: pickedLocation.accuracy ?? null,
          location_source: pickedLocation.source,
          additional_info: deliveryAddress || null,
          is_default: savedAddresses.length === 0,
        });
        addressId = saved.id;
      } catch (e) {
        console.error('Could not save delivery address:', e);
      }
    }
    return OrderService.createOrder(user.id, {
        items: cartItems.map(item => ({ 
          product_id: item.product_id, 
          quantity: item.quantity,
          unit_price: item.product.price
        })),
        subtotal: subtotal,
        total_amount: totalAmount,
        shipping_address: {
          street: deliveryAddress,
          city: deliveryLocation.constituency || 'Nairobi',
          state: deliveryLocation.county || 'Nairobi',
          zip: '',
          country: 'Kenya'
        },
        billing_address: {
          street: deliveryAddress,
          city: deliveryLocation.constituency || 'Nairobi',
          state: deliveryLocation.county || 'Nairobi',
          zip: '',
          country: 'Kenya'
        },
        customer_email: contactInfo.email,
        customer_phone: contactInfo.phone,
        notes: `MyPlug Delivery${contactInfo.whatsapp ? ' - WhatsApp: ' + contactInfo.whatsapp : ''}\nDelivery Address: ${deliveryAddress}\n${isGift ? 'This is a gift order' : ''}\n${notes}`,
        payment_method: 'pesapal',
        delivery_type: 'delivery',
        delivery_location_lat: pickedLocation?.latitude ?? null,
        delivery_location_lng: pickedLocation?.longitude ?? null,
        delivery_location_address: pickedLocation?.address ?? deliveryAddress,
        delivery_estimate_id: estimate?.id ?? null,
        customer_address_id: addressId,
        delivery_fee: deliveryFee,
        is_gift: isGift,
        transaction_id: transactionId,
        payment_status: transactionId ? 'completed' : 'pending'
      });
  };

  const handlePayWithPesaPal = async () => {
    try {
      setIsProcessing(true);
      setPaymentErrorMessage('');

      setShowPesaPal(true);
    } catch (error: any) {
      toast({ title: 'Payment Initiation Failed', description: error?.message ?? 'Unable to start payment', variant: 'destructive' });
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePaymentSuccess = async (tx: { transaction_id: string; provider: string }) => {
    if (!tx.transaction_id || tx.transaction_id.trim() === '') {
      toast({ 
        title: 'Payment Error', 
        description: 'Payment completed but transaction reference is missing. Please contact support.', 
        variant: 'destructive' 
      });
      setShowPesaPal(false);
      return;
    }

    try {
      const order = await createOrder(tx.transaction_id);
      setOrderNumber(order.order_number);
      setOrderId(order.id);

      playCheckoutSuccess();
      setShowPesaPal(false);
      setShowRating(true);
      setCurrentStep('complete');
      setPaymentErrorMessage('');
      
      await onOrderComplete();
    } catch (error: any) {
      toast({ 
        title: 'Order Confirmation Failed', 
        description: error?.message ?? 'Your payment was successful but order creation failed. Please contact support with your payment reference.', 
        variant: 'destructive' 
      });
      setShowPesaPal(false);
    }
  };

  const handleRatingComplete = () => {
    setShowRating(false);
  };

  const handleSkipRating = () => {
    setShowRating(false);
  };

  const handlePaymentFailure = async (tx?: { transaction_id?: string; provider: string; error?: string }) => {
    const message = tx?.error || 'Your payment was not successful. Please try again.';
    toast({ 
      title: 'Payment Failed', 
      description: message,
      variant: 'destructive' 
    });
    setPaymentErrorMessage(message);
    setShowPesaPal(false);
  };

  const renderSuccessActions = () => (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
      <Button onClick={onClose} variant="outline" className="w-full">
        Close
      </Button>
      <Button onClick={() => { onClose(); navigate('/my-orders'); }} className="w-full">
        View Orders
      </Button>
      <Button onClick={() => { onClose(); navigate('/shipping'); }} variant="outline" className="w-full">
        Track Shipping
      </Button>
    </div>
  );

  if (!isOpen) return null;

  if (currentStep === 'complete') {
    return (
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
        <Card className="w-full max-w-md bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-700">
          <CardContent className="p-8">
            {showRating ? (
              <>
                <div className="w-16 h-16 bg-green-500 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Check className="w-8 h-8 text-white" />
                </div>
                <div className="text-center mb-6">
                  <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Order Placed Successfully!</h3>
                  <p className="text-gray-600 dark:text-gray-300 text-sm">Order #{orderNumber}</p>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">Your payment has been confirmed. You can now track this order in My Orders.</p>
                </div>
                <ShoppingExperienceRating
                  userId={user.id}
                  orderId={orderId}
                  onComplete={handleRatingComplete}
                  onSkip={handleSkipRating}
                />
                <div className="mt-6">
                  {renderSuccessActions()}
                </div>
              </>
            ) : (
              <div className="text-center">
                <div className="w-16 h-16 bg-green-500 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Check className="w-8 h-8 text-white" />
                </div>
                <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Order Confirmed!</h3>
                <p className="text-gray-600 dark:text-gray-300 mb-4">Order #{orderNumber}</p>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">Your order will be delivered to your address. You can follow the next steps from My Orders.</p>
                {renderSuccessActions()}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <Card className="w-full max-w-2xl bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-700 max-h-[90vh] overflow-y-auto">
        <CardHeader className="relative border-b border-gray-200 dark:border-slate-700">
          <Button
            variant="ghost"
            size="icon"
            className="absolute right-2 top-2 text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
            onClick={onClose}
          >
            <X className="w-4 h-4" />
          </Button>
          <CardTitle className="text-2xl font-bold text-gray-900 dark:text-white">Checkout</CardTitle>
          <div className="flex items-center space-x-2 mt-2">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${currentStep === 'delivery' ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-600'}`}>1</div>
            <div className={`flex-1 h-1 ${currentStep === 'pay' ? 'bg-blue-600' : 'bg-gray-200'}`}></div>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${currentStep === 'pay' ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-600'}`}>2</div>
          </div>
        </CardHeader>
        <CardContent className="p-6 space-y-6">
          {currentStep === 'delivery' && (
            <>
              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center">
                  <Truck className="w-5 h-5 mr-2" />
                  Delivery Information
                </h3>
                
                <div className="space-y-4">
                  <div>
                    <Label>Delivery Location</Label>
                    {savedAddresses.length > 0 && (
                      <div className="mt-2 space-y-2">
                        {savedAddresses.map(a => (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() => selectSavedAddress(a)}
                            className={`w-full text-left rounded-lg border p-3 transition ${selectedAddressId === a.id ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted/50'}`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-medium text-sm">{a.address_label || 'Address'}</span>
                              {a.is_default && <span className="text-xs text-muted-foreground">Default</span>}
                            </div>
                            <p className="text-xs text-muted-foreground truncate">{a.address}</p>
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Button type="button" variant="outline" size="sm" onClick={() => { setShowPicker(true); setSelectedAddressId(null); }}>
                        {savedAddresses.length ? 'Use another location' : 'Choose delivery location'}
                      </Button>
                    </div>
                    {showPicker && (
                      <div className="mt-3">
                        <GeoapifyLocationPicker value={pickedLocation} onChange={handlePicked} heightClass="h-60" />
                        {pickedLocation && (
                          <label className="flex items-center gap-2 mt-2 text-sm text-muted-foreground">
                            <input type="checkbox" checked={saveNewAddress} onChange={e => setSaveNewAddress(e.target.checked)} className="w-4 h-4" />
                            Save this address for next time
                          </label>
                        )}
                      </div>
                    )}
                  </div>

                  <div>
                    <Label htmlFor="deliveryAddress">Delivery Address Details</Label>
                    <Textarea
                      id="deliveryAddress"
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder="Landmark, gate colour, floor or any detail that helps the rider find you"
                      className="bg-white dark:bg-slate-700 border-gray-300 dark:border-slate-600 min-h-[80px]"
                      required
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="deliveryNotes">Additional Comments / Special Requests for Delivery</Label>
                    <Textarea
                      id="deliveryNotes"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="E.g., wrap as a gift; deliver as two separate items; leave at reception if not home"
                      className="bg-white dark:bg-slate-700 border-gray-300 dark:border-slate-600"
                      rows={3}
                    />
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Use this to tell the courier how you want your items handled or packaged.</p>
                  </div>

                  <div className="flex items-center space-x-2 p-4 bg-orange-50 dark:bg-orange-900/20 rounded-lg">
                    <input
                      type="checkbox"
                      id="isGift"
                      checked={isGift}
                      onChange={(e) => setIsGift(e.target.checked)}
                      className="w-4 h-4 text-orange-600 rounded focus:ring-orange-500"
                    />
                    <Label htmlFor="isGift" className="text-sm font-medium cursor-pointer">
                      This is a gift 🎁
                    </Label>
                  </div>
                </div>

                {/* Delivery Cost from Little Cab */}
                <div className="mt-4 p-4 bg-secondary/30 rounded-lg border">
                  <h4 className="font-semibold text-foreground mb-3 flex items-center gap-2">
                    📦 Delivery Cost
                  </h4>

                  {estimateLoading ? (
                    <div className="text-center py-4">
                      <p className="text-sm text-muted-foreground">Getting your delivery fee…</p>
                    </div>
                  ) : pickedLocation ? (
                    <div className="flex justify-between items-center gap-4">
                      <div>
                        <p className="font-medium text-foreground text-sm">Little Cab delivery</p>
                        <p className="text-xs text-muted-foreground">
                          {estimateError || estimate?.etaMessage || 'Door-to-door delivery by our courier partner.'}
                        </p>
                      </div>
                      <span className="font-bold text-primary text-lg">
                        KSh {deliveryFee.toLocaleString()}
                      </span>
                    </div>
                  ) : (
                    <div className="text-sm text-muted-foreground text-center py-3">
                      Select a delivery location to calculate the fee
                    </div>
                  )}
                </div>

              </div>
              <Separator />
              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Contact Information</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <Label htmlFor="email">Email</Label>
                    <Input id="email" type="email" value={contactInfo.email} onChange={e => setContactInfo(prev => ({ ...prev, email: e.target.value }))} placeholder="your@email.com" className="bg-white dark:bg-slate-700 border-gray-300 dark:border-slate-600" />
                  </div>
                  <div>
                    <Label htmlFor="phone">Phone Number</Label>
                    <Input id="phone" type="tel" value={contactInfo.phone} onChange={e => setContactInfo(prev => ({ ...prev, phone: e.target.value }))} placeholder="+254700000000" className="bg-white dark:bg-slate-700 border-gray-300 dark:border-slate-600" />
                  </div>
                  <div>
                    <Label htmlFor="whatsapp">WhatsApp (optional)</Label>
                    <Input id="whatsapp" type="tel" value={contactInfo.whatsapp} onChange={e => setContactInfo(prev => ({ ...prev, whatsapp: e.target.value }))} placeholder="+254712345678" className="bg-white dark:bg-slate-700 border-gray-300 dark:border-slate-600" />
                  </div>
                </div>
              </div>
            </>
          )}
          
          {currentStep === 'pay' && (
            <>
              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Order Summary</h3>
                <div className="space-y-2 bg-gray-50 dark:bg-slate-700 p-4 rounded-lg">
                  {cartItems.map(item => (
                    <div key={item.id} className="flex justify-between gap-3">
                      <div>
                        <span className="text-gray-600 dark:text-gray-300">{item.product.name} x {item.quantity}</span>
                        {item.cart_name && (
                          <p className="text-xs text-orange-600 dark:text-orange-400">Cart: {item.cart_name}</p>
                        )}
                      </div>
                      <span className="font-semibold text-gray-900 dark:text-white">{formatPrice(item.product.price * item.quantity)}</span>
                    </div>
                  ))}
                  <Separator />
                  <div className="flex justify-between">
                    <span className="text-gray-600 dark:text-gray-300">Subtotal:</span>
                    <span className="text-gray-900 dark:text-white">{formatPrice(subtotal)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600 dark:text-gray-300">Delivery Fee:</span>
                    <span className="text-gray-900 dark:text-white">{formatPrice(deliveryFee)} <span className="text-xs text-muted-foreground">(test)</span></span>
                  </div>
                  <Separator />
                  <div className="flex justify-between text-lg font-bold">
                    <span className="text-gray-900 dark:text-white">Total:</span>
                    <span className="text-gray-900 dark:text-white">{formatPrice(totalAmount)}</span>
                  </div>
                </div>
                <div className="mt-4">
                  <Label htmlFor="notes">Order Notes (Optional)</Label>
                  <Textarea id="notes" value={notes} onChange={e => setNotes(e.target.value)} placeholder="Special instructions or notes..." className="bg-white dark:bg-slate-700 border-gray-300 dark:border-slate-600" rows={3} />
                </div>
                {paymentErrorMessage && (
                  <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {paymentErrorMessage}
                  </div>
                )}
              </div>
            </>
          )}
          <div className="flex justify-between gap-2">
            {currentStep !== 'delivery' && (
              <Button onClick={handleBackStep} variant="outline">Back</Button>
            )}
            <div className="flex gap-2 ml-auto">
              <Button onClick={onClose} variant="outline">Cancel</Button>
              {currentStep === 'delivery' && (
                <Button onClick={handleNextStep}>Review & Pay</Button>
              )}
              {currentStep === 'pay' && (
                <Button onClick={handlePayWithPesaPal} disabled={isProcessing} className="bg-green-600 hover:bg-green-700">
                  {isProcessing ? 'Processing...' : `Pay Securely (${formatPrice(totalAmount)})`}
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
      {showPesaPal && (
        <PesaPalPayment
          open={showPesaPal}
          onOpenChange={setShowPesaPal}
          userId={user.id}
          amount={totalAmount}
          currency={'KES'}
          orderId={orderId ? orderId : undefined}
          description={`Order ${orderNumber ? orderNumber : 'Payment'}`}
          email={contactInfo.email}
          phoneNumber={contactInfo.phone}
          firstName={user?.user_metadata?.first_name || user?.user_metadata?.full_name?.split(' ')?.[0] || ''}
          lastName={user?.user_metadata?.last_name || user?.user_metadata?.full_name?.split(' ')?.slice(1).join(' ') || ''}
          onSuccess={handlePaymentSuccess}
          onFailure={handlePaymentFailure}
        />
      )}
    </div>
  );
};

export default CheckoutModal;
