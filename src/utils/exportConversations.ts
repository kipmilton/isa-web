import { supabase } from '@/integrations/supabase/client';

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
    sender: string;
    message: string;
    images?: any;
    products?: any;
    gpt_metadata?: {
      model_used?: string;
      request?: any;
      response?: any;
      sql_queries?: any[];
      sql_results?: any[];
      function_calls?: any[];
      tokens?: any;
      reasoning?: string;
      tools_used?: any[];
      errors?: any;
    };
  }>;
  statistics: {
    total_messages: number;
    total_tokens: number;
    total_sql_queries: number;
    average_tokens_per_message: number;
  };
}

/**
 * Export conversation as JSON for Ollama training
 */
export async function exportChatForTraining(sessionId: string): Promise<ExportedConversation> {
  try {
    // Fetch session (without relationship join)
    const { data: session, error: sessionError } = await supabase
      .from('chat_sessions')
      .select('*')
      .eq('id', sessionId)
      .single();

    if (sessionError) {
      console.error('Error fetching session:', JSON.stringify(sessionError, null, 2));
      throw sessionError;
    }
    if (!session) throw new Error('Session not found');

    // Fetch user profile separately
    let userProfile: any = null;
    try {
      if (session.user_id) {
        const { data: profileData, error: profileError } = await supabase
          .from('user_profiles')
          .select('id, full_name, gender, email')
          .eq('id', session.user_id)
          .maybeSingle();
        if (!profileError) userProfile = profileData || null;
      }
    } catch (err) {
      console.warn('Error fetching user profile for export:', err);
    }

    // Fetch all messages with GPT metadata
    const { data: messages, error: messagesError } = await supabase
      .from('chat_messages')
      .select('*')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: true });

    if (messagesError) throw messagesError;

    // Calculate statistics
    const botMessages = messages?.filter(m => m.sender_type === 'bot') || [];
    const totalTokens = botMessages.reduce((sum: number, m: any) => {
      const tokens = m.gpt_tokens_used?.total_tokens || 0;
      return sum + tokens;
    }, 0);

    const totalSQLQueries = botMessages.reduce((sum: number, m: any) => {
      const queries = m.gpt_sql_queries?.length || 0;
      return sum + queries;
    }, 0);

    // Format training data
    const trainingData: ExportedConversation = {
      session_info: {
        session_id: session.id,
        user_name: userProfile?.full_name || 'Unknown',
        user_gender: userProfile?.gender,
        user_email: userProfile?.email || 'unknown@example.com',
        platform: session.platform,
        language: session.language,
        started_at: session.started_at,
        ended_at: session.ended_at,
        total_messages: messages?.length || 0,
        total_tokens: totalTokens,
        total_sql_queries: totalSQLQueries
      },
      conversation: (messages || []).map(msg => ({
        id: msg.id,
        timestamp: msg.created_at,
        sender: msg.sender_type,
        message: msg.message_text,
        images: msg.images || undefined,
        products: msg.products || undefined,
        gpt_metadata: msg.sender_type === 'bot' ? {
          model_used: msg.gpt_model,
          request: msg.gpt_request,
          response: msg.gpt_response,
          sql_queries: msg.gpt_sql_queries,
          sql_results: msg.gpt_sql_results,
          function_calls: msg.gpt_function_calls,
          tokens: msg.gpt_tokens_used,
          reasoning: msg.gpt_reasoning,
          tools_used: msg.gpt_tools_used,
          errors: msg.gpt_error_logs
        } : undefined
      })),
      statistics: {
        total_messages: messages?.length || 0,
        total_tokens: totalTokens,
        total_sql_queries: totalSQLQueries,
        average_tokens_per_message: (messages?.length || 0) > 0 ? totalTokens / (messages?.length || 1) : 0
      }
    };

    return trainingData;
  } catch (error) {
    console.error('Error exporting chat for training:', error);
    throw error;
  }
}

/**
 * Export as JSONL (one JSON object per line) for Ollama
 */
