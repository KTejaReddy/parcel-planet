# PARCEL PLANET — Development Roadmap & Checklist

- [x] Phase 0: Project foundation (Vite + React + TS + Three.js + Zustand + Vitest + Playwright + Docs)
- [x] Phase 1: Geographic Earth (Natural Earth 1:50m countries, populated places, elevation points; spherical triangulation, extruded continents, curved borders, raycast country selection)
- [x] Phase 2: Diorama art pass (Blender 5.1 procedural `.blend` + `.glb` assets: buildings, vehicles, infrastructure, nature, packages; instanced forests, mountains, city clusters, lighting & atmosphere)
- [x] Phase 3: Camera & interaction (Globe/Country/City zoom levels, smooth fly-to, search for countries & cities, country/city context panels)
- [x] Phase 4: Starter city & infrastructure (8 facility types, coastal/land placement validation, upgrade & demolish)
- [x] Phase 5: Package economy (7 package types, bounded city demand, delivery revenue, operating costs, financial ledger)
- [x] Phase 6: Fleet & routes (8 vehicle types, mode-constrained routes, great-circle arcs, animated Blender vehicles)
- [x] Phase 7: Automation (Automatic sorting, dispatch, BFS multi-hop hub transfers, bottleneck alerts)
- [x] Phase 8: Expansion & progression (6 progression stages, 7 research trees, contracts, dynamic events/weather, international logistics)
- [x] Phase 9: Idle/offline simulation (IndexedDB persistence, schema migration, export/import, bounded aggregate offline report)
- [x] Phase 10: Polish, audio, onboarding tutorial, QA & production build
- [x] Phase 11: Visual refinement, procedural 3D cities & road networks, construction sync
- [x] Phase 12: Living world, parcel lifecycle, customs, reputation, prestige & auto-fleet
- [x] Phase 13: Economy balancing, typed contracts, financial history, advisor & hardware GPU validation
- [x] Phase 14: True 3-Mode Planet, Country & 3–5 km ENU Miniature City View transformation
- [x] Phase 15: City View performance optimization (60 FPS across Mumbai, London, Delhi, Hyderabad)
- [x] Phase 16: UX simplification (5-section nav, breadcrumbs, Help/Settings, keyboard/double-click camera, 10-step guided tutorial)
- [x] Phase 17: Real player experience, desktop/tablet responsive fixes & usability validation


## Phase 18: Open-Source 3D Asset Integration & Realistic World Environment Overhaul (Complete)
- Integrated 8 CC0 1.0 open-source 3D asset packs from Kenney (`city-kit-roads`, `city-kit-commercial`, `city-kit-suburban`, `city-kit-industrial`, `car-kit`, `train-kit`, `nature-kit`, `watercraft-kit`) stored in `assets/external/raw/kenney/`.
- Built `tools/blender/integrate_external_assets.py` (Blender 5.1.2) to normalize scale, origin pivots, and orientation across 4 new `.blend` source files (`kenney_nature.blend`, `kenney_buildings.blend`, `kenney_roads.blend`, `kenney_vehicles.blend`) and 46 runtime `.glb` models in `public/assets/models/`.
- Upgraded `CountryDetailLayer.ts` with physical terrain-hugging 3D highway & railway corridor ribbons, biome-matched forest groves (`tree_round`, `tree_pine`, `tree_palm`), and anchored regional mini-settlements.
- Overhauled `CityGenerator.ts` with modular 3D roads (`road_straight`, `road_crossroad`, `road_roundabout`, `city_bridge`), 14 architectural building styles, organic city silhouettes, and multi-part instanced delivery vans.
- Upgraded `NetworkRenderer.ts` with real-time wheel rotation on moving fleet vehicles.


## Phase 19: Natural World Design & Visual Polish (Complete)
- **Visual Problems Identified & Solved**:
  - Cities previously used uniform 5×5 / 7×7 rectangular grids, identical green-roofed suburban houses, and 4-way crossroads everywhere.
  - Country View 3D highway/railway ribbons had inverted triangle winding (backface-culled) and dark foliage materials on Kenney trees.
  - Country View facility markers (`0.22` scale) oversized regional geography.
