import { Test, TestingModule } from '@nestjs/testing';
import { LedgerService } from './ledger.service';
import { PrismaService } from '../common/prisma.service';

const ORG = 'org-1';

function makeFees(overrides: Partial<{ grossCents: number; platformFeeCents: number; gatewayFeeCents: number; organizerNetCents: number; feeRateBps: number }> = {}) {
  return {
    grossCents: 10000,
    platformFeeCents: 100,
    gatewayFeeCents: 500,
    organizerNetCents: 9400,
    feeRateBps: 100,
    isExempt: false,
    ...overrides,
  };
}

function makeEntries(overrides: Array<{ type: string; amountCents: number }>) {
  return overrides.map((e, i) => ({ id: `e${i}`, ...e }));
}

const mockPrisma = {
  ledgerEntry: {
    findMany: jest.fn(),
    findFirst: jest.fn().mockResolvedValue(null), // default: no existing entry
    create: jest.fn().mockImplementation((args: { data: unknown }) => Promise.resolve({ id: 'le1', ...(args.data as object) })),
  },
  $transaction: jest.fn().mockImplementation((ops: unknown[]) => Promise.all(ops)),
};

describe('LedgerService', () => {
  let service: LedgerService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LedgerService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(LedgerService);
  });

  describe('getBalance', () => {
    it('computes available balance correctly from ledger entries', async () => {
      mockPrisma.ledgerEntry.findMany.mockResolvedValueOnce(makeEntries([
        { type: 'TICKET_SALE_GROSS', amountCents: 100000 },
        { type: 'GATEWAY_FEE_DEBIT', amountCents: 3900 },
        { type: 'PLATFORM_FEE_DEBIT', amountCents: 1000 },
        { type: 'ORGANIZER_CREDIT', amountCents: 95100 },
      ]));

      const balance = await service.getBalance(ORG);
      expect(balance.grossCents).toBe(100000);
      expect(balance.platformFeesCents).toBe(1000);
      expect(balance.gatewayFeesCents).toBe(3900);
      // available = 100000 - 1000 - 3900 - 0 (refunds) - 0 (settled) = 95100
      expect(balance.availableCents).toBe(95100);
    });

    it('deducts refunds from available balance', async () => {
      mockPrisma.ledgerEntry.findMany.mockResolvedValueOnce(makeEntries([
        { type: 'TICKET_SALE_GROSS', amountCents: 100000 },
        { type: 'GATEWAY_FEE_DEBIT', amountCents: 3900 },
        { type: 'PLATFORM_FEE_DEBIT', amountCents: 1000 },
        { type: 'REFUND_DEBIT', amountCents: 95100 },
      ]));

      const balance = await service.getBalance(ORG);
      expect(balance.availableCents).toBe(0);
      expect(balance.refundedCents).toBe(95100);
    });

    it('deducts settled amounts from available balance', async () => {
      mockPrisma.ledgerEntry.findMany.mockResolvedValueOnce(makeEntries([
        { type: 'TICKET_SALE_GROSS', amountCents: 100000 },
        { type: 'GATEWAY_FEE_DEBIT', amountCents: 3900 },
        { type: 'PLATFORM_FEE_DEBIT', amountCents: 1000 },
        { type: 'SETTLEMENT_DEBIT', amountCents: 50000 },
      ]));

      const balance = await service.getBalance(ORG);
      expect(balance.settledCents).toBe(50000);
      expect(balance.availableCents).toBe(45100); // 100000 - 1000 - 3900 - 50000
    });

    it('reverses platform fee on refund', async () => {
      // gross=10000, platform=100, gateway=500, refund=9400
      // reversals cancel out fees: netPlatform=0, netGateway=0
      // available = 10000 - 0 - 0 - 9400 = 600
      mockPrisma.ledgerEntry.findMany.mockResolvedValueOnce(makeEntries([
        { type: 'TICKET_SALE_GROSS', amountCents: 10000 },
        { type: 'PLATFORM_FEE_DEBIT', amountCents: 100 },
        { type: 'GATEWAY_FEE_DEBIT', amountCents: 500 },
        { type: 'PLATFORM_FEE_REVERSAL', amountCents: 100 },
        { type: 'GATEWAY_FEE_REVERSAL', amountCents: 500 },
        { type: 'REFUND_DEBIT', amountCents: 9400 },
      ]));

      const balance = await service.getBalance(ORG);
      expect(balance.platformFeesCents).toBe(0);  // 100 - 100 reversal
      expect(balance.gatewayFeesCents).toBe(0);   // 500 - 500 reversal
      // available = gross(10000) - netPlatform(0) - netGateway(0) - refund(9400) = 600
      expect(balance.availableCents).toBe(600);
    });

    it('available balance is never negative', async () => {
      mockPrisma.ledgerEntry.findMany.mockResolvedValueOnce(makeEntries([
        { type: 'REFUND_DEBIT', amountCents: 99999 }, // more refunds than gross
      ]));
      const balance = await service.getBalance(ORG);
      expect(balance.availableCents).toBe(0);
    });

    it('returns zero balance for org with no entries', async () => {
      mockPrisma.ledgerEntry.findMany.mockResolvedValueOnce([]);
      const balance = await service.getBalance(ORG);
      expect(balance.grossCents).toBe(0);
      expect(balance.availableCents).toBe(0);
    });
  });

  describe('recordPayment', () => {
    it('writes 4 ledger entries for org-owned raffle', async () => {
      mockPrisma.ledgerEntry.findFirst = jest.fn().mockResolvedValue(null); // no existing entry
      const fees = makeFees();
      await service.recordPayment('order-1', ORG, fees, 'prov-ref');
      expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
      const calls = (mockPrisma.$transaction.mock.calls[0][0] as unknown[]);
      expect(calls).toHaveLength(4);
    });

    it('skips ledger write for platform-owned raffle (null orgId)', async () => {
      const fees = makeFees();
      await service.recordPayment('order-1', null, fees, 'prov-ref');
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('skips duplicate write when TICKET_SALE_GROSS entry already exists (idempotency)', async () => {
      mockPrisma.ledgerEntry.findFirst = jest.fn().mockResolvedValue({ id: 'existing-entry' });
      const fees = makeFees();
      await service.recordPayment('order-1', ORG, fees, 'prov-ref');
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });
  });

  describe('recordRefund', () => {
    it('writes 3 reversal entries for org-owned raffle', async () => {
      mockPrisma.ledgerEntry.findFirst = jest.fn().mockResolvedValue(null);
      const fees = makeFees();
      await service.recordRefund('order-1', ORG, fees, 'prov-ref');
      expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
      const calls = (mockPrisma.$transaction.mock.calls[0][0] as unknown[]);
      expect(calls).toHaveLength(3);
    });

    it('skips for platform-owned raffle', async () => {
      const fees = makeFees();
      await service.recordRefund('order-1', null, fees, 'prov-ref');
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('skips duplicate refund write (idempotency)', async () => {
      mockPrisma.ledgerEntry.findFirst = jest.fn().mockResolvedValue({ id: 'existing-refund' });
      const fees = makeFees();
      await service.recordRefund('order-1', ORG, fees, 'prov-ref');
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });
  });

  describe('recordSettlement', () => {
    it('creates a SETTLEMENT_DEBIT entry', async () => {
      await service.recordSettlement('settlement-1', ORG, 50000);
      expect(mockPrisma.ledgerEntry.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ type: 'SETTLEMENT_DEBIT', amountCents: 50000 }),
        }),
      );
    });
  });
});
