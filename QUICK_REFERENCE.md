# Quick Reference - Dual Verification System

## Routes Quick Reference

```
Public Routes (No Auth Required)
├── /                          Home page
├── /vendors                    Vendor listing
├── /chat                       Chat interface
├── /gift                       Gift page
├── /help-center                Help center
├── /shared/:shareCode          Shared content
├── /verify                     Email OTP verification
├── /verify-reset               Password reset verification
├── /set-new-password           Create new password
├── /auth/callback              OAuth & magic link handler
├── /auth/verify                Legacy verification
├── /auth/reset-password        Legacy password reset
└── /*                          404 Not Found

Protected Routes (Customers)
├── /shop                       Shop dashboard (requires verified email)
├── /dashboard                  Alternative shop dashboard (requires verified email)
├── /product/:productId         Product details (requires verified email)
├── /my-orders                  Order history (requires verified email)
├── /profile                    Profile settings (requires verified email)
├── /shipping                   Shipping info (requires verified email)
└── /premium                    Premium subscription (requires verified email)

Protected Routes (Vendors)
├── /vendor-dashboard           Vendor dashboard (approved only)
├── /vendor-order/:orderId      Order details (approved only)
├── /vendor-status              Status/progress (pending only)
├── /vendor-onboarding          Onboarding flow (pending only)
├── /vendor-subscription        Subscription settings (approved only)
└── /vendor-rejection           Rejection info (rejected only)

Protected Routes (Delivery)
├── /delivery-dashboard         Delivery dashboard (approved only)
├── /delivery-pending           Onboarding (pending only)
└── /delivery-rejection         Rejection info (rejected only)

Admin Routes
└── /admin                      Admin dashboard (admin only)
```

## Component Reference

### useAuth Hook
```ts
const {
  user,                   // User object or null
  loading,                // Is fetching session
  isEmailVerified,        // Email is confirmed_at
  isAuthenticated,        // Has active session
  isFullyVerified,        // Has session AND email verified
  signOut(): Promise,     // Sign out user
  isVendor(): Promise     // Check if vendor approved
} = useAuth()
```

### AuthGuard Component
```tsx
<AuthGuard
  requireAuth={true}              // Must be logged in
  requireEmailVerified={true}     // Must have verified email
  allowedUserTypes={['customer']} // Allowed user types
  allowedVendorStatuses={['approved']} // Vendor status filter
>
  <YourComponent />
</AuthGuard>
```

## Signup Flow (Code Example)

```ts
// 1. User submits email
const email = "user@example.com"

// 2. Send OTP
const { error: otpError } = await supabase.auth.signInWithOtp({
  email,
  options: {
    emailRedirectTo: `${window.location.origin}/auth/callback`,
    shouldCreateUser: true,
    data: {
      user_type: 'customer',
      signup_data: JSON.stringify({
        firstName: 'John',
        lastName: 'Doe',
        phoneNumber: '+254...',
        dob: '1990-01-01',
        gender: 'male',
        location: 'Nairobi, Kenya'
      })
    }
  }
})

// 3. Store data
localStorage.setItem('signup_email', email)
localStorage.setItem('signup_user_type', 'customer')

// 4. Redirect to /verify
navigate('/verify', { state: { email } })

// 5. User enters code or clicks link
// VerifyEmail.tsx handles both paths
```

## Password Reset Flow (Code Example)

```ts
// 1. User enters email
const resetEmail = "user@example.com"

// 2. Send OTP
const { error } = await supabase.auth.signInWithOtp({
  email: resetEmail,
  options: {
    emailRedirectTo: `${window.location.origin}/auth/callback`,
    shouldCreateUser: false
  }
})

// 3. Store email
localStorage.setItem('reset_email', resetEmail)

// 4. Redirect to /verify-reset
navigate('/verify-reset', { state: { email: resetEmail } })

// 5. Verify code
const { error } = await supabase.auth.verifyOtp({
  email: resetEmail,
  token: code, // 6 digits
  type: 'email'
})

// 6. Redirect to /set-new-password
navigate('/set-new-password', { state: { email: resetEmail } })

// 7. Create new password
const { error } = await supabase.auth.updateUser({
  password: '...NewSecurePassword123'
})
```

## Magic Link Flow (Automatic)

```ts
// User clicks link in email
// Link: https://yoursite.com/auth/callback?token_hash=xxx&type=email

// AuthCallback.tsx automatically:
// 1. Extracts token_hash from URL
// 2. Supabase exchanges it for session
// 3. Gets user from session
// 4. Creates profile if new user
// 5. Redirects based on user type
```

## Key Functions

