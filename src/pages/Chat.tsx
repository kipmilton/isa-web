import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/hooks/useAuth";
import AuthDialog from "@/components/auth/AuthDialog";
import { Send, Plus, History, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Sidebar, SidebarContent, SidebarHeader, SidebarMenu, SidebarMenuItem, SidebarProvider, SidebarTrigger, SidebarInset } from "@/components/ui/sidebar";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { ConversationService, ChatConversation } from "@/services/conversationService";
import { ChatSessionService } from "@/services/chatSessionService";
import EnhancedShareButton from "@/components/sharing/EnhancedShareButton";
import { toast } from "sonner";
import { GPTShoppingService } from "@/services/gptShoppingService";
import ChatProductCard from "@/components/shop/ChatProductCard";
import ChatProductQuickView from "@/components/shop/ChatProductQuickView";
import CartModal from "@/components/CartModal";
import useSEO from "@/hooks/useSEO";
import { PAGE_SEO } from "@/utils/seo/seoConfig";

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

const Chat = () => {
  const { user, loading } = useAuth();
  const [showAuth, setShowAuth] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [currentMessage, setCurrentMessage] = useState("");
  const navigate = useNavigate();
  const [chatHistory, setChatHistory] = useState<ChatConversation[]>([]);
  const [currentConversationId, setCurrentConversationId] = useState<string | null>(null);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [isLoadingConversations, setIsLoadingConversations] = useState(false);
  const [conversationHistory, setConversationHistory] = useState<ConversationMessage[]>([]);
  const [detectedLanguage, setDetectedLanguage] = useState<string>('en');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  // Product quick view state
  const [selectedProduct, setSelectedProduct] = useState<ChatProduct | null>(null);
  const [showProductQuickView, setShowProductQuickView] = useState(false);
  const [showCart, setShowCart] = useState(false);

  // SEO for chat page
  useSEO({
    title: PAGE_SEO.chat.title,
    description: PAGE_SEO.chat.description,
    keywords: PAGE_SEO.chat.keywords,
    url: 'https://myplug.co.ke/chat'
  });

  // Load conversations when user is available
  useEffect(() => {
    if (user) {
      loadConversations();
      initializeChatSession();
    }
  }, [user]);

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
        // Parse products from metadata if available
        let products: ChatProduct[] | undefined;
        if (msg.metadata && typeof msg.metadata === 'object' && 'products' in msg.metadata) {
          products = (msg.metadata as any).products;
        }
        
        return {
          id: parseInt(msg.id.replace(/-/g, '').substring(0, 8), 16),
          type: msg.role === 'myplug' ? 'isa' : 'user',
          content: msg.content,
          timestamp: new Date(msg.created_at),
          products
        };
      });
      setMessages(formattedMessages);
      
      // Rebuild conversation history for context
      const historyForGPT: ConversationMessage[] = formattedMessages.map(m => ({
        role: m.type === 'user' ? 'user' : 'assistant',
        content: m.content
      }));
      setConversationHistory(historyForGPT);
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

    // Create conversation if it doesn't exist
    let conversationId = currentConversationId;
    if (!conversationId) {
      try {
        const title = ConversationService.generateConversationTitle(currentMessage);
        const conversation = await ConversationService.createConversation(user.id, title, currentMessage);
        conversationId = conversation.id;
        setCurrentConversationId(conversationId);
        
        // Add to chat history
        setChatHistory(prev => [conversation, ...prev]);
      } catch (error) {
        console.error('Error creating conversation:', error);
        toast.error('Failed to save conversation');
      }
    }

      // Save user message to database
      if (conversationId) {
        try {
          await ConversationService.addMessage(
            conversationId,
            user.id,
            'user',
            currentMessage,
            {
              language: detectedLanguage,
              session_id: currentSessionId
            }
          );
        } catch (error) {
          console.error('Error saving user message:', error);
        }
      }

    // Clear input immediately for better UX
    const messageToSend = currentMessage;
    setCurrentMessage("");

    // Show typing indicator
    const typingMessage: Message = {
      id: Date.now() + 1,
      type: 'isa',
      content: '...',
      timestamp: new Date()
    };
    setMessages(prev => [...prev, typingMessage]);

    try {
      // Get user's first name for personalized greeting
      const { data: profile } = await supabase
        .from('profiles')
        .select('first_name')
        .eq('id', user.id)
        .single();

      // Build conversation history for context
      const historyForGPT: ConversationMessage[] = [
        ...conversationHistory,
        { role: 'user', content: messageToSend }
      ];

      // ⭐ USE GPT SHOPPING SERVICE FOR PRODUCT DISCOVERY ⭐
      const gptResponse = await GPTShoppingService.sendShoppingMessage(
        user.id,
        messageToSend,
        profile?.first_name || undefined,
        historyForGPT,
        detectedLanguage
      );

      // Store detected language for subsequent messages
      const resolvedLanguage = gptResponse.detectedLanguage || detectedLanguage;
      if (gptResponse.detectedLanguage) {
        setDetectedLanguage(gptResponse.detectedLanguage);
      }

      // Remove typing indicator and add real response
      setMessages(prev => prev.filter(m => m.id !== typingMessage.id));

      const isaResponse: Message = {
        id: Date.now() + 2,
        type: 'isa',
        content: gptResponse.message,
        timestamp: new Date(),
        products: gptResponse.products
      };
      
      setMessages(prev => [...prev, isaResponse]);

      // Update conversation history
      setConversationHistory(prev => [
        ...prev,
        { role: 'user', content: messageToSend },
        { role: 'assistant', content: gptResponse.message }
      ]);

      // Save MyPlug AI response to database WITH products metadata
      if (conversationId && gptResponse.success) {
        try {
          const gptResponseAny = gptResponse as any;
          await ConversationService.addMessage(
            conversationId, 
            user.id, 
            'myplug', 
            gptResponse.message,
            {
              products: gptResponse.products,
              language: resolvedLanguage,
              session_id: currentSessionId,
              gpt_metadata: {
                model_used: gptResponseAny.model_used || gptResponseAny.gpt_model,
                tokens: gptResponseAny.tokens || gptResponseAny.gpt_tokens_used,
                sql_queries: gptResponseAny.sql_queries || gptResponseAny.gpt_sql_queries || [],
                function_calls: gptResponseAny.function_calls || gptResponseAny.gpt_function_calls || []
              }
            }
          );
        } catch (error) {
          console.error('Error saving MyPlug AI message:', error);
        }
      }

    } catch (error) {
      // Remove typing indicator
      setMessages(prev => prev.filter(m => m.id !== typingMessage.id));
      
      // Show error message
      const errorMessage: Message = {
        id: Date.now() + 4,
        type: 'isa',
        content: "I'm having trouble right now. Please try again in a moment.",
        timestamp: new Date()
      };
      
      setMessages(prev => [...prev, errorMessage]);
      toast.error('Failed to get response from MyPlug');
    }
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
    setConversationHistory([]);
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

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-xl">Plugging...</div>;
  }

  if (!user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center text-xl gap-6">
        <div>You must be signed in to Ask MyPlug.</div>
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
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background overflow-hidden">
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
                          <div className="flex-shrink-0">
                            <EnhancedShareButton
                              contentType="conversation"
                              contentId={chat.id}
                              contentTitle={chat.title}
                              contentData={chat}
                              variant="ghost"
                              size="sm"
                              showText={false}
                            />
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
          <div className="flex flex-col h-screen max-w-full">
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
                  Tell me what you want - I'll ask about your budget and preferences - I'll instantly display the best products curated just for you - you can then proceed to checkout.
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
                        
                        {/* Product Cards Display */}
                        {message.products && message.products.length > 0 && (
                          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-5 w-full">
                            {message.products.map((product) => (
                              <ChatProductCard
                                key={product.id}
                                product={product}
                                onViewDetails={(p) => {
                                  setSelectedProduct(p);
                                  setShowProductQuickView(true);
                                }}
                              />
                            ))}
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
            <div className="p-3 md:p-4 border-t border-border bg-card">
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
        onClose={() => {
          setShowProductQuickView(false);
          setSelectedProduct(null);
        }}
      />
      <CartModal
        isOpen={showCart}
        onClose={() => setShowCart(false)}
        user={user}
        cartItems={[]}
        onRemoveFromCart={() => {}}
        onUpdateQuantity={() => {}}
      />
    </SidebarProvider>
  );
};

export default Chat;
