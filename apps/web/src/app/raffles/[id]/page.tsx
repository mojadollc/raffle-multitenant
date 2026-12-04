import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, Shield, Trophy, Users, Medal, Hash, ShieldCheck, FileText, Building2 } from 'lucide-react';
import { api } from '@/lib/api';
import type { Raffle } from '@bys/types';

type RaffleWithOrg = Raffle & {
  organization?: { id: string; name: string; slug: string; logoUrl: string | null; verificationStatus: string } | null;
};
import type { ApiVehicle } from '@/lib/types/api';
import { Badge } from '@/components/ui/Badge';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Countdown } from '@/components/ui/Countdown';
import { Section } from '@/components/ui/Section';
import { SlotGridSection } from '@/components/sections/SlotGridSection';
import { formatDate } from '@/lib/utils';

function formatPrice(amount: number | string) {
  return `₱${Number(amount).toLocaleString('en-PH')}`;
}

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Raffle Details' };

async function getRaffle(id: string): Promise<RaffleWithOrg | null> {
  try { return await api.get<RaffleWithOrg>(`/raffles/${id}`); }
  catch { return null; }
}

async function getVehicleForRaffle(raffleId: string): Promise<ApiVehicle | null> {
  try {
    const vehicles = await api.get<ApiVehicle[]>('/vehicles');
    return vehicles.find((v) => v.raffleId === raffleId) ?? null;
  } catch { return null; }
}

