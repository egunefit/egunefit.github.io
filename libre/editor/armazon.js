// Armazón del editor: lo que comparten las pantallas del PC y del móvil y no depende de dónde se guardan los datos
// (eso está en estado.js). Solo importa de comun/ y nucleo/.
import { largo } from "../comun/texto.js?v=0.9.3";
import { html, pon } from "../comun/html.js?v=0.9.3";
import { isoDe, deIso, formatear } from "../comun/fechas.js?v=0.9.3";

export const $ = id => document.getElementById(id);
export const raiz = $("ed"), capa = $("capa"), dlg = capa.querySelector(".dlg");

export const MOVIL = matchMedia("(max-width:699px), (pointer:coarse) and (max-height:699px)");
const TACTIL = matchMedia("(pointer:coarse)");
export const tactil = () => TACTIL.matches;

// ---------- Utilidades ----------

export const hoy = () => isoDe(new Date());
export const fecha = iso => formatear(deIso(iso));
// Campo numérico entero: vacío o no numérico = sin valor.
export const entero = c => (c.value === "" || Number.isNaN(Number(c.value)) ? undefined : Math.round(Number(c.value)));
export const porNombre = (a, b) => a[1].n.localeCompare(b[1].n, "es");
export const nombreFicha = f => f.n.trim() || "Sin nombre";
export const diasDesde = iso => Math.round((deIso(hoy()) - deIso(iso)) / 864e5);

// ---------- Pintar ----------

// Quien monta el editor decide qué pantallas hay y registra con ponerPintor la función que las pinta.
let pintor;
export function ponerPintor(f) { pintor = f; }
export const pintar = () => pintor();

// ---------- Aviso ----------

// boton: { t: texto, a: acción (data-a) }, p. ej. «Deshacer»; con botón dura más. En táctil va por encima de la barra
// fija del plan, para no tapar «Generar enlace». #aviso (role="status") está siempre en la página y
// solo cambia su texto: vacío no se ve. Así el lector lee cada aviso una vez.
let tAviso;
export function aviso(texto, boton) {
  const a = $("aviso");
  pon(a, html`<span class="txt">${texto}</span>${boton ? html` <button class="lnk" data-a="${boton.a}">${boton.t}</button>` : ""}`);
  colocarAviso();
  clearTimeout(tAviso);
  tAviso = setTimeout(() => (a.textContent = ""), boton ? 8000 : 4000);
}
// Desde donde empieza la barra, no desde su alto: si el plan no llena la pantalla, la barra no está abajo. Por eso
// también al desplazarse mientras se ve.
function colocarAviso() {
  const a = $("aviso"), barra = tactil() && document.querySelector(".bar-b");
  a.style.bottom = barra ? `${Math.max(20, innerHeight - barra.getBoundingClientRect().top + 12)}px` : "";
}
addEventListener("scroll", () => { if ($("aviso").textContent) colocarAviso(); }, { passive: true });

// ---------- Diálogos ----------

