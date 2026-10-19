from pathlib import Path
import re, shutil
ROOT=Path(__file__).resolve().parents[1]
APP=Path('C:/Users/Milton/Desktop/ISA-APP04/ISA-APP01')
BASE=ROOT/'artifacts/vendor-data-pricing-20261018'
def change(base,path,fn):
    src=base/path;backup=BASE/('app-before' if base==APP else 'web-before')/path
    backup.parent.mkdir(parents=True,exist_ok=True)
    if not backup.exists():shutil.copy2(src,backup)
    out=BASE/'app'/path if base==APP else src
    out.parent.mkdir(parents=True,exist_ok=True)
    out.write_text(fn(backup.read_text(encoding='utf-8-sig')),encoding='utf-8')
def imports(s,text):
    return s.replace('// @ts-nocheck','// @ts-nocheck\n'+text,1) if s.lstrip().startswith('// @ts-nocheck') else text+'\n'+s
shared=['src/lib/productPricing.ts','src/lib/vendorOrderMetrics.ts','src/hooks/useVendorOrders.ts','src/components/vendor/VendorOrderAlerts.tsx']
for path in shared:
    target=BASE/'app'/path;target.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(ROOT/path,target)

def pricing(s):
    s=imports(s,'import { customerProductPrice } from "@/lib/productPricing";')
    line=re.search(r'  const \[formData, setFormData\].*;',s).group(0)
    s=s.replace(line,line+'\n  const [priceIncludesVat, setPriceIncludesVat] = useState(true);\n  const sellingPrice = customerProductPrice(formData.price, priceIncludesVat);',1)
    s=s.replace('formData.price','sellingPrice').replace('customerProductPrice(sellingPrice,','customerProductPrice(Math.max(0, Number(formData.price) || 0),')
    s=s.replace('value={sellingPrice || ""}','value={formData.price || ""}')
    s=s.replace("value={sellingPrice || ''}","value={formData.price || ''}")
    s=s.replace('  const resetForm = () => {','  const resetForm = () => {\n    setPriceIncludesVat(true);',1)
    s=s.replace('  const handleEdit = (product: Product) => {','  const handleEdit = (product: Product) => {\n    setPriceIncludesVat(true);',1)
    pos=s.index('id="price"');end=s.index('</div>',pos)+len('</div>')
    s=s[:end]+'''
                  <label className="mt-2 flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                    <input type="checkbox" checked={priceIncludesVat} onChange={e => setPriceIncludesVat(e.target.checked)} />
                    This price includes VAT
                  </label>
                  {!priceIncludesVat && <p className="text-xs text-slate-600 dark:text-slate-300">Customer price including 16% VAT: KSh {sellingPrice.toLocaleString()}. Rounded to the nearest shilling.</p>}
'''+s[end:]
    return s
change(ROOT,'src/components/vendor/VendorProductManagement.tsx',pricing)
change(APP,'src/components/VendorProductManagement.tsx',pricing)
change(APP,'src/components/EnhancedCheckoutModal.tsx',lambda s:s.replace('// Match the existing order calculation without a separate tax label.','// Product prices already include VAT; checkout must not add it again.').replace('testWaiver ? subtotal : subtotal + subtotal * 0.16','subtotal'))
def order_service(s):
    s=s.replace('const taxAmount = subtotal * 0.16; // 16% VAT for Kenya','const taxAmount = 0; // Product prices already include VAT.')
    start=s.index('    // Send push notifications and emails',s.index('  static async createOrder'))
    end=s.index('    // Return complete order with details',start)
    return s[:start]+'    // Verified payment settlement queues the customer/vendor confirmations on the server.\n\n'+s[end:]
change(APP,'src/services/orderService.ts',order_service)

