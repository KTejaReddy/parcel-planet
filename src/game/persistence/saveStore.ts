import type { GameStateData } from '../simulation/types';
import { SAVE_VERSION } from '../simulation/engine';

const DB_NAME = 'parcel_planet_db';
const DB_VERSION = 1;
const STORE_NAME = 'saves';
const SAVE_KEY = 'primary_save';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function migrateSaveState(raw: unknown): GameStateData | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<GameStateData>;
  if (typeof obj.cash !== 'number' || !Array.isArray(obj.facilities)) {
    return null;
  }
  return {
    ...(obj as GameStateData),
    saveVersion: SAVE_VERSION,
    lastSavedAt: typeof obj.lastSavedAt === 'number' ? obj.lastSavedAt : Date.now(),
    simSpeed: obj.simSpeed ?? 1,
    reputation: typeof obj.reputation === 'number' ? obj.reputation : 50,
    prestigeLevel: typeof obj.prestigeLevel === 'number' ? obj.prestigeLevel : 0,
    prestigeMultiplier: typeof obj.prestigeMultiplier === 'number' ? obj.prestigeMultiplier : 1,
    cityGrowth: obj.cityGrowth && typeof obj.cityGrowth === 'object' ? obj.cityGrowth : {},
    lifecycle: obj.lifecycle ?? {
      waiting: 0,
      sorting: 0,
      inTransit: 0,
      awaitingTransfer: 0,
      delayed: 0,
      failed: 0,
      delivered: obj.economy?.totalDeliveries ?? 0,
    },
    tutorialStep: typeof obj.tutorialStep === 'number' ? obj.tutorialStep : 99,
    unlockedResearchIds: Array.isArray(obj.unlockedResearchIds) ? obj.unlockedResearchIds : [],
    contracts: Array.isArray(obj.contracts) ? obj.contracts : [],
    alerts: Array.isArray(obj.alerts) ? obj.alerts : [],
  };
}

export async function saveGameToDb(state: GameStateData): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const db = await openDb();
  const payload: GameStateData = { ...state, lastSavedAt: Date.now(), saveVersion: SAVE_VERSION };
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(payload, SAVE_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function loadGameFromDb(): Promise<GameStateData | null> {
  if (typeof indexedDB === 'undefined') return null;
  const db = await openDb();
  const raw = await new Promise<unknown>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(SAVE_KEY);
    req.onsuccess = () => resolve(req.result ?? null);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return migrateSaveState(raw);
}

export async function clearSaveDb(): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(SAVE_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export function exportSaveJson(state: GameStateData): string {
  return JSON.stringify({ ...state, lastSavedAt: Date.now() }, null, 2);
}

export function importSaveJson(jsonStr: string): GameStateData | null {
  try {
    const parsed = JSON.parse(jsonStr);
    return migrateSaveState(parsed);
  } catch {
    return null;
  }
}
