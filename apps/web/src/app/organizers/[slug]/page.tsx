import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Building2, Globe, Mail, Phone, MapPin, ShieldCheck, Trophy, Ticket, Calendar, ArrowRight } from 'lucide-react';
import { publicApi, type PublicOrg, type PublicRaffle } from '@/lib/public-api';
import { Badge } from '@/components/ui/Badge';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { formatDate } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  try {
    const org = await publicApi.getOrg(params.slug);
    return { title: `${org.name} — BYS Raffles`, description: org.description ?? undefined };
  } catch {
    return { title: 'Organizer — BYS Raffles' };
  }
}

function formatPrice(v: number | string) {
  return `₱${Number(v).toLocaleString('en-PH')}`;
}

export default async function OrgPublicProfilePage({ params }: { params: { slug: string } }) {
  let org: PublicOrg;
  let raffles: PublicRaffle[] = [];

  try {
    [org, raffles] = await Promise.all([
      publicApi.getOrg(params.slug),
      publicApi.getOrgRaffles(params.slug),
    ]);
  } catch {
    notFound();
  }

  const active = raffles.filter((r) => r.status === 'ACTIVE');
  const past   = raffles.filter((r) => r.status !== 'ACTIVE');
  const isVerified = org.verificationStatus === 'APPROVED';

  return (
    <div className="pt-[var(--nav-height)] min-h-screen bg-dark-900">
      {/* Hero banner */}
      <div className="bg-gradient-to-b from-dark-800 to-dark-900 border-b border-dark-600">
        <div className="container-bys py-10">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
            <div className="w-20 h-20 rounded-2xl bg-dark-700 border border-dark-500 flex items-center justify-center flex-shrink-0 overflow-hidden">
              {org.logoUrl
                ? <Image src={org.logoUrl} alt={org.name} width={80} height={80} className="object-cover" unoptimized />
                : <Building2 className="w-9 h-9 text-dark-400" />}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <h1 className="text-3xl font-black text-white">{org.name}</h1>
                {isVerified && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-full px-2.5 py-0.5">
                    <ShieldCheck className="w-3 h-3" /> Verified
                  </span>
                )}
              </div>
              {org.description && <p className="text-dark-100 text-sm leading-relaxed max-w-2xl">{org.description}</p>}
              <div className="flex flex-wrap gap-4 mt-3 text-xs text-dark-300">
                {org.contactEmail && (
                  <a href={`mailto:${org.contactEmail}`} className="flex items-center gap-1.5 hover:text-white transition-colors">
                    <Mail className="w-3.5 h-3.5" /> {org.contactEmail}
                  </a>
                )}
                {org.contactPhone && (
                  <span className="flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5" /> {org.contactPhone}
                  </span>
                )}
                {org.websiteUrl && (
                  <a href={org.websiteUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 hover:text-white transition-colors">
                    <Globe className="w-3.5 h-3.5" /> Website
                  </a>
                )}
                {org.address && (
                  <span className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" /> {org.address}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Stats row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-8">
            {[
              { icon: Trophy,   label: 'Active Raffles',  value: org.activeRaffles },
              { icon: Ticket,   label: 'Total Raffles',   value: org.totalRaffles },
              { icon: Trophy,   label: 'Winners Drawn',   value: org.totalWinners },
              { icon: Calendar, label: 'Member Since',    value: new Date(org.memberSince).getFullYear() },
            ].map(({ icon: Icon, label, value }) => (
              <div key={label} className="bg-dark-800 border border-dark-600 rounded-xl p-4 text-center">
                <Icon className="w-4 h-4 text-brand-500 mx-auto mb-1.5" />
                <p className="text-white font-bold text-lg">{value}</p>
                <p className="text-dark-300 text-xs">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="container-bys py-10 space-y-10">
        {/* Active raffles */}
        {active.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse-slow" />
                Active Raffles ({active.length})
              </h2>
              <Link href={`/organizers/${params.slug}/raffles`} className="text-sm text-brand-400 hover:text-brand-300 flex items-center gap-1 transition-colors">
                View all <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {active.map((r) => <RaffleCard key={r.id} raffle={r} orgSlug={params.slug} />)}
            </div>
          </section>
        )}

        {/* Past raffles */}
        {past.length > 0 && (
          <section>
            <h2 className="text-lg font-bold text-dark-200 mb-5">Past Raffles ({past.length})</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {past.slice(0, 6).map((r) => <RaffleCard key={r.id} raffle={r} orgSlug={params.slug} />)}
            </div>
            {past.length > 6 && (
              <div className="text-center mt-6">
                <Link href={`/organizers/${params.slug}/raffles`} className="btn-ghost text-sm">
                  View all {past.length} raffles
                </Link>
              </div>
            )}
          </section>
        )}

        {raffles.length === 0 && (
          <div className="card p-12 text-center">
            <Ticket className="w-10 h-10 text-dark-400 mx-auto mb-3" />
            <p className="text-dark-200">No raffles published yet.</p>
          </div>
        )}

        {/* Contact card */}
        <section className="card p-6">
          <h2 className="text-white font-bold mb-4 flex items-center gap-2">
            <Mail className="w-4 h-4 text-brand-500" /> Contact {org.name}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            {org.contactEmail && (
              <div>
                <p className="text-dark-300 text-xs mb-1">Email</p>
                <a href={`mailto:${org.contactEmail}`} className="text-brand-400 hover:text-brand-300 transition-colors">{org.contactEmail}</a>
              </div>
            )}
            {org.contactPhone && (
              <div>
                <p className="text-dark-300 text-xs mb-1">Phone</p>
                <p className="text-white">{org.contactPhone}</p>
              </div>
            )}
            {org.websiteUrl && (
              <div>
                <p className="text-dark-300 text-xs mb-1">Website</p>
                <a href={org.websiteUrl} target="_blank" rel="noopener noreferrer" className="text-brand-400 hover:text-brand-300 transition-colors">{org.websiteUrl}</a>
              </div>
            )}
            {org.address && (
              <div>
                <p className="text-dark-300 text-xs mb-1">Address</p>
                <p className="text-white">{org.address}</p>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function RaffleCard({ raffle, orgSlug }: { raffle: PublicRaffle; orgSlug: string }) {
  const href = raffle.slug
    ? `/organizers/${orgSlug}/raffles/${raffle.slug}`
    : `/raffles/${raffle.id}`;

  return (
    <Link href={href} className="card overflow-hidden hover:border-brand-500/40 transition-colors group block">
      <div className="relative aspect-[16/9] bg-dark-700">
        {raffle.imageUrl && (
          <Image src={raffle.imageUrl} alt={raffle.title} fill className="object-cover group-hover:scale-105 transition-transform duration-300" unoptimized />
        )}
        <div className="absolute inset-0 bg-card-gradient" />
        <div className="absolute top-3 left-3">
          <Badge label={raffle.status} variant={raffle.status === 'ACTIVE' ? 'green' : 'gray'} />
        </div>
      </div>
      <div className="p-4 space-y-3">
        <h3 className="text-white font-bold text-sm leading-snug group-hover:text-brand-300 transition-colors">{raffle.title}</h3>
        <ProgressBar sold={raffle.soldTickets} max={raffle.maxTickets} />
        <div className="flex items-center justify-between text-xs text-dark-300">
          <span>₱{Number(raffle.ticketPrice).toLocaleString('en-PH')} / ticket</span>
          <span>{formatDate(raffle.drawDate)}</span>
        </div>
      </div>
    </Link>
  );
}
