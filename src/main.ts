import { NestFactory } from '@nestjs/core';
import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { initializeTransactionalContext } from 'typeorm-transactional';
import helmet from 'helmet';
import { logger, morganMiddleware } from 'core/logger/index.logger';
import { AppModule } from 'modules/app.module';

class App {
  public app: INestApplication;
  public port: string | number;
  public env: string;

  constructor() {
    this.port = process.env.PORT || 3000;
    this.env = process.env.NODE_ENV || 'development';

    void this.initApp();
  }

  private async initApp() {
    initializeTransactionalContext();

    this.app = await NestFactory.create(AppModule, { rawBody: true });
    this.app.setGlobalPrefix('api');

    this.configApp();

    this.initAPIDocs();

    this.app.use(morganMiddleware);

    await this.listen();
  }

  private configApp() {
    this.app.use(helmet());

    const corsOrigin = process.env.CORS_ORIGIN;
    this.app.enableCors({
      origin: corsOrigin ? corsOrigin.split(',') : false,
      exposedHeaders: ['Content-Disposition'],
    });
  }

  private initAPIDocs() {
    if (process.env.API_DOC_STATUS !== 'public') {
      return;
    }

    const config = new DocumentBuilder()
      .setTitle('API Documentation')
      .addBearerAuth(
        { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        'x-access-token',
      )
      .setDescription('Auth + user management API')
      .setVersion('1.0')
      .build();
    const document = SwaggerModule.createDocument(this.app, config);
    SwaggerModule.setup('api-docs', this.app, document);
  }

  public async listen() {
    await this.app.listen(this.port, () => {
      logger.info(`🚀 App listening on the port ${this.port}`);
    });
  }
}

new App();
