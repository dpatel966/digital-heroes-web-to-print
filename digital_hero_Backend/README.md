# Digital Heroes Backend (Node.js + Express.js + ES6+ JavaScript)

Dedicated REST API and server-side print/CSV manufacturing engine for Digital Heroes Web-to-Print.

## Modules
- `auth`, `users`: Supabase JWT verification + server-side RBAC (`visitor`, `customer`, `admin`)
- `divisions`, `categories`, `materials`, `products`, `templates`: Parameter-driven 6-division catalogue
- `pricing`: Authoritative server-side area/material/finish/volume discount + configurable GST/VAT calculation
- `designs`, `uploads`: Constrained canvas persistence + PDF/SVG/AI/PNG upload validation
- `print-engine`, `csv-merge`: PDF-Lib + Sharp high-res PDF/PNG generation & CSV batch ZIP output under `OrderID_ProductType_Date_Output`
- `orders`, `payments`, `invoices`: Transactional order capture + Stripe/dev_mock payment adapters + PDF-Lib tax invoices
- `proofs`, `production`, `reports`: Versioned proofs (`v1`, `v2`), immutable audit logs, approval-gated production file downloads, pipeline enforcement, and Xero CSV exports

## Local Commands
```bash
npm install
npm run typecheck
npm run test
npm run dev
```
