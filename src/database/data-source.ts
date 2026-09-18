import { DataSource, DataSourceOptions } from 'typeorm';
import { SeederOptions } from 'typeorm-extension';
import { databaseOptions } from '../config/database.config';

const options: DataSourceOptions & SeederOptions = {
  ...databaseOptions(),
  entities: ['src/**/*.entity.ts'],
  migrations: ['src/database/migrations/*.ts'],
  seeds: ['src/database/seeds/*.seeder.ts'],
};

export default new DataSource(options);