export async function exportAsJSONL(sessionId: string): Promise<string> {
  try {
    const trainingData = await exportChatForTraining(sessionId);
    const lines: string[] = [];

    // Add header with session info
    lines.push(JSON.stringify({
      type: 'session_info',
      ...trainingData.session_info
    }));

    // Add each user/bot exchange as a training pair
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
  } catch (error) {
    console.error('Error exporting as JSONL:', error);
    throw error;
  }
}

/**
 * Export as CSV
 */
export async function exportAsCSV(sessionId: string): Promise<string> {
  try {
    const trainingData = await exportChatForTraining(sessionId);
    const csvLines: string[] = [];

    // Add header
    csvLines.push(
      'Timestamp,Sender,Message,GPT_Model,Tokens_Used,SQL_Queries,Function_Calls,Language'
    );

    // Add data
    for (const msg of trainingData.conversation) {
      const timestamp = new Date(msg.timestamp).toLocaleString();
      const sender = msg.sender;
      const message = `"${msg.message.replace(/"/g, '""')}"`;
      const model = msg.gpt_metadata?.model_used || '';
      const tokens = msg.gpt_metadata?.tokens?.total_tokens || 0;
      const sqlQueries = msg.gpt_metadata?.sql_queries?.length || 0;
      const functionCalls = msg.gpt_metadata?.function_calls?.length || 0;
      const language = trainingData.session_info.language || 'en';

      csvLines.push(
        `${timestamp},${sender},${message},${model},${tokens},${sqlQueries},${functionCalls},${language}`
      );
    }

    return csvLines.join('\n');
  } catch (error) {
    console.error('Error exporting as CSV:', error);
    throw error;
  }
}

/**
 * Export as human-readable TXT
 */
export async function exportAsTXT(sessionId: string): Promise<string> {
  try {
    const trainingData = await exportChatForTraining(sessionId);
    const lines: string[] = [];

    // Add header
    lines.push('='.repeat(80));
    lines.push('CONVERSATION EXPORT');
    lines.push('='.repeat(80));
    lines.push('');

    // Add session info
    lines.push('SESSION INFORMATION');
    lines.push('-'.repeat(80));
    lines.push(`User: ${trainingData.session_info.user_name}`);
    lines.push(`Email: ${trainingData.session_info.user_email}`);
    lines.push(`Gender: ${trainingData.session_info.user_gender || 'Not specified'}`);
    lines.push(`Platform: ${trainingData.session_info.platform}`);
    lines.push(`Language: ${trainingData.session_info.language || 'English'}`);
    lines.push(`Started: ${new Date(trainingData.session_info.started_at).toLocaleString()}`);
    if (trainingData.session_info.ended_at) {
      lines.push(`Ended: ${new Date(trainingData.session_info.ended_at).toLocaleString()}`);
    }
    lines.push('');

    // Add statistics
    lines.push('STATISTICS');
    lines.push('-'.repeat(80));
    lines.push(`Total Messages: ${trainingData.statistics.total_messages}`);
    lines.push(`Total Tokens: ${trainingData.statistics.total_tokens}`);
    lines.push(`Avg Tokens/Message: ${trainingData.statistics.average_tokens_per_message.toFixed(2)}`);
    lines.push(`Total SQL Queries: ${trainingData.statistics.total_sql_queries}`);
    lines.push('');

    // Add conversation
    lines.push('CONVERSATION');
    lines.push('='.repeat(80));
    lines.push('');

    for (const msg of trainingData.conversation) {
      const timestamp = new Date(msg.timestamp).toLocaleString();
      const sender = msg.sender.toUpperCase();

      lines.push(`[${timestamp}] ${sender}`);
      lines.push('-'.repeat(40));
      lines.push(msg.message);

      // Add GPT metadata for bot messages
      if (msg.gpt_metadata) {
        lines.push('');
        lines.push('[GPT METADATA]');
        if (msg.gpt_metadata.model_used) {
          lines.push(`  Model: ${msg.gpt_metadata.model_used}`);
        }
        if (msg.gpt_metadata.tokens) {
          lines.push(`  Tokens - Prompt: ${msg.gpt_metadata.tokens.prompt_tokens || 0}, Completion: ${msg.gpt_metadata.tokens.completion_tokens || 0}, Total: ${msg.gpt_metadata.tokens.total_tokens || 0}`);
        }
        if (msg.gpt_metadata.sql_queries && msg.gpt_metadata.sql_queries.length > 0) {
          lines.push(`  SQL Queries: ${msg.gpt_metadata.sql_queries.length}`);
          for (const query of msg.gpt_metadata.sql_queries) {
            if (query.query) {
              lines.push(`    - ${query.query}`);
            }
          }
        }
        if (msg.gpt_metadata.function_calls && msg.gpt_metadata.function_calls.length > 0) {
          lines.push(`  Function Calls: ${msg.gpt_metadata.function_calls.length}`);
          for (const call of msg.gpt_metadata.function_calls) {
            lines.push(`    - ${call.name}`);
          }
        }
      }

      lines.push('');
    }

    lines.push('='.repeat(80));
    lines.push('END OF CONVERSATION');
    lines.push('='.repeat(80));

    return lines.join('\n');
  } catch (error) {
    console.error('Error exporting as TXT:', error);
    throw error;
  }
}

