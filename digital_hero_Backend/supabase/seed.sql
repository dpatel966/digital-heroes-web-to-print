-- ============================================================================
-- Digital Heroes Web-to-Print Demonstration Seed Data
-- Note: All prices and multipliers below are DEMONSTRATION DATA ONLY.
-- ============================================================================

INSERT INTO public.roles (code, name, description) VALUES
  ('visitor', 'Public Visitor', 'Unauthenticated storefront browsing and calculator usage'),
  ('customer', 'Registered Customer', 'Authenticated customer ordering, proofing, and reorder access'),
  ('admin', 'Administrator', 'Internal production console, catalogue CMS, and reports')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.tax_settings (tax_code, tax_label, rate_percent, inclusive_display, is_default, is_active) VALUES
  ('IN_GST_18', 'GST', 18.00, true, true, true),
  ('UK_VAT_20', 'VAT', 20.00, true, false, true)
ON CONFLICT (tax_code) DO NOTHING;

INSERT INTO public.store_settings (
  id, business_name, support_email, currency_code, currency_symbol,
  default_tax_code, xero_default_account_code, xero_default_tax_type
) VALUES (
  1, 'Digital Heroes Print House', 'orders@digitalheroes.co.in',
  'INR', '₹', 'IN_GST_18', '200', 'OUTPUT2'
)
ON CONFLICT (id) DO NOTHING;

-- 6 Required Divisions (§04)
INSERT INTO public.divisions (
  slug, name, tagline, description, sort_order,
  default_bleed_mm, default_dpi, supports_csv_merge,
  supports_laser_layers, supports_monochrome_stamp, hero_image_url
) VALUES
('labels-stickers', 'Labels & Stickers', 'Die-cut, kiss-cut, and waterproof packaging decals', 'Precision vinyl and kraft labels sized dynamically to the millimeter with 3mm full bleed.', 1, 3.00, 300, false, false, false, '/images/divisions/labels-stickers.svg'),
('race-event-numbers', 'Race & Event Numbers', 'Tyvek marathon & cycling bibs with CSV batch merge', 'Tear-resistant bibs supporting automated server-side CSV variable-data merge.', 2, 3.00, 300, true, false, false, '/images/divisions/race-event-numbers.svg'),
('mtb-boards', 'MTB Boards', 'Enduro & downhill handlebar plates with mount exclusions', 'Rigid polypropylene plates featuring protected zip-tie slots and batch number merge.', 3, 3.00, 300, true, false, false, '/images/divisions/mtb-boards.svg'),
('stamps', 'Stamps', '600 DPI self-inking & beechwood rubber stamps', 'High-contrast monochrome ink plates engineered for sharp impression edges.', 4, 0.00, 600, false, false, true, '/images/divisions/stamps.svg'),
('trophies', 'Trophies', 'UV-printed & engraved awards with winner merge', 'Cast acrylic, walnut, and crystal plaques supporting CSV winner name personalization.', 5, 0.00, 300, true, true, false, '/images/divisions/trophies.svg'),
('laser-cut-work', 'Laser-cut Work', 'Vector cut, score & raster-engrave signage', 'Hairline vector cut paths in acrylic, birch ply, and brushed aluminium.', 6, 0.00, 300, false, true, false, '/images/divisions/laser-cut-work.svg')
ON CONFLICT (slug) DO NOTHING;

