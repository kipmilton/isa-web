import { useState, useEffect } from "react";
import { Eye, X, ChevronDown } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AdminSidebar } from "./AdminSidebar";
import AdminAnalytics from "./sections/AdminAnalytics";
import AdminHome from "./sections/AdminHome";
import AdminUsers from "./sections/AdminUsers";
import AdminVendors from "./sections/AdminVendors";
import AdminOrders from "./sections/AdminOrders";
import AdminProducts from "./sections/AdminProducts";
import AdminPayments from "./sections/AdminPayments";
import AdminLoyalty from "./sections/AdminLoyalty";
import AdminSubscriptions from "./sections/AdminSubscriptions";
import AdminStyleQuiz from "./sections/AdminStyleQuiz";
import AdminReturns from "./sections/AdminReturns";
import AdminDelivery from "./sections/AdminDelivery";
import AdminDeliveries from "./sections/AdminDeliveries";
import AdminRoles from "./sections/AdminRoles";
import AdminTraining from "./sections/AdminTraining";
import AdminNotifications from "./sections/AdminNotifications";
import AdminCustomerSupport from "./sections/AdminCustomerSupport";
import AdminContactInquiries from "./sections/AdminContactInquiries";
import AdminTrendingPosts from "./sections/AdminTrendingPosts";
import AdminSounds from "./sections/AdminSounds";
import AdminTickets from "./sections/AdminTickets";
import AdminWallet from "./sections/AdminWallet";
import AdminManagement from "./sections/AdminManagement";
import VendorGuidelines from "./sections/VendorGuidelines";
import AdminSKUSearch from "./sections/AdminSKUSearch";
import AdminModeration from "./sections/AdminModeration";
import AdminConversations from "./sections/AdminConversations";
import AdminCategories from "./sections/AdminCategories";
import AdminProductApprovals from "./sections/AdminProductApprovals";
import AdminSubscriptionManagement from "./sections/AdminSubscriptionManagement";
import AdminAISettings from "./sections/AdminAISettings";
import AdminWaitlist from "./sections/AdminWaitlist";
import VendorManagerDashboard from "./sections/VendorManagerDashboard";
import MarketingManagerDashboard from "./sections/MarketingManagerDashboard";
import AdminTeamPerformance from "./sections/AdminTeamPerformance";
import AdminCommentModeration from "./sections/AdminCommentModeration";
import AdminLegalDocuments from "./sections/AdminLegalDocuments";
import EmployeeManagement from "./sections/EmployeeManagement";
import AdminWithdrawalRequests from "./sections/AdminWithdrawalRequests";
import AdminPromotions from "./sections/AdminPromotions";
import AdminMarketingEmail from "./sections/AdminMarketingEmail";
import AdminCommissions from "./sections/AdminCommissions";
import PasswordResetDialog from "./PasswordResetDialog";
import {
  canRoleAccess,
  defaultSectionForRole as defaultSectionFor,
  roleLabel,
  FULL_ACCESS_ROLES,
} from "@/lib/adminPermissions";

interface AdminDashboardProps {
  user: any;
  onLogout: () => void;
  mustResetPassword?: boolean;
  adminRole?: any;
}

