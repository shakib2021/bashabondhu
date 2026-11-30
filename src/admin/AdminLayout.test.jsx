import { vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { clearUserProfile, getStoredUser } from '../utils/authStorage';
import { getUserInfo } from '../utils/userApi';
import AdminLayout from './AdminLayout';

vi.mock('../utils/authStorage', () => ({
  clearUserProfile: vi.fn(),
  getStoredUser: vi.fn(),
}));

vi.mock('../utils/userApi', () => ({
  getUserInfo: vi.fn(),
}));

function LoginDestination() {
  const location = useLocation();
  return <p>Login page {location.state?.from}</p>;
}

function renderAdminRoutes(initialEntries = ['/admin']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <Routes>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<h1>Admin overview</h1>} />
          <Route path="users" element={<h1>User management</h1>} />
          <Route path="profile" element={<h1>Admin profile</h1>} />
        </Route>
        <Route path="/owner" element={<p>Owner workspace</p>} />
        <Route path="/tenant/dashboard" element={<p>Tenant workspace</p>} />
        <Route path="/login" element={<LoginDestination />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  getStoredUser.mockReturnValue({
    email: 'admin@example.com',
    role: 'admin',
    token: 'admin-token',
  });
  getUserInfo.mockResolvedValue({
    id: 'admin-id',
    fullName: 'Site Admin',
    email: 'admin@example.com',
    profileImage: '',
    role: 'admin',
  });
});

test('shows admin navigation and the overview to an administrator', async () => {
  renderAdminRoutes();

  expect(await screen.findByRole('heading', { name: 'Admin overview' })).toBeInTheDocument();
  expect(screen.getByRole('navigation', { name: 'Admin navigation' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /pending verification/i })).toHaveAttribute('href', '/admin/verifications');
  expect(screen.getAllByRole('link', { name: 'My profile' })).toHaveLength(2);
  expect(screen.getAllByRole('link', { name: 'My profile' })[0]).toHaveAttribute('href', '/admin/profile');
  expect(screen.getByText('Site Admin')).toBeInTheDocument();
});

test('redirects an owner away from the admin workspace', async () => {
  getUserInfo.mockResolvedValue({
    id: 'owner-id',
    fullName: 'Property Owner',
    email: 'owner@example.com',
    role: 'owner',
  });

  renderAdminRoutes();

  expect(await screen.findByText('Owner workspace')).toBeInTheDocument();
});

test('redirects signed-out admins and preserves their requested location', async () => {
  getStoredUser.mockReturnValue(null);

  renderAdminRoutes(['/admin/users?role=owner']);

  expect(await screen.findByText('Login page /admin/users?role=owner')).toBeInTheDocument();
});

test('redirects non-admin users to the tenant area when no profile is available', async () => {
  getUserInfo.mockResolvedValue(null);

  renderAdminRoutes();

  expect(await screen.findByText('Tenant workspace')).toBeInTheDocument();
});

test('shows profile loading errors and signs out an administrator', async () => {
  getUserInfo.mockRejectedValueOnce(new Error('Admin profile unavailable.'));
  renderAdminRoutes();
  expect(await screen.findByRole('alert')).toHaveTextContent('Admin profile unavailable.');

  getUserInfo.mockResolvedValueOnce({
    id: 'admin-id',
    fullName: 'Site Admin',
    email: 'admin@example.com',
    profileImage: '',
    role: 'admin',
  });
  renderAdminRoutes();
  await screen.findByRole('heading', { name: 'Admin overview' });
  fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));

  expect(clearUserProfile).toHaveBeenCalledOnce();
  expect(await screen.findByText('Login page')).toBeInTheDocument();
});
