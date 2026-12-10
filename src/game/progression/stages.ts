export interface ProgressionStage {
  stage: number;
  title: string;
  unlockFocus: string;
  goal: string;
  requiredDeliveries: number;
  requiredRevenue: number;
  requiredFacilities: number;
  requiredCountries: number;
}

export const PROGRESSION_STAGES: ProgressionStage[] = [
  {
    stage: 1,
    title: 'Local Courier',
    unlockFocus: 'Local depots, delivery vans, standard & express parcels',
    goal: 'Build your first route and complete 15 deliveries.',
    requiredDeliveries: 0,
    requiredRevenue: 0,
    requiredFacilities: 1,
    requiredCountries: 1,
  },
  {
    stage: 2,
    title: 'City Network',
    unlockFocus: 'Regional warehouses, sorting centres, motorcycles & electric vans',
    goal: 'Serve multiple cities and reach 15 deliveries.',
    requiredDeliveries: 15,
    requiredRevenue: 800,
    requiredFacilities: 2,
    requiredCountries: 1,
  },
  {
    stage: 3,
    title: 'National Network',
    unlockFocus: 'Heavy trucks, rail terminals, distribution hubs',
    goal: 'Connect major cities across the nation (65 deliveries).',
    requiredDeliveries: 65,
    requiredRevenue: 4500,
    requiredFacilities: 4,
    requiredCountries: 1,
  },
  {
    stage: 4,
    title: 'International Logistics',
    unlockFocus: 'Airports, cargo aircraft, seaports & cross-border hubs',
    goal: 'Expand into 2+ countries and complete 180 deliveries.',
    requiredDeliveries: 180,
    requiredRevenue: 18000,
    requiredFacilities: 6,
    requiredCountries: 2,
  },
  {
    stage: 5,
    title: 'Global Corporation',
    unlockFocus: 'Container ships, delivery drones & mega logistics centres',
    goal: 'Operate across 4+ countries and 450 deliveries.',
    requiredDeliveries: 450,
    requiredRevenue: 60000,
    requiredFacilities: 9,
    requiredCountries: 4,
  },
  {
    stage: 6,
    title: 'Global Dominance',
    unlockFocus: 'Worldwide autonomous optimization & prestige',
    goal: 'Scale your autonomous planet-wide network indefinitely.',
    requiredDeliveries: 1000,
    requiredRevenue: 180000,
    requiredFacilities: 12,
    requiredCountries: 6,
  },
];

export function computeStageForStats(
  deliveries: number,
  totalRevenue: number,
  facilityCount: number,
  countryCount: number
): number {
  let current = 1;
  for (const s of PROGRESSION_STAGES) {
    if (
      deliveries >= s.requiredDeliveries &&
      totalRevenue >= s.requiredRevenue &&
      facilityCount >= s.requiredFacilities &&
      countryCount >= s.requiredCountries
    ) {
      current = s.stage;
    }
  }
  return current;
}
