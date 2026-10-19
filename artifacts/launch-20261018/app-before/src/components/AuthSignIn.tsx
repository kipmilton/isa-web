import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Apple, Mail, Lock, Eye, EyeOff, X } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Capacitor } from "@capacitor/core";

interface AuthSignInProps {
  onClose: () => void;
  onAuthSuccess: (user: any) => void;
  onForgotPassword: () => void;
}

const AuthSignIn = ({ onClose, onAuthSuccess, onForgotPassword }: AuthSignInProps) => {
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState({
    email: "",
    password: ""
  });
  const { signIn, signInWithGoogle, signInWithApple } = useAuth();
  const { toast } = useToast();
  const [showPassword, setShowPassword] = useState(false);
  const isIOS = Capacitor.getPlatform() === 'ios';

  useEffect(() => {
    const handleOAuthError = (event: Event) => {
      const message = (event as CustomEvent<string>).detail;
      toast({ title: 'Google Sign In Failed', description: message || 'Please try again.', variant: 'destructive' });
    };
    window.addEventListener('myplug:oauth-error', handleOAuthError);
    return () => window.removeEventListener('myplug:oauth-error', handleOAuthError);
  }, [toast]);

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    
    try {
      const { data, error } = await signIn(formData.email, formData.password);
      
      if (error) {
        toast({
          title: "Sign In Failed",
          description: error.message,
          variant: "destructive"
        });
      } else {
        toast({
          title: "Welcome back!",
          description: "You've been successfully signed in."
        });
        if (data?.user && onAuthSuccess) {
          onAuthSuccess(data.user);
        }
        onClose();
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
      }
    } catch {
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
    } catch {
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
          <CardHeader className="text-center relative pt-6 pb-4">
            <Button
              variant="ghost"
              size="icon"
              className="absolute right-3 top-3 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded-full h-8 w-8"
              onClick={onClose}
            >
              <X className="w-4 h-4" />
            </Button>
            <CardTitle className="text-2xl font-bold text-gray-900 dark:text-[#F7F1E8]">Welcome Back</CardTitle>
            <p className="text-xs text-gray-500 dark:text-[#A89C8D] mt-1">Sign in to your account</p>
          </CardHeader>
          <CardContent className="px-6 sm:px-8 pb-8">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="relative">
                <Mail className="absolute left-3.5 top-3.5 w-4 h-4 text-gray-400 dark:text-gray-500" />
                <Input
                  type="email"
                  placeholder="Email"
                  className="pl-10 h-11 rounded-xl bg-white dark:bg-[#151109] border-gray-300 dark:border-[#3A2F20] text-gray-900 dark:text-[#F7F1E8] placeholder:text-gray-400 dark:placeholder:text-gray-600 focus-visible:ring-[#FF6A00]"
                  value={formData.email}
                  onChange={(e) => handleInputChange("email", e.target.value)}
                  required
                />
              </div>
              
              <div className="relative">
                <Lock className="absolute left-3.5 top-3.5 w-4 h-4 text-gray-400 dark:text-gray-500" />
                <Input
                  type={showPassword ? "text" : "password"}
                  placeholder="Password"
                  className="pl-10 pr-10 h-11 rounded-xl bg-white dark:bg-[#151109] border-gray-300 dark:border-[#3A2F20] text-gray-900 dark:text-[#F7F1E8] placeholder:text-gray-400 dark:placeholder:text-gray-600 focus-visible:ring-[#FF6A00]"
                  value={formData.password}
                  onChange={(e) => handleInputChange("password", e.target.value)}
                  required
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3.5 top-3.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-0.5 rounded focus:outline-none"
                  onMouseDown={(e) => e.preventDefault()}
                  onTouchStart={(e) => e.preventDefault()}
                  onClick={() => setShowPassword(v => !v)}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              
              <Button type="submit" className="w-full bg-[#FF6A00] hover:bg-[#e05e00] text-white font-bold h-11 rounded-xl shadow-md transition" disabled={isLoading}>
                {isLoading ? "Signing in..." : "Sign in"}
              </Button>
              
              <div className="text-center">
                <button
                  type="button"
                  className="text-xs font-semibold text-[#FF6A00] dark:text-[#FF8433] hover:underline"
                  onClick={onForgotPassword}
                >
                  Forgot your password?
                </button>
              </div>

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
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default AuthSignIn;
