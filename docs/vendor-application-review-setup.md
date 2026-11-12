# Vendor rejection and permanent deletion setup

1. Open Supabase Dashboard ? SQL Editor ? New query. Paste the entire contents of `supabase/migrations/20261111090000_vendor_application_review.sql` and run it. This creates the checked approval/rejection RPC and the permission and deletion helpers. No vendor is changed just by running this migration.
2. Deploy the deletion Edge Function from this repository:

   ```powershell
   npx supabase functions deploy admin-delete-vendor --project-ref cwaeldxeuqxzcohnflun
   ```

   Alternatively create an Edge Function named `admin-delete-vendor` in the Supabase Dashboard, paste `supabase/functions/admin-delete-vendor/index.ts`, and deploy. It uses Supabase's built-in URL, anon key and service role environment variables. Never put the service role key in frontend configuration.
3. Deploy the updated website using your usual release process.

## Behavior

- Pending ? View Details ? Reject ? Confirm Rejection saves the notes and moves the account to Rejected. Approval also runs as one database operation, including vendor role assignment.
- Pending or Rejected ? View Details ? Delete Account ? type `DELETE` ? Confirm Deletion removes owned Storage files through the Storage API, deletes the profile and authentication user, and cascades linked onboarding records. Approved vendor accounts and administrator accounts cannot be deleted through this flow.
- Active, unsuspended main administrators, vendor approvers, vendor managers, CEOs and CTOs can review applications. Other users cannot call these operations.
- Deletion first blocks new sign-ins and token refreshes. If cleanup fails, the error is shown and the account remains blocked; retry Delete Account to finish. Foreign key errors roll back the final database deletion instead of reporting a false success.
- Deleting an authentication account removes its credentials and sessions. Already issued access tokens expire normally; existing owner-only database policies should continue requiring a profile for sensitive operations. This is not an email blacklist: someone can register a new account using the same email. Permanently preventing registration would require retaining a separate blocked identifier.

## Verify after setup

Use disposable vendor accounts. Reject one and confirm its notes/status in Rejected after a refresh. Delete another with uploaded application documents and confirm its profile, application steps, Storage objects and Authentication user disappear, then verify its old password cannot sign in. Confirm a normal customer and a suspended administrator cannot invoke either RPC or the Edge Function. Review the same application from two sessions and confirm the second review reports that it was already reviewed.

The repository build validates the frontend; live SQL and Edge Function behavior must be checked after deployment against your Supabase schema. No live migration or account deletion was run during implementation.
