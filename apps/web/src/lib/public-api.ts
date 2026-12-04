const BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api';

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { next: { revalidate: 60 } });
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json();
}

export const publicApi = {
  getOrg: (slug: string) =>
    get<PublicOrg>(`/organizations/public/${slug}`),

  getOrgRaffles: (slug: string) =>
    get<PublicRaffle[]>(`/organizations/public/${slug}/raffles`),

  getRaffle: (id: string) =>
    get<PublicRaffle>(`/raffles/${id}`),

  getRaffleRules: (id: string) =>
    get<RaffleRules>(`/raffles/${id}/rules`),

  getDrawResult: (raffleId: string) =>
    get<PublicDrawResult>(`/arena/results/${raffleId}`),

  getDrawEvent: (raffleId: string) =>
    get<DrawEventPublic>(`/arena/events/raffle/${raffleId}`),

  getTransparencyStats: () =>
    get<TransparencyStats>('/platform/transparency'),
};

// ─── Types ────────────────────────────────────────────────────────────────────

export interface PublicOrg {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logoUrl: string | null;
  websiteUrl: string | null;
  contactEmail: string;
  contactPhone: string | null;
  address: string | null;
  country: string;
  primaryColor: string;
  accentColor: string;
  status: string;
  verificationStatus: string;
  activeRaffles: number;
  totalRaffles: number;
  totalWinners: number;
  memberSince: string;
}

export interface PublicRaffle {
  id: string;
  title: string;
  slug: string | null;
  description: string;
  prizeDescription: string;
  imageUrl: string | null;
  ticketPrice: string;
  maxTickets: number;
  soldTickets: number;
  drawDate: string;
  status: string;
  approvalStatus: string;
  organization?: { id: string; name: string; slug: string; logoUrl: string | null; verificationStatus: string };
  prizes?: Array<{ tier: string; label: string; description?: string; imageUrl?: string | null }>;
}

export interface RaffleRules {
  raffleId: string;
  raffleTitle: string;
  eligibility: string[];
  mechanics: string;
  drawMethod: string;
  prizeClaimDeadlineDays: number;
  termsUrl: string | null;
  legalAuthRef: string | null;
  organizationName: string;
  organizationSlug: string;
}

export interface PublicDrawResult {
  raffleId: string;
  raffleTitle: string;
  prizeDescription: string;
  winnerName: string;
  winningTicketNumber: number;
  drawnAt: string;
  resultPublishedAt: string;
  verificationStatus: string;
  mechanicRef: string | null;
}

export interface DrawEventPublic {
  id: string;
  raffleId: string;
  title: string;
  status: string;
  scheduledAt: string;
  liveStartedAt: string | null;
  completedAt: string | null;
  snapshots?: Array<{
    id: string;
    ticketCount: number;
    participantCount: number;
    ticketPoolHash: string;
    createdAt: string;
  }>;
  picks?: Array<{
    prizeIndex: number;
    prizeLabel: string;
    isRevealed: boolean;
    ticketNumber: number | null;
    winnerName: string | null;
    revealedAt: string | null;
  }>;
}

export interface TransparencyStats {
  totalRafflesCompleted: number;
  totalTicketsSold: number;
  totalPrizesAwarded: number;
  totalPrizeValueCents: number;
  totalPlatformRevenueCents: number;
  platformFeeRateBps: number;
  activeOrganizers: number;
  verifiedOrganizers: number;
  drawsVerified: number;
  lastUpdated: string;
}
