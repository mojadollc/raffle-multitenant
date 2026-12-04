import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, FileText, CheckCircle2, Scale, Clock, Building2, ShieldCheck, Hash } from 'lucide-react';
import { publicApi, type RaffleRules } from '@/lib/public-api';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  try {
    const rules = await publicApi.getRaffleRules(params.id);
    return { title: `Rules — ${rules.raffleTitle} — BYS` };
  } catch {
    return { title: 'Raffle Rules — BYS' };
  }
}

export default async function RaffleRulesPage({ params }: { params: { id: string } }) {
  let rules: RaffleRules;
  try {
    rules = await publicApi.getRaffleRules(params.id);
  } catch {
    notFound();
  }

  return (
    <div className="pt-[var(--nav-height)] min-h-screen bg-dark-900">
      <div className="max-w-2xl mx-auto px-4 py-12 space-y-8">

        {/* Back */}
        <Link href={`/raffles/${params.id}`} className="inline-flex items-center gap-2 text-dark-300 hover:text-white text-sm transition-colors">
          <ArrowLeft className="w-4 h-4" /> Back to Raffle
        </Link>

        {/* Header */}
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-brand-500/10 border border-brand-500/20 flex items-center justify-center flex-shrink-0">
            <FileText className="w-6 h-6 text-brand-500" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-white">Rules & Eligibility</h1>
            <p className="text-dark-200 text-sm mt-0.5">{rules.raffleTitle}</p>
          </div>
        </div>

        {/* Organizer */}
        <div className="card p-4 flex items-center gap-3">
          <Building2 className="w-5 h-5 text-dark-400 flex-shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-dark-300 text-xs">Organized by</p>
            <Link href={`/organizers/${rules.organizationSlug}`} className="text-white font-semibold text-sm hover:text-brand-300 transition-colors">
              {rules.organizationName}
            </Link>
          </div>
          {rules.legalAuthRef && (
            <div className="text-right">
              <p className="text-dark-300 text-xs">Legal Auth Ref</p>
              <p className="text-white text-xs font-mono">{rules.legalAuthRef}</p>
            </div>
          )}
        </div>

        {/* Eligibility */}
        <div className="card p-6 space-y-4">
          <h2 className="text-white font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Eligibility Requirements
          </h2>
          {rules.eligibility.length > 0 ? (
            <ul className="space-y-2">
              {rules.eligibility.map((item, i) => (
                <li key={i} className="flex items-start gap-3 text-sm text-dark-100">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500/60 flex-shrink-0 mt-0.5" />
                  {item}
                </li>
              ))}
            </ul>
          ) : (
            <ul className="space-y-2">
              {[
                'Must be a registered user on the BYS platform.',
                'Must be at least 18 years of age.',
                'Must be a resident of the Philippines.',
                'One account per person — duplicate accounts will be disqualified.',
                'Employees and immediate family members of the organizer are not eligible.',
              ].map((item, i) => (
                <li key={i} className="flex items-start gap-3 text-sm text-dark-100">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500/60 flex-shrink-0 mt-0.5" />
                  {item}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Draw mechanics */}
        <div className="card p-6 space-y-4">
          <h2 className="text-white font-bold flex items-center gap-2">
            <Scale className="w-4 h-4 text-brand-400" /> Draw Mechanics
          </h2>
          <p className="text-dark-100 text-sm leading-relaxed">
            {rules.mechanics || 'The draw is conducted electronically using a cryptographically secure random selection from the pool of all paid ticket holders. The ticket pool is hashed (SHA-256) before the draw begins and published for independent verification.'}
          </p>
          <div className="bg-dark-700 rounded-xl p-4 text-sm space-y-2">
            <p className="text-dark-200 text-xs font-semibold uppercase tracking-wider mb-2">Draw Method</p>
            <p className="text-white">{rules.drawMethod || 'Electronic random draw via BYS Draw Arena'}</p>
          </div>
        </div>

        {/* Prize claim */}
        <div className="card p-6 space-y-4">
          <h2 className="text-white font-bold flex items-center gap-2">
            <Clock className="w-4 h-4 text-yellow-400" /> Prize Claim
          </h2>
          <div className="space-y-3 text-sm text-dark-100">
            <p>Winners must submit a claim within <span className="text-white font-semibold">{rules.prizeClaimDeadlineDays || 30} days</span> of the draw date.</p>
            <p>Valid government-issued ID and proof of ticket ownership are required.</p>
            <p>Unclaimed prizes after the deadline will be forfeited and may be re-raffled at the organizer's discretion.</p>
          </div>
        </div>

        {/* Verification */}
        <div className="card p-6 space-y-4">
          <h2 className="text-white font-bold flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-brand-500" /> Draw Verification
          </h2>
          <p className="text-dark-100 text-sm leading-relaxed">
            Every draw on BYS is independently verifiable. A SHA-256 hash of the complete ticket pool is recorded before the draw begins. Anyone can download the ticket list and verify the hash independently.
          </p>
          <Link href={`/raffles/${params.id}/draw`} className="inline-flex items-center gap-2 text-sm text-brand-400 hover:text-brand-300 font-semibold transition-colors">
            <Hash className="w-4 h-4" /> Verify this draw
          </Link>
        </div>

        {/* Terms */}
        {rules.termsUrl && (
          <div className="text-center">
            <a href={rules.termsUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-brand-400 hover:text-brand-300 transition-colors">
              View full terms and conditions →
            </a>
          </div>
        )}

        <div className="text-center">
          <Link href={`/raffles/${params.id}`} className="text-sm text-dark-400 hover:text-white transition-colors">
            ← Back to raffle
          </Link>
        </div>
      </div>
    </div>
  );
}
