# Geography Data Sources

PARCEL PLANET uses real-world geographical vector data for all continents, country boundaries, coastlines, populated places, and major elevation peaks.

## Primary Datasets

### 1. Natural Earth — Admin 0 Countries (1:50m)
- **File**: `ne_50m_admin_0_countries.geojson`
- **Source**: [Natural Earth](https://www.naturalearthdata.com/) via [nvkelso/natural-earth-vector](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_50m_admin_0_countries.geojson)
- **License**: Public Domain
- **Coverage**: All 7 continents, 240+ countries and territories, including island nations and coastlines.
- **Processing**: Processed by `tools/geodata/build_geodata.py` with Ramer-Douglas-Peucker ring simplification (`0.14°` / `0.22°` for Antarctica) while preserving island polygons and fallback support for microstates (Singapore, Malta, Monaco, etc.).
- **Runtime output**: `public/assets/geo/countries.json`

### 2. Natural Earth — Populated Places Simple (1:50m)
- **File**: `ne_50m_populated_places_simple.geojson`
- **Source**: [Natural Earth](https://www.naturalearthdata.com/) via [nvkelso/natural-earth-vector](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_50m_populated_places_simple.geojson)
- **License**: Public Domain
- **Coverage**: National capitals and major global cities with verified latitude/longitude coordinates and population estimates.
- **Runtime output**: `public/assets/geo/cities.json`

### 3. Natural Earth — Geography Regions Elevation Points (1:110m)
- **File**: `ne_110m_geography_regions_elevation_points.geojson`
- **Source**: [Natural Earth](https://www.naturalearthdata.com/) via [nvkelso/natural-earth-vector](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_geography_regions_elevation_points.geojson)
- **License**: Public Domain
- **Coverage**: Major mountain peaks and highland elevation reference points used to anchor low-poly mountain ridges on the diorama Earth.
- **Runtime output**: `public/assets/geo/mountains.json`

## Coordinate Convention
- Spherical projection: `lat` in `[-90, 90]`, `lon` in `[-180, 180]`.
- Earth radius `R = 10` Three.js units.
- Mapping in `src/game/geography/projection.ts`:
  - `phi = (90 - lat) * PI / 180`
  - `theta = (lon + 180) * PI / 180`
  - `x = -R * sin(phi) * cos(theta)`
  - `y = R * cos(phi)`
  - `z = R * sin(phi) * sin(theta)`
- Validated against known landmarks (India, Japan, UK, Brazil, New Zealand, Antarctica).
