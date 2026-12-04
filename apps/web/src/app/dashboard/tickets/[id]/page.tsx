'use client';
import { useEffect, useState } from 'react';
import type React from 'react';
import Link from 'next/link';
import { use } from 'react';
import { ArrowLeft, Ticket, CheckCircle2, Hash, Calendar, Building2, Download, Loader2, XCircle, ShieldCheck } from 'lucide-react';
import { authApi, type MyTicket } from '@/lib/auth/api';
import { Badge, badgeVariantForStatus } from '@/components/ui/Badge';
import { formatDate } from '@/lib/utils';

export default function TicketReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [ticket, setTicket] = useState<MyTicket | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');

  useEffect(() => {
    authApi.getMyTickets()
      .then((tickets) => {
        const found = tickets.find((t) => t.id === id) ?? null;
        if (!found) setError('Ticket not found on your account.');
        setTicket(found);
      })
      .catch(() => setError('Failed to load ticket.'))
      .finally(() => setLoading(false));
  }, [id]);

  function downloadReceipt() {
    if (!ticket) return;
    const lines = [
      'BYS RAFFLE — TICKET RECEIPT',
      '─'.repeat(40),
      `Ticket ID:     ${ticket.id}`,
      `Ticket #:      ${ticket.ticketNumber}`,
      `Status:        ${ticket.status}`,
      `Raffle:        ${ticket.raffle.title}`,
      `Prize:         ${ticket.raffle.prizeDescription}`,
      `Draw Date:     ${formatDate(ticket.raffle.drawDate)}`,
      `Purchased:     ${ticket.purchasedAt ? formatDate(ticket.purchasedAt) : '—'}`,
      '─'.repeat(40),
      'Keep this receipt as proof of purchase.',
      'Verify your draw at: bys.beegoo.app/arena/verify',
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bys-ticket-${ticket.ticketNumber}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 text-brand-500 animate-spin" />
      </div>
    );
  }

  if (error || !ticket) {
    return (
      <div className="space-y-6">
        <Link href="/dashboard/tickets" className="inline-flex items-center gap-2 text-dark-300 hover:text-white text-sm transition-colors">
          <ArrowLeft className="w-4 h-4" /> My Tickets
        </Link>
        <div className="card p-10 text-center space-y-3">
          <XCircle className="w-10 h-10 text-dark-400 mx-auto" />
          <p className="text-dark-200">{error || 'Ticket not found.'}</p>
        </div>
      </div>
    );
  }

  const isPaid = ticket.status === 'PAID';

  return (
    <div className="space-y-6 max-w-lg">
      <Link href="/dashboard/tickets" className="inline-flex items-center gap-2 text-dark-300 hover:text-white text-sm transition-colors">
        <ArrowLeft className="w-4 h-4" /> My Tickets
      </Link>

      <div>
        <h1 className="text-2xl font-black text-white mb-1">Ticket Receipt</h1>
        <p className="text-dark-200 text-sm">Proof of purchase for your raffle entry.</p>
      </div>

      {/* Status banner */}
      {isPaid && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
          <div>
            <p className="text-emerald-300 font-bold text-sm">Payment Confirmed</p>
            <p className="text-emerald-400/70 text-xs">Your entry is secured. Good luck!</p>
          </div>
        </div>
      )}

      {/* Ticket card */}
      <div className="card p-6 space-y-5">
        {/* Ticket number hero */}
        <div className="bg-dark-700 rounded-2xl p-6 text-center border border-dark-500">
          <Ticket className="w-8 h-8 text-brand-500 mx-auto mb-3" />
          <p className="text-dark-300 text-xs uppercase tracking-widest mb-1">Your Ticket Number</p>
          <p className="text-5xl font-black text-white font-mono">#{ticket.ticketNumber}</p>
          <div className="mt-3">
            <Badge label={ticket.status} variant={badgeVariantForStatus(ticket.status)} />
          </div>
        </div>

        {/* Details */}
        <div className="space-y-3 text-sm">
          {([
            [Building2, 'Raffle',      ticket.raffle.title],
            [Hash,      'Ticket ID',   ticket.id],
            [Calendar,  'Draw Date',   formatDate(ticket.raffle.drawDate)],
            [CheckCircle2, 'Purchased', ticket.purchasedAt ? formatDate(ticket.purchasedAt) : '—'],
          ] as [React.ElementType, string, string][]).map(([Icon, label, value]) => (
            <div key={label} className="flex items-start gap-3 py-2 border-b border-dark-600 last:border-0">
              <Icon className="w-4 h-4 text-dark-400 flex-shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-dark-300 text-xs">{label}</p>
                <p className="text-white font-medium break-all">{value}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Prize */}
        <div className="bg-dark-700 rounded-xl p-4">
          <p className="text-dark-300 text-xs mb-1">Prize</p>
          <p className="text-white font-semibold">{ticket.raffle.prizeDescription}</p>
        </div>
      </div>

      {/* Actions */}
      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={downloadReceipt}
          className="flex items-center justify-center gap-2 py-2.5 text-sm font-semibold bg-dark-700 hover:bg-dark-600 border border-dark-500 text-white rounded-xl transition-colors"
        >
          <Download className="w-4 h-4" /> Download Receipt
        </button>
        <Link
          href={`/raffles/${ticket.raffle.id}/draw`}
          className="flex items-center justify-center gap-2 py-2.5 text-sm font-semibold bg-dark-700 hover:bg-dark-600 border border-dark-500 text-white rounded-xl transition-colors"
        >
          <ShieldCheck className="w-4 h-4 text-brand-400" /> Verify Draw
        </Link>
      </div>

      <div className="text-center">
        <Link href={`/raffles/${ticket.raffle.id}`} className="text-sm text-brand-400 hover:text-brand-300 transition-colors">
          View raffle →
        </Link>
      </div>
    </div>
  );
}
