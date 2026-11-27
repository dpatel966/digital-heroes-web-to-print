-- ============================================================================
-- Migration 010: Row-Level Security (RLS) Across All Domain Tables (§03, §07, §10)
-- ============================================================================

-- Enable RLS on every table
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.divisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_parameters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_finishes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gallery_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tax_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pricing_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.volume_discounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_calculations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.template_placeholders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_designs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.design_elements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.design_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.uploaded_artworks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_configurations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proofs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proof_approval_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proof_change_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.production_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.production_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pipeline_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.csv_uploads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.csv_merge_outputs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;

-- Public Catalog & Pricing Read Policies (Public visitors + customers + admins)
CREATE POLICY "Public read divisions" ON public.divisions FOR SELECT USING (is_active = true OR public.is_admin());
CREATE POLICY "Admin write divisions" ON public.divisions FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public read categories" ON public.categories FOR SELECT USING (is_active = true OR public.is_admin());
CREATE POLICY "Admin write categories" ON public.categories FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public read products" ON public.products FOR SELECT USING (is_active = true OR public.is_admin());
CREATE POLICY "Admin write products" ON public.products FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public read product_parameters" ON public.product_parameters FOR SELECT USING (true);
CREATE POLICY "Admin write product_parameters" ON public.product_parameters FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public read materials" ON public.materials FOR SELECT USING (is_active = true OR public.is_admin());
CREATE POLICY "Admin write materials" ON public.materials FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public read product_materials" ON public.product_materials FOR SELECT USING (true);
CREATE POLICY "Admin write product_materials" ON public.product_materials FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public read product_finishes" ON public.product_finishes FOR SELECT USING (is_active = true OR public.is_admin());
CREATE POLICY "Admin write product_finishes" ON public.product_finishes FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public read gallery_items" ON public.gallery_items FOR SELECT USING (is_active = true OR public.is_admin());
CREATE POLICY "Admin write gallery_items" ON public.gallery_items FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public read tax_settings" ON public.tax_settings FOR SELECT USING (is_active = true OR public.is_admin());
CREATE POLICY "Admin write tax_settings" ON public.tax_settings FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public read pricing_rules" ON public.pricing_rules FOR SELECT USING (true);
CREATE POLICY "Admin write pricing_rules" ON public.pricing_rules FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public read volume_discounts" ON public.volume_discounts FOR SELECT USING (true);
CREATE POLICY "Admin write volume_discounts" ON public.volume_discounts FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public read templates" ON public.templates FOR SELECT USING (is_active = true OR public.is_admin());
CREATE POLICY "Admin write templates" ON public.templates FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public read template_placeholders" ON public.template_placeholders FOR SELECT USING (true);
CREATE POLICY "Admin write template_placeholders" ON public.template_placeholders FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public read store_settings" ON public.store_settings FOR SELECT USING (true);
CREATE POLICY "Admin write store_settings" ON public.store_settings FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Identity & Roles (Customers read/update own profile; only admins manage roles)
CREATE POLICY "Read roles" ON public.roles FOR SELECT USING (true);
CREATE POLICY "Admin write roles" ON public.roles FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Own profile select or admin" ON public.profiles FOR SELECT USING (id = auth.uid() OR public.is_admin());
CREATE POLICY "Own profile update or admin" ON public.profiles FOR UPDATE USING (id = auth.uid() OR public.is_admin()) WITH CHECK (id = auth.uid() OR public.is_admin());

CREATE POLICY "Own user_roles read or admin" ON public.user_roles FOR SELECT USING (user_id = auth.uid() OR public.is_admin());
CREATE POLICY "Admin write user_roles" ON public.user_roles FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Org read for members or admin" ON public.organizations FOR SELECT USING (
  public.is_admin() OR EXISTS (SELECT 1 FROM public.organization_members om WHERE om.organization_id = id AND om.user_id = auth.uid())
);
CREATE POLICY "Org member read" ON public.organization_members FOR SELECT USING (user_id = auth.uid() OR public.is_admin());

-- Price Calculations
CREATE POLICY "Own price calculations" ON public.price_calculations FOR SELECT USING (user_id = auth.uid() OR public.is_admin());

-- Customer Designs & Uploads
CREATE POLICY "Own saved_designs all" ON public.saved_designs FOR ALL USING (user_id = auth.uid() OR public.is_admin()) WITH CHECK (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "Own design_elements all" ON public.design_elements FOR ALL USING (
  public.is_admin() OR EXISTS (SELECT 1 FROM public.saved_designs sd WHERE sd.id = saved_design_id AND sd.user_id = auth.uid())
) WITH CHECK (
  public.is_admin() OR EXISTS (SELECT 1 FROM public.saved_designs sd WHERE sd.id = saved_design_id AND sd.user_id = auth.uid())
);

CREATE POLICY "Own design_versions select" ON public.design_versions FOR SELECT USING (
  public.is_admin() OR EXISTS (SELECT 1 FROM public.saved_designs sd WHERE sd.id = saved_design_id AND sd.user_id = auth.uid())
);

CREATE POLICY "Own uploaded_artworks all" ON public.uploaded_artworks FOR ALL USING (user_id = auth.uid() OR public.is_admin()) WITH CHECK (user_id = auth.uid() OR public.is_admin());

-- Orders, Payments, Invoices (Reads scoped to owner; mutations routed via Fastify service_role)
CREATE POLICY "Own orders select" ON public.orders FOR SELECT USING (user_id = auth.uid() OR public.is_admin());
CREATE POLICY "Admin manage orders" ON public.orders FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Own order_items select" ON public.order_items FOR SELECT USING (
  public.is_admin() OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = auth.uid())
);
CREATE POLICY "Own order_configurations select" ON public.order_configurations FOR SELECT USING (
  public.is_admin() OR EXISTS (
    SELECT 1 FROM public.order_items oi JOIN public.orders o ON o.id = oi.order_id
    WHERE oi.id = order_item_id AND o.user_id = auth.uid()
  )
);
CREATE POLICY "Own payments select" ON public.payments FOR SELECT USING (
  public.is_admin() OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = auth.uid())
);
CREATE POLICY "Own invoices select" ON public.invoices FOR SELECT USING (user_id = auth.uid() OR public.is_admin());

-- Proofs & Audit Logs (Customer sees own proofs; admin manages all)
CREATE POLICY "Own proofs select" ON public.proofs FOR SELECT USING (
  public.is_admin() OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = auth.uid())
);
CREATE POLICY "Own proof_approval_logs select" ON public.proof_approval_logs FOR SELECT USING (
  public.is_admin() OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = auth.uid())
);
CREATE POLICY "Own proof_change_requests select" ON public.proof_change_requests FOR SELECT USING (
  public.is_admin() OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = auth.uid())
);
CREATE POLICY "Own pipeline_events select" ON public.pipeline_events FOR SELECT USING (
  public.is_admin() OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = auth.uid())
);
CREATE POLICY "Own csv_uploads select" ON public.csv_uploads FOR SELECT USING (user_id = auth.uid() OR public.is_admin());

-- STRICT ISOLATION: Customers NEVER see production_jobs, production_files, csv_merge_outputs, email_logs, or audit_logs
CREATE POLICY "Admin only production_jobs" ON public.production_jobs FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin only production_files" ON public.production_files FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin only csv_merge_outputs" ON public.csv_merge_outputs FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin only email_logs" ON public.email_logs FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin only audit_logs" ON public.audit_logs FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Own notifications" ON public.notifications FOR ALL USING (user_id = auth.uid() OR public.is_admin()) WITH CHECK (user_id = auth.uid() OR public.is_admin());
