/* Ocak bildirimi: gelen şifreli yazıyı gösterir. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let b = {};
  try { b = e.data ? e.data.json() : {}; } catch (x) { /* okunamadı: genel yazı gösterilir */ }
  e.waitUntil(self.registration.showNotification('Ocak', {
    body: b.m || 'Yeni bildiriminiz var.',
    tag: b.id || undefined,
    icon: 'simge-192.png'
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    .then(L => L.length ? L[0].focus() : self.clients.openWindow('./')));
});
