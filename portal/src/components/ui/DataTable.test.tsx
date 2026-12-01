import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DataTable, type Column } from './DataTable';
import { setViewport } from '@/test/viewport';

interface Row { id: string; name: string; amount: number }
const cols: Column<Row>[] = [
  { key: 'name', header: 'Name', cell: (r) => r.name, sortValue: (r) => r.name, primary: true },
  { key: 'amount', header: 'Amount', cell: (r) => `₹${r.amount}`, sortValue: (r) => r.amount, align: 'right' },
];
const rows: Row[] = Array.from({ length: 25 }, (_, i) => ({ id: `r${i}`, name: `Client ${String(i).padStart(2, '0')}`, amount: (i * 37) % 100 }));

describe('DataTable', () => {
  it('shows a loading state', () => {
    render(<DataTable label="Clients" columns={cols} rows={undefined} rowKey={(r) => r.id} loading />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading Clients');
  });
  it('shows an empty state with action', () => {
    render(<DataTable label="Clients" columns={cols} rows={[]} rowKey={(r) => r.id} emptyTitle="No clients" emptyAction={<button>Add</button>} />);
    expect(screen.getByRole('heading', { name: 'No clients' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add' })).toBeInTheDocument();
  });
  it('shows a friendly error with retry', async () => {
    const retry = vi.fn();
    render(<DataTable label="Clients" columns={cols} rows={undefined} rowKey={(r) => r.id} error={{ code: '42501', message: 'rls' }} onRetry={retry} />);
    expect(screen.getByRole('alert')).toHaveTextContent("don't have permission");
    await userEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(retry).toHaveBeenCalled();
  });
  it('paginates client-side', async () => {
    render(<DataTable label="Clients" columns={cols} rows={rows} rowKey={(r) => r.id} pageSize={10} />);
    expect(screen.getAllByRole('row')).toHaveLength(11);
    expect(screen.getByText(/Page 1 of 3/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(screen.getByText(/Page 2 of 3/)).toBeInTheDocument();
    expect(screen.getByText('Client 10')).toBeInTheDocument();
  });
  it('sorts by a column via keyboard-operable header buttons and sets aria-sort', async () => {
    render(<DataTable label="Clients" columns={cols} rows={rows} rowKey={(r) => r.id} pageSize={5} />);
    const header = screen.getByRole('columnheader', { name: /Amount/ });
    expect(header).toHaveAttribute('aria-sort', 'none');
    await userEvent.click(within(header).getByRole('button'));
    expect(header).toHaveAttribute('aria-sort', 'ascending');
    const first = screen.getAllByRole('row')[1]!;
    expect(first).toHaveTextContent('₹0');
    await userEvent.click(within(header).getByRole('button'));
    expect(header).toHaveAttribute('aria-sort', 'descending');
  });
  it('activates rows with Enter', async () => {
    const act = vi.fn();
    render(<DataTable label="Clients" columns={cols} rows={rows.slice(0, 2)} rowKey={(r) => r.id} onRowActivate={act} />);
    const row = screen.getAllByRole('row')[1]!;
    row.focus();
    await userEvent.keyboard('{Enter}');
    expect(act).toHaveBeenCalledWith(rows[0]);
  });
  it('becomes stacked cards below 768px', () => {
    setViewport(false);
    render(<DataTable label="Clients" columns={cols} rows={rows.slice(0, 3)} rowKey={(r) => r.id} />);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Clients' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getByLabelText('Sort')).toBeInTheDocument();
  });
});
