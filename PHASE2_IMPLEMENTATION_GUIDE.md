# Phase 2 Implementation Guide - GPT Metadata Tracking

## Overview

Phase 2 has been successfully scaffolded with the following components:

### ✅ Completed Components

1. **Database Migration** (`supabase/migrations/20260214000000_add_gpt_metadata_tracking.sql`)
   - Added GPT metadata columns to `chat_messages`
   - Created `chat_sessions` table for tracking user sessions
   - Created `user_profiles` table for admin access and demographics
   - Added RLS policies for admin and user access
   - Created helper functions for incrementing counters

2. **Chat Session Service** (`src/services/chatSessionService.ts`)
   - `createNewChatSession()` - Start a new conversation session
   - `endChatSession()` - Close an active session
   - `getActiveChatSession()` - Retrieve active session
   - `getOrCreateActiveSession()` - Get or create session (useful for resuming)
   - `getUserSessions()` - Get all sessions for a user
   - `updateSessionTitle()` - Update session title

3. **Export Utilities** (`src/utils/exportConversations.ts`)
   - `exportChatForTraining()` - Export full conversation with GPT metadata (JSON)
   - `exportAsJSONL()` - Export for Ollama training (JSONL format)
   - `exportAsCSV()` - Export as tabular data (CSV)
   - `exportAsTXT()` - Export as human-readable text
   - `getAllConversationsForAdmin()` - Get conversations with pagination and filters
   - `downloadFile()` - Helper to download files

4. **Admin Dashboard** (`src/pages/AdminConversations.tsx`)
   - Full-featured admin interface showing all conversations
   - Real-time statistics (total conversations, active sessions, messages, tokens)
   - Filters: platform, language, date range, search by name/email
   - Pagination (20 conversations per page)
   - Quick view buttons for each conversation
   - One-click export to JSON or CSV

5. **Conversation Detail Modal** (`src/components/admin/ConversationDetailModal.tsx`)
   - Full conversation view with metadata
   - Tabs: Conversation, Metadata, Statistics
   - Expandable GPT metadata for each bot message
   - Export functionality
   - Statistics dashboard (tokens, SQL queries, models used)

6. **GPT Metadata Tracking Utility** (`src/utils/gptMetadataTracking.ts`)
   - Helper functions for tracking GPT requests, responses, tokens
   - SQL query and result tracking
   - Function call tracking
   - Tool usage tracking
   - Unified metadata builder

7. **Auth Integration Updates**
   - Updated `src/pages/AuthCallback.tsx` to create `user_profiles` entries
   - Collects full_name, gender, email, and role from auth data

8. **Chat Component Updates** (`src/pages/Chat.tsx`)
   - Added `ChatSessionService` import
   - Initialize session on component mount
   - Create new session for new chats
   - End session on component unmount
   - Session ID state management

---

## Next Steps: Integration with GPT Function

### To complete the implementation, update `supabase/functions/gpt-shopping/index.ts`:

#### Step 1: Update the ChatRequest interface to include sessionId

```typescript
interface ChatRequest {
  userId: string;
  sessionId?: string;  // Add this
  message: string;
  userName?: string;
  conversationHistory?: Array<{ role: string; content: string }>;
  mode?: 'shopping' | 'gift';
  detectedLanguage?: string;
  giftContext?: {...};
}
```

#### Step 2: Add helper function to save messages with metadata

