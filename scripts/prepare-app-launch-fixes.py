from pathlib import Path
import shutil

ROOT = Path(__file__).resolve().parents[1]
APP = Path('C:/Users/Milton/Desktop/ISA-APP04/ISA-APP01')
STAGE = ROOT / 'artifacts/launch-20261018/app'
BACKUP = ROOT / 'artifacts/launch-20261018/app-before'

def edit(path, transform):
    source = APP / path
    target = STAGE / path
    target.parent.mkdir(parents=True, exist_ok=True)
    backup = BACKUP / path
    backup.parent.mkdir(parents=True, exist_ok=True)
    if not backup.exists():
        shutil.copy2(source, backup)
    target.write_text(transform(backup.read_text(encoding='utf-8-sig')), encoding='utf-8')

def copy_web(path):
    target = STAGE / path
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes((ROOT / path).read_bytes())

for path in ['src/lib/deliveryHours.ts', 'src/hooks/useVendorAcceptance.ts',
             'src/components/checkout/DeliveryHoursNotice.tsx',
             'supabase/migrations/20261017160000_align_admin_order_update_access.sql',
             'supabase/migrations/20261017180000_accept_orders_before_courier_validation.sql',
             'supabase/migrations/20261018090000_vendor_acceptance_hours.sql']:
    copy_web(path)

for name in ['little-cab-book/index.ts', 'little-cab-worker/index.ts',
             '_shared/littleCab/automation.ts', '_shared/littleCab/client.ts',
             '_shared/littleCab/contracts.ts', '_shared/littleCab/http.ts',
             '_shared/littleCab/payment.ts', '_shared/littleCab/paymentAmount.ts',
             '_shared/littleCab/settlement.ts']:
    path = 'supabase/functions/' + name
    if (APP / path).exists():
        edit(path, lambda s, path=path: (ROOT / path).read_text(encoding='utf-8-sig'))
    else:
        copy_web(path)

# Keep future app deployments from restoring the legacy payment/booking flow.
for source in (ROOT / 'supabase/functions/myplug-pay').rglob('*'):
    if source.is_file():
        path = str(source.relative_to(ROOT)).replace('\\', '/')
        if (APP / path).exists():
            edit(path, lambda s, path=path: (ROOT / path).read_text(encoding='utf-8-sig'))
        else:
            copy_web(path)
for path in ['supabase/functions/_shared/littleCab/deliveryHours.ts', 'supabase/functions/website-order-notifications/index.ts']:
    if (APP / path).exists():
        edit(path, lambda s, path=path: (ROOT / path).read_text(encoding='utf-8-sig'))
    else:
        copy_web(path)

def vendor_detail(s):
    s = 'import { useVendorAcceptance } from "@/hooks/useVendorAcceptance";\n' + s
    s = s.replace('  const { toast } = useToast();', '  const { toast } = useToast();\n  const acceptance = useVendorAcceptance();')
    s = s.replace('  const handleAcceptOrder = async () => {', '  const handleAcceptOrder = async () => {\n    if (!acceptance.canAccept) return;')
    s = s.replace('disabled={acting}\n            onClick={handleAcceptOrder}', 'disabled={acting || !acceptance.canAccept}\n            title={acceptance.reason}\n            onClick={handleAcceptOrder}')
    s = s.replace('      {/* Action Bar */}', '      {!acceptance.canAccept && <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{acceptance.reason}</p>}\n      {/* Action Bar */}')
    s = s.replace('Order accepted. Delivery will be arranged automatically.', 'Start packaging. MyPlug will arrange delivery and follow up if a courier cannot be booked.')
    return s
edit('src/components/vendor/VendorOrderDetail.tsx', vendor_detail)
def delivery_service(s):
    start=s.index('  async acceptVendorOrder(')
    end=s.index('  async getDeliveriesForOrder', start)
    block=s[start:end].replace('    if (error) throw error;', '''    if (error) {
      let message = error.message;
      try {
        const details = await (error as any).context?.clone().json();
        if (typeof details?.error === 'string') message = details.error;
      } catch { /* Preserve network/auth errors. */ }
      throw new Error(message);
    }''',1)
    return s[:start]+block+s[end:]
edit('src/services/deliveryService.ts', delivery_service)
edit('src/components/EnhancedCheckoutModal.tsx', lambda s: 'import DeliveryHoursNotice from "@/components/checkout/DeliveryHoursNotice";\n' + s.replace('          {/* Close Header */}', '          <DeliveryHoursNotice />\n          {/* Close Header */}'))

