# PARCEL PLANET — Final Audit Report

## 1. Optimization, Balancing & Polish Applied
- **Draw-Call Batching & Instancing**:
  - Merged all `242` country border `LineSegments` into **1 batched `THREE.LineSegments`** plus **1 dynamic highlight `LineSegments`** (`EarthBuilder.ts`).
  - Replaced `200` individual city marker `Mesh` objects with **1 `THREE.InstancedMesh`** (`NetworkRenderer.ts`).
  - Planet View draw calls reduced from `705` → **`269`** (**-61.8%**); City View (with full procedural city diorama) **`153` draw calls**.
- **Phase 13 Economy Balancing & Management**:
  - Tuned starter facility/vehicle operating costs (`local_depot`: `$9/min`, `delivery_van`: `$4/min`) and parcel rewards so new players have >95 minutes of starter runway (`$2,500`) and smooth, non-runaway income growth.
  - Added diminishing-returns Prestige multiplier (`1 + 0.25 * sqrt(level)`), typed contracts (`deliveries`, `express_deliveries`, `facilities`, `countries`), 30-second rolling `financialHistory`, route profitability & utilization, delivery success rate, and an Overview Next-Action Advisor.

## 2. Measured Hardware GPU WebGL Performance (Chromium ANGLE D3D11)
| View / Quality | FPS | Frame Time | Draw Calls | Triangles | Geometries | JS Heap |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Planet View (`Balanced`, dist `25.5`)** | `60` | `16.7 ms` | `268` | `163,429` | `267` | `33 MB` |
| **City View (`Balanced`, dist `10.62`, 215 bldgs, 112 roads)** | `60` | `16.7 ms` | `110` | `78,702` | `379` | `33 MB` |
| **Country View (`Low`, dist `18.5`)** | `58` | `17.2 ms` | `219` | `165,904` | `273` | `36 MB` |
| **Country View (`High`, dist `18.5`)** | `60` | `16.7 ms` | `219` | `165,904` | `273` | `36 MB` |

### Phase 15 City View Optimization (Before vs After — Chromium ANGLE D3D11, `Balanced` Quality)
- **Optimizations Applied**: Switched `Balanced` shadow map from `2048x2048 PCFSoftShadowMap` to `1024x1024 PCFShadowMap`, disabled continent shadow casting when in `city` LOD, skipped shadow casting on small street props (`city_streetlight`, `infra_parcel_locker`, `city_park`), and eliminated per-frame `Vector3`/`Matrix4`/`Quaternion` allocations in `CityGenerator.update()`.
- **Before (E2E transition)**: `33 FPS`, `30.4 ms` frame time; warmed-up `renMs`: `3.80 ms` (London), `5.11 ms` (Delhi), `4.05 ms` (Hyderabad), `1% low`: `56–60 FPS`.
- **After**:
  - **Mumbai**: `60.0 avg FPS` (`1% low: 60`), `16.7 ms` frame, `0.07 ms` CPU, `2.79 ms` render, `114` draw calls, `30 MB` heap.
  - **London**: `60.0 avg FPS` (`1% low: 60`), `16.7 ms` frame, `0.09 ms` CPU, `2.80 ms` render, `102` draw calls, `30 MB` heap.
  - **Delhi**: `60.0 avg FPS` (`1% low: 60`), `16.7 ms` frame, `0.04 ms` CPU, `2.36 ms` render (`1.2 ms` in E2E), `110` draw calls, `30 MB` heap.
  - **Hyderabad**: `60.0 avg FPS` (`1% low: 60`), `16.7 ms` frame, `0.03 ms` CPU, `1.65 ms` render, `122` draw calls, `30 MB` heap.

## 3. Automated Test & Build Results
- **Unit & Integration Tests (`npm test`)**: **18 / 18 passed** (`tests/unit/geography.test.ts`: 7 passed; `tests/unit/simulation.test.ts`: 11 passed).
- **Production Build (`npm run build`)**: **Passed** (`tsc -b && vite build`, `dist/assets/index-CO3M3D5r.js` `872.62 kB` / `238.93 kB` gzip).
- **Playwright E2E Suite (`npm run test:e2e`)**: **6 / 6 passed** (`2.0m` on hardware ANGLE D3D11, including Phase 16 10-step guided tutorial walkthrough) with zero console or page errors.

## 4. Remaining Limitations
- Road and rail routes use great-circle surface arcs with distance limits rather than turn-by-turn OSM road/rail graphs.
- Offline progression uses an aggregate deterministic throughput model capped at 8 hours.


