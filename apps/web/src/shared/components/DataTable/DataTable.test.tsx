import { AppError, type ListQuery, type Page } from '@hrms/data-access';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { badgeColumn, createActionsColumn, dateColumn, textColumn } from './columns';
import { DataTable, type DataTableProps } from './DataTable';
import type { DataTableColumnDef } from './types';

interface Person {
  id: string;
  name: string;
  status: 'ACTIVE' | 'INACTIVE';
  hiredOn: string;
}

const onEdit = vi.fn();

const COLUMNS: DataTableColumnDef<Person>[] = [
  textColumn<Person>({ id: 'name', header: 'Name', accessor: (p) => p.name, enableHiding: false }),
  badgeColumn<Person, Person['status']>({
    id: 'status',
    header: 'Status',
    accessor: (p) => p.status,
    tone: { ACTIVE: 'success', INACTIVE: 'muted' },
    label: { ACTIVE: 'Active', INACTIVE: 'Inactive' },
  }),
  dateColumn<Person>({
    id: 'hiredOn',
    header: 'Hired',
    accessor: (p) => p.hiredOn,
    enableSorting: false,
  }),
  createActionsColumn<Person>([{ label: 'Edit', onSelect: onEdit }], { rowLabel: (p) => p.name }),
];

const PAGE: Page<Person> = {
  items: [
    { id: 'p1', name: 'Ada Lovelace', status: 'ACTIVE', hiredOn: '2024-03-08' },
    { id: 'p2', name: 'Alan Turing', status: 'INACTIVE', hiredOn: '2023-11-20' },
  ],
  page: { number: 0, size: 2, totalElements: 5, totalPages: 3 },
};

function renderTable(props: Partial<DataTableProps<Person>> = {}) {
  const onQueryChange = vi.fn();
  const query: ListQuery = { page: 0, size: 2, sort: [] };
  render(
    <DataTable<Person>
      label="People"
      data={PAGE}
      columns={COLUMNS}
      query={query}
      onQueryChange={onQueryChange}
      getRowId={(p) => p.id}
      {...props}
    />,
  );
  return { onQueryChange };
}

describe('DataTable', () => {
  it('renders rows, formatted cells and the range summary', () => {
    renderTable();
    const table = screen.getByRole('table', { name: 'People' });
    expect(within(table).getByRole('cell', { name: 'Ada Lovelace' })).toBeInTheDocument();
    expect(within(table).getByText('Inactive')).toBeInTheDocument();
    expect(within(table).getByText('Mar 8, 2024')).toBeInTheDocument();
    expect(screen.getByText('1–2 of 5')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Actions for Ada Lovelace' })).toBeInTheDocument();
  });

  it('asks for server sorting when a sortable header is clicked', async () => {
    const user = userEvent.setup();
    const { onQueryChange } = renderTable({
      query: { page: 2, size: 2, sort: [{ field: 'name', direction: 'asc' }] },
    });

    const nameHeader = screen.getByRole('columnheader', { name: /Name/ });
    expect(nameHeader).toHaveAttribute('aria-sort', 'ascending');
    expect(screen.getByRole('columnheader', { name: /Status/ })).toHaveAttribute(
      'aria-sort',
      'none',
    );
    expect(screen.getByRole('columnheader', { name: 'Hired' })).not.toHaveAttribute('aria-sort');

    await user.click(within(nameHeader).getByRole('button'));
    expect(onQueryChange).toHaveBeenLastCalledWith({
      page: 0,
      size: 2,
      sort: [{ field: 'name', direction: 'desc' }],
    });

    await user.click(
      within(screen.getByRole('columnheader', { name: /Status/ })).getByRole('button'),
    );
    expect(onQueryChange).toHaveBeenLastCalledWith({
      page: 0,
      size: 2,
      sort: [{ field: 'status', direction: 'asc' }],
    });
  });

  it('pages through the server results', async () => {
    const user = userEvent.setup();
    const { onQueryChange } = renderTable();

    expect(screen.getByRole('button', { name: 'Go to previous page' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Go to next page' }));
    expect(onQueryChange).toHaveBeenLastCalledWith({ page: 1, size: 2, sort: [] });

    await user.click(screen.getByRole('button', { name: 'Page 3' }));
    expect(onQueryChange).toHaveBeenLastCalledWith({ page: 2, size: 2, sort: [] });
    expect(screen.getByRole('button', { name: 'Page 1' })).toHaveAttribute('aria-current', 'page');
  });

  it('shows skeleton rows while the first page loads', () => {
    renderTable({ data: undefined, isLoading: true });
    expect(screen.getByRole('status')).toHaveTextContent('Loading People');
    expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByRole('cell', { name: 'Ada Lovelace' })).not.toBeInTheDocument();
    expect(screen.queryByText(/of 5/)).not.toBeInTheDocument();
  });

  it('shows the empty state, or a custom one', () => {
    const empty: Page<Person> = {
      items: [],
      page: { number: 0, size: 2, totalElements: 0, totalPages: 0 },
    };
    const { unmount } = render(
      <DataTable<Person>
        label="People"
        data={empty}
        columns={COLUMNS}
        query={{}}
        onQueryChange={vi.fn()}
        getRowId={(p) => p.id}
      />,
    );
    expect(screen.getByText('No results')).toBeInTheDocument();
    unmount();

    renderTable({ data: empty, empty: <p>No people yet</p> });
    expect(screen.getByText('No people yet')).toBeInTheDocument();
  });

  it('shows the error state with a retry', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    renderTable({ data: undefined, error: AppError.of('NETWORK_ERROR'), onRetry });

    expect(screen.getByRole('alert')).toHaveTextContent('Can’t reach the server');
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('selects rows and reports the selection', async () => {
    const user = userEvent.setup();
    const onRowSelectionChange = vi.fn();
    renderTable({ enableRowSelection: true, onRowSelectionChange, rowLabel: (p) => p.name });

    await user.click(screen.getByRole('checkbox', { name: 'Select Alan Turing' }));
    expect(onRowSelectionChange).toHaveBeenLastCalledWith({ p2: true });

    await user.click(screen.getByRole('checkbox', { name: 'Select all rows on this page' }));
    expect(onRowSelectionChange).toHaveBeenLastCalledWith({ p1: true, p2: true });
  });

  it('opens rows from the keyboard', async () => {
    const user = userEvent.setup();
    const onRowClick = vi.fn();
    renderTable({ onRowClick });

    const rows = screen.getAllByRole('row').slice(1);
    rows[0]?.focus();
    await user.keyboard('{ArrowDown}');
    expect(rows[1]).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onRowClick).toHaveBeenCalledWith(PAGE.items[1]);
  });
});
