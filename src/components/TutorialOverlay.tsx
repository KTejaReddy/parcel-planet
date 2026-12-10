import React from 'react';
import { ArrowLeft, CheckCircle2, Sparkles, X } from 'lucide-react';
import { useGameStore } from '../game/store/useGameStore';

interface TutorialStepSpec {
  title: string;
  objective: string;
  body: string;
  cta?: string;
  requiresAction?: boolean;
}

const STEPS: TutorialStepSpec[] = [
  {
    title: 'Welcome to Parcel Planet!',
    objective: 'Start your global logistics empire.',
    body: 'You own a new parcel delivery company with depots in London and Birmingham plus two Delivery Vans.',
    cta: 'Continue',
  },
  {
    title: 'Explore the World',
    objective: 'Drag to rotate, scroll to zoom, or select any country.',
    body: 'Click a country on the 3D Earth or use the Search bar at the top to explore.',
    cta: 'Open United Kingdom',
  },
  {
    title: 'Select a City',
    objective: 'Click "Inspect →" on any city in the right panel.',
    body: 'Inspecting a city zooms into its miniature 3D street network and shows local facilities.',
    cta: 'Inspect London',
  },
  {
    title: 'Understand the Warehouse',
    objective: 'Open the Build panel to view your depots.',
    body: 'Depots store waiting packages and sort them for transport. Keep an eye on their capacity!',
    cta: 'Open Build',
  },
  {
    title: 'Create a Delivery Route',
    objective: 'Connect London Depot ↔ Birmingham Depot in Logistics.',
    body: 'Open Logistics → Routes and click "Create Route" to link your two starter depots.',
    cta: 'Open Logistics',
    requiresAction: true,
  },
  {
    title: 'Assign a Vehicle',
    objective: 'Assign Van #1 to your new route.',
    body: 'Switch to Fleet inside Logistics and assign Van #1 (or click Auto-Assign Idle).',
    cta: 'Open Fleet',
    requiresAction: true,
  },
  {
    title: 'Complete Your First Delivery',
    objective: 'Watch your van deliver its first parcel!',
    body: 'Your van is loading parcels and driving along the route. You can speed up time (4x) in the top-right bar.',
    requiresAction: true,
  },
  {
    title: 'Earn and Upgrade',
    objective: 'Reinvest delivery revenue into upgrades.',
    body: 'Completed deliveries earn cash! Upgrade facilities in Build or vehicles in Logistics to boost capacity.',
    cta: 'Continue',
  },
  {
    title: 'Automation & Sorting',
    objective: 'Your network runs automatically.',
    body: 'Vehicles automatically load waiting parcels, sort transfers at hubs, and earn income even while you are away.',
    cta: 'Continue',
  },
  {
    title: 'Expand Globally',
    objective: 'Unlock new cities, countries, and research.',
    body: 'Use Progress for Research & Contracts, and expand across continents with Rail, Air, and Sea routes!',
    cta: 'Finish Tutorial',
  },
];

export const TutorialOverlay: React.FC = () => {
  const game = useGameStore((s) => s.game);
  const advanceTutorial = useGameStore((s) => s.advanceTutorial);
  const prevTutorialStep = useGameStore((s) => s.prevTutorialStep);
  const skipTutorial = useGameStore((s) => s.skipTutorial);
  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const selectCountry = useGameStore((s) => s.selectCountry);
  const selectCity = useGameStore((s) => s.selectCity);

  if (!game || game.tutorialStep >= STEPS.length) return null;
  const idx = game.tutorialStep;
  const step = STEPS[idx];

  const handlePrimary = () => {
    if (idx === 0) {
      advanceTutorial();
    } else if (idx === 1) {
      selectCountry('GBR', true);
    } else if (idx === 2) {
      selectCity('gbr-london', true);
    } else if (idx === 3) {
      setActiveTab('build');
      advanceTutorial();
    } else if (idx === 4 || idx === 5) {
      setActiveTab('logistics');
    } else {
      advanceTutorial();
    }
  };

  return (
    <div
      data-testid="tutorial-overlay"
      className="fixed bottom-20 left-1/2 -translate-x-1/2 z-30 w-80 sm:w-96 bg-slate-900/94 backdrop-blur-md border border-amber-400/60 rounded-2xl p-3.5 shadow-2xl text-xs"
    >
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
          Step {idx + 1} of {STEPS.length}
        </span>
        <button onClick={skipTutorial} title="Skip tutorial" className="text-slate-400 hover:text-white">
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Progress bar */}
      <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mb-2.5">
        <div
          className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all"
          style={{ width: `${((idx + 1) / STEPS.length) * 100}%` }}
        />
      </div>

      <div className="flex items-center gap-1.5 text-amber-300 font-bold mb-1">
        <Sparkles className="w-4 h-4 shrink-0" />
        <span>{step.title}</span>
      </div>

      <div className="flex items-start gap-1.5 text-emerald-300 font-medium text-[11px] mb-1.5">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
        <span>{step.objective}</span>
      </div>

      <p className="text-slate-200 leading-relaxed mb-3">{step.body}</p>

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {idx > 0 && (
            <button
              onClick={prevTutorialStep}
              className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center gap-1"
            >
              <ArrowLeft className="w-3 h-3" /> Prev
            </button>
          )}
          <button onClick={skipTutorial} className="text-slate-400 hover:text-slate-200 underline">
            Skip
          </button>
        </div>

        {step.cta && (
          <button
            onClick={handlePrimary}
            className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold"
          >
            {step.cta}
          </button>
        )}
      </div>
    </div>
  );
};
