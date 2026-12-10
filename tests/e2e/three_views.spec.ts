import { expect, test } from '@playwright/test';

const SHOT_DIR =
  'C:/Users/tejar/.gemini/antigravity/brain/09f846aa-39ee-403d-aaf9-e6e7d25a0d1d/scratch/three_views';

test.describe('PARCEL PLANET — 3-Mode Visual & Scene Instrumentation', () => {
  test('verifies Planet, Country (India/UK), and City (Mumbai/London/Delhi/Hyderabad) transformations & transitions', async ({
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

    // Skip tutorial for clean screenshots
    const skipBtn = page.getByRole('button', { name: 'Skip', exact: true });
    if (await skipBtn.isVisible()) await skipBtn.click();

    const getPerf = () =>
      page.evaluate(
        () => (window as unknown as Record<string, Record<string, unknown>>).__PARCEL_PLANET_PERF__
      );

    // 1. Full Earth (Planet View)
    await page.getByTitle('Reset to Planet View').click();
    await page.waitForTimeout(1400);
    const pPlanet = await getPerf();
    expect(pPlanet.sceneMode).toBe('planet');
    expect(pPlanet.cityLoaded).toBeNull();
    await page.screenshot({ path: `${SHOT_DIR}/01_planet_view.png` });

    const searchInput = page.getByLabel('Search countries and cities');

    // 2. India Country View
    await searchInput.fill('India');
    await page.getByRole('button', { name: /India\s+Asia/i }).first().click();
    await page.waitForTimeout(1400);
    const pIndia = await getPerf();
    expect(pIndia.sceneMode).toBe('country');
    expect(pIndia.selectedCountry).toBe('IND');
    expect(pIndia.countryCorridorActive).toBe(true);
    await page.screenshot({ path: `${SHOT_DIR}/02_country_india.png` });

    // 3. United Kingdom Country View
    await searchInput.fill('United Kingdom');
    await page.getByRole('button', { name: /United Kingdom\s+Europe/i }).first().click();
    await page.waitForTimeout(1400);
    const pUk = await getPerf();
    expect(pUk.sceneMode).toBe('country');
    expect(pUk.selectedCountry).toBe('GBR');
    expect(pUk.countryCorridorActive).toBe(true);
    await page.screenshot({ path: `${SHOT_DIR}/03_country_uk.png` });

    // 4. London City View
    await page.getByRole('button', { name: /London\s+Inspect/i }).click();
    await expect(page.getByTestId('selected-city-name')).toHaveText('London');
    await expect.poll(async () => (await getPerf()).cityLoaded, { timeout: 6000 }).toBe('gbr-london');
    await page.waitForTimeout(300);
    const pLondon = await getPerf();
    expect(pLondon.sceneMode).toBe('city');
    expect(pLondon.selectedCity).toBe('gbr-london');
    expect(pLondon.cityLoaded).toBe('gbr-london');
    expect(Number(pLondon.visibleBuildingCount)).toBeGreaterThan(40);
    expect(Number(pLondon.visibleRoadCount)).toBeGreaterThan(20);
    await page.screenshot({ path: `${SHOT_DIR}/04_city_london.png` });

    // 5. Mumbai City View
    await searchInput.fill('Mumbai');
    await page.getByRole('button', { name: /Mumbai\s+India/i }).first().click();
    await expect(page.getByTestId('selected-city-name')).toHaveText('Mumbai');
    await page.waitForTimeout(1600);
    const pMumbai = await getPerf();
    expect(pMumbai.sceneMode).toBe('city');
    expect(pMumbai.cityLoaded).toBe('ind-mumbai');
    await page.screenshot({ path: `${SHOT_DIR}/05_city_mumbai.png` });

    // 6. Delhi City View
    await searchInput.fill('Delhi');
    await page.getByRole('button', { name: /Delhi\s+India/i }).first().click();
    await expect(page.getByTestId('selected-city-name')).toContainText('Delhi');
    await page.waitForTimeout(1600);
    const pDelhi = await getPerf();
    expect(pDelhi.sceneMode).toBe('city');
    expect(pDelhi.cityLoaded).toBe('ind-delhi');
    await page.screenshot({ path: `${SHOT_DIR}/06_city_delhi.png` });

    // 7. Hyderabad City View
    await searchInput.fill('Hyderabad');
    await page.getByRole('button', { name: /Hyderabad\s+India/i }).first().click();
    await expect(page.getByTestId('selected-city-name')).toHaveText('Hyderabad');
    await page.waitForTimeout(1600);
    const pHyd = await getPerf();
    expect(pHyd.sceneMode).toBe('city');
    expect(pHyd.cityLoaded).toBe('ind-hyderabad');
    await page.screenshot({ path: `${SHOT_DIR}/07_city_hyderabad.png` });

    // 8. Return from City to Country (India)
    await page.locator('aside button').filter({ hasText: 'India' }).first().click();
    await page.waitForTimeout(1400);
    const pBackCountry = await getPerf();
    expect(pBackCountry.sceneMode).toBe('country');
    expect(pBackCountry.selectedCountry).toBe('IND');
    expect(pBackCountry.selectedCity).toBeNull();
    await page.screenshot({ path: `${SHOT_DIR}/08_return_to_country.png` });

    // 9. Return from Country to Planet
    await page.getByTitle('Reset to Planet View').click();
    await page.waitForTimeout(1400);
    const pBackPlanet = await getPerf();
    expect(pBackPlanet.sceneMode).toBe('planet');
    await page.screenshot({ path: `${SHOT_DIR}/09_return_to_planet.png` });

    // 10. Select a different country & city (Japan -> Tokyo)
    await searchInput.fill('Japan');
    await page.getByRole('button', { name: /Japan\s+Asia/i }).first().click();
    await page.waitForTimeout(1200);
    await page.getByRole('button', { name: /Tokyo\s+Inspect/i }).click();
    await page.waitForTimeout(1500);
    const pTokyo = await getPerf();
    expect(pTokyo.sceneMode).toBe('city');
    expect(pTokyo.cityLoaded).toBe('jpn-tokyo');
    await page.screenshot({ path: `${SHOT_DIR}/10_city_tokyo.png` });

    expect(errors).toEqual([]);
  });
});
