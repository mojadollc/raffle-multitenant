import { Module } from '@nestjs/common';
import { PrismaModule } from '../common/prisma.module';
import { WebhookStoreService } from './webhook-store.service';

@Module({
  imports: [PrismaModule],
  providers: [WebhookStoreService],
  exports: [WebhookStoreService],
})
export class WebhookStoreModule {}
