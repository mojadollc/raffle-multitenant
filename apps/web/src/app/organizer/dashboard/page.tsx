'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { orgApi, type OrgDashboardStats, type OrgProfile } from '@/lib/organizer-api';
import {
  TrendingUp, Receipt, Wallet, Clock, CheckCircle2,
  Tag, Ticket, Trophy, ArrowRight, Loader2, Info,
} from 'lucide-react';

function fmt(cents: number) {
  return '₱' + (cents / 100).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function OrgDashboardPage() {
  const [stats, setStats] = useState<OrgDashboardStats | null>(null);
  const [org, setOrg] = useState<OrgProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([orgApi.getDashboardStats(), orgApi.getMyOrg()])
      .then(([s, o]) => { setStats(s); setOrg(o); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="w-7 h-7 text-violet-500 animate-spin" />
      </div>
    );
  }

  const isVerified = org?.status === 'ACTIVE' && org?.verificationStatus === 'APPROVED';

  return (
    <div className="space-y-8">
      {/* Free account notice */}
      <div className="flex items-start gap-3 p-4 rounded-xl bg-violet-500/10 border border-violet-500/20">
        <Info className="w-5 h-5 text-violet-400 flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-violet-300 font-semibold text-sm">Your account is FREE.</p>
          <p className="text-gray-400 text-sm">You only pay a <strong className="text-white">1% platform fee</strong> on eligible successful ticket sales. No monthly fees, no setup costs.</p>
        </div>
      </div>

      {/* Verification prompt */}
      {!isVerified && (
        <div className="flex items-center justify-between p-4 rounded-xl bg-amber-500/10 border border-amber-500/20">
          <div className="flex items-center gap-3">
            <Clock className="w-5 h-5 text-amber-400 flex-shrink-0" />
            <div>
              <p className="text-amber-300 font-semibold text-sm">Verification required</p>
              <p className="text-gray-400 text-xs">Complete verification to run live paid raffles.</p>
            </div>
          </div>
          <Link href="/organizer/verification" className="flex items-center gap-1.5 text-xs font-semibold text-amber-400 hover:text-amber-300 transition-colors">
            View Status <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* Financial stats */}
      <div>
        <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-4">Financials</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            label="Total Sales"
            value={fmt(stats?.totalSalesCents ?? 0)}
            icon={TrendingUp}
            color="text-emerald-400"
            bg="bg-emerald-500/10"
            href="/organizer/income"
          />
          <StatCard
            label="Platform Fees (1%)"
            value={fmt(stats?.platformFeesCents ?? 0)}
            icon={Receipt}
            color="text-violet-400"
            bg="bg-violet-500/10"
            href="/organizer/fees"
          />
          <StatCard
            label="Gateway Fees"
            value={fmt(stats?.gatewayFeesCents ?? 0)}
            icon={Receipt}
            color="text-blue-400"
            bg="bg-blue-500/10"
            href="/organizer/fees"
          />
          <StatCard
            label="Pending Proceeds"
            value={fmt(stats?.pendingProceedsCents ?? 0)}
            icon={Clock}
            color="text-amber-400"
            bg="bg-amber-500/10"
            href="/organizer/balance"
          />
        </div>
      </div>

      {/* Balance + activity */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Available Proceeds"
          value={fmt(stats?.availableProceedsCents ?? 0)}
          icon={Wallet}
          color="text-emerald-400"
          bg="bg-emerald-500/10"
          href="/organizer/balance"
          highlight
        />
        <StatCard
          label="Active Raffles"
          value={String(stats?.activeRaffles ?? 0)}
          icon={Tag}
          color="text-indigo-400"
          bg="bg-indigo-500/10"
          href="/organizer/raffles"
        />
        <StatCard
          label="Total Tickets Sold"
          value={(stats?.totalTicketsSold ?? 0).toLocaleString()}
          icon={Ticket}
          color="text-pink-400"
          bg="bg-pink-500/10"
          href="/organizer/tickets"
        />
        <StatCard
          label="Total Winners"
          value={String(stats?.totalWinners ?? 0)}
          icon={Trophy}
          color="text-yellow-400"
          bg="bg-yellow-500/10"
          href="/organizer/winners"
        />
      </div>

      {/* Quick actions */}
      <div>
        <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-4">Quick Actions</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <QuickAction href="/organizer/raffles/create" label="Create Raffle" description="Launch a new raffle campaign" icon={Tag} />
          <QuickAction href="/organizer/settlements" label="Request Payout" description="Withdraw available proceeds" icon={Wallet} />
          <QuickAction href="/organizer/draw-arena" label="Draw Arena" description="Manage live draw events" icon={Trophy} />
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, icon: Icon, color, bg, href, highlight }: {
  label: string; value: string; icon: React.ElementType;
  color: string; bg: string; href: string; highlight?: boolean;
}) {
  return (
    <Link href={href} className={`group p-5 rounded-2xl border transition-all hover:border-gray-600 ${highlight ? 'bg-gray-800 border-gray-600' : 'bg-gray-900 border-gray-800'}`}>
      <div className="flex items-center justify-between mb-3">
        <div className={`w-9 h-9 rounded-xl ${bg} flex items-center justify-center`}>
          <Icon className={`w-4 h-4 ${color}`} />
        </div>
        <ArrowRight className="w-3.5 h-3.5 text-gray-600 group-hover:text-gray-400 transition-colors" />
      </div>
      <p className="text-2xl font-bold text-white mb-1">{value}</p>
      <p className="text-xs text-gray-500">{label}</p>
    </Link>
  );
}

function QuickAction({ href, label, description, icon: Icon }: { href: string; label: string; description: string; icon: React.ElementType }) {
  return (
    <Link href={href} className="group flex items-center gap-4 p-4 rounded-xl bg-gray-900 border border-gray-800 hover:border-gray-600 transition-all">
      <div className="w-10 h-10 rounded-xl bg-violet-500/10 flex items-center justify-center flex-shrink-0">
        <Icon className="w-5 h-5 text-violet-400" />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-white">{label}</p>
        <p className="text-xs text-gray-500 truncate">{description}</p>
      </div>
      <ArrowRight className="w-4 h-4 text-gray-600 group-hover:text-gray-400 ml-auto flex-shrink-0 transition-colors" />
    </Link>
  );
}
