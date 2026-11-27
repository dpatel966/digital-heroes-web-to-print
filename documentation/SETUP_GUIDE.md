# Digital Heroes Web-to-Print — Local Setup Guide

Follow this guide to run both `digital_hero_Backend/` and `digital_hero_frontend/` locally with Supabase PostgreSQL, Auth, and Storage.

---

## 1. Prerequisites

- Node.js `>= 20.x` and `npm >= 10.x`
- A Supabase project (PostgreSQL + Auth + Storage enabled)
- Optional for live card payments / transactional SMTP:
  - Stripe test secret key & webhook signing secret (without them, backend automatically selects `DevMockPaymentAdapter`)
  - SMTP host/credentials (without them, backend automatically selects `DevConsoleEmailAdapter` and records logs in `email_logs`)

---

## 2. Database & Storage Provisioning (Supabase SQL Editor)

> Do **not** run destructive or ad-hoc table scripts. Execute the sequential files inside `digital_hero_Backend/supabase/` in exact order:

1. Open Supabase Dashboard -> **SQL Editor**.
2. Execute `digital_hero_Backend/supabase/migrations/001_extensions_and_enums.sql` through `011_storage_policies.sql` **one after another in numerical order (`001` -> `011`)**.
3. Execute `digital_hero_Backend/supabase/seed.sql` to populate:
   - `roles` (`visitor`, `customer`, `admin`)
   - India currency (`INR`, `₹`) and GST (`IN_GST_18`, `18%`) defaults
   - All 6 specialized print divisions, categories, substrates, parameter-driven products, templates + placeholders, demo pricing rules, volume discount tiers, and portfolio gallery items.
4. Promote your first admin account in Supabase SQL Editor after registering via UI or Auth Dashboard:

```sql
INSERT INTO public.user_roles (user_id, role_id)
SELECT p.id, r.id
FROM public.profiles p
JOIN public.roles r ON r.code = 'admin'
WHERE p.email = 'your-admin-email@example.com'
ON CONFLICT DO NOTHING;
```

---

## 3. Environment Configuration

### Backend (`digital_hero_Backend/.env`)
Copy `.env.example` to `.env`:

```env
PORT=4000
NODE_ENV=development
FRONTEND_URL=http://localhost:3000

SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SUPABASE_SERVICE_ROLE_KEY

# Optional: leave blank for DevMockPaymentAdapter
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=

# Optional: leave blank for DevConsoleEmailAdapter
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASSWORD=
EMAIL_FROM=orders@digitalheroes.co.in
```

### Frontend (`digital_hero_frontend/.env.local`)
Copy `.env.example` to `.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:4000
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

> **Security rule**: Never place `SUPABASE_SERVICE_ROLE_KEY`, `STRIPE_SECRET_KEY`, or `STRIPE_WEBHOOK_SECRET` inside `digital_hero_frontend/`.

---

## 4. Install & Run Locally

### Start Express Backend API (`http://localhost:4000`)

```bash
cd digital_hero_Backend
npm install
npm run typecheck
npm test
npm run dev
```

### Start Next.js Frontend (`http://localhost:3000`)

```bash
cd digital_hero_frontend
npm install
npm run typecheck
npm run lint
npm run build
npm run dev
```

---

## 5. Production Build Check

- **Backend**: `cd digital_hero_Backend && npm run build && npm start`
- **Frontend**: `cd digital_hero_frontend && npm run build && npm start`

---

## 6. Calibrating Demo Pricing Before Production Launch

All seeded product tariffs in `pricing_rules` carry `is_demo_pricing = true`. Use `/admin/pricing` (or update `pricing_rules` & `volume_discounts`) and `/admin/settings` (currency & tax settings) to replace demonstration rates with production tariffs.
