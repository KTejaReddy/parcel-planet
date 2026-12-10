import { expect, test } from '@playwright/test';

const SHOT_DIR =
  'C:/Users/tejar/.gemini/antigravity/brain/09f846aa-39ee-403d-aaf9-e6e7d25a0d1d/scratch';

test.describe('PARCEL PLANET E2E Audit Suite', () => {
  test('1. Camera levels, country/city search, selection & WebGL performance metrics', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.goto('/');
    const canvas = page.locator('[data-testid="earth-viewport"] canvas');
    await expect(canvas).toBeVisible({ timeout: 25000 });

    // Planet view
    await page.getByTitle('Reset to Planet View').click();
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${SHOT_DIR}/audit_planet_view.png` });

    const perfPlanet = await page.evaluate(
      () => (window as unknown as Record<string, unknown>).__PARCEL_PLANET_PERF__
    );
    expect(perfPlanet).toBeDefined();
    console.log('PERF_PLANET:', JSON.stringify(perfPlanet));

    // Search for India (Country View)
    const searchInput = page.getByLabel('Search countries and cities');
    await searchInput.fill('India');
    await page.getByRole('button', { name: /India\s+Asia/i }).click();
    await expect(page.getByTestId('selected-country-name')).toHaveText('India');
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${SHOT_DIR}/audit_country_view.png` });

    // Inspect Mumbai (City View) — verify Mumbai panel & construction sync!
    await page.getByRole('button', { name: /Mumbai\s+Inspect/i }).click();
    await expect(page.getByTestId('selected-city-name')).toHaveText('Mumbai');
    await page.waitForTimeout(1600);
    await page.screenshot({ path: `${SHOT_DIR}/v2_city_mumbai.png` });

    // Verify Build panel defaults construction city to Mumbai, India (not Tokyo)
    await page.getByRole('button', { name: 'Build', exact: true }).click();
    await expect(page.getByText('Target: Mumbai, India')).toBeVisible();
    await page.screenshot({ path: `${SHOT_DIR}/v2_infra_mumbai.png` });

    // Inspect London via Search (City View)
    await searchInput.fill('London');
    await page.getByRole('button', { name: /London\s+United Kingdom/i }).click();
    await expect(page.getByTestId('selected-city-name')).toHaveText('London');
    await page.waitForTimeout(1600);
    await page.screenshot({ path: `${SHOT_DIR}/v2_city_london.png` });

    // Inspect Delhi via Search (City View)
    await searchInput.fill('Delhi');
    await page.getByRole('button', { name: /Delhi\s+India/i }).first().click();
    await expect(page.getByTestId('selected-city-name')).toContainText('Delhi');
    await page.waitForTimeout(2200);
    await page.screenshot({ path: `${SHOT_DIR}/v2_city_delhi.png` });

    const perfCity = await page.evaluate(
      () => (window as unknown as Record<string, unknown>).__PARCEL_PLANET_PERF__
    );
    console.log('PERF_CITY:', JSON.stringify(perfCity));

    expect(errors).toEqual([]);
  });

  test('2. Infrastructure build, route creation, fleet assignment, live deliveries & research', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.goto('/');
    await expect(page.locator('[data-testid="earth-viewport"] canvas')).toBeVisible({
      timeout: 25000,
    });

    // Build a new Local Depot in Manchester via Build tab
    await page.getByRole('button', { name: 'Build', exact: true }).click();
    await page.getByRole('button', { name: 'Build Facility' }).click();

    // Open Logistics -> Routes and create London <-> Birmingham route
    await page.getByRole('button', { name: 'Logistics', exact: true }).click();
    await page.getByRole('button', { name: /Create Route/i }).click();

    // Switch to Fleet inside Logistics and use Auto-Assign Idle
    await page.getByRole('button', { name: /^Fleet/i }).click();
    await page.getByRole('button', { name: 'Auto-Assign Idle' }).click();

    // Speed up to 4x and verify deliveries & revenue
    await page.getByTitle('4x speed').click();
    await expect(async () => {
      const delText = await page.getByTestId('hud-deliveries').textContent();
      expect(Number(delText?.replace(/,/g, '') ?? '0')).toBeGreaterThan(0);
    }).toPass({ timeout: 30000 });

    // Check Overview Parcel Lifecycle
    await page.getByRole('button', { name: 'Overview', exact: true }).click();
    await expect(page.getByText('Parcel Lifecycle')).toBeVisible();
    await expect(page.getByText(/Fuel: \$/)).toBeVisible();

    // Open Progress -> Research, unlock a node, and check Contracts
    await page.getByRole('button', { name: 'Progress', exact: true }).click();
    await page.getByRole('button', { name: /Research \(\$450\)/i }).click();
    await expect(page.getByText('UNLOCKED')).toBeVisible();

    await page.getByRole('button', { name: 'Contracts', exact: true }).click();
    await expect(page.getByText('First Mile Express')).toBeVisible();

    await page.screenshot({ path: `${SHOT_DIR}/audit_gameplay_view.png` });
    expect(errors).toEqual([]);
  });

  test('3. Quality settings profiling & IndexedDB save persistence across reload', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.goto('/');
    await expect(page.locator('[data-testid="earth-viewport"] canvas')).toBeVisible({
      timeout: 25000,
    });

    // Test quality toggle via Settings modal (balanced -> low -> high)
    await page.getByTitle('Settings').click();
    await page.getByRole('button', { name: 'low', exact: true }).click();
    await page.waitForTimeout(600);
    const perfLow = await page.evaluate(
      () => (window as unknown as Record<string, unknown>).__PARCEL_PLANET_PERF__
    );
    console.log('PERF_LOW:', JSON.stringify(perfLow));

    await page.getByRole('button', { name: 'high', exact: true }).click();
    await page.waitForTimeout(600);
    const perfHigh = await page.evaluate(
      () => (window as unknown as Record<string, unknown>).__PARCEL_PLANET_PERF__
    );
    console.log('PERF_HIGH:', JSON.stringify(perfHigh));
    await page.keyboard.press('Escape');

    // Create a route (auto-saves to IndexedDB), wait for IDB commit, reload, and verify route persists
    await page.getByRole('button', { name: 'Logistics', exact: true }).click();
    await page.getByRole('button', { name: /Create Route/i }).click();
    await expect(page.getByText('London ↔ Birmingham (ROAD)', { exact: true })).toBeVisible();
    await page.waitForTimeout(400);

    await page.reload();
    await expect(page.locator('[data-testid="earth-viewport"] canvas')).toBeVisible({
      timeout: 25000,
    });
    await page.getByRole('button', { name: 'Logistics', exact: true }).click();
    await expect(page.getByText('London ↔ Birmingham (ROAD)', { exact: true })).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('4. All 7 continents visual verification & initial load timing', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    const t0 = Date.now();
    await page.goto('/');
    await expect(page.locator('[data-testid="earth-viewport"] canvas')).toBeVisible({
      timeout: 25000,
    });
    const loadMs = Date.now() - t0;
    console.log('INITIAL_LOAD_MS:', loadMs);

    const searchInput = page.getByLabel('Search countries and cities');
    const targets: Array<[string, RegExp, string]> = [
      ['United States', /United States of America\s+North America/i, 'rc_na.png'],
      ['Brazil', /Brazil\s+South America/i, 'rc_sa.png'],
      ['France', /France\s+Europe/i, 'rc_eu.png'],
      ['Nigeria', /Nigeria\s+Africa/i, 'rc_af.png'],
      ['Japan', /Japan\s+Asia/i, 'rc_as.png'],
      ['Australia', /Australia\s+Oceania/i, 'rc_oc.png'],
      ['Antarctica', /Antarctica\s+Antarctica/i, 'rc_at.png'],
    ];

    for (const [q, rx, fname] of targets) {
      await searchInput.fill(q);
      await page.getByRole('button', { name: rx }).first().click();
      await page.waitForTimeout(900);
      await page.screenshot({ path: `${SHOT_DIR}/${fname}` });
    }

    expect(errors).toEqual([]);
  });
});
