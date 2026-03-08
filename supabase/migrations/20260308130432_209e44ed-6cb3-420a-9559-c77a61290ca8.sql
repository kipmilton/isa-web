-- Allow admins to SELECT all conversations
CREATE POLICY "Admins can view all conversations"
ON public.conversations
FOR SELECT
TO authenticated
USING (public.is_admin_for_chat(auth.uid()));

-- Allow admins to SELECT all messages
CREATE POLICY "Admins can view all messages"
ON public.messages
FOR SELECT
TO authenticated
USING (public.is_admin_for_chat(auth.uid()));