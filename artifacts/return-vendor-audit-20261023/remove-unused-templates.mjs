import {readFileSync,writeFileSync} from 'node:fs';
const p='supabase/functions/lib/templates.ts';let s=readFileSync(p,'utf8');s=s.split('\n').filter(line=>!line.trimStart().startsWith("'return_approved':")&&!line.trimStart().startsWith("'return_refunded':")).join('\n');writeFileSync(p,s);
