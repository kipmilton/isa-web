# Password-Based Signup Implementation

## Summary of Changes

The authentication system has been updated to use **password-based signup with email OTP verification**. Users now:

1. Create an account with Email + Password during signup
2. Verify their email with a 6-digit OTP code
3. Sign in using Email + Password (not OTP)

**Note:** Magic links have been removed - only OTP codes are used for email verification and password recovery.

## File Changes

### 1. `src/components/auth/AuthDialog.tsx`

#### Added Password Fields to Signup Form
- Email input field
- Password input field (with show/hide toggle)
- Confirm password input field (with show/hide toggle)
- Updated message from "No password needed!" to "Create your account and set your password. We'll send a verification code to confirm your email."

#### Updated Signup Validation
- Validates password and confirm password match
- Validates password strength: minimum 8 characters, includes uppercase, lowercase, and number
- Email checking moved after password validation
- Error messages for password mismatches and weak passwords

#### Changed Account Creation Flow
- **Before**: Single call to `signInWithOtp()` with `shouldCreateUser: true`
- **After**: Two separate calls:
  1. `signUp()` with email and password - Creates auth user with password hash
  2. `signInWithOtp()` with `shouldCreateUser: false` - Sends OTP without creating duplicate user

#### Updated Both Signup Paths
- `handleSubmit()` function - Main form submission
- `handleCaptchaVerify()` function - Resumed submission after CAPTCHA verification

### 2. `src/pages/VerifyEmail.tsx`

#### Removed Magic Link Handling
- Removed `handleMagicLink()` useEffect that checked for `token_hash` in URL parameters
- Removed message: "Or use magic link" info box
- Updated to only display OTP code entry form

#### Updated OTP Resend Logic
- Changed `handleResendCode()` from `shouldCreateUser: true` to `shouldCreateUser: false`
- User already created by `signUp()`, so we only need to send OTP for verification

#### Fixed TypeScript Issues
- Added 'loading' status to conditional guard to prevent type narrowing errors

### 3. `src/pages/AuthCallback.tsx`
- **No changes required** - Already handles password-authenticated users correctly
- Profile creation logic remains the same
- Magic link verification works with password-authenticated flow

## Authentication Flow Diagram

### Signup Flow
```
User fills form with:
├── Email
├── Password (validated)
├── Confirm Password (validated)
├── User Type (customer/vendor)
└── Type-specific data

↓

Validation:
├── Email doesn't exist ✓
├── Terms accepted ✓
├── Passwords match ✓
└── Password strength (8+ chars, uppercase, lowercase, number) ✓

↓

Two API Calls:
├── signUp(email, password) → Creates auth user account
└── signInWithOtp(email, shouldCreateUser: false) → Sends OTP code

↓

User redirected to /verify page

↓

User enters 6-digit OTP code via email

↓

verifyOtp(email, code) → Sets email_confirmed_at

↓

Profile created with customer/vendor data

↓

User redirected to:
├── /vendor-onboarding (vendors)
└── /dashboard (customers)
```

### Signin Flow
```
User enters:
├── Email
└── Password

↓

signInWithPassword(email, password)

↓

User session created

↓

Check profile user_type and status

↓

Redirect based on type:
├── /admin (admin)
├── /vendor-dashboard (approved vendor)
├── /vendor-onboarding (pending vendor)
├── /delivery-dashboard (approved delivery)
└── /shop (customer)
```

### Password Reset Flow
```
User enters email

↓

signInWithOtp(email, shouldCreateUser: false) → Sends OTP code

↓

User redirected to /verify-reset

↓

User enters 6-digit OTP code

↓

verifyOtp() succeeds

↓

User redirected to /set-new-password

↓

User updates password via updateUser()

↓

User redirected to signin/dashboard
```

## Testing Checklist

### Signup Tests
- [ ] Form shows email, password, and confirm password fields
- [ ] Password visibility toggle (eye icon) works
- [ ] Weak password rejected (less than 8 chars, missing uppercase, lowercase, or number)
- [ ] Mismatched passwords rejected
- [ ] Existing email shows "Email already taken" error
- [ ] Successful signup sends OTP code to email
- [ ] User redirected to /verify page
- [ ] OTP code entry works (6 digits only)
- [ ] Profile created with customer/vendor data after verification
- [ ] Success redirects: customers → /dashboard, vendors → /vendor-onboarding

### Signin Tests
- [ ] Email + password login works
- [ ] Invalid password shows error
- [ ] Rate limiting works (5 failed attempts)
- [ ] Correct user redirected based on type
- [ ] Email not verified users blocked (if email verification is required)

### Verification Page Tests
- [ ] OTP code input only accepts digits
- [ ] 3-attempt limit enforced
- [ ] Resend countdown timer works (60 seconds)
- [ ] Success message and redirect happens

### Password Reset Tests
- [ ] Password reset email sends OTP code
- [ ] OTP code verification on /verify-reset works
- [ ] Password reset with matching passwords succeeds
- [ ] Password strength validation enforced
- [ ] User can signin with new password

## Security Considerations

✅ **Password Security**
- Passwords hashed by Supabase Auth
- Password strength validated on client and server (8+ chars, uppercase, lowercase, number)
- No passwords stored in localStorage

✅ **Email Verification**
- OTP sent via email (6-digit code, 1 hour expiry)
- Email verification required before profile access
- OTP codes only - no magic links exposed in email

✅ **Account Creation**
- Unique email enforcement via database check
- Two-step process (account creation + email verification)
- No sensitive data in localStorage (only email and type)

⚠️ **Future Considerations**
- Implement email resend rate limiting (currently unlimited)
- Consider password reset link expiry and rate limiting
- Add security questions or 2FA for additional verification
- Monitor OTP code guessing attempts

## Backwards Compatibility

- Existing users can signin with their email + password
- Existing user passwords still work via `signInWithPassword()`
- Old magic link emails will no longer work (only OTP codes now)
- Password reset flow uses OTP codes only

## Next Steps

1. **Test the complete signup flow** with test email and password
2. **Verify OTP delivery** from Supabase email templates
3. **Verify profile creation** with customer/vendor data
4. **Test password reset** with OTP codes
5. **Test OTP code entry** (6 digits, 3-attempt limit)
6. **Check rate limiting** and error messages
7. **Update user documentation** with new password requirement and OTP-only verification
