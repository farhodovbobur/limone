import { existsSync } from 'node:fs';
import { env } from './env.schema';

export function databaseOptions() {
  const config = env();
  const inContainer = existsSync('/.dockerenv');

  return {
    type: config.DB_CONNECTION,
    host: inContainer ? config.DB_HOST : 'localhost',
    port: config.DB_PORT,
    username: config.DB_USERNAME,
    password: config.DB_PASSWORD,
    database: config.DB_DATABASE,
  };
}