// clase: la del diálogo además de «dlg» (p. ej. «pick», el panel de añadir ejercicios). En el móvil, el diálogo es
// una hoja que sube desde abajo (con asa para tirar de ella), salvo los menús («m-menu»), y el «atrás» de Android lo
// cierra.
export function abrirDialogo(contenido, clase = "") {
  const hoja = MOVIL.matches && !clase.includes("m-menu");
  dlg.className = ["dlg", clase, hoja && "m-sh"].filter(Boolean).join(" ");
  dlg.style.cssText = "";
  // El asa, aparte: junta en un html`…`, un contenido sin marcar saldría escapado en vez de dar error.
  pon(dlg, contenido);
  if (hoja) pon(dlg, html`<div class="m-asa" aria-hidden="true"></div>`, "afterbegin");
  // Nombre del diálogo para el lector: su título o, en las confirmaciones, la pregunta.
  const titulo = dlg.querySelector("h3, p");
  if (titulo) { titulo.id = "dlg-t"; dlg.setAttribute("aria-labelledby", "dlg-t"); } else dlg.removeAttribute("aria-labelledby");
  if (capa.hidden) {
    volverA = document.activeElement;
    volverSel = selectorDe(volverA);
    if (MOVIL.matches) { apilar(); apilado = true; }
  }
  capa.hidden = false;
  raiz.inert = true;   // lo de detrás, fuera del teclado y del lector
  dlg.querySelector("input,button")?.focus();
}
// Lo que tenía el foco al abrir el diálogo y cómo encontrarlo si se ha repintado; apilado: el diálogo tiene su paso
// en el historial (móvil).
let volverA = null, volverSel = null, apilado = false;
const selectorDe = el => {
  const d = el?.dataset ?? {};
  return el?.id ? `#${CSS.escape(el.id)}` : d.a ? `[data-a="${d.a}"]${["id", "h", "p", "i"].filter(k => d[k] !== undefined).map(k => `[data-${k}="${CSS.escape(d[k])}"]`).join("")}` : null;
};
// porAtras: lo cierra el «atrás» del sistema, que ya ha quitado su paso del historial. Devuelve la promesa de desapilar,
// si la hay, para quien se vaya a otra página después.
export function cerrarDialogo(porAtras = false) {
  if (capa.hidden) return;
  capa.hidden = true;
  raiz.inert = false;
  let quitado;
  if (apilado) { apilado = false; if (porAtras !== true) quitado = desapilar(); }
  const a = volverA?.isConnected ? volverA : volverSel && raiz.querySelector(volverSel);
  a?.focus();
  return quitado;
}

// Contador de caracteres que se pone en aviso al pasar del tope.
export const contador = (id, texto, tope) =>
  html`<span class="cont${largo(texto) > tope ? " over" : ""}" id="${id}">${largo(texto)} / ${tope}</span>`;
export function actualizarContador(id, texto, tope) {
  const c = $(id);
  if (!c) return;
  c.textContent = `${largo(texto)} / ${tope}`;
  c.classList.toggle("over", largo(texto) > tope);
}

// ---------- Acciones y campos ----------

// Botones con data-a="nombre" → A[nombre](botón). Campos con data-c="nombre" → C[nombre](campo) al escribir.
export const A = {}, C = {};
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-a]");
  if (b && !b.disabled) A[b.dataset.a](b);
});
document.addEventListener("input", ev => {
  const c = ev.target.closest("[data-c]");
  if (c) C[c.dataset.c](c);
});

A.cerrar = cerrarDialogo;

// ---------- Historial ----------

// Historial del navegador: las hojas y las pantallas que se abren desde otra apilan un paso, así el «atrás» de Android
// las cierra en vez de salir del editor. pasos: los que hay apilados; saltar: los que se quitan desde aquí (su popstate
// no hace nada y resuelve la promesa de desapilar, para apilar otro después sin que se crucen).
let pasos = 0, saltar = 0;
const quitados = [];
// El «atrás» de una pantalla hija (móvil): lo registra quien tiene pantallas hijas.
let alVolver;
export function ponerAlVolver(f) { alVolver = f; }
export function apilar() { history.pushState({ movil: true }, ""); pasos++; }
export function desapilar() {
  if (!pasos) return Promise.resolve();
  pasos--;
  saltar++;
  history.back();
  return new Promise(r => quitados.push(r));
}
addEventListener("popstate", () => {
  if (saltar) { saltar--; quitados.shift()?.(); return; }
  pasos = Math.max(0, pasos - 1);
  if (!$("capa").hidden) return cerrarDialogo(true);
  alVolver?.();
});

// Descargar un archivo (texto o Blob); nada: la raya de una celda sin dato.
export function descargar(nombre, texto) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(texto instanceof Blob ? texto : new Blob([texto], { type: "application/json" }));
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export const nada = html`<span class="nd">—</span>`;
