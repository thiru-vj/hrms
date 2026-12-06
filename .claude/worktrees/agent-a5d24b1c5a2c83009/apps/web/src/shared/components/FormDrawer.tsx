'use client';

import {
  Button,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  Spinner,
  cn,
} from '@hrms/ui-web';
import { useState, type ReactNode, type SubmitEvent } from 'react';
import { ConfirmDialog } from './ConfirmDialog';

const SIZES = {
  md: 'sm:max-w-md',
  lg: 'sm:max-w-lg',
  xl: 'sm:max-w-2xl',
} as const;

export interface FormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  /** The form fields. They scroll; header and footer stay put. */
  children: ReactNode;
  /** Usually `form.handleSubmit(onValid)`. The drawer renders the `<form>` element. */
  onSubmit: (event: SubmitEvent<HTMLFormElement>) => unknown;
  /** Unsaved changes: closing asks for confirmation first. Usually `form.formState.isDirty`. */
  isDirty?: boolean;
  /** Submit in flight: buttons disable and the drawer can't be closed. */
  isPending?: boolean;
  /** Default "Save". */
  submitLabel?: string;
  /** Default "Cancel". */
  cancelLabel?: string;
  /** Disable Submit (e.g. nothing to save yet). */
  submitDisabled?: boolean;
  /** Extra footer content on the left (e.g. a "Delete" button). */
  footerStart?: ReactNode;
  /** Panel width from `sm` up. Default `lg`. */
  size?: keyof typeof SIZES;
  side?: 'left' | 'right';
}

/**
 * Side sheet for create / edit forms: title, scrollable body, sticky Cancel / Submit footer.
 * Closing with unsaved changes (Escape, overlay, ×, Cancel) asks "Discard changes?" first.
 *
 * Wrap it in `<Form {...form}>` so fields inside can use FormField.
 */
export function FormDrawer({
  open,
  onOpenChange,
  title,
  description,
  children,
  onSubmit,
  isDirty = false,
  isPending = false,
  submitLabel = 'Save',
  cancelLabel = 'Cancel',
  submitDisabled = false,
  footerStart,
  size = 'lg',
  side = 'right',
}: FormDrawerProps) {
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  function requestClose() {
    if (isPending) return;
    if (isDirty) {
      setConfirmDiscard(true);
      return;
    }
    onOpenChange(false);
  }

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={(next) => {
          if (next) onOpenChange(true);
          else requestClose();
        }}
      >
        <SheetContent
          side={side}
          className={cn('w-full gap-0 p-0', SIZES[size])}
          aria-busy={isPending || undefined}
        >
          <SheetHeader className="border-border border-b pr-12">
            <SheetTitle>{title}</SheetTitle>
            {description ? <SheetDescription>{description}</SheetDescription> : null}
          </SheetHeader>
          <form
            noValidate
            onSubmit={(event) => {
              void onSubmit(event);
            }}
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="flex-1 space-y-5 overflow-y-auto p-4">{children}</div>
            <SheetFooter className="border-border bg-surface mt-0 flex-row items-center justify-end border-t">
              {footerStart ? <div className="mr-auto">{footerStart}</div> : null}
              <Button variant="outline" disabled={isPending} onClick={requestClose}>
                {cancelLabel}
              </Button>
              <Button
                type="submit"
                disabled={isPending || submitDisabled}
                aria-busy={isPending || undefined}
              >
                {isPending ? <Spinner size="sm" label="Saving" /> : null}
                {submitLabel}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
      <ConfirmDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        title="Discard changes?"
        description="You have unsaved changes. If you close this panel, they will be lost."
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        variant="destructive"
        onConfirm={() => {
          onOpenChange(false);
        }}
      />
    </>
  );
}
