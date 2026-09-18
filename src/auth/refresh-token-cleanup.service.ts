import { Inject, Injectable, Logger } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import authConfig from '../config/auth.config';
import { env } from '../config/env.schema';
import { RefreshToken } from './entities/refresh-token.entity';

@Injectable()
export class RefreshTokenCleanupService {
  private readonly logger = new Logger(RefreshTokenCleanupService.name);

  constructor(
    @InjectRepository(RefreshToken)
    private readonly refreshTokenRepo: Repository<RefreshToken>,
    @Inject(authConfig.KEY)
    private readonly auth: ConfigType<typeof authConfig>,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_3AM, { timeZone: env().APP_TIMEZONE })
  async cleanup(): Promise<number> {
    const days = this.auth.retentionDays;
    const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const result = await this.refreshTokenRepo
      .createQueryBuilder()
      .delete()
      .where('created_at < :cutoff', { cutoff })
      .andWhere('(revoked_at IS NOT NULL OR expires_at < now())')
      .execute();

    const deleted = result.affected ?? 0;
    this.logger.log(`Refresh-token cleanup: ${deleted} row(s) deleted`);
    return deleted;
  }
}
