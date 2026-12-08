// @ts-nocheck
import TrackedProduct from "@/components/TrackedProduct";
import FadeText from "@/components/FadeText";
import { streamEdgeFunction } from "@/services/streamEdgeFunction";
import { registerAssistantRecommendations } from "@/services/recommendationService";
import { monitorOperation } from "@/services/monitoring";
import { analytics } from "@/services/analyticsService";
import { withTimeout } from "@/lib/withTimeout";
import "@/styles/storefront.css";
import { useState, useEffect, useRef, useMemo } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useUserProfile } from "@/contexts/UserProfileContext";
import { useAuthModal } from "@/contexts/AuthModalContext";
import { Send, Plus, History, ShoppingBag, Trash2, Smartphone, Gift, Sparkles, Tag, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Sidebar, SidebarContent, SidebarHeader, SidebarMenu, SidebarMenuItem, SidebarProvider, SidebarTrigger, SidebarInset } from "@/components/ui/sidebar";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { ConversationService, ChatConversation } from "@/services/conversationService";
// ChatSessionService is still used for analytics but conversation persistence now handled by edge function
import { ChatSessionService } from "@/services/chatSessionService";
import EnhancedShareButton from "@/components/sharing/EnhancedShareButton";
import { toast } from "sonner";
import ChatProductCard from "@/components/shop/ChatProductCard";
import ChatProductQuickView from "@/components/shop/ChatProductQuickView";
import CartModal from "@/components/CartModal";
import { OrderService } from "@/services/orderService";
import useSEO from "@/hooks/useSEO";
import { PAGE_SEO } from "@/utils/seo/seoConfig";
import { extractProductImageUrl, normalizeAppAssetUrl } from "@/lib/appConfig";

interface ChatProduct {
  id: string;
  name: string;
  price: number;
  main_image?: string;
  main_category?: string;
  subcategory?: string;
  sub_subcategory?: string;
  brand?: string;
  rating?: number;
  review_count?: number;
  image_url?: string;
  images?: string[];
  product_images?: Array<{ image_url?: string }>;
}

interface Message {
  id: number;
  type: 'user' | 'isa';
  content: string;
  timestamp: Date;
  products?: ChatProduct[];
  streaming?: boolean;
}

interface ConversationMessage {
  role: 'user' | 'assistant';
  content: string;
}

// Helper function to render inline **bold** markdown inside plain text segments
const renderFormattedText = (text: string, keyPrefix: string): React.ReactNode[] => {
  const boldRegex = /\*\*([^*]+)\*\*/g;
  const nodes: React.ReactNode[] = [];
  let lastIdx = 0;
  let m: RegExpExecArray | null;

  while ((m = boldRegex.exec(text)) !== null) {
    if (m.index > lastIdx) {
      nodes.push(text.slice(lastIdx, m.index));
    }
    nodes.push(
      <strong key={`${keyPrefix}-b-${m.index}`} className="font-semibold text-foreground">
        {m[1]}
      </strong>
    );
    lastIdx = m.index + m[0].length;
  }

  if (lastIdx < text.length) {
    nodes.push(text.slice(lastIdx));
  }

  return nodes.length > 0 ? nodes : [text];
};

// Helper function to render message content with clickable links and **bold** formatting
const renderMessageContent = (content: string, onCartClick?: () => void) => {
  // Match markdown-style links: [text](url) or **[text](url)**
  const linkRegex = /\*?\*?\[([^\]]+)\]\(([^)]+)\)\*?\*?/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match;

  while ((match = linkRegex.exec(content)) !== null) {
    // Add text before the link (with **bold** support)
    if (match.index > lastIndex) {
      parts.push(...renderFormattedText(content.slice(lastIndex, match.index), `pre-${match.index}`));
    }
    
    // Add the clickable link
    const linkText = match[1];
    const linkUrl = match[2];
    let isCartLink = linkUrl === "/cart";
    if (!isCartLink) {
      try {
        const parsedUrl = new URL(linkUrl, window.location.origin);
        isCartLink = parsedUrl.pathname === "/cart";
      } catch {
        isCartLink = false;
      }
    }

    if (isCartLink && onCartClick) {
      parts.push(
        <button
          key={match.index}
          type="button"
          onClick={onCartClick}
          className="text-orange-600 font-medium underline hover:text-orange-700 transition-colors"
        >
          {linkText}
        </button>
      );
    } else {
      parts.push(
        <Link
          key={match.index}
          to={linkUrl}
          className="text-orange-600 font-medium underline hover:text-orange-700 transition-colors"
        >
          {linkText}
        </Link>
      );
    }
    
    lastIndex = match.index + match[0].length;
  }
  
  // Add remaining text (with **bold** support)
  if (lastIndex < content.length) {
    parts.push(...renderFormattedText(content.slice(lastIndex), `tail-${lastIndex}`));
  }
  
  return parts.length > 0 ? parts : content;
};

const normalizeChatProduct = (product: any): ChatProduct => {
  const id = product?.id || product?.product_id;
  const imageUrl = extractProductImageUrl(product) || '';
  return {
    ...product,
    id,
    main_image: imageUrl ? normalizeAppAssetUrl(imageUrl) : product?.main_image,
    image_url: imageUrl ? normalizeAppAssetUrl(imageUrl) : product?.image_url,
    images: Array.isArray(product?.images)
      ? product.images.map((image: any) => normalizeAppAssetUrl(extractProductImageUrl({ image }) || image)).filter(Boolean)
      : product?.images,
  };
};

