# Dual Verification Implementation Guide (OTP + Magic Link)

## Overview
This implementation provides a complete dual verification system using Supabase authentication with both OTP codes and magic links. The system is designed to work on both the website (supporting code + link) and mobile app (supporting code only).

## Architecture

### Authentication Flows

#### 1. SIGNUP FLOW
```
1. User submits signup form (email only, no password)
2. AuthDialog calls: supabase.auth.signInWithOtp(email, { emailRedirectTo: "/auth/callback", shouldCreateUser: true })
3. Signup data stored in localStorage (customer info, vendor info, user type)
4. User redirected to /verify page
5. Two verification methods:
   - Enter 6-digit code from email → verifyOtp()
   - Click magic link in email → Redirects to /auth/callback with token_hash
6. AuthCallback creates user profile using metadata and localStorage data
7. On success → Redirect to /dashboard (customer) or /vendor-onboarding (vendor)
```

#### 2. PASSWORD RESET FLOW
```
1. User clicks "Forgot Password" in AuthDialog
2. Enters email → signInWithOtp(email, { shouldCreateUser: false })
3. Redirected to /verify-reset page
4. User enters 6-digit code or clicks magic link
5. Code verified → Redirects to /set-new-password
6. User creates new password → updateUser({ password })
7. On success → Sign out and redirect to login page
```

#### 3. MAGIC LINK FLOW
```
1. User receives email with magic link
2. Link contains token_hash and type query params
3. Clicking link redirects to /auth/callback
4. Supabase automatically exchanges token_hash for session
5. AuthCallback handles profile creation if new user
6. Existing users redirected based on user type and status
```

## Files Changed

### New Files Created
- **src/pages/VerifyEmail.tsx** - OTP code input with magic link fallback
- **src/pages/VerifyReset.tsx** - Password reset code verification
- **src/pages/SetNewPassword.tsx** - New password creation after verification

### Updated Files
1. **src/components/auth/AuthDialog.tsx**
   - Removed password fields from signup
   - Changed signup to use signInWithOtp() instead of signUp()
   - Updated password reset to use signInWithOtp()
   - Modified captcha handling for OTP flow
   - Stores signup data in localStorage

2. **src/pages/AuthCallback.tsx**
   - Added magic link token handling
   - Checks email_confirmed_at before proceeding
   - Creates profile with data from metadata and localStorage
   - Handles signup_data JSON parsing

3. **src/hooks/useAuth.ts**
   - Added isEmailVerified state
   - Added isAuthenticatedcheck
   - Added isFullyVerified check
   - Tracks email verification status

4. **src/components/auth/AuthGuard.tsx**
   - Added requireEmailVerified prop
   - Added email verification check before allowing access
   - Redirects unverified users to /verify page

5. **src/App.tsx**
   - Imported new verification pages
   - Added routes for /verify, /verify-reset, /set-new-password
   - Added /dashboard route as alternative to /shop

## Key Features

### Verification Page (/verify)
- Email input field (pre-filled from signup)
- 6-digit code input (numeric only)
- Failed attempt tracking (3 attempts max)
- Resend button with 60-second countdown
- Magic link fallback message
- Success message with auto-redirect

### Verification Reset Page (/verify-reset)
- Email input field
- 6-digit code input
- Failed attempt tracking (3 attempts max)
- Resend button with countdown
- Redirects to /set-new-password on success

### Set New Password Page (/set-new-password)
- Password strength indicator
- Password requirements validation:
  - Minimum 8 characters
  - At least one uppercase letter
  - At least one lowercase letter
  - At least one number
- Confirm password field
- Visual match validation
- Secure session check

## Access Control

### Email Verification Check
Protected routes should use:
```tsx
<AuthGuard requireAuth={true} requireEmailVerified={true} allowedUserTypes={['customer']}>
  <YourComponent />
</AuthGuard>
```

### User States
- `user.email_confirmed_at === null` → User not verified
- `user.email_confirmed_at !== null` → User verified
- `user.email_confirmed_at` automatically set by Supabase after OTP verification

## Environment Configuration

No new environment variables required. Ensure existing Supabase configuration is correct:
- VITE_SUPABASE_URL
- VITE_SUPABASE_ANON_KEY

## Email Template Configuration (Supabase)

Ensure your Supabase project has email templates configured for:
1. **OTP Email** - Should include:
   - 6-digit code
   - Expiration time (usually 1 hour)
   - Magic link to /auth/callback with token_hash

2. **Magic Link Email** - Should include:
   - Clickable link to /auth/callback with token_hash
   - Alternative code option