### Send OTP
```ts
supabase.auth.signInWithOtp({
  email: string,
  options?: {
    emailRedirectTo?: string,      // Where magic link goes
    shouldCreateUser?: boolean,     // Create if doesn't exist
    captchaToken?: string,         // Optional CAPTCHA
    data?: Record<string, any>     // Store in metadata
  }
})
// Returns: { data, error }
```

### Verify OTP
```ts
supabase.auth.verifyOtp({
  email: string,          // User email
  token: string,          // 6-digit code OR token from URL
  type: 'email'           // Always 'email' for passwordless
})
// Returns: { data, error }
// Note: This consumes the token - can't be used twice
```

### Update Password
```ts
supabase.auth.updateUser({
  password: string        // New password (8+ chars, mixed case, number)
})
// Returns: { data, error }
// Note: Requires valid session (from OTP verify)
```

### Get Current User
```ts
const { data: { user } } = await supabase.auth.getUser()
// Returns user with email_confirmed_at field
```

### Check Session
```ts
const { data: { session } } = await supabase.auth.getSession()
// Returns session object or null
```

## localStorage Keys Used

```ts
// During signup (cleared after verification)
'signup_email'          // String: user@email.com
'signup_user_type'      // String: 'customer' | 'vendor'
'signup_customer_data'  // JSON: { firstName, lastName, ... }
'signup_vendor_data'    // JSON: { firstName, lastName }

// During password reset (cleared after password set)
'reset_email'           // String: user@email.com
'reset_verified_email'  // String: confirmed email after verify
```

## Error Handling

```ts
// Common errors you'll see:

// OTP already used
"Token has expired or is invalid"

// Too many attempts
"Rate limit exceeded"

// Email not found
"User not found"

// Wrong code
"Invalid verification code"

// Password doesn't meet requirements
"Password must contain..."

// Account already exists
"User already registered"
```

## Status Codes for UX

### Signup
- **idle** → Waiting for user input
- **loading** → Sending OTP or verifying
- **success** → Email verified, profile created, redirecting
- **error** → Bad code, retry available
- **too-many-attempts** → 3+ failures, resend required

### Password Reset
- **idle** → On verify or ready pages
- **loading** → Processing code or update
- **success** → Password updated, signing out
- **error** → Bad code or password issue

### Set New Password
- **ready** → Showing form
- **submitting** → Updating password
- **success** → Password set, redirecting to login
- **error** → Update failed, show message

## Testing With Supabase

### Instant Token Testing
In development, Supabase provides instant codes:

1. Use magic link in email (fastest for testing)
2. Request code via Supabase dashboard
3. Use test user in Edge Functions

### Email Debugging
```
Supabase Dashboard → Authentication → Logs
Watch for: OTP_SENT, VERIFY_OTP events
Check timestamps and error messages
```

## Troubleshooting Checklist

- [ ] Is Supabase project configured with email OTP?
- [ ] Is `requireEmailVerified` prop set on protected routes?
- [ ] Are email templates configured in Supabase?
- [ ] Does /auth/callback route exist?
- [ ] Is localStorage working (not in private mode)?
- [ ] Are error messages appearing in console?
- [ ] Is user.email_confirmed_at populated after verification?
- [ ] Are profiles being created in database?
- [ ] Is emailRedirectTo URL correct (matching your domain)?

## Performance Tips

1. **Pre-fill email** on /verify page if coming from signup
2. **Cache user profile** in context to avoid repeated queries
3. **Debounce password validation** for real-time feedback
4. **Lazy load** vendor/customer specific components
5. **Optimize email templates** to reduce file size

## Security Best Practices

1. **Never log tokens** in console
2. **Always use HTTPS** (magic links won't work over HTTP)
3. **Validate on backend** if doing sensitive operations
4. **Clear localStorage** after verification
5. **Use secure cookies** for session storage
6. **Set strong password requirements** (8+, mixed case, number)
7. **Rate limit OTP requests** (default 5/hour)
8. **Log authentication events** for audits

## Mobile App Integration

### For Mobile App (Code Only)
```ts
// Mobile doesn't get magic links (can't open email client)
// Only show OTP code input

// Request code
supabase.auth.signInWithOtp({
  email,
  options: { shouldCreateUser: true }
})

// Verify code on app
supabase.auth.verifyOtp({
  email,
  token: sixDigitCode,
  type: 'email'
})

// Deep link can optionally go to /auth/callback
// But mobile should use code exclusively
```

### For Website (Both)
```ts
// Website can use code OR click link
// Magic link redirects to /auth/callback
// OTP code input on /verify page
```

## Documentation Files

- `IMPLEMENTATION_SUMMARY.md` - Before/after comparison
- `DUAL_VERIFICATION_SETUP.md` - Full architecture & flows
- `SUPABASE_CONFIGURATION.md` - Email templates & configuration
- This file → Quick reference for developers
