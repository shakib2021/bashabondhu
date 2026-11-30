import { beforeEach, expect, test, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { getAdminSummary } from '../utils/adminApi';
import AdminOverview from './AdminOverview';

vi.mock('../utils/adminApi', () => ({
  getAdminSummary: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  getAdminSummary.mockResolvedValue({
    users: 18,
    posts: 7,
    pendingVerifications: 2,
    pendingReports: 3,
  });
});

test('shows platform totals and links to the corresponding admin queues', async () => {
  render(
    <MemoryRouter>
      <AdminOverview />
    </MemoryRouter>,
  );

  const overview = await screen.findByRole('region', { name: 'Platform overview' });
  expect(overview).toHaveTextContent('Registered users18');
  expect(overview).toHaveTextContent('Property posts7');
  expect(overview).toHaveTextContent('Pending verifications2');
  expect(overview).toHaveTextContent('Pending reports3');
  expect(screen.getByRole('link', { name: /Registered users/ })).toHaveAttribute('href', '/admin/users');
  expect(screen.getByRole('link', { name: /Pending reports/ })).toHaveAttribute('href', '/admin/reports');
  expect(screen.getByRole('link', { name: /Manage accounts/ })).toHaveAttribute('href', '/admin/users');
});

test('shows missing totals and retries after a summary request fails', async () => {
  getAdminSummary
    .mockRejectedValueOnce(new Error('Statistics service is unavailable.'))
    .mockResolvedValueOnce({});

  render(
    <MemoryRouter>
      <AdminOverview />
    </MemoryRouter>,
  );

  expect(await screen.findByRole('alert')).toHaveTextContent('Statistics service is unavailable.');
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

  const overview = await screen.findByRole('region', { name: 'Platform overview' });
  expect(overview).toHaveTextContent('Registered users—');
  expect(overview).toHaveTextContent('Pending reports—');
  expect(getAdminSummary).toHaveBeenCalledTimes(2);
});
