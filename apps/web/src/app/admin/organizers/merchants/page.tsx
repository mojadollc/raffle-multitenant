'use client';
import { useEffect, useState } from 'react';
import { adminApi, type AdminMerchant } from '@/lib/auth/admin-api';
import { Loader2, CreditCard, CheckCircle2, XCircle } from 'lucide-react';

const STATUS_COLOR: Record<string, string> = {
  NOT_SUBMITTED: 'text-gray-500',
  PENDING:       'text-amber-400',
  APPROVED:      'text-emerald-400',
  REJECTED:      'text-red-400',
};

export default function MerchantsPage() {
  const [merchants, setMerchants] = useState<AdminMerchant[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminApi.listMerchants().then(setMerchants).catch(() => {}).finally(() => setLoading(false));
  }, []);

  async function review(id: string, status: 'APPROVED' | 'REJECTED') {
    const note = status === 'REJECTED' ? prompt('Rejection reason:') ?? '' : '';
    if (status === 'REJECTED' && !note) return;
    await adminApi.reviewMerchant(id, status, note).catch(() => {});
    setMerchants((p) => p.map((m) => m.id === id ? { ...m, status } : m));
  }

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 text-indigo-500 animate-spin" /></div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Merchant Accounts</h1>
        <p className="text-gray-400 text-sm mt-1">{merchants.length} merchant accounts</p>
      </div>
      <div className="bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden">
        {merchants.length === 0 ? (
          <div className="p-8 text-center text-gray-500 text-sm">No merchant accounts yet.</div>
        ) : (
          <div className="divide-y divide-gray-800">
            {merchants.map((m) => (
              <div key={m.id} className="flex items-center gap-4 px-5 py-4">
                <CreditCard className="w-4 h-4 text-gray-400 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{m.organization?.name ?? m.organizationId}</p>
                  <p className="text-xs text-gray-500 truncate">{m.bankName} · {m.accountName} · {m.accountNumber}</p>
                </div>
                <span className={`text-xs font-semibold ${STATUS_COLOR[m.status] ?? 'text-gray-400'}`}>{m.status}</span>
                {m.status === 'PENDING' && (
                  <div className="flex gap-2 flex-shrink-0">
                    <button onClick={() => review(m.id, 'APPROVED')} className="p-1.5 rounded-lg text-gray-600 hover:text-emerald-400 hover:bg-emerald-500/10 transition-all">
                      <CheckCircle2 className="w-4 h-4" />
                    </button>
                    <button onClick={() => review(m.id, 'REJECTED')} className="p-1.5 rounded-lg text-gray-600 hover:text-red-400 hover:bg-red-500/10 transition-all">
                      <XCircle className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
