'use client';
import { useEffect, useState } from 'react';
import { adminApi, type AdminOrg } from '@/lib/auth/admin-api';
import { Loader2, Building2, Ban } from 'lucide-react';

export default function ApprovedOrganizersPage() {
  const [orgs, setOrgs] = useState<AdminOrg[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminApi.listOrganizations('ACTIVE').then(setOrgs).catch(() => {}).finally(() => setLoading(false));
  }, []);

  async function suspend(org: AdminOrg) {
    const reason = prompt('Suspension reason:');
    if (!reason) return;
    await adminApi.suspendOrg(org.id, reason).catch(() => {});
    setOrgs((p) => p.filter((o) => o.id !== org.id));
  }

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 text-indigo-500 animate-spin" /></div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Approved Organizers</h1>
        <p className="text-gray-400 text-sm mt-1">{orgs.length} active organizations</p>
      </div>
      <div className="bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden">
        {orgs.length === 0 ? (
          <div className="p-8 text-center text-gray-500 text-sm">No approved organizers yet.</div>
        ) : (
          <div className="divide-y divide-gray-800">
            {orgs.map((o) => (
              <div key={o.id} className="flex items-center gap-4 px-5 py-4">
                <Building2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{o.name}</p>
                  <p className="text-xs text-gray-500 truncate">{o.contactEmail}</p>
                </div>
                <span className="text-xs text-gray-500 hidden sm:block">{o._count?.raffles ?? 0} raffles</span>
                <span className="text-xs font-medium text-emerald-400">Verified</span>
                <button onClick={() => suspend(o)} className="p-1.5 rounded-lg text-gray-600 hover:text-red-400 hover:bg-red-500/10 transition-all" title="Suspend">
                  <Ban className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
