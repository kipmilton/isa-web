-- GDPR and Privacy Compliance Features
-- Created: 2026-02-22
-- Implements account deletion, data export, consent tracking, and audit logs

-- 1. USER CONSENT TRACKING
CREATE TABLE IF NOT EXISTS public.user_consent (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  consent_type VARCHAR(50) NOT NULL CHECK (consent_type IN (
    'marketing',
    'analytics',
    'data_processing',
    'terms_and_conditions',
    'privacy_policy'
  )),
  consent_given BOOLEAN NOT NULL DEFAULT FALSE,
  consent_date TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  ip_address VARCHAR(45),
  user_agent TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  

  CONSTRAINT unique_user_consent UNIQUE(user_id, consent_type)
);

-- 2. AUDIT LOGS FOR DATA ACCESS AND MODIFICATIONS
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  action VARCHAR(100) NOT NULL,
  action_type VARCHAR(20) NOT NULL CHECK (action_type IN (
    'CREATE',
    'READ',
    'UPDATE',
    'DELETE',
    'EXPORT',
    'ACCESS'
  )),
  resource_type VARCHAR(50) NOT NULL,
  resource_id UUID,
  old_values JSONB,
  new_values JSONB,
  ip_address VARCHAR(45),
  user_agent TEXT,
  details TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. DATA EXPORT REQUESTS
CREATE TABLE IF NOT EXISTS public.data_exports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  export_format VARCHAR(10) NOT NULL CHECK (export_format IN ('json', 'pdf', 'csv')),
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN (
    'pending',
    'processing',
    'completed',
    'failed',
    'downloaded',
    'expired'
  )),
  file_path VARCHAR(500),
  file_size BIGINT,
  expires_at TIMESTAMP WITH TIME ZONE,
  download_count INTEGER DEFAULT 0,
  last_downloaded_at TIMESTAMP WITH TIME ZONE,
  error_message TEXT,
  requested_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  completed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 4. ACCOUNT DELETION REQUESTS
CREATE TABLE IF NOT EXISTS public.account_deletion_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN (
    'pending',
    'confirmed',
    'in_progress',
    'completed',
    'cancelled'
  )),
  reason TEXT,
  cancellation_reason TEXT,
  confirmation_code VARCHAR(50),
  confirmation_expires_at TIMESTAMP WITH TIME ZONE,
  confirmed_at TIMESTAMP WITH TIME ZONE,
  completed_at TIMESTAMP WITH TIME ZONE,
  cancelled_at TIMESTAMP WITH TIME ZONE,
  deletion_method VARCHAR(50) CHECK (deletion_method IN ('request', 'admin')),
  performed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ip_address VARCHAR(45),
  user_agent TEXT,
  requested_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 5. ENHANCED PROFILES TABLE - add deletion tracking
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS deletion_requested_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS deletion_completed_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS data_retention_until TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS is_anonymized BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS date_of_birth DATE;

-- Update date_of_birth from existing dob field if it exists
-- ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS dob_backup DATE;

-- 6. INDEXES FOR PERFORMANCE
CREATE INDEX IF NOT EXISTS idx_user_consent_user_id ON public.user_consent(user_id);
CREATE INDEX IF NOT EXISTS idx_user_consent_type ON public.user_consent(consent_type);
CREATE INDEX IF NOT EXISTS idx_user_consent_date ON public.user_consent(consent_date DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON public.audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action_type ON public.audit_logs(action_type);
CREATE INDEX IF NOT EXISTS idx_audit_logs_resource_type ON public.audit_logs(resource_type);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_resource_id ON public.audit_logs(resource_id);

CREATE INDEX IF NOT EXISTS idx_data_exports_user_id ON public.data_exports(user_id);
CREATE INDEX IF NOT EXISTS idx_data_exports_status ON public.data_exports(status);
CREATE INDEX IF NOT EXISTS idx_data_exports_requested_at ON public.data_exports(requested_at DESC);

CREATE INDEX IF NOT EXISTS idx_account_deletion_user_id ON public.account_deletion_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_account_deletion_status ON public.account_deletion_requests(status);
CREATE INDEX IF NOT EXISTS idx_account_deletion_requested_at ON public.account_deletion_requests(requested_at DESC);

CREATE INDEX IF NOT EXISTS idx_profiles_deletion_requested ON public.profiles(deletion_requested_at);

-- 7. ENABLE ROW LEVEL SECURITY
ALTER TABLE public.user_consent ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.data_exports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.account_deletion_requests ENABLE ROW LEVEL SECURITY;

-- 8. RLS POLICIES FOR user_consent
CREATE POLICY "Users can view own consent records" ON public.user_consent
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR auth.jwt() ->> 'role' = 'admin');

CREATE POLICY "Users can create consent records" ON public.user_consent
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own consent records" ON public.user_consent
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- 9. RLS POLICIES FOR audit_logs
CREATE POLICY "Users can view own audit logs" ON public.audit_logs
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR auth.jwt() ->> 'role' = 'admin');

CREATE POLICY "System can create audit logs" ON public.audit_logs
  FOR INSERT WITH CHECK (true);

-- 10. RLS POLICIES FOR data_exports
CREATE POLICY "Users can view own data exports" ON public.data_exports
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR auth.jwt() ->> 'role' = 'admin');