def home(s):
    s=imports(s,'''import { useVendorOrders } from "@/hooks/useVendorOrders";
import { vendorOrderMetrics } from "@/lib/vendorOrderMetrics";
import { VendorRecentOrders } from "@/components/vendor/VendorOrderAlerts";''')
    s=s.replace('    productClicks: 0,','    productClicks: null as number | null,\n    performance: null as number | null,',1)
    s=s.replace('const [stats, setStats]', 'const [profileStats, setStats]',1)
    start=s.index('  useEffect(() => {\n    fetchStats();')
    end=s.index('  const formatCurrency',start)
    s=s[:start]+'''  const vendorOrders = useVendorOrders(vendorId);
  const [statsError, setStatsError] = useState('');
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const { data: products, error } = await supabase.from('products').select('rating,review_count').eq('vendor_id',vendorId);
        if (error) throw error;
        const reviews = (products || []).reduce((n,p) => n + Number(p.review_count || 0),0);
        const avgRating = reviews ? (products || []).reduce((n,p) => n + Number(p.rating || 0)*Number(p.review_count || 0),0)/reviews : 0;
        if (active) { setStats({...vendorOrderMetrics(vendorOrders.orders,timeFilter),avgRating,productClicks:null});setStatsError(''); }
      } catch { if(active) setStatsError('Dashboard data could not be refreshed. Please retry.'); }
    })();
    return () => { active = false; };
  }, [vendorId, vendorOrders.data, timeFilter]);

'''+s[end:]
    s=s.replace('  const formatCurrency', '  const stats = {...profileStats,...vendorOrderMetrics(vendorOrders.orders,timeFilter)};\n  const formatCurrency',1)
    s=s.replace('stats.productClicks.toLocaleString()',"stats.productClicks == null ? 'Not tracked' : stats.productClicks.toLocaleString()")
    s=s.replace("{loading ? '...' : stat.value}",'{stat.value}')
    s=re.sub(r'\{[^{}\n]*stats\.productsSold[^{}\n]*%\}',"{stats.performance == null ? '—' : stats.performance + '%'}",s)
    # Replace the simulated performance formula explicitly if present.
    s=re.sub(r'\{Math\.min\([^\n]*\)\}%','{stats.performance == null ? "—" : stats.performance + "%"}',s)
    s=s.replace("{stats.pendingOrders === 0 ? '100%' : '85%'}", "{stats.performance == null ? '—' : stats.performance + '%'}")
    s=s.replace('>Performance</p>', '>Completed orders</p>')
    start=s.index('  return (\n',s.index('  const formatCurrency'))
    s=s[:start]+'''  if (vendorOrders.isPending) return <p className="p-6">Loading dashboard…</p>;
  if (vendorOrders.isError && !vendorOrders.data) return <p role="alert" className="p-6">Orders could not be loaded. <button onClick={() => void vendorOrders.refetch()}>Retry</button></p>;
'''+s[start:]
    start=s.index('<div className=',s.index('  return (\n',s.index('  const formatCurrency')))
    end=s.index('>',start)+1
    s=s[:end]+'''
      {(statsError || vendorOrders.isError) && <p role="alert">{statsError || 'Order data could not be refreshed.'}</p>}
      <VendorRecentOrders vendorId={vendorId} />
'''+s[end:]
    return s
change(ROOT,'src/components/vendor/sections/VendorHome.tsx',home)
change(APP,'src/components/VendorHome.tsx',home)

def sidebar(s):
    s=imports(s,'import { useVendorOrders } from "@/hooks/useVendorOrders";\nimport { awaitingVendor } from "@/lib/vendorOrderMetrics";')
    s=s.replace('  const [orderCount, setOrderCount] = useState<number>(0);','  const { orders } = useVendorOrders(vendorId);\n  const orderCount = orders.filter(awaitingVendor).length;')
    start=s.index('  useEffect(() => {\n    if (!vendorId) return;')
    end=s.index('  const getGreeting',start)
    return s[:start]+s[end:]
change(ROOT,'src/components/vendor/VendorSidebar.tsx',sidebar)

def web_dashboard(s):
    s=imports(s,'import VendorOrderAlerts from "@/components/vendor/VendorOrderAlerts";')
    start=s.index('            <div className="relative ml-auto">')
    end=s.index('          {renderContent()}',start)
    s=s[:start]+'''            <VendorOrderAlerts vendorId={user.id} productNotifications={notifications} onOpenOrders={() => setActiveSection('orders')} onReadProducts={async () => { await Promise.all(notifications.filter(n => !n.read).map(n => ProductService.markNotificationAsRead(n.id))); await fetchNotifications(); }} />
          </div>
'''+s[end:]
    s=s.replace('    fetchNotifications();\n    \n', '    fetchNotifications();\n    const timer = setInterval(fetchNotifications, 15000);\n    \n',1)
    s=s.replace('  }, [user.id, searchParams]);','    return () => clearInterval(timer);\n  }, [user.id, searchParams]);',1)
    return s
change(ROOT,'src/components/vendor/VendorDashboard.tsx',web_dashboard)

