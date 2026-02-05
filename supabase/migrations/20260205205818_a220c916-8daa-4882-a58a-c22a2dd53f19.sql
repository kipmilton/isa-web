-- Create homepage_reviews table for user reviews on the homepage
CREATE TABLE public.homepage_reviews (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  review_text TEXT NOT NULL,
  is_approved BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  CONSTRAINT unique_user_review UNIQUE (user_id)
);

-- Enable Row Level Security
ALTER TABLE public.homepage_reviews ENABLE ROW LEVEL SECURITY;

-- Policy: Anyone can read approved reviews
CREATE POLICY "Anyone can read approved reviews"
ON public.homepage_reviews
FOR SELECT
USING (is_approved = true);

-- Policy: Authenticated users can insert their own review
CREATE POLICY "Users can insert their own review"
ON public.homepage_reviews
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Policy: Users can update their own review
CREATE POLICY "Users can update their own review"
ON public.homepage_reviews
FOR UPDATE
USING (auth.uid() = user_id);

-- Policy: Admins can manage all reviews
CREATE POLICY "Admins can manage all reviews"
ON public.homepage_reviews
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.admin_roles
    WHERE user_id = auth.uid() AND is_active = true
  )
);

-- Create trigger for updated_at
CREATE TRIGGER update_homepage_reviews_updated_at
BEFORE UPDATE ON public.homepage_reviews
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();