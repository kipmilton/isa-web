// @ts-nocheck
import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { 
  Star, 
  MessageSquare, 
  ThumbsUp, 
  ThumbsDown, 
  AlertTriangle, 
  Send, 
  ShieldCheck,
  Edit2,
  Trash2,
  CheckCircle2,
  CornerDownRight,
  Filter
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { flagContact } from "@/lib/flagContact";
import { toast } from "sonner";

const ORANGE = "#FF6A00";
const TEAL = "#0F6E56";

interface ReviewReply {
  id: string;
  review_id: string;
  vendor_id?: string;
  body: string;
  is_flagged?: boolean;
  created_at?: string;
  updated_at?: string;
}

interface Review {
  id: string;
  rating: number;
  title: string;
  comment: string;
  created_at: string;
  is_verified?: boolean;
  product: {
    id: string;
    name: string;
    main_image: string;
  };
  profiles: {
    first_name: string;
    last_name: string;
  };
  vendor_reply: ReviewReply | null;
}

interface VendorReviewsProps {
  vendorId: string;
}

const VendorReviews = ({ vendorId }: VendorReviewsProps) => {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [editingReplyId, setEditingReplyId] = useState<string | null>(null);
  const [savingReplyId, setSavingReplyId] = useState<string | null>(null);
  const [deletingReplyId, setDeletingReplyId] = useState<string | null>(null);
  const [selectedFilter, setSelectedFilter] = useState<'all' | 'needs_reply' | '5' | '4' | '3' | '2' | '1'>('all');

  const [stats, setStats] = useState({
    totalReviews: 0,
    averageRating: 0,
    fiveStarReviews: 0,
    fourStarReviews: 0,
    threeStarReviews: 0,
    twoStarReviews: 0,
    oneStarReviews: 0,
    needsReplyCount: 0
  });

  useEffect(() => {
    if (vendorId) {
      fetchReviews();
    } else {
      setLoading(false);
    }
  }, [vendorId]);

  const fetchReviews = async () => {
    if (!vendorId) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);

      // 1. Fetch vendor's products
      const { data: vendorProducts, error: productsError } = await supabase
        .from('products')
        .select('id, name, main_image')
        .eq('vendor_id', vendorId);

      if (productsError) {
        console.error('Error fetching vendor products for reviews:', productsError);
        return;
      }

      const productMap = new Map((vendorProducts || []).map(p => [p.id, p]));
      const productIds = Array.from(productMap.keys());

      if (productIds.length === 0) {
        setReviews([]);
        calculateStats([]);
        return;
      }

      // 2. Fetch reviews for vendor's products
      const { data: reviewsData, error: reviewsError } = await supabase
        .from('product_reviews')
        .select('*')
        .in('product_id', productIds)
        .order('created_at', { ascending: false });

      if (reviewsError) {
        console.error('Error fetching reviews:', reviewsError);
        return;
      }

      const reviewIds = (reviewsData || []).map(r => r.id).filter(Boolean);

      // 3. Fetch reviewer profiles & vendor replies in parallel
      const userIds = [...new Set((reviewsData || []).map(r => r.user_id || r.customer_id).filter(Boolean))];

      const [profilesRes, repliesRes] = await Promise.all([
        userIds.length > 0
          ? supabase.from('profiles').select('id, first_name, last_name').in('id', userIds)
          : Promise.resolve({ data: [] as any[] }),
        reviewIds.length > 0
          ? (supabase as any).from('product_review_replies').select('id, review_id, vendor_id, body, is_flagged, created_at, updated_at').in('review_id', reviewIds)
          : Promise.resolve({ data: [] as any[] })
      ]);

      const profilesMap = Object.fromEntries((profilesRes.data || []).map((p: any) => [p.id, p]));
      const repliesMap = new Map<string, ReviewReply>(
        (repliesRes.data || []).map((reply: any) => [reply.review_id, reply])
      );

      // 4. Transform into clean review objects
      const transformedReviews: Review[] = (reviewsData || []).map(review => {
        const prod = productMap.get(review.product_id) || { id: review.product_id, name: 'Product', main_image: '' };
        const profile = profilesMap[review.user_id || review.customer_id] || { first_name: 'Customer', last_name: '' };
        return {
          id: review.id,
          rating: Number(review.rating) || 5,
          title: review.title || '',
          comment: review.comment || review.review_text || '',
          created_at: review.created_at || new Date().toISOString(),
          is_verified: review.is_verified_purchase || false,
          product: {
            id: prod.id,
            name: prod.name || 'Product',
            main_image: prod.main_image || ''
          },
          profiles: {
            first_name: profile.first_name || 'Customer',
            last_name: profile.last_name || ''
          },
          vendor_reply: repliesMap.get(review.id) || null
        };
      });

      setReviews(transformedReviews);
      calculateStats(transformedReviews);
    } catch (error) {
      console.error('Exception fetching reviews:', error);
    } finally {
      setLoading(false);
    }
  };

  const calculateStats = (reviewsData: Review[]) => {
    const totalReviews = reviewsData.length;
    const averageRating = totalReviews > 0 
      ? reviewsData.reduce((sum, review) => sum + review.rating, 0) / totalReviews 
      : 0;
    
    const ratingDistribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    let needsReplyCount = 0;

    reviewsData.forEach(review => {
      const roundedRating = Math.min(5, Math.max(1, Math.round(review.rating)));
      ratingDistribution[roundedRating as keyof typeof ratingDistribution] = 
        (ratingDistribution[roundedRating as keyof typeof ratingDistribution] || 0) + 1;
      
      if (!review.vendor_reply) {
        needsReplyCount++;
      }
    });

    setStats({
      totalReviews,
      averageRating,
      fiveStarReviews: ratingDistribution[5] || 0,
      fourStarReviews: ratingDistribution[4] || 0,
      threeStarReviews: ratingDistribution[3] || 0,
      twoStarReviews: ratingDistribution[2] || 0,
      oneStarReviews: ratingDistribution[1] || 0,
      needsReplyCount
    });
  };

  const handleStartEditing = (review: Review) => {
    setEditingReplyId(review.id);
    setReplyDrafts(prev => ({
      ...prev,
      [review.id]: review.vendor_reply?.body || ''
    }));
  };

  const handleCancelEditing = (reviewId: string) => {
    setEditingReplyId(null);
    setReplyDrafts(prev => ({
      ...prev,
      [reviewId]: ''
    }));
  };

  const submitReply = async (review: Review) => {
    const draft = (replyDrafts[review.id] || '').trim();
    if (!draft) {
      toast.error("Please enter a reply message.");
      return;
    }

    const { redacted, flagged } = flagContact(draft);
    setSavingReplyId(review.id);

    try {
      // 1. Check if a reply already exists for this review
      const { data: existingReply } = await (supabase as any)
        .from('product_review_replies')
        .select('id')
        .eq('review_id', review.id)
        .maybeSingle();

      let savedData: any = null;
      let resultError: any = null;

      if (existingReply?.id || review.vendor_reply?.id) {
        const replyId = existingReply?.id || review.vendor_reply?.id;
        const res = await (supabase as any)
          .from('product_review_replies')
          .update({
            body: redacted || draft,
            is_flagged: flagged,
            updated_at: new Date().toISOString()
          })
          .eq('id', replyId)
          .select()
          .maybeSingle();
        savedData = res.data;
        resultError = res.error;
      } else {
        const res = await (supabase as any)
          .from('product_review_replies')
          .insert({
            review_id: review.id,
            vendor_id: vendorId,
            body: redacted || draft,
            is_flagged: flagged,
            updated_at: new Date().toISOString()
          })
          .select()
          .maybeSingle();
        savedData = res.data;
        resultError = res.error;
      }

      if (resultError) {
        console.error('Error submitting vendor reply:', resultError);
        toast.error(`Could not post reply: ${resultError.message}`);
        return;
      }

      // Optimistic update
      const newReply: ReviewReply = {
        id: savedData?.id || review.vendor_reply?.id || `reply-${Date.now()}`,
        review_id: review.id,
        vendor_id: vendorId,
        body: redacted || draft,
        is_flagged: flagged,
        created_at: savedData?.created_at || review.vendor_reply?.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      setReviews(prev => prev.map(r => r.id === review.id ? { ...r, vendor_reply: newReply } : r));
      setEditingReplyId(null);
      setReplyDrafts(prev => ({ ...prev, [review.id]: '' }));

      toast.success(flagged 
        ? "Reply published! (Contact details were redacted to protect platform policies)" 
        : "Store reply published successfully!"
      );
    } catch (err: any) {
      console.error('Exception submitting reply:', err);
      toast.error('An error occurred while posting your reply.');
    } finally {
      setSavingReplyId(null);
    }
  };

  const deleteReply = async (review: Review) => {
    if (!review.vendor_reply?.id && !review.id) return;
    if (!confirm("Are you sure you want to delete this reply?")) return;

    setDeletingReplyId(review.id);
    try {
      const { error } = await (supabase as any)
        .from('product_review_replies')
        .delete()
        .eq('review_id', review.id);

      if (error) {
        console.error('Error deleting reply:', error);
        toast.error(`Could not delete reply: ${error.message}`);
        return;
      }

      // Optimistic update
      setReviews(prev => prev.map(r => r.id === review.id ? { ...r, vendor_reply: null } : r));
      toast.success("Reply removed successfully");
    } catch (err: any) {
      console.error('Exception deleting reply:', err);
      toast.error('Failed to delete reply');
    } finally {
      setDeletingReplyId(null);
    }
  };

  const filteredReviews = reviews.filter(r => {
    if (selectedFilter === 'all') return true;
    if (selectedFilter === 'needs_reply') return !r.vendor_reply;
    return Math.round(r.rating) === Number(selectedFilter);
  });

  const renderStars = (rating: number) => {
    return Array.from({ length: 5 }, (_, i) => (
      <Star
        key={i}
        className={`h-4 w-4 ${
          i < rating ? 'text-amber-400 fill-amber-400' : 'text-gray-200'
        }`}
      />
    ));
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-3">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-orange-500"></div>
        <p className="text-sm font-semibold text-gray-500">Loading customer reviews...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Customer Reviews & Replies</h1>
          <p className="text-sm text-gray-500">
            Read customer feedback and interact directly with social-style store responses.
          </p>
        </div>
      </div>

      {/* Review Metrics Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="shadow-xs border-gray-100">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-gray-500">Total Reviews</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                <MessageSquare className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 text-2xl font-bold text-gray-900">{stats.totalReviews}</p>
          </CardContent>
        </Card>

        <Card className="shadow-xs border-gray-100">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-gray-500">Average Rating</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-50 text-amber-500">
                <Star className="h-4 w-4 fill-amber-400" />
              </span>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-amber-500">{stats.averageRating.toFixed(1)}</span>
              <span className="text-xs text-gray-400">/ 5.0</span>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-xs border-gray-100">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-gray-500">5-Star Feedback</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <ThumbsUp className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 text-2xl font-bold text-emerald-600">{stats.fiveStarReviews}</p>
          </CardContent>
        </Card>

        <Card className="shadow-xs border-gray-100">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-gray-500">Needs Response</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-orange-50 text-orange-600">
                <CornerDownRight className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 text-2xl font-bold text-orange-600">{stats.needsReplyCount}</p>
          </CardContent>
        </Card>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        <Button
          size="sm"
          variant={selectedFilter === 'all' ? 'default' : 'outline'}
          onClick={() => setSelectedFilter('all')}
          className={`rounded-full text-xs font-medium ${selectedFilter === 'all' ? 'bg-[#ff7600] hover:bg-[#e06800] text-white' : ''}`}
        >
          All ({reviews.length})
        </Button>
        <Button
          size="sm"
          variant={selectedFilter === 'needs_reply' ? 'default' : 'outline'}
          onClick={() => setSelectedFilter('needs_reply')}
          className={`rounded-full text-xs font-medium ${selectedFilter === 'needs_reply' ? 'bg-[#ff7600] hover:bg-[#e06800] text-white' : ''}`}
        >
          Needs Reply ({stats.needsReplyCount})
        </Button>
        <Button
          size="sm"
          variant={selectedFilter === '5' ? 'default' : 'outline'}
          onClick={() => setSelectedFilter('5')}
          className={`rounded-full text-xs font-medium ${selectedFilter === '5' ? 'bg-[#ff7600] hover:bg-[#e06800] text-white' : ''}`}
        >
          5 ★ ({stats.fiveStarReviews})
        </Button>
        <Button
          size="sm"
          variant={selectedFilter === '4' ? 'default' : 'outline'}
          onClick={() => setSelectedFilter('4')}
          className={`rounded-full text-xs font-medium ${selectedFilter === '4' ? 'bg-[#ff7600] hover:bg-[#e06800] text-white' : ''}`}
        >
          4 ★ ({stats.fourStarReviews})
        </Button>
        <Button
          size="sm"
          variant={selectedFilter === '3' ? 'default' : 'outline'}
          onClick={() => setSelectedFilter('3')}
          className={`rounded-full text-xs font-medium ${selectedFilter === '3' ? 'bg-[#ff7600] hover:bg-[#e06800] text-white' : ''}`}
        >
          3 ★ ({stats.threeStarReviews})
        </Button>
        <Button
          size="sm"
          variant={selectedFilter === '2' ? 'default' : 'outline'}
          onClick={() => setSelectedFilter('2')}
          className={`rounded-full text-xs font-medium ${selectedFilter === '2' ? 'bg-[#ff7600] hover:bg-[#e06800] text-white' : ''}`}
        >
          2 ★ ({stats.twoStarReviews})
        </Button>
        <Button
          size="sm"
          variant={selectedFilter === '1' ? 'default' : 'outline'}
          onClick={() => setSelectedFilter('1')}
          className={`rounded-full text-xs font-medium ${selectedFilter === '1' ? 'bg-[#ff7600] hover:bg-[#e06800] text-white' : ''}`}
        >
          1 ★ ({stats.oneStarReviews})
        </Button>
      </div>

      {/* Reviews Feed */}
      <Card className="border-gray-100 shadow-xs">
        <CardHeader className="border-b border-gray-100 py-4 px-6">
          <CardTitle className="text-base font-bold text-gray-900 flex items-center justify-between">
            <span>Customer Feedback ({filteredReviews.length})</span>
            {selectedFilter !== 'all' && (
              <span className="text-xs font-normal text-gray-500">
                Filtered view
              </span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6">
          {filteredReviews.length === 0 ? (
            <div className="text-center py-16 text-gray-500 space-y-2">
              <MessageSquare className="h-10 w-10 mx-auto text-gray-300" />
              <p className="text-sm font-semibold">No reviews matching the selected filter.</p>
              <p className="text-xs text-gray-400">Try switching to 'All' or encourage customers to leave reviews!</p>
            </div>
          ) : (
            <div className="space-y-6 divide-y divide-gray-100">
              {filteredReviews.map((review) => {
                const draft = replyDrafts[review.id] || '';
                const contactCheck = flagContact(draft);
                const isEditing = editingReplyId === review.id;
                const isSaving = savingReplyId === review.id;
                const isDeleting = deletingReplyId === review.id;

                return (
                  <div key={review.id} className="pt-6 first:pt-0 space-y-3">
                    {/* Header line: customer, badge, date */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-9 w-9 bg-orange-100 text-orange-700 font-bold border border-orange-200">
                          <AvatarFallback>
                            {(review.profiles?.first_name?.[0] || 'C').toUpperCase()}
                            {(review.profiles?.last_name?.[0] || '').toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm text-gray-900">
                              {review.profiles?.first_name} {review.profiles?.last_name}
                            </span>
                            {review.is_verified && (
                              <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/60">
                                <ShieldCheck className="h-3 w-3 text-emerald-600" /> Verified Purchase
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-gray-500">
                            Purchased: <span className="font-medium text-gray-700">{review.product.name}</span>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-start sm:self-auto">
                        <div className="flex">{renderStars(review.rating)}</div>
                        <span className="text-xs text-gray-400">
                          {review.created_at ? new Date(review.created_at).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : ''}
                        </span>
                      </div>
                    </div>

                    {/* Product & Review comment */}
                    <div className="bg-gray-50/70 rounded-xl p-3.5 border border-gray-100/80 flex items-start justify-between gap-4">
                      <div className="space-y-1">
                        {review.title && (
                          <h4 className="font-semibold text-sm text-gray-900">{review.title}</h4>
                        )}
                        <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                          {review.comment || 'No written comment provided.'}
                        </p>
                      </div>

                      {review.product.main_image && (
                        <img 
                          src={review.product.main_image} 
                          alt={review.product.name}
                          className="w-12 h-12 object-cover rounded-lg border border-gray-200 shrink-0"
                          onError={(e) => {
                            (e.target as HTMLImageElement).style.display = 'none';
                          }}
                        />
                      )}
                    </div>

                    {/* Store Reply View / Composer */}
                    <div className="pl-4 sm:pl-8 border-l-2 border-orange-200 space-y-2 mt-2">
                      {review.vendor_reply && !isEditing ? (
                        <div className="rounded-xl border border-emerald-200/90 bg-emerald-50/50 p-4 space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800">
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Your Store Response
                              </span>
                              {review.vendor_reply.updated_at && (
                                <span className="text-[11px] text-gray-400">
                                  {new Date(review.vendor_reply.updated_at).toLocaleDateString()}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleStartEditing(review)}
                                className="h-7 px-2 text-xs text-gray-600 hover:text-orange-600 hover:bg-orange-50"
                              >
                                <Edit2 className="h-3 w-3 mr-1" /> Edit
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => deleteReply(review)}
                                disabled={isDeleting}
                                className="h-7 px-2 text-xs text-gray-400 hover:text-red-600 hover:bg-red-50"
                              >
                                <Trash2 className="h-3 w-3 mr-1" /> {isDeleting ? 'Deleting...' : 'Delete'}
                              </Button>
                            </div>
                          </div>

                          <p className="text-sm text-gray-800 whitespace-pre-wrap leading-relaxed">
                            {review.vendor_reply.body}
                          </p>

                          {review.vendor_reply.is_flagged && (
                            <p className="flex items-center gap-1 text-[11px] text-amber-700 bg-amber-50/80 px-2 py-1 rounded-md border border-amber-200">
                              <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                              Contact details were automatically sanitized before publishing.
                            </p>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <label className="text-xs font-semibold text-gray-700 flex items-center gap-1.5">
                              <CornerDownRight className="h-3.5 w-3.5 text-orange-500" />
                              {isEditing ? 'Edit your response' : 'Reply as Store Vendor'}
                            </label>
                            {isEditing && (
                              <button
                                onClick={() => handleCancelEditing(review.id)}
                                className="text-xs text-gray-500 hover:text-gray-800 underline bg-transparent border-none cursor-pointer"
                              >
                                Cancel
                              </button>
                            )}
                          </div>

                          <Textarea
                            value={draft}
                            onChange={(e) => setReplyDrafts(prev => ({
                              ...prev,
                              [review.id]: e.target.value
                            }))}
                            placeholder="Write a public reply to this customer (e.g. Thank you for your review! We're glad you loved the quality...)"
                            rows={3}
                            className="rounded-xl text-sm bg-white border-gray-200 focus:border-orange-500"
                          />

                          {contactCheck.flagged && (
                            <p className="flex items-center gap-1.5 text-xs text-amber-700 bg-amber-50 p-2 rounded-lg border border-amber-200">
                              <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                              Contact info (phone/email/handles) detected — it will be automatically removed when posted.
                            </p>
                          )}

                          <div className="flex justify-end gap-2 pt-1">
                            {isEditing && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleCancelEditing(review.id)}
                                className="rounded-lg text-xs h-8"
                              >
                                Cancel
                              </Button>
                            )}
                            <Button
                              size="sm"
                              onClick={() => submitReply(review)}
                              disabled={isSaving || !draft.trim()}
                              className="rounded-lg text-xs h-8 px-4 font-bold text-white bg-[#ff7600] hover:bg-[#e06800] shadow-xs flex items-center gap-1.5"
                            >
                              <Send className="h-3.5 w-3.5" />
                              {isSaving ? 'Publishing...' : isEditing ? 'Save Changes' : 'Post Reply'}
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default VendorReviews;