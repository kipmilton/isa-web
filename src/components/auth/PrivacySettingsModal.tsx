// @ts-nocheck
import { useState, useEffect } from "react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import {
  Download,
  Edit,
  Eye,
  Lock,
  Save,
  X,
  Loader2,
  FileJson,
  AlertCircle,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import LocationSelect from "@/components/auth/LocationSelect";
import { privacyService } from "@/services/privacyService";

interface PrivacySettingsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userEmail?: string;
}

interface UserProfile {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone_number: string;
  date_of_birth: string;
  gender: string;
  county: string;
  constituency: string;
  ward: string;
  location: string;
}

interface ConsentRecord {
  consent_type: string;
  consent_given: boolean;
  consent_date: string;
}

export const PrivacySettingsModal = ({
  open,
  onOpenChange,
  userEmail,
}: PrivacySettingsModalProps) => {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [consents, setConsents] = useState<ConsentRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editedProfile, setEditedProfile] = useState<UserProfile | null>(null);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportFormat, setExportFormat] = useState<"json" | "pdf" | "csv">("json");
  const { toast } = useToast();

  useEffect(() => {
    if (open) {
      loadProfileData();
    }
  }, [open]);

  const loadProfileData = async () => {
    setLoading(true);
    try {
      const result = await privacyService.getProfileData();
      if (result.success) {
        setProfile(result.profile);
        setEditedProfile(result.profile);
        setConsents(result.consents || []);
      } else {
        toast({
          title: "Error",
          description: result.error || "Failed to load profile data",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Error:", error);
      toast({
        title: "Error",
        description: "Failed to load profile data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!editedProfile) return;

    setSaving(true);
    try {
      const result = await privacyService.updateProfile(editedProfile);
      if (result.success) {
        setProfile(result.profile);
        setEditing(false);
        toast({
          title: "Success",
          description: "Profile updated successfully",
        });
      } else {
        toast({
          title: "Error",
          description: result.error || "Failed to update profile",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Error:", error);
      toast({
        title: "Error",
        description: "Failed to update profile",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleLocationChange = (
    county: string,
    constituency: string,
    ward?: string
  ) => {
    if (editedProfile) {
      setEditedProfile({
        ...editedProfile,
        county,
        constituency,
        ward: ward || "",
        location: ward
          ? `${county}, ${constituency}, ${ward}`
          : `${county}, ${constituency}`,
      });
    }
  };

  const handleExportData = async () => {
    setExporting(true);
    try {
      const result = await privacyService.exportUserData(
        exportFormat as "json" | "pdf" | "csv"
      );

      if (result.success) {
        // Create and download file
        const content = JSON.stringify(result.data, null, 2);
        const blob = new Blob([content], { type: "application/json" });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = result.filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);

        toast({
          title: "Success",
          description: "Your data has been exported successfully",
        });
      } else {
        toast({
          title: "Error",
          description: result.error || "Failed to export data",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Error:", error);
      toast({
        title: "Error",
        description: "Failed to export data",
        variant: "destructive",
      });
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Lock className="w-5 h-5" />
            Privacy & Data Settings
          </DialogTitle>
          <DialogDescription>
            View, manage, and export your personal data
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="view" className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="view">My Data</TabsTrigger>
            <TabsTrigger value="edit">Edit</TabsTrigger>
            <TabsTrigger value="export">Export</TabsTrigger>
            <TabsTrigger value="consent">Consent</TabsTrigger>
          </TabsList>

          <TabsContent value="view" className="space-y-4">
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                Here's all the personal information we have on file for you.
              </AlertDescription>
            </Alert>

            <div className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Personal Information</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label className="text-sm font-medium text-gray-700">
                        First Name
                      </Label>
                      <div className="mt-1 p-3 bg-gray-50 rounded-lg">
                        {profile?.first_name || "Not set"}
                      </div>
                    </div>
                    <div>
                      <Label className="text-sm font-medium text-gray-700">
                        Last Name
                      </Label>
                      <div className="mt-1 p-3 bg-gray-50 rounded-lg">
                        {profile?.last_name || "Not set"}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label className="text-sm font-medium text-gray-700">
                        Email
                      </Label>
                      <div className="mt-1 p-3 bg-gray-50 rounded-lg text-sm">
                        {profile?.email || userEmail}
                      </div>
                    </div>
                    <div>
                      <Label className="text-sm font-medium text-gray-700">
                        Phone Number
                      </Label>
                      <div className="mt-1 p-3 bg-gray-50 rounded-lg">
                        {profile?.phone_number || "Not set"}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label className="text-sm font-medium text-gray-700">
                        Date of Birth
                      </Label>
                      <div className="mt-1 p-3 bg-gray-50 rounded-lg">
                        {profile?.date_of_birth
                          ? new Date(profile.date_of_birth).toLocaleDateString()
                          : "Not set"}
                      </div>
                    </div>
                    <div>
                      <Label className="text-sm font-medium text-gray-700">
                        Gender
                      </Label>
                      <div className="mt-1 p-3 bg-gray-50 rounded-lg">
                        {profile?.gender
                          ? profile.gender.charAt(0).toUpperCase() +
                            profile.gender.slice(1)
                          : "Not set"}
                      </div>
                    </div>
                  </div>

                  <div>
                    <Label className="text-sm font-medium text-gray-700">
                      Location
                    </Label>
                    <div className="mt-1 p-3 bg-gray-50 rounded-lg">
                      <p className="text-sm">
                        County: {profile?.county || "Not set"}
                      </p>
                      <p className="text-sm">
                        Constituency: {profile?.constituency || "Not set"}
                      </p>
                      <p className="text-sm">
                        Ward: {profile?.ward || "Not set"}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Data Usage</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <div>
                    <h4 className="font-semibold text-gray-900">
                      Why We Collect This Data
                    </h4>
                    <ul className="list-disc list-inside space-y-1 text-gray-700 mt-2">
                      <li>
                        <strong>Gender & Age:</strong> To recommend specialized
                        products suited to your preferences
                      </li>
                      <li>
                        <strong>Location:</strong> To calculate delivery fees
                        accurately and ensure we serve your area
                      </li>
                      <li>
                        <strong>Email & Phone:</strong> For order updates,
                        customer support, and important communications
                      </li>
                      <li>
                        <strong>Order History:</strong> To provide purchase
                        records and enable returns/exchanges
                      </li>
                    </ul>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="edit" className="space-y-4">
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                Update your personal information below. All fields are optional.
              </AlertDescription>
            </Alert>

            {editedProfile && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="firstName">First Name</Label>
                    <Input
                      id="firstName"
                      value={editedProfile.first_name}
                      onChange={(e) =>
                        setEditedProfile({
                          ...editedProfile,
                          first_name: e.target.value,
                        })
                      }
                      className="mt-2"
                    />
                  </div>
                  <div>
                    <Label htmlFor="lastName">Last Name</Label>
                    <Input
                      id="lastName"
                      value={editedProfile.last_name}
                      onChange={(e) =>
                        setEditedProfile({
                          ...editedProfile,
                          last_name: e.target.value,
                        })
                      }
                      className="mt-2"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      value={editedProfile.email}
                      onChange={(e) =>
                        setEditedProfile({
                          ...editedProfile,
                          email: e.target.value,
                        })
                      }
                      className="mt-2"
                    />
                  </div>
                  <div>
                    <Label htmlFor="phone">Phone Number</Label>
                    <Input
                      id="phone"
                      value={editedProfile.phone_number}
                      onChange={(e) =>
                        setEditedProfile({
                          ...editedProfile,
                          phone_number: e.target.value,
                        })
                      }
                      className="mt-2"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="dob">Date of Birth</Label>
                    <Input
                      id="dob"
                      type="date"
                      value={editedProfile.date_of_birth || ""}
                      onChange={(e) =>
                        setEditedProfile({
                          ...editedProfile,
                          date_of_birth: e.target.value,
                        })
                      }
                      className="mt-2"
                    />
                  </div>
                  <div>
                    <Label htmlFor="gender">Gender</Label>
                    <Select
                      value={editedProfile.gender || ""}
                      onValueChange={(value) =>
                        setEditedProfile({
                          ...editedProfile,
                          gender: value,
                        })
                      }
                    >
                      <SelectTrigger className="mt-2">
                        <SelectValue placeholder="Select gender (optional)" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="male">Male</SelectItem>
                        <SelectItem value="female">Female</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div>
                  <Label>Location</Label>
                  <LocationSelect
                    onLocationChange={handleLocationChange}
                    initialLocation={{
                      county: editedProfile.county || "",
                      constituency: editedProfile.constituency || "",
                      ward: editedProfile.ward || "",
                    }}
                  />
                </div>

                <div className="flex gap-3">
                  <Button
                    onClick={handleSaveProfile}
                    disabled={saving}
                    className="bg-orange-500 hover:bg-orange-600"
                  >
                    <Save className="w-4 h-4 mr-2" />
                    {saving ? "Saving..." : "Save Changes"}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setEditedProfile(profile)}
                  >
                    <X className="w-4 h-4 mr-2" />
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="export" className="space-y-4">
            <Alert>
              <Download className="h-4 w-4" />
              <AlertDescription>
                Download all your personal data in a portable format
              </AlertDescription>
            </Alert>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <FileJson className="w-5 h-5" />
                  Data Export
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-gray-600">
                  Your data export includes:
                </p>
                <ul className="list-disc list-inside space-y-1 text-sm text-gray-700">
                  <li>Personal information (name, email, phone, etc.)</li>
                  <li>Order history</li>
                  <li>Preferences and settings</li>
                  <li>Consent records</li>
                </ul>

                <div className="pt-4 space-y-3">
                  <Label>Export Format</Label>
                  <Select value={exportFormat} onValueChange={setExportFormat as any}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="json">JSON (Recommended)</SelectItem>
                      <SelectItem value="csv">CSV</SelectItem>
                      <SelectItem value="pdf">PDF (Coming Soon)</SelectItem>
                    </SelectContent>
                  </Select>

                  <Button
                    onClick={handleExportData}
                    disabled={exporting}
                    className="w-full bg-orange-500 hover:bg-orange-600"
                  >
                    {exporting ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Preparing Export...
                      </>
                    ) : (
                      <>
                        <Download className="w-4 h-4 mr-2" />
                        Download My Data
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Your Rights</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-gray-700">
                <p>Under GDPR, POPIA, and Kenya Data Protection Act, you have the right to:</p>
                <ul className="list-disc list-inside space-y-1">
                  <li>Access and export your personal data</li>
                  <li>Edit or correct inaccurate information</li>
                  <li>Delete your account and personal data</li>
                  <li>Request a copy of your data</li>
                </ul>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="consent" className="space-y-4">
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                Manage your privacy preferences and data collection consents
              </AlertDescription>
            </Alert>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Privacy Preferences</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-4">
                  <div className="flex items-start justify-between p-4 border rounded-lg">
                    <div className="flex-1">
                      <Label className="text-base font-semibold text-gray-900">
                        Marketing Communications
                      </Label>
                      <p className="text-sm text-gray-600 mt-1">
                        Receive promotional emails, special offers, and product recommendations
                      </p>
                    </div>
                    <div className="ml-4">
                      <input
                        type="checkbox"
                        defaultChecked={false}
                        disabled
                        className="w-5 h-5 cursor-not-allowed"
                      />
                    </div>
                  </div>

                  <div className="flex items-start justify-between p-4 border rounded-lg">
                    <div className="flex-1">
                      <Label className="text-base font-semibold text-gray-900">
                        Analytics & Performance
                      </Label>
                      <p className="text-sm text-gray-600 mt-1">
                        Allow us to analyze usage patterns to improve MyPlug's features
                      </p>
                    </div>
                    <div className="ml-4">
                      <input
                        type="checkbox"
                        defaultChecked={false}
                        disabled
                        className="w-5 h-5 cursor-not-allowed"
                      />
                    </div>
                  </div>

                  <div className="flex items-start justify-between p-4 border rounded-lg bg-gray-50">
                    <div className="flex-1">
                      <Label className="text-base font-semibold text-gray-900">
                        Essential Data Processing
                      </Label>
                      <p className="text-sm text-gray-600 mt-1">
                        Required for order processing, customer support, and service functionality
                      </p>
                      <p className="text-xs text-orange-600 mt-2 font-semibold">* Required</p>
                    </div>
                    <div className="ml-4">
                      <input
                        type="checkbox"
                        defaultChecked={true}
                        disabled
                        className="w-5 h-5 cursor-not-allowed"
                      />
                    </div>
                  </div>
                </div>

                <div className="bg-blue-50 border border-blue-200 p-3 rounded-lg text-sm text-blue-800">
                  <p>
                    <strong>Note:</strong> To manage detailed consent preferences, please use the
                    ConsentManager component in your settings or contact our privacy team at
                    privacy@myplug.co.ke
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
