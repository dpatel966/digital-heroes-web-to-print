# Digital Heroes Web-to-Print — Database Schema (`digital_hero_Backend/supabase/`)

All relational tables live in PostgreSQL (`public` schema) managed via sequential SQL migrations `001` through `011` and idempotent seed script `seed.sql` inside `digital_hero_Backend/supabase/`.

---

## 1. Sequential Migration Execution Order

Execute in exact numeric order inside Supabase SQL Editor (or local Supabase CLI):

| Order | File | Purpose |
|---:|---|---|
| 1 | `001_extensions_and_enums.sql` | `pgcrypto`, domain enums (`orientation_type`, `design_mode_type`, `order_pipeline_status`, `payment_status_type`, `proof_status_type`, `proof_action_type`, `production_job_status`, `csv_job_status`), sequences (`order_number_seq`, `invoice_number_seq`), `set_updated_at()`, `next_order_number()`, `next_invoice_number()` |
| 2 | `002_identity_and_roles.sql` | `roles`, `profiles`, `user_roles`, `organizations`, `organization_members`, `handle_new_auth_user()` auth signup trigger, `has_role(text)`, `is_admin()` |
| 3 | `003_divisions_and_catalogue.sql` | `divisions`, `categories`, `products`, `product_parameters`, `materials`, `product_materials`, `product_finishes`, `gallery_items` |
| 4 | `004_pricing.sql` | `tax_settings`, `pricing_rules`, `volume_discounts`, `price_calculations` |
| 5 | `005_templates_and_designs.sql` | `templates`, `template_placeholders`, `saved_designs`, `design_elements`, `design_versions`, `uploaded_artworks` |
| 6 | `006_orders_and_payments.sql` | `orders`, `order_items`, `order_configurations`, `payments`, `invoices` |
| 7 | `007_proofs_and_approvals.sql` | `proofs`, `proof_approval_logs` (+ `prevent_proof_log_mutation()` immutability trigger), `proof_change_requests` |
| 8 | `008_production_and_print_files.sql` | `production_jobs`, `production_files`, `pipeline_events`, `csv_uploads`, `csv_merge_outputs`, and `enforce_proof_approval_gate()` trigger |
| 9 | `009_notifications_and_audit.sql` | `notifications`, `email_logs`, `audit_logs`, `store_settings` |
| 10 | `010_rls_policies.sql` | Enables Row-Level Security (`ENABLE ROW LEVEL SECURITY`) on all 35 `public` tables and defines strict visitor / customer / admin policies |
| 11 | `011_storage_policies.sql` | Creates Supabase Storage buckets (`public-assets`, `customer-artwork`, `production-files`) and object-level RLS policies |
| 12 | `seed.sql` | Seeds roles (`visitor`, `customer`, `admin`), India INR & 18% GST defaults, 6 print divisions, categories, substrates, parameter-driven products, demo pricing rules & volume tiers, templates + placeholders, and gallery samples |

---

## 2. Domain Enums & Sequences

- **`orientation_type`**: `'landscape' | 'portrait' | 'square'`
- **`design_mode_type`**: `'template' | 'upload'`
- **`order_pipeline_status`**: `'QUOTE' | 'ORDER' | 'ARTWORK' | 'PROOF' | 'PRODUCTION' | 'COMPLETED'`
- **`payment_status_type`**: `'unpaid' | 'pending' | 'paid' | 'refunded' | 'failed'`
- **`proof_status_type`**: `'pending_review' | 'changes_requested' | 'approved' | 'superseded'`
- **`proof_action_type`**: `'generated' | 'submitted' | 'change_requested' | 'approved'`
- **`production_job_status`**: `'locked' | 'ready' | 'processing' | 'completed' | 'failed'`
- **`csv_job_status`**: `'validated' | 'processing' | 'completed' | 'failed'`
- **Sequences**: `order_number_seq` (`DH-YYYY-NNNNN`), `invoice_number_seq` (`DH-INV-YYYY-NNNNN` via `next_invoice_number()`).

---

## 3. Entity Relationship Overview