const getDynamicGreeting = (firstName: string) => {
  const now = new Date();
  const day = now.getDay(); // 0 = Sun, 1 = Mon, ..., 5 = Fri, 6 = Sat
  const hour = now.getHours();
  const name = firstName ? firstName.trim() : "";

  // Late night / Moonlit (10 PM to 4:59 AM)
  if (hour >= 22 || hour < 5) {
    if (name) {
      const lateNight = [
        `Moonlit shopping, ${name}?`,
        `${name}, late night shopping? Let's find what you need.`,
        `Night owl hours, ${name}. What can we find for you?`,
      ];
      return lateNight[now.getDate() % lateNight.length];
    }
    return "Moonlit shopping? Let's find what you need.";
  }

  // Friday specials
  if (day === 5) {
    if (hour < 12) {
      return name
        ? `Good morning ${name}, what can we do to make your Friday lit?`
        : `Good morning, what can we do to make your Friday lit?`;
    }
    return name
      ? `${name}, what can we do to make your Friday lit?`
      : `What can we do to make your Friday lit?`;
  }

  // Saturday / Sunday weekend specials
  if (day === 6 || day === 0) {
    const weekendOptions = name
      ? [
          `Happy weekend ${name}, let's make your weekend better.`,
          `${name}, let's find you something for the weekend.`,
          `Happy weekend ${name}! What are you shopping for today?`,
        ]
      : [
          `Happy weekend, let's make your weekend better.`,
          `Let's find you something for the weekend.`,
          `Happy weekend! What are you shopping for today?`,
        ];
    return weekendOptions[now.getDate() % weekendOptions.length];
  }

  // Monday morning
  if (day === 1 && hour < 12) {
    return name
      ? `Good morning ${name}, let's kick off your week in style.`
      : `Good morning! Let's kick off your week in style.`;
  }

  // Morning general (5 AM - 11:59 AM)
  if (hour >= 5 && hour < 12) {
    return name
      ? `Good morning ${name}, what are you shopping for today?`
      : `Good morning, what are you shopping for today?`;
  }

  // Afternoon general (12 PM - 4:59 PM)
  if (hour >= 12 && hour < 17) {
    return name
      ? `Good afternoon ${name}, what are you shopping for today?`
      : `Good afternoon, what are you shopping for today?`;
  }

  // Evening general (5 PM - 9:59 PM)
  return name
    ? `Good evening ${name}, what can we help you find tonight?`
    : `Good evening, what can we help you find tonight?`;
};

