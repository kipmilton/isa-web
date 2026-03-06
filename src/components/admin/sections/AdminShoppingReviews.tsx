// @ts-nocheck
import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Star, MessageSquare, TrendingUp } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';

interface ShoppingReview {
  id: string;
  user_id: string;
  order_id: string | null;
  rating: number;
  review_comment: string | null;
  created_at: string;
  profiles?: {
    first_name: string | null;
    last_name: string | null;
    email: string | null;
  };
  orders?: {
    order_number: string;
  };
}

const AdminShoppingReviews: React.FC = () => {
  const [reviews, setReviews] = useState<ShoppingReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalReviews: 0,
    averageRating: 0,
    ratingDistribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
  });

  useEffect(() => {
    fetchReviews();
  }, []);

  const fetchReviews = async () => {
    try {
      // Fetch reviews first
      const { data: reviewsData, error: reviewsError } = await supabase
        .from('shopping_experience_reviews')
        .select('*')
        .order('created_at', { ascending: false });

      if (reviewsError) throw reviewsError;

      if (!reviewsData || reviewsData.length === 0) {
        setReviews([]);
        calculateStats([]);
        return;
      }

      // Get unique user IDs and order IDs
      const userIds = [...new Set(reviewsData.map(r => r.user_id))];
      const orderIds = [...new Set(reviewsData.filter(r => r.order_id).map(r => r.order_id!))];

      // Fetch profiles
      const { data: profilesData } = await supabase
        .from('profiles')
        .select('id, first_name, last_name, email')
        .in('id', userIds);

      // Fetch orders
      const { data: ordersData } = await supabase
        .from('orders')
        .select('id, order_number')
        .in('id', orderIds);

      // Map profiles and orders to reviews
      const enrichedReviews = reviewsData.map(review => ({
        ...review,
        profiles: profilesData?.find(p => p.id === review.user_id) || null,
        orders: ordersData?.find(o => o.id === review.order_id) || null
      }));

      setReviews(enrichedReviews);
      calculateStats(enrichedReviews);
    } catch (error) {
      console.error('Error fetching reviews:', error);
    } finally {
      setLoading(false);
    }
  };

  const calculateStats = (reviewsData: ShoppingReview[]) => {
    const total = reviewsData.length;
    const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let sum = 0;

    reviewsData.forEach(review => {
      sum += review.rating;
      distribution[review.rating as keyof typeof distribution]++;
    });

    setStats({
      totalReviews: total,
      averageRating: total > 0 ? sum / total : 0,
      ratingDistribution: distribution
    });
  };

  const renderStars = (rating: number) => {
    return Array.from({ length: 5 }, (_, i) => (
      <Star
        key={i}
        className={`w-4 h-4 ${i < rating ? 'fill-yellow-400 text-yellow-400' : 'text-gray-300'}`}
      />
    ));
  };

  if (loading) {
    return <div className="flex items-center justify-center p-8">Loading reviews...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Shopping Experience Reviews</h2>
        <Badge variant="secondary">{stats.totalReviews} Reviews</Badge>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-yellow-100 rounded-full flex items-center justify-center">
                <Star className="w-6 h-6 text-yellow-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.averageRating.toFixed(1)}</p>
                <p className="text-sm text-gray-500">Average Rating</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                <MessageSquare className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.totalReviews}</p>
                <p className="text-sm text-gray-500">Total Reviews</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                <TrendingUp className="w-6 h-6 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">
                  {stats.totalReviews > 0 
                    ? Math.round(((stats.ratingDistribution[4] + stats.ratingDistribution[5]) / stats.totalReviews) * 100) 
                    : 0}%
                </p>
                <p className="text-sm text-gray-500">Positive (4-5 stars)</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Rating Distribution */}
      <Card>
        <CardHeader>
          <CardTitle>Rating Distribution</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {[5, 4, 3, 2, 1].map((rating) => (
              <div key={rating} className="flex items-center gap-3">
                <span className="w-8 text-sm font-medium">{rating} ★</span>
                <div className="flex-1 bg-gray-200 rounded-full h-4 overflow-hidden">
                  <div
                    className="bg-yellow-400 h-full rounded-full transition-all"
                    style={{
                      width: stats.totalReviews > 0
                        ? `${(stats.ratingDistribution[rating as keyof typeof stats.ratingDistribution] / stats.totalReviews) * 100}%`
                        : '0%'
                    }}
                  />
                </div>
                <span className="w-12 text-sm text-gray-500 text-right">
                  {stats.ratingDistribution[rating as keyof typeof stats.ratingDistribution]}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Reviews List */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Reviews</CardTitle>
        </CardHeader>
        <CardContent>
          {reviews.length === 0 ? (
            <p className="text-center text-gray-500 py-8">No reviews yet</p>
          ) : (
            <div className="space-y-4">
              {reviews.map((review) => (
                <div key={review.id} className="border-b pb-4 last:border-0">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-medium">
                        {review.profiles?.first_name} {review.profiles?.last_name || 'Anonymous'}
                      </p>
                      <p className="text-sm text-gray-500">{review.profiles?.email}</p>
                    </div>
                    <div className="text-right">
                      <div className="flex">{renderStars(review.rating)}</div>
                      <p className="text-xs text-gray-400 mt-1">
                        {format(new Date(review.created_at), 'MMM d, yyyy')}
                      </p>
                    </div>
                  </div>
                  {review.orders && (
                    <p className="text-sm text-gray-500 mt-1">Order #{review.orders.order_number}</p>
                  )}
                  {review.review_comment && (
                    <p className="mt-2 text-gray-700 dark:text-gray-300 bg-gray-50 dark:bg-slate-800 p-3 rounded">
                      "{review.review_comment}"
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminShoppingReviews;
