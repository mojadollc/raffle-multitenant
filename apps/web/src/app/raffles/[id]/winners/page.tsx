import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Trophy, Hash, ShieldCheck, Ticket, Calendar, ExternalLink } from 'lucide-react';
import { publicApi, type PublicDrawResult, type PublicRaffle } from '@/lib/public-api';
import { formatDate } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  try {
    const raffle = await publicApi.getRaffle(params.id);
    return { title: `Winners — ${raffle.title} — BYS` };
  } catch {
    return { title: 'Winners — BYS' };
  }
}

export default async function RaffleWinnersPage({ params }: { params: { id: string } }) {
  let raffle: PublicRaffle;
  let result: PublicDrawResult | null = null;

  try {
    raffle = await publicApi.getRaffle(params.id);
  } catch {
    notFound();
  }

  try {
    result = await publicApi.getDrawResult(params.id);
  } catch { /* not yet published */ }

  const isCompleted = raffle.status === 'COMPLETED';

  return (
    <div className="pt-[var(--nav-height)] min-h-screen bg-dark-900">
      <div className="max-w-2xl mx-auto px-4 py-12 space-y-8">

        <Link href={`/raffles/${params.id}`} className="inline-flex items-center gap-2 text-dark-300 hover:text-white text-sm transition-colors">
          <ArrowLeft className="w-4 h-4" /> Back to Raffle
        </Link>

        {/* Header */}
        <div className="text-center space-y-3">
          <div className="w-16 h-16 rounded-2xl bg-yellow-500/10 border border-yellow-500/20 flex items-center justify-center mx-auto">
            <Trophy className="w-8 h-8 text-yellow-400" />
          </div>
          <h1 className="text-3xl font-black text-white">Winners</h1>
          <p className="text-dark-200 text-sm">{raffle.title}</p>
        </div>

        {/* Raffle summary */}
        <div className="card p-5 grid grid-cols-2 sm:grid-cols-4 gap-4 text-center text-xs">
          {[
            { icon: Ticket,   label: 'Tickets Sold',  value: raffle.soldTickets.toLocaleString() },
            { icon: Ticket,   label: 'Max Tickets',   value: raffle.maxTickets.toLocaleString() },
            { icon: Calendar, label: 'Draw Date',     value: formatDate(raffle.drawDate) },
            { icon: Trophy,   label: 'Status',        value: raffle.status },
          ].map(({ icon: Icon, label, value }) => (
            <div key={label}>
              <Icon className="w-4 h-4 text-dark-400 mx-auto mb-1.5" />
              <p className="text-white font-bold">{value}</p>
              <p className="text-dark-400">{label}</p>
            </div>
          ))}
        </div>

        {/* Winner card */}
        {result ? (
          <div className="card p-6 space-y-5">
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-yellow-400" />
              <h2 className="text-white font-bold">Draw Result</h2>
              {result.verificationStatus === 'VERIFIED' && (
                <span className="ml-auto flex items-center gap-1 text-xs text-emerald-400 font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5" /> Verified
                </span>
              )}
            </div>

            {/* Grand prize winner highlight */}
            <div className="bg-gradient-to-br from-yellow-500/10 to-amber-500/5 border border-yellow-500/30 rounded-2xl p-6 text-center space-y-2">
              <p className="text-yellow-400 text-xs font-bold uppercase tracking-widest">Grand Prize Winner</p>
              <p className="text-white text-2xl font-black">{result.winnerName}</p>
              <p className="text-yellow-300/70 text-sm font-mono">Ticket #{result.winningTicketNumber}</p>
            </div>

            <div className="space-y-2 text-sm">
              {([
                ['Prize',          raffle.prizeDescription],
                ['Drawn At',       formatDate(result.drawnAt)],
                ['Result Published', formatDate(result.resultPublishedAt)],
                ['Auth Ref',       result.mechanicRef ?? '—'],
              ] as [string, string][]).map(([label, value]) => (
                <div key={label} className="flex justify-between py-2 border-b border-dark-600 last:border-0">
                  <span className="text-dark-300">{label}</span>
                  <span className="text-white font-medium">{value}</span>
                </div>
              ))}
            </div>

            <Link
              href={`/raffles/${params.id}/draw`}
              className="flex items-center justify-center gap-2 w-full py-2.5 text-sm font-semibold bg-dark-700 hover:bg-dark-600 border border-dark-500 text-white rounded-xl transition-colors"
            >
              <Hash className="w-4 h-4 text-brand-400" /> Verify this draw independently
            </Link>
          </div>
        ) : isCompleted ? (
          <div className="card p-10 text-center space-y-3">
            <Trophy className="w-10 h-10 text-dark-500 mx-auto" />
            <p className="text-white font-bold">Draw completed</p>
            <p className="text-dark-300 text-sm">The winner announcement is being prepared. Check back shortly.</p>
          </div>
        ) : (
          <div className="card p-10 text-center space-y-3">
            <Trophy className="w-10 h-10 text-dark-500 mx-auto" />
            <p className="text-white font-bold">Draw not yet held</p>
            <p className="text-dark-300 text-sm">
              The draw is scheduled for <span className="text-white">{formatDate(raffle.drawDate)}</span>.
              Winners will be published here after the draw.
            </p>
            <Link href={`/raffles/${params.id}`} className="btn-primary text-sm inline-block mt-2">
              Get your ticket
            </Link>
          </div>
        )}

        {/* Prizes list */}
        {raffle.prizes && raffle.prizes.length > 0 && (
          <div className="card p-6 space-y-4">
            <h2 className="text-white font-bold flex items-center gap-2">
              <Trophy className="w-4 h-4 text-yellow-400" /> All Prizes
            </h2>
            <div className="space-y-2">
              {raffle.prizes.map((prize, i) => (
                <div key={i} className="flex items-center justify-between py-2 border-b border-dark-600 last:border-0 text-sm">
                  <span className="text-dark-200 capitalize">{prize.tier} Prize</span>
                  <span className="text-white font-medium">{prize.label}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between text-sm">
          <Link href={`/raffles/${params.id}/rules`} className="text-dark-400 hover:text-white transition-colors">
            Rules & Eligibility
          </Link>
          <Link href="/arena/winners" className="text-brand-400 hover:text-brand-300 flex items-center gap-1 transition-colors">
            All winners <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
