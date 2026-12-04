import { Module } from '@nestjs/common';
import { AlertsService } from './alerts.service';
import { MetricsModule } from '../metrics/metrics.module';

@Module({
  imports: [MetricsModule],
  providers: [AlertsService],
  exports: [AlertsService],
})
export class AlertsModule {}
