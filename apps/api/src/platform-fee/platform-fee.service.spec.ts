import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { PlatformFeeService } from './platform-fee.service';
import { PrismaService } from '../common/prisma.service';
import { AuditService } from '../admin/audit.service';

const mockConfig = { rateBps: 100, minFeeCents: 0, maxFeeCents: null, description: 'Default 1%' };

const mockPrisma = {
  platformFeeConfig: {
    findFirst: jest.fn().mockResolvedValue({ rateBps: 100, minFeeCents: 0, maxFeeCents: null, description: 'Default 1%' }),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    create: jest.fn().mockImplementation((args: { data: unknown }) => Promise.resolve({ id: 'cfg1', ...(args.data as object) })),
    findMany: jest.fn().mockResolvedValue([mockConfig]),
  },
  organization: {
    findUnique: jest.fn().mockResolvedValue({ platformFeeRateBps: null }),
    update: jest.fn().mockResolvedValue({}),
  },
  ledgerEntry: {
    aggregate: jest.fn().mockResolvedValue({ _sum: { amountCents: 50000 }, _count: 5 }),
    groupBy: jest.fn().mockResolvedValue([]),
    findMany: jest.fn().mockResolvedValue([]),
  },
};

const mockAudit = { log: jest.fn().mockResolvedValue({}) };

describe('PlatformFeeService', () => {
  let service: PlatformFeeService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlatformFeeService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AuditService, useValue: mockAudit },
      ],
    }).compile();
    service = module.get(PlatformFeeService);
  });

  describe('calculate', () => {
    it('calculates 1% platform fee on ticket price only', async () => {
      const result = await service.calculate(10000, 500, null);
      expect(result.grossCents).toBe(10000);
      expect(result.platformFeeCents).toBe(100);   // 1% of 10000
      expect(result.gatewayFeeCents).toBe(500);
      expect(result.organizerNetCents).toBe(9400);  // 10000 - 100 - 500
      expect(result.feeRateBps).toBe(100);
    });

    it('applies minimum fee when calculated fee is below minimum', async () => {
      mockPrisma.platformFeeConfig.findFirst.mockResolvedValueOnce({
        ...mockConfig, minFeeCents: 200,
      });
      const result = await service.calculate(5000, 0, null); // 1% = 50, but min is 200
      expect(result.platformFeeCents).toBe(200);
      expect(result.organizerNetCents).toBe(4800);
    });

    it('applies maximum fee cap', async () => {
      mockPrisma.platformFeeConfig.findFirst.mockResolvedValueOnce({
        ...mockConfig, maxFeeCents: 50,
      });
      const result = await service.calculate(10000, 0, null); // 1% = 100, but max is 50
      expect(result.platformFeeCents).toBe(50);
      expect(result.organizerNetCents).toBe(9950);
    });

    it('uses org-level fee override when set', async () => {
      mockPrisma.organization.findUnique.mockResolvedValueOnce({ platformFeeRateBps: 50 }); // 0.5%
      const result = await service.calculate(10000, 0, 'org-1');
      expect(result.platformFeeCents).toBe(50);   // 0.5% of 10000
      expect(result.feeRateBps).toBe(50);
    });

    it('falls back to global rate when org has no override', async () => {
      mockPrisma.organization.findUnique.mockResolvedValueOnce({ platformFeeRateBps: null });
      const result = await service.calculate(10000, 0, 'org-1');
      expect(result.platformFeeCents).toBe(100);  // global 1%
    });

    it('organizer net is never negative', async () => {
      // Extreme case: gateway fee exceeds ticket price
      const result = await service.calculate(100, 200, null);
      expect(result.organizerNetCents).toBe(0);
    });

    it('calculates correctly for zero fee rate (0bps)', async () => {
      mockPrisma.platformFeeConfig.findFirst.mockResolvedValueOnce({ ...mockConfig, rateBps: 0 });
      const result = await service.calculate(10000, 0, null);
      expect(result.platformFeeCents).toBe(0);
      expect(result.organizerNetCents).toBe(10000);
    });
  });

  describe('setConfig', () => {
    it('creates new active config and deactivates old ones', async () => {
      const ctx = { adminId: 'admin-1' };
      await service.setConfig(150, 0, null, '1.5% test', ctx);
      expect(mockPrisma.platformFeeConfig.updateMany).toHaveBeenCalledWith({
        where: { isActive: true }, data: { isActive: false },
      });
      expect(mockPrisma.platformFeeConfig.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ rateBps: 150, isActive: true }) }),
      );
      expect(mockAudit.log).toHaveBeenCalledWith(
        ctx, 'FEE_CONFIG_UPDATED', 'PlatformFeeConfig', expect.any(String),
        null, expect.objectContaining({ rateBps: 150 }),
      );
    });

    it('rejects rateBps above 5000', async () => {
      await expect(service.setConfig(5001, 0, null, '', { adminId: 'a' }))
        .rejects.toThrow(BadRequestException);
    });

    it('rejects negative rateBps', async () => {
      await expect(service.setConfig(-1, 0, null, '', { adminId: 'a' }))
        .rejects.toThrow(BadRequestException);
    });
  });

  describe('setOrgFeeOverride', () => {
    it('sets org-level fee override', async () => {
      mockPrisma.organization.findUnique.mockResolvedValueOnce({ id: 'org-1', platformFeeRateBps: 100 });
      await service.setOrgFeeOverride('org-1', 50, { adminId: 'admin-1' });
      expect(mockPrisma.organization.update).toHaveBeenCalledWith({
        where: { id: 'org-1' }, data: { platformFeeRateBps: 50 },
      });
    });

    it('clears org override when null passed', async () => {
      mockPrisma.organization.findUnique.mockResolvedValueOnce({ id: 'org-1', platformFeeRateBps: 50 });
      const result = await service.setOrgFeeOverride('org-1', null, { adminId: 'admin-1' });
      expect(result.message).toContain('cleared');
    });

    it('rejects invalid rateBps for org override', async () => {
      mockPrisma.organization.findUnique.mockResolvedValueOnce({ id: 'org-1', platformFeeRateBps: 100 });
      await expect(service.setOrgFeeOverride('org-1', 9999, { adminId: 'a' }))
        .rejects.toThrow(BadRequestException);
    });
  });

  describe('getRevenueSummary', () => {
    it('returns total revenue and transaction count', async () => {
      const result = await service.getRevenueSummary();
      expect(result.totalRevenueCents).toBe(50000);
      expect(result.transactionCount).toBe(5);
    });
  });
});
