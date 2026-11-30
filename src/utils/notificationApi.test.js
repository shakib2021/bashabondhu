import { vi } from 'vitest';
import { getStoredUser } from './authStorage';
import { requestApi } from './apiClient';
import { getNotifications, markNotificationRead } from './notificationApi';

vi.mock('./authStorage', () => ({ getStoredUser: vi.fn() }));
vi.mock('./apiClient', () => ({ requestApi: vi.fn() }));

beforeEach(() => {
  vi.clearAllMocks();
  getStoredUser.mockReturnValue({ token: 'user-token' });
});

test('loads notifications and marks an encoded notification id as read', async () => {
  requestApi
    .mockResolvedValueOnce({ notifications: [{ _id: 'notice-1' }] })
    .mockResolvedValueOnce({ notification: { _id: 'notice/2', isRead: true } });

  await expect(getNotifications()).resolves.toEqual([{ _id: 'notice-1' }]);
  await expect(markNotificationRead('notice/2')).resolves.toEqual({
    _id: 'notice/2',
    isRead: true,
  });
  expect(requestApi).toHaveBeenNthCalledWith(1, '/users/me/notifications', { token: 'user-token' });
  expect(requestApi).toHaveBeenNthCalledWith(2, '/users/me/notifications/notice%2F2/read', {
    method: 'PUT',
    token: 'user-token',
  });
});

test('handles signed-out users and invalid notification responses', async () => {
  getStoredUser.mockReturnValue(null);
  await expect(getNotifications()).resolves.toEqual([]);
  await expect(markNotificationRead('notice-1')).rejects.toThrow(
    'Your session has expired. Please sign in again.',
  );

  getStoredUser.mockReturnValue({ token: 'user-token' });
  requestApi.mockResolvedValue({ notifications: {} });
  await expect(getNotifications()).rejects.toThrow(
    'The backend returned invalid notifications. Please try again.',
  );
});
