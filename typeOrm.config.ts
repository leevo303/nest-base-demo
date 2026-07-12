import { DataSource, DataSourceOptions } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { config } from 'dotenv';
import * as path from 'path';

config();

const configService = new ConfigService();

export const dataSourceOptions = {
  type: 'postgres',
  host: configService.get('DATABASE_HOST'),
  port: configService.get('DATABASE_PORT'),
  username: configService.get('DATABASE_USER'),
  password: configService.get('DATABASE_PASSWORD'),
  database: configService.get('DATABASE_NAME'),
  synchronize: false,
  logging: configService.get('DB_LOGGING') === 'true',
  entities: [path.resolve(__dirname, './src/modules/**/*.entity{.ts,.js}')],
  migrations: [
    path.resolve(__dirname, './src/database/migrations/**/*{.ts,.js}'),
  ],
};

export default new DataSource(dataSourceOptions as DataSourceOptions);
