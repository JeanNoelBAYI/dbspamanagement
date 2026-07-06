const { OAuth2Client } = require('google-auth-library');
const { ApiError } = require('./validate');

let client;

// Verifies a Google ID token (from Google Identity Services on the frontend)
// and returns the profile fields we care about. Throws ApiError on any
// signature/audience/issuer mismatch so callers don't need to know the details.
async function verifyGoogleIdToken(idToken) {
  if (!process.env.GOOGLE_CLIENT_ID) {
    throw new ApiError(500, 'Google sign-in is not configured on this server.');
  }
  if (!client) client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

  let ticket;
  try {
    ticket = await client.verifyIdToken({
      idToken,
      audience: process.env.GOOGLE_CLIENT_ID
    });
  } catch (e) {
    throw new ApiError(401, 'That Google sign-in could not be verified.');
  }

  const payload = ticket.getPayload();
  if (!payload || !payload.email) {
    throw new ApiError(401, 'Google did not return an email address for this account.');
  }

  return {
    providerId: payload.sub,
    email: payload.email,
    emailVerified: payload.email_verified === true,
    name: payload.name || payload.email.split('@')[0]
  };
}

module.exports = { verifyGoogleIdToken };
