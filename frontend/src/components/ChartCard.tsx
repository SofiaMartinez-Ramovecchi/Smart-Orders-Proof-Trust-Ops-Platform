import { useState, type ReactNode } from 'react';
import { Table2, BarChart3 } from 'lucide-react';

type Props = {
  title: string;
  subtitle?: string;
  chart: ReactNode;
  table: ReactNode;
  className?: string;
};

/** Every chart has a table view: values never depend on color or hover alone. */
export function ChartCard({ title, subtitle, chart, table, className = '' }: Props) {
  const [asTable, setAsTable] = useState(false);
  return (
    <section className={`card chart-card ${className}`}>
      <div className="chart-card__head">
        <div>
          <h2 className="card__title">{title}</h2>
          {subtitle && <p className="chart-card__sub">{subtitle}</p>}
        </div>
        <button className="link-btn" onClick={() => setAsTable((v) => !v)} aria-pressed={asTable}>
          {asTable ? <BarChart3 size={18} aria-hidden /> : <Table2 size={18} aria-hidden />}
          {asTable ? 'Ver gráfico' : 'Ver como tabla'}
        </button>
      </div>
      {asTable ? <div className="table-wrap">{table}</div> : chart}
    </section>
  );
}

/** Tooltip body: value leads (strong), label follows; keyed by a short line. */
export function ChartTooltip({
  active,
  payload,
  label,
  format,
  name,
}: {
  active?: boolean;
  payload?: Array<{ value: number; color?: string; payload: Record<string, unknown> }>;
  label?: string;
  format(v: number): string;
  name: string;
}) {
  if (!active || !payload?.length) return null;
  const p = payload[0];
  return (
    <div className="chart-tip">
      <div className="chart-tip__label">{label ?? String(p.payload.label ?? '')}</div>
      <div className="chart-tip__row">
        <span className="chart-tip__key" style={{ background: p.color ?? 'var(--series-1)' }} aria-hidden />
        <strong>{format(p.value)}</strong>
        <span className="muted">{name}</span>
      </div>
    </div>
  );
}
