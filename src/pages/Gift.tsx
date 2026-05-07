// @ts-nocheck
import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import AuthDialog from "@/components/auth/AuthDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { GiftIcon, Heart, Sparkles, ArrowLeft, ShoppingCart, Plus, Minus, X, Star, Eye, MessageCircle, Send } from "lucide-react";
import { useUISound } from "@/contexts/SoundContext";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { GPTShoppingService } from "@/services/gptShoppingService";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import useSEO from "@/hooks/useSEO";
import { PAGE_SEO } from "@/utils/seo/seoConfig";
import { CATEGORY_ALIAS_MAP, MAIN_CATEGORIES } from "../../shared/catalog";

interface GiftCartItem {
  product: any;
  quantity: number;
}

interface GiftChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

const Gift = () => {
  const { user, loading } = useAuth();
  const playAddToCart = useUISound("add_to_cart");
  const playLike = useUISound("like_toggle");
  const [showAuth, setShowAuth] = useState(false);
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    age: "",
    hobbies: "",
    budgetMin: "",
    budgetMax: "",
    relationship: "",
    gender: "",
    specialOccasion: "",
    additionalInfo: ""
  });
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [submittedGiftContext, setSubmittedGiftContext] = useState<any | null>(null);
  const [giftChatOpen, setGiftChatOpen] = useState(false);
  const [giftChatInput, setGiftChatInput] = useState("");
  const [giftChatMessages, setGiftChatMessages] = useState<GiftChatMessage[]>([]);
  const [giftChatLoading, setGiftChatLoading] = useState(false);
  const [giftCart, setGiftCart] = useState<GiftCartItem[]>([]);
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

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const buildGiftProductContext = (products: any[]) => {
    return products.slice(0, 8).map((product, index) => {
      const details = [
        `${index + 1}. ${product.name}`,
        `Price: KES ${Number(product.price || 0).toLocaleString()}`,
        product.brand ? `Brand: ${product.brand}` : null,
        product.main_category ? `Category: ${product.main_category}${product.subcategory ? ` > ${product.subcategory}` : ''}` : null,
        product.rating ? `Rating: ${product.rating}/5${product.review_count ? ` (${product.review_count} reviews)` : ''}` : null,
        product.description ? `Description: ${String(product.description).replace(/\s+/g, ' ').slice(0, 140)}` : null,
      ].filter(Boolean);
      return details.join(' | ');
    }).join('\n');
  };

  const handleGetSuggestions = async () => {
    if (!formData.age || !formData.hobbies || !formData.budgetMin || !formData.budgetMax) {
      toast.error("Please fill in all required fields");
      return;
    }

    if (parseInt(formData.budgetMin) > parseInt(formData.budgetMax)) {
      toast.error("Minimum budget cannot be greater than maximum budget");
      return;
    }

    setIsLoading(true);
    setSubmittedGiftContext(null);
    setGiftChatMessages([]);
    
    try {
      const giftContext = {
        age: formData.age,
        gender: formData.gender || 'Not specified',
        relationship: formData.relationship || 'Not specified',
        hobbies: formData.hobbies,
        additionalInfo: formData.additionalInfo || undefined,
        budgetMin: formData.budgetMin,
        budgetMax: formData.budgetMax,
        occasion: formData.specialOccasion || 'General'
      };

      // Use GPT Shopping Service for gift recommendations
      const gptResponse = await GPTShoppingService.getGiftRecommendations(
        user!.id,
        giftContext
      );

      if (gptResponse.success && gptResponse.products && gptResponse.products.length > 0) {
        // Transform products for display
        const giftProducts = gptResponse.products.map(p => ({
          id: p.id,
          name: p.name,
          price: p.price,
          main_image: p.main_image,
          main_category: p.main_category,
          subcategory: p.subcategory,
          brand: p.brand,
          description: p.description
        }));
        
        setSuggestions(giftProducts);
        setSubmittedGiftContext(giftContext);
        toast.success(`Found ${giftProducts.length} perfect gift suggestions! 🎁`);
      } else {
        const normalizedGender = normalizeGender(formData.gender);
        const budgetMin = parseInt(formData.budgetMin);
        const budgetMax = parseInt(formData.budgetMax);
        const categories = buildFallbackCategories(formData);
        const hobbyTerms = extractHobbyTerms(formData.hobbies);

        // Fallback: fetch products directly with stricter filters
        let query = supabase
          .from('products')
          .select('id, name, price, main_image, main_category, subcategory, sub_subcategory, brand, description')
          .eq('status', 'approved')
          .eq('is_active', true)
          .eq('banned', false);

        if (!Number.isNaN(budgetMin)) query = query.gte('price', budgetMin);
        if (!Number.isNaN(budgetMax)) query = query.lte('price', budgetMax);
        if (categories.length > 0) query = query.in('main_category', categories);

        if (hobbyTerms.length > 0) {
          const hobbyFilter = hobbyTerms
            .map(term => `name.ilike.%${term}%,description.ilike.%${term}%`)
            .join(',');
          query = query.or(hobbyFilter);
        }

        if (normalizedGender) {
          query = applyGenderFilter(query, normalizedGender);
        }

        const { data: fallbackProducts } = await query.limit(12);

        if (fallbackProducts && fallbackProducts.length > 0) {
          setSuggestions(fallbackProducts);
          setSubmittedGiftContext(giftContext);
          toast.success(`Found ${fallbackProducts.length} gift suggestions! 🎁`);
        } else {
          toast.info("No products found in the specified budget range. Try adjusting your budget.");
        }
      }
    } catch (error) {
      console.error('Error getting suggestions:', error);
      toast.error("MyPlug cannot be reached at the moment. Please try again later.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleGiftFollowup = async (preset?: string) => {
    const question = (preset || giftChatInput).trim();
    if (!question || !submittedGiftContext || suggestions.length === 0 || giftChatLoading) return;

    const userMessage: GiftChatMessage = { role: 'user', content: question };
    const previousTurns = giftChatMessages.slice(-6);
    setGiftChatMessages(prev => [...prev, userMessage]);
    setGiftChatInput("");
    setGiftChatLoading(true);

    try {
      const { data: result, error } = await supabase.functions.invoke('gpt-shopping', {
        body: {
          userId: user!.id,
          message: question,
          mode: 'gift',
          giftContext: submittedGiftContext,
          giftProductContext: buildGiftProductContext(suggestions),
          constrainToProvidedProducts: true,
          conversationHistory: previousTurns,
        }
      });

      if (error) throw error;
      if (result?.success === false) {
        throw new Error(result.error || result.message || 'Gift follow-up failed');
      }

      setGiftChatMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          content: result?.message || "I can help compare these gifts or explain checkout."
        }
      ]);
    } catch (error) {
      console.error('Gift follow-up error:', error);
      toast.error("Unable to answer that gift question. Please try again.");
    } finally {
      setGiftChatLoading(false);
    }
  };

  const extractCategoriesFromGPT = (suggestions: string[]): string[] => {
    const categories = new Set<string>();
    const categoryKeywords: Record<string, string[]> = {
      'Electronics': ['phone', 'laptop', 'tablet', 'camera', 'headphones', 'speaker', 'smart', 'electronic', 'gadget'],
      'Fashion': ['shirt', 'dress', 'pants', 'shoes', 'jacket', 'blazer', 'watch', 'accessory', 'clothing', 'apparel'],
      'Home': ['pillow', 'bedding', 'furniture', 'decor', 'lamp', 'rug', 'kitchenware', 'home', 'interior'],
      'Beauty': ['makeup', 'skincare', 'perfume', 'lotion', 'cosmetic', 'beauty', 'hair'],
      'Sports': ['sports', 'fitness', 'gym', 'yoga', 'running', 'ball', 'equipment'],
      'Books': ['book', 'novel', 'magazine', 'literature', 'reading']
    };

    for (const suggestion of suggestions) {
      const lowerSuggestion = suggestion.toLowerCase();
      for (const [category, keywords] of Object.entries(categoryKeywords)) {
        if (keywords.some(keyword => lowerSuggestion.includes(keyword))) {
          categories.add(category);
        }
      }
    }

    return categories.size > 0 ? Array.from(categories) : ['Electronics', 'Fashion', 'Home'];
  };

  const normalizeGender = (gender: string) => {
    const value = gender.toLowerCase().trim();
    if (['male', 'man', 'men', 'boy', 'boys', 'gentleman', 'him'].includes(value)) return 'male';
    if (['female', 'woman', 'women', 'girl', 'girls', 'lady', 'her'].includes(value)) return 'female';
    if (['kid', 'kids', 'child', 'children', 'teen', 'teenager'].includes(value)) return 'kids';
    if (['baby', 'infant', 'toddler'].includes(value)) return 'baby';
    if (['unisex', 'neutral', 'any'].includes(value)) return 'unisex';
    return null;
  };

  const applyGenderFilter = (query: any, normalizedGender: string) => {
    if (normalizedGender === 'male') {
      return query
        .not('subcategory', 'ilike', '%Women%')
        .not('subcategory', 'ilike', '%Girls%')
        .not('sub_subcategory', 'ilike', '%Women%')
        .not('sub_subcategory', 'ilike', '%Girls%')
        .not('sub_subcategory', 'ilike', '%Bikini%')
        .or('subcategory.ilike.%Men%,subcategory.ilike.%Boys%,subcategory.ilike.%Unisex%,sub_subcategory.ilike.%Men%,sub_subcategory.ilike.%Boys%,sub_subcategory.ilike.%Unisex%');
    }
    if (normalizedGender === 'female') {
      return query
        .not('subcategory', 'ilike', '%Men%')
        .not('subcategory', 'ilike', '%Boys%')
        .not('sub_subcategory', 'ilike', '%Men%')
        .not('sub_subcategory', 'ilike', '%Boys%')
        .or('subcategory.ilike.%Women%,subcategory.ilike.%Girls%,subcategory.ilike.%Unisex%,sub_subcategory.ilike.%Women%,sub_subcategory.ilike.%Girls%,sub_subcategory.ilike.%Unisex%');
    }
    if (normalizedGender === 'kids' || normalizedGender === 'baby') {
      return query.or('subcategory.ilike.%Kids%,subcategory.ilike.%Baby%,subcategory.ilike.%Boys%,subcategory.ilike.%Girls%,sub_subcategory.ilike.%Kids%,sub_subcategory.ilike.%Baby%,sub_subcategory.ilike.%Boys%,sub_subcategory.ilike.%Girls%,sub_subcategory.ilike.%Infant%,sub_subcategory.ilike.%Toddler%');
    }
    return query;
  };

  const extractHobbyTerms = (hobbies: string) => {
    return hobbies
      .split(/[,\n]/)
      .map(term => term.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 6);
  };

  const buildFallbackCategories = (data: typeof formData) => {
    const categories = new Set<string>();
    const age = parseInt(data.age);
    const normalizedGender = normalizeGender(data.gender || '');
    const hobbyText = data.hobbies.toLowerCase();
    const additionalText = data.additionalInfo.toLowerCase();

    if (!Number.isNaN(age)) {
      if (age < 3) categories.add('Baby & Kids');
      else if (age < 13) categories.add('Baby & Kids');
    }

    if (hobbyText.includes('swim') || hobbyText.includes('pool') || hobbyText.includes('beach')) {
      categories.add('Swimwear');
      categories.add('Sports & Outdoors');
    }
    if (hobbyText.includes('gym') || hobbyText.includes('fitness') || hobbyText.includes('run') || hobbyText.includes('yoga')) {
      categories.add('Sports & Outdoors');
    }
    if (hobbyText.includes('tech') || hobbyText.includes('game') || hobbyText.includes('gaming') || hobbyText.includes('phone') || hobbyText.includes('laptop')) {
      categories.add('Electronics');
    }
    if (hobbyText.includes('fashion') || hobbyText.includes('style') || hobbyText.includes('clothes') || hobbyText.includes('shoes')) {
      categories.add('Fashion');
    }
    if (hobbyText.includes('beauty') || hobbyText.includes('makeup') || hobbyText.includes('skincare') || hobbyText.includes('perfume')) {
      categories.add('Beauty & Personal Care');
    }
    if (hobbyText.includes('book') || hobbyText.includes('read')) {
      categories.add('Books & Media');
    }
    if (hobbyText.includes('home') || hobbyText.includes('decor') || hobbyText.includes('kitchen')) {
      categories.add('Home & Garden');
    }

    // Check additional info for extra keywords
    if (additionalText.includes('minimalist') || additionalText.includes('modern') || additionalText.includes('design')) {
      categories.add('Home & Garden');
      categories.add('Fashion');
    }
    if (additionalText.includes('eco') || additionalText.includes('sustainable') || additionalText.includes('green')) {
      categories.add('Books & Media');
      categories.add('Home & Garden');
    }
    if (additionalText.includes('travel') || additionalText.includes('adventure')) {
      categories.add('Sports & Outdoors');
      categories.add('Fashion');
    }
    if (additionalText.includes('pet') || additionalText.includes('dog') || additionalText.includes('cat')) {
      categories.add('Pet Supplies');
    }

    if (normalizedGender && (normalizedGender === 'male' || normalizedGender === 'female')) {
      categories.add('Fashion');
      categories.add('Swimwear');
      categories.add('Beauty & Personal Care');
    }

    const rawCategories = Array.from(categories).map((cat) => CATEGORY_ALIAS_MAP[cat] || cat);
    return rawCategories.filter((cat) => MAIN_CATEGORIES.includes(cat as any));
  };

  const getSuggestedCategories = (data: any) => {
    const categories = [];
    
    // Age-based suggestions
    if (parseInt(data.age) < 18) {
      categories.push('Electronics', 'Sports', 'Books');
    } else if (parseInt(data.age) < 30) {
      categories.push('Electronics', 'Fashion', 'Home');
    } else if (parseInt(data.age) < 50) {
      categories.push('Home', 'Beauty', 'Fashion');
    } else {
      categories.push('Home', 'Books', 'Beauty');
    }

    // Occasion-based suggestions
    if (data.specialOccasion === 'birthday') {
      categories.push('Electronics', 'Fashion', 'Beauty');
    } else if (data.specialOccasion === 'wedding') {
      categories.push('Home', 'Fashion', 'Beauty');
    } else if (data.specialOccasion === 'graduation') {
      categories.push('Electronics', 'Books', 'Fashion');
    } else if (data.specialOccasion === 'valentine') {
      categories.push('Fashion', 'Beauty', 'Home');
    }

    // Remove duplicates and return
    return [...new Set(categories)];
  };

  const addToGiftCart = (product: any) => {
    setGiftCart(prev => {
      const existingItem = prev.find(item => item.product.id === product.id);
      if (existingItem) {
        return prev.map(item => 
          item.product.id === product.id 
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      } else {
        return [...prev, { product, quantity: 1 }];
      }
    });
    toast.success("Added to gift cart!");
    try { playAddToCart(); } catch {}
  };

  const removeFromGiftCart = (productId: string) => {
    setGiftCart(prev => prev.filter(item => item.product.id !== productId));
    toast.success("Removed from gift cart");
  };

  const updateGiftCartQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromGiftCart(productId);
      return;
    }
    setGiftCart(prev => 
      prev.map(item => 
        item.product.id === productId 
          ? { ...item, quantity }
          : item
      )
    );
  };

  const getGiftCartTotal = () => {
    return giftCart.reduce((sum, item) => sum + (item.product.price * item.quantity), 0);
  };

  const handleCheckout = () => {
    if (giftCart.length === 0) {
      toast.error("Your gift cart is empty");
      return;
    }
    setShowCheckout(true);
  };

  const handlePlaceOrder = async () => {
    if (deliveryOption === 'isa' && (!recipientDetails.name || !recipientDetails.phone || !recipientDetails.address)) {
      toast.error("Please fill in all recipient details");
      return;
    }

    // Here you would implement the actual order placement logic
    // For now, we'll just show a success message
    toast.success("Gift order placed successfully!");
    setShowCheckout(false);
    setGiftCart([]);
    setShowGiftCart(false);
  };

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-xl">Loading...</div>;
  }

  if (!user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center text-xl gap-6">
        <div>You must be signed in to access the Gift section.</div>
        <Button
          className="bg-orange-500 hover:bg-orange-600 text-white px-8 py-3 rounded-full text-lg shadow-lg"
          onClick={() => setShowAuth(true)}
        >
          Sign In
        </Button>
        <AuthDialog open={showAuth} onOpenChange={setShowAuth} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-pink-50 via-purple-50 to-orange-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <Link to="/" className="flex items-center text-gray-600 hover:text-orange-600 transition-colors">
              <ArrowLeft className="h-5 w-5 mr-2" />
              Back to Home
            </Link>
            <div className="flex items-center space-x-3">
              <img src="/MyPlug.png" alt="MyPlug Logo" className="h-8 w-8" />
              <span className="text-xl font-bold text-gray-800">MyPlug Gifts</span>
            </div>
            <Button
              variant="outline"
              onClick={() => setShowGiftCart(true)}
              className="relative"
            >
              <ShoppingCart className="h-5 w-5 mr-2" />
              Gift Cart
              {giftCart.length > 0 && (
                <Badge className="absolute -top-2 -right-2 w-5 h-5 rounded-full p-0 text-xs bg-orange-500">
                  {giftCart.length}
                </Badge>
              )}
            </Button>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-12">
        {/* Hero Section */}
        <div className="text-center mb-12">
          <div className="flex justify-center mb-6">
            <div className="relative">
              <GiftIcon className="h-20 w-20 text-pink-500" />
              <Sparkles className="h-8 w-8 text-yellow-400 absolute -top-2 -right-2 animate-pulse" />
            </div>
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
            Find the Perfect Gift
          </h1>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto">
            Let MyPlug help you discover thoughtful gifts that will make someone's day special ✨
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 max-w-6xl mx-auto">
          {/* Gift Suggestion Form */}
          <Card className="shadow-lg border-0 bg-white/80 backdrop-blur-sm">
            <CardHeader className="text-center">
              <CardTitle className="text-2xl text-gray-800 flex items-center justify-center">
                <Heart className="h-6 w-6 text-pink-500 mr-2" />
                Tell us about them
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="age" className="text-gray-700 font-medium">Age *</Label>
                  <Input
                    id="age"
                    name="age"
                    type="number"
                    placeholder="e.g., 25"
                    value={formData.age}
                    onChange={handleInputChange}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="gender" className="text-gray-700 font-medium">Gender</Label>
                  <select
                    id="gender"
                    name="gender"
                    value={formData.gender}
                    onChange={handleInputChange}
                    className="w-full p-2 border rounded-md mt-1 bg-white"
                  >
                    <option value="">Select gender</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>

              <div>
                <Label htmlFor="relationship" className="text-gray-700 font-medium">Relationship</Label>
                <select
                  id="relationship"
                  name="relationship"
                  value={formData.relationship}
                  onChange={handleInputChange}
                  className="w-full p-2 border rounded-md mt-1 bg-white"
                >
                  <option value="">Select relationship</option>
                  <option value="friend">Friend</option>
                  <option value="family">Family Member</option>
                  <option value="partner">Partner</option>
                  <option value="colleague">Colleague</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div>
                <Label htmlFor="specialOccasion" className="text-gray-700 font-medium">Special Occasion</Label>
                <select
                  id="specialOccasion"
                  name="specialOccasion"
                  value={formData.specialOccasion}
                  onChange={handleInputChange}
                  className="w-full p-2 border rounded-md mt-1 bg-white"
                >
                  <option value="">Select occasion (optional)</option>
                  <option value="birthday">Birthday</option>
                  <option value="wedding">Wedding</option>
                  <option value="graduation">Graduation</option>
                  <option value="valentine">Valentine's Day</option>
                  <option value="anniversary">Anniversary</option>
                  <option value="christmas">Christmas</option>
                  <option value="mothers-day">Mother's Day</option>
                  <option value="fathers-day">Father's Day</option>
                  <option value="girlfriends-day">Girlfriend's Day</option>
                  <option value="boyfriends-day">Boyfriend's Day</option>
                  <option value="friendship-day">Friendship Day</option>
                  <option value="housewarming">Housewarming</option>
                  <option value="baby-shower">Baby Shower</option>
                  <option value="promotion">Job Promotion</option>
                  <option value="retirement">Retirement</option>
                  <option value="get-well">Get Well Soon</option>
                  <option value="congratulations">Congratulations</option>
                  <option value="thank-you">Thank You</option>
                  <option value="just-because">Just Because</option>
                </select>
              </div>

              <div>
                <Label htmlFor="hobbies" className="text-gray-700 font-medium">Hobbies & Interests *</Label>
                <Input
                  id="hobbies"
                  name="hobbies"
                  placeholder="e.g., reading, music, cooking, sports"
                  value={formData.hobbies}
                  onChange={handleInputChange}
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="additionalInfo" className="text-gray-700 font-medium">Additional Info About Recipient</Label>
                <Textarea
                  id="additionalInfo"
                  name="additionalInfo"
                  placeholder="e.g., They love minimalist designs, recently moved to a new apartment, prefer eco-friendly products..."
                  value={formData.additionalInfo}
                  onChange={(e) => setFormData({
                    ...formData,
                    additionalInfo: e.target.value
                  })}
                  rows={3}
                  className="mt-1"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Any extra details to help us pick the perfect gift
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="budgetMin" className="text-gray-700 font-medium">Budget Min (KES) *</Label>
                  <Input
                    id="budgetMin"
                    name="budgetMin"
                    type="number"
                    placeholder="e.g., 1000"
                    value={formData.budgetMin}
                    onChange={handleInputChange}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="budgetMax" className="text-gray-700 font-medium">Budget Max (KES) *</Label>
                  <Input
                    id="budgetMax"
                    name="budgetMax"
                    type="number"
                    placeholder="e.g., 5000"
                    value={formData.budgetMax}
                    onChange={handleInputChange}
                    className="mt-1"
                  />
                </div>
              </div>

              <Button
                onClick={handleGetSuggestions}
                disabled={isLoading}
                className="w-full bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-600 hover:to-purple-600 text-white py-3 text-lg font-semibold"
              >
                {isLoading ? (
                  <div className="flex items-center">
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                    MyPlug is thinking...
                  </div>
                ) : (
                  <>
                    <Sparkles className="h-5 w-5 mr-2" />
                    Let MyPlug Suggest
                  </>
                )}
              </Button>
            </CardContent>
          </Card>

          {/* Gift Suggestions */}
          <div className="space-y-6">
            <h2 className="text-2xl font-bold text-gray-800 text-center">
              {suggestions.length > 0 ? "Perfect Gift Ideas" : "Your suggestions will appear here"}
            </h2>
            
            {suggestions.length === 0 && (
              <div className="text-center py-12 text-gray-500">
                <GiftIcon className="h-16 w-16 mx-auto mb-4 text-gray-300" />
                <p>Fill in the form and let MyPlug find amazing gifts!</p>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[500px] overflow-y-auto">
              {suggestions.map((suggestion) => (
                <Card key={suggestion.id} className="shadow-md hover:shadow-lg transition-shadow bg-white overflow-hidden">
                  <div className="relative">
                    <img
                      src={suggestion.main_image || suggestion.image_url || '/placeholder.svg'}
                      alt={suggestion.name}
                      className="w-full h-48 object-cover"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = '/placeholder.svg';
                      }}
                    />
                    <button
                      onClick={async () => {
                        if (!user) { toast.error("Please sign in to save items"); return; }
                        try {
                          const { data: existing } = await supabase.from('wishlist_items').select('id').eq('user_id', user.id).eq('product_id', suggestion.id).maybeSingle();
                          if (existing) {
                            await supabase.from('wishlist_items').delete().eq('id', existing.id);
                            toast.success("Removed from wishlist");
                          } else {
                            await supabase.from('wishlist_items').insert({ user_id: user.id, product_id: suggestion.id });
                            toast.success("Added to wishlist ❤️");
                          }
                          try { playLike(); } catch {}
                        } catch { toast.error("Failed to update wishlist"); }
                      }}
                      className="absolute top-2 right-2 p-2 rounded-full bg-white/90 hover:bg-red-50 text-gray-600 hover:text-red-500 transition-colors"
                    >
                      <Heart className="h-4 w-4" />
                    </button>
                    {suggestion.brand && (
                      <div className="absolute top-2 left-2 bg-black/70 text-white text-xs px-2 py-1 rounded">
                        {suggestion.brand}
                      </div>
                    )}
                  </div>
                  <CardContent className="p-4">
                    <h3 className="font-semibold text-gray-800 line-clamp-2 min-h-[3rem]">{suggestion.name}</h3>
                    
                    {/* Rating */}
                    <div className="flex items-center gap-1 my-2">
                      <div className="flex">
                        {[...Array(5)].map((_, i) => (
                          <Star
                            key={i}
                            className={`h-3 w-3 ${
                              i < 4 ? 'text-yellow-400 fill-yellow-400' : 'text-gray-300'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-xs text-gray-500">(4.0)</span>
                    </div>
                    
                    <p className="text-sm text-gray-600 line-clamp-2 mb-3">{suggestion.description || suggestion.main_category}</p>
                    
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-lg font-bold text-orange-600">KES {suggestion.price?.toLocaleString()}</span>
                    </div>
                    
                    <div className="flex gap-2">
                      <Button 
                        size="sm" 
                        className="flex-1 bg-pink-500 hover:bg-pink-600 text-white"
                        onClick={() => addToGiftCart(suggestion)}
                      >
                        <ShoppingCart className="h-3 w-3 mr-1" />
                        Add to Cart
                      </Button>
                      <Link to={`/product/${suggestion.id}`}>
                        <Button 
                          size="sm" 
                          variant="outline"
                          className="border-gray-300 hover:border-pink-500 hover:text-pink-500"
                        >
                          <Eye className="h-3 w-3" />
                        </Button>
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </div>

      {submittedGiftContext && suggestions.length > 0 && (
        <Button
          type="button"
          onClick={() => setGiftChatOpen(true)}
          className="fixed bottom-5 right-4 z-40 rounded-full bg-orange-500 hover:bg-orange-600 text-white shadow-lg px-4 py-3"
          style={{ bottom: `max(1.25rem, env(safe-area-inset-bottom))` }}
        >
          <MessageCircle className="w-4 h-4 mr-2" />
          Ask about these gifts
        </Button>
      )}

      <Dialog open={giftChatOpen} onOpenChange={setGiftChatOpen}>
        <DialogContent className="left-auto right-3 top-auto bottom-20 translate-x-0 translate-y-0 w-[calc(100vw-1.5rem)] max-w-md p-0 gap-0 overflow-hidden sm:rounded-xl">
          <DialogHeader className="px-4 py-3 border-b bg-white">
            <DialogTitle className="flex items-center gap-2 text-base">
              <MessageCircle className="w-4 h-4 text-orange-500" />
              Gift follow-up
            </DialogTitle>
          </DialogHeader>

          <div className="max-h-[55vh] overflow-y-auto px-4 py-3 space-y-3 bg-slate-50">
            {giftChatMessages.length === 0 ? (
              <div className="space-y-3">
                <p className="text-sm text-gray-600">
                  Ask about the gifts already shown here. I can compare them, help choose one, or explain checkout.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => handleGiftFollowup("Compare these gifts and tell me the best option.")}>
                    Compare gifts
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => handleGiftFollowup("Which gift should I buy and why?")}>
                    Help me choose
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => handleGiftFollowup("How do I checkout with one of these gifts?")}>
                    Checkout help
                  </Button>
                </div>
              </div>
            ) : (
              giftChatMessages.map((message, index) => (
                <div key={`${message.role}-${index}`} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[86%] rounded-2xl px-3 py-2 text-sm leading-relaxed whitespace-pre-wrap ${
                    message.role === 'user'
                      ? 'bg-orange-500 text-white rounded-br-md'
                      : 'bg-white text-gray-900 border border-gray-200 rounded-bl-md'
                  }`}>
                    {message.content}
                  </div>
                </div>
              ))
            )}

            {giftChatLoading && (
              <div className="flex justify-start">
                <div className="bg-white border border-gray-200 rounded-2xl rounded-bl-md px-3 py-2 text-sm text-gray-600">
                  Thinking...
                </div>
              </div>
            )}
          </div>

          <div className="p-3 border-t bg-white">
            <div className="flex items-end gap-2">
              <Textarea
                value={giftChatInput}
                onChange={(event) => setGiftChatInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    handleGiftFollowup();
                  }
                }}
                placeholder="Ask about these gift options..."
                rows={2}
                disabled={giftChatLoading}
                className="resize-none"
              />
              <Button
                type="button"
                size="icon"
                onClick={() => handleGiftFollowup()}
                disabled={!giftChatInput.trim() || giftChatLoading}
                className="bg-orange-500 hover:bg-orange-600 text-white shrink-0"
              >
                <Send className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Gift Cart Modal */}
      <Dialog open={showGiftCart} onOpenChange={setShowGiftCart}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center">
              <ShoppingCart className="h-5 w-5 mr-2" />
              Gift Cart ({giftCart.length} items)
            </DialogTitle>
          </DialogHeader>
          
          {giftCart.length === 0 ? (
            <div className="text-center py-8">
              <GiftIcon className="h-16 w-16 mx-auto mb-4 text-gray-300" />
              <p className="text-gray-500">Your gift cart is empty</p>
            </div>
          ) : (
            <div className="space-y-4">
              {giftCart.map((item) => (
                <div key={item.product.id} className="flex items-center space-x-4 p-4 border rounded-lg">
                  <img
                    src={item.product.main_image || item.product.image_url || '/placeholder.svg'}
                    alt={item.product.name}
                    className="w-16 h-16 object-cover rounded"
                  />
                  <div className="flex-1">
                    <h4 className="font-semibold">{item.product.name}</h4>
                    <p className="text-sm text-gray-600">KES {item.product.price?.toLocaleString()}</p>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => updateGiftCartQuantity(item.product.id, item.quantity - 1)}
                    >
                      <Minus className="h-4 w-4" />
                    </Button>
                    <span className="w-8 text-center">{item.quantity}</span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => updateGiftCartQuantity(item.product.id, item.quantity + 1)}
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => removeFromGiftCart(item.product.id)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
              
              <div className="border-t pt-4">
                <div className="flex justify-between items-center mb-4">
                  <span className="text-lg font-semibold">Total:</span>
                  <span className="text-lg font-bold text-orange-600">KES {getGiftCartTotal().toLocaleString()}</span>
                </div>
                <Button 
                  className="w-full bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-600 hover:to-purple-600"
                  onClick={handleCheckout}
                >
                  Proceed to Checkout
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Checkout Modal */}
      <Dialog open={showCheckout} onOpenChange={setShowCheckout}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Gift Checkout</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-6">
            {/* Delivery Option */}
            <div>
              <Label className="text-lg font-semibold mb-4 block">Delivery Option</Label>
              <div className="space-y-3">
                <div className="flex items-center space-x-3">
                  <input
                    type="radio"
                    id="self-delivery"
                    name="delivery"
                    value="self"
                    checked={deliveryOption === 'self'}
                    onChange={(e) => setDeliveryOption(e.target.value as 'self' | 'isa')}
                    className="w-4 h-4 text-orange-600"
                  />
                  <Label htmlFor="self-delivery" className="text-base">Receive Gift Order Myself</Label>
                </div>
                <div className="flex items-center space-x-3">
                  <input
                    type="radio"
                    id="isa-delivery"
                    name="delivery"
                    value="isa"
                    checked={deliveryOption === 'isa'}
                    onChange={(e) => setDeliveryOption(e.target.value as 'self' | 'isa')}
                    className="w-4 h-4 text-orange-600"
                  />
                  <Label htmlFor="isa-delivery" className="text-base">Let MyPlug Deliver Them the Gift</Label>
                </div>
              </div>
            </div>

            {/* Recipient Details (only if MyPlug delivery is selected) */}
            {deliveryOption === 'isa' && (
              <div className="space-y-4 p-4 border rounded-lg bg-gray-50">
                <h3 className="font-semibold text-lg">Recipient Details</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="recipientName">Recipient Name *</Label>
                    <Input
                      id="recipientName"
                      value={recipientDetails.name}
                      onChange={(e) => setRecipientDetails(prev => ({ ...prev, name: e.target.value }))}
                      placeholder="Enter recipient name"
                    />
                  </div>
                  <div>
                    <Label htmlFor="recipientPhone">Phone Number *</Label>
                    <Input
                      id="recipientPhone"
                      value={recipientDetails.phone}
                      onChange={(e) => setRecipientDetails(prev => ({ ...prev, phone: e.target.value }))}
                      placeholder="Enter phone number"
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="recipientWhatsapp">WhatsApp Number</Label>
                  <Input
                    id="recipientWhatsapp"
                    value={recipientDetails.whatsapp}
                    onChange={(e) => setRecipientDetails(prev => ({ ...prev, whatsapp: e.target.value }))}
                    placeholder="Enter WhatsApp number"
                  />
                </div>
                <div>
                  <Label htmlFor="recipientAddress">Delivery Address *</Label>
                  <Textarea
                    id="recipientAddress"
                    value={recipientDetails.address}
                    onChange={(e) => setRecipientDetails(prev => ({ ...prev, address: e.target.value }))}
                    placeholder="Enter complete delivery address"
                    rows={3}
                  />
                </div>
                <div>
                  <Label htmlFor="giftMessage">Gift Message</Label>
                  <Textarea
                    id="giftMessage"
                    value={recipientDetails.message}
                    onChange={(e) => setRecipientDetails(prev => ({ ...prev, message: e.target.value }))}
                    placeholder="Add a personal message to your gift"
                    rows={3}
                  />
                </div>
              </div>
            )}

            {/* Order Summary */}
            <div className="border-t pt-4">
              <h3 className="font-semibold text-lg mb-4">Order Summary</h3>
              <div className="space-y-2">
                {giftCart.map((item) => (
                  <div key={item.product.id} className="flex justify-between">
                    <span>{item.product.name} x {item.quantity}</span>
                    <span>KES {(item.product.price * item.quantity).toLocaleString()}</span>
                  </div>
                ))}
                <div className="border-t pt-2">
                  <div className="flex justify-between font-semibold">
                    <span>Total:</span>
                    <span className="text-orange-600">KES {getGiftCartTotal().toLocaleString()}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex space-x-3">
              <Button
                variant="outline"
                onClick={() => setShowCheckout(false)}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                onClick={handlePlaceOrder}
                className="flex-1 bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-600 hover:to-purple-600"
              >
                Place Gift Order
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Gift;
