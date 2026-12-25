// Tema elegido en Ajustes: "" sigue al sistema, "claro" u "oscuro" lo fuerzan con los mismos tokens
// (data-tema en <html>, ver app.css y editor.css). Script normal en el <head> para aplicarlo antes del primer pintado
// (si no, parpadea; la CSP no deja script en línea). app.js lo vuelve a llamar al cambiarlo; el editor solo lo lee.
// theme-color: los dos de index.html (el --bg de cada tema); con un tema forzado, los dos llevan el suyo.
function aplicarTema(t) {
  const raiz = document.documentElement, metas = [...document.querySelectorAll('meta[name="theme-color"]')];
  for (const m of metas) m.dataset.base ??= m.content;
  const fondo = t && metas.find(m => m.media.includes(t === "oscuro" ? "dark" : "light")).dataset.base;
  if (t) raiz.dataset.tema = t; else delete raiz.dataset.tema;
  for (const m of metas) m.content = fondo || m.dataset.base;
}
// En la vista previa del editor (?vista) no se lee lo guardado: el del sistema.
if (!new URLSearchParams(location.search).has("vista")) {
  const temaGuardado = () => {
    try { aplicarTema(JSON.parse(localStorage.getItem(document.documentElement.dataset.claves + "-ajustes"))?.tema ?? ""); } catch { /* el del sistema */ }
  };
  temaGuardado();
  // Al volver «atrás» el navegador puede enseñar la página como estaba: el tema pudo cambiar en la otra (app o editor).
  addEventListener("pageshow", ev => { if (ev.persisted) temaGuardado(); });
}