- **Changes Implemented**:
  - **Blender Pipeline (`tools/blender/integrate_external_assets.py`)**: Styled suburban roofs across 4 distinct palettes (terracotta, cream sandstone, slate blue-grey, warm amber-brick), brightened `tree_round`, `tree_pine`, and `tree_palm` foliage materials, and assembled a 3-car freight train consist (`vehicle_train.glb`: diesel locomotive + blue & red container wagons).
  - **Organic City Generation (`src/game/world/CityGenerator.ts`)**: Replaced uniform grids with elliptical/coastal silhouettes, merged superblocks (parks, lakes, industrial yards), 3-tier road hierarchy, degree-aware junctions (`road_roundabout`, `road_crossroad`, T-junction `road_intersection`, curved `road_bend`), height-varied districts, and `matrixAutoUpdate = false` + selective shadow casting.
  - **Country Landscapes (`src/game/world/CountryDetailLayer.ts`)**: Fixed outward CCW ribbon winding for physical 3D asphalt highways & centerlines, added parallel railway ballast + steel rail + instanced wooden sleepers, added highway-aligned roadside settlements, and country-specific terrain features (India Thar Desert / Western Ghats, UK Scottish Highlands, US Rockies).
  - **Fleet & Scale Polish (`src/game/world/NetworkRenderer.ts`)**: Refined facility scale (`0.13` Country / `0.032` City) and vehicle visibility (`0.20` Country / `0.035` City) with real-time wheel rotation.


## Phase 20: Geographic Realism & Natural Environment Integration (Complete)
- **Eliminated City Board Appearance (`src/game/world/CityGenerator.ts`)**: Replaced rectilinear grid boards with a continuous radial countryside terrain skirt (rolling outer hills feathered seamlessly into Earth's curvature), curved & diagonal 3D asphalt/sidewalk/centerline road ribbons, and city-specific layouts (Bengaluru ring + radial tech corridors, Mumbai Marine Drive coastal peninsula, London winding S-curved Thames + 3 bridges, Delhi Lutyens concentric rings + diagonals, Hyderabad Hussain Sagar Lake + Necklace Road).
- **Natural Earth & Country Palette (`src/game/world/EarthBuilder.ts`)**: Softened neon-green biomes into natural forest sage (`#3f6d3a`) and meadow olive (`#5d8444`), added Western Ghats, Deccan Plateau, Scottish Highlands, and Appalachian belts, and blended Thar Desert ochre & Himalayan snow/granite.
- **Outward 3D Highways & 3-Tier Facility LOD (`CountryDetailLayer.ts`, `NetworkRenderer.ts`, `EarthViewport.tsx`)**: Fixed outward CCW triangle winding on country 3D highways/railways so physical asphalt corridors + wooden-sleeper railways render crisply, and implemented 3-tier facility scaling (`0.088` Planet / `0.068` Country / `0.026` City).


## Phase 21: Professional Environmental Art Direction & World Composition (Complete)
- **Warm Longitudinal Lighting (`src/components/EarthViewport.tsx`)**: Added camera-side studio fill light (`camFill`, intensity `1.15` City / `0.72` Country / `0.25` Planet) and lifted hemisphere ambient lighting (`1.05`, `#e6f6ff` / `#4a5d48`), eliminating dark shadow-side cities in India and Asia while preserving globe depth.
- **Asymmetric City Identities & Countryside Integration (`src/game/world/CityGenerator.ts`)**:
  - Replaced symmetrical radial rings in Bengaluru and Hyderabad with perturbed kidney-shaped Outer Ring Road, Ulsoor Lake, winding MG Road, 3-lobed Hussain Sagar Lake, Yamuna riverfront in Delhi, and outbound rural highways extending to `r = 0.34`.
  - Brightened terrain skirt meadow/forest tones (`#6b9252` / `#517843`), increased countryside grove density (`310` infill attempts), and dropped ocean skirt vertices (`-0.30`) so coastal shorelines (Mumbai, Tokyo) meet the deep blue ocean cleanly.
- **Proportional Facility & Town Scale (`NetworkRenderer.ts`, `CountryDetailLayer.ts`)**: Tuned 3-tier facility LOD (`0.075` Planet / `0.044` Country / `0.025` City) and regional town scale (`0.026`–`0.028`) so UK and India Country Views preserve crisp geographical context.
