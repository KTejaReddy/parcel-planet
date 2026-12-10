import * as THREE from 'three';
import type { BiomeType, CountryData, LatLon, PolygonCoords, Ring } from './types';

export const EARTH_RADIUS = 10;
export const LAND_ELEVATION = 0.24;
export const LAND_RADIUS = EARTH_RADIUS + LAND_ELEVATION;

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

/**
 * Converts geographic (lat, lon) in degrees to a 3D point on a sphere of given radius.
 * Convention: +Y = North Pole, +Z = 0° lon (Prime Meridian facing +Z? Wait: let's check!)
 * With phi = (90 - lat) * DEG2RAD, theta = (lon + 180) * DEG2RAD:
 *   x = -R * sin(phi) * cos(theta)
 *   y =  R * cos(phi)
 *   z =  R * sin(phi) * sin(theta)
 * At (lat=0, lon=0): phi=90°, theta=180° => cos(180)=-1, sin(180)=0 => (+R, 0, 0).
 * At (lat=0, lon=90E): theta=270° => cos=0, sin=-1 => (0, 0, -R).
 * Looking from +X toward origin: +Z is West (left), -Z is East (right), +Y is North (up).
 * That matches standard right-handed globe orientation (East is to the right of Prime Meridian).
 */
export function latLonToVector3(lat: number, lon: number, radius = LAND_RADIUS): THREE.Vector3 {
  const phi = (90 - lat) * DEG2RAD;
  const theta = (lon + 180) * DEG2RAD;
  const sinPhi = Math.sin(phi);
  return new THREE.Vector3(
    -radius * sinPhi * Math.cos(theta),
    radius * Math.cos(phi),
    radius * sinPhi * Math.sin(theta)
  );
}

/**
 * Inverse of latLonToVector3.
 */
export function vector3ToLatLon(vec: THREE.Vector3): LatLon {
  const r = vec.length();
  if (r === 0) return { lat: 0, lon: 0 };
  const clampedY = Math.max(-1, Math.min(1, vec.y / r));
  const phi = Math.acos(clampedY);
  const lat = 90 - phi * RAD2DEG;
  const theta = Math.atan2(vec.z, -vec.x);
  let lon = theta * RAD2DEG - 180;
  if (lon < -180) lon += 360;
  if (lon > 180) lon -= 360;
  return { lat, lon };
}

/**
 * Great-circle distance in kilometers between two lat/lon coordinates.
 */
export function haversineKm(a: LatLon, b: LatLon): number {
  const R = 6371;
  const dLat = (b.lat - a.lat) * DEG2RAD;
  const dLon = (b.lon - a.lon) * DEG2RAD;
  const lat1 = a.lat * DEG2RAD;
  const lat2 = b.lat * DEG2RAD;
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Generates intermediate points along a great-circle arc between two coordinates.
 */
export function greatCircleArc(
  a: LatLon,
  b: LatLon,
  segments = 32,
  baseRadius = LAND_RADIUS + 0.04,
  arcLift = 0
): THREE.Vector3[] {
  const va = latLonToVector3(a.lat, a.lon, 1).normalize();
  const vb = latLonToVector3(b.lat, b.lon, 1).normalize();
  const dot = Math.max(-1, Math.min(1, va.dot(vb)));
  const omega = Math.acos(dot);
  const points: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    let dir: THREE.Vector3;
    if (omega < 0.0001) {
      dir = va.clone().lerp(vb, t).normalize();
    } else {
      const sinOmega = Math.sin(omega);
      const s0 = Math.sin((1 - t) * omega) / sinOmega;
      const s1 = Math.sin(t * omega) / sinOmega;
      dir = va.clone().multiplyScalar(s0).addScaledVector(vb, s1).normalize();
    }
    const lift = arcLift * Math.sin(Math.PI * t);
    points.push(dir.multiplyScalar(baseRadius + lift));
  }
  return points;
}

export function pointInRing(lon: number, lat: number, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect =
      yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function pointInPolygon(lon: number, lat: number, poly: PolygonCoords): boolean {
  if (!pointInRing(lon, lat, poly[0])) return false;
  for (let i = 1; i < poly.length; i++) {
    if (pointInRing(lon, lat, poly[i])) return false;
  }
  return true;
}

export function pointInCountry(lon: number, lat: number, country: CountryData): boolean {
  const [minLon, minLat, maxLon, maxLat] = country.bbox;
  if (lon < minLon || lon > maxLon || lat < minLat || lat > maxLat) return false;
  for (const poly of country.polygons) {
    if (pointInPolygon(lon, lat, poly)) return true;
  }
  return false;
}

export function findCountryAtLatLon(
  lat: number,
  lon: number,
  countries: CountryData[]
): CountryData | undefined {
  for (const c of countries) {
    if (pointInCountry(lon, lat, c)) return c;
  }
  return undefined;
}

/**
 * Checks if a coordinate is near the ocean (coastal) by sampling 8 offsets ~0.85° around it.
 */
export function isNearCoast(lat: number, lon: number, countries: CountryData[]): boolean {
  const offset = 0.85;
  for (let a = 0; a < 8; a++) {
    const ang = (a * Math.PI) / 4;
    const sLat = Math.max(-89, Math.min(89, lat + Math.sin(ang) * offset));
    let sLon = lon + Math.cos(ang) * offset;
    if (sLon > 180) sLon -= 360;
    if (sLon < -180) sLon += 360;
    if (!findCountryAtLatLon(sLat, sLon, countries)) {
      return true;
    }
  }
  return false;
}

/**
 * Classifies geographic biome for diorama terrain/vegetation coloring.
 */
export function classifyBiome(lat: number, lon: number, countryId?: string): BiomeType {
  if (countryId === 'ATA' || countryId === 'GRL' || lat > 71 || lat < -63) {
    return 'ice';
  }
  // Major desert belts (Sahara, Arabian, Central Asian, Australian Outback, Atacama, SW USA)
  const inSaharaArabia = lat >= 14 && lat <= 33 && lon >= -16 && lon <= 62;
  const inOutback = lat >= -30 && lat <= -19 && lon >= 118 && lon <= 141;
  const inGobi = lat >= 37 && lat <= 45 && lon >= 88 && lon <= 112;
  if (inSaharaArabia || inOutback || inGobi) {
    return 'desert';
  }
  const absLat = Math.abs(lat);
  if (absLat < 16 || (lat >= 50 && lat <= 66)) {
    return 'forest';
  }
  return 'grassland';
}
