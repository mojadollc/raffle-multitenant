'use client';
import { useEffect, useState } from 'react';
import { adminApi, type RevenueByProvider } from '@/lib/auth/admin-api';
import { Loader2 } from 'lucide-react';

function fmt(cents: number) { return '₱' + (cents / 100).toLocaleString('en-PH', { minimumFractionDigits: 2 }); }

export default function GatewayFeesPage() {
  const [data, setData] = useState<RevenueByProvider[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminApi.getRevenueByProvider().then(setData).catch(() => {}).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 text-indigo-500 animate-spin" /></div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Payment Gateway Fees</h1>
        <p className="text-gray-400 text-sm mt-1">Processing costs by payment provider.</p>
      </div>
      <div className="bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden">
        {data.length === 0 ? (
          <div className="p-8 text-center text-gray-500 text-sm">No gateway fee data yet.</div>
        ) : (
          <div className="divide-y divide-gray-800">
            {data.map((r) => (
              <div key={r.provider} className="flex items-center gap-4 px-5 py-4">
                <div className="flex-1">
                  <p className="text-sm font-semibold text-white capitalize">{r.provider}</p>
                  <p className="text-xs text-gray-500">{r.transactionCount} transactions</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-white">{fmt(r.grossCents)}</p>
                  <p className="text-xs text-red-400">Fees: {fmt(r.feesCents)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
