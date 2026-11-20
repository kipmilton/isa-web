import { readFileSync, writeFileSync, mkdirSync, existsSync, realpathSync } from 'node:fs';
import { resolve, dirname, sep } from 'node:path';
import { createHash } from 'node:crypto';
const root=realpathSync('C:/Users/Milton/Desktop/ISA-APP04/ISA-APP01');
const stage=resolve('artifacts/customer-intelligence/mobile');
const manifest=JSON.parse(readFileSync(resolve(stage,'manifest.json'),'utf8'));
const hash=b=>createHash('sha256').update(b).digest('hex');
for(const e of manifest){
 const dest=resolve(root,e.path),source=resolve(stage,e.path);
 if(!dest.startsWith(root+sep)||!source.startsWith(stage+sep))throw Error('Path outside intended checkout');
 if(!existsSync(source))throw Error(`Missing staged file ${e.path}`);
 const current=existsSync(dest)?hash(readFileSync(dest)):null;
 if(current!==e.before && current!==e.applied && current!==hash(readFileSync(source)))throw Error(`Concurrent change: ${e.path}`);
}
for(const e of manifest){
 const dest=resolve(root,e.path),next=readFileSync(resolve(stage,e.path));
 if(existsSync(dest)&&hash(readFileSync(dest))===hash(next)){e.applied=hash(next);continue;}
 if(existsSync(dest)){
  const backup=resolve('artifacts/customer-intelligence/mobile-before',e.path);
  mkdirSync(dirname(backup),{recursive:true});if(!existsSync(backup))writeFileSync(backup,readFileSync(dest));
 }
 mkdirSync(dirname(dest),{recursive:true});writeFileSync(dest,next);e.applied=hash(next);
}
writeFileSync(resolve(stage,'manifest.json'),JSON.stringify(manifest,null,2));
console.log(`Applied ${manifest.length} verified mobile paths; existing files backed up.`);