```typescript
// Add after the serve() function
async function saveMessageWithMetadata(
  supabase: any,
  sessionId: string | undefined,
  userId: string,
  sender: 'user' | 'bot',
  messageText: string,
  gptMetadata?: any
) {
  try {
    const payload: any = {
      session_id: sessionId,
      user_id: userId,
      sender_type: sender,
      message_type: 'text',
      message_text: messageText,
      conversation_id: sessionId, // Use session as conversation for now
    };

    // Add GPT metadata if bot message
    if (sender === 'bot' && gptMetadata) {
      payload.gpt_request = gptMetadata.request;
      payload.gpt_response = gptMetadata.response;
      payload.gpt_model = gptMetadata.model;
      payload.gpt_tokens_used = gptMetadata.tokens;
      payload.gpt_function_calls = gptMetadata.functionCalls;
      payload.gpt_sql_queries = gptMetadata.sqlQueries;
      payload.gpt_sql_results = gptMetadata.sqlResults;
      payload.gpt_reasoning = gptMetadata.reasoning;
      payload.gpt_tools_used = gptMetadata.toolsUsed;
      payload.gpt_error_logs = gptMetadata.errors;
    }

    const { error } = await supabase
      .from('chat_messages')
      .insert(payload);

    if (error) {
      console.error('Error saving message:', error);
    } else if (sessionId) {
      // Increment session message count
      await supabase.rpc('increment_session_message_count', { session_id: sessionId });
    }
  } catch (error) {
    console.error('Error in saveMessageWithMetadata:', error);
  }
}
```

#### Step 3: Update main serve function to save messages

In the main `serve(async (req) =>` function, after calling OpenAI:

```typescript
// Save user message
if (sessionId) {
  await saveMessageWithMetadata(
    supabase,
    sessionId,
    userId,
    'user',
    message,
    undefined
  );
}

// ... after getting gptResponse ...

// Build metadata
const tokensUsed = {
  prompt_tokens: openaiResponse.usage?.prompt_tokens || 0,
  completion_tokens: openaiResponse.usage?.completion_tokens || 0,
  total_tokens: openaiResponse.usage?.total_tokens || 0
};

const metadata = {
  request: // Full request sent to OpenAI
  response: openaiResponse,
  model: 'gpt-3.5-turbo',
  tokens: tokensUsed,
  functionCalls: [], // Add function calls if any
  sqlQueries: [], // Add SQL queries if any
  reasoning: responseText
};

// Save bot response with metadata
await saveMessageWithMetadata(
  supabase,
  sessionId,
  userId,
  'bot',
  responseText,
  metadata
);
```

#### Step 4: Update Chat component to pass sessionId

In `src/pages/Chat.tsx`, update the `GPTShoppingService.sendShoppingMessage` call:

```typescript
const gptResponse = await GPTShoppingService.sendShoppingMessage(
  user.id,
  messageToSend,
  profile?.first_name || undefined,
  historyForGPT,
  detectedLanguage,
  currentSessionId // Add session ID
);
```

Then update the `GPTShoppingService` to accept and pass sessionId to the function.

---

## Database Schema Reference

### chat_sessions
```sql
- id (UUID, primary key)
- user_id (UUID, foreign key to auth.users)
- session_title (VARCHAR)
- platform (VARCHAR: 'website', 'mobile_app')
- language (VARCHAR)
- started_at (TIMESTAMP)
- ended_at (TIMESTAMP nullable)
- is_active (BOOLEAN)
- message_count (INTEGER)
- created_at (TIMESTAMP)
- updated_at (TIMESTAMP)
```

### chat_messages (new columns)
```sql
- session_id (UUID, foreign key to chat_sessions)
- message_type (VARCHAR: 'text', 'image', 'product')
- sender_type (VARCHAR: 'user', 'bot')
- gpt_request (JSONB)
- gpt_response (JSONB)
- gpt_model (VARCHAR)
- gpt_tokens_used (JSONB: {prompt_tokens, completion_tokens, total_tokens})
- gpt_function_calls (JSONB array)
- gpt_sql_queries (JSONB array)
- gpt_sql_results (JSONB array)
- gpt_reasoning (TEXT)
- gpt_tools_used (JSONB array)
- gpt_error_logs (JSONB)
```

### user_profiles
```sql
- id (UUID, primary key, foreign key to auth.users)
- full_name (VARCHAR)
- gender (VARCHAR)
- email (VARCHAR, unique)
- role (VARCHAR: 'user', 'admin', 'vendor', 'support')
- total_chats (INTEGER)
- last_chat_at (TIMESTAMP nullable)
- created_at (TIMESTAMP)
- updated_at (TIMESTAMP)
```

