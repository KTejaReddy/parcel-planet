export type ContractConditionType = 'deliveries' | 'express_deliveries' | 'facilities' | 'countries';

export interface Contract {
  id: string;
  title: string;
  description: string;
  conditionType?: ContractConditionType;
  targetDeliveries: number;
  progressDeliveries: number;
  rewardCash: number;
  completed: boolean;
  claimed: boolean;
  minStage: number;
}

export type WorldEventType =
  | 'festival'
  | 'severe_rain'
  | 'snowfall'
  | 'traffic_congestion'
  | 'airport_disruption'
  | 'emergency_contract';

export interface ActiveWorldEvent {
  id: string;
  type: WorldEventType;
  title: string;
  description: string;
  remainingSec: number;
  demandMult: number;
  roadSpeedMult: number;
  airSpeedMult: number;
  rewardMult: number;
}

export const INITIAL_CONTRACTS: Contract[] = [
  {
    id: 'c_first_route',
    title: 'First Mile Express',
    description: 'Deliver 15 parcels across your initial UK network.',
    conditionType: 'deliveries',
    targetDeliveries: 15,
    progressDeliveries: 0,
    rewardCash: 650,
    completed: false,
    claimed: false,
    minStage: 1,
  },
  {
    id: 'c_express_rush',
    title: 'Priority Express Challenge',
    description: 'Deliver 20 high-priority Express parcels.',
    conditionType: 'express_deliveries',
    targetDeliveries: 20,
    progressDeliveries: 0,
    rewardCash: 1200,
    completed: false,
    claimed: false,
    minStage: 1,
  },
  {
    id: 'c_regional_hubs',
    title: 'Regional Network Builder',
    description: 'Construct and operate 4 logistics facilities.',
    conditionType: 'facilities',
    targetDeliveries: 4,
    progressDeliveries: 2,
    rewardCash: 1600,
    completed: false,
    claimed: false,
    minStage: 2,
  },
  {
    id: 'c_city_scale',
    title: 'High-Volume Backbone',
    description: 'Complete 120 total parcel deliveries.',
    conditionType: 'deliveries',
    targetDeliveries: 120,
    progressDeliveries: 0,
    rewardCash: 2800,
    completed: false,
    claimed: false,
    minStage: 2,
  },
  {
    id: 'c_cross_channel',
    title: 'International Gateway',
    description: 'Expand operations into 2 or more countries.',
    conditionType: 'countries',
    targetDeliveries: 2,
    progressDeliveries: 1,
    rewardCash: 4500,
    completed: false,
    claimed: false,
    minStage: 3,
  },
  {
    id: 'c_global_titan',
    title: 'Planetary Network',
    description: 'Complete 1,000 total parcel deliveries.',
    conditionType: 'deliveries',
    targetDeliveries: 1000,
    progressDeliveries: 0,
    rewardCash: 24000,
    completed: false,
    claimed: false,
    minStage: 5,
  },
];

export const EVENT_TEMPLATES: Array<Omit<ActiveWorldEvent, 'id' | 'remainingSec'>> = [
  {
    type: 'festival',
    title: 'Global Shopping Festival',
    description: '+45% parcel demand and +15% delivery rewards!',
    demandMult: 1.45,
    roadSpeedMult: 1.0,
    airSpeedMult: 1.0,
    rewardMult: 1.15,
  },
  {
    type: 'severe_rain',
    title: 'Heavy Monsoon Rain',
    description: 'Road vehicle speeds reduced by 20%.',
    demandMult: 1.0,
    roadSpeedMult: 0.8,
    airSpeedMult: 0.95,
    rewardMult: 1.0,
  },
  {
    type: 'traffic_congestion',
    title: 'Peak Urban Congestion',
    description: 'Road speeds -15%, express demand +20%.',
    demandMult: 1.2,
    roadSpeedMult: 0.85,
    airSpeedMult: 1.0,
    rewardMult: 1.05,
  },
  {
    type: 'airport_disruption',
    title: 'High-Altitude Jetstream',
    description: 'Air cargo transit times +20% slower.',
    demandMult: 1.0,
    roadSpeedMult: 1.0,
    airSpeedMult: 0.8,
    rewardMult: 1.0,
  },
  {
    type: 'emergency_contract',
    title: 'Priority Medical Supply Surge',
    description: '+35% delivery rewards across all routes!',
    demandMult: 1.25,
    roadSpeedMult: 1.05,
    airSpeedMult: 1.05,
    rewardMult: 1.35,
  },
];
