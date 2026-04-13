# Supabase Configuration for Dual Verification

## Email Templates Setup

### 1. Confirm Signup OTP Template

**Location**: Supabase Dashboard → Authentication → Email Templates → Confirm signup

**Recommended Template**:
```html
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; }
    .container { max-width: 600px; margin: 0 auto; }
    .header { background-color: #f97316; color: white; padding: 20px; text-align: center; }
    .content { padding: 20px; }
    .code-box { 
      background-color: #f3f4f6; 
      border: 2px solid #e5e7eb; 
      padding: 20px; 
      text-align: center; 
      margin: 20px 0; 
      border-radius: 8px;
    }
    .code { font-size: 32px; font-weight: bold; letter-spacing: 4px; font-family: monospace; color: #1f2937; }
    .button { background-color: #f97316; color: white; padding: 12px 30px; text-decoration: none; border-radius: 4px; }
    .footer { background-color: #f9fafb; padding: 20px; text-align: center; font-size: 12px; color: #6b7280; }
    .divider { border-top: 1px solid #e5e7eb; margin: 20px 0; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>MyPlug</h1>
      <p>Verify Your Email</p>
    </div>
    
    <div class="content">
      <p>Welcome to MyPlug! Here's your verification code:</p>
      
      <div class="code-box">
        <div class="code">{{.Token}}</div>
        <p style="color: #6b7280; margin: 10px 0 0 0;">Valid for 1 hour</p>
      </div>
      
      <p>Enter this code on the verification page to complete your signup.</p>
      
      <div class="divider"></div>
      
      <p style="color: #6b7280; font-size: 14px;">Or confirm your email by clicking the button below:</p>
      
      <p style="text-align: center; margin: 20px 0;">
        <a href="{{ .ConfirmationURL }}" class="button">Confirm Email</a>
      </p>
      
      <p style="color: #6b7280; font-size: 12px;">
        If you didn't sign up for MyPlug, you can ignore this email.
      </p>
    </div>
    
    <div class="footer">
      <p>&copy; 2024 MyPlug. All rights reserved.</p>
      <p>Have questions? <a href="https://www.myplug.co.ke/help-center" style="color: #f97316;">Visit our help center</a></p>
    </div>
  </div>
</body>
</html>
```

**Key Elements**:
- `{{.Token}}` - 6-digit code
- `{{.ConfirmationURL}}` - Magic link (includes token_hash)
- Valid for 1 hour
- Clear call-to-action for both methods

---

### 2. Magic Link Email Template

**Location**: Supabase → Email Templates → Invite user

**Recommended Template**:
```html
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; }
    .container { max-width: 600px; margin: 0 auto; }
    .header { background-color: #f97316; color: white; padding: 20px; text-align: center; }
    .content { padding: 20px; }
    .button { background-color: #f97316; color: white; padding: 12px 30px; text-decoration: none; border-radius: 4px; display: inline-block; }
    .footer { background-color: #f9fafb; padding: 20px; text-align: center; font-size: 12px; color: #6b7280; }
    .alt-code { 
      background-color: #fef3c7; 
      border: 1px solid #fde68a; 
      padding: 15px; 
      margin: 20px 0; 
      border-radius: 4px;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>MyPlug</h1>
      <p>Complete Your Email Verification</p>
    </div>
    
    <div class="content">
      <p>Click the button below to verify your email and access MyPlug:</p>
      
      <p style="text-align: center; margin: 30px 0;">
        <a href="{{ .ConfirmationURL }}" class="button">Verify Email</a>
      </p>
      
      <p style="text-align: center; color: #6b7280;">Or copy and paste this link in your browser:</p>
      <p style="word-break: break-all; color: #3b82f6; font-size: 12px;">{{ .ConfirmationURL }}</p>
      
      <div class="alt-code">
        <p style="margin: 0 0 10px 0; color: #92400e; font-size: 12px;"><strong>Can't click the link?</strong></p>
        <p style="margin: 0; color: #92400e;">Go to the verification page and enter this code:</p>
        <p style="margin: 10px 0 0 0; font-family: monospace; font-size: 14px; color: #000;"><strong>{{.Token}}</strong></p>
      </div>
      
      <p style="color: #6b7280; font-size: 12px; margin-top: 20px;">
        This link expires in 24 hours.
      </p>
    </div>
    
    <div class="footer">
      <p>&copy; 2024 MyPlug. All rights reserved.</p>
    </div>
  </div>
</body>
</html>
```

