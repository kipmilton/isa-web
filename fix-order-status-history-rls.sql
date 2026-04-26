-- Fix RLS policies for order_status_history table
-- This allows the order service to insert status history records

-- Enable RLS on order_status_history (if not already enabled)
ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;

-- Drop any existing restrictive policies
DROP POLICY IF EXISTS "Users can view order status history" ON order_status_history;
DROP POLICY IF EXISTS "Users can insert order status history" ON order_status_history;
DROP POLICY IF EXISTS "Admins can manage order status history" ON order_status_history;

-- Create policy allowing users to view order status history for their own orders
CREATE POLICY "Users can view order status history" ON order_status_history
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM orders
            WHERE orders.id = order_status_history.order_id
            AND orders.user_id = auth.uid()
        )
    );

-- Create policy allowing authenticated users to insert order status history
-- (This is needed for the order creation process)
CREATE POLICY "Users can insert order status history" ON order_status_history
    FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- Create policy allowing admins to manage all order status history
CREATE POLICY "Admins can manage order status history" ON order_status_history
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role = 'admin'
        )
    );

-- Also fix the profiles query issue in notification service
-- The issue is that the query expects a single row but might return multiple or none

-- Check if there are any issues with the profiles table policies
-- Make sure users can query their own profile
DROP POLICY IF EXISTS "Users can view own profile" ON profiles;
CREATE POLICY "Users can view own profile" ON profiles
    FOR SELECT USING (auth.uid() = id);

-- Also allow users to view profiles for email notifications (service role access)
DROP POLICY IF EXISTS "Service role can view profiles" ON profiles;
CREATE POLICY "Service role can view profiles" ON profiles
    FOR SELECT USING (auth.role() = 'service_role');

-- Fix the email service query to handle cases where profile might not exist
-- Instead of using .single(), use .maybeSingle() and handle null cases