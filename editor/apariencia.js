// Selector de tema de Pro: en el pie del menú (PC, editor.js) y en Ajustes (móvil, movil.js). Se guarda en este
// navegador, no en el equipo; al cargar lo aplica libre/app/tema.js, que lee la misma clave (data-claves de index.html).
import { html } from "../libre/comun/html.js?v=0.9.2";
import { A } from "../libre/editor/armazon.js?v=0.9.2";

export const segTema = () => html`<div class="seg tema" role="group" aria-labelledby="tema-t">${[["", "Sistema"], ["claro", "Claro"], ["oscuro", "Oscuro"]].map(([k, t]) =>
  html`<button data-a="tema" data-k="${k}" aria-pressed="${(document.documentElement.dataset.tema ?? "") === k}">${t}</button>`)}</div>`;

A.tema = b => {
  globalThis.aplicarTema?.(b.dataset.k);
  try { localStorage.setItem(document.documentElement.dataset.claves + "-ajustes", JSON.stringify({ tema: b.dataset.k })); } catch { /* vale hasta cerrar */ }
  for (const x of b.parentElement.children) x.setAttribute("aria-pressed", x === b);
};
