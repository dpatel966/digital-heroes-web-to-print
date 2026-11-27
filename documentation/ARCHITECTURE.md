# Digital Heroes Web-to-Print — System Architecture (`digital-heroes-platform`)

Digital Heroes separates customer-facing UI and browser design tools from privileged print compilation, pricing authority, and storage signing across a standalone Next.js TypeScript frontend and an Express.js (ES6+ JavaScript) backend backed by Supabase PostgreSQL, Auth, and Storage.

---

## 1. Repository & Project Layout

```text
digital-heroe/
├── digital_hero_frontend/     # Next.js 15 App Router + React 19 + Tailwind + Fabric.js v6
├── digital_hero_Backend/      # Node.js + ES6+ JavaScript + Express 4 REST API + PDF-Lib / Sharp / Resvg
├── documentation/             # Database schema, REST API, Architecture, Decisions, Checklist, Setup
└── README.md
```

---

## 2. Two-Service Responsibility Split

### Frontend (`digital_hero_frontend/`)
- **Routing**: Next.js App Router cleanly segmented into route groups and portals:
  - `(store)/`: Public 6-division storefront, catalogue filters, parameter-driven product configurator, instant pricing calculator, division showcases, portfolio gallery, and contact hub.
  - `(auth)/`: Supabase Auth sign-in, registration, and password reset flows.
  - `designer/[productId]/`: Full interactive studio powered by `Fabric.js` (`FabricPrintDesigner.tsx`) enforcing live trim/bleed/safe-margin overlays, exclusion zones (e.g., MTB zip-tie eyelets), real-time shrink-to-fit previews, and multi-format artwork upload.
  - `customer/`: Authenticated dashboard (readiness scorecards & saved specs), profile/address book, order pipeline tracker (`QUOTE -> COMPLETED`), interactive proof approval & revision comments, PDF invoice downloads, and one-click reorder.
  - `admin/`: Role-guarded operations console (`/admin/*`) covering live KPIs, searchable job database, production queue & press-ready PDF/ZIP downloads, divisions/categories/products/materials/templates CMS, pricing & volume tiers, gallery CMS, Xero CSV reports, and India INR/GST store configuration.
- **Security Guarantee**: Contains **zero** `SUPABASE_SERVICE_ROLE_KEY`, payment secret keys, or direct SQL access. All mutations and privileged reads flow over HTTPS to the Express API using the signed-in user's Supabase JWT.

### Backend (`digital_hero_Backend/`)
- **API Gateway (`Express`)**: Validates every payload with Zod (`parseWithSchema`), enforces JWT identity (`authenticate`) and RBAC (`requireRoles('admin')`), applies rate limiting & Helmet headers, and interacts with PostgreSQL/Storage via `getSupabaseAdmin()`.
- **Domain Modules (`src/modules/`)**:
  - **Catalogue & Configuration**: `divisions`, `categories`, `products`, `materials`, `templates`, `settings`.
  - **Server-Authoritative Pricing Engine (`pricing/`)**: Never trusts client-submitted totals; computes unit area, material multiplier, finish surcharge, active volume discount, and configurable tax rate on quote, checkout, and reorder.
  - **Pre-Press Inspection & Design Readiness (`uploads/`, `designs/`, `shared/utils/print-constraints.js`)**: Inspects PNG/JPG DPI via `sharp`, PDF/compatible `.ai` trim boxes via `pdf-lib`, SVG markup, and safely preserves legacy PostScript `.ai` masters (`preserved_master`); computes design `readiness_score` (0–100).
  - **CSV Batch Merge & Shrink-to-Fit Engine (`csv-merge/`, `shared/utils/text-fitter.js`)**: Parses uploaded CSV rosters against `templates.csv_schema`, dynamically solves font size (`min_font_size..max_font_size`) and character tracking without overflow, and prepares per-row print assets.
  - **Print Compilation Worker (`print-engine/`, `jobs/production-worker.js`)**: Renders press-ready PDFs (`pdf-lib`), 300 DPI PNGs (`resvg-js` / `sharp`), vector cut-path overlays for Laser Craft (`supports_laser_layers`), and high-contrast monochrome ink plates for Stamps (`supports_monochrome_stamp`), archiving outputs inside private `production-files` buckets with `archiver` ZIP packaging for batch runs.
  - **Immutable Proofing & Database Approval Gate (`proofs/`, `production/`)**: Locks every `production_jobs` row (`is_unlocked = false`) until a customer or authorized actor approves the current proof version `(proof_id, version_number)` AND payment is cleared. Both service logic and PostgreSQL trigger `enforce_proof_approval_gate()` prevent bypassing the gate.
  - **Modular External Adapters (`src/integrations/`)**:
    - Payments: `StripePaymentAdapter` (when `STRIPE_SECRET_KEY` is provided) vs. `DevMockPaymentAdapter`
    - Email: `SmtpEmailAdapter` via `nodemailer` (when `SMTP_HOST`/`SMTP_USER`/`SMTP_PASSWORD` are provided) vs. `DevConsoleEmailAdapter`
    - Accounting: `xero.adapter.js` generating Xero multi-line invoice payloads and downloadable CSV exports.

---

## 3. End-to-End Customer-to-Factory Data Flow

1. **Configure & Quote**: Visitor/customer picks dimensions, substrate, finish, and quantity -> `POST /api/pricing/calculate` returns live GST-inclusive INR breakdown.
2. **Design or Upload**: Customer either uses locked-zone `Fabric.js` canvas + optional CSV batch merge (`POST /api/csv/validate`) or uploads print artwork (`POST /api/uploads/artwork`), then saves (`POST /api/designs`) or checks out directly.
3. **Order & Payment**: `POST /api/orders` snapshots immutable specs, locks `production_jobs`, and builds Proof `v1`; `POST /api/payments/checkout/:orderId` processes payment and issues PDF invoice (`invoices.service.js`) + `xero_payload`.
4. **Proof Sign-Off**: Customer inspects Proof `v1` in `/customer/proofs` or `/customer/orders/[id]` -> calls `POST /api/proofs/:proofId/approve` (or `request-changes` + `revise-proof` for `vN+1`).
5. **Print Compilation & Release**: Upon payment + proof approval, `production_jobs.is_unlocked = true` triggers `runProductionJobWorker`, compiles press PDFs/PNGs/ZIPs into private bucket `production-files`, and unlocks signed factory downloads exclusively in `/admin/orders/[id]` and `/admin/production`.
