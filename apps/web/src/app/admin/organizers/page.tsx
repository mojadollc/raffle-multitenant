'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { adminApi, type AdminOrg } from '@/lib/auth/admin-api';
import { Loader2, Building2, CheckCircle2, Clock, Ban, ExternalLink } from 'lucide-react';

const STATUS_COLOR: Record<string, string> = {
  PENDING:   'bg-amber-500/20 text-amber-400',
  ACTIVE:    'bg-emerald-500/20 text-emerald-400',
  SUSPENDED: 'bg-red-500/20 text-red-400',
  CANCELLED: 'bg-gray-700 text-gray-400',
};

const VERIFICATION_COLOR: Record<string, string> = {
  NOT_SUBMITTED: 'text-gray-500',
  PENDING:       'text-amber-400',
  APPROVED:      'text-emerald-400',
  REJECTED:      'text-red-400',
};

export default function AllOrganizersPage() {
  const [orgs, setOrgs] = useState<AdminOrg[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    adminApi.listOrganizations().then(setOrgs).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const filtered = orgs.filter((o) =>
    !search || o.name.toLowerCase().includes(search.toLowerCase()) || o.contactEmail.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 text-indigo-500 animate-spin" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white">All Organizers</h1>
          <p className="text-gray-400 text-sm mt-1">{orgs.length} registered organizations</p>
        </div>
        <div className="flex gap-3">
          <Link href="/admin/organizers/pending-verification" className="text-xs text-amber-400 hover:text-amber-300 bg-amber-500/10 px-3 py-2 rounded-lg transition-colors">
            Pending Verification
          </Link>
        </div>
      </div>

      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search by name or email..."
        className="w-full max-w-sm bg-gray-800 border border-gray-700 rounded-xl px-4 py-2.5 text-white text-sm placeholder-gray-500 focus:outline-none focus:border-indigo-500"
      />

      <div className="bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center py-16 text-gray-500">
            <Building2 className="w-10 h-10 mb-3 text-gray-700" />
            <p className="text-sm">No organizations found.</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-800">
            {filtered.map((o) => (
              <div key={o.id} className="flex items-center gap-4 px-5 py-4 hover:bg-gray-800/50 transition-colors">
                <div className="w-9 h-9 rounded-xl bg-gray-800 flex items-center justify-center flex-shrink-0">
                  <Building2 className="w-4 h-4 text-gray-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{o.name}</p>
                  <p className="text-xs text-gray-500 truncate">{o.contactEmail} · {o.slug}</p>
                </div>
                <div className="hidden sm:flex items-center gap-3 flex-shrink-0">
                  <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${STATUS_COLOR[o.status] ?? 'bg-gray-700 text-gray-400'}`}>
                    {o.status}
                  </span>
                  <span className={`text-xs font-medium ${VERIFICATION_COLOR[o.verificationStatus] ?? 'text-gray-500'}`}>
                    {o.verificationStatus.replace('_', ' ')}
                  </span>
                </div>
                <OrgActions org={o} onUpdate={(updated) => setOrgs((p) => p.map((x) => x.id === updated.id ? updated : x))} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function OrgActions({ org, onUpdate }: { org: AdminOrg; onUpdate: (o: AdminOrg) => void }) {
  const [loading, setLoading] = useState(false);

  async function suspend() {
    const reason = prompt('Suspension reason:');
    if (!reason) return;
    setLoading(true);
    try {
      await adminApi.suspendOrg(org.id, reason);
      onUpdate({ ...org, status: 'SUSPENDED' });
    } finally { setLoading(false); }
  }

  async function activate() {
    setLoading(true);
    try {
      await adminApi.activateOrg(org.id);
      onUpdate({ ...org, status: 'ACTIVE' });
    } finally { setLoading(false); }
  }

  return (
    <div className="flex items-center gap-2 flex-shrink-0">
      {loading ? <Loader2 className="w-4 h-4 text-gray-400 animate-spin" /> : (
        <>
          {org.status === 'ACTIVE' && (
            <button onClick={suspend} className="p-1.5 rounded-lg text-gray-600 hover:text-red-400 hover:bg-red-500/10 transition-all" title="Suspend">
              <Ban className="w-4 h-4" />
            </button>
          )}
          {org.status === 'SUSPENDED' && (
            <button onClick={activate} className="p-1.5 rounded-lg text-gray-600 hover:text-emerald-400 hover:bg-emerald-500/10 transition-all" title="Activate">
              <CheckCircle2 className="w-4 h-4" />
            </button>
          )}
        </>
      )}
    </div>
  );
}
