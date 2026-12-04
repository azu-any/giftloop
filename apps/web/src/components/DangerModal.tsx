import { AlertTriangle, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { Button, Input, Label } from './ui';

interface DangerModalProps {
  open: boolean;
  title: string;
  description: string;
  requiredPhrase: string;
  confirmLabel: string;
  busy?: boolean;
  error?: string | null;
  onClose: () => void;
  onConfirm: (phrase: string) => Promise<void> | void;
}

export function DangerModal({
  open,
  title,
  description,
  requiredPhrase,
  confirmLabel,
  busy = false,
  error,
  onClose,
  onConfirm,
}: DangerModalProps) {
  const { t } = useI18n();
  const [typed, setTyped] = useState('');
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    triggerRef.current = document.activeElement as HTMLElement | null;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        e.preventDefault();
        setTyped('');
        onClose();
        return;
      }

      if (e.key === 'Tab' && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focusable.length === 0) return;
        const first = focusable[0]!;
        const last = focusable[focusable.length - 1]!;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      triggerRef.current?.focus();
    };
  }, [open, busy, onClose]);

  if (!open) return null;

  const matches = typed === requiredPhrase;

  const handleClose = () => {
    setTyped('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="danger-modal-title"
      aria-describedby="danger-modal-desc"
    >
      <div
        ref={dialogRef}
        className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 text-rose-800">
            <span
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-100"
            >
              <AlertTriangle className="h-5 w-5" />
            </span>
            <h3 id="danger-modal-title" className="text-lg font-semibold">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label={t.a11y.closeModal}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-stone-600 hover:bg-stone-100 hover:text-stone-900 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b4332]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <p
          id="danger-modal-desc"
          className="mt-3 text-sm leading-relaxed text-stone-600"
        >
          {description}
        </p>

        <form
          className="mt-4 space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!matches || busy) return;
            await onConfirm(typed);
            setTyped('');
          }}
        >
          <div>
            <Label htmlFor="danger-phrase-input">
              {t.danger.typePrefix}{' '}
              <code className="rounded bg-rose-50 px-1.5 py-0.5 font-mono text-xs font-semibold text-rose-800">
                {requiredPhrase}
              </code>{' '}
              {t.danger.typeSuffix}
            </Label>
            <Input
              id="danger-phrase-input"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={requiredPhrase}
              autoComplete="off"
              autoFocus
            />
          </div>

          {error && (
            <p role="alert" className="text-sm font-medium text-rose-700">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button variant="outline" onClick={handleClose} disabled={busy}>
              {t.danger.cancel}
            </Button>
            <Button type="submit" variant="danger" disabled={!matches || busy}>
              {busy ? t.danger.working : confirmLabel}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
