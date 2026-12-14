import { Info, RotateCcw } from 'lucide-react';
import { gateway } from '@/api';
import { DemoGateway } from '@/api/demo.gateway';

export function DemoBanner() {
  if (!(gateway instanceof DemoGateway)) return null;
  const demo = gateway;
  return (
    <div className="demo-banner" role="note">
      <div className="container demo-banner__inner">
        <Info size={20} aria-hidden />
        <span>
          <strong>Modo de prueba:</strong> los pedidos y números son datos de ejemplo. Podés tocar todo sin miedo.
        </span>
        <button
          className="link-btn"
          onClick={() => {
            demo.reset();
            location.reload();
          }}
        >
          <RotateCcw size={16} aria-hidden /> Volver a empezar
        </button>
      </div>
    </div>
  );
}
