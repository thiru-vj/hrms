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
      { title: 'Export index' },
    ]) {
      expect(screen.getByRole('heading', { level: 2, name: title })).toBeInTheDocument();
    }
    expect(screen.getByText('--primary-soft')).toBeInTheDocument();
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
