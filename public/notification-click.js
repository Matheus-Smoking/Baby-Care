// Tocar no lembrete traz o aplicativo para a frente. Carregado pelo service worker.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((windows) => {
        // Outros sites da mesma conta do GitHub dividem a origem.
        const open = windows.find(({ url }) => url.startsWith(self.registration.scope));
        return open ? open.focus() : self.clients.openWindow(self.registration.scope);
      }),
  );
});
