import { AppError } from '@hrms/data-access';
import { Button } from '@hrms/ui-web';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmDialog, type ConfirmDialogProps } from './ConfirmDialog';

function renderDialog(props: Partial<ConfirmDialogProps> = {}) {
  const onConfirm = vi.fn();
  render(
    <ConfirmDialog
      trigger={<Button>Reject</Button>}
      title="Reject this request?"
      description="The employee is notified."
      confirmLabel="Reject request"
      variant="destructive"
      onConfirm={onConfirm}
      {...props}
    />,
  );
  return { onConfirm: (props.onConfirm as typeof onConfirm | undefined) ?? onConfirm };
}

describe('ConfirmDialog', () => {
  it('requires a reason before confirming', async () => {
    const user = userEvent.setup();
    const { onConfirm } = renderDialog({ reason: { label: 'Comment' } });

    await user.click(screen.getByRole('button', { name: 'Reject' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Reject this request?' });
    const textarea = screen.getByLabelText('Comment');
    expect(textarea).toHaveFocus();

    await user.click(screen.getByRole('button', { name: 'Reject request' }));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByText('Enter a comment.')).toBeInTheDocument();
    expect(textarea).toHaveAttribute('aria-invalid', 'true');

    await user.type(textarea, '  Not enough cover that week  ');
    await user.click(screen.getByRole('button', { name: 'Reject request' }));
    expect(onConfirm).toHaveBeenCalledWith('Not enough cover that week');
    await waitFor(() => {
      expect(dialog).not.toBeInTheDocument();
    });
  });

  it('stays open and pending while an async confirm runs, then shows its error', async () => {
    const user = userEvent.setup();
    let rejectConfirm: (error: unknown) => void = () => undefined;
    const onConfirm = vi.fn(
      () =>
        new Promise<void>((_resolve, reject) => {
          rejectConfirm = reject;
        }),
    );
    renderDialog({ onConfirm });

    await user.click(screen.getByRole('button', { name: 'Reject' }));
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: /Reject request/ }));

    expect(screen.getByRole('button', { name: /Reject request/ })).toBeDisabled();
    await user.keyboard('{Escape}');
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();

    rejectConfirm(AppError.of('INVALID_STATE_TRANSITION'));
    expect(
      await screen.findByText('This action is no longer possible for this item.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Reject request/ })).toBeEnabled();
  });

  it('confirms without a reason when none is asked for', async () => {
    const user = userEvent.setup();
    const { onConfirm } = renderDialog();
    await user.click(screen.getByRole('button', { name: 'Reject' }));
    await user.click(screen.getByRole('button', { name: 'Reject request' }));
    expect(onConfirm).toHaveBeenCalledWith('');
  });
});
