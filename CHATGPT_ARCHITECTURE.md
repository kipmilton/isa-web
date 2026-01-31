# ChatGPT Integration Architecture

## System Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                     MyPlug E-Commerce Platform                   │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐           │
│  │   /gift      │  │   /chat      │  │   /shop      │           │
│  │   Page       │  │   Page       │  │   Dashboard  │           │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘           │
│         │                 │                  │                   │
│         └─────────────────┼──────────────────┘                   │
│                           │                                      │
│                    ┌──────▼──────┐                              │
│                    │ OpenAIService│◄──────┐                      │
│                    │   (NEW)      │       │                      │
│                    └──────┬───────┘       │                      │
│                           │               │                      │
│         ┌─────────────────┼───────┐       │                      │
│         │                 │       │       │                      │
│    ┌────▼────┐    ┌──────▼──┐ ┌──┴──┐    │                      │
│    │  Gift    │    │Shopping │ │Search│   │                      │
│    │Suggestions    │Assistance└─────┘   │                      │
│    └──────────┘    └────┬─────┘         │                      │
│         │               │               │                       │
│         └───────┬───────┴───────────────┘                       │
│                 │                                               │
│            ┌────▼─────────┐                                    │
│            │   ChatService │◄──── FALLBACK                     │
│            │  (Gemini API) │                                   │
│            └───────────────┘                                   │
│                 │                                              │
│    ┌────────────┘                                             │
│    │                                                          │
│    └──────────┬──────────────────────────────┐               │
│               │                              │               │
│        ┌──────▼────────┐          ┌──────────▼──┐            │
│        │ ProductService│          │ Supabase    │            │
│        │ OrderService  │          │ Database    │            │
│        └────────────────┘          └─────────────┘            │
│                                                               │
└─────────────────────────────────────────────────────────────┘
         │                                           │
         │                    ┌──────────────────────┘
         │                    │
         └────────────────────┼─────────────────┐
                              │                 │
                        ┌─────▼────┐    ┌──────▼──────┐
                        │  OpenAI   │    │  Supabase   │
                        │ ChatGPT   │    │  PostgreSQL │
                        │    API    │    │  Database   │
                        └───────────┘    └─────────────┘
```

## Data Flow Diagrams

### 1. Gift Section Flow

```
User Input (Age, Gender, Hobbies, Budget, Occasion)
         │
         ▼
┌─────────────────────────────────┐
│ OpenAIService.getGiftSuggestions│
│  (ChatGPT Analysis)             │
└────────────┬────────────────────┘
             │
             ▼
┌─────────────────────────────────┐
│ extractCategoriesFromGPT()       │
│ (Parse GPT Response)            │
└────────────┬────────────────────┘
             │
             ▼
┌─────────────────────────────────┐
│ Filter Products by:             │
│ - Suggested Categories          │
│ - Budget Range                  │
│ - Status = 'approved'           │
└────────────┬────────────────────┘
             │
             ▼
    Display Top 8 Products
```

### 2. Chat Section Flow

```
User Message
     │
     ▼
┌──────────────────────────────────────┐
│ OpenAIService.getShoppingAssistance  │
│ (ChatGPT Response)                   │
└────────────┬─────────────────────────┘
             │
        ┌────┴────┐
        │          │
      YES         NO (Fallback)
        │          │
        ▼          ▼
    Display    ChatService.sendMessage
    Response   (Gemini API)
        │          │
        └─────┬────┘
              │
              ▼
      Save to Database
              │
              ▼
    Add to Conversation History
              │
              ▼
    Display with Timestamp
```

### 3. Shop Search Flow

```
User Search Query
     │
     ▼
┌──────────────────────────────────┐
│ enhanceSearchWithAI()            │
│ (ChatGPT Query Refinement)       │
└────────┬───────────────────────┘
         │
         ▼
┌──────────────────────────────────┐
│ Extract Filters:                │
│ - Category                      │
│ - Min Price                     │
│ - Max Price                     │
│ - Attributes                    │
└────────┬───────────────────────┘
         │
         ▼
┌──────────────────────────────────┐
│ Apply Extracted Filters          │
│ + Refined Search Query          │
└────────┬───────────────────────┘
         │
         ▼
    Display Filtered Results
```

## API Integration Points

### OpenAI API Endpoint
```
POST https://api.openai.com/v1/chat/completions

Headers:
  Content-Type: application/json
  Authorization: Bearer VITE_OPENAI_API_KEY

