export interface LatLon {
  lat: number;
  lon: number;
}

export type Ring = [number, number][]; // [lon, lat][]
export type PolygonCoords = Ring[]; // [outerRing, ...holeRings]

export interface CountryData {
  id: string;
  name: string;
  fullName: string;
  continent: string;
  subregion: string;
  population: number;
  gdpMd: number;
  bbox: [number, number, number, number]; // [minLon, minLat, maxLon, maxLat]
  centroid: [number, number]; // [lon, lat]
  polygons: PolygonCoords[];
}

export interface CityData {
  id: string;
  name: string;
  countryId: string;
  countryName: string;
  continent: string;
  lat: number;
  lon: number;
  population: number;
  isCapital: boolean;
  isCoastal?: boolean;
}

export interface MountainPeak {
  name: string;
  lon: number;
  lat: number;
  elevation: number;
}

export interface RiverSegment {
  name: string;
  coords: [number, number][]; // [lon, lat][]
}

export type BiomeType = 'ice' | 'desert' | 'forest' | 'grassland' | 'highland';
