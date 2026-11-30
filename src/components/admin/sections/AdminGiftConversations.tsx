import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Gift, Loader, Search } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';

type GiftConversation = {
  id: string;
  user_id: string | null;
  platform: string;
  recipient_profile: Record<string, any>;
  recommendations: Array<Record<string, any>>;
  suggestion_summary: string;
  recommendation_count: number;
  request_status: string;
  created_at: string;
  customer?: { name: string; email: string };
};

const PAGE_SIZE = 40;

export default function AdminGiftConversations() {
  const [rows, setRows] = useState<GiftConversation[]>([]);
  const [total, setTotal] = useState(0);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        let baseRows: GiftConversation[] = [];
        let recordCount = 0;
        if (search.trim()) {
          for (let offset = 0; ; offset += 500) {
            const { data, error, count } = await (supabase.from('gift_conversations' as any)
              .select('*', { count: 'exact' })
              .order('created_at', { ascending: false })
              .range(offset, offset + 499) as any);
            if (error) throw error;
            const pageRows = (data || []) as GiftConversation[];
            baseRows.push(...pageRows);
            recordCount = count || recordCount;
            if (pageRows.length < 500) break;
          }
        } else {
          const { data, error, count } = await (supabase.from('gift_conversations' as any)
            .select('*', { count: 'exact' })
            .order('created_at', { ascending: false })
            .range(0, limit - 1) as any);
          if (error) throw error;
          baseRows = (data || []) as GiftConversation[];
          recordCount = count || 0;
        }
        const userIds = [...new Set(baseRows.map((row) => row.user_id).filter(Boolean))] as string[];
        const profilesById = new Map<string, { name: string; email: string }>();
        if (userIds.length) {
          for (let offset = 0; offset < userIds.length; offset += 200) {
            const { data: profiles, error: profileError } = await supabase
              .from('profiles')
              .select('id, first_name, last_name, email')
              .in('id', userIds.slice(offset, offset + 200));
            if (profileError) throw profileError;
            (profiles || []).forEach((profile: any) => profilesById.set(profile.id, {
              name: [profile.first_name, profile.last_name].filter(Boolean).join(' ') || 'Customer',
              email: profile.email || '',
            }));
          }
        }
        if (cancelled) return;
        setRows(baseRows.map((row) => ({
          ...row,
          customer: row.user_id ? profilesById.get(row.user_id) : undefined,
        })));
        setTotal(recordCount);
      } catch (error) {
        console.error('Unable to load gift conversations:', error);
        if (!cancelled) toast.error('Could not load gift conversations');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => { cancelled = true; };
  }, [limit, search]);

  const visibleRows = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((row) => `${row.customer?.name || ''} ${row.customer?.email || ''} ${row.user_id || ''}`.toLowerCase().includes(term));
  }, [rows, search]);

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card><CardContent className="pt-5"><p className="text-sm text-muted-foreground">Gift sessions loaded</p><p className="mt-1 text-2xl font-semibold">{rows.length}</p></CardContent></Card>
        <Card><CardContent className="pt-5"><p className="text-sm text-muted-foreground">Total recorded</p><p className="mt-1 text-2xl font-semibold">{total}</p></CardContent></Card>
        <Card><CardContent className="pt-5"><p className="text-sm text-muted-foreground">Recommendations shown</p><p className="mt-1 text-2xl font-semibold">{rows.reduce((sum, row) => sum + (row.recommendation_count || 0), 0)}</p></CardContent></Card>
      </div>

      <Card>
        <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div><CardTitle>Gift conversations</CardTitle><CardDescription>Questionnaire answers and the recommendations returned by MyPlug</CardDescription></div>
          <div className="relative w-full sm:max-w-xs"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input className="pl-9" placeholder="Find customer by name or email" value={search} onChange={(event) => setSearch(event.target.value)} /></div>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading ? <div className="flex justify-center py-12"><Loader className="h-6 w-6 animate-spin" /></div> : visibleRows.length === 0 ? (
            <div className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground"><Gift className="mx-auto mb-2 h-6 w-6" />No gift conversations match this search.</div>
          ) : visibleRows.map((row) => {
            const profile = row.recipient_profile || {};
            const open = expandedId === row.id;
            return (
              <article key={row.id} className="overflow-hidden rounded-xl border bg-card">
                <button type="button" className="flex w-full flex-wrap items-center justify-between gap-3 p-4 text-left hover:bg-muted/40" onClick={() => setExpandedId(open ? null : row.id)} aria-expanded={open}>
                  <span className="min-w-0"><span className="block font-semibold">{row.customer?.name || 'Customer'} <span className="font-normal text-muted-foreground">{row.customer?.email ? `· ${row.customer.email}` : ''}</span></span><span className="mt-1 block text-sm text-muted-foreground">{profile.occasion || 'Gift search'} · {profile.relationship || 'relationship unspecified'} · KES {Number(profile.budgetMin || 0).toLocaleString()}–{Number(profile.budgetMax || 0).toLocaleString()}</span></span>
                  <span className="flex items-center gap-2"><Badge variant="secondary">{row.platform === 'mobile_app' ? 'App' : 'Website'}</Badge><Badge variant={row.request_status === 'failed' ? 'destructive' : 'outline'}>{row.request_status === 'failed' ? 'Failed' : `${row.recommendation_count || 0} picks`}</Badge><span className="text-xs text-muted-foreground">{new Date(row.created_at).toLocaleString()}</span>{open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}</span>
                </button>
                {open && <div className="border-t bg-muted/20 p-4 sm:p-5">
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <Detail label="Recipient" value={profile.recipient === 'myself' ? 'Self' : 'Someone else'} />
                    <Detail label="Age and gender" value={`${profile.age ?? '—'} · ${profile.gender || 'Not specified'}`} />
                    <Detail label="Relationship" value={profile.relationship || 'Not specified'} />
                    <Detail label="Occasion" value={profile.occasion || 'General'} />
                    <Detail label="Interests" value={profile.hobbies || 'Not provided'} />
                    <Detail label="Budget" value={`KES ${Number(profile.budgetMin || 0).toLocaleString()}–${Number(profile.budgetMax || 0).toLocaleString()}`} />
                    <div className="sm:col-span-2 lg:col-span-3"><Detail label="Additional notes" value={profile.additionalInfo || 'No additional notes'} /></div>
                  </div>
                  <div className="mt-5"><h3 className="mb-3 text-sm font-semibold">AI recommendations</h3>
                    {row.recommendations?.length ? <div className="grid gap-3 md:grid-cols-2">{row.recommendations.map((product, index) => <div key={product.id || index} className="rounded-lg border bg-background p-3"><div className="flex items-start justify-between gap-3"><div><p className="font-medium">{index + 1}. {product.name || 'Product'}</p><p className="text-sm text-muted-foreground">KES {Number(product.price || 0).toLocaleString()} {product.main_category ? `· ${product.main_category}` : ''}</p></div>{product.main_image && <img src={product.main_image} alt="" className="h-14 w-14 rounded-md object-cover" loading="lazy" />}</div>{product.gift_reason && <p className="mt-2 text-sm">{product.gift_reason}</p>}</div>)}</div> : <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">No suitable gifts were recommended. {row.suggestion_summary}</p>}
                    {!!row.suggestion_summary && !!row.recommendations?.length && <p className="mt-3 text-sm text-muted-foreground">{row.suggestion_summary}</p>}
                  </div>
                </div>}
              </article>
            );
          })}
          {!search.trim() && rows.length < total && <div className="flex justify-center pt-2"><Button variant="outline" onClick={() => setLimit((current) => current + PAGE_SIZE)} disabled={loading}>Load older gift sessions</Button></div>}
        </CardContent>
      </Card>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg border bg-background p-3"><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p><p className="mt-1 break-words text-sm">{value}</p></div>;
}
