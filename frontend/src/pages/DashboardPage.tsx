import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  Line,
  LineChart,
  ReferenceLine,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, AlertTriangle, TrendingUp, TrendingDown, Lightbulb, Loader2, ArrowRight } from 'lucide-react';
import { useOrders } from '@/hooks/useOrders';
import { useAuth } from '@/hooks/useAuth';
import { ChartCard, ChartTooltip } from '@/components/ChartCard';
import { StatusBadge } from '@/components/StatusBadge';
import { WORKFLOW } from '@/domain/types';
import { STATUS_SHORT } from '@/domain/copy';
import {
  ATTENTION_DAYS,
  SLA_DAYS,
  byStatus,
  delta,
  inPeriod,
  kpis,
  needsAttention,
  stageDurations,
  toCsv,
  topCustomers,
  buckets,
} from '@/lib/stats';
import { formatDuration, formatMoney, formatMoneyCompact, formatNumber } from '@/lib/format';

/* Palette — validated with the dataviz validator (light surface #ffffff). */
const SERIES_1 = '#257de0';
const MUTED_BAR = '#c2c2c2';
/** Ordinal blue ramp, steps 250→650: one hue, monotone lightness (validated --ordinal). */
const ORDINAL = ['#84b9f3', '#519ced', '#257de0', '#1b64be', '#0f4a96'];
const AXIS = { stroke: '#c2c2c2', tick: { fill: '#666666', fontSize: 14 } };

const PERIODS = [
  [7, 'Últimos 7 días'],
  [30, 'Últimos 30 días'],
  [90, 'Últimos 90 días'],
] as const;

