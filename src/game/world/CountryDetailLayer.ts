import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  classifyBiome,
  findCountryAtLatLon,
  greatCircleArc,
  haversineKm,
  latLonToVector3,
} from '../geography/projection';
import type { CityData, CountryData } from '../geography/types';
import { getModelParts, type ModelKey } from '../rendering/AssetLoader';
import { sampleLandSurfaceRadius } from './EarthBuilder';

const UP = new THREE.Vector3(0, 1, 0);

export interface CountryDetailHandle {
  countryId: string;
  group: THREE.Group;
  dispose: () => void;
}

/**
 * Builds a terrain-hugging, outward-facing 3D ribbon BufferGeometry along world points.
 */
function buildTerrainRibbon(
  pts: THREE.Vector3[],
  halfWidth: number,
  heightOffset: number
): THREE.BufferGeometry | null {
  if (pts.length < 2) return null;
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const nrm = new THREE.Vector3();
  const left = new THREE.Vector3();
  const right = new THREE.Vector3();

  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    nrm.copy(p).normalize();
    if (i === 0) {
      tangent.subVectors(pts[1], pts[0]);
    } else if (i === pts.length - 1) {
      tangent.subVectors(pts[i], pts[i - 1]);
    } else {
      tangent.subVectors(pts[i + 1], pts[i - 1]);
    }
    tangent.normalize();
    // nrm x tangent gives right-hand side vector so (left, right, nextLeft) winds CCW outward!
    side.crossVectors(nrm, tangent).normalize();

    const base = p.clone().addScaledVector(nrm, heightOffset);
    left.copy(base).addScaledVector(side, -halfWidth);
    right.copy(base).addScaledVector(side, halfWidth);

    positions.push(left.x, left.y, left.z, right.x, right.y, right.z);
    normals.push(nrm.x, nrm.y, nrm.z, nrm.x, nrm.y, nrm.z);

    if (i < pts.length - 1) {
      const idx = i * 2;
      indices.push(idx, idx + 2, idx + 1, idx + 1, idx + 2, idx + 3);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setIndex(indices);
  return geom;
}

/**
 * Generates a rich, country-specific Country View diorama:
 * - Physical 3D asphalt highways & railway tracks with wooden sleepers
 * - Highway-aligned roadside towns & regional logistics settlements
 * - Biome- and country-specific forests, hills, and rock formations
 */
export async function generateCountryDetail(
  country: CountryData,
  allCities: CityData[],
  allCountries: CountryData[]
): Promise<CountryDetailHandle> {
  const group = new THREE.Group();
  group.name = `CountryDetail_${country.id}`;

  const countryCities = allCities.filter((c) => c.countryId === country.id).slice(0, 16);

  const townHouseMatrices: THREE.Matrix4[] = [];
  const townShopMatrices: THREE.Matrix4[] = [];
  const townWarehouseMatrices: THREE.Matrix4[] = [];
  const sleeperMatrices: THREE.Matrix4[] = [];

  const placeOnTerrain = (lat: number, lon: number, scale: number, yawOffset = 0, yOff = -0.002) => {
    const r = sampleLandSurfaceRadius(lat, lon) + yOff;
    const pos = latLonToVector3(lat, lon, r);
    const normal = pos.clone().normalize();
    const q = new THREE.Quaternion()
      .setFromAxisAngle(normal, yawOffset)
      .multiply(new THREE.Quaternion().setFromUnitVectors(UP, normal));
    return new THREE.Matrix4().compose(pos, q, new THREE.Vector3(scale, scale, scale));
  };

  // 1. Physical 3D Highway & Railway Corridors + Roadside Towns
  if (countryCities.length >= 2) {
    const connected = new Set<number>([0]);
    const roadRibbons: THREE.BufferGeometry[] = [];
    const stripeRibbons: THREE.BufferGeometry[] = [];
    const railBallastRibbons: THREE.BufferGeometry[] = [];
    const railTrackRibbons: THREE.BufferGeometry[] = [];

    while (connected.size < countryCities.length) {
      let bestA = 0;
      let bestB = 0;
      let bestDist = Infinity;

      for (const i of connected) {
        for (let j = 0; j < countryCities.length; j++) {
          if (connected.has(j)) continue;
          const d = haversineKm(countryCities[i], countryCities[j]);
          if (d < bestDist) {
            bestDist = d;
            bestA = i;
            bestB = j;
          }
        }
      }
      connected.add(bestB);

      if (bestDist < 2400) {
        const a = countryCities[bestA];
        const b = countryCities[bestB];
        const avgR =
          (sampleLandSurfaceRadius(a.lat, a.lon) + sampleLandSurfaceRadius(b.lat, b.lon)) * 0.5;
        const rawPts = greatCircleArc(a, b, 34, avgR, 0.003);
        const pts = rawPts.map((pt) => {
          const dir = pt.clone().normalize();
          const lat = Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1)) * (180 / Math.PI);
          const lon = Math.atan2(-dir.z, dir.x) * (180 / Math.PI);
          const r = sampleLandSurfaceRadius(lat, lon);
          return dir.multiplyScalar(r);
        });

        const road = buildTerrainRibbon(pts, 0.032, 0.024);
        if (road) roadRibbons.push(road);
        const stripe = buildTerrainRibbon(pts, 0.006, 0.0265);
        if (stripe) stripeRibbons.push(stripe);

        // Place an organized roadside village near the corridor midpoint (if on land)
        if (bestDist > 180) {
          const midLat = (a.lat + b.lat) * 0.5;
          const midLon = (a.lon + b.lon) * 0.5;
          const hit = findCountryAtLatLon(midLat, midLon, allCountries);
          if (hit && hit.id === country.id) {
            const heading = Math.atan2(b.lon - a.lon, b.lat - a.lat);
            for (let t = -1; t <= 1; t += 2) {
              townHouseMatrices.push(
                placeOnTerrain(midLat + t * 0.09, midLon + 0.08, 0.026, heading)
              );
              townShopMatrices.push(
                placeOnTerrain(midLat + t * 0.09, midLon - 0.08, 0.025, heading + Math.PI)
              );
            }
          }
        }

        // Parallel 3D Railway Corridor (ballast + steel rail + sleepers) on major trunk links
        if (bestDist > 240) {
          const railPts = pts.map((p, idx) => {
            const n = p.clone().normalize();
            const t =
              idx < pts.length - 1
                ? pts[idx + 1].clone().sub(p).normalize()
                : p.clone().sub(pts[idx - 1]).normalize();
            const side = new THREE.Vector3().crossVectors(n, t).normalize();
            return p.clone().addScaledVector(side, 0.056);
          });
          const ballast = buildTerrainRibbon(railPts, 0.016, 0.022);
          if (ballast) railBallastRibbons.push(ballast);
          const steel = buildTerrainRibbon(railPts, 0.006, 0.0245);
          if (steel) railTrackRibbons.push(steel);

          for (let sIdx = 1; sIdx < railPts.length - 1; sIdx += 2) {
            const p = railPts[sIdx];
            const n = p.clone().normalize();
            const t = railPts[sIdx + 1].clone().sub(p).normalize();
            const right = new THREE.Vector3().crossVectors(n, t).normalize();
            const fwd = new THREE.Vector3().crossVectors(right, n).normalize();
            const basis = new THREE.Matrix4().makeBasis(right, n, fwd);
            const q = new THREE.Quaternion().setFromRotationMatrix(basis);
            const pos = p.clone().addScaledVector(n, 0.024);
            sleeperMatrices.push(
              new THREE.Matrix4().compose(pos, q, new THREE.Vector3(0.024, 0.004, 0.008))
            );
          }
        }
      }
    }

    const addMerged = (geoms: THREE.BufferGeometry[], color: string, roughness = 0.9, receiveShadow = true) => {
      if (geoms.length === 0) return;
      const merged = mergeGeometries(geoms, false);
      geoms.forEach((g) => g.dispose());
      if (!merged) return;
      const mesh = new THREE.Mesh(
        merged,
        new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.08, flatShading: true })
      );
      mesh.receiveShadow = receiveShadow;
      mesh.matrixAutoUpdate = false;
      mesh.raycast = () => {};
      group.add(mesh);
    };

    addMerged(roadRibbons, '#2b3444', 0.92, true);
    addMerged(stripeRibbons, '#fbbf24', 0.6, false);
    addMerged(railBallastRibbons, '#6b5344', 0.95, true);
    addMerged(railTrackRibbons, '#94a3b8', 0.45, false);

    if (sleeperMatrices.length > 0) {
      const sleeperGeom = new THREE.BoxGeometry(1, 1, 1);
      const sleeperMat = new THREE.MeshStandardMaterial({ color: '#4a3525', roughness: 0.95, flatShading: true });
      const inst = new THREE.InstancedMesh(sleeperGeom, sleeperMat, sleeperMatrices.length);
      inst.matrixAutoUpdate = false;
      for (let i = 0; i < sleeperMatrices.length; i++) inst.setMatrixAt(i, sleeperMatrices[i]);
      inst.instanceMatrix.needsUpdate = true;
      inst.raycast = () => {};
      group.add(inst);
    }
  }

  // 2. Country-Specific Natural Landscapes (forests, desert dunes/rocks, highland ridges)
  const pineMatrices: THREE.Matrix4[] = [];
  const roundMatrices: THREE.Matrix4[] = [];
  const palmMatrices: THREE.Matrix4[] = [];
  const rockMatrices: THREE.Matrix4[] = [];

  const [minLon, minLat, maxLon, maxLat] = country.bbox;
  const lonSpan = Math.max(1, maxLon - minLon);
  const latSpan = Math.max(1, maxLat - minLat);

  let seed = country.id.charCodeAt(0) * 97 + (country.id.charCodeAt(1) || 1) * 31;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let grove = 0; grove < 30; grove++) {
    const gLat = minLat + rand() * latSpan;
    const gLon = minLon + rand() * lonSpan;
    const hit = findCountryAtLatLon(gLat, gLon, allCountries);
    if (!hit || hit.id !== country.id) continue;
    const biome = classifyBiome(gLat, gLon, country.id);
    if (biome === 'ice') continue;

    // Country-specific geographic character (Thar Desert / Western Ghats / Scottish Highlands / Rockies)
    const isIndiaThar = country.id === 'IND' && gLat > 24 && gLat < 29 && gLon > 69 && gLon < 75;
    const isIndiaGhats = country.id === 'IND' && gLat > 10 && gLat < 19 && gLon > 73 && gLon < 76.5;
    const isUkHighlands = country.id === 'GBR' && gLat > 56;
    const isUsWest = country.id === 'USA' && gLon < -104;

    if (biome === 'desert' || isIndiaThar || isUkHighlands || isUsWest || biome === 'highland') {
      const rockCount = 1 + Math.floor(rand() * 2);
      for (let k = 0; k < rockCount; k++) {
        rockMatrices.push(
          placeOnTerrain(gLat + (rand() - 0.5) * 0.35, gLon + (rand() - 0.5) * 0.35, 0.08 + rand() * 0.06, rand() * 6)
        );
      }
      if (biome === 'desert' || isIndiaThar) continue;
    }

    const countInGrove = 3 + Math.floor(rand() * 3);
    for (let k = 0; k < countInGrove; k++) {
      const tLat = gLat + (rand() - 0.5) * 0.45;
      const tLon = gLon + (rand() - 0.5) * 0.45;
      const mat = placeOnTerrain(tLat, tLon, 0.065 + rand() * 0.04, rand() * 6);

      if ((Math.abs(tLat) < 22 && biome !== 'highland') || isIndiaGhats) {
        palmMatrices.push(mat);
      } else if (Math.abs(tLat) > 48 || biome === 'highland' || isUkHighlands || isUsWest) {
        pineMatrices.push(mat);
      } else {
        roundMatrices.push(mat);
      }
    }
  }

  const spawnInstanced = async (key: ModelKey, matrices: THREE.Matrix4[], castShadow = true) => {
    if (matrices.length === 0) return;
    const parts = await getModelParts(key);
    for (const part of parts) {
      const inst = new THREE.InstancedMesh(part.geometry, part.material, matrices.length);
      inst.castShadow = castShadow;
      inst.receiveShadow = true;
      inst.matrixAutoUpdate = false;
      for (let i = 0; i < matrices.length; i++) {
        inst.setMatrixAt(i, matrices[i]);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      group.add(inst);
    }
  };

  // 3. Organized Regional City Settlement Clusters & Beacon Rings
  if (countryCities.length > 0) {
    const ringGeom = new THREE.RingGeometry(0.075, 0.11, 20);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#fde047',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    const ringInst = new THREE.InstancedMesh(ringGeom, ringMat, countryCities.length);
    ringInst.matrixAutoUpdate = false;
    const dummy = new THREE.Matrix4();
    const zAxis = new THREE.Vector3(0, 0, 1);

    for (let i = 0; i < countryCities.length; i++) {
      const c = countryCities[i];
      const r = sampleLandSurfaceRadius(c.lat, c.lon);
      const pos = latLonToVector3(c.lat, c.lon, r + 0.025);
      const normal = pos.clone().normalize();
      const qRing = new THREE.Quaternion().setFromUnitVectors(zAxis, normal);
      dummy.compose(pos, qRing, new THREE.Vector3(1, 1, 1));
      ringInst.setMatrixAt(i, dummy);

      // Organized 4-building regional town block around each city
      townHouseMatrices.push(placeOnTerrain(c.lat + 0.12, c.lon + 0.12, 0.028, 0));
      townHouseMatrices.push(placeOnTerrain(c.lat - 0.12, c.lon + 0.12, 0.028, Math.PI * 0.5));
      townShopMatrices.push(placeOnTerrain(c.lat + 0.12, c.lon - 0.12, 0.026, Math.PI));
      townWarehouseMatrices.push(placeOnTerrain(c.lat - 0.12, c.lon - 0.12, 0.028, -Math.PI * 0.5));
    }
    ringInst.instanceMatrix.needsUpdate = true;
    group.add(ringInst);
  }

  await Promise.all([
    spawnInstanced('tree_round', roundMatrices),
    spawnInstanced('tree_pine', pineMatrices),
    spawnInstanced('tree_palm', palmMatrices),
    spawnInstanced('rock_cluster', rockMatrices),
    spawnInstanced('building_suburban_b', townHouseMatrices, false),
    spawnInstanced('building_shop', townShopMatrices, false),
    spawnInstanced('building_warehouse_small', townWarehouseMatrices, false),
  ]);

  const dispose = () => {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh || obj instanceof THREE.LineSegments) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  };

  return { countryId: country.id, group, dispose };
}
