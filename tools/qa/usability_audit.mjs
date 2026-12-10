import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT_DIR = 'C:/Users/tejar/.gemini/antigravity/brain/09f846aa-39ee-403d-aaf9-e6e7d25a0d1d/scratch/ux_audit';
fs.mkdirSync(OUT_DIR, { recursive: true });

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
  throw new Error('Preview server timeout');
}

async function run() {
  await waitForServer('http://localhost:4173');
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-webgl', '--ignore-gpu-blocklist'],
  });

  // 1. Desktop 1280x800 Fresh Player + Tutorial + 5 Nav Sections
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto('http://localhost:4173');
  await page.locator('[data-testid="earth-viewport"] canvas').waitFor({ state: 'visible', timeout: 25000 });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(OUT_DIR, '01_desktop_tutorial_step1.png') });

  // Advance to Step 5 (Logistics -> Routes) and screenshot
  const tut = page.getByTestId('tutorial-overlay');
  await tut.getByRole('button', { name: 'Continue' }).click();
  await tut.getByRole('button', { name: 'Open United Kingdom' }).click();
  await tut.getByRole('button', { name: 'Inspect London' }).click();
  await tut.getByRole('button', { name: 'Open Build' }).click();
  await tut.getByRole('button', { name: 'Open Logistics' }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT_DIR, '02_desktop_tut5_logistics.png') });

  // Create route -> Step 6 -> Fleet -> Step 7 -> Finish
  await page.getByRole('button', { name: /Create Route/i }).click();
  await page.getByRole('button', { name: /^Fleet/i }).click();
  await page.getByRole('button', { name: 'Auto-Assign Idle' }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT_DIR, '03_desktop_tut7_fleet.png') });

  // Skip rest of tutorial to inspect clean 5-section navigation
  await tut.getByRole('button', { name: 'Skip', exact: true }).click();

  for (const [tab, fname] of [
    ['Overview', '04_nav_overview.png'],
    ['Build', '05_nav_build.png'],
    ['Progress', '06_nav_progress.png'],
  ]) {
    await page.getByRole('button', { name: tab, exact: true }).click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT_DIR, fname) });
  }

  // 2. Tablet / Smaller Screen 820x720 check
  await page.setViewportSize({ width: 820, height: 720 });
  await page.getByRole('button', { name: 'World', exact: true }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT_DIR, '07_tablet_world.png') });

  await page.getByRole('button', { name: 'Overview', exact: true }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT_DIR, '08_tablet_overview.png') });

  await browser.close();
  server.kill();
  console.log('Usability audit screenshots captured to', OUT_DIR);
}

run().catch((e) => {
  console.error(e);
  server.kill();
  process.exit(1);
});
