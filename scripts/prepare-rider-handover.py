from pathlib import Path
root=Path(__file__).resolve().parents[1]
app=Path('C:/Users/Milton/Desktop/ISA-APP04/ISA-APP01')
folder=root/'artifacts/rider-handover-20261018'
def edit(repo,rel,fn):
 source=(root if repo=='web' else app)/rel
 backup=folder/'before'/repo/rel
 backup.parent.mkdir(parents=True,exist_ok=True)
 if not backup.exists():backup.write_bytes(source.read_bytes())
 target=source if repo=='web' else folder/'app'/rel
 target.parent.mkdir(parents=True,exist_ok=True)
 target.write_text(fn(backup.read_text(encoding='utf-8-sig')),encoding='utf-8')

def service(s):
 needle="    return data as { ok: boolean; bookingState: string };"
 assert needle in s
 s=s.replace(needle,"    if (action === 'accept' && typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('myplug:vendor-order-accepted', { detail: { orderId } }));\n"+needle,1)
 # Customers and vendors must not retrieve raw responses containing both codes.
 start=s.index('  async getDeliveriesForOrder(')
 tail=s[start:].replace(".select('*')", ".select('id,order_id,vendor_id,customer_id,status,little_cab_trip_id,driver_name,driver_phone,vehicle_reg,tracking_url,pickup_lat,pickup_lng,pickup_address,dropoff_lat,dropoff_lng,dropoff_address,fee_kes,created_at,updated_at,completed_at,courier_provider,courier_reference')",1)
 return s[:start]+tail
for repo in ['web','app']:edit(repo,'src/services/deliveryService.ts',service)

def shipping(s):
 s="import CustomerHandover from '@/components/delivery/CustomerHandover';\n"+s
 s=s.replace("window.addEventListener('focus', refresh);", "window.addEventListener('focus', refresh);\n    window.addEventListener('myplug:delivery-updated', refresh);",1)
 s=s.replace("window.removeEventListener('focus', refresh);", "window.removeEventListener('focus', refresh); window.removeEventListener('myplug:delivery-updated', refresh);",1)
 return s.replace('        <div className="space-y-1 border-t pt-3 text-xs">','        <CustomerHandover orderId={shipment.order_id} deliveryId={shipment.id.startsWith("order-") ? undefined : shipment.id} />\n        <div className="space-y-1 border-t pt-3 text-xs">',1)
edit('web','src/components/delivery/CustomerShipments.tsx',shipping)

def orders(s,app=False):
 s="import CustomerHandover from '@/components/delivery/CustomerHandover';\n"+s
 if app:
  s=s.replace('const loadOrders = async () => {', 'const loadOrders = async (showLoading = true) => {',1).replace('    setLoading(true);','    if (showLoading) setLoading(true);',1)
  marker='  const loadOrders = async'
  pos=s.index(marker)
  s=s[:pos]+"  useEffect(() => { const refresh = () => void loadOrders(false); window.addEventListener('myplug:delivery-updated', refresh); return () => window.removeEventListener('myplug:delivery-updated', refresh); }, [user?.id]);\n\n"+s[pos:]
  needle='                    {/* Bottom Summary & Actions */}'
  assert needle in s
  s=s.replace(needle,'                    <CustomerHandover orderId={order.id} />\n\n'+needle,1)
 else:
  marker='  const fetchOrders = async'
  pos=s.index(marker)
  s=s[:pos]+"  useEffect(() => { const refresh = () => void fetchOrders(); window.addEventListener('myplug:delivery-updated', refresh); return () => window.removeEventListener('myplug:delivery-updated', refresh); }, [user?.id]);\n\n"+s[pos:]
  s=s.replace('<DeliveryTracker orderId={order.id} />','<DeliveryTracker orderId={order.id} />\n                    <CustomerHandover orderId={order.id} />',1)
 return s
edit('web','src/pages/MyOrders.tsx',orders)
edit('app','src/components/MyOrdersModal.tsx',lambda s:orders(s,True))

def tracking(s,app=False):
 if app:
  s=s.replace(".select('*')", ".select('little_cab_trip_id,status,dropoff_address')",1)
  start=s.index('      const response = deliveryRow.latest_response;')
  end=s.index('      const trackingCode',start)
  s=s[:start]+s[end:]
  s=s.replace('(deliveryRow.little_cab_trip_id || tripId)', "(deliveryRow.little_cab_trip_id || '')")
 else:
  s=s.replace(".select('little_cab_trip_id, status, latest_response')", ".select('little_cab_trip_id, status')")
  s=s.replace('deliveryOrder.little_cab_trip_id || deliveryOrder.latest_response?.tripId', 'deliveryOrder.little_cab_trip_id')
 return s
edit('web','src/components/TrackingCodeDisplay.tsx',tracking)
edit('app','src/components/TrackingCodeDisplay.tsx',lambda s:tracking(s,True))

