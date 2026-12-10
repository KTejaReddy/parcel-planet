import React from 'react';
import { Crosshair, Globe, Keyboard, ZoomIn, ZoomOut } from 'lucide-react';
import { useGameStore } from '../game/store/useGameStore';

export const BottomCameraBar: React.FC = () => {
  const showControlGuide = useGameStore((s) => s.settings.showControlGuide);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const zoomCamera = useGameStore((s) => s.zoomCamera);
  const focusSelected = useGameStore((s) => s.focusSelected);
  const selectCountry = useGameStore((s) => s.selectCountry);
  const flyTo = useGameStore((s) => s.flyTo);
  const cameraLod = useGameStore((s) => s.cameraLod);

  return (
    <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 pointer-events-none">
      {showControlGuide && (
        <div className="pointer-events-auto hidden md:flex items-center gap-3 bg-slate-900/75 backdrop-blur-md border border-slate-700/60 rounded-xl px-3 py-1 text-[10px] text-slate-300 shadow">
          <span>Drag: Rotate</span>
          <span>Scroll: Zoom</span>
          <span>Click: Select</span>
          <span>Dbl-Click / F: Focus</span>
          <span>H: Help</span>
          <button
            onClick={() => updateSettings({ showControlGuide: false })}
            className="text-slate-400 hover:text-white ml-1"
            title="Hide control guide"
          >
            ✕
          </button>
        </div>
      )}

      <div className="pointer-events-auto flex items-center gap-1.5 bg-slate-900/90 backdrop-blur-md border border-slate-700/75 rounded-2xl px-2.5 py-1.5 shadow-2xl text-xs">
        <span className="px-2 py-0.5 rounded-lg bg-slate-800 text-[10px] uppercase tracking-wider text-sky-300 font-semibold">
          {cameraLod} view
        </span>
        <button
          onClick={() => zoomCamera(-2.0)}
          title="Zoom in (+)"
          className="p-1.5 rounded-lg text-slate-200 hover:bg-slate-800"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          onClick={() => zoomCamera(2.0)}
          title="Zoom out (-)"
          className="p-1.5 rounded-lg text-slate-200 hover:bg-slate-800"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <button
          onClick={focusSelected}
          title="Focus selected location (F)"
          className="p-1.5 rounded-lg text-slate-200 hover:bg-slate-800"
        >
          <Crosshair className="w-4 h-4 text-amber-300" />
        </button>
        <button
          onClick={() => {
            selectCountry(null, false);
            flyTo(20, 78, 25.5);
          }}
          title="Reset to Planet View"
          className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300 font-medium flex items-center gap-1"
        >
          <Globe className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Planet</span>
        </button>
        <button
          onClick={() => updateSettings({ showControlGuide: !showControlGuide })}
          title="Toggle camera control guide"
          className={`p-1.5 rounded-lg hover:bg-slate-800 ${
            showControlGuide ? 'text-amber-300' : 'text-slate-400'
          }`}
        >
          <Keyboard className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
