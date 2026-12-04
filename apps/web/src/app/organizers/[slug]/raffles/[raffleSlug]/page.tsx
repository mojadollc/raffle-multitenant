import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Building2, ShieldCheck, Trophy, Medal, Hash, FileText, Users } from 'lucide-react';
import { publicApi, type PublicRaffle, type PublicOrg } from '@/lib/public-api';
import { Badge } from '@/components/ui/Badge';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Countdown } from '@/components/ui/Countdown';
import { Section } from '@/components/ui/Section';
import { SlotGridSection } from '@/components/sections/SlotGridSection';
import { formatDate } from '@/lib/utils';

export const dynamic = 'force-dynamic';

// raffleSlug can be either a slug string or a UUID — API resolves both
async function resolveRaffle(orgSlug: string, raffleSlug: string): Promise<PublicRaffle> {
  const raffles = await publicApi.getOrgRaffles(orgSlug);
  const found = raffles.find((r) => r.slug === raffleSlug || r.id === raffleSlug);
  if (!found) throw new Error('not found');
  return found;
}

export async function generateMetadata({ params }: { params: { slug: string; raffleSlug: string } }): Promise<Metadata> {
  try {
    const raffle = await resolveRaffle(params.slug, params.raffleSlug);
    return { title: `${raffle.title} — BYS Raffles`, description: raffle.description };
  } catch {
    return { title: 'Raffle — BYS' };
  }
}

