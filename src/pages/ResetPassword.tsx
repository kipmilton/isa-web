import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle, XCircle, Loader2, Eye, EyeOff, Smartphone, Globe } from 'lucide-react';
import { toast } from 'sonner';

type ResetStatus = 'checking' | 'ready' | 'submitting' | 'success' | 'expired';

const ResetPassword = () => {
  const [status, setStatus] = useState<ResetStatus>('checking');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [resendEmail, setResendEmail] = useState('');
  const [isResending, setIsResending] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  useEffect(() => {
    const verifyResetToken = async () => {
      try {
        setStatus('checking');
        
        // Get all possible token formats from URL
        const code = searchParams.get('code');
        const token = searchParams.get('token');
        const tokenHash = searchParams.get('token_hash');
        const type = searchParams.get('type');
        
        console.log('Reset URL params:', { code, token, tokenHash, type });
        
        // Method 1: Handle PKCE code exchange (same device)
        if (code) {
          try {
            const { error } = await supabase.auth.exchangeCodeForSession(code);
            if (!error) {
              const { data: { session } } = await supabase.auth.getSession();
              if (session) {
                console.log('Session established via code exchange');
                setStatus('ready');
                return;
              }
            }
            console.log('Code exchange failed, trying alternative methods');
          } catch (codeError) {
            console.warn('Code exchange error:', codeError);
          }
        }
        
        // Method 2: Handle token hash verification (cross-device compatible)
        if (tokenHash || token) {
          const hashToVerify = tokenHash || token;
          try {
            const { data, error } = await supabase.auth.verifyOtp({
              token_hash: hashToVerify,
              type: 'recovery'
            });
            
            if (!error && data?.session) {
              console.log('Session established via token hash verification');
              setStatus('ready');
              return;
            }
            console.log('Token hash verification result:', { error: error?.message });
          } catch (otpError) {
            console.warn('OTP verification error:', otpError);
          }
        }
        
        // Method 3: Check for existing valid session (user might have clicked link on same device)
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        if (!sessionError && session) {
          // Check if this session is in recovery mode
          const { data: { user } } = await supabase.auth.getUser();
          if (user) {
            console.log('Using existing session for password reset');
            setStatus('ready');
            return;
          }
        }
        
        // Method 4: Try parsing hash fragment (some email clients encode differently)
        const hashParams = new URLSearchParams(window.location.hash.substring(1));
        const accessToken = hashParams.get('access_token');
        const refreshToken = hashParams.get('refresh_token');
        const hashType = hashParams.get('type');
        
        if (accessToken && hashType === 'recovery') {
          try {
            const { error } = await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken || ''
            });
            
            if (!error) {
              console.log('Session established via hash fragment');
              setStatus('ready');
              return;
            }
          } catch (hashError) {
            console.warn('Hash fragment session error:', hashError);
          }
        }
        
        // If all methods fail, show expired state
        console.log('All verification methods failed');
        setStatus('expired');
        setErrorMessage('This reset link has expired or already been used. Please request a new one.');
        
      } catch (error) {
        console.error('ResetPassword verification failed:', error);
        setStatus('expired');
        setErrorMessage('This reset link has expired or already been used. Please request a new one.');
      }
    };
    
    verifyResetToken();
  }, [searchParams]);

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (password !== confirmPassword) {
      toast.error("Passwords don't match!");
      return;
    }

    if (password.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }

    setStatus('submitting');

    try {
      const { error } = await supabase.auth.updateUser({
        password: password
      });

      if (error) {
        console.error('Password reset error:', error);
        
        // Check for specific error types
        if (error.message.includes('session') || error.message.includes('token')) {
          setStatus('expired');
          setErrorMessage('Your session has expired. Please request a new reset link.');
        } else {
          setStatus('expired');
          setErrorMessage(error.message || 'Failed to reset password. Please try again.');
        }
        toast.error(error.message);
      } else {
        setStatus('success');
        toast.success('Password reset successfully!');
        
        // Sign out to ensure clean state
        await supabase.auth.signOut();
      }
    } catch (error) {
      console.error('Password reset exception:', error);
      setStatus('expired');
      setErrorMessage('An unexpected error occurred. Please request a new reset link.');
      toast.error('An unexpected error occurred');
    }
  };

  const handleResendLink = async () => {
    if (!resendEmail) {
      toast.error('Please enter your email address');
      return;
    }

    // Basic email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(resendEmail)) {
      toast.error('Please enter a valid email address');
      return;
    }

    setIsResending(true);
    const cleanEmail = resendEmail.trim().toLowerCase();
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: `${window.location.origin}/auth/reset-password`
      });

      if (error) {
        toast.error(error.message);
        return;
      }

      toast.success('Reset code sent! Please enter the 6-digit code below.');
      localStorage.setItem('reset_email', cleanEmail);
      navigate(`/verify-reset?email=${encodeURIComponent(cleanEmail)}`, {
        state: { email: cleanEmail }
      });
    } catch (error) {
      console.error('Resend reset link error:', error);
      toast.error('Failed to send reset code');
    } finally {
      setIsResending(false);
    }
  };

  const handleContinueToWebsite = () => {
    navigate('/chat');
  };

  const handleSignIn = () => {
    navigate('/?signin=true');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 to-white flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <img src="/myplug-logo.png" alt="MyPlug" className="h-16 w-auto" />
          </div>
          <CardTitle className="text-2xl font-bold">Reset Password</CardTitle>
          <CardDescription>
            {status === 'success'
              ? 'Password updated successfully!'
              : status === 'checking'
                ? 'Verifying reset link...'
                : status === 'expired'
                  ? 'Reset link issue'
                  : 'Enter your new password below'}
          </CardDescription>
        </CardHeader>
        
        <CardContent className="space-y-6">
          {status === 'checking' && (
            <div className="flex flex-col items-center space-y-4 py-8">
              <Loader2 className="h-16 w-16 text-orange-500 animate-spin" />
              <p className="text-gray-600">Verifying your reset link...</p>
              <p className="text-sm text-gray-500 text-center">
                This works from any device or browser
              </p>
            </div>
          )}

          {status === 'ready' && (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div>
                <Label htmlFor="password">New Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    className="mt-1 pr-10"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter new password"
                    minLength={6}
                  />
                  <button
                    type="button"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400"
                    onClick={() => setShowPassword(v => !v)}
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <Label htmlFor="confirmPassword">Confirm New Password</Label>
                <div className="relative">
                  <Input
                    id="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    className="mt-1 pr-10"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm new password"
                    minLength={6}
                  />
                  <button
                    type="button"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400"
                    onClick={() => setShowConfirmPassword(v => !v)}
                    tabIndex={-1}
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <Button type="submit" className="w-full bg-orange-500 hover:bg-orange-600 text-white">
                Reset Password
              </Button>
            </form>
          )}

          {status === 'submitting' && (
            <div className="flex flex-col items-center space-y-4 py-8">
              <Loader2 className="h-16 w-16 text-orange-500 animate-spin" />
              <p className="text-gray-600">Updating your password...</p>
            </div>
          )}

          {status === 'success' && (
            <div className="flex flex-col items-center space-y-4">
              <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center">
                <CheckCircle className="h-12 w-12 text-green-600" />
              </div>
              <div className="text-center">
                <h3 className="text-xl font-semibold text-green-600 mb-2">Password Reset Successful!</h3>
                <p className="text-gray-600">Your password has been updated. You can now sign in with your new password.</p>
              </div>
              
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 w-full mt-4">
                <h4 className="font-semibold text-blue-800 mb-3 text-center">What's next?</h4>
                
                <div className="space-y-3">
                  <Button 
                    onClick={handleSignIn}
                    className="w-full bg-orange-500 hover:bg-orange-600 text-white"
                  >
                    Sign In Now
                  </Button>
                  
                  <Button 
                    onClick={handleContinueToWebsite}
                    variant="outline"
                    className="w-full"
                  >
                    <Globe className="w-4 h-4 mr-2" />
                    Continue to Shop
                  </Button>
                  
                  <div className="relative">
                    <div className="absolute inset-0 flex items-center">
                      <span className="w-full border-t" />
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                      <span className="bg-blue-50 px-2 text-gray-500">or</span>
                    </div>
                  </div>
                  
                  <div className="bg-white border border-gray-200 rounded-lg p-4">
                    <div className="flex items-center justify-center mb-2">
                      <Smartphone className="w-5 h-5 text-gray-600 mr-2" />
                      <span className="font-medium text-gray-700">Using the Mobile App?</span>
                    </div>
                    <p className="text-sm text-gray-600 text-center">
                      You can safely close this page and return to the MyPlug mobile app to sign in with your new password.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {status === 'expired' && (
            <div className="flex flex-col items-center space-y-4">
              <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center">
                <XCircle className="h-12 w-12 text-red-600" />
              </div>
              <div className="text-center">
                <h3 className="text-xl font-semibold text-red-600 mb-2">Reset Link Issue</h3>
                <p className="text-gray-600">{errorMessage}</p>
              </div>
              
              <div className="space-y-3 w-full mt-4">
                <p className="text-sm text-gray-500 text-center">
                  Enter your email to receive a new reset link:
                </p>
                <div>
                  <Label htmlFor="resendEmail">Email Address</Label>
                  <Input
                    id="resendEmail"
                    type="email"
                    value={resendEmail}
                    onChange={(e) => setResendEmail(e.target.value)}
                    placeholder="Enter your email"
                    className="mt-1"
                  />
                </div>
                <Button 
                  onClick={handleResendLink}
                  disabled={isResending}
                  className="w-full bg-orange-500 hover:bg-orange-600 text-white"
                >
                  {isResending ? 'Sending...' : 'Send Reset Code'}
                </Button>
                <Button 
                  onClick={() => navigate('/verify-reset')}
                  variant="outline"
                  className="w-full border-orange-400 text-orange-600 hover:bg-orange-50"
                >
                  Have a 6-digit code? Enter Code
                </Button>
                <Button 
                  onClick={() => navigate('/')}
                  variant="ghost"
                  className="w-full text-slate-500"
                >
                  Return to Homepage
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default ResetPassword;
