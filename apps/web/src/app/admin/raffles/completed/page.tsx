'use client';
import { useEffect, useState } from 'react';
import { adminApi, type AdminRaffle } from '@/lib/auth/admin-api';
import { Loader2 } from 'lucide-react';

export default function CompletedRafflesPage() {
  const [raffles, setRaffles] = useState<AdminRaffle[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminApi.listRaffles()
      .then((all) => setRaffles(all.filter((r) => r.status === 'COMPLETED')))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 text-indigo-500 animate-spin" /></div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Completed Raffles</h1>
        <p className="text-gray-400 text-sm mt-1">{raffles.length} completed raffles</p>
      </div>
      <div className="bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden">
        {raffles.length === 0 ? (
          <div className="p-8 text-center text-gray-500 text-sm">No completed raffles yet.</div>
        ) : (
          <div className="divide-y divide-gray-800">
            {raffles.map((r) => (
              <div key={r.id} className="flex items-center gap-4 px-5 py-4">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{r.title}</p>
                  <p className="text-xs text-gray-500">{r.soldTickets}/{r.maxTickets} tickets · Drawn {new Date(r.drawDate).toLocaleDateString()}</p>
                </div>
                <span className="text-xs font-semibold text-blue-400">COMPLETED</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
