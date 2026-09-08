// @ts-nocheck
import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Send, Plus, History, ShoppingBag } from "lucide-react";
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
}

interface ConversationMessage {
  role: 'user' | 'assistant';
  content: string;
}

// Helper function to render message content with clickable links
const renderMessageContent = (content: string, onCartClick?: () => void) => {
  // Match markdown-style links: [text](url) or **[text](url)**
  const linkRegex = /\*?\*?\[([^\]]+)\]\(([^)]+)\)\*?\*?/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match;

  while ((match = linkRegex.exec(content)) !== null) {
    // Add text before the link
    if (match.index > lastIndex) {
      parts.push(content.slice(lastIndex, match.index));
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
  
  // Add remaining text
  if (lastIndex < content.length) {
    parts.push(content.slice(lastIndex));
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

const Chat = () => {
  const { user, loading } = useAuth();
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
      setMessages(formattedMessages);
      
      // conversationHistory not needed on frontend now
      // const historyForGPT: ConversationMessage[] = formattedMessages.map(m => ({
      //   role: m.type === 'user' ? 'user' : 'assistant',
      //   content: m.content
      // }));
      // setConversationHistory(historyForGPT);
    } catch (error) {
      console.error('Error loading conversation messages:', error);
      toast.error('Failed to load conversation');
    }
  };

  const handleSendMessage = async () => {
    if (!currentMessage.trim() || !user) return;

    const newUserMessage: Message = {
      id: Date.now(),
      type: 'user',
      content: currentMessage,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, newUserMessage]);

    // ensure conversation exists
    let conversationId = currentConversationId;
    if (!conversationId) {
      try {
        const conv = await ConversationService.newConversation(user.id);
        conversationId = conv?.id || null;
        setCurrentConversationId(conversationId);
        if (conv) setChatHistory(prev => [conv, ...prev]);
      } catch (err) {
        console.error('Error creating conversation:', err);
        toast.error('Failed to create conversation');
      }
    }

    // Clear input for UX
    const messageToSend = currentMessage;
    setCurrentMessage("");

    // show typing
    const typingMessage: Message = { id: Date.now() + 1, type: 'isa', content: '...', timestamp: new Date() };
    setMessages(prev => [...prev, typingMessage]);

    try {
      // call chat API with a 20s timeout so a hung request can't lock the input
      const { data: { user: authUser } } = await supabase.auth.getUser();
      const invokePromise = supabase.functions.invoke('myplug-chat', {
        body: {
          action: 'chat',
          message: messageToSend,
          userId: authUser?.id,
          conversationId
        }
      });
      const timeoutPromise = new Promise<{ data: any; error: any }>((resolve) =>
        setTimeout(() => resolve({ data: null, error: { message: 'timeout', __timeout: true } }), 20000)
      );
      const { data: chatResult, error: chatError } = (await Promise.race([
        invokePromise,
        timeoutPromise,
      ])) as any;

      if (chatError) {
        if (chatError.__timeout) {
          setMessages(prev => prev.filter(m => m.id !== typingMessage.id));
          setMessages(prev => [...prev, {
            id: Date.now() + 4,
            type: 'isa',
            content: "Something went wrong generating a reply. Please try again.",
            timestamp: new Date(),
            retryable: true,
            retryText: messageToSend,
          } as any]);
          return;
        }
        throw chatError;
      }

      const assistantText = chatResult?.response || "I'm sorry, I couldn't process that.";
      const isaResponse: Message = {
        id: Date.now() + 2,
        type: 'isa',
        content: assistantText,
        timestamp: new Date(),
        products: Array.isArray(chatResult?.products) ? chatResult.products.map(normalizeChatProduct) : []
      };

      // Normalize full product snapshot at send time so reopen/share doesn't need re-fetch
      const rawProducts: any[] = Array.isArray(chatResult?.products) ? chatResult.products : [];
      const productSnapshot = rawProducts.map((p: any) => ({
        id: p.id ?? p.product_id,
        name: p.name,
        price: p.price,
        original_price: p.original_price ?? p.originalPrice ?? null,
        main_image: p.main_image ?? p.image_url ?? p.imageUrl ?? null,
        image_url: p.image_url ?? p.main_image ?? p.imageUrl ?? null,
        description: p.description ?? p.short_description ?? null,
        short_description: p.short_description ?? p.description ?? null,
        rating: p.rating ?? null,
        review_count: p.review_count ?? p.reviewCount ?? null,
        main_category: p.main_category ?? null,
        subcategory: p.subcategory ?? p.sub_category ?? null,
        sub_subcategory: p.sub_subcategory ?? p.sub_sub_category ?? null,
        brand: p.brand ?? null,
      }));

      if (chatResult?.response) {
        const isaResponse: Message = {
          id: Date.now() + 2,
          type: 'isa',
          content: chatResult.response,
          timestamp: new Date(),
          products: productSnapshot as any,
        };
        setMessages(prev => prev.filter(m => m.id !== typingMessage.id));
        setMessages(prev => [...prev, isaResponse]);
      } else {
        // Edge function returned 200 but no usable response — give user a clear fallback
        setMessages(prev => prev.filter(m => m.id !== typingMessage.id));
        setMessages(prev => [...prev, {
          id: Date.now() + 2,
          type: 'isa',
          content: "Something went wrong generating a reply. Please try again.",
          timestamp: new Date(),
        }]);
      }

      // refresh conversation history state if needed (not required for backend)
      await loadConversations();
    } catch (err) {
      console.error('Chat send error:', err);
      setMessages(prev => prev.filter(m => m.id !== typingMessage.id));
      setMessages(prev => [...prev, { id: Date.now()+3, type: 'isa', content: "An error occurred. Please try again.", timestamp: new Date() }]);
    }
  };

  const retrySend = (text: string) => {
    setCurrentMessage(text);
    setTimeout(() => handleSendMessage(), 0);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const startNewChat = async () => {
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
    if (!user?.id) {
      navigate('/auth');
      return;
    }

    const existingItems = chatCartItems.filter((item: any) => item.product_id === product.id);
    if (existingItems.length > 0) {
      await Promise.all(existingItems.map((item: any) => OrderService.removeFromCart(item.id)));
      await loadCartItems();
      toast.success("Removed from cart!");
      return;
    }

    setPendingCartProduct(product);
    setCartNameMode(existingCartNames.length > 0 ? 'existing' : 'new');
    setSelectedExistingCartName(existingCartNames[0] || '');
    setNewCartName('');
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
    if (!user?.id) {
      navigate('/auth');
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

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-xl">Plugging...</div>;
  }

  if (!user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center text-xl gap-6">
        <div>You must be signed in to Ask MyPlug.</div>
        <Button
          className="bg-orange-500 hover:bg-orange-600 text-white px-8 py-3 rounded-full text-lg shadow-lg"
          onClick={() => navigate('/auth')}
        >
          Sign In
        </Button>
      </div>
    );
  }

  return (
    <SidebarProvider>
      <div className="min-h-[var(--app-height,100dvh)] flex w-full bg-background overflow-hidden">
        <Sidebar className="border-r border-border">
          <SidebarHeader className="p-3 md:p-4 border-b border-border">
            <div className="flex items-center space-x-2">
              <img src="/MyPlug.png" alt="MyPlug Logo" className="h-5 w-5 md:h-6 md:w-6" />
              <span className="font-semibold text-foreground text-sm md:text-base">MyPlug Chat</span>
            </div>
            <Button 
              onClick={startNewChat}
              className="w-full mt-3 bg-orange-500 hover:bg-orange-600 text-white text-xs md:text-sm"
              size="sm"
            >
              <Plus className="h-3 w-3 md:h-4 md:w-4 mr-2" />
              New Chat
            </Button>
          </SidebarHeader>
          
          <SidebarContent>
            <div className="p-3 md:p-4">
              <div className="flex items-center space-x-2 text-xs md:text-sm text-muted-foreground mb-3">
                <History className="h-3 w-3 md:h-4 md:w-4" />
                <span>Recent Chats</span>
                <button
                  onClick={startNewChat}
                  className="ml-auto text-gray-400 hover:text-gray-600"
                  title="New chat"
                >
                  <Plus className="h-3 w-3 md:h-4 md:w-4" />
                </button>
              </div>
              
              <SidebarMenu>
                {isLoadingConversations ? (
                  <div className="text-center py-4 text-muted-foreground text-xs md:text-sm">Loading conversations...</div>
                ) : chatHistory.length === 0 ? (
                  <div className="text-center py-4 text-muted-foreground text-xs md:text-sm">No conversations yet</div>
                ) : (
                  chatHistory.map((chat) => (
                    <SidebarMenuItem key={chat.id}>
                      <div className="flex items-center w-full gap-1">
                        <div 
                          className="flex-1 p-2 md:p-3 hover:bg-muted rounded-lg cursor-pointer"
                          onClick={() => selectConversation(chat.id)}
                        >
                          <div className="flex-1 min-w-0">
                            <div className="font-medium text-xs md:text-sm text-foreground truncate">
                              {chat.title}
                            </div>
                            <div className="text-xs text-muted-foreground truncate mt-1">
                              {chat.preview}
                            </div>
                            <div className="text-xs text-muted-foreground/70 mt-1">
                              {formatTime(new Date(chat.updated_at))}
                            </div>
                          </div>
                        </div>
                        {currentConversationId === chat.id && (
                          <div className="flex-shrink-0 flex items-center space-x-1">
                            <EnhancedShareButton
                              contentType="conversation"
                              contentId={chat.id}
                              contentTitle={chat.title}
                              contentData={chat}
                              variant="ghost"
                              size="sm"
                              showText={false}
                            />
                            <button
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
                              className="text-gray-400 hover:text-red-500"
                              title="Delete conversation"
                            >
                              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                            </button>
                          </div>
                        )}
                      </div>
                    </SidebarMenuItem>
                  ))
                )}
              </SidebarMenu>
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
                  <img src="/MyPlug.png" alt="MyPlug Logo" className="h-5 w-5 md:h-6 md:w-6 flex-shrink-0" />
                  <h1 className="text-lg md:text-xl font-semibold text-foreground truncate">Ask MyPlug</h1>
                </div>
              </div>
              <div className="flex items-center space-x-2 md:space-x-4 flex-shrink-0">
                <div className="text-xs md:text-sm text-muted-foreground hidden md:block">
                  Your Shopping Assistant
                </div>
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
                  <Button className="bg-white border border-orange-300 text-orange-600 hover:bg-orange-50 px-2 md:px-4 py-2 hover:scale-105 transition-transform flex items-center">
                    <ShoppingBag className="h-4 w-4 md:mr-2" />
                    <span className="hidden md:inline">Back to Shop</span>
                  </Button>
                </Link>
              </div>
            </div>

            {/* Chat Messages */}
            <ScrollArea className="flex-1 p-3 md:p-4">
              {messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center px-4">
                  <img src="/MyPlug.png" alt="MyPlug Logo" className="h-12 w-12 md:h-16 md:w-16 mb-4" />
                  <h2 className="text-xl md:text-2xl font-semibold text-foreground mb-2">
                    Hi! I'm MyPlug 👋
                  </h2>
                  <p className="text-sm md:text-base text-muted-foreground mb-6 max-w-md">
                  Let’s find something you’ll love. Tell me what you’re looking for, and I’ll curate pieces that match your style, mood, and vibe.
                  </p>
                </div>
              ) : (
                <div className="space-y-3 md:space-y-4 max-w-4xl mx-auto px-2 md:px-0">
                  {messages.map((message) => (
                    <div
                      key={message.id}
                      className={`flex ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[90%] md:max-w-[85%] lg:max-w-md px-3 md:px-4 py-2 md:py-3 rounded-2xl ${
                          message.type === 'user'
                            ? 'bg-orange-500 text-white'
                            : 'bg-card border border-border text-card-foreground'
                        } ${message.type === 'isa' && message.products?.length ? 'w-full md:w-[90%] lg:w-[88%] lg:max-w-none' : ''}`}
                      >
                        {message.type === 'isa' && (
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center space-x-2">
                              <img src="/MyPlug.png" alt="MyPlug Logo" className="h-3 w-3 md:h-4 md:w-4" />
                              <span className="text-xs font-medium text-primary">MyPlug</span>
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
                        <p className="text-xs md:text-sm leading-relaxed break-words">
                          {renderMessageContent(message.content, () => setShowCart(true))}
                        </p>
                        <div className="text-xs opacity-70 mt-1 md:mt-2">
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
                              <ChatProductCard
                                key={product.id}
                                product={product}
                                onAddToCart={handleRequestAddToCart}
                                onToggleLike={handleRequestAddToWishlist}
                                onViewDetails={(p) => {
                                  setSelectedProduct(p);
                                  setShowProductQuickView(true);
                                }}
                              />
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
            )}
          </ScrollArea>

            {/* Input Area */}
            <div className="p-3 md:p-4 border-t border-border bg-card pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <div className="max-w-4xl mx-auto">
                <div className="flex space-x-2 md:space-x-3">
                  <Input
                    value={currentMessage}
                    onChange={(e) => setCurrentMessage(e.target.value)}
                    onKeyPress={handleKeyPress}
                    placeholder="Ask MyPlug about products..."
                    className="flex-1 rounded-full border-border focus:border-primary focus:ring-primary text-sm md:text-base"
                  />
                  <Button
                    onClick={handleSendMessage}
                    disabled={!currentMessage.trim()}
                    className="rounded-full bg-orange-500 hover:bg-orange-600 text-white px-3 md:px-4 flex-shrink-0"
                    size="icon"
                  >
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground mt-2 text-center hidden md:block">
                  MyPlug can make mistakes. Please verify important information.
                </p>
              </div>
            </div>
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

      <Dialog open={!!pendingCartProduct} onOpenChange={(open) => {
        if (!open) {
          setPendingCartProduct(null);
          setSelectedExistingCartName('');
          setNewCartName('');
        }
      }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Name this cart</DialogTitle>
            <DialogDescription>
              Add this chat product to an existing named cart or create a fresh one like "For Birthday".
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {existingCartNames.length > 0 && (
              <div className="space-y-3">
                <Label>Choose how to save this item</Label>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant={cartNameMode === 'existing' ? 'default' : 'outline'}
                    onClick={() => setCartNameMode('existing')}
                  >
                    Existing cart
                  </Button>
                  <Button
                    type="button"
                    variant={cartNameMode === 'new' ? 'default' : 'outline'}
                    onClick={() => setCartNameMode('new')}
                  >
                    New cart
                  </Button>
                </div>
              </div>
            )}

            {cartNameMode === 'existing' && existingCartNames.length > 0 ? (
              <div className="space-y-2">
                <Label>Select cart name</Label>
                <Select value={selectedExistingCartName} onValueChange={setSelectedExistingCartName}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select an existing cart" />
                  </SelectTrigger>
                  <SelectContent>
                    {existingCartNames.map((name) => (
                      <SelectItem key={name} value={name}>
                        {name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <div className="space-y-2">
                <Label htmlFor="chat-new-cart-name">New cart name</Label>
                <Input
                  id="chat-new-cart-name"
                  value={newCartName}
                  onChange={(e) => setNewCartName(e.target.value)}
                  placeholder='e.g. For Birthday'
                />
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setPendingCartProduct(null);
                  setSelectedExistingCartName('');
                  setNewCartName('');
                }}
              >
                Cancel
              </Button>
              <Button onClick={handleConfirmAddToCart}>
                Add to Cart
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!pendingWishlistProduct} onOpenChange={(open) => {
        if (!open) {
          setPendingWishlistProduct(null);
          setSelectedExistingWishlistGroup('');
          setNewWishlistGroupName('');
        }
      }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Name this wishlist group</DialogTitle>
            <DialogDescription>
              Save this liked item to an existing wishlist group or create a fresh one like "Birthday Ideas".
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {wishlistGroups.length > 0 && (
              <div className="space-y-3">
                <Label>Choose how to save this item</Label>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant={wishlistGroupMode === 'existing' ? 'default' : 'outline'}
                    onClick={() => setWishlistGroupMode('existing')}
                  >
                    Existing group
                  </Button>
                  <Button
                    type="button"
                    variant={wishlistGroupMode === 'new' ? 'default' : 'outline'}
                    onClick={() => setWishlistGroupMode('new')}
                  >
                    New group
                  </Button>
                </div>
              </div>
            )}

            {wishlistGroupMode === 'existing' && wishlistGroups.length > 0 ? (
              <div className="space-y-2">
                <Label>Select wishlist group</Label>
                <Select value={selectedExistingWishlistGroup} onValueChange={setSelectedExistingWishlistGroup}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select an existing group" />
                  </SelectTrigger>
                  <SelectContent>
                    {wishlistGroups.map((group) => (
                      <SelectItem key={group.id} value={group.id}>
                        {group.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <div className="space-y-2">
                <Label htmlFor="chat-new-wishlist-group-name">New wishlist group name</Label>
                <Input
                  id="chat-new-wishlist-group-name"
                  value={newWishlistGroupName}
                  onChange={(e) => setNewWishlistGroupName(e.target.value)}
                  placeholder='e.g. Birthday Ideas'
                />
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setPendingWishlistProduct(null);
                  setSelectedExistingWishlistGroup('');
                  setNewWishlistGroupName('');
                }}
              >
                Cancel
              </Button>
              <Button onClick={handleConfirmAddToWishlist}>
                Save to Wishlist
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </SidebarProvider>
  );
};

export default Chat;
