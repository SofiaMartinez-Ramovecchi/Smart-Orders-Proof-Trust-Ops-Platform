import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AccountsModule } from '@/accounts/accounts.module';
import { AuthModule } from '@/auth/auth.module';
import { OrdersModule } from '@/orders/orders.module';
import { AuthGuard } from '@/auth/auth.guard';

@Module({
  imports: [AccountsModule, AuthModule, OrdersModule],
  providers: [{ provide: APP_GUARD, useClass: AuthGuard }],
})
export class AppModule {}
