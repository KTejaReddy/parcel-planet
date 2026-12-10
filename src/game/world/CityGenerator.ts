import * as THREE from 'three';
import {
  classifyBiome,
  findCountryAtLatLon,
  LAND_RADIUS,
  latLonToVector3,
  vector3ToLatLon,
} from '../geography/projection';
import type { CityData, CountryData } from '../geography/types';
import { getModelParts, type ModelKey } from '../rendering/AssetLoader';
import { sampleLandSurfaceRadius } from './EarthBuilder';

const UP = new THREE.Vector3(0, 1, 0);

function seeded(seedStr: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    return ((h >>> 0) % 100000) / 100000;
  };
}

interface LocalFrame {
  origin: THREE.Vector3;
  east: THREE.Vector3;
  north: THREE.Vector3;
  up: THREE.Vector3;
}

function makeLocalFrame(lat: number, lon: number, baseR: number): LocalFrame {
  const origin = latLonToVector3(lat, lon, baseR);
  const up = origin.clone().normalize();
  const east = new THREE.Vector3().crossVectors(UP, up);
  if (east.lengthSq() < 1e-6) east.set(1, 0, 0);
  east.normalize();
  const north = new THREE.Vector3().crossVectors(up, east).normalize();
  return { origin, east, north, up };
}

function frameToLatLon(frame: LocalFrame, x: number, z: number): { lat: number; lon: number } {
  const world = frame.origin
    .clone()
    .addScaledVector(frame.east, x)
    .addScaledVector(frame.north, z)
    .normalize()
    .multiplyScalar(LAND_RADIUS);
  return vector3ToLatLon(world);
}

function frameToWorld(frame: LocalFrame, x: number, z: number, radius: number): THREE.Vector3 {
  return frame.origin
    .clone()
    .addScaledVector(frame.east, x)
    .addScaledVector(frame.north, z)
    .normalize()
    .multiplyScalar(radius);
}

function frameToMatrix(
  frame: LocalFrame,
  x: number,
  z: number,
  yaw: number,
  scaleXZ: number,
  scaleY: number,
  yOffset: number,
  baseRadius: number
): THREE.Matrix4 {
  const pos = frameToWorld(frame, x, z, baseRadius + yOffset);
  const normal = pos.clone().normalize();
  const align = new THREE.Quaternion().setFromUnitVectors(UP, normal);
  const rot = new THREE.Quaternion().setFromAxisAngle(normal, yaw);
  return new THREE.Matrix4().compose(
    pos,
    rot.multiply(align),
    new THREE.Vector3(scaleXZ, scaleY, scaleXZ)
  );
}

interface TrafficAgent {
  p0: THREE.Vector3;
  p1: THREE.Vector3;
  t: number;
  speed: number;
  dir: 1 | -1;
}

export interface CityDioramaStats {
  roadCount: number;
  buildingCount: number;
  vehicleCount: number;
}

export interface CityDiorama {
  cityId: string;
  group: THREE.Group;
  stats: CityDioramaStats;
  update: (dt: number) => void;
  dispose: () => void;
}

