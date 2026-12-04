'use client';
import { useEffect, useState } from 'react';
import { adminApi, type AdminVerification } from '@/lib/auth/admin-api';
import { Loader2, ShieldCheck, ExternalLink, CheckCircle2, XCircle } from 'lucide-react';

export default function PendingVerificationPage() {
  const [verifications, setVerifications] = useState<AdminVerification[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminApi.listVerifications('PENDING').then(setVerifications).catch(() => {}).finally(() => setLoading(false));
  }, []);

  async function handleReview(orgId: string, status: 'APPROVED' | 'REJECTED') {
    const note = status === 'REJECTED' ? prompt('Rejection reason (required):') : prompt('Approval note (optional):') ?? '';
    if (status === 'REJECTED' && !note) return;
    try {
      await adminApi.reviewVerification(orgId, status, note ?? '');
      setVerifications((p) => p.filter((v) => v.organizationId !== orgId));
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed');
    }
  }

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 text-indigo-500 animate-spin" /></div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Pending Verification</h1>
        <p className="text-gray-400 text-sm mt-1">{verifications.length} submission{verifications.length !== 1 ? 's' : ''} awaiting review</p>
      </div>

      {verifications.length === 0 ? (
        <div className="flex flex-col items-center py-16 bg-gray-900 rounded-2xl border border-gray-800 text-gray-500">
          <ShieldCheck className="w-10 h-10 mb-3 text-gray-700" />
          <p className="text-sm">No pending verifications.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {verifications.map((v) => (
            <div key={v.id} className="bg-gray-900 rounded-2xl border border-gray-800 p-5">
              <div className="flex items-start justify-between gap-4 mb-4">
                <div>
                  <p className="text-sm font-semibold text-white">{v.organization?.name ?? v.organizationId}</p>
                  <p className="text-xs text-gray-500">Submitted {new Date(v.submittedAt).toLocaleDateString()}</p>
                </div>
                <div className="flex gap-2 flex-shrink-0">
                  <button
                    onClick={() => handleReview(v.organizationId, 'APPROVED')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 text-xs font-semibold transition-colors"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                  </button>
                  <button
                    onClick={() => handleReview(v.organizationId, 'REJECTED')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 text-xs font-semibold transition-colors"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Reject
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { label: 'Business Registration', url: v.businessRegDocUrl },
                  { label: 'Government ID', url: v.govIdDocUrl },
                  { label: 'Proof of Address', url: v.proofOfAddressUrl },
                ].map(({ label, url }) => (
                  <a key={label} href={url || '#'} target="_blank" rel="noopener noreferrer"
                    className={`flex items-center gap-2 p-3 rounded-xl border text-xs transition-colors ${
                      url ? 'bg-gray-800 border-gray-700 text-gray-300 hover:text-white hover:border-gray-500' : 'bg-gray-800/50 border-gray-800 text-gray-600 cursor-not-allowed'
                    }`}
                  >
                    <ExternalLink className="w-3.5 h-3.5 flex-shrink-0" />
                    <span className="truncate">{label}</span>
                  </a>
                ))}
              </div>

              {v.notes && (
                <div className="mt-3 p-3 rounded-xl bg-gray-800 text-xs text-gray-400">
                  <span className="text-gray-500 font-medium">Notes: </span>{v.notes}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
