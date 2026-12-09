import { getStoredUser } from './authStorage';
import { requestApi } from './apiClient';
import { normalizePropertyImages } from './propertyApi';

/** Returns the signed-in user's session token or requires authentication. */
function getSessionToken() {
  const session = getStoredUser();
  if (!session?.token) {
    throw new Error('Sign in to save homes to your watchlist.');
  }
  return session.token;
}

/** Fetches and normalizes the signed-in user's saved properties. */
export async function getMyWatchlist() {
  const result = await requestApi('/users/me/watchlist', { token: getSessionToken() });
  if (!Array.isArray(result.properties)) {
    throw new Error('The backend returned an invalid watchlist. Please try again.');
  }
  return result.properties.map(normalizePropertyImages);
}

/** Adds or removes a property from the signed-in user's watchlist. */
export async function setPropertyWatched(propertyId, watched) {
  const result = await requestApi(`/users/me/watchlist/${encodeURIComponent(propertyId)}`, {
    method: 'PUT',
    token: getSessionToken(),
    body: JSON.stringify({ watched }),
  });
  if (result.watched !== watched) {
    throw new Error('The backend could not update your watchlist. Please try again.');
  }
  return result.watched;
}
