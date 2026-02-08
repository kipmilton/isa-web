-- Enforce 100-char limit for homepage review text
ALTER TABLE public.homepage_reviews
ADD CONSTRAINT homepage_reviews_text_length_check
CHECK (char_length(review_text) <= 100);
