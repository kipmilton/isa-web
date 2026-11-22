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

const VALID_USER_TYPES = new Set(['customer', 'vendor', 'admin', 'delivery']);
const sanitizeUserType = (value: unknown): UserProfile['user_type'] => {
  const normalized = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return (VALID_USER_TYPES.has(normalized) ? normalized : 'customer') as UserProfile['user_type'];
};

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
        let { data, error: fetchError } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .maybeSingle();

        if (!active) return;
        if (fetchError) throw fetchError;

        // Auto-heal missing profile row for authenticated user (e.g., social login or incomplete signup)
        if (!data && user) {
          const md = user.user_metadata || {};
          const fullName = (md.full_name || md.name || '').trim();
          const parts = fullName ? fullName.split(' ') : [];
          const firstName = md.first_name || parts[0] || user.email?.split('@')[0] || 'User';
          const lastName = md.last_name || (parts.length > 1 ? parts.slice(1).join(' ') : '');
          const userType: 'customer' | 'vendor' = md.user_type === 'vendor' ? 'vendor' : 'customer';

          const fallbackProfile: UserProfile = {
            id: user.id,
            email: user.email || '',
            first_name: firstName,
            last_name: lastName,
            user_type: userType,
            status: userType === 'customer' ? 'approved' : 'pending',
            avatar_url: md.avatar_url || md.picture || null,
            created_at: new Date().toISOString(),
          };

          try {
            const { data: upserted, error: upsertErr } = await supabase
              .from('profiles')
              .upsert(fallbackProfile, { onConflict: 'id' })
              .select('*')
              .maybeSingle();

            if (!upsertErr && upserted) {
              data = upserted;
            } else {
              data = fallbackProfile;
            }
          } catch {
            data = fallbackProfile;
          }
        }

        if (data) {
          data = { ...data, user_type: sanitizeUserType(data.user_type) };
        }

        if (!active) return;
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
