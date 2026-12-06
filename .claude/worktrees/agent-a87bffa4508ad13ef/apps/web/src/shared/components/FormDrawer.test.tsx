import { Input, Label } from '@hrms/ui-web';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { FormDrawer } from './FormDrawer';

function Harness({ onSubmit = vi.fn() }: { onSubmit?: () => void }) {
  const [open, setOpen] = useState(true);
  const [name, setName] = useState('');
  return (
    <>
      <p>drawer is {open ? 'open' : 'closed'}</p>
      <FormDrawer
        open={open}
        onOpenChange={setOpen}
        title="Edit department"
        isDirty={name !== ''}
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <Label htmlFor="name">Name</Label>
        <Input
          id="name"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
          }}
        />
      </FormDrawer>
    </>
  );
}

describe('FormDrawer', () => {
  it('closes straight away when nothing changed', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByText('drawer is closed')).toBeInTheDocument();
  });

  it('asks before discarding unsaved changes', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.type(screen.getByLabelText('Name'), 'Finance');

    await user.keyboard('{Escape}');
    expect(
      await screen.findByRole('alertdialog', { name: 'Discard changes?' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Keep editing' }));
    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    });
    expect(screen.getByText('drawer is open')).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveValue('Finance');

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await user.click(await screen.findByRole('button', { name: 'Discard' }));
    expect(screen.getByText('drawer is closed')).toBeInTheDocument();
  });

  it('submits through the footer button', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<Harness onSubmit={onSubmit} />);
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSubmit).toHaveBeenCalledOnce();
  });
});