-- Categories
INSERT INTO public.categories (division_id, slug, name, description, sort_order) VALUES
((SELECT id FROM public.divisions WHERE slug = 'labels-stickers'), 'die-cut-labels', 'Die-Cut Labels', 'Custom shaped packaging and brand decals', 1),
((SELECT id FROM public.divisions WHERE slug = 'race-event-numbers'), 'marathon-bibs', 'Marathon & Event Bibs', 'Individualized athlete race bibs', 1),
((SELECT id FROM public.divisions WHERE slug = 'mtb-boards'), 'enduro-plates', 'Enduro Number Plates', 'Handlebar-mounted rigid race boards', 1),
((SELECT id FROM public.divisions WHERE slug = 'stamps'), 'business-stamps', 'Business & Dispatch Stamps', 'Self-inking and wood-block rubber stamps', 1),
((SELECT id FROM public.divisions WHERE slug = 'trophies'), 'award-plaques', 'Award Plaques & Shields', 'Engraved and UV printed podium trophies', 1),
((SELECT id FROM public.divisions WHERE slug = 'laser-cut-work'), 'signage-panels', 'Laser Signage & Panels', 'Custom cut plaques and workshop wayfinding', 1)
ON CONFLICT (division_id, slug) DO NOTHING;

-- Materials
INSERT INTO public.materials (code, name, category_tag, thickness_mm, price_multiplier) VALUES
('matte-vinyl', 'Waterproof Matte Vinyl', 'labels', 0.12, 1.0000),
('gloss-vinyl', 'UV Gloss Vinyl', 'labels', 0.12, 1.0800),
('clear-bopp', 'Crystal Clear BOPP', 'labels', 0.10, 1.2000),
('kraft-paper', 'Textured Kraft Paper', 'labels', 0.14, 0.9200),
('tyvek-105', 'DuPont Tyvek 105gsm', 'bibs', 0.16, 1.0000),
('synpaper-175', 'Tear-Proof Synthetic 175gsm', 'bibs', 0.18, 1.2200),
('pp-08mm', '0.8mm Rigid Polypropylene', 'mtb', 0.80, 1.0000),
('pvc-1mm', '1.0mm Heavy PVC Plate', 'mtb', 1.00, 1.2500),
('self-ink-black', 'Self-Inking Housing (Black Ink)', 'stamps', NULL, 1.0000),
('beech-wood', 'Beechwood Hand Block', 'stamps', NULL, 0.8500),
('cast-acrylic-10mm', '10mm Optical Cast Acrylic', 'trophies', 10.00, 1.0000),
('walnut-brass', 'Walnut Core + Brushed Brass', 'trophies', 14.00, 1.4000),
('acrylic-3mm-matte', '3mm Matte Black Acrylic', 'laser', 3.00, 1.0000),
('birch-ply-4mm', '4mm Baltic Birch Plywood', 'laser', 4.00, 0.8500),
('anodized-alu-15mm', '1.5mm Brushed Anodized Aluminium', 'laser', 1.50, 1.5500)
ON CONFLICT (code) DO NOTHING;

-- Parameterized Products (No SKU bloat per size)
INSERT INTO public.products (division_id, category_id, slug, name, summary, description, base_bleed_mm, safe_margin_mm, output_dpi, allow_designer, allow_upload, allow_csv_merge, xero_account_code)
VALUES
((SELECT id FROM public.divisions WHERE slug = 'labels-stickers'), (SELECT id FROM public.categories WHERE slug = 'die-cut-labels'), 'custom-die-cut-labels', 'Custom Die-Cut Labels & Stickers', 'Any millimeter size from 20x20mm to 300x300mm on waterproof vinyl or kraft.', 'Configure custom width, height, substrate, laminate finish, and volume quantity with instant live pricing.', 3.00, 3.00, 300, true, true, false, '201'),
((SELECT id FROM public.divisions WHERE slug = 'race-event-numbers'), (SELECT id FROM public.categories WHERE slug = 'marathon-bibs'), 'tyvek-race-bibs', 'Tyvek Race & Event Numbers', 'Waterproof participant bibs with automated CSV variable-data merge.', 'Design bib zones once and merge participant CSV rows into individual production files on the server.', 3.00, 8.00, 300, true, true, true, '202'),
((SELECT id FROM public.divisions WHERE slug = 'mtb-boards'), (SELECT id FROM public.categories WHERE slug = 'enduro-plates'), 'enduro-mtb-number-plate', 'Enduro & Downhill MTB Plate', 'Rigid handlebar race plates with zip-tie exclusion zones.', 'Impact-resistant plates protecting mounting slots from printable graphics.', 3.00, 6.00, 300, true, true, true, '203'),
((SELECT id FROM public.divisions WHERE slug = 'stamps'), (SELECT id FROM public.categories WHERE slug = 'business-stamps'), 'precision-rubber-stamp', 'Custom Self-Inking & Block Stamps', '600 DPI pure-monochrome vector rubber engraving.', 'Exact millimeter footprint sizing with automatic monochrome conversion.', 0.00, 2.00, 600, true, true, false, '204'),
((SELECT id FROM public.divisions WHERE slug = 'trophies'), (SELECT id FROM public.categories WHERE slug = 'award-plaques'), 'custom-award-plaque', 'Custom Acrylic & Timber Award Plaque', 'UV-printed or laser-etched podium awards with winner CSV merge.', 'Batch personalize winner names, ranks, and event titles cleanly inside safe zones.', 0.00, 10.00, 300, true, true, true, '205'),
((SELECT id FROM public.divisions WHERE slug = 'laser-cut-work'), (SELECT id FROM public.categories WHERE slug = 'signage-panels'), 'precision-laser-panel', 'Custom Laser-Cut Signage & Panels', 'Precision vector cut (#FF0000 hairline) & engraved signage.', 'Configure sheet dimensions, mounting standoffs, and cut/etch tolerances.', 0.00, 5.00, 300, true, true, false, '206')
ON CONFLICT (slug) DO NOTHING;

