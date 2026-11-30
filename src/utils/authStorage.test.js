import {
  clearUserProfile,
  getStoredUser,
  saveUserProfile,
  updateStoredUserProfile,
} from './authStorage';

beforeEach(() => {
  localStorage.clear();
});

test('stores profile identity and preserves the prior role for the same account', () => {
  const firstUser = saveUserProfile(
    { id: 'user-1', email: 'person@example.com' },
    { fullName: 'First Name', profileImage: '/first.png' },
    'owner',
    'session-token',
  );
  expect(firstUser).toMatchObject({
    id: 'user-1',
    name: 'First Name',
    picture: '/first.png',
    role: 'owner',
    accountType: 'owner',
  });

  saveUserProfile(
    { id: 'user-1', email: 'person@example.com' },
    { fullName: 'Updated Name' },
    null,
    'new-token',
  );
  expect(getStoredUser()).toMatchObject({
    id: 'user-1',
    name: 'Updated Name',
    role: 'owner',
    accountType: 'owner',
    token: 'new-token',
  });
});

test('updates and clears the stored profile and recovers from malformed storage', () => {
  expect(updateStoredUserProfile({ fullName: 'Nobody', email: 'nobody@example.com' })).toBeNull();
  saveUserProfile(
    { id: 'user-2', email: 'old@example.com' },
    { fullName: 'Old Name', profileImage: '' },
    'tenant',
    'session-token',
  );
  expect(updateStoredUserProfile({
    fullName: 'New Name',
    profileImage: '/new.png',
    email: 'new@example.com',
    role: 'owner',
  })).toMatchObject({ name: 'New Name', picture: '/new.png', email: 'new@example.com', role: 'owner' });

  localStorage.setItem('bashabondhu.user', '{invalid-json');
  expect(getStoredUser()).toBeNull();
  expect(localStorage.getItem('bashabondhu.user')).toBeNull();

  saveUserProfile({ id: 'user-3', email: 'third@example.com' }, { fullName: 'Third' }, 'tenant', 'token');
  clearUserProfile();
  expect(getStoredUser()).toBeNull();
});
