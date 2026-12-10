import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronRight,
  FastForward,
  HelpCircle,
  Package,
  Pause,
  Play,
  Search,
  Settings,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { PROGRESSION_STAGES } from '../game/progression/stages';
import { useGameStore } from '../game/store/useGameStore';

export const TopStatusBar: React.FC = () => {
  const game = useGameStore((s) => s.game);
  const countries = useGameStore((s) => s.countries);
  const cities = useGameStore((s) => s.cities);
  const selectedCountryId = useGameStore((s) => s.selectedCountryId);
  const selectedCityId = useGameStore((s) => s.selectedCityId);
  const settings = useGameStore((s) => s.settings);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const setHelpOpen = useGameStore((s) => s.setHelpOpen);
  const setSettingsOpen = useGameStore((s) => s.setSettingsOpen);
  const selectCountry = useGameStore((s) => s.selectCountry);
  const selectCity = useGameStore((s) => s.selectCity);
  const flyTo = useGameStore((s) => s.flyTo);
  const setSimSpeed = useGameStore((s) => s.setSimSpeed);

  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return { countries: [], cities: [] };
    return {
      countries: countries.filter((c) => c.name.toLowerCase().includes(q)).slice(0, 5),
      cities: cities.filter((c) => c.name.toLowerCase().includes(q)).slice(0, 6),
    };
  }, [query, countries, cities]);

  if (!game) return null;
  const stageInfo = PROGRESSION_STAGES[game.companyStage - 1] ?? PROGRESSION_STAGES[0];
  const selectedCountry = countries.find((c) => c.id === selectedCountryId) ?? null;
  const selectedCity = cities.find((c) => c.id === selectedCityId) ?? null;

  return (
    <header className="fixed top-3 left-3 right-3 z-40 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
      {/* Left: Brand & Financial KPIs with helpful tooltips */}
      <div className="pointer-events-auto flex items-center gap-3 bg-slate-900/88 backdrop-blur-md border border-slate-700/75 rounded-2xl px-3.5 py-2 shadow-xl">
        <div className="flex items-center gap-2 pr-3 border-r border-slate-700/80">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-slate-950 font-bold shadow">
            <Package className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-bold tracking-wide text-amber-300 uppercase font-['Fredoka']">
              Parcel Planet
            </div>
            <div
              className="text-[11px] text-slate-300"
              title="Your company progression stage and unlocked capabilities"
            >
              Lv.{game.companyStage} · {stageInfo.title}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3.5 text-xs">
          <div title="Available capital for building facilities, buying vehicles, and research">
            <div className="text-slate-400 text-[10px] uppercase">Cash</div>
            <div className="font-mono font-semibold text-emerald-400 text-sm" data-testid="hud-cash">
              ${Math.floor(game.cash).toLocaleString()}
            </div>
          </div>
          <div title="Income earned per minute from completed deliveries">
            <div className="text-slate-400 text-[10px] uppercase">Inc / min</div>
            <div className="font-mono font-semibold text-sky-300 text-sm">
              +${Math.round(game.economy.revenuePerMin).toLocaleString()}
            </div>
          </div>
          <div
            className="hidden sm:block"
            title="Operating, fuel, maintenance, and customs expenses per minute"
          >
            <div className="text-slate-400 text-[10px] uppercase">Exp / min</div>
            <div className="font-mono font-semibold text-rose-300 text-sm">
              -${Math.round(game.economy.expensePerMin).toLocaleString()}
            </div>
          </div>
          <div className="hidden md:block" title="Total packages delivered across your network">
            <div className="text-slate-400 text-[10px] uppercase">Delivered</div>
            <div
              className="font-mono font-semibold text-amber-300 text-sm"
              data-testid="hud-deliveries"
            >
              {game.economy.totalDeliveries.toLocaleString()}
            </div>
          </div>
        </div>
      </div>

      {/* Center: Location Breadcrumb + Search */}
      <div className="pointer-events-auto flex items-center gap-2">
        <div
          aria-label="Location breadcrumb"
          className="hidden lg:flex items-center gap-1 bg-slate-900/85 backdrop-blur-md border border-slate-700/70 rounded-xl px-2.5 py-2 text-xs shadow-lg"
        >
          <button
            onClick={() => {
              selectCountry(null, false);
              flyTo(20, 78, 25.5);
            }}
            className="text-sky-300 hover:text-white font-medium"
          >
            Earth
          </button>
          {selectedCountry && (
            <>
              <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
              <button
                onClick={() => selectCountry(selectedCountry.id, true)}
                className={`${
                  selectedCity ? 'text-sky-300 hover:text-white' : 'text-amber-300 font-semibold'
                }`}
              >
                {selectedCountry.name}
              </button>
            </>
          )}
          {selectedCity && (
            <>
              <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
              <span className="text-amber-300 font-semibold">{selectedCity.name}</span>
            </>
          )}
        </div>

        <div className="relative w-40 sm:w-52 lg:w-64">
          <div className="flex items-center gap-2 bg-slate-900/88 backdrop-blur-md border border-slate-700/75 rounded-xl px-3 py-2 shadow-lg">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              value={query}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setSearchOpen(true);
              }}
              placeholder="Search country or city..."
              aria-label="Search countries and cities"
              className="bg-transparent text-xs text-slate-100 placeholder-slate-400 outline-none w-full"
            />
            {query && (
              <button
                onClick={() => {
                  setQuery('');
                  setSearchOpen(false);
                }}
                className="text-slate-400 hover:text-white text-xs"
              >
                ✕
              </button>
            )}
          </div>

          {searchOpen && (results.countries.length > 0 || results.cities.length > 0) && (
            <div className="absolute left-0 right-0 mt-1.5 bg-slate-900/95 backdrop-blur-md border border-slate-700 rounded-xl shadow-2xl overflow-hidden max-h-72 overflow-y-auto z-50">
              {results.countries.length > 0 && (
                <div className="px-3 py-1 text-[10px] uppercase tracking-wider text-slate-400 bg-slate-800/70">
                  Countries
                </div>
              )}
              {results.countries.map((c) => (
                <button
                  key={c.id}
                  onClick={() => {
                    selectCountry(c.id, true);
                    setSearchOpen(false);
                    setQuery('');
                  }}
                  className="w-full text-left px-3 py-2 text-xs hover:bg-slate-800 flex items-center justify-between"
                >
                  <span className="font-medium text-slate-100">{c.name}</span>
                  <span className="text-[10px] text-slate-400">{c.continent}</span>
                </button>
              ))}
              {results.cities.length > 0 && (
                <div className="px-3 py-1 text-[10px] uppercase tracking-wider text-slate-400 bg-slate-800/70">
                  Cities
                </div>
              )}
              {results.cities.map((city) => (
                <button
                  key={city.id}
                  onClick={() => {
                    selectCity(city.id, true);
                    setSearchOpen(false);
                    setQuery('');
                  }}
                  className="w-full text-left px-3 py-2 text-xs hover:bg-slate-800 flex items-center justify-between"
                >
                  <span className="font-medium text-slate-100">{city.name}</span>
                  <span className="text-[10px] text-slate-400">{city.countryName}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right: Speed, Alerts, Help, Settings, Audio */}
      <div className="pointer-events-auto flex items-center gap-1.5 bg-slate-900/88 backdrop-blur-md border border-slate-700/75 rounded-2xl px-2.5 py-1.5 shadow-xl relative">
        <div className="flex items-center gap-1 border-r border-slate-700/80 pr-2">
          <button
            onClick={() => setSimSpeed(0)}
            title="Pause simulation"
            className={`p-1.5 rounded-lg text-xs ${
              game.simSpeed === 0 ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Pause className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setSimSpeed(1)}
            title="1x speed"
            className={`px-2 py-1 rounded-lg text-xs font-semibold ${
              game.simSpeed === 1 ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Play className="w-3.5 h-3.5 inline" />
          </button>
          <button
            onClick={() => setSimSpeed(2)}
            title="2x speed"
            className={`px-2 py-1 rounded-lg text-xs font-semibold ${
              game.simSpeed === 2 ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            2x
          </button>
          <button
            onClick={() => setSimSpeed(4)}
            title="4x speed"
            className={`px-2 py-1 rounded-lg text-xs font-semibold flex items-center gap-0.5 ${
              game.simSpeed === 4 ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <FastForward className="w-3 h-3" />4x
          </button>
        </div>

        <button
          onClick={() => setAlertsOpen(!alertsOpen)}
          title="Network Alerts"
          className="relative p-1.5 rounded-lg text-slate-200 hover:bg-slate-800"
        >
          <AlertTriangle
            className={`w-4 h-4 ${game.alerts.length > 0 ? 'text-amber-400' : 'text-slate-400'}`}
          />
          {game.alerts.length > 0 && (
            <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-[10px] font-bold flex items-center justify-center">
              {game.alerts.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setHelpOpen(true)}
          title="Help & Controls (H)"
          className="p-1.5 rounded-lg text-slate-200 hover:bg-slate-800"
        >
          <HelpCircle className="w-4 h-4 text-sky-300" />
        </button>

        <button
          onClick={() => setSettingsOpen(true)}
          title="Settings"
          className="p-1.5 rounded-lg text-slate-200 hover:bg-slate-800"
        >
          <Settings className="w-4 h-4 text-slate-300" />
        </button>

        <button
          onClick={() => updateSettings({ muted: !settings.muted })}
          title={settings.muted ? 'Unmute audio' : 'Mute audio'}
          className="p-1.5 rounded-lg text-slate-200 hover:bg-slate-800"
        >
          {settings.muted ? (
            <VolumeX className="w-4 h-4 text-slate-400" />
          ) : (
            <Volume2 className="w-4 h-4 text-emerald-400" />
          )}
        </button>

        {alertsOpen && (
          <div className="absolute right-0 top-12 w-72 bg-slate-900/95 border border-slate-700 rounded-xl shadow-2xl p-3 z-50">
            <div className="text-xs font-semibold text-slate-200 mb-2">Network Alerts</div>
            {game.alerts.length === 0 ? (
              <div className="text-xs text-slate-400">All routes and facilities operating normally.</div>
            ) : (
              <div className="space-y-2">
                {game.alerts.map((a) => (
                  <div key={a.id} className="p-2 rounded-lg bg-slate-800/80 border border-slate-700 text-xs">
                    <div className="font-semibold text-amber-300">{a.title}</div>
                    <div className="text-slate-300 text-[11px]">{a.detail}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
};
