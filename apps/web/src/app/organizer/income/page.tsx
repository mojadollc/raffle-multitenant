'use client';
import { useEffect, useState } from 'react';
import { orgApi, type IncomeOverview } from '@/lib/organizer-api';
import { Loader2, TrendingUp } from 'lucide-react';

function fmt(cents: number) {
  return '₱' + (cents / 100).toLocaleString('en-PH', { minimumFractionDigits: 2 });
}

export default function IncomePage() {
  const [data, setData] = useState<IncomeOverview | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    orgApi.getIncomeOverview().then(setData).catch(() => {}).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 text-violet-500 animate-spin" /></div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Income Overview</h1>
        <p className="text-gray-400 text-sm mt-1">All-time financial summary for your organization.</p>
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-3 gap-4">
        {[
          { label: 'Total Gross Sales',    value: fmt(data?.totalGrossCents ?? 0),        color: 'text-emerald-400' },
          { label: 'Platform Fees (1%)',   value: fmt(data?.totalPlatformFeesCents ?? 0), color: 'text-violet-400' },
          { label: 'Gateway Fees',         value: fmt(data?.totalGatewayFeesCents ?? 0),  color: 'text-blue-400'   },
          { label: 'Total Net Earnings',   value: fmt(data?.totalNetCents ?? 0),          color: 'text-white'      },
          { label: 'Pending Proceeds',     value: fmt(data?.pendingCents ?? 0),           color: 'text-amber-400'  },
          { label: 'Available to Withdraw',value: fmt(data?.availableCents ?? 0),         color: 'text-emerald-400'},
        ].map(({ label, value, color }) => (
          <div key={label} className="bg-gray-900 rounded-2xl p-5 border border-gray-800">
            <p className="text-xs text-gray-500 mb-2">{label}</p>
            <p className={`text-xl font-bold ${color}`}>{value}</p>
          </div>
        ))}
      </div>

      {/* Monthly breakdown */}
      {data?.byMonth && data.byMonth.length > 0 && (
        <div className="bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-800 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-violet-400" />
            <h3 className="text-sm font-semibold text-white">Monthly Breakdown</h3>
          </div>
          <div className="divide-y divide-gray-800">
            {data.byMonth.map((row) => (
              <div key={row.month} className="flex items-center px-5 py-3 gap-4">
                <span className="text-sm text-gray-400 w-24 flex-shrink-0">{row.month}</span>
                <div className="flex-1">
                  <div className="flex justify-between text-xs text-gray-500 mb-1">
                    <span>Gross: {fmt(row.grossCents)}</span>
                    <span className="text-emerald-400">Net: {fmt(row.netCents)}</span>
                  </div>
                  <div className="h-1.5 bg-gray-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-violet-600 rounded-full"
                      style={{ width: `${Math.min(100, (row.netCents / (row.grossCents || 1)) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