---

### 3. Password Reset Template

**Location**: Supabase → Email Templates → Reset password

**Recommended Template**:
```html
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; }
    .container { max-width: 600px; margin: 0 auto; }
    .header { background-color: #f97316; color: white; padding: 20px; text-align: center; }
    .content { padding: 20px; }
    .code-box { 
      background-color: #f3f4f6; 
      border: 2px solid #e5e7eb; 
      padding: 20px; 
      text-align: center; 
      margin: 20px 0; 
      border-radius: 8px;
    }
    .code { font-size: 32px; font-weight: bold; letter-spacing: 4px; font-family: monospace; color: #1f2937; }
    .button { background-color: #f97316; color: white; padding: 12px 30px; text-decoration: none; border-radius: 4px; }
    .warning { 
      background-color: #fee2e2; 
      border: 1px solid #fecaca; 
      padding: 15px; 
      margin: 20px 0; 
      border-radius: 4px;
      color: #991b1b;
    }
    .footer { background-color: #f9fafb; padding: 20px; text-align: center; font-size: 12px; color: #6b7280; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>MyPlug</h1>
      <p>Reset Your Password</p>
    </div>
    
    <div class="content">
      <p>We received a request to reset your MyPlug password. Here's your verification code:</p>
      
      <div class="code-box">
        <div class="code">{{.Token}}</div>
        <p style="color: #6b7280; margin: 10px 0 0 0;">Valid for 1 hour</p>
      </div>
      
      <p>Enter this code on the password reset page to create a new password.</p>
      
      <p style="text-align: center; margin: 30px 0;">
        <a href="{{ .ConfirmationURL }}" class="button">Reset Password</a>
      </p>
      
      <div class="warning">
        <strong>⚠️ Security Notice</strong>
        <p style="margin: 10px 0 0 0;">If you didn't request a password reset, you can safely ignore this email. Your account is secure.</p>
      </div>
      
      <p style="color: #6b7280; font-size: 12px;">
        For security reasons, do not share this code with anyone.
      </p>
    </div>
    
    <div class="footer">
      <p>&copy; 2024 MyPlug. All rights reserved.</p>
      <p><a href="https://www.myplug.co.ke/help-center" style="color: #f97316;">Need help?</a></p>
    </div>
  </div>
</body>
</html>
```

---

## Supabase Settings Configuration

### 1. Authentication → Providers

**Email/Password**
- ✓ Enabled (for admin management, not user signup)

**Email (Passwordless)**
- ✓ Enabled
- OTP expiry: 1 hour (default)
- Autoconfirm: ✗ Disabled (users must verify)

**Google OAuth** (if using)
- ✓ Enabled
- Redirect URL: `https://yourdomain.com/auth/callback`

### 2. Authentication → Email

**Sender**
- From email: `noreply@yourdomain.com`
- From name: `MyPlug`

**Email Confirming Email**
- ✓ Enabled (double-check for sensitive changes)

**Email Change**
- ✓ Enabled

**Rate Limiting**
- OTP sends: 5 per hour per email (default)
- Adjust if users complaining (max 60/hour recommended)

### 3. Authentication → Security

**Email Verification**
- Required: ✓ Yes
- Users must verify before access

**JWKS URL**
- Default: Use Supabase default

### 4. Database → Extensions (if custom)

Enable:
- `pgsodium` (for encryption)
- `pg_cron` (for scheduled tasks)

---

## Database Schema Required

### profiles table

