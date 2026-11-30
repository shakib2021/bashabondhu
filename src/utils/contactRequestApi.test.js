import { vi } from 'vitest';
import { getStoredUser } from './authStorage';
import { requestApi } from './apiClient';
import { getOwnerContactRequests, updateContactRequest } from './contactRequestApi';

vi.mock('./authStorage', () => ({ getStoredUser: vi.fn() }));
vi.mock('./apiClient', () => ({ requestApi: vi.fn() }));

beforeEach(() => {
  vi.clearAllMocks();
  getStoredUser.mockReturnValue({ token: 'owner-token' });
});

test('loads owner contact requests and updates a request decision', async () => {
  requestApi
    .mockResolvedValueOnce({ contactRequests: [{ _id: 'request-1' }] })
    .mockResolvedValueOnce({ contactRequest: { _id: 'request/1', status: 'accepted' } });

  await expect(getOwnerContactRequests()).resolves.toEqual([{ _id: 'request-1' }]);
  await expect(updateContactRequest('request/1', 'accepted')).resolves.toEqual({
    _id: 'request/1',
    status: 'accepted',
  });
  expect(requestApi).toHaveBeenNthCalledWith(1, '/owner/contact-requests', { token: 'owner-token' });
  expect(requestApi).toHaveBeenNthCalledWith(2, '/owner/contact-requests/request%2F1', {
    method: 'PUT',
    token: 'owner-token',
    body: JSON.stringify({ status: 'accepted' }),
  });
});

test('requires a session and rejects invalid contact request collections', async () => {
  requestApi.mockResolvedValue({ contactRequests: null });
  await expect(getOwnerContactRequests()).rejects.toThrow('The backend returned invalid contact requests.');

  getStoredUser.mockReturnValue(null);
  await expect(getOwnerContactRequests()).rejects.toThrow('Your session has expired. Please sign in again.');
  await expect(updateContactRequest('request-1', 'rejected')).rejects.toThrow(
    'Your session has expired. Please sign in again.',
  );
});
