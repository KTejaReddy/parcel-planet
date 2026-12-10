import * as THREE from 'three';
import earcut from 'earcut';
import type { CountryData, Ring, RiverSegment } from '../geography/types';
import {
  classifyBiome,
  EARTH_RADIUS,
  LAND_RADIUS,
  latLonToVector3,
} from '../geography/projection';

const MAX_EDGE_DEG = 3.2;
const MAX_SUBDIV_DEPTH = 6;

export interface CountryVisualHandle {
  country: CountryData;
  mesh: THREE.Mesh;
  borderPositions: Float32Array;
  baseColor: THREE.Color;
}

export interface BuiltEarth {
  root: THREE.Group;
  oceanMesh: THREE.Mesh;
  countriesGroup: THREE.Group;
  countryHandles: Map<string, CountryVisualHandle>;
  countryMeshes: THREE.Mesh[];
  setSelectedCountry: (countryId: string | null) => void;
  dispose: () => void;
}

function hash2D(x: number, y: number): number {
  const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

function fbmNoise(lat: number, lon: number): number {
  const n1 = Math.sin(lon * 0.14 + Math.cos(lat * 0.18) * 1.4) * Math.cos(lat * 0.16);
  const n2 = Math.sin(lon * 0.37 - lat * 0.29) * 0.5;
  const n3 = Math.cos(lon * 0.72 + lat * 0.65) * 0.25;
  return (n1 + n2 + n3) / 1.75; // approx -1..1
}

// Major real mountain/highland belts [lat, lon, radiusDeg, height]
const HIGHLAND_BELTS: Array<[number, number, number, number]> = [
  [31.0, 84.0, 14.0, 0.085], // Himalayas & Tibetan Plateau
  [14.5, 74.8, 5.5, 0.038],  // Western Ghats
  [17.5, 77.5, 6.5, 0.024],  // Deccan Plateau
  [57.2, -4.5, 3.0, 0.036],  // Scottish Highlands
  [34.0, 48.0, 9.0, 0.055],  // Zagros / Iranian Plateau
  [46.5, 10.0, 5.5, 0.05],   // Alps
  [42.5, 44.5, 4.5, 0.05],   // Caucasus
  [43.0, -110.0, 12.0, 0.06],// Rockies
  [37.0, -81.0, 7.0, 0.034], // Appalachians
  [-18.0, -68.0, 11.0, 0.07],// Central Andes
  [-36.0, -70.5, 8.0, 0.055],// Southern Andes
  [9.5, 39.0, 7.0, 0.055],   // Ethiopian Highlands
];

export function sampleHighlandFactor(lat: number, lon: number): number {
  let maxF = 0;
  for (const [hLat, hLon, rad, h] of HIGHLAND_BELTS) {
    const d = Math.hypot(lat - hLat, (lon - hLon) * Math.cos((lat * Math.PI) / 180));
    if (d < rad) {
      const f = (1 - d / rad) * h;
      if (f > maxF) maxF = f;
    }
  }
  return maxF;
}

export function sampleLandSurfaceRadius(lat: number, lon: number): number {
  const n = Math.max(0, fbmNoise(lat, lon) * 0.5 + 0.5) * 0.022;
  const hi = sampleHighlandFactor(lat, lon);
  return LAND_RADIUS + n + hi;
}

function sampleVertexColor(lat: number, lon: number, countryId: string, baseColor: THREE.Color): THREE.Color {
  const biome = classifyBiome(lat, lon, countryId);
  if (biome === 'ice') {
    return new THREE.Color('#dfe9f2');
  }
  const c = baseColor.clone();
  const n = fbmNoise(lat, lon);

  if (biome === 'desert') {
    c.set('#cbb378').offsetHSL(n * 0.015, -0.04, n * 0.04);
  } else if (biome === 'forest') {
    c.set('#3f6d3a').offsetHSL(n * 0.015, 0.02, n * 0.035);
  } else {
    c.set('#5d8444').offsetHSL(n * 0.02, -0.02, n * 0.04);
  }

  // Regional sub-biome character (Thar Desert, Deccan Plateau, Scottish Highlands)
  if (countryId === 'IND' && lat > 23.5 && lat < 29.5 && lon > 69 && lon < 75.5) {
    c.lerp(new THREE.Color('#c8b074'), 0.72);
  } else if (countryId === 'IND' && lat > 13 && lat < 21 && lon > 75 && lon < 80) {
    c.lerp(new THREE.Color('#7a8749'), 0.52);
  } else if (countryId === 'GBR' && lat > 56) {
    c.lerp(new THREE.Color('#6b7256'), 0.45);
  }

  const highland = sampleHighlandFactor(lat, lon);
  if (highland > 0.058) {
    c.lerp(new THREE.Color('#cbd5e1'), Math.min(0.8, (highland - 0.055) * 24));
  } else if (highland > 0.038) {
    c.lerp(new THREE.Color('#9e917a'), Math.min(0.85, (highland - 0.035) * 22));
  } else if (highland > 0.018) {
    c.lerp(new THREE.Color('#6f7d47'), 0.45);
  }
  return c;
}

function subdivideTriIfNeeded(
  a: [number, number],
  b: [number, number],
  c: [number, number],
  depth: number,
  out: [number, number][]
): void {
  const dAB = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const dBC = Math.hypot(c[0] - b[0], c[1] - b[1]);
  const dCA = Math.hypot(a[0] - c[0], a[1] - c[1]);
  const maxD = Math.max(dAB, dBC, dCA);

  // Guard against antimeridian-spanning triangles (e.g. Antarctica 180 -> -180)
  if (
    Math.abs(b[0] - a[0]) > 180 ||
    Math.abs(c[0] - b[0]) > 180 ||
    Math.abs(a[0] - c[0]) > 180
  ) {
    out.push(a, b, c);
    return;
  }

  if (maxD <= MAX_EDGE_DEG || depth >= MAX_SUBDIV_DEPTH) {
    out.push(a, b, c);
    return;
  }

  // Split longest edge to avoid T-junctions as much as possible while keeping uniform facets
  if (dAB >= dBC && dAB >= dCA) {
    const m: [number, number] = [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5];
    subdivideTriIfNeeded(a, m, c, depth + 1, out);
    subdivideTriIfNeeded(m, b, c, depth + 1, out);
  } else if (dBC >= dAB && dBC >= dCA) {
    const m: [number, number] = [(b[0] + c[0]) * 0.5, (b[1] + c[1]) * 0.5];
    subdivideTriIfNeeded(a, b, m, depth + 1, out);
    subdivideTriIfNeeded(a, m, c, depth + 1, out);
  } else {
    const m: [number, number] = [(c[0] + a[0]) * 0.5, (c[1] + a[1]) * 0.5];
    subdivideTriIfNeeded(a, b, m, depth + 1, out);
    subdivideTriIfNeeded(m, b, c, depth + 1, out);
  }
}

function subdivideEdge(
  a: [number, number],
  b: [number, number],
  outPairs: [number, number][][]
): void {
  // Skip antimeridian wrap edges (e.g. Antarctica -89.999 seam)
  if (Math.abs(b[0] - a[0]) > 180) {
    return;
  }
  const dist = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const steps = Math.max(1, Math.ceil(dist / MAX_EDGE_DEG));
  for (let i = 0; i < steps; i++) {
    const t0 = i / steps;
    const t1 = (i + 1) / steps;
    outPairs.push([
      [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0],
      [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1],
    ]);
  }
}

function getCountryBaseColor(country: CountryData): THREE.Color {
  const [lon, lat] = country.centroid;
  const biome = classifyBiome(lat, lon, country.id);
  if (biome === 'ice') {
    return new THREE.Color('#dfe9f2');
  }
  const jitter = (hash2D(lon, lat) - 0.5) * 0.05;
  if (biome === 'desert') {
    const c = new THREE.Color('#9ec442');
    c.offsetHSL(-0.04, -0.08, jitter);
    return c;
  }
  if (biome === 'forest') {
    const c = new THREE.Color('#74b830');
    c.offsetHSL(0.01, 0.04, jitter);
    return c;
  }
  const c = new THREE.Color('#86c438');
  c.offsetHSL(0, 0, jitter);
  return c;
}

function buildCountryGeometry(country: CountryData, baseColor: THREE.Color): {
  meshGeom: THREE.BufferGeometry;
  borderPositions: Float32Array;
} {
  const positions: number[] = [];
  const colors: number[] = [];
  const borderPositions: number[] = [];

  const isIce = country.id === 'ATA' || country.id === 'GRL' || country.centroid[1] > 72;
  const cliffColor = isIce ? new THREE.Color('#a6bac9') : new THREE.Color('#4b8c25');

  const tmpVec = new THREE.Vector3();

  for (const poly of country.polygons) {
    const flatCoords: number[] = [];
    const holeIndices: number[] = [];
    const allRings: Ring[] = [];

    for (let rIdx = 0; rIdx < poly.length; rIdx++) {
      const ring = poly[rIdx];
      // Drop closing duplicate vertex for earcut
      const cleanRing =
        ring.length > 1 &&
        ring[0][0] === ring[ring.length - 1][0] &&
        ring[0][1] === ring[ring.length - 1][1]
          ? ring.slice(0, -1)
          : ring;
      if (cleanRing.length < 3) continue;
      if (rIdx > 0) {
        holeIndices.push(flatCoords.length / 2);
      }
      allRings.push(cleanRing);
      for (const [lon, lat] of cleanRing) {
        flatCoords.push(lon, lat);
      }
    }

    if (flatCoords.length < 6) continue;
    const indices = earcut(flatCoords, holeIndices.length > 0 ? holeIndices : undefined, 2);

    // Subdivide top triangles for spherical curvature
    const triVerts: [number, number][] = [];
    if (country.id === 'ATA') {
      // Triangulate Antarctica in South Polar Stereographic 2D to avoid +-180 deg seam artifacts
      const polarFlat: number[] = [];
      const polarHoles: number[] = [];
      for (let rIdx = 0; rIdx < poly.length; rIdx++) {
        const ring = poly[rIdx];
        const cleanRing =
          ring.length > 1 &&
          ring[0][0] === ring[ring.length - 1][0] &&
          ring[0][1] === ring[ring.length - 1][1]
            ? ring.slice(0, -1)
            : ring;
        if (cleanRing.length < 3) continue;
        if (rIdx > 0) polarHoles.push(polarFlat.length / 2);
        for (const [lon, lat] of cleanRing) {
          if (lat < -89.5) continue; // Drop artificial pole-wrap vertex
          const r = 90 + lat;
          const rad = (lon * Math.PI) / 180;
          polarFlat.push(r * Math.cos(rad), r * Math.sin(rad));
        }
      }
      const pIdx = earcut(polarFlat, polarHoles.length > 0 ? polarHoles : undefined, 2);
      const toLonLat = (px: number, py: number): [number, number] => {
        const r = Math.hypot(px, py);
        const lat = Math.max(-89.9, Math.min(-60, r - 90));
        const lon = (Math.atan2(py, px) * 180) / Math.PI;
        return [lon, lat];
      };
      for (let i = 0; i < pIdx.length; i += 3) {
        const a = toLonLat(polarFlat[pIdx[i] * 2], polarFlat[pIdx[i] * 2 + 1]);
        const b = toLonLat(polarFlat[pIdx[i + 1] * 2], polarFlat[pIdx[i + 1] * 2 + 1]);
        const c = toLonLat(polarFlat[pIdx[i + 2] * 2], polarFlat[pIdx[i + 2] * 2 + 1]);
        subdivideTriIfNeeded(a, b, c, 0, triVerts);
      }
    } else {
      for (let i = 0; i < indices.length; i += 3) {
        const i0 = indices[i] * 2;
        const i1 = indices[i + 1] * 2;
        const i2 = indices[i + 2] * 2;
        const a: [number, number] = [flatCoords[i0], flatCoords[i0 + 1]];
        const b: [number, number] = [flatCoords[i1], flatCoords[i1 + 1]];
        const c: [number, number] = [flatCoords[i2], flatCoords[i2 + 1]];
        subdivideTriIfNeeded(a, b, c, 0, triVerts);
      }
    }

    // Build boundary vertex key set so border vertices stay at exact LAND_RADIUS (zero seams!)
    const boundaryKeys = new Set<string>();
    for (const ring of allRings) {
      for (const [lon, lat] of ring) {
        boundaryKeys.add(`${lon.toFixed(3)},${lat.toFixed(3)}`);
      }
    }

    const vertexRadius = (lon: number, lat: number): number => {
      if (boundaryKeys.has(`${lon.toFixed(3)},${lat.toFixed(3)}`)) {
        return LAND_RADIUS;
      }
      const n = Math.max(0, fbmNoise(lat, lon) * 0.5 + 0.5) * 0.022;
      const hi = sampleHighlandFactor(lat, lon);
      return LAND_RADIUS + n + hi;
    };

    for (let i = 0; i < triVerts.length; i += 3) {
      const a = triVerts[i];
      const b = triVerts[i + 1];
      const c = triVerts[i + 2];
      const p0 = latLonToVector3(a[1], a[0], vertexRadius(a[0], a[1]));
      const p1 = latLonToVector3(b[1], b[0], vertexRadius(b[0], b[1]));
      const p2 = latLonToVector3(c[1], c[0], vertexRadius(c[0], c[1]));

      const e1 = tmpVec.subVectors(p1, p0).clone();
      const e2 = new THREE.Vector3().subVectors(p2, p0);
      const normal = e1.cross(e2);
      const outward = normal.dot(p0) >= 0;

      const pairs: Array<[THREE.Vector3, [number, number]]> = outward
        ? [
            [p0, a],
            [p1, b],
            [p2, c],
          ]
        : [
            [p0, a],
            [p2, c],
            [p1, b],
          ];
      for (const [v, ll] of pairs) {
        positions.push(v.x, v.y, v.z);
        const vc = sampleVertexColor(ll[1], ll[0], country.id, baseColor);
        colors.push(vc.r, vc.g, vc.b);
      }
    }

    // Coastal/border cliff walls + border lines
    for (const ring of allRings) {
      const edgePairs: [number, number][][] = [];
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i];
        const b = ring[(i + 1) % ring.length];
        subdivideEdge(a, b, edgePairs);
      }

      for (const [a, b] of edgePairs) {
        const topA = latLonToVector3(a[1], a[0], LAND_RADIUS);
        const topB = latLonToVector3(b[1], b[0], LAND_RADIUS);
        const botA = latLonToVector3(a[1], a[0], EARTH_RADIUS - 0.05);
        const botB = latLonToVector3(b[1], b[0], EARTH_RADIUS - 0.05);

        // Quad: topA, botA, topB and topB, botA, botB
        positions.push(
          topA.x, topA.y, topA.z,
          botA.x, botA.y, botA.z,
          topB.x, topB.y, topB.z,
          topB.x, topB.y, topB.z,
          botA.x, botA.y, botA.z,
          botB.x, botB.y, botB.z
        );
        for (let k = 0; k < 6; k++) {
          colors.push(cliffColor.r, cliffColor.g, cliffColor.b);
        }

        // Curved border line slightly above land
        const bA = latLonToVector3(a[1], a[0], LAND_RADIUS + 0.016);
        const bB = latLonToVector3(b[1], b[0], LAND_RADIUS + 0.016);
        borderPositions.push(bA.x, bA.y, bA.z, bB.x, bB.y, bB.z);
      }
    }
  }

  const meshGeom = new THREE.BufferGeometry();
  meshGeom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  meshGeom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  meshGeom.computeVertexNormals();

  return { meshGeom, borderPositions: new Float32Array(borderPositions) };
}

