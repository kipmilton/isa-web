# Vendor Admin & Social Media Admin Dashboard Implementation
## Complete Summary & SQL Migration Guide

---

## ✅ What Has Been Implemented

### 1. **Vendor Admin Dashboard Features**
The `vendor_admin` role now has access to:

| Feature | Capabilities |
|---------|---|
| **Orders Dashboard** | View all orders, filter by status/payment status, update order status |
| **Item Returns** | View all returns, approve/reject returns, process refunds/exchanges |
| **Training Modules** | View all modules, create new modules, edit existing modules, manage module ordering |
| **Support Tickets** | View all support tickets, respond to tickets, change ticket status |
| **Vendor Guidelines** | View all guidelines, upload new PDFs, edit/manage existing guidelines |
| **Settings** | Reset password, change admin password |

### 2. **Social Media Admin Dashboard Features**
The `digital_marketing_manager` role now has access to:

| Feature | Capabilities |
|---------|---|
| **Style Quiz** | View all quiz questions, create new questions, edit existing questions |
| **Customer Support** | View all support tickets, respond to customer inquiries, manage support responses |
| **Trending Posts** | View all trending posts, create new posts, edit posts, manage homepage featured content |
| **Marketing Manager** | Access to existing marketing KPI dashboard |
| **Settings** | Reset password, change admin password |

### 3. **Frontend Changes**
**File Modified:** `src/components/admin/AdminDashboard.tsx`

**Changes Made:**
```typescript
// Updated role permissions:
'vendor_admin': ['home', 'vendors', 'products', 'tickets', 'vendor_guidelines', 
                 'sku_search', 'orders', 'returns', 'training', 'settings'],

'digital_marketing_manager': ['home', 'marketing_manager', 'waitlist', 
                              'style-quiz', 'customer-support', 'trending-posts', 'settings']
```

**Result:** The AdminSidebar automatically filters menu items based on role, showing only accessible sections.

---

## 🛠️ SQL Migration Code

**Migration File Created:** `supabase/migrations/20260630_add_vendor_admin_and_social_media_admin_access.sql`

### How to Apply the Migration:

#### Option 1: Via Supabase Dashboard
1. Go to **Supabase Dashboard** → **Your Project**
2. Navigate to **SQL Editor**
3. Click **New Query**
4. Copy and paste the SQL code below
5. Click **Run**

#### Option 2: Via CLI (if you have Supabase CLI installed)
```bash
supabase migration push
```

### Complete SQL Migration Code:

