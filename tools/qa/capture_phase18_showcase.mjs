import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, process.env.SHOWCASE_OUT_DIR || 'PARCEL_PLANET_Visual_Overhaul_Screenshots');
fs.mkdirSync(OUT_DIR, { recursive: true });

function startPreview() {
  const proc = spawn('npm.cmd', ['run', 'preview', '--', '--port', '4173', '--host', '127.0.0.1'], {
    cwd: ROOT,
    stdio: 'ignore',
    shell: true,
  });
  return proc;
}

async function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Preview server did not start within ${timeoutMs}ms`);
}

async function injectRichSave(page) {
  await page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open('parcel_planet_db', 1);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const base = (await new Promise((resolve) => {
      const tx = db.transaction('saves', 'readonly');
      const req = tx.objectStore('saves').get('primary_save');
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    })) || {
      saveVersion: 1,
      simSpeed: 1,
      parcels: [],
      contracts: [],
      alerts: [],
      economy: { totalDeliveries: 0, totalRevenue: 0, incomePerMin: 0, expensesPerMin: 0, history: [] },
      lifecycle: { waiting: 0, sorting: 0, inTransit: 0, awaitingTransfer: 0, delayed: 0, failed: 0, delivered: 0 },
    };

    const now = Date.now();
    const facilities = [
      { id: 'fac-lon-1', type: 'mega_centre', name: 'Birmingham Mega Centre', cityId: 'gbr-birmingham', cityName: 'Birmingham', countryId: 'GBR', lat: 52.4862, lon: -1.8904, level: 3, queue: [], deliveredHere: 820, sortedTotal: 940 },
      { id: 'fac-lon-2', type: 'airport_terminal', name: 'London Heathrow Cargo', cityId: 'gbr-london', cityName: 'London', countryId: 'GBR', lat: 51.47, lon: -1.35, level: 2, queue: [], deliveredHere: 510, sortedTotal: 610 },
      { id: 'fac-mum-1', type: 'seaport_terminal', name: 'Surat Port Terminal', cityId: 'ind-surat', cityName: 'Surat', countryId: 'IND', lat: 21.1702, lon: 72.8311, level: 3, queue: [], deliveredHere: 690, sortedTotal: 780 },
      { id: 'fac-del-1', type: 'distribution_hub', name: 'Jaipur Distribution Hub', cityId: 'ind-jaipur', cityName: 'Jaipur', countryId: 'IND', lat: 26.9124, lon: 75.7873, level: 3, queue: [], deliveredHere: 740, sortedTotal: 850 },
      { id: 'fac-hyd-1', type: 'sorting_centre', name: 'Nagpur Sorting Centre', cityId: 'ind-nagpur', cityName: 'Nagpur', countryId: 'IND', lat: 21.1458, lon: 79.0882, level: 2, queue: [], deliveredHere: 410, sortedTotal: 490 },
      { id: 'fac-blr-1', type: 'rail_terminal', name: 'Bengaluru Rail Terminal', cityId: 'ind-bengaluru', cityName: 'Bengaluru', countryId: 'IND', lat: 12.9716, lon: 77.5946, level: 2, queue: [], deliveredHere: 380, sortedTotal: 420 },
      { id: 'fac-che-1', type: 'regional_warehouse', name: 'Chennai Regional Warehouse', cityId: 'ind-chennai', cityName: 'Chennai', countryId: 'IND', lat: 13.0827, lon: 80.2707, level: 2, queue: [], deliveredHere: 320, sortedTotal: 350 },
      { id: 'fac-nyc-1', type: 'airport_terminal', name: 'New York JFK Cargo', cityId: 'usa-new-york', cityName: 'New York', countryId: 'USA', lat: 40.7128, lon: -74.006, level: 3, queue: [], deliveredHere: 640, sortedTotal: 710 },
      { id: 'fac-lax-1', type: 'distribution_hub', name: 'Los Angeles Hub', cityId: 'usa-los-angeles', cityName: 'Los Angeles', countryId: 'USA', lat: 34.0522, lon: -118.2437, level: 2, queue: [], deliveredHere: 420, sortedTotal: 480 },
      { id: 'fac-tok-1', type: 'mega_centre', name: 'Osaka Bay Mega Centre', cityId: 'jpn-osaka', cityName: 'Osaka', countryId: 'JPN', lat: 34.6937, lon: 135.5023, level: 3, queue: [], deliveredHere: 650, sortedTotal: 720 },
      { id: 'fac-sin-1', type: 'seaport_terminal', name: 'Singapore Maritime Port', cityId: 'sgp-singapore', cityName: 'Singapore', countryId: 'SGP', lat: 1.3521, lon: 103.8198, level: 2, queue: [], deliveredHere: 490, sortedTotal: 540 },
      { id: 'fac-syd-1', type: 'regional_warehouse', name: 'Sydney Warehouse', cityId: 'aus-sydney', cityName: 'Sydney', countryId: 'AUS', lat: -33.8688, lon: 151.2093, level: 2, queue: [], deliveredHere: 290, sortedTotal: 320 },
      { id: 'fac-sao-1', type: 'local_depot', name: 'Sao Paulo Depot', cityId: 'bra-sao-paulo', cityName: 'Sao Paulo', countryId: 'BRA', lat: -23.5505, lon: -46.6333, level: 2, queue: [], deliveredHere: 210, sortedTotal: 250 },
    ];

    const routes = [
      { id: 'rt-lon-nyc', name: 'London → New York Air', fromFacilityId: 'fac-lon-2', toFacilityId: 'fac-nyc-1', mode: 'air', distanceKm: 5570, paused: false, deliveredCount: 412, revenueEarned: 48200 },
      { id: 'rt-lon-del', name: 'London → Delhi Air', fromFacilityId: 'fac-lon-2', toFacilityId: 'fac-del-1', mode: 'air', distanceKm: 6710, paused: false, deliveredCount: 380, revenueEarned: 44100 },
      { id: 'rt-mum-sin', name: 'Mumbai → Singapore Sea', fromFacilityId: 'fac-mum-1', toFacilityId: 'fac-sin-1', mode: 'sea', distanceKm: 3910, paused: false, deliveredCount: 295, revenueEarned: 31500 },
      { id: 'rt-sin-tok', name: 'Singapore → Tokyo Sea', fromFacilityId: 'fac-sin-1', toFacilityId: 'fac-tok-1', mode: 'sea', distanceKm: 5310, paused: false, deliveredCount: 310, revenueEarned: 36800 },
      { id: 'rt-tok-syd', name: 'Tokyo → Sydney Air', fromFacilityId: 'fac-tok-1', toFacilityId: 'fac-syd-1', mode: 'air', distanceKm: 7820, paused: false, deliveredCount: 240, revenueEarned: 29400 },
      { id: 'rt-nyc-lax', name: 'New York → LA Air', fromFacilityId: 'fac-nyc-1', toFacilityId: 'fac-lax-1', mode: 'air', distanceKm: 3940, paused: false, deliveredCount: 355, revenueEarned: 39200 },
      { id: 'rt-del-mum', name: 'Delhi → Mumbai Rail', fromFacilityId: 'fac-del-1', toFacilityId: 'fac-mum-1', mode: 'rail', distanceKm: 1150, paused: false, deliveredCount: 520, revenueEarned: 28400 },
      { id: 'rt-hyd-blr', name: 'Hyderabad → Bengaluru Road', fromFacilityId: 'fac-hyd-1', toFacilityId: 'fac-blr-1', mode: 'road', distanceKm: 500, paused: false, deliveredCount: 460, revenueEarned: 19800 },
      { id: 'rt-blr-che', name: 'Bengaluru → Chennai Road', fromFacilityId: 'fac-blr-1', toFacilityId: 'fac-che-1', mode: 'road', distanceKm: 290, paused: false, deliveredCount: 390, revenueEarned: 14200 },
      { id: 'rt-del-hyd', name: 'Delhi → Hyderabad Rail', fromFacilityId: 'fac-del-1', toFacilityId: 'fac-hyd-1', mode: 'rail', distanceKm: 1260, paused: false, deliveredCount: 310, revenueEarned: 18500 },
      { id: 'rt-lon-par', name: 'London Hub → Heathrow Drone', fromFacilityId: 'fac-lon-1', toFacilityId: 'fac-lon-2', mode: 'drone', distanceKm: 25, paused: false, deliveredCount: 610, revenueEarned: 12500 },
      { id: 'rt-nyc-sao', name: 'New York → Sao Paulo Air', fromFacilityId: 'fac-nyc-1', toFacilityId: 'fac-sao-1', mode: 'air', distanceKm: 7680, paused: false, deliveredCount: 190, revenueEarned: 24100 },
    ];

    const mkCargo = (n) => Array.from({ length: n }, (_, k) => ({
      id: `pkg-${k}`,
      category: k % 2 === 0 ? 'express' : 'standard',
      originCityId: 'gbr-london',
      destCityId: 'ind-delhi',
      reward: 65,
      capacityUnits: 1,
      state: 'in_transit',
    }));

    const vehicles = [
      { id: 'veh-air-1', type: 'cargo_aircraft', name: 'SkyFreighter 777', level: 2, assignedRouteId: 'rt-lon-nyc', progress: 0.42, direction: 1, cargo: mkCargo(8), status: 'en_route', totalDeliveries: 412, totalTrips: 48 },
      { id: 'veh-air-2', type: 'cargo_aircraft', name: 'Eurasia Express', level: 2, assignedRouteId: 'rt-lon-del', progress: 0.55, direction: 1, cargo: mkCargo(8), status: 'en_route', totalDeliveries: 380, totalTrips: 42 },
      { id: 'veh-air-3', type: 'cargo_aircraft', name: 'Pacific Wing', level: 2, assignedRouteId: 'rt-tok-syd', progress: 0.35, direction: 1, cargo: mkCargo(6), status: 'en_route', totalDeliveries: 240, totalTrips: 31 },
      { id: 'veh-air-4', type: 'cargo_aircraft', name: 'TransAm Jet', level: 2, assignedRouteId: 'rt-nyc-lax', progress: 0.48, direction: 1, cargo: mkCargo(6), status: 'en_route', totalDeliveries: 355, totalTrips: 39 },
      { id: 'veh-sea-1', type: 'cargo_ship', name: 'MV Parcel Titan', level: 2, assignedRouteId: 'rt-mum-sin', progress: 0.45, direction: 1, cargo: mkCargo(12), status: 'en_route', totalDeliveries: 295, totalTrips: 22 },
      { id: 'veh-sea-2', type: 'cargo_ship', name: 'MV Pacific Star', level: 2, assignedRouteId: 'rt-sin-tok', progress: 0.52, direction: 1, cargo: mkCargo(12), status: 'en_route', totalDeliveries: 310, totalTrips: 24 },
      { id: 'veh-trn-1', type: 'train', name: 'Deccan Rail Freight', level: 2, assignedRouteId: 'rt-del-mum', progress: 0.44, direction: 1, cargo: mkCargo(10), status: 'en_route', totalDeliveries: 520, totalTrips: 64 },
      { id: 'veh-trn-2', type: 'train', name: 'Central Corridor Rail', level: 2, assignedRouteId: 'rt-del-hyd', progress: 0.62, direction: -1, cargo: mkCargo(8), status: 'en_route', totalDeliveries: 310, totalTrips: 38 },
      { id: 'veh-trk-1', type: 'truck', name: 'Heavy Hauler 01', level: 2, assignedRouteId: 'rt-hyd-blr', progress: 0.38, direction: 1, cargo: mkCargo(6), status: 'en_route', totalDeliveries: 460, totalTrips: 75 },
      { id: 'veh-ev-1', type: 'electric_van', name: 'VoltCourier EV', level: 2, assignedRouteId: 'rt-blr-che', progress: 0.30, direction: 1, cargo: mkCargo(4), status: 'en_route', totalDeliveries: 390, totalTrips: 92 },
      { id: 'veh-van-1', type: 'delivery_van', name: 'CityVan Express', level: 2, assignedRouteId: 'rt-blr-che', progress: 0.68, direction: -1, cargo: mkCargo(4), status: 'en_route', totalDeliveries: 310, totalTrips: 84 },
      { id: 'veh-moto-1', type: 'motorcycle', name: 'MetroSprint Bike', level: 2, assignedRouteId: 'rt-hyd-blr', progress: 0.72, direction: -1, cargo: mkCargo(2), status: 'en_route', totalDeliveries: 280, totalTrips: 140 },
      { id: 'veh-drn-1', type: 'drone', name: 'AeroDrop Quad', level: 2, assignedRouteId: 'rt-lon-par', progress: 0.50, direction: 1, cargo: mkCargo(2), status: 'en_route', totalDeliveries: 610, totalTrips: 215 },
    ];

    const upgraded = {
      ...base,
      cash: 148500,
      companyStage: 5,
      reputation: 94,
      prestigeLevel: 1,
      prestigeMultiplier: 1.25,
      tutorialStep: 99,
      unlockedCountryIds: ['GBR', 'IND', 'USA', 'JPN', 'SGP', 'AUS', 'BRA'],
      facilities,
      routes,
      vehicles,
      cityGrowth: {
        'gbr-london': 3,
        'ind-mumbai': 3,
        'ind-delhi': 3,
        'ind-hyderabad': 2,
        'jpn-tokyo': 3,
      },
      unlockedResearchIds: ['route_opt_1', 'green_fleet_1', 'auto_sort_1', 'customs_fast_1'],
      economy: {
        ...base.economy,
        totalDeliveries: 4572,
        totalRevenue: 348700,
        totalExpenses: 112400,
        revenuePerMin: 2450,
        expensePerMin: 680,
        netProfitPerMin: 1770,
      },
      lastSavedAt: now,
    };

    await new Promise((resolve, reject) => {
      const tx = db.transaction('saves', 'readwrite');
      tx.objectStore('saves').put(upgraded, 'primary_save');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  });
}

async function run() {
  const proc = startPreview();
  try {
    await waitForServer('http://127.0.0.1:4173');
    const browser = await chromium.launch({
      headless: true,
      args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-webgl', '--ignore-gpu-blocklist'],
    });
    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
    const page = await context.newPage();
    page.on('pageerror', (err) => console.error('[PAGEERROR]', err.message));

    await page.goto('http://127.0.0.1:4173');
    await page.locator('[data-testid="earth-viewport"] canvas').waitFor({ state: 'visible', timeout: 25000 });
    // Wait for initial auto-save so we preserve the exact valid GameStateData schema
    for (let w = 0; w < 20; w++) {
      const hasSave = await page.evaluate(async () => {
        const db = await new Promise((resolve) => {
          const req = indexedDB.open('parcel_planet_db', 1);
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => resolve(null);
        });
        if (!db || !db.objectStoreNames.contains('saves')) return false;
        const val = await new Promise((resolve) => {
          const tx = db.transaction('saves', 'readonly');
          const r = tx.objectStore('saves').get('primary_save');
          r.onsuccess = () => resolve(r.result);
          r.onerror = () => resolve(null);
        });
        return !!val;
      });
      if (hasSave) break;
      await page.waitForTimeout(500);
    }

    // Inject Level 5 global logistics save and reload
    await injectRichSave(page);
    await page.reload();
    await page.locator('[data-testid="earth-viewport"] canvas').waitFor({ state: 'visible', timeout: 25000 });
    await page.waitForTimeout(2500);

    // Dismiss tutorial if visible
    const skipBtn = page.getByRole('button', { name: 'Skip', exact: true });
    if (await skipBtn.isVisible().catch(() => false)) await skipBtn.click();

    const getPerf = () => page.evaluate(() => window.__PARCEL_PLANET_PERF__);
    const searchInput = page.getByLabel('Search countries and cities');

    const shot = async (name) => {
      await page.screenshot({ path: path.join(OUT_DIR, name) });
      console.log('[SHOT]', name);
    };

    // 1. Planet View (India/Europe/Africa + active global routes)
    await page.getByTitle('Reset to Planet View').click();
    await page.waitForTimeout(1400);
    await shot('01_planet_asia_europe.png');

    // 2. Planet View rotated to Americas (focus New York then zoom out)
    await searchInput.fill('United States');
    await page.getByRole('button', { name: /United States/i }).first().click();
    await page.waitForTimeout(1200);
    await shot('05_country_usa.png');
    await page.getByTitle('Zoom Out').click();
    await page.waitForTimeout(400);
    await page.getByTitle('Zoom Out').click();
    await page.waitForTimeout(900);
    await shot('02_planet_americas.png');

    // 3. Country View: India (3D highways, railway corridors, forests, Himalayas)
    await searchInput.fill('India');
    await page.getByRole('button', { name: /India\s+Asia/i }).first().click();
    await page.waitForTimeout(1600);
    await shot('03_country_india.png');

    // 4. Country View: United Kingdom
    await searchInput.fill('United Kingdom');
    await page.getByRole('button', { name: /United Kingdom\s+Europe/i }).first().click();
    await page.waitForTimeout(1600);
    await shot('04_country_uk.png');

    // 5. City Views: London, Mumbai, Delhi, Hyderabad, Tokyo
    const selectCity = async (query, pattern, cityId, filename, extraZoom = 0) => {
      await searchInput.fill(query);
      await page.getByRole('button', { name: pattern }).first().click();
      const deadline = Date.now() + 8000;
      while (Date.now() < deadline) {
        const p = await getPerf();
        if (p?.cityLoaded === cityId) break;
        await page.waitForTimeout(200);
      }
      for (let z = 0; z < extraZoom; z++) {
        await page.getByTitle('Zoom In').click();
        await page.waitForTimeout(300);
      }
      await page.waitForTimeout(1400);
      await shot(filename);
    };

    await selectCity('London', /London\s+United Kingdom/i, 'gbr-london', '07_city_london.png');
    await selectCity('Mumbai', /Mumbai\s+India/i, 'ind-mumbai', '06_city_mumbai.png');
    await selectCity('Delhi', /Delhi\s+India/i, 'ind-delhi', '08_city_delhi.png');
    await selectCity('Hyderabad', /Hyderabad\s+India/i, 'ind-hyderabad', '09_city_hyderabad.png');
    await selectCity('Bengaluru', /Bengaluru\s+India/i, 'ind-bengaluru', '10_city_bengaluru.png', 0);
    await selectCity('Tokyo', /Tokyo\s+Japan/i, 'jpn-tokyo', '18_city_tokyo.png', 0);

    // 6. East Asia & Pacific Planet View
    await page.getByTitle('Zoom Out').click();
    await page.waitForTimeout(350);
    await page.getByTitle('Zoom Out').click();
    await page.waitForTimeout(350);
    await page.getByTitle('Zoom Out').click();
    await page.waitForTimeout(900);
    await shot('17_planet_asia_pacific.png');

    // 7. Land/Air/Sea Corridors in Country View
    await searchInput.fill('India');
    await page.getByRole('button', { name: /India\s+Asia/i }).first().click();
    await page.waitForTimeout(1400);
    await shot('12_fleet_land_corridors.png');

    await page.getByTitle('Zoom Out').click();
    await page.waitForTimeout(900);
    await shot('11_fleet_air_sea_corridors.png');

    // 8. Gameplay UI Panels (Build, Logistics, Overview, Progress) with clean Country/City backdrop
    await searchInput.fill('London');
    await page.getByRole('button', { name: /London\s+United Kingdom/i }).first().click();
    await page.waitForTimeout(1400);
    await page.getByTitle('Zoom Out').click();
    await page.waitForTimeout(600);
    await page.getByRole('button', { name: 'Build', exact: true }).click();
    await page.waitForTimeout(500);
    await shot('13_infra_build_panel.png');

    await page.getByRole('button', { name: 'Logistics', exact: true }).click();
    await page.waitForTimeout(500);
    await shot('14_gameplay_logistics_routes.png');

    await page.getByRole('button', { name: 'Overview', exact: true }).click();
    await page.waitForTimeout(500);
    await shot('15_gameplay_overview_dashboard.png');

    await page.getByRole('button', { name: 'Progress', exact: true }).click();
    await page.waitForTimeout(500);
    await shot('16_gameplay_progress_research.png');

    await browser.close();
    console.log('All 18 showcase screenshots captured at 1920x1080!');
  } finally {
    proc.kill();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
