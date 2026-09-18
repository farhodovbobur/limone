import { parseEnv } from './env.schema';

const complete = {
  NODE_ENV: 'test',
  PORT: '3000',
  APP_TIMEZONE: 'Asia/Tashkent',
  DB_CONNECTION: 'postgres',
  DB_HOST: 'postgres',
  DB_PORT: '5432',
  DB_DATABASE: 'limone',
  DB_USERNAME: 'root',
  DB_PASSWORD: 'root',
  JWT_ACCESS_SECRET: 'a'.repeat(64),
  JWT_REFRESH_SECRET: 'b'.repeat(64),
  ACCESS_TOKEN_TTL: '15m',
  REFRESH_TOKEN_TTL: '2h',
  REFRESH_TOKEN_RETENTION_DAYS: '30',
};

function without(key: keyof typeof complete): Record<string, unknown> {
  const rest: Record<string, unknown> = { ...complete };
  delete rest[key];
  return rest;
}

function messageOf(source: Record<string, unknown>): string {
  try {
    parseEnv(source);
  } catch (error) {
    return (error as Error).message;
  }
  return '';
}

describe('env schema', () => {
  it('hands the app numbers where the environment had strings', () => {
    const env = parseEnv(complete);

    expect(env.PORT).toBe(3000);
    expect(env.DB_PORT).toBe(5432);
    expect(env.REFRESH_TOKEN_RETENTION_DAYS).toBe(30);
  });

  it('falls back to the documented defaults', () => {
    const env = parseEnv({
      ...complete,
      NODE_ENV: undefined,
      PORT: undefined,
      DB_PORT: undefined,
      ACCESS_TOKEN_TTL: undefined,
      REFRESH_TOKEN_TTL: undefined,
      REFRESH_TOKEN_RETENTION_DAYS: undefined,
    });

    expect(env.NODE_ENV).toBe('development');
    expect(env.PORT).toBe(3000);
    expect(env.DB_PORT).toBe(5432);
    expect(env.ACCESS_TOKEN_TTL).toBe('15m');
    expect(env.REFRESH_TOKEN_TTL).toBe('2h');
    expect(env.REFRESH_TOKEN_RETENTION_DAYS).toBe(30);
  });

  it('refuses to start without a database password', () => {
    expect(messageOf(without('DB_PASSWORD'))).toContain('DB_PASSWORD');
  });

  it('refuses to start without a signing secret', () => {
    expect(messageOf(without('JWT_ACCESS_SECRET'))).toContain(
      'JWT_ACCESS_SECRET',
    );
  });

  it('names every problem at once instead of the first', () => {
    const message = messageOf({
      ...complete,
      DB_PORT: 'abc',
      NODE_ENV: 'staging',
    });

    expect(message).toContain('DB_PORT');
    expect(message).toContain('NODE_ENV');
  });

  it('refuses a driver this project has no client for', () => {
    expect(messageOf({ ...complete, DB_CONNECTION: 'mysql' })).toContain(
      'DB_CONNECTION',
    );
  });

  it('refuses a time zone the scheduler would crash on', () => {
    expect(messageOf({ ...complete, APP_TIMEZONE: 'Mars/Olympus' })).toContain(
      'APP_TIMEZONE',
    );
  });

  it('leaves the rest of the environment out of the config', () => {
    expect(parseEnv({ ...complete, PATH: '/usr/bin' })).not.toHaveProperty(
      'PATH',
    );
  });
});
