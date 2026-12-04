import { Module } from '@nestjs/common';
import { PrismaModule } from '../common/prisma.module';
import { AdminModule } from '../admin/admin.module';
import { MetricsModule } from '../metrics/metrics.module';
import { AlertsModule } from '../alerts/alerts.module';
import { WebhookSignatureService } from './webhook-signature.service';
import { OrgDataIsolationGuard } from './org-isolation.guard';
import { DataRetentionService } from './data-retention.service';

@Module({
  imports: [PrismaModule, AdminModule, MetricsModule, AlertsModule],
  providers: [WebhookSignatureService, OrgDataIsolationGuard, DataRetentionService],
  exports: [WebhookSignatureService, OrgDataIsolationGuard, DataRetentionService],
})
export class SecurityModule {}
