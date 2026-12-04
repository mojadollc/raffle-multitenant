'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { orgApi, type OrgProfile, type OrgVerification } from '@/lib/organizer-api';
import { ShieldCheck, Clock, CheckCircle2, XCircle, Loader2, RefreshCw } from 'lucide-react';

export default function VerificationPage() {
  const [org, setOrg] = useState<OrgProfile | null>(null);
  const [verification, setVerification] = useState<OrgVerification | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    try {
      const [o, v] = await Promise.all([orgApi.getMyOrg(), orgApi.getVerification().catch(() => null)]);
      setOrg(o);
      setVerification(v);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <Loader2 className="w-7 h-7 text-violet-500 animate-spin" />
      </div>
    );
  }

  const vStatus = verification?.status ?? 'NOT_SUBMITTED';
  const mStatus = org?.merchantStatus ?? 'NOT_SUBMITTED';

  return (
    <div className="min-h-screen bg-gray-950 p-6">
      <div className="max-w-xl mx-auto">
        <div className="text-center mb-10">
          <div className="w-16 h-16 rounded-2xl bg-violet-600/20 border border-violet-500/30 flex items-center justify-center mx-auto mb-4">
            <ShieldCheck className="w-8 h-8 text-violet-400" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-2">Verification Status</h1>
          <p className="text-gray-400 text-sm">Our compliance team reviews submissions within 1–3 business days.</p>
        </div>

        <div className="space-y-4">
          <StatusCard
            label="Organization Verification"
            status={vStatus}
            description={{
              NOT_SUBMITTED: 'Documents not yet submitted.',
              PENDING: 'Under review by our compliance team.',
              APPROVED: 'Your organization is verified.',
              REJECTED: verification?.reviewNote ?? 'Verification was rejected. Please resubmit.',
            }[vStatus]}
          />
          <StatusCard
            label="Merchant / Payment Account"
            status={mStatus}
            description={{
              NOT_SUBMITTED: 'Bank details not yet submitted.',
              PENDING: 'Bank details under review.',
              APPROVED: 'Payment account approved.',
              REJECTED: 'Payment account rejected. Please update your details.',
            }[mStatus]}
          />
          <StatusCard
            label="Account Status"
            status={org?.status === 'ACTIVE' ? 'APPROVED' : org?.status === 'SUSPENDED' ? 'REJECTED' : 'PENDING'}
            description={
              org?.status === 'ACTIVE' ? 'Your account is active. You can create raffles.' :
              org?.status === 'SUSPENDED' ? 'Your account has been suspended. Contact support.' :
              'Awaiting full approval.'
            }
          />
        </div>

        <div className="mt-8 flex flex-col gap-3">
          {vStatus === 'APPROVED' && mStatus === 'APPROVED' && org?.status === 'ACTIVE' ? (
            <Link href="/organizer/dashboard" className="flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-500 text-white font-semibold py-3 rounded-xl transition-colors text-sm">
              <CheckCircle2 className="w-4 h-4" /> Go to Dashboard
            </Link>
          ) : (
            <>
              {vStatus === 'NOT_SUBMITTED' && (
                <Link href="/organizer/onboarding" className="flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-500 text-white font-semibold py-3 rounded-xl transition-colors text-sm">
                  Complete Onboarding
                </Link>
              )}
              {vStatus === 'REJECTED' && (
                <Link href="/organizer/onboarding" className="flex items-center justify-center gap-2 bg-amber-600 hover:bg-amber-500 text-white font-semibold py-3 rounded-xl transition-colors text-sm">
                  Resubmit Documents
                </Link>
              )}
              <button onClick={load} className="flex items-center justify-center gap-2 bg-gray-800 hover:bg-gray-700 text-gray-300 font-medium py-3 rounded-xl transition-colors text-sm">
                <RefreshCw className="w-4 h-4" /> Refresh Status
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function StatusCard({ label, status, description }: { label: string; status: string; description?: string }) {
  const config = {
    APPROVED:      { icon: CheckCircle2, color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20', label: 'Approved' },
    PENDING:       { icon: Clock,        color: 'text-amber-400',   bg: 'bg-amber-500/10 border-amber-500/20',   label: 'Under Review' },
    NOT_SUBMITTED: { icon: Clock,        color: 'text-gray-400',    bg: 'bg-gray-800 border-gray-700',           label: 'Not Submitted' },
    REJECTED:      { icon: XCircle,      color: 'text-red-400',     bg: 'bg-red-500/10 border-red-500/20',       label: 'Rejected' },
  }[status] ?? { icon: Clock, color: 'text-gray-400', bg: 'bg-gray-800 border-gray-700', label: status };

  const Icon = config.icon;

  return (
    <div className={`p-4 rounded-xl border ${config.bg}`}>
      <div className="flex items-center gap-3 mb-1">
        <Icon className={`w-5 h-5 ${config.color} flex-shrink-0`} />
        <span className="text-white font-medium text-sm">{label}</span>
        <span className={`ml-auto text-xs font-semibold ${config.color}`}>{config.label}</span>
      </div>
      {description && <p className="text-gray-400 text-xs ml-8">{description}</p>}
    </div>
  );
}
