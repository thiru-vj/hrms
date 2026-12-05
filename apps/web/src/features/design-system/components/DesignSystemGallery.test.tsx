import { TooltipProvider } from '@hrms/ui-web';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { ThemeProvider } from '@/providers/ThemeProvider';
import { GALLERY_CATEGORIES } from '../catalog';
import { DesignSystemGallery } from './DesignSystemGallery';

function renderGallery() {
  return render(
    <ThemeProvider>
      <TooltipProvider>
        <DesignSystemGallery />
      </TooltipProvider>
    </ThemeProvider>,
  );
}

describe('DesignSystemGallery', () => {
  it('renders a section per category plus tokens and the export index', () => {
    renderGallery();
    for (const { title } of [
      { title: 'Tokens' },
      ...GALLERY_CATEGORIES,
      { title: 'Page primitives' },
      { title: 'Export index' },
    ]) {
      expect(screen.getByRole('heading', { level: 2, name: title })).toBeInTheDocument();
    }
    expect(screen.getByText('--primary-soft')).toBeInTheDocument();
  });

  it('demos the DataTable against the in-file fake service', async () => {
    const user = userEvent.setup();
    renderGallery();

    const table = screen.getByRole('table', { name: 'Sample employees' });
    expect(
      await within(table).findAllByRole('button', { name: /^Actions for / }, { timeout: 3000 }),
    ).toHaveLength(10);
    expect(screen.getByText('1–10 of 137')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Go to next page' }));
    expect(await screen.findByText('11–20 of 137', {}, { timeout: 3000 })).toBeInTheDocument();
  });

  it('validates the demo form with Zod', async () => {
    const user = userEvent.setup();
    renderGallery();

    await user.click(screen.getByRole('button', { name: 'Save profile' }));

    const form = screen.getByRole('button', { name: 'Save profile' }).closest('form');
    expect(form).not.toBeNull();
    if (!form) return;
    expect(within(form).getByText('Enter at least 2 characters.')).toBeInTheDocument();
    expect(within(form).getByText('Enter a valid email address.')).toBeInTheDocument();
    expect(within(form).getByText('Accept the policy to continue.')).toBeInTheDocument();
    expect(within(form).getByLabelText('Full name')).toHaveAttribute('aria-invalid', 'true');
  });
});
