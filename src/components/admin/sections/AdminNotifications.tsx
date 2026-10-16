import React, { useEffect, useRef, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/components/ui/use-toast';

async function request(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke('admin-push', { body });
  if (error) {
    let message = error.message;
    try { message = (await error.context?.json())?.error || message; } catch { /* retain original */ }
    throw new Error(message);
  }
  if (data?.error) throw new Error(data.error);
  return data;
}

export default function AdminNotifications() {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [actionUrl, setActionUrl] = useState('/dashboard');
  const [ids, setIds] = useState('');
  const [userType, setUserType] = useState('all');
  const [activeDays, setActiveDays] = useState('0');
  const [silent, setSilent] = useState(false);
  const [scheduledAt, setScheduledAt] = useState('');
  const [busy, setBusy] = useState(false);
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [historyError, setHistoryError] = useState('');
  const pendingRequest = useRef<{ key: string; id: string } | null>(null);
  const sending = useRef(false);

  const refresh = async () => {
    try {
      const data = await request({ action: 'list' });
      setCampaigns(data.campaigns || []); setHistoryError('');
    } catch (e: any) { setHistoryError(e.message); }
  };
  useEffect(() => { void refresh(); const timer = setInterval(() => void refresh(), 30000); return () => clearInterval(timer); }, []);

  const submit = async (schedule: boolean) => {
    if (sending.current) return;
    if (!title.trim() || !body.trim()) {
      toast({ title: 'Title and message are required', variant: 'destructive' }); return;
    }
    if (schedule && (!scheduledAt || new Date(scheduledAt).getTime() < Date.now() + 60000)) {
      toast({ title: 'Choose a time at least one minute in the future', variant: 'destructive' }); return;
    }
    sending.current = true; setBusy(true);
    try {
      const payload = { notification: { title, body, silent, actionUrl },
        userIds: ids.split(/[\s,]+/).filter(Boolean), filters: { userType, activeDays: Number(activeDays) },
        scheduledAt: schedule ? new Date(scheduledAt).toISOString() : undefined };
      const key = JSON.stringify(payload);
      if (pendingRequest.current?.key !== key) pendingRequest.current = { key, id: crypto.randomUUID() };
      const result = await request({ action: 'create', ...payload, requestId: pendingRequest.current.id });
      toast({ title: result.eligibleUsers ? (schedule ? 'Promotion scheduled' : 'Promotion queued') : 'No eligible recipients',
        description: result.eligibleUsers ? `${result.eligibleUsers} opted-in users. Delivery results will appear below.` : 'No matching users have opted in and registered a phone for notifications.' });
      // Retain the ID for retries/double clicks. Editing the message or audience creates a new campaign.
      await refresh();
    } catch (e: any) { toast({ title: 'Could not queue promotion', description: e.message, variant: 'destructive' }); }
    finally { sending.current = false; setBusy(false); }
  };

  const cancel = async (id: string) => {
    setBusy(true);
    try { await request({ action: 'cancel', id }); await refresh(); }
    catch (e: any) { toast({ title: 'Could not cancel', description: e.message, variant: 'destructive' }); }
    finally { setBusy(false); }
  };

  return <div className="space-y-6">
    <h2 className="text-3xl font-bold">Phone Promotions</h2>
    <p className="text-sm text-muted-foreground">Send promotions to Android and iPhone users who have enabled marketing notifications and registered their phone in the app.</p>
    <Card><CardHeader><CardTitle>Compose promotion</CardTitle></CardHeader><CardContent className="space-y-4">
      <div><Label htmlFor="promo-title">Title</Label><Input id="promo-title" value={title} onChange={e => setTitle(e.target.value)} maxLength={120} /></div>
      <div><Label htmlFor="promo-body">Message</Label><Textarea id="promo-body" value={body} onChange={e => setBody(e.target.value)} maxLength={1000} /></div>
      <div><Label htmlFor="promo-link">App page to open</Label><Input id="promo-link" value={actionUrl} onChange={e => setActionUrl(e.target.value)} placeholder="/dashboard" /></div>
      <div className="grid gap-4 md:grid-cols-2">
        <div><Label htmlFor="promo-audience">Audience</Label><select id="promo-audience" className="w-full border rounded p-2" value={userType} onChange={e => setUserType(e.target.value)}>
          <option value="all">All opted-in users</option><option value="customer">Customers</option><option value="vendor">Vendors</option><option value="admin">Admins</option>
        </select></div>
        <div><Label htmlFor="promo-active">Phone registered or refreshed</Label><select id="promo-active" className="w-full border rounded p-2" value={activeDays} onChange={e => setActiveDays(e.target.value)}>
          <option value="0">Any time</option><option value="1">Last 24 hours</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option>
        </select></div>
      </div>
      <div><Label htmlFor="promo-users">Specific user IDs (optional)</Label><Textarea id="promo-users" value={ids} onChange={e => setIds(e.target.value)} placeholder="Comma-separated user IDs" />
        <p className="text-sm text-muted-foreground">Leave empty for the selected audience. Marketing preferences still apply.</p></div>
      <label className="flex gap-2 items-center"><input type="checkbox" checked={silent} onChange={e => setSilent(e.target.checked)} />Request silent delivery</label>
      <Button disabled={busy} onClick={() => void submit(false)}>{busy ? 'Please wait…' : 'Send now'}</Button>
      <div><Label htmlFor="promo-schedule">Schedule in your local time</Label><Input id="promo-schedule" type="datetime-local" value={scheduledAt} onChange={e => setScheduledAt(e.target.value)} /></div>
      <Button variant="outline" disabled={busy || !scheduledAt} onClick={() => void submit(true)}>Schedule promotion</Button>
    </CardContent></Card>
    <Card><CardHeader><CardTitle>Campaign history</CardTitle></CardHeader><CardContent className="space-y-4">
      <p className="text-sm text-muted-foreground">Updates every 30 seconds. Accepted means Firebase accepted the message, not that it was displayed or read. Pending campaigns are processed in batches each minute. Cancellation stops pending work; messages already in flight may still arrive.</p>
      <Button variant="outline" onClick={() => void refresh()}>Refresh results</Button>
      {historyError && <p role="alert" className="text-red-600">Could not load history: {historyError}</p>}
      {!historyError && !campaigns.length && <p>No campaigns yet.</p>}
      {campaigns.map(c => <div key={c.id} className="border rounded p-4 space-y-2">
        <p className="font-semibold">{c.notification.title}</p><p>{c.notification.body}</p>
        <p className="text-sm">Scheduled: {new Date(c.scheduled_at).toLocaleString()}{c.cancelled_at ? ' • Cancelled' : ''}</p>
        <p className="text-sm">Users — pending: {c.counts.pending || 0}; processing: {c.counts.processing || 0}; accepted: {c.counts.accepted || 0}; partial: {c.counts.partial || 0}; failed: {c.counts.failed || 0}; skipped: {c.counts.skipped || 0}; unknown: {c.counts.unknown || 0}; cancelled: {c.counts.cancelled || 0}.</p>
        <p className="text-sm">Devices — accepted: {c.acceptedDevices}; rejected: {c.failedDevices}.</p>
        {c.errors && Object.entries(c.errors).map(([code, count]) => <p key={code} className="text-sm text-red-600">{code}: {String(count)} users</p>)}
        {(c.counts.pending || 0) > 0 && !c.cancelled_at && <Button variant="outline" disabled={busy} onClick={() => void cancel(c.id)}>Cancel pending delivery</Button>}
      </div>)}
    </CardContent></Card>
  </div>;
}
