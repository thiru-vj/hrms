import { AppError, type AppErrorKind } from '@hrms/data-access';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ErrorState } from './ErrorState';

describe('ErrorState', () => {
  it.each<[AppErrorKind, string, string]>([
    ['forbidden', 'FORBIDDEN', 'You don’t have access to this'],
    ['not_found', 'NOT_FOUND', 'We couldn’t find that'],
    ['network', 'NETWORK_ERROR', 'Can’t reach the server'],
    ['unauthenticated', 'UNAUTHENTICATED', 'Your session has ended'],
    ['rate_limited', 'RATE_LIMITED', 'Too many requests'],
    ['server', 'SERVER_ERROR', 'Something went wrong'],
  ])('shows friendly copy for %s', (kind, code, title) => {
    render(<ErrorState error={new AppError(kind, code)} />);
    expect(screen.getByRole('alert')).toHaveTextContent(title);
  });

  it('uses the specific message of a known domain code', () => {
    render(<ErrorState error={AppError.of('LEAVE_OVERLAP')} />);
    expect(screen.getByText('This changed while you were working')).toBeInTheDocument();
    expect(
      screen.getByText('These dates overlap another pending or approved leave.'),
    ).toBeInTheDocument();
  });

  it('normalizes unknown errors without leaking their message', () => {
    render(<ErrorState error={new Error('TypeError: x is undefined at foo.js:1')} />);
    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    expect(screen.queryByText(/foo\.js/)).not.toBeInTheDocument();
  });

  it('shows a copyable correlation id and a retry button', async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText');
    const onRetry = vi.fn();
    render(
      <ErrorState
        error={AppError.of('SERVER_ERROR', undefined, { correlationId: 'corr-7f3a' })}
        onRetry={onRetry}
      />,
    );

    expect(screen.getByText('corr-7f3a')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Copy reference' }));
    expect(writeText).toHaveBeenCalledWith('corr-7f3a');
    expect(await screen.findByRole('button', { name: 'Reference copied' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('omits the reference and retry when there are none', () => {
    render(<ErrorState error={AppError.of('FORBIDDEN')} />);
    expect(screen.queryByText('Reference:')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
  });
});