-- Product Parameters
INSERT INTO public.product_parameters (product_id, min_width_mm, max_width_mm, min_height_mm, max_height_mm, default_width_mm, default_height_mm, size_step_mm, size_presets, supported_orientations, min_quantity, max_quantity)
VALUES
((SELECT id FROM public.products WHERE slug = 'custom-die-cut-labels'), 20, 300, 20, 300, 80, 50, 5, '[{"label":"50 x 50 mm","width_mm":50,"height_mm":50},{"label":"80 x 50 mm","width_mm":80,"height_mm":50},{"label":"100 x 70 mm","width_mm":100,"height_mm":70}]'::jsonb, ARRAY['landscape','portrait','square']::public.orientation_type[], 25, 25000),
((SELECT id FROM public.products WHERE slug = 'tyvek-race-bibs'), 120, 320, 100, 240, 210, 150, 5, '[{"label":"Standard 210 x 150 mm","width_mm":210,"height_mm":150},{"label":"Compact 180 x 130 mm","width_mm":180,"height_mm":130}]'::jsonb, ARRAY['landscape','portrait']::public.orientation_type[], 10, 20000),
((SELECT id FROM public.products WHERE slug = 'enduro-mtb-number-plate'), 160, 240, 150, 220, 200, 185, 5, '[{"label":"Enduro 200 x 185 mm","width_mm":200,"height_mm":185},{"label":"DH Shield 220 x 205 mm","width_mm":220,"height_mm":205}]'::jsonb, ARRAY['portrait','landscape']::public.orientation_type[], 10, 5000),
((SELECT id FROM public.products WHERE slug = 'precision-rubber-stamp'), 20, 110, 15, 80, 58, 22, 1, '[{"label":"Address 58 x 22 mm","width_mm":58,"height_mm":22},{"label":"Square 40 x 40 mm","width_mm":40,"height_mm":40}]'::jsonb, ARRAY['landscape','square','portrait']::public.orientation_type[], 1, 500),
((SELECT id FROM public.products WHERE slug = 'custom-award-plaque'), 100, 300, 120, 350, 150, 200, 10, '[{"label":"Standard 150 x 200 mm","width_mm":150,"height_mm":200},{"label":"Grand 180 x 250 mm","width_mm":180,"height_mm":250}]'::jsonb, ARRAY['portrait','landscape']::public.orientation_type[], 1, 2000),
((SELECT id FROM public.products WHERE slug = 'precision-laser-panel'), 50, 600, 50, 450, 300, 150, 5, '[{"label":"Desk 200 x 80 mm","width_mm":200,"height_mm":80},{"label":"Studio 300 x 150 mm","width_mm":300,"height_mm":150}]'::jsonb, ARRAY['landscape','portrait']::public.orientation_type[], 1, 5000)
ON CONFLICT (product_id) DO NOTHING;

