import React from 'react';
import { ArrowLeft, ArrowUpCircle, Building2, MapPin, Route, Trash2, X } from 'lucide-react';
import { FACILITY_LIST, FACILITY_SPECS } from '../game/facilities/catalog';
import { computeResearchModifiers } from '../game/progression/research';
import { getFacilityCapacity, getFacilityUsedUnits } from '../game/simulation/engine';
import { useGameStore } from '../game/store/useGameStore';

export const ContextInspector: React.FC = () => {
  const game = useGameStore((s) => s.game);
  const countries = useGameStore((s) => s.countries);
  const cities = useGameStore((s) => s.cities);
  const selectedCountryId = useGameStore((s) => s.selectedCountryId);
  const selectedCityId = useGameStore((s) => s.selectedCityId);
  const selectedFacilityId = useGameStore((s) => s.selectedFacilityId);

  const selectCountry = useGameStore((s) => s.selectCountry);
  const selectCity = useGameStore((s) => s.selectCity);
  const selectFacility = useGameStore((s) => s.selectFacility);
  const buildFacility = useGameStore((s) => s.buildFacility);
  const upgradeFacility = useGameStore((s) => s.upgradeFacility);
  const demolishFacility = useGameStore((s) => s.demolishFacility);

  if (!game) return null;
  const mods = computeResearchModifiers(game.unlockedResearchIds);

  const facility = game.facilities.find((f) => f.id === selectedFacilityId) ?? null;
  const city = cities.find((c) => c.id === selectedCityId) ?? null;
  const country = countries.find((c) => c.id === selectedCountryId) ?? null;

  if (!facility && !city && !country) return null;

  const cityFacilities = city ? game.facilities.filter((f) => f.cityId === city.id) : [];
  const cityFacIds = new Set(cityFacilities.map((f) => f.id));
  const cityRoutes = city
    ? game.routes.filter((r) => cityFacIds.has(r.fromFacilityId) || cityFacIds.has(r.toFacilityId))
    : [];

  return (
    <aside className="fixed top-28 lg:top-20 right-3 z-20 w-72 sm:w-76 max-h-[calc(100vh-195px)] overflow-y-auto bg-slate-900/88 backdrop-blur-md border border-slate-700/75 rounded-2xl p-3.5 shadow-2xl text-xs">
      {facility ? (
        <div>
          <div className="flex items-start justify-between gap-2 mb-2">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-amber-400 font-semibold">
                {FACILITY_SPECS[facility.type].name} · Lv.{facility.level}
              </div>
              <h3 className="text-sm font-bold text-white">{facility.name}</h3>
            </div>
            <button onClick={() => selectFacility(null)} className="text-slate-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 mb-3">
            <div className="bg-slate-800/80 rounded-lg p-2">
              <div className="text-[10px] text-slate-400">Storage</div>
              <div className="font-mono font-semibold text-sky-300">
                {getFacilityUsedUnits(facility)} / {getFacilityCapacity(facility, mods.storageMult)}
              </div>
            </div>
            <div className="bg-slate-800/80 rounded-lg p-2">
              <div className="text-[10px] text-slate-400">Delivered Here</div>
              <div className="font-mono font-semibold text-emerald-400">
                {facility.deliveredHere}
              </div>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => upgradeFacility(facility.id)}
              className="flex-1 bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold py-1.5 px-2.5 rounded-lg flex items-center justify-center gap-1"
            >
              <ArrowUpCircle className="w-3.5 h-3.5" />
              Upgrade ($
              {Math.round(
                FACILITY_SPECS[facility.type].upgradeBaseCost * Math.pow(1.55, facility.level - 1)
              ).toLocaleString()}
              )
            </button>
            <button
              onClick={() => demolishFacility(facility.id)}
              title="Demolish Facility"
              className="bg-rose-500/20 hover:bg-rose-500/40 text-rose-300 p-1.5 rounded-lg"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : city ? (
        <div>
          <div className="flex items-start justify-between gap-2 mb-1.5">
            <div>
              <button
                onClick={() => selectCountry(city.countryId, true)}
                className="text-[10px] uppercase tracking-wider text-sky-400 hover:text-sky-300 font-semibold flex items-center gap-1 mb-0.5"
              >
                <ArrowLeft className="w-3 h-3" />
                {city.countryName} {city.isCoastal ? '· Coastal' : ''}
              </button>
              <h3
                className="text-sm font-bold text-white flex items-center gap-1"
                data-testid="selected-city-name"
              >
                <MapPin className="w-3.5 h-3.5 text-amber-400" />
                {city.name}
              </h3>
            </div>
            <button onClick={() => selectCity(null)} className="text-slate-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="text-[11px] text-slate-300 mb-2.5">
            Pop: {city.population.toLocaleString()} · {city.lat.toFixed(2)}°, {city.lon.toFixed(2)}°
          </div>

          {cityFacilities.length > 0 && (
            <div className="mb-2.5">
              <div className="text-[10px] uppercase tracking-wider text-amber-300 mb-1">
                Active Facilities ({cityFacilities.length})
              </div>
              <div className="space-y-1">
                {cityFacilities.map((f) => (
                  <button
                    key={f.id}
                    onClick={() => selectFacility(f.id, true)}
                    className="w-full text-left px-2 py-1 rounded bg-slate-800/90 hover:bg-slate-700 flex items-center justify-between"
                  >
                    <span className="text-slate-100 font-medium">{f.name}</span>
                    <span className="text-[10px] text-sky-300">Lv.{f.level}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {cityRoutes.length > 0 && (
            <div className="mb-2.5">
              <div className="text-[10px] uppercase tracking-wider text-sky-300 mb-1 flex items-center gap-1">
                <Route className="w-3 h-3" /> Local Routes ({cityRoutes.length})
              </div>
              <div className="space-y-1">
                {cityRoutes.map((r) => (
                  <div key={r.id} className="px-2 py-1 rounded bg-slate-800/60 text-[10px] text-slate-200">
                    {r.name} · {r.deliveredCount} delivered
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-1.5">
            Build Facility in {city.name}
          </div>
          <div className="space-y-1.5">
            {FACILITY_LIST.map((spec) => {
              const built = game.facilities.find((f) => f.cityId === city.id && f.type === spec.type);
              const locked = game.companyStage < spec.unlockStage;
              const coastBlocked = spec.requiresCoast && !city.isCoastal;
              return (
                <button
                  key={spec.type}
                  disabled={!!built || locked || coastBlocked}
                  onClick={() => buildFacility(spec.type, city.id)}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 disabled:opacity-45 flex items-center justify-between"
                >
                  <div>
                    <div className="font-semibold text-slate-100">{spec.name}</div>
                    <div className="text-[10px] text-slate-400">
                      {built
                        ? 'Built'
                        : locked
                        ? `Unlocks Lv.${spec.unlockStage}`
                        : coastBlocked
                        ? 'Requires coast'
                        : `$${spec.buildCost.toLocaleString()}`}
                    </div>
                  </div>
                  {!built && !locked && !coastBlocked && (
                    <span className="text-[10px] font-semibold text-emerald-400">Build</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ) : country ? (
        <div>
          <div className="flex items-start justify-between gap-2 mb-2">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-emerald-400 font-semibold">
                {country.continent} · {country.subregion}
              </div>
              <h3 className="text-sm font-bold text-white" data-testid="selected-country-name">
                {country.name}
              </h3>
            </div>
            <button onClick={() => selectCountry(null)} className="text-slate-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="text-[11px] text-slate-300 mb-3">
            Population: {country.population.toLocaleString()}
          </div>

          <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-1.5">
            Major Cities
          </div>
          <div className="space-y-1 max-h-48 overflow-y-auto">
            {cities
              .filter((c) => c.countryId === country.id)
              .slice(0, 10)
              .map((c) => {
                const hasFac = game.facilities.some((f) => f.cityId === c.id);
                return (
                  <button
                    key={c.id}
                    onClick={() => selectCity(c.id, true)}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg bg-slate-800/75 hover:bg-slate-700 flex items-center justify-between"
                  >
                    <span className="font-medium text-slate-100">{c.name}</span>
                    <span className="text-[10px] text-sky-300 flex items-center gap-1">
                      {hasFac && <Building2 className="w-3 h-3 text-amber-400" />}
                      Inspect →
                    </span>
                  </button>
                );
              })}
          </div>
        </div>
      ) : null}
    </aside>
  );
};

