import type { ModelKey } from '../rendering/AssetLoader';

export type TransportMode = 'road' | 'rail' | 'air' | 'sea' | 'drone';

export type VehicleType =
  | 'motorcycle'
  | 'delivery_van'
  | 'electric_van'
  | 'truck'
  | 'train'
  | 'cargo_aircraft'
  | 'cargo_ship'
  | 'drone';

export interface VehicleSpec {
  type: VehicleType;
  name: string;
  mode: TransportMode;
  cost: number;
  capacity: number;
  speedKmh: number;
  opCostPerTrip: number;
  maintenancePerMin: number;
  maxRangeKm: number;
  unlockStage: number;
  modelKey: ModelKey;
  description: string;
}

export const VEHICLE_SPECS: Record<VehicleType, VehicleSpec> = {
  motorcycle: {
    type: 'motorcycle',
    name: 'Courier Motorcycle',
    mode: 'road',
    cost: 220,
    capacity: 4,
    speedKmh: 95,
    opCostPerTrip: 5,
    maintenancePerMin: 3,
    maxRangeKm: 350,
    unlockStage: 2,
    modelKey: 'vehicle_motorcycle',
    description: 'Nimble express courier for short urban hops.',
  },
  delivery_van: {
    type: 'delivery_van',
    name: 'Delivery Van',
    mode: 'road',
    cost: 380,
    capacity: 10,
    speedKmh: 85,
    opCostPerTrip: 10,
    maintenancePerMin: 4,
    maxRangeKm: 900,
    unlockStage: 1,
    modelKey: 'vehicle_van',
    description: 'Reliable workhorse for local and regional parcel routes.',
  },
  electric_van: {
    type: 'electric_van',
    name: 'Electric Van',
    mode: 'road',
    cost: 620,
    capacity: 12,
    speedKmh: 92,
    opCostPerTrip: 6,
    maintenancePerMin: 3,
    maxRangeKm: 1100,
    unlockStage: 2,
    modelKey: 'vehicle_ev_van',
    description: 'Low energy cost and cleaner urban logistics.',
  },
  truck: {
    type: 'truck',
    name: 'Heavy Truck',
    mode: 'road',
    cost: 1250,
    capacity: 32,
    speedKmh: 78,
    opCostPerTrip: 28,
    maintenancePerMin: 18,
    maxRangeKm: 3200,
    unlockStage: 3,
    modelKey: 'vehicle_truck',
    description: 'High-capacity intercity road freight hauler.',
  },
  train: {
    type: 'train',
    name: 'Freight Train',
    mode: 'rail',
    cost: 3400,
    capacity: 110,
    speedKmh: 120,
    opCostPerTrip: 55,
    maintenancePerMin: 36,
    maxRangeKm: 6500,
    unlockStage: 3,
    modelKey: 'vehicle_train',
    description: 'Massive overland regional freight between rail terminals.',
  },
  cargo_aircraft: {
    type: 'cargo_aircraft',
    name: 'Cargo Aircraft',
    mode: 'air',
    cost: 7500,
    capacity: 65,
    speedKmh: 820,
    opCostPerTrip: 185,
    maintenancePerMin: 85,
    maxRangeKm: 18000,
    unlockStage: 4,
    modelKey: 'vehicle_aircraft',
    description: 'Rapid intercontinental air bridge between airport terminals.',
  },
  cargo_ship: {
    type: 'cargo_ship',
    name: 'Container Ship',
    mode: 'sea',
    cost: 6800,
    capacity: 240,
    speedKmh: 52,
    opCostPerTrip: 140,
    maintenancePerMin: 70,
    maxRangeKm: 22000,
    unlockStage: 5,
    modelKey: 'vehicle_ship',
    description: 'Ultra-high-volume oceanic freight between seaports.',
  },
  drone: {
    type: 'drone',
    name: 'Delivery Drone',
    mode: 'drone',
    cost: 1600,
    capacity: 5,
    speedKmh: 160,
    opCostPerTrip: 4,
    maintenancePerMin: 9,
    maxRangeKm: 450,
    unlockStage: 5,
    modelKey: 'vehicle_drone',
    description: 'Autonomous short-range point-to-point express drone.',
  },
};

export const VEHICLE_LIST = Object.values(VEHICLE_SPECS);
