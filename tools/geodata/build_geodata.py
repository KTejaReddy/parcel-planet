"""
Downloads and processes Natural Earth public-domain geospatial datasets
into compact runtime JSON files for PARCEL PLANET.

Data Source: Natural Earth (https://www.naturalearthdata.com/)
Mirror: https://github.com/nvkelso/natural-earth-vector
License: Public Domain (CC0 / Public Domain Dedication)
"""

import json
import math
import pathlib
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[2]
RAW_DIR = ROOT / "assets" / "geo" / "raw"
OUT_DIR = ROOT / "public" / "assets" / "geo"

URLS = {
    "countries_50m": "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson",
    "places_50m": "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_populated_places_simple.geojson",
    "elevation_110m": "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_geography_regions_elevation_points.geojson",
    "rivers_110m": "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_rivers_lake_centerlines.geojson",
}


def download_if_missing(name: str, url: str) -> pathlib.Path:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    target = RAW_DIR / f"{name}.geojson"
    if not target.exists():
        print(f"Downloading {name} from {url} ...")
        req = urllib.request.Request(url, headers={"User-Agent": "ParcelPlanet-GeoBuilder/1.0"})
        with urllib.request.urlopen(req, timeout=60) as resp:
            target.write_bytes(resp.read())
        print(f"  Saved {target} ({target.stat().st_size // 1024} KB)")
    else:
        print(f"Using cached {target}")
    return target


def rd_simplify(points: list[list[float]], eps: float) -> list[list[float]]:
    """Ramer-Douglas-Peucker simplification on [lon, lat] rings."""
    if len(points) <= 4:
        return points

    def perp_dist(pt, a, b):
        dx, dy = b[0] - a[0], b[1] - a[1]
        if dx == 0 and dy == 0:
            return math.hypot(pt[0] - a[0], pt[1] - a[1])
        t = ((pt[0] - a[0]) * dx + (pt[1] - a[1]) * dy) / (dx * dx + dy * dy)
        t = max(0.0, min(1.0, t))
        return math.hypot(pt[0] - (a[0] + t * dx), pt[1] - (a[1] + t * dy))

    dmax = 0.0
    idx = 0
    for i in range(1, len(points) - 1):
        d = perp_dist(points[i], points[0], points[-1])
        if d > dmax:
            dmax = d
            idx = i
    if dmax > eps:
        left = rd_simplify(points[: idx + 1], eps)
        right = rd_simplify(points[idx:], eps)
        return left[:-1] + right
    return [points[0], points[-1]]


def ring_area(ring: list[list[float]]) -> float:
    area = 0.0
    n = len(ring)
    for i in range(n - 1):
        area += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1]
    return abs(area) * 0.5


def round_ring(ring: list[list[float]], eps: float = 0.16) -> list[list[float]]:
    simplified = rd_simplify(ring, eps)
    if len(simplified) < 4:
        simplified = ring
    return [[round(p[0], 3), round(p[1], 3)] for p in simplified]


def process_countries(path: pathlib.Path):
    data = json.loads(path.read_text(encoding="utf-8"))
    countries = []
    for feat in data["features"]:
        props = feat["properties"]
        geom = feat["geometry"]
        if not geom:
            continue
        iso = props.get("ADM0_A3") or props.get("ISO_A3") or props.get("GU_A3") or props.get("NAME")
        name = props.get("NAME_LONG") or props.get("NAME") or iso
        short_name = props.get("NAME") or name
        continent = props.get("CONTINENT") or "Other"
        subregion = props.get("SUBREGION") or continent
        pop_est = int(props.get("POP_EST") or 0)
        gdp_md = float(props.get("GDP_MD") or 0)

        raw_polys = []
        if geom["type"] == "Polygon":
            raw_polys = [geom["coordinates"]]
        elif geom["type"] == "MultiPolygon":
            raw_polys = geom["coordinates"]

        processed_polys = []
        min_lon, min_lat, max_lon, max_lat = 180.0, 90.0, -180.0, -90.0
        best_area = -1.0
        centroid = [0.0, 0.0]

        for poly in raw_polys:
            outer = poly[0]
            area = ring_area(outer)
            # Keep main landmasses and meaningful islands; drop sub-0.008 deg^2 tiny specks
            if area < 0.008 and len(raw_polys) > 1:
                continue
            eps = 0.16 if iso == "ATA" else 0.09
            outer_r = round_ring(outer, eps)
            if len(outer_r) < 4:
                continue
            holes_r = []
            for h in poly[1:]:
                if ring_area(h) >= 0.02:
                    hr = round_ring(h, eps)
                    if len(hr) >= 4:
                        holes_r.append(hr)
            processed_polys.append([outer_r] + holes_r)

            for lon, lat in outer_r:
                min_lon = min(min_lon, lon)
                max_lon = max(max_lon, lon)
                min_lat = min(min_lat, lat)
                max_lat = max(max_lat, lat)

            if area > best_area:
                best_area = area
                cx = sum(p[0] for p in outer_r[:-1]) / max(1, len(outer_r) - 1)
                cy = sum(p[1] for p in outer_r[:-1]) / max(1, len(outer_r) - 1)
                centroid = [round(cx, 3), round(cy, 3)]

        if not processed_polys:
            # Fallback: keep largest polygon even if small (e.g. Singapore, Monaco, Malta)
            largest = max(raw_polys, key=lambda p: ring_area(p[0]))
            outer_r = round_ring(largest[0], 0.05)
            if len(outer_r) >= 4:
                processed_polys.append([outer_r])
                for lon, lat in outer_r:
                    min_lon = min(min_lon, lon)
                    max_lon = max(max_lon, lon)
                    min_lat = min(min_lat, lat)
                    max_lat = max(max_lat, lat)
                cx = sum(p[0] for p in outer_r[:-1]) / max(1, len(outer_r) - 1)
                cy = sum(p[1] for p in outer_r[:-1]) / max(1, len(outer_r) - 1)
                centroid = [round(cx, 3), round(cy, 3)]

        if not processed_polys:
            continue

        countries.append({
            "id": iso,
            "name": short_name,
            "fullName": name,
            "continent": continent,
            "subregion": subregion,
            "population": pop_est,
            "gdpMd": gdp_md,
            "bbox": [round(min_lon, 3), round(min_lat, 3), round(max_lon, 3), round(max_lat, 3)],
            "centroid": centroid,
            "polygons": processed_polys,
        })

    return countries


