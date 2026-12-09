const API_BASE_URL = `${process.env.REACT_APP_API_URL || 'http://localhost:5000'}/api`;

/** Sends a request to the backend and validates its standard JSON response. */
export async function requestApi(path, { token, ...options } = {}) {
  let response;
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: {
        // Let the browser add the multipart boundary for form uploads.
        ...(options.body && !isFormData ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error('Could not reach the backend. Make sure it is running and CORS allows this frontend origin.');
    }
    throw error;
  }

  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error('The backend returned an invalid response. Please try again.');
  }

  if (!result || typeof result !== 'object') {
    throw new Error('The backend returned an invalid response. Please try again.');
  }
  if (!response.ok || !result.success) {
    throw new Error(result.message || 'The request could not be completed.');
  }

  return result;
}
