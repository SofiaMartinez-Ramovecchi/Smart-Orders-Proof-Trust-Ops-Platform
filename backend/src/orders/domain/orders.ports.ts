import type { Order, OrderStatus } from './order.types';

export interface OrdersRepository {
  findById(id: string): Promise<Order | undefined>;
  list(): Promise<Order[]>;
  nextNumber(orgId: string): Promise<number>;
  save(order: Order): Promise<Order>;
}

/**
 * Port to the source of truth (ADR-001: «the blockchain is the truth»).
 * Phase 2 uses an in-memory adapter; Phase 3 implements it with the Solana proxy program.
 * Returns the proof reference (transaction signature) of the recorded step.
 */
export interface BlockchainPort {
  recordTransition(order: Order, status: OrderStatus): Promise<string>;
}

export const ORDERS_REPOSITORY = Symbol('ORDERS_REPOSITORY');
export const BLOCKCHAIN_PORT = Symbol('BLOCKCHAIN_PORT');
