# Digital Heroes Web-to-Print — REST API Documentation (`digital_hero_Backend/`)

> [!NOTE]
> **Backend Runtime (`digital_hero_Backend/`)**: Powered by **Node.js + Express.js + ES6+ JavaScript** (`src/server.js`, `src/app.js`), preserving every documented REST endpoint, Zod validation schema, Supabase integration, and response contract consumed by `digital_hero_frontend/src/services/*`.

All endpoints are served under the `/api` prefix (`http://localhost:4000/api/...` by default).

- **Response Envelope**:
  - Success: `{ "success": true, "data": { ... } }`
  - Error: `{ "success": false, "error": { "code": "...", "message": "...", "details": ... } }`
- **Authentication**: Supabase JWT passed via `Authorization: Bearer <access_token>`.

---

## 1. Public Storefront & Catalogue Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/settings` | Public | Returns singleton `store_settings`, resolved `active_tax`, and active `tax_options` |
| `GET` | `/api/divisions` | Public | Lists active print divisions ordered by `sort_order` |
| `GET` | `/api/divisions/:slug` | Public | Returns a division, its active parameterized `products`, and showcase `gallery` items |
| `GET` | `/api/gallery` | Public | Lists portfolio showcase items (optional `?division=<slug>`) |
| `GET` | `/api/categories` | Public | Lists categories with linked division info |
| `GET` | `/api/materials` | Public | Lists substrates, thicknesses, and price multipliers |
| `GET` | `/api/products` | Public | Lists active products (optional `?division=<slug>`) |
| `GET` | `/api/products/:slug` | Public | Returns product parameters, finishes, materials, volume tiers, pricing rule, and linked `templates` |
| `GET` | `/api/templates` | Public | Lists active templates with `placeholders` (optional `?product_id=<uuid>`) |
| `POST` | `/api/pricing/calculate` | Optional Auth | Server-authoritative quote breakdown (`product_id` or `product_slug`, `width_mm`, `height_mm`, `orientation`, `material_code`, `finish_code`, `quantity`) |

---

## 2. Authentication & Profile Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/session` | Bearer Auth | Validates JWT and returns resolved actor profile + active roles |
| `POST` | `/api/verify` | Bearer Auth | Verifies bearer token and active account status |
| `GET` | `/api/me` | Bearer Auth | Fetches current customer profile, roles, and saved addresses |
| `PUT` | `/api/me` | Bearer Auth | Updates `full_name`, `phone`, `company_name`, `default_shipping_address`, `default_billing_address` |
| `GET` | `/api/notifications` | Bearer Auth | Fetches latest 30 notifications for authenticated user |
| `PATCH` | `/api/notifications/:id/read` | Bearer Auth | Marks a notification read |

---

## 3. Artwork Upload, Design Studio & CSV Batch Merge Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/api/uploads/artwork` | Bearer Auth | Multipart file upload (`pdf`, `svg`, `ai`, `png`, `jpg`, `jpeg`, max 50 MB); validates via Sharp / `pdf-lib` / SVG parser, stores privately in `customer-artwork`, returns signed preview URL & `uploaded_artworks` metadata |
| `GET` | `/api/designs` | Bearer Auth | Lists customer's saved designs with configuration snapshot, `readiness_score`, and preview URL |
| `GET` | `/api/designs/:id` | Bearer Auth | Returns a saved design with `design_elements`, `design_versions`, signed `preview_url` on `uploaded_artworks` and `image` elements in `canvas_json.elements`, plus `element_preview_urls` (`Record<storage_path, signedUrl>`) |
| `POST` | `/api/designs` | Bearer Auth | Validates and clamps print-zone elements server-side, evaluates `readiness_score` (0–100), saves design + elements + v1 version |
| `DELETE` | `/api/designs/:id` | Bearer Auth | Deletes a saved design owned by the caller |
| `POST` | `/api/csv/validate` | Bearer Auth | Multipart CSV upload (with `template_id` field); validates headers against `templates.csv_schema` and tests shrink-to-fit text fitting against `template_placeholders`, returning `csv_upload`, `row_count`, `validation_errors`, and `preview_rows` |

---