-- Product Materials Mapping
INSERT INTO public.product_materials (product_id, material_id, is_default) VALUES
((SELECT id FROM public.products WHERE slug = 'custom-die-cut-labels'), (SELECT id FROM public.materials WHERE code = 'matte-vinyl'), true),
((SELECT id FROM public.products WHERE slug = 'custom-die-cut-labels'), (SELECT id FROM public.materials WHERE code = 'gloss-vinyl'), false),
((SELECT id FROM public.products WHERE slug = 'custom-die-cut-labels'), (SELECT id FROM public.materials WHERE code = 'clear-bopp'), false),
((SELECT id FROM public.products WHERE slug = 'custom-die-cut-labels'), (SELECT id FROM public.materials WHERE code = 'kraft-paper'), false),
((SELECT id FROM public.products WHERE slug = 'tyvek-race-bibs'), (SELECT id FROM public.materials WHERE code = 'tyvek-105'), true),
((SELECT id FROM public.products WHERE slug = 'tyvek-race-bibs'), (SELECT id FROM public.materials WHERE code = 'synpaper-175'), false),
((SELECT id FROM public.products WHERE slug = 'enduro-mtb-number-plate'), (SELECT id FROM public.materials WHERE code = 'pp-08mm'), true),
((SELECT id FROM public.products WHERE slug = 'enduro-mtb-number-plate'), (SELECT id FROM public.materials WHERE code = 'pvc-1mm'), false),
((SELECT id FROM public.products WHERE slug = 'precision-rubber-stamp'), (SELECT id FROM public.materials WHERE code = 'self-ink-black'), true),
((SELECT id FROM public.products WHERE slug = 'precision-rubber-stamp'), (SELECT id FROM public.materials WHERE code = 'beech-wood'), false),
((SELECT id FROM public.products WHERE slug = 'custom-award-plaque'), (SELECT id FROM public.materials WHERE code = 'cast-acrylic-10mm'), true),
((SELECT id FROM public.products WHERE slug = 'custom-award-plaque'), (SELECT id FROM public.materials WHERE code = 'walnut-brass'), false),
((SELECT id FROM public.products WHERE slug = 'precision-laser-panel'), (SELECT id FROM public.materials WHERE code = 'acrylic-3mm-matte'), true),
((SELECT id FROM public.products WHERE slug = 'precision-laser-panel'), (SELECT id FROM public.materials WHERE code = 'birch-ply-4mm'), false),
((SELECT id FROM public.products WHERE slug = 'precision-laser-panel'), (SELECT id FROM public.materials WHERE code = 'anodized-alu-15mm'), false)
ON CONFLICT (product_id, material_id) DO NOTHING;

