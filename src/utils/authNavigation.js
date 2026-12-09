/** Restricts post-authentication redirects to safe, same-origin app paths. */
export function getSafeReturnTo(path) {
  if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//')) {
    return '/';
  }

  const destination = new URL(path, window.location.origin);
  // Avoid external redirects and loops back into the sign-in flow.
  if (
    destination.origin !== window.location.origin
    || ['/login', '/register'].includes(destination.pathname)
  ) {
    return '/';
  }

  return `${destination.pathname}${destination.search}${destination.hash}`;
}