def auth_app(s):
    s = s.replace('const NativeAppUrlHandler = () => {', 'const LegacyNativeAppUrlHandler = () => {', 1)
    start = s.index('const LegacyNativeAppUrlHandler = () => {')
    end = s.index('const ProtectedRoute =', start)
    s = s[:start] + s[end:]
    start = s.index('const AuthCallbackPage = () => {')
    end = s.index('const VendorProductManagementWrapper', start)
    s = s[:start] + s[end:]
    return 'import NativeAppUrlHandler from "@/components/NativeAuthReturnHandler";\nimport AuthCallbackPage from "@/components/AuthCallbackPage";\n' + s
edit('src/App.tsx', auth_app)

def client(s):
    s = 'import { captureBrowserOAuthReturn } from "@/lib/oauthReturn";\n' + s
    s = s.replace('export const supabase = createClient', 'captureBrowserOAuthReturn();\n\nexport const supabase = createClient')
    return s.replace('detectSessionInUrl: true,', "detectSessionInUrl: false,\n    flowType: 'pkce',")
edit('src/integrations/supabase/client.ts', client)

def auth_hook(s):
    s = s.replace('useEffect, useState, ReactNode', 'useEffect, useState, useRef, ReactNode')
    s = s.replace('  const [user, setUser]', '  const authRevision = useRef(0);\n  const [user, setUser]', 1)
    s = s.replace('(event, session) => {', '(event, session) => {\n        authRevision.current += 1;', 1)
    s = s.replace('        setSession(session);', "        setUserProfile(current => current?.id === session?.user?.id ? current : null);\n        if (session?.user && (event === 'SIGNED_IN' || event === 'INITIAL_SESSION')) setLoading(true);\n        setSession(session);", 1)
    s = s.replace('    supabase.auth.getSession().then(async', '    const initialRevision = authRevision.current;\n    supabase.auth.getSession().then(async', 1)
    s = s.replace("      console.log('AuthProvider: Initial session result'", "      if (authRevision.current !== initialRevision) return;\n      console.log('AuthProvider: Initial session result'", 1)
    s = s.replace('const { error: profileError } = await supabase', 'const { data: existingProfile, error: profileError } = await supabase', 1)
    s = s.replace("if (profileError && profileError.code === 'PGRST116')", 'if (!profileError && !existingProfile)', 1)
    s = s.replace('(!user || userProfile !== null)', '(!user || userProfile?.id === user.id)')
    s = s.replace('redirectTo: `${window.location.origin}/`,', 'redirectTo: `${window.location.origin}/?auth_callback=1`,')
    s = s.replace("if (data?.url) {\n          await Browser.open", "if (!data?.url) return { error: { message: 'The sign-in provider did not return a login URL. Please try again.' } };\n        if (data?.url) {\n          await Browser.open")
    return s
edit('src/hooks/useAuth.tsx', auth_hook)
for path in ['src/components/AuthSignIn.tsx', 'src/components/AuthWelcome.tsx']:
    edit(path, lambda s: s.replace("title: 'Google Sign In Failed'", "title: 'Sign In Failed'"))

def index(s):
    s = s.replace('userProfile, signInWithOtp,', 'userProfile, refreshUserProfile, signInWithOtp,', 1)
    start = s.index('      if (!profile) {')
    end = s.index('      setRoleVerificationFailed(false);', start)
    s = s[:start] + '''      if (!profile) {
        setRoleVerificationFailed(true);
        setIsResolvingRoleRoute(false);
        resolvingUserIdRef.current = null;
        return;
      }

''' + s[end:]
    # Keep a failed profile request from cycling between the preloader and sign-in.
    marker = '  return (\n'
    point = s.rfind(marker)
    if point < 0:
        raise RuntimeError('Index return not found')
    s = s[:point] + '''  if (roleVerificationFailed && authUser && !authLoading && !userProfile) {
    return <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-6">
      <p>You're signed in, but your profile could not be loaded.</p>
      <button className="rounded-lg bg-orange-500 px-4 py-2 text-white" onClick={() => void refreshUserProfile()}>Retry loading profile</button>
    </div>;
  }

''' + s[point:]
    return s
edit('src/pages/Index.tsx', index)
print('Prepared app edits and backups in artifacts/launch-20261018')