export default async function RaffleDetailPage({ params }: { params: { id: string } }) {
  const [raffle, vehicle] = await Promise.all([
    getRaffle(params.id),
    getVehicleForRaffle(params.id),
  ]);

  if (!raffle) {
    return (
      <div className="pt-[var(--nav-height)] min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-dark-200 text-lg mb-4">Raffle not found or API unavailable.</p>
          <Link href="/raffles" className="btn-primary">Browse Raffles</Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="pt-[var(--nav-height)] bg-dark-900">
        <div className="container-bys py-6">
          <Link href="/raffles" className="inline-flex items-center gap-2 text-dark-100 hover:text-white text-sm transition-colors mb-6">
            <ArrowLeft className="w-4 h-4" /> Back to Raffles
          </Link>

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-10">
            {/* Left — image + details */}
            <div className="lg:col-span-3 space-y-6">
              <div className="relative aspect-[16/9] rounded-2xl overflow-hidden bg-dark-700">
                <Image src={raffle.imageUrl || vehicle?.imageUrls?.[0] || 'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=1200&q=80'} alt={raffle.title} fill className="object-cover" priority unoptimized />
                <div className="absolute inset-0 bg-card-gradient" />
                <div className="absolute top-4 left-4">
                  <Badge label={raffle.status} variant={raffle.status === 'ACTIVE' ? 'green' : 'gray'} />
                </div>
              </div>

              <div>
                <h1 className="text-3xl font-black text-white mb-2">{raffle.title}</h1>
                <p className="text-dark-100 leading-relaxed">{raffle.description}</p>
              </div>

              {/* Prizes section */}
              {raffle.prizes?.length > 0 && (
                <div className="bg-dark-800 border border-dark-500 rounded-2xl p-5">
                  <h3 className="text-white font-bold mb-4 flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-yellow-400" /> Prizes
                  </h3>
                  <div className="space-y-3">
                    {raffle.prizes.map((prize, i) => {
                      const tierStyle: Record<string, string> = {
                        grand: 'border-yellow-500/40 bg-yellow-500/5',
                        '1st': 'border-slate-400/30 bg-slate-400/5',
                        '2nd': 'border-amber-600/30 bg-amber-600/5',
                        '3rd': 'border-slate-500/20 bg-slate-500/5',
                        consolation: 'border-dark-500 bg-dark-700',
                      };
                      const tierLabel: Record<string, string> = {
                        grand: 'Grand Prize', '1st': '1st Prize', '2nd': '2nd Prize',
                        '3rd': '3rd Prize', consolation: 'Consolation',
                      };
                      const tierColor: Record<string, string> = {
                        grand: 'text-yellow-400', '1st': 'text-slate-300',
                        '2nd': 'text-amber-500', '3rd': 'text-slate-400', consolation: 'text-dark-200',
                      };
                      return (
                        <div key={i} className={`flex items-center gap-4 rounded-xl border p-3 ${tierStyle[prize.tier] ?? 'border-dark-500 bg-dark-700'}`}>
                          {prize.imageUrl ? (
                            <div className="relative w-14 h-10 rounded-lg overflow-hidden bg-dark-700 flex-shrink-0">
                              <Image src={prize.imageUrl} alt={prize.label} fill className="object-cover" unoptimized />
                            </div>
                          ) : (
                            <div className="w-10 h-10 rounded-lg bg-dark-700 flex items-center justify-center flex-shrink-0">
                              <Medal className={`w-5 h-5 ${tierColor[prize.tier] ?? 'text-dark-200'}`} />
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <p className={`text-xs font-bold uppercase tracking-wider ${tierColor[prize.tier] ?? 'text-dark-200'}`}>
                              {tierLabel[prize.tier] ?? prize.tier}
                            </p>
                            <p className="text-white font-semibold text-sm truncate">{prize.label}</p>
                            {prize.description && <p className="text-dark-200 text-xs truncate">{prize.description}</p>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {vehicle && (
                <div className="bg-dark-800 border border-dark-500 rounded-2xl p-5">
                  <h3 className="text-white font-bold mb-3">Prize Vehicle</h3>
                  <div className="flex items-center gap-4">
                    {vehicle.imageUrls?.[0] && (
                      <div className="relative w-20 h-14 rounded-xl overflow-hidden bg-dark-700 flex-shrink-0">
                        <Image src={vehicle.imageUrls[0]} alt={vehicle.model} fill className="object-cover" unoptimized />
                      </div>
                    )}
                    <div>
                      <p className="text-white font-semibold">{vehicle.year} {vehicle.make} {vehicle.model}</p>
                      <p className="text-dark-100 text-sm">{vehicle.trim}</p>
                    </div>
                    <Link href={`/vehicles/${vehicle.id}`} className="ml-auto btn-ghost text-xs">View →</Link>
                  </div>
                </div>
              )}

              {/* Snapshot badge — shown once draw is completed */}
              {raffle.status === 'COMPLETED' && (
                <div className="bg-dark-800 border border-brand-500/20 rounded-2xl p-4 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-brand-500/10 flex items-center justify-center flex-shrink-0">
                    <ShieldCheck className="w-5 h-5 text-brand-500" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-white text-sm font-bold mb-0.5">Draw Snapshot Published</p>
                    <p className="text-dark-200 text-xs leading-relaxed">
                      A SHA-256 hash of the ticket pool was recorded before this draw. You can independently verify the result.
                    </p>
                    <a
                      href={`/arena/verify?raffleId=${raffle.id}`}
                      className="inline-flex items-center gap-1.5 mt-2 text-xs text-brand-400 hover:text-brand-300 font-semibold transition-colors"
                    >
                      <Hash className="w-3.5 h-3.5" /> Verify this draw
                    </a>
                  </div>
                </div>
              )}

              {/* Trust row */}
              <div className="grid grid-cols-3 gap-4">
                {[
                  { icon: Shield,    label: 'Licensed Draw',    href: `/raffles/${raffle.id}/rules` },
                  { icon: Trophy,    label: 'Certified Fair',   href: `/raffles/${raffle.id}/draw` },
                  { icon: Users,     label: 'Live Streamed',    href: `/raffles/${raffle.id}/winners` },
                ].map(({ icon: Icon, label, href }) => (
                  <Link key={label} href={href} className="bg-dark-800 border border-dark-500 hover:border-brand-500/30 rounded-xl p-4 text-center transition-colors">
                    <Icon className="w-5 h-5 text-brand-500 mx-auto mb-2" />
                    <p className="text-dark-100 text-xs">{label}</p>
                  </Link>
                ))}
              </div>

              {/* Quick links */}
              <div className="flex flex-wrap gap-3 text-xs">
                <Link href={`/raffles/${raffle.id}/rules`} className="inline-flex items-center gap-1.5 text-dark-300 hover:text-white transition-colors">
                  <FileText className="w-3.5 h-3.5" /> Rules & Eligibility
                </Link>
                <Link href={`/raffles/${raffle.id}/draw`} className="inline-flex items-center gap-1.5 text-dark-300 hover:text-white transition-colors">
                  <Hash className="w-3.5 h-3.5" /> Verify Draw
                </Link>
                <Link href={`/raffles/${raffle.id}/winners`} className="inline-flex items-center gap-1.5 text-dark-300 hover:text-white transition-colors">
                  <Trophy className="w-3.5 h-3.5" /> Winners
                </Link>
                {raffle.organization && (
                  <Link href={`/organizers/${raffle.organization.slug}`} className="inline-flex items-center gap-1.5 text-dark-300 hover:text-white transition-colors">
                    <Building2 className="w-3.5 h-3.5" /> {raffle.organization.name}
                  </Link>
                )}
              </div>
            </div>

            {/* Right — raffle info panel */}
            <div className="lg:col-span-2">
              <div className="sticky top-[calc(var(--nav-height)+1rem)] card p-6 space-y-5">
                <div>
                  <p className="text-dark-200 text-sm mb-1">Ticket Price</p>
                  <p className="text-4xl font-black text-white">{formatPrice(raffle.ticketPrice)}</p>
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

                <Link href="/faq" className="btn-ghost w-full text-sm text-center">
                  How does it work?
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Slot grid — full width below the fold */}
      {raffle.status === 'ACTIVE' && (
        <Section dark>
          <SlotGridSection
            raffleId={raffle.id}
            ticketPrice={Number(raffle.ticketPrice)}
            mechanics={raffle.mechanics}
          />
        </Section>
      )}
    </>
  );
}