-- Product Finishes
INSERT INTO public.product_finishes (product_id, code, name, unit_surcharge, is_default) VALUES
((SELECT id FROM public.products WHERE slug = 'custom-die-cut-labels'), 'matte-lam', 'Matte Laminate', 0.60, true),
((SELECT id FROM public.products WHERE slug = 'custom-die-cut-labels'), 'gloss-lam', 'Gloss UV Coat', 0.60, false),
((SELECT id FROM public.products WHERE slug = 'custom-die-cut-labels'), 'uncoated', 'Raw Uncoated', 0.00, false),
((SELECT id FROM public.products WHERE slug = 'tyvek-race-bibs'), '4-hole-punch', '4-Corner Pin Holes', 1.50, true),
((SELECT id FROM public.products WHERE slug = 'tyvek-race-bibs'), 'unpunched', 'Solid Unpunched', 0.00, false),
((SELECT id FROM public.products WHERE slug = 'enduro-mtb-number-plate'), 'anti-scuff', 'Heavy Anti-Scuff Overlam', 8.00, true),
((SELECT id FROM public.products WHERE slug = 'enduro-mtb-number-plate'), 'matte-race', 'Anti-Glare Matte', 4.00, false),
((SELECT id FROM public.products WHERE slug = 'precision-rubber-stamp'), 'standard-pad', 'Standard Ink Pad', 0.00, true),
((SELECT id FROM public.products WHERE slug = 'precision-rubber-stamp'), 'spare-pad', 'Include Refill Pad', 85.00, false),
((SELECT id FROM public.products WHERE slug = 'custom-award-plaque'), 'uv-color', 'Full-Color UV + White Ink', 60.00, true),
((SELECT id FROM public.products WHERE slug = 'custom-award-plaque'), 'laser-etch', 'Deep Frost Laser Etch', 40.00, false),
((SELECT id FROM public.products WHERE slug = 'precision-laser-panel'), 'flame-polish', 'Flame-Polished Edges', 35.00, true),
((SELECT id FROM public.products WHERE slug = 'precision-laser-panel'), 'standoff-holes', '4x Standoff Holes', 45.00, false)
ON CONFLICT (product_id, code) DO NOTHING;

-- Demonstration Pricing Rules & Volume Discounts (Clearly Marked Demo Data)
INSERT INTO public.pricing_rules (product_id, base_setup_fee, base_rate_per_sq_cm, min_unit_price, is_demo_pricing) VALUES
((SELECT id FROM public.products WHERE slug = 'custom-die-cut-labels'), 150.00, 0.4200, 4.00, true),
((SELECT id FROM public.products WHERE slug = 'tyvek-race-bibs'), 250.00, 0.1400, 12.00, true),
((SELECT id FROM public.products WHERE slug = 'enduro-mtb-number-plate'), 300.00, 0.3100, 45.00, true),
((SELECT id FROM public.products WHERE slug = 'precision-rubber-stamp'), 180.00, 3.2000, 190.00, true),
((SELECT id FROM public.products WHERE slug = 'custom-award-plaque'), 350.00, 1.4500, 280.00, true),
((SELECT id FROM public.products WHERE slug = 'precision-laser-panel'), 250.00, 0.7800, 120.00, true)
ON CONFLICT (product_id) DO NOTHING;

INSERT INTO public.volume_discounts (product_id, min_quantity, discount_percent) VALUES
((SELECT id FROM public.products WHERE slug = 'custom-die-cut-labels'), 25, 0),
((SELECT id FROM public.products WHERE slug = 'custom-die-cut-labels'), 100, 15),
((SELECT id FROM public.products WHERE slug = 'custom-die-cut-labels'), 250, 25),
((SELECT id FROM public.products WHERE slug = 'custom-die-cut-labels'), 500, 35),
((SELECT id FROM public.products WHERE slug = 'tyvek-race-bibs'), 10, 0),
((SELECT id FROM public.products WHERE slug = 'tyvek-race-bibs'), 50, 12),
((SELECT id FROM public.products WHERE slug = 'tyvek-race-bibs'), 100, 22),
((SELECT id FROM public.products WHERE slug = 'tyvek-race-bibs'), 500, 35),
((SELECT id FROM public.products WHERE slug = 'enduro-mtb-number-plate'), 10, 0),
((SELECT id FROM public.products WHERE slug = 'enduro-mtb-number-plate'), 50, 15),
((SELECT id FROM public.products WHERE slug = 'enduro-mtb-number-plate'), 100, 25),
((SELECT id FROM public.products WHERE slug = 'precision-rubber-stamp'), 1, 0),
((SELECT id FROM public.products WHERE slug = 'precision-rubber-stamp'), 10, 12),
((SELECT id FROM public.products WHERE slug = 'precision-rubber-stamp'), 25, 20),
((SELECT id FROM public.products WHERE slug = 'custom-award-plaque'), 1, 0),
((SELECT id FROM public.products WHERE slug = 'custom-award-plaque'), 10, 10),
((SELECT id FROM public.products WHERE slug = 'custom-award-plaque'), 50, 20),
((SELECT id FROM public.products WHERE slug = 'precision-laser-panel'), 1, 0),
((SELECT id FROM public.products WHERE slug = 'precision-laser-panel'), 10, 12),
((SELECT id FROM public.products WHERE slug = 'precision-laser-panel'), 50, 22)
ON CONFLICT (product_id, min_quantity) DO NOTHING;

