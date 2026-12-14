const money = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat('es-AR', { notation: 'compact', maximumFractionDigits: 1 });
const date = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'long', year: 'numeric' });
const dateShort = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short' });
const time = new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false });
const num = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 });

export const formatMoney = (n: number) => money.format(n);
export const formatMoneyCompact = (n: number) => '$ ' + compact.format(n);
export const formatNumber = (n: number) => num.format(n);
export const formatDate = (iso: string) => date.format(new Date(iso));
export const formatDateShort = (d: string | Date) => dateShort.format(new Date(d));
export const formatDateTime = (iso: string) => `${date.format(new Date(iso))}, a las ${time.format(new Date(iso))}`;

/** "hace 3 días", "hace 2 horas", "recién". */
export function timeAgo(iso: string, now = Date.now()) {
  const diff = now - new Date(iso).getTime();
  const min = Math.round(diff / 60_000);
  if (min < 2) return 'recién';
  if (min < 60) return `hace ${min} minutos`;
  const h = Math.round(min / 60);
  if (h < 24) return h === 1 ? 'hace 1 hora' : `hace ${h} horas`;
  const d = Math.round(h / 24);
  return d === 1 ? 'ayer' : `hace ${d} días`;
}

/** Hours → "5 horas" / "1,5 días". */
export function formatDuration(hours: number) {
  if (hours < 24) return `${Math.round(hours)} ${Math.round(hours) === 1 ? 'hora' : 'horas'}`;
  const d = hours / 24;
  return `${num.format(d)} ${d === 1 ? 'día' : 'días'}`;
}

export const shortWallet = (w: string) => (w.length > 10 ? `${w.slice(0, 4)}…${w.slice(-4)}` : w);