```
auth.users (Supabase Auth)
   └── 1:1 ──> profiles ──< user_roles >── roles (visitor | customer | admin)
                  ├── 1:N ──> saved_designs ──> design_elements / design_versions
                  ├── 1:N ──> uploaded_artworks
                  ├── N:M ──> organizations (via organization_members)
                  └── 1:N ──> orders
                                ├── 1:N ──> payments
                                ├── 1:1 ──> invoices
                                ├── 1:N ──> pipeline_events
                                └── 1:N ──> order_items
                                              ├── 1:1 ──> order_configurations
                                              ├── 1:N ──> proofs ──> proof_approval_logs (immutable)
                                              │                  └── proof_change_requests
                                              └── 1:1 ──> production_jobs
                                                            ├── 1:N ──> production_files
                                                            └── 1:N ──> csv_merge_outputs

divisions ──< categories ──< products
                               ├── 1:1 ──> product_parameters
                               ├── 1:1 ──> pricing_rules
                               ├── 1:N ──> volume_discounts
                               ├── N:M ──> materials (via product_materials)
                               ├── 1:N ──> product_finishes
                               └── 1:N ──> templates ──< template_placeholders
```

---

## 4. Complete Table Reference

### Identity & Access (`002_identity_and_roles.sql`)
- **`roles`**: `id (uuid PK)`, `code (unique: visitor|customer|admin)`, `name`, `description`, `created_at`
- **`profiles`**: `id (uuid PK -> auth.users.id)`, `email`, `full_name`, `phone`, `company_name`, `default_shipping_address (jsonb)`, `default_billing_address (jsonb)`, `is_active`, `created_at`, `updated_at`
- **`user_roles`**: `id (uuid PK)`, `user_id (-> profiles)`, `role_id (-> roles)`, `assigned_by (-> profiles)`, `created_at`, `UNIQUE(user_id, role_id)`
- **`organizations`**: `id (uuid PK)`, `name`, `tax_identifier`, `xero_contact_id`, `created_at`, `updated_at`
- **`organization_members`**: `id (uuid PK)`, `organization_id (-> organizations)`, `user_id (-> profiles)`, `member_role (owner|buyer|member)`, `UNIQUE(organization_id, user_id)`

### Divisions, Catalogue & Substrates (`003_divisions_and_catalogue.sql`)
- **`divisions`**: `id`, `slug (unique)`, `name`, `tagline`, `description`, `sort_order`, `default_bleed_mm`, `default_dpi`, `supports_csv_merge`, `supports_laser_layers`, `supports_monochrome_stamp`, `hero_image_url`, `is_active`, `created_at`, `updated_at`
- **`categories`**: `id`, `division_id (-> divisions)`, `slug`, `name`, `description`, `sort_order`, `is_active`, `UNIQUE(division_id, slug)`
- **`products`**: `id`, `division_id (-> divisions)`, `category_id (-> categories)`, `slug (unique)`, `name`, `summary`, `description`, `base_bleed_mm`, `safe_margin_mm`, `output_dpi`, `allow_designer`, `allow_upload`, `allow_csv_merge`, `xero_account_code`, `is_active`
- **`product_parameters`**: `id`, `product_id (unique -> products)`, `min_width_mm`, `max_width_mm`, `min_height_mm`, `max_height_mm`, `default_width_mm`, `default_height_mm`, `size_step_mm`, `size_presets (jsonb)`, `supported_orientations (orientation_type[])`, `min_quantity`, `max_quantity`, `allow_custom_dimensions`
- **`materials`**: `id`, `code (unique)`, `name`, `category_tag`, `thickness_mm`, `price_multiplier`, `is_active`
- **`product_materials`**: `id`, `product_id (-> products)`, `material_id (-> materials)`, `is_default`, `override_multiplier`, `UNIQUE(product_id, material_id)`
- **`product_finishes`**: `id`, `product_id (-> products)`, `code`, `name`, `unit_surcharge`, `is_default`, `is_active`, `UNIQUE(product_id, code)`
- **`gallery_items`**: `id`, `division_id (-> divisions)`, `product_id (-> products)`, `title`, `spec_summary`, `material_tag`, `dimensions_label`, `image_url`, `sort_order`, `is_featured`, `is_active`

### Dynamic Pricing & Tax (`004_pricing.sql`)
- **`tax_settings`**: `id`, `tax_code (unique)`, `tax_label`, `rate_percent (0..50)`, `inclusive_display`, `is_default`, `is_active`
- **`pricing_rules`**: `id`, `product_id (unique -> products)`, `base_setup_fee`, `base_rate_per_sq_cm`, `min_unit_price`, `is_demo_pricing`, `notes`
- **`volume_discounts`**: `id`, `product_id (-> products)`, `min_quantity`, `discount_percent (0..90)`, `UNIQUE(product_id, min_quantity)`
- **`price_calculations`**: `id`, `user_id (-> profiles)`, `product_id (-> products)`, `configuration_snapshot (jsonb)`, `area_sq_cm`, `quantity`, `unit_price_net`, `discount_percent`, `subtotal_net`, `tax_rate_percent`, `tax_amount`, `total_gross`, `currency_code`

