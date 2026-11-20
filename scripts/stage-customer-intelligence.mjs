import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { createHash } from 'node:crypto';
const mobile = 'C:/Users/Milton/Desktop/ISA-APP04/ISA-APP01';
const stage = 'artifacts/customer-intelligence/mobile';
const paths = [
 'src/services/analyticsService.ts','src/services/shopperEventService.ts','src/services/customerBehaviorService.ts',
 'src/services/orderService.ts','src/components/ProductCard.tsx','src/components/Dashboard.tsx',
 'src/components/AskMyPlug.tsx','src/components/AnalyticsConsent.tsx','src/pages/Index.tsx',
 'supabase/functions/myplug-chat/index.ts','supabase/functions/myplug-chat/tools.ts',
 'scripts/test-local-review.mjs', 'package.json', 'eslint.config.js',
 'src/services/recommendationService.ts','src/components/RecommendationRail.tsx',
 'src/components/TrackedProduct.tsx','supabase/migrations/20261115090000_customer_intelligence.sql',
 'scripts/test-customer-intelligence.mjs',
];
if (existsSync(resolve(stage,'manifest.json'))) throw Error('Stage exists; preserve it rather than recreate it');
const manifest = paths.map(path => {
 const from = resolve(mobile,path), target = resolve(stage,path);
 const before = existsSync(from) ? readFileSync(from) : null;
 mkdirSync(dirname(target),{recursive:true});
 if(before) writeFileSync(target,before);
 return {path,before:before ? createHash('sha256').update(before).digest('hex') : null};
});
writeFileSync(resolve(stage,'manifest.json'),JSON.stringify(manifest,null,2));
console.log(`Staged ${manifest.length} mobile paths, preserving current contents.`);
