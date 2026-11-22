import { useCallback, useEffect, useRef, useState } from 'react';
import { getCustomerIntelligence, type PlatformFilter } from '@/services/customerIntelligenceService';

type DeviceInfo = {
  id?: string;
  platform?: string | null;
  device_type?: string | null;
  device_model?: string | null;
  os_name?: string | null;
  os_version?: string | null;
  browser_name?: string | null;
  browser_version?: string | null;
  app_version?: string | null;
  screen_resolution?: string | null;
  timezone?: string | null;
  language?: string | null;
  first_seen_at?: string | null;
  last_seen_at?: string | null;
};
type Customer = {
  user_id: string; name: string; email?: string | null; phone_number?: string | null;
  events: number; sessions: number; searches: number; purchases: number; platforms: string[]; last_seen: string;
  latest_device?: DeviceInfo | null; devices?: DeviceInfo[];
};
const formatDeviceSummary = (d?: DeviceInfo | null) => {
  if (!d) return 'No device metadata yet';
  const device = [d.device_model, d.device_type ? `(${d.device_type})` : ''].filter(Boolean).join(' ');
  const os = [d.os_name, d.os_version].filter(Boolean).join(' ');
  const browser = [d.browser_name, d.browser_version].filter(Boolean).join(' ');
  return [
    device && `Device: ${device}`,
    os && `OS: ${os}`,
    browser && `Browser: ${browser}`,
    d.app_version && `App: ${d.app_version}`,
  ].filter(Boolean).join(' · ') || 'No device metadata yet';
};
type Timeline = { event_id: string; occurred_at: string; platform: string; event_name: string; product_name: string | null; properties: Record<string, string | number | boolean | null> };
type Report = {
  events: Record<string, number>; active_users: number; sessions: number; dau: number; wau: number; mau: number;
  customer_count: number; opted_out_users?: number; customers: Customer[]; timeline: Timeline[]; timeline_count: number;
  products: { product_id: string; name: string; views: number; clicks: number; impressions: number; wishlist_adds: number; wishlist_removes: number; cart_adds: number; cart_removes: number; purchased_orders: number }[];
  searches: { term: string; searches: number; zero_results: number }[];
  interests: { user_id: string; category: string; score: number; signals: number }[];
  recommendations: { source: string; impressions: number; clicks: number; cart_adds: number; purchased_items: number; converted_orders: number }[];
  platforms: { platform: string; events: number; active_users: number }[];
  recent_views: { product_id: string; name: string; platform: string; occurred_at: string }[];
};
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
function DataTable({ columns, rows }: { columns: string[]; rows: (string | number)[][] }) {
  return rows.length ? <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr>{columns.map(c => <th key={c} className="border-b p-2 text-left">{c}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j} className="max-w-xs break-words border-b p-2">{v}</td>)}</tr>)}</tbody></table></div> : <p className="py-3 text-sm text-slate-500">No activity in this range.</p>;
}
export default function AdminAnalytics() {
  const request = useRef(0);
  const [days, setDays] = useState('7'), [from, setFrom] = useState(today()), [to, setTo] = useState(today());
  const [platform, setPlatform] = useState<PlatformFilter>('all'), [customer, setCustomer] = useState<string | null>(null), [offset, setOffset] = useState(0);
  const [report, setReport] = useState<Report | null>(null), [error, setError] = useState(''), [loading, setLoading] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');
  const load = useCallback(async () => {
    const generation = ++request.current;
    setLoading(true); setError(''); setReport(null);
    try {
      const end = new Date(`${to}T00:00:00+03:00`); end.setUTCDate(end.getUTCDate() + 1);
      const start = days === 'custom' ? new Date(`${from}T00:00:00+03:00`) : new Date(end.getTime() - Number(days) * 86400000);
      const data = await getCustomerIntelligence(start.toISOString(), end.toISOString(), platform, customer, offset);
      if (generation === request.current) setReport(data as Report);
    } catch (err) { if (generation === request.current) setError(err instanceof Error ? err.message : 'Unable to load customer intelligence.'); }
    finally { if (generation === request.current) setLoading(false); }
  }, [days, from, to, platform, customer, offset]);
  useEffect(() => { void load(); return () => { request.current += 1; }; }, [load]);
  const counts = report?.events || {};
  const cards = report ? [
    ['Daily active users', report.dau], ['Weekly active users', report.wau], ['Monthly active users', report.mau],
    ['Active users in range', report.active_users], ['Sessions', report.sessions], ['Customer accounts', report.customer_count], ['Analytics opted out', report.opted_out_users ?? 0],
    ['Searches', (counts.search || 0) + (counts.chat_search || 0)], ['Product views', counts.view_item || 0],
    ['Wishlist additions', counts.add_to_wishlist || 0], ['Wishlist removals', counts.remove_from_wishlist || 0],
    ['Cart additions', counts.add_to_cart || 0], ['Cart removals', counts.remove_from_cart || 0],
    ['Checkouts', counts.begin_checkout || 0], ['Verified purchases', counts.purchase || 0], ['Shares', counts.share || 0],
    ['Registrations', counts.sign_up || 0], ['Recommendation impressions', counts.recommendation_impression || 0],
    ['Recommendation clicks', counts.select_item || 0], ['Chat recommendation batches', counts.recommendation_results || 0],
    ['Events per session', report.sessions ? (Object.values(counts).reduce((a, b) => a + b, 0) / report.sessions).toFixed(1) : '0'],
  ] : [];
  const changeCustomer = (id: string | null) => { setCustomer(id); setOffset(0); };
  const heading = (label: string) => <h2 className="mb-3 text-lg font-semibold">{label}</h2>;
  return <section className="space-y-6 p-4">
    <h1 className="text-2xl font-bold">Customer Intelligence</h1>
    <p className="text-sm text-slate-600">Website and app activity respecting customer privacy preferences, unified by Supabase customer ID. Dates use Africa/Nairobi. Anonymous history links only from a proven installation within 24 hours of login. Activity is retained for 90 days.</p>
    <div className="flex flex-wrap items-center gap-3">
      <select aria-label="Platform" className="rounded border p-2" value={platform} onChange={e => { setPlatform(e.target.value as PlatformFilter); setOffset(0); }}>
        <option value="all">All</option><option value="web">Website</option><option value="mobile">Mobile App</option><option value="android">Android</option><option value="ios">iOS</option>
      </select>
      <select aria-label="Date range" className="rounded border p-2" value={days} onChange={e => { setDays(e.target.value); setOffset(0); }}><option value="1">Today</option><option value="7">7 days</option><option value="30">30 days</option><option value="custom">Custom range</option></select>
      {days === 'custom' && <><input aria-label="Start date" type="date" value={from} onChange={e => { setFrom(e.target.value); setOffset(0); }} /><input aria-label="End date" type="date" value={to} max={today()} onChange={e => { setTo(e.target.value); setOffset(0); }} /></>}
      <button className="rounded border px-3 py-2" disabled={loading} onClick={() => void load()}>Refresh</button>
      {customer && <button className="rounded border px-3 py-2" onClick={() => changeCustomer(null)}>All customers</button>}
    </div>
    {loading && <p role="status">Loading customer intelligence…</p>}{error && <p role="alert" className="text-red-700">{error}</p>}
    {report && <>
      {(() => {
        const activeCustomer = customer ? report.customers.find(c => c.user_id === customer) : null;
        if (!customer) return null;
        const latest = activeCustomer?.latest_device;
        return (
          <div className="rounded-lg border bg-white p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-base font-semibold">{activeCustomer?.name || customer}</p>
                <p className="break-all text-xs text-slate-500">
                  ID: {customer}
                  {activeCustomer?.email ? ` · ${activeCustomer.email}` : ''}
                  {activeCustomer?.phone_number ? ` · ${activeCustomer.phone_number}` : ''}
                </p>
              </div>
              {activeCustomer && (
                <p className="text-xs text-slate-600">
                  {activeCustomer.events} events · {activeCustomer.sessions} sessions · {activeCustomer.purchases} purchases · Platforms: {activeCustomer.platforms.join(', ')}
                </p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2 text-xs sm:grid-cols-4 lg:grid-cols-6 border-t">
              <div><span className="text-slate-500 block">Phone / Device</span><span className="font-medium">{latest?.device_model || '—'}{latest?.device_type ? ` (${latest.device_type})` : ''}</span></div>
              <div><span className="text-slate-500 block">Machine OS</span><span className="font-medium">{[latest?.os_name, latest?.os_version].filter(Boolean).join(' ') || '—'}</span></div>
              <div><span className="text-slate-500 block">Browser Type</span><span className="font-medium">{[latest?.browser_name, latest?.browser_version].filter(Boolean).join(' ') || '—'}</span></div>
              <div><span className="text-slate-500 block">App Version</span><span className="font-medium">{latest?.app_version || '—'}</span></div>
              <div><span className="text-slate-500 block">Screen</span><span className="font-medium">{latest?.screen_resolution || '—'}</span></div>
              <div><span className="text-slate-500 block">Timezone / Lang</span><span className="font-medium">{[latest?.timezone, latest?.language].filter(Boolean).join(' · ') || '—'}</span></div>
            </div>
          </div>
        );
      })()}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{cards.map(([label, value]) => <div key={label} className="rounded-lg border bg-white p-4"><p className="text-sm text-slate-600">{label}</p><p className="text-2xl font-semibold">{value}</p></div>)}</div>
      {!customer && <div className="rounded-lg border p-4">{heading('Customer profiles')}
        <label className="text-sm">Find on this page <input value={customerSearch} onChange={e => setCustomerSearch(e.target.value)} className="mb-3 ml-2 rounded border p-2" placeholder="Name, ID, device, OS, browser" /></label>
        {report.customers.filter(c => `${c.name} ${c.user_id} ${c.email || ''} ${c.phone_number || ''} ${c.latest_device?.device_model || ''} ${c.latest_device?.os_name || ''} ${c.latest_device?.browser_name || ''}`.toLowerCase().includes(customerSearch.toLowerCase())).map(c => <button key={c.user_id} onClick={() => changeCustomer(c.user_id)} className="flex w-full flex-col gap-1 border-b py-3 text-left text-sm hover:bg-slate-50 px-2 rounded"><div className="flex w-full flex-wrap justify-between gap-2"><span className="break-all font-medium">{c.name || c.user_id}{c.email ? ` (${c.email})` : ''}</span><span>{c.events} events · {c.sessions} sessions · {c.platforms.join(', ')} · {new Date(c.last_seen).toLocaleString()}</span></div><div className="text-xs text-slate-600">{formatDeviceSummary(c.latest_device)}</div></button>)}
        <div className="mt-3 flex gap-3"><button disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - 50))}>Previous</button><span>{report.customer_count ? offset + 1 : 0}–{Math.min(offset + 50, report.customer_count)} of {report.customer_count}</span><button disabled={offset + 50 >= report.customer_count} onClick={() => setOffset(offset + 50)}>Next</button></div>
      </div>}
      {customer && (() => {
        const activeCustomer = report.customers.find(c => c.user_id === customer);
        const devices = activeCustomer?.devices || [];
        return (
          <div className="rounded-lg border p-4">
            {heading('Recorded devices & logins')}
            <DataTable
              columns={['Platform', 'Device / Phone', 'Type', 'Machine OS', 'Browser', 'App Version', 'Screen', 'Timezone', 'First seen', 'Last seen']}
              rows={devices.map(d => [
                d.platform || '—',
                d.device_model || '—',
                d.device_type || '—',
                [d.os_name, d.os_version].filter(Boolean).join(' ') || '—',
                [d.browser_name, d.browser_version].filter(Boolean).join(' ') || '—',
                d.app_version || '—',
                d.screen_resolution || '—',
                [d.timezone, d.language].filter(Boolean).join(' · ') || '—',
                d.first_seen_at ? new Date(d.first_seen_at).toLocaleString() : '—',
                d.last_seen_at ? new Date(d.last_seen_at).toLocaleString() : '—',
              ])}
            />
          </div>
        );
      })()}
      <div className="rounded-lg border p-4">{heading('Search intelligence')}<DataTable columns={['Catalog term', 'Searches', 'Zero results']} rows={report.searches.map(s => [s.term || 'Category browsing', s.searches, s.zero_results])} />
        <p className="mt-2 text-xs text-slate-500">Assistant message text is excluded. Repeated catalog searches are counted as separate searches.</p>
      </div>
      <div className="rounded-lg border p-4">{heading(customer ? 'Inferred customer interests' : 'Inferred interests from customer behavior')}<DataTable columns={customer ? ['Category', 'Recency-weighted score', 'Signals'] : ['Customer ID', 'Category', 'Recency-weighted score', 'Signals']} rows={report.interests.map(i => customer ? [i.category, Number(i.score).toFixed(2), i.signals] : [i.user_id, i.category, Number(i.score).toFixed(2), i.signals])} /></div>
      <div className="rounded-lg border p-4">{heading('Product intelligence')}<DataTable columns={['Product', 'Views', 'Clicks', 'Card impressions', 'Wishlist +', 'Wishlist −', 'Cart +', 'Cart −', 'Purchased items']} rows={report.products.map(p => [p.name || p.product_id, p.views, p.clicks, p.impressions, p.wishlist_adds, p.wishlist_removes, p.cart_adds, p.cart_removes, p.purchased_orders])} /></div>
      <div className="rounded-lg border p-4">{heading('Recommendation performance')}<DataTable columns={['Source', 'Visible impressions', 'Clicks', 'Cart additions', 'Purchased items', 'Converted orders', 'Click-through rate']} rows={report.recommendations.map(r => [r.source, r.impressions, r.clicks, r.cart_adds, r.purchased_items, r.converted_orders, r.impressions ? `${(r.clicks / r.impressions * 100).toFixed(1)}%` : '—'])} />
        <p className="mt-2 text-xs text-slate-500">Attribution uses a verified recommendation batch and the cart selection saved at checkout. Reports count events in the selected period; this is not a cohort conversion rate.</p>
      </div>
      <div className="rounded-lg border p-4">{heading('Platform activity')}<DataTable columns={['Platform', 'Events', 'Active users']} rows={report.platforms.map(p => [p.platform, p.events, p.active_users])} /></div>
      {customer && <div className="rounded-lg border p-4">{heading('Recently viewed products')}<DataTable columns={['Product', 'Platform', 'Last viewed']} rows={report.recent_views.map(p => [p.name || p.product_id, p.platform, new Date(p.occurred_at).toLocaleString()])} /></div>}
      {customer && <div className="rounded-lg border p-4">{heading('Customer activity timeline and search history')}<DataTable columns={['Time', 'Platform', 'Activity', 'Product / search / screen']} rows={report.timeline.map(t => [new Date(t.occurred_at).toLocaleString(), t.platform, t.event_name, t.product_name || String(t.properties.search_term || t.properties.screen_name || t.properties.page_path || '')])} />
        <div className="mt-3 flex gap-3"><button disabled={!offset} onClick={() => setOffset(Math.max(0, offset - 100))}>Newer</button><span>{report.timeline_count} events</span><button disabled={offset + 100 >= report.timeline_count} onClick={() => setOffset(offset + 100)}>Older</button></div>
      </div>}
    </>}
  </section>;
}
