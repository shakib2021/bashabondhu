import { getStoredUser } from './authStorage';
import { requestApi } from './apiClient';

/** Returns the current session or reports that sign-in is required. */
function requireSession() {
  const session = getStoredUser();
  if (!session?.token) {
    throw new Error('Your session has expired. Please sign in again.');
  }
  return session;
}

/** Fetches contact requests submitted for the signed-in owner's properties. */
export async function getOwnerContactRequests() {
  const session = requireSession();
  const result = await requestApi('/owner/contact-requests', { token: session.token });
  if (!Array.isArray(result.contactRequests)) {
    throw new Error('The backend returned invalid contact requests.');
  }
  return result.contactRequests;
}

/** Updates the status of an owner's contact request. */
export async function updateContactRequest(requestId, status) {
  const session = requireSession();
  const result = await requestApi(`/owner/contact-requests/${encodeURIComponent(requestId)}`, {
    method: 'PUT',
    token: session.token,
    body: JSON.stringify({ status }),
  });
  return result.contactRequest;
}