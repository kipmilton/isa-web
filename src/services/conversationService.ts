// @ts-nocheck
import { supabase } from '@/integrations/supabase/client';

export interface ChatConversation {
  id: string;
  user_id: string;
  title: string;
  preview?: string;
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id: string;
  conversation_id: string;
  user_id: string;
  role: 'user' | 'myplug' | 'system';
  content: string;
  metadata?: any;
  created_at: string;
}

export class ConversationService {
  // helper wrappers that talk to the new edge function when possible

  static async newConversation(userId: string) {
    const { data, error } = await supabase.functions.invoke('myplug-chat', {
      body: { action: 'new_conversation', userId }
    });
    if (error) throw error;
    return data?.conversation;
  }

  static async getUserConversations(userId: string): Promise<ChatConversation[]> {
    const { data, error } = await supabase.functions.invoke('myplug-chat', {
      body: { action: 'get_conversations', userId }
    });
    if (error) throw error;
    return data?.conversations || [];
  }

  static async getConversation(conversationId: string, userId: string): Promise<ChatConversation | null> {
    // either call function to fetch the list and filter or query table directly
    const conversations = await this.getUserConversations(userId);
    return conversations.find(c => c.id === conversationId) || null;
  }

  static async getConversationMessages(conversationId: string): Promise<ChatMessage[]> {
    const { data: { user } } = await supabase.auth.getUser();
    const { data, error } = await supabase.functions.invoke('myplug-chat', {
      body: { action: 'get_messages', userId: user?.id, conversationId }
    });
    if (error) throw error;
    return (data?.messages || []).map(msg => ({
      ...msg,
      role: msg.role as 'user' | 'myplug' | 'system'
    }));
  }

  static async addMessage(
    conversationId: string,
    userId: string,
    role: 'user' | 'myplug' | 'system',
    content: string,
    metadata?: any
  ): Promise<any> {
    // we can proxy through chat action if desired (note: messages are stored automatically by the edge function)
    const { data, error } = await supabase.functions.invoke('myplug-chat', {
      body: { action: 'chat', conversationId, userId, message: content }
    });
    if (error) throw error;
    return data;
  }

  static async updateConversation(
    conversationId: string,
    userId: string,
    updates: { title?: string; preview?: string }
  ): Promise<void> {
    try {
      const { error } = await supabase
        .from('chat_conversations')
        .update(updates)
        .eq('id', conversationId)
        .eq('user_id', userId);

      if (error) throw error;
    } catch (error) {
      console.error('Error updating conversation:', error);
      throw error;
    }
  }

  static async deleteConversation(conversationId: string, userId: string): Promise<void> {
    // use edge function which also cleans up associated messages
    const { error } = await supabase.functions.invoke('myplug-chat', {
      body: { action: 'delete_conversation', userId, conversationId }
    });
    if (error) {
      console.error('Error deleting conversation via function:', error);
      throw error;
    }
  }

  static async getSharedConversation(conversationId: string): Promise<ChatConversation | null> {
    try {
      const { data, error } = await supabase
        .from('chat_conversations')
        .select('*')
        .eq('id', conversationId)
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          return null;
        }
        throw error;
      }

      return data;
    } catch (error) {
      console.error('Error getting shared conversation:', error);
      throw error;
    }
  }

  static generateConversationTitle(firstMessage: string): string {
    // Generate a title from the first message
    const words = firstMessage.split(' ').slice(0, 6);
    return words.join(' ') + (firstMessage.split(' ').length > 6 ? '...' : '');
  }
}
