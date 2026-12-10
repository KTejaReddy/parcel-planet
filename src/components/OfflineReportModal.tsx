import React from 'react';
import { Clock, PackageCheck } from 'lucide-react';
import { useGameStore } from '../game/store/useGameStore';

export const OfflineReportModal: React.FC = () => {
  const report = useGameStore((s) => s.offlineReport);
  const dismiss = useGameStore((s) => s.dismissOfflineReport);

  if (!report) return null;

  const mins = Math.floor(report.cappedSec / 60);
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  const durationStr = hrs > 0 ? `${hrs}h ${remMins}m` : `${mins}m`;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-5 shadow-2xl">
        <div className="flex items-center gap-2 text-amber-300 font-bold text-base mb-1">
          <PackageCheck className="w-5 h-5" />
          <span>Welcome Back — Offline Report</span>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-4">
          <Clock className="w-3.5 h-3.5" />
          <span>Simulated away time: {durationStr}</span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 mb-4 text-xs">
          <div className="bg-slate-800 rounded-xl p-3">
            <div className="text-slate-400">Parcels Delivered</div>
            <div className="font-mono text-lg font-bold text-amber-300">
              {report.deliveries.toLocaleString()}
            </div>
          </div>
          <div className="bg-slate-800 rounded-xl p-3">
            <div className="text-slate-400">Net Profit</div>
            <div
              className={`font-mono text-lg font-bold ${
                report.netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {report.netProfit >= 0 ? '+' : ''}${report.netProfit.toLocaleString()}
            </div>
          </div>
          <div className="bg-slate-800 rounded-xl p-3">
            <div className="text-slate-400">Revenue</div>
            <div className="font-mono font-semibold text-sky-300">
              +${report.revenue.toLocaleString()}
            </div>
          </div>
          <div className="bg-slate-800 rounded-xl p-3">
            <div className="text-slate-400">Operating Costs</div>
            <div className="font-mono font-semibold text-rose-300">
              -${report.expenses.toLocaleString()}
            </div>
          </div>
        </div>

        {report.notes.length > 0 && (
          <div className="text-[11px] text-slate-300 bg-slate-800/60 rounded-lg p-2.5 mb-4 space-y-1">
            {report.notes.map((n, i) => (
              <div key={i}>• {n}</div>
            ))}
          </div>
        )}

        <button
          onClick={dismiss}
          className="w-full py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm"
        >
          Collect & Continue
        </button>
      </div>
    </div>
  );
};
