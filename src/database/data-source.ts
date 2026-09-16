import 'dotenv/config';
import { existsSync } from 'fs';
import { DataSource, DataSourceOptions } from 'typeorm';
import { SeederOptions } from 'typeorm-extension';

const inContainer = existsSync('/.dockerenv');

if (!process.env.DB_PASSWORD) {
  throw new Error('DB env not found — is .env present at the project root?');
}

const options: DataSourceOptions & SeederOptions = {
  type: 'postgres',
  host: inContainer ? process.env.DB_HOST : 'localhost',
  port: parseInt(process.env.DB_PORT ?? '5432', 10),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
  entities: ['src/**/*.entity.ts'],
  migrations: ['src/database/migrations/*.ts'],
  seeds: ['src/database/seeds/*.seeder.ts'],
};

export default new DataSource(options);
