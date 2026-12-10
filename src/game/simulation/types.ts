import type { FacilityType } from '../facilities/catalog';
import type { PackageCategory } from '../packages/catalog';
import type { ActiveWorldEvent, Contract } from '../progression/contracts';
import type { TransportMode, VehicleType } from '../vehicles/catalog';

export type ParcelState =
  | 'at_depot'
  | 'sorting'
  | 'in_transit'
  | 'awaiting_transfer'
  | 'delivered'
  | 'delayed';

export interface ParcelItem {
  id: string;
  category: PackageCategory;
  originCityId: string;
  destCityId: string;
  reward: number;
  capacityUnits: number;
  state?: ParcelState;
  createdAtSec?: number;
  deadlineSec?: number;
  sortRemainingSec?: number;
}

export interface FacilityInstance {
  id: string;
  type: FacilityType;
  name: string;
  cityId: string;
  cityName: string;
  countryId: string;
  lat: number;
  lon: number;
  level: number;
  queue: ParcelItem[];
  deliveredHere: number;
  sortedTotal: number;
  revenueGenerated?: number;
}

export interface LogisticsRoute {
  id: string;
  name: string;
  fromFacilityId: string;
  toFacilityId: string;
  mode: TransportMode;
  distanceKm: number;
  paused: boolean;
  deliveredCount: number;
  revenueEarned: number;
  fuelCost?: number;
  utilizationPct?: number;
}

export interface VehicleInstance {
  id: string;
  type: VehicleType;
  name: string;
  level: number;
  assignedRouteId: string | null;
  progress: number; // 0..1 along route
  direction: 1 | -1;
  cargo: ParcelItem[];
  status: 'idle' | 'en_route';
  totalDeliveries: number;
  totalTrips: number;
  revenueGenerated?: number;
  fuelSpent?: number;
  maintenanceSpent?: number;
}

export interface AlertItem {
  id: string;
  severity: 'info' | 'warning' | 'danger';
  title: string;
  detail: string;
}

export interface EconomyStats {
  totalRevenue: number;
  totalExpenses: number;
  fuelAndEnergyCost?: number;
  maintenanceCost?: number;
  facilityOperatingCost?: number;
  customsCost?: number;
  revenuePerMin: number;
  expensePerMin: number;
  netProfitPerMin: number;
  totalDeliveries: number;
  expressDeliveries?: number;
}

export interface FinancialSnapshot {
  simTimeSec: number;
  cash: number;
  revenuePerMin: number;
  expensePerMin: number;
}

export interface ParcelLifecycleStats {
  waiting: number;
  sorting: number;
  inTransit: number;
  awaitingTransfer: number;
  delayed: number;
  failed: number;
  delivered: number;
}

export interface OfflineReport {
  elapsedSec: number;
  cappedSec: number;
  deliveries: number;
  revenue: number;
  expenses: number;
  netProfit: number;
  notes: string[];
}

export interface GameStateData {
  saveVersion: number;
  lastSavedAt: number;
  simTimeSec: number;
  simSpeed: 0 | 1 | 2 | 4;
  cash: number;
  companyName: string;
  companyStage: number;
  reputation: number;
  prestigeLevel: number;
  prestigeMultiplier: number;
  tutorialStep: number; // 0..6, 99 = completed/skipped
  unlockedCountryIds: string[];
  unlockedResearchIds: string[];
  cityGrowth: Record<string, number>;
  facilities: FacilityInstance[];
  routes: LogisticsRoute[];
  vehicles: VehicleInstance[];
  contracts: Contract[];
  activeEvent: ActiveWorldEvent | null;
  economy: EconomyStats;
  lifecycle: ParcelLifecycleStats;
  financialHistory?: FinancialSnapshot[];
  alerts: AlertItem[];
}
