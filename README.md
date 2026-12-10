# PARCEL PLANET — Global Logistics Tycoon (v1.0.0 Release Candidate)

A complete, browser-based 3D idle simulation and logistics tycoon game built on a geographically accurate, low-poly diorama Earth.

## Prerequisites
- **Node.js** `>= 20` and **npm** `>= 10`
- *(Optional, for regenerating assets)* **Python 3.12+** and **Blender 5.1+**

## Installation & Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:5173/` in a WebGL-capable desktop or tablet browser.

## Production Build & Testing

```bash
npm run build      # TypeScript check + Vite production bundle (outputs to dist/)
npm run preview    # Preview production bundle locally on port 4173
npm test           # Run Vitest unit & integration test suite (18 tests)
npm run test:e2e   # Run Playwright E2E browser suite (4 scenarios)
```

## Asset & Geodata Regeneration

```bash
npm run geo:build      # Fetch & process Natural Earth datasets into public/assets/geo/
npm run blender:build  # Regenerate .blend sources & 36 .glb models via Blender 5.1
python tools/qa/audit_assets.py  # Verify GLB, .blend, manifest & path hygiene
```

## Save Backup & Recovery
- Saves are stored automatically in browser **IndexedDB** (`parcel_planet_db`).
- Use **Business → Export Save** to download a JSON backup file at any time, and **Import Save** to restore.
- Corrupted or older save payloads are validated and migrated safely via `migrateSaveState()`.

## Documentation
- [Architecture](docs/ARCHITECTURE.md)
- [Development Roadmap](docs/DEVELOPMENT_ROADMAP.md)
- [Geography Sources](docs/GEOGRAPHY_SOURCES.md)
- [Licenses & Attributions](docs/LICENSES_AND_ATTRIBUTIONS.md)
- [Asset Manifest](assets/manifests/asset-manifest.json)
- [Audit Report](docs/QA_REPORTS/AUDIT_REPORT.md)
- [Release Report](docs/QA_REPORTS/RELEASE_REPORT.md)
