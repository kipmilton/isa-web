/**
 * GPT Shopping Service
 * Handles OpenAI GPT-powered shopping assistance through Supabase Edge Function
 */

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
  description?: string;
}

interface GPTResponse {
  success: boolean;
  message: string;
  products?: ChatProduct[];
  hasProducts: boolean;
  error?: string;
  detectedLanguage?: string;
}

interface ConversationMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface GiftContext {
  age: string;
  gender: string;
  relationship: string;
  hobbies: string;
  budgetMin: string;
  budgetMax: string;
  occasion: string;
  additionalInfo?: string;
}

const SUPABASE_URL = 'https://cwaeldxeuqxzcohnflun.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN3YWVsZHhldXF4emNvaG5mbHVuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTA4NTQyNjYsImV4cCI6MjA2NjQzMDI2Nn0.Mq1BIhsvpT78f5TNqXaejRSnERehVfo9teJ_lk-UllY';

export class GPTShoppingService {
  /**
   * Send a shopping message to GPT and get product recommendations
   */
  static async sendShoppingMessage(
    userId: string,
    message: string,
    userName?: string,
    conversationHistory?: ConversationMessage[],
    detectedLanguage?: string
  ): Promise<GPTResponse> {
    try {
      const response = await fetch(
        `${SUPABASE_URL}/functions/v1/gpt-shopping`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${SUPABASE_ANON_KEY}`
          },
          body: JSON.stringify({
            userId,
            message,
            userName,
            conversationHistory,
            mode: 'shopping',
            detectedLanguage
          })
        }
      );

      if (!response.ok) {
        const errorText = await response.text();
        console.error('GPT Shopping API error:', response.status, errorText);
        throw new Error(`API error: ${response.status}`);
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error('GPT Shopping Service error:', error);
      return {
        success: false,
        message: "I'm having trouble connecting right now. Please try again in a moment.",
        hasProducts: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Get gift recommendations based on recipient details
   */
  static async getGiftRecommendations(
    userId: string,
    giftContext: GiftContext
  ): Promise<GPTResponse> {
    try {
      let message = `Find gift recommendations for a ${giftContext.age} year old ${giftContext.gender} who is my ${giftContext.relationship}. They enjoy ${giftContext.hobbies}. The occasion is ${giftContext.occasion}. Budget is KES ${giftContext.budgetMin} to ${giftContext.budgetMax}.`;
      
      if (giftContext.additionalInfo) {
        message += ` Additional info: ${giftContext.additionalInfo}`;
      }

      const response = await fetch(
        `${SUPABASE_URL}/functions/v1/gpt-shopping`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${SUPABASE_ANON_KEY}`
          },
          body: JSON.stringify({
            userId,
            message,
            mode: 'gift',
            giftContext
          })
        }
      );

      if (!response.ok) {
        const errorText = await response.text();
        console.error('GPT Gift API error:', response.status, errorText);
        throw new Error(`API error: ${response.status}`);
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error('GPT Gift Service error:', error);
      return {
        success: false,
        message: "I'm having trouble finding gift suggestions right now. Please try again.",
        hasProducts: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
}
