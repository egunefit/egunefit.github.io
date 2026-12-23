// HTML de las pantallas: html`…` escapa solo lo que se interpola y pon() no acepta un texto que no venga de ahí.
// Unir trozos con listas (html`${filas}`), no con + ni .join(): dan un texto normal, sin marca, que se escapa otra vez.

// Symbol.for y no una clase: si el módulo se carga dos veces (un import sin ?v=), las dos copias se reconocen.
const MARCA = Symbol.for("html-seguro");
const marcar = texto => ({ [MARCA]: true, toString: () => texto });
const marcado = x => x?.[MARCA] === true;

const trozo = x => Array.isArray(x) ? x.map(trozo).join("") : String(esc(x));

// Para meter un texto en el HTML de una pantalla. Lo que ya está marcado se queda igual.
export const esc = s => marcado(s) ? s : marcar(String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`));

// Marca un HTML que no sale de html`…` sin escaparlo. Solo lo usa qr.js, con el SVG que hace la librería del QR.
export const confiar = texto => marcar(String(texto));

// null y undefined no pintan nada; true y false se escriben (aria-pressed="${x}").
export const html = (fijo, ...valores) =>
  marcar(fijo.reduce((t, f, i) => t + trozo(valores[i - 1]) + f));

// Único sitio que escribe HTML. Sin posición, sustituye el contenido ("" lo vacía); con ella, insertAdjacentHTML.
export function pon(elemento, h, posicion) {
  if (h !== "" && !marcado(h)) throw new TypeError("pon: el HTML tiene que venir de html`…` o esc()");
  if (posicion) elemento.insertAdjacentHTML(posicion, String(h));
  else elemento.innerHTML = String(h);
}
