# Digital Heroes — Fullstack Audit & Express.js Migration Report

**Updated Date**: 2026-11-27  
**Frontend Stack**: Next.js 15 (`^15.1.3`), React 19 (`^19.0.0`), TypeScript (`^5.7.2`), Tailwind CSS (`^3.4.17`), Fabric.js (`^6.5.4`), React Hook Form + Zod, Supabase Auth (`@supabase/supabase-js`)  
**Backend Stack**: Node.js, **Express.js (`^4.21.2`)**, **ES6+ JavaScript (`"type": "module"`)**, Zod, Multer, PDF-Lib, Sharp, Resvg, Nodemailer, Stripe, Supabase PostgreSQL / Auth / Storage, Vitest + Supertest  
**Directories**: `digital_hero_frontend/` & `digital_hero_Backend/`

---

## 1. Express.js + ES6+ JavaScript Conversion Status (`digital_hero_Backend/`)

The backend in `digital_hero_Backend/` has been converted from Fastify + TypeScript into **Node.js + Express.js + ES6+ JavaScript** in place while preserving all database migrations (`supabase/migrations/001_*.sql`–`011_*.sql` + `seed.sql`), business logic, and REST contracts:

- **Core Server & Middleware (`src/`)**:
  - `src/server.js`, `src/app.js` (Express app mounting `/api/health`, `express.json` with `req.rawBody` `verify` capture for Stripe webhook signature verification, Helmet, CORS, rate limiting, all 19 `/api` route groups, structured 404 JSON envelope, and `expressErrorHandler`).
  - `src/config/{env.js, supabase.js, database.js, storage.js}`
  - `src/shared/{errors/app-error.js, constants/pipeline.js, utils/text-fitter.js, utils/print-constraints.js}`
  - `src/middleware/{async-handler.js, authentication.js, authorization.js, error-handler.js, rate-limit.js, validation.js}`
- **External Integrations & Worker**:
  - `src/integrations/{payment/payment.adapter.js, email/email.adapter.js, accounting/xero.adapter.js}`
  - `src/jobs/production-worker.js`
- **All Domain Modules Converted to ES6+ `.js` (`src/modules/`)**:
  - `auth/{auth.repository.js, auth.service.js, auth.controller.js, auth.routes.js}`
  - `users/{users.schema.js, users.repository.js, users.service.js, users.controller.js, users.routes.js}`
  - `divisions/{divisions.schema.js, divisions.repository.js, divisions.service.js, divisions.controller.js, divisions.routes.js}`
  - `categories/categories.routes.js`, `materials/materials.routes.js`, `settings/settings.routes.js`, `templates/templates.routes.js`
  - `products/{products.schema.js, products.repository.js, products.service.js, products.controller.js, products.routes.js}` (also supports UUID or slug lookup cleanly on `GET /api/products/:slug` and partial updates on `PUT /api/admin/products/:id`)
  - `pricing/{pricing.calculator.js, pricing.service.js, pricing.routes.js}` (preserves active-finish filtering)
  - `notifications/notifications.routes.js`, `uploads/uploads.routes.js` (`multer`), `designs/designs.routes.js` (mints signed `preview_url` + `element_preview_urls` for restored canvas images)
  - `print-engine/print-engine.service.js`, `csv-merge/{csv-merge.service.js, csv-merge.routes.js}` (`multer`), `invoices/invoices.service.js`
  - `orders/{orders.schema.js, orders.service.js, orders.routes.js}`, `payments/payments.routes.js`, `proofs/{proofs.service.js, proofs.routes.js}`, `production/{production.service.js, production.routes.js}`, `reports/reports.routes.js`
- **Test Suite (`vitest.config.js` + `tests/**/*.test.js`)**:
  - Added `vitest.config.js` scoped to `include: ['tests/**/*.test.js']`.
  - Converted unit tests: `tests/unit/{pricing.test.js, text-fitter.test.js, csv-merge.test.js, approval-gate.test.js}`.
  - Converted Express integration tests using `supertest`: `tests/integration/{api-auth-rbac.test.js, order-workflow.test.js}`.

