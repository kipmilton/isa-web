import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle, XCircle, Loader2, Smartphone, Globe } from 'lucide-react';

type VerificationStatus = 'loading' | 'success' | 'error';

const EmailVerification = () => {
  const [status, setStatus] = useState<VerificationStatus>('loading');
  const [message, setMessage] = useState('');
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  useEffect(() => {
    const handleVerification = async () => {
      try {
        // Get tokens from URL
        const token_hash = searchParams.get('token_hash');
        const type = searchParams.get('type');

        if (token_hash && type) {
          // Verify the email using the token
          const { data, error } = await supabase.auth.verifyOtp({
            token_hash,
            type: type as 'signup' | 'recovery' | 'invite' | 'email'
          });

          if (error) {
            console.error('Verification error:', error);
            setStatus('error');
            setMessage(error.message || 'Failed to verify email. The link may have expired.');
          } else {
            setStatus('success');
            setMessage('Your email has been verified successfully!');
          }
        } else {
          // Check if user is already verified (coming from magic link)
          const { data: { session } } = await supabase.auth.getSession();
          
          if (session?.user?.email_confirmed_at) {
            setStatus('success');
            setMessage('Your email is verified!');
          } else {
            setStatus('error');
            setMessage('Invalid verification link. Please request a new one.');
          }
        }
      } catch (error) {
        console.error('Verification exception:', error);
        setStatus('error');
        setMessage('An unexpected error occurred. Please try again.');
      }
    };

    handleVerification();
  }, [searchParams]);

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
          <CardTitle className="text-2xl font-bold">Email Verification</CardTitle>
          <CardDescription>
            {status === 'loading' ? 'Verifying your email...' : 'MyPlug - Shop Through Chat'}
          </CardDescription>
        </CardHeader>
        
        <CardContent className="text-center space-y-6">
          {status === 'loading' && (
            <div className="flex flex-col items-center space-y-4">
              <Loader2 className="h-16 w-16 text-orange-500 animate-spin" />
              <p className="text-gray-600">Please wait while we verify your email...</p>
            </div>
          )}

          {status === 'success' && (
            <div className="flex flex-col items-center space-y-4">
              <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center">
                <CheckCircle className="h-12 w-12 text-green-600" />
              </div>
              <div>
                <h3 className="text-xl font-semibold text-green-600 mb-2">Verification Successful!</h3>
                <p className="text-gray-600">{message}</p>
              </div>
              
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 w-full mt-6">
                <h4 className="font-semibold text-blue-800 mb-3">What's next?</h4>
                <p className="text-sm text-blue-700 mb-4">
                  You can now continue shopping on MyPlug. Choose how you'd like to proceed:
                </p>
                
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
                    <p className="text-sm text-gray-600">
                      You can safely close this page and return to the MyPlug mobile app to continue shopping.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {status === 'error' && (
            <div className="flex flex-col items-center space-y-4">
              <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center">
                <XCircle className="h-12 w-12 text-red-600" />
              </div>
              <div>
                <h3 className="text-xl font-semibold text-red-600 mb-2">Verification Failed</h3>
                <p className="text-gray-600">{message}</p>
              </div>
              
              <div className="space-y-3 w-full mt-4">
                <Button 
                  onClick={() => navigate('/')}
                  variant="outline"
                  className="w-full"
                >
                  Return to Homepage
                </Button>
                <Button 
                  onClick={() => navigate('/')}
                  className="w-full bg-orange-500 hover:bg-orange-600 text-white"
                >
                  Try Again
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default EmailVerification;
