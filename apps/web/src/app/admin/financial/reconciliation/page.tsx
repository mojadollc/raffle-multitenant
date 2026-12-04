'use client';
import { useEffect, useState } from 'react';
import { adminApi, type ReconciliationSummary } from '@/lib/auth/admin-api';
import { Loader2, RefreshCw, CheckCircle2, AlertTriangle } from 'lucide-react';

export default function ReconciliationPage() {
  const [summary, setSummary] = useState<ReconciliationSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);

  async function load() {
    setLoading(true);
    try { setSummary(await adminApi.getReconciliationSummary()); } catch { } finally { setLoading(false); }
  }

  async function runNow() {
    setRunning(true);
    try {
      await adminApi.runReconciliation();
      await load();
    } catch { } finally { setRunning(false); }
  }

  useEffect(() => { load(); }, []);

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 text-indigo-500 animate-spin" /></div>;

  const hasIssues = (summary?.mismatches ?? 0) + (summary?.missingLedger ?? 0) + (summary?.orphaned ?? 0) + (summary?.duplicateFees ?? 0) > 0;

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white">Reconciliation</h1>
          <p className="text-gray-400 text-sm mt-1">Gateway vs ledger matching. Runs automatically at 02:00 daily.</p>
        </div>
        <button onClick={runNow} disabled={running} className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold px-4 py-2.5 rounded-xl transition-colors text-sm">
          <RefreshCw className={`w-4 h-4 ${running ? 'animate-spin' : ''}`} /> Run Now
        </button>
      </div>

      {summary && (
        <>
          <div className={`flex items-start gap-3 p-4 rounded-xl border ${hasIssues ? 'bg-red-500/10 border-red-500/20' : 'bg-emerald-500/10 border-emerald-500/20'}`}>
            {hasIssues
              ? <AlertTriangle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
              : <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0 mt-0.5" />}
            <div>
              <p className={`font-semibold text-sm ${hasIssues ? 'text-red-300' : 'text-emerald-300'}`}>
                {hasIssues ? 'Issues detected — review required' : 'All transactions reconciled'}
              </p>
              <p className="text-gray-400 text-xs">Last run: {summary.lastRunAt ? new Date(summary.lastRunAt).toLocaleString() : 'Never'}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {[
              { label: 'Total Checked',   value: summary.totalChecked,    color: 'text-white' },
              { label: 'Matched',         value: summary.matched,         color: 'text-emerald-400' },
              { label: 'Mismatches',      value: summary.mismatches,      color: summary.mismatches > 0 ? 'text-red-400' : 'text-gray-400' },
              { label: 'Missing Ledger',  value: summary.missingLedger,   color: summary.missingLedger > 0 ? 'text-red-400' : 'text-gray-400' },
              { label: 'Orphaned',        value: summary.orphaned,        color: summary.orphaned > 0 ? 'text-amber-400' : 'text-gray-400' },
              { label: 'Duplicate Fees',  value: summary.duplicateFees,   color: summary.duplicateFees > 0 ? 'text-amber-400' : 'text-gray-400' },
            ].map(({ label, value, color }) => (
              <div key={label} className="bg-gray-900 rounded-2xl p-4 border border-gray-800">
                <p className="text-xs text-gray-500 mb-1">{label}</p>
                <p className={`text-2xl font-bold ${color}`}>{value.toLocaleString()}</p>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
