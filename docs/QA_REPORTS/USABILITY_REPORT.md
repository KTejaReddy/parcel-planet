# PARCEL PLANET — Phase 17 Real Player Experience & Usability Report

## 1. Usability Defects Identified & Fixed
During hands-on desktop (`1280x800`) and tablet (`820x720`) testing of the Phase 16 UX:
1. **Tablet Top-Bar Wrap Overlap (`820x720`)**:
   - *Defect*: When the Top Status Bar wrapped its Speed/Help/Settings cluster onto a second row at `820px` width, it overlapped the `Overview` button on `LeftNavDrawer` (`top-20`).
   - *Fix*: Tightened search bar width (`w-40 sm:w-52 lg:w-64`) and moved `LeftNavDrawer` and `ContextInspector` to `top-28 lg:top-20` on narrower viewports. Verified in `07_tablet_world.png` and `08_tablet_overview.png` with zero overlap.
2. **Premature "Network is Profitable" Advisor Message**:
   - *Defect*: Before the first parcel arrived (`totalDeliveries === 0`), the Overview Next-Action Advisor showed `"Your network is profitable!"` even while `Total Revenue` was `$0`.
   - *Fix*: Added an explicit state check (`totalDeliveries === 0` → `"Your vehicles are en route! Watch them complete your first delivery."` and negative net profit guidance).
3. **Tutorial Overlay / Search Dropdown Z-Order**:
   - *Defect*: Earlier positioning of `TutorialOverlay` at `top-18` intercepted clicks on the search dropdown.
   - *Fix*: Raised `TopStatusBar` to `z-40` and anchored `TutorialOverlay` at `bottom-20 left-1/2 -translate-x-1/2 z-30`, completely clear of the top bar, left rail, and right inspector.

## 2. Fresh-Player & Returning-Player Verification
- **Fresh Player (`ux_tutorial.spec.ts`)**: Completed all 10 interactive tutorial steps (Welcome → Explore UK → Inspect London → Build → Create Route → Assign Van → 4x First Delivery → Earn & Upgrade → Automation → Expand) without external instructions.
- **Returning Player (`game.spec.ts` + `ux_tutorial.spec.ts`)**: Verified tutorial stays dismissed across `page.reload()`, company routes/progress persist in IndexedDB, user settings persist in `localStorage`, and **Settings → Replay Beginner Tutorial** restarts cleanly at Step 1.
- **5-Section Navigation**: Verified `Overview`, `World`, `Build`, `Logistics` (Routes + Fleet), and `Progress` (Research + Contracts + Stages/Prestige) with zero dead buttons or duplicate controls.

## 3. Automated Test & Build Results
- **Vitest (`npm test`)**: **18 / 18 passed**
- **Production Build (`npm run build`)**: **Passed** (`tsc -b && vite build`)
- **Playwright E2E (`npm run test:e2e`)**: **6 / 6 passed** (`1.7m`, zero console/page errors; `PERF_PLANET: 60 FPS`, `PERF_CITY: 58 FPS` / `17.2 ms`).

## 4. Remaining Usability Notes
- At narrow tablet widths (`820px`) with both `Overview` drawer and `ContextInspector` open simultaneously, the center Earth viewport is narrower; players can collapse either panel with `←` or `×` or press `Escape` to view the full globe.
