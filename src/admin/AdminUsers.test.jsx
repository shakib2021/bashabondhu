import { beforeEach, expect, test, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import AdminUserDetails from './AdminUserDetails';
import AdminUsers from './AdminUsers';
import {
  deleteAdminUser,
  getAdminUserDetails,
  getAdminUsers,
  updateAdminUserStatus,
  warnAdminUser,
} from '../utils/adminApi';

vi.mock('../utils/adminApi', () => ({
  deleteAdminUser: vi.fn(),
  getAdminUserDetails: vi.fn(),
  getAdminUsers: vi.fn(),
  updateAdminUserStatus: vi.fn(),
  warnAdminUser: vi.fn(),
}));

const userId = '650000000000000000000073';

beforeEach(() => {
  vi.clearAllMocks();
  getAdminUsers.mockResolvedValue([{
    id: userId,
    fullName: 'Rina Owner',
    email: 'rina@example.com',
    phone: '+8801700000000',
    role: 'owner',
    accountStatus: 'active',
    warningCount: 0,
    isVerified: false,
    createdAt: '2026-01-02T00:00:00.000Z',
  }]);
  getAdminUserDetails.mockResolvedValue({
    id: userId,
    fullName: 'Rina Owner',
    email: 'rina@example.com',
    phone: '+8801700000000',
    address: 'Dhaka',
    occupation: 'Teacher',
    role: 'owner',
    authProvider: 'google',
    accountStatus: 'active',
    ownerVerificationStatus: 'pending',
    warnings: [{ id: 'warning-1', reason: 'Provide accurate listing details.', createdAt: '2026-01-03T00:00:00.000Z' }],
    properties: [{
      id: 'property-1',
      title: 'Sunny room',
      accommodationType: 'Rental room',
      location: 'Dhanmondi',
      city: 'Dhaka',
      monthlyRent: 25000,
      rooms: 2,
      bedrooms: 1,
      bathrooms: 1,
      facilities: [],
      status: 'Available',
      moderationStatus: 'approved',
    }],
    marketplacePosts: [{
      id: 'item-1',
      title: 'Desk',
      price: 5000,
      condition: 'Good',
      location: 'Dhaka',
      status: 'available',
      moderationStatus: 'approved',
    }],
  });
  warnAdminUser.mockResolvedValue({ warningCount: 1 });
  updateAdminUserStatus.mockResolvedValue({});
  deleteAdminUser.mockResolvedValue({ success: true });
});

function renderAdminUsersRoutes() {
  return render(
    <MemoryRouter initialEntries={['/admin/users']}>
      <Routes>
        <Route path="/admin/users" element={<AdminUsers />} />
        <Route path="/admin/users/:userId" element={<AdminUserDetails />} />
      </Routes>
    </MemoryRouter>,
  );
}

test('admins can send a written warning and see the updated warning count', async () => {
  renderAdminUsersRoutes();

  await screen.findByText('Rina Owner');
  fireEvent.click(screen.getByRole('button', { name: 'Give warning' }));
  fireEvent.change(screen.getByLabelText('Warning message'), {
    target: { value: 'Provide accurate listing details.' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Send warning' }));

  await waitFor(() => {
    expect(warnAdminUser).toHaveBeenCalledWith(userId, 'Provide accurate listing details.');
  });
  expect(await screen.findByText('1')).toBeInTheDocument();
});

test('user name and email open a private details page with their posts', async () => {
  renderAdminUsersRoutes();

  fireEvent.click(await screen.findByRole('link', { name: 'rina@example.com' }));

  expect(await screen.findByRole('heading', { name: 'Rina Owner' })).toBeInTheDocument();
  expect(getAdminUserDetails).toHaveBeenCalledWith(userId);
  expect(screen.getByText('+8801700000000')).toBeInTheDocument();
  expect(screen.getByText('Warnings (1)')).toBeInTheDocument();
  expect(screen.getByText('Sunny room')).toBeInTheDocument();
  expect(screen.getByText('Desk')).toBeInTheDocument();
});

test('filters users by role and phone and protects administrator accounts', async () => {
  getAdminUsers.mockResolvedValue([
    {
      id: 'tenant-1',
      fullName: '',
      email: 'tenant@example.com',
      phone: '+8801800000000',
      role: 'tenant',
      accountStatus: 'suspended',
      createdAt: null,
    },
    {
      id: 'admin-1',
      fullName: 'Site Admin',
      email: 'admin@example.com',
      role: 'admin',
      accountStatus: 'active',
    },
  ]);
  renderAdminUsersRoutes();

  expect(await screen.findByText('Member')).toBeInTheDocument();
  expect(screen.getByText('Protected')).toBeInTheDocument();
  fireEvent.change(screen.getByRole('combobox', { name: 'Filter by role' }), {
    target: { value: 'tenant' },
  });
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search users' }), {
    target: { value: '+8801800000000' },
  });
  expect(screen.getByText('Member')).toBeInTheDocument();
  expect(screen.queryByText('Site Admin')).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search users' }), {
    target: { value: 'missing' },
  });
  expect(screen.getByText('No users match your search.')).toBeInTheDocument();
});

