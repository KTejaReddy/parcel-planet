import { create } from 'zustand';
import { soundEngine } from '../audio/SoundEngine';
import { computeCountryFrameDistance } from '../camera/GlobeCamera';
import { FACILITY_SPECS, type FacilityType } from '../facilities/catalog';
import { isNearCoast } from '../geography/projection';
import type { CityData, CountryData, MountainPeak, RiverSegment } from '../geography/types';
import {
  clearSaveDb,
  importSaveJson,
  loadGameFromDb,
  saveGameToDb,
} from '../persistence/saveStore';
import { RESEARCH_NODES } from '../progression/research';
import {
  applyOfflineProgress,
  autoAssignIdleVehicles,
  createInitialGameState,
  nextId,
  stepSimulation,
  validateFacilityPlacement,
  validateRouteCreation,
} from '../simulation/engine';
import type { GameStateData, OfflineReport } from '../simulation/types';
import { VEHICLE_SPECS, type TransportMode, type VehicleType } from '../vehicles/catalog';

export type NavSection = 'overview' | 'world' | 'build' | 'logistics' | 'progress';
export type QualityLevel = 'high' | 'balanced' | 'low';
export type UiScale = 'compact' | 'normal' | 'large';

export interface UserSettings {
  quality: QualityLevel;
  sfxVolume: number;
  musicVolume: number;
  muted: boolean;
  cameraSensitivity: number;
  showControlGuide: boolean;
  reducedMotion: boolean;
  uiScale: UiScale;
}

const SETTINGS_KEY = 'parcel_planet_settings_v1';

const DEFAULT_SETTINGS: UserSettings = {
  quality: 'balanced',
  sfxVolume: 0.45,
  musicVolume: 0.2,
  muted: false,
  cameraSensitivity: 1.0,
  showControlGuide: true,
  reducedMotion: false,
  uiScale: 'normal',
};

