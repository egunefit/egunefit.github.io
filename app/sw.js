// Service worker de la app del cliente: que abra sin cobertura.
// Sirve siempre lo guardado (al momento, con o sin red) y, en cada apertura, baja todos los archivos a una caché nueva:
// si llegan todos, esa caché se usa desde la siguiente apertura, para no mezclar un app.js nuevo con un nucleo.js
// viejo. Esto supone que todo el JS se carga al abrir: la caché en uso cambia con cualquier apertura (otra pestaña) o
// si el navegador reinicia el service worker, así que un import() que llegue tarde podría venir de otra versión.
// Solo las páginas de la app usan lo guardado: la vista previa (?vista) va primero a la red, porque tiene que ver lo
// publicado, y el editor (importa nucleo.js) y lo demás (YouTube) van a la red.
const ARCHIVOS = ["./", "app.css", "app.js", "tema.js", "nucleo.js", "biblioteca.js", "config.js", "manifest.webmanifest", "iconos/icono-192.png", "iconos/icono-512.png",
  "iconos/icono-maskable-512.png", "iconos/apple-touch-icon.png",
  "fuentes/barlow-400.woff2", "fuentes/barlow-500.woff2", "fuentes/barlow-600.woff2",
  "fuentes/barlow-condensed-600.woff2", "fuentes/barlow-condensed-700.woff2"];
const URLS = ARCHIVOS.map(a => new URL(a, location).href);
const LISTO = new URL("listo", location).href;   // marca de caché completa: se escribe la última

let activa;    // caché («app-<hora>») que usan las páginas de la app; solo cambia al abrirla
let bajando;   // la descarga en curso: una cada vez

// La caché completa más nueva pasa a ser la activa, y se borran las anteriores. Las más nuevas sin marca son una
// descarga en curso (o una cortada, que se borra cuando otra la adelante).
async function elegir() {
  const nombres = (await caches.keys()).filter(n => n.startsWith("app-")).sort();
  let nueva;
  for (const n of nombres) if (await (await caches.open(n)).match(LISTO)) nueva = n;
  activa = nueva;
  await Promise.all(nombres.filter(n => n < nueva).map(n => caches.delete(n)));
}

function actualizar() {
  return bajando ??= (async () => {
    // no-cache: que la caché HTTP del hosting no devuelva la versión anterior. Cada respuesta se lee al llegar: sin
    // leer, ocupa su conexión y, pasadas las 6 que Chrome abre por servidor, el resto espera para siempre. Se guarda
    // solo el cuerpo (con su tipo): las cabeceras del hosting (Content-Encoding, Content-Length) no valen para él.
    const cuerpos = await Promise.all(URLS.map(async u => {
      const r = await fetch(u, { cache: "no-cache" });
      if (!r.ok) throw new Error(`${u}: ${r.status}`);
      return r.blob();
    }));
    const nombre = "app-" + Date.now();
    const c = await caches.open(nombre);
    try {
      await Promise.all(cuerpos.map((b, i) => c.put(URLS[i], new Response(b))));
      await c.put(LISTO, new Response(""));
    } catch (err) { await caches.delete(nombre); throw err; }
  })().finally(() => bajando = undefined);
}

async function desdeCache(url) {
  if (!activa) await elegir();   // el navegador para el service worker cuando está ocioso, y se pierde «activa»
  return activa && (await caches.open(activa)).match(url);
}
const guardado = async (req, url) => (await desdeCache(url)) || fetch(req);
const redPrimero = (req, url) => fetch(req).catch(async () => (await desdeCache(url)) || Response.error());
// Dirección guardada de una página o archivo: ?vista y el # del plan son la misma página, e index.html es "./".
function guardable(url) {
  const u = new URL(url);
  u.search = ""; u.hash = "";
  if (u.pathname.endsWith("/index.html")) u.pathname = u.pathname.slice(0, -"index.html".length);
  return URLS.includes(u.href) && u.href;
}
const esVista = url => new URL(url).searchParams.has("vista");

self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(actualizar()); });
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", e => {
  const url = e.request.method === "GET" && guardable(e.request.url);
  if (!url) return;
  if (e.request.mode === "navigate") {
    if (esVista(e.request.url)) return e.respondWith(redPrimero(e.request, url));
    const elegida = elegir();   // antes de bajar: la descarga de esta apertura no se usa en ella
    e.waitUntil(elegida.then(actualizar).catch(() => {}));
    return e.respondWith(elegida.then(() => guardado(e.request, url)));
  }
  e.respondWith(self.clients.get(e.clientId).then(c =>
    !c ? guardado(e.request, url)
    : !guardable(c.url) ? fetch(e.request)   // la pide una página que no es de la app (el editor)
    : esVista(c.url) ? redPrimero(e.request, url) : guardado(e.request, url)));
});
