const USER_STORAGE_KEY = 'bashabondhu.user';

/** Stores an authenticated profile while retaining a known role when omitted. */
export function saveUserProfile(authUser, profile, accountType, token) {
  const previousUser = getStoredUser();
  const role = accountType || profile.role
    || (previousUser?.id === authUser.id ? previousUser.role || previousUser.accountType : null)
    || 'tenant';
  const user = {
    id: authUser.id,
    email: authUser.email,
    name: profile.fullName,
    picture: profile.profileImage,
    role,
    accountType: role,
    token,
  };

  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  window.dispatchEvent(new Event('bashabondhu:auth-change'));
  return user;
}

/** Updates the cached profile without discarding the current auth session. */
export function updateStoredUserProfile(profile) {
  const previousUser = getStoredUser();
  if (!previousUser) {
    return null;
  }

  const user = {
    ...previousUser,
    name: profile.fullName,
    picture: profile.profileImage,
    email: profile.email || previousUser.email,
    role: profile.role || previousUser.role,
    accountType: profile.role || previousUser.accountType || previousUser.role,
  };

  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  window.dispatchEvent(new Event('bashabondhu:auth-change'));
  return user;
}

/** Removes the cached profile and notifies listeners that auth state changed. */
export function clearUserProfile() {
  localStorage.removeItem(USER_STORAGE_KEY);
  window.dispatchEvent(new Event('bashabondhu:auth-change'));
}

/** Reads the cached profile, clearing it if its JSON is malformed. */
export function getStoredUser() {
  const storedUser = localStorage.getItem(USER_STORAGE_KEY);

  if (!storedUser) {
    return null;
  }

  try {
    return JSON.parse(storedUser);
  } catch {
    // Discard corrupt persisted data so future reads can recover cleanly.
    localStorage.removeItem(USER_STORAGE_KEY);
    return null;
  }
}