## Phase 18 Verification Addendum
- **Asset Audit (`python tools/qa/audit_assets.py`)**: 46 GLB files, 9 `.blend` source files, 0 missing GLBs, 0 unreferenced GLBs, 0 missing manifest entries.
- **Unit Tests (`npm test`)**: 18/18 Vitest tests passed.
- **Production Build (`npm run build`)**: Passed (`tsc -b && vite build`).
- **E2E & Hardware WebGL (`npm run test:e2e`)**: 6/6 Playwright scenarios passed (Planet 60 FPS, Country Low 60 FPS, Country High 58 FPS, City Balanced 50 FPS, `cityGenMs: 32.1`, `INITIAL_LOAD_MS: 1823`).


## Phase 19 Verification & Performance Comparison
- **Visual Comparison**: Captured 18 before (`PARCEL_PLANET_Visual_Overhaul_Screenshots/`) and 18 after (`PARCEL_PLANET_Phase19_Screenshots/`) 1920×1080 screenshots across Mumbai, London, Delhi, Hyderabad, Tokyo, India, UK, USA, and all 8 active vehicle types.
- **Performance Before (Phase 18) vs After (Phase 19) — Hardware ANGLE D3D11**:
  - **City View (`Balanced`)**: `52 FPS` (`19.2 ms`, `28.6 ms` gen, `320,852` tris) → **`58 FPS`** (`17.2 ms`, **`8.5 ms`** gen, `268,839` tris, `108` draw calls, `1.6 ms` render).
  - **Planet View (`Balanced`)**: **`60 FPS`** (`16.7 ms`, `263` draw calls, `2.1 ms` render, `36 MB` heap).
  - **Country View (`Low` / `High`)**: `60 FPS` / `56 FPS` → **`60 FPS` / `58 FPS`** (`16.7–17.2 ms`, `223` draw calls, `40 MB` heap).
  - **Initial Load**: `2,379 ms` → **`1,164 ms`**.
- **Automated Tests**: `audit_assets.py` passed (`46` GLBs, `9` `.blend`s, `0` gaps); `npm test` **18/18 passed**; `npm run build` **passed**; `npm run test:e2e` **6/6 passed**.
- **Known Limitations**: Road and rail inter-city routes still use great-circle corridors rather than turn-by-turn OSM vector graphs.


## Phase 20 Verification & Performance Summary
- **Hardware WebGL Benchmarks (Chromium ANGLE D3D11, `npm run test:e2e`)**:
  - **Planet View (`Balanced`)**: **60 FPS** (`16.7 ms`, `263` draw calls, `2.4 ms` render, `43 MB` heap).
  - **City View (`Balanced`)**: **60 FPS** (`16.7 ms`, `103` draw calls, `184,739` tris, `1.6 ms` render, `34.1 ms` city gen, `45 MB` heap).
  - **Country View (`Low` / `High`)**: **60 FPS / 60 FPS** (`16.7 ms`, `223` draw calls, `43 MB` heap).
  - **Initial Load**: `1,108 ms`.
- **Automated Checks**: `audit_assets.py` passed (`46` GLBs, `9` `.blend`s); `npm test` **18/18 passed**; `npm run build` **passed**; `npm run test:e2e` **6/6 passed**.
- **Phase 20 Screenshots**: 18 1920×1080 captures saved in `PARCEL_PLANET_Phase20_Screenshots/`.


## Phase 21 Verification & Performance Summary
- **Hardware WebGL Benchmarks (Chromium ANGLE D3D11, `npm run test:e2e`)**:
  - **Planet View (`Balanced`)**: **60 FPS** (`16.7 ms`, `263` draw calls, `3.2 ms` render, `38 MB` heap).
  - **City View (`Balanced`)**: **60 FPS** (`16.7 ms`, `104` draw calls, `102` buildings, `113` roads, `247,894` tris, `1.8 ms` render, `31.4 ms` city gen).
  - **Country View (`Low` / `High`)**: **60 FPS / 60 FPS** (`16.7 ms`, `223` draw calls, `43 MB` heap).
  - **Initial Load**: `1,129 ms`.
- **Automated Checks**: `audit_assets.py` passed (`46` GLBs, `9` `.blend`s); `npm test` **18/18 passed**; `npm run build` **passed**; `npm run test:e2e` **6/6 passed**.
- **Phase 21 Screenshots**: 18 1920×1080 captures saved in `PARCEL_PLANET_Phase21_Screenshots/`.