```sql
CREATE TABLE profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text UNIQUE NOT NULL,
  user_type text NOT NULL DEFAULT 'customer' CHECK (user_type IN ('customer', 'vendor', 'admin', 'delivery')),
  first_name text,
  last_name text,
  phone_number text,
  date_of_birth date,
  age integer,
  gender text,
  location text,
  avatar_url text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  account_setup_completed boolean DEFAULT false,
  created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);

-- Enable RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can view own profile"
  ON profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  USING (auth.uid() = id);

CREATE POLICY "Public can read vendor profiles"
  ON profiles FOR SELECT
  USING (user_type = 'vendor' AND status = 'approved');
```

---

## Testing Email Delivery

### In Development

1. **Use Supabase Logs**
   - Go to Authentication → Logs
   - Check for OTP_SENT events
   - Verify email was triggered

2. **Test with Real Email**
   - Use test email (Gmail, Outlook)
   - Check spam folder
   - Verify links work

3. **Test Code vs Link**
   - Try all 6 digits correct → should succeed
   - Try 5 digits → should fail
   - Try magic link → should auto-verify

### Monitoring

Check Supabase logs for:
- `USER_SIGNEDUP` - New user creation
- `USER_INVITED` - Invite sent
- `OTP_SENT` - Code sent
- `USER_INVITE_ACCEPTED` - Magic link clicked
- Auth errors with full messages

---

## Production Checklist

- [ ] Email templates customized with brand colors
- [ ] From address set to valid sending domain
- [ ] DKIM, SPF, DMARC configured
- [ ] Reply-to address set
- [ ] Rate limiting configured (default 5/hour OK)
- [ ] Email OTP expiry set (1 hour recommended)
- [ ] Backup email provider configured (optional)
- [ ] Bounce handling configured
- [ ] Unsubscribe link included (optional for OTP)
- [ ] Load testing with temporary code increases
- [ ] Monitoring/alerts for email failures
- [ ] Support team trained on reset process

---

## Backup Email Configuration

If using alternative email provider (SendGrid, AWS SES, etc.):

1. Go to Authentication → Email Templates
2. Toggle custom SMTP in each template
3. Configure SMTP settings:
   - Host
   - Port (usually 587 or 465)
   - Username/Password
   - From address
4. Test sending to confirm delivery

---

## Common Issues & Solutions

### Issue: Emails not received
**Solutions**:
1. Check spam/promotions folder
2. Verify domain reputation
3. Check rate limiting (5/hour default)
4. Verify email in test account settings
5. Check Supabase logs for errors

### Issue: Magic link not working
**Solutions**:
1. Verify `emailRedirectTo` URL matches exactly
2. Check link in email includes `token_hash`
3. Verify `/auth/callback` route exists
4. Check browser console for errors

### Issue: OTP code not working
**Solutions**:
1. Verify exact 6 digits copied correctly
2. Check code hasn't expired (1 hour default)
3. Try resending for new code
4. Check user entered correct email

### Issue: Users can't reset password
**Solutions**:
1. Verify user account exists
2. Check email delivery
3. Verify recovery setting enabled in Supabase
4. Check password requirements met (8+ chars, mixed case, number)

---

## API Rate Limits by Supabase Plan

| Plan | Requests/sec | OTP emails/hour | Cost |
|------|---|---|---|
| Free | 10 | 5 | $0 |
| Pro | 100 | 20 | $25+ |
| Team | 300 | 50 | Custom |

Consider upgrading if you expect high signup volume.

---

## Helpful Resources

- [Supabase Auth Docs](https://supabase.com/docs/guides/auth)
- [Email OTP Configuration](https://supabase.com/docs/guides/auth/auth-otp)
- [Email Templates Guide](https://supabase.com/docs/guides/auth/auth-email-templates)
- [Row Level Security](https://supabase.com/docs/guides/auth/row-level-security)
- [Monitoring & Logs](https://supabase.com/docs/guides/platform/logs)
