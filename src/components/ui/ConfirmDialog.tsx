import * as React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/primitives';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = React.useRef<HTMLDialogElement>(null);
  const titleId = React.useId();
  const descId = React.useId();

  React.useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleClose = () => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const result = dialog.returnValue;
    dialog.returnValue = '';
    if (result === 'confirm') {
      onConfirm();
    } else {
      onCancel();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descId}
      onClose={handleClose}
      closedby="closerequest"
    >
      <div className="p-6">
        <div className="flex items-start gap-3">
          {destructive && (
            <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--status-danger-bg)] text-[var(--status-danger)]">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
          )}
          <div className="space-y-1.5">
            <h1 id={titleId} className="text-lg font-semibold text-[var(--text-primary)]">
              {title}
            </h1>
            <p id={descId} className="text-sm text-[var(--text-secondary)]">
              {description}
            </p>
          </div>
        </div>

        <form method="dialog" className="mt-6 flex flex-wrap justify-end gap-2.5">
          <Button
            type="submit"
            value="cancel"
            variant="outline"
            autoFocus={destructive}
          >
            {cancelLabel}
          </Button>
          <Button
            type="submit"
            value="confirm"
            variant={destructive ? 'destructive' : 'default'}
            autoFocus={!destructive}
          >
            {confirmLabel}
          </Button>
        </form>
      </div>
    </dialog>
  );
}
