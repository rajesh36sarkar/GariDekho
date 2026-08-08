importScripts('https://www.gstatic.com/firebasejs/10.7.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.7.0/firebase-messaging-compat.js');


firebase.initializeApp({
  apiKey: 'YOUR_NEXT_PUBLIC_FIREBASE_API_KEY',
  authDomain: 'YOUR_NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN',
  projectId: 'YOUR_NEXT_PUBLIC_FIREBASE_PROJECT_ID',
  messagingSenderId: 'YOUR_NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID',
  appId: 'YOUR_NEXT_PUBLIC_FIREBASE_APP_ID',
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const { title, body } = payload.notification || {};
  self.registration.showNotification(title || 'GariDekho', {
    body: body || '',
    icon: '/brand/logo2.png',
  });
});
