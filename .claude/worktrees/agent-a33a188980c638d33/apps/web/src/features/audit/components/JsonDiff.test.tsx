import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { changesToSnapshots, diffJson, summarizeDiff } from '../lib/json-diff';
import { JsonDiff } from './JsonDiff';

describe('diffJson', () => {
  it('classifies added, removed, changed and unchanged keys, recursively', () => {
    const node = diffJson(
      { name: 'HR', code: 'HR', address: { city: 'Pune', zip: '1' }, tags: ['a'] },
      { name: 'People', head: 'Sam', address: { city: 'Pune', zip: '2' }, tags: ['a', 'b'] },
    );
    expect(node.kind).toBe('object');
    if (node.kind !== 'object') return;
    const status = Object.fromEntries(node.children.map((c) => [c.key, c.node.status]));
    expect(status).toEqual({
      name: 'changed',
      code: 'removed',
      address: 'changed',
      tags: 'changed',
      head: 'added',
    });
    expect(summarizeDiff(node)).toEqual({ added: 2, removed: 1, changed: 2 });
  });

  it('treats identical values as unchanged and a missing side as added / removed', () => {
    expect(diffJson({ a: 1 }, { a: 1 }).status).toBe('unchanged');
    expect(diffJson(undefined, { a: 1 }).status).toBe('added');
    expect(diffJson({ a: 1 }, undefined).status).toBe('removed');
    expect(diffJson(1, '1').status).toBe('changed');
  });

  it('builds before / after snapshots from audit changes (null = absent)', () => {
    expect(
      changesToSnapshots([
        { field: 'phone', before: '1', after: '2' },
        { field: 'email', before: null, after: 'a@b.c' },
        { field: 'fax', before: '9', after: null },
      ]),
    ).toEqual({ before: { phone: '1', fax: '9' }, after: { phone: '2', email: 'a@b.c' } });
  });
});

describe('<JsonDiff>', () => {
  it('renders each key with its status, marker and screen-reader label', () => {
    const { container } = render(
      <JsonDiff
        label="Employee changes"
        before={{ status: 'ACTIVE', phone: '123', address: { city: 'Pune' } }}
        after={{ status: 'INACTIVE', email: 'j@x.io', address: { city: 'Pune' } }}
      />,
    );
    const region = screen.getByRole('group', { name: 'Employee changes' });
    expect(region).toBeInTheDocument();
    expect(screen.getByText('1 added · 1 removed · 1 changed')).toBeInTheDocument();

    const line = (text: string) =>
      screen.getByText(text, { exact: false }).closest('[data-status]');
    expect(line('"INACTIVE"')).toHaveAttribute('data-status', 'changed');
    expect(screen.getByText('"ACTIVE"').tagName).toBe('DEL');
    expect(screen.getByText('"INACTIVE"').tagName).toBe('INS');
    expect(line('"j@x.io"')).toHaveAttribute('data-status', 'added');
    expect(line('"j@x.io"')).toHaveClass('bg-secondary-soft');
    expect(line('"123"')).toHaveAttribute('data-status', 'removed');
    expect(line('"123"')).toHaveClass('bg-destructive-soft');
    expect(line('"Pune"')).toHaveAttribute('data-status', 'unchanged');
    expect(container.querySelectorAll('[data-status="changed"] .sr-only')[0]).toHaveTextContent(
      'changed:',
    );
  });

  it('can hide unchanged keys', () => {
    render(<JsonDiff before={{ a: 1, b: 2 }} after={{ a: 1, b: 3 }} hideUnchanged />);
    expect(screen.queryByText('a:', { exact: false })).not.toBeInTheDocument();
    expect(screen.getByText('b:', { exact: false })).toBeInTheDocument();
  });

  it('says when there are no differences', () => {
    render(<JsonDiff before={{ a: 1 }} after={{ a: 1 }} />);
    expect(screen.getByText('No differences')).toBeInTheDocument();
  });
});
