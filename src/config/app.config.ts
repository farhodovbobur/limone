import { registerAs } from '@nestjs/config';
import { env } from './env.schema';

export default registerAs('app', () => {
  const config = env();
  return {
    nodeEnv: config.NODE_ENV,
    port: config.PORT,
    timezone: config.APP_TIMEZONE,
  };
});
