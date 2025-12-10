-- Create shopping_experience_reviews table for post-checkout ratings
CREATE TABLE public.shopping_experience_reviews (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  order_id UUID REFERENCES public.orders(id),
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  review_comment TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.shopping_experience_reviews ENABLE ROW LEVEL SECURITY;

-- Users can create their own reviews
CREATE POLICY "Users can create their own shopping reviews" 
ON public.shopping_experience_reviews 
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

-- Users can view their own reviews
CREATE POLICY "Users can view their own shopping reviews" 
ON public.shopping_experience_reviews 
FOR SELECT 
USING (auth.uid() = user_id);

-- Admins can view all reviews
CREATE POLICY "Admins can view all shopping reviews" 
ON public.shopping_experience_reviews 
FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM admin_roles 
    WHERE admin_roles.user_id = auth.uid() 
    AND admin_roles.is_active = true
  )
);

-- Admins can manage all reviews
CREATE POLICY "Admins can manage all shopping reviews" 
ON public.shopping_experience_reviews 
FOR ALL 
USING (
  EXISTS (
    SELECT 1 FROM admin_roles 
    WHERE admin_roles.user_id = auth.uid() 
    AND admin_roles.is_active = true
  )
);

-- Create updated_at trigger
CREATE TRIGGER update_shopping_experience_reviews_updated_at
BEFORE UPDATE ON public.shopping_experience_reviews
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();