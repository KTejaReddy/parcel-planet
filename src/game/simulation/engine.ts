import { FACILITY_SPECS, type FacilityType } from '../facilities/catalog';
import { haversineKm } from '../geography/projection';
import type { CityData, CountryData } from '../geography/types';
import { PACKAGE_SPECS, type PackageCategory } from '../packages/catalog';
import { EVENT_TEMPLATES, INITIAL_CONTRACTS } from '../progression/contracts';
import { computeResearchModifiers, RESEARCH_NODES } from '../progression/research';
import { computeStageForStats } from '../progression/stages';
import { VEHICLE_SPECS, type TransportMode, type VehicleType } from '../vehicles/catalog';
import type {
  AlertItem,
  FacilityInstance,
  GameStateData,
  LogisticsRoute,
  OfflineReport,
  ParcelItem,
  VehicleInstance,
} from './types';

export const SAVE_VERSION = 1;
const MAX_OFFLINE_SEC = 8 * 3600; // 8 hours cap

let uidCounter = 1;
export function nextId(prefix: string): string {
  uidCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${uidCounter}`;
}

export function createInitialGameState(cities: CityData[]): GameStateData {
  // Starter country: United Kingdom (compact, recognizable, London + Birmingham + Manchester)
  const london = cities.find((c) => c.id === 'gbr-london') ?? cities[0];
  const birmingham =
    cities.find((c) => c.id === 'gbr-birmingham') ??
    cities.find((c) => c.countryId === london.countryId && c.id !== london.id) ??
    cities[1];

  const londonDepot: FacilityInstance = {
    id: 'fac_starter_london',
    type: 'local_depot',
    name: `${london.name} Depot`,
    cityId: london.id,
    cityName: london.name,
    countryId: london.countryId,
    lat: london.lat,
    lon: london.lon,
    level: 1,
    queue: [],
    deliveredHere: 0,
    sortedTotal: 0,
  };

  const birmDepot: FacilityInstance = {
    id: 'fac_starter_birm',
    type: 'local_depot',
    name: `${birmingham.name} Depot`,
    cityId: birmingham.id,
    cityName: birmingham.name,
    countryId: birmingham.countryId,
    lat: birmingham.lat,
    lon: birmingham.lon,
    level: 1,
    queue: [],
    deliveredHere: 0,
    sortedTotal: 0,
  };

  // Seed a few initial waiting parcels so the player immediately sees live demand
  londonDepot.queue.push(
    {
      id: nextId('pkg'),
      category: 'standard',
      originCityId: london.id,
      destCityId: birmingham.id,
      reward: 32,
      capacityUnits: 1,
    },
    {
      id: nextId('pkg'),
      category: 'express',
      originCityId: london.id,
      destCityId: birmingham.id,
      reward: 54,
      capacityUnits: 1,
    }
  );

  const van1: VehicleInstance = {
    id: 'veh_starter_1',
    type: 'delivery_van',
    name: 'Van #1',
    level: 1,
    assignedRouteId: null,
    progress: 0,
    direction: 1,
    cargo: [],
    status: 'idle',
    totalDeliveries: 0,
    totalTrips: 0,
  };

  const van2: VehicleInstance = {
    id: 'veh_starter_2',
    type: 'delivery_van',
    name: 'Van #2',
    level: 1,
    assignedRouteId: null,
    progress: 0,
    direction: 1,
    cargo: [],
    status: 'idle',
    totalDeliveries: 0,
    totalTrips: 0,
  };

  return {
    saveVersion: SAVE_VERSION,
    lastSavedAt: Date.now(),
    simTimeSec: 0,
    simSpeed: 1,
    cash: 2500,
    companyName: 'Parcel Planet Logistics',
    companyStage: 1,
    reputation: 50,
    prestigeLevel: 0,
    prestigeMultiplier: 1,
    tutorialStep: 0,
    unlockedCountryIds: [london.countryId],
    unlockedResearchIds: [],
    cityGrowth: { [london.id]: 1, [birmingham.id]: 1 },
    facilities: [londonDepot, birmDepot],
    routes: [],
    vehicles: [van1, van2],
    contracts: INITIAL_CONTRACTS.map((c) => ({ ...c })),
    activeEvent: null,
    economy: {
      totalRevenue: 0,
      totalExpenses: 0,
      fuelAndEnergyCost: 0,
      maintenanceCost: 0,
      facilityOperatingCost: 0,
      customsCost: 0,
      revenuePerMin: 0,
      expensePerMin: 0,
      netProfitPerMin: 0,
      totalDeliveries: 0,
      expressDeliveries: 0,
    },
    financialHistory: [{ simTimeSec: 0, cash: 2500, revenuePerMin: 0, expensePerMin: 0 }],
    lifecycle: {
      waiting: 2,
      sorting: 0,
      inTransit: 0,
      awaitingTransfer: 0,
      delayed: 0,
      failed: 0,
      delivered: 0,
    },
    alerts: [],
  };
}

export function getFacilityCapacity(fac: FacilityInstance, storageMult: number): number {
  const spec = FACILITY_SPECS[fac.type];
  return Math.round(spec.storageCapacity * (1 + (fac.level - 1) * 0.45) * storageMult);
}

export function getFacilityUsedUnits(fac: FacilityInstance): number {
  return fac.queue.reduce((sum, p) => sum + p.capacityUnits, 0);
}

export function getVehicleCapacity(veh: VehicleInstance, capMult: number): number {
  const spec = VEHICLE_SPECS[veh.type];
  return Math.max(1, Math.round(spec.capacity * (1 + (veh.level - 1) * 0.25) * capMult));
}

export function validateFacilityPlacement(
  state: GameStateData,
  type: FacilityType,
  city: CityData
): { ok: boolean; reason?: string } {
  const spec = FACILITY_SPECS[type];
  if (state.companyStage < spec.unlockStage) {
    return { ok: false, reason: `Requires Stage ${spec.unlockStage}` };
  }
  if (state.cash < spec.buildCost) {
    return { ok: false, reason: `Need $${spec.buildCost.toLocaleString()}` };
  }
  if (spec.requiresCoast && !city.isCoastal) {
    return { ok: false, reason: 'Seaport requires a coastal city' };
  }
  const duplicate = state.facilities.find((f) => f.cityId === city.id && f.type === type);
  if (duplicate) {
    return { ok: false, reason: `${city.name} already has a ${spec.name}` };
  }
  return { ok: true };
}

export function validateRouteCreation(
  state: GameStateData,
  fromId: string,
  toId: string,
  mode: TransportMode
): { ok: boolean; reason?: string; distanceKm?: number } {
  if (fromId === toId) return { ok: false, reason: 'Origin and destination must differ' };
  const from = state.facilities.find((f) => f.id === fromId);
  const to = state.facilities.find((f) => f.id === toId);
  if (!from || !to) return { ok: false, reason: 'Invalid facility' };

  const fromSpec = FACILITY_SPECS[from.type];
  const toSpec = FACILITY_SPECS[to.type];
  if (!fromSpec.supportedModes.includes(mode) || !toSpec.supportedModes.includes(mode)) {
    return { ok: false, reason: `Both facilities must support ${mode.toUpperCase()} mode` };
  }

  const existing = state.routes.find(
    (r) =>
      r.mode === mode &&
      ((r.fromFacilityId === fromId && r.toFacilityId === toId) ||
        (r.fromFacilityId === toId && r.toFacilityId === fromId))
  );
  if (existing) {
    return { ok: false, reason: 'A route of this mode already connects these facilities' };
  }

  const dist = Math.max(40, Math.round(haversineKm({ lat: from.lat, lon: from.lon }, { lat: to.lat, lon: to.lon })));
  if (mode === 'road' && dist > 4200) {
    return { ok: false, reason: 'Road routes cannot exceed 4,200 km' };
  }
  if (mode === 'rail' && dist > 6500) {
    return { ok: false, reason: 'Rail routes cannot exceed 6,500 km' };
  }
  if (mode === 'drone' && dist > 550) {
    return { ok: false, reason: 'Drone routes are limited to 550 km' };
  }

  return { ok: true, distanceKm: dist };
}

/**
 * BFS over active routes to find the next hop facility from `startFacId` toward any facility in `destCityId`.
 */
function findNextHop(
  startFacId: string,
  destCityId: string,
  facilities: FacilityInstance[],
  routes: LogisticsRoute[]
): string | null {
  const facById = new Map(facilities.map((f) => [f.id, f]));
  const startFac = facById.get(startFacId);
  if (!startFac) return null;
  if (startFac.cityId === destCityId) return startFacId;

  const adj = new Map<string, string[]>();
  for (const r of routes) {
    if (r.paused) continue;
    if (!adj.has(r.fromFacilityId)) adj.set(r.fromFacilityId, []);
    if (!adj.has(r.toFacilityId)) adj.set(r.toFacilityId, []);
    adj.get(r.fromFacilityId)!.push(r.toFacilityId);
    adj.get(r.toFacilityId)!.push(r.fromFacilityId);
  }

  const visited = new Set<string>([startFacId]);
  const parent = new Map<string, string>();
  const queue: string[] = [startFacId];

  while (queue.length > 0) {
    const curr = queue.shift()!;
    const neighbors = adj.get(curr) ?? [];
    for (const next of neighbors) {
      if (visited.has(next)) continue;
      visited.add(next);
      parent.set(next, curr);
      const nextFac = facById.get(next);
      if (nextFac && nextFac.cityId === destCityId) {
        // Backtrack to find immediate neighbor of startFacId
        let step = next;
        while (parent.get(step) && parent.get(step) !== startFacId) {
          step = parent.get(step)!;
        }
        return step;
      }
      queue.push(next);
    }
  }
  return null;
}

function choosePackageCategory(stage: number, randVal: number): PackageCategory {
  const available = (Object.keys(PACKAGE_SPECS) as PackageCategory[]).filter(
    (k) => PACKAGE_SPECS[k].unlockStage <= stage
  );
  const idx = Math.min(available.length - 1, Math.floor(randVal * available.length));
  return available[idx];
}

/**
 * Advances the simulation deterministically by `dtSec` seconds.
 * Returns a new state object (purely functional for Zustand & unit tests).
 */
export function stepSimulation(
  prev: GameStateData,
  dtSec: number,
  cities: CityData[]
): GameStateData {
  if (dtSec <= 0 || prev.simSpeed === 0) return prev;
  const effDt = dtSec * prev.simSpeed;
  const mods = computeResearchModifiers(prev.unlockedResearchIds);

  // Clone mutable collections shallowly
  const facilities: FacilityInstance[] = prev.facilities.map((f) => ({
    ...f,
    queue: [...f.queue],
  }));
  const routes: LogisticsRoute[] = prev.routes.map((r) => ({ ...r }));
  const vehicles: VehicleInstance[] = prev.vehicles.map((v) => ({
    ...v,
    cargo: [...v.cargo],
  }));

  const facById = new Map(facilities.map((f) => [f.id, f]));
  const routeById = new Map(routes.map((r) => [r.id, r]));

  let cash = prev.cash;
  let stepRevenue = 0;
  let stepExpenses = 0;
  let stepFuelCost = 0;
  let stepMaintCost = 0;
  let stepFacCost = 0;
  let stepCustomsCost = 0;
  let stepDeliveries = 0;
  let stepExpressDeliveries = 0;
  let stepFailed = 0;
  let reputation = typeof prev.reputation === 'number' ? prev.reputation : 50;
  const prestigeMult = prev.prestigeMultiplier || 1;
  const hasAutoCustoms = prev.unlockedResearchIds.includes('global_1');

  // Event timer & occasional deterministic event trigger
  let activeEvent = prev.activeEvent ? { ...prev.activeEvent } : null;
  if (activeEvent) {
    activeEvent.remainingSec -= effDt;
    if (activeEvent.remainingSec <= 0) activeEvent = null;
  } else if (prev.simTimeSec > 90 && Math.floor(prev.simTimeSec / 180) !== Math.floor((prev.simTimeSec + effDt) / 180)) {
    const idx = Math.floor(prev.simTimeSec) % EVENT_TEMPLATES.length;
    const tpl = EVENT_TEMPLATES[idx];
    activeEvent = { ...tpl, id: nextId('evt'), remainingSec: 75 };
  }

  const repBonus = 1 + Math.max(0, reputation - 50) * 0.004;
  const demandMult = (activeEvent?.demandMult ?? 1) * (1 + Math.max(0, reputation - 50) * 0.005);
  const rewardMult = (activeEvent?.rewardMult ?? 1) * mods.revenueMult * prestigeMult * repBonus;
  const newSimTime = prev.simTimeSec + effDt;

  // 1. Bounded package demand generation at each facility
  const genTickPrev = Math.floor(prev.simTimeSec / 3.2);
  const genTickNow = Math.floor(newSimTime / 3.2);
  if (genTickNow > genTickPrev && facilities.length >= 2) {
    for (let i = 0; i < facilities.length; i++) {
      const origin = facilities[i];
      const cap = getFacilityCapacity(origin, mods.storageMult);
      const used = getFacilityUsedUnits(origin);
      if (used >= cap * 0.9) continue;

      const destCandidates = facilities.filter((f) => f.cityId !== origin.cityId);
      if (destCandidates.length === 0) continue;
      const destIdx = (genTickNow + i * 7) % destCandidates.length;
      const dest = destCandidates[destIdx];

      const pseudoRand = ((genTickNow * 31 + i * 17) % 100) / 100;
      const category = choosePackageCategory(prev.companyStage, pseudoRand);
      const spec = PACKAGE_SPECS[category];
      if (used + spec.capacityUnits > cap) continue;

      const distKm = Math.max(
        50,
        haversineKm({ lat: origin.lat, lon: origin.lon }, { lat: dest.lat, lon: dest.lon })
      );
      const reward = Math.round((spec.baseReward + (distKm / 100) * spec.rewardPer100Km) * rewardMult);
      const sortDuration = Math.max(
        0.5,
        (60 / (FACILITY_SPECS[origin.type].sortingRatePerMin * mods.sortingRateMult)) * 1.2
      );
      const deadline = newSimTime + (category === 'express' ? 140 : 320);

      const count = demandMult > 1.3 ? 2 : 1;
      for (let c = 0; c < count; c++) {
        if (getFacilityUsedUnits(origin) + spec.capacityUnits <= cap) {
          origin.queue.push({
            id: nextId('pkg'),
            category,
            originCityId: origin.cityId,
            destCityId: dest.cityId,
            reward,
            capacityUnits: spec.capacityUnits,
            state: 'sorting',
            createdAtSec: newSimTime,
            deadlineSec: deadline,
            sortRemainingSec: sortDuration,
          });
        }
      }
    }
  }

  // 2. Facility operating costs & parcel sorting/deadline progression
  for (const fac of facilities) {
    const spec = FACILITY_SPECS[fac.type];
    const cost = ((spec.opCostPerMin * (1 + (fac.level - 1) * 0.3)) / 60) * effDt * mods.opCostMult;
    stepExpenses += cost;
    stepFacCost += cost;

    const nextQueue: ParcelItem[] = [];
    for (const pkg of fac.queue) {
      let sortRem = pkg.sortRemainingSec ?? 0;
      if (sortRem > 0) {
        sortRem = Math.max(0, sortRem - effDt);
      }
      const isDelayed = pkg.deadlineSec !== undefined && newSimTime > pkg.deadlineSec;
      const isExpired = pkg.deadlineSec !== undefined && newSimTime > pkg.deadlineSec + 420;
      if (isExpired) {
        stepFailed += 1;
        reputation = Math.max(15, reputation - 0.05);
        continue;
      }
      const nextState =
        sortRem > 0
          ? 'sorting'
          : isDelayed
          ? 'delayed'
          : pkg.state === 'awaiting_transfer'
          ? 'awaiting_transfer'
          : 'at_depot';
      nextQueue.push({ ...pkg, sortRemainingSec: sortRem, state: nextState });
    }
    fac.queue = nextQueue;
  }

  // 3. Vehicle movement, loading, unloading, customs, and delivery
  for (const veh of vehicles) {
    const vSpec = VEHICLE_SPECS[veh.type];
    const maint = (vSpec.maintenancePerMin / 60) * effDt * mods.opCostMult;
    stepExpenses += maint;
    stepMaintCost += maint;
    veh.maintenanceSpent = (veh.maintenanceSpent ?? 0) + maint;

    if (!veh.assignedRouteId) {
      veh.status = 'idle';
      continue;
    }
    const route = routeById.get(veh.assignedRouteId);
    if (!route || route.paused) {
      veh.status = 'idle';
      continue;
    }

    veh.status = 'en_route';
    const vCap = getVehicleCapacity(veh, mods.vehicleCapMult);

    const atStart = veh.progress <= 0.001 && veh.direction === 1;
    const atEnd = veh.progress >= 0.999 && veh.direction === -1;

    if ((atStart || atEnd) && veh.cargo.length === 0) {
      const originFac = facById.get(atStart ? route.fromFacilityId : route.toFacilityId);
      const targetFac = facById.get(atStart ? route.toFacilityId : route.fromFacilityId);
      if (originFac && targetFac) {
        let usedCap = 0;
        const remainingQueue: ParcelItem[] = [];

        // Prioritize express/delayed parcels when auto-dispatch or sorting is active
        const sortedQueue = [...originFac.queue].sort((a, b) => {
          if (a.state === 'delayed' && b.state !== 'delayed') return -1;
          if (a.category === 'express' && b.category !== 'express') return -1;
          return 0;
        });

        for (const pkg of sortedQueue) {
          const ready = (pkg.sortRemainingSec ?? 0) <= 0.01;
          const hop = ready ? findNextHop(originFac.id, pkg.destCityId, facilities, routes) : null;
          if (hop === targetFac.id && usedCap + pkg.capacityUnits <= vCap) {
            veh.cargo.push({ ...pkg, state: 'in_transit' });
            usedCap += pkg.capacityUnits;
            originFac.sortedTotal += 1;
          } else {
            remainingQueue.push(pkg);
          }
        }
        originFac.queue = remainingQueue;

        if (veh.cargo.length > 0) {
          const fuel = vSpec.opCostPerTrip * mods.opCostMult;
          stepExpenses += fuel;
          stepFuelCost += fuel;
          veh.fuelSpent = (veh.fuelSpent ?? 0) + fuel;
          route.fuelCost = (route.fuelCost ?? 0) + fuel;
          route.utilizationPct = Math.round((usedCap / vCap) * 100);
        }
      }
    }

    const modeSpeedMult =
      route.mode === 'road'
        ? activeEvent?.roadSpeedMult ?? 1
        : route.mode === 'air'
        ? activeEvent?.airSpeedMult ?? 1
        : 1;
    const gameSpeedKmh =
      vSpec.speedKmh *
      mods.vehicleSpeedMult *
      modeSpeedMult *
      prestigeMult *
      (1 + (veh.level - 1) * 0.15) *
      135;
    const distPerSec = gameSpeedKmh / 3600;
    const deltaProgress = (distPerSec / Math.max(40, route.distanceKm)) * effDt;

    veh.progress += deltaProgress * veh.direction;

    if (veh.progress >= 1 || veh.progress <= 0) {
      const arrivedAtEnd = veh.progress >= 1;
      veh.progress = arrivedAtEnd ? 1 : 0;
      veh.direction = arrivedAtEnd ? -1 : 1;
      veh.totalTrips += 1;

      const origFac = facById.get(arrivedAtEnd ? route.fromFacilityId : route.toFacilityId);
      const destFac = facById.get(arrivedAtEnd ? route.toFacilityId : route.fromFacilityId);
      const isCrossBorder = origFac && destFac && origFac.countryId !== destFac.countryId;

      if (destFac && veh.cargo.length > 0) {
        const cap = getFacilityCapacity(destFac, mods.storageMult);
        for (const pkg of veh.cargo) {
          if (isCrossBorder) {
            const customsFee = pkg.reward * (hasAutoCustoms ? 0.01 : 0.05);
            stepExpenses += customsFee;
            stepCustomsCost += customsFee;
          }

          if (pkg.destCityId === destFac.cityId) {
            const onTime = pkg.deadlineSec === undefined || newSimTime <= pkg.deadlineSec;
            const finalReward = onTime ? pkg.reward : Math.round(pkg.reward * 0.75);
            stepRevenue += finalReward;
            stepDeliveries += 1;
            if (pkg.category === 'express') stepExpressDeliveries += 1;
            destFac.deliveredHere += 1;
            destFac.revenueGenerated = (destFac.revenueGenerated ?? 0) + finalReward;
            route.deliveredCount += 1;
            route.revenueEarned += finalReward;
            veh.totalDeliveries += 1;
            veh.revenueGenerated = (veh.revenueGenerated ?? 0) + finalReward;
            reputation = Math.min(100, reputation + (onTime ? 0.25 : -0.1));
          } else {
            const transferPkg: ParcelItem = {
              ...pkg,
              state: 'awaiting_transfer',
              sortRemainingSec: 0.4,
            };
            if (getFacilityUsedUnits(destFac) + pkg.capacityUnits <= cap) {
              destFac.queue.push(transferPkg);
            } else {
              destFac.queue.push(transferPkg);
            }
          }
        }
        veh.cargo = [];
      }
    }
  }

  cash = Math.max(0, cash + stepRevenue - stepExpenses);
  const totalRevenue = prev.economy.totalRevenue + stepRevenue;
  const totalExpenses = prev.economy.totalExpenses + stepExpenses;
  const totalDeliveries = prev.economy.totalDeliveries + stepDeliveries;
  const expressDeliveries = (prev.economy.expressDeliveries ?? 0) + stepExpressDeliveries;

  const alpha = Math.min(1, effDt / 12);
  const instRevMin = (stepRevenue / effDt) * 60;
  const instExpMin = (stepExpenses / effDt) * 60;
  const revenuePerMin = prev.economy.revenuePerMin * (1 - alpha) + instRevMin * alpha;
  const expensePerMin = prev.economy.expensePerMin * (1 - alpha) + instExpMin * alpha;

  const unlockedCountryIds = Array.from(new Set(facilities.map((f) => f.countryId)));
  const companyStage = computeStageForStats(
    totalDeliveries,
    totalRevenue,
    facilities.length,
    unlockedCountryIds.length
  );

  // Update city growth tiers (1..5) based on facility activity in each city
  const cityGrowth: Record<string, number> = { ...(prev.cityGrowth ?? {}) };
  for (const fac of facilities) {
    const score = fac.deliveredHere + fac.sortedTotal;
    const tier = score >= 180 ? 5 : score >= 90 ? 4 : score >= 40 ? 3 : score >= 12 ? 2 : 1;
    cityGrowth[fac.cityId] = Math.max(cityGrowth[fac.cityId] ?? 1, tier);
  }

  // Compute live lifecycle counts
  let waiting = 0;
  let sorting = 0;
  let awaitingTransfer = 0;
  let delayed = 0;
  for (const fac of facilities) {
    for (const p of fac.queue) {
      if (p.state === 'sorting') sorting += 1;
      else if (p.state === 'awaiting_transfer') awaitingTransfer += 1;
      else if (p.state === 'delayed') delayed += 1;
      else waiting += 1;
    }
  }
  const inTransit = vehicles.reduce((sum, v) => sum + v.cargo.length, 0);

  const contracts = prev.contracts.map((c) => {
    const cType = c.conditionType ?? 'deliveries';
    const rawProg =
      cType === 'express_deliveries'
        ? expressDeliveries
        : cType === 'facilities'
        ? facilities.length
        : cType === 'countries'
        ? unlockedCountryIds.length
        : totalDeliveries;
    const progressDeliveries = Math.min(c.targetDeliveries, rawProg);
    const completed = progressDeliveries >= c.targetDeliveries;
    return { ...c, progressDeliveries, completed };
  });

  // Record rolling financial snapshot every 30 sim-seconds
  const histPrev = Math.floor(prev.simTimeSec / 30);
  const histNow = Math.floor(newSimTime / 30);
  let financialHistory = prev.financialHistory ?? [];
  if (histNow > histPrev) {
    financialHistory = [
      ...financialHistory.slice(-23),
      {
        simTimeSec: Math.round(newSimTime),
        cash: Math.round(cash),
        revenuePerMin: Math.round(revenuePerMin),
        expensePerMin: Math.round(expensePerMin),
      },
    ];
  }

  const alerts: AlertItem[] = [];
  for (const fac of facilities) {
    const cap = getFacilityCapacity(fac, mods.storageMult);
    const used = getFacilityUsedUnits(fac);
    if (used >= cap * 0.88) {
      alerts.push({
        id: `alert_full_${fac.id}`,
        severity: 'warning',
        title: `${fac.name} near capacity`,
        detail: `${used}/${cap} units queued. Upgrade storage or add vehicles.`,
      });
    }
  }
  for (const r of routes) {
    const assigned = vehicles.filter((v) => v.assignedRouteId === r.id);
    if (assigned.length === 0 && !r.paused) {
      alerts.push({
        id: `alert_noveh_${r.id}`,
        severity: 'danger',
        title: `${r.name} has no vehicles`,
        detail: 'Assign a vehicle in Fleet or Route inspector.',
      });
    }
  }

  return {
    ...prev,
    simTimeSec: newSimTime,
    cash,
    companyStage,
    reputation: Number(reputation.toFixed(1)),
    cityGrowth,
    unlockedCountryIds,
    facilities,
    routes,
    vehicles,
    contracts,
    activeEvent,
    economy: {
      totalRevenue,
      totalExpenses,
      fuelAndEnergyCost: (prev.economy.fuelAndEnergyCost ?? 0) + stepFuelCost,
      maintenanceCost: (prev.economy.maintenanceCost ?? 0) + stepMaintCost,
      facilityOperatingCost: (prev.economy.facilityOperatingCost ?? 0) + stepFacCost,
      customsCost: (prev.economy.customsCost ?? 0) + stepCustomsCost,
      revenuePerMin,
      expensePerMin,
      netProfitPerMin: revenuePerMin - expensePerMin,
      totalDeliveries,
      expressDeliveries,
    },
    financialHistory,
    lifecycle: {
      waiting,
      sorting,
      inTransit,
      awaitingTransfer,
      delayed,
      failed: (prev.lifecycle?.failed ?? 0) + stepFailed,
      delivered: totalDeliveries,
    },
    alerts: alerts.slice(0, 6),
  };
}

/**
 * Automatically assigns idle vehicles to compatible active routes prioritized by queue demand.
 */
export function autoAssignIdleVehicles(state: GameStateData): {
  nextState: GameStateData;
  assignedCount: number;
} {
  const facMap = new Map(state.facilities.map((f) => [f.id, f]));
  const activeRoutes = state.routes.filter((r) => !r.paused);
  if (activeRoutes.length === 0) return { nextState: state, assignedCount: 0 };

  let assignedCount = 0;
  const routeLoadCount = new Map<string, number>();
  for (const v of state.vehicles) {
    if (v.assignedRouteId) {
      routeLoadCount.set(v.assignedRouteId, (routeLoadCount.get(v.assignedRouteId) ?? 0) + 1);
    }
  }

  const vehicles = state.vehicles.map((v) => {
    if (v.assignedRouteId) return v;
    const mode = VEHICLE_SPECS[v.type].mode;
    const compatible = activeRoutes.filter((r) => r.mode === mode);
    if (compatible.length === 0) return v;

    // Score routes by waiting queue / (1 + assigned vehicles)
    compatible.sort((a, b) => {
      const qA = (facMap.get(a.fromFacilityId)?.queue.length ?? 0) + (facMap.get(a.toFacilityId)?.queue.length ?? 0);
      const qB = (facMap.get(b.fromFacilityId)?.queue.length ?? 0) + (facMap.get(b.toFacilityId)?.queue.length ?? 0);
      const scoreA = (qA + 1) / (1 + (routeLoadCount.get(a.id) ?? 0));
      const scoreB = (qB + 1) / (1 + (routeLoadCount.get(b.id) ?? 0));
      return scoreB - scoreA;
    });

    const chosen = compatible[0];
    routeLoadCount.set(chosen.id, (routeLoadCount.get(chosen.id) ?? 0) + 1);
    assignedCount += 1;
    return {
      ...v,
      assignedRouteId: chosen.id,
      progress: 0,
      direction: 1 as const,
      status: 'en_route' as const,
    };
  });

  return {
    nextState: {
      ...state,
      vehicles,
      tutorialStep: assignedCount > 0 && state.tutorialStep === 2 ? 99 : state.tutorialStep,
    },
    assignedCount,
  };
}

/**
 * Aggregate deterministic offline progression calculation (bounded to 8 hours).
 */
export function applyOfflineProgress(
  state: GameStateData,
  elapsedMs: number
): { nextState: GameStateData; report: OfflineReport | null } {
  const elapsedSec = Math.max(0, Math.floor(elapsedMs / 1000));
  if (elapsedSec < 30 || state.routes.length === 0) {
    return { nextState: { ...state, lastSavedAt: Date.now() }, report: null };
  }

  const cappedSec = Math.min(MAX_OFFLINE_SEC, elapsedSec);
  const mods = computeResearchModifiers(state.unlockedResearchIds);

  let totalDeliveries = 0;
  let totalRevenue = 0;
  let totalExpenses = 0;
  const notes: string[] = [];

  for (const fac of state.facilities) {
    const spec = FACILITY_SPECS[fac.type];
    totalExpenses += ((spec.opCostPerMin * (1 + (fac.level - 1) * 0.3)) / 60) * cappedSec * mods.opCostMult;
  }

  for (const veh of state.vehicles) {
    const vSpec = VEHICLE_SPECS[veh.type];
    totalExpenses += (vSpec.maintenancePerMin / 60) * cappedSec * mods.opCostMult;

    if (!veh.assignedRouteId) continue;
    const route = state.routes.find((r) => r.id === veh.assignedRouteId && !r.paused);
    if (!route) continue;

    const vCap = getVehicleCapacity(veh, mods.vehicleCapMult);
    const speedKmh = vSpec.speedKmh * mods.vehicleSpeedMult * (1 + (veh.level - 1) * 0.15) * 135;
    const tripSec = Math.max(8, (route.distanceKm / speedKmh) * 3600);
    const trips = Math.floor(cappedSec / tripSec);
    // Conservative 65% average load factor offline
    const parcelsPerTrip = Math.max(1, Math.floor(vCap * 0.65));
    const delivered = trips * parcelsPerTrip;
    const avgReward = (28 + (route.distanceKm / 100) * 8) * mods.revenueMult;

    totalDeliveries += delivered;
    totalRevenue += delivered * avgReward;
    totalExpenses += trips * vSpec.opCostPerTrip * mods.opCostMult;
  }

  totalRevenue = Math.round(totalRevenue);
  totalExpenses = Math.round(totalExpenses);
  const netProfit = totalRevenue - totalExpenses;

  if (elapsedSec > MAX_OFFLINE_SEC) {
    notes.push('Offline duration capped at 8 hours.');
  }
  if (totalDeliveries === 0) {
    notes.push('Assign vehicles to active routes to earn offline income.');
  }

  const nextCash = Math.max(0, state.cash + netProfit);
  const newTotalRev = state.economy.totalRevenue + totalRevenue;
  const newTotalDel = state.economy.totalDeliveries + totalDeliveries;

  const nextState: GameStateData = {
    ...state,
    lastSavedAt: Date.now(),
    cash: nextCash,
    companyStage: computeStageForStats(
      newTotalDel,
      newTotalRev,
      state.facilities.length,
      state.unlockedCountryIds.length
    ),
    contracts: state.contracts.map((c) => {
      const progressDeliveries = Math.min(c.targetDeliveries, newTotalDel);
      return { ...c, progressDeliveries, completed: progressDeliveries >= c.targetDeliveries };
    }),
    economy: {
      ...state.economy,
      totalRevenue: newTotalRev,
      totalExpenses: state.economy.totalExpenses + totalExpenses,
      totalDeliveries: newTotalDel,
    },
  };

  return {
    nextState,
    report: {
      elapsedSec,
      cappedSec,
      deliveries: totalDeliveries,
      revenue: totalRevenue,
      expenses: totalExpenses,
      netProfit,
      notes,
    },
  };
}
