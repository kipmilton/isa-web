import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
const website=realpathSync('.'),mobile=realpathSync('C:/Users/Milton/Desktop/ISA-APP04/ISA-APP01');
const output=resolve('artifacts/customer-intelligence/verification');mkdirSync(output,{recursive:true});
const shared=['src/services/analyticsService.ts','src/services/recommendationService.ts','src/components/RecommendationRail.tsx','src/components/TrackedProduct.tsx','supabase/migrations/20261115090000_customer_intelligence.sql'];
for(const path of shared)if(readFileSync(resolve(website,path),'utf8').replaceAll('\r\n','\n')!==readFileSync(resolve(mobile,path),'utf8').replaceAll('\r\n','\n'))throw Error('Shared source differs: '+path);
const targeted=['src/services/analyticsService.ts','src/services/recommendationService.ts','src/components/RecommendationRail.tsx','src/components/TrackedProduct.tsx'];
const jobs=[
 ['website-tests',website,['--test','scripts/test-myplug-analytics.mjs','scripts/test-myplug-analytics-db.mjs','scripts/test-customer-intelligence.mjs','scripts/test-customer-intelligence-client.mjs']],
 ['website-typecheck',website,['node_modules/typescript/bin/tsc','--noEmit','-p','tsconfig.app.json']],
 ['website-feature-typecheck',website,['node_modules/typescript/bin/tsc','--noEmit','-p','tsconfig.intelligence.json']],
 ['website-feature-lint',website,['node_modules/eslint/bin/eslint.js',...targeted,'src/services/customerIntelligenceService.ts','src/components/admin/sections/AdminAnalytics.tsx','-f','json']],
 ['website-lint',website,['node_modules/eslint/bin/eslint.js','.','--quiet','-f','json']],
 ['website-build',website,['node_modules/vite/bin/vite.js','build','--outDir','.audit-output/intelligence-website']],
 ['mobile-tests',mobile,['--test','scripts/test-customer-intelligence.mjs','scripts/test-local-review.mjs','scripts/test-native-product-share.mjs','scripts/test-chat-review.mjs','scripts/test-catalog-refresh.mjs']],
 ['mobile-typecheck',mobile,['node_modules/typescript/bin/tsc','--noEmit','-p','tsconfig.app.json']],
 ['mobile-feature-lint',mobile,['node_modules/eslint/bin/eslint.js',...targeted,'-f','json']],
 ['mobile-lint',mobile,['node_modules/eslint/bin/eslint.js','.','--quiet','-f','json']],
 ['mobile-build',mobile,['node_modules/vite/bin/vite.js','build']],
];
const results=[];
async function run([name,cwd,args]){
 const started=Date.now();let stdout='',stderr='';
 const code=await new Promise((done,reject)=>{const child=spawn(process.execPath,args,{cwd,windowsHide:true});child.stdout.on('data',b=>stdout+=b);child.stderr.on('data',b=>stderr+=b);child.on('error',reject);child.on('close',done);});
 writeFileSync(resolve(output,name+'.log'),stdout+stderr);
 const result={name,exitCode:code,seconds:Math.round((Date.now()-started)/1000)};
 if(name.includes('tests')){result.pass=Number(stdout.match(/^# pass (\d+)/m)?.[1]||0);result.fail=Number(stdout.match(/^# fail (\d+)/m)?.[1]||0);}
 if(name.includes('lint'))try{const files=JSON.parse(stdout);result.errors=files.reduce((n,f)=>n+f.errorCount,0);result.warnings=files.reduce((n,f)=>n+f.warningCount,0);}catch{result.toolError=true;}
 results.push(result);console.log(JSON.stringify(result));
}
// Limit parallel processes so builds/type checks do not exhaust the workstation.
for(let i=0;i<jobs.length;i+=3)await Promise.all(jobs.slice(i,i+3).map(run));
const migration=readFileSync('supabase/migrations/20261115090000_customer_intelligence.sql');
const report={verifiedAt:new Date().toISOString(),sharedSourceIdentical:true,migrationSha256:createHash('sha256').update(migration).digest('hex'),hostedDeployment:'owner will perform deployment; not run',nativeProviderReception:'not verified',results};
writeFileSync(resolve(output,'results.json'),JSON.stringify(report,null,2));
process.exitCode=results.some(result=>result.exitCode!==0)?1:0;
