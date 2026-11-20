import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
const stage='artifacts/customer-intelligence/mobile/';
const read=p=>readFileSync(p,'utf8').replaceAll('\r\n','\n');
const save=(p,s)=>{mkdirSync(dirname(p),{recursive:true});writeFileSync(p,s);};
const replace=(s,a,b)=>{if(!s.includes(a)){if(s.includes(b))return s;throw Error('Patch context missing: '+a.slice(0,100));}return s.replace(a,b);};
for(const p of ['src/services/analyticsService.ts','src/services/recommendationService.ts','src/components/TrackedProduct.tsx','src/components/RecommendationRail.tsx','src/components/AnalyticsConsent.tsx','supabase/migrations/20261115090000_customer_intelligence.sql'])save(stage+p,read(p));

// Instrument successful persisted operations centrally, preserving existing shopping behavior.
let p='src/services/orderService.ts',s=read(p);
s=replace(s,"  static async removeFromWishlist(userId: string, productId: string)","  static async removeFromWishlist(userId: string, productId: string)");
let i=s.indexOf('  static async addToWishlist('),j=s.indexOf('  static async removeFromWishlist(',i);
let part=s.slice(i,j);part=replace(part,"      throw new Error(error.message);\n    }\n  }","      throw new Error(error.message);\n    }\n    analytics.trackWishlistAdded(item.product_id);\n  }");s=s.slice(0,i)+part+s.slice(j);
i=s.indexOf('  static async removeFromWishlist(');part=s.slice(i);part=replace(part,"      throw new Error(error.message);\n    }\n  }","      throw new Error(error.message);\n    }\n    analytics.trackWishlistRemoved(productId);\n  }");s=s.slice(0,i)+part;save(p,s);

p=stage+'src/services/orderService.ts';s=read(p);
i=s.indexOf('  static async addToWishlist(');j=s.indexOf('  static async removeFromWishlist(',i);part=s.slice(i,j);part=replace(part,'    if (error) throw error;\n    return data;','    if (error) throw error;\n    analytics.trackWishlistAdded(product.product_id);\n    return data;');s=s.slice(0,i)+part+s.slice(j);
i=s.indexOf('  static async removeFromWishlist(');j=s.indexOf('  // Order Management',i);part=s.slice(i,j);part=replace(part,'    if (error) throw error;','    if (error) throw error;\n    analytics.trackWishlistRemoved(productId);');s=s.slice(0,i)+part+s.slice(j);save(p,s);

// Add the real server-backed recommendation rail to both storefronts.
p='src/pages/ShopDashboard.tsx';s=read(p);
s=replace(s,'import { analytics }','import RecommendationRail from "@/components/RecommendationRail";\nimport { analytics }');
s=replace(s,'      {/* Header */}','      <RecommendationRail onSelect={product => navigate(getProductPath(product))} />\n      {/* Header */}');
s=s.replaceAll('onClick={() => navigate(getProductPath(prod))}','onClick={() => { analytics.trackProductClick(prod.id); navigate(getProductPath(prod)); }}');
s=s.replaceAll('onClick={() => navigate(getProductPath(product))}','onClick={() => { analytics.trackProductClick(product.id); navigate(getProductPath(product)); }}');save(p,s);

p=stage+'src/components/Dashboard.tsx';s=read(p);
s=replace(s,'import { analytics }','import RecommendationRail from "@/components/RecommendationRail";\nimport { analytics }');
// Replace the existing locally sorted recommendation section; keep the catalog and shopping modals.
i=s.indexOf('      {/* --- Recommended For You Section');j=s.indexOf('\n      {/*',i+12);
if(i<0||j<0)throw Error('Recommendation section boundary missing');
s=s.slice(0,i)+'      {!isVendor && <RecommendationRail onSelect={product => setSelectedProduct(product)} />}\n'+s.slice(j);
s=s.replaceAll('onClick={() => setSelectedProduct(p)}','onClick={() => { analytics.trackProductClick(p.id); setSelectedProduct(p); }}');save(p,s);

// Legacy component calls now use the consented unified transport and never accept customer identity.
p=stage+'src/services/customerBehaviorService.ts';s=read(p);
s='import { analytics, hasAnalyticsConsent } from "@/services/analyticsService";\nimport { getRecommendations } from "@/services/recommendationService";\n'+s;
i=s.indexOf('    try {',s.indexOf('static async trackInteraction('));j=s.indexOf('\n  // Get popular products',i);
s=s.slice(0,i)+`    if (!hasAnalyticsConsent()) return { data: null, error: null };
    if (interactionType === 'view') analytics.trackProductView(productId);
    if (interactionType === 'like') analytics.trackWishlistAdded(productId);
    if (interactionType === 'unlike') analytics.trackWishlistRemoved(productId);
    if (interactionType === 'add_to_cart') analytics.trackAddToCart(productId);
    // Purchases are emitted only by the verified payment flow, never arbitrary interaction metadata.
    return { data: null, error: null };
  }
`+s.slice(j);
s=s.replace("'view' | 'like' | 'add_to_cart'", "'view' | 'like' | 'unlike' | 'add_to_cart'");
for(const [name,next] of [['getPopularProducts','  // Get trending products'],['getTrendingProducts','  // Get personalized recommendations'],['getUserRecommendations','  // Get recently viewed products']]){
 i=s.indexOf('    try {',s.indexOf('static async '+name));j=s.indexOf(next,i);
 s=s.slice(0,i)+`    try {
      const result = await getRecommendations(limit);
      return { data: result.items.map(item => item.product) as unknown as Product[], error: null };
    } catch (error) { return { data: [], error }; }
  }

`+s.slice(j);
}save(p,s);

