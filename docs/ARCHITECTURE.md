# PARCEL PLANET — Architecture

## Overview
PARCEL PLANET is a browser-based 3D idle logistics tycoon game built with **React**, **TypeScript**, **Three.js**, **Zustand**, **earcut**, and **IndexedDB**. All 3D miniature diorama assets are procedurally generated in **Blender 5.1** via Python scripts and exported as optimized `.glb` models, while the Earth itself is built from real **Natural Earth** vector GeoJSON datasets projected onto a 3D sphere.

## Module Separation
1. **Geospatial (`src/game/geography/`)**:
   - Equirectangular/spherical projection (`latLonToVector3`, `vector3ToLatLon`), Haversine great-circle distance, point-in-polygon country lookup, land/coastline validation, and terrain biome classification.
2. **World & 3D Rendering (`src/game/world/`, `src/game/rendering/`)**:
   - `EarthBuilder.ts`: Triangulates real Natural Earth country polygons on a sphere with raised continent extrusion, coastal cliff walls, subtle biome coloring, curved border lines on the sphere surface, faceted low-poly ocean, and subtle atmospheric rim.
   - `DioramaScenery.ts`: Instanced low-poly mountain ridges, forest clusters, and miniature city building clusters placed accurately at real-world coordinates and biomes.
   - `AssetLoader.ts`: Loads Blender-generated `.glb` models with caching, LOD support, and clean disposal.
   - `GlobeCamera.ts`: Smooth spherical orbit/zoom/pan camera with 3 LOD tiers (Planet, Country, City/Facility) and smooth fly-to transitions.
   - `NetworkRenderer.ts`: Mode-styled route arcs/paths on the globe and instanced animated vehicles following valid land/sea/air/rail paths.
3. **Simulation (`src/game/simulation/`, `src/game/packages/`, `src/game/facilities/`, `src/game/vehicles/`, `src/game/routes/`, `src/game/economy/`, `src/game/progression/`)**:
   - Pure, deterministic TypeScript simulation decoupled from Three.js so it can run in fixed ticks, offline aggregate calculations, and Vitest unit tests.
4. **Persistence (`src/game/persistence/`)**:
   - IndexedDB save/load with versioned schema, migrations, JSON export/import, and bounded aggregate offline progression.
5. **Audio (`src/game/audio/`)**:
   - Web Audio API procedural soundscape + subtle UI/delivery/sorting effects with independent music/SFX volume controls.
6. **UI (`src/components/`)**:
   - Compact HUD over the full-screen 3D Earth: Top status bar, Left build panel, Context inspector (country/city/facility/route/vehicle), Bottom navigation tabs (Overview, World, Infrastructure, Fleet, Network, Research, Contracts, Business), Search bar, Alerts, Tutorial overlay, and Offline Report modal.
