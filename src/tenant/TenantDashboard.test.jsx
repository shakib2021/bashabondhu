import { fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { getStoredUser } from '../utils/authStorage';
import { getUserInfo, updateUserInfo } from '../utils/userApi';
import TenantDashboard from './TenantDashboard';

vi.mock('../utils/authStorage', () => ({
  clearUserProfile: vi.fn(),
  getStoredUser: vi.fn(),
}));

vi.mock('../utils/userApi', () => ({
  getUserInfo: vi.fn(),
  updateUserInfo: vi.fn(),
}));

vi.mock('../components/common/NotificationMenu', () => ({ default: () => <div /> }));
vi.mock('../components/common/WatchlistPanel', () => ({ default: () => <div /> }));

beforeEach(() => {
  vi.clearAllMocks();
  getStoredUser.mockReturnValue({ email: 'tenant@example.com', name: 'Tara Tenant' });
  getUserInfo.mockResolvedValue({
    id: 'tenant-id',
    role: 'tenant',
    fullName: 'Tara Tenant',
    email: 'tenant@example.com',
    profileImage: '',
    phone: '01712345678',
    occupation: 'Student',
    address: 'Dhaka',
  });
  updateUserInfo.mockReset();
});

test('shows the shared profile identity design for tenant accounts', async () => {
  render(
    <MemoryRouter>
      <TenantDashboard />
    </MemoryRouter>,
  );

  const profileSummary = await screen.findByRole('region', { name: 'Tenant profile summary' });
  expect(profileSummary).toHaveTextContent('Tara Tenant');
  expect(profileSummary).toHaveTextContent('tenant@example.com');
  expect(profileSummary).toHaveTextContent('Tenant account');
  expect(profileSummary).toHaveTextContent('5');
});

test('saves trimmed tenant profile fields and displays the updated profile', async () => {
  updateUserInfo.mockResolvedValue({
    fullName: 'Tara Rahman',
    email: 'tenant@example.com',
    phone: '01712345678',
    occupation: 'Designer',
    address: 'Dhaka',
    profileImage: 'https://example.com/tara.png',
    role: 'tenant',
  });

  render(
    <MemoryRouter>
      <TenantDashboard />
    </MemoryRouter>,
  );

  await screen.findByRole('region', { name: 'Tenant profile summary' });
  fireEvent.click(screen.getByRole('button', { name: 'Edit profile' }));
  fireEvent.change(screen.getByLabelText('Full name'), { target: { value: ' Tara Rahman ' } });
  fireEvent.change(screen.getByLabelText('Phone'), { target: { value: ' 01712345678 ' } });
  fireEvent.change(screen.getByLabelText('Occupation'), { target: { value: ' Designer ' } });
  fireEvent.change(screen.getByLabelText('Address'), { target: { value: ' Dhaka ' } });
  fireEvent.change(screen.getByPlaceholderText('https://example.com/profile.jpg'), {
    target: { value: ' https://example.com/tara.png ' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

  expect(await screen.findByRole('status')).toHaveTextContent('Your profile has been updated.');
  expect(updateUserInfo).toHaveBeenCalledWith({
    fullName: 'Tara Rahman',
    phone: '01712345678',
    occupation: 'Designer',
    address: 'Dhaka',
    profileImage: 'https://example.com/tara.png',
  });
  expect(screen.getByRole('region', { name: 'Tenant profile summary' })).toHaveTextContent('Tara Rahman');
});

test('rejects non-http profile image URLs without saving', async () => {
  render(
    <MemoryRouter>
      <TenantDashboard />
    </MemoryRouter>,
  );

  await screen.findByRole('region', { name: 'Tenant profile summary' });
  fireEvent.click(screen.getByRole('button', { name: 'Edit profile' }));
  const imageUrlInput = screen.getByPlaceholderText('https://example.com/profile.jpg');
  fireEvent.change(imageUrlInput, { target: { value: 'javascript:alert(1)' } });
  fireEvent.submit(imageUrlInput.closest('form'));

  expect(await screen.findByRole('alert')).toHaveTextContent(/must use HTTP or HTTPS/i);
  expect(updateUserInfo).not.toHaveBeenCalled();
});

test('keeps the editor open and reports profile save failures', async () => {
  updateUserInfo.mockRejectedValue(new Error('Profile service unavailable.'));

  render(
    <MemoryRouter>
      <TenantDashboard />
    </MemoryRouter>,
  );

  await screen.findByRole('region', { name: 'Tenant profile summary' });
  fireEvent.click(screen.getByRole('button', { name: 'Edit profile' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('Profile service unavailable.');
  expect(screen.getByRole('button', { name: 'Save changes' })).toBeInTheDocument();
});
