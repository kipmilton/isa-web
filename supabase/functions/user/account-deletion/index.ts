import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface DeleteAccountRequest {
  password: string;
  reason?: string;
}

serve(async (req: Request) => {
  // Handle CORS
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("authorization") || "";
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      {
        global: {
          headers: { Authorization: authHeader },
        },
      }
    );

    // Get authenticated user
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Unauthorized",
          message: "User not authenticated",
        }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const method = req.method;

    if (method === "POST") {
      // DELETE /api/user/account - Request account deletion
      const body: DeleteAccountRequest = await req.json();

      // Verify password by attempting to re-authenticate
      const { data: signInData, error: signInError } =
        await supabase.auth.signInWithPassword({
          email: user.email!,
          password: body.password,
        });

      if (signInError) {
        return new Response(
          JSON.stringify({
            success: false,
            error: "Invalid password",
            message: "The password you provided is incorrect",
          }),
          {
            status: 401,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }

      // Create deletion request in database
      const { data: deletionRequest, error: requestError } = await supabase
        .from("account_deletion_requests")
        .insert({
          user_id: user.id,
          status: "pending",
          reason: body.reason || null,
          ip_address: req.headers.get("x-forwarded-for"),
          user_agent: req.headers.get("user-agent"),
        })
        .select()
        .single();

      if (requestError) {
        return new Response(
          JSON.stringify({
            success: false,
            error: "Database error",
            message: requestError.message,
          }),
          {
            status: 500,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }

      // Generate confirmation code
      const confirmationCode = Math.random().toString(36).substring(2, 8).toUpperCase();
      const expiresIn24Hours = new Date(Date.now() + 24 * 60 * 60 * 1000);

      // Update deletion request with confirmation code
      const { error: updateError } = await supabase
        .from("account_deletion_requests")
        .update({
          confirmation_code: confirmationCode,
          confirmation_expires_at: expiresIn24Hours,
        })
        .eq("id", deletionRequest.id);

      if (updateError) {
        return new Response(
          JSON.stringify({
            success: false,
            error: "Database error",
            message: updateError.message,
          }),
          {
            status: 500,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }

      // Log audit event
      await supabase.rpc("log_audit_event", {
        p_user_id: user.id,
        p_action: "Account deletion requested",
        p_action_type: "DELETE",
        p_resource_type: "account",
        p_resource_id: user.id,
        p_details: `Deletion requested. Reason: ${body.reason || "Not specified"}`,
      });

      return new Response(
        JSON.stringify({
          success: true,
          message: "Deletion request created successfully",
          deletion_request_id: deletionRequest.id,
          confirmation_code: confirmationCode,
          expires_in_24_hours: true,
          status: "pending_confirmation",
        }),
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    return new Response(
      JSON.stringify({
        success: false,
        error: "Method not allowed",
      }),
      {
        status: 405,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: "Internal server error",
        message: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
