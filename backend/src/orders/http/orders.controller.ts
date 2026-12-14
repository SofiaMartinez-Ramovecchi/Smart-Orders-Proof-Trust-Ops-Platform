import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { CurrentUser } from '@/auth/current-user.decorator';
import type { User } from '@/accounts/domain';
import { OrdersService } from '@/orders/orders.service';

@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  list(@CurrentUser() user: User) {
    return this.orders.list(user);
  }

  @Get(':id')
  get(@CurrentUser() user: User, @Param('id') id: string) {
    return this.orders.get(user, id);
  }

  @Post()
  @HttpCode(201)
  create(@CurrentUser() user: User, @Body() body: Record<string, unknown>) {
    return this.orders.create(user, body ?? {});
  }

  @Post(':id/:rel')
  @HttpCode(200)
  act(@CurrentUser() user: User, @Param('id') id: string, @Param('rel') rel: string) {
    return this.orders.act(user, id, rel);
  }
}