function createOceanMesh(): THREE.Mesh {
  const nonIndexed = new THREE.IcosahedronGeometry(EARTH_RADIUS, 4).toNonIndexed();
  const pos = nonIndexed.getAttribute('position');
  const colors = new Float32Array(pos.count * 3);
  const c1 = new THREE.Color('#2498d8');
  const c2 = new THREE.Color('#2ba7e8');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i += 3) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = hash2D(x * 0.7 + z * 0.3, y * 0.9);
    tmp.copy(c1).lerp(c2, t);
    for (let k = 0; k < 3; k++) {
      colors[(i + k) * 3] = tmp.r;
      colors[(i + k) * 3 + 1] = tmp.g;
      colors[(i + k) * 3 + 2] = tmp.b;
    }
  }
  nonIndexed.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  nonIndexed.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.55,
    metalness: 0.05,
    flatShading: true,
  });

  const mesh = new THREE.Mesh(nonIndexed, mat);
  mesh.receiveShadow = true;
  mesh.name = 'OceanSphere';
  return mesh;
}

function createAtmosphereMesh(): THREE.Mesh {
  const geom = new THREE.SphereGeometry(EARTH_RADIUS * 1.085, 48, 32);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color('#53c2ff') },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float rim = pow(0.62 - dot(vNormal, vViewDir), 3.0);
        gl_FragColor = vec4(uColor, clamp(rim * 0.55, 0.0, 0.45));
      }
    `,
  });
  const mesh = new THREE.Mesh(geom, mat);
  mesh.name = 'AtmosphereRim';
  return mesh;
}

function buildRiversGroup(rivers: RiverSegment[]): THREE.Group {
  const group = new THREE.Group();
  group.name = 'RiversGroup';
  const positions: number[] = [];

  for (const r of rivers) {
    for (let i = 0; i < r.coords.length - 1; i++) {
      const a = r.coords[i];
      const b = r.coords[i + 1];
      if (Math.abs(b[0] - a[0]) > 180) continue;
      const va = latLonToVector3(a[1], a[0], LAND_RADIUS + 0.015);
      const vb = latLonToVector3(b[1], b[0], LAND_RADIUS + 0.015);
      positions.push(va.x, va.y, va.z, vb.x, vb.y, vb.z);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const mat = new THREE.LineBasicMaterial({
    color: '#38bdf8',
    transparent: true,
    opacity: 0.78,
  });
  const lines = new THREE.LineSegments(geom, mat);
  lines.raycast = () => {};
  group.add(lines);
  return group;
}

export function buildEarth(countries: CountryData[], rivers: RiverSegment[] = []): BuiltEarth {
  const root = new THREE.Group();
  root.name = 'ParcelPlanetEarth';

  const oceanMesh = createOceanMesh();
  root.add(oceanMesh);

  const atmosphere = createAtmosphereMesh();
  root.add(atmosphere);

  const countriesGroup = new THREE.Group();
  countriesGroup.name = 'CountriesGroup';
  root.add(countriesGroup);

  if (rivers.length > 0) {
    root.add(buildRiversGroup(rivers));
  }

  const countryHandles = new Map<string, CountryVisualHandle>();
  const countryMeshes: THREE.Mesh[] = [];
  const mergedBorderChunks: Float32Array[] = [];
  let totalBorderFloats = 0;

  for (const country of countries) {
    const baseColor = getCountryBaseColor(country);
    const { meshGeom, borderPositions } = buildCountryGeometry(country, baseColor);

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.78,
      metalness: 0.02,
      flatShading: true,
      side: THREE.DoubleSide,
    });

    const mesh = new THREE.Mesh(meshGeom, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData = { countryId: country.id, countryName: country.name };

    countriesGroup.add(mesh);
    mergedBorderChunks.push(borderPositions);
    totalBorderFloats += borderPositions.length;

    countryHandles.set(country.id, {
      country,
      mesh,
      borderPositions,
      baseColor,
    });
    countryMeshes.push(mesh);
  }

  // Single batched border LineSegments for all 242 countries (saves 241 draw calls)
  const mergedBorderArray = new Float32Array(totalBorderFloats);
  let offset = 0;
  for (const chunk of mergedBorderChunks) {
    mergedBorderArray.set(chunk, offset);
    offset += chunk.length;
  }
  const allBordersGeom = new THREE.BufferGeometry();
  allBordersGeom.setAttribute('position', new THREE.BufferAttribute(mergedBorderArray, 3));
  const allBordersMat = new THREE.LineBasicMaterial({
    color: '#34661a',
    transparent: true,
    opacity: 0.45,
  });
  const allBordersLine = new THREE.LineSegments(allBordersGeom, allBordersMat);
  allBordersLine.raycast = () => {};
  countriesGroup.add(allBordersLine);

  // Single highlight LineSegments for the active selected country
  const selectedBorderGeom = new THREE.BufferGeometry();
  const selectedBorderMat = new THREE.LineBasicMaterial({
    color: '#fde047',
    transparent: true,
    opacity: 0.96,
  });
  const selectedBorderLine = new THREE.LineSegments(selectedBorderGeom, selectedBorderMat);
  selectedBorderLine.visible = false;
  selectedBorderLine.raycast = () => {};
  countriesGroup.add(selectedBorderLine);

  const setSelectedCountry = (countryId: string | null) => {
    for (const [id, handle] of countryHandles.entries()) {
      const mat = handle.mesh.material as THREE.MeshStandardMaterial;
      if (id === countryId) {
        mat.emissive.set(id === 'ATA' ? '#38bdf8' : '#22c55e');
        mat.emissiveIntensity = 0.18;
      } else {
        mat.emissive.set('#000000');
        mat.emissiveIntensity = 0;
      }
    }
    const active = countryId ? countryHandles.get(countryId) : undefined;
    if (active && active.borderPositions.length > 0) {
      // Lift slightly above base border
      const lifted = new Float32Array(active.borderPositions.length);
      for (let i = 0; i < lifted.length; i++) {
        lifted[i] = active.borderPositions[i] * 1.0006;
      }
      selectedBorderLine.geometry.setAttribute('position', new THREE.BufferAttribute(lifted, 3));
      selectedBorderLine.geometry.computeBoundingSphere();
      selectedBorderLine.visible = true;
    } else {
      selectedBorderLine.visible = false;
    }
  };

  const dispose = () => {
    oceanMesh.geometry.dispose();
    (oceanMesh.material as THREE.Material).dispose();
    atmosphere.geometry.dispose();
    (atmosphere.material as THREE.Material).dispose();
    allBordersGeom.dispose();
    allBordersMat.dispose();
    selectedBorderGeom.dispose();
    selectedBorderMat.dispose();
    for (const h of countryHandles.values()) {
      h.mesh.geometry.dispose();
      (h.mesh.material as THREE.Material).dispose();
    }
  };

  return {
    root,
    oceanMesh,
    countriesGroup,
    countryHandles,
    countryMeshes,
    setSelectedCountry,
    dispose,
  };
}
