import { useState } from "react";
import {
  Home,
  Users,
  Package,
  CreditCard,
  Star,
  Truck,
  Settings,
  Bell,
  Wallet,
  UserCheck,
  MessageSquare,
  TrendingUp,
  RotateCcw,
  Store,
  ShoppingCart,
  Shield,
  Volume2,
  Ticket,
  LogOut,
  ChevronRight,
  MessageCircle,
  UserCog,
  FileText,
  Search,
  MessageSquareText,
  FolderTree,
  CheckSquare,
  Crown,
  BarChart3,
  Brain,
  Clock,
  Users2,
  Banknote,
  Sparkles,
  Percent,
  Mail,
  PhoneCall,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { roleLabel } from "@/lib/adminPermissions";

interface AdminSidebarProps {
  activeSection: string;
  onSectionChange: (section: string) => void;
  onLogout: () => void;
  userName: string;
  userRole?: string;
  employeeId?: string | null;
  canAccessSection?: (section: string) => boolean;
}

type Item = { id: string; label: string; icon: any };
type Group = { title: string; items: Item[] };

const GROUPS: Group[] = [
  {
    title: "Overview",
    items: [
      { id: "home", label: "Dashboard", icon: Home },
      { id: "analytics", label: "Customer Intelligence", icon: BarChart3 },
      { id: "team_performance", label: "Team Performance", icon: TrendingUp },
      { id: "employees", label: "Employees", icon: Users2 },
    ],
  },
  {
    title: "Growth",
    items: [
      { id: "vendor_manager", label: "Vendor Manager", icon: UserCheck },
      { id: "marketing_manager", label: "Marketing Manager", icon: BarChart3 },
      { id: "promotions", label: "Promotions", icon: Sparkles },
      { id: "marketing_email", label: "Marketing Email", icon: Mail },
      { id: "waitlist", label: "Waitlist", icon: Clock },
      { id: "trending-posts", label: "Trending Posts", icon: TrendingUp },
      { id: "style-quiz", label: "Style Quiz", icon: Star },
    ],
  },
  {
    title: "Marketplace",
    items: [
      { id: "vendors", label: "Vendors", icon: Store },
      { id: "users", label: "Users", icon: Users },
      { id: "orders", label: "Orders", icon: ShoppingCart },
      { id: "products", label: "Products", icon: Package },
      { id: "product_approvals", label: "Product Approvals", icon: CheckSquare },
      { id: "categories", label: "Categories", icon: FolderTree },
      { id: "sku_search", label: "SKU Search", icon: Search },
      { id: "returns", label: "Item Returns", icon: RotateCcw },
      { id: "deliveries", label: "Deliveries", icon: Truck },
      { id: "delivery", label: "Pickup Locations", icon: Truck },
    ],
  },
  {
    title: "Finance",
    items: [
      { id: "withdrawal_requests", label: "Withdrawal Requests", icon: Banknote },
      { id: "payments", label: "Payments", icon: CreditCard },
      { id: "commissions", label: "Commission Rates", icon: Percent },
      { id: "subscriptions", label: "Subscriptions", icon: CreditCard },
      { id: "subscription_management", label: "Vendor Plans", icon: Crown },
      { id: "loyalty", label: "Loyalty Program", icon: Wallet },
    ],
  },
  {
    title: "Support",
    items: [
      { id: "customer-contacts", label: "Customer Contacts", icon: PhoneCall },
      { id: "vendor-contacts", label: "Vendor Contacts", icon: Mail },
      { id: "customer-support", label: "Customer Support", icon: MessageCircle },
      { id: "tickets", label: "Support Tickets", icon: Ticket },
      { id: "conversations", label: "AI Conversations", icon: MessageSquareText },
      { id: "moderation", label: "Chat Moderation", icon: Shield },
      { id: "comment_moderation", label: "Comment Moderation", icon: MessageSquare },
    ],
  },
  {
    title: "Content & Docs",
    items: [
      { id: "vendor_guidelines", label: "Vendor Guidelines", icon: FileText },
      { id: "legal_documents", label: "Legal Documents", icon: FileText },
      { id: "training", label: "Training Modules", icon: Users },
    ],
  },
  {
    title: "System",
    items: [
      { id: "roles", label: "Admin Roles", icon: Shield },
      { id: "admin_management", label: "Admin Management", icon: UserCog },
      { id: "ai_settings", label: "AI Settings", icon: Brain },
      { id: "notifications", label: "Notifications", icon: Bell },
      { id: "manage-sounds", label: "Manage Sounds", icon: Volume2 },
      { id: "settings", label: "Settings", icon: Settings },
    ],
  },
];

export function AdminSidebar({
  activeSection,
  onSectionChange,
  onLogout,
  userName,
  userRole,
  employeeId,
  canAccessSection,
}: AdminSidebarProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);

  const groups = GROUPS
    .map((g) => ({
      ...g,
      items: g.items.filter((i) => !canAccessSection || canAccessSection(i.id)),
    }))
    .filter((g) => g.items.length > 0);

  const initials = (userName || "A")
    .split(" ")
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div
      className={cn(
        "h-screen bg-slate-900 text-slate-200 flex flex-col transition-all duration-300 border-r border-slate-800",
        isCollapsed ? "w-[68px]" : "w-64"
      )}
    >
      {/* Header */}
      <div className="p-4 border-b border-slate-800">
        <div className="flex items-center gap-3">
          {!isCollapsed && (
            <>
              <div className="h-10 w-10 shrink-0 rounded-xl bg-gradient-to-br from-orange-500 to-rose-500 flex items-center justify-center text-white text-sm font-semibold">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-white truncate">{userName}</p>
                <p className="text-[11px] text-orange-300/90 truncate">{roleLabel(userRole)}</p>
                {employeeId && (
                  <p className="text-[10px] text-slate-500 truncate">{employeeId}</p>
                )}
              </div>
            </>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="ml-auto text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <ChevronRight
              className={cn("h-4 w-4 transition-transform", isCollapsed ? "rotate-0" : "rotate-180")}
            />
          </Button>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {groups.map((group) => (
          <div key={group.title} className="space-y-1">
            {!isCollapsed && (
              <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                {group.title}
              </p>
            )}
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;

              return (
                <button
                  key={item.id}
                  title={isCollapsed ? item.label : undefined}
                  onClick={() => onSectionChange(item.id)}
                  className={cn(
                    "w-full flex items-center rounded-lg h-9 px-3 text-sm transition-colors relative",
                    isActive
                      ? "bg-slate-800 text-white font-medium"
                      : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-100",
                    isCollapsed && "justify-center px-0"
                  )}
                >
                  {isActive && (
                    <span className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r bg-orange-500" />
                  )}
                  <Icon className={cn("h-4 w-4 shrink-0", !isCollapsed && "mr-3", isActive && "text-orange-400")} />
                  {!isCollapsed && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Logout */}
      <div className="p-3 border-t border-slate-800">
        <button
          onClick={onLogout}
          className={cn(
            "w-full flex items-center rounded-lg h-9 px-3 text-sm text-slate-400 hover:bg-red-500/10 hover:text-red-400 transition-colors",
            isCollapsed && "justify-center px-0"
          )}
        >
          <LogOut className={cn("h-4 w-4 shrink-0", !isCollapsed && "mr-3")} />
          {!isCollapsed && <span>Sign out</span>}
        </button>
      </div>
    </div>
  );
}

export default AdminSidebar;

