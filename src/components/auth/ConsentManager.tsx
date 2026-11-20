// @ts-nocheck
import { setAnalyticsConsent } from "@/services/analyticsService";
import AnalyticsPrivacySettings from '@/components/AnalyticsPrivacySettings';
import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

interface ConsentSetting {
  consent_type: string;
  consent_given: boolean;
  consent_date: string;
  description: string;
}

export const ConsentManager = () => {
  const [consents, setConsents] = useState<ConsentSetting[]>([
    {
      consent_type: "marketing",
      consent_given: false,
      consent_date: new Date().toISOString(),
      description: "Receive promotional emails, special offers, and product recommendations",
    },
    {
      consent_type: "data_processing",
      consent_given: true,
      consent_date: new Date().toISOString(),
      description:
        "Required for basic service functionality (order processing, customer support)",
    },
    {
      consent_type: "terms_and_conditions",
      consent_given: true,
      consent_date: new Date().toISOString(),
      description: "I agree to the MyPlug Terms and Conditions",
    },
    {
      consent_type: "privacy_policy",
      consent_given: true,
      consent_date: new Date().toISOString(),
      description: "I acknowledge that I have read the Privacy Policy",
    },
  ]);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    loadConsents();
  }, []);

  const loadConsents = async () => {
    try {
      const { data } = await supabase.auth.getUser();
      if (!data.user) return;

      const { data: consentData, error } = await supabase
        .from("user_consent")
        .select("*")
        .eq("user_id", data.user.id);

      if (error) {
        console.error("Error loading consents:", error);
      } else if (consentData) {
        // Merge loaded consents with default consents
        const mergedConsents = consents.map((defaultConsent) => {
          const loaded = consentData.find(
            (c: any) => c.consent_type === defaultConsent.consent_type
          );
          return loaded
            ? { ...defaultConsent, ...loaded }
            : defaultConsent;
        });
        setConsents(mergedConsents);
      }
    } catch (error) {
      console.error("Error loading consents:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleConsentChange = async (consentType: string, value: boolean) => {
    if (consentType === 'analytics') {
      // Withdrawal is immediate, including offline. The shared service serializes account writes.
      setAnalyticsConsent(value, true);
      setConsents(prev => prev.map(c => c.consent_type === consentType ? { ...c, consent_given: value, consent_date: new Date().toISOString() } : c));
      toast({ title: 'Analytics choice updated', description: 'Applies here immediately and syncs to your account when connected.' });
      return;
    }
    // Can't uncheck required consents
    if (["terms_and_conditions", "privacy_policy", "data_processing"].includes(consentType)) {
      if (!value) {
        toast({
          title: "Cannot Uncheck",
          description: "This consent is required to use MyPlug services",
          variant: "destructive",
        });
        return;
      }
    }

    setSaving(true);
    try {
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) return;

      // Upsert consent record
      const { error } = await supabase.from("user_consent").upsert(
        {
          user_id: user.user.id,
          consent_type: consentType,
          consent_given: value,
          consent_date: new Date().toISOString(),
          ip_address: await getClientIp(),
          user_agent: navigator.userAgent,
        },
        {
          onConflict: "user_id,consent_type",
        }
      );

      if (error) {
        throw error;
      }

      // Update local state
      setConsents((prev) =>
        prev.map((c) =>
          c.consent_type === consentType
            ? {
                ...c,
                consent_given: value,
                consent_date: new Date().toISOString(),
              }
            : c
        )
      );

      toast({
        title: "Success",
        description: `Consent ${value ? "granted" : "withdrawn"} for ${consentType}`,
      });
    } catch (error) {
      console.error("Error updating consent:", error);
      toast({
        title: "Error",
        description: "Failed to update consent settings",
        variant: "destructive",
      });
      // Rollback the UI
      loadConsents();
    } finally {
      setSaving(false);
    }
  };

  const getClientIp = async () => {
    try {
      const response = await fetch("https://api.ipify.org?format=json");
      const data = await response.json();
      return data.ip;
    } catch {
      return "unknown";
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
      </div>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Privacy & Consent Preferences</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <AnalyticsPrivacySettings />
        <Alert>
          <AlertDescription>
            Manage your privacy preferences and data collection consents. Some consents are required
            for service functionality.
          </AlertDescription>
        </Alert>

        <div className="space-y-4">
          {consents.filter(consent => consent.consent_type !== 'analytics').map((consent) => (
            <div key={consent.consent_type} className="flex items-start justify-between p-4 border rounded-lg">
              <div className="flex-1">
                <Label className="text-base font-semibold text-gray-900 capitalize cursor-pointer">
                  {consent.consent_type.replace(/_/g, " ")}
                </Label>
                <p className="text-sm text-gray-600 mt-1">{consent.description}</p>
                {["terms_and_conditions", "privacy_policy", "data_processing"].includes(
                  consent.consent_type
                ) && (
                  <p className="text-xs text-orange-600 mt-2 font-semibold">
                    * Required for MyPlug services
                  </p>
                )}
              </div>
              <Switch
                checked={consent.consent_given}
                onCheckedChange={(value) => handleConsentChange(consent.consent_type, value)}
                disabled={
                  saving ||
                  ["terms_and_conditions", "privacy_policy", "data_processing"].includes(
                    consent.consent_type
                  )
                }
                className="ml-4"
              />
            </div>
          ))}
        </div>

        <Alert className="bg-blue-50 border-blue-200">
          <AlertDescription className="text-blue-800">
            Your consent preferences are saved instantly. You can change these settings anytime.
          </AlertDescription>
        </Alert>

        <div className="text-sm text-gray-600">
          <p className="font-semibold mb-2">Need to modify more preferences?</p>
          <p>
            Visit your <strong>My Data</strong> section under Privacy & Data Settings to edit your
            personal information and download your data.
          </p>
        </div>
      </CardContent>
    </Card>
  );
};
