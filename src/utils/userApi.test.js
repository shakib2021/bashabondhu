import { vi } from 'vitest';
import { saveUserProfile, getStoredUser } from './authStorage';
import {
  getUserInfo,
  normalizeProfileImageUrl,
  updateUserInfo,
  uploadProfileImage,
} from './userApi';

const originalFetch = global.fetch;

beforeEach(() => {
  localStorage.clear();
  saveUserProfile(
    { id: 'mongo-user-id', email: 'home@example.com' },
    { fullName: 'Home User', profileImage: '' },
    'tenant',
    'signed-token',
  );
});

afterEach(() => {
  global.fetch = originalFetch;
});

test.each(['tenant', 'owner', 'admin'])('loads a %s profile from the backend', async (role) => {
  global.fetch = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      success: true,
      user: {
        id: 'mongo-user-id',
        fullName: 'Home User',
        email: 'home@example.com',
        profileImage: 'https://example.com/profile.png',
        phone: '123456789',
        address: 'Dhaka',
        occupation: 'Engineer',
        isVerified: true,
        role,
        authProvider: 'google',
      },
    }),
  });

  await expect(getUserInfo('home@example.com')).resolves.toEqual({
    id: 'mongo-user-id',
    fullName: 'Home User',
    email: 'home@example.com',
    profileImage: 'https://example.com/profile.png',
    phone: '123456789',
    address: 'Dhaka',
    occupation: 'Engineer',
    isVerified: true,
    role,
    authProvider: 'google',
  });
  expect(global.fetch).toHaveBeenCalledWith(
    'http://localhost:5000/api/users/me',
    { headers: { Authorization: 'Bearer signed-token' } },
  );
});

test('updates the profile through the backend and refreshes the stored name and picture', async () => {
  global.fetch = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      success: true,
      user: {
        id: 'mongo-user-id',
        fullName: 'Updated User',
        email: 'home@example.com',
        profileImage: '',
        phone: '123456789',
        address: 'Dhaka',
        occupation: 'Engineer',
        role: 'tenant',
        authProvider: 'google',
      },
    }),
  });

  await updateUserInfo({ fullName: 'Updated User', phone: '123456789' });

  expect(global.fetch).toHaveBeenCalledWith(
    'http://localhost:5000/api/users/me',
    {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer signed-token',
      },
      body: JSON.stringify({ fullName: 'Updated User', phone: '123456789' }),
    },
  );
  expect(getStoredUser()).toMatchObject({ name: 'Updated User', token: 'signed-token' });
});

test('rejects an unsuccessful backend response with its message', async () => {
  global.fetch = vi.fn().mockResolvedValue({
    ok: false,
    json: async () => ({ success: false, message: 'User not found.' }),
  });

  await expect(getUserInfo('home@example.com')).rejects.toThrow('User not found.');
});

test('rejects an invalid role in a successful response', async () => {
  global.fetch = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ success: true, user: { id: 'mongo-user-id', role: 'unknown' } }),
  });

  await expect(getUserInfo('home@example.com')).rejects.toThrow(/invalid account/i);
});

test('requires a valid local session before calling the backend', async () => {
  global.fetch = vi.fn();
  await expect(getUserInfo('other@example.com')).rejects.toThrow(/session has expired/i);
  expect(global.fetch).not.toHaveBeenCalled();
});

test('normalizes profile image paths and supplies safe defaults for optional profile fields', async () => {
  expect(normalizeProfileImageUrl('/api/profile-images/user-1')).toBe(
    'http://localhost:5000/api/profile-images/user-1',
  );
  expect(normalizeProfileImageUrl('https://cdn.example.com/photo.png')).toBe(
    'https://cdn.example.com/photo.png',
  );
  expect(normalizeProfileImageUrl(null)).toBe('');

  global.fetch = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      success: true,
      user: { id: 'mongo-user-id', role: 'tenant', profileImage: '/api/profile-images/user-1' },
    }),
  });
  await expect(getUserInfo(' HOME@example.com ')).resolves.toEqual({
    id: 'mongo-user-id',
    fullName: '',
    email: 'home@example.com',
    profileImage: 'http://localhost:5000/api/profile-images/user-1',
    phone: '',
    address: '',
    occupation: '',
    isVerified: false,
    role: 'tenant',
    authProvider: '',
  });
});

test('uploads a profile image and refreshes the stored profile', async () => {
  const image = new File(['profile image'], 'profile.png', { type: 'image/png' });
  global.fetch = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      success: true,
      user: {
        id: 'mongo-user-id',
        fullName: 'Home User',
        email: 'home@example.com',
        profileImage: '/api/profile-images/mongo-user-id',
        role: 'tenant',
      },
    }),
  });

  await uploadProfileImage(image);

  const [url, options] = global.fetch.mock.calls[0];
  expect(url).toBe('http://localhost:5000/api/users/me/profile-image');
  expect(options.method).toBe('POST');
  expect(options.body.get('profileImage')).toBe(image);
  expect(getStoredUser()).toMatchObject({
    picture: 'http://localhost:5000/api/profile-images/mongo-user-id',
  });
});

test('rejects invalid email, missing profile image, and absent sessions', async () => {
  global.fetch = vi.fn();
  await expect(getUserInfo(' ')).rejects.toThrow('A user email is required to load the profile.');
  await expect(uploadProfileImage(null)).rejects.toThrow('Choose a profile photo to upload.');

  localStorage.clear();
  await expect(uploadProfileImage(new File(['image'], 'photo.png'))).rejects.toThrow(
    'Your session has expired. Please sign in again.',
  );
  expect(global.fetch).not.toHaveBeenCalled();
});
