import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  allowedActions,
  applyAction,
  BLOCKCHAIN_PORT,
  canSee,
  InvalidStateError,
  NotPartyError,
  ORDERS_REPOSITORY,
  ACTIONS,
  UnknownActionError,
  type Actor,
  type BlockchainPort,
  type Order,
  type OrdersRepository,
} from '@/orders/domain';
import { ORGANIZATION_REPOSITORY, USER_REPOSITORY, type OrganizationRepository, type User, type UserRepository } from '@/accounts/domain';
import { KEY_STEPS, planRules } from '@/common/plans';
import { badRequest, conflict, forbidden, notFound } from '@/common/api-error';

const actorOf = (u: User): Actor => ({ id: u.id, roles: u.roles, orgId: u.orgId });

@Injectable()
export class OrdersService {
  constructor(
    @Inject(ORDERS_REPOSITORY) private readonly orders: OrdersRepository,
    @Inject(BLOCKCHAIN_PORT) private readonly chain: BlockchainPort,
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(ORGANIZATION_REPOSITORY) private readonly orgs: OrganizationRepository,
  ) {}

  /** «Uno» and «Mini» seal only payment and receipt; the other steps are stored, not sealed. */
  private async seals(order: Order, status: Order['status']) {
    const plan = planRules((await this.orgs.findById(order.orgId))?.planId);
    return plan.sealing === 'completo' || KEY_STEPS.includes(status);
  }

  /** Public shape (contract): no orgId, plus per-actor HATEOAS links. */
  present(order: Order, actor: Actor) {
    const { orgId: _orgId, ...rest } = order;
    const _links: Record<string, { href: string; method: 'GET' | 'POST'; title?: string }> = {
      self: { href: `/orders/${order.id}`, method: 'GET' },
    };
    for (const rel of allowedActions(order, actor)) {
      _links[rel] = { href: `/orders/${order.id}/${rel}`, method: 'POST', title: ACTIONS[rel].title };
    }
    return { ...rest, _links };
  }

  async list(user: User) {
    const actor = actorOf(user);
    return (await this.orders.list())
      .filter((o) => canSee(o, actor))
      .sort((a, b) => b.timestamps.createdAt.localeCompare(a.timestamps.createdAt))
      .map((o) => this.present(o, actor));
  }

  private async visible(user: User, id: string) {
    const o = await this.orders.findById(id);
    if (!o || !canSee(o, actorOf(user))) throw notFound('No encontramos ese pedido.');
    return o;
  }

  async get(user: User, id: string) {
    return this.present(await this.visible(user, id), actorOf(user));
  }

  async create(user: User, input: { title?: unknown; details?: unknown; amount?: unknown; finance?: unknown; logistics?: unknown }) {
    if (!user.roles.includes('customer')) throw forbidden('Solo un cliente puede hacer pedidos.');
    if (!user.orgId) throw forbidden('Tu cuenta no pertenece a una empresa todavía.');

    const title = typeof input.title === 'string' ? input.title.trim() : '';
    if (!title || title.length > 100) throw badRequest('TITLE_INVALID', 'Escribí qué querés pedir (hasta 100 letras).');
    const details = typeof input.details === 'string' ? input.details.trim() : '';
    if (details.length > 280) throw badRequest('DETAILS_TOO_LONG', 'La descripción es demasiado larga (máximo 280 letras).');
    const amount = typeof input.amount === 'number' ? input.amount : Number(input.amount);
    if (!Number.isFinite(amount) || amount <= 0) throw badRequest('AMOUNT_INVALID', 'El monto tiene que ser mayor a cero.');

    const member = async (id: unknown, role: 'finance' | 'logistics') => {
      const u = typeof id === 'string' ? await this.users.findById(id) : undefined;
      if (!u || u.orgId !== user.orgId || u.status !== 'active' || !u.roles.includes(role)) return undefined;
      return { wallet: u.id, name: u.name };
    };
    const finance = await member(input.finance, 'finance');
    const logistics = await member(input.logistics, 'logistics');
    if (!finance || !logistics) throw badRequest('PARTIES_INVALID', 'Elegí quién cobra y quién envía.');

    let order: Order = {
      id: randomUUID(),
      orgId: user.orgId,
      number: await this.orders.nextNumber(user.orgId),
      title,
      details,
      amount: Math.round(amount * 100) / 100,
      status: 'Created',
      parties: { customer: { wallet: user.id, name: user.name }, finance, logistics },
      timestamps: { createdAt: new Date().toISOString() },
      proofs: {},
    };
    if (await this.seals(order, 'Created')) order.proofs.Created = await this.chain.recordTransition(order, 'Created');
    order = await this.orders.save(order);
    return this.present(order, actorOf(user));
  }

  async act(user: User, id: string, rel: string) {
    const actor = actorOf(user);
    const current = await this.visible(user, id);
    let next: Order;
    try {
      next = applyAction(current, rel, actor);
    } catch (e) {
      if (e instanceof UnknownActionError) throw notFound('Acción desconocida.');
      if (e instanceof NotPartyError) throw forbidden(e.message);
      if (e instanceof InvalidStateError) throw conflict('INVALID_STATE', e.message);
      throw e;
    }
    if (await this.seals(next, next.status)) {
      next.proofs = { ...next.proofs, [next.status]: await this.chain.recordTransition(next, next.status) };
    }
    const saved = await this.orders.save(next);
    return this.present(saved, actor);
  }
}

