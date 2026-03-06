-- ============================================================
-- MyPlug Conversation Architecture Migration
-- Run this in your Supabase SQL editor
-- ============================================================

-- 1. CONVERSATIONS TABLE
-- Powers the sidebar "Your Chats" list
CREATE TABLE IF NOT EXISTS conversations (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title            text NOT NULL DEFAULT 'New Chat',
  summary          text,                          -- AI-generated summary updated every ~10 messages
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  last_message_at  timestamptz NOT NULL DEFAULT now(),
  is_archived      boolean NOT NULL DEFAULT false
);

-- Index for fast sidebar queries
CREATE INDEX IF NOT EXISTS idx_conversations_user_active
  ON conversations (user_id, last_message_at DESC)
  WHERE is_archived = false;


-- 2. MESSAGES TABLE
-- All messages belong to exactly one conversation
CREATE TABLE IF NOT EXISTS messages (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id   uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  role              text NOT NULL CHECK (role IN ('user', 'myplug', 'assistant', 'system')),
  content           text NOT NULL,
  metadata          jsonb,                       -- Stores products, GPT model info, tokens, etc.
  created_at        timestamptz NOT NULL DEFAULT now()
);

-- Index for fast message loading per conversation
CREATE INDEX IF NOT EXISTS idx_messages_conversation_created
  ON messages (conversation_id, created_at ASC);

-- Index for metadata queries
CREATE INDEX IF NOT EXISTS idx_messages_metadata
  ON messages USING GIN (metadata);


-- 3. ROW LEVEL SECURITY
-- Users can only see their own conversations and messages

ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

-- Conversations: users access only their own
CREATE POLICY "Users can view own conversations"
  ON conversations FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own conversations"
  ON conversations FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own conversations"
  ON conversations FOR UPDATE
  USING (auth.uid() = user_id);

-- Messages: users access only messages in their conversations
CREATE POLICY "Users can view messages in own conversations"
  ON messages FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM conversations
      WHERE conversations.id = messages.conversation_id
        AND conversations.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert messages in own conversations"
  ON messages FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM conversations
      WHERE conversations.id = messages.conversation_id
        AND conversations.user_id = auth.uid()
    )
  );


-- 4. SERVICE ROLE BYPASS (edge function uses service role)
-- The edge function uses SUPABASE_SERVICE_ROLE_KEY which bypasses RLS automatically.
-- The policies above protect direct client access.


-- ============================================================
-- DONE. Your conversation architecture is ready.
-- ============================================================
