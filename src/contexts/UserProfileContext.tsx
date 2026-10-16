// @ts-nocheck
import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';

interface UserProfile {
  id: string;
  user_type: 'customer' | 'vendor' | 'admin' | 'delivery';
  status: 'pending' | 'approved' | 'rejected';
  [key: string]: any;
}

interface UserProfileContextType {
  profile: UserProfile | null;
  loading: boolean;
  error: Error | null;
}

const UserProfileContext = createContext<UserProfileContextType | undefined>(undefined);

export const UserProfileProvider = ({ children }: { children: ReactNode }) => {
  const { user, loading: authLoading } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const refresh = () => setRevision(value => value + 1);
    window.addEventListener('myplug:profile-updated', refresh);
    return () => window.removeEventListener('myplug:profile-updated', refresh);
  }, []);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    // Wait for auth to finish before deciding profile state
    if (authLoading) {
      setLoading(true);
      return;
    }

    // Guest user: no profile fetch needed
    if (!user) {
      setProfile(null);
      setError(null);
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    const fetchProfile = async () => {
      try {
        const { data, error: fetchError } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .single();

        if (!active) return;
        if (fetchError) throw fetchError;
        setProfile(data);
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err : new Error('Unknown error'));
        setProfile(null);
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchProfile();
    return () => { active = false; };
  }, [user?.id, authLoading, revision]);

  return (
    <UserProfileContext.Provider value={{ profile, loading, error }}>
      {children}
    </UserProfileContext.Provider>
  );
};

export const useUserProfile = () => {
  const context = useContext(UserProfileContext);
  if (context === undefined) {
    throw new Error('useUserProfile must be used within UserProfileProvider');
  }
  return context;
};
