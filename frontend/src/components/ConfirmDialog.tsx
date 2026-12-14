import { useEffect, useRef, type ReactNode } from 'react';

type Props = {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  busy?: boolean;
  onConfirm(): void;
  onCancel(): void;
};

/** Native <dialog>: focus trap, Esc to close, readable by screen readers. */
export function ConfirmDialog({ open, title, children, confirmLabel, busy, onConfirm, onCancel }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal?.();
    if (!open && d.open) d.close?.();
  }, [open]);

  return (
    <dialog ref={ref} className="dialog" onCancel={(e) => (e.preventDefault(), !busy && onCancel())} aria-labelledby="dlg-title">
      {open && (
        <>
          <h2 id="dlg-title">{title}</h2>
          <div className="dialog__body">{children}</div>
          <div className="dialog__actions">
            <button className="btn btn--ghost btn--lg" onClick={onCancel} disabled={busy}>
              No, volver
            </button>
            <button className="btn btn--primary btn--lg" onClick={onConfirm} disabled={busy} autoFocus>
              {busy ? 'Guardando…' : confirmLabel}
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}
