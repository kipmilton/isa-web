import {adminDb} from '../_shared/littleCab/client.ts';
import {json,requireSecret} from '../_shared/littleCab/http.ts';
import {processReturnEmail} from '../_shared/shipping/returnEmails.ts';
Deno.serve(async req=>{
 if(req.method!=='POST')return json({error:'Method not allowed'},405);
 if(!requireSecret(req,'LITTLE_CAB_SYNC_SECRET','x-sync-secret'))return json({error:'Unauthorized'},401);
 try {for(let n=0;n<3;n++)await processReturnEmail(adminDb);return json({ok:true});}
 catch{return json({error:'Return email worker failed'},503);}
});
