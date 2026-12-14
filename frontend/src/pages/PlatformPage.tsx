import { useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, Lightbulb, Loader2, TrendingUp } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import type { PlatformStats } from '@/domain/types';
import { PLANS, ROI_DEFAULTS, SOL_PRICE_USD, roi } from '@/lib/pricing';
import { ChartCard, ChartTooltip } from '@/components/ChartCard';
import { formatNumber } from '@/lib/format';

const usd = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const usd2 = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const usd4 = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'USD', minimumFractionDigits: 4, maximumFractionDigits: 4 });
const SERIES_1 = '#257de0';
const SERIES_2 = '#f47230';
const AXIS = { stroke: '#c2c2c2', tick: { fill: '#666666', fontSize: 14 } };

const STATUS: Record<string, string> = { trial: 'En prueba', active: 'Activo', past_due: 'Pago pendiente', canceled: 'Baja' };
const planName = (id: string) => PLANS.find((p) => p.id === id)?.name ?? id;

/** Platform economics for the owner. Revenue is real billing data; network costs use an editable SOL price. */
export function PlatformPage() {
  const { session, gateway } = useAuth();
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [solPrice, setSolPrice] = useState(SOL_PRICE_USD);

  useEffect(() => {
    gateway.platformStats(session!.token).then(setStats, (e) => setError(e.message));
  }, [gateway, session]);

  const d = useMemo(() => {
    if (!stats) return null;
    const lamportsToUsd = (l: number) => (l / 1e9) * solPrice;
    const months = stats.months.map((m) => {
      const network = lamportsToUsd(m.transactions * stats.network.lamportsPerTx);
      const costs = network + stats.fixedCostsUsd;
      const [y, mo] = m.month.split('-').map(Number);
      return {
        ...m,
        label: new Date(y, mo - 1, 1).toLocaleDateString('es-AR', { month: 'short', year: '2-digit' }),
        networkUsd: network,
        costsUsd: costs,
        marginUsd: m.revenueUsd - costs,
      };
    });
    const now = months[months.length - 1];
    const prev = months[months.length - 2];
    const orgs = stats.orgs.map((o) => {
      const pct = o.includedOrders ? o.ordersThisMonth / o.includedOrders : 0;
      const plan = PLANS.find((p) => p.id === o.planId)!;
      const overage = Math.max(0, o.ordersThisMonth - o.includedOrders) * plan.overagePerOrderUsd;
      const savings = o.ordersThisMonth ? roi({ ...ROI_DEFAULTS, ordersPerMonth: o.ordersThisMonth }).savings.total : 0;
      return {
        ...o,
        pct,
        overage,
        networkUsd: lamportsToUsd(o.txThisMonth * stats.network.lamportsPerTx),
        rentLockedUsd: lamportsToUsd(o.openOrders * stats.network.rentLamportsPerOrder),
        savings,
      };
    });
    const paying = orgs.filter((o) => o.status === 'active' || o.status === 'past_due');
    const mrr = paying.reduce((a, o) => a + o.mrrUsd, 0);
    return {
      months,
      now,
      prev,
      orgs: orgs.sort((a, b) => b.mrrUsd - a.mrrUsd || b.ordersThisMonth - a.ordersThisMonth),
      mrr,
      paying: paying.length,
      trials: orgs.filter((o) => o.status === 'trial').length,
      pastDue: orgs.filter((o) => o.status === 'past_due'),
      upsell: orgs.filter((o) => o.pct >= 0.9 && o.planId !== 'empresa' && o.status !== 'canceled'),
      margin: now.revenueUsd > 0 ? now.marginUsd / now.revenueUsd : null,
      rentLocked: orgs.reduce((a, o) => a + o.rentLockedUsd, 0),
      savings: orgs.reduce((a, o) => a + o.savings, 0),
      revenueGrowth: prev && prev.revenueUsd ? (now.revenueUsd - prev.revenueUsd) / prev.revenueUsd : null,
    };
  }, [stats, solPrice]);

  if (error) return <main className="container page"><div className="alert alert--error">{error}</div></main>;
  if (!d || !stats) {
    return (
      <main className="container page">
        <p className="loading">
          <Loader2 className="spin" aria-hidden /> Cargando la plataforma…
        </p>
      </main>
    );
  }

  return (
    <main className="container page page--wide">
      <div className="dash__head">
        <div>
          <h1 className="page__title">Plataforma</h1>
          <p className="muted">
            Ingresos, costos y uso de todos los clientes.{gateway.mode === 'demo' && ' Clientes y números de ejemplo (modo de prueba).'}
          </p>
        </div>
        <label className="sol-price">
          Precio de SOL usado (supuesto)
          <span className="money-input">
            <span aria-hidden>US$</span>
            <input type="number" min={1} value={solPrice} onChange={(e) => setSolPrice(Math.max(1, Number(e.target.value) || 1))} />
          </span>
        </label>
      </div>

      <div className="tiles tiles--5">
        <div className="tile">
          <span className="tile__label">Ingreso recurrente mensual (MRR)</span>
          <span className="tile__value">{usd.format(d.mrr)}</span>
          <span className="tile__hint">{usd.format(d.mrr * 12)} por año (ARR)</span>
        </div>
        <div className="tile">
          <span className="tile__label">Facturado este mes</span>
          <span className="tile__value">{usd.format(d.now.revenueUsd)}</span>
          {d.revenueGrowth !== null && (
            <span className={`tile__delta ${d.revenueGrowth >= 0 ? 'is-up' : 'is-down'}`}>
              {d.revenueGrowth >= 0 ? '+' : '−'}
              {Math.abs(Math.round(d.revenueGrowth * 100))} % vs. el mes anterior
            </span>
          )}
        </div>
        <div className="tile">
          <span className="tile__label">Clientes</span>
          <span className="tile__value">{d.paying}</span>
          <span className="tile__hint">
            pagando · {d.trials} en prueba
          </span>
        </div>
        <div className="tile">
          <span className="tile__label">Gasto en fees de red este mes</span>
          <span className="tile__value">{usd2.format(d.now.networkUsd)}</span>
          <span className="tile__hint">{formatNumber(d.now.transactions)} transacciones</span>
        </div>
        <div className="tile">
          <span className="tile__label">Margen bruto del mes</span>
          <span className="tile__value">{d.margin !== null ? `${Math.round(d.margin * 100)} %` : '—'}</span>
          <span className="tile__hint">después de red + {usd.format(stats.fixedCostsUsd)} de infraestructura</span>
        </div>
      </div>

      <section className="card insights">
        <h2 className="card__title">
          <Lightbulb size={24} aria-hidden /> Lo que conviene mirar
        </h2>
        <ul>
          {d.upsell.length > 0 && (
            <li>
              {d.upsell.length} {d.upsell.length === 1 ? 'cliente usa' : 'clientes usan'} más del 90 % de su plan ({d.upsell.map((o) => o.name).join(', ')}): ofreceles el plan siguiente.
            </li>
          )}
          {d.pastDue.length > 0 && (
            <li>
              Pago pendiente: {d.pastDue.map((o) => o.name).join(', ')}. Contactalos antes de que se dé de baja el servicio.
            </li>
          )}
          <li>
            Hay {usd.format(d.rentLocked)} inmovilizados como depósito de red en pedidos abiertos. Se recuperan al cerrar los pedidos terminados (ver documentación de costos).
          </li>
          <li>
            Este mes tus clientes ahorraron unos <strong>{usd.format(d.savings)}</strong> (estimado), {d.now.revenueUsd > 0 ? `${(d.savings / d.now.revenueUsd).toFixed(1).replace('.', ',')} veces` : '—'} lo que facturaste.
          </li>
        </ul>
      </section>

      <div className="dash-grid">
        <ChartCard
          className="dash-grid__wide"
          title="Ingresos y costos por mes"
          subtitle={`Costos = fees de red + infraestructura fija. En dólares, misma escala. SOL a ${usd.format(solPrice)}.`}
          chart={
            <div className="chart" style={{ height: 300 }}>
              <ResponsiveContainer>
                <BarChart data={d.months} margin={{ top: 8, right: 8, left: 8, bottom: 0 }} barGap={2}>
                  <CartesianGrid vertical={false} stroke="#e7e7e7" />
                  <XAxis dataKey="label" {...AXIS} tickLine={false} />
                  <YAxis {...AXIS} axisLine={false} tickLine={false} width={72} tickFormatter={(v: number) => usd.format(v)} />
                  <Tooltip formatter={(v) => usd.format(Number(v))} cursor={{ fill: 'rgba(37,125,224,0.08)' }} />
                  <Legend wrapperStyle={{ fontSize: 15 }} />
                  <Bar isAnimationActive={false} dataKey="revenueUsd" name="Ingresos" fill={SERIES_1} radius={[4, 4, 0, 0]} maxBarSize={30} />
                  <Bar isAnimationActive={false} dataKey="costsUsd" name="Costos" fill={SERIES_2} radius={[4, 4, 0, 0]} maxBarSize={30} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          }
          table={
            <table className="table">
              <thead>
                <tr>
                  <th>Mes</th>
                  <th className="num">Ingresos</th>
                  <th className="num">Fees de red</th>
                  <th className="num">Costos totales</th>
                  <th className="num">Margen</th>
                  <th className="num">Clientes nuevos</th>
                  <th className="num">Bajas</th>
                </tr>
              </thead>
              <tbody>
                {d.months.map((m) => (
                  <tr key={m.month}>
                    <td>{m.label}</td>
                    <td className="num">{usd.format(m.revenueUsd)}</td>
                    <td className="num">{usd2.format(m.networkUsd)}</td>
                    <td className="num">{usd.format(m.costsUsd)}</td>
                    <td className="num">{usd.format(m.marginUsd)}</td>
                    <td className="num">{m.newOrgs}</td>
                    <td className="num">{m.churnedOrgs}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          }
        />

        <ChartCard
          title="Pedidos procesados por mes"
          subtitle="Todos los clientes"
          chart={
            <div className="chart" style={{ height: 260 }}>
              <ResponsiveContainer>
                <BarChart data={d.months} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="#e7e7e7" />
                  <XAxis dataKey="label" {...AXIS} tickLine={false} />
                  <YAxis {...AXIS} axisLine={false} tickLine={false} width={64} tickFormatter={(v: number) => formatNumber(v)} />
                  <Tooltip cursor={{ fill: 'rgba(37,125,224,0.08)' }} content={<ChartTooltip name="pedidos" format={formatNumber} />} />
                  <Bar isAnimationActive={false} dataKey="orders" fill={SERIES_1} radius={[4, 4, 0, 0]} maxBarSize={30} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          }
          table={
            <table className="table">
              <tbody>
                {d.months.map((m) => (
                  <tr key={m.month}>
                    <td>{m.label}</td>
                    <td className="num">{formatNumber(m.orders)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          }
        />

        <section className="card">
          <h2 className="card__title">Clientes por plan</h2>
          <table className="table">
            <thead>
              <tr>
                <th>Plan</th>
                <th className="num">Clientes</th>
                <th className="num">MRR</th>
              </tr>
            </thead>
            <tbody>
              {PLANS.map((p) => {
                const os = d.orgs.filter((o) => o.planId === p.id && o.status !== 'canceled');
                return (
                  <tr key={p.id}>
                    <td>{p.name}</td>
                    <td className="num">{os.length}</td>
                    <td className="num">{usd.format(os.reduce((a, o) => a + o.mrrUsd, 0))}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="muted network-note">
            <TrendingUp size={18} aria-hidden /> Costo de red por pedido completo: {usd4.format(((5 * stats.network.lamportsPerTx) / 1e9) * solPrice)} · depósito por pedido abierto:{' '}
            {usd2.format((stats.network.rentLamportsPerOrder / 1e9) * solPrice)} (recuperable).
          </p>
        </section>

        <section className="card dash-grid__wide">
          <h2 className="card__title">Uso por cliente este mes</h2>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>Plan</th>
                  <th>Estado</th>
                  <th className="num">Pedidos</th>
                  <th style={{ minWidth: 160 }}>Uso del plan</th>
                  <th className="num">Personas</th>
                  <th className="num">MRR</th>
                  <th className="num">Fees de red</th>
                  <th className="num">Ahorro del cliente (est.)</th>
                  <th>Desde</th>
                </tr>
              </thead>
              <tbody>
                {d.orgs.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <strong>{o.name}</strong>
                    </td>
                    <td>
                      {planName(o.planId)} <span className="muted">{o.cycle === 'annual' ? 'anual' : 'mensual'}</span>
                    </td>
                    <td>
                      <span className={`pill pill--status pill--${o.status}`}>
                        {o.status === 'past_due' && <AlertTriangle size={14} aria-hidden />} {STATUS[o.status]}
                      </span>
                    </td>
                    <td className="num">{formatNumber(o.ordersThisMonth)}</td>
                    <td>
                      <div className="usage-cell">
                        <div className="meter meter--sm" aria-hidden>
                          <div className={`meter__fill meter__fill--${o.pct >= 1 ? 'over' : o.pct >= 0.8 ? 'high' : 'ok'}`} style={{ width: `${Math.min(100, o.pct * 100)}%` }} />
                        </div>
                        <span>{Math.round(o.pct * 100)} %</span>
                      </div>
                      {o.overage > 0 && <span className="muted small">+{usd.format(o.overage)} excedente</span>}
                    </td>
                    <td className="num">{o.users}</td>
                    <td className="num">{usd.format(o.mrrUsd)}</td>
                    <td className="num">{usd2.format(o.networkUsd)}</td>
                    <td className="num">{usd.format(o.savings)}</td>
                    <td className="nowrap">{new Date(o.createdAt).toLocaleDateString('es-AR', { month: 'short', year: 'numeric' })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}
