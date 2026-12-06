import { render, screen } from '@testing-library/react';
import { CircleCheck } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { Badge, type BadgeTone } from '../badge';
import { StatusBadge } from '../status-badge';

describe('Badge', () => {
  const mapping: Record<BadgeTone, string[]> = {
    neutral: ['bg-elevated', 'text-foreground'],
    primary: ['bg-primary-soft', 'text-primary'],
    success: ['bg-secondary-soft', 'text-secondary-strong'],
    warning: ['bg-tertiary-soft', 'text-tertiary-strong'],
    danger: ['bg-destructive-soft', 'text-destructive-strong'],
    muted: ['border-border', 'text-muted-foreground'],
  };

  it.each(Object.entries(mapping))(
    'tone %s maps to soft background + strong text',
    (tone, classes) => {
      render(<Badge tone={tone as BadgeTone}>Label</Badge>);
      const badge = screen.getByText('Label');
      expect(badge).toHaveAttribute('data-tone', tone);
      for (const cls of classes) expect(badge).toHaveClass(cls);
    },
  );

  it('never puts muted text on the elevated background', () => {
    render(<Badge tone="muted">Muted</Badge>);
    expect(screen.getByText('Muted')).not.toHaveClass('bg-elevated');
  });

  it('defaults to neutral', () => {
    render(<Badge>Default</Badge>);
    expect(screen.getByText('Default')).toHaveAttribute('data-tone', 'neutral');
  });
});

describe('StatusBadge', () => {
  it('renders the label and a decorative icon', () => {
    const { container } = render(
      <StatusBadge tone="success" label="Approved" icon={CircleCheck} />,
    );
    const badge = screen.getByText('Approved');
    expect(badge).toHaveClass('bg-secondary-soft', 'text-secondary-strong');
    const icon = container.querySelector('[data-slot="status-badge-icon"]');
    expect(icon).toBeInTheDocument();
    expect(icon?.tagName.toLowerCase()).toBe('svg');
    expect(icon).toHaveAttribute('aria-hidden', 'true');
  });

  it('renders without an icon', () => {
    const { container } = render(<StatusBadge tone="warning" label="Pending" />);
    expect(screen.getByText('Pending')).toHaveClass('bg-tertiary-soft');
    expect(container.querySelector('svg')).toBeNull();
  });
});