function loadSettings(): UserSettings {
  if (typeof localStorage === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function saveSettings(s: UserSettings): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {}
}

export interface ToastNotice {
  id: string;
  message: string;
  kind: 'success' | 'error' | 'info';
}

interface GameStore {
  loaded: boolean;
  countries: CountryData[];
  cities: CityData[];
  mountains: MountainPeak[];
  rivers: RiverSegment[];
  game: GameStateData | null;

  // UI & Navigation state
  activeTab: NavSection;
  drawerOpen: boolean;
  selectedCountryId: string | null;
  selectedCityId: string | null;
  selectedFacilityId: string | null;
  selectedRouteId: string | null;
  cameraLod: 'planet' | 'country' | 'city';
  quality: QualityLevel;
  settings: UserSettings;
  helpOpen: boolean;
  settingsOpen: boolean;
  offlineReport: OfflineReport | null;
  toasts: ToastNotice[];
  flyToTarget: { lat: number; lon: number; dist: number; seq: number } | null;
  cameraZoomCmd: { delta: number; seq: number } | null;

  // Actions
  initWorld: () => Promise<void>;
  tick: (dtSec: number) => void;
  setActiveTab: (tab: NavSection) => void;
  setDrawerOpen: (open: boolean) => void;
  setCameraLod: (lod: 'planet' | 'country' | 'city') => void;
  setQuality: (q: QualityLevel) => void;
  updateSettings: (patch: Partial<UserSettings>) => void;
  setHelpOpen: (open: boolean) => void;
  setSettingsOpen: (open: boolean) => void;
  selectCountry: (countryId: string | null, fly?: boolean) => void;
  selectCity: (cityId: string | null, fly?: boolean) => void;
  selectFacility: (facilityId: string | null, fly?: boolean) => void;
  selectRoute: (routeId: string | null) => void;
  flyTo: (lat: number, lon: number, dist?: number) => void;
  zoomCamera: (delta: number) => void;
  focusSelected: () => void;
  dismissOfflineReport: () => void;
  pushToast: (message: string, kind?: 'success' | 'error' | 'info') => void;

  // Gameplay actions
  setSimSpeed: (speed: 0 | 1 | 2 | 4) => void;
  buildFacility: (type: FacilityType, cityId: string) => boolean;
  upgradeFacility: (facilityId: string) => boolean;
  demolishFacility: (facilityId: string) => void;
  createRoute: (fromId: string, toId: string, mode: TransportMode) => boolean;
  toggleRoutePause: (routeId: string) => void;
  deleteRoute: (routeId: string) => void;
  buyVehicle: (type: VehicleType) => boolean;
  assignVehicle: (vehicleId: string, routeId: string | null) => void;
  autoAssignIdle: () => void;
  upgradeVehicle: (vehicleId: string) => boolean;
  unlockResearch: (nodeId: string) => boolean;
  claimContract: (contractId: string) => boolean;
  triggerPrestige: () => boolean;
  setTutorialStep: (step: number) => void;
  advanceTutorial: () => void;
  prevTutorialStep: () => void;
  skipTutorial: () => void;
  replayTutorial: () => void;
  resetSave: () => Promise<void>;
  importSave: (jsonStr: string) => Promise<boolean>;
}

let flySeq = 1;
let zoomSeq = 1;

const initialSettings = loadSettings();
soundEngine.sfxVolume = initialSettings.sfxVolume;
soundEngine.musicVolume = initialSettings.musicVolume;
soundEngine.setMuted(initialSettings.muted);

export const useGameStore = create<GameStore>((set, get) => ({
  loaded: false,
  countries: [],
  cities: [],
  mountains: [],
  rivers: [],
  game: null,

  activeTab: 'world',
  drawerOpen: false,
  selectedCountryId: null,
  selectedCityId: null,
  selectedFacilityId: null,
  selectedRouteId: null,
  cameraLod: 'planet',
  quality: initialSettings.quality,
  settings: initialSettings,
  helpOpen: false,
  settingsOpen: false,
  offlineReport: null,
  toasts: [],
  flyToTarget: null,
  cameraZoomCmd: null,

  initWorld: async () => {
    if (get().loaded) return;
    const base = import.meta.env.BASE_URL;
    const [cRes, cityRes, mtnRes, rivRes] = await Promise.all([
      fetch(`${base}assets/geo/countries.json`),
      fetch(`${base}assets/geo/cities.json`),
      fetch(`${base}assets/geo/mountains.json`),
      fetch(`${base}assets/geo/rivers.json`),
    ]);
    const countries: CountryData[] = await cRes.json();
    const rawCities: CityData[] = await cityRes.json();
    const mountains: MountainPeak[] = await mtnRes.json();
    const rivers: RiverSegment[] = await rivRes.json();

    const cities = rawCities.map((c, idx) => ({
      ...c,
      isCoastal: idx < 320 ? isNearCoast(c.lat, c.lon, countries) : false,
    }));

    const saved = await loadGameFromDb();
    let game: GameStateData;
    let offlineReport: OfflineReport | null = null;

    if (saved) {
      const elapsed = Date.now() - saved.lastSavedAt;
      const res = applyOfflineProgress(saved, elapsed);
      game = res.nextState;
      offlineReport = res.report;
    } else {
      game = createInitialGameState(cities);
    }

    set({
      loaded: true,
      countries,
      cities,
      mountains,
      rivers,
      game,
      offlineReport,
      selectedCountryId: game.unlockedCountryIds[0] ?? 'GBR',
    });
  },

  tick: (dtSec) => {
    const { game, cities } = get();
    if (!game) return;
    const prevDel = game.economy.totalDeliveries;
    let next = stepSimulation(game, dtSec, cities);
    if (next !== game) {
      if (next.economy.totalDeliveries > prevDel) {
        soundEngine.playDelivery();
      }
      // Tutorial Step 7 (index 6): First Delivery completed -> advance to Step 8 (index 7)
      if (next.tutorialStep === 6 && next.economy.totalDeliveries >= 1) {
        next = { ...next, tutorialStep: 7 };
      }
      set({ game: next });
    }
  },

  setActiveTab: (tab) => {
    soundEngine.playClick();
    set({ activeTab: tab, drawerOpen: tab !== 'world' });
  },

  setDrawerOpen: (open) => set({ drawerOpen: open }),

  setCameraLod: (lod) => set({ cameraLod: lod }),

  setQuality: (quality) => {
    const nextSettings = { ...get().settings, quality };
    saveSettings(nextSettings);
    set({ quality, settings: nextSettings });
  },

  updateSettings: (patch) => {
    const nextSettings = { ...get().settings, ...patch };
    saveSettings(nextSettings);
    soundEngine.sfxVolume = nextSettings.sfxVolume;
    soundEngine.musicVolume = nextSettings.musicVolume;
    soundEngine.setMuted(nextSettings.muted);
    set({ settings: nextSettings, quality: nextSettings.quality });
  },

  setHelpOpen: (helpOpen) => set({ helpOpen }),
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),

  selectCountry: (countryId, fly = false) => {
    const { countries, game } = get();
    set({
      selectedCountryId: countryId,
      selectedCityId: null,
      selectedFacilityId: null,
    });
    if (fly && countryId) {
      const c = countries.find((x) => x.id === countryId);
      if (c) {
        flySeq += 1;
        const dist = computeCountryFrameDistance(c.bbox);
        set({ flyToTarget: { lat: c.centroid[1], lon: c.centroid[0], dist, seq: flySeq } });
      }
    }
    if (game && game.tutorialStep === 1 && countryId) {
      const nextGame = { ...game, tutorialStep: 2 };
      set({ game: nextGame });
      saveGameToDb(nextGame);
    }
  },

  selectCity: (cityId, fly = false) => {
    const { cities, game } = get();
    const city = cities.find((c) => c.id === cityId) ?? null;
    set({
      selectedCityId: cityId,
      selectedCountryId: city ? city.countryId : get().selectedCountryId,
      selectedFacilityId: null,
    });
    if (fly && city) {
      flySeq += 1;
      set({ flyToTarget: { lat: city.lat, lon: city.lon, dist: 10.62, seq: flySeq } });
    }
    if (game && game.tutorialStep === 2 && cityId) {
      const nextGame = { ...game, tutorialStep: 3 };
      set({ game: nextGame });
      saveGameToDb(nextGame);
    }
  },

  selectFacility: (facilityId, fly = false) => {
    const { game } = get();
    const fac = game?.facilities.find((f) => f.id === facilityId) ?? null;
    set({
      selectedFacilityId: facilityId,
      selectedCityId: fac ? fac.cityId : get().selectedCityId,
      selectedCountryId: fac ? fac.countryId : get().selectedCountryId,
    });
    if (fly && fac) {
      flySeq += 1;
      set({ flyToTarget: { lat: fac.lat, lon: fac.lon, dist: 10.62, seq: flySeq } });
    }
  },

  selectRoute: (routeId) => set({ selectedRouteId: routeId }),

  flyTo: (lat, lon, dist = 16.5) => {
    flySeq += 1;
    set({ flyToTarget: { lat, lon, dist, seq: flySeq } });
  },

  zoomCamera: (delta) => {
    zoomSeq += 1;
    set({ cameraZoomCmd: { delta, seq: zoomSeq } });
  },

  focusSelected: () => {
    const { selectedCityId, selectedCountryId, selectCity, selectCountry, flyTo } = get();
    if (selectedCityId) selectCity(selectedCityId, true);
    else if (selectedCountryId) selectCountry(selectedCountryId, true);
    else flyTo(20, 78, 25.5);
  },

  dismissOfflineReport: () => set({ offlineReport: null }),

  pushToast: (message, kind = 'info') => {
    const id = nextId('toast');
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, message, kind }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 3200);
  },

  setSimSpeed: (speed) => {
    const { game } = get();
    if (!game) return;
    soundEngine.playClick();
    set({ game: { ...game, simSpeed: speed } });
  },

  buildFacility: (type, cityId) => {
    const { game, cities, pushToast } = get();
    if (!game) return false;
    const city = cities.find((c) => c.id === cityId);
    if (!city) return false;

    const check = validateFacilityPlacement(game, type, city);
    if (!check.ok) {
      pushToast(check.reason ?? 'Cannot build here', 'error');
      return false;
    }

    const spec = FACILITY_SPECS[type];
    const newFac = {
      id: nextId('fac'),
      type,
      name: `${city.name} ${spec.name}`,
      cityId: city.id,
      cityName: city.name,
      countryId: city.countryId,
      lat: city.lat,
      lon: city.lon,
      level: 1,
      queue: [],
      deliveredHere: 0,
      sortedTotal: 0,
    };

    const nextGame: GameStateData = {
      ...game,
      cash: game.cash - spec.buildCost,
      facilities: [...game.facilities, newFac],
      unlockedCountryIds: Array.from(new Set([...game.unlockedCountryIds, city.countryId])),
    };
    soundEngine.playBuild();
    set({ game: nextGame, selectedFacilityId: newFac.id });
    saveGameToDb(nextGame);
    pushToast(`Built ${newFac.name}`, 'success');
    return true;
  },

  upgradeFacility: (facilityId) => {
    const { game, pushToast } = get();
    if (!game) return false;
    const fac = game.facilities.find((f) => f.id === facilityId);
    if (!fac) return false;
    const spec = FACILITY_SPECS[fac.type];
    const cost = Math.round(spec.upgradeBaseCost * Math.pow(1.55, fac.level - 1));
    if (game.cash < cost) {
      pushToast(`Need $${cost.toLocaleString()} to upgrade`, 'error');
      return false;
    }
    const nextGame: GameStateData = {
      ...game,
      cash: game.cash - cost,
      facilities: game.facilities.map((f) => (f.id === facilityId ? { ...f, level: f.level + 1 } : f)),
      tutorialStep: game.tutorialStep === 7 ? 8 : game.tutorialStep,
    };
    soundEngine.playBuild();
    set({ game: nextGame });
    saveGameToDb(nextGame);
    pushToast(`Upgraded ${fac.name} to Lv.${fac.level + 1}`, 'success');
    return true;
  },

  demolishFacility: (facilityId) => {
    const { game, pushToast } = get();
    if (!game) return;
    if (game.facilities.length <= 1) {
      pushToast('Cannot demolish your last facility', 'error');
      return;
    }
    const removedRoutes = new Set(
      game.routes
        .filter((r) => r.fromFacilityId === facilityId || r.toFacilityId === facilityId)
        .map((r) => r.id)
    );
    const nextGame: GameStateData = {
      ...game,
      facilities: game.facilities.filter((f) => f.id !== facilityId),
      routes: game.routes.filter((r) => !removedRoutes.has(r.id)),
      vehicles: game.vehicles.map((v) =>
        v.assignedRouteId && removedRoutes.has(v.assignedRouteId)
          ? { ...v, assignedRouteId: null, progress: 0, cargo: [], status: 'idle' }
          : v
      ),
    };
    set({ game: nextGame, selectedFacilityId: null });
    saveGameToDb(nextGame);
    pushToast('Facility demolished', 'info');
  },

  createRoute: (fromId, toId, mode) => {
    const { game, pushToast } = get();
    if (!game) return false;
    const check = validateRouteCreation(game, fromId, toId, mode);
    if (!check.ok || !check.distanceKm) {
      pushToast(check.reason ?? 'Invalid route', 'error');
      return false;
    }
    const from = game.facilities.find((f) => f.id === fromId)!;
    const to = game.facilities.find((f) => f.id === toId)!;
    const route = {
      id: nextId('route'),
      name: `${from.cityName} ↔ ${to.cityName} (${mode.toUpperCase()})`,
      fromFacilityId: fromId,
      toFacilityId: toId,
      mode,
      distanceKm: check.distanceKm,
      paused: false,
      deliveredCount: 0,
      revenueEarned: 0,
    };
    const nextGame: GameStateData = {
      ...game,
      routes: [...game.routes, route],
      tutorialStep: game.tutorialStep <= 4 ? 5 : game.tutorialStep,
    };
    soundEngine.playBuild();
    set({ game: nextGame, selectedRouteId: route.id });
    saveGameToDb(nextGame);
    pushToast(`Created route: ${route.name}`, 'success');
    return true;
  },

  toggleRoutePause: (routeId) => {
    const { game } = get();
    if (!game) return;
    const nextGame = {
      ...game,
      routes: game.routes.map((r) => (r.id === routeId ? { ...r, paused: !r.paused } : r)),
    };
    set({ game: nextGame });
    saveGameToDb(nextGame);
  },

  deleteRoute: (routeId) => {
    const { game, pushToast } = get();
    if (!game) return;
    const nextGame: GameStateData = {
      ...game,
      routes: game.routes.filter((r) => r.id !== routeId),
      vehicles: game.vehicles.map((v) =>
        v.assignedRouteId === routeId
          ? { ...v, assignedRouteId: null, progress: 0, cargo: [], status: 'idle' }
          : v
      ),
    };
    set({ game: nextGame, selectedRouteId: null });
    saveGameToDb(nextGame);
    pushToast('Route removed', 'info');
  },

  buyVehicle: (type) => {
    const { game, pushToast } = get();
    if (!game) return false;
    const spec = VEHICLE_SPECS[type];
    if (game.companyStage < spec.unlockStage) {
      pushToast(`Requires Stage ${spec.unlockStage}`, 'error');
      return false;
    }
    if (game.cash < spec.cost) {
      pushToast(`Need $${spec.cost.toLocaleString()}`, 'error');
      return false;
    }
    const count = game.vehicles.filter((v) => v.type === type).length + 1;
    const veh = {
      id: nextId('veh'),
      type,
      name: `${spec.name} #${count}`,
      level: 1,
      assignedRouteId: null,
      progress: 0,
      direction: 1 as const,
      cargo: [],
      status: 'idle' as const,
      totalDeliveries: 0,
      totalTrips: 0,
    };
    const nextGame: GameStateData = {
      ...game,
      cash: game.cash - spec.cost,
      vehicles: [...game.vehicles, veh],
    };
    soundEngine.playBuild();
    set({ game: nextGame });
    saveGameToDb(nextGame);
    pushToast(`Purchased ${veh.name}`, 'success');
    return true;
  },

  assignVehicle: (vehicleId, routeId) => {
    const { game, pushToast } = get();
    if (!game) return;
    const veh = game.vehicles.find((v) => v.id === vehicleId);
    if (!veh) return;
    if (routeId) {
      const route = game.routes.find((r) => r.id === routeId);
      if (!route) return;
      if (VEHICLE_SPECS[veh.type].mode !== route.mode) {
        pushToast(`${VEHICLE_SPECS[veh.type].name} cannot run on ${route.mode} routes`, 'error');
        return;
      }
    }
    let facilities = game.facilities;
    if (veh.cargo.length > 0 && veh.assignedRouteId) {
      const prevRoute = game.routes.find((r) => r.id === veh.assignedRouteId);
      if (prevRoute) {
        facilities = game.facilities.map((f) =>
          f.id === prevRoute.fromFacilityId
            ? { ...f, queue: [...f.queue, ...veh.cargo] }
            : f
        );
      }
    }
    const nextGame: GameStateData = {
      ...game,
      facilities,
      vehicles: game.vehicles.map((v) =>
        v.id === vehicleId
          ? {
              ...v,
              assignedRouteId: routeId,
              progress: 0,
              direction: 1,
              cargo: [],
              status: routeId ? 'en_route' : 'idle',
            }
          : v
      ),
      tutorialStep: game.tutorialStep === 5 && routeId ? 6 : game.tutorialStep,
    };
    soundEngine.playClick();
    set({ game: nextGame });
    saveGameToDb(nextGame);
    pushToast(routeId ? `Assigned ${veh.name} to route` : `Unassigned ${veh.name}`, 'success');
  },

  autoAssignIdle: () => {
    const { game, pushToast } = get();
    if (!game) return;
    const { nextState, assignedCount } = autoAssignIdleVehicles(game);
    if (assignedCount === 0) {
      pushToast('No idle vehicles matched active routes', 'info');
      return;
    }
    const finalState =
      nextState.tutorialStep === 5 ? { ...nextState, tutorialStep: 6 } : nextState;
    soundEngine.playBuild();
    set({ game: finalState });
    saveGameToDb(finalState);
    pushToast(`Auto-assigned ${assignedCount} idle vehicle(s)`, 'success');
  },

  upgradeVehicle: (vehicleId) => {
    const { game, pushToast } = get();
    if (!game) return false;
    const veh = game.vehicles.find((v) => v.id === vehicleId);
    if (!veh) return false;
    const cost = Math.round(VEHICLE_SPECS[veh.type].cost * 0.65 * veh.level);
    if (game.cash < cost) {
      pushToast(`Need $${cost.toLocaleString()} to upgrade`, 'error');
      return false;
    }
    const nextGame: GameStateData = {
      ...game,
      cash: game.cash - cost,
      vehicles: game.vehicles.map((v) => (v.id === vehicleId ? { ...v, level: v.level + 1 } : v)),
      tutorialStep: game.tutorialStep === 7 ? 8 : game.tutorialStep,
    };
    soundEngine.playBuild();
    set({ game: nextGame });
    saveGameToDb(nextGame);
    pushToast(`Upgraded ${veh.name} to Lv.${veh.level + 1}`, 'success');
    return true;
  },

  unlockResearch: (nodeId) => {
    const { game, pushToast } = get();
    if (!game) return false;
    const node = RESEARCH_NODES.find((n) => n.id === nodeId);
    if (!node) return false;
    if (game.unlockedResearchIds.includes(nodeId)) return false;
    if (game.companyStage < node.minStage) {
      pushToast(`Requires Stage ${node.minStage}`, 'error');
      return false;
    }
    if (node.prereq && !game.unlockedResearchIds.includes(node.prereq)) {
      pushToast('Prerequisite research not unlocked', 'error');
      return false;
    }
    if (game.cash < node.cost) {
      pushToast(`Need $${node.cost.toLocaleString()}`, 'error');
      return false;
    }
    const nextGame: GameStateData = {
      ...game,
      cash: game.cash - node.cost,
      unlockedResearchIds: [...game.unlockedResearchIds, nodeId],
    };
    soundEngine.playBuild();
    set({ game: nextGame });
    saveGameToDb(nextGame);
    pushToast(`Researched ${node.name}!`, 'success');
    return true;
  },

  claimContract: (contractId) => {
    const { game, pushToast } = get();
    if (!game) return false;
    const c = game.contracts.find((x) => x.id === contractId);
    if (!c || !c.completed || c.claimed) return false;
    const nextGame: GameStateData = {
      ...game,
      cash: game.cash + c.rewardCash,
      contracts: game.contracts.map((x) => (x.id === contractId ? { ...x, claimed: true } : x)),
    };
    soundEngine.playDelivery();
    set({ game: nextGame });
    saveGameToDb(nextGame);
    pushToast(`Claimed +$${c.rewardCash.toLocaleString()} contract bonus!`, 'success');
    return true;
  },

  triggerPrestige: () => {
    const { game, cities, pushToast } = get();
    if (!game || game.companyStage < 5) {
      pushToast('Prestige requires Stage 5 (Global Corporation)', 'error');
      return false;
    }
    const nextLevel = (game.prestigeLevel ?? 0) + 1;
    const nextMult = Number((1 + 0.25 * Math.sqrt(nextLevel)).toFixed(2));
    const fresh = createInitialGameState(cities);
    const nextGame: GameStateData = {
      ...fresh,
      prestigeLevel: nextLevel,
      prestigeMultiplier: nextMult,
      reputation: Math.min(100, (game.reputation ?? 50) + 10),
      tutorialStep: 99,
    };
    soundEngine.playBuild();
    set({ game: nextGame, selectedFacilityId: null, selectedRouteId: null });
    saveGameToDb(nextGame);
    pushToast(`Global IPO Prestige Lv.${nextLevel}! Permanent ${nextMult}x bonus active!`, 'success');
    return true;
  },

  setTutorialStep: (step) => {
    const { game } = get();
    if (!game) return;
    const nextGame = { ...game, tutorialStep: step };
    set({ game: nextGame });
    saveGameToDb(nextGame);
  },

  advanceTutorial: () => {
    const { game } = get();
    if (!game) return;
    const nextStep = game.tutorialStep >= 9 ? 99 : game.tutorialStep + 1;
    const nextGame = { ...game, tutorialStep: nextStep };
    set({ game: nextGame });
    saveGameToDb(nextGame);
  },

  prevTutorialStep: () => {
    const { game } = get();
    if (!game || game.tutorialStep <= 0 || game.tutorialStep >= 99) return;
    const nextGame = { ...game, tutorialStep: game.tutorialStep - 1 };
    set({ game: nextGame });
    saveGameToDb(nextGame);
  },

  skipTutorial: () => {
    const { game } = get();
    if (!game) return;
    const nextGame = { ...game, tutorialStep: 99 };
    set({ game: nextGame });
    saveGameToDb(nextGame);
  },

  replayTutorial: () => {
    const { game } = get();
    if (!game) return;
    const nextGame = { ...game, tutorialStep: 0 };
    set({ game: nextGame, settingsOpen: false });
    saveGameToDb(nextGame);
  },

  resetSave: async () => {
    const { cities, pushToast } = get();
    await clearSaveDb();
    const fresh = createInitialGameState(cities);
    set({ game: fresh, selectedFacilityId: null, selectedRouteId: null, offlineReport: null });
    await saveGameToDb(fresh);
    pushToast('Started a fresh company save', 'info');
  },

  importSave: async (jsonStr) => {
    const parsed = importSaveJson(jsonStr);
    if (!parsed) {
      get().pushToast('Invalid save file format', 'error');
      return false;
    }
    set({ game: parsed });
    await saveGameToDb(parsed);
    get().pushToast('Save imported successfully', 'success');
    return true;
  },
}));
