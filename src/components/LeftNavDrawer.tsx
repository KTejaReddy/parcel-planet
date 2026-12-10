import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Award,
  Building2,
  ChevronLeft,
  Download,
  Globe,
  Pause,
  Play,
  RotateCcw,
  Trash2,
  Truck,
  Upload,
} from 'lucide-react';
import { FACILITY_LIST, FACILITY_SPECS, type FacilityType } from '../game/facilities/catalog';
import { exportSaveJson } from '../game/persistence/saveStore';
import { computeResearchModifiers, RESEARCH_NODES } from '../game/progression/research';
import { PROGRESSION_STAGES } from '../game/progression/stages';
import {
  getFacilityCapacity,
  getFacilityUsedUnits,
  validateRouteCreation,
} from '../game/simulation/engine';
import { useGameStore, type NavSection } from '../game/store/useGameStore';
import { VEHICLE_LIST, VEHICLE_SPECS, type TransportMode } from '../game/vehicles/catalog';

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: React.ReactNode }> = [
  { id: 'overview', label: 'Overview', icon: <Activity className="w-4 h-4" /> },
  { id: 'world', label: 'World', icon: <Globe className="w-4 h-4" /> },
  { id: 'build', label: 'Build', icon: <Building2 className="w-4 h-4" /> },
  { id: 'logistics', label: 'Logistics', icon: <Truck className="w-4 h-4" /> },
  { id: 'progress', label: 'Progress', icon: <Award className="w-4 h-4" /> },
];

