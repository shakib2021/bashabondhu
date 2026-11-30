import { vi } from 'vitest';
import { getStoredUser } from './authStorage';
import { requestApi } from './apiClient';
import {
  createVisitRequest,
  getMyVisitRequest,
  getOwnerVisitRequests,
  updateVisitRequest,
} from './visitRequestApi';

vi.mock('./authStorage', () => ({ getStoredUser: vi.fn() }));
vi.mock('./apiClient', () => ({ requestApi: vi.fn() }));

beforeEach(() => {
  vi.clearAllMocks();
  getStoredUser.mockReturnValue({ token: 'user-token' });
});

test('loads, creates, and updates property visit requests', async () => {
  requestApi
    .mockResolvedValueOnce({ visitRequest: { _id: 'visit-1', status: 'pending' } })
    .mockResolvedValueOnce({ visitRequest: { _id: 'visit-2', status: 'pending' } })
    .mockResolvedValueOnce({ visitRequests: [{ _id: 'visit-3' }] })
    .mockResolvedValueOnce({ visitRequest: { _id: 'visit/3', status: 'accepted' } });

  await expect(getMyVisitRequest('property/1')).resolves.toEqual({ _id: 'visit-1', status: 'pending' });
  await expect(createVisitRequest('property/1', '2030-01-02T12:30:00.000Z')).resolves.toEqual({
    _id: 'visit-2',
    status: 'pending',
  });
  await expect(getOwnerVisitRequests()).resolves.toEqual([{ _id: 'visit-3' }]);
  await expect(updateVisitRequest('visit/3', 'accepted')).resolves.toEqual({
    _id: 'visit/3',
    status: 'accepted',
  });

  expect(requestApi).toHaveBeenNthCalledWith(2, '/properties/property%2F1/visit-requests', {
    method: 'POST',
    token: 'user-token',
    body: JSON.stringify({ visitAt: '2030-01-02T12:30:00.000Z' }),
  });
});

test('handles empty, invalid, and unauthenticated visit requests', async () => {
  requestApi
    .mockResolvedValueOnce({})
    .mockResolvedValueOnce({ visitRequests: null });
  await expect(getMyVisitRequest('property-1')).resolves.toBeNull();
  await expect(getOwnerVisitRequests()).rejects.toThrow('The backend returned invalid visit requests.');

  getStoredUser.mockReturnValue(null);
  await expect(getMyVisitRequest('property-1')).resolves.toBeNull();
  await expect(createVisitRequest('property-1', '2030-01-02T12:30:00.000Z')).rejects.toThrow(
    'Your session has expired. Please sign in again.',
  );
  await expect(getOwnerVisitRequests()).rejects.toThrow('Your session has expired. Please sign in again.');
  await expect(updateVisitRequest('visit-1', 'rejected')).rejects.toThrow(
    'Your session has expired. Please sign in again.',
  );
});
