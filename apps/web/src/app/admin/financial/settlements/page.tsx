'use client';
import { useEffect, useState } from 'react';
import { adminApi, type AdminSettlement } from '@/lib/auth/admin-api';
import { Loader2, CheckCircle2, XCircle, Banknote } from 'lucide-react';

const STATUS_COLOR: Record<string, string> = {
  REQUESTED:    'bg-blue-500/20 text-blue-400',
  PENDING:      'bg-gray-700 text-gray-300',
  UNDER_REVIEW: 'bg-amber-500/20 text-amber-400',
  APPROVED:     'bg-emerald-500/20 text-emerald-400',
  PROCESSING:   'bg-violet-500/20 text-violet-400',
  PAID:         'bg-emerald-500/20 text-emerald-400',
  REJECTED:     'bg-red-500/20 text-red-400',
};

function fmt(cents: number) { return '₱' + (cents / 100).toLocaleString('en-PH', { minimumFractionDigits: 2 }); }

export default function AdminSettlementsPage() {
  const [settlements, setSettlements] = useState<AdminSettlement[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');

  useEffect(() => {
    adminApi.getAllSettlements().then(setSettlements).catch(() => {}).finally(() => setLoading(false));
  }, []);

  async function approve(id: string) {
    await adminApi.approveSettlement(id).catch(() => {});
    setSettlements((p) => p.map((s) => s.id === id ? { ...s, status: 'APPROVED' } : s));
  }

  async function reject(id: string) {
    const reason = prompt('Rejection reason:');
    if (!reason) return;
    await adminApi.rejectSettlement(id, reason).catch(() => {});
    setSettlements((p) => p.map((s) => s.id === id ? { ...s, status: 'REJECTED', reviewNote: reason } : s));
  }

  async function markPaid(id: string) {
    const ref = prompt('Provider reference / bank transfer ID:');
    if (!ref) return;
    await adminApi.markSettlementPaid(id, ref).catch(() => {});
    setSettlements((p) => p.map((s) => s.id === id ? { ...s, status: 'PAID', providerRef: ref } : s));
  }

  const filtered = filter ? settlements.filter((s) => s.status === filter) : settlements;

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 text-indigo-500 animate-spin" /></div>;

  const pending = settlements.filter((s) => ['REQUESTED', 'PENDING', 'UNDER_REVIEW', 'APPROVED'].includes(s.status));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white">Settlement Requests</h1>
          <p className="text-gray-400 text-sm mt-1">{pending.length} pending · {settlements.length} total</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {['', 'REQUESTED', 'APPROVED', 'PAID', 'REJECTED'].map((s) => (
          <button key={s} onClick={() => setFilter(s)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${filter === s ? 'bg-indigo-600 text-white' : 'bg-gray-800 text-gray-400 hover:text-white'}`}>
            {s || 'All'}
          </button>
        ))}
      </div>

      <div className="bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-gray-500 text-sm">No settlements found.</div>
        ) : (
          <div className="divide-y divide-gray-800">
            {filtered.map((s) => (
              <div key={s.id} className="flex items-center gap-4 px-5 py-4">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-white">{fmt(s.amountCents)}</p>
                  <p className="text-xs text-gray-500 truncate">{s.organization?.name ?? s.organizationId} · {s.bankName} · {s.accountName}</p>
                  <p className="text-xs text-gray-600">{new Date(s.createdAt).toLocaleDateString()}</p>
                </div>
                <span className={`text-xs font-semibold px-2.5 py-1 rounded-full flex-shrink-0 ${STATUS_COLOR[s.status] ?? 'bg-gray-700 text-gray-300'}`}>
                  {s.status}
                </span>
                <div className="flex gap-1.5 flex-shrink-0">
                  {s.status === 'REQUESTED' && (
                    <>
                      <button onClick={() => approve(s.id)} className="p-1.5 rounded-lg text-gray-600 hover:text-emerald-400 hover:bg-emerald-500/10 transition-all" title="Approve">
                        <CheckCircle2 className="w-4 h-4" />
                      </button>
                      <button onClick={() => reject(s.id)} className="p-1.5 rounded-lg text-gray-600 hover:text-red-400 hover:bg-red-500/10 transition-all" title="Reject">
                        <XCircle className="w-4 h-4" />
                      </button>
                    </>
                  )}
                  {s.status === 'APPROVED' && (
                    <button onClick={() => markPaid(s.id)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 text-xs font-semibold transition-colors">
                      <Banknote className="w-3.5 h-3.5" /> Mark Paid
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
