// @ts-nocheck
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { AlertTriangle, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { flagContact } from "@/lib/flagContact";
import { useNavigate } from "react-router-dom";

interface Props {
  productId: string;
  vendorId?: string;
}

interface Comment {
  id: string;
  user_id: string;
  body: string;
  is_flagged: boolean;
  created_at: string;
  author?: { first_name?: string; last_name?: string; email?: string };
  reply?: any;
}

const initials = (name?: string) =>
  (name || "?")
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

export default function ProductQASection({ productId }: Props) {
  const navigate = useNavigate();
  const [comments, setComments] = useState<Comment[]>([]);
  const [user, setUser] = useState<any>(null);
  const [body, setBody] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUser(data.user));
    load();
  }, [productId]);

  const load = async () => {
    const { data: c } = await (supabase as any)
      .from("product_comments")
      .select("*")
      .eq("product_id", productId)
      .order("created_at", { ascending: false });
    const list = c || [];
    const userIds = [...new Set(list.map((x: any) => x.user_id))];
    const ids = list.map((x: any) => x.id);
    const [{ data: profs }, { data: replies }] = await Promise.all([
      userIds.length
        ? (supabase as any).from("profiles").select("id, first_name, last_name, email, brand_name").in("id", userIds)
        : Promise.resolve({ data: [] }),
      ids.length
        ? (supabase as any).from("product_comment_replies").select("*").in("comment_id", ids)
        : Promise.resolve({ data: [] }),
    ]);
    const pMap: any = {};
    (profs || []).forEach((p: any) => (pMap[p.id] = p));
    const rMap: any = {};
    (replies || []).forEach((r: any) => (rMap[r.comment_id] = r));
    setComments(
      list.map((c: any) => ({ ...c, author: pMap[c.user_id], reply: rMap[c.id] }))
    );
  };

  const liveFlag = flagContact(body);

  const post = async () => {
    if (!user) {
      navigate("/signup");
      return;
    }
    if (!body.trim()) return;
    setSubmitting(true);
    const { redacted, flagged } = flagContact(body);
    const { error } = await (supabase as any).from("product_comments").insert({
      product_id: productId,
      user_id: user.id,
      body: redacted,
      original_body: body,
      is_flagged: flagged,
    });
    setSubmitting(false);
    if (error) return toast.error(error.message);
    setBody("");
    toast.success("Question posted");
    load();
  };

  return (
    <section className="mt-8 space-y-4">
      <h3 className="text-xl font-semibold">Questions & Answers</h3>

      <div className="flex gap-2 p-3 rounded-lg border border-amber-200 bg-amber-50 text-amber-900 text-sm">
        <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
        <p>
          This is a public space for product questions. Sharing phone numbers, emails, or social
          handles is not allowed and will be automatically removed.
        </p>
      </div>

      <div className="space-y-4">
        {comments.length === 0 && (
          <p className="text-sm text-gray-500">No questions yet. Be the first to ask.</p>
        )}
        {comments.map((c) => {
          const name =
            `${c.author?.first_name || ""} ${c.author?.last_name || ""}`.trim() ||
            (c.author?.email ? c.author.email.split("@")[0] : "Shopper");
          return (
            <div key={c.id} className="bg-white border border-border/60 rounded-lg p-4">
              <div className="flex gap-3">
                <div className="w-9 h-9 rounded-full bg-gray-100 flex items-center justify-center text-sm font-medium text-gray-700">
                  {initials(name)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-medium">{name}</span>
                    <span className="text-xs text-gray-500">
                      {new Date(c.created_at).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-sm mt-1 text-gray-800 whitespace-pre-wrap break-words">{c.body}</p>
                  {c.is_flagged && (
                    <div className="text-xs text-red-600 mt-1 flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" /> Contact info was removed.
                    </div>
                  )}

                  {c.reply && (
                    <div className="mt-3 ml-2 pl-3 border-l-2 border-green-300">
                      <div className="flex items-center gap-2 text-sm">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                          Vendor
                        </span>
                        <span className="text-xs text-gray-500">
                          {new Date(c.reply.created_at).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-sm mt-1 text-gray-800 whitespace-pre-wrap break-words">
                        {c.reply.body}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="bg-white border border-border/60 rounded-lg p-4 space-y-2">
        <Textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={user ? "Ask a question about this product…" : "Sign in to ask a question"}
          rows={3}
          disabled={!user}
        />
        {liveFlag.flagged && (
          <div className="text-xs text-amber-700 flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" /> Contact info detected — it will be removed before posting.
          </div>
        )}
        <div className="flex justify-end">
          <Button
            onClick={post}
            disabled={submitting || !body.trim()}
            style={{ backgroundColor: "#F5A623" }}
            className="text-white hover:opacity-90"
          >
            {user ? "Post question" : "Sign in to post"}
          </Button>
        </div>
      </div>
    </section>
  );
}
