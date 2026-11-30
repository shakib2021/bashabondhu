import { vi } from 'vitest';
import { getStoredUser } from './authStorage';
import { requestApi } from './apiClient';
import { normalizePropertyImages } from './propertyApi';
import { getMyWatchlist, setPropertyWatched } from './watchlistApi';

vi.mock('./authStorage', () => ({ getStoredUser: vi.fn() }));
vi.mock('./apiClient', () => ({ requestApi: vi.fn() }));
vi.mock('./propertyApi', () => ({
  normalizePropertyImages: vi.fn((property) => ({ ...property, normalized: true })),
}));

beforeEach(() => {
  vi.clearAllMocks();
  getStoredUser.mockReturnValue({ token: 'user-token' });
});

test('loads normalized watchlist entries and updates saved status', async () => {
  requestApi
    .mockResolvedValueOnce({ properties: [{ _id: 'property-1' }] })
    .mockResolvedValueOnce({ watched: true });

  await expect(getMyWatchlist()).resolves.toEqual([{ _id: 'property-1', normalized: true }]);
  await expect(setPropertyWatched('property/1', true)).resolves.toBe(true);
  expect(normalizePropertyImages.mock.calls[0][0]).toEqual({ _id: 'property-1' });
  expect(requestApi).toHaveBeenNthCalledWith(1, '/users/me/watchlist', { token: 'user-token' });
  expect(requestApi).toHaveBeenNthCalledWith(2, '/users/me/watchlist/property%2F1', {
    method: 'PUT',
    token: 'user-token',
    body: JSON.stringify({ watched: true }),
  });
});

test('rejects missing sessions, malformed lists, and inconsistent watchlist updates', async () => {
  requestApi
    .mockResolvedValueOnce({ properties: null })
    .mockResolvedValueOnce({ watched: false });
  await expect(getMyWatchlist()).rejects.toThrow(
    'The backend returned an invalid watchlist. Please try again.',
  );
  await expect(setPropertyWatched('property-1', true)).rejects.toThrow(
    'The backend could not update your watchlist. Please try again.',
  );

  getStoredUser.mockReturnValue(null);
  await expect(getMyWatchlist()).rejects.toThrow('Sign in to save homes to your watchlist.');
  await expect(setPropertyWatched('property-1', false)).rejects.toThrow(
    'Sign in to save homes to your watchlist.',
  );
});
