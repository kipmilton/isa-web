# Pre-Launch Checklist - Dual Verification System

## Code Implementation

### Files Created ✓
- [x] src/pages/VerifyEmail.tsx - OTP code + magic link verification
- [x] src/pages/VerifyReset.tsx - Password reset code verification
- [x] src/pages/SetNewPassword.tsx - New password creation
- [x] IMPLEMENTATION_SUMMARY.md - Documentation
- [x] DUAL_VERIFICATION_SETUP.md - Complete setup guide
- [x] SUPABASE_CONFIGURATION.md - Supabase setup
- [x] QUICK_REFERENCE.md - Developer quick ref

### Files Updated ✓
- [x] src/components/auth/AuthDialog.tsx - OTP signup instead of password
- [x] src/pages/AuthCallback.tsx - Magic link handling & profile creation
- [x] src/hooks/useAuth.ts - Added email verification tracking
- [x] src/components/auth/AuthGuard.tsx - Added requireEmailVerified prop
- [x] src/App.tsx - Added new routes

### Code Quality
- [x] No TypeScript errors
- [x] All imports resolve
- [x] Components export default
- [x] Routes properly formatted
- [x] Error handling in place

---

## Supabase Configuration

### Email Setup
- [ ] Login to Supabase dashboard
- [ ] Navigate to Authentication → Email Templates
- [ ] Update "Confirm signup" template
  - [ ] Add company logo
  - [ ] Add 6-digit code display ({{.Token}})
  - [ ] Add magic link ({{.ConfirmationURL}})
  - [ ] Add contact/support info
  - [ ] Test rendering
- [ ] Update "Magic Link" template (if separate)
  - [ ] Clear instructions for both methods
  - [ ] Add code as fallback
- [ ] Update "Password reset" template
  - [ ] Clear password reset instructions
  - [ ] Add security warning
  - [ ] Add code option
- [ ] Set sender email to yourdomain.com
- [ ] Set sender name to "MyPlug"

### Auth Settings
- [ ] Go to Authentication → Providers
- [ ] Email/Password
  - [ ] Keep enabled for internal use
- [ ] Email (Passwordless)
  - [ ] ✓ Enabled
  - [ ] OTP expiry: 1 hour (default ok)
  - [ ] Autoconfirm: ✗ Disabled
- [ ] Google OAuth (if using)
  - [ ] ✓ Enabled
  - [ ] Redirect URL: yoursite.com/auth/callback
  - [ ] Client ID configured
  - [ ] Client Secret configured

### Security Settings
- [ ] Go to Authentication → Security
- [ ] Email Confirmation
  - [ ] ✓ Required
  - [ ] ✓ Require confirmed email to sign in
- [ ] Session & MFA
  - [ ] Session timeout: 1 hour (default)
  - [ ] Refresh token rotation: enabled
  - [ ] Reuse interval: 10 seconds (default)

### Email Configuration
- [ ] Go to Authentication → Email
- [ ] SMTP Settings
  - [ ] From email: noreply@yourdomain.com
  - [ ] From name: MyPlug
  - [ ] Reply-to: support@yourdomain.com (optional)
- [ ] Rate Limiting
  - [ ] OTP emails: 5 per hour per email (default ok)
  - [ ] Verify limit: 5 attempts per hour
  - [ ] Signup limit: 30 per email per hour

---

## Environment Variables

### .env.local (Development)
```
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJxxxx...
VITE_ENABLE_TURNSTILE=true (if using CAPTCHA)
```

### .env (Production)
- [ ] Same variables set
- [ ] Domain-specific URLs configured
- [ ] Keys rotated if needed
- [ ] No console logs with sensitive data

---

## Testing - Local Development

### Signup Flow
- [ ] **Email input page works**
  - [ ] No password fields visible
  - [ ] "Get OTP Code" button present
  - [ ] Validation shows email required
  - [ ] Account type selector works
  
- [ ] **OTP sent successfully**
  - [ ] "Check your email" message appears
  - [ ] Browser redirects to /verify
  - [ ] Email received within 1 minute
  - [ ] Code visible in email (if testing locally)

- [ ] **Code verification**
  - [ ] Code input shows on /verify page
  - [ ] Email pre-filled if passed
  - [ ] 6-digit code required
  - [ ] Invalid code shows error
  - [ ] Remaining attempts tracked
  
- [ ] **Attempt limiting**
  - [ ] 1st wrong code: error + 2 attempts left
  - [ ] 2nd wrong code: error + 1 attempt left
  - [ ] 3rd wrong code: "Too many attempts"
  - [ ] Resend button appears and enabled
  
- [ ] **Resend countdown**
  - [ ] Button shows "Resend in 60s"
  - [ ] Countdown decrements every second
  - [ ] Button becomes clickable at 0s
  - [ ] New code received on resend

- [ ] **Magic link flow**
  - [ ] Email contains clickable link
  - [ ] Clicking link opens /auth/callback
  - [ ] Shows loading spinner briefly
  - [ ] Redirects to /dashboard on success
  - [ ] No additional input needed

