import { supabase } from '@/integrations/supabase/client';

type RoleType = 'user' | 'bot' | 'system';

interface ParsedGPTMetadata {
  model_used?: string;
  tokens?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };
  sql_queries?: any[];
  function_calls?: any[];
}

interface ParsedMessage {
  id: string;
  role: RoleType;
  content: string;
  created_at: string;
  products?: any;
  platform?: string;
  language?: string;
  gpt_metadata?: ParsedGPTMetadata;
}

export interface ExportedConversation {
  session_info: {
    session_id: string;
    user_name: string;
    user_gender?: string;
    user_email: string;
    platform: string;
    language?: string;
    started_at: string;
    ended_at?: string;
    total_messages: number;
    total_tokens: number;
    total_sql_queries: number;
  };
  conversation: Array<{
    id: string;
    timestamp: string;
    sender: RoleType;
    message: string;
    products?: any;
    gpt_metadata?: ParsedGPTMetadata;
  }>;
  statistics: {
    total_messages: number;
    total_tokens: number;
    total_sql_queries: number;
    average_tokens_per_message: number;
  };
}

function normalizePlatform(value?: string): 'website' | 'mobile_app' {
  const raw = (value || '').toLowerCase();
  if (raw === 'mobile_app' || raw === 'app' || raw === 'mobile' || raw === 'android' || raw === 'ios') {
    return 'mobile_app';
  }
  return 'website';
}

function parseMessage(raw: any): ParsedMessage {
  const metadata = (raw?.metadata && typeof raw.metadata === 'object') ? raw.metadata : {};
  const gptMetadata = (metadata.gpt_metadata && typeof metadata.gpt_metadata === 'object')
    ? metadata.gpt_metadata
    : undefined;

  return {
    id: raw.id,
    role: raw.role === 'myplug' ? 'bot' : raw.role === 'system' ? 'system' : 'user',
    content: raw.content || '',
    created_at: raw.created_at,
    products: metadata.products,
    platform: metadata.platform,
    language: metadata.language,
    gpt_metadata: gptMetadata
  };
}

function aggregateStats(messages: ParsedMessage[]) {
  const totalTokens = messages.reduce((sum, msg) => sum + (msg.gpt_metadata?.tokens?.total_tokens || 0), 0);
  const totalSQLQueries = messages.reduce((sum, msg) => sum + (msg.gpt_metadata?.sql_queries?.length || 0), 0);
  return { totalTokens, totalSQLQueries };
}

async function getDisplayProfile(userId: string) {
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
}

async function getConversationWithMessages(conversationId: string) {
  const { data: conversation, error: conversationError } = await supabase
    .from('chat_conversations')
    .select('*')
    .eq('id', conversationId)
    .single();

  if (conversationError || !conversation) throw conversationError || new Error('Conversation not found');

  const { data: messagesData, error: messagesError } = await supabase
    .from('chat_messages')
    .select('*')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true });

  if (messagesError) throw messagesError;
  const messages = (messagesData || []).map(parseMessage);

  return { conversation, messages };
}

async function getSessionWithMessages(sessionId: string) {
  const { data: session, error: sessionError } = await supabase
    .from('chat_sessions' as any)
    .select('*')
    .eq('id', sessionId)
    .maybeSingle();

  if (sessionError || !session) return null;

  const { data: messagesData, error: messagesError } = await supabase
    .from('chat_messages' as any)
    .select('*')
    .eq('session_id', sessionId)
    .order('created_at', { ascending: true });

  if (messagesError) throw messagesError;

  const messages: ParsedMessage[] = (messagesData || []).map((msg: any) => {
    const metadata = (msg?.metadata && typeof msg.metadata === 'object') ? msg.metadata : {};
    return {
      id: msg.id,
      role: msg.sender_type === 'bot' ? 'bot' : msg.sender_type === 'system' ? 'system' : 'user',
      content: msg.message_text || msg.content || '',
      created_at: msg.created_at,
      products: msg.products || metadata.products,
      platform: msg.platform || metadata.platform,
      language: msg.language || metadata.language,
      gpt_metadata: {
        model_used: msg.gpt_model || metadata?.gpt_metadata?.model_used,
        tokens: msg.gpt_tokens_used || metadata?.gpt_metadata?.tokens,
        sql_queries: msg.gpt_sql_queries || metadata?.gpt_metadata?.sql_queries || [],
        function_calls: msg.gpt_function_calls || metadata?.gpt_metadata?.function_calls || []
      }
    };
  });

  return { session, messages };
}

