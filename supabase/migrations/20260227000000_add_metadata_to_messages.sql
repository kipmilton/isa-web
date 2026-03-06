-- ============================================================
-- Add metadata column to messages table for storing
-- products, GPT model info, tokens, and other RichContext
-- ============================================================

-- Add metadata column to messages table (if not already present)
ALTER TABLE messages
ADD COLUMN IF NOT EXISTS metadata jsonb DEFAULT NULL;

-- Index on metadata to support queries on metadata fields
CREATE INDEX IF NOT EXISTS idx_messages_metadata
  ON messages USING GIN (metadata);

-- Add role validation to include 'myplug' as a valid role
-- (in case we need to update the check constraint)
ALTER TABLE messages
DROP CONSTRAINT IF EXISTS messages_role_check;

ALTER TABLE messages
ADD CONSTRAINT messages_role_check CHECK (role IN ('user', 'myplug', 'assistant', 'system'));

-- ============================================================
-- DONE. Messages can now store rich metadata.
-- ============================================================
