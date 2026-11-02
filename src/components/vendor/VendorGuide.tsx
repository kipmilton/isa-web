// @ts-nocheck
import { useState, useEffect } from "react";
import DOMPurify from "dompurify";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import {
  BookOpen,
  CheckCircle,
  Play,
  ArrowRight,
  HelpCircle,
  Clock,
  Award,
  Video,
  FileText,
} from "lucide-react";

interface TrainingModule {
  id: string;
  title: string;
  description: string;
  image_url?: string;
  content?: string;
  module_order: number;
  is_active: boolean;
  duration_minutes?: number;
}

interface TrainingProgress {
  id: string;
  module_id: string;
  is_completed: boolean;
  completed_at?: string;
}

interface VendorGuideProps {
  userId: string;
}

const VendorGuide = ({ userId }: VendorGuideProps) => {
  const [modules, setModules] = useState<TrainingModule[]>([]);
  const [progress, setProgress] = useState<TrainingProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedModule, setSelectedModule] = useState<TrainingModule | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    loadTrainingData();
  }, [userId]);

  const loadTrainingData = async () => {
    try {
      // Load training modules
      const { data: modulesData, error: modulesError } = await supabase
        .from("training_modules")
        .select("*")
        .eq("is_active", true)
        .order("module_order", { ascending: true });

      if (modulesError) throw modulesError;

      // Load user progress
      const { data: progressData, error: progressError } = await supabase
        .from("user_training_progress")
        .select("*")
        .eq("user_id", userId);

      if (progressError) throw progressError;

      setModules(modulesData || []);
      setProgress(progressData || []);
    } catch (error) {
      console.error("Error loading training data:", error);
      toast({
        title: "Error",
        description: "Failed to load training modules",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const isModuleCompleted = (moduleId: string) => {
    return progress.some((p) => p.module_id === moduleId && p.is_completed);
  };

  const markModuleComplete = async (moduleId: string) => {
    try {
      const { error } = await supabase
        .from("user_training_progress")
        .upsert({
          user_id: userId,
          module_id: moduleId,
          is_completed: true,
          completed_at: new Date().toISOString(),
        });

      if (error) throw error;

      // Update local progress
      setProgress((prev) => {
        const existing = prev.find((p) => p.module_id === moduleId);
        if (existing) {
          return prev.map((p) =>
            p.module_id === moduleId
              ? {
                  ...p,
                  is_completed: true,
                  completed_at: new Date().toISOString(),
                }
              : p
          );
        } else {
          return [
            ...prev,
            {
              id: `temp-${Date.now()}`,
              module_id: moduleId,
              is_completed: true,
              completed_at: new Date().toISOString(),
            },
          ];
        }
      });

      toast({
        title: "Module Completed",
        description: "Great job! You've completed this training module.",
      });
    } catch (error) {
      console.error("Error marking module complete:", error);
      toast({
        title: "Error",
        description: "Failed to save progress",
        variant: "destructive",
      });
    }
  };

  const completedCount = modules.filter((module) => isModuleCompleted(module.id)).length;
  const progressPercentage =
    modules.length > 0 ? (completedCount / modules.length) * 100 : 0;

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6 p-4 md:p-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-lg p-6 md:p-8 text-white">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <BookOpen className="w-8 h-8" />
              <h1 className="text-3xl md:text-4xl font-bold">Vendor Guide</h1>
            </div>
            <p className="text-blue-100 max-w-2xl">
              Master the skills you need to succeed as a vendor on MyPlug. Complete these training modules at your own pace.
            </p>
          </div>
          <Award className="w-12 h-12 text-blue-200 opacity-50 hidden md:block" />
        </div>
      </div>

      {/* Progress Section */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-blue-600 font-medium">Modules Completed</p>
                <p className="text-3xl font-bold text-blue-900 mt-2">
                  {completedCount}/{modules.length}
                </p>
              </div>
              <CheckCircle className="w-12 h-12 text-blue-500 opacity-50" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-purple-50 to-purple-100 border-purple-200">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-purple-600 font-medium">Progress</p>
                <p className="text-3xl font-bold text-purple-900 mt-2">
                  {Math.round(progressPercentage)}%
                </p>
              </div>
              <Progress value={progressPercentage} className="w-12 h-12 hidden md:block opacity-50" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-green-50 to-green-100 border-green-200">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-green-600 font-medium">Modules Available</p>
                <p className="text-3xl font-bold text-green-900 mt-2">{modules.length}</p>
              </div>
              <Video className="w-12 h-12 text-green-500 opacity-50" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Training Modules Grid */}
      <div>
        <h2 className="text-2xl font-bold text-gray-900 mb-4">Training Modules</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {modules.map((module) => {
            const isCompleted = isModuleCompleted(module.id);

            return (
              <Dialog key={module.id}>
                <DialogTrigger asChild>
                  <div
                    onClick={() => setSelectedModule(module)}
                    className="cursor-pointer group"
                  >
                    <Card className="h-full transition-all duration-300 hover:shadow-lg hover:border-blue-400">
                      {/* Module Image/Thumbnail */}
                      <div className="relative h-40 bg-gradient-to-br from-blue-400 to-indigo-600 overflow-hidden rounded-t-lg">
                        {module.image_url ? (
                          <img
                            src={module.image_url}
                            alt={module.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <div className="flex items-center justify-center h-full">
                            <Video className="w-16 h-16 text-white opacity-30" />
                          </div>
                        )}

                        {/* Completed Badge */}
                        {isCompleted && (
                          <div className="absolute top-3 right-3 bg-green-500 text-white rounded-full p-2 shadow-lg">
                            <CheckCircle className="w-5 h-5" />
                          </div>
                        )}
                      </div>

                      <CardContent className="p-4">
                        <div className="space-y-3">
                          {/* Title */}
                          <h3 className="font-bold text-lg text-gray-900 line-clamp-2">
                            {module.title}
                          </h3>

                          {/* Description */}
                          <p className="text-sm text-gray-600 line-clamp-2">
                            {module.description}
                          </p>

                          {/* Module Info */}
                          <div className="flex items-center gap-4 text-sm text-gray-500">
                            {module.duration_minutes && (
                              <div className="flex items-center gap-1">
                                <Clock className="w-4 h-4" />
                                <span>{module.duration_minutes} min</span>
                              </div>
                            )}
                            {isCompleted && (
                              <Badge variant="success" className="bg-green-100 text-green-800">
                                Completed
                              </Badge>
                            )}
                          </div>

                          {/* CTA */}
                          <div className="flex items-center gap-2 text-blue-600 font-medium text-sm pt-2">
                            {isCompleted ? (
                              <>
                                <CheckCircle className="w-4 h-4" />
                                <span>View Again</span>
                              </>
                            ) : (
                              <>
                                <Play className="w-4 h-4" />
                                <span>Start Module</span>
                              </>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                </DialogTrigger>

                {selectedModule?.id === module.id && (
                  <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                      <div className="flex items-start justify-between gap-4 w-full">
                        <div className="flex-1">
                          <DialogTitle className="text-2xl text-left">
                            {module.title}
                          </DialogTitle>
                          <p className="text-sm text-gray-600 mt-2 text-left">
                            {module.description}
                          </p>
                        </div>
                        {isCompleted && (
                          <Badge className="bg-green-100 text-green-800 whitespace-nowrap">
                            ✓ Completed
                          </Badge>
                        )}
                      </div>
                    </DialogHeader>

                    <div className="space-y-6 py-4">
                      {/* Module Content */}
                      {module.content && (
                        <div
                          className="prose prose-sm max-w-none text-gray-700"
                          dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(module.content) }}
                        />
                      )}

                      {/* Completion Button */}
                      <div className="flex gap-3 pt-4 border-t">
                        <Button
                          onClick={() => markModuleComplete(module.id)}
                          disabled={isCompleted}
                          className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                        >
                          {isCompleted ? (
                            <>
                              <CheckCircle className="w-4 h-4 mr-2" />
                              Module Completed
                            </>
                          ) : (
                            <>
                              <CheckCircle className="w-4 h-4 mr-2" />
                              Mark as Complete
                            </>
                          )}
                        </Button>
                        <Button variant="outline" onClick={() => setSelectedModule(null)}>
                          Close
                        </Button>
                      </div>
                    </div>
                  </DialogContent>
                )}
              </Dialog>
            );
          })}
        </div>
      </div>

      {/* Empty State */}
      {modules.length === 0 && (
        <Card className="border-dashed">
          <CardContent className="p-12 text-center">
            <BookOpen className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">No training modules available</h3>
            <p className="text-gray-600">
              Check back soon for vendor training modules to help you succeed.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Completion Incentive */}
      {progressPercentage === 100 && modules.length > 0 && (
        <Card className="bg-gradient-to-r from-green-50 to-emerald-50 border-green-300">
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <Award className="w-8 h-8 text-green-600" />
              <div className="flex-1">
                <h3 className="font-bold text-green-900 text-lg">
                  Congratulations! 🎉
                </h3>
                <p className="text-sm text-green-800 mt-1">
                  You've completed all training modules. You're now fully equipped to succeed as a vendor on MyPlug!
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default VendorGuide;
