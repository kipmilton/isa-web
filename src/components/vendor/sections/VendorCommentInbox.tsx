// @ts-nocheck
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { flagContact } from "@/lib/flagContact";
import { AlertTriangle, Flag } from "lucide-react";

interface Props {
  vendorId: string;
}

export default function VendorCommentInbox({ vendorId }: Props) {
  const [products, setProducts] = useState<any[]>([]);
  const [filter, setFilter] = useState<string>("all");
  const [comments, setComments] = useState<any[]>([]);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [reply, setReply] = useState("");

  useEffect(() => {
    load();
  }, [vendorId]);

  const load = async () => {
    const { data: prods } = await (supabase as any)
      .from("products")
      .select("id, name")
      .eq("vendor_id", vendorId);
    setProducts(prods || []);
    const ids = (prods || []).map((p: any) => p.id);
    if (!ids.length) {
      setComments([]);
      return;
    }
    const { data: c } = await (supabase as any)
      .from("product_comments")
      .select("*")
      .in("product_id", ids)
      .order("created_at", { ascending: false });
    const cids = (c || []).map((x: any) => x.id);
    const { data: replies } = cids.length
      ? await (supabase as any).from("product_comment_replies").select("*").in("comment_id", cids)
      : { data: [] };
    const rMap: any = {};
    (replies || []).forEach((r: any) => (rMap[r.comment_id] = r));
    setComments((c || []).map((x: any) => ({ ...x, reply: rMap[x.id], product: prods.find((p: any) => p.id === x.product_id) })));
  };

  const filtered = useMemo(
    () => (filter === "all" ? comments : comments.filter((c) => c.product_id === filter)),
    [comments, filter]
  );

  const dot = (c: any) => {
    if (c.is_flagged) return "bg-red-500";
    if (c.reply) return "bg-gray-400";
    return "bg-orange-500";
  };

  const submitReply = async (commentId: string) => {
    if (!reply.trim()) return;
    const { redacted, flagged } = flagContact(reply);
    const { error } = await (supabase as any).from("product_comment_replies").insert({
      comment_id: commentId,
      vendor_id: vendorId,
      body: redacted,
      original_body: reply,
      is_flagged: flagged,
    });
    if (error) return toast.error(error.message);
    setReply("");
    setExpanded(null);
    toast.success("Reply posted");
    load();
  };

  const report = async (commentId: string) => {
    const reason = window.prompt("Why are you reporting this comment?");
    if (!reason) return;
    await (supabase as any)
      .from("product_comments")
      .update({ is_reported: true, report_reason: reason })
      .eq("id", commentId);
    toast.success("Reported to admins");
    load();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h3 className="text-lg font-semibold">Comment Inbox</h3>
          <p className="text-sm text-gray-500">Questions from customers across your listings.</p>
        </div>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="border border-border/60 rounded-md px-2 py-1.5 text-sm bg-white"
        >
          <option value="all">All products</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-2">
        {filtered.length === 0 && (
          <div className="bg-white border border-border/60 rounded-lg p-6 text-sm text-gray-500 text-center">
            No customer questions yet.
          </div>
        )}
        {filtered.map((c) => (
          <div key={c.id} className="bg-white border border-border/60 rounded-lg">
            <button
              onClick={() => setExpanded(expanded === c.id ? null : c.id)}
              className="w-full text-left p-3 flex gap-3 items-start hover:bg-gray-50"
            >
              <span className={`mt-1.5 w-2.5 h-2.5 rounded-full ${dot(c)}`} />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium truncate">{c.product?.name || "Product"}</div>
                <div className="text-sm text-gray-700 truncate">{c.body}</div>
                <div className="text-xs text-gray-500">
                  {new Date(c.created_at).toLocaleString()}
                </div>
              </div>
            </button>
            {expanded === c.id && (
              <div className="border-t border-border/60 p-3 space-y-2">
                {c.is_flagged && (
                  <div className="text-xs text-red-600 flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" /> Contact info was removed from this comment.
                  </div>
                )}
                {c.reply ? (
                  <div className="text-sm bg-green-50 border border-green-200 rounded p-2">
                    <span className="text-xs font-medium text-green-800 mr-2">Your reply:</span>
                    {c.reply.body}
                  </div>
                ) : (
                  <>
                    <Textarea
                      value={reply}
                      onChange={(e) => setReply(e.target.value)}
                      placeholder="Type a public reply…"
                      rows={2}
                    />
                    {flagContact(reply).flagged && (
                      <div className="text-xs text-amber-700">
                        Contact info detected — it will be removed.
                      </div>
                    )}
                    <div className="flex justify-between">
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-red-600 border-red-200"
                        onClick={() => report(c.id)}
                      >
                        <Flag className="w-3 h-3 mr-1" /> Report
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => submitReply(c.id)}
                        style={{ backgroundColor: "#F5A623" }}
                        className="text-white hover:opacity-90"
                      >
                        Post reply
                      </Button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
