import type { Metadata } from 'next';
import Link from 'next/link';
import { ShieldCheck, BarChart3, Users, Trophy, Ticket, Hash, Scale, ExternalLink } from 'lucide-react';
import { publicApi, type TransparencyStats } from '@/lib/public-api';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Financial Transparency — BYS Raffles',
  description: 'How BYS handles money, fees, and draw integrity.',
};

function formatPHP(cents: number) {
  return `₱${(cents / 100).toLocaleString('en-PH', { minimumFractionDigits: 0 })}`;
}

export default async function TransparencyPage() {
  let stats: TransparencyStats | null = null;
  try { stats = await publicApi.getTransparencyStats(); } catch { /* show static content */ }

  return (
    <div className="pt-[var(--nav-height)] min-h-screen bg-dark-900">
      {/* Hero */}
      <div className="bg-gradient-to-b from-dark-800 to-dark-900 border-b border-dark-600">
        <div className="container-bys py-16 text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-brand-500/10 border border-brand-500/20 flex items-center justify-center mx-auto">
            <ShieldCheck className="w-8 h-8 text-brand-500" />
          </div>
          <h1 className="text-4xl font-black text-white">Financial Transparency</h1>
          <p className="text-dark-100 text-lg max-w-2xl mx-auto leading-relaxed">
            BYS is committed to full transparency in how we operate, collect fees, and conduct draws. Here is everything you need to know.
          </p>
        </div>
      </div>

      <div className="container-bys py-12 space-y-12 max-w-4xl mx-auto">

        {/* Live stats */}
        {stats && (
          <section>
            <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-brand-500" /> Platform Statistics
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {[
                { icon: Trophy,  label: 'Raffles Completed',    value: stats.totalRafflesCompleted.toLocaleString() },
                { icon: Ticket,  label: 'Tickets Sold',         value: stats.totalTicketsSold.toLocaleString() },
                { icon: Trophy,  label: 'Prizes Awarded',       value: stats.totalPrizesAwarded.toLocaleString() },
                { icon: Users,   label: 'Active Organizers',    value: stats.activeOrganizers.toLocaleString() },
                { icon: ShieldCheck, label: 'Verified Organizers', value: stats.verifiedOrganizers.toLocaleString() },
                { icon: Hash,    label: 'Draws Verified',       value: stats.drawsVerified.toLocaleString() },
                { icon: BarChart3, label: 'Total Prize Value',  value: formatPHP(stats.totalPrizeValueCents) },
                { icon: Scale,   label: 'Platform Fee Rate',    value: `${(stats.platformFeeRateBps / 100).toFixed(2)}%` },
              ].map(({ icon: Icon, label, value }) => (
                <div key={label} className="card p-4 text-center">
                  <Icon className="w-4 h-4 text-brand-500 mx-auto mb-2" />
                  <p className="text-white font-bold text-lg">{value}</p>
                  <p className="text-dark-300 text-xs">{label}</p>
                </div>
              ))}
            </div>
            <p className="text-dark-400 text-xs text-right mt-2">
              Last updated: {new Date(stats.lastUpdated).toLocaleString('en-PH')}
            </p>
          </section>
        )}

        {/* Fee structure */}
        <section className="card p-8 space-y-6">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Scale className="w-5 h-5 text-brand-500" /> Fee Structure
          </h2>
          <p className="text-dark-100 text-sm leading-relaxed">
            BYS charges a transparent platform fee on each ticket sold. This fee is deducted from the organizer's proceeds — ticket buyers pay only the listed ticket price.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-dark-500 text-dark-300 text-xs uppercase tracking-wider">
                  <th className="text-left py-3 pr-4">Fee Type</th>
                  <th className="text-left py-3 pr-4">Who Pays</th>
                  <th className="text-left py-3 pr-4">Rate</th>
                  <th className="text-left py-3">Notes</th>
                </tr>
              </thead>
              <tbody className="text-dark-100">
                {[
                  ['Platform Fee',    'Organizer',  stats ? `${(stats.platformFeeRateBps / 100).toFixed(2)}%` : '~1%',  'Deducted from organizer proceeds'],
                  ['Gateway Fee',     'Organizer',  'Varies',  'Charged by payment processor (not BYS)'],
                  ['Ticket Price',    'Buyer',      'Listed',  'Exactly what is shown — no hidden charges'],
                  ['Withdrawal Fee',  'Organizer',  '₱0',      'No fee to request a settlement payout'],
                ].map(([type, who, rate, note]) => (
                  <tr key={type} className="border-b border-dark-600 last:border-0">
                    <td className="py-3 pr-4 text-white font-medium">{type}</td>
                    <td className="py-3 pr-4">{who}</td>
                    <td className="py-3 pr-4 font-mono text-brand-300">{rate}</td>
                    <td className="py-3 text-dark-300 text-xs">{note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="bg-dark-700 rounded-xl p-4 text-sm text-dark-200 space-y-1">
            <p className="text-white font-semibold text-xs uppercase tracking-wider mb-2">Fee Immutability Policy</p>
            <p>Fee configurations are immutable once applied. Historical transactions always retain the fee rate that was active at the time of purchase. New fee rates only apply to future transactions.</p>
          </div>
        </section>

        {/* Draw integrity */}
        <section className="card p-8 space-y-6">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Hash className="w-5 h-5 text-brand-500" /> Draw Integrity
          </h2>
          <div className="space-y-4 text-sm text-dark-100 leading-relaxed">
            <p>Every draw on BYS follows a strict three-gate process before any winner can be selected:</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                { step: '1', title: 'Snapshot', desc: 'A SHA-256 hash of all paid ticket IDs is recorded and published before the draw begins.' },
                { step: '2', title: 'Witness',  desc: 'At least one independent witness must approve the draw before it can go live.' },
                { step: '3', title: 'Legal Auth', desc: 'A legal authorization reference is recorded for compliance and regulatory purposes.' },
              ].map(({ step, title, desc }) => (
                <div key={step} className="bg-dark-700 rounded-xl p-4 space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-brand-600 text-white text-xs font-black flex items-center justify-center">{step}</span>
                    <p className="text-white font-semibold">{title}</p>
                  </div>
                  <p className="text-dark-300 text-xs">{desc}</p>
                </div>
              ))}
            </div>
            <p>
              After the draw, the snapshot hash and ticket list are published publicly. Anyone can independently verify the result using any SHA-256 hashing tool.
            </p>
          </div>
          <Link href="/arena/verify" className="inline-flex items-center gap-2 text-sm text-brand-400 hover:text-brand-300 font-semibold transition-colors">
            <Hash className="w-4 h-4" /> Try the verification tool
          </Link>
        </section>

        {/* Organizer accountability */}
        <section className="card p-8 space-y-4">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-brand-500" /> Organizer Accountability
          </h2>
          <div className="space-y-3 text-sm text-dark-100">
            <p>All organizers on BYS must complete a verification process before running live raffles:</p>
            <ul className="space-y-2">
              {[
                'Business registration document verification',
                'Government-issued ID verification',
                'Proof of address',
                'Merchant / bank account verification',
                'Compliance review by BYS admin team',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-500/60 flex-shrink-0 mt-0.5" />
                  {item}
                </li>
              ))}
            </ul>
            <p className="text-dark-300 text-xs pt-2">
              Verified organizers display a <span className="text-emerald-400 font-semibold">✓ Verified</span> badge on their public profile.
            </p>
          </div>
        </section>

        {/* Settlement & payouts */}
        <section className="card p-8 space-y-4">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-brand-500" /> Organizer Settlements
          </h2>
          <div className="space-y-3 text-sm text-dark-100 leading-relaxed">
            <p>Organizer proceeds are held in a platform wallet and released via a settlement process:</p>
            <ol className="space-y-2">
              {[
                'Organizer requests a settlement payout from their dashboard.',
                'BYS finance team reviews and approves the request.',
                'Funds are transferred to the organizer\'s verified bank account.',
                'All settlement transactions are recorded in the double-entry ledger.',
              ].map((step, i) => (
                <li key={i} className="flex gap-3">
                  <span className="text-brand-500 font-black w-4 flex-shrink-0">{i + 1}.</span>
                  {step}
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Links */}
        <div className="flex flex-wrap gap-4 justify-center text-sm">
          {[
            { label: 'Browse Organizers', href: '/organizers' },
            { label: 'Draw Arena',        href: '/arena' },
            { label: 'Verify a Draw',     href: '/arena/verify' },
            { label: 'Trust & Safety',    href: '/trust' },
            { label: 'FAQ',               href: '/faq' },
          ].map(({ label, href }) => (
            <Link key={label} href={href} className="flex items-center gap-1 text-brand-400 hover:text-brand-300 transition-colors">
              {label} <ExternalLink className="w-3 h-3" />
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
