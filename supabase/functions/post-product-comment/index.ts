// Post a product comment or vendor reply with server-side contact redaction
// and auto-mute on the user's second flagged comment.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const PATTERNS: RegExp[] = [
  /(?:\+?254|0)\s?(?:7|1)\d{2}\s?\d{3}\s?\d{3}/g,
  /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,
  /(?:^|\s)@[A-Za-z0-9_.]{2,}/g,
  /\b(?:https?:\/\/|www\.)[^\s<>]+/gi,
  /\b(whatsapp|telegram|instagram|tiktok|snapchat|dm me|call me|text me|find me on|reach me on|hit me up|wa\.me)\b/gi,
];

function flagContact(text: string) {
  let out = text || "";
  let flagged = false;
  for (const re of PATTERNS) {
    out = out.replace(re, () => {
      flagged = true;
      return " [contact removed] ";
    });
  }
  return { redacted: out.replace(/\s+/g, " ").trim(), flagged };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const body = await req.json();
    const { kind, product_id, comment_id, body: text } = body || {};
    if (!text || typeof text !== "string") {
      return new Response(JSON.stringify({ error: "Missing body" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const authHeader = req.headers.get("Authorization") || "";
    const jwt = authHeader.replace("Bearer ", "");
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const { data: userData } = await supabase.auth.getUser(jwt);
    const user = userData?.user;
    if (!user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Check mute
    const { data: muted } = await supabase
      .from("comment_user_mutes")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();
    if (muted) {
      return new Response(JSON.stringify({ error: "You are muted from comments." }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { redacted, flagged } = flagContact(text);

    if (kind === "reply") {
      // Verify vendor owns the product behind the comment
      const { data: cmt } = await supabase
        .from("product_comments")
        .select("id, product_id")
        .eq("id", comment_id)
        .maybeSingle();
      if (!cmt) return new Response(JSON.stringify({ error: "Comment not found" }), { status: 404, headers: corsHeaders });
      const { data: prod } = await supabase
        .from("products")
        .select("id, vendor_id")
        .eq("id", cmt.product_id)
        .maybeSingle();
      if (!prod || prod.vendor_id !== user.id) {
        return new Response(JSON.stringify({ error: "Not your product" }), { status: 403, headers: corsHeaders });
      }
      const { data, error } = await supabase
        .from("product_comment_replies")
        .insert({
          comment_id,
          vendor_id: user.id,
          body: redacted,
          original_body: text,
          is_flagged: flagged,
        })
        .select()
        .single();
      if (error) throw error;
      return new Response(JSON.stringify({ data, flagged }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Default: comment
    const { data, error } = await supabase
      .from("product_comments")
      .insert({
        product_id,
        user_id: user.id,
        body: redacted,
        original_body: text,
        is_flagged: flagged,
      })
      .select()
      .single();
    if (error) throw error;

    // Auto-mute after second flagged comment
    if (flagged) {
      const { count } = await supabase
        .from("product_comments")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("is_flagged", true);
      if ((count || 0) >= 2) {
        await supabase
          .from("comment_user_mutes")
          .upsert({ user_id: user.id, reason: "Auto-muted: 2 flagged comments" });
      }
    }

    return new Response(JSON.stringify({ data, flagged }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e?.message || e) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
