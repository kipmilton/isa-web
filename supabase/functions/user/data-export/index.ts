import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface DataExportRequest {
  format?: "json" | "pdf" | "csv";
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
      // POST /api/user/data-export - Request data export
      const body: DataExportRequest = await req.json();
      const format = body.format || "json";

      // Create data export record
      const { data: exportRecord, error: recordError } = await supabase
        .from("data_exports")
        .insert({
          user_id: user.id,
          export_format: format,
          status: "processing",
        })
        .select()
        .single();

      if (recordError) {
        return new Response(
          JSON.stringify({
            success: false,
            error: "Database error",
            message: recordError.message,
          }),
          {
            status: 500,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }

      // Get user data using the database function
      const { data: userData, error: dataError } = await supabase.rpc(
        "get_user_data_export",
        {
          p_user_id: user.id,
        }
      );

      if (dataError) {
        // Update export status to failed
        await supabase
          .from("data_exports")
          .update({
            status: "failed",
            error_message: dataError.message,
          })
          .eq("id", exportRecord.id);

        return new Response(
          JSON.stringify({
            success: false,
            error: "Data retrieval failed",
            message: dataError.message,
          }),
          {
            status: 500,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }

      // Process based on format
      let fileContent: string;
      let contentType: string;
      let filename: string;

      if (format === "json") {
        fileContent = JSON.stringify(userData, null, 2);
        contentType = "application/json";
        filename = `myplug_data_${new Date().toISOString().split("T")[0]}.json`;
      } else if (format === "csv") {
        // Convert JSON to CSV
        fileContent = convertToCsv(userData);
        contentType = "text/csv";
        filename = `myplug_data_${new Date().toISOString().split("T")[0]}.csv`;
      } else {
        // For PDF, we'll return the JSON and let frontend handle it
        fileContent = JSON.stringify(userData, null, 2);
        contentType = "application/json";
        filename = `myplug_data_${new Date().toISOString().split("T")[0]}.pdf`;
      }

      // Update export record as completed
      const { error: updateError } = await supabase
        .from("data_exports")
        .update({
          status: "completed",
          completed_at: new Date().toISOString(),
          file_size: new Blob([fileContent]).size,
        })
        .eq("id", exportRecord.id);

      if (updateError) {
        console.error("Update error:", updateError);
      }

      // Log audit event
      await supabase.rpc("log_audit_event", {
        p_user_id: user.id,
        p_action: `Data export requested (${format})`,
        p_action_type: "EXPORT",
        p_resource_type: "user_data",
        p_resource_id: user.id,
        p_details: `User requested data export in ${format} format`,
      });

      // Return data with file info
      return new Response(
        JSON.stringify({
          success: true,
          message: "Data export completed successfully",
          export_id: exportRecord.id,
          format,
          filename,
          data: userData,
          content_type: contentType,
          file_size: new Blob([fileContent]).size,
        }),
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    } else if (req.method === "GET") {
      // GET /api/user/data-export - Get export history
      const { data: exports, error: exportError } = await supabase
        .from("data_exports")
        .select("*")
        .eq("user_id", user.id)
        .order("requested_at", { ascending: false })
        .limit(10);

      if (exportError) {
        return new Response(
          JSON.stringify({
            success: false,
            error: "Database error",
            message: exportError.message,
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
          exports: exports || [],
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

// Helper function to convert JSON to CSV
function convertToCsv(data: Record<string, any>): string {
  const rows: string[] = [];

  // Profile data
  if (data.profile) {
    rows.push("Profile Information");
    Object.entries(data.profile).forEach(([key, value]) => {
      rows.push(`${key},${value}`);
    });
  }

  rows.push("");
  rows.push("Orders");
  if (Array.isArray(data.orders) && data.orders.length > 0) {
    const headers = Object.keys(data.orders[0]).join(",");
    rows.push(headers);
    data.orders.forEach((order: Record<string, any>) => {
      rows.push(Object.values(order).join(","));
    });
  }

  return rows.join("\n");
}
