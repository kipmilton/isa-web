import { useState } from "react";
import { Eye, X, ChevronDown } from "lucide-react";
import { AdminSidebar } from "./AdminSidebar";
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
import AdminRoles from "./sections/AdminRoles";
import AdminTraining from "./sections/AdminTraining";
import AdminNotifications from "./sections/AdminNotifications";
import AdminCustomerSupport from "./sections/AdminCustomerSupport";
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
  const isSuperAdmin = adminRole?.role === 'main_admin' || adminRole?.role === 'cto';

  // Preview mode — lets main_admin/CTO simulate any role's view
  // purely cosmetic: no real permissions are changed
  const [previewRole, setPreviewRole] = useState<string | null>(null);
  const [showRolePicker, setShowRolePicker] = useState(false);

  // Effective role: use preview override when active, otherwise real role
  const effectiveRole = previewRole ?? adminRole?.role;

  const defaultSectionForRole = () => {
    const role = effectiveRole;
    if (role === 'vendor_manager') return 'vendor_manager';
    if (role === 'digital_marketing_manager') return 'marketing_manager';
    if (role === 'vendor_admin') return 'vendors';
    if (role === 'customer_service_admin') return 'customer_support';
    if (role === 'order_admin') return 'orders';
    return 'home';
  };

  const [activeSection, setActiveSection] = useState(defaultSectionForRole());

  const exitPreview = () => {
    setPreviewRole(null);
    setShowRolePicker(false);
    // Reset to default landing section for the real role
    const realDefault = adminRole?.role === 'vendor_manager' ? 'vendor_manager'
      : adminRole?.role === 'digital_marketing_manager' ? 'marketing_manager'
      : 'home';
    setActiveSection(realDefault);
  };

  const PREVIEWABLE_ROLES = [
    { value: 'ceo',                       label: 'CEO & Co-Founder' },
    { value: 'vendor_manager',            label: 'Vendor Manager' },
    { value: 'digital_marketing_manager', label: 'Social Media Manager' },
    { value: 'vendor_admin',              label: 'Vendor Admin' },
    { value: 'customer_service_admin',    label: 'Customer Service Admin' },
    { value: 'order_admin',              label: 'Order Admin' },
  ];

  const [showPasswordReset, setShowPasswordReset] = useState(mustResetPassword || false);

  // Filter sections based on role (uses effectiveRole so preview mode works)
  const canAccessSection = (section: string) => {
    // main_admin and cto always have full access (unless previewing)
    if (!previewRole && (adminRole?.role === 'main_admin' || adminRole?.role === 'cto')) return true;

    const rolePermissions: Record<string, string[]> = {
      // Executive roles (CEO/CTO see overview data)
      'ceo': [
        'home', 'employees', 'team_performance', 'orders', 'payments', 'vendors', 'users',
        'subscriptions', 'loyalty', 'waitlist', 'settings',
      ],
      // Operational roles (no overview access, landing is their primary work screen)
      'vendor_admin': ['vendors', 'products', 'tickets', 'vendor_guidelines', 'sku_search', 'orders', 'returns', 'training', 'settings'],
      'customer_service_admin': ['vendors', 'tickets', 'customer_support', 'returns', 'moderation'],
      'order_admin': ['orders', 'products', 'returns', 'sku_search', 'moderation'],
      'vendor_manager': ['vendors', 'products', 'tickets', 'vendor_guidelines', 'sku_search', 'orders', 'returns', 'training', 'settings', 'vendor_manager', 'product_approvals', 'waitlist'],
      'digital_marketing_manager': ['marketing_manager', 'waitlist', 'style-quiz', 'customer-support', 'trending-posts', 'settings'],
    };

    return rolePermissions[effectiveRole]?.includes(section) || false;
  };

  const renderContent = () => {
    switch (activeSection) {
      case "home":
        return <AdminHome />;
      case "employees":
        return <EmployeeManagement currentUserId={user.id} adminRole={adminRole} />;
      case "users":
        return <AdminUsers />;
      case "vendors":
        return <AdminVendors adminRole={adminRole} />;
      case "orders":
        return <AdminOrders />;
      case "products":
        return <AdminProducts />;
      case "sku_search":
        return <AdminSKUSearch />;
      case "conversations":
        return <AdminConversations />;
      case "payments":
        return <AdminPayments />;
      case "loyalty":
        return <AdminLoyalty />;
      case "subscriptions":
        return <AdminSubscriptions />;
      case "style-quiz":
        return <AdminStyleQuiz />;
      case "returns":
        return <AdminReturns />;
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
      case "trending-posts":
        return <AdminTrendingPosts />;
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
        return <VendorManagerDashboard userId={user.id} adminView={effectiveRole === 'main_admin' || effectiveRole === 'cto' || effectiveRole === 'ceo'} />;
      case "marketing_manager":
        return <MarketingManagerDashboard userId={user.id} adminView={effectiveRole === 'main_admin' || effectiveRole === 'cto' || effectiveRole === 'ceo'} />;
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
      <div className="flex h-screen bg-gray-50">
        <AdminSidebar
          activeSection={activeSection}
          onSectionChange={setActiveSection}
          onLogout={onLogout}
          userName={previewRole
            ? `Preview: ${PREVIEWABLE_ROLES.find(r => r.value === previewRole)?.label ?? previewRole}`
            : (user?.name || 'Admin')
          }
          userRole={effectiveRole}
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
                            setActiveSection(
                              r.value === 'vendor_manager' ? 'vendor_manager'
                              : r.value === 'digital_marketing_manager' ? 'marketing_manager'
                              : 'home'
                            );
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