export function DashboardPage() {
  const { gateway } = useAuth();
  const { orders, loading } = useOrders();
  const [days, setDays] = useState<number>(30);
  const [measure, setMeasure] = useState<'orders' | 'amount'>('orders');

  const d = useMemo(() => {
    const now = Date.now();
    const current = inPeriod(orders, days, now);
    const previous = inPeriod(orders, days, now, days);
    const k = kpis(current);
    const kp = kpis(previous);
    const stages = stageDurations(current);
    const stagesPrev = stageDurations(previous);
    const valid = stages.filter((s) => s.avgHours !== null);
    const slowest = valid.length ? valid.reduce((a, b) => (b.avgHours! > a.avgHours! ? b : a)) : null;
    return {
      current,
      k,
      ordersDelta: delta(k.orders, kp.orders),
      amountDelta: delta(k.amount, kp.amount),
      weeks: buckets(current, days, now),
      sla: buckets(orders, days, now),
      statuses: byStatus(current, WORKFLOW).map((s, i) => ({ ...s, label: STATUS_SHORT[s.status], color: ORDINAL[i] })),
      stages,
      stagesPrev,
      slowest,
      attention: needsAttention(orders, now),
      customers: topCustomers(current),
    };
  }, [orders, days]);

  const exportCsv = () => {
    const blob = new Blob([toCsv(d.current)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `pedidos-ultimos-${days}-dias.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  if (loading && !orders.length) {
    return (
      <main className="container page">
        <p className="loading">
          <Loader2 className="spin" aria-hidden /> Preparando el tablero…
        </p>
      </main>
    );
  }

  const insights = buildInsights(d);
  const periodLabel = PERIODS.find(([p]) => p === days)![1].toLowerCase();

  return (
    <main className={`container page page--wide ${loading ? 'is-refreshing' : ''}`}>
      <div className="dash__head">
        <div>
          <h1 className="page__title">Tablero</h1>
          <p className="muted">
            Cómo vienen los pedidos en los {periodLabel}.
            {gateway.mode === 'demo' && ' Datos de ejemplo (modo de prueba).'}
          </p>
        </div>
      </div>

      {/* Filters: one row, above everything they scope. */}
      <div className="filters" role="group" aria-label="Período">
        {PERIODS.map(([p, label]) => (
          <button key={p} className={`chip ${days === p ? 'is-active' : ''}`} aria-pressed={days === p} onClick={() => setDays(p)}>
            {label}
          </button>
        ))}
        <button className="btn btn--ghost filters__export" onClick={exportCsv}>
          <Download size={20} aria-hidden /> Descargar planilla (CSV)
        </button>
      </div>

      <div className="tiles tiles--5">
        <Tile label="Pedidos" value={formatNumber(d.k.orders)} change={d.ordersDelta} />
        <Tile label="Monto total" value={formatMoney(d.k.amount)} change={d.amountDelta} />
        <Tile
          label="Tiempo total promedio"
          value={d.k.avgCycleHours !== null ? formatDuration(d.k.avgCycleHours) : '—'}
          hint="Desde que se pide hasta que el cliente confirma"
        />
        <Tile
          label="Terminados a tiempo"
          value={d.k.onTimeRate !== null ? `${Math.round(d.k.onTimeRate * 100)} %` : '—'}
          hint={`En ${SLA_DAYS} días o menos`}
        />
        <Tile
          label="Demorados ahora"
          value={String(d.attention.length)}
          hint={`Más de ${ATTENTION_DAYS} días sin avanzar`}
          warn={d.attention.length > 0}
        />
      </div>

      {insights.length > 0 && (
        <section className="card insights" aria-labelledby="ins-title">
          <h2 id="ins-title" className="card__title">
            <Lightbulb size={24} aria-hidden /> Lo que conviene mirar
          </h2>
          <ul>
            {insights.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </section>
      )}

      <div className="dash-grid">
        <ChartCard
          className="dash-grid__wide"
          title={`${measure === 'orders' ? 'Pedidos' : 'Monto vendido'} ${days <= 7 ? 'por día' : 'cada 7 días'}`}
          subtitle={days <= 7 ? 'Cada barra es un día; la última es hoy' : 'Cada barra son 7 días seguidos; la última termina hoy'}
          chart={
            <>
              <div className="segmented" role="group" aria-label="Qué medir">
                <button aria-pressed={measure === 'orders'} className={measure === 'orders' ? 'is-active' : ''} onClick={() => setMeasure('orders')}>
                  Cantidad
                </button>
                <button aria-pressed={measure === 'amount'} className={measure === 'amount' ? 'is-active' : ''} onClick={() => setMeasure('amount')}>
                  Monto
                </button>
              </div>
              <div className="chart" style={{ height: 300 }}>
                <ResponsiveContainer>
                  <BarChart data={d.weeks} margin={{ top: 16, right: 8, left: 8, bottom: 0 }} barCategoryGap="20%">
                    <CartesianGrid vertical={false} stroke="#e7e7e7" />
                    <XAxis dataKey="label" {...AXIS} tickLine={false} />
                    <YAxis
                      {...AXIS}
                      axisLine={false}
                      tickLine={false}
                      width={measure === 'amount' ? 80 : 40}
                      allowDecimals={false}
                      tickFormatter={(v: number) => (measure === 'amount' ? formatMoneyCompact(v) : String(v))}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(37,125,224,0.08)' }}
                      content={
                        <ChartTooltip
                          name={measure === 'orders' ? 'pedidos' : 'vendido'}
                          format={(v) => (measure === 'orders' ? formatNumber(v) : formatMoney(v))}
                        />
                      }
                    />
                    <Bar isAnimationActive={false} dataKey={measure} fill={SERIES_1} radius={[4, 4, 0, 0]} maxBarSize={44} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </>
          }
          table={
            <table className="table">
              <thead>
                <tr>
                  <th>Período</th>
                  <th className="num">Pedidos</th>
                  <th className="num">Monto</th>
                </tr>
              </thead>
              <tbody>
                {d.weeks.map((w) => (
                  <tr key={w.key}>
                    <td>{w.label}</td>
                    <td className="num">{w.orders}</td>
                    <td className="num">{formatMoney(w.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          }
        />

        <ChartCard
          title="¿En qué paso están?"
          subtitle="Pedidos del período, según su paso actual"
          chart={
            <div className="chart" style={{ height: 280 }}>
              <ResponsiveContainer>
                <BarChart data={d.statuses} layout="vertical" margin={{ top: 4, right: 48, left: 8, bottom: 4 }} barCategoryGap={6}>
                  <XAxis type="number" hide allowDecimals={false} />
                  <YAxis type="category" dataKey="label" {...AXIS} axisLine={false} tickLine={false} width={96} />
                  <Tooltip cursor={{ fill: 'rgba(37,125,224,0.08)' }} content={<ChartTooltip name="pedidos" format={formatNumber} />} />
                  <Bar isAnimationActive={false} dataKey="count" radius={[0, 4, 4, 0]} maxBarSize={36}>
                    {d.statuses.map((s) => (
                      <Cell key={s.status} fill={s.color} />
                    ))}
                    <LabelList dataKey="count" position="right" fill="#191919" fontSize={15} fontWeight={600} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          }
          table={
            <table className="table">
              <thead>
                <tr>
                  <th>Paso</th>
                  <th className="num">Pedidos</th>
                </tr>
              </thead>
              <tbody>
                {d.statuses.map((s) => (
                  <tr key={s.status}>
                    <td>{s.label}</td>
                    <td className="num">{s.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          }
        />

        <ChartCard
          title="¿Cuánto tarda cada paso?"
          subtitle={d.slowest ? `Promedio. En azul, el paso más lento: ${d.slowest.label.toLowerCase()}.` : 'Promedio por paso'}
          chart={
            <div className="chart" style={{ height: 280 }}>
              <ResponsiveContainer>
                <BarChart
                  data={d.stages.map((s) => ({ ...s, label: s.label, value: s.avgHours ?? 0 }))}
                  layout="vertical"
                  margin={{ top: 4, right: 88, left: 8, bottom: 4 }}
                  barCategoryGap={8}
                >
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="label" {...AXIS} axisLine={false} tickLine={false} width={150} />
                  <Tooltip
                    cursor={{ fill: 'rgba(37,125,224,0.08)' }}
                    content={<ChartTooltip name="en promedio" format={(v) => formatDuration(v)} />}
                  />
                  <Bar isAnimationActive={false} dataKey="value" radius={[0, 4, 4, 0]} maxBarSize={36}>
                    {d.stages.map((s) => (
                      <Cell key={s.key} fill={s.key === d.slowest?.key ? SERIES_1 : MUTED_BAR} />
                    ))}
                    <LabelList
                      dataKey="value"
                      position="right"
                      fill="#191919"
                      fontSize={15}
                      fontWeight={600}
                      formatter={(v) => (Number(v) > 0 ? formatDuration(Number(v)) : '—')}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          }
          table={
            <table className="table">
              <thead>
                <tr>
                  <th>Paso</th>
                  <th>Responsable</th>
                  <th className="num">Promedio</th>
                  <th className="num">Pedidos medidos</th>
                </tr>
              </thead>
              <tbody>
                {d.stages.map((s) => (
                  <tr key={s.key}>
                    <td>{s.label}</td>
                    <td>{s.who}</td>
                    <td className="num">{s.avgHours !== null ? formatDuration(s.avgHours) : '—'}</td>
                    <td className="num">{s.samples}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          }
        />

        <ChartCard
          title="Clientes que más compran"
          subtitle="Monto total del período"
          chart={
            <div className="chart" style={{ height: 280 }}>
              <ResponsiveContainer>
                <BarChart data={d.customers} layout="vertical" margin={{ top: 4, right: 110, left: 8, bottom: 4 }} barCategoryGap={8}>
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="name" {...AXIS} axisLine={false} tickLine={false} width={170} />
                  <Tooltip
                    cursor={{ fill: 'rgba(37,125,224,0.08)' }}
                    content={<ChartTooltip name="comprado" format={formatMoney} />}
                  />
                  <Bar isAnimationActive={false} dataKey="amount" fill={SERIES_1} radius={[0, 4, 4, 0]} maxBarSize={36}>
                    <LabelList dataKey="amount" position="right" fill="#191919" fontSize={15} fontWeight={600} formatter={(v) => formatMoneyCompact(Number(v))} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          }
          table={
            <table className="table">
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th className="num">Pedidos</th>
                  <th className="num">Monto</th>
                </tr>
              </thead>
              <tbody>
                {d.customers.map((c) => (
                  <tr key={c.name}>
                    <td>{c.name}</td>
                    <td className="num">{c.orders}</td>
                    <td className="num">{formatMoney(c.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          }
        />

        <ChartCard
          title="Terminados a tiempo"
          subtitle={`De los pedidos que terminaron, cuántos tardaron ${SLA_DAYS} días o menos. La línea punteada marca la meta del 80 %.`}
          chart={
            <div className="chart" style={{ height: 280 }}>
              <ResponsiveContainer>
                <LineChart
                  data={d.sla.map((b) => ({ ...b, pct: b.onTimeRate === null ? null : Math.round(b.onTimeRate * 100) }))}
                  margin={{ top: 16, right: 16, left: 0, bottom: 0 }}
                >
                  <CartesianGrid vertical={false} stroke="#e7e7e7" />
                  <XAxis dataKey="label" {...AXIS} tickLine={false} interval="preserveStartEnd" minTickGap={24} />
                  <YAxis {...AXIS} axisLine={false} tickLine={false} width={48} domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickFormatter={(v: number) => `${v} %`} />
                  <ReferenceLine y={80} stroke="#666666" strokeDasharray="4 4" />
                  <Tooltip
                    cursor={{ stroke: '#666666', strokeWidth: 1 }}
                    content={<ChartTooltip name="a tiempo" format={(v) => `${v} %`} />}
                  />
                  <Line
                    isAnimationActive={false}
                    type="linear"
                    dataKey="pct"
                    stroke={SERIES_1}
                    strokeWidth={2}
                    dot={{ r: 4, fill: SERIES_1, stroke: '#fff', strokeWidth: 2 }}
                    activeDot={{ r: 6, stroke: '#fff', strokeWidth: 2 }}
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          }
          table={
            <table className="table">
              <thead>
                <tr>
                  <th>Período</th>
                  <th className="num">Terminados</th>
                  <th className="num">A tiempo</th>
                  <th className="num">%</th>
                </tr>
              </thead>
              <tbody>
                {d.sla.map((b) => (
                  <tr key={b.key}>
                    <td>{b.label}</td>
                    <td className="num">{b.completed}</td>
                    <td className="num">{b.onTime}</td>
                    <td className="num">{b.onTimeRate === null ? '—' : `${Math.round(b.onTimeRate * 100)} %`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          }
        />

        <section className="card dash-grid__wide" aria-labelledby="att-title">
          <h2 id="att-title" className="card__title">
            <AlertTriangle size={24} aria-hidden className="warn-icon" /> Pedidos que necesitan atención
          </h2>
          <p className="chart-card__sub">
            Pedidos abiertos (de cualquier fecha) que llevan más de {ATTENTION_DAYS} días sin avanzar. Los más demorados primero.
          </p>
          {d.attention.length === 0 ? (
            <p className="empty">No hay pedidos demorados. ¡Bien!</p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>N.º</th>
                    <th>Pedido</th>
                    <th>Cliente</th>
                    <th>Paso actual</th>
                    <th>Lo tiene que mover</th>
                    <th className="num">Esperando</th>
                    <th>
                      <span className="sr-only">Abrir</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {d.attention.slice(0, 10).map(({ order, waitingHours, responsible }) => (
                    <tr key={order.id}>
                      <td>{order.number}</td>
                      <td>{order.title}</td>
                      <td>{order.parties.customer.name}</td>
                      <td>
                        <StatusBadge status={order.status} />
                      </td>
                      <td>{responsible}</td>
                      <td className="num">
                        <strong>{formatDuration(waitingHours)}</strong>
                      </td>
                      <td>
                        <a href={`#/pedidos/${order.id}`} className="link-btn">
                          Ver <ArrowRight size={16} aria-hidden />
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {d.attention.length > 10 && <p className="muted">Y {d.attention.length - 10} más.</p>}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

function Tile({ label, value, change, hint, warn }: { label: string; value: string; change?: number | null; hint?: string; warn?: boolean }) {
  return (
    <div className={`tile ${warn ? 'tile--warn' : ''}`}>
      <span className="tile__label">
        {warn && <AlertTriangle size={18} aria-hidden className="warn-icon" />} {label}
      </span>
      <span className="tile__value">{value}</span>
      {change !== undefined && change !== null && Math.round(change * 100) === 0 && (
        <span className="tile__delta">Igual que el período anterior</span>
      )}
      {change !== undefined && change !== null && Math.round(change * 100) !== 0 && (
        <span className={`tile__delta ${change >= 0 ? 'is-up' : 'is-down'}`}>
          {change >= 0 ? <TrendingUp size={18} aria-hidden /> : <TrendingDown size={18} aria-hidden />}
          {change >= 0 ? '+' : '−'}
          {Math.abs(Math.round(change * 100))} % vs. el período anterior
        </span>
      )}
      {hint && <span className="tile__hint">{hint}</span>}
    </div>
  );
}

type D = {
  slowest: ReturnType<typeof stageDurations>[number] | null;
  stages: ReturnType<typeof stageDurations>;
  stagesPrev: ReturnType<typeof stageDurations>;
  attention: ReturnType<typeof needsAttention>;
  customers: ReturnType<typeof topCustomers>;
  ordersDelta: number | null;
  k: ReturnType<typeof kpis>;
};

/** Plain-language findings, so the numbers come with a conclusion. */
function buildInsights(d: D): string[] {
  const out: string[] = [];
  if (d.slowest?.avgHours) {
    out.push(`El paso más lento es «${d.slowest.label.toLowerCase()}» (${d.slowest.who}): tarda ${formatDuration(d.slowest.avgHours)} en promedio.`);
  }
  for (const s of d.stages) {
    const prev = d.stagesPrev.find((p) => p.key === s.key);
    if (s.avgHours && prev?.avgHours && prev.samples >= 5) {
      const ch = (s.avgHours - prev.avgHours) / prev.avgHours;
      if (ch >= 0.25) out.push(`«${s.label}» viene ${Math.round(ch * 100)} % más lento que en el período anterior.`);
      if (ch <= -0.25) out.push(`«${s.label}» mejoró: ahora es ${Math.round(-ch * 100)} % más rápido que antes.`);
    }
  }
  if (d.attention.length) {
    const byWho = d.attention.reduce<Record<string, number>>((m, a) => ((m[a.responsible] = (m[a.responsible] ?? 0) + 1), m), {});
    const [who, n] = Object.entries(byWho).sort((a, b) => b[1] - a[1])[0];
    out.push(`Hay ${d.attention.length} pedidos demorados; ${n} esperan a ${who}.`);
  }
  if (d.customers[0] && d.k.amount) {
    const share = d.customers[0].amount / d.k.amount;
    out.push(`${d.customers[0].name} es el cliente que más compra (${Math.round(share * 100)} % del monto).`);
  }
  return out.slice(0, 4);
}
