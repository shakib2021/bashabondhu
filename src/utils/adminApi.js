import { getStoredUser } from './authStorage';
import { requestApi } from './apiClient';
import { normalizeProfileImageUrl } from './userApi';

/** Returns the admin session token or signals that the session has expired. */
function getToken() {
  const session = getStoredUser();
  if (!session?.token) {
    throw new Error('Your session has expired. Please sign in again.');
  }
  return session.token;
}

/** Fetches the summary metrics shown on the admin dashboard. */
export async function getAdminSummary() {
  const result = await requestApi('/admin/summary', { token: getToken() });
  return result.summary;
}

/** Fetches the user accounts available for admin management. */
export async function getAdminUsers() {
  const result = await requestApi('/admin/users', { token: getToken() });
  return result.users;
}

/** Fetches an admin user record and normalizes its profile image URL. */
export async function getAdminUserDetails(userId) {
  const result = await requestApi(`/admin/users/${encodeURIComponent(userId)}`, { token: getToken() });
  return result.user
    ? { ...result.user, profileImage: normalizeProfileImageUrl(result.user.profileImage) }
    : result.user;
}

/** Updates a user's account status. */
export async function updateAdminUserStatus(userId, accountStatus) {
  const result = await requestApi(`/admin/users/${encodeURIComponent(userId)}/status`, {
    method: 'PATCH',
    token: getToken(),
    body: JSON.stringify({ accountStatus }),
  });
  return result.user;
}

/** Adds an administrative warning to a user account. */
export async function warnAdminUser(userId, reason) {
  const result = await requestApi(`/admin/users/${encodeURIComponent(userId)}/warnings`, {
    method: 'POST',
    token: getToken(),
    body: JSON.stringify({ reason }),
  });
  return result;
}

/** Permanently deletes a non-admin user account and its associated data. */
export async function deleteAdminUser(userId) {
  return requestApi(`/admin/users/${encodeURIComponent(userId)}`, {
    method: 'DELETE',
    token: getToken(),
  });
}

/** Fetches posts available for admin moderation. */
export async function getAdminPosts() {
  const result = await requestApi('/admin/posts', { token: getToken() });
  return result.posts;
}

/** Removes a property post or marketplace item, according to its type. */
export async function removeAdminPost(postId, type = 'property') {
  const endpoint = type === 'marketplace'
    ? `/admin/marketplace-items/${encodeURIComponent(postId)}`
    : `/admin/posts/${encodeURIComponent(postId)}`;
  return requestApi(endpoint, {
    method: 'DELETE',
    token: getToken(),
  });
}

/** Fetches reports available for admin review. */
export async function getAdminReports() {
  const result = await requestApi('/admin/reports', { token: getToken() });
  return result.reports;
}

/** Changes the status of an admin-reviewed report. */
export async function updateAdminReport(reportId, status) {
  return requestApi(`/admin/reports/${encodeURIComponent(reportId)}`, {
    method: 'PATCH',
    token: getToken(),
    body: JSON.stringify({ status }),
  });
}
