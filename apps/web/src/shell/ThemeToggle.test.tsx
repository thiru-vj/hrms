import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { appConfig } from '@/config/app.config';
import { ThemeProvider } from '@/providers/ThemeProvider';
import { ThemeToggle } from './ThemeToggle';
import type { ThemeToggleProps } from './ThemeToggle';

function renderToggle(props: ThemeToggleProps = {}) {
  return render(
    <ThemeProvider>
      <ThemeToggle {...props} />
    </ThemeProvider>,
  );
}

describe('ThemeToggle (segmented)', () => {
  it('defaults to the system theme', () => {
    renderToggle();
    expect(screen.getByRole('group', { name: 'Color theme' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'System theme' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('switches to dark, applies the class and persists the choice', async () => {
    const user = userEvent.setup();
    renderToggle();

    await user.click(screen.getByRole('button', { name: 'Dark theme' }));

    expect(screen.getByRole('button', { name: 'Dark theme' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(document.documentElement).toHaveClass('dark');
    expect(localStorage.getItem(appConfig.themeStorageKey)).toBe('dark');

    await user.click(screen.getByRole('button', { name: 'Light theme' }));

    expect(document.documentElement).toHaveClass('light');
    expect(document.documentElement).not.toHaveClass('dark');
  });
});

describe('ThemeToggle (menu)', () => {
  it('lists light / dark / system with the current choice checked', async () => {
    const user = userEvent.setup();
    renderToggle({ variant: 'menu' });

    await user.click(screen.getByRole('button', { name: 'Theme' }));

    expect(screen.getByRole('menuitemradio', { name: 'Light theme' })).toHaveAttribute(
      'aria-checked',
      'false',
    );
    expect(screen.getByRole('menuitemradio', { name: 'System theme' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  it('applies and persists the picked theme', async () => {
    const user = userEvent.setup();
    renderToggle({ variant: 'menu' });

    await user.click(screen.getByRole('button', { name: 'Theme' }));
    await user.click(screen.getByRole('menuitemradio', { name: 'Dark theme' }));

    expect(document.documentElement).toHaveClass('dark');
    expect(localStorage.getItem(appConfig.themeStorageKey)).toBe('dark');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });
});
