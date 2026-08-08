import * as admin from 'firebase-admin';

// Lazily initialize the Firebase Admin SDK the first time it's actually
// needed, INSIDE whatever try/catch the caller already has. The previous
// version of this file threw at module import time, which — on Vercel,
// for any Next.js API route that imports this file — becomes an
// unhandled exception before the route handler's own try/catch ever
// runs. That surfaces to the browser as a bare 500 with no JSON body,
// which is exactly the "verify-token 500 (Internal Server Error)" in
// your console, for BOTH Google and email/password login (they share
// this same code path).
//
// Root cause is almost always: FIREBASE_SERVICE_ACCOUNT_KEY is missing,
// empty, or malformed in your Vercel project's Environment Variables
// (Project → Settings → Environment Variables). It must be the FULL
// service account JSON, base64-encoded onto a single line, set for
// whichever environment you're testing (Production/Preview), and the
// project must be redeployed after adding/changing it.
function initAdmin() {
  if (admin.apps.length) return admin;

  const base64Key = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;

  if (!base64Key) {
    throw new Error(
      'FIREBASE_SERVICE_ACCOUNT_KEY is not set. Add it in Vercel → Project → Settings → ' +
      'Environment Variables (base64-encoded service account JSON), then redeploy.'
    );
  }

  let serviceAccount;
  try {
    const decodedJson = Buffer.from(base64Key, 'base64').toString('utf-8');
    serviceAccount = JSON.parse(decodedJson);
    serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, '\n');
  } catch (err) {
    throw new Error(
      'FIREBASE_SERVICE_ACCOUNT_KEY is set but is not valid base64-encoded JSON. ' +
      'Re-copy it with: base64 -i service-account.json | tr -d "\\n"'
    );
  }

  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });

  return admin;
}

const firebaseAdmin = { auth: () => initAdmin().auth() };
export default firebaseAdmin;