---

## Admin Dashboard Access

To access the admin dashboard:

1. Navigate to `/admin-conversations` (once route is added to routing)
2. User must have `role = 'admin'` in `user_profiles` table
3. Dashboard shows:
   - Real-time statistics
   - Filterable conversation list
   - Search functionality
   - Export options for training data
   - Detailed conversation view with metadata

---

## Export Formats

### 1. JSON (Full Training Data)
```json
{
  "session_info": {
    "session_id": "...",
    "user_name": "...",
    "platform": "website",
    "language": "en",
    "total_messages": 10,
    "total_tokens": 5000
  },
  "conversation": [
    {
      "sender": "user",
      "message": "...",
      "timestamp": "..."
    },
    {
      "sender": "bot",
      "message": "...",
      "gpt_metadata": {
        "model_used": "gpt-3.5-turbo",
        "tokens": {...},
        "sql_queries": [...]
      }
    }
  ],
  "statistics": {...}
}
```

### 2. JSONL (Ollama Format)
```
{"session_info": {...}}
{"instruction": "user message", "input": "", "output": "bot response", "metadata": {...}}
{"instruction": "user message", "input": "", "output": "bot response", "metadata": {...}}
```

### 3. CSV
```csv
Timestamp,Sender,Message,GPT_Model,Tokens_Used,SQL_Queries,...
```

### 4. TXT (Human Readable)
```
=== CONVERSATION EXPORT ===
USER: ...
BOT: ...
[GPT Metadata details]
```

---

## Testing Checklist

- [ ] Database migration runs without errors
- [ ] Chat sessions are created on page load
- [ ] Sessions are ended on page unload
- [ ] New chat creates new session
- [ ] User profiles created on signup
- [ ] Admin can view conversations
- [ ] Filters work (platform, date, language)
- [ ] Export functions produce correct files
- [ ] Conversation detail modal shows metadata
- [ ] Statistics calculate correctly

---

## Security Notes

1. **RLS Policies**: 
   - Admins can view all chats
   - Users can only view own chats
   - Signup creates user with `role = 'user'`

2. **Admin Role**: 
   - Must manually set `role = 'admin'` in `user_profiles` table
   - Or update signup flow to support admin creation

3. **Data Privacy**:
   - Full conversation history is stored (for training)
   - Ensure compliance with data retention policies
   - Consider implementing data anonymization for exports

---

## Future Enhancements

1. **Bulk Export**: Add option to export multiple conversations as ZIP
2. **Analytics Dashboard**: Advanced metrics and visualizations
3. **Conversation Search**: Full-text search across conversation content
4. **Feedback System**: Train models with user feedback
5. **Privacy Controls**: Let users opt-out of data collection
6. **Conversation Tagging**: Admin can tag conversations for organization
7. **Real-time Sync**: WebSocket updates for live admin dashboard
8. **Conversation Templates**: Save and reuse conversation patterns

---

## Support & Troubleshooting

### Issue: Session not creating
- Check user is authenticated
- Verify `chat_sessions` table exists
- Check browser console for errors

### Issue: Metadata not saving
- Verify chat_messages table has new columns
- Check gpt-shopping function passes sessionId
- Look at Supabase function logs

### Issue: Admin can't see conversations
- Verify user has `role = 'admin'` in user_profiles
- Check RLS policies allow admin access
- Ensure user_profiles.user_profiles exists

---

## Deployment Steps

1. **Development**:
   - Run migration on dev database: `supabase migration up`
   - Test admin dashboard locally
   - Test exports

2. **Staging**:
   - Run migration on staging
   - Full testing of all features
   - Load test with sample data

3. **Production**:
   - Backup production database
   - Run migration: `supabase migration up`
   - Monitor logs for errors
   - Gradual rollout to users

---

*Last Updated: February 14, 2026*
