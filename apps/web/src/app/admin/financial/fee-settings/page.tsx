'use client';
import { useEffect, useState } from 'react';
import { adminApi, type AdminFeeConfig, type SetFeeConfigDto } from '@/lib/auth/admin-api';
import { Loader2, Settings2, AlertTriangle, CheckCircle2, History } from 'lucide-react';

export default function FeeSettingsPage() {
  const [configs, setConfigs] = useState<AdminFeeConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState<SetFeeConfigDto>({
    rateBps: 100,
    feeType: 'PERCENTAGE',
    minFeeCents: 0,
    maxFeeCents: null,
    description: '',
    effectiveAt: '',
  });

  useEffect(() => {
    adminApi.getFeeConfigs()
      .then((data) => {
        setConfigs(data);
        const active = data.find((c) => c.isActive);
        if (active) {
          setForm({
            rateBps: active.rateBps,
            feeType: active.feeType as 'PERCENTAGE' | 'FIXED',
            minFeeCents: active.minFeeCents,
            maxFeeCents: active.maxFeeCents,
            description: active.description,
            effectiveAt: '',
          });
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!confirm(`Set new platform fee to ${(form.rateBps / 100).toFixed(2)}%? This will apply to all future transactions only. Historical transactions are unaffected.`)) return;
    setSaving(true); setError(''); setSaved(false);
    try {
      const newConfig = await adminApi.setFeeConfig(form);
      setConfigs((p) => [newConfig, ...p.map((c) => ({ ...c, isActive: false }))]);
      setSaved(true);
      setTimeout(() => setSaved(false), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save fee config');
    } finally {
      setSaving(false);
    }
  }

  const activeConfig = configs.find((c) => c.isActive);

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 text-indigo-500 animate-spin" /></div>;

  return (
    <div className="max-w-3xl space-y-8">
      <div>
        <h1 className="text-xl font-bold text-white">Platform Fee Settings</h1>
        <p className="text-gray-400 text-sm mt-1">Manage the global platform fee applied to all organizer ticket sales.</p>
      </div>

      {/* Immutability notice */}
      <div className="flex items-start gap-3 p-4 rounded-xl bg-amber-500/10 border border-amber-500/20">
        <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
        <div className="text-sm">
          <p className="text-amber-300 font-semibold">Historical transactions are protected</p>
          <p className="text-gray-400">Changing the fee rate only affects future transactions. Every paid order retains a snapshot of the fee config that was active at the time of purchase. This cannot be overridden.</p>
        </div>
      </div>

      {/* Current active config */}
      {activeConfig && (
        <div className="bg-gray-900 rounded-2xl p-5 border border-emerald-500/30">
          <div className="flex items-center gap-2 mb-3">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-semibold text-white">Current Active Configuration</h3>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { label: 'Rate',        value: `${(activeConfig.rateBps / 100).toFixed(2)}% (${activeConfig.rateBps} bps)` },
              { label: 'Type',        value: activeConfig.feeType },
              { label: 'Min Fee',     value: activeConfig.minFeeCents > 0 ? `₱${(activeConfig.minFeeCents / 100).toFixed(2)}` : 'None' },
              { label: 'Max Fee',     value: activeConfig.maxFeeCents ? `₱${(activeConfig.maxFeeCents / 100).toFixed(2)}` : 'None' },
            ].map(({ label, value }) => (
              <div key={label}>
                <p className="text-xs text-gray-500">{label}</p>
                <p className="text-sm font-semibold text-white mt-0.5">{value}</p>
              </div>
            ))}
          </div>
          {activeConfig.description && (
            <p className="text-xs text-gray-500 mt-3">{activeConfig.description}</p>
          )}
          <p className="text-xs text-gray-600 mt-2">Set by {activeConfig.setByUserId} · {new Date(activeConfig.createdAt).toLocaleString()}</p>
        </div>
      )}

      {/* Edit form */}
      <form onSubmit={handleSubmit} className="bg-gray-900 rounded-2xl p-6 border border-gray-800 space-y-5">
        <div className="flex items-center gap-2 mb-2">
          <Settings2 className="w-4 h-4 text-indigo-400" />
          <h3 className="text-sm font-semibold text-white">Set New Fee Configuration</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">
              Fee Rate (basis points)
              <span className="text-gray-500 font-normal ml-2">100 bps = 1%</span>
            </label>
            <input
              type="number"
              min={0}
              max={5000}
              value={form.rateBps}
              onChange={(e) => setForm((p) => ({ ...p, rateBps: Number(e.target.value) }))}
              required
              className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-indigo-500"
            />
            <p className="text-xs text-indigo-400 mt-1">= {(form.rateBps / 100).toFixed(2)}% per transaction</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">Fee Type</label>
            <select
              value={form.feeType}
              onChange={(e) => setForm((p) => ({ ...p, feeType: e.target.value as 'PERCENTAGE' | 'FIXED' }))}
              className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-indigo-500"
            >
              <option value="PERCENTAGE">Percentage of ticket price</option>
              <option value="FIXED">Fixed amount per ticket</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">Minimum Fee (centavos)</label>
            <input
              type="number"
              min={0}
              value={form.minFeeCents ?? 0}
              onChange={(e) => setForm((p) => ({ ...p, minFeeCents: Number(e.target.value) }))}
              className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-indigo-500"
            />
            <p className="text-xs text-gray-500 mt-1">0 = no minimum</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">Maximum Fee (centavos)</label>
            <input
              type="number"
              min={0}
              value={form.maxFeeCents ?? ''}
              onChange={(e) => setForm((p) => ({ ...p, maxFeeCents: e.target.value ? Number(e.target.value) : null }))}
              placeholder="Leave blank for no cap"
              className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white text-sm placeholder-gray-500 focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1.5">Effective Date & Time (optional)</label>
          <input
            type="datetime-local"
            value={form.effectiveAt ?? ''}
            onChange={(e) => setForm((p) => ({ ...p, effectiveAt: e.target.value }))}
            className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-indigo-500"
          />
          <p className="text-xs text-gray-500 mt-1">Leave blank to apply immediately. Stored in audit trail.</p>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1.5">Description / Reason for Change</label>
          <textarea
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            rows={2}
            placeholder="e.g. Annual fee review — approved by board on 2025-01-01"
            className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white text-sm placeholder-gray-500 focus:outline-none focus:border-indigo-500 resize-none"
          />
        </div>

        {error && <p className="text-red-400 text-sm">{error}</p>}
        {saved && <p className="text-emerald-400 text-sm">✓ New fee configuration saved. Applies to future transactions only.</p>}

        <button
          type="submit"
          disabled={saving}
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold px-6 py-2.5 rounded-xl transition-colors text-sm"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Settings2 className="w-4 h-4" />}
          Save New Fee Configuration
        </button>
      </form>

      {/* Audit trail */}
      <div className="bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden">
        <div className="flex items-center gap-2 px-5 py-4 border-b border-gray-800">
          <History className="w-4 h-4 text-gray-400" />
          <h3 className="text-sm font-semibold text-white">Fee Configuration History</h3>
        </div>
        {configs.length === 0 ? (
          <div className="p-6 text-center text-gray-500 text-sm">No history yet.</div>
        ) : (
          <div className="divide-y divide-gray-800">
            {configs.map((c) => (
              <div key={c.id} className="flex items-center gap-4 px-5 py-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-white">{(c.rateBps / 100).toFixed(2)}% ({c.rateBps} bps)</p>
                    {c.isActive && <span className="text-xs font-semibold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full">Active</span>}
                  </div>
                  <p className="text-xs text-gray-500 truncate">{c.description || 'No description'}</p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-xs text-gray-400">{c.feeType}</p>
                  <p className="text-xs text-gray-600">{new Date(c.createdAt).toLocaleDateString()}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
