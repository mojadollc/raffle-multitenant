'use client';
import { useEffect, useState, useCallback } from 'react';
import { adminApi, type PlatformRevenue, type RevenueByOrg, type RevenueByRaffle, type RevenueParams } from '@/lib/auth/admin-api';
import { Loader2 } from 'lucide-react';

type Period = 'today' | 'yesterday' | '7d' | '30d' | 'month' | 'custom';
const PERIODS: { key: Period; label: string }[] = [
  { key: 'today', label: 'Today' }, { key: 'yesterday', label: 'Yesterday' },
  { key: '7d', label: '7 days' }, { key: '30d', label: '30 days' },
  { key: 'month', label: 'This month' }, { key: 'custom', label: 'Custom' },
];

function fmt(cents: number) { return '₱' + (cents / 100).toLocaleString('en-PH', { minimumFractionDigits: 2 }); }

export default function PlatformRevenuePage() {
  const [revenue, setRevenue] = useState<PlatformRevenue | null>(null);
  const [byOrg, setByOrg] = useState<RevenueByOrg[]>([]);
  const [byRaffle, setByRaffle] = useState<RevenueByRaffle[]>([]);
  const [period, setPeriod] = useState<Period>('30d');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const params: RevenueParams = { period, ...(period === 'custom' ? { from, to } : {}) };
    try {
      const [rev, org, raffle] = await Promise.all([
        adminApi.getPlatformRevenue(params),
        adminApi.getRevenueByOrg(params),
        adminApi.getRevenueByRaffle(params),
      ]);
      setRevenue(rev); setByOrg(org); setByRaffle(raffle);
    } catch { } finally { setLoading(false); }
  }, [period, from, to]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Platform Revenue</h1>
        <p className="text-gray-400 text-sm mt-1">All-platform financial summary.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {PERIODS.map(({ key, label }) => (
          <button key={key} onClick={() => setPeriod(key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${period === key ? 'bg-indigo-600 text-white' : 'bg-gray-800 text-gray-400 hover:text-white'}`}>
            {label}
          </button>
        ))}
        {period === 'custom' && (
          <div className="flex items-center gap-2">
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500" />
            <span className="text-gray-500 text-xs">to</span>
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500" />
          </div>
        )}
      </div>

      {loading ? <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 text-indigo-500 animate-spin" /></div> : (
        <>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
            {[
              { label: 'Gross Ticket Sales',    value: fmt(revenue?.grossSalesCents ?? 0),          color: 'text-emerald-400' },
              { label: 'Eligible Sales',        value: fmt(revenue?.eligibleSalesCents ?? 0),        color: 'text-emerald-400' },
              { label: 'Platform Revenue (1%)', value: fmt(revenue?.platformRevenueCents ?? 0),      color: 'text-indigo-400'  },
              { label: 'Gateway Costs',         value: fmt(revenue?.gatewayFeesCents ?? 0),          color: 'text-blue-400'    },
              { label: 'Organizer Proceeds',    value: fmt(revenue?.organizerProceedsCents ?? 0),    color: 'text-violet-400'  },
              { label: 'Settled Funds',         value: fmt(revenue?.settledCents ?? 0),              color: 'text-emerald-400' },
              { label: 'Pending Settlements',   value: fmt(revenue?.pendingSettlementCents ?? 0),    color: 'text-amber-400'   },
              { label: 'Refunded',              value: fmt(revenue?.refundedCents ?? 0),             color: 'text-red-400'     },
            ].map(({ label, value, color }) => (
              <div key={label} className="bg-gray-900 rounded-2xl p-5 border border-gray-800">
                <p className="text-xs text-gray-500 mb-2">{label}</p>
                <p className={`text-xl font-bold ${color}`}>{value}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-800"><h3 className="text-sm font-semibold text-white">By Organizer</h3></div>
              {byOrg.length === 0 ? <div className="p-6 text-center text-gray-600 text-xs">No data</div> : (
                <div className="divide-y divide-gray-800">
                  {byOrg.map((r) => (
                    <div key={r.organizationId} className="flex items-center gap-3 px-5 py-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-white truncate">{r.organizationName}</p>
                        <p className="text-xs text-gray-500">{r.orderCount} orders</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs font-semibold text-white">{fmt(r.grossCents)}</p>
                        <p className="text-xs text-indigo-400">Fee: {fmt(r.platformFeeCents)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-800"><h3 className="text-sm font-semibold text-white">By Raffle</h3></div>
              {byRaffle.length === 0 ? <div className="p-6 text-center text-gray-600 text-xs">No data</div> : (
                <div className="divide-y divide-gray-800">
                  {byRaffle.map((r) => (
                    <div key={r.raffleId} className="flex items-center gap-3 px-5 py-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-white truncate">{r.raffleTitle}</p>
                        <p className="text-xs text-gray-500">{r.ticketsSold} tickets · {r.organizationName}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs font-semibold text-white">{fmt(r.grossCents)}</p>
                        <p className="text-xs text-indigo-400">Fee: {fmt(r.platformFeeCents)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
