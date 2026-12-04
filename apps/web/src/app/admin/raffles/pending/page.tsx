'use client';
import { useEffect, useState } from 'react';
import { adminApi, type AdminRaffle } from '@/lib/auth/admin-api';
import { Loader2, CheckCircle2, XCircle, Tag } from 'lucide-react';

export default function PendingRafflesPage() {
  const [raffles, setRaffles] = useState<AdminRaffle[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminApi.listPendingRaffles().then(setRaffles).catch(() => {}).finally(() => setLoading(false));
  }, []);

  async function approve(id: string) {
    const note = prompt('Approval note (optional):') ?? '';
    await adminApi.approveRaffle(id, note).catch(() => {});
    setRaffles((p) => p.filter((r) => r.id !== id));
  }

  async function reject(id: string) {
    const note = prompt('Rejection reason (required):');
    if (!note) return;
    await adminApi.rejectRaffle(id, note).catch(() => {});
    setRaffles((p) => p.filter((r) => r.id !== id));
  }

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 text-indigo-500 animate-spin" /></div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Pending Approval</h1>
        <p className="text-gray-400 text-sm mt-1">{raffles.length} raffle{raffles.length !== 1 ? 's' : ''} awaiting compliance review</p>
      </div>
      <div className="bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden">
        {raffles.length === 0 ? (
          <div className="flex flex-col items-center py-16 text-gray-500">
            <Tag className="w-10 h-10 mb-3 text-gray-700" />
            <p className="text-sm">No raffles pending approval.</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-800">
            {raffles.map((r) => (
              <div key={r.id} className="flex items-center gap-4 px-5 py-4">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{r.title}</p>
                  <p className="text-xs text-gray-500">₱{Number(r.ticketPrice).toLocaleString()} · {r.maxTickets} tickets · Draw {new Date(r.drawDate).toLocaleDateString()}</p>
                </div>
                <div className="flex gap-2 flex-shrink-0">
                  <button onClick={() => approve(r.id)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 text-xs font-semibold transition-colors">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                  </button>
                  <button onClick={() => reject(r.id)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 text-xs font-semibold transition-colors">
                    <XCircle className="w-3.5 h-3.5" /> Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
