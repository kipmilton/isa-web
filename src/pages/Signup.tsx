// @ts-nocheck
import { useNavigate } from 'react-router-dom';
import AuthDialog from '@/components/auth/AuthDialog';
import { Sparkles } from 'lucide-react';

const Signup = () => {
  const navigate = useNavigate();
  return (
    <div className="min-h-screen bg-gradient-to-b from-orange-50 via-background to-background flex flex-col">
      <header className="px-6 py-4 flex items-center gap-2">
        <img src="/MyPlug.png" alt="MyPlug" className="h-7 w-7" />
        <span className="font-semibold text-lg">MyPlug</span>
      </header>
      <main className="flex-1 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-xl">
          <div className="text-center mb-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-100 text-orange-700 text-xs font-semibold mb-3">
              <Sparkles className="w-3.5 h-3.5" /> Early Access
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">Join MyPlug</h1>
            <p className="mt-2 text-sm text-muted-foreground max-w-md mx-auto">
              Create your account to claim your spot on the waitlist. We're rolling out access in waves.
            </p>
          </div>
          {/* Reuse the existing AuthDialog form embedded as a full-page surface */}
          <AuthDialog
            open={true}
            onOpenChange={(open) => { if (!open) navigate('/'); }}
          />
        </div>
      </main>
    </div>
  );
};

export default Signup;
