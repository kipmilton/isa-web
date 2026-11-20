"""Prepare reviewable companion-app changes without writing outside the workspace."""
from pathlib import Path
import hashlib, json
root = Path('C:/Users/Milton/Desktop/ISA-APP04/ISA-APP01')
out = Path('artifacts/myplug-analytics/mobile')
manifest = []
def put(name, content):
    dest = out / name
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(content, encoding='utf-8')
    existing = root / name
    manifest.append({'path': name, 'before': hashlib.sha256(existing.read_bytes()).hexdigest() if existing.exists() else None})
def change(name, transform):
    source = (root / name).read_text(encoding='utf-8')
    result = transform(source)
    assert result != source, name
    put(name, result)
def replace(source, old, new):
    assert old in source, old
    return source.replace(old, new)
put('src/services/analyticsService.ts', Path('src/services/analyticsService.ts').read_text())
put('src/components/AnalyticsConsent.tsx', Path('src/components/AnalyticsConsent.tsx').read_text())
monitor = Path('src/services/monitoring.ts').read_text()
monitor = monitor.replace("const Sentry = await import('@sentry/react');", "const Sentry = await import('@sentry/capacitor');\n    const ReactSentry = await import('@sentry/react');")
monitor = monitor.replace("'myplug-web@unversioned'", "'myplug-app@1.3.30'")
monitor = monitor.replace('    });\n    window.addEventListener', '    }, ReactSentry.init);\n    window.addEventListener')
put('src/services/monitoring.ts', monitor)
put('src/components/MyPlugAnalytics.tsx', '''import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { FirebaseAnalytics } from '@capacitor-firebase/analytics';
import { analytics, configureNativeAnalytics, initializeAnalytics } from '@/services/analyticsService';
import AnalyticsConsent from './AnalyticsConsent';
import '@/services/monitoring';
const adapter = {
  logEvent: FirebaseAnalytics.logEvent,
  async setEnabled({ enabled }: { enabled: boolean }) {
    await FirebaseAnalytics.setConsent({ type: 'ANALYTICS_STORAGE' as any, status: (enabled ? 'GRANTED' : 'DENIED') as any });
    await FirebaseAnalytics.setEnabled({ enabled });
  },
};
if (Capacitor.isNativePlatform()) configureNativeAnalytics(adapter, Capacitor.getPlatform());
initializeAnalytics();
export default function MyPlugAnalytics() {
  const location = useLocation();
  useEffect(() => {
    const track = () => Capacitor.isNativePlatform() ? analytics.trackScreenView(location.pathname) : analytics.trackPageView(location.pathname);
    track(); window.addEventListener('myplug:analytics-consent', track);
    return () => window.removeEventListener('myplug:analytics-consent', track);
  }, [location.pathname]);
  return <AnalyticsConsent />;
}
''')
change('src/App.tsx', lambda s: 'import MyPlugAnalytics from "@/components/MyPlugAnalytics";\n' + replace(s, '<HashRouter>', '<HashRouter>\n              <MyPlugAnalytics />'))
change('src/components/AskMyPlug.tsx', lambda s: 'import { analytics } from "@/services/analyticsService";\n' + replace(s, 'const rawProds = normalizeProducts(chatResult.products);', 'const rawProds = normalizeProducts(chatResult.products);\n          analytics.trackChatSearch(rawProds.length);\n          analytics.trackRecommendation(rawProds.length);'))
change('src/components/ProductDetail.tsx', lambda s: 'import { analytics } from "@/services/analyticsService";\n' + replace(s, '      setProduct(productResult.data);', '      setProduct(productResult.data);\n      analytics.trackProductView(productResult.data.id);'))
change('src/components/Dashboard.tsx', lambda s: 'import { analytics } from "@/services/analyticsService";\n' + replace(replace(s, '    }, 400);', '    }, 900);'), '      const apply = () => {', '''      if (!backgroundRefresh && currentPage === 1) {
        if (debouncedSearchQuery.trim()) analytics.trackSearch(debouncedSearchQuery, activeCategory, data.length);
        else if (activeCategory !== 'All') analytics.trackSearch('', activeCategory, data.length);
      }
      const apply = () => {'''))
