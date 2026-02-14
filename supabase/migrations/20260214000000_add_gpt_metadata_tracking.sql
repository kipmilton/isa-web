-- Phase 2: Add GPT metadata tracking for admin dashboard and Ollama model training
-- Created: 2026-02-14

-- Add GPT metadata columns to chat_messages table
ALTER TABLE public.chat_messages 
ADD COLUMN IF NOT EXISTS gpt_request JSONB,
ADD COLUMN IF NOT EXISTS gpt_response JSONB,
ADD COLUMN IF NOT EXISTS gpt_model VARCHAR(50),
ADD COLUMN IF NOT EXISTS gpt_tokens_used JSONB,
ADD COLUMN IF NOT EXISTS gpt_function_calls JSONB,
ADD COLUMN IF NOT EXISTS gpt_sql_queries JSONB,
ADD COLUMN IF NOT EXISTS gpt_sql_results JSONB,
ADD COLUMN IF NOT EXISTS gpt_reasoning TEXT,
ADD COLUMN IF NOT EXISTS gpt_tools_used JSONB,
ADD COLUMN IF NOT EXISTS gpt_error_logs JSONB,
ADD COLUMN IF NOT EXISTS session_id UUID,
ADD COLUMN IF NOT EXISTS message_type VARCHAR(20) DEFAULT 'text',
ADD COLUMN IF NOT EXISTS sender_type VARCHAR(20) DEFAULT 'user';

-- Add session_id foreign key constraint
ALTER TABLE public.chat_messages
ADD CONSTRAINT chat_messages_session_id_fkey
FOREIGN KEY (session_id) REFERENCES public.chat_sessions(id) ON DELETE CASCADE;

-- Create chat_sessions table if it doesn't exist
CREATE TABLE IF NOT EXISTS public.chat_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  session_title VARCHAR(255),
  platform VARCHAR(20) NOT NULL DEFAULT 'website',
  language VARCHAR(10),
  started_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  ended_at TIMESTAMP WITH TIME ZONE,
  is_active BOOLEAN DEFAULT TRUE,
  message_count INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create user_profiles table if it doesn't exist
CREATE TABLE IF NOT EXISTS public.user_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name VARCHAR(255),
  gender VARCHAR(20),
  email VARCHAR(255) UNIQUE,
  role VARCHAR(20) DEFAULT 'user' CHECK (role IN ('user', 'admin', 'vendor', 'support')),
  total_chats INTEGER DEFAULT 0,
  last_chat_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_chat_sessions_user_id ON public.chat_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_chat_sessions_platform ON public.chat_sessions(platform);
CREATE INDEX IF NOT EXISTS idx_chat_sessions_started_at ON public.chat_sessions(started_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_sessions_is_active ON public.chat_sessions(is_active);
CREATE INDEX IF NOT EXISTS idx_chat_messages_session_id ON public.chat_messages(session_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_user_id ON public.chat_messages(user_id);
CREATE INDEX IF NOT EXISTS idx_gpt_model ON public.chat_messages(gpt_model);
CREATE INDEX IF NOT EXISTS idx_gpt_function_calls ON public.chat_messages USING GIN (gpt_function_calls);
CREATE INDEX IF NOT EXISTS idx_gpt_sql_queries ON public.chat_messages USING GIN (gpt_sql_queries);
CREATE INDEX IF NOT EXISTS idx_user_profiles_role ON public.user_profiles(role);

-- Enable Row Level Security
ALTER TABLE public.chat_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;

-- RLS Policies for chat_sessions
-- Simple approach: Users see own, authenticated users can see all (admin check done at app level)
CREATE POLICY "chat_sessions_select_policy" ON public.chat_sessions
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR auth.jwt() ->> 'role' = 'authenticated');

-- Users can create chats
CREATE POLICY "Users can create chat sessions" ON public.chat_sessions
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

-- Users can update own chats
CREATE POLICY "Users can update own chat sessions" ON public.chat_sessions
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- RLS Policies for user_profiles
-- Simple policies without recursion
CREATE POLICY "Users can view own profile" ON public.user_profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid());

-- Allow authenticated users to view all profiles (admin check done at app level)
CREATE POLICY "Authenticated users can view profiles" ON public.user_profiles
  FOR SELECT TO authenticated
  USING (true);

-- Users can update own profile
CREATE POLICY "Users can update own profile" ON public.user_profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- System can insert profiles (for signup)
CREATE POLICY "System can insert profiles" ON public.user_profiles
  FOR INSERT TO authenticated
  WITH CHECK (id = auth.uid());

-- Helper function to increment session message count
CREATE OR REPLACE FUNCTION public.increment_session_message_count(session_id UUID)
RETURNS void AS $$
BEGIN
  UPDATE public.chat_sessions 
  SET message_count = message_count + 1,
      updated_at = NOW()
  WHERE id = session_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Helper function to increment user chat count
CREATE OR REPLACE FUNCTION public.increment_user_chat_count(user_id UUID)
RETURNS void AS $$
BEGIN
  UPDATE public.user_profiles 
  SET total_chats = total_chats + 1,
      last_chat_at = NOW()
      WHERE id = user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to update chat_sessions updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_chat_sessions_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_chat_sessions_updated_at
  BEFORE UPDATE ON public.chat_sessions
  FOR EACH ROW
  EXECUTE FUNCTION public.update_chat_sessions_timestamp();

-- Trigger to update user_profiles updated_at timestamp
CREATE TRIGGER update_user_profiles_updated_at
  BEFORE UPDATE ON public.user_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.update_chat_sessions_timestamp();
