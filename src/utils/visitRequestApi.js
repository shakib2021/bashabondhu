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

/** Fetches the current user's visit request for a property, if present. */
export async function getMyVisitRequest(propertyId) {
  const session = getStoredUser();
  if (!session?.token) return null;

  const result = await requestApi(`/properties/${encodeURIComponent(propertyId)}/visit-requests/mine`, {
    token: session.token,
  });
  return result.visitRequest || null;
}

/** Requests a property visit at the specified time. */
export async function createVisitRequest(propertyId, visitAt) {
  const session = requireSession();
  const result = await requestApi(`/properties/${encodeURIComponent(propertyId)}/visit-requests`, {
    method: 'POST',
    token: session.token,
    body: JSON.stringify({ visitAt }),
  });
  return result.visitRequest;
}

/** Fetches visit requests for the signed-in owner's properties. */
export async function getOwnerVisitRequests() {
  const session = requireSession();
  const result = await requestApi('/owner/visit-requests', { token: session.token });
  if (!Array.isArray(result.visitRequests)) {
    throw new Error('The backend returned invalid visit requests.');
  }
  return result.visitRequests;
}

/** Updates the status of an owner's visit request. */
export async function updateVisitRequest(requestId, status) {
  const session = requireSession();
  const result = await requestApi(`/owner/visit-requests/${encodeURIComponent(requestId)}`, {
    method: 'PUT',
    token: session.token,
    body: JSON.stringify({ status }),
  });
  return result.visitRequest;
}