### Templates, Saved Designs & Customer Artwork (`005_templates_and_designs.sql`)
- **`templates`**: `id`, `product_id (-> products)`, `slug`, `name`, `description`, `thumbnail_url`, `print_zones (jsonb)`, `csv_schema (jsonb)`, `is_active`, `UNIQUE(product_id, slug)`
- **`template_placeholders`**: `id`, `template_id (-> templates)`, `placeholder_key`, `label`, `x_mm`, `y_mm`, `width_mm`, `height_mm`, `min_font_size`, `max_font_size`, `shrink_to_fit`, `min_tracking`, `max_tracking`, `text_align`, `font_family`, `color_hex`, `is_required`, `sort_order`, `UNIQUE(template_id, placeholder_key)`
- **`saved_designs`**: `id`, `user_id (-> profiles)`, `organization_id (-> organizations)`, `product_id (-> products)`, `template_id (-> templates)`, `title`, `design_mode`, `config_snapshot (jsonb)`, `canvas_json (jsonb)`, `readiness_score (0..100)`, `readiness_checks (jsonb)`, `active_version_number`, `last_ordered_at`
- **`design_elements`**: `id`, `saved_design_id (-> saved_designs)`, `element_type (text|image|rect|circle)`, `placeholder_key`, `x_mm`, `y_mm`, `width_mm`, `height_mm`, `rotation_deg`, `layer_order`, `style_props (jsonb)`, `content`
- **`design_versions`**: `id`, `saved_design_id (-> saved_designs)`, `version_number`, `canvas_json (jsonb)`, `created_by (-> profiles)`, `UNIQUE(saved_design_id, version_number)`
- **`uploaded_artworks`**: `id`, `user_id (-> profiles)`, `saved_design_id (-> saved_designs)`, `file_name`, `file_ext (pdf|svg|ai|png|jpg|jpeg)`, `mime_type`, `size_bytes`, `storage_bucket`, `storage_path`, `width_px`, `height_px`, `processing_status (verified|preserved_master|rejected)`, `validation_notes`

### Orders, Payments & Invoices (`006_orders_and_payments.sql`)
- **`orders`**: `id`, `order_number (unique)`, `user_id (-> profiles)`, `organization_id`, `pipeline_status`, `payment_status`, `is_archived`, `currency_code`, `tax_label`, `tax_rate_percent`, `subtotal_net`, `discount_amount`, `tax_amount`, `total_gross`, `shipping_address (jsonb)`, `billing_address (jsonb)`, `customer_notes`, `internal_notes`, `xero_payload (jsonb)`, `paid_at`, `completed_at`
- **`order_items`**: `id`, `order_id (-> orders)`, `product_id (-> products)`, `division_slug`, `product_name_snapshot`, `saved_design_id`, `template_id`, `uploaded_artwork_id`, `design_mode`, `quantity`, `unit_price_net`, `discount_percent`, `line_subtotal_net`, `line_tax_amount`, `line_total_gross`, `design_snapshot (jsonb)`
- **`order_configurations`**: `id`, `order_item_id (unique -> order_items)`, `width_mm`, `height_mm`, `orientation`, `material_code`, `material_name`, `finish_code`, `finish_name`, `bleed_mm`, `safe_margin_mm`, `output_dpi`, `raw_config (jsonb)`
- **`payments`**: `id`, `order_id (-> orders)`, `provider (stripe|dev_mock)`, `provider_session_id`, `provider_payment_intent_id`, `amount_gross`, `currency_code`, `status`, `raw_metadata (jsonb)`, `paid_at`
- **`invoices`**: `id`, `order_id (unique -> orders)`, `invoice_number (unique)`, `user_id (-> profiles)`, `currency_code`, `subtotal_net`, `tax_amount`, `total_gross`, `storage_path`, `issued_at`

### Proofing & Immutable Approval Audit (`007_proofs_and_approvals.sql`)
- **`proofs`**: `id`, `order_id (-> orders)`, `order_item_id (-> order_items)`, `version_number`, `version_label (generated 'v'||version_number)`, `status (proof_status_type)`, `proof_pdf_path`, `proof_png_path`, `design_snapshot (jsonb)`, `created_by (-> profiles)`, `approved_by`, `approved_at`, `UNIQUE(order_item_id, version_number)`
- **`proof_approval_logs`** *(append-only immutable via `trg_proof_logs_immutable`)*: `id`, `proof_id (-> proofs)`, `order_id (-> orders)`, `order_item_id (-> order_items)`, `actor_id (-> profiles)`, `actor_role (customer|admin|system)`, `action (proof_action_type)`, `notes`, `created_at`
- **`proof_change_requests`**: `id`, `proof_id (-> proofs)`, `order_id (-> orders)`, `requested_by (-> profiles)`, `comment`, `resolved_by_proof_id (-> proofs)`

