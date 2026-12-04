'use client';
import { useEffect, useState } from 'react';
import { adminApi, type AdminOrg } from '@/lib/auth/admin-api';
import { Loader2, Ban, CheckCircle2 } from 'lucide-react';

export default function SuspendedPage() {
  const [orgs, setOrgs] = useState<AdminOrg[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminApi.listOrganizations('SUSPENDED').then(setOrgs).catch(() => {}).finally(() => setLoading(false));
  }, []);

  async function activate(org: AdminOrg) {
    await adminApi.activateOrg(org.id).catch(() => {});
    setOrgs((p) => p.filter((o) => o.id !== org.id));
  }

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 text-indigo-500 animate-spin" /></div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Suspended Accounts</h1>
        <p className="text-gray-400 text-sm mt-1">{orgs.length} suspended organizations</p>
      </div>
      <div className="bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden">
        {orgs.length === 0 ? (
          <div className="p-8 text-center text-gray-500 text-sm">No suspended accounts.</div>
        ) : (
          <div className="divide-y divide-gray-800">
            {orgs.map((o) => (
              <div key={o.id} className="flex items-center gap-4 px-5 py-4">
                <Ban className="w-4 h-4 text-red-400 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{o.name}</p>
                  <p className="text-xs text-gray-500 truncate">{o.contactEmail}</p>
                </div>
                <span className="text-xs font-semibold text-red-400">SUSPENDED</span>
                <button onClick={() => activate(o)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 text-xs font-semibold transition-colors">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Reinstate
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