---

## 2. Completed Frontend Pages & Fixes (`digital_hero_frontend/src/app/`)

### Storefront, Auth & Dedicated Studio
- `/` — Boutique-industrial homepage, 6 division cards, `InstantCalculator`, and gallery filter (`src/app/(store)/page.tsx`)
- `/divisions/[slug]` — Specialized division landing page, specs (`default_dpi`, `default_bleed_mm`, capabilities), configurable products, and examples (`src/app/(store)/divisions/[slug]/page.tsx`)
- `/products` & `/products/[slug]` — Parameter-driven catalogue, debounced configurator, Fabric.js studio, upload, CSV merge validation, Save Design, Save Quote, and `?designId=` hydration
- `/gallery`, `/pricing`, `/contact` — Division showcase, live pricing calculator with orientation support, and contact hub
- `/login`, `/register`, `/forgot-password` — Supabase Auth flows with `<Suspense>` boundaries around `useSearchParams()`
- `/designer/[productId]` — Standalone studio route supporting slug or UUID lookup and `?designId=` restoration

### Customer Portal (`/customer/*`, Protected by `RoleGuard`)
- `/customer/dashboard` — Account status, summary metrics, recent orders, Saved Designs (Score & Config), Active Proofs, and Order/Proof Notifications with single **Mark as Read** + **Mark All Read** (`PATCH /api/notifications/:id/read`)
- `/customer/profile`, `/customer/orders`, `/customer/orders/[id]`, `/customer/proofs`, `/customer/designs`, `/customer/invoices`, `/customer/reorder/[id]`

### Admin Console (`/admin/*`, Protected by `AdminShell` + `RoleGuard requiredRole="admin"`)
- `/admin/products` — **Admin Product Edit UI Completed**: added `adminService.updateProduct(id, payload)` (`digital_hero_frontend/src/services/admin.service.ts`) and full in-page Edit mode (`digital_hero_frontend/src/app/admin/products/page.tsx`) to edit product details, active toggle, DPI/bleed/safe-margin flags, designer/upload/CSV flags, min/max/default dimension bounds, quantity bounds, and pricing rules (`PUT /api/admin/products/:id`), alongside product creation (`POST /api/admin/products`)
- `/admin/dashboard`, `/admin/orders`, `/admin/orders/[id]`, `/admin/production`, `/admin/divisions`, `/admin/categories`, `/admin/materials`, `/admin/templates`, `/admin/pricing`, `/admin/gallery`, `/admin/reports`, `/admin/users`, `/admin/settings`

### Key Previously Resolved & Latest Frontend Fixes
1. **Admin Product Edit UI**: Added `updateProduct` to `admin.service.ts` and full edit state/form in `src/app/admin/products/page.tsx`.
2. **Notification Mark-as-Read**: Implemented `authService.markNotificationRead(id)` and dashboard read controls.
3. **Saved Design Logo & Upload Restoration**: Restores image elements asynchronously via `FabricImage.fromURL` using backend-signed `preview_url` + `element_preview_urls` and strips transient signed URLs before re-saving.
4. **Express API Labels Updated**: Updated footer and connection notice strings in `src/components/layout/AppShell.tsx` and `src/app/(store)/page.tsx` from `Fastify API` to `Express API`.

---

## 3. Verified Frontend → Express Backend API Contract (`digital_hero_frontend/src/services/`)

All endpoints expect `${NEXT_PUBLIC_API_URL}/api/*` returning `{ "success": true, "data": { ... } }` or `{ "success": false, "error": { "code", "message", "details" } }`:

| Frontend Service | Method & Endpoint | Express Route Handler |
|---|---|---|
| `productService` | `GET /api/settings`, `/divisions`, `/divisions/:slug`, `/gallery`, `/products`, `/products/:slug`, `/categories`, `/materials`, `/templates` | `settings.routes.js`, `divisions.routes.js`, `products.routes.js`, `categories.routes.js`, `materials.routes.js`, `templates.routes.js` |
| `pricingService` | `POST /api/pricing/calculate` | `pricing.routes.js` (`optionalAuthenticate`) |
| `authService` | `GET/PUT /api/me`, `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `GET /api/session`, `POST /api/verify` | `users.routes.js`, `notifications.routes.js`, `auth.routes.js` |
| `designService` | `POST /api/uploads/artwork`, `GET/POST/DELETE /api/designs`, `GET /api/designs/:id`, `POST /api/csv/validate` | `uploads.routes.js`, `designs.routes.js`, `csv-merge.routes.js` |
| `orderService` & `proofService` | `GET/POST /api/orders`, `/orders/:id`, `/orders/:id/reorder`, `/orders/:id/invoice`, `GET /api/invoices`, `POST /api/payments/checkout/:orderId`, `GET /api/proofs`, `POST /api/proofs/:proofId/{approve,request-changes}`, `POST /api/orders/:orderId/items/:itemId/revise-proof` | `orders.routes.js`, `invoices.service.js`, `payments.routes.js`, `proofs.routes.js` |
| `adminService` | `GET/POST/PUT/PATCH/DELETE /api/admin/*` including `PUT /api/admin/products/:id` and `GET /api/admin/reports/xero-export` | All admin route handlers (`authenticate` + `requireRoles('admin')`) |

---

## 4. Pending Tasks, Cleanup Notes & Verification Status

### Remaining Items (Local Environment Actions)
1. **Delete Legacy `.ts` Files in `digital_hero_Backend/`**: Because terminal execution is blocked and no file deletion tool is available in this environment, the previous `.ts` source files, `.test.ts` test files, and `tsconfig.json` inside `digital_hero_Backend/` remain on disk alongside the new `.js` / `.test.js` files. `package.json` (`"main": "src/server.js"`, ES6 `node` scripts) and `vitest.config.js` (`include: ['tests/**/*.test.js']`) explicitly target the Express `.js` runtime and `.test.js` suite. Before or during local setup, delete `digital_hero_Backend/**/*.ts`, `digital_hero_Backend/tsconfig.json` cleanly via shell.
2. **Legacy `.ai` (PostScript) Canvas Previews**: Non-PDF `.ai` uploads (`%!PS-Adobe`) are stored as `preserved_master` on the backend; restored canvas elements retain their bounded placeholder box and `storage_path`.
3. **Cart Server Persistence**: Cart lines persist in `localStorage` (`dh_next_cart_v1`) prior to checkout (`POST /api/orders`).
4. **Live End-to-End Verification with Real `.env`**: Auth, customer/admin RBAC against Supabase Auth/DB, dynamic pricing queries, checkout/proof approval gate, production PDF downloads, and UI builds require local execution with valid `.env` credentials.

### Build, Lint, Typecheck & Test Execution Log

| Project & Command | Result | Exact Observed Error / Cause |
|---|---|---|
| `node -v; npm -v` | **Not Executed (Blocked)** | `Command failed to run: exec: "c:\\Users\\dpate\\OneDrive\\Desktop\\digital-heroe\\powershell": executable file not found in %PATH%.` |
| `digital_hero_Backend/`: `npm install`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` | **Not Executed (Blocked)** | Same host Windows PowerShell runner `%PATH%` error prevented any shell execution. |
| `digital_hero_frontend/`: `npm install`, `npm run typecheck`, `npm run lint`, `npm run build` | **Not Executed (Blocked)** | Same host Windows PowerShell runner `%PATH%` error prevented any shell execution. |

No test, lint, typecheck, or production build passed in this environment because shell execution is unavailable here; run the commands above locally in both `digital_hero_Backend/` and `digital_hero_frontend/` after cleaning legacy `.ts` files in `digital_hero_Backend/`.