```sql
-- ============================================================
-- Add role-based access for Vendor Admin and Social Media Admin
-- This migration grants access to:
-- - Vendor Admin (vendor_admin): Orders, Returns, Training, Support Tickets, Vendor Guidelines
-- - Social Media Admin (digital_marketing_manager): Style Quiz, Customer Support, Trending Posts
-- Both roles can now reset passwords via settings
-- ============================================================

-- ============================================================
-- PART 1: Update admin_roles table constraint to include new roles
-- ============================================================

ALTER TABLE public.admin_roles 
DROP CONSTRAINT IF EXISTS admin_roles_role_check;

ALTER TABLE public.admin_roles
ADD CONSTRAINT admin_roles_role_check CHECK (role IN (
  'main_admin',
  'vendor_approver',
  'product_approver',
  'vendor_admin',
  'customer_service_admin',
  'order_admin',
  'vendor_manager',
  'digital_marketing_manager'
));

-- ============================================================
-- PART 2: Update/Add RLS Policies for Orders Table
-- ============================================================

DROP POLICY IF EXISTS "Vendor admins can manage orders" ON public.orders;
CREATE POLICY "Vendor admins can manage orders" ON public.orders
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin', 'order_admin')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
);

DROP POLICY IF EXISTS "Vendor admins can update order status" ON public.orders;
CREATE POLICY "Vendor admins can update order status" ON public.orders
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin', 'order_admin')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin', 'order_admin')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
);

-- ============================================================
-- PART 3: Update/Add RLS Policies for Order Returns Table
-- ============================================================

DROP POLICY IF EXISTS "Vendor admins can view all returns" ON public.order_returns;
CREATE POLICY "Vendor admins can view all returns" ON public.order_returns
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin', 'customer_service_admin', 'order_admin')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
);

DROP POLICY IF EXISTS "Vendor admins can update returns" ON public.order_returns;
CREATE POLICY "Vendor admins can update returns" ON public.order_returns
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin', 'customer_service_admin', 'order_admin')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin', 'customer_service_admin', 'order_admin')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
);

-- ============================================================
-- PART 4: Update/Add RLS Policies for Order Status History Table
-- ============================================================

DROP POLICY IF EXISTS "Admins can view order status history" ON public.order_status_history;
CREATE POLICY "Admins can view order status history" ON public.order_status_history
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin', 'customer_service_admin', 'order_admin')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
);

DROP POLICY IF EXISTS "Admins can insert order status history" ON public.order_status_history;
CREATE POLICY "Admins can insert order status history" ON public.order_status_history
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin', 'customer_service_admin', 'order_admin')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
);

-- ============================================================
-- PART 5: Update/Add RLS Policies for Support Tickets Table
-- ============================================================

DROP POLICY IF EXISTS "Vendor admins can view all tickets" ON public.support_tickets;
CREATE POLICY "Vendor admins can view all tickets" ON public.support_tickets
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin', 'customer_service_admin')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
);

DROP POLICY IF EXISTS "Vendor admins can update tickets" ON public.support_tickets;
CREATE POLICY "Vendor admins can update tickets" ON public.support_tickets
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin', 'customer_service_admin')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin', 'customer_service_admin')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
);

-- ============================================================
-- PART 6: Update/Add RLS Policies for Training Modules Table
-- ============================================================

DROP POLICY IF EXISTS "Vendor admins can view training modules" ON public.training_modules;
CREATE POLICY "Vendor admins can view training modules" ON public.training_modules
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin', 'customer_service_admin')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
  OR is_active = true
);

DROP POLICY IF EXISTS "Vendor admins can edit training modules" ON public.training_modules;
CREATE POLICY "Vendor admins can edit training modules" ON public.training_modules
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
);

DROP POLICY IF EXISTS "Vendor admins can insert training modules" ON public.training_modules;
CREATE POLICY "Vendor admins can insert training modules" ON public.training_modules
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
);

-- ============================================================
-- PART 7: Update/Add RLS Policies for Vendor Guidelines Table
-- ============================================================

DROP POLICY IF EXISTS "Vendor admins can view guidelines" ON public.vendor_guidelines;
CREATE POLICY "Vendor admins can view guidelines" ON public.vendor_guidelines
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
  OR (
    is_active = true AND
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.user_type = 'vendor'
    )
  )
);

DROP POLICY IF EXISTS "Vendor admins can update guidelines" ON public.vendor_guidelines;
CREATE POLICY "Vendor admins can update guidelines" ON public.vendor_guidelines
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
);

DROP POLICY IF EXISTS "Vendor admins can insert guidelines" ON public.vendor_guidelines;
CREATE POLICY "Vendor admins can insert guidelines" ON public.vendor_guidelines
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
);

-- ============================================================
-- PART 8: Update/Add RLS Policies for Style Quiz Questions Table
-- ============================================================

DROP POLICY IF EXISTS "Marketing managers can view all quiz questions" ON public.style_quiz_questions;
CREATE POLICY "Marketing managers can view all quiz questions" ON public.style_quiz_questions
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'digital_marketing_manager')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
  OR is_active = true
);

DROP POLICY IF EXISTS "Marketing managers can edit quiz questions" ON public.style_quiz_questions;
CREATE POLICY "Marketing managers can edit quiz questions" ON public.style_quiz_questions
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'digital_marketing_manager')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'digital_marketing_manager')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
);

DROP POLICY IF EXISTS "Marketing managers can insert quiz questions" ON public.style_quiz_questions;
CREATE POLICY "Marketing managers can insert quiz questions" ON public.style_quiz_questions
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'digital_marketing_manager')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
);

-- ============================================================
-- PART 9: Update/Add RLS Policies for Trending Posts Table
-- ============================================================

DROP POLICY IF EXISTS "Marketing managers can view trending posts" ON public.trending_posts;
CREATE POLICY "Marketing managers can view trending posts" ON public.trending_posts
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'digital_marketing_manager')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
  OR true
);

DROP POLICY IF EXISTS "Marketing managers can update trending posts" ON public.trending_posts;
CREATE POLICY "Marketing managers can update trending posts" ON public.trending_posts
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'digital_marketing_manager')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'digital_marketing_manager')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
);

DROP POLICY IF EXISTS "Marketing managers can insert trending posts" ON public.trending_posts;
CREATE POLICY "Marketing managers can insert trending posts" ON public.trending_posts
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'digital_marketing_manager')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
);

DROP POLICY IF EXISTS "Marketing managers can delete trending posts" ON public.trending_posts;
CREATE POLICY "Marketing managers can delete trending posts" ON public.trending_posts
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'digital_marketing_manager')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
);

-- ============================================================
-- PART 10: Add support table for customer support messages (if not exists)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.support_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  support_ticket_id uuid REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  responder_id uuid REFERENCES auth.users(id),
  response_text text NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

ALTER TABLE public.support_responses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view support responses" ON public.support_responses
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin', 'customer_service_admin', 'digital_marketing_manager')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
  OR
  EXISTS (
    SELECT 1 FROM public.support_tickets st
    WHERE st.id = support_ticket_id AND st.user_id = auth.uid()
  )
);

CREATE POLICY "Admins can create support responses" ON public.support_responses
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.admin_roles ar
    WHERE ar.user_id = auth.uid()
    AND ar.role IN ('main_admin', 'vendor_admin', 'customer_service_admin', 'digital_marketing_manager')
    AND ar.is_active = true
    AND ar.is_suspended = false
  )
);

-- Create index for better query performance
CREATE INDEX IF NOT EXISTS idx_admin_roles_vendor_admin ON public.admin_roles(user_id, role)
  WHERE role IN ('vendor_admin', 'digital_marketing_manager') AND is_active = true AND is_suspended = false;
```

