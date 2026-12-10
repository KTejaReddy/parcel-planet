import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'PARCEL_PLANET_Screenshots');
const DOC_ASSETS = path.join(ROOT, 'PARCEL_PLANET_Documentation_Assets');
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(DOC_ASSETS, { recursive: true });

// Start vite preview server
const server = spawn('npm', ['run', 'preview', '--', '--port', '4173'], {
  cwd: ROOT,
  shell: true,
  stdio: 'ignore',
});

async function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error('Preview server did not start in time');
}

async function run() {
  await waitForServer('http://localhost:4173');
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-webgl', '--ignore-gpu-blocklist'],
  });
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await context.newPage();

  await page.goto('http://localhost:4173');
  await page.locator('[data-testid="earth-viewport"] canvas').waitFor({ state: 'visible', timeout: 25000 });
  await page.waitForTimeout(1500);

  // Skip tutorial for clean showcase shots
  const skipBtn = page.getByRole('button', { name: 'Skip', exact: true });
  if (await skipBtn.isVisible()) {
    await skipBtn.click();
  }

  // 1. Full Earth Planet View (close inspector for pure globe cover shot)
  const closeInsp = page.locator('aside button').first();
  if (await closeInsp.isVisible()) {
    await closeInsp.click();
  }
  await page.getByTitle('Reset to Planet View').click();
  await page.waitForTimeout(1600);
  await page.screenshot({ path: path.join(OUT_DIR, '01_cover_earth.png') });

  // 2-8. All 7 Continents
  const searchInput = page.getByLabel('Search countries and cities');
  const continents = [
    ['United States', /United States of America\s+North America/i, '02_continent_north_america.png'],
    ['Brazil', /Brazil\s+South America/i, '03_continent_south_america.png'],
    ['France', /France\s+Europe/i, '04_continent_europe.png'],
    ['Nigeria', /Nigeria\s+Africa/i, '05_continent_africa.png'],
    ['India', /India\s+Asia/i, '06_continent_asia_india.png'],
    ['Australia', /Australia\s+Oceania/i, '07_continent_oceania.png'],
    ['Antarctica', /Antarctica\s+Antarctica/i, '08_continent_antarctica.png'],
  ];

  for (const [q, rx, fname] of continents) {
    await searchInput.fill(q);
    await page.getByRole('button', { name: rx }).first().click();
    await page.waitForTimeout(1100);
    await page.screenshot({ path: path.join(OUT_DIR, fname) });
  }

  // 9. Mumbai City View
  await searchInput.fill('Mumbai');
  await page.getByRole('button', { name: /Mumbai\s+India/i }).first().click();
  await page.waitForTimeout(1400);
  await page.screenshot({ path: path.join(OUT_DIR, '09_city_mumbai.png') });

  // 10. London City View
  await searchInput.fill('London');
  await page.getByRole('button', { name: /London\s+United Kingdom/i }).first().click();
  await page.waitForTimeout(1400);
  await page.screenshot({ path: path.join(OUT_DIR, '10_city_london.png') });

  // 11. Delhi City View
  await searchInput.fill('Delhi');
  await page.getByRole('button', { name: /Delhi\s+India/i }).first().click();
  await page.waitForTimeout(1400);
  await page.screenshot({ path: path.join(OUT_DIR, '11_city_delhi.png') });

  // 12. Infrastructure Management View
  await page.getByRole('button', { name: 'Infrastructure', exact: true }).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT_DIR, '12_infra_build.png') });

  // Build an expanded global network via real save import to showcase active international routes, airports, seaports, rail, aircraft & ships
  const showcaseSave = {
    saveVersion: 1,
    lastSavedAt: Date.now(),
    simTimeSec: 1450,
    simSpeed: 4,
    cash: 48520,
    companyName: 'Parcel Planet Global',
    companyStage: 5,
    reputation: 84.5,
    prestigeLevel: 1,
    prestigeMultiplier: 1.25,
    tutorialStep: 99,
    unlockedCountryIds: ['GBR', 'FRA', 'IND', 'USA', 'JPN'],
    unlockedResearchIds: ['fleet_1', 'wh_1', 'net_1', 'auto_1', 'biz_1'],
    cityGrowth: { 'gbr-london': 4, 'gbr-birmingham': 3, 'fra-paris': 3, 'ind-mumbai': 4, 'usa-new-york': 4, 'jpn-tokyo': 3 },
    facilities: [
      { id: 'f_lon', type: 'mega_centre', name: 'London Mega Hub', cityId: 'gbr-london', cityName: 'London', countryId: 'GBR', lat: 51.5074, lon: -0.1278, level: 3, queue: [], deliveredHere: 142, sortedTotal: 310, revenueGenerated: 14200 },
      { id: 'f_birm', type: 'sorting_centre', name: 'Birmingham Sorting Centre', cityId: 'gbr-birmingham', cityName: 'Birmingham', countryId: 'GBR', lat: 52.4862, lon: -1.8904, level: 2, queue: [], deliveredHere: 98, sortedTotal: 190, revenueGenerated: 8400 },
      { id: 'f_par', type: 'airport_terminal', name: 'Paris Airport Terminal', cityId: 'fra-paris', cityName: 'Paris', countryId: 'FRA', lat: 48.8566, lon: 2.3522, level: 2, queue: [], deliveredHere: 84, sortedTotal: 165, revenueGenerated: 9600 },
      { id: 'f_nyc', type: 'airport_terminal', name: 'New York Airport Terminal', cityId: 'usa-new-york', cityName: 'New York', countryId: 'USA', lat: 40.7216, lon: -73.9957, level: 2, queue: [], deliveredHere: 112, sortedTotal: 210, revenueGenerated: 18500 },
      { id: 'f_bom', type: 'seaport_terminal', name: 'Mumbai Seaport Terminal', cityId: 'ind-mumbai', cityName: 'Mumbai', countryId: 'IND', lat: 19.076, lon: 72.8777, level: 2, queue: [], deliveredHere: 95, sortedTotal: 175, revenueGenerated: 15100 },
      { id: 'f_tyo', type: 'seaport_terminal', name: 'Tokyo Seaport Terminal', cityId: 'jpn-tokyo', cityName: 'Tokyo', countryId: 'JPN', lat: 35.6762, lon: 139.6503, level: 2, queue: [], deliveredHere: 76, sortedTotal: 140, revenueGenerated: 12900 },
    ],
    routes: [
      { id: 'r_uk', name: 'London ↔ Birmingham (ROAD)', fromFacilityId: 'f_lon', toFacilityId: 'f_birm', mode: 'road', distanceKm: 165, paused: false, deliveredCount: 165, revenueEarned: 7200, fuelCost: 920, utilizationPct: 84 },
      { id: 'r_eu', name: 'London ↔ Paris (RAIL)', fromFacilityId: 'f_lon', toFacilityId: 'f_par', mode: 'rail', distanceKm: 344, paused: false, deliveredCount: 118, revenueEarned: 9400, fuelCost: 1150, utilizationPct: 76 },
      { id: 'r_atl', name: 'Paris ↔ New York (AIR)', fromFacilityId: 'f_par', toFacilityId: 'f_nyc', mode: 'air', distanceKm: 5837, paused: false, deliveredCount: 92, revenueEarned: 24500, fuelCost: 4100, utilizationPct: 88 },
      { id: 'r_ind', name: 'London ↔ Mumbai (AIR)', fromFacilityId: 'f_lon', toFacilityId: 'f_bom', mode: 'air', distanceKm: 7190, paused: false, deliveredCount: 84, revenueEarned: 26800, fuelCost: 4600, utilizationPct: 81 },
      { id: 'r_pac', name: 'Mumbai ↔ Tokyo (SEA)', fromFacilityId: 'f_bom', toFacilityId: 'f_tyo', mode: 'sea', distanceKm: 6735, paused: false, deliveredCount: 68, revenueEarned: 19200, fuelCost: 2800, utilizationPct: 72 },
    ],
    vehicles: [
      { id: 'v1', type: 'delivery_van', name: 'Delivery Van #1', level: 2, assignedRouteId: 'r_uk', progress: 0.35, direction: 1, cargo: [], status: 'en_route', totalDeliveries: 95, totalTrips: 18, revenueGenerated: 4200 },
      { id: 'v2', type: 'truck', name: 'Heavy Truck #1', level: 2, assignedRouteId: 'r_uk', progress: 0.72, direction: -1, cargo: [], status: 'en_route', totalDeliveries: 70, totalTrips: 12, revenueGenerated: 3000 },
      { id: 'v3', type: 'train', name: 'Freight Train #1', level: 2, assignedRouteId: 'r_eu', progress: 0.5, direction: 1, cargo: [], status: 'en_route', totalDeliveries: 118, totalTrips: 14, revenueGenerated: 9400 },
      { id: 'v4', type: 'cargo_aircraft', name: 'Cargo Aircraft #1', level: 2, assignedRouteId: 'r_atl', progress: 0.42, direction: 1, cargo: [], status: 'en_route', totalDeliveries: 92, totalTrips: 11, revenueGenerated: 24500 },
      { id: 'v5', type: 'cargo_aircraft', name: 'Cargo Aircraft #2', level: 2, assignedRouteId: 'r_ind', progress: 0.61, direction: -1, cargo: [], status: 'en_route', totalDeliveries: 84, totalTrips: 10, revenueGenerated: 26800 },
      { id: 'v6', type: 'cargo_ship', name: 'Container Ship #1', level: 2, assignedRouteId: 'r_pac', progress: 0.48, direction: 1, cargo: [], status: 'en_route', totalDeliveries: 68, totalTrips: 6, revenueGenerated: 19200 },
    ],
    contracts: [
      { id: 'c_first_route', title: 'First Mile Express', description: 'Deliver 15 parcels across your initial UK network.', conditionType: 'deliveries', targetDeliveries: 15, progressDeliveries: 15, rewardCash: 650, completed: true, claimed: true, minStage: 1 },
      { id: 'c_express_rush', title: 'Priority Express Challenge', description: 'Deliver 20 high-priority Express parcels.', conditionType: 'express_deliveries', targetDeliveries: 20, progressDeliveries: 20, rewardCash: 1200, completed: true, claimed: true, minStage: 1 },
      { id: 'c_regional_hubs', title: 'Regional Network Builder', description: 'Construct and operate 4 logistics facilities.', conditionType: 'facilities', targetDeliveries: 4, progressDeliveries: 4, rewardCash: 1600, completed: true, claimed: false, minStage: 2 },
      { id: 'c_cross_channel', title: 'International Gateway', description: 'Expand operations into 2 or more countries.', conditionType: 'countries', targetDeliveries: 2, progressDeliveries: 2, rewardCash: 4500, completed: true, claimed: false, minStage: 3 },
      { id: 'c_global_titan', title: 'Planetary Network', description: 'Complete 1,000 total parcel deliveries.', conditionType: 'deliveries', targetDeliveries: 1000, progressDeliveries: 527, rewardCash: 24000, completed: false, claimed: false, minStage: 5 },
    ],
    activeEvent: { id: 'evt_demo', type: 'festival', title: 'Global Shopping Festival', description: '+45% parcel demand and +15% delivery rewards!', remainingSec: 52, demandMult: 1.45, roadSpeedMult: 1.0, airSpeedMult: 1.0, rewardMult: 1.15 },
    economy: { totalRevenue: 87100, totalExpenses: 29450, fuelAndEnergyCost: 13570, maintenanceCost: 6420, facilityOperatingCost: 7850, customsCost: 1610, revenuePerMin: 2840, expensePerMin: 910, netProfitPerMin: 1930, totalDeliveries: 527, expressDeliveries: 114 },
    lifecycle: { waiting: 28, sorting: 14, inTransit: 42, awaitingTransfer: 9, delayed: 2, failed: 3, delivered: 527 },
    financialHistory: [
      { simTimeSec: 1200, cash: 36000, revenuePerMin: 2400, expensePerMin: 880 },
      { simTimeSec: 1450, cash: 48520, revenuePerMin: 2840, expensePerMin: 910 },
    ],
    alerts: [],
  };

  const tmpSavePath = path.join(DOC_ASSETS, 'showcase_save.json');
  fs.writeFileSync(tmpSavePath, JSON.stringify(showcaseSave, null, 2));

  // Import showcase save via Business -> Import Save
  await page.getByRole('button', { name: 'Business', exact: true }).click();
  await page.locator('input[type="file"]').setInputFiles(tmpSavePath);
  await page.waitForTimeout(1500);

  // 13. Network Tab with Active Global Routes
  await page.getByTitle('Reset to Planet View').click();
  await page.getByRole('button', { name: 'Network', exact: true }).click();
  await page.waitForTimeout(1800);
  await page.screenshot({ path: path.join(OUT_DIR, '13_network_active_routes.png') });

  // 14. Fleet Management
  await page.getByRole('button', { name: 'Fleet', exact: true }).click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(OUT_DIR, '14_fleet_management.png') });

  // 15. Overview & Parcel Lifecycle
  await page.getByRole('button', { name: 'Overview', exact: true }).click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(OUT_DIR, '15_overview_lifecycle.png') });

  // 16. Research Tree
  await page.getByRole('button', { name: 'Research', exact: true }).click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(OUT_DIR, '16_research_tree.png') });

  // 17. Contracts
  await page.getByRole('button', { name: 'Contracts', exact: true }).click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(OUT_DIR, '17_contracts.png') });

  // 18. Business & Finances
  await page.getByRole('button', { name: 'Business', exact: true }).click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(OUT_DIR, '18_business_finances.png') });

  // 19. Global Empire Network View (World tab, Europe-India-Asia hub view)
  await page.getByRole('button', { name: 'World', exact: true }).click();
  await searchInput.fill('India');
  await page.getByRole('button', { name: /India\s+Asia/i }).first().click();
  await page.getByTitle('Reset to Planet View').click();
  await page.waitForTimeout(1800);
  await page.screenshot({ path: path.join(OUT_DIR, '19_global_empire_network.png') });

  await browser.close();
  server.kill();
  console.log('Captured all 19 high-res screenshots to', OUT_DIR);
}

run().catch((err) => {
  console.error(err);
  server.kill();
  process.exit(1);
});
