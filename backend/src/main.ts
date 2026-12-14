import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

const DEFAULT_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'https://smart-orders-proof-trust-ops-platfo.vercel.app',
];

export function corsOrigins(env = process.env.CORS_ORIGINS) {
  const list = env
    ? env.split(',').map((s) => s.trim()).filter(Boolean)
    : DEFAULT_ORIGINS;
  // Browsers send the Origin without a trailing slash.
  return list.map((o) => o.replace(/\/+$/, ''));
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors({ origin: corsOrigins(), credentials: true });
  const port = process.env.PORT ?? 4000;
  await app.listen(port);
}
bootstrap();
