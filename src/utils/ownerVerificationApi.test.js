import { vi } from 'vitest';
import { getStoredUser } from './authStorage';
import { requestApi } from './apiClient';
import {
  getAdminOwnerVerifications,
  getOwnerVerification,
  getOwnerVerificationDocument,
  reviewOwnerVerification,
  submitOwnerVerification,
} from './ownerVerificationApi';

vi.mock('./authStorage', () => ({ getStoredUser: vi.fn() }));
vi.mock('./apiClient', () => ({ requestApi: vi.fn() }));

beforeEach(() => {
  vi.clearAllMocks();
  getStoredUser.mockReturnValue({ token: 'owner-token' });
  vi.stubGlobal('fetch', vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

test('loads and submits owner verification details with authentication', async () => {
  requestApi
    .mockResolvedValueOnce({ verification: { status: 'pending' } })
    .mockResolvedValueOnce({ verification: { status: 'submitted' } })
    .mockResolvedValueOnce({ verifications: [{ _id: 'verification-1' }] })
    .mockResolvedValueOnce({ verification: { status: 'approved' } });

  const frontImage = new File(['front'], 'front.png', { type: 'image/png' });
  const backImage = new File(['back'], 'back.png', { type: 'image/png' });

  await expect(getOwnerVerification()).resolves.toEqual({ status: 'pending' });
  await expect(submitOwnerVerification({
    nidName: 'Owner Name',
    nidNumber: '1234567890',
    frontImage,
    backImage,
  })).resolves.toEqual({ status: 'submitted' });
  await expect(getAdminOwnerVerifications()).resolves.toEqual([{ _id: 'verification-1' }]);
  await expect(reviewOwnerVerification('verification-1', 'approved')).resolves.toEqual({
    verification: { status: 'approved' },
  });

  expect(requestApi).toHaveBeenNthCalledWith(2, '/owner/verification', expect.objectContaining({
    method: 'POST',
    token: 'owner-token',
    body: expect.any(FormData),
  }));
  const formData = requestApi.mock.calls[1][1].body;
  expect(formData.get('nidName')).toBe('Owner Name');
  expect(formData.get('nidNumber')).toBe('1234567890');
  expect(formData.get('frontImage')).toBe(frontImage);
  expect(formData.get('backImage')).toBe(backImage);
  expect(requestApi).toHaveBeenNthCalledWith(4, '/admin/owner-verifications/verification-1', {
    method: 'PATCH',
    token: 'owner-token',
    body: JSON.stringify({ decision: 'approved', rejectionReason: '' }),
  });
});

test('downloads an authenticated verification image', async () => {
  const image = new Blob(['image bytes'], { type: 'image/png' });
  fetch.mockResolvedValue({ ok: true, blob: async () => image });

  await expect(getOwnerVerificationDocument('verification/1', 'front')).resolves.toBe(image);
  expect(fetch).toHaveBeenCalledWith(
    'http://localhost:5000/api/admin/owner-verifications/verification%2F1/documents/front',
    { headers: { Authorization: 'Bearer owner-token' } },
  );
});

test('reports server, invalid response, and network failures for verification images', async () => {
  fetch
    .mockResolvedValueOnce({
      ok: false,
      json: async () => ({ message: 'Document unavailable.' }),
    })
    .mockResolvedValueOnce({
      ok: false,
      json: async () => { throw new Error('invalid json'); },
    })
    .mockRejectedValueOnce(new TypeError('network failure'))
    .mockRejectedValueOnce(new Error('unexpected failure'));

  await expect(getOwnerVerificationDocument('verification-1', 'front')).rejects.toThrow('Document unavailable.');
  await expect(getOwnerVerificationDocument('verification-1', 'back')).rejects.toThrow(
    'The backend returned an invalid response. Please try again.',
  );
  await expect(getOwnerVerificationDocument('verification-1', 'front')).rejects.toThrow(
    'Could not reach the backend. Make sure it is running and CORS allows this frontend origin.',
  );
  await expect(getOwnerVerificationDocument('verification-1', 'back')).rejects.toThrow('unexpected failure');
});

test('requires a valid session before calling verification APIs', async () => {
  getStoredUser.mockReturnValue(null);

  await expect(getOwnerVerification()).rejects.toThrow('Your session has expired. Please sign in again.');
  await expect(getOwnerVerificationDocument('verification-1', 'front')).rejects.toThrow(
    'Your session has expired. Please sign in again.',
  );
  expect(requestApi).not.toHaveBeenCalled();
  expect(fetch).not.toHaveBeenCalled();
});
