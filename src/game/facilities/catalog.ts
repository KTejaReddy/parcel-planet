import type { ModelKey } from '../rendering/AssetLoader';

export type FacilityType =
  | 'local_depot'
  | 'regional_warehouse'
  | 'sorting_centre'
  | 'distribution_hub'
  | 'airport_terminal'
  | 'seaport_terminal'
  | 'rail_terminal'
  | 'mega_centre';

export interface FacilitySpec {
  type: FacilityType;
  name: string;
  role: string;
  buildCost: number;
  upgradeBaseCost: number;
  opCostPerMin: number;
  storageCapacity: number;
  sortingRatePerMin: number;
  maxConnections: number;
  requiresCoast: boolean;
  unlockStage: number;
  supportedModes: Array<'road' | 'rail' | 'air' | 'sea' | 'drone'>;
  modelKey: ModelKey;
  color: string;
}

export const FACILITY_SPECS: Record<FacilityType, FacilitySpec> = {
  local_depot: {
    type: 'local_depot',
    name: 'Local Depot',
    role: 'Collects and dispatches local parcels',
    buildCost: 450,
    upgradeBaseCost: 350,
    opCostPerMin: 9,
    storageCapacity: 40,
    sortingRatePerMin: 24,
    maxConnections: 3,
    requiresCoast: false,
    unlockStage: 1,
    supportedModes: ['road', 'drone'],
    modelKey: 'facility_local_depot',
    color: '#f57c24',
  },
  regional_warehouse: {
    type: 'regional_warehouse',
    name: 'Regional Warehouse',
    role: 'Connects several cities with higher storage',
    buildCost: 1400,
    upgradeBaseCost: 950,
    opCostPerMin: 42,
    storageCapacity: 120,
    sortingRatePerMin: 48,
    maxConnections: 6,
    requiresCoast: false,
    unlockStage: 2,
    supportedModes: ['road', 'drone'],
    modelKey: 'facility_regional_warehouse',
    color: '#2b82e3',
  },
  sorting_centre: {
    type: 'sorting_centre',
    name: 'Sorting Centre',
    role: 'Rapidly sorts packages by destination route',
    buildCost: 2200,
    upgradeBaseCost: 1400,
    opCostPerMin: 60,
    storageCapacity: 180,
    sortingRatePerMin: 110,
    maxConnections: 8,
    requiresCoast: false,
    unlockStage: 2,
    supportedModes: ['road', 'rail', 'drone'],
    modelKey: 'facility_sorting_centre',
    color: '#19a99e',
  },
  distribution_hub: {
    type: 'distribution_hub',
    name: 'Distribution Hub',
    role: 'Transfers packages between transport modes',
    buildCost: 3600,
    upgradeBaseCost: 2200,
    opCostPerMin: 95,
    storageCapacity: 280,
    sortingRatePerMin: 140,
    maxConnections: 10,
    requiresCoast: false,
    unlockStage: 3,
    supportedModes: ['road', 'rail', 'air', 'drone'],
    modelKey: 'facility_distribution_hub',
    color: '#6366f1',
  },
  rail_terminal: {
    type: 'rail_terminal',
    name: 'Rail Terminal',
    role: 'Moves high-volume regional freight by rail',
    buildCost: 3200,
    upgradeBaseCost: 2000,
    opCostPerMin: 82,
    storageCapacity: 260,
    sortingRatePerMin: 95,
    maxConnections: 6,
    requiresCoast: false,
    unlockStage: 3,
    supportedModes: ['road', 'rail'],
    modelKey: 'facility_rail_terminal',
    color: '#0d9488',
  },
  airport_terminal: {
    type: 'airport_terminal',
    name: 'Airport Cargo Terminal',
    role: 'Handles fast international air freight',
    buildCost: 6800,
    upgradeBaseCost: 4200,
    opCostPerMin: 180,
    storageCapacity: 320,
    sortingRatePerMin: 160,
    maxConnections: 10,
    requiresCoast: false,
    unlockStage: 4,
    supportedModes: ['road', 'air', 'drone'],
    modelKey: 'facility_airport_terminal',
    color: '#0284c7',
  },
  seaport_terminal: {
    type: 'seaport_terminal',
    name: 'Seaport Terminal',
    role: 'Handles massive container & bulk shipping',
    buildCost: 5800,
    upgradeBaseCost: 3600,
    opCostPerMin: 150,
    storageCapacity: 520,
    sortingRatePerMin: 130,
    maxConnections: 8,
    requiresCoast: true,
    unlockStage: 4,
    supportedModes: ['road', 'rail', 'sea'],
    modelKey: 'facility_seaport_terminal',
    color: '#2563eb',
  },
  mega_centre: {
    type: 'mega_centre',
    name: 'Mega Logistics Centre',
    role: 'Late-game high-throughput global nexus',
    buildCost: 16000,
    upgradeBaseCost: 9000,
    opCostPerMin: 340,
    storageCapacity: 1100,
    sortingRatePerMin: 420,
    maxConnections: 18,
    requiresCoast: false,
    unlockStage: 5,
    supportedModes: ['road', 'rail', 'air', 'sea', 'drone'],
    modelKey: 'facility_mega_centre',
    color: '#eab308',
  },
};

export const FACILITY_LIST = Object.values(FACILITY_SPECS);
