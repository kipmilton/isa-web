# Build Plan

Three distinct features, all gated by existing `admin_roles` (adding two role values: `vendor_manager`, `digital_marketing_manager`).

---

## 1. Database (single migration)

**New enum values** on `admin_role` type: `vendor_manager`, `digital_marketing_manager`.

**New tables (all in `public`, with GRANTs + RLS + policies):**

- `employee_targets_config` — `role`, `month` (1–3), `metric_key`, `target_value`. Seeded with vendor + marketing targets. Read: authenticated.
- `vendor_manager_logs` — `id`, `user_id`, `month`, `brand_name`, `contact_email`, `phone`, `outreach_count`, `status` (undecided/accepted/refused/onboarded), `category`, `created_at`. RLS: owner CRUD; admins + main_admin read all.
- `marketing_content_logs` — `id`, `user_id`, `month`, `platform`, `content_type`, `description`, `published_date`, `reach`, `engagement_rate`, `leads`, `created_at`. RLS: same shape.
- `marketing_campaign_logs` — `id`, `user_id`, `month`, `name`, `platform`, `budget_kes`, `reach`, `clicks`, `leads`, `conversion_rate`, `status`, `created_at`. RLS: same shape.
- `product_comments` — `id`, `product_id`, `user_id`, `body`, `is_flagged`, `is_reported`, `report_reason`, `created_at`. RLS: anyone reads; authenticated inserts own; admins delete.
- `product_comment_replies` — `id`, `comment_id`, `vendor_id`, `body`, `created_at`. RLS: anyone reads; only the product's owning vendor inserts; admins delete.
- `comment_user_mutes` — `id`, `user_id`, `muted_at`, `reason`. Auto-populated on 2nd flag.

**Security definer helper**: `has_admin_subrole(_uid, _role text)` reusing existing `admin_roles` table pattern.

---

## 2. Edge function

`post-product-comment` — runs `flagContact()` server-side, inserts into `product_comments` or `product_comment_replies`, auto-mutes after 2 flags, returns redacted text + `is_flagged`.

---

## 3. Frontend — shared utility

`src/lib/flagContact.ts` — regex set for Kenyan phones (`(\+?254|0)(7|1)\d{8}`), email, `@handles`, URLs, and keyword list (whatsapp, telegram, instagram, dm me, call me, find me on). Returns `{ redacted, flagged }`.

---

## 4. Frontend — Vendor Manager dashboard

Route: `/admin/vendor-manager` (gated by `vendor_manager` or `main_admin`).

- `MonthSwitcher` (1/2/3 tabs, amber active).
- 6 KPI cards: Vendors Logged, Onboarded (+ % progress bar), Target Remaining, Calls/Outreach (+ progress), Accepted, Refused.
- Log form (Card): brand, email, phone, outreach count, status select, category select, month.
- Pipeline list: table on desktop, stacked cards on mobile; colour-coded status pill; delete button.
- Vendor application approval section reuses existing `AdminVendorApproval` component, surfaced here for `vendor_manager`.

---

## 5. Frontend — Digital Marketing dashboard

Route: `/admin/marketing` (gated by `digital_marketing_manager` or `main_admin`).

- Same MonthSwitcher.
- 6 KPI cards (signups from `customer_waitlist_surveys` count for the month window; content count; campaigns count; total reach sum; avg engagement; leads sum) each with target + amber progress bar.
- Two side-by-side forms: Log content / Log campaign.
- Two lists below with delete buttons.

---

## 6. Frontend — Admin team performance table

Extend existing admin dashboard with a new `TeamPerformanceTable` section:
- Lists all `admin_roles` rows where role ∈ {vendor_manager, digital_marketing_manager}.
- Columns adapt by role:
  - Vendor manager rows: Vendors Logged, Onboarded, Calls Made, Month-1 progress bar, Accepted, Refused.
  - Marketing manager rows: Content logged, Campaigns run, Signups, Reach, Leads, Month-1 progress bar.
- "Add team member" dialog (email + role) calls existing `create_admin_user` flow.

---

## 7. Frontend — Public Product Q&A

On product detail page, add `ProductQASection` below details:
- Warning banner.
- Comment list with avatars, name, time, body, "Contact info was removed" notice when flagged, indented vendor reply with green "Vendor" badge.
- Compose textarea with real-time `flagContact` warning + Post button (auth gated; redirects to `/signup` if `WAITLIST_MODE`).

---

## 8. Frontend — Vendor comment inbox

In vendor dashboard, under Customer Reviews, add `VendorCommentInbox`:
- Filter by product.
- Row: product name, question preview, timestamp, status dot (orange unanswered / grey replied / red flagged).
- Expand to inline reply box.
- Report button (sets `is_reported` + reason).

---

## 9. Frontend — Admin moderation queue

New section in existing admin panel: lists comments where `is_flagged OR is_reported`. Shows product, commenter, original (stored alongside redacted via `original_body` column — added to migration), redacted, flag reason. Approve / Delete / Warn actions. Auto-mute trigger on 2nd flag (handled by edge function + DB trigger).

---

## Design

All UI uses existing design tokens. Primary action color overridden to `#F5A623` for these new screens via a local `amber` variant on Buttons / Progress / Tabs. Flat white `Card`s, 0.5px border (`border-border/60`), no shadow. Status pills use Tailwind bg/text pairs (green-100/green-800, etc.). Mobile-responsive via existing patterns (table → stacked cards under `md`).

## Guardrails

- Reuses `admin_roles` + `has_admin_role` — no change to existing auth.
- Existing vendor onboarding, product upload, AskMyPlug remain untouched; new Q&A is additive on product page.
- `WaitlistGuard` continues to gate customer features; Q&A posting falls back to signup redirect when in waitlist mode.

Confirm and I'll ship it.
