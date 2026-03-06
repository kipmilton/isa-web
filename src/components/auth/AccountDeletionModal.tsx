// @ts-nocheck
import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertTriangle, Eye, EyeOff, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { privacyService } from "@/services/privacyService";

interface AccountDeletionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userEmail?: string;
  userName?: string;
}

type DeletionStep = "warning" | "confirmation" | "verification" | "success";

export const AccountDeletionModal = ({
  open,
  onOpenChange,
  userEmail,
  userName,
}: AccountDeletionModalProps) => {
  const [step, setStep] = useState<DeletionStep>("warning");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [reason, setReason] = useState("");
  const [confirmationCode, setConfirmationCode] = useState("");
  const [deletionRequestId, setDeletionRequestId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [understood, setUnderstood] = useState(false);
  const [agreedToDelete, setAgreedToDelete] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();

  const handleRequestDeletion = async () => {
    if (!password) {
      toast({
        title: "Error",
        description: "Please enter your password",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      const result = await privacyService.requestAccountDeletion(password, reason || undefined);

      if (result.success) {
        setDeletionRequestId(result.data?.deletion_request_id || null);
        toast({
          title: "Success",
          description: "Deletion request created. Check your confirmation code.",
        });
        setStep("verification");
      } else {
        toast({
          title: "Error",
          description: result.error || "Failed to request deletion",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Error:", error);
      toast({
        title: "Error",
        description: "Failed to request deletion",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmDeletion = async () => {
    if (!confirmationCode || !deletionRequestId) {
      toast({
        title: "Error",
        description: "Please enter the confirmation code",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      const result = await privacyService.confirmAccountDeletion(
        deletionRequestId,
        confirmationCode
      );

      if (result.success) {
        toast({
          title: "Account Deleted",
          description: "Your account has been deleted successfully",
        });

        setStep("success");

        // Sign out after a short delay
        setTimeout(() => {
          supabase.auth.signOut().then(() => {
            navigate("/");
            onOpenChange(false);
          });
        }, 2000);
      } else {
        toast({
          title: "Error",
          description: result.error || "Failed to confirm deletion",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Error:", error);
      toast({
        title: "Error",
        description: "Failed to confirm deletion",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setStep("warning");
    setPassword("");
    setShowPassword(false);
    setReason("");
    setConfirmationCode("");
    setDeletionRequestId(null);
    setUnderstood(false);
    setAgreedToDelete(false);
  };

  return (
    <Dialog open={open} onOpenChange={(newOpen) => {
      if (!newOpen) {
        handleReset();
      }
      onOpenChange(newOpen);
    }}>
      <DialogContent className="flex flex-col max-w-2xl max-h-[90vh] p-0">
        {step === "warning" && (
          <>
            <DialogHeader className="px-6 pt-6 pb-4 flex-shrink-0">
              <DialogTitle className="flex items-center gap-2 text-red-600">
                <AlertTriangle className="w-6 h-6" />
                Delete Your Account
              </DialogTitle>
              <DialogDescription>
                This action cannot be undone. Please read carefully.
              </DialogDescription>
            </DialogHeader>

            <div className="overflow-y-auto flex-1 px-6">
              <div className="space-y-4">
              <Alert className="border-red-200 bg-red-50">
                <AlertTriangle className="h-4 w-4 text-red-600" />
                <AlertDescription className="text-red-800">
                  <strong>WARNING:</strong> Deleting your account is a permanent action.
                </AlertDescription>
              </Alert>

              <div className="space-y-3">
                <h3 className="font-semibold text-gray-900">
                  What will be deleted:
                </h3>
                <ul className="list-disc list-inside space-y-2 text-sm text-gray-700">
                  <li>Your authentication credentials (password)</li>
                  <li>Your name: <strong>{userName || "Not set"}</strong></li>
                  <li>Your email: <strong>{userEmail || "Not set"}</strong></li>
                  <li>Your phone number</li>
                  <li>Your date of birth</li>
                  <li>You will not be able to log in with this account</li>
                </ul>
              </div>

              <div className="space-y-3 bg-blue-50 p-4 rounded-lg">
                <h3 className="font-semibold text-gray-900">
                  What will be retained:
                </h3>
                <ul className="list-disc list-inside space-y-2 text-sm text-gray-700">
                  <li>Your order history (anonymized for business records)</li>
                  <li>Gender and region data (county, constituency, ward) for analytics</li>
                  <li>Data retained for 7 years for legal compliance</li>
                </ul>
              </div>

              <div className="bg-green-50 p-4 rounded-lg">
                <p className="text-sm text-green-900">
                  😢 <strong>We're sad to see you go, but you're welcome back anytime!</strong>
                </p>
                <p className="text-sm text-green-800 mt-2">
                  You can create a new account anytime using the same or different email address.
                </p>
              </div>

              <label className="flex items-start gap-3 mt-4">
                <input
                  type="checkbox"
                  checked={understood}
                  onChange={(e) => setUnderstood(e.target.checked)}
                  className="mt-1"
                />
                <span className="text-sm text-gray-700">
                  I understand that my account will be permanently deleted and I will lose access
                  to all my saved preferences, wishlist, and account dashboard
                </span>
              </label>

              <label className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={agreedToDelete}
                  onChange={(e) => setAgreedToDelete(e.target.checked)}
                  className="mt-1"
                />
                <span className="text-sm text-gray-700">
                  I want to permanently delete my account
                </span>
              </label>
              </div>
            </div>

            <DialogFooter className="px-6 py-4 flex-shrink-0 border-t bg-gray-50">
              <Button
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={() => setStep("confirmation")}
                disabled={!understood || !agreedToDelete}
              >
                Continue to Deletion
              </Button>
            </DialogFooter>
          </>
        )}

        {step === "confirmation" && (
          <>
            <DialogHeader className="px-6 pt-6 pb-4 flex-shrink-0">
              <DialogTitle className="text-red-600">Confirm Account Deletion</DialogTitle>
              <DialogDescription>
                Enter your password to verify your identity
              </DialogDescription>
            </DialogHeader>

            <div className="overflow-y-auto flex-1 px-6">
              <div className="space-y-4">
              <Alert className="border-yellow-200 bg-yellow-50">
                <AlertTriangle className="h-4 w-4 text-yellow-600" />
                <AlertDescription className="text-yellow-800">
                  We'll send a confirmation code to your email after you verify your password.
                </AlertDescription>
              </Alert>

              <div>
                <Label htmlFor="password">Password</Label>
                <div className="relative mt-2">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </Button>
                </div>
              </div>

              <div>
                <Label htmlFor="reason">Why are you deleting your account? (Optional)</Label>
                <Textarea
                  id="reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Help us improve by sharing your reason"
                  rows={3}
                />
              </div>
              </div>
            </div>

            <DialogFooter className="px-6 py-4 flex-shrink-0 border-t bg-gray-50">
              <Button
                variant="outline"
                onClick={() => setStep("warning")}
                disabled={loading}
              >
                Back
              </Button>
              <Button
                variant="destructive"
                onClick={handleRequestDeletion}
                disabled={loading || !password}
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Processing...
                  </>
                ) : (
                  "Verify and Send Code"
                )}
              </Button>
            </DialogFooter>
          </>
        )}

        {step === "verification" && (
          <>
            <DialogHeader className="px-6 pt-6 pb-4 flex-shrink-0">
              <DialogTitle>Confirm via Email Code</DialogTitle>
              <DialogDescription>
                A confirmation code has been sent to your email. Please check your inbox
                (including spam folder) and enter the code below.
              </DialogDescription>
            </DialogHeader>

            <div className="overflow-y-auto flex-1 px-6">
              <div className="space-y-4">
              <Alert className="border-blue-200 bg-blue-50">
                <AlertTriangle className="h-4 w-4 text-blue-600" />
                <AlertDescription className="text-blue-800">
                  This code is valid for 24 hours. After that, you'll need to request a new one.
                </AlertDescription>
              </Alert>

              <div>
                <Label htmlFor="code">Confirmation Code</Label>
                <Input
                  id="code"
                  value={confirmationCode}
                  onChange={(e) =>
                    setConfirmationCode(e.target.value.toUpperCase())
                  }
                  placeholder="Enter 6-character code from email"
                  maxLength={8}
                  className="mt-2 font-mono text-lg uppercase"
                />
                <p className="text-sm text-gray-500 mt-2">
                  Received at: {userEmail}
                </p>
              </div>
              </div>
            </div>

            <DialogFooter className="px-6 py-4 flex-shrink-0 border-t bg-gray-50">
              <Button
                variant="outline"
                onClick={handleReset}
                disabled={loading}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={handleConfirmDeletion}
                disabled={loading || !confirmationCode}
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Deleting...
                  </>
                ) : (
                  "Delete Account Permanently"
                )}
              </Button>
            </DialogFooter>
          </>
        )}

        {step === "success" && (
          <>
            <DialogHeader className="px-6 pt-6 pb-4 flex-shrink-0">
              <DialogTitle className="text-green-600">Account Deleted</DialogTitle>
              <DialogDescription>
                Your account has been successfully deleted
              </DialogDescription>
            </DialogHeader>

            <div className="overflow-y-auto flex-1 px-6">
              <div className="space-y-4">
              <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                <p className="text-sm text-green-800 font-semibold">✓ Account Deletion Complete</p>
                <p className="text-sm text-green-700 mt-2">
                  Your login credentials have been permanently removed. Your anonymized order history
                  will be retained for 7 years per legal requirements.
                </p>
              </div>

              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <p className="text-sm text-blue-800 font-semibold">📧 Confirmation Email</p>
                <p className="text-sm text-blue-700 mt-2">
                  A confirmation email has been sent to {userEmail}
                </p>
              </div>

              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                <p className="text-sm text-yellow-800 font-semibold">🔄 Create New Account</p>
                <p className="text-sm text-yellow-700 mt-2">
                  You can create a new account anytime using your email or a different one.
                </p>
              </div>
              </div>
            </div>

            <DialogFooter className="px-6 py-4 flex-shrink-0 border-t bg-gray-50">
              <Button onClick={() => onOpenChange(false)}>
                Close
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};
