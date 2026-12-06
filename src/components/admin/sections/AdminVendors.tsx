// @ts-nocheck
import { useState, useEffect, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { ContactInquiryService } from "@/services/contactInquiryService";
import { EmailNotificationService } from "@/services/emailNotificationService";
import { 
  Building, 
  User, 
  Phone, 
  Mail, 
  MapPin, 
  FileText, 
  CheckCircle, 
  Clock, 
  AlertTriangle,
  ExternalLink,
  Download
} from "lucide-react";

interface VendorApplicationData {
  accountType: string;
  heardAboutUs: string;
  otherHeardAboutUs?: string;
  businessName: string;
  brandName: string;
  email: string;
  phone: string;
  businessType: string;
  otherBusinessType?: string;
  description: string;
  websiteUrl: string;
  location: {
    county: string;
    constituency: string;
  };
  documents: {
    idCard?: string;
    businessCert?: string;
    pinCert?: string;
    bankName: string;
    accountNumber: string;
    accountHolderName: string;
  };
}

interface TrainingProgress {
  module_id: string;
  is_completed: boolean;
  completed_at?: string;
  training_modules?: {
    title: string;
    module_order: number;
  };
}

const AdminVendors = ({
  adminRole,
  onOpenVendorContacts,
}: {
  adminRole?: any;
  onOpenVendorContacts?: () => void;
}) => {
  const [pendingApplications, setPendingApplications] = useState<any[]>([]);
  const [approvedVendors, setApprovedVendors] = useState<any[]>([]);
  const [rejectedApplications, setRejectedApplications] = useState<any[]>([]);
  const [newVendorContactsCount, setNewVendorContactsCount] = useState<number>(0);
  const detailsRequest = useRef(0);
  const [selectedVendor, setSelectedVendor] = useState<any>(null);
  const [vendorApplicationData, setVendorApplicationData] = useState<VendorApplicationData | null>(null);
  const [trainingProgress, setTrainingProgress] = useState<TrainingProgress[]>([]);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [actionType, setActionType] = useState<'approve' | 'reject' | 'delete' | null>(null);
  const [actionMessage, setActionMessage] = useState("");
  const [actionPending, setActionPending] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    fetchVendorApplications();
    ContactInquiryService.getNewCount("vendor").then(setNewVendorContactsCount);
  }, []);

  const fetchVendorApplications = async () => {
    try {
      setLoading(true);
      
      // Fetch pending applications with optional application steps data
      const { data: pending, error: pendingError } = await supabase
        .from('profiles')
        .select(`
          *,
          vendor_application_steps (
            step_name,
            step_data,
            is_completed,
            completed_at
          )
        `)
        .eq('user_type', 'vendor')
        .eq('status', 'pending')
        .order('created_at', { ascending: false });

      if (pendingError) throw pendingError;

      // Fetch approved vendors with optional application steps data
      const { data: approved, error: approvedError } = await supabase
        .from('profiles')
        .select(`
          *,
          vendor_application_steps (
            step_name,
            step_data,
            is_completed,
            completed_at
          )
        `)
        .eq('user_type', 'vendor')
        .eq('status', 'approved')
        .order('created_at', { ascending: false });

      if (approvedError) throw approvedError;

      // Fetch rejected applications with optional application steps data
      const { data: rejected, error: rejectedError } = await supabase
        .from('profiles')
        .select(`
          *,
          vendor_application_steps (
            step_name,
            step_data,
            is_completed,
            completed_at
          )
        `)
        .eq('user_type', 'vendor')
        .eq('status', 'rejected')
        .order('created_at', { ascending: false });

      if (rejectedError) throw rejectedError;

      setPendingApplications(pending || []);
      setApprovedVendors(approved || []);
      setRejectedApplications(rejected || []);
    } catch (error) {
      console.error('Error fetching vendor applications:', error);
      toast({
        title: "Error",
        description: "Failed to fetch vendor applications",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleViewVendor = async (vendor: any) => {
    const request = ++detailsRequest.current;
    setVendorApplicationData(null);
    setTrainingProgress([]);
    setDeleteConfirmation("");
    setSelectedVendor(vendor);
    setViewDialogOpen(true);
    setActionType(null);
    setActionMessage("");

    try {
      // Fetch vendor application form data
      const { data: applicationData, error: applicationError } = await supabase
        .from('vendor_application_steps')
        .select('step_data')
        .eq('user_id', vendor.id)
        .eq('step_name', 'application_form')
        .maybeSingle();
      if (request !== detailsRequest.current) return;
      if (applicationError) throw applicationError;

      if (applicationData?.step_data) {
        setVendorApplicationData(applicationData.step_data as unknown as VendorApplicationData);
      }

      // Fetch training progress
      const { data: trainingData, error: trainingError } = await supabase
        .from('user_training_progress')
        .select(`
          *,
          training_modules (
            title,
            module_order
          )
        `)
        .eq('user_id', vendor.id)
        .order('created_at', { ascending: true });

      if (request !== detailsRequest.current) return;
      if (trainingError) throw trainingError;
      setTrainingProgress(trainingData || []);
    } catch (error) {
      console.error('Error fetching vendor details:', error);
      toast({ title: 'Could not load vendor details', description: error.message, variant: 'destructive' });
    }
  };

  const handleVendorAction = async (action: 'approve' | 'reject' | 'delete') => {
    if (!selectedVendor || actionPending) return;
    if (action === 'delete' && deleteConfirmation !== 'DELETE') return;
    setActionPending(true);
    try {
      if (action === 'delete') {
        const { data, error } = await supabase.functions.invoke('admin-delete-vendor', {
          body: { application_id: selectedVendor.id }
        });
        if (error) {
          let message = error.message;
          try { message = (await error.context?.json())?.error || message; } catch { /* Keep original error. */ }
          throw new Error(message);
        }
        if (!data?.success) throw new Error(data?.error || 'Account deletion did not complete');
      } else {
        const { data, error } = await supabase.rpc('review_vendor_application', {
          application_id: selectedVendor.id,
          review_action: action,
          review_notes: actionMessage.trim() || null
        });
        if (error) throw error;
        if (data !== true) throw new Error('Application update was not confirmed');
        if (action === 'approve' && selectedVendor.email) {
          void EmailNotificationService.sendVendorApprovedEmail({
            userId: selectedVendor.id,
            email: selectedVendor.email,
            firstName: selectedVendor.first_name || selectedVendor.brand_name || '',
          });
        }
      }
      toast({
        title: action === 'delete' ? 'Vendor Account Deleted' : action === 'approve' ? 'Vendor Approved' : 'Vendor Rejected',
        description: action === 'delete' ? 'The account and application have been permanently removed.' :
          action === 'reject' ? 'The application has moved to Rejected.' : 'The vendor can now access their approved account.'
      });
      setViewDialogOpen(false);
      setSelectedVendor(null);
      setActionMessage('');
      setActionType(null);
      await fetchVendorApplications();
    } catch (error) {
      toast({ title: 'Action failed', description: error.message || 'Could not update the application. Please try again.', variant: 'destructive' });
    } finally {
      setActionPending(false);
    }
  };

  const getOnboardingProgress = (vendor: any) => {
    const applicationCompleted = vendor.vendor_application_steps?.some(
      (step: any) => step.step_name === 'application_form' && step.is_completed
    );
    const trainingCompleted = vendor.vendor_application_steps?.some(
      (step: any) => ['training_completed', 'training_skipped'].includes(step.step_name) && step.is_completed
    );

    if (applicationCompleted && trainingCompleted) return 100;
    if (applicationCompleted) return 50;
    return 0;
  };

  const VendorTable = ({ vendors, showActions = false }: { vendors: any[], showActions?: boolean }) => (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Company Name</TableHead>
          <TableHead>Representative</TableHead>
          <TableHead>Email</TableHead>
          <TableHead>Business Type</TableHead>
          <TableHead>Location</TableHead>
          <TableHead>Onboarding Progress</TableHead>
          <TableHead>Applied Date</TableHead>
          <TableHead>Status</TableHead>
          {showActions && <TableHead>Actions</TableHead>}
        </TableRow>
      </TableHeader>
      <TableBody>
        {vendors.map((vendor) => {
          // Get application data from vendor's application steps
          const applicationStep = vendor.vendor_application_steps?.find(
            (step: any) => step.step_name === 'application_form'
          );
          const applicationData = applicationStep?.step_data;
          
          return (
            <TableRow key={vendor.id}>
              <TableCell className="font-medium">
                {vendor.company || applicationData?.businessName || 'N/A'}
              </TableCell>
              <TableCell>
                {vendor.first_name && vendor.last_name 
                  ? `${vendor.first_name} ${vendor.last_name}`
                  : applicationData?.contactPerson || vendor.email?.split('@')[0] || 'N/A'
                }
              </TableCell>
              <TableCell>{vendor.email || 'N/A'}</TableCell>
              <TableCell>
                {vendor.business_type || applicationData?.businessType || 'N/A'}
                {applicationData?.otherBusinessType && (
                  <div className="text-xs text-gray-500">
                    ({applicationData.otherBusinessType})
                  </div>
                )}
              </TableCell>
              <TableCell>
                {vendor.location || 
                 (applicationData?.location ? 
                  `${applicationData.location.county}, ${applicationData.location.constituency}` : 
                  'N/A')}
              </TableCell>
              <TableCell>
                <div className="flex items-center space-x-2">
                  <Progress value={getOnboardingProgress(vendor)} className="w-16" />
                  <span className="text-xs">{getOnboardingProgress(vendor)}%</span>
                </div>
              </TableCell>
              <TableCell>
                {vendor.created_at 
                  ? new Date(vendor.created_at).toLocaleDateString() 
                  : 'N/A'
                }
              </TableCell>
              <TableCell>
                <Badge variant={
                  vendor.status === 'approved' ? 'default' : 
                  vendor.status === 'rejected' ? 'destructive' : 
                  'secondary'
                }>
                  {vendor.status}
                </Badge>
              </TableCell>
              {showActions && (
                <TableCell>
                  <Button size="sm" onClick={() => handleViewVendor(vendor)}>
                    View Details
                  </Button>
                </TableCell>
              )}
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-64">
        <div className="text-lg">Loading vendor applications...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Vendor Management</h1>
          <p className="text-gray-600 mt-2">Review and manage vendor applications with comprehensive onboarding data</p>
        </div>

        {onOpenVendorContacts && (
          <Button
            type="button"
            variant="outline"
            onClick={onOpenVendorContacts}
            className="self-start sm:self-auto border-orange-200 bg-orange-50/60 hover:bg-orange-100/70 text-orange-800 gap-2"
          >
            <Mail className="w-4 h-4 text-orange-600" />
            <span>Vendor Contacts</span>
            {newVendorContactsCount > 0 && (
              <Badge className="bg-orange-600 text-white hover:bg-orange-600 px-1.5 py-0 text-xs">
                {newVendorContactsCount}
              </Badge>
            )}
          </Button>
        )}
      </div>

      <Tabs defaultValue="pending" className="space-y-6">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="pending">Pending ({pendingApplications.length})</TabsTrigger>
          <TabsTrigger value="approved">Approved ({approvedVendors.length})</TabsTrigger>
          <TabsTrigger value="rejected">Rejected ({rejectedApplications.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="pending">
          <Card>
            <CardHeader>
              <CardTitle>Pending Vendor Applications</CardTitle>
            </CardHeader>
            <CardContent>
              {pendingApplications.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  {adminRole?.role === 'vendor_manager' ? (
                    <div>
                      <div className="font-medium">No pending applications returned</div>
                      <div className="text-sm text-gray-500 mt-2">
                        It looks like your account can access this UI but the database is returning no rows. Row-level security (RLS) may be preventing `vendor_manager` from seeing vendor applications. Run the required RLS migration on Supabase to grant `vendor_manager` SELECT access.
                      </div>
                    </div>
                  ) : (
                    <div>No pending applications</div>
                  )}
                </div>
              ) : (
                <VendorTable vendors={pendingApplications} showActions />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="approved">
          <Card>
            <CardHeader>
              <CardTitle>Approved Vendors</CardTitle>
            </CardHeader>
            <CardContent>
              {approvedVendors.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  No approved vendors
                </div>
              ) : (
                <VendorTable vendors={approvedVendors} showActions />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="rejected">
          <Card>
            <CardHeader>
              <CardTitle>Rejected Applications</CardTitle>
            </CardHeader>
            <CardContent>
              {rejectedApplications.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  No rejected applications
                </div>
              ) : (
                <VendorTable vendors={rejectedApplications} showActions />
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Enhanced Vendor Details Dialog */}
      <Dialog open={viewDialogOpen} onOpenChange={(open) => { if (!actionPending) setViewDialogOpen(open); }}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Vendor Application Details</DialogTitle>
            <DialogDescription>
              Comprehensive review of vendor application, onboarding progress, and supporting documents.
            </DialogDescription>
          </DialogHeader>
          
          {selectedVendor && (
            <Tabs defaultValue="basic" className="w-full">
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="basic">Basic Info</TabsTrigger>
                <TabsTrigger value="application">Application Form</TabsTrigger>
                <TabsTrigger value="training">Training Progress</TabsTrigger>
                <TabsTrigger value="documents">Documents</TabsTrigger>
              </TabsList>

              <TabsContent value="basic" className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center space-x-2">
                      <Building className="w-4 h-4 text-gray-500" />
                      <strong>Company:</strong> {selectedVendor.company || vendorApplicationData?.businessName || 'N/A'}
                    </div>
                    <div className="flex items-center space-x-2">
                      <User className="w-4 h-4 text-gray-500" />
                      <strong>Representative:</strong> {selectedVendor.first_name} {selectedVendor.last_name}
                    </div>
                    <div className="flex items-center space-x-2">
                      <Mail className="w-4 h-4 text-gray-500" />
                      <strong>Email:</strong> {selectedVendor.email}
                    </div>
                    <div className="flex items-center space-x-2">
                      <Phone className="w-4 h-4 text-gray-500" />
                      <strong>Phone:</strong> {selectedVendor.phone_number || vendorApplicationData?.phone || 'N/A'}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center space-x-2">
                      <FileText className="w-4 h-4 text-gray-500" />
                      <strong>Business Type:</strong> {selectedVendor.business_type || vendorApplicationData?.businessType || 'N/A'}
                    </div>
                    <div className="flex items-center space-x-2">
                      <MapPin className="w-4 h-4 text-gray-500" />
                      <strong>Location:</strong> {selectedVendor.location || 
                        (vendorApplicationData?.location ? 
                          `${vendorApplicationData.location.county}, ${vendorApplicationData.location.constituency}` : 
                          'N/A')}
                    </div>
                    <div className="flex items-center space-x-2">
                      <Clock className="w-4 h-4 text-gray-500" />
                      <strong>Applied:</strong> {selectedVendor.created_at 
                        ? new Date(selectedVendor.created_at).toLocaleDateString() 
                        : 'N/A'}
                    </div>
                    <div className="flex items-center space-x-2">
                      <CheckCircle className="w-4 h-4 text-gray-500" />
                      <strong>Status:</strong> 
                      <Badge variant={
                        selectedVendor.status === 'approved' ? 'default' : 
                        selectedVendor.status === 'rejected' ? 'destructive' : 
                        'secondary'
                      }>
                        {selectedVendor.status}
                      </Badge>
                    </div>
                  </div>
                </div>

                {selectedVendor.admin_notes && (
                  <div className="border-t pt-4">
                    <strong>Admin Notes:</strong>
                    <p className="mt-1 p-2 bg-gray-50 rounded">{selectedVendor.admin_notes}</p>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="application" className="space-y-4">
                {vendorApplicationData ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <strong>Account Type:</strong>
                        <p className="text-sm text-gray-600 capitalize">{vendorApplicationData.accountType}</p>
                      </div>
                      <div>
                        <strong>How did you hear about us:</strong>
                        <p className="text-sm text-gray-600 capitalize">
                          {vendorApplicationData.heardAboutUs === 'isa_contact' ? 'I was contacted by MyPlug' :
                           vendorApplicationData.heardAboutUs === 'tiktok' ? 'TikTok' :
                           vendorApplicationData.heardAboutUs === 'facebook' ? 'Facebook' :
                           vendorApplicationData.heardAboutUs === 'instagram' ? 'Instagram' :
                           vendorApplicationData.heardAboutUs === 'twitter' ? 'X (Twitter)' :
                           vendorApplicationData.heardAboutUs === 'tv_ads' ? 'TV Ads' :
                           vendorApplicationData.heardAboutUs === 'friend_referral' ? 'Referred by friend' :
                           vendorApplicationData.heardAboutUs === 'other' ? `Other: ${vendorApplicationData.otherHeardAboutUs}` :
                           vendorApplicationData.heardAboutUs}
                        </p>
                      </div>
                      <div>
                        <strong>Business Name:</strong>
                        <p className="text-sm text-gray-600">{vendorApplicationData.businessName}</p>
                      </div>
                      <div>
                        <strong>Brand Name:</strong>
                        <p className="text-sm text-gray-600">{vendorApplicationData.brandName}</p>
                      </div>
                      <div>
                        <strong>Email:</strong>
                        <p className="text-sm text-gray-600">{vendorApplicationData.email}</p>
                      </div>
                      <div>
                        <strong>Phone:</strong>
                        <p className="text-sm text-gray-600">{vendorApplicationData.phone}</p>
                      </div>
                      <div>
                        <strong>Business Industry:</strong>
                        <p className="text-sm text-gray-600">
                          {vendorApplicationData.businessType === 'fashion' ? 'Fashion & Clothing' :
                           vendorApplicationData.businessType === 'electronics' ? 'Electronics' :
                           vendorApplicationData.businessType === 'home' ? 'Home & Garden' :
                           vendorApplicationData.businessType === 'beauty' ? 'Beauty & Personal Care' :
                           vendorApplicationData.businessType === 'sports' ? 'Sports & Outdoors' :
                           vendorApplicationData.businessType === 'books' ? 'Books & Media' :
                           vendorApplicationData.businessType === 'toys' ? 'Toys & Games' :
                           vendorApplicationData.businessType === 'automotive' ? 'Automotive' :
                           vendorApplicationData.businessType === 'food' ? 'Food & Beverage' :
                           vendorApplicationData.businessType === 'health' ? 'Health & Wellness' :
                           vendorApplicationData.businessType}
                          {vendorApplicationData.otherBusinessType && (
                            <span className="text-xs text-gray-500 block">
                              ({vendorApplicationData.otherBusinessType})
                            </span>
                          )}
                        </p>
                      </div>
                      <div>
                        <strong>Location:</strong>
                        <p className="text-sm text-gray-600">
                          {vendorApplicationData.location.county}, {vendorApplicationData.location.constituency}
                        </p>
                      </div>
                      <div>
                        <strong>Website/Social Media URL:</strong>
                        <p className="text-sm text-gray-600">
                          <a href={vendorApplicationData.websiteUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                            {vendorApplicationData.websiteUrl}
                          </a>
                        </p>
                      </div>
                    </div>
                    
                    <div>
                      <strong>Business Description:</strong>
                      <p className="text-sm text-gray-600 mt-1 p-2 bg-gray-50 rounded">
                        {vendorApplicationData.description}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    Application form data not available
                  </div>
                )}
              </TabsContent>

              <TabsContent value="training" className="space-y-4">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold">Training Progress</h3>
                    <div className="flex items-center space-x-2">
                      <Progress 
                        value={trainingProgress.filter(t => t.is_completed).length / Math.max(trainingProgress.length, 1) * 100} 
                        className="w-32" 
                      />
                      <span className="text-sm">
                        {trainingProgress.filter(t => t.is_completed).length} of {trainingProgress.length} modules
                      </span>
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    {trainingProgress.map((progress) => (
                      <div key={progress.module_id} className="flex items-center justify-between p-2 border rounded">
                        <div className="flex items-center space-x-2">
                          {progress.is_completed ? (
                            <CheckCircle className="w-4 h-4 text-green-600" />
                          ) : (
                            <Clock className="w-4 h-4 text-gray-400" />
                          )}
                          <span className="text-sm">
                            Module {progress.training_modules?.module_order}: {progress.training_modules?.title}
                          </span>
                        </div>
                        <Badge variant={progress.is_completed ? "default" : "secondary"}>
                          {progress.is_completed ? "Completed" : "Pending"}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="documents" className="space-y-4">
                {vendorApplicationData?.documents ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 gap-4">
                      {vendorApplicationData.documents.idCard && (
                        <div className="flex items-center justify-between p-3 border rounded">
                          <div className="flex items-center space-x-2">
                            <FileText className="w-4 h-4 text-gray-500" />
                            <span>National ID / Passport</span>
                          </div>
                          <Button size="sm" variant="outline" asChild>
                            <a href={vendorApplicationData.documents.idCard} target="_blank" rel="noopener noreferrer">
                              <ExternalLink className="w-4 h-4 mr-1" />
                              View
                            </a>
                          </Button>
                        </div>
                      )}
                      
                      {vendorApplicationData.documents.businessCert && (
                        <div className="flex items-center justify-between p-3 border rounded">
                          <div className="flex items-center space-x-2">
                            <FileText className="w-4 h-4 text-gray-500" />
                            <span>Certificate of Incorporation</span>
                          </div>
                          <Button size="sm" variant="outline" asChild>
                            <a href={vendorApplicationData.documents.businessCert} target="_blank" rel="noopener noreferrer">
                              <ExternalLink className="w-4 h-4 mr-1" />
                              View
                            </a>
                          </Button>
                        </div>
                      )}
                      
                      {vendorApplicationData.documents.pinCert && (
                        <div className="flex items-center justify-between p-3 border rounded">
                          <div className="flex items-center space-x-2">
                            <FileText className="w-4 h-4 text-gray-500" />
                            <span>PIN/VAT Certificate</span>
                          </div>
                          <Button size="sm" variant="outline" asChild>
                            <a href={vendorApplicationData.documents.pinCert} target="_blank" rel="noopener noreferrer">
                              <ExternalLink className="w-4 h-4 mr-1" />
                              View
                            </a>
                          </Button>
                        </div>
                      )}
                      
                      <div className="p-3 border rounded">
                        <div className="flex items-center space-x-2 mb-2">
                          <FileText className="w-4 h-4 text-gray-500" />
                          <strong>Bank Account Details</strong>
                        </div>
                        <div className="space-y-2">
                          <div>
                            <strong>Bank Name:</strong>
                            <p className="text-sm text-gray-600">{vendorApplicationData.documents.bankName}</p>
                          </div>
                          <div>
                            <strong>Account Number:</strong>
                            <p className="text-sm text-gray-600">{vendorApplicationData.documents.accountNumber}</p>
                          </div>
                          <div>
                            <strong>Account Holder Name:</strong>
                            <p className="text-sm text-gray-600">{vendorApplicationData.documents.accountHolderName}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    Document information not available
                  </div>
                )}
              </TabsContent>
            </Tabs>
          )}

          {/* Action Section for Pending Applications */}
          {selectedVendor && ['pending', 'rejected'].includes(selectedVendor.status) && (
            <div className="border-t pt-4 mt-4">
              {actionType ? (
                <div className="space-y-4">
                  {actionType === 'delete' ? (
                    <div className="space-y-2">
                      <p className="text-sm text-destructive">Permanently delete {selectedVendor.email}, their application, uploaded files and login account. This cannot be undone.</p>
                      <label htmlFor="delete-vendor-confirmation" className="text-sm font-medium">Type DELETE to confirm</label>
                      <input id="delete-vendor-confirmation" className="flex h-10 w-full rounded-md border px-3 text-sm" value={deleteConfirmation} onChange={(e) => setDeleteConfirmation(e.target.value)} disabled={actionPending} autoComplete="off" />
                    </div>
                  ) : <div>
                    <label className="text-sm font-medium">
                      {actionType === 'approve' ? 'Approval' : 'Rejection'} Message:
                    </label>
                    <Textarea
                      value={actionMessage}
                      onChange={(e) => setActionMessage(e.target.value)}
                      placeholder={`Enter ${actionType === 'approve' ? 'approval' : 'rejection'} message...`}
                      rows={3}
                    />
                  </div>}
                  <div className="flex gap-2">
                    <Button
                      disabled={actionPending || (actionType === 'delete' && deleteConfirmation !== 'DELETE')}
                      onClick={() => handleVendorAction(actionType)}
                      variant={actionType === 'approve' ? 'default' : 'destructive'}
                    >
                      {actionPending ? 'Processing...' : `Confirm ${actionType === 'delete' ? 'Deletion' : actionType === 'approve' ? 'Approval' : 'Rejection'}`}
                    </Button>
                    <Button
                      variant="outline"
                      disabled={actionPending}
                      onClick={() => {
                        setActionType(null);
                        setActionMessage("");
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex gap-2">
                  {selectedVendor.status === 'pending' && <><Button
                    onClick={() => setActionType('approve')}
                    className="bg-green-600 hover:bg-green-700"
                  >
                    Approve
                  </Button>
                  <Button
                    onClick={() => setActionType('reject')}
                    variant="destructive"
                  >
                    Reject
                  </Button></>}
                  <Button variant="destructive" onClick={() => { setDeleteConfirmation(''); setActionType('delete'); }}>Delete Account</Button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminVendors;