import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DemoModeBanner } from './DemoModeBanner';
import { ModeBadge } from './ModeBadge';

describe('DemoModeBanner', () => {
  it('shows in demo mode', () => {
    render(<DemoModeBanner mode="demo" />);
    expect(screen.getByRole('region', { name: 'Demo mode' })).toHaveTextContent(
      /nothing is sent to a server/,
    );
  });

  it('renders nothing in live mode', () => {
    const { container } = render(<DemoModeBanner mode="live" />);
    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByRole('region', { name: 'Demo mode' })).not.toBeInTheDocument();
  });
});

describe('ModeBadge', () => {
  it('labels the mode with text, not only color', () => {
    const { rerender } = render(<ModeBadge mode="demo" />);
    expect(screen.getByText('Demo')).toHaveAttribute('data-tone', 'warning');

    rerender(<ModeBadge mode="live" />);
    expect(screen.getByText('Live')).toHaveAttribute('data-tone', 'success');
  });
});
