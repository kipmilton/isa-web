// @ts-nocheck
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Download, Search, UserCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

interface Row {
  id: string;
  user_id: string;
  email?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  categories: string[];
  expected_solution: string | null;
  fulfillment_preference: string | null;
  exciting_feature: string | null;
  additional_thoughts: string | null;
  completed: boolean;
  created_at: string;
  access_status?: string;
  user_type?: string | null;
  vendor_products?: string | null;
  vendor_challenge?: string | null;
  vendor_expectation?: string | null;
  vendor_value_props?: string[] | null;
  vendor_product_count?: string | null;
  vendor_prelaunch_upload?: string | null;
}

const AdminWaitlist = () => {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'customer' | 'vendor'>('all');
  const { toast } = useToast();

  const load = async () => {
    setLoading(true);
    try {
      const { data: surveys, error } = await supabase
        .from('customer_waitlist_surveys')
        .select('*')
        .order('created_at', { ascending: false });
      
      if (error) {
        toast({ 
          title: 'Failed to load waitlist', 
          description: error.message, 
          variant: 'destructive' 
        });
        setLoading(false);
        return;
      }

      const userIds = (surveys || []).map((s: any) => s.user_id);
      let profileMap: Record<string, any> = {};
      let signalMap: Record<string, any> = {};
      
      if (userIds.length) {
<<<<<<< HEAD
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, email, first_name, last_name, access_status, user_type')
          .in('id', userIds);
        profileMap = Object.fromEntries((profiles || []).map((p: any) => [p.id, p]));
=======
        const [profilesRes, signalsRes] = await Promise.all([
          supabase
            .from('profiles')
            .select('id, email, first_name, last_name, access_status, user_type, county')
            .in('id', userIds),
          supabase
            .from('user_location_signals')
            .select('user_id, detected_city, detected_region, detected_country, created_at')
            .in('user_id', userIds)
            .order('created_at', { ascending: false })
        ]);
        profileMap = Object.fromEntries((profilesRes.data || []).map((p: any) => [p.id, p]));
        for (const s of (signalsRes.data || [])) {
          if (!signalMap[s.user_id]) signalMap[s.user_id] = s; // latest first
        }
>>>>>>> origin/main
      }

      setRows((surveys || []).map((s: any) => ({
        ...s,
        ...(profileMap[s.user_id] || {}),
        detected_city: signalMap[s.user_id]?.detected_city || null,
        detected_region: signalMap[s.user_id]?.detected_region || null,
        source_platform: s.source || 'web',
      })));
    } catch (error: any) {
      console.error('Error loading waitlist:', error);
      toast({
        title: 'Error loading waitlist',
        description: error.message,
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { 
    load(); 
  }, []);


  const filtered = useMemo(() => {
    let base = rows;
    if (typeFilter !== 'all') {
      base = base.filter(r => (r.user_type || 'customer') === typeFilter);
    }
    if (!q.trim()) return base;
    const needle = q.toLowerCase();
    return base.filter(r =>
      (r.email || '').toLowerCase().includes(needle) ||
      (r.first_name || '').toLowerCase().includes(needle) ||
      (r.last_name || '').toLowerCase().includes(needle) ||
<<<<<<< HEAD
      (r.user_type || '').toLowerCase().includes(needle) ||
      (r.categories || []).join(',').toLowerCase().includes(needle) ||
      (r.vendor_products || '').toLowerCase().includes(needle) ||
      (r.vendor_expectation || '').toLowerCase().includes(needle)
=======
      (r.county || '').toLowerCase().includes(needle) ||
      (r.detected_city || '').toLowerCase().includes(needle) ||
      (r.categories || []).join(',').toLowerCase().includes(needle)
>>>>>>> origin/main
    );
  }, [rows, q, typeFilter]);

  const exportCsv = () => {
<<<<<<< HEAD
    const headers = ['Email','First Name','Last Name','User Type','Status','Categories','Expected Solution','Fulfillment','Exciting Feature','Additional','Vendor Products','Vendor Value Props','Vendor Product Count','Vendor Prelaunch Upload','Vendor Challenge','Vendor Expectation','Submitted At'];
=======
    const headers = ['Type','Email','First Name','Last Name','County','City','Region','Source','Status','Categories','Expected Solution','Fulfillment','Exciting Feature','Additional','Submitted At'];
>>>>>>> origin/main
    const escape = (v: any) => {
      const s = (v ?? '').toString().replace(/"/g, '""');
      return `"${s}"`;
    };
    const lines = [headers.join(',')];
    for (const r of filtered) {
      lines.push([
<<<<<<< HEAD
        r.email, r.first_name, r.last_name, r.user_type, r.access_status,
=======
        r.user_type || 'customer',
        r.email, r.first_name, r.last_name,
        r.county, r.detected_city, r.detected_region,
        r.source_platform, r.access_status,
>>>>>>> origin/main
        (r.categories || []).join('; '),
        r.expected_solution, r.fulfillment_preference,
        r.exciting_feature, r.additional_thoughts,
        r.vendor_products,
        (r.vendor_value_props || []).join('; '),
        r.vendor_product_count,
        r.vendor_prelaunch_upload,
        r.vendor_challenge,
        r.vendor_expectation,
        r.created_at,
      ].map(escape).join(','));
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `myplug-waitlist-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };


  const grantAccess = async (userId: string) => {
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ access_status: 'active' })
        .eq('id', userId);
      
      if (error) {
        toast({ 
          title: 'Failed to grant access', 
          description: error.message, 
          variant: 'destructive' 
        });
        return;
      }
      
      toast({ title: 'Access granted' });
      setRows(prev => prev.map(r => r.user_id === userId ? { ...r, access_status: 'active' } : r));
    } catch (error: any) {
      toast({
        title: 'Error granting access',
        description: error.message,
        variant: 'destructive'
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Waitlist Management</h1>
        <p className="text-muted-foreground mt-2">Manage customer waitlist submissions and grant access</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <p className="text-sm text-muted-foreground">{rows.length} total submissions</p>
          <div className="flex items-center gap-1 border border-border rounded-md p-0.5">
            {(['all','customer','vendor'] as const).map(t => (
              <button
                key={t}
                onClick={() => setTypeFilter(t)}
                className={`text-xs px-2.5 py-1 rounded ${typeFilter === t ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'}`}
              >
                {t === 'all' ? 'All' : t === 'customer' ? 'Shoppers' : 'Vendors'}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input 
              value={q} 
              onChange={e => setQ(e.target.value)} 
              placeholder="Search email, name, city, category" 
              className="pl-9 w-64" 
            />
          </div>
          <Button onClick={exportCsv} variant="outline">
            <Download className="w-4 h-4 mr-2" />
            Export CSV
          </Button>
        </div>
      </div>


      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHead className="bg-muted/50">
                <TableRow>
                  <TableCell className="text-foreground font-semibold">User</TableCell>
                  <TableCell className="text-foreground font-semibold">Type</TableCell>
                  <TableCell className="text-foreground font-semibold">Status</TableCell>
<<<<<<< HEAD
                  <TableCell className="text-foreground font-semibold">Type</TableCell>
                  <TableCell className="text-foreground font-semibold">Categories</TableCell>
                  <TableCell className="text-foreground font-semibold">Details</TableCell>
                  <TableCell className="text-foreground font-semibold">Preference</TableCell>
=======
                  <TableCell className="text-foreground font-semibold">County</TableCell>
                  <TableCell className="text-foreground font-semibold">Detected City / Region</TableCell>
                  <TableCell className="text-foreground font-semibold">Source</TableCell>
                  <TableCell className="text-foreground font-semibold">Categories</TableCell>
                  <TableCell className="text-foreground font-semibold">Fulfillment</TableCell>
>>>>>>> origin/main
                  <TableCell className="text-foreground font-semibold">Submitted</TableCell>
                  <TableCell className="text-foreground font-semibold">Action</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
<<<<<<< HEAD
                    <TableCell colSpan={8} className="p-8 text-center text-sm text-muted-foreground">
=======
                    <TableCell colSpan={10} className="p-8 text-center text-sm text-muted-foreground">
>>>>>>> origin/main
                      No submissions yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered.map(r => (
                    <TableRow key={r.id} className="border-t border-border">
                      <TableCell className="p-3">
                        <div className="font-medium text-sm">{r.first_name} {r.last_name}</div>
                        <div className="text-xs text-muted-foreground">{r.email}</div>
                      </TableCell>
                      <TableCell className="p-3">
                        <Badge variant="outline" className="capitalize text-[10px]">
                          {r.user_type || 'customer'}
                        </Badge>
                      </TableCell>
                      <TableCell className="p-3">
                        <Badge variant={r.access_status === 'active' ? 'default' : 'secondary'}>
                          {r.access_status || 'waitlisted'}
                        </Badge>
                      </TableCell>
<<<<<<< HEAD
                      <TableCell className="p-3 text-xs">
                        <Badge variant={(r.user_type || 'customer') === 'vendor' ? 'outline' : 'secondary'}>
                          {r.user_type || 'customer'}
                        </Badge>
                      </TableCell>
=======
                      <TableCell className="p-3 text-xs">{r.county || '—'}</TableCell>
                      <TableCell className="p-3 text-xs text-muted-foreground">
                        {r.detected_city || r.detected_region
                          ? `${r.detected_city || '—'}${r.detected_region ? ', ' + r.detected_region : ''}`
                          : '—'}
                      </TableCell>
                      <TableCell className="p-3 text-xs capitalize">{r.source_platform || 'web'}</TableCell>
>>>>>>> origin/main
                      <TableCell className="p-3 max-w-[200px]">
                        <div className="flex flex-wrap gap-1">
                          {((r.user_type === 'vendor' ? (r.vendor_value_props || []) : (r.categories || []))).slice(0, 3).map(c => (
                            <span key={c} className="text-[10px] px-2 py-0.5 rounded bg-muted">{c}</span>
                          ))}
                          {((r.user_type === 'vendor' ? (r.vendor_value_props || []) : (r.categories || []))).length > 3 && (
                            <span className="text-[10px] text-muted-foreground">
                              +{(r.user_type === 'vendor' ? (r.vendor_value_props || []) : (r.categories || [])).length - 3}
                            </span>
                          )}
                        </div>
                      </TableCell>
<<<<<<< HEAD
                      <TableCell className="p-3 max-w-[280px] text-xs text-muted-foreground truncate" title={(r.user_type === 'vendor' ? `${r.vendor_products || ''} ${r.vendor_expectation || ''}` : r.expected_solution) || ''}>
                        {r.user_type === 'vendor' ? (r.vendor_products || r.vendor_expectation) : r.expected_solution}
                      </TableCell>
                      <TableCell className="p-3 text-xs">
                        {r.user_type === 'vendor'
                          ? `${r.vendor_product_count || '-'} / ${r.vendor_prelaunch_upload || '-'}`
                          : r.fulfillment_preference}
                      </TableCell>
=======
                      <TableCell className="p-3 text-xs">{r.fulfillment_preference}</TableCell>
>>>>>>> origin/main
                      <TableCell className="p-3 text-xs text-muted-foreground">
                        {new Date(r.created_at).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="p-3">
                        {r.access_status !== 'active' && (
                          <Button 
                            size="sm" 
                            variant="outline" 
                            onClick={() => grantAccess(r.user_id)}
                          >
                            <UserCheck className="w-3.5 h-3.5 mr-1" />
                            Grant
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>

            </Table>
          </div>
        </Card>
      )}
    </div>
  );
};

export default AdminWaitlist;