## Data Flow For New Users

### Signup Data Storage
```javascript
// In AuthDialog, stored in localStorage during signup
{
  signup_email: "user@email.com",
  signup_user_type: "customer" | "vendor",
  signup_customer_data: {
    firstName: string,
    lastName: string,
    phoneNumber: string,
    dob: string,
    gender: string,
    location: string
  },
  signup_vendor_data: {
    firstName: string,
    lastName: string
  }
}

// Passed to signInWithOtp in metadata
{
  user_type: "customer" | "vendor",
  signup_data: JSON.stringify(signupData)
}
```

### Profile Creation
After verification, AuthCallback:
1. Retrieves user_metadata
2. Parses signup_data JSON
3. Merges with stored metadata
4. Creates profile in profiles table
5. Clears localStorage
6. Redirects based on user type

## Failed Attempts Handling

### Strategy
- Track failed attempts in state (not persisted)
- After 3 failed attempts:
  - Show "too many attempts" error
  - Disable code input
  - Enable "Resend Code" button
  - User can request new code to reset counter

### Note
Currently client-side only. For production, implement:
- Rate limiting on backend
- Temporary account lockouts
- Failed attempt logging

## Testing Checklist

### Signup Flow
- [ ] Email input shows on AuthDialog
- [ ] Password button removed
- [ ] OTP email received within 1 minute
- [ ] Code input works on /verify page
- [ ] Invalid code shows error message
- [ ] 3 failed attempts trigger resend button
- [ ] Resend button has 60s countdown
- [ ] Clicking magic link in email verifies user
- [ ] Success redirects to /dashboard or /vendor-onboarding

### Password Reset Flow
- [ ] "Forgot Password" opens reset form
- [ ] OTP email for reset received
- [ ] Code verification works on /verify-reset
- [ ] Invalid code shows error
- [ ] Resend works with countdown
- [ ] Success redirects to /set-new-password
- [ ] Password requirements enforced
- [ ] Confirmation password validated
- [ ] Success signs user out and redirects to home

### Magic Link Flow
- [ ] Email with magic link received
- [ ] Clicking link redirects to /auth/callback
- [ ] Profile created for new users
- [ ] Existing users redirected correctly
- [ ] Unverified users redirected to /verify

### Access Control
- [ ] Unverified users can't access /shop, /dashboard
- [ ] Unverified users redirected to /verify
- [ ] Vendors can't access customer routes
- [ ] Customers can't access vendor routes

## Troubleshooting

### "Too many requests" error
- Supabase has rate limit on OTP sending (default 5 per hour)
- User must wait for countdown or try different email

### Magic link not working
- Check /auth/callback route exists
- Verify emailRedirectTo matches your domain exactly
- Check Supabase email templates include token_hash in link

### Profile creation failing
- Check profiles table schema matches expecteddata
- Verify user_metadata is properly set
- Check localStorage isn't cleared between signup and verify

### User stuck on /verify page
- Check email delivery (spam folder)
- Try resending code
- Verify code expires in Supabase (default 1 hour)

## Security Notes

1. **Passwords**: No longer used in signup/signin, only in profile changes
2. **OTP Tokens**: 6-digit codes valid for 1 hour (configurable in Supabase)
3. **Email Verification**: Required before user can access protected resources
4. **Rate Limiting**: Implement backend rate limiting for production
5. **HTTPS Only**: Magic links only work over HTTPS
6. **No Token Storage**: Client doesn't store OTP tokens, only validates on verification endpoint

## Next Steps

1. **Test all flows** in development environment
2. **Configure Supabase email templates** with proper branding
3. **Set up backend rate limiting** if needed
4. **Update documentation** for users
5. **Monitor email delivery** rates
6. **Plan rollout strategy** for existing users
7. **Implement analytics** to track verification completion rates

## API Integration Points

### Supabase Auth Calls
- `signInWithOtp(email, options)` - Send OTP
- `verifyOtp(email, token, type)` - Validate OTP code
- `updateUser(password)` - Change password
- `getUser()` - Get current user
- `getSession()` - Get session info
- `signOut()` - Sign out user

### Database Operations
- Create profiles during AuthCallback
- Check existing profiles to avoid duplicates
- Update profiles after verification if needed

## Migration Notes

If migrating from password-based auth:
1. Create migration script for existing users
2. Set email_confirmed_at to current time for existing verified users
3. Send verification emails to unverified user
4. Plan communication to users about new login method
5. Support old auth method during transition period (optional)
