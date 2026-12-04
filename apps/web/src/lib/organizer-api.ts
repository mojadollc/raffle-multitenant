import { tokenStore, isTokenExpired } from './auth/tokens';

const BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api';

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { headers: h, ...rest } = init;
  const res = await fetch(`${BASE}${path}`, {
    ...rest,
    headers: { 'Content-Type': 'application/json', ...h },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(err.message ?? 'Request failed');
  }
  return res.json();
}

async function authedFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  let token = tokenStore.getAccess();
  if (!token || isTokenExpired(token)) {
    const refresh = tokenStore.getRefresh();
    if (!refresh) throw new Error('Not authenticated');
    const data = await apiFetch<{ accessToken: string; refreshToken: string }>('/auth/refresh', {
      method: 'POST', body: JSON.stringify({ refreshToken: refresh }),
    });
    tokenStore.setTokens(data.accessToken, data.refreshToken);
    token = data.accessToken;
  }
  const { headers: h, ...rest } = init;
  return apiFetch<T>(path, { ...rest, headers: { ...h, Authorization: `Bearer ${token}` } });
}

// ─── Organization ─────────────────────────────────────────────────────────────

export const orgApi = {
  // Registration & onboarding
  register: (data: RegisterOrgDto) =>
    authedFetch<OrgProfile>('/organizations', { method: 'POST', body: JSON.stringify(data) }),

  getMyOrg: () =>
    authedFetch<OrgProfile>('/organizations/my'),

  updateMyOrg: (data: Partial<RegisterOrgDto>) =>
    authedFetch<OrgProfile>('/organizations/my', { method: 'PATCH', body: JSON.stringify(data) }),

  // Verification documents
  submitVerification: (data: SubmitVerificationDto) =>
    authedFetch<OrgVerification>('/organizations/my/verification', { method: 'POST', body: JSON.stringify(data) }),

  getVerification: () =>
    authedFetch<OrgVerification>('/organizations/my/verification'),

  // Merchant / payment account
  submitMerchant: (data: MerchantDto) =>
    authedFetch<MerchantAccount>('/merchants/my', { method: 'POST', body: JSON.stringify(data) }),

  getMyMerchant: () =>
    authedFetch<MerchantAccount>('/merchants/my'),

  updateMyMerchant: (data: Partial<MerchantDto>) =>
    authedFetch<MerchantAccount>('/merchants/my', { method: 'PATCH', body: JSON.stringify(data) }),

  // Team
  getMembers: () =>
    authedFetch<OrgMember[]>('/organizations/my/members'),

  addMember: (data: { email: string; role: OrgMemberRole }) =>
    authedFetch<OrgMember>('/organizations/my/members', { method: 'POST', body: JSON.stringify(data) }),

  removeMember: (userId: string) =>
    authedFetch(`/organizations/my/members/${userId}`, { method: 'DELETE' }),

  // Dashboard stats
  getDashboardStats: () =>
    authedFetch<OrgDashboardStats>('/organizations/my/stats'),

  // Raffles
  getMyRaffles: () =>
    authedFetch<OrgRaffle[]>('/raffles?scope=my'),

  createRaffle: (data: CreateRaffleDto) =>
    authedFetch<OrgRaffle>('/raffles', { method: 'POST', body: JSON.stringify(data) }),

  updateRaffle: (id: string, data: Partial<CreateRaffleDto>) =>
    authedFetch<OrgRaffle>(`/raffles/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),

  submitRaffleForApproval: (id: string) =>
    authedFetch<OrgRaffle>(`/raffles/${id}/submit`, { method: 'POST' }),

  // Customers & tickets
  getMyCustomers: () =>
    authedFetch<OrgCustomer[]>('/organizations/my/customers'),

  getMyTickets: () =>
    authedFetch<OrgTicket[]>('/organizations/my/tickets'),

  // Orders
  getMyOrders: () =>
    authedFetch<OrgOrder[]>('/organizations/my/orders'),

  // Financials
  getIncomeOverview: () =>
    authedFetch<IncomeOverview>('/organizations/my/income'),

  getTransactionHistory: () =>
    authedFetch<LedgerEntry[]>('/organizations/my/ledger'),

  getFeeBreakdown: () =>
    authedFetch<FeeBreakdown>('/organizations/my/fees'),

  getBalance: () =>
    authedFetch<WalletBalance>('/organizations/my/balance'),

  // Settlements
  getSettlements: () =>
    authedFetch<Settlement[]>('/settlements/my'),

  requestSettlement: (data: RequestSettlementDto) =>
    authedFetch<Settlement>('/settlements', { method: 'POST', body: JSON.stringify(data) }),

  getPayoutHistory: () =>
    authedFetch<Settlement[]>('/settlements/my?status=PAID'),
};

// ─── DTOs ─────────────────────────────────────────────────────────────────────

export interface RegisterOrgDto {
  name: string;
  slug: string;
  contactEmail: string;
  contactPhone?: string;
  description?: string;
  address?: string;
  businessRegNumber?: string;
  websiteUrl?: string;
}

export interface SubmitVerificationDto {
  businessRegDocUrl: string;
  govIdDocUrl: string;
  proofOfAddressUrl: string;
  additionalDocUrls?: string[];
  notes?: string;
}

export interface MerchantDto {
  bankName: string;
  accountName: string;
  accountNumber: string;
  bankBranch?: string;
  swiftCode?: string;
  gatewayProvider?: string;
}

export interface CreateRaffleDto {
  title: string;
  description: string;
  prizeDescription: string;
  ticketPrice: number;
  maxTickets: number;
  drawDate: string;
}

export interface RequestSettlementDto {
  amountCents: number;
  bankName: string;
  accountName: string;
  accountNumber: string;
  notes?: string;
}

// ─── Response types ───────────────────────────────────────────────────────────

export type OrgStatus = 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'CANCELLED';
export type OrgMemberRole = 'OWNER' | 'ADMIN' | 'STAFF' | 'FINANCE' | 'VIEWER';
export type VerificationStatus = 'NOT_SUBMITTED' | 'PENDING' | 'APPROVED' | 'REJECTED';
export type MerchantStatus = 'NOT_SUBMITTED' | 'PENDING' | 'APPROVED' | 'REJECTED';
export type SettlementStatus = 'REQUESTED' | 'PENDING' | 'UNDER_REVIEW' | 'APPROVED' | 'PROCESSING' | 'PAID' | 'REJECTED' | 'FAILED' | 'CANCELLED';

export interface OrgProfile {
  id: string;
  name: string;
  slug: string;
  description: string;
  logoUrl: string | null;
  websiteUrl: string | null;
  contactEmail: string;
  contactPhone: string | null;
  businessRegNumber: string | null;
  address: string;
  country: string;
  status: OrgStatus;
  verificationStatus: VerificationStatus;
  merchantStatus: MerchantStatus;
  primaryColor: string;
  accentColor: string;
  customDomain: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OrgVerification {
  id: string;
  organizationId: string;
  businessRegDocUrl: string;
  govIdDocUrl: string;
  proofOfAddressUrl: string;
  additionalDocUrls: string[];
  notes: string;
  status: VerificationStatus;
  reviewNote: string | null;
  submittedAt: string;
}

export interface MerchantAccount {
  id: string;
  organizationId: string;
  bankName: string;
  accountName: string;
  accountNumber: string; // masked on response
  bankBranch: string;
  gatewayProvider: string;
  status: MerchantStatus;
  reviewNote: string | null;
  createdAt: string;
}

export interface OrgMember {
  id: string;
  userId: string;
  role: OrgMemberRole;
  joinedAt: string;
  user: { id: string; name: string; email: string; avatarUrl: string | null };
}

export interface OrgDashboardStats {
  totalSalesCents: number;
  platformFeesCents: number;
  gatewayFeesCents: number;
  pendingProceedsCents: number;
  availableProceedsCents: number;
  activeRaffles: number;
  totalTicketsSold: number;
  totalWinners: number;
}

export interface OrgRaffle {
  id: string;
  title: string;
  status: string;
  approvalStatus: string;
  ticketPrice: string;
  maxTickets: number;
  soldTickets: number;
  drawDate: string;
  createdAt: string;
}

export interface OrgCustomer {
  userId: string;
  name: string;
  email: string;
  ticketCount: number;
  totalSpentCents: number;
  lastPurchaseAt: string;
}

export interface OrgTicket {
  id: string;
  ticketNumber: number;
  status: string;
  purchasedAt: string | null;
  raffle: { id: string; title: string };
  user: { id: string; name: string; email: string };
}

export interface OrgOrder {
  id: string;
  amountCents: number;
  platformFeeCents: number;
  organizerNetCents: number;
  currency: string;
  status: string;
  paidAt: string | null;
  createdAt: string;
  raffle: { id: string; title: string };
  user: { id: string; name: string; email: string };
}

export interface IncomeOverview {
  totalGrossCents: number;
  totalPlatformFeesCents: number;
  totalGatewayFeesCents: number;
  totalNetCents: number;
  pendingCents: number;
  availableCents: number;
  byMonth: Array<{ month: string; grossCents: number; netCents: number }>;
}

export interface LedgerEntry {
  id: string;
  type: string;
  accountCode: string;
  debit: string;
  credit: string;
  amountCents: number;
  currency: string;
  description: string;
  createdAt: string;
}

export interface FeeBreakdown {
  platformFeeRateBps: number;
  totalPlatformFeesCents: number;
  totalGatewayFeesCents: number;
  transactions: Array<{
    orderId: string;
    eligibleAmount: string;
    feeRate: string;
    feeAmount: string;
    createdAt: string;
  }>;
}

export interface WalletBalance {
  pendingCents: number;
  availableCents: number;
  currency: string;
}

export interface Settlement {
  id: string;
  amountCents: number;
  currency: string;
  status: SettlementStatus;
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
