import { chatLaunchSession } from '@/services/chatLaunchSession';
import { captureIpLocation } from '@/services/ipLocationCapture';
import { createContext, useContext, useEffect, useState, useRef, ReactNode } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { UserProfileService, UserProfile } from '@/services/userProfileService';
import { sessionManager } from '@/utils/sessionManager';
import { clearCachedRoleRoute } from '@/utils/roleCache';
import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import { NATIVE_AUTH_CALLBACK_URL } from '@/lib/appConfig';
import { pushNotificationService } from '@/services/pushNotificationService';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  userProfile: UserProfile | null;
  userType: 'customer' | 'vendor' | 'admin' | null;
  isVendor: boolean;
  isCustomer: boolean;
  isAdmin: boolean;
  isProfileLoaded: boolean;
  signUp: (email: string, password: string, userData: any) => Promise<{ error: any }>;
  signIn: (email: string, password: string) => Promise<{ data?: { user: User | null; session: Session | null }; error: any }>;
  signInWithGoogle: () => Promise<{ error: any }>;
  signInWithApple: () => Promise<{ error: any }>;
  signOut: () => Promise<void>;
  /** @deprecated Use resetPasswordForEmail() for OTP-based password reset instead. Magic links are no longer used. */
  resetPassword: (email: string) => Promise<{ error: any }>;
  resetPasswordForEmail: (email: string) => Promise<{ error: any }>;
  signInWithOtp: (email: string) => Promise<{ error: any }>;
  verifyOtp: (email: string, token: string, type: 'email' | 'recovery') => Promise<{ error: any }>;
  isEmailVerified: (user: User | null) => boolean;
  refreshUserProfile: () => Promise<void>;
  authBlockMessage: string | null;
  clearAuthBlockMessage: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider = ({ children }: AuthProviderProps) => {
  const authRevision = useRef(0);
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authBlockMessage, setAuthBlockMessage] = useState<string | null>(null);
  const PROFILE_CACHE_TTL_MS = 90 * 1000; // 90s tiny cache

  const getProfileCacheKey = (userId: string) => `myplug_profile_cache_${userId}`;

  const readCachedProfile = (userId: string): UserProfile | null => {
    try {
      const raw = sessionStorage.getItem(getProfileCacheKey(userId));
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { ts: number; profile: UserProfile };
      if (!parsed?.profile || !parsed?.ts) return null;
      if (Date.now() - parsed.ts > PROFILE_CACHE_TTL_MS) return null;
      return parsed.profile;
    } catch {
      return null;
    }
  };

  const writeCachedProfile = (userId: string, profile: UserProfile | null) => {
    try {
      if (!profile) {
        sessionStorage.removeItem(getProfileCacheKey(userId));
        return;
      }
      sessionStorage.setItem(
        getProfileCacheKey(userId),
        JSON.stringify({ ts: Date.now(), profile })
      );
    } catch {
      // ignore cache errors
    }
  };

  const clearAuthBlockMessage = () => {
    setAuthBlockMessage(null);
    try {
      sessionStorage.removeItem('myplug_auth_block_message');
    } catch {
      // ignore storage errors
    }
  };

  const getVendorBlockedMessage = async (userId: string): Promise<string | null> => {
    try {
      const { data: statusFromRpc } = await (supabase as any).rpc('get_vendor_account_status', { v_user_id: userId });
      if (statusFromRpc === 'deactivated') {
        return 'Oops! This account has been deactivated. Please contact support.';
      }
      if (statusFromRpc === 'deleted') {
        return 'No account found.';
      }
    } catch {
      // fall back to direct profile query
    }

    try {
      const { data: profile } = await (supabase as any)
        .from('profiles')
        .select('user_type, vendor_account_status')
        .eq('id', userId)
        .maybeSingle();

      if (profile?.user_type === 'vendor') {
        if (profile?.vendor_account_status === 'deactivated') {
          return 'Oops! This account has been deactivated. Please contact support.';
        }
        if (profile?.vendor_account_status === 'deleted') {
          return 'No account found.';
        }
      }
    } catch {
      // ignore fallback errors
    }

    return null;
  };

  const fetchUserProfile = async (userId: string) => {
    try {
      console.log('AuthProvider: Starting to fetch user profile for:', userId);

      // Serve a tiny cached profile immediately, then revalidate in background.
      const cachedProfile = readCachedProfile(userId);
      if (cachedProfile) {
        console.log('AuthProvider: Using cached profile while revalidating');
        setUserProfile(cachedProfile);
      }
      
      // Add a timeout to prevent hanging
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('Profile fetch timeout')), 8000);
      });
      
      const profilePromise = UserProfileService.getUserProfile(userId);
      const profile = await Promise.race([profilePromise, timeoutPromise]) as UserProfile | null;
      
      console.log('AuthProvider: Profile fetch completed:', { hasProfile: !!profile, profileId: profile?.id });
      setUserProfile(profile);
      writeCachedProfile(userId, profile);
      if (profile) {
        if (profile.user_type === 'vendor') {
          localStorage.setItem('myplug_is_vendor', 'true');
        } else {
          localStorage.removeItem('myplug_is_vendor');
        }
        if (profile.first_name) {
          localStorage.setItem('user_name', profile.first_name);
        }
      }
    } catch (error) {
      console.error('Error fetching user profile:', error);
      // Don't set userProfile to null on timeout, keep existing profile
      if (error instanceof Error && error.message.includes('timeout')) {
        console.warn('Profile fetch timed out, keeping existing profile');
      } else {
        setUserProfile(null);
      }
    }
  };

  const refreshUserProfile = async () => {
    if (user?.id) {
      await fetchUserProfile(user.id);
    }
  };

  useEffect(() => {
    console.log('AuthProvider: Setting up auth state listener');
    try {
      const savedBlockMessage = sessionStorage.getItem('myplug_auth_block_message');
      if (savedBlockMessage) {
        setAuthBlockMessage(savedBlockMessage);
      }
    } catch {
      // ignore storage errors
    }
    
    // Set up auth state listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        authRevision.current += 1;
        if (event === 'SIGNED_OUT') chatLaunchSession.clear();
        console.log('AuthProvider: Auth state changed', { event, session: !!session, userId: session?.user?.id });
        setUserProfile(current => current?.id === session?.user?.id ? current : null);
        if (session?.user && (event === 'SIGNED_IN' || event === 'INITIAL_SESSION')) setLoading(true);
        setSession(session);
        setUser(session?.user ?? null);
        
        // Persist session when user logs in
        if (session?.user?.id) {
          sessionManager.saveSessionId(session.user.id);
        } else {
          sessionManager.clearSession();
        }
        
        window.setTimeout(() => {
          void (async () => {
          if (session?.user?.id) {
            const blockedMessage = await getVendorBlockedMessage(session.user.id);
            if (blockedMessage) {
              setAuthBlockMessage(blockedMessage);
              try {
                sessionStorage.setItem('myplug_auth_block_message', blockedMessage);
              } catch {
                // ignore storage errors
              }
              await pushNotificationService.removeToken();
              await supabase.auth.signOut();
              setSession(null);
              setUser(null);
              setUserProfile(null);
              sessionManager.clearSession();
              setLoading(false);
              return;
            }

            console.log('AuthProvider: Fetching user profile for', session.user.id);

            if (
              event === 'SIGNED_IN' &&
              (session.user.app_metadata?.provider === 'google' || session.user.app_metadata?.provider === 'apple')
            ) {
              try {
                const { data: existingProfile, error: profileError } = await supabase
                  .from('profiles')
                  .select('*')
                  .eq('id', session.user.id)
                  .maybeSingle();

                if (!profileError && !existingProfile) {
                  const { error: insertError } = await supabase
                    .from('profiles')
                    .insert({
                      id: session.user.id,
                      email: session.user.email,
                      first_name: session.user.user_metadata?.full_name?.split(' ')[0] || '',
                      last_name: session.user.user_metadata?.full_name?.split(' ').slice(1).join(' ') || '',
                      user_type: 'customer',
                      avatar_url: session.user.user_metadata?.avatar_url || null,
                      account_setup_completed: false
                    });

                  if (insertError) {
                    console.error('Error creating profile for OAuth user:', insertError);
                  } else {
                    console.log('Profile created for OAuth user');
                  }
                }
              } catch (error) {
                console.error('Error handling OAuth user profile:', error);
              }
            }

            if (event === 'SIGNED_IN') {
              void captureIpLocation(session.user.id, 'signin');
              void pushNotificationService.initialize(session.user.id);
            }

            await fetchUserProfile(session.user.id);
          } else {
            console.log('AuthProvider: No session, clearing user profile');
            setUserProfile(null);
          }

          setLoading(false);
          })();
        }, 0);
      }
    );

    // Get initial session
    console.log('AuthProvider: Getting initial session');
    const initialRevision = authRevision.current;
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (authRevision.current !== initialRevision) return;
      console.log('AuthProvider: Initial session result', { hasSession: !!session, userId: session?.user?.id });
      setSession(session);
      setUser(session?.user ?? null);
      
      if (session?.user?.id) {
        const blockedMessage = await getVendorBlockedMessage(session.user.id);
        if (blockedMessage) {
          setAuthBlockMessage(blockedMessage);
          try {
            sessionStorage.setItem('myplug_auth_block_message', blockedMessage);
          } catch {
            // ignore storage errors
          }
          await pushNotificationService.removeToken();
          await supabase.auth.signOut();
          setSession(null);
          setUser(null);
          setUserProfile(null);
          sessionManager.clearSession();
          setLoading(false);
          return;
        }

        console.log('AuthProvider: Fetching initial user profile for', session.user.id);
        const cachedProfile = readCachedProfile(session.user.id);
        if (cachedProfile) {
          setUserProfile(cachedProfile);
        }
        await fetchUserProfile(session.user.id);
        void pushNotificationService.initialize(session.user.id);
      }
      
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signUp = async (email: string, password: string, userData: any) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: 'https://www.myplug.co.ke/',
        data: userData
      }
    });
    return { error };
  };

  const signIn = async (email: string, password: string) => {
    clearAuthBlockMessage();
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
      });
      if (error) {
        setLoading(false);
        return { error };
      }

      const signedInUserId = data?.user?.id;
      if (signedInUserId) {
        setSession(data.session);
        setUser(data.user);
        sessionManager.saveSessionId(signedInUserId);

        const blockedMessage = await getVendorBlockedMessage(signedInUserId);
        if (blockedMessage) {
          setAuthBlockMessage(blockedMessage);
          try {
            sessionStorage.setItem('myplug_auth_block_message', blockedMessage);
          } catch {
            // ignore storage errors
          }
          await pushNotificationService.removeToken();
          await supabase.auth.signOut();
          setSession(null);
          setUser(null);
          setUserProfile(null);
          sessionManager.clearSession();
          setLoading(false);
          return { error: { message: blockedMessage } };
        }

        await fetchUserProfile(signedInUserId);
      }

      setLoading(false);
      return { data, error: null };
    } catch (error) {
      setLoading(false);
      return { error };
    }
  };

  const signInWithGoogle = async () => {
    clearAuthBlockMessage();
    const isNative = Capacitor.getPlatform() !== 'web';

    if (isNative) {
      try {
        const { data, error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo: NATIVE_AUTH_CALLBACK_URL,
            skipBrowserRedirect: true,
            queryParams: {
              prompt: 'select_account'
            }
          }
        });
        if (error) return { error };
        if (!data?.url) return { error: { message: 'The sign-in provider did not return a login URL. Please try again.' } };
        if (data?.url) {
          await Browser.open({ url: data.url, presentationStyle: 'popover' });
        }
        return { error: null };
      } catch (err) {
        console.error('Google OAuth native error:', err);
        return { error: { message: 'Failed to open Google sign-in. Please try again.' } };
      }
    }

    // Web: standard OAuth redirect
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/?auth_callback=1`,
        skipBrowserRedirect: false,
        queryParams: {
          prompt: 'select_account'
        }
      }
    });
    return { error };
  };

  const signInWithApple = async () => {
    clearAuthBlockMessage();
    const isNative = Capacitor.getPlatform() !== 'web';

    if (isNative) {
      try {
        const { data, error } = await supabase.auth.signInWithOAuth({
          provider: 'apple',
          options: {
            redirectTo: NATIVE_AUTH_CALLBACK_URL,
            skipBrowserRedirect: true
          }
        });
        if (error) return { error };
        if (!data?.url) return { error: { message: 'The sign-in provider did not return a login URL. Please try again.' } };
        if (data?.url) {
          await Browser.open({ url: data.url, presentationStyle: 'popover' });
        }
        return { error: null };
      } catch (err) {
        console.error('Apple OAuth native error:', err);
        return { error: { message: 'Failed to open Apple sign-in. Please try again.' } };
      }
    }

    // Web: standard OAuth redirect
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'apple',
      options: {
        redirectTo: `${window.location.origin}/?auth_callback=1`,
        skipBrowserRedirect: false
      }
    });
    return { error };
  };

  const signOut = async () => {
    if (user?.id) {
      writeCachedProfile(user.id, null);
      clearCachedRoleRoute(user.id);
    }
    localStorage.removeItem('myplug_is_vendor');
    localStorage.removeItem('user_name');
    await pushNotificationService.removeToken();
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setUserProfile(null);
    sessionManager.clearSession();
  };

  const resetPassword = async (email: string) => {
    // ⚠️ DEPRECATED: This function sends magic links via email.
    // Use `signInWithOtp()` for OTP-based password reset instead.
    // Magic links are NO LONGER USED in the application.
    // This function is kept for backward compatibility only.
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/?type=recovery`
    });
    return { error };
  };

  const resetPasswordForEmail = async (email: string) => {
    // Proper OTP-based password reset - sends a 6-digit code to the user's email
    // The email template must be configured to show {{ .Token }} (OTP code) instead of magic link
    try {
      const response = await supabase.auth.resetPasswordForEmail(email);
      
      // Map rate limit (429) to a friendlier message for the UI
      if (response.error && (response.error as any).status === 429) {
        return {
          error: {
            ...response.error,
            message: 'Too many password reset requests. Please wait a minute before trying again.'
          }
        };
      }

      return { error: response.error };
    } catch (err: any) {
      console.error('resetPasswordForEmail unexpected error:', err);
      return { error: err };
    }
  };

  const signInWithOtp = async (email: string) => {
    try {
      const response = await supabase.auth.signInWithOtp({
        email,
        options: {
          shouldCreateUser: true
        }
      });

      // Map rate limit (429) to a friendlier message for the UI
      if (response.error && (response.error as any).status === 429) {
        return {
          error: {
            ...response.error,
            message: 'Too many verification requests. Please wait a minute before trying again.'
          }
        };
      }

      return { error: response.error };
    } catch (err: any) {
      // Defensive fallback
      console.error('signInWithOtp unexpected error:', err);
      return { error: err };
    }
  };

  const verifyOtp = async (email: string, token: string, type: 'email' | 'recovery') => {
    const { error } = await supabase.auth.verifyOtp({
      email,
      token,
      type
    });
    return { error };
  };

  const isEmailVerified = (authUser: User | null) => {
    if (!authUser) return false;
    return !!authUser.email_confirmed_at;
  };

  const userType: 'customer' | 'vendor' | 'admin' | null = 
    userProfile?.user_type === 'vendor' ? 'vendor' :
    userProfile?.user_type === 'admin' || (userProfile as any)?.role === 'admin' ? 'admin' :
    userProfile?.user_type === 'customer' ? 'customer' :
    user ? 'customer' : null;

  const isVendor = userProfile?.user_type === 'vendor';
  const isCustomer = userProfile?.user_type === 'customer' || (!userProfile && !!user);
  const isAdmin = (userProfile as any)?.user_type === 'admin' || (userProfile as any)?.role === 'admin';
  const isProfileLoaded = !loading && (!user || userProfile?.id === user.id);

  const value = {
    user,
    session,
    loading,
    userProfile,
    userType,
    isVendor,
    isCustomer,
    isAdmin,
    isProfileLoaded,
    signUp,
    signIn,
    signInWithGoogle,
    signInWithApple,
    signOut,
    resetPassword,
    resetPasswordForEmail,
    signInWithOtp,
    verifyOtp,
    isEmailVerified,
    refreshUserProfile,
    authBlockMessage,
    clearAuthBlockMessage
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
