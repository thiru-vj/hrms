'use client';

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  Button,
  Label,
  Spinner,
  Textarea,
} from '@hrms/ui-web';
import { useId, useRef, useState, type ReactNode } from 'react';
import { getErrorCopy } from '../errors/errorCopy';

export interface ConfirmReasonOptions {
  /** Default "Reason". */
  label?: string;
  placeholder?: string;
  /** Block confirming until a reason is entered. Default true. */
  required?: boolean;
  /** Minimum length after trimming (when required). Default 1. */
  minLength?: number;
  /** Default 500. */
  maxLength?: number;
}

export interface ConfirmDialogProps {
  /** Element that opens the dialog (wrapped with `asChild`). Omit when controlling `open`. */
  trigger?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  /** Default "Confirm". */
  confirmLabel?: string;
  /** Default "Cancel". */
  cancelLabel?: string;
  /** `destructive` for irreversible / negative actions (reject, deactivate, delete). */
  variant?: 'default' | 'destructive';
  /** Ask for a reason (e.g. reject requires a comment). `true` = required, default copy. */
  reason?: boolean | ConfirmReasonOptions;
  /**
   * Called with the trimmed reason (`''` when none). A returned promise keeps the dialog open
   * and pending until it settles; it closes on success and shows the error on failure.
   */
  onConfirm: (reason: string) => unknown;
  /** Extra content between the description and the footer. */
  children?: ReactNode;
}

function resolveReason(
  reason: ConfirmDialogProps['reason'],
): Required<ConfirmReasonOptions> | null {
  if (!reason) return null;
  const options = reason === true ? {} : reason;
  return {
    label: options.label ?? 'Reason',
    placeholder: options.placeholder ?? '',
    required: options.required ?? true,
    minLength: options.minLength ?? 1,
    maxLength: options.maxLength ?? 500,
  };
}

/**
 * Confirmation for destructive or state-changing actions (doc 08 §4), on AlertDialog.
 * Focus starts on the reason field when there is one, otherwise on Cancel, and returns
 * to the trigger on close. Closing is blocked while the confirm action is pending.
 */
export function ConfirmDialog({
  trigger,
  open: openProp,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'default',
  reason: reasonProp,
  onConfirm,
  children,
}: ConfirmDialogProps) {
  const [openState, setOpenState] = useState(false);
  const open = openProp ?? openState;
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const reasonId = useId();
  const reasonErrorId = useId();
  const reasonOptions = resolveReason(reasonProp);

  function setOpen(next: boolean) {
    if (!next && pending) return;
    if (!next) {
      setReason('');
      setReasonError(null);
      setActionError(null);
    }
    if (openProp === undefined) setOpenState(next);
    onOpenChange?.(next);
  }

  async function confirm() {
    const trimmed = reason.trim();
    if (reasonOptions?.required && trimmed.length < reasonOptions.minLength) {
      setReasonError(
        reasonOptions.minLength > 1
          ? `Enter at least ${reasonOptions.minLength} characters.`
          : `Enter a ${reasonOptions.label.toLowerCase()}.`,
      );
      textareaRef.current?.focus();
      return;
    }
    setActionError(null);
    setPending(true);
    try {
      await onConfirm(trimmed);
      setPending(false);
      setReason('');
      if (openProp === undefined) setOpenState(false);
      onOpenChange?.(false);
    } catch (error) {
      setPending(false);
      setActionError(getErrorCopy(error).description);
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      {trigger ? <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger> : null}
      <AlertDialogContent
        onOpenAutoFocus={(event) => {
          if (reasonOptions) {
            event.preventDefault();
            textareaRef.current?.focus();
          }
        }}
        onEscapeKeyDown={(event) => {
          if (pending) event.preventDefault();
        }}
      >
        <form
          noValidate
          className="contents"
          onSubmit={(event) => {
            event.preventDefault();
            void confirm();
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>{title}</AlertDialogTitle>
            {description ? <AlertDialogDescription>{description}</AlertDialogDescription> : null}
          </AlertDialogHeader>
          {children}
          {reasonOptions ? (
            <div className="space-y-1.5">
              <Label htmlFor={reasonId}>
                {reasonOptions.label}
                {reasonOptions.required ? null : (
                  <span className="text-muted-foreground font-normal"> (optional)</span>
                )}
              </Label>
              <Textarea
                ref={textareaRef}
                id={reasonId}
                value={reason}
                placeholder={reasonOptions.placeholder}
                maxLength={reasonOptions.maxLength}
                required={reasonOptions.required}
                disabled={pending}
                aria-invalid={reasonError ? true : undefined}
                aria-describedby={reasonError ? reasonErrorId : undefined}
                onChange={(event) => {
                  setReason(event.target.value);
                  if (reasonError) setReasonError(null);
                }}
              />
              {reasonError ? (
                <p id={reasonErrorId} className="text-destructive-strong text-sm">
                  {reasonError}
                </p>
              ) : null}
            </div>
          ) : null}
          {actionError ? (
            <p role="alert" className="text-destructive-strong text-sm">
              {actionError}
            </p>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>{cancelLabel}</AlertDialogCancel>
            <Button
              type="submit"
              variant={variant === 'destructive' ? 'destructive' : 'primary'}
              disabled={pending}
              aria-busy={pending || undefined}
            >
              {pending ? <Spinner size="sm" label="Working" /> : null}
              {confirmLabel}
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