const Chat = () => {
  const { user, loading } = useAuth();
  const { profile } = useUserProfile();
  const { openAuthModal } = useAuthModal();

  const userFirstName = useMemo(() => {
    const raw =
      profile?.first_name ||
      user?.user_metadata?.first_name ||
      user?.user_metadata?.full_name ||
      profile?.name ||
      user?.email?.split('@')[0];
    if (!raw) return '';
    const first = raw.trim().split(/\s+/)[0];
    return first.charAt(0).toUpperCase() + first.slice(1);
  }, [profile?.first_name, profile?.name, user]);

  const dynamicGreeting = useMemo(() => {
    return getDynamicGreeting(userFirstName);
  }, [userFirstName]);

  const [isSending, setIsSending] = useState(false);
  const sendingRef = useRef(false);
  const conversationGeneration = useRef(0);
  const streamControllerRef = useRef<AbortController | null>(null);
  useEffect(() => () => streamControllerRef.current?.abort(), []);
  useEffect(() => () => { conversationGeneration.current += 1; }, []);
  const [messages, setMessages] = useState<Message[]>([]);
  const [currentMessage, setCurrentMessage] = useState("");
  const navigate = useNavigate();
  const [chatHistory, setChatHistory] = useState<ChatConversation[]>([]);
  const [currentConversationId, setCurrentConversationId] = useState<string | null>(null);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [isLoadingConversations, setIsLoadingConversations] = useState(false);
  // conversationHistory no longer tracked client-side; backend loads history
  // const [conversationHistory, setConversationHistory] = useState<ConversationMessage[]>([]);
  const [detectedLanguage, setDetectedLanguage] = useState<string>('en');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  // Product quick view state
  const [selectedProduct, setSelectedProduct] = useState<ChatProduct | null>(null);
  const [showProductQuickView, setShowProductQuickView] = useState(false);
  const [showCart, setShowCart] = useState(false);
  const [pendingCartProduct, setPendingCartProduct] = useState<ChatProduct | null>(null);
  const [cartNameMode, setCartNameMode] = useState<'new' | 'existing'>('new');
  const [selectedExistingCartName, setSelectedExistingCartName] = useState('');
  const [newCartName, setNewCartName] = useState('');
  const [chatCartItems, setChatCartItems] = useState<any[]>([]);
  const [pendingWishlistProduct, setPendingWishlistProduct] = useState<ChatProduct | null>(null);
  const [wishlistGroups, setWishlistGroups] = useState<any[]>([]);
  const [wishlistGroupMode, setWishlistGroupMode] = useState<'new' | 'existing'>('new');
  const [selectedExistingWishlistGroup, setSelectedExistingWishlistGroup] = useState('');
  const [newWishlistGroupName, setNewWishlistGroupName] = useState('');

  // SEO for chat page
  useSEO({
    title: PAGE_SEO.chat.title,
    description: PAGE_SEO.chat.description,
    keywords: PAGE_SEO.chat.keywords,
    url: 'https://www.myplug.co.ke/chat'
  });

  // Read initial query from URL search params (e.g. from Hero section search/chat input)
  useEffect(() => {
    try {
      const searchParams = new URLSearchParams(window.location.search);
      const initialQuery = searchParams.get('q') || searchParams.get('prompt');
      if (initialQuery) {
        setCurrentMessage(initialQuery);
      }
    } catch (e) {
      console.error('Error reading URL params:', e);
    }
  }, []);

  // Load conversations when user is available
  useEffect(() => {
    if (user) {
      loadConversations();
      initializeChatSession();
      loadCartItems();
      loadWishlistGroups();
    }
  }, [user]);

  const loadCartItems = async () => {
    if (!user?.id) return;
    try {
      const items = await OrderService.getCartItems(user.id);
      setChatCartItems(items);
    } catch (error) {
      console.error('Error loading chat cart items:', error);
    }
  };

  const loadWishlistGroups = async () => {
    if (!user?.id) return;
    try {
      const groups = await OrderService.getWishlistGroups(user.id);
      setWishlistGroups(groups);
    } catch (error) {
      console.error('Error loading chat wishlist groups:', error);
    }
  };

  // Initialize or get existing chat session
  const initializeChatSession = async () => {
    if (!user) return;
    
    try {
      const session = await ChatSessionService.getOrCreateActiveSession(user.id, 'website');
      setCurrentSessionId(session.id);
    } catch (error) {
      console.error('Error initializing chat session:', error);
      // Session is optional, don't block chat
    }
  };

  // End session on component unmount
  useEffect(() => {
    return () => {
      if (currentSessionId) {
        ChatSessionService.endChatSession(currentSessionId).catch(error => {
          console.error('Error ending chat session:', error);
        });
      }
    };
  }, [currentSessionId]);

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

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

  const loadConversations = async () => {
    if (!user) return;
    
    setIsLoadingConversations(true);
    try {
      const conversations = await ConversationService.getUserConversations(user.id);
      setChatHistory(conversations);
    } catch (error) {
      console.error('Error loading conversations:', error);
      toast.error('Failed to load conversation history');
    } finally {
      setIsLoadingConversations(false);
    }
  };

  const loadConversationMessages = async (conversationId: string) => {
    const generation = conversationGeneration.current;
    try {
      const dbMessages = await ConversationService.getConversationMessages(conversationId);
      const formattedMessages: Message[] = dbMessages.map(msg => {
        // Parse products from metadata if available (handle both object and JSON-string)
        // Widened candidate keys: products, productResults, product_snapshot, product_cards
        let products: ChatProduct[] | undefined;
        const directProducts = (msg as any).products
          ?? (msg as any).productResults
          ?? (msg as any).product_snapshot
          ?? (msg as any).product_cards;
        if (Array.isArray(directProducts) && directProducts.length) {
          products = directProducts;
        } else if (msg.metadata) {
          try {
            const meta = typeof msg.metadata === 'string' ? JSON.parse(msg.metadata) : msg.metadata;
            if (meta && typeof meta === 'object') {
              const fromMeta = (meta as any).products
                ?? (meta as any).productResults
                ?? (meta as any).product_snapshot
                ?? (meta as any).product_cards;
              if (Array.isArray(fromMeta)) {
                products = fromMeta.map(normalizeChatProduct);
              }
            }
          } catch (e) {
            console.warn('Failed to parse message metadata:', e);
          }
        }

        
        // Determine message type based on role
        // Support both 'myplug' and 'assistant' roles for compatibility with old conversations
        let messageType: 'user' | 'isa' = 'user';
        if (msg.role === 'myplug' || msg.role === 'assistant' || msg.role === 'system') {
          messageType = 'isa';
        }
        
        return {
          id: parseInt(msg.id.replace(/-/g, '').substring(0, 8), 16),
          type: messageType,
          content: msg.content,
          timestamp: new Date(msg.created_at),
          products
        };
      });
      if (generation !== conversationGeneration.current) return;
      setMessages(formattedMessages);
      
      // conversationHistory not needed on frontend now
      // const historyForGPT: ConversationMessage[] = formattedMessages.map(m => ({
      //   role: m.type === 'user' ? 'user' : 'assistant',
      //   content: m.content
      // }));
      // setConversationHistory(historyForGPT);
    } catch (error) {
      console.error('Error loading conversation messages:', error);
      if (generation === conversationGeneration.current) toast.error('Failed to load conversation');
    }
  };

  const handleSendMessage = async (retryText?: string, overrideUser?: any) => {
    const text = (typeof retryText === 'string' ? retryText : currentMessage).trim();
    if (!text || sendingRef.current) return;
    const activeUser = overrideUser || user;
    if (!activeUser?.id) {
      openAuthModal({
        context: 'chat',
        onSuccess: (signedInUser) => {
          void handleSendMessage(text, signedInUser);
        },
      });
      return;
    }
    const purchaseIntent = /^\s*buy\b|\b(?:i(?:'ll| will) buy|i want to buy|i(?:'ll| will) take|i want this|buy this|buy it|purchase|add (?:it|this|that|the .+) to (?:my )?cart|i choose|i(?:'ll| will) go with)\b/i.test(text);
    if (purchaseIntent) {
      const lastProductMessage = [...messages].reverse().find(message => message.type === 'isa' && Array.isArray(message.products) && message.products.length > 0);
      const available = lastProductMessage?.products || [];
      const named = available.filter(product => text.toLowerCase().includes(product.name.toLowerCase()));
      const ordinal = text.match(/\b(first|1st|second|2nd|third|3rd)\b/i)?.[1]?.toLowerCase();
      const index = ordinal ? (ordinal.startsWith('first') || ordinal === '1st' ? 0 : ordinal.startsWith('second') || ordinal === '2nd' ? 1 : 2) : -1;
      const selected = named.length === 1 ? named[0] : index >= 0 ? available[index] : available.length === 1 ? available[0] : null;
      setCurrentMessage('');
      setMessages(prev => [...prev, { id: Date.now(), type: 'user', content: text, timestamp: new Date() }]);
      if (selected) {
        sendingRef.current = true;
        setIsSending(true);
        try {
          await handleRequestAddToCart(selected);
        } finally {
          sendingRef.current = false;
          setIsSending(false);
        }
      } else {
        const clarification = available.length > 1
          ? `Which one would you like to buy? Please choose ${available.slice(0, 3).map((product, i) => `${i + 1}. ${product.name}`).join(', ')}.`
          : 'Which product would you like to buy? Select a product first and I can add it to your cart.';
        setMessages(prev => [...prev, { id: Date.now(), type: 'isa', content: clarification, timestamp: new Date() }]);
      }
      return;
    }
    sendingRef.current = true;
    setIsSending(true);
    const generation = conversationGeneration.current;
    const typingId = Date.now() + 1;
    setCurrentMessage('');
    setMessages(prev => [...prev, { id: Date.now(), type: 'user', content: text, timestamp: new Date() },
      { id: typingId, type: 'isa', content: '', timestamp: new Date(), streaming: true }]);
    try {
      let conversationId = currentConversationId;
      if (!conversationId) {
        const conversation = await ConversationService.newConversation(activeUser.id);
        if (!conversation?.id) throw new Error('Could not create conversation');
        conversationId = conversation.id;
        if (generation !== conversationGeneration.current) return;
        setCurrentConversationId(conversationId);
        setChatHistory(prev => [conversation, ...prev]);
      }
      streamControllerRef.current?.abort();
      const controller = new AbortController();
      streamControllerRef.current = controller;
      const streamedText = await streamEdgeFunction('myplug-chat',
        { action: 'chat', stream: true, message: text, userId: activeUser.id, conversationId },
        (piece) => {
          if (generation === conversationGeneration.current) {
            setMessages(prev => prev.map(message => message.id === typingId ? { ...message, content: message.content + piece } : message));
          }
        }, controller.signal);
      if (generation !== conversationGeneration.current) return;
      const { data: savedTurn, error } = streamedText === "Couldn't reach MyPlug. Try again."
        ? { data: null, error: null }
        : await supabase.functions.invoke('myplug-chat', { body: { action: 'get_messages', userId: activeUser.id, conversationId } });
      if (error) throw error;
      const turnMessages = savedTurn?.messages || [];
      const lastUserIndex = turnMessages.map((item: any) => item.role).lastIndexOf('user');
      const savedAssistant = turnMessages.slice(lastUserIndex + 1).reverse().find((item: any) => item.role === 'assistant');
      const data = savedAssistant ? { response: savedAssistant.content, products: savedAssistant.metadata?.products || [] } : { response: streamedText, products: [] };
      if (!data.response) throw new Error('Empty response');
      const seen = new Set<string>();
      const checkoutHelp = Boolean(data.cartAction) || /\b(check\s*out|checkout|pay(?:ment)?|how\s+(?:do\s+)?i\s+(?:buy|order|pay)|place\s+(?:an?\s+)?order)\b/i.test(text);
      const products = (checkoutHelp ? [] : (Array.isArray(data.products) ? data.products : [])).map(normalizeChatProduct).filter(product => {
        if (!product.id || !product.name || !Number.isFinite(Number(product.price)) || seen.has(product.id)) return false;
        seen.add(product.id);
        return true;
      });
      analytics.trackChatSearch(products.length);
      void registerAssistantRecommendations(products.map(p => p.id)).catch(() => {});
      if (data.cartAction) await loadCartItems();
      const cleanResponse = String(data.response).replace(/\n*\s*QUICK_REPLIES:\s*(?:\[[\s\S]*?\]|[\s\S]*$)/gi, '').trimEnd();
      const responseText = data.cartAction ? `${cleanResponse}\n\n[Open cart and checkout](/cart)` : cleanResponse;
      setMessages(prev => prev.map(message => message.id === typingId ? { ...message, content: responseText, streaming: false, products } : message));
      await loadConversations();
    } catch (error) {
      if (generation !== conversationGeneration.current) return;
      setMessages(prev => prev.map(message => message.id === typingId ? { ...message, content: message.content || "Couldn't reach MyPlug. Try again.", streaming: false, retryable: true, retryText: text } : message));
    } finally {
      sendingRef.current = false;
      setIsSending(false);
    }
  };

  const retrySend = (text: string) => { void handleSendMessage(text); };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const startNewChat = async () => {
    streamControllerRef.current?.abort();
    conversationGeneration.current += 1;
    setMessages([]);
    setCurrentConversationId(null);
    // conversationHistory is no longer used client-side
    setDetectedLanguage('en'); // Reset language for new chat

    // End current session and start new one
    if (currentSessionId) {
      try {
        await ChatSessionService.endChatSession(currentSessionId);
      } catch (error) {
        console.error('Error ending previous session:', error);
      }
    }

    // Start new session
    if (user) {
      try {
        const newSession = await ChatSessionService.createNewChatSession(user.id, 'website');
        setCurrentSessionId(newSession.id);
      } catch (error) {
        console.error('Error creating new session:', error);
      }
    }
  };

  const selectConversation = async (conversationId: string) => {
    streamControllerRef.current?.abort();
    conversationGeneration.current += 1;
    setCurrentConversationId(conversationId);
    await loadConversationMessages(conversationId);
  };

  const formatTime = (date: Date) => {
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));
    
    if (hours < 1) return "Just now";
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
  };

  const existingCartNames = Array.from(
    new Set(
      chatCartItems
        .map((item: any) => item.cart_name)
        .filter((name: string | undefined | null) => !!name && name.trim())
    )
  );

  const handleRequestAddToCart = async (product: ChatProduct) => {
    analytics.trackRecommendationClick(product.id);
    if (!user?.id) {
      openAuthModal({ context: 'chat' });
      return;
    }

    const existingItems = chatCartItems.filter((item: any) => item.product_id === product.id);
    if (existingItems.length > 0) {
      await Promise.all(existingItems.map((item: any) => OrderService.removeFromCart(item.id)));
      await loadCartItems();
      toast.success("Removed from cart!");
      return;
    }

    const recentUserMessages = messages.filter(message => message.type === 'user').slice(-6).map(message => message.content).join(' ');
    const cartName = /\bgift\b|\bpresent\b|\bbirthday\b|\banniversary\b/i.test(recentUserMessages) ? 'Gift' : (product.main_category || 'Shopping');
    try {
      await OrderService.addToCart(user.id, {
        product_id: product.id, product_name: product.name, product_category: product.main_category,
        price: product.price, quantity: 1, cart_name: cartName,
      });
      await loadCartItems();
      toast.success(`${product.name} added to your ${cartName} cart.`);
      setMessages(prev => [...prev, {
        id: Date.now(), type: 'isa',
        content: `${product.name} added to your ${cartName} cart. [Open cart and checkout](/cart)`,
        timestamp: new Date(),
      }]);
    } catch (error) {
      console.error('Error adding chat product to cart:', error);
      toast.error('Failed to add to cart');
    }
  };

  const handleConfirmAddToCart = async () => {
    if (!user?.id || !pendingCartProduct) return;

    const chosenCartName = (cartNameMode === 'existing' ? selectedExistingCartName : newCartName).trim();
    if (!chosenCartName) {
      toast.error("Choose an existing cart name or type a new one.");
      return;
    }

    try {
      await OrderService.addToCart(user.id, {
        product_id: pendingCartProduct.id,
        product_name: pendingCartProduct.name,
        product_category: pendingCartProduct.main_category,
        price: pendingCartProduct.price,
        quantity: 1,
        cart_name: chosenCartName,
      });
      await loadCartItems();
      toast.success(`Added to "${chosenCartName}"`);
      setPendingCartProduct(null);
      setSelectedExistingCartName('');
      setNewCartName('');
    } catch (error) {
      console.error('Error adding chat product to cart:', error);
      toast.error("Failed to add to cart");
    }
  };

  const handleRequestAddToWishlist = async (product: ChatProduct) => {
    analytics.trackRecommendationClick(product.id);
    if (!user?.id) {
      openAuthModal({ context: 'chat' });
      return;
    }

    const wishlistItems = await OrderService.getWishlistItems(user.id);
    const existingItem = wishlistItems.find((item: any) => item.product_id === product.id);

    if (existingItem) {
      await OrderService.removeFromWishlist(user.id, product.id);
      toast.success("Removed from wishlist");
      return;
    }

    setPendingWishlistProduct(product);
    setWishlistGroupMode(wishlistGroups.length > 0 ? 'existing' : 'new');
    setSelectedExistingWishlistGroup(wishlistGroups[0]?.id || '');
    setNewWishlistGroupName('');
  };

  const handleConfirmAddToWishlist = async () => {
    if (!user?.id || !pendingWishlistProduct) return;

    try {
      let wishlistGroupId: string | null = null;
      let groupLabel = 'Ungrouped';

      if (wishlistGroupMode === 'existing') {
        const selectedGroup = wishlistGroups.find((group) => group.id === selectedExistingWishlistGroup);
        if (!selectedGroup) {
          toast.error("Select an existing wishlist group first.");
          return;
        }
        wishlistGroupId = selectedGroup.id;
        groupLabel = selectedGroup.name;
      } else {
        if (!newWishlistGroupName.trim()) {
          toast.error("Enter a wishlist group name first.");
          return;
        }
        const createdGroup = await OrderService.createWishlistGroup(user.id, newWishlistGroupName);
        wishlistGroupId = createdGroup.id;
        groupLabel = createdGroup.name;
      }

      await OrderService.addToWishlist(user.id, {
        product_id: pendingWishlistProduct.id,
        product_name: pendingWishlistProduct.name,
        product_category: pendingWishlistProduct.main_category,
        wishlist_group_id: wishlistGroupId,
      });
      await loadWishlistGroups();
      toast.success(`Added to "${groupLabel}"`);
      setPendingWishlistProduct(null);
      setSelectedExistingWishlistGroup('');
      setNewWishlistGroupName('');
    } catch (error) {
      console.error('Error adding chat product to wishlist:', error);
      toast.error("Failed to update wishlist");
    }
  };

  return (
    <SidebarProvider className="storefront chat-page">
      <div className="min-h-[var(--app-height,100dvh)] flex w-full bg-background overflow-hidden">
        <Sidebar className="border-r border-border bg-[#fbfbfa] dark:bg-sidebar">
          <SidebarHeader className="p-3 md:p-4 border-b border-border/70">
            <div className="flex items-center space-x-2">
              <img src="/myplug-uploads/icon-orange-transparent.png" alt="MyPlug Logo" className="h-5 w-5 md:h-6 md:w-6" />
              <span className="font-bold text-foreground text-sm md:text-base tracking-tight">MyPlug</span>
            </div>
            <Button 
              onClick={startNewChat}
              className="w-full mt-3 bg-orange-500 hover:bg-orange-600 text-white text-xs md:text-sm font-medium rounded-xl h-9 md:h-10 shadow-xs transition-all flex items-center justify-center gap-2"
              size="sm"
            >
              <Plus className="h-4 w-4" />
              New Chat
            </Button>
          </SidebarHeader>
          
          <SidebarContent className="overflow-x-hidden overflow-y-auto px-2 py-3">
            <div className="w-full space-y-1">
              <div className="flex items-center justify-between px-2.5 py-1 text-xs font-semibold text-muted-foreground/80">
                <div className="flex items-center gap-1.5">
                  <History className="h-3.5 w-3.5 text-muted-foreground/70" />
                  <span>Recent Chats</span>
                </div>
                <button
                  type="button"
                  onClick={startNewChat}
                  className="text-muted-foreground hover:text-orange-600 p-1 rounded-md transition-colors"
                  title="New chat"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
              
              <div className="space-y-1 pt-1 w-full">
                {!user ? (
                  <div className="text-center py-6 px-3 space-y-2.5">
                    <p className="text-muted-foreground text-xs leading-relaxed">
                      Sign in to save your conversations and checkout faster.
                    </p>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openAuthModal({ context: 'chat' })}
                      className="rounded-full text-xs h-8 px-4 border-orange-200 text-orange-600 hover:bg-orange-50"
                    >
                      Log in or sign up
                    </Button>
                  </div>
                ) : isLoadingConversations ? (
                  <div className="text-center py-6 text-muted-foreground text-xs">Loading conversations...</div>
                ) : chatHistory.length === 0 ? (
                  <div className="text-center py-6 text-muted-foreground text-xs">No conversations yet</div>
                ) : (
                  chatHistory.map((chat) => {
                    const isActive = currentConversationId === chat.id;
                    return (
                      <div
                        key={chat.id}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            selectConversation(chat.id);
                          }
                        }}
                        onClick={() => selectConversation(chat.id)}
                        className={`group relative flex items-center justify-between w-full p-2.5 rounded-xl cursor-pointer text-left transition-all ${
                          isActive
                            ? "bg-white dark:bg-card border border-orange-200/90 shadow-2xs text-foreground"
                            : "hover:bg-black/[0.04] dark:hover:bg-white/[0.04] text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        <div className="flex-1 min-w-0 pr-1.5">
                          <p className={`text-xs truncate ${isActive ? "text-orange-950 dark:text-orange-400 font-semibold" : "font-medium text-foreground"}`}>
                            {chat.title || "New Chat"}
                          </p>
                          <p className="text-[11px] text-muted-foreground/70 mt-0.5">
                            {formatTime(new Date(chat.updated_at))}
                          </p>
                        </div>

                        {/* Action buttons (Share & Delete) */}
                        <div className={`flex items-center gap-0.5 shrink-0 transition-opacity ${isActive ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`}>
                          <EnhancedShareButton
                            contentType="conversation"
                            contentId={chat.id}
                            contentTitle={chat.title}
                            contentData={chat}
                            variant="ghost"
                            size="icon"
                            showText={false}
                            className="h-7 w-7 text-muted-foreground hover:text-orange-600 hover:bg-orange-50 rounded-lg p-0"
                          />
                          <button
                            type="button"
                            onClick={async (e) => {
                              e.stopPropagation();
                              if (!user) return;
                              const confirmed = window.confirm('Are you sure you want to delete this conversation?');
                              if (!confirmed) return;
                              try {
                                await ConversationService.deleteConversation(chat.id, user.id);
                                setChatHistory(prev => prev.filter(c => c.id !== chat.id));
                                if (currentConversationId === chat.id) {
                                  if (chatHistory.length > 1) {
                                    const next = chatHistory.find(c => c.id !== chat.id);
                                    if (next) selectConversation(next.id);
                                  } else {
                                    startNewChat();
                                  }
                                }
                              } catch (err) {
                                console.error('Failed to delete conversation', err);
                                toast.error('Could not delete conversation');
                              }
                            }}
                            className="h-7 w-7 flex items-center justify-center text-muted-foreground hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Delete conversation"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </SidebarContent>
        </Sidebar>

        <SidebarInset className="flex-1 overflow-hidden">
          <div className="flex flex-col h-[var(--app-height,100dvh)] max-w-full">
            {/* Header */}
            <div className="flex items-center justify-between p-3 md:p-4 border-b border-border bg-card">
              <div className="flex items-center space-x-2 md:space-x-3 min-w-0 flex-1">
                <SidebarTrigger />
                <div className="flex items-center space-x-2 min-w-0">
                  <img src="/myplug-uploads/icon-orange-transparent.png" alt="MyPlug Logo" className="h-5 w-5 md:h-6 md:w-6 flex-shrink-0" />
                  <h1 className="text-lg md:text-xl font-semibold text-foreground truncate">Ask MyPlug</h1>
                </div>
              </div>
              <div className="flex items-center space-x-2 md:space-x-4 flex-shrink-0">
                {currentConversationId && (
                  <EnhancedShareButton
                    contentType="conversation"
                    contentId={currentConversationId}
                    contentTitle={chatHistory.find(c => c.id === currentConversationId)?.title || 'MyPlug Conversation'}
                    contentData={chatHistory.find(c => c.id === currentConversationId)}
                    variant="outline"
                    size="sm"
                    showText={false}
                    className="flex"
                  />
                )}
                <Link to="/shop">
                  <Button className="bg-white dark:bg-card border border-orange-300 text-orange-600 hover:bg-orange-50 px-3 md:px-4 py-2 hover:scale-105 transition-transform flex items-center text-xs md:text-sm font-semibold">
                    <ShoppingBag className="h-4 w-4 mr-1.5 md:mr-2" />
                    <span className="md:hidden">Shop</span>
                    <span className="hidden md:inline">Back to Shop</span>
                  </Button>
                </Link>
              </div>
            </div>

            {/* Chat Content: Claude-style centered greeting & input when empty, or thread + docked input when active */}
            {messages.length === 0 ? (
              <div className="flex-1 flex flex-col justify-center items-center px-3.5 py-4 sm:px-4 sm:py-8 overflow-y-auto min-h-0">
                <div className="w-full max-w-2xl mx-auto flex flex-col items-center text-center my-auto">
                  {/* Centered Greeting */}
                  <div className="flex flex-col items-center justify-center mb-4 sm:mb-7">
                    <img
                      src="/myplug-uploads/icon-orange-transparent.png"
                      alt="MyPlug Logo"
                      className="h-9 w-9 sm:h-11 sm:w-11 object-contain mb-2.5 sm:mb-3"
                    />
                    <h2 className="text-[22px] sm:text-3xl md:text-4xl font-serif md:font-medium tracking-tight text-foreground leading-tight px-2">
                      {dynamicGreeting}
                    </h2>
                    <p className="text-xs sm:text-sm text-muted-foreground max-w-sm sm:max-w-md mt-1.5 sm:mt-2 leading-relaxed px-2">
                      Tell me what you need and your budget &mdash; I&rsquo;ll find real products in stock and help you pick.
                    </p>
                  </div>

                  {/* Centered Input Box */}
                  <div className="w-full">
                    <div className="bg-white dark:bg-card border border-slate-300/90 dark:border-border hover:border-orange-300 focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-500/15 rounded-2xl px-3.5 sm:px-4 pt-3 sm:pt-3.5 pb-2.5 sm:pb-3 shadow-[0_8px_30px_rgba(15,23,42,0.06)] transition-all text-left">
                      <textarea
                        value={currentMessage}
                        onChange={(e) => setCurrentMessage(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                            e.preventDefault();
                            handleSendMessage();
                          }
                        }}
                        placeholder="Describe what you're looking for and your budget..."
                        rows={2}
                        className="w-full resize-none bg-transparent border-0 focus:outline-none focus:ring-0 text-[15px] leading-relaxed text-foreground placeholder:text-slate-400"
                      />
                      <div className="flex items-center justify-end gap-2 pt-2 sm:pt-2.5 mt-1.5 sm:mt-2 border-t border-slate-200 dark:border-border">
                        <Button
                          type="button"
                          onClick={() => handleSendMessage()}
                          disabled={isSending || !currentMessage.trim()}
                          aria-label="Send message"
                          className="rounded-xl bg-orange-500 hover:bg-orange-600 text-white h-9 px-3.5 flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-45 transition-all flex-shrink-0"
                        >
                          <Send className="h-4 w-4" />
                          <span className="text-xs font-semibold">Send</span>
                        </Button>
                      </div>
                    </div>

                    {/* Quick starter suggestions */}
                    <div className="grid grid-cols-2 gap-2 sm:gap-2.5 mt-3.5 sm:mt-4 text-left">
                      {[
                        { prompt: "iPhones in stock", sub: "Compare models & prices", icon: Smartphone },
                        { prompt: "Birthday gift ideas", sub: "Curated gifts in Kenya", icon: Gift },
                        { prompt: "Trending sneakers", sub: "Popular picks in stock", icon: Tag },
                        { prompt: "Skincare under KSh 5,000", sub: "Budget-friendly essentials", icon: Sparkles },
                      ].map(({ prompt, sub, icon: Icon }) => (
                        <button
                          key={prompt}
                          type="button"
                          onClick={() => void handleSendMessage(prompt)}
                          className="group flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 rounded-xl border border-slate-200/90 dark:border-border bg-white/90 dark:bg-card p-3 sm:px-3.5 sm:py-2.5 hover:border-orange-300 hover:bg-orange-50/60 dark:hover:bg-orange-950/20 active:scale-[0.99] transition-all"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 min-w-0">
                            <div className="flex items-center justify-between w-full sm:w-auto">
                              <span className="h-8 w-8 rounded-lg bg-orange-50 dark:bg-orange-950/40 text-orange-600 flex items-center justify-center flex-shrink-0">
                                <Icon className="h-4 w-4" />
                              </span>
                              <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-orange-600 sm:hidden" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs sm:text-sm font-semibold text-foreground leading-snug line-clamp-2 sm:truncate group-hover:text-orange-700 dark:group-hover:text-orange-400">
                                {prompt}
                              </div>
                              <div className="text-[11px] text-muted-foreground truncate mt-0.5">
                                {sub}
                              </div>
                            </div>
                          </div>
                          <ArrowUpRight className="hidden sm:block h-4 w-4 text-slate-400 group-hover:text-orange-600 flex-shrink-0" />
                        </button>
                      ))}
                    </div>

                    <p className="text-[11px] md:text-xs text-muted-foreground text-center mt-4 px-2">
                      MyPlug can make mistakes, kindly review products before checkout
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <>
                {/* Chat Messages */}
                <ScrollArea className="flex-1 min-h-0 p-3 md:p-6">
                  <div role="log" aria-live="polite" className="space-y-5 md:space-y-6 max-w-4xl mx-auto px-2 md:px-0">
                    {messages.map((message) => (
                      <div
                        key={message.id}
                        className={`flex ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[90%] md:max-w-[85%] lg:max-w-md px-3 md:px-4 py-2 md:py-3 rounded-2xl ${
                            message.type === 'user'
                              ? 'bg-[#FFF4EA] border border-[#FED7AA] text-[#431407] shadow-2xs font-normal'
                              : 'bg-card border border-border text-card-foreground shadow-sm'
                          } ${message.type === 'isa' && message.products?.length ? 'w-full md:w-[90%] lg:w-[88%] lg:max-w-none' : ''}`}
                        >
                          {message.type === 'isa' && (
                            <div className="flex items-center justify-between mb-2">
                              <div className="flex items-center space-x-2">
                                <img src="/myplug-uploads/icon-orange-transparent.png" alt="MyPlug Logo" className="h-4 w-4" />
                                <span className="text-xs font-bold text-orange-600">MyPlug</span>
                              </div>
                              {currentConversationId && (
                                <div className="opacity-0 group-hover:opacity-100 transition-opacity hidden md:flex">
                                  <EnhancedShareButton
                                    contentType="conversation"
                                    contentId={currentConversationId}
                                    contentTitle={chatHistory.find(c => c.id === currentConversationId)?.title || 'MyPlug Conversation'}
                                    contentData={chatHistory.find(c => c.id === currentConversationId)}
                                    variant="ghost"
                                    size="sm"
                                    showText={false}
                                  />
                                </div>
                              )}
                            </div>
                          )}
                          <div className="text-sm leading-7 whitespace-pre-wrap break-words">
                            {message.type === "isa"
                              ? <FadeText text={message.content} streaming={message.streaming} className="!leading-7" onCartClick={() => setShowCart(true)} />
                              : renderMessageContent(message.content, () => setShowCart(true))}
                          </div>
                          <div className={`text-[10px] mt-1 md:mt-2 text-right ${message.type === 'user' ? 'text-[#9A3412]/70 font-medium' : 'opacity-70'}`}>
                            {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </div>
                          
                          {/* Retry affordance for failed/timed-out replies */}
                          {(message as any).retryable && (message as any).retryText && (
                            <button
                              type="button"
                              onClick={() => retrySend((message as any).retryText)}
                              className="mt-2 text-xs font-medium text-orange-600 hover:text-orange-700 underline"
                            >
                              Retry
                            </button>
                          )}

                          {/* Product Cards Display */}
                          {message.products && message.products.length > 0 && (
                            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-5 w-full">
                              {message.products.map((product) => (
                                <TrackedProduct key={product.id} id={product.id} recommendation><ChatProductCard
                                  key={product.id}
                                  product={product}
                                  onAddToCart={handleRequestAddToCart}
                                  onToggleLike={handleRequestAddToWishlist}
                                  onViewDetails={(p) => {
                                    analytics.trackRecommendationClick(p.id);
                                    analytics.trackProductView(p.id);
                                    setSelectedProduct(p);
                                    setShowProductQuickView(true);
                                  }}
                                /></TrackedProduct>
                              ))}
                            </div>
                          )}

                          {/* Empty product grid fallback — assistant text implied products but none arrived */}
                          {message.type === 'isa'
                            && (message as any).message_type === 'product_card'
                            && (!message.products || message.products.length === 0) && (
                            <div className="mt-3 text-xs text-muted-foreground italic">
                              Couldn't load product suggestions for this message. Try asking again.
                            </div>
                          )}

                        </div>
                      </div>
                    ))}
                    <div ref={messagesEndRef} />
                  </div>
                </ScrollArea>

                {/* Docked Input Area when conversation is active */}
                <div className="p-3 md:p-4 border-t border-border bg-card pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                  <div className="max-w-4xl mx-auto space-y-2">
                    <div className="flex space-x-2 md:space-x-3">
                      <Input
                        value={currentMessage}
                        onChange={(e) => setCurrentMessage(e.target.value)}
                        onKeyDown={handleKeyPress}
                        aria-label="Message MyPlug"
                        placeholder="Tell us what you have in mind..."
                        className="flex-1 rounded-full border-border focus:border-orange-500 focus:ring-orange-500 text-sm md:text-base px-4 h-11"
                      />
                      <Button
                        onClick={() => handleSendMessage()}
                        disabled={isSending || !currentMessage.trim()}
                        aria-label="Send message"
                        className="rounded-full bg-orange-500 hover:bg-orange-600 text-white w-11 h-11 flex-shrink-0 shadow-sm disabled:opacity-40"
                        size="icon"
                      >
                        <Send className="h-4 w-4" />
                      </Button>
                    </div>
                    <p className="text-[11px] md:text-xs text-muted-foreground text-center">
                      MyPlug can make mistakes, kindly review products before checkout
                    </p>
                  </div>
                </div>
              </>
            )}
          </div>
        </SidebarInset>
      </div>
      
      {/* Product Quick View Modal */}
      <ChatProductQuickView
        product={selectedProduct}
        open={showProductQuickView}
        onAddToCart={handleRequestAddToCart}
        onToggleLike={handleRequestAddToWishlist}
        onClose={() => {
          setShowProductQuickView(false);
          setSelectedProduct(null);
          loadCartItems();
        }}
      />
      <CartModal
        isOpen={showCart}
        onClose={() => {
          setShowCart(false);
          loadCartItems();
        }}
        user={user}
        cartItems={chatCartItems}
        onRemoveFromCart={() => {}}
        onUpdateQuantity={() => {}}
      />

      {pendingWishlistProduct && user && (
        <NameCollectionDialog key={pendingWishlistProduct.id} userId={user.id} product={pendingWishlistProduct} type="wishlist"
          onClose={() => setPendingWishlistProduct(null)} onSaved={loadWishlistGroups} />
      )}
    </SidebarProvider>
  );
};

export default Chat;
