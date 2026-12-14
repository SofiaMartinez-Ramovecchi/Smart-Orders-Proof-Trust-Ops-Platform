import { Module } from '@nestjs/common';
import { BLOCKCHAIN_PORT, ORDERS_REPOSITORY } from '@/orders/domain';
import { InMemoryOrdersRepository } from './infrastructure/in-memory.orders.repository';
import { InMemoryBlockchainAdapter } from './infrastructure/in-memory.blockchain.adapter';
import { OrdersService } from './orders.service';
import { OrdersController } from './http/orders.controller';

@Module({
  controllers: [OrdersController],
  providers: [
    { provide: ORDERS_REPOSITORY, useClass: InMemoryOrdersRepository },
    { provide: BLOCKCHAIN_PORT, useClass: InMemoryBlockchainAdapter },
    OrdersService,
  ],
})
export class OrdersModule {}
