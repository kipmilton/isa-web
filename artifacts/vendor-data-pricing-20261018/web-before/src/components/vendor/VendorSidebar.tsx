import { useState, useEffect } from "react";
import { 
  Home, 
  Package, 
  ShoppingCart, 
  Store, 
  CreditCard, 
  Star, 
  Wallet, 
  Settings,
  User,
  ChevronRight,
  ChevronDown,
  LogOut,
  X,
  Crown,
  Building,
  MessageCircle,
  Upload,
  BookOpen,
  MapPin,
  FileSignature,
  BarChart3
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";

interface VendorSidebarProps {
  activeSection: string;
  onSectionChange: (section: string) => void;
  onLogout: () => void;
  userName: string;
  vendorId?: string;
  isMobile?: boolean;
}

const VendorSidebar = ({ 
  activeSection, 
  onSectionChange, 
  onLogout, 
  userName, 
  vendorId, 
  isMobile = false 
}: VendorSidebarProps) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [settingsExpanded, setSettingsExpanded] = useState(false);
  const [orderCount, setOrderCount] = useState<number>(0);

  // Exact ordered list requested by user
  const menuItems = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'orders', label: 'Orders', icon: ShoppingCart },
    { id: 'store', label: 'My Store', icon: Store },
    { id: 'products', label: 'Products', icon: Package },
    { id: 'import', label: 'Import Products', icon: Upload },
    { id: 'reviews', label: 'Customer Reviews', icon: Star },
    { id: 'pickup', label: 'Pickup Location', icon: MapPin },
    { id: 'returns', label: 'Returns', icon: Package },
    { id: 'wallet', label: 'Wallet', icon: Wallet },
    { id: 'support', label: 'Customer Support', icon: MessageCircle },
    { id: 'subscription', label: 'Subscription', icon: Crown },
    { id: 'guide', label: 'Vendor Guide', icon: BookOpen },
    { id: 'agreement', label: 'Vendor Agreement', icon: FileSignature },
    { id: 'analytics', label: 'Analytics', icon: BarChart3, isComingSoon: true },
  ];

  const settingsSubItems = [
    { id: 'settings-account', label: 'Account', icon: User },
    { id: 'settings-payout', label: 'Payout', icon: Building },
    { id: 'settings-billing', label: 'Billing', icon: CreditCard },
  ];

  const isSettingsActive = activeSection.startsWith('settings-');
  const isSettingsExpanded = settingsExpanded || isSettingsActive;

  useEffect(() => {
    if (!vendorId) return;

    const fetchOrderCount = async () => {
      try {
        const { data, error } = await supabase
          .from('orders')
          .select(`
            id,
            status,
            order_items!inner (
              id,
              products!inner (
                vendor_id
              )
            )
          `)
          .eq('order_items.products.vendor_id', vendorId)
          .in('payment_status', ['completed', 'paid'])
          .not('status', 'in', '("delivered","cancelled","failed")');

        if (!error && data) {
          const uniqueOrders = new Set(data.map((o: any) => o.id));
          setOrderCount(uniqueOrders.size);
        }
      } catch (err) {
        console.error('Error fetching vendor order badge count:', err);
      }
    };

    fetchOrderCount();
    const interval = setInterval(fetchOrderCount, 30000);
    return () => clearInterval(interval);
  }, [vendorId]);

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  return (
    <div className={cn(
      "h-screen max-h-screen overflow-y-auto bg-white border-r border-gray-200 flex flex-col transition-all duration-300",
      isMobile ? "w-full sm:w-64" : isCollapsed ? "w-16" : "w-64"
    )}>
      {/* Header */}
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center justify-between">
          {(!isCollapsed || isMobile) && (
            <div className="flex-1 min-w-0">
              <h2 className="text-sm font-semibold text-gray-900 leading-tight">
                {getGreeting()},
              </h2>
              <p className="text-sm text-gray-600 truncate font-medium">{userName}</p>
            </div>
          )}
          <div className="flex items-center gap-2">
            {isMobile && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => onSectionChange(activeSection)}
                className="text-gray-600"
              >
                <X className="w-4 h-4" />
              </Button>
            )}
            {!isMobile && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setIsCollapsed(!isCollapsed)}
                className="ml-auto"
              >
                <ChevronRight className={cn(
                  "h-4 w-4 transition-transform",
                  isCollapsed ? "rotate-0" : "rotate-180"
                )} />
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-3 space-y-1.5">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          
          return (
            <Button
              key={item.id}
              variant={isActive ? "default" : "ghost"}
              className={cn(
                "w-full justify-start h-9 px-3 text-sm font-normal",
                isActive && "bg-gray-900 text-white hover:bg-black font-medium",
                !isActive && "text-gray-700 hover:bg-gray-100",
                !isMobile && isCollapsed && "px-2 justify-center"
              )}
              onClick={() => onSectionChange(item.id)}
            >
              <div className="flex items-center w-full min-w-0">
                <Icon className={cn("h-4 w-4 shrink-0", (!isCollapsed || isMobile) && "mr-3")} />
                {(!isCollapsed || isMobile) && (
                  <span className="truncate flex-1 text-left">{item.label}</span>
                )}
                {(!isCollapsed || isMobile) && item.id === 'orders' && orderCount > 0 && (
                  <span className="ml-auto inline-flex items-center justify-center px-1.5 py-0.5 text-xs font-semibold text-white bg-red-600 rounded-full">
                    {orderCount}
                  </span>
                )}
                {(!isCollapsed || isMobile) && item.isComingSoon && (
                  <span className="ml-auto text-[10px] text-gray-400 font-normal">
                    Soon
                  </span>
                )}
              </div>
            </Button>
          );
        })}

        {/* Settings Section */}
        <div className="space-y-1 pt-1 border-t border-gray-100">
          <Button
            variant={isSettingsActive ? "default" : "ghost"}
            className={cn(
              "w-full justify-between h-9 px-3 text-sm font-normal",
              isSettingsActive && "bg-gray-900 text-white hover:bg-black font-medium",
              !isSettingsActive && "text-gray-700 hover:bg-gray-100",
              !isMobile && isCollapsed && "px-2 justify-center"
            )}
            onClick={() => {
              if (isCollapsed && !isMobile) {
                onSectionChange('settings-account');
              } else {
                setSettingsExpanded(!settingsExpanded);
                if (!isSettingsActive) {
                  onSectionChange('settings-account');
                }
              }
            }}
          >
            <div className="flex items-center min-w-0">
              <Settings className={cn("h-4 w-4 shrink-0", (!isCollapsed || isMobile) && "mr-3")} />
              {(!isCollapsed || isMobile) && <span>Settings</span>}
            </div>
            {(!isCollapsed || isMobile) && (
              <ChevronDown className={cn(
                "h-4 w-4 transition-transform text-gray-400",
                isSettingsExpanded ? "rotate-180" : "rotate-0"
              )} />
            )}
          </Button>

          {/* Settings Sub-items */}
          {isSettingsExpanded && (!isCollapsed || isMobile) && (
            <div className="ml-4 space-y-1 pt-1">
              {settingsSubItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                
                return (
                  <Button
                    key={item.id}
                    variant={isActive ? "default" : "ghost"}
                    className={cn(
                      "w-full justify-start h-8 px-3 text-xs",
                      isActive && "bg-gray-900 text-white hover:bg-black font-medium",
                      !isActive && "text-gray-600 hover:bg-gray-100"
                    )}
                    onClick={() => onSectionChange(item.id)}
                  >
                    <Icon className="h-3 w-3 mr-2 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Button>
                );
              })}
            </div>
          )}
        </div>
      </nav>

      {/* Logout */}
      <div className="p-3 border-t border-gray-200">
        <Button
          variant="ghost"
          className={cn(
            "w-full justify-start h-9 px-3 text-sm text-red-600 hover:bg-red-50 hover:text-red-700",
            !isMobile && isCollapsed && "px-2 justify-center"
          )}
          onClick={onLogout}
        >
          <LogOut className={cn("h-4 w-4", (!isCollapsed || isMobile) && "mr-3")} />
          {(!isCollapsed || isMobile) && <span>Logout</span>}
        </Button>
      </div>
    </div>
  );
};

export default VendorSidebar;