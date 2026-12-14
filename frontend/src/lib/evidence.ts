import type { Order, OrderStatus } from '@/domain/types';
import { WORKFLOW } from '@/domain/types';
import { ROLE_LABEL, STATUS_LABEL } from '@/domain/copy';

/**
 * Audit trail & evidence package for legal review.
 * Everything here is derived from what the Gateway returned: the frontend
 * never invents or alters history, it only lays it out and exports it.
 */

export const STAMP: Record<OrderStatus, keyof Order['timestamps'] | null> = {
  Created: 'createdAt',
  Paid: 'paidAt',
  Shipping: 'shippedAt',
  Delivered: 'deliveredAt',
  Received: 'receivedAt',
  Canceled: null,
};

export const SIGNED_BY: Record<OrderStatus, 'customer' | 'finance' | 'logistics' | null> = {
  Created: 'customer',
  Paid: 'finance',
  Shipping: 'logistics',
  Delivered: 'logistics',
  Received: 'customer',
  Canceled: null,
};

export type AuditStep = {
  orderId: string;
  orderNumber: number;
  orderTitle: string;
  customer: string;
  step: OrderStatus;
  stepLabel: string;
  at: string;
  by: string;
  role: string;
  code: string | null;
};

/** One row per recorded step of one order, oldest first. */
export function stepsOf(o: Order): AuditStep[] {
  return WORKFLOW.flatMap((s) => {
    const key = STAMP[s];
    const at = key ? o.timestamps[key] : undefined;
    if (!at) return [];
    const who = SIGNED_BY[s];
    return [
      {
        orderId: o.id,
        orderNumber: o.number,
        orderTitle: o.title,
        customer: o.parties.customer.name,
        step: s,
        stepLabel: STATUS_LABEL[s],
        at,
        by: who ? o.parties[who].name : '—',
        role: who ? ROLE_LABEL[who] : '—',
        code: o.proofs[s] ?? null,
      },
    ];
  });
}

/** Every step of every order, newest first. */
export function auditTrail(orders: Order[]): AuditStep[] {
  return orders.flatMap(stepsOf).sort((a, b) => b.at.localeCompare(a.at));
}

export function auditCsv(steps: AuditStep[]) {
  const q = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const head = ['Fecha y hora (UTC)', 'Pedido N.º', 'Pedido', 'Cliente', 'Paso', 'Lo hizo', 'Rol', 'Código de verificación'];
  const rows = steps.map((s) => [s.at, s.orderNumber, s.orderTitle, s.customer, s.stepLabel, s.by, s.role, s.code ?? 'sin sello en este plan']);
  return '﻿' + [head, ...rows].map((r) => r.map(q).join(';')).join('\r\n');
}

async function sha256Hex(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export type EvidencePackage = {
  formato: 'smart-orders/evidencia@1';
  generado: { fecha: string; por: string; modo: 'demo' | 'http' };
  advertencia?: string;
  pedido: { id: string; numero: number; titulo: string; detalle: string; monto: number; estado: string; partes: Record<string, string> };
  pasos: Array<{ paso: string; fecha: string; loHizo: string; rol: string; codigoVerificacion: string | null }>;
  comoVerificar: string[];
  huellaDelPaquete?: string;
};

/** Self-describing evidence file for one order, with a SHA-256 fingerprint of its content. */
export async function evidencePackage(o: Order, requestedBy: string, mode: 'demo' | 'http', now = new Date()): Promise<EvidencePackage> {
  const pkg: EvidencePackage = {
    formato: 'smart-orders/evidencia@1',
    generado: { fecha: now.toISOString(), por: requestedBy, modo: mode },
    ...(mode === 'demo' ? { advertencia: 'Generado en modo de prueba: los códigos de verificación son de ejemplo y no existen en la red.' } : {}),
    pedido: {
      id: o.id,
      numero: o.number,
      titulo: o.title,
      detalle: o.details,
      monto: o.amount,
      estado: STATUS_LABEL[o.status],
      partes: { cliente: o.parties.customer.name, finanzas: o.parties.finance.name, logistica: o.parties.logistics.name },
    },
    pasos: stepsOf(o).map((s) => ({ paso: s.stepLabel, fecha: s.at, loHizo: s.by, rol: s.role, codigoVerificacion: s.code })),
    comoVerificar: [
      'Cada «codigoVerificacion» identifica una transacción en la red pública Solana.',
      'Buscalo en un explorador público (Solana Explorer o Solscan) en la red indicada por el proveedor.',
      'Comprobá que la transacción llama al programa de Smart Orders con la instrucción del paso y que la fecha del bloque coincide.',
      'La «huellaDelPaquete» es el SHA-256 del contenido (JSON compacto, en este orden) sin ese campo: si alguien cambia algo, deja de coincidir.',
      'Guía completa: sección Documentación → «Cómo verificar un comprobante».',
    ],
  };
  pkg.huellaDelPaquete = await sha256Hex(JSON.stringify({ ...pkg, huellaDelPaquete: undefined }));
  return pkg;
}

export function download(filename: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
