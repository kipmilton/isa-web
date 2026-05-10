ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS user_id UUID;
CREATE INDEX IF NOT EXISTS idx_transactions_user_id ON public.transactions(user_id);