-- Templates & Per-Placeholder Fitting Rules
INSERT INTO public.templates (product_id, slug, name, description, thumbnail_url, print_zones, csv_schema) VALUES
((SELECT id FROM public.products WHERE slug = 'custom-die-cut-labels'), 'brand-bottle-label', 'Batch Brand Label', 'Structured badge with shrink-to-fit title and batch metadata.', '/images/templates/label-brand.svg', '{"bleed_mm":3,"trim_width_mm":80,"trim_height_mm":50,"safe_inset_mm":3,"exclusion_zones":[]}'::jsonb, '[]'::jsonb),
((SELECT id FROM public.products WHERE slug = 'tyvek-race-bibs'), 'pro-marathon-bib', 'Pro Marathon & Trail Bib', 'CSV-ready race bib with 4 corner pin exclusions.', '/images/templates/race-bib.svg', '{"bleed_mm":3,"trim_width_mm":210,"trim_height_mm":150,"safe_inset_mm":8,"exclusion_zones":[{"id":"pin_tl","shape":"circle","x_mm":10,"y_mm":10,"r_mm":4},{"id":"pin_tr","shape":"circle","x_mm":200,"y_mm":10,"r_mm":4},{"id":"pin_bl","shape":"circle","x_mm":10,"y_mm":140,"r_mm":4},{"id":"pin_br","shape":"circle","x_mm":200,"y_mm":140,"r_mm":4}]}'::jsonb, '["bib_number","participant_name","category","event_name"]'::jsonb),
((SELECT id FROM public.products WHERE slug = 'enduro-mtb-number-plate'), 'enduro-shield-plate', 'Enduro Shield Plate', 'Handlebar plate with 4 zip-tie exclusion slots.', '/images/templates/mtb-plate.svg', '{"bleed_mm":3,"trim_width_mm":200,"trim_height_mm":185,"safe_inset_mm":6,"exclusion_zones":[{"id":"zip_tl","shape":"rect","x_mm":24,"y_mm":10,"width_mm":14,"height_mm":8},{"id":"zip_tr","shape":"rect","x_mm":162,"y_mm":10,"width_mm":14,"height_mm":8},{"id":"zip_bl","shape":"rect","x_mm":34,"y_mm":160,"width_mm":14,"height_mm":8},{"id":"zip_br","shape":"rect","x_mm":152,"y_mm":160,"width_mm":14,"height_mm":8}]}'::jsonb, '["bib_number","participant_name","series_title"]'::jsonb),
((SELECT id FROM public.products WHERE slug = 'precision-rubber-stamp'), 'studio-dispatch-stamp', 'Studio & Dispatch Stamp', 'Pure black monochrome stamp template.', '/images/templates/stamp-dispatch.svg', '{"bleed_mm":0,"trim_width_mm":58,"trim_height_mm":22,"safe_inset_mm":2,"exclusion_zones":[]}'::jsonb, '[]'::jsonb),
((SELECT id FROM public.products WHERE slug = 'custom-award-plaque'), 'podium-winner-plaque', 'Podium Winner Plaque', 'CSV-ready trophy award plaque layout.', '/images/templates/trophy-plaque.svg', '{"bleed_mm":0,"trim_width_mm":150,"trim_height_mm":200,"safe_inset_mm":10,"exclusion_zones":[]}'::jsonb, '["recipient_name","award_rank","event_title"]'::jsonb),
((SELECT id FROM public.products WHERE slug = 'precision-laser-panel'), 'workshop-nameplate', 'Workshop Nameplate', 'Hairline vector cut border with standoff exclusion holes.', '/images/templates/laser-sign.svg', '{"bleed_mm":0,"trim_width_mm":300,"trim_height_mm":150,"safe_inset_mm":12,"exclusion_zones":[{"id":"bolt_tl","shape":"circle","x_mm":12,"y_mm":12,"r_mm":4},{"id":"bolt_tr","shape":"circle","x_mm":288,"y_mm":12,"r_mm":4},{"id":"bolt_bl","shape":"circle","x_mm":12,"y_mm":138,"r_mm":4},{"id":"bolt_br","shape":"circle","x_mm":288,"y_mm":138,"r_mm":4}]}'::jsonb, '[]'::jsonb)
ON CONFLICT (product_id, slug) DO NOTHING;