const AdminDashboard = ({ user, onLogout, mustResetPassword, adminRole }: AdminDashboardProps) => {
  const realRole = adminRole?.role;
  const isSuperAdmin = FULL_ACCESS_ROLES.includes(realRole);

  // Preview mode — lets main_admin/CTO simulate any role's view
  // purely cosmetic: no real permissions are changed
  const [previewRole, setPreviewRole] = useState<string | null>(null);
  const [previewUserId, setPreviewUserId] = useState<string | null>(null);
  const [showRolePicker, setShowRolePicker] = useState(false);

  useEffect(() => {
    if (previewRole) {
      (supabase as any)
        .from("admin_roles")
        .select("user_id")
        .eq("role", previewRole)
        .eq("is_active", true)
        .limit(1)
        .then(({ data }: any) => {
          if (data && data.length > 0) {
            setPreviewUserId(data[0].user_id);
          } else {
            setPreviewUserId(null);
          }
        });
    } else {
      setPreviewUserId(null);
    }
  }, [previewRole]);

  // Effective role: use preview override when active, otherwise real role
  const effectiveRole = previewRole ?? realRole;

  const [activeSection, setActiveSection] = useState(() => defaultSectionFor(realRole));

  const exitPreview = () => {
    setPreviewRole(null);
    setShowRolePicker(false);
    setActiveSection(defaultSectionFor(realRole));
  };

  const PREVIEWABLE_ROLES = [
    { value: 'ceo',                       label: 'CEO & Co-Founder' },
    { value: 'vendor_manager',            label: 'Vendor Manager' },
    { value: 'digital_marketing_manager', label: 'Social Media Manager' },
  ];

  const [showPasswordReset, setShowPasswordReset] = useState(mustResetPassword || false);

  // Filter sections based on role (uses effectiveRole so preview mode works)
  const canAccessSection = (section: string) => canRoleAccess(effectiveRole, section);

  const renderContent = () => {
    if (!canAccessSection(activeSection)) {
      return (
        <div className="max-w-md mx-auto text-center py-24">
          <h2 className="text-lg font-semibold text-slate-900">Restricted section</h2>
          <p className="mt-2 text-sm text-slate-500">
            Your role ({roleLabel(effectiveRole)}) doesn't have access to this area.
          </p>
        </div>
      );
    }

    switch (activeSection) {
      case "home":
        return <AdminHome />;
      case "withdrawal_requests":
        return <AdminWithdrawalRequests currentUserId={user.id} role={effectiveRole} />;
      case "employees":
        return <EmployeeManagement currentUserId={user.id} adminRole={adminRole} />;
      case "users":
        return <AdminUsers />;
      case "vendors":
        return (
          <AdminVendors
            adminRole={adminRole}
            onOpenVendorContacts={() => setActiveSection("vendor-contacts")}
          />
        );
      case "orders":
        return <AdminOrders />;
      case "products":
        return <AdminProducts />;
      case "analytics":
        return <AdminAnalytics />;
      case "sku_search":
        return <AdminSKUSearch />;
      case "conversations":
        return <AdminConversations />;
      case "payments":
        return <AdminPayments />;
      case "commissions":
        return <AdminCommissions />;
      case "loyalty":
        return <AdminLoyalty />;
      case "subscriptions":
        return <AdminSubscriptions />;
      case "style-quiz":
        return <AdminStyleQuiz />;
      case "returns":
        return <AdminReturns />;
      case "deliveries":
        return <AdminDeliveries />;
      case "delivery":
        return <AdminDelivery />;
      case "roles":
        return <AdminRoles />;
      case "training":
        return <AdminTraining />;
      case "notifications":
        return <AdminNotifications />;
      case "customer-support":
        return <AdminCustomerSupport />;
      case "customer-contacts":
        return <AdminContactInquiries type="customer" />;
      case "vendor-contacts":
        return <AdminContactInquiries type="vendor" />;
      case "trending-posts":
        return <AdminTrendingPosts />;
      case "promotions":
        return <AdminPromotions user={user} />;
      case "marketing_email":
        return <AdminMarketingEmail />;
      case "manage-sounds":
        return <AdminSounds />;
      case "tickets":
        return <AdminTickets />;
      case "wallet":
        return <AdminWallet />;
      case "admin_management":
        return <AdminManagement currentUserId={user.id} />;
      case "vendor_guidelines":
        return <VendorGuidelines />;
      case "legal_documents":
        return <AdminLegalDocuments />;
      case "moderation":
        return <AdminModeration />;
      case "categories":
        return <AdminCategories />;
      case "product_approvals":
        return <AdminProductApprovals adminRole={adminRole} />;
      case "subscription_management":
        return <AdminSubscriptionManagement />;
      case "ai_settings":
        return <AdminAISettings />;
      case "waitlist":
        return <AdminWaitlist />;
      case "vendor_manager":
        return <VendorManagerDashboard userId={previewUserId ?? user.id} adminView={effectiveRole === 'main_admin' || effectiveRole === 'cto' || effectiveRole === 'ceo'} />;
      case "marketing_manager":
        return <MarketingManagerDashboard userId={previewUserId ?? user.id} adminView={effectiveRole === 'main_admin' || effectiveRole === 'cto' || effectiveRole === 'ceo'} />;
      case "team_performance":
        return <AdminTeamPerformance />;
      case "comment_moderation":
        return <AdminCommentModeration />;
      case "settings":
        return (
          <div className="space-y-4">
            <h2 className="text-2xl font-bold">Settings</h2>
            <button
              onClick={() => setShowPasswordReset(true)}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
            >
              Reset Password
            </button>
          </div>
        );
      default:
        return <AdminHome />;
    }
  };

  return (
    <>
      <PasswordResetDialog
        open={showPasswordReset}
        userId={user.id}
        mandatory={mustResetPassword}
        onSuccess={() => {
          setShowPasswordReset(false);
          window.location.reload();
        }}
      />
      <div className="flex h-screen bg-slate-50">
        <AdminSidebar
          activeSection={activeSection}
          onSectionChange={setActiveSection}
          onLogout={onLogout}
          userName={previewRole
            ? `Preview: ${PREVIEWABLE_ROLES.find(r => r.value === previewRole)?.label ?? previewRole}`
            : (user?.name || 'Admin')
          }
          userRole={effectiveRole}
          employeeId={user?.employee?.employee_id}
          canAccessSection={canAccessSection}
        />
        <main className="flex-1 overflow-y-auto flex flex-col">
          {/* ── Preview Mode Banner ── only shown to main_admin/CTO */}
          {isSuperAdmin && (
            <div className={`shrink-0 px-6 py-2 flex items-center justify-between border-b text-sm transition-colors ${
              previewRole
                ? 'bg-amber-50 border-amber-200 text-amber-800'
                : 'bg-white border-gray-100 text-gray-400'
            }`}>
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4" />
                {previewRole ? (
                  <span className="font-medium">
                    Previewing as: <strong>{PREVIEWABLE_ROLES.find(r => r.value === previewRole)?.label ?? previewRole}</strong>
                    <span className="ml-2 font-normal opacity-70">— This is a read-only view simulation. Your actual permissions are unchanged.</span>
                  </span>
                ) : (
                  <span>Preview mode — see the dashboard as any role</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {previewRole && (
                  <button
                    onClick={exitPreview}
                    className="flex items-center gap-1 px-3 py-1 rounded-full bg-amber-200 hover:bg-amber-300 text-amber-900 text-xs font-medium transition-colors"
                  >
                    <X className="w-3 h-3" /> Exit Preview
                  </button>
                )}
                <div className="relative">
                  <button
                    onClick={() => setShowRolePicker(p => !p)}
                    className={`flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                      previewRole
                        ? 'bg-amber-200 hover:bg-amber-300 text-amber-900'
                        : 'bg-gray-100 hover:bg-gray-200 text-gray-600'
                    }`}
                  >
                    {previewRole ? 'Switch Role' : 'Preview as role'}
                    <ChevronDown className="w-3 h-3" />
                  </button>
                  {showRolePicker && (
                    <div className="absolute right-0 top-full mt-1 w-56 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-50">
                      {PREVIEWABLE_ROLES.map(r => (
                        <button
                          key={r.value}
                          onClick={() => {
                            setPreviewRole(r.value);
                            setShowRolePicker(false);
                            // Jump to the default section for this role
                            setActiveSection(defaultSectionFor(r.value));
                          }}
                          className={`w-full text-left px-4 py-2 text-sm hover:bg-gray-50 transition-colors ${
                            previewRole === r.value ? 'bg-amber-50 text-amber-800 font-medium' : 'text-gray-700'
                          }`}
                        >
                          {r.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="p-8 flex-1">
            {renderContent()}
          </div>
        </main>
      </div>
    </>
  );
};

export default AdminDashboard;

