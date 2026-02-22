import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface UpdateProfileRequest {
  first_name?: string;
  last_name?: string;
  email?: string;
  phone_number?: string;
  date_of_birth?: string;
  gender?: string;
  county?: string;
  constituency?: string;
  ward?: string;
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

    if (req.method === "GET") {
      // GET /api/user/profile - Get user profile data
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      if (profileError) {
        return new Response(
          JSON.stringify({
            success: false,
            error: "Profile not found",
            message: profileError.message,
          }),
          {
            status: 404,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }

      // Get consent records
      const { data: consents } = await supabase
        .from("user_consent")
        .select("*")
        .eq("user_id", user.id);

      return new Response(
        JSON.stringify({
          success: true,
          profile: {
            ...profile,
            email: user.email,
          },
          consents: consents || [],
        }),
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    } else if (req.method === "PUT") {
      // PUT /api/user/profile - Update user profile
      const body: UpdateProfileRequest = await req.json();

      // Get current profile for audit logging
      const { data: currentProfile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      // Prepare update data
      const updateData: UpdateProfileRequest = {};
      if (body.first_name !== undefined) updateData.first_name = body.first_name;
      if (body.last_name !== undefined) updateData.last_name = body.last_name;
      if (body.phone_number !== undefined)
        updateData.phone_number = body.phone_number;
      if (body.date_of_birth !== undefined)
        updateData.date_of_birth = body.date_of_birth;
      if (body.gender !== undefined) updateData.gender = body.gender;
      if (body.county !== undefined) updateData.county = body.county;
      if (body.constituency !== undefined)
        updateData.constituency = body.constituency;
      if (body.ward !== undefined) updateData.ward = body.ward;

      // Update profile
      const { data: updatedProfile, error: updateError } = await supabase
        .from("profiles")
        .update(updateData)
        .eq("id", user.id)
        .select()
        .single();

      if (updateError) {
        return new Response(
          JSON.stringify({
            success: false,
            error: "Update failed",
            message: updateError.message,
          }),
          {
            status: 500,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }

      // If email is being updated, update it in auth too
      if (body.email && body.email !== user.email) {
        const { error: emailError } = await supabase.auth.updateUser({
          email: body.email,
        });

        if (emailError) {
          // Rollback profile update
          await supabase
            .from("profiles")
            .update({ email: currentProfile.email })
            .eq("id", user.id);

          return new Response(
            JSON.stringify({
              success: false,
              error: "Email update failed",
              message: emailError.message,
            }),
            {
              status: 400,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            }
          );
        }

        // Update profile email too
        await supabase
          .from("profiles")
          .update({ email: body.email })
          .eq("id", user.id);
      }

      // Log audit event for each changed field
      const changedFields = Object.entries(updateData).filter(([key, value]) => {
        return currentProfile[key as keyof typeof currentProfile] !== value;
      });

      if (changedFields.length > 0) {
        await supabase.rpc("log_audit_event", {
          p_user_id: user.id,
          p_action: "Profile updated",
          p_action_type: "UPDATE",
          p_resource_type: "profile",
          p_resource_id: user.id,
          p_old_values: Object.fromEntries(
            changedFields.map(([key]) => [
              key,
              currentProfile[key as keyof typeof currentProfile],
            ])
          ),
          p_new_values: Object.fromEntries(changedFields),
          p_details: `Updated fields: ${changedFields.map(([key]) => key).join(", ")}`,
        });
      }

      return new Response(
        JSON.stringify({
          success: true,
          message: "Profile updated successfully",
          profile: updatedProfile,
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
