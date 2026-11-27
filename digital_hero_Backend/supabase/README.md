# Supabase Migrations & Seed Guide

Execute the SQL migrations sequentially in your new Supabase project's **SQL Editor** (do not reuse an existing project):

1. `migrations/001_extensions_and_enums.sql`
2. `migrations/002_identity_and_roles.sql`
3. `migrations/003_divisions_and_catalogue.sql`
4. `migrations/004_pricing.sql`
5. `migrations/005_templates_and_designs.sql`
6. `migrations/006_orders_and_payments.sql`
7. `migrations/007_proofs_and_approvals.sql`
8. `migrations/008_production_and_print_files.sql`
9. `migrations/009_notifications_and_audit.sql`
10. `migrations/010_rls_policies.sql`
11. `migrations/011_storage_policies.sql`
12. `seed.sql`

## Promoting the First Administrator

After registering a user account through Supabase Auth / `/register`, run:

```sql
INSERT INTO public.user_roles (user_id, role_id)
SELECT p.id, r.id
FROM public.profiles p, public.roles r
WHERE p.email = 'admin@digitalheroes.co.in'
  AND r.code = 'admin'
ON CONFLICT (user_id, role_id) DO NOTHING;
```