export default async function OrgRaffleDetailPage({ params }: { params: { slug: string; raffleSlug: string } }) {
  let raffle: PublicRaffle;
  let org: PublicOrg;

  try {
    [raffle, org] = await Promise.all([
      resolveRaffle(params.slug, params.raffleSlug),
      publicApi.getOrg(params.slug),
    ]);
  } catch {
    notFound();
  }

  const tierStyle: Record<string, string> = {
    grand: 'border-yellow-500/40 bg-yellow-500/5',
    '1st': 'border-slate-400/30 bg-slate-400/5',
    '2nd': 'border-amber-600/30 bg-amber-600/5',
    '3rd': 'border-slate-500/20 bg-slate-500/5',
    consolation: 'border-dark-500 bg-dark-700',
  };
  const tierColor: Record<string, string> = {
    grand: 'text-yellow-400', '1st': 'text-slate-300',
    '2nd': 'text-amber-500', '3rd': 'text-slate-400', consolation: 'text-dark-200',
  };
  const tierLabel: Record<string, string> = {
    grand: 'Grand Prize', '1st': '1st Prize', '2nd': '2nd Prize',
    '3rd': '3rd Prize', consolation: 'Consolation',
  };

  return (
    <>
      <div className="pt-[var(--nav-height)] bg-dark-900">
        <div className="container-bys py-6">
          {/* Breadcrumb */}
          <nav className="flex items-center gap-2 text-xs text-dark-400 mb-6">
            <Link href={`/organizers/${params.slug}`} className="hover:text-white transition-colors">{org.name}</Link>
            <span>/</span>
            <Link href={`/organizers/${params.slug}/raffles`} className="hover:text-white transition-colors">Raffles</Link>
            <span>/</span>
            <span className="text-dark-200">{raffle.title}</span>
          </nav>

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-10">
            {/* Left */}
            <div className="lg:col-span-3 space-y-6">
              <div className="relative aspect-[16/9] rounded-2xl overflow-hidden bg-dark-700">
                <Image
                  src={raffle.imageUrl ?? 'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=1200&q=80'}
                  alt={raffle.title} fill className="object-cover" priority unoptimized
                />
                <div className="absolute inset-0 bg-card-gradient" />
                <div className="absolute top-4 left-4">
                  <Badge label={raffle.status} variant={raffle.status === 'ACTIVE' ? 'green' : 'gray'} />
                </div>
              </div>

              <div>
                <h1 className="text-3xl font-black text-white mb-2">{raffle.title}</h1>
                <p className="text-dark-100 leading-relaxed">{raffle.description}</p>
              </div>

              {/* Organizer badge */}
              <Link href={`/organizers/${params.slug}`} className="flex items-center gap-3 bg-dark-800 border border-dark-500 rounded-xl p-4 hover:border-brand-500/30 transition-colors">
                <div className="w-10 h-10 rounded-xl bg-dark-700 flex items-center justify-center flex-shrink-0 overflow-hidden">
                  {org.logoUrl
                    ? <Image src={org.logoUrl} alt={org.name} width={40} height={40} className="object-cover" unoptimized />
                    : <Building2 className="w-5 h-5 text-dark-400" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-white text-sm font-semibold">{org.name}</p>
                    {org.verificationStatus === 'APPROVED' && (
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                    )}
                  </div>
                  <p className="text-dark-300 text-xs">Raffle Organizer</p>
                </div>
                <ArrowLeft className="w-4 h-4 text-dark-400 rotate-180" />
              </Link>

              {/* Prizes */}
              {raffle.prizes && raffle.prizes.length > 0 && (
                <div className="bg-dark-800 border border-dark-500 rounded-2xl p-5">
                  <h3 className="text-white font-bold mb-4 flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-yellow-400" /> Prizes
                  </h3>
                  <div className="space-y-3">
                    {raffle.prizes.map((prize, i) => (
                      <div key={i} className={`flex items-center gap-4 rounded-xl border p-3 ${tierStyle[prize.tier] ?? 'border-dark-500 bg-dark-700'}`}>
                        {prize.imageUrl
                          ? <div className="relative w-14 h-10 rounded-lg overflow-hidden bg-dark-700 flex-shrink-0">
                              <Image src={prize.imageUrl} alt={prize.label} fill className="object-cover" unoptimized />
                            </div>
                          : <div className="w-10 h-10 rounded-lg bg-dark-700 flex items-center justify-center flex-shrink-0">
                              <Medal className={`w-5 h-5 ${tierColor[prize.tier] ?? 'text-dark-200'}`} />
                            </div>}
                        <div className="flex-1 min-w-0">
                          <p className={`text-xs font-bold uppercase tracking-wider ${tierColor[prize.tier] ?? 'text-dark-200'}`}>
                            {tierLabel[prize.tier] ?? prize.tier}
                          </p>
                          <p className="text-white font-semibold text-sm truncate">{prize.label}</p>
                          {prize.description && <p className="text-dark-200 text-xs truncate">{prize.description}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Quick links */}
              <div className="grid grid-cols-3 gap-3">
                {[
                  { icon: FileText, label: 'Rules & Eligibility', href: `/raffles/${raffle.id}/rules` },
                  { icon: Hash,     label: 'Verify Draw',         href: `/raffles/${raffle.id}/draw` },
                  { icon: Users,    label: 'Winners',             href: `/raffles/${raffle.id}/winners` },
                ].map(({ icon: Icon, label, href }) => (
                  <Link key={label} href={href} className="bg-dark-800 border border-dark-500 hover:border-brand-500/30 rounded-xl p-4 text-center transition-colors group">
                    <Icon className="w-5 h-5 text-brand-500 mx-auto mb-2" />
                    <p className="text-dark-100 text-xs group-hover:text-white transition-colors">{label}</p>
                  </Link>
                ))}
              </div>
            </div>

            {/* Right — purchase panel */}
            <div className="lg:col-span-2">
              <div className="sticky top-[calc(var(--nav-height)+1rem)] card p-6 space-y-5">
                <div>
                  <p className="text-dark-200 text-sm mb-1">Ticket Price</p>
                  <p className="text-4xl font-black text-white">₱{Number(raffle.ticketPrice).toLocaleString('en-PH')}</p>
                </div>

                <ProgressBar sold={raffle.soldTickets} max={raffle.maxTickets} />

                {raffle.status === 'ACTIVE' && (
                  <div>
                    <p className="text-dark-200 text-xs mb-2">Draw closes</p>
                    <Countdown target={raffle.drawDate} />
                  </div>
                )}

                <div className="divider" />

                <div className="space-y-2 text-sm text-dark-100">
                  <div className="flex justify-between">
                    <span>Draw Date</span>
                    <span className="text-white">{formatDate(raffle.drawDate)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Max Tickets</span>
                    <span className="text-white">{raffle.maxTickets.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Status</span>
                    <Badge label={raffle.status} variant={raffle.status === 'ACTIVE' ? 'green' : 'gray'} />
                  </div>
                </div>

                <Link href={`/raffles/${raffle.id}/rules`} className="btn-ghost w-full text-sm text-center">
                  View Rules & Eligibility
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      {raffle.status === 'ACTIVE' && (
        <Section dark>
          <SlotGridSection
            raffleId={raffle.id}
            ticketPrice={Number(raffle.ticketPrice)}
            mechanics={undefined}
          />
        </Section>
      )}
    </>
  );
}