## 4. Customer Orders, Checkout, Invoices & Proof Approval

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/orders` | Bearer Auth | Lists authenticated customer's orders |
| `GET` | `/api/orders/:id` | Bearer Auth | Returns order detail, `items`, `proofs`, `approval_logs`, `pipeline_events`, and `invoice` |
| `POST` | `/api/orders` | Bearer Auth | Creates an order (or quote if `as_quote: true`) using server-recomputed pricing, generates initial Proof v1, and creates locked `production_jobs` |
| `POST` | `/api/orders/:id/reorder` | Bearer Auth | One-click reorder cloning artwork, print-zone configuration, and substrate with optional `quantity` override and live pricing |
| `GET` | `/api/orders/:id/invoice` | Bearer Auth | Generates or returns PDF invoice & signed download URL for an order |
| `GET` | `/api/invoices` | Bearer Auth | Lists invoices belonging to authenticated customer |
| `POST` | `/api/payments/checkout/:orderId` | Bearer Auth | Runs configured payment adapter (`StripePaymentAdapter` when `STRIPE_SECRET_KEY` is set, else `DevMockPaymentAdapter`); captures payment, issues invoice & Xero payload, advances stage to `PROOF` |
| `POST` | `/api/webhooks/stripe` | Stripe Signature | Raw-body verified Stripe webhook handler calling `capturePaidOrder()` |
| `GET` | `/api/proofs` | Bearer Auth | Lists versioned proofs for authenticated customer's orders |
| `POST` | `/api/proofs/:proofId/approve` | Bearer Auth | Approves exact proof version, logs immutable audit entry, unlocks linked `production_jobs` & queues production worker if paid |
| `POST` | `/api/proofs/:proofId/request-changes` | Bearer Auth | Marks proof `changes_requested`, records customer revision comment + immutable log, re-locks `production_jobs` |
| `POST` | `/api/orders/:orderId/items/:itemId/revise-proof` | Bearer Auth | Generates incremented proof `vN+1`, marks prior versions `superseded`, and requires fresh approval |

---

## 5. Admin CMS, Pipeline, Production Prints & Accounting Export

All `/api/admin/*` endpoints require `authenticate` + `requireRoles('admin')`.

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/admin/users` | Lists profiles and assigned roles |
| `PATCH` | `/api/admin/users/:id` | Toggles `is_active` or updates `role` (`customer` \| `admin`) |
| `GET` | `/api/admin/divisions` / `POST /api/admin/divisions` / `PUT /api/admin/divisions/:id` | Manage extensible print divisions (`supports_csv_merge`, `supports_laser_layers`, `supports_monochrome_stamp`, bleed, DPI) |
| `POST` | `/api/admin/categories` / `PUT /api/admin/categories/:id` | Create or update product categories per division |
| `GET` | `/api/admin/products` / `POST /api/admin/products` / `PUT /api/admin/products/:id` | Full parameter-driven product CMS (bounds, finishes, materials, pricing rules) |
| `POST` | `/api/admin/materials` / `PUT /api/admin/materials/:id` | Create or adjust substrates and price multipliers |
| `POST` | `/api/admin/templates` / `PUT /api/admin/templates/:id` | Create or update locked-zone templates, CSV headers, and placeholder bounds |
| `PUT` | `/api/admin/pricing/:productId` | Update product setup fee, area rate, floor price, and volume discount tiers |
| `POST` | `/api/admin/gallery` / `DELETE /api/admin/gallery/:id` | Publish or remove division showcase items |
| `PUT` | `/api/admin/settings` | Configure store name, support email, ISO currency, and tax rate |
| `GET` | `/api/admin/orders` | Search/filter orders (`status`, `division`, `q`, `dateFrom`, `dateTo`, `archived`) |
| `GET` | `/api/admin/orders/:id` | Full admin order inspection including production jobs and approval logs |
| `PATCH` | `/api/admin/orders/:id/status` | Advances `pipeline_status` (`QUOTE -> ORDER -> ARTWORK -> PROOF -> PRODUCTION -> COMPLETED`); guarded by DB approval gate |
| `PATCH` | `/api/admin/orders/:id/archive` | Archives/unarchives completed or cancelled orders |
| `GET` | `/api/admin/orders/:id/production-files` | Returns short-lived signed download URLs for press-ready `production-files` (strictly blocked until paid + proof approved) |
| `GET` | `/api/admin/production-queue` | Lists `production_jobs` with lock/approval/order state |
| `GET` | `/api/admin/reports` | Aggregated gross/net revenue, tax collected, AOV, pipeline counts, and 6-division throughput |
| `GET` | `/api/admin/reports/xero-export` | Streams `text/csv` Xero invoice import file built from paid orders |