export async function exportChatForTraining(conversationId: string): Promise<ExportedConversation> {
  const sessionBundle = await getSessionWithMessages(conversationId);

  if (sessionBundle) {
    const { session, messages } = sessionBundle;
    const userProfile = await getDisplayProfile(session.user_id);

    const { totalTokens, totalSQLQueries } = aggregateStats(messages);
    const platform = normalizePlatform(session.platform || messages.find((m) => !!m.platform)?.platform);
    const language = session.language || messages.find((m) => !!m.language)?.language || 'en';

    return {
      session_info: {
        session_id: session.id,
        user_name: userProfile.full_name,
        user_gender: userProfile.gender,
        user_email: userProfile.email,
        platform,
        language,
        started_at: session.started_at || session.created_at,
        ended_at: session.ended_at || session.updated_at,
        total_messages: messages.length,
        total_tokens: totalTokens,
        total_sql_queries: totalSQLQueries
      },
      conversation: messages.map((msg) => ({
        id: msg.id,
        timestamp: msg.created_at,
        sender: msg.role,
        message: msg.content,
        products: msg.products,
        gpt_metadata: msg.gpt_metadata
      })),
      statistics: {
        total_messages: messages.length,
        total_tokens: totalTokens,
        total_sql_queries: totalSQLQueries,
        average_tokens_per_message: messages.length > 0 ? totalTokens / messages.length : 0
      }
    };
  }

  const { conversation, messages } = await getConversationWithMessages(conversationId);

  let profile: any = null;
  const { data: profileData } = await supabase
    .from('profiles')
    .select('id, first_name, last_name, gender, email')
    .eq('id', conversation.user_id)
    .maybeSingle();
  profile = profileData || null;

  const { totalTokens, totalSQLQueries } = aggregateStats(messages);
  const platform = normalizePlatform(messages.find((m) => !!m.platform)?.platform);
  const language = messages.find((m) => !!m.language)?.language || 'en';
  const fullName = [profile?.first_name, profile?.last_name].filter(Boolean).join(' ').trim();

  return {
    session_info: {
      session_id: conversation.id,
      user_name: fullName || 'Unknown',
      user_gender: profile?.gender,
      user_email: profile?.email || 'unknown@example.com',
      platform,
      language,
      started_at: conversation.created_at,
      ended_at: conversation.updated_at,
      total_messages: messages.length,
      total_tokens: totalTokens,
      total_sql_queries: totalSQLQueries
    },
    conversation: messages.map((msg) => ({
      id: msg.id,
      timestamp: msg.created_at,
      sender: msg.role,
      message: msg.content,
      products: msg.products,
      gpt_metadata: msg.gpt_metadata
    })),
    statistics: {
      total_messages: messages.length,
      total_tokens: totalTokens,
      total_sql_queries: totalSQLQueries,
      average_tokens_per_message: messages.length > 0 ? totalTokens / messages.length : 0
    }
  };
}

export async function exportAsJSONL(conversationId: string): Promise<string> {
  const trainingData = await exportChatForTraining(conversationId);
  const lines: string[] = [];

  lines.push(JSON.stringify({ type: 'session_info', ...trainingData.session_info }));

  const messages = trainingData.conversation;
  for (let i = 0; i < messages.length; i += 2) {
    const userMsg = messages[i];
    const botMsg = messages[i + 1];
    if (userMsg && botMsg && userMsg.sender === 'user' && botMsg.sender === 'bot') {
      lines.push(JSON.stringify({
        instruction: userMsg.message,
        input: '',
        output: botMsg.message,
        metadata: {
          timestamp: botMsg.timestamp,
          model: botMsg.gpt_metadata?.model_used,
          tokens: botMsg.gpt_metadata?.tokens,
          sql_queries: botMsg.gpt_metadata?.sql_queries?.length || 0,
          function_calls: botMsg.gpt_metadata?.function_calls?.length || 0
        }
      }));
    }
  }

  return lines.join('\n');
}

export async function exportAsCSV(conversationId: string): Promise<string> {
  const trainingData = await exportChatForTraining(conversationId);
  const csvLines: string[] = ['Timestamp,Sender,Message,GPT_Model,Tokens_Used,SQL_Queries,Function_Calls,Language'];

  for (const msg of trainingData.conversation) {
    const message = `"${(msg.message || '').replace(/"/g, '""')}"`;
    csvLines.push(
      `${new Date(msg.timestamp).toLocaleString()},${msg.sender},${message},${msg.gpt_metadata?.model_used || ''},${msg.gpt_metadata?.tokens?.total_tokens || 0},${msg.gpt_metadata?.sql_queries?.length || 0},${msg.gpt_metadata?.function_calls?.length || 0},${trainingData.session_info.language || 'en'}`
    );
  }

  return csvLines.join('\n');
}

