'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { orgApi, type OrgRaffle } from '@/lib/organizer-api';
import { Loader2, PlusCircle, Tag, ArrowRight } from 'lucide-react';

const STATUS_COLOR: Record<string, string> = {
  DRAFT:     'bg-gray-700 text-gray-300',
  ACTIVE:    'bg-emerald-500/20 text-emerald-400',
  DRAWING:   'bg-blue-500/20 text-blue-400',
  COMPLETED: 'bg-violet-500/20 text-violet-400',
  CANCELLED: 'bg-red-500/20 text-red-400',
};

const APPROVAL_COLOR: Record<string, string> = {
  NOT_REQUIRED: 'text-gray-500',
  PENDING:      'text-amber-400',
  APPROVED:     'text-emerald-400',
  REJECTED:     'text-red-400',
};

export default function MyRafflesPage() {
  const [raffles, setRaffles] = useState<OrgRaffle[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    orgApi.getMyRaffles().then(setRaffles).catch(() => {}).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 text-violet-500 animate-spin" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white">My Raffles</h1>
          <p className="text-gray-400 text-sm mt-1">{raffles.length} raffle{raffles.length !== 1 ? 's' : ''}</p>
        </div>
        <Link href="/organizer/raffles/create" className="flex items-center gap-2 bg-violet-600 hover:bg-violet-500 text-white font-semibold px-4 py-2.5 rounded-xl transition-colors text-sm">
          <PlusCircle className="w-4 h-4" /> Create Raffle
        </Link>
      </div>

      {raffles.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 bg-gray-900 rounded-2xl border border-gray-800">
          <Tag className="w-10 h-10 text-gray-700 mb-4" />
          <p className="text-gray-400 font-medium mb-2">No raffles yet</p>
          <p className="text-gray-600 text-sm mb-6">Create your first raffle campaign to get started.</p>
          <Link href="/organizer/raffles/create" className="flex items-center gap-2 bg-violet-600 hover:bg-violet-500 text-white font-semibold px-5 py-2.5 rounded-xl transition-colors text-sm">
            <PlusCircle className="w-4 h-4" /> Create Raffle
          </Link>
        </div>
      ) : (
        <div className="bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden">
          <div className="divide-y divide-gray-800">
            {raffles.map((r) => (
              <div key={r.id} className="flex items-center gap-4 px-5 py-4 hover:bg-gray-800/50 transition-colors">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{r.title}</p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    ₱{Number(r.ticketPrice).toLocaleString()} · {r.soldTickets}/{r.maxTickets} tickets · Draw {new Date(r.drawDate).toLocaleDateString()}
                  </p>
                </div>
                <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${STATUS_COLOR[r.status] ?? 'bg-gray-700 text-gray-300'}`}>
                  {r.status}
                </span>
                <span className={`text-xs font-medium hidden sm:block ${APPROVAL_COLOR[r.approvalStatus] ?? 'text-gray-500'}`}>
                  {r.approvalStatus.replace('_', ' ')}
                </span>
                <ArrowRight className="w-4 h-4 text-gray-600 flex-shrink-0" />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