Body:
{
  "model": "gpt-3.5-turbo",
  "messages": [
    {
      "role": "system",
      "content": "You are a helpful shopping assistant..."
    },
    {
      "role": "user",
      "content": "User message here"
    }
  ],
  "temperature": 0.7,
  "max_tokens": 300-500
}
```

## Error Handling Flow

```
                    OpenAI API Call
                         │
              ┌──────────┴──────────┐
              │                     │
            SUCCESS                FAILURE
              │                     │
              ▼                     ▼
        Use ChatGPT          Check Fallback
        Response            Available
              │                     │
              │        ┌────────────┴────────────┐
              │        │                         │
              │      YES                        NO
              │        │                         │
              │        ▼                         ▼
              │    Use Fallback         Return Error
              │    (ChatService or      Message
              │     Rule-based)         or Graceful
              │        │                Degradation
              └────────┼────────────────┘
                       │
                       ▼
                  Display Result
```

## Component Interaction Diagram

```
┌────────────────────┐
│  Gift.tsx          │
├────────────────────┤
│ handleGetSuggestions│──► OpenAIService.getGiftSuggestions()
│ extractCategoriesG  │
│ getSuggestedCateg   │
│ addToGiftCart      │
└────────────────────┘

┌────────────────────┐
│  Chat.tsx          │
├────────────────────┤
│ handleSendMessage  │──► OpenAIService.getShoppingAssistance()
│ loadConversations  │    + ChatService.sendMessage() [FALLBACK]
│ formatTime         │
└────────────────────┘

┌────────────────────┐
│ ShopDashboard.tsx  │
├────────────────────┤
│ enhanceSearchWithAI│──► OpenAIService.generateSearchQuery()
│ loadProducts       │
│ loadCart           │
│ loadWishlist       │
└────────────────────┘

┌────────────────────┐
│ openaiService.ts   │
├────────────────────┤
│ getGiftSuggestions │──► OpenAI API
│ getShoppingAssist  │
│ generateSearchQuery│
│ isConfigured       │
└────────────────────┘
```

## Technology Stack

```
Frontend (React + TypeScript)
  ├── Gift.tsx (ChatGPT gift suggestions)
  ├── Chat.tsx (ChatGPT shopping assistant)
  ├── ShopDashboard.tsx (AI search)
  └── openaiService.ts (API integration)

Backend Services
  ├── OpenAI API (ChatGPT - PRIMARY)
  ├── Gemini API (Fallback)
  └── Supabase (Database)

External APIs
  ├── openai.com (ChatGPT)
  ├── google.com (Gemini - fallback)
  └── supabase.co (PostgreSQL)
```

## Configuration Files

```
.env
├── VITE_OPENAI_API_KEY (User's OpenAI key)
├── VITE_SUPABASE_URL
├── VITE_SUPABASE_PUBLISHABLE_KEY
├── VITE_GEMINI_API_KEY (For fallback)
└── Other existing configs
```

## Request/Response Examples

### Gift Suggestion Request
```
Input:
{
  age: "25",
  gender: "female",
  relationship: "sister",
  hobbies: "photography, hiking",
  budgetMin: "2000",
  budgetMax: "8000",
  specialOccasion: "birthday"
}

ChatGPT Response:
"1. Photography Equipment - She loves photography, so a tripod, 
   camera bag, or editing software would be perfect
2. Hiking Gear - Quality hiking boots, backpack, or outdoor 
   accessories for her adventures
..."

Extracted Categories:
["Photography Equipment", "Sports", "Electronics"]

Matched Products: 8 products in budget range
```

### Chat Interaction Example
```
User: "Looking for skincare products for sensitive skin"

ChatGPT Response:
"I'd recommend checking out our range of gentle, fragrance-free 
skincare products. Look for items with soothing ingredients like 
aloe vera or centella asiatica. Would you like me to show you 
some options?"

System: Find skincare products and display them
```

### Search Enhancement Example
```
User Input: "black running shoes budget 5000"

ChatGPT Response:
{
  query: "black running shoes",
  filters: {
    category: "Sports",
    minPrice: null,
    maxPrice: 5000,
    attributes: "black, running"
  }
}

Applied Search:
- Category: Sports
- Max Price: 5000
- Keywords: "black running shoes"
```

---

**Architecture Version**: 1.0
**Last Updated**: January 31, 2026
