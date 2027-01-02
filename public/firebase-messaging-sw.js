importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js');

// Doit être déclaré AVANT firebase.messaging() pour ouvrir la bonne page au clic.
self.addEventListener('notificationclick', (event) => {
  event.stopImmediatePropagation();
  event.notification.close();
  const data = event.notification.data || {};
  const path = (data.FCM_MSG && data.FCM_MSG.data && data.FCM_MSG.data.path) || data.path || '/dashboard';
  const url = new URL(path, self.location.origin).href;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((pages) => {
    const page = pages[0];
    if (!page) return self.clients.openWindow(url);
    return page.focus().then((p) => p.navigate(url)).catch(() => self.clients.openWindow(url));
  }));
});

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

firebase.initializeApp(Object.fromEntries(new URL(self.location).searchParams));
firebase.messaging();
