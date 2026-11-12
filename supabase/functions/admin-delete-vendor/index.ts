import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.1";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const respond = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });

serve(async (req: Request) => {
  if (req.method === "OPTIONS") return respond({});
  if (req.method !== "POST") return respond({ error: "Method not allowed" }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const authorization = req.headers.get("Authorization") || "";
    const token = authorization.match(/^Bearer\s+(\S+)$/i)?.[1];
    if (!token) return respond({ error: "Your session is missing. Sign in again before deleting an account." }, 401);
    const caller = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false },
    });
    const { data: { user }, error: authError } = await caller.auth.getUser(token);
    if (authError || !user) {
      console.error("Vendor deletion authentication failed:", authError?.message || "No user returned");
      return respond({ error: "Your session could not be verified. Sign out and sign in again." }, 401);
    }
    const { application_id } = await req.json();
    if (typeof application_id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(application_id)) {
      return respond({ error: "A valid vendor account ID is required" }, 400);
    }
    // SQL verifies active administrator permission, target type and status, and blocks login.
    const { data: prepared, error: prepareError } = await caller.rpc("review_vendor_application", {
      application_id, review_action: "prepare_delete",
    });
    if (prepareError || prepared !== true) return respond({ error: prepareError?.message || "Deletion was not authorized" }, 403);

    const service = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false },
    });
    // Always remove page zero: deleted rows must not cause offset pagination to skip files.
    let batches = 0;
    while (true) {
      if (++batches > 1000) throw new Error("Upload cleanup limit reached; retry deletion");
      const { data: objects, error: listError } = await caller.rpc("vendor_application_deletion_files", { application_id });
      if (listError) throw listError;
      if (!objects?.length) break;
      for (const bucket of new Set(objects.map((object) => object.bucket_id))) {
        const paths = objects.filter((object) => object.bucket_id === bucket).map((object) => object.name);
        const { error } = await service.storage.from(bucket).remove(paths);
        if (error) throw error;
      }
    }
    const { data, error } = await caller.rpc("review_vendor_application", {
      application_id, review_action: "delete",
    });
    if (error || data !== true) throw error || new Error("Account deletion was not confirmed");
    return respond({ success: true });
  } catch (error) {
    console.error("Vendor deletion failed:", error);
    return respond({ error: `${error.message || "Deletion failed"}. If deletion started, the account is blocked from signing in. Retry Delete Account to finish cleanup.` }, 400);
  }
});
