# Architecture Decisions & PRD Ambiguity Resolutions

Per PRD §FIN (*"Where it is silent, make a reasonable decision, document it, and be ready to defend it"*), all technical and business ambiguities are documented below.

## 1. Tax, Currency & Xero Alignment
- **PRD Tension**: Cover/back pages reference `digitalheroes.co.in` (India), while §05 specifies `"VAT-inclusive totals"` and `"Xero-ready data shape"`.
- **Decision**: Parameterize currency and tax inside `tax_settings` and `store_settings` (never hardcoded). Demonstration seed defaults to **INR (`₹`)** with **18% Tax (configurable label `GST / VAT`)** and VAT/GST-inclusive total calculation, editable by administrators at `/admin/settings` and `PUT /api/admin/settings`.
- **Demonstration Pricing Flag**: All seeded rates (`pricing_rules`, `volume_discounts`) are marked `is_demo_pricing = true` and explicitly labeled in UI/docs as demonstration data.

## 2. Two-Project Separation & BFF Boundary
- **Frontend (`digital_hero_frontend/`)**: Next.js App Router handles SSR/routing, React Hook Form + Zod client UX validation, Fabric.js interactive canvas editing, and Supabase Auth session acquisition. Never holds `SUPABASE_SERVICE_ROLE_KEY` or Stripe secret keys.
- **Backend (`digital_hero_Backend/`)**: Dedicated Express.js (ES6+ JavaScript) REST server validates Supabase JWTs on every protected route, enforces server-side RBAC (`customer` vs `admin`), performs authoritative pricing calculations, validates artwork/CSV uploads, runs **PDF-Lib + Sharp** print generation, and controls private Supabase Storage signed URLs.

## 3. Artwork Format Processing (`PDF`, `SVG`, `AI`, `PNG`)
- **PNG & JPEG (embedded logos)**: Validated via Sharp metadata (dimensions, format, pixel integrity) and composited directly into high-DPI Sharp raster + PDF-Lib print outputs.
- **SVG**: Validated for XML structure, sanitized, rasterized cleanly via `@resvg/resvg-js` + Sharp for proof/PNG output, and rendered into print bundles.
- **PDF**: Validated via `%PDF-` header and parsed with `pdf-lib` (`PDFDocument.load`) to inspect page count and exact page point/mm dimensions; embedded or copied directly into production output PDFs while generating a clean proof cover preview.
- **Adobe Illustrator (`.ai`)**: Modern `.ai` files saved with PDF compatibility start with `%PDF-` and are inspected via `pdf-lib`; legacy PostScript `.ai` files (`%!PS-Adobe`) cannot be safely rasterized purely in JS without Ghostscript, so they are validated by magic bytes, preserved intact in `customer-artwork` / `production-files` as the master production file, and flagged transparently with a vector-master proof card.

## 4. Customer Dashboard: "Score / configuration of saved designs"
- **Ambiguity**: PRD §10 lists `"Score / configuration of saved designs"`.
- **Decision**: Implement **both** interpretations: each `saved_designs` row persists its complete `config_snapshot` (dimensions, material, finish, orientation, quantity) **and** a deterministic `readiness_score` (`0–100`) plus `readiness_checks` JSONB evaluating safe-zone compliance, exclusion-zone clearance, and resolution/format checks.

## 5. Approval Gate & Version Isolation (§08)
- **Rule**: Approvals bind strictly to `(proof_id, version_number)`. Submitting a change request or revising artwork generates `v(N+1)`, marks prior versions `superseded`, and resets `production_jobs.is_unlocked = false` and `order_items.production_unlocked = false`.
- **Defense-in-Depth**: Enforced in **three** layers:
  1. PostgreSQL trigger (`enforce_proof_approval_gate`) blocking `PRODUCTION`/`COMPLETED` transitions without an approved active proof and cleared payment.
  2. Row-Level Security (`010_rls_policies.sql`, `011_storage_policies.sql`) completely denying customer access to `production_jobs`, `production_files`, and the private `production-files` bucket.
  3. Express middleware/service validation (`requireRoles`, `production.service.js`) returning `403 Forbidden` / `409 Conflict` if production download or transition is attempted while locked.

## 6. Payment, Email & Accounting Adapters (§14)
- **Payment (`src/integrations/payment/`)**: `PaymentProvider` interface with `StripePaymentAdapter` (active when `STRIPE_SECRET_KEY` is provided) and `DevMockPaymentAdapter` (explicitly labeled as `"Development Test Adapter — Not Live Stripe"` when keys are absent). Card numbers never touch our servers.
- **Email (`src/integrations/email/`)**: `EmailProvider` interface with `SmtpEmailAdapter` (Nodemailer when `SMTP_HOST` is configured) and `DevConsoleEmailAdapter` persisting every message to `email_logs` and logging clearly in development.
- **Accounting (`src/integrations/accounting/`)**: `XeroAccountingAdapter` building Xero-compliant `ACCREC` invoice JSON payloads and CSV exports (`*ContactName`, `*InvoiceNumber`, `AccountCode`, `TaxType`, `TrackingOption1 = Division`) ready to connect to OAuth2 Xero API.
