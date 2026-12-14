import { allowedActions, applyAction, canSee, InvalidStateError, NotPartyError, UnknownActionError, type Actor, type Order } from '@/orders/domain';

const customer: Actor = { id: 'c', roles: ['customer'], orgId: 'org' };
const finance: Actor = { id: 'f', roles: ['finance'], orgId: 'org' };
const logistics: Actor = { id: 'l', roles: ['logistics'], orgId: 'org' };
const manager: Actor = { id: 'm', roles: ['manager'], orgId: 'org' };
const legal: Actor = { id: 'p', roles: ['legal'], orgId: 'org' };
const outsider: Actor = { id: 'x', roles: ['manager', 'finance'], orgId: 'other' };

const order = (): Order => ({
  id: 'o1',
  orgId: 'org',
  number: 1001,
  title: 'Sillas',
  details: '',
  amount: 10,
  status: 'Created',
  parties: { customer: { wallet: 'c', name: 'C' }, finance: { wallet: 'f', name: 'F' }, logistics: { wallet: 'l', name: 'L' } },
  timestamps: { createdAt: new Date().toISOString() },
  proofs: {},
});

describe('Order workflow (mirrors lib.rs)', () => {
  it('walks Created → Paid → Shipping → Delivered → Received with the right party each time', () => {
    let o = order();
    expect(allowedActions(o, finance)).toEqual(['mark-paid']);
    o = applyAction(o, 'mark-paid', finance);
    expect(o.status).toBe('Paid');
    expect(o.timestamps.paidAt).toBeDefined();
    o = applyAction(o, 'mark-shipping', logistics);
    o = applyAction(o, 'mark-delivered', logistics);
    expect(allowedActions(o, customer)).toEqual(['mark-received']);
    o = applyAction(o, 'mark-received', customer);
    expect(o.status).toBe('Received');
    expect(allowedActions(o, customer)).toEqual([]);
  });

  it('rejects skipping steps (invalid state)', () => {
    expect(() => applyAction(order(), 'mark-shipping', logistics)).toThrow(InvalidStateError);
    expect(() => applyAction(order(), 'mark-received', customer)).toThrow(InvalidStateError);
  });

  it('rejects the wrong party, even with the right role', () => {
    expect(() => applyAction(order(), 'mark-paid', customer)).toThrow(NotPartyError);
    expect(() => applyAction(order(), 'mark-paid', { id: 'f2', roles: ['finance'], orgId: 'org' })).toThrow(NotPartyError);
    expect(() => applyAction(order(), 'mark-paid', { id: 'f', roles: ['customer'], orgId: 'org' })).toThrow(NotPartyError);
  });

  it('rejects unknown actions', () => {
    expect(() => applyAction(order(), 'cancel-everything', finance)).toThrow(UnknownActionError);
    expect(() => applyAction(order(), 'constructor', finance)).toThrow(UnknownActionError);
  });

  it('legal reviewers see every order of their org but can never act on it', () => {
    let o = order();
    expect(canSee(o, legal)).toBe(true);
    expect(allowedActions(o, legal)).toEqual([]);
    expect(() => applyAction(o, 'mark-paid', legal)).toThrow(NotPartyError);
    o = applyAction(o, 'mark-paid', finance);
    expect(allowedActions(o, legal)).toEqual([]);
    expect(canSee(order(), { ...legal, orgId: 'other' })).toBe(false);
  });

  it('managers see their org orders read-only; outsiders see nothing', () => {
    expect(canSee(order(), manager)).toBe(true);
    expect(allowedActions(order(), manager)).toEqual([]);
    expect(canSee(order(), outsider)).toBe(false);
  });
});
