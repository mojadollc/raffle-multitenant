'use client';
import { useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Ticket, ExternalLink, Loader2, CheckCircle2, X } from 'lucide-react';
import { authApi, type MyTicket } from '@/lib/auth/api';
import { Badge, badgeVariantForStatus } from '@/components/ui/Badge';
import { formatDate } from '@/lib/utils';

export default function MyTicketsPage() {
  const [tickets, setTickets]       = useState<MyTicket[]>([]);
  const [loading, setLoading]       = useState(true);
  const [showBanner, setShowBanner] = useState(false);
  const searchParams = useSearchParams();
  const router       = useRouter();

  useEffect(() => {
    if (searchParams.get('payment') === 'success') {
      setShowBanner(true);
      // Clean the query param from the URL without a page reload
      router.replace('/dashboard/tickets', { scroll: false });
    }
  }, [searchParams, router]);

  useEffect(() => {
    authApi.getMyTickets()
      .then(setTickets)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const active    = tickets.filter((t) => t.raffle.status === 'ACTIVE');
  const completed = tickets.filter((t) => t.raffle.status !== 'ACTIVE');

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-black text-white mb-1">My Tickets</h1>
        <p className="text-dark-100">All raffle tickets purchased on your account.</p>
      </div>

      {/* Payment success banner */}
      {showBanner && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-emerald-300 font-bold text-sm">Payment successful! 🎉</p>
            <p className="text-emerald-400/80 text-xs mt-0.5">
              Your tickets are confirmed below. A receipt has been sent to your email address.
            </p>
          </div>
          <button onClick={() => setShowBanner(false)} className="text-emerald-500/60 hover:text-emerald-400 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-brand-500 animate-spin" />
        </div>
      ) : tickets.length === 0 ? (
        <div className="card p-12 text-center">
          <Ticket className="w-12 h-12 text-dark-400 mx-auto mb-4" />
          <h3 className="text-white font-bold text-lg mb-2">No tickets yet</h3>
          <p className="text-dark-200 mb-6">Enter a raffle to see your tickets here.</p>
          <Link href="/raffles" className="btn-primary">Browse Raffles</Link>
        </div>
      ) : (
        <>
          {active.length > 0 && (
            <div>
              <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse-slow" /> Active Entries ({active.length})
              </h2>
              <TicketTable tickets={active} />
            </div>
          )}
          {completed.length > 0 && (
            <div>
              <h2 className="text-lg font-bold text-dark-200 mb-4">Past Entries ({completed.length})</h2>
              <TicketTable tickets={completed} />
            </div>
          )}
        </>
      )}
    </div>
  );
}

function TicketTable({ tickets }: { tickets: MyTicket[] }) {
  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-dark-500 text-dark-200 text-xs uppercase tracking-wider">
              <th className="text-left px-5 py-3">Raffle</th>
              <th className="text-left px-5 py-3">Ticket #</th>
              <th className="text-left px-5 py-3">Status</th>
              <th className="text-left px-5 py-3">Draw Date</th>
              <th className="text-left px-5 py-3">Purchased</th>
              <th className="px-5 py-3" />
            </tr>
          </thead>
          <tbody>
            {tickets.map((t) => (
              <tr key={t.id} className="border-b border-dark-600 last:border-0 hover:bg-dark-700/50 transition-colors">
                <td className="px-5 py-4">
                  <p className="text-white font-medium">{t.raffle.title}</p>
                  <p className="text-dark-300 text-xs">{t.raffle.prizeDescription}</p>
                </td>
                <td className="px-5 py-4 font-mono text-brand-400 font-bold">#{t.ticketNumber}</td>
                <td className="px-5 py-4">
                  <Badge label={t.status} variant={badgeVariantForStatus(t.status)} />
                </td>
                <td className="px-5 py-4 text-dark-100">{formatDate(t.raffle.drawDate)}</td>
                <td className="px-5 py-4 text-dark-100">{t.purchasedAt ? formatDate(t.purchasedAt) : '—'}</td>
                <td className="px-5 py-4">
                  <div className="flex items-center gap-3">
                    <Link href={`/dashboard/tickets/${t.id}`} className="text-brand-400 hover:text-brand-300 inline-flex items-center gap-1 text-xs">
                      Receipt <ExternalLink className="w-3 h-3" />
                    </Link>
                    <Link href={`/raffles/${t.raffle.id}`} className="text-dark-300 hover:text-white inline-flex items-center gap-1 text-xs">
                      Raffle
                    </Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
