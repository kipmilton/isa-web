import {writeFileSync} from 'node:fs';
const html=await(await fetch('https://developer.dhl.com/api-reference/dhl-express-mydhl-api')).text();
writeFileSync('artifacts/dhl-customs-20261023/official-api-page.html',html);
for(const match of html.matchAll(/.{0,90}(?:swagger|openapi|specification|specUrl|\.yaml|\.json|redoc).{0,240}/gi))console.log(match[0]);
