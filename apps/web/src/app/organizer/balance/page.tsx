'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { orgApi, type WalletBalance } from '@/lib/organizer-api';
import { Loader2, Wallet, ArrowUpCircle, Clock } from 'lucide-react';

function fmt(cents: number) {
  return '₱' + (cents / 100).toLocaleString('en-PH', { minimumFractionDigits: 2 });
}

export default function BalancePage() {
  const [balance, setBalance] = useState<WalletBalance | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    orgApi.getBalance().then(setBalance).catch(() => {}).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 text-violet-500 animate-spin" /></div>;

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Available Balance</h1>
        <p className="text-gray-400 text-sm mt-1">Your current wallet balance derived from the ledger.</p>
      </div>

      <div className="bg-gray-900 rounded-2xl p-8 border border-gray-800 text-center">
        <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 flex items-center justify-center mx-auto mb-4">
          <Wallet className="w-7 h-7 text-emerald-400" />
        </div>
        <p className="text-xs text-gray-500 mb-2">Available to Withdraw</p>
        <p className="text-4xl font-bold text-emerald-400 mb-1">{fmt(balance?.availableCents ?? 0)}</p>
        <p className="text-xs text-gray-600">{balance?.currency ?? 'PHP'}</p>
      </div>

      <div className="bg-gray-900 rounded-2xl p-5 border border-gray-800 flex items-center gap-4">
        <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center flex-shrink-0">
          <Clock className="w-5 h-5 text-amber-400" />
        </div>
        <div>
          <p className="text-xs text-gray-500">Pending Proceeds</p>
          <p className="text-lg font-bold text-amber-400">{fmt(balance?.pendingCents ?? 0)}</p>
          <p className="text-xs text-gray-600">Awaiting payment confirmation</p>
        </div>
      </div>

      <Link
        href="/organizer/settlements"
        className="flex items-center justify-center gap-2 w-full bg-violet-600 hover:bg-violet-500 text-white font-semibold py-3 rounded-xl transition-colors text-sm"
      >
        <ArrowUpCircle className="w-4 h-4" /> Request Settlement
      </Link>
    </div>
  );
}
