'use client';
import { useEffect, useState } from 'react';
import { adminApi, type OrgBalance } from '@/lib/auth/admin-api';
import { Loader2, Wallet } from 'lucide-react';

function fmt(cents: number) { return '₱' + (cents / 100).toLocaleString('en-PH', { minimumFractionDigits: 2 }); }

export default function OrgBalancesPage() {
  const [balances, setBalances] = useState<OrgBalance[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminApi.getOrgBalances().then(setBalances).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const totalAvailable = balances.reduce((s, b) => s + b.availableCents, 0);
  const totalPending = balances.reduce((s, b) => s + b.pendingCents, 0);

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 text-indigo-500 animate-spin" /></div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Organizer Balances</h1>
        <p className="text-gray-400 text-sm mt-1">Current wallet balances across all organizations.</p>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-gray-900 rounded-2xl p-5 border border-gray-800">
          <p className="text-xs text-gray-500 mb-2">Total Available (all orgs)</p>
          <p className="text-2xl font-bold text-emerald-400">{fmt(totalAvailable)}</p>
        </div>
        <div className="bg-gray-900 rounded-2xl p-5 border border-gray-800">
          <p className="text-xs text-gray-500 mb-2">Total Pending (all orgs)</p>
          <p className="text-2xl font-bold text-amber-400">{fmt(totalPending)}</p>
        </div>
      </div>
      <div className="bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden">
        {balances.length === 0 ? (
          <div className="p-8 text-center text-gray-500 text-sm">No balance data yet.</div>
        ) : (
          <div className="divide-y divide-gray-800">
            {balances.map((b) => (
              <div key={b.organizationId} className="flex items-center gap-4 px-5 py-4">
                <Wallet className="w-4 h-4 text-gray-400 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{b.organizationName}</p>
                  <p className="text-xs text-gray-500">{b.currency}</p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-sm font-semibold text-emerald-400">{fmt(b.availableCents)}</p>
                  <p className="text-xs text-amber-400">Pending: {fmt(b.pendingCents)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
