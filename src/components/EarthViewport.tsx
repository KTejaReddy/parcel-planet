import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GlobeCamera } from '../game/camera/GlobeCamera';
import { LAND_RADIUS, latLonToVector3 } from '../game/geography/projection';
import { saveGameToDb } from '../game/persistence/saveStore';
import { useGameStore } from '../game/store/useGameStore';
import { generateCityDiorama, type CityDiorama } from '../game/world/CityGenerator';
import { generateCountryDetail, type CountryDetailHandle } from '../game/world/CountryDetailLayer';
import { buildDioramaScenery, type SceneryHandle } from '../game/world/DioramaScenery';
import { buildEarth, sampleLandSurfaceRadius, type BuiltEarth } from '../game/world/EarthBuilder';
import { NetworkRenderer } from '../game/world/NetworkRenderer';

export const EarthViewport: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const loaded = useGameStore((s) => s.loaded);
  const countries = useGameStore((s) => s.countries);
  const cities = useGameStore((s) => s.cities);
  const mountains = useGameStore((s) => s.mountains);
  const rivers = useGameStore((s) => s.rivers);
  const selectedCountryId = useGameStore((s) => s.selectedCountryId);
  const selectedCityId = useGameStore((s) => s.selectedCityId);
  const cameraLod = useGameStore((s) => s.cameraLod);
  const flyToTarget = useGameStore((s) => s.flyToTarget);
  const cameraZoomCmd = useGameStore((s) => s.cameraZoomCmd);
  const quality = useGameStore((s) => s.quality);
  const settings = useGameStore((s) => s.settings);

  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sunRef = useRef<THREE.DirectionalLight | null>(null);
  const cameraCtrlRef = useRef<GlobeCamera | null>(null);
  const earthRef = useRef<BuiltEarth | null>(null);
  const networkRef = useRef<NetworkRenderer | null>(null);
  const hoveredCountryRef = useRef<string | null>(null);
  const cityGroupRef = useRef<THREE.Group | null>(null);
  const cityCacheRef = useRef<Map<string, CityDiorama>>(new Map());
  const activeCityRef = useRef<CityDiorama | null>(null);
  const countryGroupRef = useRef<THREE.Group | null>(null);
  const countryCacheRef = useRef<Map<string, CountryDetailHandle>>(new Map());
  const activeCountryRef = useRef<CountryDetailHandle | null>(null);
  const cityRingRef = useRef<THREE.Mesh | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !loaded || countries.length === 0) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#1c2638');

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Studio diorama lighting with warm ambient fill
    const hemi = new THREE.HemisphereLight('#e6f6ff', '#4a5d48', 1.05);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fff8e8', 1.65);
    sun.position.set(22, 18, 16);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 65;
    const d = 14;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    scene.add(sun);
    sunRef.current = sun;

    const rimLight = new THREE.DirectionalLight('#60b8ff', 0.45);
    rimLight.position.set(-20, -10, -18);
    scene.add(rimLight);

    // Camera-side fill light so Country & City views on every longitude have clear daylight
    const camFill = new THREE.DirectionalLight('#fffaf0', 0.25);
    camFill.position.set(0, 15, 25);
    scene.add(camFill);

    const earth = buildEarth(countries, rivers);
    scene.add(earth.root);
    earthRef.current = earth;

    const network = new NetworkRenderer();
    network.initCityMarkers(cities);
    scene.add(network.root);
    networkRef.current = network;

    const countryDetailRoot = new THREE.Group();
    countryDetailRoot.name = 'ActiveCountryDetailRoot';
    scene.add(countryDetailRoot);
    countryGroupRef.current = countryDetailRoot;

    const cityDioramaRoot = new THREE.Group();
    cityDioramaRoot.name = 'ActiveCityDioramaRoot';
    scene.add(cityDioramaRoot);
    cityGroupRef.current = cityDioramaRoot;

    // City focus / construction preview ring
    const ringGeom = new THREE.RingGeometry(0.16, 0.19, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    });
    const cityRing = new THREE.Mesh(ringGeom, ringMat);
    cityRing.visible = false;
    scene.add(cityRing);
    cityRingRef.current = cityRing;

    let scenery: SceneryHandle | null = null;
    let disposed = false;

    buildDioramaScenery(countries, cities, mountains).then((s) => {
      if (disposed) {
        s.dispose();
        return;
      }
      scenery = s;
      s.setLod(globeCam.getLodLevel());
      scene.add(s.root);
    });

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const pickAt = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, globeCam.camera);
    };

    const globeCam = new GlobeCamera(width / height, renderer.domElement, {
      onLodChange: (lod) => {
        useGameStore.getState().setCameraLod(lod);
        scenery?.setLod(lod);
        network.setLodMode(lod);
        camFill.position.copy(globeCam.camera.position);
        camFill.intensity = lod === 'city' ? 1.15 : lod === 'country' ? 0.72 : 0.25;
        // Cull continent shadow casting in City View so shadow pass focuses on local buildings
        const castEarthShadows = lod !== 'city';
        for (const m of earth.countryMeshes) {
          m.castShadow = castEarthShadows;
        }
      },
      onHoverMove: (x, y) => {
        pickAt(x, y);
        const hits = raycaster.intersectObjects(earth.countryMeshes, false);
        const cid = hits.length > 0 ? (hits[0].object.userData.countryId as string) : null;
        if (hoveredCountryRef.current !== cid) {
          hoveredCountryRef.current = cid;
          renderer.domElement.style.cursor = cid ? 'pointer' : 'grab';
        }
      },
      onDoubleClickSelect: (x, y) => {
        pickAt(x, y);
        const state = useGameStore.getState();
        if (network.cityInstancedMesh) {
          const cityHits = raycaster.intersectObject(network.cityInstancedMesh, false);
          if (cityHits.length > 0 && cityHits[0].instanceId !== undefined) {
            const cid = network.getCityIdByInstance(cityHits[0].instanceId);
            if (cid) {
              state.selectCity(cid, true);
              return;
            }
          }
        }
        const countryHits = raycaster.intersectObjects(earth.countryMeshes, false);
        if (countryHits.length > 0) {
          const countryId = countryHits[0].object.userData.countryId as string;
          state.selectCountry(countryId, true);
        }
      },
      onSelectClick: (x, y) => {
        pickAt(x, y);
        const state = useGameStore.getState();

        // 1. Check facilities first
        const facHits = raycaster.intersectObjects(network.pickableFacilityMeshes, false);
        if (facHits.length > 0) {
          const fid = facHits[0].object.userData.facilityId as string;
          state.selectFacility(fid, true);
          return;
        }

        // 2. Check instanced city markers
        if (network.cityInstancedMesh) {
          const cityHits = raycaster.intersectObject(network.cityInstancedMesh, false);
          if (cityHits.length > 0 && cityHits[0].instanceId !== undefined) {
            const cid = network.getCityIdByInstance(cityHits[0].instanceId);
            if (cid) {
              state.selectCity(cid, true);
              return;
            }
          }
        }

        // 3. Check country polygons
        const countryHits = raycaster.intersectObjects(earth.countryMeshes, false);
        if (countryHits.length > 0) {
          const countryId = countryHits[0].object.userData.countryId as string;
          state.selectCountry(countryId, false);
        }
      },
    });
    cameraCtrlRef.current = globeCam;

    // Fly to starter UK depot smoothly on launch
    globeCam.flyTo(51.5, -0.12, 18.5);

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const stepDeg = Math.max(2, (globeCam.getDistance() - 10.2) * 1.1);
      if (e.key === 'ArrowLeft') globeCam.rotateBy(0, -stepDeg);
      else if (e.key === 'ArrowRight') globeCam.rotateBy(0, stepDeg);
      else if (e.key === 'ArrowUp') globeCam.rotateBy(stepDeg * 0.7, 0);
      else if (e.key === 'ArrowDown') globeCam.rotateBy(-stepDeg * 0.7, 0);
      else if (e.key === '+' || e.key === '=') globeCam.zoomBy(-1.6);
      else if (e.key === '-' || e.key === '_') globeCam.zoomBy(1.6);
      else if (e.key.toLowerCase() === 'f') useGameStore.getState().focusSelected();
      else if (e.key.toLowerCase() === 'h') {
        const st = useGameStore.getState();
        st.setHelpOpen(!st.helpOpen);
      } else if (e.key === 'Escape') {
        const st = useGameStore.getState();
        if (st.helpOpen) st.setHelpOpen(false);
        else if (st.settingsOpen) st.setSettingsOpen(false);
        else if (st.drawerOpen) st.setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      renderer.setSize(w, h);
      globeCam.resize(w / h);
    };
    window.addEventListener('resize', onResize);

    let lastTime = performance.now();
    let lastSimTime = performance.now();
    let saveAccum = 0;
    let rafId = 0;
    let frameCount = 0;
    let fpsAccum = 0;
    let measuredFps = 60;
    let avgFrameMs = 16.7;
    let worstFrameMs = 16.7;

    // Fixed simulation tick decoupled from rendering frame rate, using real elapsed dt
    const simTimer = window.setInterval(() => {
      const now = performance.now();
      const simDt = Math.min(2.0, (now - lastSimTime) / 1000);
      lastSimTime = now;
      useGameStore.getState().tick(simDt);
      saveAccum += simDt;
      if (saveAccum >= 15) {
        saveAccum = 0;
        const game = useGameStore.getState().game;
        if (game) saveGameToDb(game);
      }
    }, 250);

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const rawDt = (now - lastTime) / 1000;
      const dt = Math.max(0.001, Math.min(0.1, rawDt));
      lastTime = now;

      frameCount += 1;
      fpsAccum += rawDt;
      const rawMs = rawDt * 1000;
      if (rawMs < 500 && rawMs > worstFrameMs) worstFrameMs = Number(rawMs.toFixed(1));
      if (fpsAccum >= 0.5) {
        measuredFps = Math.round(frameCount / fpsAccum);
        avgFrameMs = Number(((fpsAccum / frameCount) * 1000).toFixed(1));
        frameCount = 0;
        fpsAccum = 0;
      }

      const cpuT0 = performance.now();
      const game = useGameStore.getState().game;
      if (game) {
        network.sync(game.facilities, game.routes, game.vehicles);
      }

      globeCam.update(dt);
      if (activeCityRef.current && cityDioramaRoot.visible) {
        activeCityRef.current.update(dt);
      }
      const cpuUpdateMs = Number((performance.now() - cpuT0).toFixed(2));

      const renT0 = performance.now();
      renderer.render(scene, globeCam.camera);
      const renderCallMs = Number((performance.now() - renT0).toFixed(2));

      const perfMem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
      // Expose live render metrics & scene instrumentation for QA profiling
      const prevPerf = (window as unknown as Record<string, Record<string, unknown>>).__PARCEL_PLANET_PERF__ ?? {};
      const st = useGameStore.getState();
      const lodNow = globeCam.getLodLevel();
      const activeCity = cityDioramaRoot.visible ? activeCityRef.current : null;
      (window as unknown as Record<string, unknown>).__PARCEL_PLANET_PERF__ = {
        ...prevPerf,
        drawCalls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
        fps: measuredFps,
        frameMs: avgFrameMs,
        worstFrameMs,
        cpuUpdateMs,
        renderCallMs,
        jsHeapMb: perfMem ? Math.round(perfMem.usedJSHeapSize / (1024 * 1024)) : null,
        quality: st.quality,
        lod: lodNow,
        sceneMode: lodNow,
        selectedCountry: st.selectedCountryId,
        selectedCity: st.selectedCityId,
        cityLoaded: activeCity?.cityId ?? null,
        visibleBuildingCount: activeCity?.stats.buildingCount ?? 0,
        visibleRoadCount: activeCity?.stats.roadCount ?? 0,
        countryCorridorActive: countryDetailRoot.visible,
        cameraTarget: globeCam.getTargetLatLon(),
        cameraDist: Number(globeCam.getDistance().toFixed(2)),
      };
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      window.clearInterval(simTimer);
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      globeCam.dispose();
      earth.dispose();
      network.dispose();
      scenery?.dispose();
      for (const cd of cityCacheRef.current.values()) {
        cd.dispose();
      }
      cityCacheRef.current.clear();
      for (const ctry of countryCacheRef.current.values()) {
        ctry.dispose();
      }
      countryCacheRef.current.clear();
      ringGeom.dispose();
      ringMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [loaded, countries, cities, mountains, rivers]);

  // Highlight selected country & its curved border
  useEffect(() => {
    earthRef.current?.setSelectedCountry(selectedCountryId);
  }, [selectedCountryId]);

  // Lazy city diorama loading + city focus highlight ring
  useEffect(() => {
    const cityRoot = cityGroupRef.current;
    const ring = cityRingRef.current;
    if (!cityRoot || !ring) return;

    const city = selectedCityId ? cities.find((c) => c.id === selectedCityId) : null;
    if (!city) {
      ring.visible = false;
      cityRoot.visible = false;
      return;
    }

    // Position city focus ring on sphere surface
    const ringR = sampleLandSurfaceRadius(city.lat, city.lon) + 0.028;
    const pos = latLonToVector3(city.lat, city.lon, ringR);
    ring.position.copy(pos);
    ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), pos.clone().normalize());
    ring.rotation.x += 0; // aligned to surface normal
    const alignQ = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      pos.clone().normalize()
    );
    ring.quaternion.copy(alignQ);
    ring.visible = true;

    const showCity = cameraLod === 'city';
    ring.visible = cameraLod === 'country';
    cityRoot.visible = showCity;
    if (!showCity) return;

    const cached = cityCacheRef.current.get(city.id);
    if (cached) {
      if (activeCityRef.current && activeCityRef.current !== cached) {
        cityRoot.remove(activeCityRef.current.group);
      }
      if (!cityRoot.children.includes(cached.group)) {
        cityRoot.add(cached.group);
      }
      activeCityRef.current = cached;
      return;
    }

    let cancelled = false;
    const growthTier = useGameStore.getState().game?.cityGrowth?.[city.id] ?? 1;
    const t0 = performance.now();
    generateCityDiorama(city, countries, growthTier).then((diorama) => {
      if (cancelled) {
        diorama.dispose();
        return;
      }
      const cityGenMs = Number((performance.now() - t0).toFixed(1));
      const perfObj = (window as unknown as Record<string, Record<string, unknown>>).__PARCEL_PLANET_PERF__;
      if (perfObj) perfObj.cityGenMs = cityGenMs;
      // LRU bound: max 4 cached cities
      if (cityCacheRef.current.size >= 4) {
        const oldestKey = cityCacheRef.current.keys().next().value;
        if (oldestKey) {
          const old = cityCacheRef.current.get(oldestKey);
          if (old) {
            cityRoot.remove(old.group);
            old.dispose();
          }
          cityCacheRef.current.delete(oldestKey);
        }
      }
      cityCacheRef.current.set(city.id, diorama);
      if (activeCityRef.current) {
        cityRoot.remove(activeCityRef.current.group);
      }
      cityRoot.add(diorama.group);
      activeCityRef.current = diorama;
    });

    return () => {
      cancelled = true;
    };
  }, [selectedCityId, cameraLod, cities, countries]);

  // Lazy regional Country View detail layer (corridors + regional trees + city beacons)
  useEffect(() => {
    const cRoot = countryGroupRef.current;
    if (!cRoot) return;

    const showCountry = cameraLod === 'country' && !!selectedCountryId;
    cRoot.visible = showCountry;
    if (!showCountry || !selectedCountryId) return;

    const country = countries.find((c) => c.id === selectedCountryId);
    if (!country) return;

    const cached = countryCacheRef.current.get(country.id);
    if (cached) {
      if (activeCountryRef.current && activeCountryRef.current !== cached) {
        cRoot.remove(activeCountryRef.current.group);
      }
      if (!cRoot.children.includes(cached.group)) {
        cRoot.add(cached.group);
      }
      activeCountryRef.current = cached;
      return;
    }

    let cancelled = false;
    generateCountryDetail(country, cities, countries).then((handle) => {
      if (cancelled) {
        handle.dispose();
        return;
      }
      if (countryCacheRef.current.size >= 6) {
        const oldestKey = countryCacheRef.current.keys().next().value;
        if (oldestKey) {
          const old = countryCacheRef.current.get(oldestKey);
          if (old) {
            cRoot.remove(old.group);
            old.dispose();
          }
          countryCacheRef.current.delete(oldestKey);
        }
      }
      countryCacheRef.current.set(country.id, handle);
      if (activeCountryRef.current) {
        cRoot.remove(activeCountryRef.current.group);
      }
      cRoot.add(handle.group);
      activeCountryRef.current = handle;
    });

    return () => {
      cancelled = true;
    };
  }, [selectedCountryId, cameraLod, countries, cities]);

  // Handle fly-to requests from search/panels
  useEffect(() => {
    if (!flyToTarget || !cameraCtrlRef.current) return;
    cameraCtrlRef.current.flyTo(flyToTarget.lat, flyToTarget.lon, flyToTarget.dist);
  }, [flyToTarget]);

  // Handle zoom +/- commands from bottom camera bar
  useEffect(() => {
    if (!cameraZoomCmd || !cameraCtrlRef.current) return;
    cameraCtrlRef.current.zoomBy(cameraZoomCmd.delta);
  }, [cameraZoomCmd]);

  // Sync camera sensitivity & reduced motion preferences
  useEffect(() => {
    if (!cameraCtrlRef.current) return;
    cameraCtrlRef.current.sensitivity = settings.cameraSensitivity;
    cameraCtrlRef.current.reducedMotion = settings.reducedMotion;
  }, [settings.cameraSensitivity, settings.reducedMotion]);

  // Apply graphics quality settings dynamically
  useEffect(() => {
    const renderer = rendererRef.current;
    const sun = sunRef.current;
    if (!renderer || !sun) return;
    if (quality === 'low') {
      renderer.setPixelRatio(1);
      renderer.shadowMap.enabled = false;
      sun.castShadow = false;
    } else if (quality === 'balanced') {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      renderer.shadowMap.enabled = true;
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
    } else {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.shadowMap.enabled = true;
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
    }
  }, [quality]);

  return (
    <div ref={containerRef} className="fixed inset-0 w-full h-full z-0" data-testid="earth-viewport" />
  );
};