def app_dashboard(s):
    s=imports(s,'''import { useVendorOrders } from "@/hooks/useVendorOrders";
import { vendorOrderMetrics, vendorPeriodStart, awaitingVendor } from "@/lib/vendorOrderMetrics";
import VendorOrderAlerts, { VendorRecentOrders } from "@/components/vendor/VendorOrderAlerts";''')
    pos=s.index('  // Time filter for home analytics')
    s=s[:pos]+"  const vendorOrders = useVendorOrders(user?.id);\n  const pendingOrderCount = vendorOrders.orders.filter(awaitingVendor).length;\n"+s[pos:]
    s=s.replace('  }, [user?.id]);\n\n  const fetchVendorStatsAndProducts', '  }, [user?.id, vendorOrders.data]);\n\n  const fetchVendorStatsAndProducts',1)
    start=s.index('      // 2. Fetch paid/completed orders')
    end=s.index('      // Calculate metrics per timeframe',start)
    s=s[:start]+'''      const items = vendorOrders.orders.filter((o:any)=>!['cancelled','refunded','vendor_rejected','failed'].includes(o.status)).flatMap((o: any) => (o.items || []).map((i: any) => ({...i,order_id:o.id,orders:o})));

'''+s[end:]
    s=s.replace('const pending = Array.from(uniqueOrders.values()).filter((o: any) => o.status === "pending").length;', 'const pending = Array.from(uniqueOrders.values()).filter(awaitingVendor).length;')
    s=s.replace('dailyCounts.some(v => v > 0) ? dailyCounts : [8, 12, 10, 15, 14, 18, 16]','dailyCounts')
    s=s.replace('new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()', "vendorPeriodStart('today', now)")
    s=s.replace('new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).getTime()', "vendorPeriodStart('week', now)")
    s=s.replace('new Date(now.getFullYear(), now.getMonth() - 1, now.getDate()).getTime()', "vendorPeriodStart('month', now)")
    s=s.replace('label="Total earnings"','label="Total sales"')
    s=re.sub(r'response: "[0-9.]+ hrs"','response: "Not tracked"',s).replace('rating: 5.0','rating: 0')
    start=s.index('      } else if (activeProducts.length > 0) {',s.index('// 3. Compute Top Product'))
    end=s.index('\n\n    } catch',start)
    s=s[:start]+'      } else { setTopProduct(null); }'+s[end:]
    s=s.replace('  const currentAnalytics = analytics[filter] || analytics.all;', '''  const actualMetrics = vendorOrderMetrics(vendorOrders.orders, filter);
  const currentAnalytics = {...(analytics[filter] || analytics.all), earnings:actualMetrics.totalSales,pending:actualMetrics.pendingOrders,sold:actualMetrics.productsSold};''')
    # Alerts in both top headers, and an Orders badge everywhere the navigation label appears.
    s=s.replace('          {/* Sub-section Main View Container */}', '          <div className="flex justify-end px-4"><VendorOrderAlerts vendorId={user.id} onOpenOrders={() => setActiveSection("orders")} /></div>\n          {/* Sub-section Main View Container */}')
    s=s.replace('          {/* Filter Pills */}', '          <div className="flex justify-end px-4"><VendorOrderAlerts vendorId={user.id} onOpenOrders={() => setActiveSection("orders")} /></div>\n          <div className="px-4"><VendorRecentOrders vendorId={user.id} onOpenOrders={() => setActiveSection("orders")} /></div>\n          {vendorOrders.isError && <p role="alert" className="px-4">Orders could not be refreshed. Please try again.</p>}\n          {/* Filter Pills */}')
    # Current navigation uses inline nav labels; attach the badge next to Orders.
    s=s.replace('{item.label}', '{item.label}{item.id === "orders" && pendingOrderCount > 0 && <span className="ml-2 rounded-full bg-red-600 px-2 text-xs text-white">{pendingOrderCount}</span>}')
    s=s.replace('<span>{label}</span>', '<span>{label}</span>{id === "orders" && pendingOrderCount > 0 && <span className="ml-auto rounded-full bg-red-600 px-2 text-xs text-white">{pendingOrderCount}</span>}')
    start=s.index('{NAV_ITEMS.map(');end=s.index('</nav>',start)
    block=s[start:end].replace('                    {label}','                    {label}{id === "orders" && pendingOrderCount > 0 && <span className="ml-auto rounded-full bg-red-600 px-2 text-xs text-white">{pendingOrderCount}</span>}')
    s=s[:start]+block+s[end:]
    return s
change(APP,'src/components/VendorDashboard.tsx',app_dashboard)
def refresh_orders(s):
    s=imports(s,'import { useVendorOrders } from "@/hooks/useVendorOrders";')
    pos=s.index('  const { toast } = useToast();')
    s=s[:pos]+'''  const liveOrders = useVendorOrders(vendorId);
  useEffect(() => { if (liveOrders.data) void fetchOrders(); }, [liveOrders.data]);
'''+s[pos:]
    return s
change(ROOT,'src/components/vendor/sections/VendorOrders.tsx',refresh_orders)
change(APP,'src/components/VendorOrders.tsx',refresh_orders)
print('Prepared vendor data/pricing fixes; app files staged with backups.')
