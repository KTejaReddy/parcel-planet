import React from 'react';
import { HelpCircle, X } from 'lucide-react';
import { useGameStore } from '../game/store/useGameStore';

export const HelpModal: React.FC = () => {
  const open = useGameStore((s) => s.helpOpen);
  const setOpen = useGameStore((s) => s.setHelpOpen);
  const replayTutorial = useGameStore((s) => s.replayTutorial);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-lg w-full p-5 shadow-2xl text-xs">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2 text-sky-300 font-bold text-sm">
            <HelpCircle className="w-4 h-4" />
            <span>Controls & Quick Guide</span>
          </div>
          <button onClick={() => setOpen(false)} className="text-slate-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
          <div className="bg-slate-800/80 rounded-xl p-3 space-y-1">
            <div className="text-amber-300 font-semibold mb-1">Mouse & Touch</div>
            <div>• Left Drag / 1-Finger: Rotate Earth</div>
            <div>• Scroll / 2-Finger Pinch: Zoom</div>
            <div>• Click / Tap: Select Country or City</div>
            <div>• Double-Click: Focus Location</div>
          </div>
          <div className="bg-slate-800/80 rounded-xl p-3 space-y-1">
            <div className="text-sky-300 font-semibold mb-1">Keyboard Shortcuts</div>
            <div>• Arrow Keys: Rotate Globe</div>
            <div>• + / - : Zoom In / Out</div>
            <div>• F: Focus Selected Location</div>
            <div>• H: Toggle Help · Esc: Close Panel</div>
          </div>
        </div>

        <div className="bg-slate-800/60 rounded-xl p-3 space-y-1 text-slate-300 mb-4">
          <div className="text-emerald-400 font-semibold">Core Gameplay Loop</div>
          <div>1. Inspect cities & build facilities in <strong>Build</strong>.</div>
          <div>2. Connect facilities in <strong>Logistics → Routes</strong> and assign vehicles in <strong>Fleet</strong>.</div>
          <div>3. Earn revenue, unlock <strong>Research</strong> & <strong>Contracts</strong>, and expand globally!</div>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => {
              setOpen(false);
              replayTutorial();
            }}
            className="flex-1 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold"
          >
            Start Guided Tutorial
          </button>
          <button
            onClick={() => setOpen(false)}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
