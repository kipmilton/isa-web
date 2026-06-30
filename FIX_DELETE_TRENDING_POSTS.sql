-- ========================================
-- Fix DELETE policy for Trending Posts
-- Run this in Supabase SQL Editor
-- ========================================

-- Ensure the DELETE policy exists and is correct
DROP POLICY IF EXISTS "Marketing managers can delete trending posts" ON public.trending_posts;

CREATE POLICY "Marketing managers can delete trending posts" ON public.trending_posts
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar 
    WHERE ar.user_id = auth.uid() 
    AND ar.role IN ('main_admin', 'digital_marketing_manager') 
    AND ar.is_active = true 
    AND ar.is_suspended = false
  )
);

-- Verify all trending_posts policies
-- These should all show up without errors
SELECT * FROM pg_policies 
WHERE tablename = 'trending_posts'
ORDER BY policyname;