def orders(s):
    a=s.index('  static async addToCart'); b=s.index('  static async updateCartItem',a)
    part=s[a:b].replace('return data;', 'analytics.trackAddToCart(request.product_id, request.quantity);\n      return data;')
    s=s[:a]+part+s[b:]
    s=replace(s, '    // Return complete order with details', '    analytics.trackCheckoutStarted(order.id);\n    // Return complete order with details')
    # Internal checkout cleanup uses the same removal method; do not count it as shopper removal.
    s=replace(s,'static async removeFromCart(cartItemId: string): Promise<void>', 'static async removeFromCart(cartItemId: string, track = true): Promise<void>')
    a=s.index('  static async removeFromCart'); b=s.index('  static async clearCart',a)
    part=s[a:b].replace('const { error }', 'const { data, error }').replace(".eq('id', cartItemId);", ".eq('id', cartItemId).select('product_id,quantity').maybeSingle();").replace('    if (error) throw error;', '    if (error) throw error;\n    if (track && data) analytics.trackRemoveFromCart(data.product_id, data.quantity);')
    s=s[:a]+part+s[b:]
    s=s.replace('this.removeFromCart(item.id)', 'this.removeFromCart(item.id, false)')
    return 'import { analytics } from "@/services/analyticsService";\n'+s
change('src/services/orderService.ts', orders)
change('src/components/AuthSignUp.tsx', lambda s: 'import { analytics } from "@/services/analyticsService";\n' + replace(s, '      // Step 2: OTP is already sent', "      analytics.trackRegistration('email');\n      // Step 2: OTP is already sent"))
change('src/components/payments/PesapalPayModal.tsx', lambda s: 'import { analytics } from "@/services/analyticsService";\n' + replace(s, '  function handleSuccess(txId: string) {', '  function handleSuccess(txId: string) {\n    if (orderId) analytics.trackPurchaseCompleted(orderId);'))
def shopper(s):
    # Preserve the existing Facecard behavioral storage, with consent and bounded non-personal metadata.
    s=replace(s, '    try {\n      const sessionToken =', '''    if (!hasAnalyticsConsent()) return;
    try {
      const safeMetadata = Object.fromEntries(Object.entries(payload.metadata || {}).filter(([key, value]) => ['position', 'price', 'count', 'action'].includes(key) && ['string', 'number', 'boolean'].includes(typeof value)));
      const sessionToken =''')
    return 'import { hasAnalyticsConsent } from "@/services/analyticsService";\n'+replace(s, 'p_metadata: payload.metadata || {},', 'p_metadata: safeMetadata,')
change('src/services/shopperEventService.ts', shopper)
change('android/app/src/main/AndroidManifest.xml', lambda s: replace(s, '        <activity', '''        <meta-data android:name="firebase_analytics_collection_enabled" android:value="false" />
        <meta-data android:name="google_analytics_automatic_screen_reporting_enabled" android:value="false" />
        <meta-data android:name="google_analytics_adid_collection_enabled" android:value="false" />
        <meta-data android:name="io.sentry.auto-init" android:value="false" />
        <activity'''))
change('ios/App/App/Info.plist', lambda s: replace(s, '<dict>', '''<dict>
    <key>FIREBASE_ANALYTICS_COLLECTION_ENABLED</key><false/>
    <key>FirebaseAutomaticScreenReportingEnabled</key><false/>
    <key>GOOGLE_ANALYTICS_IDFA_COLLECTION_ENABLED</key><false/>'''))
change('ios/App/Podfile', lambda s: replace(s, "  pod 'CapacitorApp',", "  pod 'CapacitorFirebaseAnalytics/AnalyticsWithoutAdIdSupport', :path => '../../node_modules/@capacitor-firebase/analytics'\n  pod 'SentryCapacitor', :path => '../../node_modules/@sentry/capacitor'\n  pod 'CapacitorApp',"))
change('vite.config.ts', lambda s: replace(replace(s, 'import path from "path";', 'import path from "path";\nimport { sentryVitePlugin } from "@sentry/vite-plugin";'), '    react(),', "    react(),\n    ...(process.env.SENTRY_AUTH_TOKEN ? [sentryVitePlugin({ org: process.env.SENTRY_ORG, project: process.env.SENTRY_PROJECT, authToken: process.env.SENTRY_AUTH_TOKEN, release: { name: process.env.VITE_APP_RELEASE }, sourcemaps: { filesToDeleteAfterUpload: ['dist/**/*.map'] } })] : []),").replace('sourcemap: false', 'sourcemap: process.env.SENTRY_AUTH_TOKEN ? "hidden" : false'))
put('supabase/migrations/20261114090000_myplug_analytics.sql', Path('supabase/migrations/20261114090000_myplug_analytics.sql').read_text())
(out/'manifest.json').write_text(json.dumps(manifest,indent=2))
print(f'Prepared {len(manifest)} mobile files under {out}')
