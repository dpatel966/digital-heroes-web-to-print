# Digital Heroes — Level 2 Web-to-Print Platform

Enterprise-ready boutique-industrial Web-to-Print platform supporting **6 specialized print divisions** (*Labels & Stickers, Race Numbers, MTB Number Plates, Stamps, Trophies & Engraving, Laser Craft*) with a separated **Next.js App Router** frontend and **Node.js + Express.js** REST backend backed by **Supabase PostgreSQL, Auth, and Storage**.

---

## 1. Repository Structure

```text
digital-heroe/
├── digital_hero_frontend/        # Next.js 15 App Router, React 19, TypeScript, Tailwind CSS, Fabric.js
├── digital_hero_Backend/         # Node.js, ES6+ JavaScript, Express 4, PDF-Lib, Sharp, Resvg, Zod, Supabase
├── documentation/                # Architectural, schema, API, checklist, decision & setup documentation
│   ├── ARCHITECTURE.md
│   ├── ARCHITECTURE_DECISIONS.md
│   ├── API_DOCUMENTATION.md
│   ├── DATABASE_SCHEMA.md
│   ├── PRD_IMPLEMENTATION_CHECKLIST.md
│   └── SETUP_GUIDE.md
└── README.md
```

> **Note**: Leftover prototype folders from an earlier iteration (`client/`, `server/`, `shared/`, `supabase/`, root `package.json`) may still exist at the root until cleaned manually in a shell; the active, spec-compliant Level 2 platform lives strictly inside `digital_hero_frontend/`, `digital_hero_Backend/`, and `documentation/`.

---

## 2. Core Platform Capabilities

- **Parameter-Driven Print Catalogue**: Infinite width/height/quantity configurations per division with bleed, safe margins, exclusion zones, materials, and finishes — no combinatorial SKU bloat.
- **Authoritative Server Pricing Engine**: Area-based formula, substrate multiplier, finish surcharge, automatic volume discount tiers, and configurable GST (`INR ₹`, default `18%`), verified server-side on quote, checkout, and reorder.
- **Fabric.js Interactive Print Designer + Pre-Press Validator**: Locked-zone placeholders, shrink-to-fit typography preview, CSV batch validation for sequential race bibs / MTB plates, and Sharp / `pdf-lib` / SVG upload inspection.
- **6-Stage Order Pipeline & Database Approval Gate**: `QUOTE -> ORDER -> ARTWORK -> PROOF -> PRODUCTION -> COMPLETED`. PostgreSQL trigger `enforce_proof_approval_gate()` and service guards block factory release until payment clears and the active proof version is explicitly approved.
- **Print-Ready Compilation & Accounting Export**: Compiles 300 DPI print PDFs/PNGs, laser cut layers, monochrome stamp plates, batch CSV ZIPs, PDF invoices (`pdf-lib`), and Xero invoice CSV exports.

---

## 3. Quick Start

See [SETUP_GUIDE.md](./documentation/SETUP_GUIDE.md) for Supabase SQL migration order (`001`–`011` + `seed.sql`), environment templates, and local dev server instructions.

- **Backend**: `cd digital_hero_Backend && npm install && npm run dev` (port `4000`)
- **Frontend**: `cd digital_hero_frontend && npm install && npm run dev` (port `3000`)
