import React from 'react';
import { RotateCcw, Settings, X } from 'lucide-react';
import { useGameStore, type QualityLevel, type UiScale } from '../game/store/useGameStore';

export const SettingsModal: React.FC = () => {
  const open = useGameStore((s) => s.settingsOpen);
  const setOpen = useGameStore((s) => s.setSettingsOpen);
  const settings = useGameStore((s) => s.settings);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const replayTutorial = useGameStore((s) => s.replayTutorial);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-5 shadow-2xl text-xs">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2 text-amber-300 font-bold text-sm">
            <Settings className="w-4 h-4" />
            <span>Game Settings</span>
          </div>
          <button onClick={() => setOpen(false)} className="text-slate-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3.5">
          <div>
            <label className="block text-slate-300 font-medium mb-1">Graphics Quality</label>
            <div className="grid grid-cols-3 gap-1.5">
              {(['low', 'balanced', 'high'] as QualityLevel[]).map((q) => (
                <button
                  key={q}
                  onClick={() => updateSettings({ quality: q })}
                  className={`py-1.5 rounded-lg uppercase font-semibold ${
                    settings.quality === q
                      ? 'bg-sky-500 text-slate-950'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 font-medium mb-1">
                SFX Volume ({Math.round(settings.sfxVolume * 100)}%)
              </label>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.sfxVolume}
                onChange={(e) => updateSettings({ sfxVolume: Number(e.target.value) })}
                className="w-full accent-amber-400"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-medium mb-1">
                Music Volume ({Math.round(settings.musicVolume * 100)}%)
              </label>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.musicVolume}
                onChange={(e) => updateSettings({ musicVolume: Number(e.target.value) })}
                className="w-full accent-sky-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-300 font-medium mb-1">
              Camera Sensitivity ({settings.cameraSensitivity.toFixed(1)}x)
            </label>
            <input
              type="range"
              min={0.5}
              max={2.0}
              step={0.1}
              value={settings.cameraSensitivity}
              onChange={(e) => updateSettings({ cameraSensitivity: Number(e.target.value) })}
              className="w-full accent-emerald-400"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-medium mb-1">UI Scaling</label>
            <div className="grid grid-cols-3 gap-1.5">
              {(['compact', 'normal', 'large'] as UiScale[]).map((sc) => (
                <button
                  key={sc}
                  onClick={() => updateSettings({ uiScale: sc })}
                  className={`py-1.5 rounded-lg capitalize font-semibold ${
                    settings.uiScale === sc
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {sc}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-slate-300">Show Camera Control Guide</span>
            <input
              type="checkbox"
              checked={settings.showControlGuide}
              onChange={(e) => updateSettings({ showControlGuide: e.target.checked })}
              className="accent-amber-400 w-4 h-4"
            />
          </div>

          <div className="flex items-center justify-between">
            <span className="text-slate-300">Reduced Motion</span>
            <input
              type="checkbox"
              checked={settings.reducedMotion}
              onChange={(e) => updateSettings({ reducedMotion: e.target.checked })}
              className="accent-amber-400 w-4 h-4"
            />
          </div>

          <button
            onClick={replayTutorial}
            className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-sky-300 font-semibold flex items-center justify-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Replay Beginner Tutorial
          </button>
        </div>
      </div>
    </div>
  );
};
