'use client';
import { useEffect, useState } from 'react';
import { orgApi, type OrgTicket } from '@/lib/organizer-api';
import { Loader2 } from 'lucide-react';

const STATUS_COLOR: Record<string, string> = {
  RESERVED: 'bg-amber-500/20 text-amber-400',
  PAID:     'bg-emerald-500/20 text-emerald-400',
  CANCELLED:'bg-red-500/20 text-red-400',
};

export default function TicketsPage() {
  const [tickets, setTickets] = useState<OrgTicket[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    orgApi.getMyTickets().then(setTickets).catch(() => {}).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 text-violet-500 animate-spin" /></div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">My Tickets</h1>
        <p className="text-gray-400 text-sm mt-1">{tickets.length} tickets across all raffles.</p>
      </div>

      <div className="bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden">
        {tickets.length === 0 ? (
          <div className="p-8 text-center text-gray-500 text-sm">No tickets sold yet.</div>
        ) : (
          <div className="divide-y divide-gray-800">
            {tickets.map((t) => (
              <div key={t.id} className="flex items-center gap-4 px-5 py-3">
                <div className="w-12 h-12 rounded-xl bg-gray-800 flex items-center justify-center flex-shrink-0">
                  <span className="text-sm font-bold text-white">#{t.ticketNumber}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-white truncate">{t.raffle.title}</p>
                  <p className="text-xs text-gray-500 truncate">{t.user.name} · {t.user.email}</p>
                </div>
                <span className={`text-xs font-semibold px-2.5 py-1 rounded-full flex-shrink-0 ${STATUS_COLOR[t.status] ?? 'bg-gray-700 text-gray-300'}`}>
                  {t.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
