import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { OrderActions } from '@/components/OrderActions';
import { ToastProvider } from '@/components/Toast';
import type { Order } from '@/domain/types';

const base: Order = {
  id: 'o1',
  number: 1042,
  title: 'Sillas de oficina',
  details: '',
  amount: 150000,
  status: 'Created',
  parties: {
    customer: { wallet: 'C', name: 'Cliente' },
    finance: { wallet: 'F', name: 'Finanzas' },
    logistics: { wallet: 'L', name: 'Logística' },
  },
  timestamps: { createdAt: new Date().toISOString() },
  proofs: {},
  _links: { self: { href: '/orders/o1', method: 'GET' } },
};

// jsdom lacks <dialog>.showModal
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
  this.open = true;
};
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
  this.open = false;
};

describe('<OrderActions>', () => {
  it('renders nothing when the Gateway offers no action', () => {
    const { container } = render(<OrderActions order={base} act={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('renders a plain-language button per action link and asks before acting', async () => {
    const link = { href: '/orders/o1/mark-paid', method: 'POST' as const };
    const act = vi.fn().mockResolvedValue({ ...base, status: 'Paid' });
    render(
      <ToastProvider>
        <OrderActions order={{ ...base, _links: { ...base._links, 'mark-paid': link } }} act={act} />
      </ToastProvider>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Ya recibí el pago' }));
    expect(act).not.toHaveBeenCalled();
    expect(screen.getByText('¿Confirmás que el pago llegó?')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Sí, confirmar' }));
    expect(act).toHaveBeenCalledWith(link);
    expect(await screen.findByText('Listo, el pago quedó registrado.')).toBeInTheDocument();
  });
});
