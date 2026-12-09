// Create the bearer-token middleware that assigns a verified identity to each request.
function createAuthenticate(verifyToken, secret) {
  // Return a request handler so routes share the same authentication and error response.
  return (req, res, next) => {
    const authorization = req.get('authorization') || '';
    const [scheme, token] = authorization.split(' ');

    if (scheme !== 'Bearer' || !token) {
      return res.status(401).json({ success: false, message: 'Sign in to continue.' });
    }

    try {
      // Downstream routes use only the verified token subject as the request identity.
      req.userId = verifyToken(token, secret);
      return next();
    } catch {
      // Keep token details out of responses while presenting one consistent expired-session error.
      return res.status(401).json({ success: false, message: 'Your session has expired. Sign in again.' });
    }
  };
}

module.exports = { createAuthenticate };
