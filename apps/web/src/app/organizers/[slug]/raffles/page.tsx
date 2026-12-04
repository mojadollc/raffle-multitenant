import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Ticket } from 'lucide-react';
import { publicApi, type PublicOrg, type PublicRaffle } from '@/lib/public-api';
import { Badge } from '@/components/ui/Badge';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { formatDate } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  try {
    const org = await publicApi.getOrg(params.slug);
    return { title: `${org.name} Raffles — BYS` };
  } catch {
    return { title: 'Raffles — BYS' };
  }
}

const STATUS_TABS = ['ALL', 'ACTIVE', 'COMPLETED', 'UPCOMING'] as const;
type StatusTab = typeof STATUS_TABS[number];

export default async function OrgRafflesPage({ params, searchParams }: {
  params: { slug: string };
  searchParams: { status?: string };
}) {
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

  const tab = (searchParams.status?.toUpperCase() ?? 'ALL') as StatusTab;
  const filtered = tab === 'ALL' ? raffles : raffles.filter((r) => r.status === tab);

  return (
    <div className="pt-[var(--nav-height)] min-h-screen bg-dark-900">
      <div className="container-bys py-8 space-y-8">
        {/* Breadcrumb */}
        <div className="flex items-center gap-3">
          <Link href={`/organizers/${params.slug}`} className="inline-flex items-center gap-1.5 text-dark-300 hover:text-white text-sm transition-colors">
            <ArrowLeft className="w-4 h-4" /> {org.name}
          </Link>
          <span className="text-dark-600">/</span>
          <span className="text-white text-sm font-semibold">Raffles</span>
        </div>

        <div>
          <h1 className="text-3xl font-black text-white mb-1">{org.name} Raffles</h1>
          <p className="text-dark-200 text-sm">{raffles.length} raffle{raffles.length !== 1 ? 's' : ''} total</p>
        </div>

        {/* Status filter tabs */}
        <div className="flex gap-2 flex-wrap">
          {STATUS_TABS.map((s) => {
            const count = s === 'ALL' ? raffles.length : raffles.filter((r) => r.status === s).length;
            return (
              <Link
                key={s}
                href={`/organizers/${params.slug}/raffles${s === 'ALL' ? '' : `?status=${s.toLowerCase()}`}`}
                className={`px-4 py-1.5 rounded-full text-sm font-semibold transition-colors ${
                  tab === s
                    ? 'bg-brand-600 text-white'
                    : 'bg-dark-700 text-dark-200 hover:text-white border border-dark-500'
                }`}
              >
                {s} {count > 0 && <span className="opacity-70">({count})</span>}
              </Link>
            );
          })}
        </div>

        {filtered.length === 0 ? (
          <div className="card p-12 text-center">
            <Ticket className="w-10 h-10 text-dark-400 mx-auto mb-3" />
            <p className="text-dark-200">No {tab !== 'ALL' ? tab.toLowerCase() : ''} raffles found.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((r) => {
              const href = r.slug
                ? `/organizers/${params.slug}/raffles/${r.slug}`
                : `/raffles/${r.id}`;
              return (
                <Link key={r.id} href={href} className="card overflow-hidden hover:border-brand-500/40 transition-colors group block">
                  <div className="relative aspect-[16/9] bg-dark-700">
                    {r.imageUrl && (
                      <Image src={r.imageUrl} alt={r.title} fill className="object-cover group-hover:scale-105 transition-transform duration-300" unoptimized />
                    )}
                    <div className="absolute inset-0 bg-card-gradient" />
                    <div className="absolute top-3 left-3">
                      <Badge label={r.status} variant={r.status === 'ACTIVE' ? 'green' : 'gray'} />
                    </div>
                  </div>
                  <div className="p-4 space-y-3">
                    <h3 className="text-white font-bold text-sm leading-snug group-hover:text-brand-300 transition-colors">{r.title}</h3>
                    <p className="text-dark-300 text-xs line-clamp-2">{r.description}</p>
                    <ProgressBar sold={r.soldTickets} max={r.maxTickets} />
                    <div className="flex items-center justify-between text-xs text-dark-300">
                      <span>₱{Number(r.ticketPrice).toLocaleString('en-PH')} / ticket</span>
                      <span>{formatDate(r.drawDate)}</span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
