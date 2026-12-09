import { vi } from 'vitest';
import { getStoredUser } from './authStorage';
import { requestApi } from './apiClient';
import { normalizeProfileImageUrl } from './userApi';
import {
  getAdminPosts,
  getAdminReports,
  getAdminSummary,
  getAdminUserDetails,
  getAdminUsers,
  deleteAdminUser,
  removeAdminPost,
  updateAdminReport,
  updateAdminUserStatus,
  warnAdminUser,
} from './adminApi';

vi.mock('./authStorage', () => ({ getStoredUser: vi.fn() }));
vi.mock('./apiClient', () => ({ requestApi: vi.fn() }));
vi.mock('./userApi', () => ({ normalizeProfileImageUrl: vi.fn((url) => `normalized:${url}`) }));

beforeEach(() => {
  vi.clearAllMocks();
  getStoredUser.mockReturnValue({ token: 'admin-token' });
});

test('loads admin dashboard data using the signed-in token', async () => {
  requestApi
    .mockResolvedValueOnce({ summary: { users: 4 } })
    .mockResolvedValueOnce({ users: [{ _id: 'user-1' }] })
    .mockResolvedValueOnce({ user: { _id: 'user-1', profileImage: '/api/profile-images/user-1' } })
    .mockResolvedValueOnce({ user: null })
    .mockResolvedValueOnce({ posts: [{ _id: 'post-1' }] })
    .mockResolvedValueOnce({ reports: [{ _id: 'report-1' }] });

  await expect(getAdminSummary()).resolves.toEqual({ users: 4 });
  await expect(getAdminUsers()).resolves.toEqual([{ _id: 'user-1' }]);
  await expect(getAdminUserDetails('user-1')).resolves.toEqual({
    _id: 'user-1',
    profileImage: 'normalized:/api/profile-images/user-1',
  });
  await expect(getAdminUserDetails('missing')).resolves.toBeNull();
  await expect(getAdminPosts()).resolves.toEqual([{ _id: 'post-1' }]);
  await expect(getAdminReports()).resolves.toEqual([{ _id: 'report-1' }]);
  expect(normalizeProfileImageUrl).toHaveBeenCalledWith('/api/profile-images/user-1');
  expect(requestApi).toHaveBeenCalledTimes(6);
  expect(requestApi).toHaveBeenCalledWith('/admin/summary', { token: 'admin-token' });
});

test('sends authenticated admin moderation actions with encoded identifiers', async () => {
  requestApi
    .mockResolvedValueOnce({ user: { _id: 'user/1' } })
    .mockResolvedValueOnce({ success: true, warning: { _id: 'warning-1' } })
    .mockResolvedValueOnce({ success: true })
    .mockResolvedValueOnce({ success: true })
    .mockResolvedValueOnce({ success: true });

  await updateAdminUserStatus('user/1', 'suspended');
  await warnAdminUser('user/1', 'Repeated spam');
  await deleteAdminUser('user/1');
  await removeAdminPost('post/1');
  await removeAdminPost('item/1', 'marketplace');
  await updateAdminReport('report/1', 'resolved');

  expect(requestApi).toHaveBeenNthCalledWith(1, '/admin/users/user%2F1/status', {
    method: 'PATCH',
    token: 'admin-token',
    body: JSON.stringify({ accountStatus: 'suspended' }),
  });
  expect(requestApi).toHaveBeenNthCalledWith(2, '/admin/users/user%2F1/warnings', {
    method: 'POST',
    token: 'admin-token',
    body: JSON.stringify({ reason: 'Repeated spam' }),
  });
  expect(requestApi).toHaveBeenNthCalledWith(3, '/admin/users/user%2F1', {
    method: 'DELETE',
    token: 'admin-token',
  });
  expect(requestApi).toHaveBeenNthCalledWith(4, '/admin/posts/post%2F1', {
    method: 'DELETE',
    token: 'admin-token',
  });
  expect(requestApi).toHaveBeenNthCalledWith(5, '/admin/marketplace-items/item%2F1', {
    method: 'DELETE',
    token: 'admin-token',
  });
  expect(requestApi).toHaveBeenNthCalledWith(6, '/admin/reports/report%2F1', {
    method: 'PATCH',
    token: 'admin-token',
    body: JSON.stringify({ status: 'resolved' }),
  });
});

test('rejects admin requests when the session token is missing', async () => {
  getStoredUser.mockReturnValue(null);

  await expect(getAdminSummary()).rejects.toThrow('Your session has expired. Please sign in again.');
  expect(requestApi).not.toHaveBeenCalled();
});
