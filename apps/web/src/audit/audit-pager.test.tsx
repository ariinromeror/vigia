import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { AuditPager } from './audit-pager.tsx';

it('last page shows a short range and disables Siguiente', () => {
  render(<AuditPager page={5} total={46} onPage={vi.fn()} />);
  expect(screen.getByText('41–46 de 46 líneas')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Siguiente' })).toBeDisabled();
});

it('Anterior asks for the page before', async () => {
  const onPage = vi.fn();
  render(<AuditPager page={3} total={46} onPage={onPage} />);
  await userEvent.click(screen.getByRole('button', { name: 'Anterior' }));
  expect(onPage).toHaveBeenCalledWith(2);
});
