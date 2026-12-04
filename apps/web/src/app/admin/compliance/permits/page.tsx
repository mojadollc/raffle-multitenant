'use client';
import { useEffect, useState } from 'react';
import { adminApi, type AdminComplianceReview } from '@/lib/auth/admin-api';
import { Loader2, ShieldCheck, CheckCircle2, XCircle } from 'lucide-react';

export default function PermitVerificationPage() {
  const [reviews, setReviews] = useState<AdminComplianceReview[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminApi.listComplianceReviews('RAFFLE_APPROVAL').then(setReviews).catch(() => {}).finally(() => setLoading(false));
  }, []);

  async function resolve(id: string, status: 'APPROVED' | 'REJECTED') {
    const note = status === 'REJECTED' ? prompt('Rejection reason:') ?? '' : '';
    if (status === 'REJECTED' && !note) return;
    await adminApi.resolveComplianceReview(id, status, note).catch(() => {});
    setReviews((p) => p.map((r) => r.id === id ? { ...r, status } : r));
  }

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 text-indigo-500 animate-spin" /></div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Permit Verification</h1>
        <p className="text-gray-400 text-sm mt-1">Raffle permit and compliance approval queue.</p>
      </div>
      <div className="bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden">
        {reviews.length === 0 ? (
          <div className="flex flex-col items-center py-16 text-gray-500">
            <ShieldCheck className="w-10 h-10 mb-3 text-gray-700" />
            <p className="text-sm">No permit reviews pending.</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-800">
            {reviews.map((r) => (
              <div key={r.id} className="flex items-center gap-4 px-5 py-4">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{r.targetType}: {r.targetId.slice(0, 12)}…</p>
                  <p className="text-xs text-gray-500">{r.organization?.name ?? '—'} · {new Date(r.createdAt).toLocaleDateString()}</p>
                </div>
                <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${r.status === 'PENDING' ? 'bg-amber-500/20 text-amber-400' : r.status === 'APPROVED' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>
                  {r.status}
                </span>
                {r.status === 'PENDING' && (
                  <div className="flex gap-1.5">
                    <button onClick={() => resolve(r.id, 'APPROVED')} className="p-1.5 rounded-lg text-gray-600 hover:text-emerald-400 hover:bg-emerald-500/10 transition-all"><CheckCircle2 className="w-4 h-4" /></button>
                    <button onClick={() => resolve(r.id, 'REJECTED')} className="p-1.5 rounded-lg text-gray-600 hover:text-red-400 hover:bg-red-500/10 transition-all"><XCircle className="w-4 h-4" /></button>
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
