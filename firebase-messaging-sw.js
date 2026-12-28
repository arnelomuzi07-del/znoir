importScripts("https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js");
firebase.initializeApp({
  apiKey: "AIzaSyAHCCMBRVmjTVn1rQzVVPxyiG7pAAj9Ia8",
  authDomain: "znoir-app.firebaseapp.com",
  projectId: "znoir-app",
  storageBucket: "znoir-app.firebasestorage.app",
  messagingSenderId: "424206176134",
  appId: "1:424206176134:web:331fd73127e82ce3b2e607"
});
const messaging = firebase.messaging();
messaging.onBackgroundMessage(function(payload) {
  self.registration.showNotification(payload.notification.title, {
    body: payload.notification.body,
    icon: "logo.png"
  });
});