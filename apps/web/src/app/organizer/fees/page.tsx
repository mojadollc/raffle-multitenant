'use client';
import { useEffect, useState } from 'react';
import { orgApi, type FeeBreakdown } from '@/lib/organizer-api';
import { Loader2, Info } from 'lucide-react';

export default function FeesPage() {
  const [data, setData] = useState<FeeBreakdown | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    orgApi.getFeeBreakdown().then(setData).catch(() => {}).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 text-violet-500 animate-spin" /></div>;

  const ratePct = ((data?.platformFeeRateBps ?? 100) / 100).toFixed(2);

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Fee Breakdown</h1>
        <p className="text-gray-400 text-sm mt-1">Detailed view of all platform and gateway fees charged.</p>
      </div>

      <div className="flex items-start gap-3 p-4 rounded-xl bg-violet-500/10 border border-violet-500/20">
        <Info className="w-5 h-5 text-violet-400 flex-shrink-0 mt-0.5" />
        <div className="text-sm">
          <p className="text-violet-300 font-semibold">Current Platform Fee Rate: {ratePct}%</p>
          <p className="text-gray-400">Applied to eligible ticket sales only. Gateway fees are charged by the payment provider and passed through at cost.</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="bg-gray-900 rounded-2xl p-5 border border-gray-800">
          <p className="text-xs text-gray-500 mb-2">Total Platform Fees Paid</p>
          <p className="text-xl font-bold text-violet-400">
            ₱{((data?.totalPlatformFeesCents ?? 0) / 100).toLocaleString('en-PH', { minimumFractionDigits: 2 })}
          </p>
        </div>
        <div className="bg-gray-900 rounded-2xl p-5 border border-gray-800">
          <p className="text-xs text-gray-500 mb-2">Total Gateway Fees Paid</p>
          <p className="text-xl font-bold text-blue-400">
            ₱{((data?.totalGatewayFeesCents ?? 0) / 100).toLocaleString('en-PH', { minimumFractionDigits: 2 })}
          </p>
        </div>
      </div>

      <div className="bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-800">
          <h3 className="text-sm font-semibold text-white">Per-Transaction Fees</h3>
        </div>
        {!data?.transactions?.length ? (
          <div className="p-8 text-center text-gray-500 text-sm">No fee transactions yet.</div>
        ) : (
          <div className="divide-y divide-gray-800">
            {data.transactions.map((t) => (
              <div key={t.orderId} className="flex items-center gap-4 px-5 py-3">
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-gray-400 font-mono truncate">Order {t.orderId.slice(0, 12)}…</p>
                  <p className="text-xs text-gray-600">{new Date(t.createdAt).toLocaleDateString()}</p>
                </div>
                <div className="text-right text-xs flex-shrink-0">
                  <p className="text-gray-400">Eligible: ₱{Number(t.eligibleAmount).toLocaleString('en-PH', { minimumFractionDigits: 2 })}</p>
                  <p className="text-gray-500">Rate: {(Number(t.feeRate) * 100).toFixed(2)}%</p>
                  <p className="text-violet-400 font-semibold">Fee: ₱{Number(t.feeAmount).toLocaleString('en-PH', { minimumFractionDigits: 2 })}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
