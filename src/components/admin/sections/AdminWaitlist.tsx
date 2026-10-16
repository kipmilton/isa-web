// @ts-nocheck
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Download, Search, UserCheck, Users, ClipboardCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

interface Row {
  id: string;
  user_id: string;
  email?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  phone_number?: string | null;
  brand_name?: string | null;
  county?: string | null;
  location?: string | null;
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
  detected_city?: string | null;
  detected_region?: string | null;
  source_platform?: string | null;
  vendor_brand_name?: string | null;
  vendor_phone?: string | null;
}

const AdminWaitlist = () => {
  const [recentSignups, setRecentSignups] = useState<Row[]>([]);
  const [surveyRows, setSurveyRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'customer' | 'vendor'>('all');
  const { toast } = useToast();

  const load = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('admin-waitlist');

      if (error) {
        throw error;
      }

      if (data?.error) {
        throw new Error(data.error);
      }

      const recentSignupsData = Array.isArray(data?.recentSignups) ? data.recentSignups : [];
      const surveyRowsData = Array.isArray(data?.surveys) ? data.surveys : [];

      setRecentSignups(recentSignupsData);
      setSurveyRows(surveyRowsData);
    } catch (error: any) {
      console.error('Error loading waitlist:', error);
      toast({
        title: 'Error loading waitlist',
        description: error.message || 'Unable to load waitlist data right now.',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filterRows = (rows: Row[]) => {
    let base = rows;
    if (typeFilter !== 'all') {
      base = base.filter((r) => (r.user_type || 'customer') === typeFilter);
    }
    if (!q.trim()) return base;

    const needle = q.toLowerCase();
    return base.filter((r) =>
      (r.email || '').toLowerCase().includes(needle) ||
      (r.first_name || '').toLowerCase().includes(needle) ||
      (r.last_name || '').toLowerCase().includes(needle) ||
      (r.brand_name || '').toLowerCase().includes(needle) ||
      (r.phone_number || '').toLowerCase().includes(needle) ||
      (r.user_type || '').toLowerCase().includes(needle) ||
      (r.county || '').toLowerCase().includes(needle) ||
      (r.detected_city || '').toLowerCase().includes(needle) ||
      (r.detected_region || '').toLowerCase().includes(needle) ||
      (r.categories || []).join(',').toLowerCase().includes(needle) ||
      (r.vendor_products || '').toLowerCase().includes(needle) ||
      (r.vendor_expectation || '').toLowerCase().includes(needle)
    );
  };

  const filteredRecent = useMemo(() => filterRows(recentSignups), [recentSignups, q, typeFilter]);
  const filteredSurvey = useMemo(() => filterRows(surveyRows), [surveyRows, q, typeFilter]);

  const exportCsv = () => {
    const headers = [
      'Section',
      'Type',
      'Email',
      'First Name',
      'Last Name',
      'Brand / Company',
      'Phone',
      'County',
      'Status',
      'Categories',
      'Expected Solution',
      'Fulfillment',
      'Exciting Feature',
      'Additional',
      'Vendor Products',
      'Vendor Challenge',
      'Vendor Expectation',
      'Vendor Value Props',
      'Vendor Product Count',
      'Vendor Prelaunch Upload',
      'Submitted At'
    ];
    const escape = (v: any) => {
      const s = (v ?? '').toString().replace(/"/g, '""');
      return `"${s}"`;
    };

    const rowsToExport = [
      ...filteredRecent.map((r) => ({ ...r, section: 'Recent signup' })),
      ...filteredSurvey.map((r) => ({ ...r, section: 'Completed survey' }))
    ];

    const lines = [headers.join(',')];
    for (const r of rowsToExport) {
      lines.push([
        r.section,
        r.user_type || 'customer',
        r.email,
        r.first_name,
        r.last_name,
        r.brand_name,
        r.phone_number,
        r.county,
        r.access_status || (r.completed ? 'completed' : 'pending'),
        (r.categories || []).join('; '),
        r.expected_solution,
        r.fulfillment_preference,
        r.exciting_feature,
        r.additional_thoughts,
        r.vendor_products,
        r.vendor_challenge,
        r.vendor_expectation,
        (r.vendor_value_props || []).join('; '),
        r.vendor_product_count,
        r.vendor_prelaunch_upload,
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

  const exportPdf = async (rows = filteredSurvey) => {
    try {
      const { downloadWaitlistSurveyPdf } = await import('@/utils/waitlistSurveyPdf');
      downloadWaitlistSurveyPdf(rows);
    } catch (error: any) {
      toast({ title: 'Could not export surveys', description: error.message, variant: 'destructive' });
    }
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
      setRecentSignups((prev) =>
        prev.map((r) => (r.user_id === userId ? { ...r, access_status: 'active' } : r))
      );
      setSurveyRows((prev) =>
        prev.map((r) => (r.user_id === userId ? { ...r, access_status: 'active' } : r))
      );
    } catch (error: any) {
      toast({
        title: 'Error granting access',
        description: error.message,
        variant: 'destructive'
      });
    }
  };

  const renderTable = (title: string, subtitle: string, rows: Row[], variant: 'recent' | 'survey') => (
    <Card className="overflow-hidden border border-border/60">
      <CardHeader className="bg-muted/30 border-b border-border/60">
        <div className="flex items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base font-semibold">{title}</CardTitle>
            <p className="text-sm text-muted-foreground mt-1">{subtitle}</p>
          </div>
          <Badge variant="outline" className="text-xs">
            {rows.length} {rows.length === 1 ? 'person' : 'people'}
          </Badge>
        </div>
      </CardHeader>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader className="bg-muted/20">
            <TableRow>
              <TableHead className="text-foreground font-semibold">User</TableHead>
              <TableHead className="text-foreground font-semibold">Type</TableHead>
              <TableHead className="text-foreground font-semibold">Status</TableHead>
              <TableHead className="text-foreground font-semibold">Contact</TableHead>
              <TableHead className="text-foreground font-semibold">Location</TableHead>
              <TableHead className="text-foreground font-semibold">Details</TableHead>
              <TableHead className="text-foreground font-semibold">{variant === 'recent' ? 'Joined' : 'Submitted'}</TableHead>
              <TableHead className="text-foreground font-semibold">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="p-8 text-center text-sm text-muted-foreground">
                  No {variant === 'recent' ? 'recent signups' : 'completed surveys'} found.
                </TableCell>
              </TableRow>
            ) : (
              rows.map((r) => (
                <TableRow key={r.id} className="border-t border-border/50">
                  <TableCell className="p-3">
                    <div className="font-medium text-sm">{r.first_name || ''} {r.last_name || ''}</div>
                    <div className="text-xs text-muted-foreground">{r.email || 'No email'}</div>
                  </TableCell>
                  <TableCell className="p-3">
                    <Badge variant="outline" className="capitalize text-[10px]">
                      {r.user_type || 'customer'}
                    </Badge>
                  </TableCell>
                  <TableCell className="p-3">
                    <Badge variant={r.access_status === 'active' ? 'default' : 'secondary'}>
                      {r.access_status || (variant === 'survey' ? 'completed' : 'pending')}
                    </Badge>
                  </TableCell>
                  <TableCell className="p-3 text-xs">
                    <div className="font-medium">{r.brand_name || '—'}</div>
                    <div className="text-muted-foreground">{r.phone_number || '—'}</div>
                  </TableCell>
                  <TableCell className="p-3 text-xs">
                    {r.detected_city || r.detected_region
                      ? `${r.detected_city || '—'}${r.detected_region ? ', ' + r.detected_region : ''}`
                      : (r.county || r.location || '—')}
                  </TableCell>
                  <TableCell className="p-3 max-w-[240px] text-xs text-muted-foreground">
                    {variant === 'survey' ? (
                      <div className="truncate" title={(r.user_type === 'vendor' ? `${r.vendor_products || ''} ${r.vendor_expectation || ''}` : r.expected_solution) || ''}>
                        {r.user_type === 'vendor'
                          ? (r.vendor_products || r.vendor_expectation || 'No vendor details yet')
                          : (r.expected_solution || 'No details yet')}
                      </div>
                    ) : (
                      <span>{r.user_type === 'vendor' ? 'Vendor profile' : 'Customer profile'}</span>
                    )}
                  </TableCell>
                  <TableCell className="p-3 text-xs text-muted-foreground">
                    {new Date(r.created_at).toLocaleDateString()}
                  </TableCell>
                  <TableCell className="p-3">
                    {r.access_status !== 'active' ? (
                      <Button size="sm" variant="outline" onClick={() => grantAccess(r.user_id)}>
                        <UserCheck className="w-3.5 h-3.5 mr-1" />
                        Grant
                      </Button>
                    ) : (
                      <span className="text-xs text-muted-foreground">Active</span>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </Card>
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Waitlist Management</h1>
        <p className="text-muted-foreground mt-2">Launch archive: customer and vendor records and survey answers are retained. Active means waitlist access is released; vendor approval is managed separately.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Recent signups</p>
                <h3 className="text-2xl font-semibold mt-1">{recentSignups.length}</h3>
              </div>
              <Users className="w-5 h-5 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Survey complete</p>
                <h3 className="text-2xl font-semibold mt-1">{surveyRows.length}</h3>
              </div>
              <ClipboardCheck className="w-5 h-5 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Ready to review</p>
                <h3 className="text-2xl font-semibold mt-1">{surveyRows.filter((r) => r.access_status !== 'active').length}</h3>
              </div>
              <UserCheck className="w-5 h-5 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 border border-border rounded-md p-0.5">
            {(['all', 'customer', 'vendor'] as const).map((t) => (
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
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search email, name, city, category"
              className="pl-9 w-64"
            />
          </div>
          <Button onClick={() => exportPdf()} variant="default" className="bg-orange-500 hover:bg-orange-600 text-white" disabled={loading || !filteredSurvey.length}>
            <Download className="w-4 h-4 mr-2" />Download All Surveys (1 PDF)
          </Button>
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
        <div className="space-y-6">
          {renderTable(
            'Recent signups',
            'Newest accounts, including users who have not completed the survey yet.',
            filteredRecent,
            'recent'
          )}
          {renderTable(
            'Completed surveys',
            'Users who finished the waitlist survey and are ready for follow-up.',
            filteredSurvey,
            'survey'
          )}
        </div>
      )}
    </div>
  );
};

export default AdminWaitlist;