def vendor(s,detail=False):
 s="import VendorRiderStatus from '@/components/vendor/VendorRiderStatus';\n"+s
 if detail:
  needle='<VendorRecipientSummary order={order}'
  pos=s.index(needle)
  s=s[:pos]+'<VendorRiderStatus orderId={order.id} />\n          '+s[pos:]
 else:
  # The app list returns the detail screen separately; mount a tracker in each.
  marker='{/* Header'
  if marker in s:s=s.replace(marker,'<VendorRiderStatus />\n      '+marker,1)
  elif '{/* Summary Stat Cards */}' in s:s=s.replace('{/* Summary Stat Cards */}','{!selectedOrderId && <VendorRiderStatus />}\n      {/* Summary Stat Cards */}',1)
  else:
   marker='return (\n'
   pos=s.index(marker)
   end=s.index('>',s.index('<div',pos))
   s=s[:end+1]+'\n      <VendorRiderStatus />'+s[end+1:]
 return s
edit('web','src/components/vendor/sections/VendorOrderDetail.tsx',lambda s:vendor(s,True))
edit('web','src/components/vendor/sections/VendorOrders.tsx',vendor)
edit('app','src/components/vendor/VendorOrderDetail.tsx',lambda s:vendor(s,True))
edit('app','src/components/VendorOrders.tsx',vendor)

def admin(s):
 s="import DeliveryRiderTools from '@/components/admin/DeliveryRiderTools';\n"+s
 s=s.replace("const [reconciled,setReconciled]", "const [startCode,setStartCode]=useState(''),[endCode,setEndCode]=useState(''),[driverName,setDriverName]=useState(d?.driver_name || ''),[driverPhone,setDriverPhone]=useState(d?.driver_phone || ''),[plate,setPlate]=useState(d?.vehicle_reg || '');\n const [reconciled,setReconciled]",1)
 s=s.replace(".rpc('admin_delivery_record',", ".rpc('admin_delivery_record_codes',",1)
 s=s.replace('p_reconciled:reconciled});','p_reconciled:reconciled,p_start_code:startCode || null,p_end_code:endCode || null,p_driver_name:driverName || null,p_driver_phone:driverPhone || null,p_vehicle_reg:plate || null});',1)
 s=s.replace(' <details><summary', ' {d?.id && <DeliveryRiderTools deliveryId={d.id} />}\n <details><summary',1)
 s=s.replace(' <label>Action notes', ''' <div className="grid gap-3 md:grid-cols-2"><label>Rider name<Input value={driverName} maxLength={120} onChange={e=>setDriverName(e.target.value)}/></label><label>Rider phone<Input value={driverPhone} maxLength={30} onChange={e=>setDriverPhone(e.target.value)}/></label><label>Vehicle registration<Input value={plate} maxLength={30} onChange={e=>setPlate(e.target.value)}/></label>{provider==='little_cab'&&<><label>Pickup code<Input inputMode="numeric" value={startCode} maxLength={4} onChange={e=>setStartCode(e.target.value)} placeholder="From Little Cab"/></label><label>End code (optional)<Input inputMode="numeric" value={endCode} maxLength={4} onChange={e=>setEndCode(e.target.value)} placeholder="From Little Cab"/></label></>}</div>
 <label>Action notes''',1)
 needle=' </div>}\n </article>;'
 assert needle in s
 retry=''' {!d && ['blocked','needs_review'].includes(f?.booking_state) && <Button variant="outline" disabled={busy || !note.trim() || (needsReconciliation && !reconciled)} onClick={async()=>{setBusy(true);setError('');try{const r=await (supabase as any).rpc('admin_retry_delivery_booking',{p_order_id:row.order_id,p_vendor_id:row.vendor_id,p_note:note,p_reconciled:reconciled});if(r.error)throw r.error;onSaved();}catch(e:any){setError(e.message || 'Retry failed');}finally{setBusy(false);}}}>Retry automatic booking</Button>}
'''
 return s.replace(needle,retry+needle,1)
edit('web','src/components/admin/sections/AdminDeliveries.tsx',admin)
edit('app','supabase/config.toml',lambda s:s+'\n[functions.customer-rider-code]\nverify_jwt = false\n' if '[functions.customer-rider-code]' not in s else s)

for rel in ['src/components/delivery/CustomerHandover.tsx','src/components/delivery/CustomerShipments.tsx','src/components/vendor/VendorRiderStatus.tsx','supabase/migrations/20261018190000_delivery_handover_codes.sql','supabase/functions/customer-rider-code/index.ts','supabase/functions/_shared/littleCab/riderEmails.ts','supabase/functions/little-cab-sync/index.ts','supabase/functions/website-order-worker/index.ts','supabase/functions/lib/templates.ts']:
 target=folder/'app'/rel
 target.parent.mkdir(parents=True,exist_ok=True)
 target.write_bytes((root/rel).read_bytes())
print('Prepared website handover flow and app staging files.')
