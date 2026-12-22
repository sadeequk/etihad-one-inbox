import { NestFactory } from '@nestjs/core';
import { Logger, type INestApplication } from '@nestjs/common';
import { AppModule } from './app.module.js';
import { config } from './config.js';
import { migrate, seed } from './db/seed.js';

const log = new Logger('Bootstrap');

export async function createApp(): Promise<INestApplication> {
  await migrate();
  if (await seed()) log.log('Seeded demo data (empty database).');

  const app = await NestFactory.create(AppModule, { bodyParser: true, logger: ['log', 'warn', 'error'] });
  app.enableCors({ origin: config.corsOrigin === '*' ? true : config.corsOrigin.split(',') });
  return app;
}
