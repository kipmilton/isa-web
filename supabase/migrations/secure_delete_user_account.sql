-- Secure the delete_user_account function to ensure users can only delete their own accounts
-- Run this in your Supabase SQL editor or as a migration

CREATE OR REPLACE FUNCTION public.delete_user_account(p_user_id UUID, p_reason TEXT DEFAULT NULL)
RETURNS jsonb AS $$
DECLARE
  v_result JSONB;
  v_order_count INTEGER;
  v_current_user_id UUID;
BEGIN
  -- Get the current authenticated user
  v_current_user_id := auth.uid();

  -- Security check: ensure the user can only delete their own account
  IF v_current_user_id IS NULL THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'message', 'User not authenticated',
      'error_code', 'NOT_AUTHENTICATED'
    );
  END IF;

  IF v_current_user_id != p_user_id THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'message', 'You can only delete your own account',
      'error_code', 'UNAUTHORIZED'
    );
  END IF;

  -- Check if user exists
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_user_id) THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'message', 'User not found',
      'error_code', 'USER_NOT_FOUND'
    );
  END IF;

  -- Count orders for logging
  SELECT COUNT(*) INTO v_order_count FROM public.orders WHERE user_id = p_user_id;

  -- Anonymize user data (retain for business records)
  PERFORM anonymize_user_data(p_user_id);

  -- Update profile to mark deletion
  UPDATE public.profiles
  SET
    deletion_completed_at = NOW(),
    data_retention_until = NOW() + INTERVAL '7 years'
  WHERE id = p_user_id;

  -- Update deletion request if it exists
  UPDATE public.account_deletion_requests
  SET
    status = 'completed',
    completed_at = NOW()
  WHERE user_id = p_user_id AND status = 'confirmed';

  -- Log the deletion
  PERFORM log_audit_event(
    p_user_id,
    'Account deleted permanently',
    'DELETE',
    'account',
    p_user_id,
    NULL,
    jsonb_build_object(
      'status', 'deleted_with_anonymized_orders',
      'orders_count', v_order_count,
      'reason', COALESCE(p_reason, 'User requested deletion')
    ),
    'Account permanently deleted via help center'
  );

  v_result := jsonb_build_object(
    'success', TRUE,
    'message', 'Account deletion completed successfully',
    'data_retained', jsonb_build_object(
      'anonymized_orders', v_order_count,
      'retention_period', '7 years',
      'retention_until', NOW() + INTERVAL '7 years'
    )
  );

  RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;