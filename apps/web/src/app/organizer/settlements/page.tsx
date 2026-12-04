'use client';
import { useEffect, useState } from 'react';
import { orgApi, type Settlement, type WalletBalance, type RequestSettlementDto } from '@/lib/organizer-api';
import { Loader2, ArrowUpCircle, Wallet } from 'lucide-react';

function fmt(cents: number) {
  return '₱' + (cents / 100).toLocaleString('en-PH', { minimumFractionDigits: 2 });
}

const STATUS_COLOR: Record<string, string> = {
  REQUESTED:    'bg-blue-500/20 text-blue-400',
  PENDING:      'bg-gray-700 text-gray-300',
  UNDER_REVIEW: 'bg-amber-500/20 text-amber-400',
  APPROVED:     'bg-emerald-500/20 text-emerald-400',
  PROCESSING:   'bg-violet-500/20 text-violet-400',
  PAID:         'bg-emerald-500/20 text-emerald-400',
  REJECTED:     'bg-red-500/20 text-red-400',
  FAILED:       'bg-red-500/20 text-red-400',
  CANCELLED:    'bg-gray-700 text-gray-300',
};

export default function SettlementsPage() {
  const [settlements, setSettlements] = useState<Settlement[]>([]);
  const [balance, setBalance] = useState<WalletBalance | null>(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<RequestSettlementDto>({ amountCents: 0, bankName: '', accountName: '', accountNumber: '' });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function load() {
    const [s, b] = await Promise.all([orgApi.getSettlements().catch(() => []), orgApi.getBalance().catch(() => null)]);
    setSettlements(s);
    setBalance(b);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  async function handleRequest(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true); setError('');
    try {
      const s = await orgApi.requestSettlement(form);
      setSettlements((p) => [s, ...p]);
      setShowForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to request settlement');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 text-violet-500 animate-spin" /></div>;

  const availableCents = balance?.availableCents ?? 0;

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white">Settlement Requests</h1>
          <p className="text-gray-400 text-sm mt-1">Withdraw your available proceeds.</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          disabled={availableCents === 0}
          className="flex items-center gap-2 bg-violet-600 hover:bg-violet-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold px-4 py-2.5 rounded-xl transition-colors text-sm"
        >
          <ArrowUpCircle className="w-4 h-4" /> Request Payout
        </button>
      </div>

      {/* Balance card */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-gray-900 rounded-2xl p-5 border border-gray-800">
          <div className="flex items-center gap-2 mb-2">
            <Wallet className="w-4 h-4 text-emerald-400" />
            <p className="text-xs text-gray-500">Available to Withdraw</p>
          </div>
          <p className="text-2xl font-bold text-emerald-400">{fmt(availableCents)}</p>
        </div>
        <div className="bg-gray-900 rounded-2xl p-5 border border-gray-800">
          <div className="flex items-center gap-2 mb-2">
            <Wallet className="w-4 h-4 text-amber-400" />
            <p className="text-xs text-gray-500">Pending Proceeds</p>
          </div>
          <p className="text-2xl font-bold text-amber-400">{fmt(balance?.pendingCents ?? 0)}</p>
        </div>
      </div>

      {/* Request form */}
      {showForm && (
        <form onSubmit={handleRequest} className="bg-gray-900 rounded-2xl p-6 border border-violet-500/30 space-y-4">
          <h3 className="text-sm font-semibold text-white">New Settlement Request</h3>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">Amount (₱)</label>
            <input
              type="number"
              min={100}
              max={availableCents / 100}
              value={form.amountCents / 100}
              onChange={(e) => setForm((p) => ({ ...p, amountCents: Math.round(Number(e.target.value) * 100) }))}
              required
              className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-violet-500"
            />
            <p className="text-xs text-gray-500 mt-1">Max: {fmt(availableCents)}</p>
          </div>
          {([
            { label: 'Bank Name', key: 'bankName' as const },
            { label: 'Account Name', key: 'accountName' as const },
            { label: 'Account Number', key: 'accountNumber' as const },
          ]).map(({ label, key }) => (
            <div key={key}>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">{label}</label>
              <input
                value={form[key]}
                onChange={(e) => setForm((p) => ({ ...p, [key]: e.target.value }))}
                required
                className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-violet-500"
              />
            </div>
          ))}
          {error && <p className="text-red-400 text-sm">{error}</p>}
          <div className="flex gap-3">
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2.5 rounded-xl bg-gray-800 text-gray-300 text-sm hover:text-white transition-colors">Cancel</button>
            <button type="submit" disabled={submitting} className="flex-1 flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white font-semibold py-2.5 rounded-xl transition-colors text-sm">
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Submit Request'}
            </button>
          </div>
        </form>
      )}

      {/* History */}
      <div className="bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-800">
          <h3 className="text-sm font-semibold text-white">Request History</h3>
        </div>
        {settlements.length === 0 ? (
          <div className="p-8 text-center text-gray-500 text-sm">No settlement requests yet.</div>
        ) : (
          <div className="divide-y divide-gray-800">
            {settlements.map((s) => (
              <div key={s.id} className="flex items-center gap-4 px-5 py-4">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-white">{fmt(s.amountCents)}</p>
                  <p className="text-xs text-gray-500">{s.bankName} · {s.accountName}</p>
                  <p className="text-xs text-gray-600">{new Date(s.createdAt).toLocaleDateString()}</p>
                </div>
                <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${STATUS_COLOR[s.status] ?? 'bg-gray-700 text-gray-300'}`}>
                  {s.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
