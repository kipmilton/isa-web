// @ts-nocheck
import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Copy, Download, Loader } from 'lucide-react';
import { toast } from 'sonner';
import {
  exportChatForTraining,
  downloadFile,
} from '@/utils/exportConversations';

interface Message {
  id: string;
  created_at: string;
  sender_type: string;
  message_text: string;
  gpt_model?: string;
  gpt_tokens_used?: any;
  gpt_sql_queries?: any[];
  gpt_sql_results?: any[];
  gpt_function_calls?: any[];
  gpt_reasoning?: string;
  images?: any;
  products?: any;
}

interface Session {
  id: string;
  user_id: string;
  session_title?: string;
  platform: string;
  language?: string;
  started_at: string;
  ended_at?: string;
  is_active: boolean;
  message_count: number;
  user_profiles?: {
    full_name: string;
    gender?: string;
    email: string;
  };
}

interface ConversationDetailModalProps {
  conversationId: string;
  isOpen: boolean;
  onClose: () => void;
}

export default function ConversationDetailModal({
  conversationId,
  isOpen,
  onClose,
}: ConversationDetailModalProps) {
  const [session, setSession] = useState<Session | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [expandedMessage, setExpandedMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && conversationId) {
      fetchConversationDetails();
    }
  }, [isOpen, conversationId]);

  const loadAllMessages = async () => {
    const rows: any[] = [];
    const pageSize = 500;
    for (let offset = 0; ; offset += pageSize) {
      const { data, error } = await supabase.from('messages').select('*')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true }).order('id', { ascending: true })
        .range(offset, offset + pageSize - 1);
      if (error) return { data: null, error };
      rows.push(...(data || []));
      if (!data || data.length < pageSize) return { data: rows, error: null };
    }
  };

  const fetchConversationDetails = async () => {
    setLoading(true);
    try {
      const getDisplayProfile = async (userId: string) => {
        const { data: userProfile } = await supabase
          .from('user_profiles' as any)
          .select('id, full_name, gender, email')
          .eq('id', userId)
          .maybeSingle();

        if (userProfile) {
          return {
            full_name: userProfile.full_name || 'Unknown',
            gender: userProfile.gender,
            email: userProfile.email || 'unknown@example.com'
          };
        }

        const { data: profile } = await supabase
          .from('profiles')
          .select('id, first_name, last_name, gender, email')
          .eq('id', userId)
          .maybeSingle();

        const fullName = [profile?.first_name, profile?.last_name].filter(Boolean).join(' ').trim();
        return {
          full_name: fullName || 'Unknown',
          gender: profile?.gender,
          email: profile?.email || 'unknown@example.com'
        };
      };

      // Attempt to load conversation via maybeSingle (graceful, may return null)
      let conversationData: any = null;

      {
        const { data, error } = await supabase
          .from('conversations')
          .select('*')
          .eq('id', conversationId)
          .maybeSingle();
        if (!error && data) {
          conversationData = data;
        }
      }

      // If we found it, set up messages and session immediately
      if (conversationData) {
        const [profileData, { data: messagesData, error: messagesError }] = await Promise.all([
          getDisplayProfile(conversationData.user_id),
          loadAllMessages()
        ]);

        if (messagesError) throw messagesError;

        const mappedMessages: Message[] = (messagesData || []).map((msg: any) => {
          const metadata = (msg.metadata && typeof msg.metadata === 'object') ? msg.metadata : {};
          const gptMetadata = (metadata.gpt_metadata && typeof metadata.gpt_metadata === 'object') ? metadata.gpt_metadata : {};
          return {
            id: msg.id,
            created_at: msg.created_at,
            sender_type: msg.role === 'myplug' ? 'bot' : msg.role,
            message_text: msg.content || '',
            gpt_model: gptMetadata.model_used,
            gpt_tokens_used: gptMetadata.tokens,
            gpt_sql_queries: gptMetadata.sql_queries || [],
            gpt_function_calls: gptMetadata.function_calls || [],
            products: metadata.products
          };
        });

        setMessages(mappedMessages);
        setSession({
          id: conversationData.id,
          user_id: conversationData.user_id,
          session_title: conversationData.title,
          platform: 'website',
          language: 'en',
          started_at: conversationData.created_at,
          ended_at: conversationData.updated_at,
          is_active: !conversationData.is_archived,
          message_count: mappedMessages.length,
          user_profiles: {
            full_name: profileData.full_name,
            gender: profileData.gender,
            email: profileData.email
          }
        });
        return;
      }

      // Fallback: fetch with strict single (will throw if missing)
      const { data: conversationDataStrict, error: conversationErrorStrict } = await supabase
        .from('conversations')
        .select('*')
        .eq('id', conversationId)
        .single();

      if (conversationErrorStrict) throw conversationErrorStrict;
      conversationData = conversationDataStrict;

      const userProfile = await getDisplayProfile(conversationData.user_id);

      // Fetch messages
      const { data: messagesData, error: messagesError } = await loadAllMessages();

      if (messagesError) throw messagesError;
      const mappedMessages: Message[] = (messagesData || []).map((msg: any) => {
        const metadata = (msg.metadata && typeof msg.metadata === 'object') ? msg.metadata : {};
        const gptMetadata = (metadata.gpt_metadata && typeof metadata.gpt_metadata === 'object') ? metadata.gpt_metadata : {};
        return {
          id: msg.id,
          created_at: msg.created_at,
          sender_type: msg.role === 'myplug' ? 'bot' : msg.role,
          message_text: msg.content || '',
          gpt_model: gptMetadata.model_used,
          gpt_tokens_used: gptMetadata.tokens,
          gpt_sql_queries: gptMetadata.sql_queries || [],
          gpt_function_calls: gptMetadata.function_calls || [],
          products: metadata.products
        };
      });
      setMessages(mappedMessages);

      const language = ((messagesData || []).map((m: any) => m.metadata?.language).find(Boolean) || 'en') as string;
      const platformRaw = ((messagesData || []).map((m: any) => m.metadata?.platform).find(Boolean) || 'website') as string;
      const platform = ['mobile_app', 'app', 'mobile', 'android', 'ios'].includes(platformRaw?.toLowerCase()) ? 'mobile_app' : 'website';

      setSession({
        id: conversationData.id,
        user_id: conversationData.user_id,
        session_title: conversationData.title,
        platform,
        language,
        started_at: conversationData.created_at,
        ended_at: conversationData.updated_at,
        is_active: !conversationData.is_archived,
        message_count: mappedMessages.length,
        user_profiles: {
          full_name: userProfile.full_name,
          gender: userProfile.gender,
          email: userProfile.email
        }
      });
    } catch (error) {
      console.error('Error fetching conversation details:', error);
      toast.error('Failed to load conversation details');
    } finally {
      setLoading(false);
    }
  };

  const handleExportJSON = async () => {
    setExporting(true);
    try {
      const data = await exportChatForTraining(conversationId);
      downloadFile(
        JSON.stringify(data, null, 2),
        `training_${conversationId}.json`,
        'application/json'
      );
      toast.success('Exported as JSON');
    } catch (error) {
      console.error('Error exporting:', error);
      toast.error('Failed to export');
    } finally {
      setExporting(false);
    }
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied to clipboard`);
  };

  if (!isOpen) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="w-[calc(100%-1rem)] max-w-5xl h-[90dvh] overflow-hidden flex flex-col">
        <DialogHeader className="shrink-0 min-w-0">
          <DialogTitle>Conversation Details</DialogTitle>
          <DialogDescription>
            {session?.user_profiles?.full_name || 'Customer conversation'} ? {messages.length} messages
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader className="w-8 h-8 animate-spin" />
          </div>
        ) : (
          <div className="min-h-0 flex-1 overflow-hidden flex flex-col">
            <Tabs defaultValue="conversation" className="min-h-0 flex-1 overflow-hidden flex flex-col">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="conversation">Conversation</TabsTrigger>
                <TabsTrigger value="metadata">Metadata</TabsTrigger>
                <TabsTrigger value="statistics">Statistics</TabsTrigger>
              </TabsList>

              {/* Conversation Tab */}
              <TabsContent value="conversation" className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                <div className="w-full min-w-0 pr-3">
                  <div className="space-y-4 pb-6">
                    {messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`p-4 rounded-lg border ${
                          msg.sender_type === 'user'
                            ? 'bg-blue-50 border-blue-200'
                            : 'bg-gray-50 border-gray-200'
                        }`}
                      >
                        <div className="flex justify-between items-start mb-2">
                          <div>
                            <span className="font-semibold text-sm">
                              {msg.sender_type === 'user' ? '👤 User' : '🤖 Bot'}
                            </span>
                            <span className="text-xs text-gray-500 ml-2">
                              {new Date(msg.created_at).toLocaleString()}
                            </span>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              copyToClipboard(msg.message_text, 'Message')
                            }
                          >
                            <Copy className="w-4 h-4" />
                          </Button>
                        </div>

                        <p className="text-sm whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                          {msg.message_text}
                        </p>

                        {/* Show products if any */}
                        {msg.products && (
                          <div className="mt-3 pt-3 border-t border-gray-200">
                            <p className="text-xs font-semibold text-gray-600 mb-2">
                              Products Mentioned
                            </p>
                            <div className="text-xs">
                              {Array.isArray(msg.products) ? (
                                msg.products.slice(0, 3).map((product: any, idx: number) => (
                                  <div key={idx} className="mb-1">
                                    • {product.name} (${product.price})
                                  </div>
                                ))
                              ) : (
                                <div>• {typeof msg.products === 'string' ? msg.products : JSON.stringify(msg.products)}</div>
                              )}
                              {Array.isArray(msg.products) && msg.products.length > 3 && (
                                <div className="text-gray-500">and {msg.products.length - 3} more...</div>
                              )}
                            </div>
                          </div>
                        )}

                        {/* GPT Metadata for bot messages */}
                        {msg.sender_type === 'bot' && msg.gpt_model && (
                          <div
                            className="mt-3 pt-3 border-t border-gray-300 cursor-pointer"
                            onClick={() =>
                              setExpandedMessage(
                                expandedMessage === msg.id ? null : msg.id
                              )
                            }
                          >
                            <p className="text-xs font-semibold text-gray-700 hover:text-gray-900">
                              📊 GPT Metadata {expandedMessage === msg.id ? '▼' : '▶'}
                            </p>

                            {expandedMessage === msg.id && (
                              <div className="mt-2 space-y-2 text-xs text-gray-600">
                                {msg.gpt_model && (
                                  <div>
                                    <span className="font-semibold">Model:</span> {msg.gpt_model}
                                  </div>
                                )}
                                {msg.gpt_tokens_used && (
                                  <div>
                                    <span className="font-semibold">Tokens:</span> Input{' '}
                                    {msg.gpt_tokens_used.prompt_tokens}, Output{' '}
                                    {msg.gpt_tokens_used.completion_tokens}, Total{' '}
                                    {msg.gpt_tokens_used.total_tokens}
                                  </div>
                                )}
                                {msg.gpt_sql_queries && msg.gpt_sql_queries.length > 0 && (
                                  <div>
                                    <span className="font-semibold">SQL Queries ({msg.gpt_sql_queries.length}):</span>
                                    <div className="mt-1 space-y-1">
                                      {msg.gpt_sql_queries.map((query: any, idx: number) => (
                                        <div
                                          key={idx}
                                          className="bg-gray-100 p-1 rounded font-mono text-xs overflow-auto"
                                        >
                                          {query.query || JSON.stringify(query)}
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                                {msg.gpt_function_calls && msg.gpt_function_calls.length > 0 && (
                                  <div>
                                    <span className="font-semibold">Function Calls:</span>
                                    <div className="mt-1">
                                      {msg.gpt_function_calls.map((call: any, idx: number) => (
                                        <div key={idx} className="bg-gray-100 p-1 rounded">
                                          {call.name}
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                                {msg.gpt_reasoning && (
                                  <div>
                                    <span className="font-semibold">Reasoning:</span>
                                    <p className="mt-1 bg-gray-100 p-2 rounded">
                                      {msg.gpt_reasoning}
                                    </p>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </TabsContent>

              {/* Metadata Tab */}
              <TabsContent value="metadata" className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                <div className="w-full min-w-0 pr-3">
                  <div className="space-y-4 pb-6">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-gray-50 p-4 rounded-lg">
                        <p className="text-sm font-semibold text-gray-700">User Information</p>
                        <div className="mt-2 space-y-2 text-sm">
                          <div>
                            <span className="text-gray-600">Name:</span>
                            <p className="font-medium">
                              {session?.user_profiles?.full_name || 'Not available'}
                            </p>
                          </div>
                          <div>
                            <span className="text-gray-600">Email:</span>
                            <p className="font-medium">
                              {session?.user_profiles?.email || 'Not available'}
                            </p>
                          </div>
                          <div>
                            <span className="text-gray-600">Gender:</span>
                            <p className="font-medium">
                              {session?.user_profiles?.gender || 'Not specified'}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="bg-gray-50 p-4 rounded-lg">
                        <p className="text-sm font-semibold text-gray-700">Session Information</p>
                        <div className="mt-2 space-y-2 text-sm">
                          <div>
                            <span className="text-gray-600">Platform:</span>
                            <p className="font-medium capitalize">{session?.platform}</p>
                          </div>
                          <div>
                            <span className="text-gray-600">Language:</span>
                            <p className="font-medium">
                              {(session?.language || 'English').toUpperCase()}
                            </p>
                          </div>
                          <div>
                            <span className="text-gray-600">Status:</span>
                            <p className="font-medium">
                              {session?.is_active ? '🟢 Active' : '🔴 Ended'}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="bg-gray-50 p-4 rounded-lg">
                      <p className="text-sm font-semibold text-gray-700 mb-2">Timing</p>
                      <div className="space-y-2 text-sm">
                        <div>
                          <span className="text-gray-600">Started:</span>
                          <p className="font-medium">
                            {session && new Date(session.started_at).toLocaleString()}
                          </p>
                        </div>
                        {session?.ended_at && (
                          <div>
                            <span className="text-gray-600">Ended:</span>
                            <p className="font-medium">
                              {new Date(session.ended_at).toLocaleString()}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </TabsContent>

              {/* Statistics Tab */}
              <TabsContent value="statistics" className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                <div className="w-full min-w-0 pr-3">
                  <div className="space-y-4 pb-6">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-blue-50 border border-blue-200 p-4 rounded-lg">
                        <p className="text-sm font-semibold text-blue-900">Total Messages</p>
                        <p className="text-3xl font-bold text-blue-600 mt-2">
                          {messages.length}
                        </p>
                      </div>

                      <div className="bg-green-50 border border-green-200 p-4 rounded-lg">
                        <p className="text-sm font-semibold text-green-900">User Messages</p>
                        <p className="text-3xl font-bold text-green-600 mt-2">
                          {messages.filter((m) => m.sender_type === 'user').length}
                        </p>
                      </div>

                      <div className="bg-purple-50 border border-purple-200 p-4 rounded-lg">
                        <p className="text-sm font-semibold text-purple-900">Bot Messages</p>
                        <p className="text-3xl font-bold text-purple-600 mt-2">
                          {messages.filter((m) => m.sender_type === 'bot').length}
                        </p>
                      </div>

                      <div className="bg-orange-50 border border-orange-200 p-4 rounded-lg">
                        <p className="text-sm font-semibold text-orange-900">Total Tokens</p>
                        <p className="text-3xl font-bold text-orange-600 mt-2">
                          {messages
                            .filter((m) => m.sender_type === 'bot')
                            .reduce(
                              (sum, m) => sum + (m.gpt_tokens_used?.total_tokens || 0),
                              0
                            )
                            .toLocaleString()}
                        </p>
                      </div>
                    </div>

                    <div className="bg-gray-50 p-4 rounded-lg">
                      <p className="text-sm font-semibold text-gray-700 mb-3">GPT Models Used</p>
                      <div className="space-y-2">
                        {messages
                          .filter((m) => m.gpt_model)
                          .reduce(
                            (acc, m) => {
                              const model = m.gpt_model!;
                              const existing = acc.find((x) => x.model === model);
                              if (existing) {
                                existing.count++;
                              } else {
                                acc.push({ model, count: 1 });
                              }
                              return acc;
                            },
                            [] as { model: string; count: number }[]
                          )
                          .map((item) => (
                            <div key={item.model} className="flex justify-between text-sm">
                              <span className="text-gray-600">{item.model}</span>
                              <span className="font-medium">{item.count} times</span>
                            </div>
                          ))}
                      </div>
                    </div>

                    <div className="bg-gray-50 p-4 rounded-lg">
                      <p className="text-sm font-semibold text-gray-700 mb-3">SQL Queries</p>
                      <div className="text-sm">
                        <span className="text-gray-600">Total executed:</span>
                        <p className="text-2xl font-bold text-gray-900">
                          {messages
                            .filter((m) => m.sender_type === 'bot')
                            .reduce(
                              (sum, m) => sum + (m.gpt_sql_queries?.length || 0),
                              0
                            )}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </TabsContent>
            </Tabs>

            {/* Export Button */}
            <div className="bg-gray-50 border-t p-4 flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={onClose}
              >
                Close
              </Button>
              <Button
                onClick={handleExportJSON}
                disabled={exporting}
              >
                {exporting ? (
                  <>
                    <Loader className="w-4 h-4 mr-2 animate-spin" />
                    Exporting...
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4 mr-2" />
                    Export as JSON
                  </>
                )}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
