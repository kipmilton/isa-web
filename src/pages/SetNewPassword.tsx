import { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle, Loader2, Eye, EyeOff, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { PasswordStrengthChecklist } from '@/components/auth/PasswordStrengthChecklist';

type SetPasswordStatus = 'ready' | 'submitting' | 'success' | 'error';

const SetNewPassword = () => {
  const [status, setStatus] = useState<SetPasswordStatus>('ready');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const navigate = useNavigate();
  const location = useLocation();

  // Check if user has valid session
  useEffect(() => {
    const checkSession = async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession();

        if (error || !session) {
          // No valid session, not coming from reset flow
          toast.error('Invalid password reset session. Please request a new reset link.');
          navigate('/');
          return;
        }

        // Verify this is a recovery session
        if (session.user) {
          console.log('Valid recovery session for user:', session.user.email);
        }
      } catch (err) {
        console.error('Session check error:', err);
        toast.error('An error occurred while checking your session.');
        navigate('/');
      }
    };

    checkSession();
  }, [navigate]);

  const validatePassword = (): boolean => {
    setErrorMessage('');

    if (!password) {
      setErrorMessage('Password is required');
      return false;
    }

    if (password.length < 8) {
      setErrorMessage('Password must be at least 8 characters long');
      return false;
    }

    if (!/[A-Z]/.test(password)) {
      setErrorMessage('Password must contain at least one uppercase letter');
      return false;
    }

    if (!/[a-z]/.test(password)) {
      setErrorMessage('Password must contain at least one lowercase letter');
      return false;
    }

    if (!/[0-9]/.test(password)) {
      setErrorMessage('Password must contain at least one number');
      return false;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match');
      return false;
    }

    return true;
  };

  const handleSetPassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validatePassword()) {
      return;
    }

    setStatus('submitting');

    try {
      const { error } = await supabase.auth.updateUser({
        password
      });

      if (error) {
        setErrorMessage(error.message);
        setStatus('error');
        toast.error(error.message);
      } else {
        setStatus('success');
        toast.success('Password updated successfully!');

        // Clear reset session data
        localStorage.removeItem('reset_email');
        localStorage.removeItem('reset_verified_email');

        // Sign out and redirect to login
        await supabase.auth.signOut();
        setTimeout(() => {
          navigate('/');
        }, 2000);
      }
    } catch (err) {
      console.error('Password update error:', err);
      setErrorMessage('An unexpected error occurred');
      setStatus('error');
      toast.error('Failed to update password');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 to-white flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <img src="/myplug-logo.png" alt="MyPlug" className="h-16 w-auto" />
          </div>
          <CardTitle className="text-2xl font-bold">Set New Password</CardTitle>
          <CardDescription>Create a strong password for your account</CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          {status === 'success' ? (
            <div className="flex flex-col items-center space-y-4">
              <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center">
                <CheckCircle className="h-12 w-12 text-green-600" />
              </div>
              <div className="text-center">
                <h3 className="text-xl font-semibold text-green-600 mb-2">Password Updated!</h3>
                <p className="text-gray-600">
                  Your password has been successfully updated. You can now log in with your new password.
                </p>
              </div>
              <p className="text-sm text-gray-500 text-center">
                Redirecting to login...
              </p>
            </div>
          ) : (
            <form onSubmit={handleSetPassword} className="space-y-4">
              <div>
                <Label htmlFor="password">New Password</Label>
                <div className="relative mt-1">
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={status === 'submitting'}
                    placeholder="Enter new password"
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    tabIndex={-1}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {password && <PasswordStrengthChecklist password={password} />}
              </div>

              <div>
                <Label htmlFor="confirmPassword">Confirm Password</Label>
                <div className="relative mt-1">
                  <Input
                    id="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    disabled={status === 'submitting'}
                    placeholder="Confirm new password"
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    tabIndex={-1}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {confirmPassword && password === confirmPassword && (
                  <p className="mt-1 text-xs text-green-600">✓ Passwords match</p>
                )}
                {confirmPassword && password !== confirmPassword && (
                  <p className="mt-1 text-xs text-red-600">✗ Passwords do not match</p>
                )}
              </div>

              {errorMessage && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2">
                  <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-red-700">{errorMessage}</p>
                </div>
              )}

              {status === 'submitting' && (
                <div className="flex items-center justify-center py-4">
                  <Loader2 className="w-6 h-6 text-orange-500 animate-spin" />
                </div>
              )}

              <Button
                type="submit"
                disabled={status === 'submitting' || !password || !confirmPassword}
                className="w-full bg-orange-500 hover:bg-orange-600"
              >
                {status === 'submitting' ? 'Updating Password...' : 'Update Password'}
              </Button>

              <Button
                type="button"
                onClick={() => navigate('/')}
                variant="ghost"
                className="w-full text-gray-600"
              >
                Back to Home
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default SetNewPassword;
