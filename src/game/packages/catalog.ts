export type PackageCategory =
  | 'standard'
  | 'express'
  | 'heavy'
  | 'fragile'
  | 'refrigerated'
  | 'premium'
  | 'bulk_freight';

export interface PackageSpec {
  category: PackageCategory;
  label: string;
  capacityUnits: number;
  baseReward: number;
  rewardPer100Km: number;
  unlockStage: number;
  color: string;
}

export const PACKAGE_SPECS: Record<PackageCategory, PackageSpec> = {
  standard: {
    category: 'standard',
    label: 'Standard',
    capacityUnits: 1,
    baseReward: 18,
    rewardPer100Km: 5,
    unlockStage: 1,
    color: '#f59e0b',
  },
  express: {
    category: 'express',
    label: 'Express',
    capacityUnits: 1,
    baseReward: 32,
    rewardPer100Km: 9,
    unlockStage: 1,
    color: '#ef4444',
  },
  heavy: {
    category: 'heavy',
    label: 'Heavy',
    capacityUnits: 3,
    baseReward: 46,
    rewardPer100Km: 11,
    unlockStage: 2,
    color: '#64748b',
  },
  fragile: {
    category: 'fragile',
    label: 'Fragile',
    capacityUnits: 1,
    baseReward: 48,
    rewardPer100Km: 10,
    unlockStage: 2,
    color: '#a855f7',
  },
  refrigerated: {
    category: 'refrigerated',
    label: 'Refrigerated',
    capacityUnits: 2,
    baseReward: 68,
    rewardPer100Km: 14,
    unlockStage: 3,
    color: '#06b6d4',
  },
  premium: {
    category: 'premium',
    label: 'Premium',
    capacityUnits: 1,
    baseReward: 95,
    rewardPer100Km: 20,
    unlockStage: 4,
    color: '#eab308',
  },
  bulk_freight: {
    category: 'bulk_freight',
    label: 'Bulk Freight',
    capacityUnits: 6,
    baseReward: 120,
    rewardPer100Km: 18,
    unlockStage: 4,
    color: '#2563eb',
  },
};

export const PACKAGE_CATEGORIES = Object.keys(PACKAGE_SPECS) as PackageCategory[];
