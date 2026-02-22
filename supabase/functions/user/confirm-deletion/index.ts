import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface ConfirmDeletionRequest {
  confirmation_code: string;
  deletion_request_id: string;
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

    if (req.method === "POST") {
      // POST /api/user/confirm-deletion - Confirm account deletion
      const body: ConfirmDeletionRequest = await req.json();

      // Get the deletion request
      const { data: deletionRequest, error: fetchError } = await supabase
        .from("account_deletion_requests")
        .select("*")
        .eq("id", body.deletion_request_id)
        .eq("user_id", user.id)
        .single();

      if (fetchError || !deletionRequest) {
        return new Response(
          JSON.stringify({
            success: false,
            error: "Invalid deletion request",
            message: "Deletion request not found",
          }),
          {
            status: 404,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }

      // Check if confirmation code is correct
      if (deletionRequest.confirmation_code !== body.confirmation_code) {
        return new Response(
          JSON.stringify({
            success: false,
            error: "Invalid confirmation code",
            message: "The confirmation code you provided is incorrect",
          }),
          {
            status: 401,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }

      // Check if confirmation code expired
      if (
        new Date(deletionRequest.confirmation_expires_at) < new Date()
      ) {
        return new Response(
          JSON.stringify({
            success: false,
            error: "Confirmation code expired",
            message: "The confirmation code has expired. Please request a new one.",
          }),
          {
            status: 410,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }

      // Update deletion request to confirmed
      const { error: updateError } = await supabase
        .from("account_deletion_requests")
        .update({
          status: "confirmed",
          confirmed_at: new Date().toISOString(),
        })
        .eq("id", body.deletion_request_id);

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

      // Call the delete_user_account function
      const { data: result, error: deleteError } = await supabase.rpc(
        "delete_user_account",
        {
          p_user_id: user.id,
          p_reason: deletionRequest.reason || "User requested deletion",
        }
      );

      if (deleteError) {
        return new Response(
          JSON.stringify({
            success: false,
            error: "Deletion failed",
            message: deleteError.message,
          }),
          {
            status: 500,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }

      // Delete the Supabase auth user
      const { error: authDeleteError } = await supabase.auth.admin.deleteUser(
        user.id
      );

      if (authDeleteError && !authDeleteError.message.includes("already been deleted")) {
        console.error("Auth deletion error:", authDeleteError);
        // Continue anyway as the data has been anonymized
      }

      return new Response(
        JSON.stringify({
          success: true,
          message: "Account deleted successfully",
          status: "account_deleted",
          details: result,
          note: "You will not be able to log in with this account. You can create a new account with the same email anytime.",
        }),
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    } else if (req.method === "PUT") {
      // PUT /api/user/cancel-deletion - Cancel deletion request
      const body: { deletion_request_id: string } = await req.json();

      const { data: deletionRequest, error: fetchError } = await supabase
        .from("account_deletion_requests")
        .select("*")
        .eq("id", body.deletion_request_id)
        .eq("user_id", user.id)
        .single();

      if (fetchError || !deletionRequest) {
        return new Response(
          JSON.stringify({
            success: false,
            error: "Invalid deletion request",
            message: "Deletion request not found",
          }),
          {
            status: 404,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }

      // Can only cancel pending or confirmed requests
      if (!["pending", "confirmed"].includes(deletionRequest.status)) {
        return new Response(
          JSON.stringify({
            success: false,
            error: "Cannot cancel",
            message: `Deletion request is already ${deletionRequest.status}`,
          }),
          {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }

      // Update to cancelled
      const { error: updateError } = await supabase
        .from("account_deletion_requests")
        .update({
          status: "cancelled",
          cancelled_at: new Date().toISOString(),
        })
        .eq("id", body.deletion_request_id);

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
        p_action: "Account deletion cancelled",
        p_action_type: "UPDATE",
        p_resource_type: "account",
        p_resource_id: user.id,
        p_details: "User cancelled account deletion request",
      });

      return new Response(
        JSON.stringify({
          success: true,
          message: "Deletion request cancelled successfully",
          status: "cancelled",
        }),
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    } else if (req.method === "GET") {
      // GET /api/user/deletion-status - Get deletion request status
      const { data: deletionRequests, error: fetchError } = await supabase
        .from("account_deletion_requests")
        .select("*")
        .eq("user_id", user.id)
        .order("requested_at", { ascending: false });

      if (fetchError) {
        return new Response(
          JSON.stringify({
            success: false,
            error: "Database error",
            message: fetchError.message,
          }),
          {
            status: 500,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }

      return new Response(
        JSON.stringify({
          success: true,
          deletion_requests: deletionRequests || [],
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
