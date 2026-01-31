/**
 * OpenAI Integration Service
 * Handles ChatGPT API calls for gift suggestions and shopping assistance
 */

interface OpenAIResponse {
  success: boolean;
  message: string;
  suggestions?: string[];
  error?: string;
}

export class OpenAIService {
  private static readonly OPENAI_API_KEY = import.meta.env.VITE_OPENAI_API_KEY;
  private static readonly OPENAI_ENDPOINT = 'https://api.openai.com/v1/chat/completions';
  private static readonly MODEL = 'gpt-3.5-turbo';

  /**
   * Get gift suggestions from ChatGPT based on recipient details
   */
  static async getGiftSuggestions(
    age: string,
    gender: string,
    relationship: string,
    hobbies: string,
    budgetMin: string,
    budgetMax: string,
    specialOccasion: string
  ): Promise<OpenAIResponse> {
    try {
      const prompt = `You are a gift recommendation expert. Based on the following recipient details, provide 5 specific gift category suggestions and brief descriptions:

Recipient Age: ${age}
Gender: ${gender}
Relationship to Giver: ${relationship}
Hobbies & Interests: ${hobbies}
Budget Range: KES ${budgetMin} - KES ${budgetMax}
Occasion: ${specialOccasion}

Please provide specific, practical gift suggestions that fit the budget and interests. Format your response as a numbered list with the category name followed by a brief explanation.`;

      const response = await fetch(this.OPENAI_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.OPENAI_API_KEY}`
        },
        body: JSON.stringify({
          model: this.MODEL,
          messages: [
            {
              role: 'system',
              content: 'You are a helpful gift recommendation assistant. Provide thoughtful, practical gift suggestions based on recipient details.'
            },
            {
              role: 'user',
              content: prompt
            }
          ],
          temperature: 0.7,
          max_tokens: 500
        })
      });

      if (!response.ok) {
        const error = await response.json();
        console.error('OpenAI API error:', error);
        throw new Error(`OpenAI API error: ${error.error?.message || 'Unknown error'}`);
      }

      const data = await response.json();
      const message = data.choices[0].message.content;

      return {
        success: true,
        message,
        suggestions: this.parseGiftSuggestions(message)
      };
    } catch (error) {
      console.error('Error getting gift suggestions:', error);
      return {
        success: false,
        message: 'MyPlug cannot be reached at the moment. Please try again later.',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Get shopping assistance from ChatGPT
   */
  static async getShoppingAssistance(userMessage: string, userContext?: any): Promise<OpenAIResponse> {
    try {
      const systemPrompt = this.buildShoppingSystemPrompt(userContext);

      const response = await fetch(this.OPENAI_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.OPENAI_API_KEY}`
        },
        body: JSON.stringify({
          model: this.MODEL,
          messages: [
            {
              role: 'system',
              content: systemPrompt
            },
            {
              role: 'user',
              content: userMessage
            }
          ],
          temperature: 0.7,
          max_tokens: 300
        })
      });

      if (!response.ok) {
        const error = await response.json();
        console.error('OpenAI API error:', error);
        throw new Error(`OpenAI API error: ${error.error?.message || 'Unknown error'}`);
      }

      const data = await response.json();
      const message = data.choices[0].message.content;

      return {
        success: true,
        message
      };
    } catch (error) {
      console.error('Error getting shopping assistance:', error);
      return {
        success: false,
        message: 'MyPlug cannot be reached at the moment. Please try again later.',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Generate product search queries from natural language
   */
  static async generateSearchQuery(userMessage: string): Promise<{ query: string; filters?: Record<string, any> }> {
    try {
      const prompt = `Extract and refine the product search query from this message. Also suggest relevant filters if applicable.
Message: "${userMessage}"

Respond in JSON format:
{
  "query": "refined search term",
  "category": "if applicable, otherwise null",
  "minPrice": "if mentioned, otherwise null",
  "maxPrice": "if mentioned, otherwise null",
  "attributes": "any specific attributes mentioned"
}`;

      const response = await fetch(this.OPENAI_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.OPENAI_API_KEY}`
        },
        body: JSON.stringify({
          model: this.MODEL,
          messages: [
            {
              role: 'system',
              content: 'You are a shopping assistant that helps refine product searches. Always respond with valid JSON.'
            },
            {
              role: 'user',
              content: prompt
            }
          ],
          temperature: 0.5,
          max_tokens: 200
        })
      });

      if (!response.ok) {
        throw new Error('Failed to generate search query');
      }

      const data = await response.json();
      const responseText = data.choices[0].message.content;

      // Try to parse JSON response
      try {
        const parsed = JSON.parse(responseText);
        return {
          query: parsed.query || userMessage,
          filters: {
            category: parsed.category,
            minPrice: parsed.minPrice ? parseInt(parsed.minPrice) : undefined,
            maxPrice: parsed.maxPrice ? parseInt(parsed.maxPrice) : undefined,
            attributes: parsed.attributes
          }
        };
      } catch {
        return { query: userMessage };
      }
    } catch (error) {
      console.error('Error generating search query:', error);
      return { query: userMessage };
    }
  }

  /**
   * Build context-aware system prompt for shopping assistance
   */
  private static buildShoppingSystemPrompt(userContext?: any): string {
    let prompt = `You are MyPlug, a friendly and helpful shopping assistant for an e-commerce platform in Kenya. 
You help customers find products, answer questions about items, and provide shopping recommendations.
You provide concise, helpful responses (2-3 sentences maximum).
Always be friendly and professional.`;

    if (userContext) {
      if (userContext.firstName) {
        prompt += `\nThe user's name is ${userContext.firstName}.`;
      }
      if (userContext.stylePreferences && userContext.stylePreferences.length > 0) {
        prompt += `\nThe user prefers: ${userContext.stylePreferences.join(', ')}.`;
      }
    }

    prompt += `\nWhen users ask about products, help them by suggesting search queries or categories.
When appropriate, mention related products or suggest complementary items.
Always encourage users to browse our shop for the best selection.`;

    return prompt;
  }

  /**
   * Parse gift suggestions from ChatGPT response
   */
  private static parseGiftSuggestions(response: string): string[] {
    const suggestions: string[] = [];
    const lines = response.split('\n').filter(line => line.trim());

    for (const line of lines) {
      // Match numbered items (1. Item, 2. Item, etc.)
      const match = line.match(/^\d+\.\s*(.+)/);
      if (match) {
        suggestions.push(match[1].trim());
      }
    }

    return suggestions.length > 0 ? suggestions : [response];
  }

  /**
   * Check if OpenAI API key is configured
   */
  static isConfigured(): boolean {
    return !!this.OPENAI_API_KEY && this.OPENAI_API_KEY !== 'undefined';
  }
}
