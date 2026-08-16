import { useState } from 'react';
import { Button } from './Button';

interface ConfirmDialogProps {
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  /** When set, the user must type this exact text to enable the confirm button — reserved for irreversible actions (e.g. permanent delete). */
  requireTypedConfirmation?: string;
  isLoading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  title,
  description,
  confirmLabel = 'Confirm',
  destructive,
  requireTypedConfirmation,
  isLoading,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const [typed, setTyped] = useState('');
  const canConfirm = !requireTypedConfirmation || typed === requireTypedConfirmation;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/50 px-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-sm rounded-lg bg-card p-6 shadow-lg">
        <h2 className="text-base font-bold text-foreground">{title}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{description}</p>
        {requireTypedConfirmation ? (
          <input
            autoFocus
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={requireTypedConfirmation}
            className="mt-3 h-10 w-full rounded-md border border-input px-3 text-sm outline-none focus:border-primary"
          />
        ) : null}
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={onCancel} disabled={isLoading}>
            Cancel
          </Button>
          <Button
            variant={destructive ? 'destructive' : 'primary'}
            onClick={onConfirm}
            disabled={!canConfirm}
            isLoading={isLoading}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
