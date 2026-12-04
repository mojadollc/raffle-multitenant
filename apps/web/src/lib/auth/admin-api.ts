import { tokenStore, isTokenExpired } from './tokens';

const BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api';

async function adminFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  let token = tokenStore.getAccess();
  if (!token || isTokenExpired(token)) {
    const refresh = tokenStore.getRefresh();
    if (!refresh) throw new Error('Not authenticated');
    const data = await fetch(`${BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: refresh }),
    }).then((r) => r.json()) as { accessToken: string; refreshToken: string };
    tokenStore.setTokens(data.accessToken, data.refreshToken);
    token = data.accessToken;
  }
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...init.headers },
    ...init,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error((err as { message?: string }).message ?? 'Request failed');
  }
  return res.json();
}

export const adminApi = {
  getEnvVars: () =>
    adminFetch<Record<string, string>>('/admin/env'),

  saveEnvVars: (vars: Record<string, string>) =>
    adminFetch<{ message: string }>('/admin/env', { method: 'POST', body: JSON.stringify(vars) }),

  restartApi: () =>
    adminFetch<{ message: string }>('/admin/env/restart', { method: 'POST' }),

  rebuildWeb: () =>
    adminFetch<{ message: string }>('/admin/env/rebuild-web', { method: 'POST' }),

  getDemoMode: () =>
    adminFetch<{ enabled: boolean }>('/admin/arena/demo-mode'),

  setDemoMode: (enabled: boolean) =>
    adminFetch<{ enabled: boolean }>('/admin/arena/demo-mode', { method: 'POST', body: JSON.stringify({ enabled }) }),

  uploadFiles: async (folder: string, files: File[]): Promise<string[]> => {
    let token = tokenStore.getAccess();
    if (!token || isTokenExpired(token)) {
      const refresh = tokenStore.getRefresh();
      if (!refresh) throw new Error('Not authenticated');
      const data = await fetch(`${BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: refresh }),
      }).then((r) => r.json()) as { accessToken: string; refreshToken: string };
      tokenStore.setTokens(data.accessToken, data.refreshToken);
      token = data.accessToken;
    }
    const form = new FormData();
    files.forEach((f) => form.append('files', f));
    const res = await fetch(`${BASE}/admin/upload?folder=${encodeURIComponent(folder)}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ message: res.statusText }));
      throw new Error((err as { message?: string }).message ?? 'Upload failed');
    }
    const { urls } = await res.json() as { urls: string[] };
    return urls;
  },

  getStats:       () => adminFetch<AdminStats>('/admin/stats'),
  getAudit:       (limit = 100, offset = 0) => adminFetch<AuditEntry[]>(`/admin/audit?limit=${limit}&offset=${offset}`),

  listUsers:      (search?: string) => adminFetch<AdminUser[]>(`/admin/users${search ? `?search=${encodeURIComponent(search)}` : ''}`),
  getUser:        (id: string) => adminFetch<AdminUserDetail>(`/admin/users/${id}`),
  getIpLocation:  (id: string) => adminFetch<{ ip: string | null; location: IpLocation | null }>(`/admin/users/${id}/ip-location`),
  changeRole:     (id: string, role: 'USER' | 'ADMIN') => adminFetch(`/admin/users/${id}/role`, { method: 'PATCH', body: JSON.stringify({ role }) }),
  banUser:        (id: string) => adminFetch(`/admin/users/${id}/ban`, { method: 'POST' }),
  getLedger:      (id: string) => adminFetch<RewardEntry[]>(`/admin/users/${id}/rewards`),
  creditReward:   (id: string, points: number, description: string) => adminFetch(`/admin/users/${id}/rewards/credit`, { method: 'POST', body: JSON.stringify({ points, description }) }),
  debitReward:    (id: string, points: number, description: string) => adminFetch(`/admin/users/${id}/rewards/debit`, { method: 'POST', body: JSON.stringify({ points, description }) }),

  listOrders:     (status?: string) => adminFetch<AdminOrder[]>(`/admin/orders${status ? `?status=${status}` : ''}`),
  adminRefund:    (id: string, reason: string) => adminFetch(`/admin/orders/${id}/refund`, { method: 'POST', body: JSON.stringify({ reason }) }),

  listRaffles:   () => adminFetch<AdminRaffle[]>('/raffles'),
  createRaffle:  (data: Partial<AdminRaffle>) => adminFetch<AdminRaffle>('/raffles', { method: 'POST', body: JSON.stringify(data) }),
  updateRaffle:  (id: string, data: Partial<AdminRaffle>) => adminFetch<AdminRaffle>(`/raffles/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteRaffle:  (id: string) => adminFetch(`/raffles/${id}`, { method: 'DELETE' }),

  listVehicles:   () => adminFetch<AdminVehicle[]>('/admin/vehicles'),
  createVehicle:  (data: Partial<AdminVehicle>) => adminFetch<AdminVehicle>('/admin/vehicles', { method: 'POST', body: JSON.stringify(data) }),
  updateVehicle:  (id: string, data: Partial<AdminVehicle>) => adminFetch<AdminVehicle>(`/admin/vehicles/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteVehicle:  (id: string) => adminFetch(`/admin/vehicles/${id}`, { method: 'DELETE' }),

  listCampaigns:  () => adminFetch<AdminCampaign[]>('/admin/campaigns'),
  createCampaign: (data: Partial<AdminCampaign>) => adminFetch<AdminCampaign>('/admin/campaigns', { method: 'POST', body: JSON.stringify(data) }),
  updateCampaign: (id: string, data: Partial<AdminCampaign>) => adminFetch<AdminCampaign>(`/admin/campaigns/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteCampaign: (id: string) => adminFetch(`/admin/campaigns/${id}`, { method: 'DELETE' }),

  listFlags:      (status?: string) => adminFetch<FraudFlag[]>(`/admin/fraud${status ? `?status=${status}` : ''}`),
  resolveFlag:    (id: string, note: string, dismiss: boolean) => adminFetch(`/admin/fraud/${id}/resolve`, { method: 'POST', body: JSON.stringify({ note, dismiss }) }),

  listReferralLinks: () => adminFetch<ReferralLinkAdmin[]>('/admin/referral-links'),

  // ── Winner Stories ───────────────────────────────────────────────────────────────────────────────
  listWinnerStories:  () => adminFetch<WinnerStory[]>('/admin/winner-stories'),
  createWinnerStory:  (data: Partial<WinnerStory>) => adminFetch<WinnerStory>('/admin/winner-stories', { method: 'POST', body: JSON.stringify(data) }),
  updateWinnerStory:  (id: string, data: Partial<WinnerStory>) => adminFetch<WinnerStory>(`/admin/winner-stories/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteWinnerStory:  (id: string) => adminFetch(`/admin/winner-stories/${id}`, { method: 'DELETE' }),

  // ── Events ───────────────────────────────────────────────────────────────────────────────
  listAdminEvents:  () => adminFetch<SiteEvent[]>('/admin/events'),
  createEvent:      (data: Partial<SiteEvent>) => adminFetch<SiteEvent>('/admin/events', { method: 'POST', body: JSON.stringify(data) }),
  updateEvent:      (id: string, data: Partial<SiteEvent>) => adminFetch<SiteEvent>(`/admin/events/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteEvent:      (id: string) => adminFetch(`/admin/events/${id}`, { method: 'DELETE' }),

  // ── Organizers ─────────────────────────────────────────────────────────────────────

  listOrganizations: (status?: string) =>
    adminFetch<AdminOrg[]>(`/admin/organizations${status ? `?status=${status}` : ''}`),

  getOrganization: (id: string) =>
    adminFetch<AdminOrgDetail>(`/admin/organizations/${id}`),

  suspendOrg: (id: string, reason: string) =>
    adminFetch(`/admin/organizations/${id}/suspend`, { method: 'POST', body: JSON.stringify({ reason }) }),

  activateOrg: (id: string) =>
    adminFetch(`/admin/organizations/${id}/activate`, { method: 'POST' }),

  listVerifications: (status?: string) =>
    adminFetch<AdminVerification[]>(`/admin/organizations/verifications${status ? `?status=${status}` : ''}`),

  reviewVerification: (orgId: string, status: 'APPROVED' | 'REJECTED', reviewNote: string) =>
    adminFetch(`/admin/organizations/${orgId}/verification/review`, { method: 'POST', body: JSON.stringify({ status, reviewNote }) }),

  listMerchants: (status?: string) =>
    adminFetch<AdminMerchant[]>(`/admin/merchants${status ? `?status=${status}` : ''}`),

  reviewMerchant: (id: string, status: 'APPROVED' | 'REJECTED', reviewNote: string) =>
    adminFetch(`/admin/merchants/${id}/review`, { method: 'POST', body: JSON.stringify({ status, reviewNote }) }),

  // ── Financial ─────────────────────────────────────────────────────────────────────

  getPlatformRevenue: (params?: RevenueParams) =>
    adminFetch<PlatformRevenue>(`/admin/financial/revenue${buildQuery(params)}`),

  getRevenueByOrg: (params?: RevenueParams) =>
    adminFetch<RevenueByOrg[]>(`/admin/financial/revenue/by-org${buildQuery(params)}`),

  getRevenueByRaffle: (params?: RevenueParams) =>
    adminFetch<RevenueByRaffle[]>(`/admin/financial/revenue/by-raffle${buildQuery(params)}`),

  getRevenueByProvider: (params?: RevenueParams) =>
    adminFetch<RevenueByProvider[]>(`/admin/financial/revenue/by-provider${buildQuery(params)}`),

  getAllTransactions: (params?: RevenueParams) =>
    adminFetch<AdminLedgerEntry[]>(`/admin/financial/transactions${buildQuery(params)}`),

  getOrgBalances: () =>
    adminFetch<OrgBalance[]>('/admin/financial/balances'),

  getAllSettlements: (status?: string) =>
    adminFetch<AdminSettlement[]>(`/admin/financial/settlements${status ? `?status=${status}` : ''}`),

  approveSettlement: (id: string) =>
    adminFetch(`/admin/financial/settlements/${id}/approve`, { method: 'POST' }),

  rejectSettlement: (id: string, reason: string) =>
    adminFetch(`/admin/financial/settlements/${id}/reject`, { method: 'POST', body: JSON.stringify({ reason }) }),

  markSettlementPaid: (id: string, providerRef: string) =>
    adminFetch(`/admin/financial/settlements/${id}/paid`, { method: 'POST', body: JSON.stringify({ providerRef }) }),

  getPayoutHistory: () =>
    adminFetch<AdminSettlement[]>('/admin/financial/settlements?status=PAID'),

  getReconciliationSummary: () =>
    adminFetch<ReconciliationSummary>('/reconciliation/summary'),

  runReconciliation: () =>
    adminFetch<{ checked: number; mismatches: number }>('/reconciliation/run', { method: 'POST' }),

  // ── Platform fee config ───────────────────────────────────────────────────────────

  getFeeConfigs: () =>
    adminFetch<AdminFeeConfig[]>('/admin/financial/fee-configs'),

  setFeeConfig: (data: SetFeeConfigDto) =>
    adminFetch<AdminFeeConfig>('/admin/financial/fee-configs', { method: 'POST', body: JSON.stringify(data) }),

  setOrgFeeOverride: (orgId: string, rateBps: number | null) =>
    adminFetch(`/admin/organizations/${orgId}/fee-override`, { method: 'PATCH', body: JSON.stringify({ rateBps }) }),

  // ── Raffle approval ───────────────────────────────────────────────────────────────

  listPendingRaffles: () =>
    adminFetch<AdminRaffle[]>('/admin/raffles/pending-approval'),

  approveRaffle: (id: string, note?: string) =>
    adminFetch(`/admin/raffles/${id}/approve`, { method: 'POST', body: JSON.stringify({ note }) }),

  rejectRaffle: (id: string, note: string) =>
    adminFetch(`/admin/raffles/${id}/reject`, { method: 'POST', body: JSON.stringify({ note }) }),

  // ── Compliance ────────────────────────────────────────────────────────────────────

  listComplianceReviews: (type?: string, status?: string) =>
    adminFetch<AdminComplianceReview[]>(`/admin/compliance${buildQuery({ type, status })}`),

  assignComplianceReview: (id: string, userId: string) =>
    adminFetch(`/admin/compliance/${id}/assign`, { method: 'PATCH', body: JSON.stringify({ userId }) }),

  resolveComplianceReview: (id: string, status: 'APPROVED' | 'REJECTED', reviewNote: string) =>
    adminFetch(`/admin/compliance/${id}/resolve`, { method: 'PATCH', body: JSON.stringify({ status, reviewNote }) }),

  // ── Arena admin ───────────────────────────────────────────────────────────────────

  deleteDrawEvent: (id: string) =>
    adminFetch(`/admin/arena/events/${id}`, { method: 'DELETE' }),

  listDrawEvents: () =>
    adminFetch<AdminDrawEvent[]>('/admin/arena/events'),

  createDrawEvent: (data: { raffleId: string; title: string; description?: string; scheduledAt: string; youtubeVideoId?: string }) =>
    adminFetch<AdminDrawEvent>('/admin/arena/events', { method: 'POST', body: JSON.stringify(data) }),

  updateDrawEvent: (id: string, data: Partial<AdminDrawEvent>) =>
    adminFetch<AdminDrawEvent>(`/admin/arena/events/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),

  takeSnapshot: (drawEventId: string) =>
    adminFetch<AdminDrawSnapshot>(`/admin/arena/events/${drawEventId}/snapshot`, { method: 'POST' }),

  addWitness: (drawEventId: string, data: { witnessName: string; witnessRole: string; notes?: string }) =>
    adminFetch<AdminWitness>(`/admin/arena/events/${drawEventId}/witnesses`, { method: 'POST', body: JSON.stringify(data) }),

  approveWitness: (witnessId: string) =>
    adminFetch<AdminWitness>(`/admin/arena/witnesses/${witnessId}/approve`, { method: 'PATCH' }),

  recordMechanic: (drawEventId: string, data: { legalAuthRef: string; mechanicDesc: string }) =>
    adminFetch<AdminDrawMechanic>(`/admin/arena/events/${drawEventId}/mechanic`, { method: 'POST', body: JSON.stringify(data) }),

  executeDraw: (drawEventId: string) =>
    adminFetch(`/admin/arena/events/${drawEventId}/execute`, { method: 'POST' }),

  publishResult: (drawId: string) =>
    adminFetch(`/admin/arena/draws/${drawId}/publish`, { method: 'POST' }),

  verifyWinner: (drawId: string) =>
    adminFetch(`/admin/arena/draws/${drawId}/verify-winner`, { method: 'POST' }),

  listClaims: (status?: string) =>
    adminFetch<AdminWinnerClaim[]>(`/admin/arena/claims${status ? `?status=${status}` : ''}`),

  reviewClaim: (claimId: string, status: 'APPROVED' | 'REJECTED', reviewNote: string) =>
    adminFetch(`/admin/arena/claims/${claimId}/review`, { method: 'PATCH', body: JSON.stringify({ status, reviewNote }) }),

  seedSandbox: () =>
    adminFetch<{ message: string; raffleId: string; drawEventId: string; ticketCount: number; prizes: number }>('/admin/arena/sandbox/seed', { method: 'POST' }),

  startLiveDraw: (drawEventId: string) =>
    adminFetch<{ drawEventId: string; status: string; ticketCount: number; prizes: Array<{ label: string }> }>(`/admin/arena/events/${drawEventId}/live-draw/start`, { method: 'POST' }),

  startScramble: (drawEventId: string, durationSec: number) =>
    adminFetch<{ scrambleStartedAt: string; scrambleDurationSec: number }>(`/admin/arena/events/${drawEventId}/live-draw/scramble`, { method: 'POST', body: JSON.stringify({ durationSec }) }),

  pickPrize: (drawEventId: string, prizeIndex: number) =>
    adminFetch<{ id: string; prizeIndex: number; prizeLabel: string; isRevealed: boolean }>(`/admin/arena/events/${drawEventId}/live-draw/pick/${prizeIndex}`, { method: 'POST' }),

  revealPrize: (drawEventId: string, prizeIndex: number) =>
    adminFetch<LiveDrawPick>(`/admin/arena/events/${drawEventId}/live-draw/reveal/${prizeIndex}`, { method: 'POST' }),
};

// ─── Types ────────────────────────────────────────────────────────────────────

export interface AdminStats {
  users: number; raffles: number; orders: number; revenueCents: number;
  openFraudFlags: number;
  ordersByStatus: Record<string, number>;
  rafflesByStatus: Record<string, number>;
}

export interface AdminUser {
  id: string; email: string; name: string; role: string;
  phone: string | null; isEmailVerified: boolean;
  referralCode: string; rewardPoints: number;
  createdAt: string; updatedAt: string;
}

export interface IpLocation {
  country: string; region: string; city: string;
  lat: number; lon: number; isp: string;
}

export interface AdminUserDetail extends AdminUser {
  lastIp: string | null;
  lastSeenAt: string | null;
  totalSpentCents: number;
  totalTickets: number;
  orderStats: Record<string, { count: number; totalCents: number }>;
  orders: Array<{
    id: string; status: string; amountCents: number; slotNumber: number;
    createdAt: string; paidAt: string | null;
    raffle?: { id: string; title: string; prizeDescription: string };
  }>;
  tickets: Array<{
    id: string; ticketNumber: number; status: string;
    purchasedAt: string | null; createdAt: string;
    raffle?: { id: string; title: string; status: string; drawDate: string; prizeDescription: string };
  }>;
  slotReservations: Array<{
    slotNumber: number; state: string; createdAt: string; expiresAt: string;
    raffle?: { id: string; title: string };
  }>;
  rewards: Array<{ id: string; type: string; points: number; description: string; createdAt: string }>;
  fraudFlags: Array<{ id: string; reason: string; status: string; createdAt: string }>;
  referralsMade: Array<{ id: string; createdAt: string; referred: { id: string; name: string; email: string } }>;
}

export interface AdminOrder {
  id: string; userId: string; raffleId: string; slotNumber: number;
  amountCents: number; currency: string; status: string;
  createdAt: string;
  user?: { id: string; name: string; email: string };
  raffle?: { id: string; title: string };
}

export interface AdminRaffle {
  id: string; title: string; description: string; prizeDescription: string;
  ticketPrice: number; maxTickets: number; soldTickets: number;
  drawDate: string; status: string; createdAt: string;
}

export interface AdminVehicle {
  id: string; make: string; model: string; year: number; trim: string;
  condition: string; priceCents: number; description: string;
  imageUrls: string[]; features: string[]; isActive: boolean;
  raffleId: string | null; createdAt: string;
}

export interface AdminCampaign {
  id: string; title: string; subtitle: string; description: string;
  imageUrl: string; ctaLabel: string; ctaHref: string;
  status: string; endsAt: string | null; badge: string | null; createdAt: string;
}

export interface FraudFlag {
  id: string; userId: string; orderId: string | null;
  reason: string; status: string; reviewNote: string | null;
  createdAt: string;
  user?: { id: string; name: string; email: string };
}

export interface AuditEntry {
  id: string; adminId: string; action: string;
  targetType: string; targetId: string;
  before: unknown; after: unknown; ipAddress: string | null; createdAt: string;
  admin?: { id: string; name: string; email: string };
}

export interface RewardEntry {
  id: string; type: string; points: number; description: string; createdAt: string;
}

export interface ReferralLinkAdmin {
  id: string; userId: string; slug: string; clicks: number; conversions: number;
  url: string; createdAt: string;
  user?: { id: string; name: string; email: string };
}

export interface SiteEvent {
  id: string;
  title: string;
  description: string;
  category: string;
  status: string;
  isFeatured: boolean;
  imageUrl: string;
  location: string;
  address: string;
  date: string;
  time: string;
  registrationUrl: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminDrawEvent {
  id: string; raffleId: string; title: string; description: string;
  youtubeVideoId: string | null; scheduledAt: string; status: string;
  liveStartedAt: string | null; completedAt: string | null;
  scrambleStartedAt: string | null;
  scrambleDurationSec: number | null;
  mechanic?: AdminDrawMechanic | null;
  witnesses?: AdminWitness[];
  snapshots?: AdminDrawSnapshot[];
  _count?: { snapshots: number };
  raffle?: { id: string; title: string; status: string; soldTickets: number; maxTickets: number; prizes?: Array<{ label: string }> };
  liveDrawPicks?: Array<{ prizeIndex: number; isRevealed: boolean; ticketNumber?: number | null; winnerName?: string | null; winnerId?: string | null }>;
  createdAt: string;
}

export interface AdminDrawSnapshot {
  id: string; drawEventId: string; raffleId: string;
  ticketCount: number; participantCount: number;
  ticketPoolHash: string; takenById: string; createdAt: string;
}

export interface AdminWitness {
  id: string; drawEventId: string; witnessName: string; witnessRole: string;
  signatureHash: string; status: string; approvedAt: string | null;
  notes: string | null; createdAt: string;
}

export interface AdminDrawMechanic {
  id: string; drawEventId: string; legalAuthRef: string;
  mechanicDesc: string; approvedById: string; approvedAt: string;
}

export interface AdminWinnerClaim {
  id: string; drawId: string; userId: string; fullName: string;
  contactEmail: string; contactPhone: string; idDocRef: string;
  notes: string | null; status: string;
  reviewedBy: string | null; reviewedAt: string | null; reviewNote: string | null;
  createdAt: string;
  draw?: { raffle?: { id: string; title: string } };
}

export interface LiveDrawPick {
  id: string;
  drawEventId: string;
  prizeIndex: number;
  prizeLabel: string;
  winningTicketId: string | null;
  winnerId: string | null;
  ticketNumber: number | null;
  winnerName: string | null;
  isRevealed: boolean;
  pickedAt: string;
  revealedAt: string | null;
}

export interface LiveDrawState {
  drawEventId: string;
  status: string;
  raffleTitle: string;
  prizes: Array<{ label: string }>;
  raffle?: { soldTickets: number };
  picks: Array<{
    prizeIndex: number;
    prizeLabel: string;
    isRevealed: boolean;
    ticketNumber: number | null;
    winnerName: string | null;
    revealedAt: string | null;
  }>;
}

export interface WinnerStory {
  id: string;
  winnerName: string;
  carName: string;
  imageUrl: string;
  quote: string;
  raffleTitle: string;
  drawnAt: string;
  isPublished: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

// ─── Financial types ───────────────────────────────────────────────────────────────────

export interface RevenueParams {
  from?: string;   // ISO date
  to?: string;
  period?: 'today' | 'yesterday' | '7d' | '30d' | 'month' | 'custom';
}

export interface PlatformRevenue {
  grossSalesCents: number;
  eligibleSalesCents: number;
  platformRevenueCents: number;
  gatewayFeesCents: number;
  organizerProceedsCents: number;
  settledCents: number;
  pendingSettlementCents: number;
  refundedCents: number;
  failedTransactionsCents: number;
  transactionCount: number;
  refundCount: number;
  failedCount: number;
}

export interface RevenueByOrg {
  organizationId: string;
  organizationName: string;
  grossCents: number;
  platformFeeCents: number;
  netCents: number;
  orderCount: number;
}

export interface RevenueByRaffle {
  raffleId: string;
  raffleTitle: string;
  organizationName: string;
  grossCents: number;
  platformFeeCents: number;
  netCents: number;
  ticketsSold: number;
}

export interface RevenueByProvider {
  provider: string;
  grossCents: number;
  feesCents: number;
  transactionCount: number;
}

export interface AdminLedgerEntry {
  id: string;
  type: string;
  accountCode: string;
  debit: string;
  credit: string;
  amountCents: number;
  currency: string;
  description: string;
  orderId: string | null;
  organizationId: string | null;
  organization?: { id: string; name: string } | null;
  createdAt: string;
}

export interface OrgBalance {
  organizationId: string;
  organizationName: string;
  pendingCents: number;
  availableCents: number;
  currency: string;
}

export interface AdminSettlement {
  id: string;
  organizationId: string;
  organization?: { id: string; name: string };
  requestedByUserId: string;
  amountCents: number;
  currency: string;
  status: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  notes: string;
  reviewNote: string | null;
  paidAt: string | null;
  providerRef: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminFeeConfig {
  id: string;
  rateBps: number;
  feeType: string;
  percentage: string;
  fixedAmount: string;
  minFeeCents: number;
  maxFeeCents: number | null;
  description: string;
  isActive: boolean;
  setByUserId: string;
  createdAt: string;
}

export interface SetFeeConfigDto {
  rateBps: number;
  feeType?: 'PERCENTAGE' | 'FIXED';
  minFeeCents?: number;
  maxFeeCents?: number | null;
  description?: string;
  effectiveAt?: string;  // ISO — for audit trail
}

export interface ReconciliationSummary {
  period: string;
  totalChecked: number;
  matched: number;
  mismatches: number;
  missingLedger: number;
  orphaned: number;
  duplicateFees: number;
  lastRunAt: string | null;
}

// ─── Organizer types ───────────────────────────────────────────────────────────────────

export interface AdminOrg {
  id: string;
  name: string;
  slug: string;
  contactEmail: string;
  contactPhone: string | null;
  status: string;
  verificationStatus: string;
  merchantStatus: string;
  platformFeeRateBps: number | null;
  createdAt: string;
  _count?: { raffles: number; members: number };
}

export interface AdminOrgDetail extends AdminOrg {
  description: string;
  address: string;
  businessRegNumber: string | null;
  websiteUrl: string | null;
  members: Array<{ id: string; role: string; user: { id: string; name: string; email: string } }>;
  merchantAccount: AdminMerchant | null;
  verificationDocs: AdminVerification | null;
}

export interface AdminVerification {
  id: string;
  organizationId: string;
  organization?: { id: string; name: string };
  businessRegDocUrl: string;
  govIdDocUrl: string;
  proofOfAddressUrl: string;
  additionalDocUrls: string[];
  notes: string;
  status: string;
  reviewNote: string | null;
  reviewedAt: string | null;
  submittedAt: string;
}

export interface AdminMerchant {
  id: string;
  organizationId: string;
  organization?: { id: string; name: string };
  bankName: string;
  accountName: string;
  accountNumber: string;
  bankBranch: string;
  gatewayProvider: string;
  status: string;
  reviewNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface AdminComplianceReview {
  id: string;
  type: string;
  status: string;
  organizationId: string | null;
  organization?: { id: string; name: string } | null;
  targetType: string;
  targetId: string;
  assignedToUserId: string | null;
  reviewedByUserId: string | null;
  notes: string;
  reviewNote: string;
  reviewedAt: string | null;
  dueAt: string | null;
  createdAt: string;
}

// ─── Helper ───────────────────────────────────────────────────────────────────────────────────

function buildQuery(params?: RevenueParams | Record<string, string | undefined>): string {
  if (!params) return '';
  const q = Object.entries(params as Record<string, unknown>)
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  return q.length ? `?${q.join('&')}` : '';
}
