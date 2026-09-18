import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import appConfig from './app.config';
import authConfig from './auth.config';
import { databaseOptions } from './database.config';
import { parseEnv } from './env.schema';

describe('configuration wiring', () => {
  async function configService(): Promise<ConfigService> {
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          cache: true,
          load: [appConfig, authConfig],
          validate: parseEnv,
        }),
      ],
    }).compile();

    return moduleRef.get(ConfigService);
  }

  it('answers app.module with numbers where TypeORM expects numbers', async () => {
    const config = await configService();

    expect(typeof config.get('DB_PORT')).toBe('number');
    expect(typeof config.get('PORT')).toBe('number');
  });

  it('exposes the namespaced slices the modules inject', async () => {
    const config = await configService();

    expect(config.get('auth.retentionDays')).toEqual(expect.any(Number));
    expect(config.get('app.timezone')).toEqual(expect.any(String));
  });

  it('reads the same database out of the environment as the TypeORM CLI', async () => {
    const config = await configService();
    const cli = databaseOptions();

    expect(cli.port).toBe(config.get('DB_PORT'));
    expect(cli.database).toBe(config.get('DB_DATABASE'));
    expect(cli.username).toBe(config.get('DB_USERNAME'));
  });
});
