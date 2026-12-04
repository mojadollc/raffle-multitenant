'use client';
import { useEffect, useState } from 'react';
import { orgApi, type Settlement } from '@/lib/organizer-api';
import { Loader2, Banknote } from 'lucide-react';

function fmt(cents: number) {
  return '₱' + (cents / 100).toLocaleString('en-PH', { minimumFractionDigits: 2 });
}

export default function PayoutsPage() {
  const [payouts, setPayouts] = useState<Settlement[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    orgApi.getPayoutHistory().then(setPayouts).catch(() => {}).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 text-violet-500 animate-spin" /></div>;

  const total = payouts.reduce((sum, p) => sum + p.amountCents, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Payout History</h1>
        <p className="text-gray-400 text-sm mt-1">All completed settlement payouts.</p>
      </div>

      {payouts.length > 0 && (
        <div className="bg-gray-900 rounded-2xl p-5 border border-gray-800 flex items-center gap-4">
          <Banknote className="w-6 h-6 text-emerald-400 flex-shrink-0" />
          <div>
            <p className="text-xs text-gray-500">Total Paid Out</p>
            <p className="text-2xl font-bold text-emerald-400">{fmt(total)}</p>
          </div>
        </div>
      )}

      <div className="bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden">
        {payouts.length === 0 ? (
          <div className="flex flex-col items-center py-16 text-gray-500">
            <Banknote className="w-10 h-10 mb-3 text-gray-700" />
            <p className="text-sm">No payouts yet.</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-800">
            {payouts.map((p) => (
              <div key={p.id} className="flex items-center gap-4 px-5 py-4">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-white">{fmt(p.amountCents)}</p>
                  <p className="text-xs text-gray-500">{p.bankName} · {p.accountName}</p>
                  {p.providerRef && <p className="text-xs text-gray-600 font-mono">Ref: {p.providerRef}</p>}
                </div>
                <div className="text-right flex-shrink-0">
                  <span className="text-xs font-semibold text-emerald-400">PAID</span>
                  <p className="text-xs text-gray-600">{p.paidAt ? new Date(p.paidAt).toLocaleDateString() : '—'}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
