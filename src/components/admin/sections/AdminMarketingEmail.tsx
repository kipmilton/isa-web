import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, Mail, Send } from "lucide-react";

export default function AdminMarketingEmail() {
  const [recipients, setRecipients] = useState("");
  const [subject, setSubject] = useState("");
  const [mode, setMode] = useState<"text" | "html">("text");
  const [message, setMessage] = useState("");
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<any>(null);

  const parsedRecipients = [...new Set(recipients.split(/[\s,;]+/).map(x => x.trim().toLowerCase()).filter(Boolean))];
  const validCount = parsedRecipients.filter(x => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x)).length;

  const send = async () => {
    if (!subject.trim() || !message.trim() || validCount === 0 || validCount > 50 || !consentConfirmed) return;
    if (!window.confirm(`Send this campaign to ${validCount} recipient(s)?`)) return;
    setBusy(true); setResult(null);
    try {
      const { data, error } = await supabase.functions.invoke("admin-marketing-email", {
        body: { recipients: parsedRecipients, subject: subject.trim(), mode, message, consentConfirmed },
      });
      if (error) throw error;
      setResult(data);
    } catch (e: any) {
      setResult({ error: e?.message || "Could not send campaign." });
    } finally { setBusy(false); }
  };

  const preview = mode === "html"
    ? message
    : `<div style="font-family:Arial,sans-serif;white-space:pre-wrap;line-height:1.6">${message.replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c] as string))}</div>`;

  return <div className="mx-auto w-full max-w-5xl space-y-6 p-6">
    <div><h1 className="flex items-center gap-2 text-2xl font-bold"><Mail className="h-6 w-6 text-orange-500"/>Marketing Email</h1><p className="mt-1 text-sm text-slate-600">Send a one-off campaign to up to 50 opted-in addresses. Gmail uses SMTP; other domains use Resend.</p><p className="mt-1 text-sm text-slate-600">Use {'{{first_name}}'} in the subject or message to personalize it from the customer profile. If no name is found, it becomes “there.”</p></div>
    <div className="grid gap-5 lg:grid-cols-2">
      <section className="space-y-4 rounded-xl border bg-white p-5">
        <label className="block text-sm font-medium">Recipient emails <span className="font-normal text-slate-500">(comma, space, or line separated; max 50)</span>
          <textarea className="mt-1 min-h-28 w-full rounded-md border p-3" value={recipients} onChange={e=>setRecipients(e.target.value)} placeholder="customer@example.com" />
        </label>
        <div className="text-xs text-slate-500">{validCount} valid unique address(es){parsedRecipients.length !== validCount ? ` · ${parsedRecipients.length-validCount} invalid` : ""}</div>
        <label className="block text-sm font-medium">Subject<input className="mt-1 w-full rounded-md border p-3" value={subject} onChange={e=>setSubject(e.target.value)} maxLength={180}/></label>
        <div><div className="mb-2 text-sm font-medium">Message format</div><div className="flex gap-4 text-sm"><label><input type="radio" checked={mode==="text"} onChange={()=>setMode("text")}/> Plain text</label><label><input type="radio" checked={mode==="html"} onChange={()=>setMode("html")}/> HTML code</label></div></div>
        <label className="block text-sm font-medium">{mode === "html" ? "HTML message (inline CSS recommended)" : "Plain text message"}<textarea className="mt-1 min-h-64 w-full rounded-md border p-3 font-mono text-sm" value={message} onChange={e=>setMessage(e.target.value)} placeholder={mode === "html" ? "<h1>Offer...</h1>" : "Write your message. Blank lines create paragraphs."}/></label>
        <label className="flex gap-2 text-sm"><input type="checkbox" checked={consentConfirmed} onChange={e=>setConsentConfirmed(e.target.checked)}/> I confirm these recipients agreed to receive marketing emails.</label>
        <button disabled={busy || !subject.trim() || !message.trim() || validCount===0 || validCount>50 || validCount!==parsedRecipients.length || !consentConfirmed} onClick={send} className="inline-flex items-center gap-2 rounded-md bg-orange-600 px-4 py-2 text-white disabled:opacity-50">{busy?<Loader2 className="h-4 w-4 animate-spin"/>:<Send className="h-4 w-4"/>}Send campaign</button>
      </section>
      <section className="rounded-xl border bg-white p-5"><h2 className="mb-3 font-semibold">Preview</h2><div className="mb-3 rounded bg-slate-50 p-3 text-sm"><b>Subject:</b> {subject || "Your subject appears here"}</div><iframe title="Email preview" sandbox="" srcDoc={preview} className="h-[500px] w-full rounded border bg-white" /></section>
    </div>
    {result && <div role="status" className="rounded-lg border bg-white p-4 text-sm">{result.error ? <span className="text-red-700">{result.error}</span> : <><b>Finished:</b> {result.sent} sent, {result.failed} failed.{result.failures?.length ? <ul className="mt-2 list-disc pl-5">{result.failures.map((f:any)=><li key={f.email}>{f.email}: {f.error}</li>)}</ul>:null}</>}</div>}
  </div>;
}