function mergeGeoms(geoms: THREE.BufferGeometry[]): THREE.BufferGeometry | null {
  if (geoms.length === 0) return null;
  let totalVerts = 0;
  for (const g of geoms) totalVerts += g.attributes.position.count;
  const posArr = new Float32Array(totalVerts * 3);
  const normArr = new Float32Array(totalVerts * 3);
  const idxArr: number[] = [];
  let vOff = 0;
  for (const g of geoms) {
    const p = g.attributes.position.array as Float32Array;
    const n = g.attributes.normal.array as Float32Array;
    posArr.set(p, vOff * 3);
    normArr.set(n, vOff * 3);
    if (g.index) {
      for (let k = 0; k < g.index.count; k++) {
        idxArr.push(g.index.getX(k) + vOff);
      }
    }
    vOff += g.attributes.position.count;
    g.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
  if (idxArr.length > 0) merged.setIndex(idxArr);
  return merged;
}

interface RoadSpec {
  pts: Array<[number, number]>;
  halfWidth: number;
  kind: 'arterial' | 'secondary' | 'residential' | 'industrial';
}

function buildCurvedRibbon(
  frame: LocalFrame,
  baseR: number,
  pts2D: Array<[number, number]>,
  halfWidth: number,
  yOffset: number
): THREE.BufferGeometry | null {
  if (pts2D.length < 2) return null;
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  const worldPts = pts2D.map(([x, z]) => frameToWorld(frame, x, z, baseR + yOffset));
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const nrm = new THREE.Vector3();
  const left = new THREE.Vector3();
  const right = new THREE.Vector3();

  for (let i = 0; i < worldPts.length; i++) {
    const p = worldPts[i];
    nrm.copy(p).normalize();
    if (i === 0) tangent.subVectors(worldPts[1], worldPts[0]);
    else if (i === worldPts.length - 1) tangent.subVectors(worldPts[i], worldPts[i - 1]);
    else tangent.subVectors(worldPts[i + 1], worldPts[i - 1]);
    tangent.normalize();
    side.crossVectors(nrm, tangent).normalize();

    left.copy(p).addScaledVector(side, -halfWidth);
    right.copy(p).addScaledVector(side, halfWidth);
    positions.push(left.x, left.y, left.z, right.x, right.y, right.z);
    normals.push(nrm.x, nrm.y, nrm.z, nrm.x, nrm.y, nrm.z);

    if (i < worldPts.length - 1) {
      const idx = i * 2;
      indices.push(idx, idx + 2, idx + 1, idx + 1, idx + 2, idx + 3);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(normals), 3));
  geom.setIndex(indices);
  return geom;
}

/**
 * Builds a continuous radial countryside terrain skirt around the city so there is
 * never a visible rectangular board or sharp neon-green cutoff against the Earth.
 */
function buildContinuousCountrysideTerrain(
  frame: LocalFrame,
  baseR: number,
  countries: CountryData[],
  biome: string,
  rand: () => number
): THREE.Mesh {
  const rings = 16;
  const sectors = 36;
  const maxR = 0.36;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const cUrban = new THREE.Color('#7b8278');
  const cMeadow = new THREE.Color(biome === 'desert' ? '#cbb682' : '#6b9252');
  const cForest = new THREE.Color(biome === 'desert' ? '#ad9866' : '#517843');
  const cEdge = new THREE.Color(biome === 'desert' ? '#cbb378' : '#5d8444');
  const tmpC = new THREE.Color();

  // Center vertex
  const cPos = frameToWorld(frame, 0, 0, baseR + 0.0012);
  positions.push(cPos.x, cPos.y, cPos.z);
  colors.push(cUrban.r, cUrban.g, cUrban.b);

  for (let ri = 1; ri <= rings; ri++) {
    const t = ri / rings;
    const rad = t * maxR;
    for (let si = 0; si < sectors; si++) {
      const ang = (si / sectors) * Math.PI * 2;
      const x = Math.cos(ang) * rad;
      const z = Math.sin(ang) * rad;
      const ll = frameToLatLon(frame, x, z);
      const onLand = !!findCountryAtLatLon(ll.lat, ll.lon, countries);

      // Rolling natural hills outside urban core, feathering smoothly into Earth at maxR
      const hill =
        t > 0.35 && t < 0.88
          ? (Math.sin(x * 26 + z * 19) * 0.5 + 0.5) * 0.0055 * Math.sin(((t - 0.35) / 0.53) * Math.PI)
          : 0;
      const feather = t > 0.78 ? -0.004 * ((t - 0.78) / 0.22) : 0.0011;
      const yOff = onLand ? feather + hill : -0.30;

      const wp = frameToWorld(frame, x, z, baseR + yOff);
      positions.push(wp.x, wp.y, wp.z);

      if (t < 0.28) {
        tmpC.copy(cUrban).lerp(cMeadow, t / 0.28);
      } else if (t < 0.65) {
        tmpC.copy(cMeadow).lerp(cForest, ((t - 0.28) / 0.37) * (0.4 + rand() * 0.25));
      } else {
        tmpC.copy(cForest).lerp(cEdge, (t - 0.65) / 0.35);
      }
      colors.push(tmpC.r, tmpC.g, tmpC.b);
    }
  }

  // Center fan (CCW outward)
  for (let si = 0; si < sectors; si++) {
    const next = (si + 1) % sectors;
    indices.push(0, 1 + si, 1 + next);
  }
  // Annular rings (CCW outward)
  for (let ri = 1; ri < rings; ri++) {
    const rowA = 1 + (ri - 1) * sectors;
    const rowB = 1 + ri * sectors;
    for (let si = 0; si < sectors; si++) {
      const next = (si + 1) % sectors;
      indices.push(rowA + si, rowB + si, rowA + next);
      indices.push(rowA + next, rowB + si, rowB + next);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();

  const mesh = new THREE.Mesh(
    geom,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.02,
      flatShading: true,
    })
  );
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  mesh.raycast = () => {};
  return mesh;
}

export async function generateCityDiorama(
  city: CityData,
  countries: CountryData[],
  growthTier = 1
): Promise<CityDiorama> {
  const group = new THREE.Group();
  group.name = `CityDiorama_${city.id}`;
  const rand = seeded(city.id);
  const cityBaseR = sampleLandSurfaceRadius(city.lat, city.lon);
  const frame = makeLocalFrame(city.lat, city.lon, cityBaseR);

  const isLondon = city.id === 'gbr-london';
  const isMumbai = city.id === 'ind-mumbai';
  const isDelhi = city.id === 'ind-delhi';
  const isHyderabad = city.id === 'ind-hyderabad';
  const isBengaluru = city.id === 'ind-bengaluru';
  const isTokyo = city.id === 'jpn-tokyo';

  const biome = classifyBiome(city.lat, city.lon, city.countryId);
  const localTreeKey: ModelKey =
    Math.abs(city.lat) < 22 && biome !== 'highland'
      ? 'tree_palm'
      : Math.abs(city.lat) > 48 || biome === 'highland'
      ? 'tree_pine'
      : 'tree_round';

  const isLand = (x: number, z: number): boolean => {
    const ll = frameToLatLon(frame, x, z);
    return !!findCountryAtLatLon(ll.lat, ll.lon, countries);
  };

  // 1. Continuous Natural Terrain Skirt (no floating board!)
  group.add(buildContinuousCountrysideTerrain(frame, cityBaseR, countries, biome, rand));

  // 2. City-Specific Organic Road Networks (curved ring roads, diagonals, waterfront avenues)
  const roads: RoadSpec[] = [];
  const waterGeoms: THREE.BufferGeometry[] = [];
  const bridgePlacements: Array<[number, number, number]> = [];
  const roundaboutPlacements: Array<[number, number, number]> = [];

  const sampleArc = (
    rx: number,
    rz: number,
    cx: number,
    cz: number,
    a0: number,
    a1: number,
    segs: number
  ): Array<[number, number]> => {
    const out: Array<[number, number]> = [];
    for (let i = 0; i <= segs; i++) {
      const a = THREE.MathUtils.lerp(a0, a1, i / segs);
      const x = cx + Math.cos(a) * rx;
      const z = cz + Math.sin(a) * rz;
      if (isLand(x, z)) out.push([x, z]);
    }
    return out;
  };

  const sampleLine = (x0: number, z0: number, x1: number, z1: number, segs = 6): Array<[number, number]> => {
    const out: Array<[number, number]> = [];
    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const x = THREE.MathUtils.lerp(x0, x1, f);
      const z = THREE.MathUtils.lerp(z0, z1, f);
      if (isLand(x, z)) out.push([x, z]);
    }
    return out;
  };

  if (isDelhi) {
    // Lutyens Connaught Circus + Yamuna river channel on east + asymmetric radial highways out to r=0.33
    const yamunaPts: Array<[number, number]> = [];
    for (let i = -8; i <= 8; i++) {
      yamunaPts.push([0.135 + Math.sin(i * 0.4) * 0.018, (i / 8) * 0.30]);
    }
    const yamunaRibbon = buildCurvedRibbon(frame, cityBaseR, yamunaPts, 0.012, 0.0018);
    if (yamunaRibbon) waterGeoms.push(yamunaRibbon);

    roundaboutPlacements.push([0, 0, 0.014]);
    roads.push({ pts: sampleArc(0.056, 0.052, 0, 0, 0, Math.PI * 2, 24), halfWidth: 0.0055, kind: 'arterial' });
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.18 + (k % 2) * 0.12;
      const reach = k % 2 === 0 ? 0.33 : 0.17;
      roads.push({
        pts: sampleLine(Math.cos(a) * 0.012, Math.sin(a) * 0.012, Math.cos(a) * reach, Math.sin(a) * reach, reach > 0.2 ? 12 : 7),
        halfWidth: 0.0054,
        kind: 'arterial',
      });
    }
    roads.push({ pts: sampleArc(0.118, 0.104, -0.01, 0.008, 0.4, Math.PI * 1.65, 18), halfWidth: 0.0044, kind: 'secondary' });
    roads.push({ pts: sampleLine(-0.14, -0.07, 0.09, -0.095, 7), halfWidth: 0.0038, kind: 'residential' });
    roads.push({ pts: sampleLine(-0.13, 0.085, 0.10, 0.065, 7), halfWidth: 0.0038, kind: 'industrial' });
  } else if (isLondon) {
    // Winding S-curved River Thames + 3 bridges + angled Fleet/Strand + outbound roads
    const thamesPts: Array<[number, number]> = [];
    for (let i = -10; i <= 10; i++) {
      const x = (i / 10) * 0.32;
      const z = Math.sin(i * 0.34) * 0.024 - 0.018;
      thamesPts.push([x, z]);
    }
    const thamesRibbon = buildCurvedRibbon(frame, cityBaseR, thamesPts, 0.013, 0.0018);
    if (thamesRibbon) waterGeoms.push(thamesRibbon);

    for (const bx of [-0.075, 0.0, 0.085]) {
      bridgePlacements.push([bx, Math.sin((bx / 0.32) * 10 * 0.34) * 0.024 - 0.018, 0]);
      roads.push({ pts: sampleLine(bx, -0.26, bx + 0.018, 0.26, 11), halfWidth: 0.0052, kind: 'arterial' });
    }
    roundaboutPlacements.push([0, 0.048, 0.012]);
    roundaboutPlacements.push([-0.075, 0.048, 0.010]);
    roads.push({ pts: sampleArc(0.122, 0.094, 0.008, 0.01, -0.2, Math.PI * 1.4, 22), halfWidth: 0.0045, kind: 'secondary' });
    roads.push({ pts: sampleLine(-0.28, 0.048, 0.28, 0.058, 12), halfWidth: 0.0052, kind: 'arterial' });
    roads.push({ pts: sampleLine(-0.14, -0.09, 0.14, -0.065, 8), halfWidth: 0.0040, kind: 'residential' });
    roads.push({ pts: sampleLine(-0.13, 0.11, 0.13, 0.095, 8), halfWidth: 0.0038, kind: 'residential' });
  } else if (isMumbai) {
    // Coastal peninsula: Marine Drive curved promenade + north-south arterial spines + inland highway
    roundaboutPlacements.push([0.01, -0.02, 0.011]);
    roads.push({ pts: sampleArc(0.085, 0.145, 0.04, 0.0, Math.PI * 0.62, Math.PI * 1.48, 16), halfWidth: 0.0055, kind: 'arterial' });
    roads.push({ pts: sampleLine(0.01, -0.26, 0.028, 0.26, 12), halfWidth: 0.0056, kind: 'arterial' });
    roads.push({ pts: sampleLine(0.065, -0.14, 0.078, 0.14, 8), halfWidth: 0.0044, kind: 'industrial' });
    roads.push({ pts: sampleLine(0.02, 0.03, 0.29, 0.09, 10), halfWidth: 0.0050, kind: 'arterial' });
    for (const zc of [-0.095, -0.03, 0.035, 0.095]) {
      roads.push({ pts: sampleLine(-0.04, zc, 0.125, zc + 0.014, 6), halfWidth: 0.0040, kind: zc < -0.05 ? 'industrial' : 'secondary' });
    }
  } else if (isHyderabad) {
    // 3-lobed Hussain Sagar Lake + asymmetric Necklace Road + Banjara Hills curves + outbound highways
    const lakePts: Array<[number, number]> = [];
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const r = 0.034 + Math.sin(a * 3) * 0.008;
      lakePts.push([0.025 + Math.cos(a) * r * 1.3, 0.024 + Math.sin(a) * r * 0.85]);
    }
    const lakeGeom = new THREE.ShapeGeometry(new THREE.Shape(lakePts.map(([x, z]) => new THREE.Vector2(x, z))));
    lakeGeom.rotateX(-Math.PI / 2);
    lakeGeom.applyMatrix4(frameToMatrix(frame, 0, 0, 0, 1, 1, 0.0019, cityBaseR));
    waterGeoms.push(lakeGeom);

    roundaboutPlacements.push([-0.052, -0.018, 0.011]);
    roads.push({ pts: sampleArc(0.068, 0.054, 0.025, 0.024, Math.PI * 0.5, Math.PI * 1.9, 18), halfWidth: 0.0050, kind: 'arterial' });
    roads.push({ pts: sampleLine(-0.28, -0.018, 0.28, -0.045, 12), halfWidth: 0.0052, kind: 'arterial' });
    roads.push({ pts: sampleLine(-0.052, -0.26, -0.02, 0.26, 12), halfWidth: 0.0050, kind: 'arterial' });
    roads.push({ pts: sampleLine(-0.15, 0.075, 0.14, 0.115, 9), halfWidth: 0.0040, kind: 'residential' });
    roads.push({ pts: sampleLine(-0.14, -0.105, 0.14, -0.115, 9), halfWidth: 0.0042, kind: 'industrial' });
  } else if (isBengaluru) {
    // Asymmetric Bengaluru: kidney-shaped Outer Ring Road, Ulsoor Lake, winding MG Road, outbound tech highways
    const lakePts: Array<[number, number]> = [];
    for (let i = 0; i <= 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const r = 0.026 + Math.cos(a * 2) * 0.005;
      lakePts.push([0.078 + Math.cos(a) * r * 1.2, 0.032 + Math.sin(a) * r * 0.85]);
    }
    const lakeGeom = new THREE.ShapeGeometry(new THREE.Shape(lakePts.map(([x, z]) => new THREE.Vector2(x, z))));
    lakeGeom.rotateX(-Math.PI / 2);
    lakeGeom.applyMatrix4(frameToMatrix(frame, 0, 0, 0, 1, 1, 0.0019, cityBaseR));
    waterGeoms.push(lakeGeom);

    roundaboutPlacements.push([-0.018, -0.012, 0.012]);
    // Asymmetric perturbed Outer Ring Road (not a circle!)
    const orrPts: Array<[number, number]> = [];
    for (let i = 0; i <= 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const wobble = 1 + Math.sin(a * 2 + 0.5) * 0.16 + Math.cos(a * 3) * 0.07;
      const x = 0.01 + Math.cos(a) * 0.115 * wobble;
      const z = Math.sin(a) * 0.095 * wobble;
      if (isLand(x, z)) orrPts.push([x, z]);
    }
    roads.push({ pts: orrPts, halfWidth: 0.0052, kind: 'arterial' });
    // Winding MG Road & Indiranagar axis
    const mgPts: Array<[number, number]> = [];
    for (let i = -8; i <= 8; i++) {
      const x = (i / 8) * 0.29;
      const z = -0.012 + Math.sin(i * 0.45) * 0.016;
      if (isLand(x, z)) mgPts.push([x, z]);
    }
    roads.push({ pts: mgPts, halfWidth: 0.0054, kind: 'arterial' });
    // North-South Airport -> Electronic City highway + Whitefield diagonal + Mysore Rd
    roads.push({ pts: sampleLine(-0.018, -0.28, 0.028, 0.28, 12), halfWidth: 0.0052, kind: 'arterial' });
    roads.push({ pts: sampleLine(-0.018, -0.012, 0.24, -0.18, 9), halfWidth: 0.0044, kind: 'industrial' });
    roads.push({ pts: sampleLine(-0.14, 0.07, 0.08, 0.135, 7), halfWidth: 0.0038, kind: 'residential' });
    roads.push({ pts: sampleLine(-0.13, -0.085, 0.11, -0.105, 7), halfWidth: 0.0038, kind: 'residential' });
  } else {
    // Tokyo & global cities: Organic Ring + Asymmetric Spokes + Outbound Highways
    roundaboutPlacements.push([0, 0, 0.012]);
    const ringR = isTokyo ? 0.108 : 0.095;
    roads.push({ pts: sampleArc(ringR, ringR * 0.86, 0.01, -0.006, 0, Math.PI * 2, 26), halfWidth: 0.0052, kind: 'arterial' });
    const spokes = isTokyo ? 6 : 5;
    for (let k = 0; k < spokes; k++) {
      const a = (k / spokes) * Math.PI * 2 + rand() * 0.3;
      const reach = k % 2 === 0 ? 0.30 : 0.16;
      roads.push({
        pts: sampleLine(Math.cos(a) * 0.012, Math.sin(a) * 0.012, Math.cos(a) * reach, Math.sin(a) * reach, reach > 0.2 ? 11 : 7),
        halfWidth: k % 2 === 0 ? 0.0052 : 0.0040,
        kind: k === 1 ? 'industrial' : k % 2 === 0 ? 'arterial' : 'residential',
      });
    }
    roads.push({ pts: sampleArc(0.145, 0.13, 0, 0, 0.3, 2.4, 14), halfWidth: 0.0036, kind: 'residential' });
    roads.push({ pts: sampleArc(0.145, 0.13, 0, 0, 3.4, 5.6, 14), halfWidth: 0.0036, kind: 'residential' });
  }

  // Merge road surfaces (sidewalk, asphalt, centerline) into just 3 draw calls!
  const sidewalkGeoms: THREE.BufferGeometry[] = [];
  const asphaltGeoms: THREE.BufferGeometry[] = [];
  const stripeGeoms: THREE.BufferGeometry[] = [];
  const trafficPaths: Array<[THREE.Vector3, THREE.Vector3]> = [];

  for (const road of roads) {
    if (road.pts.length < 2) continue;
    const sw = buildCurvedRibbon(frame, cityBaseR, road.pts, road.halfWidth * 1.35, 0.0017);
    const as = buildCurvedRibbon(frame, cityBaseR, road.pts, road.halfWidth, 0.0023);
    const st = buildCurvedRibbon(frame, cityBaseR, road.pts, road.halfWidth * 0.13, 0.0027);
    if (sw) sidewalkGeoms.push(sw);
    if (as) asphaltGeoms.push(as);
    if (st && road.kind !== 'residential') stripeGeoms.push(st);

    for (let i = 0; i < road.pts.length - 1; i++) {
      const [x0, z0] = road.pts[i];
      const [x1, z1] = road.pts[i + 1];
      trafficPaths.push([
        frameToWorld(frame, x0, z0, cityBaseR + 0.0032),
        frameToWorld(frame, x1, z1, cityBaseR + 0.0032),
      ]);
    }
  }

  const addMergedMesh = (geoms: THREE.BufferGeometry[], color: string, roughness = 0.9, receiveShadow = true) => {
    const merged = mergeGeoms(geoms);
    if (!merged) return;
    const m = new THREE.Mesh(
      merged,
      new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.05, flatShading: true })
    );
    m.receiveShadow = receiveShadow;
    m.matrixAutoUpdate = false;
    group.add(m);
  };

  addMergedMesh(sidewalkGeoms, '#cbd5e1', 0.92, true);
  addMergedMesh(asphaltGeoms, '#354050', 0.88, true);
  addMergedMesh(stripeGeoms, '#f1f5f9', 0.68, false);
  addMergedMesh(waterGeoms, '#29a5e6', 0.42, false);

  // 3. Street-Aligned Buildings, Parks, Industrial Yards & Countryside Foliage
  const buckets = new Map<ModelKey, THREE.Matrix4[]>();
  const growthScale = 1 + (Math.min(4, growthTier) - 1) * 0.05;
  let buildingCount = 0;

  const pushModel = (
    key: ModelKey,
    x: number,
    z: number,
    yaw: number,
    scaleXZ: number,
    scaleY = scaleXZ,
    yOffset = 0.0015,
    applyGrowth = true
  ) => {
    if (!buckets.has(key)) buckets.set(key, []);
    const sXZ = applyGrowth ? scaleXZ * growthScale : scaleXZ;
    const sY = applyGrowth ? scaleY * growthScale : scaleY;
    buckets.get(key)!.push(frameToMatrix(frame, x, z, yaw, sXZ, sY, yOffset, cityBaseR));
    if (!key.startsWith('road_') && key !== 'city_streetlight' && !key.startsWith('tree_') && key !== 'rock_cluster') {
      buildingCount += 1;
    }
  };

  for (const [rx, rz, rs] of roundaboutPlacements) {
    pushModel('road_roundabout', rx, rz, 0, rs, rs, 0.0024, false);
  }
  for (const [bx, bz, byaw] of bridgePlacements) {
    pushModel('city_bridge', bx, bz, byaw, 0.022, 0.022, 0.0026, false);
  }

  // Track placed footprints so buildings never overlap roads or each other
  const occupiedLots: Array<[number, number, number]> = [];
  const isNearRoad = (x: number, z: number, minDist: number): boolean => {
    for (const road of roads) {
      for (const [rx, rz] of road.pts) {
        if (Math.hypot(x - rx, z - rz) < road.halfWidth * 1.45 + minDist) return true;
      }
    }
    return false;
  };
  const isNearWater = (x: number, z: number): boolean => {
    if (isLondon && Math.abs(z - (Math.sin((x / 0.24) * 8 * 0.38) * 0.022 - 0.018)) < 0.017) return true;
    if (isHyderabad && Math.hypot((x - 0.01) / 1.25, z - 0.028) < 0.044) return true;
    return false;
  };
  const canPlaceLot = (x: number, z: number, rad: number): boolean => {
    if (!isLand(x, z) || isNearWater(x, z) || isNearRoad(x, z, rad * 0.65)) return false;
    for (const [ox, oz, orad] of occupiedLots) {
      if (Math.hypot(x - ox, z - oz) < rad + orad) return false;
    }
    return true;
  };

  // Place buildings neatly along both sides of every road segment!
  for (const road of roads) {
    for (let i = 0; i < road.pts.length - 1; i++) {
      const [x0, z0] = road.pts[i];
      const [x1, z1] = road.pts[i + 1];
      const dx = x1 - x0;
      const dz = z1 - z0;
      const segLen = Math.hypot(dx, dz);
      if (segLen < 0.012) continue;

      const yaw = Math.atan2(dx, dz);
      const nx = -dz / segLen;
      const nz = dx / segLen;
      const mx = (x0 + x1) * 0.5;
      const mz = (z0 + z1) * 0.5;
      const distCenter = Math.hypot(mx, mz);

      if (road.kind === 'arterial' && i % 2 === 0) {
        pushModel('city_streetlight', mx + nx * (road.halfWidth * 1.15), mz + nz * (road.halfWidth * 1.15), yaw, 0.014, 0.014, 0.0018, false);
      }

      for (const sideSign of [-1, 1]) {
        const lotOffset = road.halfWidth * 1.35 + 0.0095;
        const bx = mx + nx * lotOffset * sideSign;
        const bz = mz + nz * lotOffset * sideSign;
        const lotRad = distCenter < 0.065 ? 0.0085 : 0.0095;
        if (!canPlaceLot(bx, bz, lotRad)) continue;
        occupiedLots.push([bx, bz, lotRad]);

        const facingYaw = yaw + (sideSign > 0 ? -Math.PI * 0.5 : Math.PI * 0.5);
        const r = rand();

        if (road.kind === 'industrial' && distCenter > 0.055) {
          const k: ModelKey = r < 0.45 ? 'building_factory' : r < 0.8 ? 'building_warehouse_small' : 'container';
          pushModel(k, bx, bz, facingYaw, 0.016, 0.016);
        } else if (distCenter < 0.062) {
          // Dense commercial & tech skyline
          const k: ModelKey =
            r < 0.25
              ? 'building_office'
              : r < 0.5
              ? 'building_skyscraper_b'
              : r < 0.72
              ? 'building_skyscraper_d'
              : 'building_commercial';
          const hScale = 0.9 + rand() * 0.35;
          pushModel(k, bx, bz, facingYaw, 0.0185, 0.0185 * hScale);
        } else if (distCenter < 0.11) {
          // Mixed mid-rise commercial, apartments, shops & pocket parks
          if (r < 0.14) {
            pushModel('city_park', bx, bz, facingYaw, 0.018, 0.018);
          } else {
            const k: ModelKey =
              r < 0.36
                ? 'building_apartment'
                : r < 0.56
                ? 'building_shop'
                : r < 0.74
                ? 'building_commercial'
                : 'building_house_modern';
            pushModel(k, bx, bz, facingYaw, 0.017, 0.017 * (0.9 + rand() * 0.22));
          }
        } else {
          // Outer leafy residential neighborhoods
          if (r < 0.22) {
            pushModel(localTreeKey, bx, bz, rand() * 6, 0.016, 0.017);
          } else {
            const k: ModelKey =
              r < 0.42
                ? 'building_house'
                : r < 0.62
                ? 'building_house_modern'
                : r < 0.80
                ? 'building_suburban_b'
                : 'building_suburban_c';
            pushModel(k, bx, bz, facingYaw, 0.0165, 0.0165 * (0.9 + rand() * 0.18));
          }
        }
      }
    }
  }

  // Fill interior neighborhood pockets + dense clustered countryside groves (r = 0.02..0.34)
  for (let attempt = 0; attempt < 310; attempt++) {
    const ang = rand() * Math.PI * 2;
    const rad = 0.025 + rand() * 0.30;
    const tx = Math.cos(ang) * rad;
    const tz = Math.sin(ang) * rad;
    const pocketRad = rad < 0.15 ? 0.0095 : 0.012;
    if (!canPlaceLot(tx, tz, pocketRad)) continue;
    occupiedLots.push([tx, tz, pocketRad]);

    if (rad < 0.058) {
      const k: ModelKey = rand() < 0.45 ? 'building_office' : rand() < 0.8 ? 'building_commercial' : 'building_skyscraper_b';
      pushModel(k, tx, tz, rand() * 6, 0.017, 0.017 * (0.95 + rand() * 0.25));
    } else if (rad < 0.145) {
      const r = rand();
      if (r < 0.18) {
        pushModel('city_park', tx, tz, rand() * 6, 0.018, 0.018);
      } else if (r < 0.34) {
        pushModel(localTreeKey, tx, tz, rand() * 6, 0.016, 0.017);
      } else {
        const k: ModelKey =
          r < 0.54
            ? 'building_house'
            : r < 0.72
            ? 'building_house_modern'
            : r < 0.88
            ? 'building_suburban_b'
            : 'building_apartment';
        pushModel(k, tx, tz, rand() * 6, 0.016, 0.016 * (0.9 + rand() * 0.2));
      }
    } else if (rad > 0.22 && rand() < 0.16) {
      pushModel('rock_cluster', tx, tz, rand() * 6, 0.016, 0.015, 0.001, false);
    } else if (rad > 0.17 && rand() < 0.14) {
      pushModel('building_house', tx, tz, rand() * 6, 0.015, 0.015);
    } else {
      const tKey: ModelKey = rand() < 0.35 && localTreeKey !== 'tree_palm' ? 'tree_round' : localTreeKey;
      pushModel(tKey, tx, tz, rand() * 6, 0.017 + rand() * 0.007, 0.018 + rand() * 0.007, 0.001, false);
    }
  }

  // Build InstancedMeshes (selective shadows + matrixAutoUpdate = false for 60 FPS)
  const SHADOW_CASTERS = new Set<ModelKey>([
    'building_office',
    'building_skyscraper_b',
    'building_skyscraper_d',
    'building_commercial',
    'building_factory',
    'tree_round',
    'tree_pine',
    'tree_palm',
  ]);
  await Promise.all(
    Array.from(buckets.entries()).map(async ([key, matrices]) => {
      const parts = await getModelParts(key);
      const cast = SHADOW_CASTERS.has(key);
      for (const part of parts) {
        const inst = new THREE.InstancedMesh(part.geometry, part.material, matrices.length);
        inst.castShadow = cast;
        inst.receiveShadow = true;
        inst.matrixAutoUpdate = false;
        for (let i = 0; i < matrices.length; i++) {
          inst.setMatrixAt(i, matrices[i]);
        }
        inst.instanceMatrix.needsUpdate = true;
        inst.computeBoundingSphere();
        group.add(inst);
      }
    })
  );

  // 4. Real Kenney Delivery Vans driving along the curved & radial streets
  const agents: TrafficAgent[] = [];
  const vanInsts: THREE.InstancedMesh[] = [];
  if (trafficPaths.length > 0) {
    const count = Math.min(14, Math.max(6, 4 + growthTier * 2), trafficPaths.length);
    const vanParts = await getModelParts('vehicle_van');
    if (vanParts.length > 0) {
      for (let i = 0; i < count; i++) {
        const seg = trafficPaths[(i * 3) % trafficPaths.length];
        agents.push({
          p0: seg[0],
          p1: seg[1],
          t: rand(),
          speed: 0.45 + rand() * 0.3,
          dir: i % 2 === 0 ? 1 : -1,
        });
      }
      for (const part of vanParts) {
        const inst = new THREE.InstancedMesh(part.geometry, part.material, count);
        inst.castShadow = true;
        vanInsts.push(inst);
        group.add(inst);
      }
    }
  }

  const dummyMat = new THREE.Matrix4();
  const vanScale = new THREE.Vector3(0.011, 0.011, 0.011);
  const scratchPos = new THREE.Vector3();
  const scratchNorm = new THREE.Vector3();
  const scratchFwd = new THREE.Vector3();
  const scratchRight = new THREE.Vector3();
  const scratchOrthoFwd = new THREE.Vector3();
  const scratchBasis = new THREE.Matrix4();
  const scratchQuat = new THREE.Quaternion();
  const identQuat = new THREE.Quaternion();

  const update = (dt: number) => {
    if (vanInsts.length === 0 || agents.length === 0) return;
    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      a.t += a.speed * a.dir * dt;
      if (a.t >= 1) {
        a.t = 1;
        a.dir = -1;
      } else if (a.t <= 0) {
        a.t = 0;
        a.dir = 1;
      }
      scratchPos.copy(a.p0).lerp(a.p1, a.t);
      scratchNorm.copy(scratchPos).normalize();
      const target = a.dir > 0 ? a.p1 : a.p0;
      scratchFwd.copy(target).sub(scratchPos);
      if (scratchFwd.lengthSq() > 1e-8) {
        scratchFwd.normalize();
        scratchRight.crossVectors(scratchNorm, scratchFwd).normalize();
        scratchOrthoFwd.crossVectors(scratchRight, scratchNorm).normalize();
        scratchBasis.makeBasis(scratchRight, scratchNorm, scratchOrthoFwd);
        scratchQuat.setFromRotationMatrix(scratchBasis);
        dummyMat.compose(scratchPos, scratchQuat, vanScale);
      } else {
        dummyMat.compose(scratchPos, identQuat, vanScale);
      }
      for (let p = 0; p < vanInsts.length; p++) {
        vanInsts[p].setMatrixAt(i, dummyMat);
      }
    }
    for (let p = 0; p < vanInsts.length; p++) {
      vanInsts[p].instanceMatrix.needsUpdate = true;
    }
  };

  const dispose = () => {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  };

  return {
    cityId: city.id,
    group,
    stats: {
      roadCount: trafficPaths.length,
      buildingCount,
      vehicleCount: agents.length,
    },
    update,
    dispose,
  };
}
