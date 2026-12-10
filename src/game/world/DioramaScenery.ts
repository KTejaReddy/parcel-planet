import * as THREE from 'three';
import type { CityData, CountryData, MountainPeak } from '../geography/types';
import {
  classifyBiome,
  findCountryAtLatLon,
  LAND_RADIUS,
  latLonToVector3,
} from '../geography/projection';
import { getModelParts, type ModelKey } from '../rendering/AssetLoader';

const UP = new THREE.Vector3(0, 1, 0);

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

interface Placement {
  lat: number;
  lon: number;
  scale: number;
  yaw: number;
}

function buildMatrix(p: Placement, radiusOffset = 0): THREE.Matrix4 {
  const pos = latLonToVector3(p.lat, p.lon, LAND_RADIUS + radiusOffset);
  const normal = pos.clone().normalize();
  const alignQuat = new THREE.Quaternion().setFromUnitVectors(UP, normal);
  const yawQuat = new THREE.Quaternion().setFromAxisAngle(normal, p.yaw);
  const finalQuat = yawQuat.multiply(alignQuat);
  const scaleVec = new THREE.Vector3(p.scale, p.scale, p.scale);
  return new THREE.Matrix4().compose(pos, finalQuat, scaleVec);
}

async function createInstancedModelGroup(
  key: ModelKey,
  placements: Placement[],
  castShadow = true
): Promise<THREE.Group> {
  const group = new THREE.Group();
  if (placements.length === 0) return group;

  const parts = await getModelParts(key);
  const matrices = placements.map((p) => buildMatrix(p, -0.01));

  for (const part of parts) {
    const inst = new THREE.InstancedMesh(part.geometry, part.material, matrices.length);
    inst.castShadow = castShadow;
    inst.receiveShadow = true;
    for (let i = 0; i < matrices.length; i++) {
      inst.setMatrixAt(i, matrices[i]);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    group.add(inst);
  }
  return group;
}

// Major real mountain range anchor coordinates to supplement elevation points
const MOUNTAIN_RANGES: Array<[number, number, number]> = [
  // Himalayas / Tibetan Plateau
  [28.5, 84.0, 0.34], [29.2, 87.5, 0.36], [30.5, 80.5, 0.32], [34.0, 76.0, 0.32],
  [27.8, 89.5, 0.30], [32.5, 78.2, 0.31], [35.5, 74.5, 0.33],
  // Zagros & Arabian Highlands
  [33.5, 48.0, 0.25], [30.5, 51.5, 0.24], [18.5, 42.5, 0.24], [15.5, 44.2, 0.23],
  // Caucasus & Alps
  [42.8, 44.5, 0.26], [46.5, 8.2, 0.24], [46.8, 11.4, 0.23],
  // Rockies
  [40.2, -105.8, 0.26], [44.5, -110.2, 0.25], [51.2, -116.5, 0.27], [62.5, -150.5, 0.28],
  // Andes
  [-13.5, -71.5, 0.28], [-22.0, -67.5, 0.27], [-32.8, -70.0, 0.29], [-42.0, -72.0, 0.24],
  // Ethiopian Highlands & Atlas
  [9.5, 39.2, 0.25], [12.5, 38.0, 0.24], [31.2, -7.5, 0.23],
];

// Forest cluster centers (geographically grounded)
const FOREST_BELTS: Array<[number, number, number]> = [
  // Siberia & Northern Eurasia
  [61.0, 88.0, 14], [62.0, 102.0, 16], [60.0, 118.0, 14], [58.0, 68.0, 12],
  [57.0, 42.0, 10], [63.0, 26.0, 10], [52.0, 15.0, 8],
  // India, SE Asia, China, Japan
  [22.5, 79.5, 10], [25.5, 85.0, 8], [18.5, 99.0, 10], [14.0, 102.5, 9],
  [2.5, 114.0, 10], [-1.5, 103.5, 8], [26.0, 110.0, 10], [36.5, 138.5, 7],
  // Africa (Congo, West Africa, East Africa)
  [1.0, 22.0, 14], [-2.5, 16.5, 12], [6.5, -6.5, 9], [7.5, 2.5, 8], [-6.0, 34.0, 8],
  // South America (Amazon & Atlantic Forest)
  [-3.5, -62.0, 16], [-6.0, -54.0, 14], [-1.5, -68.0, 12], [-22.5, -46.5, 8],
  // North America
  [54.0, -108.0, 14], [52.0, -78.0, 12], [44.0, -84.0, 10], [35.0, -84.0, 9], [46.5, -122.0, 9],
  // Australia & New Zealand
  [-35.0, 148.5, 7], [-26.0, 152.0, 6], [-42.5, 172.0, 6],
];

export interface SceneryHandle {
  root: THREE.Group;
  setLod: (lod: 'planet' | 'country' | 'city') => void;
  dispose: () => void;
}

export async function buildDioramaScenery(
  countries: CountryData[],
  cities: CityData[],
  mountains: MountainPeak[]
): Promise<SceneryHandle> {
  const root = new THREE.Group();
  root.name = 'DioramaScenery';
  const rand = seededRandom(424242);

  // 1. Mountains (verified on land)
  const mountainPlacements: Placement[] = [];
  for (const m of mountains) {
    if (findCountryAtLatLon(m.lat, m.lon, countries)) {
      const s = 0.18 + Math.min(0.18, (m.elevation / 8848) * 0.18);
      mountainPlacements.push({ lat: m.lat, lon: m.lon, scale: s, yaw: rand() * Math.PI * 2 });
    }
  }
  for (const [lat, lon, scale] of MOUNTAIN_RANGES) {
    for (let k = 0; k < 2; k++) {
      const mLat = lat + (rand() - 0.5) * 2.2;
      const mLon = lon + (rand() - 0.5) * 2.8;
      if (findCountryAtLatLon(mLat, mLon, countries)) {
        mountainPlacements.push({
          lat: mLat,
          lon: mLon,
          scale: scale * (0.85 + rand() * 0.35),
          yaw: rand() * Math.PI * 2,
        });
      }
    }
  }

  // 2. Forests (verified on land & non-ice/non-desert)
  const pinePlacements: Placement[] = [];
  const roundTreePlacements: Placement[] = [];

  for (const [cLat, cLon, count] of FOREST_BELTS) {
    for (let i = 0; i < count; i++) {
      const tLat = cLat + (rand() - 0.5) * 7.5;
      const tLon = cLon + (rand() - 0.5) * 9.5;
      const country = findCountryAtLatLon(tLat, tLon, countries);
      if (!country) continue;
      const biome = classifyBiome(tLat, tLon, country.id);
      if (biome === 'ice' || biome === 'desert') continue;

      const placement: Placement = {
        lat: tLat,
        lon: tLon,
        scale: 0.17 + rand() * 0.11,
        yaw: rand() * Math.PI * 2,
      };
      if (Math.abs(tLat) > 36 || rand() < 0.65) {
        pinePlacements.push(placement);
      } else {
        roundTreePlacements.push(placement);
      }
    }
  }

  // 3. City miniature building clusters (anchored to real cities)
  const housePlacements: Placement[] = [];
  const aptPlacements: Placement[] = [];
  const officePlacements: Placement[] = [];

  const majorCities = cities.slice(0, 260);
  for (const city of majorCities) {
    const popFactor = Math.min(1, Math.log10(Math.max(50000, city.population)) / 7.3);
    const clusterCount = city.isCapital ? 5 : popFactor > 0.7 ? 4 : 3;

    for (let i = 0; i < clusterCount; i++) {
      const angle = (i / clusterCount) * Math.PI * 2 + rand() * 0.5;
      const distDeg = i === 0 ? 0.04 : 0.22 + rand() * 0.26;
      const bLat = city.lat + Math.sin(angle) * distDeg * 0.7;
      const bLon = city.lon + Math.cos(angle) * distDeg;

      // Ensure building cluster stays on land (avoid floating in ocean for coastal cities)
      const onLand = findCountryAtLatLon(bLat, bLon, countries);
      const cityOnLand = findCountryAtLatLon(city.lat, city.lon, countries);
      if (!onLand && !cityOnLand) {
        continue;
      }
      const finalLat = onLand ? bLat : city.lat;
      const finalLon = onLand ? bLon : city.lon;

      const placement: Placement = {
        lat: finalLat,
        lon: finalLon,
        scale: 0.13 + popFactor * 0.09,
        yaw: rand() * Math.PI * 2,
      };

      if (i === 0 && (city.isCapital || city.population > 2500000)) {
        officePlacements.push(placement);
      } else if (i % 2 === 1) {
        aptPlacements.push(placement);
      } else {
        housePlacements.push(placement);
      }
    }
  }

  const [mtnGrp, pineGrp, roundGrp, houseGrp, aptGrp, officeGrp] = await Promise.all([
    createInstancedModelGroup('mountain_peak', mountainPlacements),
    createInstancedModelGroup('tree_pine', pinePlacements),
    createInstancedModelGroup('tree_round', roundTreePlacements),
    createInstancedModelGroup('building_house', housePlacements),
    createInstancedModelGroup('building_apartment', aptPlacements),
    createInstancedModelGroup('building_office', officePlacements),
  ]);

  houseGrp.name = 'LodDetailHouses';
  roundGrp.name = 'LodDetailRoundTrees';

  for (const g of [mtnGrp, pineGrp, roundGrp, houseGrp, aptGrp, officeGrp]) {
    root.add(g);
  }

  const setLod = (lod: 'planet' | 'country' | 'city') => {
    // Planet: hide fine houses; Country: show full regional skyline; City: hide giant planet city markers
    houseGrp.visible = lod === 'country';
    aptGrp.visible = lod !== 'city';
    officeGrp.visible = lod !== 'city';
    pineGrp.visible = lod !== 'city';
    roundGrp.visible = lod !== 'city';
  };

  const dispose = () => {
    root.traverse((obj) => {
      if (obj instanceof THREE.InstancedMesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  };

  return { root, setLod, dispose };
}
