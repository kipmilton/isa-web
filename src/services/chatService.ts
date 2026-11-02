import { supabase } from "@/integrations/supabase/client";

interface ChatResponse {
  success: boolean;
  message: string;
  products?: Array<{
    product_id: string;
    name: string;
    price: number;
    image_url: string;
    main_category: string;
    sub_category: string;
    sub_sub_category: string;
    brand?: string;
    attributes?: any;
  }>;
  hasProducts: boolean;
  error?: string;
}

export class ChatService {
  static async sendMessage(customerId: string, message: string): Promise<ChatResponse> {
    try {
      const { data, error } = await supabase.functions.invoke('chat', {
        body: {
          customerId,
          message
        }
      });

      if (error) {
        throw error;
      }

      return data;
    } catch (error) {
      console.error('Chat API error:', error);
      return {
        success: false,
        message: "I'm having trouble connecting right now. Please try again in a moment.",
        hasProducts: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
}
