import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle, Loader2, AlertTriangle, Clock } from 'lucide-react';
import { toast } from 'sonner';

type VerifyResetStatus = 'idle' | 'loading' | 'success' | 'error' | 'too-many-attempts';

const VerifyReset = () => {
  const [status, setStatus] = useState<VerifyResetStatus>('idle');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [canResend, setCanResend] = useState(false);
  const [resendCountdown, setResendCountdown] = useState(0);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();

  // Initialize email from param, state, or localStorage
  useEffect(() => {
    const initEmail = searchParams.get('email') || 
                      (location.state as any)?.email || 
                      localStorage.getItem('reset_email') || '';
    setEmail(initEmail);
  }, [searchParams, location.state]);

  // Resend countdown timer
  useEffect(() => {
    if (resendCountdown > 0) {
      const timer = setTimeout(() => setResendCountdown(resendCountdown - 1), 1000);
      return () => clearTimeout(timer);
    } else if (resendCountdown === 0 && failedAttempts > 0) {
      setCanResend(true);
    }
  }, [resendCountdown, failedAttempts]);

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!email) {
      toast.error('Email is required');
      return;
    }

    if (!code || code.length !== 6) {
      toast.error('Please enter a 6-digit code');
      return;
    }

    if (status === 'too-many-attempts') {
      toast.error('Too many failed attempts. Please try again later.');
      return;
    }

    setStatus('loading');

    try {
      // Verify the OTP token for password recovery
      const { error } = await supabase.auth.verifyOtp({
        email,
        token: code,
        type: 'recovery'
      });

      if (error) {
        const newAttempts = failedAttempts + 1;
        setFailedAttempts(newAttempts);

        if (newAttempts >= 3) {
          setStatus('too-many-attempts');
          setMessage('Too many failed attempts. Please request a new code.');
          toast.error('Too many failed attempts. Please request a new code.');
        } else {
          setStatus('error');
          setMessage(`Invalid code. ${3 - newAttempts} attempt${3 - newAttempts !== 1 ? 's' : ''} remaining.`);
          toast.error(`Invalid code. ${3 - newAttempts} attempt${3 - newAttempts !== 1 ? 's' : ''} remaining.`);
        }
        setCode('');
      } else {
        // Code is valid, user is now authenticated with recovery session
        setStatus('success');
        setMessage('Code verified successfully!');
        toast.success('Verification successful! Redirecting to password reset...');

        // Store email for next step if needed
        localStorage.setItem('reset_verified_email', email);

        // Redirect to password reset page after a brief delay
        setTimeout(() => {
          navigate('/set-new-password', { state: { email } });
        }, 1500);
      }
    } catch (err) {
      console.error('Verification error:', err);
      setStatus('error');
      setMessage('An unexpected error occurred.');
      toast.error('An unexpected error occurred.');
    }
  };

  const handleResendCode = async () => {
    if (!email) {
      toast.error('Email is required');
      return;
    }

    setStatus('loading');
    setCanResend(false);
    setResendCountdown(60);

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/verify-reset`
      });

      if (error) {
        toast.error(error.message);
        setStatus('idle');
        setCanResend(true);
        setResendCountdown(0);
      } else {
        setStatus('idle');
        setMessage('');
        setFailedAttempts(0);
        setCode('');
        toast.success('New verification code sent! Check your email.');
      }
    } catch (err) {
      console.error('Resend error:', err);
      toast.error('Failed to resend code');
      setStatus('idle');
      setCanResend(true);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 to-white flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <img src="/myplug-logo.png" alt="MyPlug" className="h-16 w-auto" />
          </div>
          <CardTitle className="text-2xl font-bold">Verify Password Reset</CardTitle>
          <CardDescription>MyPlug - Shop Through Chat</CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          {(status === 'idle' || status === 'error' || status === 'too-many-attempts' || status === 'loading') && (
            <form onSubmit={handleVerifyCode} className="space-y-4">
              <p className="text-gray-700 text-sm">
                We've sent a verification code to <strong>{email}</strong>. Enter it below to reset your password.
              </p>

              <div>
                <Label htmlFor="email">Email Address</Label>
                <Input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={status === 'loading'}
                  className="mt-1"
                  placeholder="your@email.com"
                />
              </div>

              <div>
                <Label htmlFor="code">6-Digit Code</Label>
                <Input
                  id="code"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                  disabled={status === 'loading' || status === 'too-many-attempts'}
                  className="mt-1 tracking-widest text-center text-lg font-mono"
                  placeholder="000000"
                />
              </div>

              {message && (
                <div className={`p-3 rounded-lg flex items-start gap-2 ${
                  status === 'error' 
                    ? 'bg-red-50 border border-red-200' 
                    : status === 'too-many-attempts'
                    ? 'bg-red-50 border border-red-200'
                    : 'bg-blue-50 border border-blue-200'
                }`}>
                  <AlertTriangle className={`w-5 h-5 flex-shrink-0 mt-0.5 ${
                    status === 'too-many-attempts' || status === 'error'
                      ? 'text-red-600'
                      : 'text-orange-600'
                  }`} />
                  <p className={`text-sm ${
                    status === 'error' || status === 'too-many-attempts'
                      ? 'text-red-700' 
                      : 'text-blue-700'
                  }`}>
                    {message}
                  </p>
                </div>
              )}

              {status === 'loading' && (
                <div className="flex items-center justify-center py-4">
                  <Loader2 className="w-6 h-6 text-orange-500 animate-spin" />
                </div>
              )}

              <Button
                type="submit"
                disabled={status === 'loading' || status === 'too-many-attempts'}
                className="w-full bg-orange-500 hover:bg-orange-600"
              >
                {status === 'loading' ? 'Verifying...' : 'Verify Code'}
              </Button>

              {(status === 'error' || status === 'too-many-attempts') && (
                <Button
                  type="button"
                  onClick={handleResendCode}
                  disabled={!canResend}
                  variant="outline"
                  className="w-full"
                >
                  {resendCountdown > 0 ? (
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4" />
                      <span>Resend in {resendCountdown}s</span>
                    </div>
                  ) : (
                    'Resend Code'
                  )}
                </Button>
              )}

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

          {status === 'success' && (
            <div className="flex flex-col items-center space-y-4">
              <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center">
                <CheckCircle className="h-12 w-12 text-green-600" />
              </div>
              <div className="text-center">
                <h3 className="text-xl font-semibold text-green-600 mb-2">Code Verified!</h3>
                <p className="text-gray-600">{message}</p>
              </div>
              <p className="text-sm text-gray-500 text-center">
                Redirecting to password reset...
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default VerifyReset;
