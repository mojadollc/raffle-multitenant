import { Test, TestingModule } from '@nestjs/testing';
import { ReconciliationService } from './reconciliation.service';
import { PrismaService } from '../../common/prisma.service';
import { RedisService } from '../../common/redis.service';

const NOW = new Date('2025-01-15T10:00:00Z');
const PERIOD_START = new Date('2025-01-14T10:00:00Z');
const PERIOD_END = NOW;

function makeOrder(overrides: Partial<{
  id: string; amountCents: number; feeCents: number;
  platformFeeCents: number; organizerNetCents: number;
  organizationId: string | null; providerOrderId: string;
}> = {}) {
  return {
    id: 'order-1',
    amountCents: 100000,
    feeCents: 3400,
    platformFeeCents: 1000,
    organizerNetCents: 95600,
    organizationId: 'org-1',
    providerOrderId: 'prov-ref-1',
    ...overrides,
  };
}

function makeLedgerEntries(orderId = 'order-1', overrides: Array<{ type: string; amountCents: number }> = []) {
  const defaults = [
    { type: 'TICKET_SALE_GROSS', amountCents: 100000 },
    { type: 'GATEWAY_FEE_DEBIT', amountCents: 3400 },
    { type: 'PLATFORM_FEE_DEBIT', amountCents: 1000 },
    { type: 'ORGANIZER_CREDIT', amountCents: 95600 },
  ];
  return (overrides.length ? overrides : defaults).map((e, i) => ({ id: `le${i}`, orderId, ...e }));
}

const mockRedis = {
  client: { keys: jest.fn().mockResolvedValue([]) },
};