def process_cities(path: pathlib.Path, countries: list[dict]):
    data = json.loads(path.read_text(encoding="utf-8"))
    country_by_name = {c["name"].lower(): c for c in countries}
    country_by_iso = {c["id"]: c for c in countries}

    cities = []
    seen = set()
    # Sort by population descending so major cities come first
    feats = sorted(
        data["features"],
        key=lambda f: float(f["properties"].get("pop_max") or 0),
        reverse=True,
    )

    for feat in feats:
        props = feat["properties"]
        coords = feat["geometry"]["coordinates"]
        lon, lat = round(coords[0], 4), round(coords[1], 4)
        name = props.get("name") or props.get("nameascii")
        if not name:
            continue
        adm0_a3 = props.get("adm0_a3") or ""
        adm0name = (props.get("adm0name") or "").lower()
        c = country_by_iso.get(adm0_a3) or country_by_name.get(adm0name)
        if not c:
            continue
        pop = int(props.get("pop_max") or 50000)
        is_capital = int(props.get("adm0cap") or 0) == 1
        scalerank = int(props.get("scalerank") or 10)
        # Keep all capitals and significant cities (up to ~420 cities globally)
        if not is_capital and scalerank > 5 and pop < 450000:
            continue
        key = f"{c['id']}:{name.lower()}"
        if key in seen:
            continue
        seen.add(key)

        cities.append({
            "id": f"{c['id'].lower()}-{name.lower().replace(' ', '-').replace('.', '')}",
            "name": name,
            "countryId": c["id"],
            "countryName": c["name"],
            "continent": c["continent"],
            "lat": lat,
            "lon": lon,
            "population": pop,
            "isCapital": is_capital,
        })
        if len(cities) >= 450:
            break

    return cities


def process_mountains(path: pathlib.Path):
    data = json.loads(path.read_text(encoding="utf-8"))
    mountains = []
    for feat in data["features"]:
        props = feat["properties"]
        coords = feat["geometry"]["coordinates"]
        mountains.append({
            "name": props.get("name") or "Peak",
            "lon": round(coords[0], 3),
            "lat": round(coords[1], 3),
            "elevation": int(props.get("elevation") or 3000),
        })
    return mountains


def process_rivers(path: pathlib.Path):
    data = json.loads(path.read_text(encoding="utf-8"))
    rivers = []
    for feat in data["features"]:
        geom = feat.get("geometry")
        if not geom:
            continue
        props = feat.get("properties", {})
        name = props.get("name") or "River"
        lines = []
        if geom["type"] == "LineString":
            lines = [geom["coordinates"]]
        elif geom["type"] == "MultiLineString":
            lines = geom["coordinates"]
        for line in lines:
            if len(line) >= 2:
                rivers.append({
                    "name": name,
                    "coords": [[round(p[0], 3), round(p[1], 3)] for p in line],
                })
    return rivers


def main():
    c_path = download_if_missing("countries_50m", URLS["countries_50m"])
    p_path = download_if_missing("places_50m", URLS["places_50m"])
    e_path = download_if_missing("elevation_110m", URLS["elevation_110m"])
    r_path = download_if_missing("rivers_110m", URLS["rivers_110m"])

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    countries = process_countries(c_path)
    cities = process_cities(p_path, countries)
    mountains = process_mountains(e_path)
    rivers = process_rivers(r_path)

    (OUT_DIR / "countries.json").write_text(json.dumps(countries, separators=(",", ":")), encoding="utf-8")
    (OUT_DIR / "cities.json").write_text(json.dumps(cities, separators=(",", ":")), encoding="utf-8")
    (OUT_DIR / "mountains.json").write_text(json.dumps(mountains, separators=(",", ":")), encoding="utf-8")
    (OUT_DIR / "rivers.json").write_text(json.dumps(rivers, separators=(",", ":")), encoding="utf-8")

    print(f"Exported {len(countries)} countries, {len(cities)} cities, {len(mountains)} peaks, {len(rivers)} river segments to {OUT_DIR}")


if __name__ == "__main__":
    main()
