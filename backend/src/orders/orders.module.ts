import { Module } from '@nestjs/common';
import { BLOCKCHAIN_PORT, ORDERS_REPOSITORY } from '@/orders/domain';
import { InMemoryOrdersRepository } from './infrastructure/in-memory.orders.repository';
import { PostgresOrdersRepository } from './infrastructure/postgres.orders.repository';
import { PG_POOL } from '@/database/database';
import type { Pool } from 'pg';
import { InMemoryBlockchainAdapter } from './infrastructure/in-memory.blockchain.adapter';
import { OrdersService } from './orders.service';
import { OrdersController } from './http/orders.controller';

@Module({
  controllers: [OrdersController],
  providers: [
    {
      provide: ORDERS_REPOSITORY,
      inject: [PG_POOL],
      useFactory: (db: Pool | null) => (db ? new PostgresOrdersRepository(db) : new InMemoryOrdersRepository()),
    },
    { provide: BLOCKCHAIN_PORT, useClass: InMemoryBlockchainAdapter },
    OrdersService,
  ],
})
export class OrdersModule {}
