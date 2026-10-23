import {writeFileSync} from 'node:fs';
const r=await fetch('https://developer.dhl.com/sites/default/files/2026-10/dpdhl-express-api-3.3.4.yaml');if(!r.ok)throw Error(r.status);const text=await r.text();writeFileSync('artifacts/dhl-customs-20261023/dpdhl-express-api-3.3.4.yaml',text);console.log('Official DHL schema saved');
