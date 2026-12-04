import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Building2, ShieldCheck, Trophy, Ticket, Search } from 'lucide-react';
import { publicApi, type PublicOrg } from '@/lib/public-api';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Organizers — BYS Raffles',
  description: 'Browse verified raffle organizers on the BYS platform.',
};

async function getOrganizers(): Promise<PublicOrg[]> {
  try {
    const BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api';
    const res = await fetch(`${BASE}/organizations/public`, { next: { revalidate: 60 } });
    if (!res.ok) return [];
    return res.json();
  } catch { return []; }
}

export default async function OrganizersPage({ searchParams }: { searchParams: { q?: string } }) {
  const all = await getOrganizers();
  const q = searchParams.q?.toLowerCase() ?? '';
  const orgs = q ? all.filter((o) => o.name.toLowerCase().includes(q) || o.description?.toLowerCase().includes(q)) : all;
  const verified = orgs.filter((o) => o.verificationStatus === 'APPROVED');
  const others   = orgs.filter((o) => o.verificationStatus !== 'APPROVED');

  return (
    <div className="pt-[var(--nav-height)] min-h-screen bg-dark-900">
      {/* Hero */}
      <div className="bg-gradient-to-b from-dark-800 to-dark-900 border-b border-dark-600">
        <div className="container-bys py-12 text-center space-y-4">
          <h1 className="text-4xl font-black text-white">Raffle Organizers</h1>
          <p className="text-dark-100 max-w-xl mx-auto">Browse verified organizers running raffles on the BYS platform.</p>
          <form method="GET" className="flex gap-2 max-w-md mx-auto mt-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-dark-400" />
              <input
                name="q"
                defaultValue={searchParams.q}
                placeholder="Search organizers…"
                className="w-full bg-dark-700 border border-dark-500 rounded-xl pl-9 pr-4 py-2.5 text-sm text-white placeholder-dark-400 focus:outline-none focus:ring-1 focus:ring-brand-500"
              />
            </div>
            <button type="submit" className="px-4 py-2.5 bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold rounded-xl transition-colors">
              Search
            </button>
          </form>
        </div>
      </div>

      <div className="container-bys py-10 space-y-10">
        {orgs.length === 0 && (
          <div className="card p-12 text-center">
            <Building2 className="w-10 h-10 text-dark-400 mx-auto mb-3" />
            <p className="text-dark-200">{q ? `No organizers found for "${q}".` : 'No organizers yet.'}</p>
          </div>
        )}

        {verified.length > 0 && (
          <section>
            <h2 className="text-lg font-bold text-white mb-5 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" /> Verified Organizers ({verified.length})
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {verified.map((org) => <OrgCard key={org.id} org={org} />)}
            </div>
          </section>
        )}

        {others.length > 0 && (
          <section>
            <h2 className="text-lg font-bold text-dark-300 mb-5">Other Organizers ({others.length})</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {others.map((org) => <OrgCard key={org.id} org={org} />)}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

function OrgCard({ org }: { org: PublicOrg }) {
  return (
    <Link href={`/organizers/${org.slug}`} className="card p-5 hover:border-brand-500/40 transition-colors group block space-y-4">
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-xl bg-dark-700 border border-dark-500 flex items-center justify-center flex-shrink-0 overflow-hidden">
          {org.logoUrl
            ? <Image src={org.logoUrl} alt={org.name} width={48} height={48} className="object-cover" unoptimized />
            : <Building2 className="w-6 h-6 text-dark-400" />}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <p className="text-white font-bold text-sm truncate group-hover:text-brand-300 transition-colors">{org.name}</p>
            {org.verificationStatus === 'APPROVED' && (
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
            )}
          </div>
          <p className="text-dark-400 text-xs">{org.country}</p>
        </div>
      </div>
      {org.description && (
        <p className="text-dark-300 text-xs line-clamp-2">{org.description}</p>
      )}
      <div className="flex items-center gap-4 text-xs text-dark-400">
        <span className="flex items-center gap-1"><Trophy className="w-3 h-3" /> {org.activeRaffles} active</span>
        <span className="flex items-center gap-1"><Ticket className="w-3 h-3" /> {org.totalRaffles} total</span>
      </div>
    </Link>
  );
}
