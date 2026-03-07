// @ts-nocheck
import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Star, Send, Loader2, PenLine } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import { TurnstileComponent, TurnstileRef } from '@/components/ui/turnstile';
import AuthDialog from '@/components/auth/AuthDialog';

interface UserReview {
  id: string;
  user_id: string;
  rating: number;
  review_text: string;
  created_at: string;
  first_name: string | null;
  last_name: string | null;
  reviewer_name: string | null;
  reviewer_occupation: string | null;
  reviewer_type: 'customer' | 'vendor' | null;
}

interface DisplayReview {
  id: string;
  name: string;
  role: string;
  type: 'customer' | 'vendor';
  text: string;
  rating: number;
  initials?: string;
}

const UserReviews = () => {
  const { user } = useAuth();
  const [reviews, setReviews] = useState<UserReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [hoveredStar, setHoveredStar] = useState(0);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const turnstileRef = useRef<TurnstileRef>(null);
  const [showAuthDialog, setShowAuthDialog] = useState(false);
  const [reviewerName, setReviewerName] = useState('');
  const [reviewerOccupation, setReviewerOccupation] = useState('');
  const [reviewerType, setReviewerType] = useState<'customer' | 'vendor'>('customer');

  useEffect(() => {
    loadReviews();
  }, []);

  const loadReviews = async () => {
    try {
      // Query the homepage_reviews table directly with type assertion
      const { data: directData, error: directError } = await supabase
        .from('homepage_reviews' as any)
        .select('id, user_id, rating, review_text, created_at, reviewer_name, reviewer_occupation, reviewer_type')
        .eq('is_approved', true)
        .order('created_at', { ascending: false })
        .limit(20) as { data: any[] | null, error: any };
      
      if (directError) {
        console.error('Error loading reviews:', directError);
        setLoading(false);
        return;
      }
      
      // Fetch profile data for each review
      const reviewsWithProfiles: UserReview[] = [];
      for (const review of (directData || [])) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('first_name, last_name')
          .eq('id', review.user_id)
          .single();
        
        reviewsWithProfiles.push({
          id: review.id,
          user_id: review.user_id,
          rating: review.rating,
          review_text: review.review_text,
          created_at: review.created_at,
          first_name: profile?.first_name || null,
          last_name: profile?.last_name || null,
          reviewer_name: review.reviewer_name || null,
          reviewer_occupation: review.reviewer_occupation || null,
          reviewer_type: review.reviewer_type || null
        });
      }
      
      setReviews(reviewsWithProfiles);
    } catch (error) {
      console.error('Error loading reviews:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitReview = async () => {
    if (!user) {
      toast.error('Please sign in to submit a review');
      return;
    }

    if (!reviewerName.trim()) {
      toast.error('Please enter your name');
      return;
    }

    if (!reviewerOccupation.trim()) {
      toast.error('Please enter your occupation');
      return;
    }

    if (!reviewText.trim()) {
      toast.error('Please write a review');
      return;
    }
    if (reviewText.trim().length > 100) {
      toast.error('Review must be 100 characters or less');
      return;
    }

    if (!captchaToken) {
      toast.error('Please complete the verification');
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase
        .from('homepage_reviews' as any)
        .insert({
          user_id: user.id,
          rating,
          review_text: reviewText.trim(),
          reviewer_name: reviewerName.trim(),
          reviewer_occupation: reviewerOccupation.trim(),
          reviewer_type: reviewerType,
          is_approved: true
        }) as { error: any };

      if (error) throw error;

      toast.success('Thank you for your review!');
      setReviewText('');
      setRating(5);
      setReviewerName('');
      setReviewerOccupation('');
      setReviewerType('customer');
      setCaptchaToken(null);
      turnstileRef.current?.reset();
      setDialogOpen(false);
      loadReviews();
    } catch (error: any) {
      console.error('Error submitting review:', error);
      if (error.code === '23505') {
        toast.error('You have already submitted a review');
      } else {
        toast.error('Failed to submit review. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const getInitials = (review: UserReview) => {
    if (review.reviewer_name) {
      return review.reviewer_name
        .split(' ')
        .filter(Boolean)
        .map(part => part[0])
        .join('')
        .slice(0, 2)
        .toUpperCase() || '?';
    }
    const firstName = review.first_name || '';
    const lastName = review.last_name || '';
    return (firstName[0] || '') + (lastName[0] || '') || '?';
  };

  const getDisplayName = (review: UserReview) => {
    if (review.reviewer_name) {
      return review.reviewer_name;
    }
    const firstName = review.first_name || '';
    const lastName = review.last_name || '';
    if (firstName || lastName) {
      return `${firstName} ${lastName[0] || ''}.`.trim();
    }
    return 'Customer';
  };
  const getDisplayRole = (review: UserReview) => {
    if (review.reviewer_occupation) {
      return review.reviewer_occupation;
    }
    return 'Verified Customer';
  };
  const getDisplayType = (review: UserReview): 'customer' | 'vendor' => {
    if (review.reviewer_type === 'vendor' || review.reviewer_type === 'customer') {
      return review.reviewer_type;
    }
    return 'customer';
  };

  // Static reviews for initial display
  const staticReviews: DisplayReview[] = [
    {
      id: 'static-1',
      name: "Sophia Kariuki",
      role: "Fashion Enthusiast",
      type: "customer",
      text: "MyPlug helped me find the perfect dress for my graduation at half the price I expected!",
      rating: 5
    },
    {
      id: 'static-2',
      name: "David Ochieng",
      role: "Small Business Owner",
      type: "vendor",
      text: "Since joining MyPlug, my sales have increased by 300%. The AI matching is incredible!",
      rating: 5
    },
    {
      id: 'static-3',
      name: "Grace Wanjiku",
      role: "University Student",
      type: "customer",
      text: "Finally, a shopping assistant that understands my budget and style. Love it!",
      rating: 5
    },
    {
      id: 'static-4',
      name: "Michael Kiprotich",
      role: "Local Designer",
      type: "vendor",
      text: "MyPlug connects me with customers who truly appreciate handmade African fashion.",
      rating: 5
    },
    {
      id: 'static-5',
      name: "Amina Hassan",
      role: "Working Mom",
      type: "customer",
      text: "Shopping with MyPlug is like having a personal stylist who knows exactly what I need.",
      rating: 5
    },
    {
      id: 'static-6',
      name: "John Muthomi",
      role: "Electronics Vendor",
      type: "vendor",
      text: "The quality of customers MyPlug brings is amazing. They know what they want!",
      rating: 5
    }
  ];

  // Convert dynamic reviews to display format
  const dynamicDisplayReviews: DisplayReview[] = reviews.map(r => ({
    id: r.id,
    name: getDisplayName(r),
    role: getDisplayRole(r),
    type: getDisplayType(r),
    text: r.review_text,
    rating: r.rating,
    initials: getInitials(r)
  }));

  // Combine all reviews
  const displayReviews: DisplayReview[] = [...dynamicDisplayReviews, ...staticReviews];

  return (
    <section className="py-16 bg-gradient-to-r from-orange-50 to-yellow-50 overflow-hidden">
      <div className="container mx-auto px-4">
        <div className="flex flex-col sm:flex-row justify-between items-center mb-12">
          <h2 className="text-3xl font-bold text-foreground text-center sm:text-left mb-4 sm:mb-0">
            What People Say About MyPlug
          </h2>
          
          {user ? (
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button className="bg-orange-500 hover:bg-orange-600 text-white">
                  <PenLine className="w-4 h-4 mr-2" />
                  Write a Review
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>Share Your Experience</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="reviewerName">Full Name</Label>
                    <Input
                      id="reviewerName"
                      value={reviewerName}
                      onChange={(e) => setReviewerName(e.target.value)}
                      placeholder="Your full name"
                      className="mt-1"
                    />
                  </div>

                  <div>
                    <Label htmlFor="reviewerOccupation">Occupation</Label>
                    <Input
                      id="reviewerOccupation"
                      value={reviewerOccupation}
                      onChange={(e) => setReviewerOccupation(e.target.value)}
                      placeholder="e.g. Local Designer"
                      className="mt-1"
                    />
                  </div>

                  <div>
                    <Label htmlFor="reviewerType">You are a</Label>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setReviewerType('customer')}
                        className={`rounded-md border px-3 py-2 text-sm ${
                          reviewerType === 'customer'
                            ? 'border-orange-500 bg-orange-50 text-orange-700'
                            : 'border-muted-foreground/20 text-muted-foreground'
                        }`}
                      >
                        Customer
                      </button>
                      <button
                        type="button"
                        onClick={() => setReviewerType('vendor')}
                        className={`rounded-md border px-3 py-2 text-sm ${
                          reviewerType === 'vendor'
                            ? 'border-orange-500 bg-orange-50 text-orange-700'
                            : 'border-muted-foreground/20 text-muted-foreground'
                        }`}
                      >
                        Vendor
                      </button>
                    </div>
                  </div>

                  <div>
                    <Label>Your Rating</Label>
                    <div className="flex space-x-1 mt-2">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRating(star)}
                          onMouseEnter={() => setHoveredStar(star)}
                          onMouseLeave={() => setHoveredStar(0)}
                          className="focus:outline-none"
                        >
                          <Star
                            className={`w-8 h-8 transition-colors ${
                              star <= (hoveredStar || rating)
                                ? 'text-yellow-400 fill-current'
                                : 'text-muted-foreground/30'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                  
                  <div>
                    <Label htmlFor="review">Your Review</Label>
                    <Textarea
                      id="review"
                      value={reviewText}
                      onChange={(e) => setReviewText(e.target.value)}
                      placeholder="Tell us about your experience with MyPlug..."
                      className="mt-1"
                      rows={3}
                      maxLength={100}
                    />
                    <p className="text-xs text-muted-foreground mt-1">{reviewText.length}/100 characters</p>
                  </div>

                  <TurnstileComponent
                    ref={turnstileRef}
                    onVerify={setCaptchaToken}
                    onError={() => setCaptchaToken(null)}
                    onExpire={() => setCaptchaToken(null)}
                  />
                  
                  <Button
                    onClick={handleSubmitReview}
                    disabled={submitting || !reviewText.trim() || !captchaToken}
                    className="w-full bg-orange-500 hover:bg-orange-600 text-white"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Submitting...
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4 mr-2" />
                        Submit Review
                      </>
                    )}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          ) : (
            <>
              <Button 
                onClick={() => setShowAuthDialog(true)}
                className="bg-orange-500 hover:bg-orange-600 text-white"
              >
                <PenLine className="w-4 h-4 mr-2" />
                Sign in to write a review
              </Button>
              <AuthDialog open={showAuthDialog} onOpenChange={setShowAuthDialog} />
            </>
          )}
        </div>

        <div className="relative">
          <div 
            className="flex animate-scroll space-x-6" 
            style={{
              animation: 'scroll 30s linear infinite',
              width: `calc(300px * ${displayReviews.length * 2})`
            }}
          >
            {[...displayReviews, ...displayReviews].map((review, index) => (
              <div key={`${review.id}-${index}`} className="flex-shrink-0 w-80 bg-card rounded-lg p-6 shadow-md">
                <div className="flex items-center mb-4">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center mr-3 ${
                    review.type === 'customer' ? 'bg-blue-100' : 'bg-green-100'
                  }`}>
                    <span className={`text-sm font-bold ${
                      review.type === 'customer' ? 'text-blue-600' : 'text-green-600'
                    }`}>
                      {review.initials || review.name.split(' ').map((n: string) => n[0]).join('')}
                    </span>
                  </div>
                  <div className="flex-1">
                    <h4 className="font-semibold text-card-foreground text-sm">{review.name}</h4>
                    <p className="text-muted-foreground text-xs">{review.role}</p>
                  </div>
                  <div className={`px-2 py-1 rounded-full text-xs font-medium ${
                    review.type === 'customer' ? 'bg-blue-100 text-blue-600' : 'bg-green-100 text-green-600'
                  }`}>
                    {review.type === 'customer' ? 'Customer' : 'Vendor'}
                  </div>
                </div>
                <div className="flex mb-2">
                  {[...Array(review.rating)].map((_, i) => (
                    <Star key={i} className="h-4 w-4 text-yellow-400 fill-current" />
                  ))}
                </div>
                <p className="text-muted-foreground text-sm italic">"{review.text}"</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default UserReviews;
