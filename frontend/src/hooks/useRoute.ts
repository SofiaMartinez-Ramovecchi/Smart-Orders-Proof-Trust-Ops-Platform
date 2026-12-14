import { useEffect, useState } from 'react';

/** Tiny hash router: #/pedidos/ord-123 → ['pedidos', 'ord-123']. */
export function useRoute() {
  const parse = () => location.hash.replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean);
  const [parts, setParts] = useState(parse);
  useEffect(() => {
    const on = () => {
      setParts(parse());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return parts;
}

export const go = (path: string) => {
  location.hash = '#/' + path.replace(/^\//, '');
};

export const hashQuery = () => new URLSearchParams(location.hash.split('?')[1] ?? '');