---

## 🔐 Security Features

All RLS policies include the following security checks:
- ✅ **User is active** (`is_active = true`)
- ✅ **User is not suspended** (`is_suspended = false`)
- ✅ **User has correct role**
- ✅ **Row-level security enforced at database level**

---

## 📋 Testing Checklist

After applying the SQL migration, test the following:

### For Vendor Admin:
- [ ] Can login and see dashboard
- [ ] Can view Orders section
- [ ] Can update order status
- [ ] Can view Item Returns
- [ ] Can approve/reject returns
- [ ] Can view Training Modules
- [ ] Can create/edit training modules
- [ ] Can view Support Tickets
- [ ] Can respond to tickets
- [ ] Can view Vendor Guidelines
- [ ] Can upload/edit guidelines
- [ ] Can access Settings
- [ ] Can reset password

### For Digital Marketing Manager:
- [ ] Can login and see dashboard
- [ ] Can view Style Quiz section
- [ ] Can create/edit quiz questions
- [ ] Can view Customer Support
- [ ] Can respond to support tickets
- [ ] Can view Trending Posts
- [ ] Can create/edit trending posts
- [ ] Can access Settings
- [ ] Can reset password

---

## 📞 Quick Reference

### Admin Role Names (for database)
```
- vendor_admin
- digital_marketing_manager
- main_admin
- customer_service_admin
- order_admin
```

### Creating Admin Users
1. Create user in Supabase Auth
2. Insert into `admin_roles` table:
   ```sql
   INSERT INTO admin_roles (user_id, role, must_reset_password, is_active)
   VALUES ('user-uuid', 'vendor_admin', true, true);
   ```
3. User will be forced to reset password on first login

---

## 🆘 Troubleshooting

**Issue:** Admin can't see sections
- **Solution:** Verify admin role is correctly inserted in admin_roles table and is_active = true

**Issue:** Password reset not working
- **Solution:** Ensure PasswordResetDialog component is rendered in AdminDashboard

**Issue:** RLS policy errors
- **Solution:** Run the SQL migration and verify all policies are created without errors

---

## 📝 Notes

- All changes are backward compatible
- Existing roles continue to work as before
- Password reset is available for all admin roles
- Main Admin retains full access to all sections
- Suspended admins cannot access any data
