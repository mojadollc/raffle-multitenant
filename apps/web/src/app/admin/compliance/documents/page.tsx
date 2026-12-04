'use client';
import { useEffect, useState } from 'react';
import { adminApi, type AdminComplianceReview } from '@/lib/auth/admin-api';
import { Loader2, FileText, CheckCircle2, XCircle } from 'lucide-react';

const STATUS_COLOR: Record<string, string> = {
  PENDING:     'bg-amber-500/20 text-amber-400',
  IN_PROGRESS: 'bg-blue-500/20 text-blue-400',
  APPROVED:    'bg-emerald-500/20 text-emerald-400',
  REJECTED:    'bg-red-500/20 text-red-400',
  ESCALATED:   'bg-violet-500/20 text-violet-400',
};

export default function ComplianceDocumentsPage() {
  const [reviews, setReviews] = useState<AdminComplianceReview[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminApi.listComplianceReviews('ORGANIZATION_VERIFICATION').then(setReviews).catch(() => {}).finally(() => setLoading(false));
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
        <h1 className="text-xl font-bold text-white">Compliance Documents</h1>
        <p className="text-gray-400 text-sm mt-1">Organization verification document reviews.</p>
      </div>
      <div className="bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden">
        {reviews.length === 0 ? (
          <div className="flex flex-col items-center py-16 text-gray-500">
            <FileText className="w-10 h-10 mb-3 text-gray-700" />
            <p className="text-sm">No compliance reviews.</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-800">
            {reviews.map((r) => (
              <div key={r.id} className="flex items-center gap-4 px-5 py-4">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{r.organization?.name ?? r.organizationId ?? r.targetId}</p>
                  <p className="text-xs text-gray-500">{r.type.replace(/_/g, ' ')} · {new Date(r.createdAt).toLocaleDateString()}</p>
                  {r.dueAt && <p className="text-xs text-amber-400">Due: {new Date(r.dueAt).toLocaleDateString()}</p>}
                </div>
                <span className={`text-xs font-semibold px-2.5 py-1 rounded-full flex-shrink-0 ${STATUS_COLOR[r.status] ?? 'bg-gray-700 text-gray-300'}`}>
                  {r.status}
                </span>
                {r.status === 'PENDING' && (
                  <div className="flex gap-1.5 flex-shrink-0">
                    <button onClick={() => resolve(r.id, 'APPROVED')} className="p-1.5 rounded-lg text-gray-600 hover:text-emerald-400 hover:bg-emerald-500/10 transition-all">
                      <CheckCircle2 className="w-4 h-4" />
                    </button>
                    <button onClick={() => resolve(r.id, 'REJECTED')} className="p-1.5 rounded-lg text-gray-600 hover:text-red-400 hover:bg-red-500/10 transition-all">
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
