import { registerAs } from '@nestjs/config';
import type { JwtSignOptions } from '@nestjs/jwt';
import { env } from './env.schema';

export default registerAs('auth', () => {
  const config = env();
  return {
    accessSecret: config.JWT_ACCESS_SECRET,
    refreshSecret: config.JWT_REFRESH_SECRET,
    accessTtl: config.ACCESS_TOKEN_TTL as JwtSignOptions['expiresIn'],
    refreshTtl: config.REFRESH_TOKEN_TTL as JwtSignOptions['expiresIn'],
    retentionDays: config.REFRESH_TOKEN_RETENTION_DAYS,
  };
});
