import type { Order, OrdersRepository } from '@/orders/domain';

export class InMemoryOrdersRepository implements OrdersRepository {
  private readonly orders = new Map<string, Order>();
  private readonly counters = new Map<string, number>();

  async findById(id: string) {
    const o = this.orders.get(id);
    return o && structuredClone(o);
  }
  async list() {
    return [...this.orders.values()].map((o) => structuredClone(o));
  }
  async nextNumber(orgId: string) {
    const n = (this.counters.get(orgId) ?? 1000) + 1;
    this.counters.set(orgId, n);
    return n;
  }
  async save(order: Order) {
    this.orders.set(order.id, structuredClone(order));
    return structuredClone(order);
  }
}
