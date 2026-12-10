export type ResearchTreeId =
  | 'fleet_engineering'
  | 'warehouse_ops'
  | 'network_planning'
  | 'automation'
  | 'air_sea_logistics'
  | 'business_mgmt'
  | 'global_ops';

export interface ResearchNode {
  id: string;
  tree: ResearchTreeId;
  treeLabel: string;
  name: string;
  description: string;
  cost: number;
  minStage: number;
  prereq?: string;
  effect: {
    vehicleSpeedMult?: number;
    vehicleCapBonus?: number;
    sortingRateMult?: number;
    storageMult?: number;
    opCostMult?: number;
    revenueMult?: number;
    autoDispatch?: boolean;
  };
}

export const RESEARCH_NODES: ResearchNode[] = [
  {
    id: 'fleet_1',
    tree: 'fleet_engineering',
    treeLabel: 'Fleet Engineering',
    name: 'Aerodynamic Fairings',
    description: '+15% speed across all road & air vehicles.',
    cost: 450,
    minStage: 1,
    effect: { vehicleSpeedMult: 1.15 },
  },
  {
    id: 'fleet_2',
    tree: 'fleet_engineering',
    treeLabel: 'Fleet Engineering',
    name: 'Modular Cargo Racks',
    description: '+25% cargo capacity on all vehicles.',
    cost: 1200,
    minStage: 2,
    prereq: 'fleet_1',
    effect: { vehicleCapBonus: 0.25 },
  },
  {
    id: 'wh_1',
    tree: 'warehouse_ops',
    treeLabel: 'Warehouse Operations',
    name: 'Barcode Conveyors',
    description: '+35% sorting & dispatch throughput at all facilities.',
    cost: 500,
    minStage: 1,
    effect: { sortingRateMult: 1.35 },
  },
  {
    id: 'wh_2',
    tree: 'warehouse_ops',
    treeLabel: 'Warehouse Operations',
    name: 'High-Bay Shelving',
    description: '+40% storage capacity at all facilities.',
    cost: 1400,
    minStage: 2,
    prereq: 'wh_1',
    effect: { storageMult: 1.4 },
  },
  {
    id: 'net_1',
    tree: 'network_planning',
    treeLabel: 'Network Planning',
    name: 'Dynamic Route Balancing',
    description: '-15% route & facility operating costs.',
    cost: 800,
    minStage: 2,
    effect: { opCostMult: 0.85 },
  },
  {
    id: 'auto_1',
    tree: 'automation',
    treeLabel: 'Automation',
    name: 'Smart Auto-Dispatch',
    description: 'Automatically prioritizes express parcels and balances multi-hop queues.',
    cost: 950,
    minStage: 2,
    effect: { autoDispatch: true, sortingRateMult: 1.15 },
  },
  {
    id: 'air_1',
    tree: 'air_sea_logistics',
    treeLabel: 'Air & Sea Logistics',
    name: 'Containerized Intermodal',
    description: '+25% speed & +20% capacity for air, rail & sea freight.',
    cost: 3200,
    minStage: 4,
    effect: { vehicleSpeedMult: 1.15, vehicleCapBonus: 0.2 },
  },
  {
    id: 'biz_1',
    tree: 'business_mgmt',
    treeLabel: 'Business Management',
    name: 'Enterprise SLA Contracts',
    description: '+18% delivery revenue from all parcel categories.',
    cost: 1800,
    minStage: 3,
    effect: { revenueMult: 1.18 },
  },
  {
    id: 'global_1',
    tree: 'global_ops',
    treeLabel: 'Global Operations',
    name: 'Automated Customs Clearance',
    description: '+25% international delivery revenue & -15% operating costs.',
    cost: 5200,
    minStage: 4,
    prereq: 'biz_1',
    effect: { revenueMult: 1.25, opCostMult: 0.85 },
  },
];

export interface ResearchModifiers {
  vehicleSpeedMult: number;
  vehicleCapMult: number;
  sortingRateMult: number;
  storageMult: number;
  opCostMult: number;
  revenueMult: number;
}

export function computeResearchModifiers(unlockedIds: string[]): ResearchModifiers {
  const mods: ResearchModifiers = {
    vehicleSpeedMult: 1,
    vehicleCapMult: 1,
    sortingRateMult: 1,
    storageMult: 1,
    opCostMult: 1,
    revenueMult: 1,
  };
  const set = new Set(unlockedIds);
  for (const node of RESEARCH_NODES) {
    if (!set.has(node.id)) continue;
    if (node.effect.vehicleSpeedMult) mods.vehicleSpeedMult *= node.effect.vehicleSpeedMult;
    if (node.effect.vehicleCapBonus) mods.vehicleCapMult += node.effect.vehicleCapBonus;
    if (node.effect.sortingRateMult) mods.sortingRateMult *= node.effect.sortingRateMult;
    if (node.effect.storageMult) mods.storageMult *= node.effect.storageMult;
    if (node.effect.opCostMult) mods.opCostMult *= node.effect.opCostMult;
    if (node.effect.revenueMult) mods.revenueMult *= node.effect.revenueMult;
  }
  return mods;
}