INSERT INTO public.template_placeholders (template_id, placeholder_key, label, x_mm, y_mm, width_mm, height_mm, min_font_size, max_font_size, shrink_to_fit, min_tracking, max_tracking, text_align, font_family, color_hex, is_required, sort_order) VALUES
((SELECT id FROM public.templates WHERE slug = 'brand-bottle-label'), 'brand_title', 'Brand Title', 6, 7, 68, 14, 10, 24, true, -1.2, 2, 'center', 'Space Grotesk', '#111318', true, 1),
((SELECT id FROM public.templates WHERE slug = 'brand-bottle-label'), 'subtitle', 'Variant / Spec', 6, 23, 68, 10, 7, 13, true, -0.5, 1.5, 'center', 'Inter', '#2D6A4F', false, 2),
((SELECT id FROM public.templates WHERE slug = 'brand-bottle-label'), 'batch_meta', 'Batch / Weight', 6, 36, 68, 8, 6, 10, true, 0, 1.5, 'center', 'JetBrains Mono', '#4A4E57', false, 3),
((SELECT id FROM public.templates WHERE slug = 'pro-marathon-bib'), 'event_name', 'Event Header', 20, 12, 170, 16, 10, 24, true, -0.5, 3, 'center', 'Space Grotesk', '#111318', true, 1),
((SELECT id FROM public.templates WHERE slug = 'pro-marathon-bib'), 'bib_number', 'Bib Number', 16, 34, 178, 68, 42, 120, true, -2.5, 1, 'center', 'Space Grotesk', '#111318', true, 2),
((SELECT id FROM public.templates WHERE slug = 'pro-marathon-bib'), 'participant_name', 'Participant Name', 20, 106, 170, 18, 11, 26, true, -1.2, 1.5, 'center', 'Inter', '#1B4332', true, 3),
((SELECT id FROM public.templates WHERE slug = 'pro-marathon-bib'), 'category', 'Wave / Category', 20, 126, 170, 12, 8, 14, true, 0, 2, 'center', 'JetBrains Mono', '#C87D32', false, 4),
((SELECT id FROM public.templates WHERE slug = 'enduro-shield-plate'), 'series_title', 'Race Series', 46, 12, 108, 16, 9, 20, true, -0.5, 2, 'center', 'Space Grotesk', '#111318', false, 1),
((SELECT id FROM public.templates WHERE slug = 'enduro-shield-plate'), 'bib_number', 'Rider Number', 20, 38, 160, 86, 48, 136, true, -3, 0, 'center', 'Space Grotesk', '#111318', true, 2),
((SELECT id FROM public.templates WHERE slug = 'enduro-shield-plate'), 'participant_name', 'Rider Name', 52, 134, 96, 20, 10, 22, true, -1, 1, 'center', 'JetBrains Mono', '#1B4332', false, 3),
((SELECT id FROM public.templates WHERE slug = 'studio-dispatch-stamp'), 'company_name', 'Studio Name', 3, 3, 52, 7, 7, 14, true, -0.5, 2, 'center', 'Space Grotesk', '#000000', true, 1),
((SELECT id FROM public.templates WHERE slug = 'studio-dispatch-stamp'), 'details_line', 'Dispatch / Tax Line', 3, 11, 52, 8, 6, 10, true, -0.4, 1, 'center', 'Inter', '#000000', false, 2),
((SELECT id FROM public.templates WHERE slug = 'podium-winner-plaque'), 'event_title', 'Championship', 15, 24, 120, 22, 11, 22, true, 0, 2, 'center', 'Space Grotesk', '#111318', true, 1),
((SELECT id FROM public.templates WHERE slug = 'podium-winner-plaque'), 'award_rank', 'Position / Rank', 15, 58, 120, 24, 12, 28, true, -0.5, 1.5, 'center', 'Space Grotesk', '#C87D32', true, 2),
((SELECT id FROM public.templates WHERE slug = 'podium-winner-plaque'), 'recipient_name', 'Recipient Name', 15, 96, 120, 32, 14, 34, true, -1.2, 1, 'center', 'Inter', '#1B4332', true, 3),
((SELECT id FROM public.templates WHERE slug = 'workshop-nameplate'), 'sign_heading', 'Primary Heading', 24, 34, 252, 42, 16, 48, true, -1.5, 2, 'center', 'Space Grotesk', '#111318', true, 1),
((SELECT id FROM public.templates WHERE slug = 'workshop-nameplate'), 'sign_subtext', 'Secondary Line', 24, 86, 252, 28, 10, 24, true, 0, 2.5, 'center', 'JetBrains Mono', '#1B4332', false, 2)
ON CONFLICT (template_id, placeholder_key) DO NOTHING;

