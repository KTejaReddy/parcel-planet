import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';

const ROOT = process.cwd();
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

async function sampleCity(page, cityQuery, rx) {
  const searchInput = page.getByLabel('Search countries and cities');
  await searchInput.fill(cityQuery);
  await page.getByRole('button', { name: rx }).first().click();
  // Warm up 2.0s
  await page.waitForTimeout(2000);

  const samples = [];
  for (let i = 0; i < 8; i++) {
    await page.waitForTimeout(350);
    const p = await page.evaluate(() => window.__PARCEL_PLANET_PERF__);
    samples.push(p);
  }
  const fpsList = samples.map((s) => s.fps).sort((a, b) => a - b);
  const avgFps = (fpsList.reduce((a, b) => a + b, 0) / fpsList.length).toFixed(1);
  const low1Pct = fpsList[0];
  const avgFrameMs = (samples.reduce((a, b) => a + b.frameMs, 0) / samples.length).toFixed(1);
  const avgCpuMs = (samples.reduce((a, b) => a + (b.cpuUpdateMs ?? 0), 0) / samples.length).toFixed(2);
  const avgRenMs = (samples.reduce((a, b) => a + (b.renderCallMs ?? 0), 0) / samples.length).toFixed(2);
  const last = samples[samples.length - 1];
  console.log(
    `${cityQuery.padEnd(10)} | avgFPS=${avgFps} 1%low=${low1Pct} frameMs=${avgFrameMs} cpuMs=${avgCpuMs} renMs=${avgRenMs} dc=${last.drawCalls} tris=${last.triangles} heap=${last.jsHeapMb}MB`
  );
}

async function run() {
  await waitForServer('http://localhost:4173');
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-webgl', '--ignore-gpu-blocklist'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto('http://localhost:4173');
  await page.locator('[data-testid="earth-viewport"] canvas').waitFor({ state: 'visible', timeout: 25000 });
  const skip = page.getByRole('button', { name: 'Skip', exact: true });
  if (await skip.isVisible()) await skip.click();

  await page.getByTitle('Reset to Planet View').click();
  await page.waitForTimeout(1800);
  const planetP = await page.evaluate(() => window.__PARCEL_PLANET_PERF__);
  console.log('Planet    |', JSON.stringify({ fps: planetP.fps, frameMs: planetP.frameMs, cpuMs: planetP.cpuUpdateMs, renMs: planetP.renderCallMs, dc: planetP.drawCalls, tris: planetP.triangles }));

  await sampleCity(page, 'Mumbai', /Mumbai\s+India/i);
  await sampleCity(page, 'London', /London\s+United Kingdom/i);
  await sampleCity(page, 'Delhi', /Delhi\s+India/i);
  await sampleCity(page, 'Hyderabad', /Hyderabad\s+India/i);

  await browser.close();
  server.kill();
}

run().catch((e) => {
  console.error(e);
  server.kill();
  process.exit(1);
});
