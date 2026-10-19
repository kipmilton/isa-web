from pathlib import Path
root=Path(__file__).resolve().parents[1]
app=Path('C:/Users/Milton/Desktop/ISA-APP04/ISA-APP01')
folder=root/'artifacts/shipping-support-20261018'
def edit(repo,rel,fn):
 p=(root if repo=='web' else app)/rel
 backup=folder/'before'/repo/rel
 backup.parent.mkdir(parents=True,exist_ok=True)
 if not backup.exists(): backup.write_bytes(p.read_bytes())
 target=p if repo=='web' else folder/'app'/rel
 target.parent.mkdir(parents=True,exist_ok=True)
 target.write_text(fn(backup.read_text(encoding='utf-8-sig')),encoding='utf-8')

edit('app','src/components/MyShipping.tsx',lambda s: '''import CustomerShipments from '@/components/delivery/CustomerShipments';
export default function MyShipping({ user }: { user: any }) {
  return <CustomerShipments userId={user?.id} />;
}
''')
edit('app','src/components/MyShippingModal.tsx',lambda s: '''import { X, Truck } from 'lucide-react';
import CustomerShipments from '@/components/delivery/CustomerShipments';
export default function MyShippingModal({ isOpen, onClose, user }: { isOpen: boolean; onClose: () => void; user: any }) {
  if (!isOpen) return null;
  return <div role="dialog" aria-modal="true" aria-label="My Shipping" className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm">
    <div className="fixed inset-x-0 top-12 sm:top-16 bottom-0 mx-auto flex w-full max-w-3xl flex-col overflow-hidden rounded-t-[2rem] border border-slate-200 bg-white shadow-2xl dark:border-[#3A2F20] dark:bg-[#151109]">
      <header className="flex items-center justify-between border-b p-5"><div className="flex items-center gap-3"><Truck className="h-5 w-5 text-orange-500" /><div><h2 className="font-bold">My Shipping</h2><p className="text-xs text-muted-foreground">Track shipments & rider deliveries</p></div></div><button type="button" onClick={onClose} aria-label="Close Shipping" className="rounded-full bg-slate-100 p-2 dark:bg-[#251E14]"><X className="h-5 w-5" /></button></header>
      <div className="flex-1 overflow-y-auto p-4 sm:p-6"><CustomerShipments userId={user?.id} /></div>
    </div>
  </div>;
}
''')
edit('web','src/pages/Shipping.tsx',lambda s: '''import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import CustomerShipments from '@/components/delivery/CustomerShipments';
export default function Shipping() {
  const [userId,setUserId]=useState<string>();
  const [loading,setLoading]=useState(true);
  const navigate=useNavigate();
  useEffect(()=>{let active=true;supabase.auth.getUser().then(({data:{user}})=>{if(active){setUserId(user?.id);setLoading(false);}}).catch(()=>{if(active)setLoading(false);});return()=>{active=false;};},[]);
  return <main className="min-h-screen bg-slate-50 px-4 py-6 dark:bg-background"><div className="mx-auto max-w-3xl space-y-6"><header className="flex items-center gap-3"><button type="button" aria-label="Back" onClick={()=>navigate(-1)} className="rounded-full border p-2"><ArrowLeft className="h-4 w-4" /></button><h1 className="text-xl font-bold">My Shipping</h1></header>{loading ? <p>Loading deliveries…</p> : userId ? <CustomerShipments userId={userId} /> : <p>Please sign in to view your deliveries.</p>}</div></main>;
}
''')

