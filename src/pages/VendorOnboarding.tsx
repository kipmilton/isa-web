// @ts-nocheck
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import VendorApplicationForm from "@/components/vendor/VendorApplicationForm";
import VendorTraining from "@/components/vendor/VendorTraining";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { CheckCircle, FileText, BookOpen } from "lucide-react";

const VendorOnboarding = () => {
  const [currentStep, setCurrentStep] = useState<'application' | 'training'>('application');
  const [applicationCompleted, setApplicationCompleted] = useState(false);
  const [trainingCompleted, setTrainingCompleted] = useState(false);
  const [applicationProgress, setApplicationProgress] = useState(0);
  const [trainingProgress, setTrainingProgress] = useState(0);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const navigate = useNavigate();

  useEffect(() => {
    checkUserAndProgress();
  }, []);

  const checkUserAndProgress = async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate('/');
        return;
      }

      setUserId(user.id);
      const { data: profile, error: profileError } = await supabase.from('profiles').select('status').eq('id', user.id).single();
      if (profileError) throw profileError;
      if (['approved', 'rejected'].includes(profile.status)) {
        navigate(profile.status === 'approved' ? '/vendor-dashboard' : '/vendor-rejection', { replace: true });
        return;
      }

      // Check application progress - use a more robust query
      const { data: applicationSteps, error: applicationError } = await supabase
        .from('vendor_application_steps')
        .select('*')
        .eq('user_id', user.id)
        .eq('step_name', 'application_form');

      if (applicationError) {
        throw applicationError;
      } else if (applicationSteps && applicationSteps.length > 0) {
        const applicationStep = applicationSteps[0];
        if (applicationStep.is_completed) {
          setApplicationCompleted(true);
          setCurrentStep('training');
        }
      }

      // Check training progress - use a more robust query
      const { data: trainingSteps, error: trainingError } = await supabase
        .from('vendor_application_steps')
        .select('*')
        .eq('user_id', user.id)
        .in('step_name', ['training_completed', 'training_skipped']);

      if (trainingError) {
        throw trainingError;
      } else if (trainingSteps && trainingSteps.length > 0) {
        const trainingStep = trainingSteps.find(step => step.is_completed);
        if (trainingStep?.is_completed) {
          setTrainingCompleted(true);
          navigate('/vendor-status', { replace: true });
        }
      }

    } catch (error) {
      console.error('Error checking user progress:', error);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };

  const handleApplicationComplete = () => {
    setApplicationCompleted(true);
    setCurrentStep('training');
  };

  const handleTrainingComplete = () => {
    setTrainingCompleted(true);
    // Redirect to status page after training completion
    navigate('/vendor-status');
  };

  if (loadError) return <div role="alert" className="p-8 text-center space-y-4"><p>Could not load your onboarding progress.</p><button onClick={checkUserAndProgress} className="underline">Try again</button></div>;

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-orange-50 via-white to-white flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-sm text-gray-500">Preparing your onboarding…</p>
        </div>
      </div>
    );
  }

  const overallProgress = applicationCompleted && trainingCompleted ? 100 :
    applicationCompleted ? 50 + Math.round(trainingProgress / 2) :
    Math.round(applicationProgress / 2);

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50/60 via-white to-white">
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
        {/* Step pills */}
        <div className="mb-8 flex justify-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-gray-100 bg-white/80 p-1 shadow-sm backdrop-blur">
            {[
              { id: 'application', label: 'Application', done: applicationCompleted },
              { id: 'training', label: 'Training', done: trainingCompleted },
            ].map((s) => {
              const active = currentStep === s.id;
              return (
                <div key={s.id} className={`flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition
                  ${s.done ? 'bg-emerald-50 text-emerald-700'
                    : active ? 'bg-orange-500 text-white shadow-sm'
                    : 'text-gray-400'}`}>
                  {s.done ? <CheckCircle className="h-3.5 w-3.5" />
                    : s.id === 'application' ? <FileText className="h-3.5 w-3.5" />
                    : <BookOpen className="h-3.5 w-3.5" />}
                  {s.label}
                </div>
              );
            })}
          </div>
        </div>

        {/* Content */}
        {currentStep === 'application' && (
          <VendorApplicationForm
            userId={userId!}
            onComplete={handleApplicationComplete}
            onProgressChange={setApplicationProgress}
          />
        )}

        {currentStep === 'training' && (
          <VendorTraining
            userId={userId!}
            onComplete={handleTrainingComplete}
            onProgressChange={setTrainingProgress}
          />
        )}

        <p className="mt-10 text-center text-xs text-gray-400">
          Overall progress · {overallProgress}%
        </p>
      </div>
    </div>
  );
};

export default VendorOnboarding;

