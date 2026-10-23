import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import ts from 'typescript';
import {readFileSync} from 'node:fs';

function worker(payload) {
  let handler;
  const writes=[],statuses=[];
  const db={from(){
    let patch;
    const q={select:()=>q,eq:()=>q,in:()=>q,order:()=>q,limit:()=>q,
      update(value){patch=value;return q;},
      then(resolve){if(patch)writes.push(patch);return Promise.resolve({data:patch?[]:[{return_id:'return',trip_id:'trip'}]}).then(resolve);}};
    return q;
  },rpc:async(name,args)=>{if(name==='apply_return_collection_status')statuses.push(args);return{data:[]};}};
  const mocks={ '../_shared/shipping/returnEmails.ts':{processReturnEmail:async()=>{}},
    '../_shared/shipping/returnDhl.ts':{bookDhlReturn:async()=>{},syncDhlReturn:async()=>{}},
    '../_shared/littleCab/client.ts':{adminDb:db,callLittleCab:async()=>payload,getLittleCabToken:async()=>''},
    '../_shared/littleCab/contracts.ts':{coordinates:()=>true,kenyaPhone:x=>x,vehicleEstimate:()=>({maximum:100}),providerStatus:()=> 'in_transit'},
    '../_shared/littleCab/http.ts':{requireSecret:()=>true,json:x=>x},
  };
  const exports={};
  vm.runInNewContext(ts.transpileModule(readFileSync('supabase/functions/return-collection-worker/index.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,
    {exports,URLSearchParams,Date,Deno:{env:{get:()=> 'true'},serve:fn=>handler=fn},require:name=>{assert.ok(name in mocks,name);return mocks[name];}});
  return{run:()=>handler({method:'POST',json:async()=>({})}),writes,statuses,exports};
}

test('return polling privately saves provider pickup/end codes and advances collection',async()=>{
  const w=worker({metrics:{otp:{startTrip:'0123',endTrip:'9876'}}});
  await w.run();
  assert.equal(w.writes.find(x=>x.start_code)?.start_code,'0123');
  assert.equal(w.writes.find(x=>x.end_code)?.end_code,'9876');
  assert.equal(w.statuses[0].p_return_id,'return');
});

test('missing or invalid provider codes cannot overwrite saved codes',async()=>{
  for(const payload of [{},{metrics:{otp:{startTrip:'123',endTrip:'bad'}}}]){
    const w=worker(payload);await w.run();
    assert.ok(w.writes.every(x=>!('start_code' in x)&&!('end_code' in x)));
  }
});

test('return shipment reverses contacts: customer sends and vendor receives',()=>{
  const w=worker({});
  const p=w.exports.collectionPayload({return_id:'return',route:{pickup_lat:-1,pickup_lng:36,dropoff_lat:-2,dropoff_lng:37,pickup_phone:'customer-phone',pickup_name:'Customer',dropoff_phone:'vendor-phone',dropoff_name:'Vendor',item:'Shirt',quantity:1}},'PARCELS','corporate');
  assert.equal(p.rider.mobileNumber,'customer-phone');
  assert.match(p.rider.email,/^[^@]+@[^@]+\.[^@]+$/);
  assert.match(p.rider.picture,/^https:\/\//);
  assert.equal(p.vehicle.details.recipientMobile,'vendor-phone');
  assert.equal(p.pickUp.latlng,'-1,36');assert.equal(p.dropOff.latlng,'-2,37');
});

