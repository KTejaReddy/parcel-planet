import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  classifyBiome,
  EARTH_RADIUS,
  findCountryAtLatLon,
  haversineKm,
  isNearCoast,
  latLonToVector3,
  vector3ToLatLon,
} from '../../src/game/geography/projection';
import type { CityData, CountryData, RiverSegment } from '../../src/game/geography/types';

const countriesPath = path.resolve(process.cwd(), 'public/assets/geo/countries.json');
const citiesPath = path.resolve(process.cwd(), 'public/assets/geo/cities.json');
const riversPath = path.resolve(process.cwd(), 'public/assets/geo/rivers.json');

const countries: CountryData[] = JSON.parse(fs.readFileSync(countriesPath, 'utf-8'));
const cities: CityData[] = JSON.parse(fs.readFileSync(citiesPath, 'utf-8'));
const rivers: RiverSegment[] = JSON.parse(fs.readFileSync(riversPath, 'utf-8'));

describe('Geography & Spherical Projection Audit', () => {
  it('loads real Natural Earth countries across all 7 continents', () => {
    expect(countries.length).toBeGreaterThan(200);
    const continents = new Set(countries.map((c) => c.continent));
    for (const cont of [
      'Asia',
      'Europe',
      'Africa',
      'North America',
      'South America',
      'Oceania',
      'Antarctica',
    ]) {
      expect(continents.has(cont)).toBe(true);
    }
  });

  it('round-trips lat/lon to 3D sphere coordinates accurately', () => {
    const samples = [
      { lat: 28.6139, lon: 77.209 }, // New Delhi
      { lat: 35.6762, lon: 139.6503 }, // Tokyo
      { lat: 51.5074, lon: -0.1278 }, // London
      { lat: -15.7975, lon: -47.8919 }, // Brasilia
      { lat: -41.2865, lon: 174.7762 }, // Wellington
    ];
    for (const s of samples) {
      const vec = latLonToVector3(s.lat, s.lon, EARTH_RADIUS);
      expect(vec.length()).toBeCloseTo(EARTH_RADIUS, 4);
      const back = vector3ToLatLon(vec);
      expect(back.lat).toBeCloseTo(s.lat, 3);
      expect(back.lon).toBeCloseTo(s.lon, 3);
    }
  });

  it('identifies key landmark countries by real coordinates', () => {
    expect(findCountryAtLatLon(21.0, 78.0, countries)?.id).toBe('IND');
    expect(findCountryAtLatLon(36.2, 138.2, countries)?.id).toBe('JPN');
    expect(findCountryAtLatLon(52.5, -1.5, countries)?.id).toBe('GBR');
    expect(findCountryAtLatLon(-14.2, -51.9, countries)?.id).toBe('BRA');
    expect(findCountryAtLatLon(-41.5, 173.0, countries)?.id).toBe('NZL');
  });

  it('computes accurate Haversine distances', () => {
    const london = { lat: 51.5074, lon: -0.1278 };
    const birmingham = { lat: 52.4862, lon: -1.8904 };
    const dist = haversineKm(london, birmingham);
    expect(dist).toBeGreaterThan(150);
    expect(dist).toBeLessThan(185);
  });

  it('distinguishes coastal vs deep inland cities', () => {
    // Mumbai is coastal, Moscow is deep inland
    expect(isNearCoast(19.076, 72.8777, countries)).toBe(true);
    expect(isNearCoast(55.7558, 37.6173, countries)).toBe(false);
  });

  it('classifies major world biomes accurately', () => {
    expect(classifyBiome(-80, 0, 'ATA')).toBe('ice');
    expect(classifyBiome(23, 15, 'DZA')).toBe('desert');
    expect(classifyBiome(0, -60, 'BRA')).toBe('forest');
  });

  it('includes real populated places and river hydrography', () => {
    expect(cities.length).toBeGreaterThan(300);
    expect(rivers.length).toBeGreaterThan(5);
    const london = cities.find((c) => c.id === 'gbr-london');
    expect(london).toBeDefined();
    expect(london!.lat).toBeCloseTo(51.5, 0);
  });
});
