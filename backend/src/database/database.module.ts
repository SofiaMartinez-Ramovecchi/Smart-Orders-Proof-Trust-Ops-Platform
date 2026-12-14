import { Global, Inject, Logger, Module, OnApplicationShutdown, OnModuleInit, Optional } from '@nestjs/common';
import type { Pool } from 'pg';
import { createPool, databaseUrl, migrate, PG_POOL } from './database';

/**
 * Provides the PostgreSQL pool (or `null` when DATABASE_URL is not set) and migrates on boot.
 * Repositories pick their implementation from it, so the app runs the same with or without a DB.
 */
@Global()
@Module({
  providers: [{ provide: PG_POOL, useFactory: () => { const url = databaseUrl(); return url ? createPool(url) : null; } }],
  exports: [PG_POOL],
})
export class DatabaseModule implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger('Database');

  constructor(@Optional() @Inject(PG_POOL) private readonly pool: Pool | null) {}

  async onModuleInit() {
    if (!this.pool) {
      if (process.env.NODE_ENV === 'production') {
        this.logger.warn('DATABASE_URL no está configurada: los datos se guardan en memoria y se pierden al reiniciar.');
      }
      return;
    }
    const applied = await migrate(this.pool);
    this.logger.log(applied.length ? `Migraciones aplicadas: ${applied.join(', ')}` : 'Base de datos al día.');
  }

  async onApplicationShutdown() {
    await this.pool?.end();
  }
}
