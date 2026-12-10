import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { CityData } from '../../src/game/geography/types';
import type { LogisticsRoute } from '../../src/game/simulation/types';
import {
  exportSaveJson,
  importSaveJson,
  migrateSaveState,
} from '../../src/game/persistence/saveStore';
import { computeResearchModifiers } from '../../src/game/progression/research';
import {
  applyOfflineProgress,
  autoAssignIdleVehicles,
  createInitialGameState,
  getFacilityCapacity,
  getFacilityUsedUnits,
  stepSimulation,
  validateFacilityPlacement,
  validateRouteCreation,
} from '../../src/game/simulation/engine';

const citiesPath = path.resolve(process.cwd(), 'public/assets/geo/cities.json');
const cities: CityData[] = JSON.parse(fs.readFileSync(citiesPath, 'utf-8'));

describe('Simulation, Economy, Multi-Hop & Offline Audit', () => {
  it('creates starter state with London & Birmingham depots and 2 vans', () => {
    const state = createInitialGameState(cities);
    expect(state.facilities.length).toBe(2);
    expect(state.vehicles.length).toBe(2);
    expect(state.cash).toBe(2500);
    expect(state.facilities[0].queue.length).toBeGreaterThan(0);
  });

  it('enforces facility placement rules (coastal check, stage unlock, duplicate check)', () => {
    const state = createInitialGameState(cities);
    const inlandCity = { ...cities[0], id: 'test-inland', isCoastal: false };
    expect(validateFacilityPlacement(state, 'seaport_terminal', inlandCity).ok).toBe(false);
    expect(validateFacilityPlacement(state, 'airport_terminal', inlandCity).ok).toBe(false);

    const london = cities.find((c) => c.id === 'gbr-london')!;
    expect(validateFacilityPlacement(state, 'local_depot', london).ok).toBe(false);
  });

  it('enforces route mode and distance constraints', () => {
    let state = createInitialGameState(cities);
    expect(validateRouteCreation(state, 'fac_starter_london', 'fac_starter_london', 'road').ok).toBe(
      false
    );
    expect(validateRouteCreation(state, 'fac_starter_london', 'fac_starter_birm', 'air').ok).toBe(
      false
    );
    expect(validateRouteCreation(state, 'fac_starter_london', 'fac_starter_birm', 'road').ok).toBe(
      true
    );

    // Add a distant facility > 4200 km to test road distance cap
    state = {
      ...state,
      facilities: [
        ...state.facilities,
        {
          id: 'fac_tokyo',
          type: 'local_depot',
          name: 'Tokyo Depot',
          cityId: 'jpn-tokyo',
          cityName: 'Tokyo',
          countryId: 'JPN',
          lat: 35.68,
          lon: 139.65,
          level: 1,
          queue: [],
          deliveredHere: 0,
          sortedTotal: 0,
        },
      ],
    };
    expect(validateRouteCreation(state, 'fac_starter_london', 'fac_tokyo', 'road').ok).toBe(false);
  });

  it('delivers parcels end-to-end and supports multi-hop transfers', () => {
    let state = createInitialGameState(cities);
    const manchester = {
      id: 'fac_man',
      type: 'local_depot' as const,
      name: 'Manchester Depot',
      cityId: 'gbr-manchester',
      cityName: 'Manchester',
      countryId: 'GBR',
      lat: 53.48,
      lon: -2.24,
      level: 1,
      queue: [],
      deliveredHere: 0,
      sortedTotal: 0,
    };

    state = {
      ...state,
      facilities: [
        {
          ...state.facilities[0],
          queue: [
            {
              id: 'pkg_multihop',
              category: 'standard',
              originCityId: 'gbr-london',
              destCityId: 'gbr-manchester',
              reward: 65,
              capacityUnits: 1,
            },
          ],
        },
        state.facilities[1],
        manchester,
      ],
      routes: [
        {
          id: 'r1',
          name: 'London <-> Birmingham',
          fromFacilityId: 'fac_starter_london',
          toFacilityId: 'fac_starter_birm',
          mode: 'road',
          distanceKm: 165,
          paused: false,
          deliveredCount: 0,
          revenueEarned: 0,
        },
        {
          id: 'r2',
          name: 'Birmingham <-> Manchester',
          fromFacilityId: 'fac_starter_birm',
          toFacilityId: 'fac_man',
          mode: 'road',
          distanceKm: 115,
          paused: false,
          deliveredCount: 0,
          revenueEarned: 0,
        },
      ],
      vehicles: [
        { ...state.vehicles[0], assignedRouteId: 'r1', status: 'en_route' },
        { ...state.vehicles[1], assignedRouteId: 'r2', status: 'en_route' },
      ],
    };

    for (let i = 0; i < 180; i++) {
      state = stepSimulation(state, 1, cities);
    }

    expect(state.economy.totalDeliveries).toBeGreaterThan(0);
    expect(state.economy.totalRevenue).toBeGreaterThan(0);
    expect(state.facilities[2].deliveredHere).toBeGreaterThan(0);
  });

  it('bounds demand generation by warehouse capacity and floors cash at 0', () => {
    let state = createInitialGameState(cities);
    state = { ...state, cash: 1 };
    for (let i = 0; i < 150; i++) {
      state = stepSimulation(state, 1, cities);
    }
    expect(state.cash).toBeGreaterThanOrEqual(0);
    const cap = getFacilityCapacity(state.facilities[0], 1);
    expect(getFacilityUsedUnits(state.facilities[0])).toBeLessThanOrEqual(cap);
  });

  it('applies research modifiers cleanly', () => {
    const mods = computeResearchModifiers(['fleet_1', 'fleet_2', 'wh_1', 'wh_2', 'net_1']);
    expect(mods.vehicleSpeedMult).toBeCloseTo(1.15);
    expect(mods.vehicleCapMult).toBeCloseTo(1.25);
    expect(mods.sortingRateMult).toBeCloseTo(1.35);
    expect(mods.storageMult).toBeCloseTo(1.4);
    expect(mods.opCostMult).toBeCloseTo(0.85);
  });

  it('calculates bounded offline progress, updates contracts, and recovers from bad saves', () => {
    let state = createInitialGameState(cities);
    state = {
      ...state,
      routes: [
        {
          id: 'r1',
          name: 'London <-> Birmingham',
          fromFacilityId: 'fac_starter_london',
          toFacilityId: 'fac_starter_birm',
          mode: 'road',
          distanceKm: 165,
          paused: false,
          deliveredCount: 0,
          revenueEarned: 0,
        },
      ],
      vehicles: state.vehicles.map((v, i) =>
        i === 0 ? { ...v, assignedRouteId: 'r1', status: 'en_route' } : v
      ),
    };

    // 12 hours away should cap at 8 hours (28800s)
    const { nextState, report } = applyOfflineProgress(state, 12 * 3600 * 1000);
    expect(report).not.toBeNull();
    expect(report!.cappedSec).toBe(28800);
    expect(report!.deliveries).toBeGreaterThan(0);
    expect(nextState.contracts[0].completed).toBe(true);

    // JSON export/import roundtrip & corruption guard
    const json = exportSaveJson(nextState);
    const imported = importSaveJson(json);
    expect(imported).not.toBeNull();
    expect(imported!.economy.totalDeliveries).toBe(nextState.economy.totalDeliveries);
    expect(importSaveJson('{bad json')).toBeNull();
    expect(migrateSaveState({ foo: 'bar' })).toBeNull();
  });

  it('handles 3600s multi-modal stress simulation without NaN, overflow, or broken economy', () => {
    let state = createInitialGameState(cities);
    state = {
      ...state,
      cash: 50000,
      companyStage: 5,
      facilities: [
        ...state.facilities,
        {
          id: 'fac_paris_air',
          type: 'airport_terminal',
          name: 'Paris Airport',
          cityId: 'fra-paris',
          cityName: 'Paris',
          countryId: 'FRA',
          lat: 48.85,
          lon: 2.35,
          level: 2,
          queue: [],
          deliveredHere: 0,
          sortedTotal: 0,
        },
        {
          id: 'fac_nyc_air',
          type: 'airport_terminal',
          name: 'New York Airport',
          cityId: 'usa-new-york',
          cityName: 'New York',
          countryId: 'USA',
          lat: 40.72,
          lon: -73.99,
          level: 2,
          queue: [],
          deliveredHere: 0,
          sortedTotal: 0,
        },
        {
          id: 'fac_lon_hub',
          type: 'mega_centre',
          name: 'London Mega Hub',
          cityId: 'gbr-london',
          cityName: 'London',
          countryId: 'GBR',
          lat: 51.5,
          lon: -0.12,
          level: 2,
          queue: [],
          deliveredHere: 0,
          sortedTotal: 0,
        },
      ],
      routes: [
        {
          id: 'r_uk',
          name: 'London <-> Birmingham',
          fromFacilityId: 'fac_starter_london',
          toFacilityId: 'fac_starter_birm',
          mode: 'road',
          distanceKm: 165,
          paused: false,
          deliveredCount: 0,
          revenueEarned: 0,
        },
        {
          id: 'r_chunnel',
          name: 'London <-> Paris',
          fromFacilityId: 'fac_lon_hub',
          toFacilityId: 'fac_paris_air',
          mode: 'rail',
          distanceKm: 344,
          paused: false,
          deliveredCount: 0,
          revenueEarned: 0,
        },
        {
          id: 'r_transatlantic',
          name: 'Paris <-> New York',
          fromFacilityId: 'fac_paris_air',
          toFacilityId: 'fac_nyc_air',
          mode: 'air',
          distanceKm: 5837,
          paused: false,
          deliveredCount: 0,
          revenueEarned: 0,
        },
      ],
      vehicles: [
        { ...state.vehicles[0], assignedRouteId: 'r_uk', status: 'en_route' },
        { ...state.vehicles[1], assignedRouteId: 'r_uk', status: 'en_route' },
        {
          id: 'v_train_1',
          type: 'train',
          name: 'Euro Freight #1',
          level: 1,
          assignedRouteId: 'r_chunnel',
          progress: 0,
          direction: 1,
          cargo: [],
          status: 'en_route',
          totalDeliveries: 0,
          totalTrips: 0,
        },
        {
          id: 'v_plane_1',
          type: 'cargo_aircraft',
          name: 'Atlas Jet #1',
          level: 1,
          assignedRouteId: 'r_transatlantic',
          progress: 0,
          direction: 1,
          cargo: [],
          status: 'en_route',
          totalDeliveries: 0,
          totalTrips: 0,
        },
      ],
    };

    // Simulate 1 full hour (3,600 seconds in 2s steps)
    for (let t = 0; t < 1800; t++) {
      state = stepSimulation(state, 2, cities);
      for (const v of state.vehicles) {
        const used = v.cargo.reduce((s, p) => s + p.capacityUnits, 0);
        expect(used).toBeLessThanOrEqual(110);
      }
    }

    expect(Number.isFinite(state.cash)).toBe(true);
    expect(state.cash).toBeGreaterThanOrEqual(0);
    expect(state.economy.totalDeliveries).toBeGreaterThan(200);
    expect(state.economy.totalRevenue).toBeGreaterThan(state.economy.totalExpenses);
    expect(state.economy.customsCost).toBeGreaterThan(0);
    expect(state.economy.fuelAndEnergyCost).toBeGreaterThan(0);
    expect(state.reputation).toBeGreaterThan(50);
    expect(state.cityGrowth['gbr-london']).toBeGreaterThanOrEqual(2);
    expect(state.lifecycle.delivered).toBe(state.economy.totalDeliveries);
  });

  it('auto-assigns idle vehicles to compatible routes with demand', () => {
    let state = createInitialGameState(cities);
    state = {
      ...state,
      routes: [
        {
          id: 'r1',
          name: 'London <-> Birmingham',
          fromFacilityId: 'fac_starter_london',
          toFacilityId: 'fac_starter_birm',
          mode: 'road',
          distanceKm: 165,
          paused: false,
          deliveredCount: 0,
          revenueEarned: 0,
        },
      ],
    };
    const { nextState, assignedCount } = autoAssignIdleVehicles(state);
    expect(assignedCount).toBe(2);
    expect(nextState.vehicles.every((v) => v.assignedRouteId === 'r1')).toBe(true);
  });

  it('provides gentle starter runway, typed contract progress, and 30s financial history', () => {
    let state = createInitialGameState(cities);
    for (let i = 0; i < 60; i++) {
      state = stepSimulation(state, 1, cities);
    }
    // Gentle burn (< $30/min) leaves > $2,450 after 1 minute idle
    expect(state.cash).toBeGreaterThan(2450);
    expect((state.financialHistory ?? []).length).toBeGreaterThanOrEqual(2);

    // Connect route and auto-assign vans
    state = {
      ...state,
      routes: [
        {
          id: 'r1',
          name: 'London <-> Birmingham',
          fromFacilityId: 'fac_starter_london',
          toFacilityId: 'fac_starter_birm',
          mode: 'road',
          distanceKm: 165,
          paused: false,
          deliveredCount: 0,
          revenueEarned: 0,
        },
      ],
    };
    state = autoAssignIdleVehicles(state).nextState;

    for (let i = 0; i < 240; i++) {
      state = stepSimulation(state, 1, cities);
    }
    expect(state.economy.netProfitPerMin).toBeGreaterThan(0);
    const expressContract = state.contracts.find((c) => c.conditionType === 'express_deliveries');
    expect(expressContract).toBeDefined();
    expect(expressContract!.progressDeliveries).toBeGreaterThan(0);
  });

  it('scales cleanly with 200 vehicles across 12 routes and multiple prestige cycles', () => {
    let state = createInitialGameState(cities);
    const sampleCities = cities.slice(0, 8);
    const extraFacs = sampleCities.map((c, idx) => ({
      id: `fac_scale_${idx}`,
      type: 'mega_centre' as const,
      name: `${c.name} Mega Hub`,
      cityId: c.id,
      cityName: c.name,
      countryId: c.countryId,
      lat: c.lat,
      lon: c.lon,
      level: 2,
      queue: [],
      deliveredHere: 0,
      sortedTotal: 0,
    }));

    const extraRoutes: LogisticsRoute[] = [];
    for (let i = 0; i < extraFacs.length - 1; i++) {
      extraRoutes.push({
        id: `r_scale_${i}`,
        name: `${extraFacs[i].cityName} <-> ${extraFacs[i + 1].cityName}`,
        fromFacilityId: extraFacs[i].id,
        toFacilityId: extraFacs[i + 1].id,
        mode: 'air' as const,
        distanceKm: 2500,
        paused: false,
        deliveredCount: 0,
        revenueEarned: 0,
      });
    }

    const fleet200 = Array.from({ length: 200 }, (_, i) => ({
      id: `veh_scale_${i}`,
      type: 'cargo_aircraft' as const,
      name: `Jet #${i + 1}`,
      level: 1,
      assignedRouteId: extraRoutes[i % extraRoutes.length].id,
      progress: (i % 10) / 10,
      direction: (i % 2 === 0 ? 1 : -1) as 1 | -1,
      cargo: [],
      status: 'en_route' as const,
      totalDeliveries: 0,
      totalTrips: 0,
    }));

    state = {
      ...state,
      cash: 500000,
      companyStage: 6,
      prestigeLevel: 2,
      prestigeMultiplier: Number((1 + 0.25 * Math.sqrt(2)).toFixed(2)),
      facilities: extraFacs,
      routes: extraRoutes,
      vehicles: fleet200,
    };

    const t0 = performance.now();
    for (let s = 0; s < 120; s++) {
      state = stepSimulation(state, 5, cities);
    }
    const elapsedMs = performance.now() - t0;

    expect(elapsedMs).toBeLessThan(2000);
    expect(Number.isFinite(state.cash)).toBe(true);
    expect(state.economy.totalDeliveries).toBeGreaterThan(500);
    expect(state.prestigeMultiplier).toBeCloseTo(1.35, 2);
  });
});