- [ ] **Success flow**
  - [ ] Success message displays
  - [ ] Profile created in database
  - [ ] localStorage cleared
  - [ ] Redirect works (customer → /dashboard, vendor → /vendor-onboarding)

### Password Reset
- [ ] **Reset form appears**
  - [ ] "Forgot Password" link in auth dialog
  - [ ] Email input visible
  - [ ] CAPTCHA loads (if enabled)
  
- [ ] **OTP sent**
  - [ ] "Check your email" message
  - [ ] Redirect to /verify-reset
  - [ ] Email contains code and link

- [ ] **Code verification**
  - [ ] Same flow as signup verify
  - [ ] 3-attempt limit enforced
  - [ ] Resend works

- [ ] **New password**
  - [ ] Redirect to /set-new-password
  - [ ] Session valid (not logged out)
  - [ ] Password strength indicator works
  - [ ] Requirements shown in real-time
  - [ ] Requirements check: 8+ chars, upper, lower, number
  - [ ] Confirm matches validation
  - [ ] Submit allows new password
  
- [ ] **Success**
  - [ ] Success message displays
  - [ ] User automatically signed out
  - [ ] Redirect to home
  - [ ] Can login with new password

### Access Control
- [ ] **Unverified user can't access protected routes**
  - [ ] Try accessing /dashboard → redirects to /verify
  - [ ] Try accessing /shop → block or redirect
  - [ ] No API calls with unverified session
  
- [ ] **Verified user CAN access**
  - [ ] After verification, /dashboard loads
  - [ ] /shop accessible
  - [ ] Other customer routes work

### Magic Link Testing
- [ ] **New user magic link**
  - [ ] Clicking link auto-verifies
  - [ ] Profile creates automatically
  - [ ] Redirect to /dashboard
  - [ ] User fully functional

- [ ] **Recovery magic link**
  - [ ] Reset password magic link works
  - [ ] Redirect to /set-new-password
  - [ ] Can set password
  - [ ] Success signs out

---

## Testing - Email Delivery

### Inbox Tests
- [ ] Open test email account
- [ ] Check spam/promotions folders
- [ ] Verify sender shows "MyPlug noreply@..."
- [ ] All links clickable
- [ ] All buttons formatted correctly
- [ ] Code appears clearly (not cut off)
- [ ] Text readable on mobile
- [ ] Images load correctly
- [ ] No broken layouts