test('confirms and deletes a non-admin account', async () => {
  const confirm = vi.spyOn(window, 'confirm')
    .mockReturnValueOnce(false)
    .mockReturnValue(true);
  renderAdminUsersRoutes();

  await screen.findByText('Rina Owner');
  fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
  expect(deleteAdminUser).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
  await waitFor(() => expect(deleteAdminUser).toHaveBeenCalledWith(userId));
  expect(await screen.findByText('There are no user accounts.')).toBeInTheDocument();
  confirm.mockRestore();
});

test('confirms account suspension and reactivation and reports update failures', async () => {
  const confirm = vi.spyOn(window, 'confirm')
    .mockReturnValueOnce(false)
    .mockReturnValue(true);
  renderAdminUsersRoutes();

  await screen.findByText('Rina Owner');
  fireEvent.click(screen.getByRole('button', { name: 'Suspend' }));
  expect(updateAdminUserStatus).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'Suspend' }));
  await waitFor(() => expect(updateAdminUserStatus).toHaveBeenCalledWith(userId, 'suspended'));
  expect(await screen.findByRole('button', { name: 'Reactivate' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Reactivate' }));
  await waitFor(() => expect(updateAdminUserStatus).toHaveBeenCalledWith(userId, 'active'));
  confirm.mockRestore();

  const confirmRetry = vi.spyOn(window, 'confirm').mockReturnValue(true);
  updateAdminUserStatus.mockRejectedValueOnce(new Error('Account update failed.'));
  fireEvent.click(screen.getByRole('button', { name: 'Suspend' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Account update failed.');
  confirmRetry.mockRestore();
});

test('shows user-list failures and an empty account state', async () => {
  getAdminUsers.mockRejectedValueOnce(new Error('User directory unavailable.'));
  const firstRender = renderAdminUsersRoutes();
  expect(await screen.findByRole('alert')).toHaveTextContent('User directory unavailable.');
  firstRender.unmount();

  getAdminUsers.mockResolvedValueOnce([]);
  renderAdminUsersRoutes();
  expect(await screen.findByText('There are no user accounts.')).toBeInTheDocument();
});

test('shows safe placeholders for incomplete private account data and posts', async () => {
  getAdminUserDetails.mockResolvedValue({
    id: userId,
    fullName: '',
    email: '',
    role: 'tenant',
    accountStatus: '',
    createdAt: 'not-a-date',
    updatedAt: null,
    warnings: [],
    properties: [{
      id: 'sparse-property',
      title: 'Undescribed room',
      accommodationType: '',
      location: '',
      city: '',
      monthlyRent: 0,
      rooms: 0,
      bedrooms: 0,
      bathrooms: 0,
      facilities: [],
      status: 'Available',
    }],
    marketplacePosts: [{
      id: 'sparse-item',
      title: 'Used chair',
      location: '',
      condition: '',
      price: 0,
      status: 'available',
      createdAt: 'invalid',
    }],
  });
  renderAdminUsersRoutes();

  fireEvent.click(await screen.findByRole('link', { name: 'rina@example.com' }));

  expect(await screen.findByRole('heading', { name: 'User' })).toBeInTheDocument();
  expect(screen.getByText('Not applicable')).toBeInTheDocument();
  expect(screen.getByText('No warnings have been issued.')).toBeInTheDocument();
  expect(screen.getAllByText('No description provided.')).toHaveLength(2);
  expect(screen.queryByText('Facilities:')).not.toBeInTheDocument();
  expect(screen.getByText('Undescribed room')).toBeInTheDocument();
  expect(screen.getByText('Used chair')).toBeInTheDocument();
});

test('reports private account detail loading errors', async () => {
  getAdminUserDetails.mockRejectedValueOnce(new Error('Private account details unavailable.'));
  renderAdminUsersRoutes();

  fireEvent.click(await screen.findByRole('link', { name: 'rina@example.com' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('Private account details unavailable.');
});
