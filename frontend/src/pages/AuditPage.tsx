import { useMemo, useState } from 'react';
import { Download, Loader2, Lock, Search, ShieldCheck } from 'lucide-react';
import { useOrders } from '@/hooks/useOrders';
import { auditCsv, auditTrail, download } from '@/lib/evidence';
import { formatDateTime } from '@/lib/format';

const PAGE = 50;

/**
 * «Historial»: the tamper-proof trail of every step, for legal review.
 * Read-only by design — this page offers no actions at all.
 */
export function AuditPage() {
  const { orders, loading, error } = useOrders();
  const [q, setQ] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [limit, setLimit] = useState(PAGE);

  const all = useMemo(() => auditTrail(orders), [orders]);
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return all.filter((s) => {
      if (from && s.at < from) return false;
      if (to && s.at.slice(0, 10) > to) return false;
      if (!needle) return true;
      return `${s.orderNumber} ${s.orderTitle} ${s.customer} ${s.by} ${s.stepLabel} ${s.code ?? ''}`.toLowerCase().includes(needle);
    });
  }, [all, q, from, to]);

  return (
    <main className="container page page--wide">
      <h1 className="page__title">Historial</h1>
      <p className="lead">Cada paso de cada pedido, con quién lo hizo y cuándo. Este registro no se puede borrar ni modificar: ni la empresa, ni nosotros.</p>

      <div className="alert alert--info audit-note" role="note">
        <Lock size={22} aria-hidden /> Acceso de solo lectura. Para presentar un pedido como prueba, abrilo y tocá «Descargar evidencia».{' '}
        <a href="#/docs/verificar">Cómo se verifica</a>
      </div>

      <div className="toolbar audit-filters">
        <label className="search">
          <Search size={22} aria-hidden />
          <span className="sr-only">Buscar</span>
          <input type="search" placeholder="Buscar por pedido, cliente, persona o código" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <label className="date-field">
          Desde
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="date-field">
          Hasta
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        <button
          className="btn btn--ghost"
          disabled={!rows.length}
          onClick={() => download(`historial-${new Date().toISOString().slice(0, 10)}.csv`, auditCsv(rows), 'text/csv;charset=utf-8')}
        >
          <Download size={20} aria-hidden /> Descargar planilla
        </button>
      </div>

      {error && <div className="alert alert--error">{error}</div>}
      {loading && !orders.length ? (
        <p className="loading">
          <Loader2 className="spin" aria-hidden /> Cargando el historial…
        </p>
      ) : (
        <section className="card">
          <p className="muted">
            {rows.length === all.length ? `${all.length} pasos registrados` : `${rows.length} de ${all.length} pasos`}
          </p>
          <div className="table-wrap">
            <table className="table audit-table">
              <thead>
                <tr>
                  <th>Fecha y hora</th>
                  <th>Pedido</th>
                  <th>Paso</th>
                  <th>Lo hizo</th>
                  <th>Código de verificación</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, limit).map((s) => (
                  <tr key={`${s.orderId}-${s.step}`}>
                    <td className="nowrap">{formatDateTime(s.at)}</td>
                    <td>
                      <a href={`#/pedidos/${s.orderId}`}>N.º {s.orderNumber}</a> · {s.orderTitle}
                      <span className="muted small"> · {s.customer}</span>
                    </td>
                    <td>{s.stepLabel}</td>
                    <td>
                      {s.by} {!s.by.includes(s.role) && <span className="muted small">({s.role})</span>}
                    </td>
                    <td>
                      {s.code ? (
                        <code className="proof__sig" title={s.code}>
                          <ShieldCheck size={14} aria-hidden /> {s.code.slice(0, 10)}…{s.code.slice(-6)}
                        </code>
                      ) : (
                        <span className="muted">guardado, sin sello en este plan</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length > limit && (
            <button className="btn btn--ghost btn--lg" onClick={() => setLimit((l) => l + PAGE)}>
              Ver {Math.min(PAGE, rows.length - limit)} más
            </button>
          )}
        </section>
      )}
    </main>
  );
}
