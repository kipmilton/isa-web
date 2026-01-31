# ChatGPT Integration Guide

This document outlines the integration of ChatGPT/OpenAI API across the MyPlug e-commerce platform.

## Overview

ChatGPT has been integrated into three main sections of the application:

1. **Gift Section** (`/gift`) - AI-powered gift suggestions
2. **Chat Section** (`/chat`) - Shopping assistant using ChatGPT
3. **Shop Section** (`/shop`) - AI-enhanced search functionality

## Setup Instructions

### 1. Get OpenAI API Key

1. Visit [OpenAI API Platform](https://platform.openai.com)
2. Sign up or log in to your account
3. Navigate to API keys section
4. Create a new secret key
5. Copy the key (it will only be shown once)

### 2. Configure Environment Variables

Update the `.env` file with your OpenAI API key:

```env
VITE_OPENAI_API_KEY=sk-proj-your-actual-api-key-here
```

> ⚠️ **Important**: Never commit your API key to version control. The `.env` file should be in `.gitignore`.

### 3. Install Dependencies (Already Included)

The required packages are already installed:
- `@google/generative-ai` - For fallback Gemini integration

## Features

### 1. Gift Section (`/gift`)

**Location**: `/src/pages/Gift.tsx`

**Functionality**:
- Users provide recipient details (age, gender, hobbies, budget, occasion)
- ChatGPT analyzes the information and suggests gift categories
- Products are filtered based on:
  - ChatGPT-suggested categories
  - Budget range specified by user
- Displays top 8 product recommendations

**How It Works**:
```typescript
const gptResponse = await OpenAIService.getGiftSuggestions(
  age, gender, relationship, hobbies, budgetMin, budgetMax, occasion
);
```

**Fallback**: If ChatGPT is unavailable, the system falls back to rule-based category suggestions.

### 2. Chat Section (`/chat`)

**Location**: `/src/pages/Chat.tsx`

**Functionality**:
- Real-time shopping assistant powered by ChatGPT
- Users ask questions about products in natural language
- ChatGPT provides helpful, friendly responses
- Conversations are saved for history
- Supports product recommendations and shopping queries

**How It Works**:
```typescript
const gptResponse = await OpenAIService.getShoppingAssistance(userMessage);
```

**Fallback**: If OpenAI is unavailable, the system attempts to use the Gemini API through `ChatService.sendMessage()`.

**Features**:
- Maintains conversation history
- Context-aware responses
- Natural language understanding for product searches
- Seamless fallback to Gemini API

### 3. Shop Section (`/shop`)

**Location**: `/src/pages/ShopDashboard.tsx`

**Functionality**:
- Enhanced search using ChatGPT
- When users search, ChatGPT:
  - Refines the search query for better results
  - Extracts relevant filters (category, price range)
  - Improves search accuracy

**How It Works**:
```typescript
const result = await OpenAIService.generateSearchQuery(userMessage);
```

**Integration Points**:
- Search input field with "Search" button (now includes Sparkles icon)
- Works with Enter key or button click
- Automatically applies extracted filters

## Service Architecture

### OpenAI Service (`/src/services/openaiService.ts`)

The central service for all ChatGPT interactions.

**Key Methods**:

#### `getGiftSuggestions()`
Analyzes gift recipient details and returns category suggestions.

**Parameters**:
- `age`: Recipient's age
- `gender`: Recipient's gender
- `relationship`: Relationship to giver
- `hobbies`: Recipient's interests
- `budgetMin`: Minimum budget (KES)
- `budgetMax`: Maximum budget (KES)
- `specialOccasion`: Occasion type (birthday, wedding, etc.)

**Returns**:
```typescript
{
  success: boolean;
  message: string;
  suggestions?: string[];
}
```

#### `getShoppingAssistance()`
Provides natural language shopping assistance.

**Parameters**:
- `userMessage`: User's question or request
- `userContext`: Optional user profile data

**Returns**:
```typescript
{
  success: boolean;
  message: string;
  hasProducts?: boolean;
  products?: Product[];
}
```

#### `generateSearchQuery()`
Refines search queries and extracts filters.

**Parameters**:
- `userMessage`: User's search query

**Returns**:
```typescript
{
  query: string;
  filters?: {
    category?: string;
    minPrice?: number;
    maxPrice?: number;
    attributes?: string;
  };
}
```

### Configuration

- **Model**: `gpt-3.5-turbo` (cost-effective and fast)
- **API Endpoint**: `https://api.openai.com/v1/chat/completions`
- **Temperature**: 0.7 (balanced creativity and consistency)
- **Max Tokens**: 500 for gift suggestions, 300 for shopping, 200 for search

## Error Handling

### Gift Section
- Primary: ChatGPT suggestions
- Fallback: Rule-based category suggestions (age/occasion-based)

### Chat Section
- Primary: ChatGPT for shopping assistance
- Fallback: Gemini API through existing ChatService
- Error Message: "I'm having trouble right now. Please try again in a moment."

### Shop Section
- Primary: ChatGPT for search enhancement
- Fallback: Regular search (if AI fails, continues with normal search)
- Silent Failure: No error shown to user, search continues normally

## Usage Examples

### Gift Section Usage Flow
```
1. User enters recipient details
2. Clicks "Get Suggestions"
3. ChatGPT analyzes the input
4. System finds matching products
5. Displays recommended gifts
6. User adds items to cart
```

### Chat Section Usage Flow
```
1. User types shopping question
2. System sends to ChatGPT
3. ChatGPT provides helpful response
4. Optional: Products displayed if relevant
5. User can add items directly from chat
```

### Shop Search Usage Flow
```
1. User enters search query
2. Clicks "Search" or presses Enter
3. ChatGPT refines the query
4. Extracts relevant filters
5. Results filtered by AI suggestions
6. Display matching products
```

## API Costs

**OpenAI Pricing** (as of 2024):
- Input: ~$0.50 per 1M tokens
- Output: ~$1.50 per 1M tokens

**Estimated Monthly Usage**:
- Gift suggestions: ~50 users × 3 calls = 150 calls
- Chat interactions: ~1000 messages
- Search queries: ~2000 searches
- **Estimated Cost**: $10-20/month for typical usage

## Security Considerations

1. **API Key**: Stored in `.env`, never exposed to client
2. **Rate Limiting**: Consider implementing rate limits per user
3. **Content Moderation**: OpenAI API includes content filtering
4. **User Data**: No sensitive user data sent to OpenAI except product preferences

## Troubleshooting

### "Failed to get gift suggestions"
- Check if `VITE_OPENAI_API_KEY` is set correctly in `.env`
- Verify OpenAI account has sufficient credits
- Check API key has appropriate permissions

### "I'm having trouble right now" (Chat Section)
- Verify API key and internet connection
- Check OpenAI API status at [status.openai.com](https://status.openai.com)
- Review API usage limits in OpenAI dashboard

### Search not showing AI enhancement
- Ensure API key is configured
- Check browser console for errors
- Verify internet connection

## Future Enhancements

1. **Cost Optimization**:
   - Cache common queries
   - Use GPT-4 for complex queries only
   - Implement response caching

2. **Features**:
   - Conversational context in chat (multi-turn conversations)
   - Product comparison suggestions
   - Personalized recommendations based on history
   - Voice input/output for chat section

3. **Performance**:
   - Response streaming for faster feedback
   - Optimized prompt engineering
   - User preference learning

## Support

For issues or questions about ChatGPT integration:

1. Check OpenAI documentation: https://platform.openai.com/docs
2. Review error logs in browser developer console
3. Check `.env` configuration
4. Verify API key validity and credits

## Related Files

- `/src/services/openaiService.ts` - Core OpenAI integration
- `/src/pages/Gift.tsx` - Gift suggestions implementation
- `/src/pages/Chat.tsx` - Chat interface
- `/src/pages/ShopDashboard.tsx` - Shop with AI search
- `.env` - Environment variables

---

**Last Updated**: January 31, 2026
**Status**: Production Ready
