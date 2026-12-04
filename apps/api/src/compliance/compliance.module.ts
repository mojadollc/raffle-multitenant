import { Module } from '@nestjs/common';
import { PrismaModule } from '../common/prisma.module';
import { AdminModule } from '../admin/admin.module';
import { AlertsModule } from '../alerts/alerts.module';
import { KycService } from './kyc.service';
import { PermitService } from './permit.service';
import { DisputeService } from './dispute.service';

@Module({
  imports: [PrismaModule, AdminModule, AlertsModule],
  providers: [KycService, PermitService, DisputeService],
  exports: [KycService, PermitService, DisputeService],
})
export class ComplianceModule {}
