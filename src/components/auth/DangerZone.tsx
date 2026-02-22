import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertTriangle, Trash2 } from "lucide-react";
import { AccountDeletionModal } from "./AccountDeletionModal";
import { PrivacySettingsModal } from "./PrivacySettingsModal";

interface DangerZoneProps {
  userEmail?: string;
  userName?: string;
}

export const DangerZone = ({ userEmail, userName }: DangerZoneProps) => {
  const [deletionModalOpen, setDeletionModalOpen] = useState(false);
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);

  return (
    <>
      <Card className="border-red-200 bg-red-50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-red-600">
            <AlertTriangle className="w-5 h-5" />
            Danger Zone
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert className="border-red-300 bg-white">
            <AlertTriangle className="h-4 w-4 text-red-600" />
            <AlertDescription>
              These actions cannot be undone. Please proceed with caution.
            </AlertDescription>
          </Alert>

          <div className="space-y-3">
            {/* My Data / Privacy Settings */}
            <div className="flex items-center justify-between p-4 bg-white rounded-lg border border-gray-200">
              <div>
                <h3 className="font-semibold text-gray-900">Privacy & Data Settings</h3>
                <p className="text-sm text-gray-600">
                  View, edit, and export your personal data
                </p>
              </div>
              <Button
                variant="outline"
                onClick={() => setPrivacyModalOpen(true)}
              >
                Manage
              </Button>
            </div>

            {/* Delete Account */}
            <div className="flex items-center justify-between p-4 bg-white rounded-lg border border-red-300">
              <div>
                <h3 className="font-semibold text-red-600 flex items-center gap-2">
                  <Trash2 className="w-4 h-4" />
                  Delete My Account
                </h3>
                <p className="text-sm text-gray-600">
                  Permanently delete your account and personal data
                </p>
                <ul className="text-xs text-gray-500 mt-2 space-y-1">
                  <li>• Your credentials will be removed</li>
                  <li>• You won't be able to log in</li>
                  <li>• Order history will be retained (anonymized)</li>
                  <li>• Gender and location data kept for analytics</li>
                </ul>
              </div>
              <Button
                variant="destructive"
                onClick={() => setDeletionModalOpen(true)}
                className="whitespace-nowrap"
              >
                Delete Account
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Modals */}
      <AccountDeletionModal
        open={deletionModalOpen}
        onOpenChange={setDeletionModalOpen}
        userEmail={userEmail}
        userName={userName}
      />

      <PrivacySettingsModal
        open={privacyModalOpen}
        onOpenChange={setPrivacyModalOpen}
        userEmail={userEmail}
      />
    </>
  );
};
