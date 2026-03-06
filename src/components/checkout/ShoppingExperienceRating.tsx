// @ts-nocheck
import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Star, Check, Send } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface ShoppingExperienceRatingProps {
  userId: string;
  orderId: string;
  onComplete: () => void;
  onSkip: () => void;
}

const ShoppingExperienceRating: React.FC<ShoppingExperienceRatingProps> = ({
  userId,
  orderId,
  onComplete,
  onSkip
}) => {
  const [rating, setRating] = useState(0);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [review, setReview] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async () => {
    if (rating === 0) {
      toast.error('Please select a rating');
      return;
    }

    setIsSubmitting(true);
    try {
      const { error } = await supabase
        .from('shopping_experience_reviews')
        .insert({
          user_id: userId,
          order_id: orderId,
          rating,
          review_comment: review.trim() || null
        });

      if (error) throw error;

      setSubmitted(true);
      toast.success('Thank you for your feedback!');
      setTimeout(() => onComplete(), 1500);
    } catch (error: any) {
      console.error('Error submitting review:', error);
      toast.error('Failed to submit review. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="text-center py-8">
        <div className="w-16 h-16 bg-green-500 rounded-full flex items-center justify-center mx-auto mb-4 animate-pulse">
          <Check className="w-8 h-8 text-white" />
        </div>
        <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Thank You!</h3>
        <p className="text-gray-600 dark:text-gray-300">Your feedback helps us improve.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
          How was your shopping experience?
        </h3>
        <p className="text-gray-600 dark:text-gray-300 text-sm">
          Your feedback helps us improve MyPlug
        </p>
      </div>

      {/* Star Rating */}
      <div className="flex justify-center gap-2">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            onClick={() => setRating(star)}
            onMouseEnter={() => setHoveredRating(star)}
            onMouseLeave={() => setHoveredRating(0)}
            className="focus:outline-none transition-transform hover:scale-110"
          >
            <Star
              className={`w-10 h-10 ${
                star <= (hoveredRating || rating)
                  ? 'fill-yellow-400 text-yellow-400'
                  : 'text-gray-300 dark:text-gray-600'
              } transition-colors`}
            />
          </button>
        ))}
      </div>

      {rating > 0 && (
        <p className="text-center text-sm font-medium text-gray-700 dark:text-gray-300">
          {rating === 1 && 'Poor'}
          {rating === 2 && 'Fair'}
          {rating === 3 && 'Good'}
          {rating === 4 && 'Very Good'}
          {rating === 5 && 'Excellent!'}
        </p>
      )}

      {/* Optional Review */}
      <div>
        <Textarea
          value={review}
          onChange={(e) => setReview(e.target.value)}
          placeholder="Tell us more about your experience (optional)..."
          className="bg-white dark:bg-slate-700 border-gray-300 dark:border-slate-600 min-h-[100px]"
          maxLength={500}
        />
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 text-right">
          {review.length}/500
        </p>
      </div>

      {/* Actions */}
      <div className="flex gap-3">
        <Button
          variant="outline"
          onClick={onSkip}
          className="flex-1"
          disabled={isSubmitting}
        >
          Skip
        </Button>
        <Button
          onClick={handleSubmit}
          className="flex-1 bg-primary hover:bg-primary/90"
          disabled={isSubmitting || rating === 0}
        >
          {isSubmitting ? (
            'Submitting...'
          ) : (
            <>
              <Send className="w-4 h-4 mr-2" />
              Submit
            </>
          )}
        </Button>
      </div>
    </div>
  );
};

export default ShoppingExperienceRating;
