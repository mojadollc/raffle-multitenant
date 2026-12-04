'use client';
import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  TrendingUp, Receipt, Wallet, Clock, ArrowUpCircle, RotateCcw,
  XCircle, Users, ShoppingBag, AlertTriangle, Loader2, RefreshCw,
} from 'lucide-react';
import { adminApi, type AdminStats, type PlatformRevenue, type RevenueByOrg, type RevenueByRaffle, type RevenueByProvider, type RevenueParams } from '@/lib/auth/admin-api';

type Period = 'today' | 'yesterday' | '7d' | '30d' | 'month' | 'custom';

const PERIODS: { key: Period; label: string }[] = [
  { key: 'today',     label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: '7d',        label: 'Last 7 days' },
  { key: '30d',       label: 'Last 30 days' },
  { key: 'month',     label: 'This month' },
  { key: 'custom',    label: 'Custom' },
];

function fmt(cents: number) {
  return '₱' + (cents / 100).toLocaleString('en-PH', { minimumFractionDigits: 2 });
}

const STATUS_COLOR: Record<string, string> = {
  ACTIVE: 'bg-emerald-500/20 text-emerald-400',
  PAID: 'bg-emerald-500/20 text-emerald-400',
  DRAFT: 'bg-gray-700 text-gray-400',
  PENDING: 'bg-amber-500/20 text-amber-400',
  COMPLETED: 'bg-blue-500/20 text-blue-400',
  CANCELLED: 'bg-gray-700 text-gray-400',
  FAILED: 'bg-red-500/20 text-red-400',
  REFUNDED: 'bg-violet-500/20 text-violet-400',
  DRAWING: 'bg-indigo-500/20 text-indigo-400',
};