-- Gallery Showcase
INSERT INTO public.gallery_items (division_id, product_id, title, spec_summary, material_tag, dimensions_label, image_url, sort_order, is_featured) VALUES
((SELECT id FROM public.divisions WHERE slug = 'labels-stickers'), (SELECT id FROM public.products WHERE slug = 'custom-die-cut-labels'), 'Cold-Brew Craft Can Decals', '300 DPI + 3mm die-cut bleed', 'Waterproof Matte Vinyl', '90 x 65 mm', '/images/gallery/labels-sample.svg', 1, true),
((SELECT id FROM public.divisions WHERE slug = 'race-event-numbers'), (SELECT id FROM public.products WHERE slug = 'tyvek-race-bibs'), 'Sahyadri Ultra 50K Bibs', '1,400 unique CSV-merged participant bibs', 'DuPont Tyvek 105gsm', '210 x 150 mm', '/images/gallery/race-bibs-sample.svg', 2, true),
((SELECT id FROM public.divisions WHERE slug = 'mtb-boards'), (SELECT id FROM public.products WHERE slug = 'enduro-mtb-number-plate'), 'Himalayan Enduro Pro Plates', 'Anti-scuff overlaminate + 4x zip slots', '0.8mm Rigid Polypropylene', '200 x 185 mm', '/images/gallery/mtb-plate-sample.svg', 3, true),
((SELECT id FROM public.divisions WHERE slug = 'stamps'), (SELECT id FROM public.products WHERE slug = 'precision-rubber-stamp'), 'Roastery Kraft Box Seal', '600 DPI pure-black vector rubber plate', 'Beechwood Hand Block', '90 x 50 mm', '/images/gallery/stamp-sample.svg', 4, true),
((SELECT id FROM public.divisions WHERE slug = 'trophies'), (SELECT id FROM public.products WHERE slug = 'custom-award-plaque'), 'National Robotics Podium Shields', '48 CSV-personalized walnut & brass plaques', 'Walnut + Brushed Brass', '150 x 200 mm', '/images/gallery/trophy-sample.svg', 5, true),
((SELECT id FROM public.divisions WHERE slug = 'laser-cut-work'), (SELECT id FROM public.products WHERE slug = 'precision-laser-panel'), 'FabLab Anodized Wayfinding', '0.1mm hairline vector cut + deep raster etch', '1.5mm Brushed Aluminium', '300 x 150 mm', '/images/gallery/laser-sample.svg', 6, true);
