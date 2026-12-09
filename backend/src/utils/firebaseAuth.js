const { applicationDefault, cert, getApp, getApps, initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');

// Read the Firebase service-account JSON from either supported environment representation.
function readServiceAccountFromEnv() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  const encoded = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64;

  if (typeof raw === 'string' && raw.trim()) return raw;
  if (typeof encoded === 'string' && encoded.trim()) {
    return Buffer.from(encoded, 'base64').toString('utf8');
  }
  return '';
}

// Resolve explicit service credentials when configured, otherwise use the host's default identity.
function resolveFirebaseCredential() {
  const serialized = readServiceAccountFromEnv();

  if (!serialized) {
    return applicationDefault();
  }

  let serviceAccount;
  try {
    serviceAccount = JSON.parse(serialized);
  } catch {
    throw new Error('FIREBASE_SERVICE_ACCOUNT must contain valid service account JSON.');
  }

  if (!serviceAccount || typeof serviceAccount.private_key !== 'string') {
    throw new Error('FIREBASE_SERVICE_ACCOUNT is missing the private_key field.');
  }

  // Hosting dashboards often flatten newlines in the private key into literal "\n".
  serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, '\n');

  return cert(serviceAccount);
}

// Verify a Firebase ID token and return only the trusted profile fields used by account routes.
async function getVerifiedFirebaseUser(idToken) {
  if (typeof idToken !== 'string' || !idToken.trim()) {
    const error = new Error('A Firebase ID token is required.');
    error.status = 400;
    throw error;
  }

  const projectId = process.env.FIREBASE_PROJECT_ID;
  if (!projectId) {
    throw new Error('Firebase is not configured on the server.');
  }

  // Reuse the initialized Admin SDK app so repeated requests don't create new instances.
  const firebaseApp = getApps().length > 0
    ? getApp()
    : initializeApp({
      credential: resolveFirebaseCredential(),
      projectId,
    });

  let decodedToken;
  try {
    decodedToken = await getAuth(firebaseApp).verifyIdToken(idToken);
  } catch (verificationError) {
    // Translate expected invalid-token cases; preserve unexpected SDK/configuration failures.
    if (![
      'auth/argument-error',
      'auth/invalid-id-token',
      'auth/id-token-expired',
      'auth/id-token-revoked',
    ].includes(verificationError.code)) {
      throw verificationError;
    }

    const error = new Error('Firebase could not verify this account. Sign in again.');
    error.status = 401;
    throw error;
  }

  if (!decodedToken.uid || !decodedToken.email) {
    const error = new Error('Firebase must provide a valid user ID and email address.');
    error.status = 401;
    throw error;
  }

  const email = decodedToken.email.trim().toLowerCase();
  return {
    uid: decodedToken.uid,
    email,
    fullName: typeof decodedToken.name === 'string' && decodedToken.name.trim()
      ? decodedToken.name.trim()
      : email.split('@')[0],
    emailVerified: decodedToken.email_verified === true,
  };
}

module.exports = { getVerifiedFirebaseUser };