export const LeftNavDrawer: React.FC = () => {
  const game = useGameStore((s) => s.game);
  const cities = useGameStore((s) => s.cities);
  const activeTab = useGameStore((s) => s.activeTab);
  const drawerOpen = useGameStore((s) => s.drawerOpen);
  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const setDrawerOpen = useGameStore((s) => s.setDrawerOpen);

  const selectedCountryId = useGameStore((s) => s.selectedCountryId);
  const selectedCityId = useGameStore((s) => s.selectedCityId);
  const selectFacility = useGameStore((s) => s.selectFacility);
  const selectCity = useGameStore((s) => s.selectCity);
  const buildFacility = useGameStore((s) => s.buildFacility);
  const upgradeFacility = useGameStore((s) => s.upgradeFacility);
  const createRoute = useGameStore((s) => s.createRoute);
  const toggleRoutePause = useGameStore((s) => s.toggleRoutePause);
  const deleteRoute = useGameStore((s) => s.deleteRoute);
  const buyVehicle = useGameStore((s) => s.buyVehicle);
  const assignVehicle = useGameStore((s) => s.assignVehicle);
  const autoAssignIdle = useGameStore((s) => s.autoAssignIdle);
  const upgradeVehicle = useGameStore((s) => s.upgradeVehicle);
  const unlockResearch = useGameStore((s) => s.unlockResearch);
  const claimContract = useGameStore((s) => s.claimContract);
  const triggerPrestige = useGameStore((s) => s.triggerPrestige);
  const resetSave = useGameStore((s) => s.resetSave);
  const importSave = useGameStore((s) => s.importSave);

  const [logisticsSub, setLogisticsSub] = useState<'routes' | 'fleet'>('routes');
  const [progressSub, setProgressSub] = useState<'research' | 'contracts' | 'stages'>('research');
  const [buildCityId, setBuildCityId] = useState<string>('gbr-manchester');
  const [buildType, setBuildType] = useState<FacilityType>('local_depot');
  const [routeFrom, setRouteFrom] = useState<string>('fac_starter_london');
  const [routeTo, setRouteTo] = useState<string>('fac_starter_birm');
  const [routeMode, setRouteMode] = useState<TransportMode>('road');

  useEffect(() => {
    if (selectedCityId) {
      setBuildCityId(selectedCityId);
      return;
    }
    if (selectedCountryId) {
      const countryCities = cities.filter((c) => c.countryId === selectedCountryId);
      if (countryCities.length > 0) {
        const unbuilt = game?.facilities
          ? countryCities.find((c) => !game.facilities.some((f) => f.cityId === c.id))
          : undefined;
        setBuildCityId((unbuilt ?? countryCities[0]).id);
      }
    }
  }, [selectedCityId, selectedCountryId, cities, game?.facilities]);

  const sortedBuildCities = useMemo(() => {
    if (!selectedCountryId) return cities.slice(0, 150);
    const inCountry = cities.filter((c) => c.countryId === selectedCountryId);
    const others = cities.filter((c) => c.countryId !== selectedCountryId).slice(0, 80);
    return [...inCountry, ...others];
  }, [cities, selectedCountryId]);

  const buildCityObj = useMemo(
    () => cities.find((c) => c.id === buildCityId) ?? null,
    [cities, buildCityId]
  );

  if (!game) return null;
  const mods = computeResearchModifiers(game.unlockedResearchIds);
  const nextStage = PROGRESSION_STAGES.find((s) => s.stage === game.companyStage + 1);
  const routeCheck = validateRouteCreation(game, routeFrom, routeTo, routeMode);

  const handleExport = () => {
    const json = exportSaveJson(game);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `parcel-planet-save-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') importSave(reader.result);
    };
    reader.readAsText(file);
  };

  return (
    <div className="fixed left-3 top-28 lg:top-20 bottom-16 z-20 flex items-start gap-2 pointer-events-none">
      {/* Compact Left Navigation Rail (5 main sections) */}
      <nav
        aria-label="Main navigation"
        className="pointer-events-auto flex flex-col gap-1.5 bg-slate-900/90 backdrop-blur-md border border-slate-700/75 rounded-2xl p-1.5 shadow-2xl"
      >
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.id && (item.id === 'world' || drawerOpen);
          return (
            <button
              key={item.id}
              data-tutorial-target={`nav-${item.id}`}
              onClick={() => {
                if (activeTab === item.id && item.id !== 'world') {
                  setDrawerOpen(!drawerOpen);
                } else {
                  setActiveTab(item.id);
                }
              }}
              className={`flex flex-col items-center justify-center w-14 py-2 rounded-xl text-[10px] font-medium gap-1 transition-colors ${
                active
                  ? 'bg-amber-400 text-slate-950 font-semibold shadow'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Collapsible Side Drawer */}
      {drawerOpen && activeTab !== 'world' && (
        <section className="pointer-events-auto w-80 sm:w-96 max-h-full overflow-y-auto bg-slate-900/92 backdrop-blur-md border border-slate-700/80 rounded-2xl p-3.5 shadow-2xl text-xs">
          <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-slate-800">
            <h2 className="text-sm font-bold text-amber-300 uppercase tracking-wide font-['Fredoka']">
              {activeTab}
            </h2>
            <button
              onClick={() => setDrawerOpen(false)}
              title="Collapse panel"
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>

          {/* 1. OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-3">
              <div className="bg-slate-800/80 rounded-xl p-2.5">
                <div className="text-[10px] uppercase text-slate-400 mb-1">Next Recommended Action</div>
                <div className="text-amber-300 font-medium">
                  {game.routes.length === 0
                    ? 'Open Logistics → Routes to connect London ↔ Birmingham.'
                    : game.vehicles.some((v) => !v.assignedRouteId)
                    ? 'Open Logistics → Fleet to assign your idle vehicles.'
                    : game.economy.totalDeliveries === 0
                    ? 'Your vehicles are en route! Watch them complete your first delivery.'
                    : game.alerts.length > 0
                    ? game.alerts[0].title
                    : game.economy.netProfitPerMin >= 0
                    ? 'Your network is profitable! Expand to a new city or unlock Research.'
                    : 'Expenses exceed income — add routes or upgrade high-traffic vehicles.'}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="bg-slate-800/75 rounded-xl p-2.5">
                  <div className="text-[10px] text-slate-400">Total Revenue</div>
                  <div className="font-mono font-bold text-emerald-400 text-sm">
                    ${Math.round(game.economy.totalRevenue).toLocaleString()}
                  </div>
                </div>
                <div className="bg-slate-800/75 rounded-xl p-2.5">
                  <div className="text-[10px] text-slate-400">Total Expenses</div>
                  <div className="font-mono font-bold text-rose-400 text-sm">
                    ${Math.round(game.economy.totalExpenses).toLocaleString()}
                  </div>
                </div>
              </div>

              <div className="bg-slate-800/75 rounded-xl p-2.5">
                <div className="text-[10px] uppercase text-slate-400 mb-1.5">Parcel Lifecycle</div>
                <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                  <div>Wait: <span className="font-mono text-amber-300">{game.lifecycle?.waiting ?? 0}</span></div>
                  <div>Sort: <span className="font-mono text-sky-300">{game.lifecycle?.sorting ?? 0}</span></div>
                  <div>Transit: <span className="font-mono text-emerald-300">{game.lifecycle?.inTransit ?? 0}</span></div>
                  <div>Transfer: <span className="font-mono text-purple-300">{game.lifecycle?.awaitingTransfer ?? 0}</span></div>
                  <div>Delayed: <span className="font-mono text-rose-300">{game.lifecycle?.delayed ?? 0}</span></div>
                  <div>Delivered: <span className="font-mono text-amber-400">{game.economy.totalDeliveries}</span></div>
                </div>
              </div>

              <div className="bg-slate-800/75 rounded-xl p-2.5 text-[11px] space-y-1">
                <div className="text-[10px] uppercase text-slate-400">Cost Breakdown</div>
                <div className="flex justify-between text-slate-300">
                  <span>Fuel: ${Math.round(game.economy.fuelAndEnergyCost ?? 0)}</span>
                  <span>Maint: ${Math.round(game.economy.maintenanceCost ?? 0)}</span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Facilities: ${Math.round(game.economy.facilityOperatingCost ?? 0)}</span>
                  <span>Customs: ${Math.round(game.economy.customsCost ?? 0)}</span>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                <button
                  onClick={handleExport}
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 flex items-center justify-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" /> Export
                </button>
                <label className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 flex items-center justify-center gap-1 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" /> Import
                  <input type="file" accept="application/json" onChange={handleImport} className="hidden" />
                </label>
                <button
                  onClick={() => resetSave()}
                  className="px-2.5 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/40 text-rose-300 flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reset
                </button>
              </div>
            </div>
          )}

          {/* 3. BUILD */}
          {activeTab === 'build' && (
            <div className="space-y-3">
              <div className="bg-slate-800/80 p-2.5 rounded-xl space-y-2">
                <div className="text-[10px] uppercase text-slate-400">1. Choose Facility</div>
                <select
                  aria-label="Facility type"
                  value={buildType}
                  onChange={(e) => setBuildType(e.target.value as FacilityType)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-slate-100"
                >
                  {FACILITY_LIST.map((f) => (
                    <option key={f.type} value={f.type}>
                      {f.name} (${f.buildCost.toLocaleString()}) {game.companyStage < f.unlockStage ? `[Lv.${f.unlockStage}]` : ''}
                    </option>
                  ))}
                </select>

                <div className="text-[10px] uppercase text-slate-400">2. Select Location</div>
                <select
                  aria-label="Construction city"
                  value={buildCityId}
                  onChange={(e) => {
                    setBuildCityId(e.target.value);
                    selectCity(e.target.value, true);
                  }}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-slate-100"
                >
                  {sortedBuildCities.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.countryName} — {c.name}
                      {c.isCoastal ? ' ⚓' : ''}
                    </option>
                  ))}
                </select>
                {buildCityObj && (
                  <div className="text-[10px] text-sky-300">
                    Target: {buildCityObj.name}, {buildCityObj.countryName}
                  </div>
                )}

                <button
                  onClick={() => buildFacility(buildType, buildCityId)}
                  className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold py-1.5 rounded-lg"
                >
                  Build Facility
                </button>
              </div>

              <div className="text-[10px] uppercase text-slate-400">
                Your Facilities ({game.facilities.length})
              </div>
              <div className="space-y-1.5">
                {game.facilities.map((fac) => (
                  <div
                    key={fac.id}
                    className="bg-slate-800/75 rounded-xl p-2 flex items-center justify-between border border-slate-700/60"
                  >
                    <button onClick={() => selectFacility(fac.id, true)} className="text-left">
                      <div className="font-semibold text-slate-100">
                        {fac.name} <span className="text-amber-300">Lv.{fac.level}</span>
                      </div>
                      <div className="text-[10px] text-slate-400">
                        Queue: {getFacilityUsedUnits(fac)}/{getFacilityCapacity(fac, mods.storageMult)} · Del: {fac.deliveredHere}
                      </div>
                    </button>
                    <button
                      onClick={() => upgradeFacility(fac.id)}
                      className="px-2 py-1 rounded bg-sky-500/20 hover:bg-sky-500/40 text-sky-300 font-semibold"
                    >
                      Upgrade
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. LOGISTICS (Routes + Fleet) */}
          {activeTab === 'logistics' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-1 bg-slate-800 p-1 rounded-xl">
                <button
                  onClick={() => setLogisticsSub('routes')}
                  className={`py-1 rounded-lg font-semibold ${
                    logisticsSub === 'routes' ? 'bg-sky-500 text-slate-950' : 'text-slate-300'
                  }`}
                >
                  Routes ({game.routes.length})
                </button>
                <button
                  data-tutorial-target="subtab-fleet"
                  onClick={() => setLogisticsSub('fleet')}
                  className={`py-1 rounded-lg font-semibold ${
                    logisticsSub === 'fleet' ? 'bg-sky-500 text-slate-950' : 'text-slate-300'
                  }`}
                >
                  Fleet ({game.vehicles.length})
                </button>
              </div>

              {logisticsSub === 'routes' ? (
                <div className="space-y-2.5">
                  <div className="bg-slate-800/80 p-2.5 rounded-xl space-y-2">
                    <div className="text-[10px] uppercase text-sky-300 font-semibold">Create Route</div>
                    <select
                      aria-label="Route origin"
                      value={routeFrom}
                      onChange={(e) => setRouteFrom(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1"
                    >
                      {game.facilities.map((f) => (
                        <option key={f.id} value={f.id}>
                          From: {f.name}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Route destination"
                      value={routeTo}
                      onChange={(e) => setRouteTo(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1"
                    >
                      {game.facilities.map((f) => (
                        <option key={f.id} value={f.id}>
                          To: {f.name}
                        </option>
                      ))}
                    </select>
                    <div className="flex gap-2">
                      <select
                        aria-label="Route mode"
                        value={routeMode}
                        onChange={(e) => setRouteMode(e.target.value as TransportMode)}
                        className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 flex-1"
                      >
                        <option value="road">Road</option>
                        <option value="rail">Rail</option>
                        <option value="air">Air</option>
                        <option value="sea">Sea</option>
                        <option value="drone">Drone</option>
                      </select>
                      <button
                        disabled={!routeCheck.ok}
                        onClick={() => createRoute(routeFrom, routeTo, routeMode)}
                        className="bg-amber-400 hover:bg-amber-300 disabled:opacity-45 text-slate-950 font-semibold px-3 py-1 rounded-lg"
                      >
                        Create Route {routeCheck.distanceKm ? `(${routeCheck.distanceKm} km)` : ''}
                      </button>
                    </div>
                    {!routeCheck.ok && <div className="text-rose-400 text-[10px]">{routeCheck.reason}</div>}
                  </div>

                  <div className="space-y-1.5">
                    {game.routes.length === 0 ? (
                      <div className="text-slate-400">No routes yet. Connect two facilities above!</div>
                    ) : (
                      game.routes.map((r) => {
                        const assignedCount = game.vehicles.filter((v) => v.assignedRouteId === r.id).length;
                        return (
                          <div
                            key={r.id}
                            className="bg-slate-800/75 rounded-xl p-2 flex items-center justify-between border border-slate-700/60"
                          >
                            <div>
                              <div className="font-semibold text-slate-100">{r.name}</div>
                              <div className="text-[10px] text-slate-400">
                                {r.distanceKm} km · Veh: {assignedCount} · Util: {r.utilizationPct ?? 0}% · Net: ${Math.round(r.revenueEarned - (r.fuelCost ?? 0)).toLocaleString()}
                              </div>
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => toggleRoutePause(r.id)}
                                className="p-1.5 rounded bg-slate-700 hover:bg-slate-600"
                              >
                                {r.paused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                              </button>
                              <button
                                onClick={() => deleteRoute(r.id)}
                                className="p-1.5 rounded bg-rose-500/20 hover:bg-rose-500/40 text-rose-300"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <button
                    onClick={() => autoAssignIdle()}
                    className="w-full py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold"
                  >
                    Auto-Assign Idle Vehicles
                  </button>

                  <div className="grid grid-cols-2 gap-1.5">
                    {VEHICLE_LIST.map((v) => {
                      const locked = game.companyStage < v.unlockStage;
                      return (
                        <button
                          key={v.type}
                          disabled={locked}
                          onClick={() => buyVehicle(v.type)}
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-45 border border-slate-700 text-left"
                        >
                          <div className="font-semibold text-slate-100 truncate">+ {v.name}</div>
                          <div className="text-[10px] text-emerald-400">
                            ${v.cost.toLocaleString()} · {locked ? `Lv.${v.unlockStage}` : `Cap ${v.capacity}`}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="space-y-1.5">
                    {game.vehicles.map((veh) => {
                      const spec = VEHICLE_SPECS[veh.type];
                      const compatible = game.routes.filter((r) => r.mode === spec.mode);
                      return (
                        <div
                          key={veh.id}
                          className="bg-slate-800/75 rounded-xl p-2 border border-slate-700/60 space-y-1"
                        >
                          <div className="flex justify-between">
                            <span className="font-semibold text-slate-100">
                              {veh.name} <span className="text-amber-300">Lv.{veh.level}</span>
                            </span>
                            <span className="text-[10px] text-slate-400">
                              Del: {veh.totalDeliveries} · ${Math.round(veh.revenueGenerated ?? 0)}
                            </span>
                          </div>
                          <div className="flex gap-1.5">
                            <select
                              aria-label={`Assign route for ${veh.name}`}
                              value={veh.assignedRouteId ?? ''}
                              onChange={(e) => assignVehicle(veh.id, e.target.value || null)}
                              className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-[11px] flex-1"
                            >
                              <option value="">-- Unassigned --</option>
                              {compatible.map((r) => (
                                <option key={r.id} value={r.id}>
                                  {r.name}
                                </option>
                              ))}
                            </select>
                            <button
                              onClick={() => upgradeVehicle(veh.id)}
                              className="px-2 py-1 rounded bg-sky-500/20 hover:bg-sky-500/40 text-sky-300 font-semibold"
                            >
                              Up
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 5. PROGRESS (Research, Contracts, Stages & Prestige) */}
          {activeTab === 'progress' && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-1 bg-slate-800 p-1 rounded-xl">
                <button
                  onClick={() => setProgressSub('research')}
                  className={`py-1 rounded-lg font-semibold ${
                    progressSub === 'research' ? 'bg-sky-500 text-slate-950' : 'text-slate-300'
                  }`}
                >
                  Research
                </button>
                <button
                  onClick={() => setProgressSub('contracts')}
                  className={`py-1 rounded-lg font-semibold ${
                    progressSub === 'contracts' ? 'bg-sky-500 text-slate-950' : 'text-slate-300'
                  }`}
                >
                  Contracts
                </button>
                <button
                  onClick={() => setProgressSub('stages')}
                  className={`py-1 rounded-lg font-semibold ${
                    progressSub === 'stages' ? 'bg-sky-500 text-slate-950' : 'text-slate-300'
                  }`}
                >
                  Stages
                </button>
              </div>

              {progressSub === 'research' && (
                <div className="space-y-2">
                  {RESEARCH_NODES.map((node) => {
                    const done = game.unlockedResearchIds.includes(node.id);
                    const prereqMet = !node.prereq || game.unlockedResearchIds.includes(node.prereq);
                    const stageMet = game.companyStage >= node.minStage;
                    return (
                      <div
                        key={node.id}
                        className={`rounded-xl p-2 border ${
                          done ? 'bg-emerald-950/45 border-emerald-500/50' : 'bg-slate-800/75 border-slate-700/60'
                        }`}
                      >
                        <div className="text-[10px] uppercase text-sky-300">{node.treeLabel}</div>
                        <div className="font-semibold text-slate-100">{node.name}</div>
                        <div className="text-[10px] text-slate-400 my-0.5">{node.description}</div>
                        {done ? (
                          <span className="text-[10px] font-bold text-emerald-400">UNLOCKED</span>
                        ) : (
                          <button
                            disabled={!prereqMet || !stageMet || game.cash < node.cost}
                            onClick={() => unlockResearch(node.id)}
                            className="mt-1 px-2.5 py-1 rounded bg-sky-500 hover:bg-sky-400 disabled:opacity-45 text-slate-950 font-semibold"
                          >
                            {!stageMet ? `Stage ${node.minStage}` : `Research ($${node.cost.toLocaleString()})`}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {progressSub === 'contracts' && (
                <div className="space-y-2">
                  {game.contracts.map((c) => (
                    <div
                      key={c.id}
                      className="bg-slate-800/75 rounded-xl p-2.5 border border-slate-700/60"
                    >
                      <div className="font-semibold text-amber-300">{c.title}</div>
                      <div className="text-[11px] text-slate-300">{c.description}</div>
                      <div className="text-[10px] text-slate-400 mt-1">
                        Progress: {c.progressDeliveries} / {c.targetDeliveries}
                      </div>
                      {c.claimed ? (
                        <div className="text-[10px] font-bold text-emerald-400 mt-1">CLAIMED</div>
                      ) : c.completed ? (
                        <button
                          onClick={() => claimContract(c.id)}
                          className="mt-1.5 w-full py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold"
                        >
                          Claim +${c.rewardCash.toLocaleString()}
                        </button>
                      ) : (
                        <div className="text-[10px] text-amber-400 mt-1">
                          Reward: ${c.rewardCash.toLocaleString()}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {progressSub === 'stages' && (
                <div className="space-y-2">
                  {nextStage ? (
                    <div className="bg-slate-800/80 rounded-xl p-2.5 border border-sky-500/40">
                      <div className="text-[10px] uppercase text-sky-300">Next Stage Goal</div>
                      <div className="font-semibold text-amber-300">
                        Stage {nextStage.stage}: {nextStage.title}
                      </div>
                      <div className="text-[11px] text-slate-300 mt-0.5">{nextStage.goal}</div>
                    </div>
                  ) : (
                    <div className="text-emerald-400 font-semibold">Max Stage Reached!</div>
                  )}

                  {game.companyStage >= 5 && (
                    <button
                      onClick={() => triggerPrestige()}
                      className="w-full py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold"
                    >
                      Global IPO Prestige (Lv.{(game.prestigeLevel ?? 0) + 1})
                    </button>
                  )}

                  {PROGRESSION_STAGES.map((s) => (
                    <div
                      key={s.stage}
                      className={`p-2 rounded-lg border ${
                        game.companyStage >= s.stage
                          ? 'bg-emerald-950/35 border-emerald-500/40'
                          : 'bg-slate-800/50 border-slate-700/50 opacity-65'
                      }`}
                    >
                      <div className="font-semibold text-slate-100">
                        {s.stage}. {s.title}
                      </div>
                      <div className="text-[10px] text-slate-400">{s.unlockFocus}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
