import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Apple } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Capacitor } from "@capacitor/core";

interface AuthWelcomeProps {
  onClose: () => void;
  onAuthSuccess: (user: any) => void;
  onNavigateToSignIn: () => void;
  onNavigateToSignUp: () => void;
  onNavigateToVendorSignUp: () => void;
  onGoogleAuthSuccess: (email: string) => void;
}

const AuthWelcome = ({ onClose: _onClose, onAuthSuccess: _onAuthSuccess, onNavigateToSignIn, onNavigateToSignUp, onNavigateToVendorSignUp, onGoogleAuthSuccess }: AuthWelcomeProps) => {
  const [isLoading, setIsLoading] = useState(false);
  const { signInWithGoogle, signInWithApple, user } = useAuth();
  const { toast } = useToast();
  const isIOS = Capacitor.getPlatform() === 'ios';

  useEffect(() => {
    const handleOAuthError = (event: Event) => {
      const message = (event as CustomEvent<string>).detail;
      toast({ title: 'Google Sign In Failed', description: message || 'Please try again.', variant: 'destructive' });
    };
    window.addEventListener('myplug:oauth-error', handleOAuthError);
    return () => window.removeEventListener('myplug:oauth-error', handleOAuthError);
  }, [toast]);

  const handleGoogleAuth = async () => {
    setIsLoading(true);
    try {
      const { error } = await signInWithGoogle();
      if (error) {
        toast({
          title: "Google Sign In Failed",
          description: error.message,
          variant: "destructive"
        });
      } else {
        setTimeout(() => {
          if (user && user.email) {
            onGoogleAuthSuccess(user.email);
          } else {
            window.location.reload();
          }
        }, 1000);
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "An unexpected error occurred.",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleAppleAuth = async () => {
    setIsLoading(true);
    try {
      const { error } = await signInWithApple();
      if (error) {
        toast({
          title: "Apple Sign In Failed",
          description: error.message,
          variant: "destructive"
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "An unexpected error occurred.",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center pt-[calc(1rem+var(--sat))] pr-[calc(1rem+var(--sar))] pb-[calc(1rem+var(--sab))] pl-[calc(1rem+var(--sal))] z-50">
      <div className="w-full max-w-md px-4">
        <Card className="w-full bg-white dark:bg-[#1F1911] backdrop-blur-md border-gray-200/80 dark:border-[#3A2F20] shadow-2xl rounded-3xl overflow-hidden">
          <CardHeader className="text-center pt-8 pb-4">
            <div className="mx-auto w-16 h-16 bg-[#FF6A00]/10 dark:bg-[#FF6A00]/20 rounded-2xl flex items-center justify-center mb-4">
              <span className="text-3xl font-extrabold text-[#FF6A00]">P</span>
            </div>
            <CardTitle className="text-2xl font-bold text-gray-900 dark:text-[#F7F1E8]">Welcome to Plug</CardTitle>
            <p className="text-xs text-gray-500 dark:text-[#A89C8D] mt-1">Discover, shop, and sell with ease</p>
          </CardHeader>
          <CardContent className="px-6 sm:px-8 pb-8 space-y-3">
            <Button
              className="w-full bg-[#FF6A00] hover:bg-[#e05e00] text-white font-bold h-11 rounded-xl shadow-md transition"
              onClick={onNavigateToSignIn}
            >
              Sign In
            </Button>
            <Button
              variant="outline"
              className="w-full bg-white dark:bg-[#151109] border-gray-300 dark:border-[#3A2F20] text-gray-900 dark:text-[#F7F1E8] hover:bg-gray-50 dark:hover:bg-[#251E14] h-11 rounded-xl font-semibold"
              onClick={onNavigateToSignUp}
            >
              Create Customer Account
            </Button>
            <Button
              variant="outline"
              className="w-full bg-white dark:bg-[#151109] border-gray-300 dark:border-[#3A2F20] text-[#FF6A00] dark:text-[#FF8433] hover:bg-orange-50 dark:hover:bg-orange-950/30 h-11 rounded-xl font-semibold"
              onClick={onNavigateToVendorSignUp}
            >
              Become a Vendor
            </Button>

            <div className="relative my-4">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-200 dark:border-[#3A2F20]" />
              </div>
              <div className="relative flex justify-center text-xs uppercase font-medium">
                <span className="bg-white dark:bg-[#1F1911] px-2.5 text-gray-400 dark:text-gray-500">OR</span>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              className="w-full bg-white dark:bg-[#151109] border-gray-300 dark:border-[#3A2F20] text-gray-900 dark:text-[#F7F1E8] hover:bg-gray-50 dark:hover:bg-[#251E14] h-11 rounded-xl font-semibold"
              onClick={handleGoogleAuth}
              disabled={isLoading}
            >
              <svg className="w-4 h-4 mr-2.5 shrink-0" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
              Continue with Google
            </Button>

            {isIOS && (
              <Button
                type="button"
                variant="outline"
                className="w-full bg-white dark:bg-[#151109] border-gray-300 dark:border-[#3A2F20] text-gray-900 dark:text-[#F7F1E8] hover:bg-gray-50 dark:hover:bg-[#251E14] h-11 rounded-xl font-semibold"
                onClick={handleAppleAuth}
                disabled={isLoading}
              >
                <Apple className="w-4 h-4 mr-2.5 shrink-0" />
                Continue with Apple
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default AuthWelcome;