/**
 * Helper function to download file
 */
export function downloadFile(
  content: string,
  filename: string,
  mimeType: string = 'text/plain'
): void {
  try {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  } catch (error) {
    console.error('Error downloading file:', error);
    throw error;
  }
}

/**
 * Get all conversations for admin dashboard (with pagination)
 */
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
  try {
    // Check authentication (access control is handled at the Admin page level)
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      throw new Error('Not authenticated');
    }

    // Fetch chat_sessions
    let query = supabase
      .from('chat_sessions')
      .select('*', { count: 'exact' });

    // Apply filters
    if (filters?.platform) {
      query = query.eq('platform', filters.platform);
    }
    if (filters?.language) {
      query = query.eq('language', filters.language);
    }
    if (filters?.startDate) {
      query = query.gte('started_at', filters.startDate);
    }
    if (filters?.endDate) {
      query = query.lte('started_at', filters.endDate);
    }

    const { data, error, count } = await query
      .order('started_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      console.error('Detailed Supabase error:', {
        code: error.code,
        message: error.message,
        details: (error as any).details,
        hint: (error as any).hint,
      });
      throw error;
    }

    // Fetch user profiles for all user_ids in the sessions
    const userIds = (data || []).map(s => s.user_id).filter(Boolean);
    let userProfiles: any = {};
    
    if (userIds.length > 0) {
      const { data: profiles, error: profileError } = await supabase
        .from('user_profiles')
        .select('id, full_name, gender, email')
        .in('id', userIds);
      
      if (profileError) {
        console.warn('Error fetching user profiles:', profileError);
      } else if (profiles) {
        profiles.forEach(profile => {
          userProfiles[profile.id] = profile;
        });
      }
    }

    // Enrich sessions with user profile data
    let enrichedData = (data || []).map(session => ({
      ...session,
      user_profiles: userProfiles[session.user_id] || {
        full_name: 'Unknown',
        gender: undefined,
        email: 'unknown@example.com'
      }
    }));

    // Filter by search term if provided (client-side search on name/email)
    if (filters?.searchTerm) {
      const searchLower = filters.searchTerm.toLowerCase();
      enrichedData = enrichedData.filter(session => {
        const name = session.user_profiles?.full_name?.toLowerCase() || '';
        const email = session.user_profiles?.email?.toLowerCase() || '';
        return name.includes(searchLower) || email.includes(searchLower);
      });
    }

    return { data: enrichedData, count: count || 0 };
  } catch (error) {
    console.error('Error getting conversations for admin:', error);
    throw error;
  }
}