p=stage+'src/components/ProductCard.tsx';s=read(p);
s=replace(s,'import { CustomerBehaviorService } from "@/services/customerBehaviorService";','import { analytics } from "@/services/analyticsService";\nimport TrackedProduct from "@/components/TrackedProduct";');
s=replace(s,"    if (user) {\n      // Track vendor product view\n      CustomerBehaviorService.trackInteraction(user.id, product.id, 'view');\n    }",'    // Product impressions are recorded after visibility; detail views are separate.');
s=replace(s,"      // Track the interaction\n      await CustomerBehaviorService.trackInteraction(user.id, product.id, 'add_to_cart', {\n        quantity: quantity\n      });\n",'');
s=replace(s,"      // Track the interaction\n      await CustomerBehaviorService.trackInteraction(\n        user.id, \n        product.id, \n        newLikeState ? 'like' : 'like'\n      );",'      // Persist first; OrderService records the successful add or remove exactly once.');
s=replace(s,'      // Call parent handler if provided\n      if (onToggleLike) {\n        onToggleLike(product);\n      }','      // Parent flows persist through OrderService; otherwise persist here.\n      if (onToggleLike) {\n        await onToggleLike(product);\n      } else if (newLikeState) {\n        await OrderService.addToWishlist(user.id, { product_id: product.id, product_name: product.name, product_category: product.category });\n      } else {\n        await OrderService.removeFromWishlist(user.id, product.id);\n      }');
s=replace(s,'    <Card className="group relative','    <TrackedProduct id={product.id}><Card className="group relative');
s=replace(s,'    </Card>\n  );\n};','    </Card></TrackedProduct>\n  );\n};');
s=s.replaceAll('onClick={() => navigate(`/product/${product.id}`)}','onClick={() => { analytics.trackProductClick(product.id); navigate(`/product/${product.id}`); }}');
s=s.replaceAll('onClick={() => setShowViewModal(true)}','onClick={() => { analytics.trackProductClick(product.id); analytics.trackProductView(product.id); setShowViewModal(true); }}');save(p,s);

// Keep the legacy chat service API, but consolidate telemetry into the unified, retryable stream.
p=stage+'src/services/shopperEventService.ts';s=read(p);
i=s.indexOf('    try {',s.indexOf('static async recordEvent('));j=s.indexOf('\n  /**',i);
s=s.slice(0,i)+`    const id = payload.productId;
    // Commerce success events are emitted centrally by OrderService, not by optimistic chat UI.
    if (id && payload.eventType === 'product_viewed') analytics.trackProductView(id);
    if (id && payload.eventType === 'product_clicked') analytics.trackProductClick(id);
    // Chat message text, preference text and arbitrary metadata are intentionally never forwarded.
  }
`+s.slice(j);
// Impressions in the chat are not verified as visible by this legacy callback. The tracked cards/rail own them.
i=s.indexOf('    if (!products || products.length === 0) return;',s.indexOf('static async recordImpressions'));j=s.indexOf('\n  /**',i);
s=s.slice(0,i)+'    // Rendering a response is not a visible product impression.\n  }\n'+s.slice(j);
s=replace(s,'    analytics.trackRecommendationClick(productId);','    // The canonical click is emitted below; do not emit a duplicate recommendation click.');save(p,s);

// Meaningful app state navigation beyond pathname changes.
p=stage+'src/pages/Index.tsx';s=read(p);s='import { analytics } from "@/services/analyticsService";\n'+s;
s=replace(s,'  const [currentView, setCurrentView] = useState<ViewType>(getInitialView());','  const [currentView, setCurrentView] = useState<ViewType>(getInitialView());\n  useEffect(() => { analytics.trackNavigation(`/app/${currentView}`); }, [currentView]);');save(p,s);

// Preserve private chat application data; stop writing private prompts/preferences to decision telemetry.
p=stage+'supabase/functions/myplug-chat/index.ts';s=read(p);i=s.indexOf('      // Log recommendations');j=s.indexOf('\n    }',i);
if(i<0||j<0)throw Error('Chat telemetry block missing');
s=s.slice(0,i)+'      // Recommendation telemetry is recorded by the consented client with verified product IDs.\n      // Private prompts and preferences remain in the application conversation flow only.'+s.slice(j);save(p,s);
p=stage+'supabase/functions/myplug-chat/tools.ts';s=read(p);i=s.indexOf('            await supabase.rpc("record_shopper_event",');j=s.indexOf('          } catch (dbErr)',i);
if(i<0||j<0)throw Error('Tool telemetry block missing');
s=s.slice(0,i)+'            // Successful client commerce flows own optional analytics; do not bypass consent here.\n'+s.slice(j);save(p,s);

p=stage+'scripts/test-local-review.mjs';s=read(p);s=replace(s,"    './currencyService': { CurrencyService: {} },","    '@/services/analyticsService': { analytics: {} },\n    './currencyService': { CurrencyService: {} },");save(p,s);
console.log('Updated website and staged mobile integration; mobile originals are unchanged until apply.');
