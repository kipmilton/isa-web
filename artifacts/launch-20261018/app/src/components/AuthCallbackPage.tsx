import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { completeOAuthReturn, getBrowserOAuthReturn } from '@/lib/oauthReturn';

export default function AuthCallbackPage() {
  const navigate = useNavigate();
  const { user, userProfile, loading, refreshUserProfile } = useAuth();
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => { if (active) setError('Sign-in is taking longer than expected. Retry loading your profile or return to sign-in.'); }, 15000);
    void completeOAuthReturn(supabase.auth, getBrowserOAuthReturn()).then(() => {
      if (active) setCompleted(true);
    }).catch(err => { if (active) setError(err.message || 'Sign-in could not be completed. Please try again.'); });
    return () => { active = false; clearTimeout(timer); };
  }, []);
  useEffect(() => {
    // Let the main screen use the persisted profile to choose vendor/customer
    // onboarding. OAuth metadata alone must not select a role or bypass setup.
    if (completed && !loading && user && userProfile?.id === user.id) navigate('/dashboard', { replace: true });
  }, [completed, loading, user, userProfile, navigate]);
  return <main className="min-h-screen flex flex-col items-center justify-center gap-4 p-6">
    <p role="status">{error || 'Signing you in…'}</p>
    {error && <><button className="rounded-lg bg-orange-500 px-4 py-2 text-white" onClick={async () => { setError(''); await refreshUserProfile(); }}>Retry loading profile</button>
      <button onClick={() => navigate('/signin', { replace: true })}>Back to sign-in</button></>}
  </main>;
}