export default function AdminPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [revenue, setRevenue] = useState<PlatformRevenue | null>(null);
  const [byOrg, setByOrg] = useState<RevenueByOrg[]>([]);
  const [byRaffle, setByRaffle] = useState<RevenueByRaffle[]>([]);
  const [byProvider, setByProvider] = useState<RevenueByProvider[]>([]);
  const [period, setPeriod] = useState<Period>('30d');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [loading, setLoading] = useState(true);
  const [revLoading, setRevLoading] = useState(false);

  useEffect(() => {
    adminApi.getStats().then(setStats).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const loadRevenue = useCallback(async () => {
    setRevLoading(true);
    const params: RevenueParams = { period };
    if (period === 'custom') { params.from = customFrom; params.to = customTo; }
    try {
      const [rev, org, raffle, provider] = await Promise.all([
        adminApi.getPlatformRevenue(params),
        adminApi.getRevenueByOrg(params),
        adminApi.getRevenueByRaffle(params),
        adminApi.getRevenueByProvider(params),
      ]);
      setRevenue(rev); setByOrg(org); setByRaffle(raffle); setByProvider(provider);
    } catch { /* API not yet wired — show zeros */ }
    finally { setRevLoading(false); }
  }, [period, customFrom, customTo]);

  useEffect(() => { loadRevenue(); }, [loadRevenue]);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white">Platform Overview</h1>
          <p className="text-gray-400 text-sm mt-0.5">Financial health and key metrics</p>
        </div>
        <button onClick={loadRevenue} className="flex items-center gap-2 text-xs text-gray-400 hover:text-white bg-gray-800 hover:bg-gray-700 px-3 py-2 rounded-lg transition-colors">
          <RefreshCw className={`w-3.5 h-3.5 ${revLoading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {/* Period filter */}
      <div className="flex flex-wrap items-center gap-2">
        {PERIODS.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setPeriod(key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              period === key ? 'bg-indigo-600 text-white' : 'bg-gray-800 text-gray-400 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
        {period === 'custom' && (
          <div className="flex items-center gap-2 ml-2">
            <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)}
              className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500" />
            <span className="text-gray-500 text-xs">to</span>
            <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)}
              className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500" />
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-16"><Loader2 className="w-7 h-7 text-indigo-500 animate-spin" /></div>
      ) : (
        <>
          {/* Platform financial stats */}
          <div>
            <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-4">Financial Summary</h2>
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
              <FinCard label="Gross Ticket Sales"       value={fmt(revenue?.grossSalesCents ?? 0)}          icon={TrendingUp}    color="text-emerald-400" bg="bg-emerald-500/10" href="/admin/financial/revenue" />
              <FinCard label="Platform Revenue (1%)"    value={fmt(revenue?.platformRevenueCents ?? 0)}     icon={Receipt}       color="text-indigo-400"  bg="bg-indigo-500/10"  href="/admin/financial/revenue" />
              <FinCard label="Gateway Processing Costs" value={fmt(revenue?.gatewayFeesCents ?? 0)}         icon={Wallet}        color="text-blue-400"    bg="bg-blue-500/10"    href="/admin/financial/gateway-fees" />
              <FinCard label="Organizer Proceeds"       value={fmt(revenue?.organizerProceedsCents ?? 0)}   icon={Wallet}        color="text-violet-400"  bg="bg-violet-500/10"  href="/admin/financial/balances" />
              <FinCard label="Settled Organizer Funds"  value={fmt(revenue?.settledCents ?? 0)}             icon={ArrowUpCircle} color="text-emerald-400" bg="bg-emerald-500/10" href="/admin/financial/payouts" />
              <FinCard label="Pending Settlements"      value={fmt(revenue?.pendingSettlementCents ?? 0)}   icon={Clock}         color="text-amber-400"   bg="bg-amber-500/10"   href="/admin/financial/settlements" />
              <FinCard label="Refunded Amounts"         value={fmt(revenue?.refundedCents ?? 0)}            icon={RotateCcw}     color="text-red-400"     bg="bg-red-500/10"     href="/admin/orders/refunds" />
              <FinCard label="Failed Transactions"      value={fmt(revenue?.failedTransactionsCents ?? 0)}  icon={XCircle}       color="text-red-400"     bg="bg-red-500/10"     href="/admin/financial/transactions" />
            </div>
          </div>

          {/* Platform stats */}
          <div>
            <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-4">Platform Activity</h2>
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
              {[
                { icon: Users,         label: 'Total Users',      value: stats?.users ?? 0,          href: '/admin/users' },
                { icon: ShoppingBag,   label: 'Total Orders',     value: stats?.orders ?? 0,         href: '/admin/orders' },
                { icon: Receipt,       label: 'Total Raffles',    value: stats?.raffles ?? 0,        href: '/admin/raffles' },
                { icon: AlertTriangle, label: 'Open Fraud Flags', value: stats?.openFraudFlags ?? 0, href: '/admin/fraud' },
              ].map(({ icon: Icon, label, value, href }) => (
                <Link key={label} href={href} className="group bg-gray-900 rounded-2xl border border-gray-800 hover:border-gray-600 p-5 transition-all">
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-9 h-9 rounded-xl bg-gray-800 flex items-center justify-center">
                      <Icon className="w-4 h-4 text-gray-400" />
                    </div>
                  </div>
                  <p className="text-2xl font-bold text-white">{value.toLocaleString()}</p>
                  <p className="text-xs text-gray-500 mt-1">{label}</p>
                </Link>
              ))}
            </div>
          </div>

          {/* Revenue breakdowns */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* By organizer */}
            <BreakdownTable
              title="Revenue by Organizer"
              href="/admin/financial/revenue"
              rows={byOrg.slice(0, 8).map((r) => ({
                label: r.organizationName,
                sub: `${r.orderCount} orders`,
                value: fmt(r.grossCents),
                sub2: `Fee: ${fmt(r.platformFeeCents)}`,
              }))}
            />

            {/* By raffle */}
            <BreakdownTable
              title="Revenue by Raffle"
              href="/admin/financial/revenue"
              rows={byRaffle.slice(0, 8).map((r) => ({
                label: r.raffleTitle,
                sub: r.organizationName,
                value: fmt(r.grossCents),
                sub2: `${r.ticketsSold} tickets`,
              }))}
            />

            {/* By provider */}
            <BreakdownTable
              title="Revenue by Provider"
              href="/admin/financial/gateway-fees"
              rows={byProvider.map((r) => ({
                label: r.provider,
                sub: `${r.transactionCount} transactions`,
                value: fmt(r.grossCents),
                sub2: `Fees: ${fmt(r.feesCents)}`,
              }))}
            />
          </div>

          {/* Status tables */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <StatusTable title="Orders by Status" data={stats?.ordersByStatus ?? {}} />
            <StatusTable title="Raffles by Status" data={stats?.rafflesByStatus ?? {}} />
          </div>
        </>
      )}
    </div>
  );
}

function FinCard({ label, value, icon: Icon, color, bg, href }: {
  label: string; value: string; icon: React.ElementType;
  color: string; bg: string; href: string;
}) {
  return (
    <Link href={href} className="group bg-gray-900 rounded-2xl border border-gray-800 hover:border-gray-600 p-5 transition-all">
      <div className="flex items-center justify-between mb-3">
        <div className={`w-9 h-9 rounded-xl ${bg} flex items-center justify-center`}>
          <Icon className={`w-4 h-4 ${color}`} />
        </div>
      </div>
      <p className="text-xl font-bold text-white">{value}</p>
      <p className="text-xs text-gray-500 mt-1">{label}</p>
    </Link>
  );
}

function BreakdownTable({ title, href, rows }: {
  title: string; href: string;
  rows: Array<{ label: string; sub: string; value: string; sub2: string }>;
}) {
  return (
    <div className="bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden">
      <div className="flex items-center justify-between px-5 py-4 border-b border-gray-800">
        <h3 className="text-sm font-semibold text-white">{title}</h3>
        <Link href={href} className="text-xs text-indigo-400 hover:text-indigo-300 transition-colors">View all →</Link>
      </div>
      {rows.length === 0 ? (
        <div className="p-6 text-center text-gray-600 text-xs">No data for this period</div>
      ) : (
        <div className="divide-y divide-gray-800">
          {rows.map((r, i) => (
            <div key={i} className="flex items-center gap-3 px-5 py-3">
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-white truncate">{r.label}</p>
                <p className="text-xs text-gray-500 truncate">{r.sub}</p>
              </div>
              <div className="text-right flex-shrink-0">
                <p className="text-xs font-semibold text-white">{r.value}</p>
                <p className="text-xs text-gray-600">{r.sub2}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function StatusTable({ title, data }: { title: string; data: Record<string, number> }) {
  return (
    <div className="bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden">
      <div className="px-5 py-4 border-b border-gray-800">
        <h3 className="text-sm font-semibold text-white">{title}</h3>
      </div>
      <div className="divide-y divide-gray-800">
        {Object.entries(data).map(([s, n]) => (
          <div key={s} className="flex items-center justify-between px-5 py-3">
            <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${STATUS_COLOR[s] ?? 'bg-gray-700 text-gray-400'}`}>{s}</span>
            <span className="text-sm font-bold text-white">{(n as number).toLocaleString()}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
