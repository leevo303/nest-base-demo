import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule, TypeOrmModuleAsyncOptions } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { addTransactionalDataSource } from 'typeorm-transactional';
import { dataSourceOptions } from '../../typeOrm.config';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      dataSourceFactory: async (options) => {
        if (!options) {
          throw new Error('TypeORM Invalid options passed');
        }

        return addTransactionalDataSource(new DataSource(options));
      },
      useFactory: () => {
        return dataSourceOptions as TypeOrmModuleAsyncOptions;
      },
    }),
  ],
})
export class DatabaseModule {}
