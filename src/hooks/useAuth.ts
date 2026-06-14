// @ts-nocheck
import { useState, useEffect } from 'react';
import { User } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

export const useAuth = () => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isEmailVerified, setIsEmailVerified] = useState(false);

  useEffect(() => {
    // Set up auth state listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        const sessionUser = session?.user ?? null;
        setUser(sessionUser);
        // Check if email is verified
        setIsEmailVerified(sessionUser?.email_confirmed_at ? true : false);
        setLoading(false);

        // Fire-and-forget silent IP-location capture once per browser session.
        if (sessionUser && (event === 'SIGNED_IN' || event === 'INITIAL_SESSION')) {
          try {
            const key = `mp_ip_capture_${sessionUser.id}`;
            if (typeof window !== 'undefined' && !sessionStorage.getItem(key)) {
              sessionStorage.setItem(key, '1');
              // Defer so it never blocks auth UI
              setTimeout(() => {
                supabase.functions
                  .invoke('capture-ip-location', { body: { source: event === 'SIGNED_IN' ? 'signin' : 'session' } })
                  .catch(() => {});
              }, 0);
            }
          } catch { /* storage blocked – skip */ }
        }
      }
    );


    // THEN check for existing session
    const getSession = async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession();
        if (error) {
          console.warn('Error getting session:', error.message);
        }
        const sessionUser = session?.user ?? null;
        setUser(sessionUser);
        setIsEmailVerified(sessionUser?.email_confirmed_at ? true : false);
      } catch (error) {
        // Handle SecurityError from Edge Tracking Prevention gracefully
        if (error instanceof Error && error.name === 'SecurityError') {
          console.warn('Storage blocked by browser settings, session may not persist');
        } else {
          console.warn('Exception getting user:', error);
        }
        setUser(null);
        setIsEmailVerified(false);
      } finally {
        setLoading(false);
      }
    };

    getSession();

    return () => subscription.unsubscribe();
  }, []);

  const isVendor = async (): Promise<boolean> => {
    if (!user) return false;
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('user_type, status')
        .eq('id', user.id)
        .single();

      if (error || !data) return false;
      return data.user_type === 'vendor' && data.status === 'approved';
    } catch {
      return false;
    }
  };

  const signOut = async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        console.error('Error signing out:', error);
      }
      setUser(null);
      setIsEmailVerified(false);
    } catch (error) {
      console.error('Exception signing out:', error);
    }
  };

  return { 
    user, 
    loading, 
    isVendor,
    signOut,
    isEmailVerified,
    isAuthenticated: !!user,
    isFullyVerified: !!user && isEmailVerified
  };
};