export async function exportAsTXT(conversationId: string): Promise<string> {
  const trainingData = await exportChatForTraining(conversationId);
  const lines: string[] = [];

  lines.push('='.repeat(80));
  lines.push('CONVERSATION EXPORT');
  lines.push('='.repeat(80));
  lines.push('');
  lines.push(`User: ${trainingData.session_info.user_name}`);
  lines.push(`Email: ${trainingData.session_info.user_email}`);
  lines.push(`Gender: ${trainingData.session_info.user_gender || 'Not specified'}`);
  lines.push(`Platform: ${trainingData.session_info.platform}`);
  lines.push(`Language: ${(trainingData.session_info.language || 'en').toUpperCase()}`);
  lines.push(`Started: ${new Date(trainingData.session_info.started_at).toLocaleString()}`);
  lines.push(`Ended: ${new Date(trainingData.session_info.ended_at || trainingData.session_info.started_at).toLocaleString()}`);
  lines.push('');
  lines.push(`Total Messages: ${trainingData.statistics.total_messages}`);
  lines.push(`Total Tokens: ${trainingData.statistics.total_tokens}`);
  lines.push(`Total SQL Queries: ${trainingData.statistics.total_sql_queries}`);
  lines.push('');

  for (const msg of trainingData.conversation) {
    lines.push(`[${new Date(msg.timestamp).toLocaleString()}] ${msg.sender.toUpperCase()}`);
    lines.push(msg.message);
    if (msg.gpt_metadata) {
      lines.push(`  Model: ${msg.gpt_metadata.model_used || '-'}`);
      lines.push(`  Tokens: ${msg.gpt_metadata.tokens?.total_tokens || 0}`);
      lines.push(`  SQL Queries: ${msg.gpt_metadata.sql_queries?.length || 0}`);
      lines.push(`  Function Calls: ${msg.gpt_metadata.function_calls?.length || 0}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

export function downloadFile(content: string, filename: string, mimeType: string = 'text/plain'): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function getAllConversationsForAdmin(
  limit: number = 20,
  offset: number = 0,
  filters?: {
    platform?: string;
    language?: string;
    startDate?: string;
    endDate?: string;
    searchTerm?: string;
  }
): Promise<{ data: any[]; count: number }> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not authenticated');

  let query = supabase
    .from('chat_sessions' as any)
    .select('*', { count: 'exact' });

  if (filters?.startDate) query = query.gte('started_at', filters.startDate);
  if (filters?.endDate) query = query.lte('started_at', filters.endDate);

  const { data: conversations, error } = await query
    .order('started_at', { ascending: false })
    .range(offset, offset + limit - 1);
  if (error) throw error;

  const rows = await Promise.all((conversations || []).map(async (conv: any) => {
    const [profile, { data: rawMessages }] = await Promise.all([
      getDisplayProfile(conv.user_id),
      supabase
        .from('chat_messages' as any)
        .select('*')
        .eq('session_id', conv.id)
        .order('created_at', { ascending: true })
    ]);

    const messages = (rawMessages || []).map(parseMessage);
    const { totalTokens, totalSQLQueries } = aggregateStats(messages);
    const platform = normalizePlatform(conv.platform || messages.find((m) => !!m.platform)?.platform);
    const language = conv.language || messages.find((m) => !!m.language)?.language || 'en';

    return {
      id: conv.id,
      user_profiles: {
        full_name: profile.full_name,
        gender: profile.gender,
        email: profile.email
      },
      platform,
      language,
      started_at: conv.started_at || conv.created_at,
      ended_at: conv.ended_at || conv.updated_at,
      is_active: !!conv.is_active,
      message_count: conv.message_count ?? messages.length,
      sql_query_count: totalSQLQueries,
      total_tokens: totalTokens
    };
  }));

  let filtered = rows;
  if (filters?.platform) filtered = filtered.filter((r) => r.platform === filters.platform);
  if (filters?.language) filtered = filtered.filter((r) => r.language === filters.language);
  if (filters?.searchTerm) {
    const s = filters.searchTerm.toLowerCase();
    filtered = filtered.filter((r) =>
      r.user_profiles.full_name.toLowerCase().includes(s) ||
      r.user_profiles.email.toLowerCase().includes(s)
    );
  }

  return { data: filtered, count: filtered.length };
}
