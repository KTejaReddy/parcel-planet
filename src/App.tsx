import React, { useEffect } from 'react';
import { BottomCameraBar } from './components/BottomCameraBar';
import { ContextInspector } from './components/ContextInspector';
import { EarthViewport } from './components/EarthViewport';
import { HelpModal } from './components/HelpModal';
import { LeftNavDrawer } from './components/LeftNavDrawer';
import { OfflineReportModal } from './components/OfflineReportModal';
import { SettingsModal } from './components/SettingsModal';
import { TopStatusBar } from './components/TopStatusBar';
import { TutorialOverlay } from './components/TutorialOverlay';
import { soundEngine } from './game/audio/SoundEngine';
import { useGameStore } from './game/store/useGameStore';

export function App() {
  const loaded = useGameStore((s) => s.loaded);
  const toasts = useGameStore((s) => s.toasts);
  const uiScale = useGameStore((s) => s.settings.uiScale);
  const initWorld = useGameStore((s) => s.initWorld);

  useEffect(() => {
    initWorld();
  }, [initWorld]);

  useEffect(() => {
    const startAudio = () => {
      soundEngine.startAmbient();
      window.removeEventListener('pointerdown', startAudio);
    };
    window.addEventListener('pointerdown', startAudio);
    return () => window.removeEventListener('pointerdown', startAudio);
  }, []);

  const scaleClass =
    uiScale === 'compact' ? 'text-[92%]' : uiScale === 'large' ? 'text-[108%]' : '';

  return (
    <div
      className={`relative w-screen h-screen overflow-hidden bg-[#1b2436] text-slate-100 font-['Inter'] ${scaleClass}`}
    >
      <EarthViewport />

      {!loaded ? (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#1b2436]">
          <div className="w-12 h-12 rounded-full border-4 border-amber-400 border-t-transparent animate-spin mb-4" />
          <div className="text-lg font-bold tracking-wide text-amber-300 font-['Fredoka']">
            Building Parcel Planet...
          </div>
          <div className="text-xs text-slate-400 mt-1">
            Triangulating continents, cities & diorama assets
          </div>
        </div>
      ) : (
        <>
          <TopStatusBar />
          <LeftNavDrawer />
          <ContextInspector />
          <BottomCameraBar />
          <TutorialOverlay />
          <OfflineReportModal />
          <SettingsModal />
          <HelpModal />

          {/* Toast Notifications */}
          <div className="fixed top-16 left-1/2 -translate-x-1/2 z-40 flex flex-col gap-1.5 pointer-events-none">
            {toasts.map((t) => (
              <div
                key={t.id}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold shadow-lg backdrop-blur-md border ${
                  t.kind === 'error'
                    ? 'bg-rose-950/90 border-rose-500/60 text-rose-200'
                    : t.kind === 'success'
                    ? 'bg-emerald-950/90 border-emerald-500/60 text-emerald-200'
                    : 'bg-slate-900/90 border-slate-600 text-slate-200'
                }`}
              >
                {t.message}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export default App;
