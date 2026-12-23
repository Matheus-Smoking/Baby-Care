// Tocar no lembrete traz o aplicativo para a frente. Carregado pelo service worker.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then(([open]) => (open ? open.focus() : self.clients.openWindow(self.registration.scope))),
  );
});
