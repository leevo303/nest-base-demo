import {
  BadRequestException,
  Module,
  ValidationError,
  ValidationPipe,
} from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_PIPE } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import * as Joi from 'joi';

import { DatabaseModule } from './database.module';
import { AuthModule } from './auth/auth.module';
import { UserModule } from './user/user.module';
import { HealthModule } from './health/health.module';
import { ExercisesModule } from './exercises/exercises.module';
import { WorkoutEntriesModule } from './workout-entries/workout-entries.module';
import { PersonalRecordsModule } from './personal-records/personal-records.module';
import { ExceptionFilter } from 'core/filters/exception.filter';
import { TrimPipe } from 'core/pipes/trim.pipe';
import { UnitsModule } from 'core/units/units.module';

@Module({
  imports: [
    AuthModule,
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: Joi.object({
        NODE_ENV: Joi.string()
          .valid('development', 'production', 'test')
          .default('development'),
        PORT: Joi.number().default(3000),
        API_DOC_STATUS: Joi.string().valid('public', 'private').optional(),
        DATABASE_HOST: Joi.string().required(),
        DATABASE_PORT: Joi.number().required(),
        DATABASE_USER: Joi.string().required(),
        DATABASE_PASSWORD: Joi.string().required(),
        DATABASE_NAME: Joi.string().required(),
        DB_LOGGING: Joi.boolean().default(false),
        JWT_SECRET: Joi.string().min(32).required(),
        JWT_AUTH_IN: Joi.string().required(),
        JWT_REFRESH_IN: Joi.string().required(),
        CORS_ORIGIN: Joi.string().allow('').optional(),
        SEED_ADMIN_PASSWORD: Joi.string().allow('').optional(),
      }),
      validationOptions: { abortEarly: false },
    }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 60 }]),
    DatabaseModule,
    UnitsModule,
    HealthModule,
    UserModule,
    ExercisesModule,
    WorkoutEntriesModule,
    PersonalRecordsModule,
  ],
  controllers: [],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_FILTER, useClass: ExceptionFilter },
    { provide: APP_PIPE, useClass: TrimPipe },
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
        transformOptions: {
          exposeDefaultValues: true,
          enableImplicitConversion: true,
        },
        exceptionFactory: (validationErrors: ValidationError[] = []) => {
          return new BadRequestException(validationErrors);
        },
      }),
    },
  ],
})
export class AppModule {}