### Production Pipeline, CSV Merge & Approval Gate (`008_production_and_print_files.sql`)
- **`production_jobs`**: `id`, `order_id (-> orders)`, `order_item_id (unique -> order_items)`, `active_proof_id (-> proofs)`, `is_unlocked`, `status (production_job_status)`, `output_directory`, `assigned_to (-> profiles)`, `unlocked_at`, `completed_at`
- **`production_files`**: `id`, `production_job_id (-> production_jobs)`, `order_id (-> orders)`, `order_item_id (-> order_items)`, `file_kind (print_pdf|print_png|csv_batch_zip|csv_row_pdf|csv_row_png|master_upload)`, `file_name`, `mime_type`, `size_bytes`, `storage_bucket ('production-files')`, `storage_path`, `dpi`, `bleed_mm`
- **`pipeline_events`**: `id`, `order_id (-> orders)`, `from_status`, `to_status`, `actor_id (-> profiles)`, `note`, `created_at`
- **`csv_uploads`**: `id`, `user_id (-> profiles)`, `order_id`, `order_item_id`, `template_id`, `file_name`, `storage_path`, `row_count`, `headers (jsonb)`, `validation_errors (jsonb)`, `status (csv_job_status)`
- **`csv_merge_outputs`**: `id`, `csv_upload_id (-> csv_uploads)`, `production_job_id (-> production_jobs)`, `row_index`, `row_data (jsonb)`, `pdf_storage_path`, `png_storage_path`, `status (generated|failed)`, `error_message`, `UNIQUE(csv_upload_id, row_index)`

### Notifications, Audit & Store Settings (`009_notifications_and_audit.sql`)
- **`notifications`**: `id`, `user_id (-> profiles)`, `order_id`, `title`, `message`, `is_read`, `created_at`
- **`email_logs`**: `id`, `order_id`, `recipient_email`, `event_type`, `subject`, `provider`, `status`, `provider_message_id`, `error_message`
- **`audit_logs`**: `id`, `actor_id`, `actor_role`, `entity_type`, `entity_id`, `action`, `metadata (jsonb)`, `created_at`
- **`store_settings`**: singleton `id = 1`, `business_name`, `support_email`, `currency_code` (default `INR`), `currency_symbol` (default `₹`), `default_tax_code` (default `IN_GST_18`), `xero_default_account_code`, `xero_default_tax_type`

---

## 5. Database Triggers & Security Summary

1. **`trg_proof_logs_immutable`** (`007`): Blocks `UPDATE` and `DELETE` on `public.proof_approval_logs` to guarantee tamper-evident proof sign-off records.
2. **`trg_orders_approval_gate`** (`008`): Blocks `orders.pipeline_status` transitions to `'PRODUCTION'` or `'COMPLETED'` unless `payment_status = 'paid'` AND every linked `production_jobs` row has `is_unlocked = true` with an `active_proof_id` whose `proofs.status = 'approved'`.
3. **Row-Level Security (`010`)**:
   - Public catalogue tables (`divisions`, `categories`, `products`, `product_parameters`, `materials`, `product_materials`, `product_finishes`, `gallery_items`, `tax_settings`, `pricing_rules`, `volume_discounts`, `templates`, `template_placeholders`, `store_settings`) allow public `SELECT` for active entries and restrict all writes to `public.is_admin()`.
   - Customer records (`profiles`, `saved_designs`, `design_elements`, `design_versions`, `uploaded_artworks`, `orders`, `order_items`, `order_configurations`, `payments`, `invoices`, `proofs`, `proof_approval_logs`, `proof_change_requests`, `pipeline_events`, `csv_uploads`, `notifications`) are strictly scoped to `auth.uid()` owner or `public.is_admin()`.
   - Factory/internal tables (`production_jobs`, `production_files`, `csv_merge_outputs`, `email_logs`, `audit_logs`) are **admin-only** (`public.is_admin()`).
4. **Storage Buckets (`011`)**:
   - `public-assets` (public read, admin write, 10 MB limit)
   - `customer-artwork` (private, per-user `{user_id}/` folder ACL or admin, 50 MB limit)
   - `production-files` (private, **admin & backend `service_role` only**, zero customer access, 100 MB limit)
