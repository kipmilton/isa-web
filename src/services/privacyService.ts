// @ts-nocheck
import { supabase } from "@/integrations/supabase/client";

export const privacyService = {
  /**
   * Get user profile and consent data
   */
  async getProfileData() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        throw new Error("User not authenticated");
      }

      // Get profile
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      if (profileError) {
        throw new Error(profileError.message);
      }

      // Get consent records
      let consents = [];
      const { data: consentData, error: consentError } = await supabase
        .from("user_consent")
        .select("*")
        .eq("user_id", user.id);

      if (!consentError) {
        consents = consentData || [];
      } else if (consentError.code !== "PGRST116") {
        // Only log if it's not a "table doesn't exist" error
        console.warn("Consent query warning:", consentError.message);
      }

      return {
        success: true,
        profile: {
          ...profile,
          email: user.email,
        },
        consents: consents || [],
      };
    } catch (error: any) {
      console.error("Error fetching profile:", error);
      return {
        success: false,
        error: error.message || "Failed to load profile",
      };
    }
  },

  /**
   * Update user profile
   */
  async updateProfile(updates: Record<string, any>) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        throw new Error("User not authenticated");
      }

      // Get current profile for audit logging
      const { data: currentProfile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      // Prepare update data
      const updateData: Record<string, any> = {};
      Object.entries(updates).forEach(([key, value]) => {
        if (value !== undefined) {
          updateData[key] = value;
        }
      });

      // If email is being updated, update it in auth too
      if (updateData.email && updateData.email !== user.email) {
        const { error: emailError } = await supabase.auth.updateUser({
          email: updateData.email,
        });

        if (emailError) {
          throw new Error(`Email update failed: ${emailError.message}`);
        }
      }

      // Update profile
      const { data: updatedProfile, error: updateError } = await supabase
        .from("profiles")
        .update(updateData)
        .eq("id", user.id)
        .select()
        .single();

      if (updateError) {
        throw new Error(updateError.message);
      }

      // Log audit event
      const changedFields = Object.entries(updateData).filter(
        ([key, value]) => currentProfile?.[key as keyof typeof currentProfile] !== value
      );

      if (changedFields.length > 0) {
        const oldValueObj = Object.fromEntries(
          changedFields.map(([key]) => [
            key,
            currentProfile?.[key as keyof typeof currentProfile],
          ])
        );
        const newValueObj = Object.fromEntries(changedFields);

        await supabase.rpc("log_audit_event", {
          p_user_id: user.id,
          p_action: "Profile updated",
          p_action_type: "UPDATE",
          p_resource_type: "profile",
          p_resource_id: user.id,
          p_old_values: oldValueObj,
          p_new_values: newValueObj,
          p_details: `Updated fields: ${changedFields.map(([key]) => key).join(", ")}`,
        });
      }

      return {
        success: true,
        profile: updatedProfile,
      };
    } catch (error: any) {
      console.error("Error updating profile:", error);
      return {
        success: false,
        error: error.message || "Failed to update profile",
      };
    }
  },

  /**
   * Export user data
   */
  async exportUserData(format: "json" | "pdf" | "csv" = "json") {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        throw new Error("User not authenticated");
      }

      let userData: any = null;

      // Try using the database function first
      const { data: functionData, error: functionError } = await supabase.rpc(
        "get_user_data_export",
        {
          p_user_id: user.id,
        }
      );

      if (!functionError) {
        userData = functionData;
      } else {
        // Fallback: construct data manually if function doesn't exist
        console.log("Database function not available, using fallback export");
        
        // Get profile data
        const { data: profileData } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", user.id)
          .single();

        userData = {
          user_id: user.id,
          email: user.email,
          profile: profileData || {},
          export_date: new Date().toISOString(),
          export_format: format,
        };
      }

      // Try to create export record in database (if table exists)
      try {
        await supabase
          .from("data_exports")
          .insert({
            user_id: user.id,
            export_format: format,
            status: "completed",
            completed_at: new Date().toISOString(),
            file_size: new Blob([JSON.stringify(userData)]).size,
          });
      } catch (recordError) {
        console.warn("Could not create export record:", recordError);
      }

      // Try to log audit event (if function exists)
      try {
        await supabase.rpc("log_audit_event", {
          p_user_id: user.id,
          p_action: `Data export requested (${format})`,
          p_action_type: "EXPORT",
          p_resource_type: "user_data",
          p_resource_id: user.id,
          p_details: `User requested data export in ${format} format`,
        });
      } catch (auditError) {
        console.warn("Could not log audit event:", auditError);
      }

      return {
        success: true,
        data: userData,
        filename: `myplug_data_${new Date().toISOString().split("T")[0]}.${format}`,
      };
    } catch (error: any) {
      console.error("Error exporting data:", error);
      return {
        success: false,
        error: error.message || "Failed to export data",
      };
    }
  },

  /**
   * Request account deletion
   */
  async requestAccountDeletion(password: string, reason?: string) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        throw new Error("User not authenticated");
      }

      // Verify password by attempting to re-authenticate
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: user.email!,
        password,
      });

      if (signInError) {
        throw new Error("Invalid password");
      }

      // Create deletion request
      const { data: deletionRequest, error: requestError } = await supabase
        .from("account_deletion_requests")
        .insert({
          user_id: user.id,
          status: "pending",
          reason: reason || null,
        })
        .select()
        .single();

      if (requestError) {
        throw new Error(requestError.message);
      }

      // Generate confirmation code
      const confirmationCode = Math.random()
        .toString(36)
        .substring(2, 8)
        .toUpperCase();
      const expiresIn24Hours = new Date(Date.now() + 24 * 60 * 60 * 1000);

      // Update with confirmation code
      const { error: updateError } = await supabase
        .from("account_deletion_requests")
        .update({
          confirmation_code: confirmationCode,
          confirmation_expires_at: expiresIn24Hours,
        })
        .eq("id", deletionRequest.id);

      if (updateError) {
        throw new Error(updateError.message);
      }

      // Log audit event
      await supabase.rpc("log_audit_event", {
        p_user_id: user.id,
        p_action: "Account deletion requested",
        p_action_type: "DELETE",
        p_resource_type: "account",
        p_resource_id: user.id,
        p_details: `Deletion requested. Reason: ${reason || "Not specified"}`,
      });

      return {
        success: true,
        deletion_request_id: deletionRequest.id,
        confirmation_code: confirmationCode,
      };
    } catch (error: any) {
      console.error("Error requesting deletion:", error);
      return {
        success: false,
        error: error.message || "Failed to request deletion",
      };
    }
  },

  /**
   * Confirm account deletion
   */
  async confirmAccountDeletion(
    deletionRequestId: string,
    confirmationCode: string
  ) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        throw new Error("User not authenticated");
      }

      // Get the deletion request
      const { data: deletionRequest, error: fetchError } = await supabase
        .from("account_deletion_requests")
        .select("*")
        .eq("id", deletionRequestId)
        .eq("user_id", user.id)
        .single();

      if (fetchError || !deletionRequest) {
        throw new Error("Deletion request not found");
      }

      // Check confirmation code
      if (deletionRequest.confirmation_code !== confirmationCode) {
        throw new Error("Invalid confirmation code");
      }

      // Check if code expired
      if (new Date(deletionRequest.confirmation_expires_at) < new Date()) {
        throw new Error("Confirmation code expired");
      }

      // Update deletion request to confirmed
      await supabase
        .from("account_deletion_requests")
        .update({
          status: "confirmed",
          confirmed_at: new Date().toISOString(),
        })
        .eq("id", deletionRequestId);

      // Call the delete_user_account function
      const { data: result, error: deleteError } = await supabase.rpc(
        "delete_user_account",
        {
          p_user_id: user.id,
          p_reason: deletionRequest.reason || "User requested deletion",
        }
      );

      if (deleteError) {
        throw new Error(deleteError.message);
      }

      // Delete the Supabase auth user
      const { error: authDeleteError } = await supabase.auth.admin.deleteUser(
        user.id
      );

      if (
        authDeleteError &&
        !authDeleteError.message.includes("already been deleted")
      ) {
        console.warn("Auth deletion warning:", authDeleteError);
      }

      return {
        success: true,
        status: "account_deleted",
        details: result,
      };
    } catch (error: any) {
      console.error("Error confirming deletion:", error);
      return {
        success: false,
        error: error.message || "Failed to confirm deletion",
      };
    }
  },

  /**
   * Cancel account deletion
   */
  async cancelAccountDeletion(deletionRequestId: string) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        throw new Error("User not authenticated");
      }

      const { data: deletionRequest, error: fetchError } = await supabase
        .from("account_deletion_requests")
        .select("*")
        .eq("id", deletionRequestId)
        .eq("user_id", user.id)
        .single();

      if (fetchError || !deletionRequest) {
        throw new Error("Deletion request not found");
      }

      if (!["pending", "confirmed"].includes(deletionRequest.status)) {
        throw new Error(
          `Cannot cancel deletion in ${deletionRequest.status} status`
        );
      }

      await supabase
        .from("account_deletion_requests")
        .update({
          status: "cancelled",
          cancelled_at: new Date().toISOString(),
        })
        .eq("id", deletionRequestId);

      // Log audit event
      await supabase.rpc("log_audit_event", {
        p_user_id: user.id,
        p_action: "Account deletion cancelled",
        p_action_type: "UPDATE",
        p_resource_type: "account",
        p_resource_id: user.id,
        p_details: "User cancelled account deletion request",
      });

      return {
        success: true,
        status: "cancelled",
      };
    } catch (error: any) {
      console.error("Error cancelling deletion:", error);
      return {
        success: false,
        error: error.message || "Failed to cancel deletion",
      };
    }
  },

  /**
   * Get deletion status
   */
  async getDeletionStatus() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        throw new Error("User not authenticated");
      }

      const { data: deletionRequests, error: fetchError } = await supabase
        .from("account_deletion_requests")
        .select("*")
        .eq("user_id", user.id)
        .order("requested_at", { ascending: false });

      if (fetchError) {
        throw new Error(fetchError.message);
      }

      return {
        success: true,
        deletion_requests: deletionRequests || [],
      };
    } catch (error: any) {
      console.error("Error fetching deletion status:", error);
      return {
        success: false,
        error: error.message || "Failed to fetch deletion status",
      };
    }
  },
};