### Link Testing
- [ ] Magic link works (don't break on copy/paste)
- [ ] Expiration works (try after 24 hours)
- [ ] Token appears in URL
- [ ] Redirect goes to correct page
- [ ] Multiple clicks don't double-verify

### Code Testing
- [ ] Code is 6 digits
- [ ] Code is clearly visible
- [ ] Code doesn't expire prematurely
- [ ] Code can only be used once
- [ ] Resending generates new code

---

## Browser/Device Testing

### Desktop Browsers
- [ ] Chrome (latest)
- [ ] Firefox (latest)
- [ ] Safari (latest)
- [ ] Edge (latest)

### Mobile Browsers
- [ ] Chrome Mobile
- [ ] Safari iOS
- [ ] Samsung Internet
- [ ] Firefox Mobile

### Features to Test
- [ ] Form inputs responsive
- [ ] Code input works on mobile keyboard
- [ ] Buttons large enough to tap
- [ ] Links clickable on mobile
- [ ] Magic link works from email app

### Accessibility
- [ ] Tab navigation works
- [ ] Screen reader reads labels
- [ ] Focus visible on inputs
- [ ] Error messages announced
- [ ] Color contrast meets WCAG AA

---

## Performance & Analytics

### Page Load
- [ ] /verify loads < 2 seconds
- [ ] /verify-reset loads < 2 seconds
- [ ] /set-new-password loads < 2 seconds
- [ ] No layout shift (CLS < 0.1)
- [ ] Smooth interactions (FID < 100ms)

### Email Performance
- [ ] Template loads correctly
- [ ] Assets cached properly
- [ ] No blocked requests
- [ ] Images optimized
- [ ] Email size < 100KB

### Monitoring
- [ ] Google Analytics tracking OTP flows
- [ ] Error logging set up
- [ ] Email delivery monitored
- [ ] Rate limiting working

---

## Security Hardening

### HTTPS/SSL
- [ ] All pages served via HTTPS
- [ ] No mixed content
- [ ] SSL certificate valid
- [ ] HSTS header present

### Headers
- [ ] CSP header configured
- [ ] X-Frame-Options set
- [ ] X-Content-Type-Options nosniff
- [ ] Referrer-Policy set

### Input Validation
- [ ] Email validated (RFC 5322 or better)
- [ ] Code input numeric only
- [ ] Password meets requirements
- [ ] No injection possible

### Session Security
- [ ] Session expires after timeout
- [ ] Tokens not logged/printed
- [ ] CSRF protection on forms
- [ ] SameSite cookie attribute set

### Rate Limiting
- [ ] OTP requests limited (5/hour)
- [ ] Verification attempts limited (3+resend)
- [ ] Signup rate limited
- [ ] Server-side validation configured

---

## Logging & Monitoring

### Error Tracking
- [ ] Sentry/Rollbar configured (if using)
- [ ] Error logs captured
- [ ] Email delivery failures monitored
- [ ] Auth errors distinguished

### Usage Analytics
- [ ] Signup start rate tracked
- [ ] Verification completion rate tracked
- [ ] Attempt failure rate tracked
- [ ] Magic link vs code usage ratio
- [ ] Password reset usage rate

### Supabase Monitoring
- [ ] Database error logs reviewed
- [ ] Auth logs checked daily
- [ ] Email sending monitored
- [ ] Rate limit alerts set

---

## User Documentation

### Updated Guides
- [ ] Signup process documented
- [ ] Email verification explained
- [ ] Password reset workflow documented
- [ ] Troubleshooting guide created
- [ ] FAQ updated

### Support Materials
- [ ] Screenshots provided
- [ ] Video walkthrough (optional)
- [ ] Support email templates created
- [ ] FAQ answers prepared

---

## Backup & Disaster Recovery

### Database
- [ ] Supabase auto-backups enabled
- [ ] 7-day retention minimum
- [ ] Manual backup process documented
- [ ] Restore procedure tested

### Email
- [ ] Backup email provider configured
- [ ] Failover tested
- [ ] DNS MX records updated
- [ ] SPF/DKIM configured for backup

---

## Launch Preparation

### 48 Hours Before
- [ ] Final testing complete
- [ ] All team trained
- [ ] Documentation finalized
- [ ] Support team briefed

### 24 Hours Before
- [ ] Database backed up
- [ ] Email templates live
- [ ] Monitoring configured
- [ ] Error tracking active
- [ ] Runbook prepared (how to debug issues)

### Launch Day
- [ ] CEO/Manager approval
- [ ] Monitoring dashboard open
- [ ] Support team on standby
- [ ] Communication plan ready
- [ ] Rollback ready if needed

### Post-Launch (First Week)
- [ ] Daily monitoring of emails
- [ ] Check signup completion rates
- [ ] Monitor error logs
- [ ] Track user feedback
- [ ] Sample verification experience
- [ ] Watch for spam complaints

---

## Rollback Plan (If Needed)

### Keep Old System
- [ ] Disable new OTP flows
- [ ] Re-enable password signup
- [ ] Notify users of issue
- [ ] Schedule maintenance window
- [ ] Update email templates

### Gradual Rollout (Safer Option)
- [ ] Roll out to 10% of users first
- [ ] Monitor for 48 hours
- [ ] Scale to 50% if good
- [ ] Full launch to 100%

---

## Sign-Offs Needed

- [ ] Engineering Lead - Code review
- [ ] Product Manager - Feature completeness
- [ ] QA Lead - Testing complete
- [ ] Security Lead - Security review
- [ ] DevOps - Infrastructure ready
- [ ] Support Manager - Team trained
- [ ] CEO/CTO - Final approval

---

## Post-Launch Tasks (Week 1-4)

### Analytics Review
- [ ] Signup funnel analysis
- [ ] Verification completion rate (target: 95%+)
- [ ] Password reset success rate
- [ ] Error rate by type
- [ ] Email delivery rate

### User Feedback
- [ ] Collect feedback from customers
- [ ] Review support tickets
- [ ] Identify pain points
- [ ] Plan improvements

### Optimization
- [ ] Reduce OTP expiration time if needed
- [ ] Increase rate limits if too tight
- [ ] Optimize email templates
- [ ] Improve error messages

### Documentation Review
- [ ] Update docs based on questions
- [ ] Create FAQs from support tickets
- [ ] Record video tutorials
- [ ] Improve help center

---

## Success Metrics

| Metric | Target | Monitoring |
|--------|--------|-----------|
| Signup completion | 80%+ | Daily |
| OTP delivery | 99%+ | Hourly |
| Verification rate | 95%+ | Daily |
| Password reset success | 90%+ | Daily |
| Magic link CTR | 20%+ | Daily |
| Email bounce rate | <1% | Daily |
| Support tickets | <5/day related | Daily |
| Average completion time | <5 min | Weekly |
| Mobile vs Desktop | 50/50% | Weekly |

---

## Notes

- [ ] Team trained on new system
- [ ] Runbook documented
- [ ] Escalation path clear
- [ ] All team has access to relevant dashboards
- [ ] Communication plan for any issues

---

**Final Sign-Off:**

Engineering Lead: _________________ Date: _______

Product Manager: _________________ Date: _______

CEO/CTO: _________________ Date: _______

---

**Launch Date & Time:** [TO BE FILLED]

**Rollback Trigger:** [TO BE DEFINED]

**Support Contact During Launch:** [PHONE/SLACK]