def returns(s):
 s=s.replace("import { Button }", "import { Package, RotateCcw } from 'lucide-react';\nimport { Button }",1)
 s=s.replace('return <div className="space-y-4">','return <div className="space-y-5 text-sm">\n    <div className="flex items-center gap-3"><div className="rounded-2xl bg-orange-50 p-3 text-orange-500 dark:bg-orange-950/40"><RotateCcw className="h-5 w-5" /></div><div><h3 className="font-bold">Let’s make it right</h3><p className="text-xs text-muted-foreground">Choose your item and tell us what happened.</p></div></div>',1)
 s=s.replace('Returns are reviewed per item within 24 hours of recorded delivery. Filing a request does not automatically approve a refund or book a collection.', 'Request a return within 24 hours of delivery. We’ll review your request and confirm the next steps before any refund or collection.')
 s=s.replace('className="text-sm text-muted-foreground"','className="rounded-2xl bg-slate-50 p-3 text-xs leading-relaxed text-muted-foreground dark:bg-[#251E14]"',1)
 s=s.replace('className="w-full rounded border bg-background p-2"','className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/15 dark:border-[#3A2F20] dark:bg-[#251E14]"')
 s=s.replace('className="rounded border p-3 space-y-2"','className="rounded-2xl border border-teal-200 bg-teal-50/50 p-4 space-y-3 dark:border-teal-900 dark:bg-teal-950/20"')
 s=s.replace('className="rounded border border-orange-200 bg-orange-50 p-4 space-y-3"','className="rounded-2xl border border-orange-200 bg-orange-50 p-4 space-y-3 dark:border-orange-900 dark:bg-orange-950/30"')
 s=s.replace('className="rounded bg-green-50 p-3 text-green-800"','className="rounded-2xl bg-green-50 p-4 text-green-800 dark:bg-green-950/30 dark:text-green-300"')
 s=s.replace('<Button disabled={busy || !reason}', '<Button className="w-full rounded-full bg-[#FF6A00] py-6 font-semibold text-white hover:bg-[#E05D00] disabled:opacity-50" disabled={busy || !reason}')
 s=s.replace("setSaved(true); window.dispatchEvent(new Event('myplug:return-updated')); await load(); onSuccess?.();", "setSaved(true); window.dispatchEvent(new Event('myplug:return-updated')); await load(); onSuccess?.();")
 return s
for repo in ['web','app']: edit(repo,'src/components/ReturnRequestPanel.tsx',returns)
edit('app','src/components/ReturnRequestForm.tsx',lambda s:s.replace("navigate('/support?new=1')", "navigate(`/support?new=1&order=${encodeURIComponent(order.order_number || order.id)}`)"))
edit('app','src/components/MyOrdersModal.tsx',lambda s:s.replace('className="max-h-[85vh] overflow-y-auto"','className="max-h-[85vh] overflow-y-auto rounded-3xl border-slate-200 p-5 sm:p-6 dark:border-[#3A2F20] dark:bg-[#151109]"').replace('setReturnOrder(null);\n                loadOrders();','loadOrders();'))

def support(s):
 s=s.replace('  onNavigateToChat?: () => void;', '  onNavigateToChat?: () => void;\n  startWithNewTicket?: boolean;\n  initialSubject?: string;\n  initialTicketId?: string;')
 s=s.replace('user, onNavigateToChat }: SupportModalProps)', "user, onNavigateToChat, startWithNewTicket = false, initialSubject = '', initialTicketId }: SupportModalProps)")
 s=s.replace('useState(false);\n  const [creating', 'useState(startWithNewTicket);\n  const [creating',1)
 s=s.replace("subject: '',\n    message:","subject: initialSubject,\n    message:",1)
 s=s.replace('  const [loading, setLoading]', "  const [loadError, setLoadError] = useState('');\n  const [loading, setLoading]",1)
 s=s.replace('      loadTickets();\n    }\n  }, [isOpen, user]);', '''      void loadTickets();
      const timer = setInterval(() => void loadTickets(false), 15000);
      const refresh = () => void loadTickets(false);
      window.addEventListener('focus', refresh);
      return () => { clearInterval(timer); window.removeEventListener('focus', refresh); };
    }
  }, [isOpen, user?.id]);''')
 s=s.replace('const loadTickets = async () => {\n    setLoading(true);', 'const loadTickets = async (showLoading = true) => {\n    if (showLoading) setLoading(true);')
 s=s.replace('      if (!error && data) {\n        setTickets(data);\n      }', '''      if (error) throw error;
      setLoadError('');
      setTickets(data || []);
      setSelectedTicket(current => (data || []).find(ticket => ticket.id === (current?.id || initialTicketId)) || null);''')
 s=s.replace('      console.error("Error loading tickets:", e);', '      setLoadError("Unable to load tickets. Please try again.");')
 s=s.replace('      const { error } = await SupportService.createTicket(formData);\n      if (error) throw error;', '      const { data: ticket, error } = await SupportService.createTicket(formData);\n      if (error) throw error;\n      if (!ticket?.id) throw new Error("Ticket was not saved. Please try again.");')
 s=s.replace('{t.subject}', '{t.title}').replace('{t.message}', '{t.description}').replace('{selectedTicket.subject}', '{selectedTicket.title}').replace('{selectedTicket.message}', '{selectedTicket.description}')
 s=s.replace('Delivered items can be returned within 48 hours via the "Return" button on your Orders page.', 'Eligible items can be returned within 24 hours of recorded delivery through “Returns / support” in My Orders.')
 s=s.replace('{loading ? (','{loadError && <p role="alert" className="rounded-2xl bg-red-50 p-3 text-sm text-red-700">{loadError}<button type="button" onClick={() => void loadTickets()} className="ml-2 underline">Retry</button></p>}\n            {loading ? (',1)
 needle='<div className="pt-3 border-t border-slate-100 dark:border-[#2A2216] text-[11px]'
 s=s.replace(needle, '''{selectedTicket.response && <div className="rounded-2xl bg-teal-50 p-4 dark:bg-teal-950/30"><p className="mb-2 font-semibold text-teal-800 dark:text-teal-300">Support reply</p><p className="whitespace-pre-wrap">{selectedTicket.response}</p></div>}
              '''+needle,1)
 return s
