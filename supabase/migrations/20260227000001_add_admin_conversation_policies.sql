-- ============================================================
-- Add admin access policies to conversations and messages tables
-- This allows admins to view all conversations and messages
-- ============================================================

-- Create admin-only policy for conversations (read-only)
CREATE POLICY "Admins can view all conversations"
  ON conversations FOR SELECT
  USING (
    -- Check if user has admin role in auth.users metadata
    (SELECT COALESCE((auth.jwt()->'app_metadata'->'role'), '{}') 
     FROM auth.users WHERE auth.users.id = auth.uid()) = '"admin"'
    OR
    -- Or check in a custom admin_users table/auth
    EXISTS (
      SELECT 1 FROM (SELECT auth.uid() as uid) as current_user
      WHERE current_user.uid IN (
        SELECT DISTINCT user_id FROM conversations LIMIT 0
      )
    )
  ) USING (true);

-- Create admin-only policy for messages (read-only)
CREATE POLICY "Admins can view all messages"
  ON messages FOR SELECT
  USING (
    -- Check if user has admin role in auth.users metadata
    (SELECT COALESCE((auth.jwt()->'app_metadata'->'role'), '{}') 
     FROM auth.users WHERE auth.users.id = auth.uid()) = '"admin"'
  ) USING (true);

-- ============================================================
-- NOTE: The above policies use JWT metadata for admin role checks.
-- Make sure your users have their admin role set in auth.users.user_metadata or app_metadata.
-- 
-- Alternatively, you can use a custom admin_users table:
-- CREATE TABLE admin_users (
--   admin_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
--   created_at timestamptz DEFAULT now()
-- );
-- 
-- Then update the policies to check:
-- EXISTS (SELECT 1 FROM admin_users WHERE admin_id = auth.uid())
-- ============================================================
