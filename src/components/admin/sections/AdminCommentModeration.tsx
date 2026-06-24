// @ts-nocheck
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export default function AdminCommentModeration() {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    load();
  }, []);

  const load = async () => {
    setLoading(true);
    const { data } = await (supabase as any)
      .from("product_comments")
      .select("*, products(name), profiles!product_comments_user_id_fkey(first_name, last_name, email)")
      .or("is_flagged.eq.true,is_reported.eq.true")
      .order("created_at", { ascending: false });
    // Fallback without the FK join if it fails
    if (!data) {
      const { data: simple } = await (supabase as any)
        .from("product_comments")
        .select("*")
        .or("is_flagged.eq.true,is_reported.eq.true")
        .order("created_at", { ascending: false });
      setRows(simple || []);
    } else {
      setRows(data);
    }
    setLoading(false);
  };

  const approve = async (id: string) => {
    await (supabase as any)
      .from("product_comments")
      .update({ is_flagged: false, is_reported: false, report_reason: null })
      .eq("id", id);
    toast.success("Comment approved");
    load();
  };
  const del = async (id: string) => {
    await (supabase as any).from("product_comments").delete().eq("id", id);
    toast.success("Deleted");
    load();
  };
  const warn = async (userId: string) => {
    await (supabase as any).from("comment_user_mutes").upsert({ user_id: userId, reason: "Warned by admin" });
    toast.success("User warned/muted");
    load();
  };

  if (loading) return <div className="p-6 text-sm text-gray-500">Loading moderation queue…</div>;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold">Comment Moderation</h2>
        <p className="text-sm text-gray-500">Flagged or reported product comments.</p>
      </div>
      {rows.length === 0 ? (
        <div className="bg-white border border-border/60 rounded-lg p-8 text-center text-sm text-gray-500">
          Nothing in the queue.
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map((c) => (
            <div key={c.id} className="bg-white border border-border/60 rounded-lg p-4 space-y-2">
              <div className="flex justify-between flex-wrap gap-2">
                <div className="text-sm">
                  <div className="font-medium">{c.products?.name || "Product"}</div>
                  <div className="text-xs text-gray-500">
                    {c.profiles?.first_name || c.profiles?.email || c.user_id.slice(0, 8)} ·{" "}
                    {new Date(c.created_at).toLocaleString()}
                  </div>
                </div>
                <div className="flex gap-2 flex-wrap">
                  {c.is_flagged && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-800">Flagged</span>
                  )}
                  {c.is_reported && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">Reported</span>
                  )}
                </div>
              </div>
              {c.original_body && (
                <div className="text-sm">
                  <span className="text-gray-500">Original:</span> {c.original_body}
                </div>
              )}
              <div className="text-sm">
                <span className="text-gray-500">Redacted:</span> {c.body}
              </div>
              {c.report_reason && (
                <div className="text-xs text-gray-500">Reason: {c.report_reason}</div>
              )}
              <div className="flex gap-2 pt-2">
                <Button size="sm" variant="outline" onClick={() => approve(c.id)}>
                  Approve
                </Button>
                <Button size="sm" variant="outline" onClick={() => warn(c.user_id)}>
                  Warn / Mute
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="text-red-600 border-red-200 hover:bg-red-50"
                  onClick={() => del(c.id)}
                >
                  Delete
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
