// @ts-nocheck
import { supabase } from '@/integrations/supabase/client';

export interface ChatSession {
  id: string;
  user_id: string;
  session_title?: string;
  platform: 'website' | 'mobile_app';
  language?: string;
  started_at: string;
  ended_at?: string;
  is_active: boolean;
  message_count: number;
  created_at: string;
  updated_at: string;
}

export class ChatSessionService {
  /**
   * Create a new chat session for a user
   */
  static async createNewChatSession(
    userId: string,
    platform: 'website' | 'mobile_app' = 'website',
    language?: string,
    sessionTitle?: string
  ): Promise<ChatSession> {
    try {
      const { data, error } = await supabase
        .from('chat_sessions')
        .insert({
          user_id: userId,
          platform,
          language: language || 'en',
          session_title: sessionTitle || `Chat Session - ${new Date().toLocaleString()}`,
          is_active: true,
          message_count: 0
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error creating chat session:', error);
      throw error;
    }
  }

  /**
   * End an active chat session
   */
  static async endChatSession(sessionId: string): Promise<void> {
    try {
      const { error } = await supabase
        .from('chat_sessions')
        .update({
          is_active: false,
          ended_at: new Date().toISOString()
        })
        .eq('id', sessionId);

      if (error) throw error;
    } catch (error) {
      console.error('Error ending chat session:', error);
      throw error;
    }
  }

  /**
   * Get user's active chat session for a platform
   */
  static async getActiveChatSession(
    userId: string,
    platform: 'website' | 'mobile_app' = 'website'
  ): Promise<ChatSession | null> {
    try {
      const { data, error } = await supabase
        .from('chat_sessions')
        .select('*')
        .eq('user_id', userId)
        .eq('platform', platform)
        .eq('is_active', true)
        .order('started_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) throw error;
      return data || null;
    } catch (error) {
      console.error('Error getting active chat session:', error);
      throw error;
    }
  }

  /**
   * Get a specific chat session
   */
  static async getChatSession(sessionId: string): Promise<ChatSession | null> {
    try {
      const { data, error } = await supabase
        .from('chat_sessions')
        .select('*')
        .eq('id', sessionId)
        .maybeSingle();

      if (error) throw error;
      return data || null;
    } catch (error) {
      console.error('Error getting chat session:', error);
      throw error;
    }
  }

  /**
   * Get all sessions for a user
   */
  static async getUserSessions(userId: string): Promise<ChatSession[]> {
    try {
      const { data, error } = await supabase
        .from('chat_sessions')
        .select('*')
        .eq('user_id', userId)
        .order('started_at', { ascending: false });

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error getting user sessions:', error);
      throw error;
    }
  }

  /**
   * Update session title
   */
  static async updateSessionTitle(sessionId: string, title: string): Promise<void> {
    try {
      const { error } = await supabase
        .from('chat_sessions')
        .update({ session_title: title })
        .eq('id', sessionId);

      if (error) throw error;
    } catch (error) {
      console.error('Error updating session title:', error);
      throw error;
    }
  }

  /**
   * Get or create active session (helpful for resuming chats)
   */
  static async getOrCreateActiveSession(
    userId: string,
    platform: 'website' | 'mobile_app' = 'website'
  ): Promise<ChatSession> {
    try {
      // Try to get active session first
      const activeSession = await this.getActiveChatSession(userId, platform);
      
      if (activeSession) {
        return activeSession;
      }

      // Create new session if none exists
      return await this.createNewChatSession(userId, platform);
    } catch (error) {
      console.error('Error in getOrCreateActiveSession:', error);
      throw error;
    }
  }
}
