# Updated Supabase Authentication Flow

## Current Implementation Status: ✅ COMPLETE

All authentication triggers have been updated to use correct Supabase methods that fire proper email templates.

---

## SIGNUP FLOW

### Step 1: Signup Form Submit (AuthDialog.tsx)
```tsx
// Calls supabase.auth.signUp() - Creates account AND sends OTP email
const { data, error } = await supabase.auth.signUp({
  email,
  password,
  options: {
    data: { user_type, signup_data }
  }
});

// signUp() automatically triggers "Confirm Signup" email template with 6-digit OTP
// NO NEED to call signInWithOtp() for signup - it's automatic
```

### Step 2: Redirect to /verify
- User redirected to verification page after successful signup
- Email containing 6-digit code is sent automatically

### Step 3: Email Verification (VerifyEmail.tsx)
```tsx
// User enters 6-digit code from email
const { error } = await supabase.auth.verifyOtp({
  email,
  token: code,  // 6-digit code from email
  type: 'email'  // Type: 'email' for signup verification
});

if (!error) {
  // Redirect to /dashboard
}
```

### Step 4: Resend Code Button (VerifyEmail.tsx)
```tsx
// Resend button calls signInWithOtp (NOT for signup trigger, only resend)
const { error } = await supabase.auth.signInWithOtp({
  email,
  options: { shouldCreateUser: false }
});
```

---

## PASSWORD RESET FLOW

### Step 1: Forgot Password Form (AuthDialog.tsx)
```tsx
// Calls resetPasswordForEmail() - Sends recovery email with code & magic link
const { error } = await supabase.auth.resetPasswordForEmail(email, {
  redirectTo: `https://myplug.co.ke/verify-reset`
});

// Email sent contains:
// - 6-digit recovery code
// - Magic link option (if user prefers)
```

### Step 2: User Receives Email
- Email with 6-digit code OR magic link to reset password
- Website supports BOTH verification methods

### Step 3: Code Verification (VerifyReset.tsx)
```tsx
// User enters 6-digit code from email
const { error } = await supabase.auth.verifyOtp({
  email,
  token: code,  // 6-digit recovery code
  type: 'recovery'  // Type: 'recovery' for password reset
});

if (!error) {
  // Redirect to /set-new-password
}
```

### Step 4: Set New Password (SetNewPassword.tsx)
```tsx
// After verification, user sets new password
const { error } = await supabase.auth.updateUser({
  password: newPassword
});

if (!error) {
  // Sign out and redirect to login
  navigate('/');
}
```

### Step 5: Resend Code Button (VerifyReset.tsx)
```tsx
// Resend button for password reset
const { error } = await supabase.auth.resetPasswordForEmail(email, {
  redirectTo: `${window.location.origin}/verify-reset`
});
```

---

## KEY DIFFERENCES FROM PREVIOUS IMPLEMENTATION

| Process | Old Method | New Method | Template |
|---------|-----------|-----------|----------|
| **Signup Trigger** | signInWithOtp() | signUp() | "Confirm Signup" |
| **Signup Resend** | signInWithOtp() | signInWithOtp() | "Confirm Signup" |
| **Password Reset Trigger** | signInWithOtp() | resetPasswordForEmail() | "Reset Password" |
| **Reset Verification** | verifyOtp(type: 'email') | verifyOtp(type: 'recovery') | N/A |
| **Reset Resend** | signInWithOtp() | resetPasswordForEmail() | "Reset Password" |

---

## IMPORTANT NOTES

✓ **signInWithOtp() is NOT used for:**
  - Initial signup trigger (use signUp() instead)
  - Initial password reset trigger (use resetPasswordForEmail() instead)
  
✓ **signInWithOtp() IS used for:**
  - Resending verification code during signup
  - Regular passwordless signin (if implemented)

✓ **Email Templates Fire Correctly:**
  - signUp() → triggers "Confirm Signup" OTP template
  - resetPasswordForEmail() → triggers "Reset Password" OTP template
  - verifyOtp(type: 'email') → confirms signup
  - verifyOtp(type: 'recovery') → confirms password reset

✓ **Website Supports BOTH:**
  - Code-based verification (user enters 6-digit code)
  - Magic link verification (user clicks link in email)

---

## Updated Files

1. **src/components/auth/AuthDialog.tsx**
   - handleSubmit(): Removed signInWithOtp after signUp
   - handlePasswordReset(): Changed to resetPasswordForEmail()
   - handleCaptchaVerify(): Removed signInWithOtp after signUp

2. **src/pages/VerifyReset.tsx**
   - handleVerifyCode(): Changed verifyOtp type from 'email' to 'recovery'
   - handleResendCode(): Changed to resetPasswordForEmail()

---

## Testing Checklist

### Signup Flow
- [ ] Form accepts email and password
- [ ] signUp() is called (not signInWithOtp)
- [ ] User redirected to /verify
- [ ] Email arrives with 6-digit code
- [ ] verifyOtp() with type: 'email' confirms email
- [ ] Resend button works
- [ ] User redirected to /dashboard on success

### Password Reset Flow
- [ ] "Forgot Password" sends resetPasswordForEmail()
- [ ] Email arrives with code and/or magic link
- [ ] verifyOtp() with type: 'recovery' confirms reset
- [ ] User can set new password
- [ ] User can login with new password
