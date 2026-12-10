import { expect, test } from '@playwright/test';

test.describe('PARCEL PLANET — Phase 16 UX & 10-Step Tutorial', () => {
  test('walks a new player through all 10 interactive tutorial steps and verifies Help & Replay', async ({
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

    const tut = page.getByTestId('tutorial-overlay');
    await expect(tut).toContainText('Step 1 of 10');

    // Step 1 -> Step 2
    await tut.getByRole('button', { name: 'Continue' }).click();
    await expect(tut).toContainText('Step 2 of 10');

    // Step 2 -> Step 3 (select country)
    await tut.getByRole('button', { name: 'Open United Kingdom' }).click();
    await expect(tut).toContainText('Step 3 of 10');

    // Step 3 -> Step 4 (inspect city)
    await tut.getByRole('button', { name: 'Inspect London' }).click();
    await expect(tut).toContainText('Step 4 of 10');

    // Step 4 -> Step 5 (open Build)
    await tut.getByRole('button', { name: 'Open Build' }).click();
    await expect(tut).toContainText('Step 5 of 10');

    // Step 5 -> Step 6 (create actual route in Logistics)
    await tut.getByRole('button', { name: 'Open Logistics' }).click();
    await page.getByRole('button', { name: /Create Route/i }).click();
    await expect(tut).toContainText('Step 6 of 10');

    // Step 6 -> Step 7 (assign vehicle in Fleet)
    await page.getByRole('button', { name: /^Fleet/i }).click();
    await page.getByRole('button', { name: 'Auto-Assign Idle' }).click();
    await expect(tut).toContainText('Step 7 of 10');

    // Step 7 -> Step 8 (wait for first actual delivery at 4x speed)
    await page.getByTitle('4x speed').click();
    await expect(tut).toContainText('Step 8 of 10', { timeout: 25000 });

    // Step 8 -> Step 9 -> Step 10 -> Finish
    await tut.getByRole('button', { name: 'Continue' }).click();
    await expect(tut).toContainText('Step 9 of 10');
    await tut.getByRole('button', { name: 'Continue' }).click();
    await expect(tut).toContainText('Step 10 of 10');
    await tut.getByRole('button', { name: 'Finish Tutorial' }).click();
    await expect(tut).toBeHidden();

    // Verify tutorial stays dismissed on reload
    await page.waitForTimeout(350);
    await page.reload();
    await expect(page.locator('[data-testid="earth-viewport"] canvas')).toBeVisible({
      timeout: 25000,
    });
    await expect(page.getByTestId('tutorial-overlay')).toBeHidden();

    // Verify Help modal (H) and Replay Tutorial from Settings
    await page.keyboard.press('h');
    await expect(page.getByText('Controls & Quick Guide')).toBeVisible();
    await page.keyboard.press('Escape');

    await page.getByTitle('Settings').click();
    await page.getByRole('button', { name: 'Replay Beginner Tutorial' }).click();
    await expect(page.getByTestId('tutorial-overlay')).toContainText('Step 1 of 10');

    expect(errors).toEqual([]);
  });
});