edit('app','src/components/SupportModal.tsx',support)
edit('app','src/services/supportService.ts',lambda s:s.replace(".select(`*, user:profiles(first_name, last_name, email)`)", ".select('*')").replace('title: data.subject,','title: data.subject.trim(),').replace('description: data.message,','description: data.message.trim(),'))
edit('app','src/App.tsx',lambda s:s.replace('const SupportCenter = React.lazy(() => import("./components/SupportCenter"));','const SupportPopupPage = React.lazy(() => import("./pages/SupportPopupPage"));').replace('<SupportCenter />','<SupportPopupPage />'))
edit('app','src/components/SupportCenter.tsx',lambda s:s) # Preserve backup before removing legacy screen.
def admin(s):
 s=s.replace('    fetchTickets();\n  }, []);','''    void fetchTickets();
    const timer = setInterval(() => void fetchTickets(false), 15000);
    const refresh = () => void fetchTickets(false);
    window.addEventListener('focus', refresh);
    const channel = supabase.channel('admin-support-tickets').on('postgres_changes', { event: '*', schema: 'public', table: 'support_tickets' }, refresh).subscribe();
    return () => { clearInterval(timer); window.removeEventListener('focus', refresh); void supabase.removeChannel(channel); };
  }, []);''',1)
 s=s.replace('const fetchTickets = async () => {\n    setLoading(true);','const fetchTickets = async (showLoading = true) => {\n    if (showLoading) setLoading(true);',1)
 return s
edit('web','src/components/admin/sections/AdminTickets.tsx',admin)

for rel in ['src/services/customerShipmentService.ts','src/components/delivery/CustomerShipments.tsx']:
 target=folder/'app'/rel
 target.parent.mkdir(parents=True,exist_ok=True)
 target.write_bytes((root/rel).read_bytes())
target=folder/'app/src/pages/SupportPopupPage.tsx'
target.parent.mkdir(parents=True,exist_ok=True)
target.write_text('''import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import SupportModal from '@/components/SupportModal';
export default function SupportPopupPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { ticketId } = useParams();
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const order = params.get('order');
  return <SupportModal isOpen user={user} initialTicketId={ticketId} startWithNewTicket={params.get('new') === '1'} initialSubject={order ? `Order ${order}` : ''}
    onClose={() => { if (window.history.state?.idx > 0) navigate(-1); else navigate('/'); }} />;
}
''',encoding='utf-8')
legacy=folder/'app/src/components/SupportCenter.tsx'
legacy.unlink()
print('Prepared shipping, return UI, support popup and admin refresh changes.')
