// Retira el service worker de cuando la app estaba en la raíz (hasta 2026-11-29; solo lo tenía el móvil de Basti):
// sin esto, seguía sirviendo la app vieja desde su caché en vez de la redirección a app/. Las cachés viejas las borra
// el service worker de app/. Se puede borrar cuando Basti haya abierto la app una vez con esta versión.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil((async () => {
  await self.registration.unregister();
  for (const c of await self.clients.matchAll({ type: "window" })) c.navigate(c.url);
})()));
