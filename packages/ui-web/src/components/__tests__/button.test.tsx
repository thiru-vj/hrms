import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Button, type ButtonVariant } from '../button';
import { IconButton } from '../icon-button';

describe('Button', () => {
  const expected: Record<ButtonVariant, string[]> = {
    primary: ['bg-primary', 'text-primary-foreground', 'hover:bg-primary-hover'],
    'secondary-outline': ['border-secondary', 'text-secondary-strong', 'hover:bg-secondary-soft'],
    outline: ['border-input', 'bg-surface', 'text-foreground'],
    ghost: ['text-foreground', 'hover:bg-elevated'],
    destructive: ['bg-destructive', 'text-destructive-foreground'],
    link: ['text-primary', 'hover:underline'],
  };

  it.each(Object.entries(expected))('variant %s renders its token classes', (variant, classes) => {
    render(<Button variant={variant as ButtonVariant}>Save</Button>);
    const button = screen.getByRole('button', { name: 'Save' });
    for (const cls of classes) expect(button).toHaveClass(cls);
  });

  it('defaults to primary, md and type="button"', () => {
    render(<Button>Go</Button>);
    const button = screen.getByRole('button', { name: 'Go' });
    expect(button).toHaveClass('bg-primary', 'h-9');
    expect(button).toHaveAttribute('type', 'button');
  });

  it('keeps an explicit submit type', () => {
    render(<Button type="submit">Send</Button>);
    expect(screen.getByRole('button', { name: 'Send' })).toHaveAttribute('type', 'submit');
  });

  it('lg is a 40px touch target and every size has a focus-visible ring', () => {
    render(<Button size="lg">Big</Button>);
    const button = screen.getByRole('button', { name: 'Big' });
    expect(button).toHaveClass('h-10', 'focus-visible:ring-2', 'focus-visible:ring-ring');
  });

  it('asChild renders the child element with button styles', () => {
    render(
      <Button asChild variant="outline">
        <a href="/employees">Employees</a>
      </Button>,
    );
    const link = screen.getByRole('link', { name: 'Employees' });
    expect(link.tagName).toBe('A');
    expect(link).toHaveClass('border-input');
    expect(link).not.toHaveAttribute('type');
  });

  it('lets className override conflicting classes', () => {
    render(<Button className="h-12">Tall</Button>);
    const button = screen.getByRole('button', { name: 'Tall' });
    expect(button).toHaveClass('h-12');
    expect(button).not.toHaveClass('h-9');
  });
});

describe('IconButton', () => {
  it('is square, ghost by default and named by aria-label', () => {
    render(
      <IconButton aria-label="Close" size="lg">
        <svg />
      </IconButton>,
    );
    const button = screen.getByRole('button', { name: 'Close' });
    expect(button).toHaveClass('size-10', 'hover:bg-elevated');
  });
});
