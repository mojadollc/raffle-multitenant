'use client';
import { useEffect, useState } from 'react';
import { adminApi, type AdminLedgerEntry } from '@/lib/auth/admin-api';
import { Loader2 } from 'lucide-react';

const TYPE_COLOR: Record<string, string> = {
  TICKET_SALE_GROSS:     'text-emerald-400',
  ORGANIZER_CREDIT:      'text-emerald-400',
  GATEWAY_FEE_DEBIT:     'text-red-400',
  PLATFORM_FEE_DEBIT:    'text-indigo-400',
  REFUND_DEBIT:          'text-red-400',
  PLATFORM_FEE_REVERSAL: 'text-emerald-400',
  GATEWAY_FEE_REVERSAL:  'text-emerald-400',
  SETTLEMENT_DEBIT:      'text-amber-400',
};

export default function AllTransactionsPage() {
  const [entries, setEntries] = useState<AdminLedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminApi.getAllTransactions().then(setEntries).catch(() => {}).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 text-indigo-500 animate-spin" /></div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">All Transactions</h1>
        <p className="text-gray-400 text-sm mt-1">{entries.length} ledger entries</p>
      </div>
      <div className="bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden">
        {entries.length === 0 ? (
          <div className="p-8 text-center text-gray-500 text-sm">No transactions yet.</div>
        ) : (
          <div className="divide-y divide-gray-800">
            {entries.map((e) => (
              <div key={e.id} className="flex items-center gap-4 px-5 py-3">
                <div className="flex-1 min-w-0">
                  <p className={`text-xs font-semibold ${TYPE_COLOR[e.type] ?? 'text-gray-400'}`}>{e.type.replace(/_/g, ' ')}</p>
                  <p className="text-xs text-gray-500 truncate">{e.organization?.name ?? 'Platform'} · {e.description || e.accountCode || '—'}</p>
                </div>
                <div className="text-right flex-shrink-0">
                  {Number(e.debit) > 0 && <p className="text-sm font-semibold text-red-400">-₱{Number(e.debit).toLocaleString('en-PH', { minimumFractionDigits: 2 })}</p>}
                  {Number(e.credit) > 0 && <p className="text-sm font-semibold text-emerald-400">+₱{Number(e.credit).toLocaleString('en-PH', { minimumFractionDigits: 2 })}</p>}
                  <p className="text-xs text-gray-600">{new Date(e.createdAt).toLocaleDateString()}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
