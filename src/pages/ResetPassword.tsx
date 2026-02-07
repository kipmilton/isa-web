import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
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

  useEffect(() => {
    const exchangeSession = async () => {
      try {
        setStatus('checking');
        const searchParams = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
        const code = searchParams.get('code');

        if (!code) {
          setStatus('expired');
          setErrorMessage('This reset link has expired or already been used.');
          return;
        }

        const { error } = await supabase.auth.exchangeCodeForSession(window.location.href);
        if (error) {
          setStatus('expired');
          setErrorMessage('This reset link has expired or already been used.');
          return;
        }

        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
          setStatus('expired');
          setErrorMessage('This reset link has expired or already been used.');
          return;
        }

        setStatus('ready');
      } catch (error) {
        console.warn('ResetPassword exchange failed:', error);
        setStatus('expired');
        setErrorMessage('This reset link has expired or already been used.');
      }
    };
    exchangeSession();
  }, []);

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
        setStatus('expired');
        setErrorMessage(error.message || 'This reset link has expired or already been used.');
        toast.error(error.message);
      } else {
        setStatus('success');
        toast.success('Password reset successfully!');
      }
    } catch (error) {
      console.error('Password reset exception:', error);
      setStatus('expired');
      setErrorMessage('This reset link has expired or already been used.');
      toast.error('An unexpected error occurred');
    }
  };

  const handleResendLink = async () => {
    if (!resendEmail) {
      toast.error('Please enter your email address');
      return;
    }

    setIsResending(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(resendEmail, {
        redirectTo: 'https://myplug.co.ke/auth/reset-password'
      });

      if (error) {
        toast.error(error.message);
        return;
      }

      toast.success('New reset link sent! Check your email.');
    } catch (error) {
      console.error('Resend reset link error:', error);
      toast.error('Failed to send reset link');
    } finally {
      setIsResending(false);
    }
  };

  const handleContinueToWebsite = () => {
    navigate('/shop');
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
                ? 'Checking reset link...'
                : status === 'expired'
                  ? 'Reset link issue'
                  : 'Enter your new password below'}
          </CardDescription>
        </CardHeader>
        
        <CardContent className="space-y-6">
          {status === 'checking' && (
            <div className="flex flex-col items-center space-y-4 py-8">
              <Loader2 className="h-16 w-16 text-orange-500 animate-spin" />
              <p className="text-gray-600">Checking reset link...</p>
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
                    onClick={handleContinueToWebsite}
                    className="w-full bg-orange-500 hover:bg-orange-600 text-white"
                  >
                    <Globe className="w-4 h-4 mr-2" />
                    Continue on Website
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
                <h3 className="text-xl font-semibold text-red-600 mb-2">Password Reset Failed</h3>
                <p className="text-gray-600">{errorMessage || 'This reset link has expired or already been used.'}</p>
              </div>
              
              <div className="space-y-3 w-full mt-4">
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
                  {isResending ? 'Sending...' : 'Send a new reset link'}
                </Button>
                <Button 
                  onClick={() => navigate('/')}
                  variant="outline"
                  className="w-full"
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