describe('ReconciliationService', () => {
  let service: ReconciliationService;
  let mockPrisma: {
    order: {
      findMany: jest.Mock;
      count: jest.Mock;
      aggregate: jest.Mock;
    };
    ledgerEntry: {
      findMany: jest.Mock;
    };
    refund: {
      aggregate: jest.Mock;
    };
  };

  beforeEach(async () => {
    mockPrisma = {
      order: {
        findMany: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
        aggregate: jest.fn().mockResolvedValue({ _sum: { amountCents: 0, platformFeeCents: 0, feeCents: 0, organizerNetCents: 0 } }),
      },
      ledgerEntry: { findMany: jest.fn() },
      refund: { aggregate: jest.fn().mockResolvedValue({ _sum: { amountCents: 0 } }) },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReconciliationService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: RedisService, useValue: mockRedis },
      ],
    }).compile();
    service = module.get(ReconciliationService);
  });

  describe('reconcile', () => {
    it('returns CLEAN when all orders have correct ledger entries', async () => {
      mockPrisma.order.findMany.mockResolvedValueOnce([makeOrder()]);
      mockPrisma.ledgerEntry.findMany
        .mockResolvedValueOnce(makeLedgerEntries())  // per-order entries
        .mockResolvedValueOnce([{ orderId: 'order-1' }]); // orphan check

      const result = await service.reconcile(PERIOD_START, PERIOD_END);

      expect(result.status).toBe('CLEAN');
      expect(result.mismatches).toHaveLength(0);
      expect(result.totalOrdersPaid).toBe(1);
      expect(result.totalGrossCents).toBe(100000);
      expect(result.totalPlatformFeesCents).toBe(1000);
    });

    it('detects missing TICKET_SALE_GROSS ledger entry', async () => {
      mockPrisma.order.findMany.mockResolvedValueOnce([makeOrder()]);
      mockPrisma.ledgerEntry.findMany
        .mockResolvedValueOnce(makeLedgerEntries('order-1', [
          // Missing TICKET_SALE_GROSS
          { type: 'GATEWAY_FEE_DEBIT', amountCents: 3400 },
          { type: 'PLATFORM_FEE_DEBIT', amountCents: 1000 },
          { type: 'ORGANIZER_CREDIT', amountCents: 95600 },
        ]))
        .mockResolvedValueOnce([]);

      const result = await service.reconcile(PERIOD_START, PERIOD_END);

      expect(result.status).toBe('MISMATCHES_FOUND');
      expect(result.mismatches.some((m) => m.issue.includes('TICKET_SALE_GROSS'))).toBe(true);
    });

    it('detects PLATFORM_FEE_DEBIT amount mismatch', async () => {
      mockPrisma.order.findMany.mockResolvedValueOnce([makeOrder({ platformFeeCents: 1000 })]);
      mockPrisma.ledgerEntry.findMany
        .mockResolvedValueOnce(makeLedgerEntries('order-1', [
          { type: 'TICKET_SALE_GROSS', amountCents: 100000 },
          { type: 'GATEWAY_FEE_DEBIT', amountCents: 3400 },
          { type: 'PLATFORM_FEE_DEBIT', amountCents: 999 }, // wrong amount
          { type: 'ORGANIZER_CREDIT', amountCents: 95601 },
        ]))
        .mockResolvedValueOnce([]);

      const result = await service.reconcile(PERIOD_START, PERIOD_END);

      expect(result.status).toBe('MISMATCHES_FOUND');
      const mismatch = result.mismatches.find((m) => m.issue.includes('PLATFORM_FEE_DEBIT amount'));
      expect(mismatch).toBeDefined();
      expect(mismatch!.expectedCents).toBe(1000);
      expect(mismatch!.actualCents).toBe(999);
    });

    it('detects duplicate PLATFORM_FEE_DEBIT entries', async () => {
      mockPrisma.order.findMany.mockResolvedValueOnce([makeOrder()]);
      mockPrisma.ledgerEntry.findMany
        .mockResolvedValueOnce(makeLedgerEntries('order-1', [
          { type: 'TICKET_SALE_GROSS', amountCents: 100000 },
          { type: 'GATEWAY_FEE_DEBIT', amountCents: 3400 },
          { type: 'PLATFORM_FEE_DEBIT', amountCents: 1000 },
          { type: 'PLATFORM_FEE_DEBIT', amountCents: 1000 }, // duplicate!
          { type: 'ORGANIZER_CREDIT', amountCents: 95600 },
        ]))
        .mockResolvedValueOnce([]);

      const result = await service.reconcile(PERIOD_START, PERIOD_END);

      expect(result.status).toBe('MISMATCHES_FOUND');
      expect(result.mismatches.some((m) => m.issue.includes('Duplicate PLATFORM_FEE_DEBIT'))).toBe(true);
    });

    it('detects orphaned ledger entries (entry for non-PAID order)', async () => {
      mockPrisma.order.findMany.mockResolvedValueOnce([]); // no paid orders
      // With no paid orders, no per-order ledgerEntry.findMany calls happen
      // Only the orphan check findMany is called
      mockPrisma.ledgerEntry.findMany.mockResolvedValueOnce([{ orderId: 'ghost-order-1' }]);

      const result = await service.reconcile(PERIOD_START, PERIOD_END);

      expect(result.status).toBe('MISMATCHES_FOUND');
      expect(result.mismatches.some((m) => m.issue.includes('non-PAID order'))).toBe(true);
    });

    it('skips ledger checks for platform-owned orders (null organizationId)', async () => {
      mockPrisma.order.findMany.mockResolvedValueOnce([makeOrder({ organizationId: null })]);
      mockPrisma.ledgerEntry.findMany.mockResolvedValueOnce([]); // orphan check only

      const result = await service.reconcile(PERIOD_START, PERIOD_END);

      expect(result.status).toBe('CLEAN');
      expect(result.mismatches).toHaveLength(0);
    });

    it('returns correct totals across multiple orders', async () => {
      mockPrisma.order.findMany.mockResolvedValueOnce([
        makeOrder({ id: 'o1', amountCents: 100000, platformFeeCents: 1000, feeCents: 3400, organizerNetCents: 95600 }),
        makeOrder({ id: 'o2', amountCents: 50000, platformFeeCents: 500, feeCents: 1700, organizerNetCents: 47800 }),
      ]);
      mockPrisma.ledgerEntry.findMany
        .mockResolvedValueOnce(makeLedgerEntries('o1'))
        .mockResolvedValueOnce(makeLedgerEntries('o2', [
          { type: 'TICKET_SALE_GROSS', amountCents: 50000 },
          { type: 'GATEWAY_FEE_DEBIT', amountCents: 1700 },
          { type: 'PLATFORM_FEE_DEBIT', amountCents: 500 },
          { type: 'ORGANIZER_CREDIT', amountCents: 47800 },
        ]))
        .mockResolvedValueOnce([]);

      const result = await service.reconcile(PERIOD_START, PERIOD_END);

      expect(result.totalOrdersPaid).toBe(2);
      expect(result.totalGrossCents).toBe(150000);
      expect(result.totalPlatformFeesCents).toBe(1500);
      expect(result.totalGatewayFeesCents).toBe(5100);
      expect(result.totalOrganizerNetCents).toBe(143400);
    });
  });

  describe('reconcileOrder', () => {
    it('reports issues for non-PAID order', async () => {
      mockPrisma.order.findMany = jest.fn();
      (mockPrisma.order as unknown as { findUnique: jest.Mock }).findUnique =
        jest.fn().mockResolvedValue({ id: 'o1', status: 'PENDING', organizationId: 'org-1' });

      const result = await service.reconcileOrder('o1');
      expect(result.issues.some((i) => i.includes('PENDING'))).toBe(true);
    });
  });
});