CREATE POLICY "Users can create data export requests" ON public.data_exports
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "System can update data exports" ON public.data_exports
  FOR UPDATE USING (true);

-- 11. RLS POLICIES FOR account_deletion_requests
CREATE POLICY "Users can view own deletion requests" ON public.account_deletion_requests
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR auth.jwt() ->> 'role' = 'admin');

CREATE POLICY "Users can create deletion requests" ON public.account_deletion_requests
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own deletion requests" ON public.account_deletion_requests
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- 12. FUNCTION TO LOG AUDIT EVENTS
CREATE OR REPLACE FUNCTION public.log_audit_event(
  p_user_id UUID,
  p_action VARCHAR,
  p_action_type VARCHAR,
  p_resource_type VARCHAR,
  p_resource_id UUID DEFAULT NULL,
  p_old_values JSONB DEFAULT NULL,
  p_new_values JSONB DEFAULT NULL,
  p_details TEXT DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
  v_log_id UUID;
BEGIN
  INSERT INTO public.audit_logs (
    user_id,
    action,
    action_type,
    resource_type,
    resource_id,
    old_values,
    new_values,
    details,
    ip_address,
    user_agent
  ) VALUES (
    p_user_id,
    p_action,
    p_action_type,
    p_resource_type,
    p_resource_id,
    p_old_values,
    p_new_values,
    p_details,
    current_setting('request.headers')::json->>'x-forwarded-for',
    current_setting('request.headers')::json->>'user-agent'
  )
  RETURNING id INTO v_log_id;
  
  RETURN v_log_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 13. FUNCTION TO GET USER DATA FOR EXPORT
CREATE OR REPLACE FUNCTION public.get_user_data_export(p_user_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_user_data JSONB;
  v_profile JSONB;
  v_orders JSONB;
  v_preferences JSONB;
  v_consent JSONB;
BEGIN
  -- Get profile data
  SELECT jsonb_build_object(
    'id', id,
    'email', email,
    'first_name', first_name,
    'last_name', last_name,
    'phone_number', phone_number,
    'date_of_birth', date_of_birth,
    'gender', gender,
    'county', county,
    'constituency', constituency,
    'ward', ward,
    'location', location,
    'created_at', created_at,
    'updated_at', updated_at
  ) INTO v_profile
  FROM public.profiles
  WHERE id = p_user_id;
  
  -- Get order data
  SELECT jsonb_agg(
    jsonb_build_object(
      'id', id,
      'order_no', order_no,
      'total_price', total_price,
      'status', status,
      'created_at', created_at,
      'updated_at', updated_at
    )
  ) INTO v_orders
  FROM public.orders
  WHERE user_id = p_user_id;
  
  -- Get consent records
  SELECT jsonb_agg(
    jsonb_build_object(
      'consent_type', consent_type,
      'consent_given', consent_given,
      'consent_date', consent_date
    )
  ) INTO v_consent
  FROM public.user_consent
  WHERE user_id = p_user_id;
  
  -- Build final export
  v_user_data := jsonb_build_object(
    'export_date', NOW(),
    'profile', v_profile,
    'orders', COALESCE(v_orders, '[]'::jsonb),
    'consent_records', COALESCE(v_consent, '[]'::jsonb)
  );
  
  RETURN v_user_data;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 14. FUNCTION TO ANONYMIZE USER DATA
CREATE OR REPLACE FUNCTION public.anonymize_user_data(p_user_id UUID)
RETURNS void AS $$
BEGIN
  UPDATE public.profiles
  SET 
    first_name = 'Deleted User',
    last_name = '',
    phone_number = NULL,
    date_of_birth = NULL,
    gender = NULL,
    is_anonymized = TRUE,
    email = CONCAT('deleted_', p_user_id, '@anonymized.local')
  WHERE id = p_user_id;
  
  -- Anonymize orders
  UPDATE public.orders
  SET 
    user_id = NULL,
    delivery_address = NULL
  WHERE user_id = p_user_id;
  
  -- Log the anonymization
  PERFORM log_audit_event(
    p_user_id,
    'Account anonymized',
    'UPDATE',
    'account',
    p_user_id,
    NULL,
    jsonb_build_object('status', 'anonymized'),
    'User data anonymized per deletion request'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 15. FUNCTION TO DELETE USER ACCOUNT
CREATE OR REPLACE FUNCTION public.delete_user_account(p_user_id UUID, p_reason TEXT DEFAULT NULL)
RETURNS jsonb AS $$
DECLARE
  v_result JSONB;
  v_order_count INTEGER;
BEGIN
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
  
  -- Update deletion request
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
    'Account permanently deleted'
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

-- 16. GRANT PERMISSIONS
GRANT SELECT, INSERT, UPDATE ON public.user_consent TO authenticated;
GRANT SELECT, INSERT ON public.audit_logs TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.data_exports TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.account_deletion_requests TO authenticated;

GRANT EXECUTE ON FUNCTION public.log_audit_event TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_user_data_export TO authenticated;
GRANT EXECUTE ON FUNCTION public.anonymize_user_data TO service_role;
GRANT EXECUTE ON FUNCTION public.delete_user_account TO service_role, authenticated;
