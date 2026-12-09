const jwt = require('jsonwebtoken');

// Sign a seven-day session token whose subject identifies the application user.
function signAuthToken(userId, secret) {
  // Keep the database user ID in the standard JWT subject claim for middleware lookup.
  return jwt.sign({ sub: userId }, secret, { expiresIn: '7d' });
}

// Verify the token signature and expiry, then return its subject for identity lookup.
function verifyAuthToken(token, secret) {
  const payload = jwt.verify(token, secret);
  // jwt.verify also enforces the signature and expiry before this subject is trusted.
  return payload.sub;
}

module.exports = { signAuthToken, verifyAuthToken };
