const admin = require('firebase-admin');

const initializeFirebase = () => {
  try {
    if (admin.apps.length > 0) return;

    // Build credential from .env vars (avoids mismatch with serviceAccountKey.json)
    const serviceAccount = {
      type: 'service_account',
      project_id: process.env.FIREBASE_PROJECT_ID,
      client_email: process.env.FIREBASE_CLIENT_EMAIL,
      // .env stores \n as literal \\n – convert back to real newlines
      private_key: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
    };

    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });
    console.log('✅ Firebase initialized successfully');
  } catch (error) {
    console.error('❌ Firebase initialization error:', error.message);
  }
};

const db = () => admin.firestore();
const auth = () => admin.auth();

module.exports = { initializeFirebase, db, auth, admin };