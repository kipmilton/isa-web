
# MyPlug Pre-Launch Waitlist & Chat Reliability

Two coordinated workstreams. All changes are website-only, backward-compatible, and gated behind a single flag that can be flipped at launch.

---

## A. Global Waitlist Mode Flag

**New file:** `src/config/waitlistMode.ts`
```ts
export const WAITLIST_MODE = true; // flip to false at launch
export const WAITLIST_BYPASS_ROLES = ['super_admin','admin']; // admins bypass
```

Single source of truth. Imported wherever gating is checked.

---

## B. Signup Simplification (County-only)

1. **Forms updated** to remove Constituency/Ward UI and validation:
   - `src/components/auth/LocationSelect.tsx` — strip Constituency/Ward selects; keep County only. Component continues to emit the same shape (constituency/ward = null) so callers don't break.
   - `src/components/auth/AuthDialog.tsx`, `VendorApplicationForm.tsx`, `Profile.tsx`, `VendorOnboarding.tsx`, `AccountSetupModal.tsx` — remove any Constituency/Ward field rendering and required-validation. Keep DB columns intact (read tolerant, write null).
2. **Existing data preserved** — no migration drops `constituency`/`ward` columns. Forms just stop writing them.
3. **Full-page signup** — Replace AuthDialog modal trigger paths used for *signup* with navigation to a new full-page route `/signup` (`src/pages/Signup.tsx`). The dialog remains available for login-only quick flows; signup CTAs (header, GuestTeaser, etc.) point to `/signup`. Login stays as dialog (no UX regression).

---

## C. Silent IP-Based Location Capture

**Migration:** create `public.user_location_signals`:
- `id uuid pk`, `user_id uuid fk auth.users`, `detected_ip text`, `detected_city text`, `detected_region text`, `detected_country text`, `source text` (signup|login), `created_at`
- RLS: insert via service_role only; select via admin role; user cannot read own row (IP never exposed).
- GRANTs: `service_role` ALL, `authenticated` none, `anon` none.

**New edge function:** `capture-ip-location`
- Reads `x-forwarded-for` / `cf-connecting-ip` from request headers.
- Calls a free IP geo lookup (ipapi.co — no key needed) server-side.
- Inserts into `user_location_signals` using service role.
- Called once on signup success and on first login per session (client invokes; server reads IP from request).

Client never sees the IP. Returns only `{ ok: true }`.

---

## D. Waitlist Gating

1. **New survey surface:** Reuse existing `src/pages/Waitlist.tsx` (shopper) and add minimal `VendorWaitlist` variant inside the same page (toggle by `?type=vendor` or by `profiles.account_type`).
2. **Success/"You're In" screen** — already partially exists; add unclickable social handles:
   - `Follow @myplug.co.ke on TikTok` (disabled button)
   - `Follow @myplug.co.ke on Instagram` (disabled button)
   - `I'll come back later` (signs out / goes home)
3. **Route guard:** new `src/components/auth/WaitlistGuard.tsx`
   - If `WAITLIST_MODE && user && !isAdmin` → redirect any non-`/`, non-`/waitlist`, non-`/auth*` route to `/waitlist`.
   - If `WAITLIST_MODE && !user` and route is gated feature (chat, gift, shop, dashboard) → redirect to `/signup`.
   - Home `/` always passes.
4. **Wire guard** in `src/App.tsx` around protected routes (AskMyPlug/Chat, Gift, ShopDashboard, VendorDashboard, MyOrders, etc.).
5. Code for chat/gift/shop is **untouched** — only the route wrapper redirects.

---

## E. Admin Waitlist View

Extend existing `src/components/admin/sections/AdminWaitlist.tsx`:
- Add tab/filter for Vendor vs Shopper.
- Join with `user_location_signals` (latest per user) to display `detected_city/region`.
- Show `source_platform` column (read from existing `customer_waitlist_surveys.source` if present; else "web").
- CSV export includes new fields.

---

## F. AskMyPlug Chat Reliability Fixes

All edits in `src/pages/Chat.tsx` (AskMyPlug) and `src/components/shop/ChatProductCard.tsx` helpers:

1. **Empty reply fallback** — add `else` after `if (chatResult?.response)` that pushes a "Something went wrong generating a reply. Please try again." assistant message.
2. **Empty product grid fallback** — in message render loop, when `message_type === 'product_card'` and products array is empty, render "Couldn't load product suggestions for this message. Try asking again."
3. **Widen `getChatMessageProducts`** to also check `msg.product_snapshot`, `metadata?.product_snapshot`, `msg.product_cards`.
4. **20s timeout + retry** on `supabase.functions.invoke('myplug-chat', ...)` via `Promise.race`. On timeout: push fallback assistant message + mark user message with `retryable: true`; add small "Retry" button on the user bubble that re-runs send with same text.
5. **Full product snapshot at send time** — when chat returns products, the frontend stores the full normalized snapshot (id, name, price, original_price, image_url, description, rating, review_count) directly on the assistant message before persisting. Sent to backend as `metadata.product_snapshot` in the message persistence call so reloads/shares render with no re-fetch.
6. **`hydrateMessageProducts` short-circuit** — skip live re-fetch when each product already has resolved name + price + image URL. Only fall back for legacy messages.

---

## G. Database Migrations

Single migration:
- `CREATE TABLE public.user_location_signals` + GRANTs + RLS (admins read, service_role write).
- No drops, no required-column changes.

---

## H. Files Changed (estimate)

**New:**
- `src/config/waitlistMode.ts`
- `src/components/auth/WaitlistGuard.tsx`
- `src/pages/Signup.tsx`
- `supabase/functions/capture-ip-location/index.ts`
- `supabase/migrations/<ts>_user_location_signals.sql`

**Edited:**
- `src/App.tsx` (route guard + /signup route)
- `src/components/auth/LocationSelect.tsx`
- `src/components/auth/AuthDialog.tsx`
- `src/components/vendor/VendorApplicationForm.tsx`
- `src/pages/Profile.tsx`, `src/pages/VendorOnboarding.tsx`
- `src/components/AccountSetupModal.tsx`
- `src/pages/Waitlist.tsx` (vendor variant + social buttons + I'll come back later)
- `src/components/admin/sections/AdminWaitlist.tsx`
- `src/pages/Chat.tsx` (AskMyPlug fixes 1, 2, 4, 5, 6)
- helper file containing `getChatMessageProducts`/`hydrateMessageProducts` (likely `src/services/chatService.ts`)
- Signup CTA call sites (Header, GuestTeaser) → navigate to `/signup`

---

## I. Risks & Mitigations

- **Risk:** existing components reading `constituency`/`ward` from profile may render blanks. **Mitigation:** make reads tolerant (`?? ''`).
- **Risk:** WaitlistGuard accidentally locks out admins. **Mitigation:** explicit role check via `user_roles` table (existing pattern).
- **Risk:** chat snapshot persistence depends on backend accepting `metadata.product_snapshot`. **Mitigation:** send it always; backend is shared and tolerant of extra metadata keys (confirmed by existing `metadata` column on `chat_messages`).
- **Risk:** IP geolocation third-party rate limits. **Mitigation:** swallow errors silently; row simply not inserted.

---

## J. Post-Launch Toggle

Flip `WAITLIST_MODE = false` in `src/config/waitlistMode.ts`. All gating disappears; signup form stays simplified (county-only) permanently.
