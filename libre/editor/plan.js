// Plan del cliente en el PC (F2): días, bloques, ejercicios, panel de añadir y pautas del plan. Lee y guarda el
// borrador por el almacén (estado.js). «Descartar los cambios» (data-a="descartar") lo define quien monta el editor.
import { TOPES, DESCANSO } from "../nucleo/formato.js?v=0.5.0";
import { REG_DE_ZONA, zonaDe, porSinonimo, entradaDe as entradaBase } from "../nucleo/biblioteca.js?v=0.5.0";
import { nuevoId, fijarPeso, moverEjercicio, pasoEjercicio, alternativas, urlVideo, conTexto,
  cambiarNombre } from "../nucleo/edicion.js?v=0.5.0";
import { normal } from "../comun/texto.js?v=0.5.0";
import { html, pon } from "../comun/html.js?v=0.5.0";
import { enSemanas } from "../comun/fechas.js?v=0.5.0";
import { $, tactil, hoy, fecha, entero, nombreFicha, pintar, aviso, abrirDialogo, cerrarDialogo, contador,
  actualizarContador, A, C, capa, dlg } from "./armazon.js?v=0.5.0";
import { v, almacen, bib, borrador, pautasGuardadas, textos } from "./estado.js?v=0.5.0";
import { seVe, formFicha, coincide, nombreZona, claveZona, ocultar, fichasVivas, fichasOcultas, miniatura,
  chipsZona } from "./biblioteca.js?v=0.5.0";

// Bloques con los que empieza un día nuevo (Basti, 2026-11-19: los de la maqueta).
const BLOQUES = [{ n: "Movilidad" }, { n: "Cardio", elegir: true }, { n: "Fuerza" }, { n: "Core" }];
// Zona de una ficha creada desde un bloque, si el nombre no está en la biblioteca de base (Fuerza no dice cuál).
const ZONA_DE_BLOQUE = { movilidad: 8, cardio: 7, core: 6 };

// M2: qué cambia en el borrador respecto al plan enviado. Un ejercicio que no estaba, «nuevo»; uno cuya pauta, notas
// o peso no son los del enviado (en ese día, o en el primero en que salía), «cambia». d: índice del día.
const PAUTA = ["series", "reps", "desc", "des", "esf", "nota"];
export function marcaCambio(b, e, d) {
  const antes = almacen.enviado(b.id);
  if (!antes) return "";
  const de = dia => dia?.bloques.flatMap(x => x.ej).find(x => x.id === e.id);
  const viejo = de(antes.dias[d]) ?? antes.dias.map(de).find(Boolean);
  if (!viejo) return html`<span class="est nue">nuevo</span>`;
  const cambia = PAUTA.some(k => (e[k] ?? "") !== (viejo[k] ?? "")) || (b.notas?.[e.id] ?? "").trim() !== (antes.notas?.[e.id] ?? "").trim()
    || b.pesos[e.id]?.kg !== antes.pesos[e.id]?.kg;
  return cambia ? html`<span class="est cam">cambia</span>` : "";
}
// Ejercicios del enviado que ya no están en el borrador (nombres).
export function quitadosDelEnviado(b) {
  const antes = almacen.enviado(b.id), ids = p => new Set(p.dias.flatMap(d => d.bloques.flatMap(x => x.ej.map(e => e.id))));
  if (!antes) return [];
  const ahora = ids(b);
  return [...ids(antes)].filter(id => !ahora.has(id)).map(id => nombreFicha(bib()[id] ?? antes.fichas[id]));
}

export const notaPlan = b => {
  const anterior = almacen.enviado(v.cli), fuera = quitadosDelEnviado(b);
  return html`Plan ${b.rev}${anterior ? ` · parte del ${textos.enviado} el ${fecha(anterior.fecha)}` : ""}${fuera.length ? ` · quitados: ${fuera.join(", ")}` : ""}${anterior && almacen.descartable?.(v.cli) ? html` · <button class="lnk" data-a="descartar" data-id="${v.cli}">Descartar los cambios</button>` : ""}`;
};
// Con un borrador abierto (sin él, quien monta el editor pinta otra cosa: Pro, elegir cliente).
export function pantPlan() {
  const b = borrador();
  if (v.dia >= b.dias.length) v.dia = Math.max(0, b.dias.length - 1);
  const d = b.dias[v.dia];
  return html`<div class="ph"><div><h2>${textos.titulo(b.cli.trim())}</h2>
      <p class="note" id="p-plan">${notaPlan(b)}</p></div></div>
    <div class="cab">
      ${textos.libre ? html`<div class="f"><label for="p-nom">Nombre del plan (opcional)</label><input class="inp" id="p-nom" data-c="pnom" maxlength="${TOPES.nombre}" value="${b.cli}" placeholder="Mi plan">
        ${contador("c-pcli", b.cli, TOPES.nombre)}</div>`
      : html`<div class="f"><label for="p-nom">Nombre</label><input class="inp" id="p-nom" data-c="pnom" maxlength="${TOPES.nombre}" value="${b.nom ?? b.cli}"></div>
      <div class="f"><label for="p-ape">Apellidos (opcional)</label><input class="inp" id="p-ape" data-c="pnom" maxlength="${TOPES.nombre}" value="${b.ape}">
        ${contador("c-pcli", b.cli, TOPES.nombre)}</div>`}
      <div class="f"><label for="p-rev">Revisar en</label>${selectRevisar(b.revisar)}</div>
    </div>
    <div class="daytabs"><button data-a="dia" data-i="-1" aria-current="${v.dia === -1}">${etiquetaPautas(b)}</button>
      ${b.dias.map((x, i) =>
      html`<button data-a="dia" data-i="${i}" aria-current="${i === v.dia}">${x.n || `Día ${i + 1}`}</button>`)}
      ${b.dias.length < TOPES.dias ? html`<button class="add" data-a="diaNuevo">+ Día</button>` : ""}</div>
    ${v.dia === -1 ? html`<div class="ppaut"><h3 class="blk">Pautas del plan</h3>
    ${pintarPautasPlan(b)}
    <h3 class="blk">${textos.nota}</h3>
    <div class="f"><textarea class="inp" id="p-nota" data-c="pnota" aria-label="${textos.nota}" placeholder="${textos.notaEjemplo}">${b.nota}</textarea>
      <p class="note">${contador("c-pnota", b.nota, TOPES.nota)} · Dato de salud: va dentro del enlace.</p></div></div>`
    : html`<div class="pgrid"><div>${d ? pintarDia(b, d) : html`<p class="note">Añade el primer día con «+ Día».</p>`}</div>
    ${v.fichaDia && seVe(bib()[v.sel]) ? html`<aside class="plado fdia"><button class="lnk" data-a="fichaDiaCerrar">‹ Cerrar la ficha</button>${formFicha(v.sel)}</aside>` : ""}</div>`}
    <div class="bar-b"><span class="note" id="guardado">${almacen.estadoGuardado?.() ?? ""}</span>
      <div class="btns"><button class="btn alt" data-a="vistaPrevia">Vista previa en móvil</button>
      <button class="btn" data-a="generar">Generar enlace</button></div></div>`;
}

export const diaNuevo = i => ({ n: `Día ${String.fromCharCode(65 + i)}`, bloques: BLOQUES.map(x => ({ ...x, ej: [] })) });

export const SEMANAS = [2, 4, 6, 8];
export function selectRevisar(revisar, id = "p-rev", accion = "previsar") {
  const propias = SEMANAS.map(n => [enSemanas(n), `${n} semanas (${fecha(enSemanas(n))})`]);
  const otra = revisar && !propias.some(([f]) => f === revisar) ? [[revisar, `el ${fecha(revisar)}${revisar < hoy() ? " (vencida)" : ""}`]] : [];
  return html`<select class="inp" id="${id}" data-c="${accion}"${id === "p-rev" ? "" : html` aria-label="Fecha de revisión"`}><option value="">Sin fecha</option>
    ${[...otra, ...propias].map(([f, t]) => html`<option value="${f}" ${f === revisar ? html`selected` : ""}>${t}</option>`)}</select>`;
}

// Nombre o apellidos: se guardan los dos como están escritos (cambiarNombre rehace el nombre completo). Sin nombre no
// se guarda (como Nuevo plan), salvo en Libre, donde es opcional; el contador, del nombre completo, que es lo que
// tiene tope.
C.pnom = () => {
  const vacio = !$("p-nom").value.trim();
  if (vacio && !textos.libre) return $("p-nom").setAttribute("aria-invalid", "true");
  $("p-nom").removeAttribute("aria-invalid");
  const b = cambiarNombre(borrador(), $("p-nom").value, $("p-ape")?.value ?? "");
  almacen.guardarBorrador(b);
  actualizarContador("c-pcli", b.cli, TOPES.nombre);
  document.querySelector(".ph h2").textContent = textos.titulo(b.cli.trim());
};
C.previsar = c => {
  const b = { ...borrador(), revisar: c.value };
  if (!c.value) delete b.revisar;
  almacen.guardarBorrador(b);
};
C.pnota = c => {
  const b = { ...borrador(), nota: c.value };
  if (!c.value.trim()) delete b.nota;
  almacen.guardarBorrador(b);
  actualizarContador("c-pnota", c.value, TOPES.nota);
};

// Cambia una copia del borrador y la guarda; repintar: para cambios que mueven la pantalla (no al escribir).
export function editar(cambio, repintar) {
  const b = structuredClone(borrador());
  cambio(b);
  almacen.guardarBorrador(b, repintar);
  return b;
}
const bloquesDelDia = b => b.dias[v.dia].bloques;

A.dia = b => { v.dia = Number(b.dataset.i); pintar(); };   // -1: pestaña fija «Pautas», como el móvil (Basti, 2026-12-13)
A.diaNuevo = () => editar(b => { b.dias.push(diaNuevo(b.dias.length)); v.dia = b.dias.length - 1; }, true);
C.diaNombre = c => {
  editar(b => { b.dias[v.dia].n = c.value; });
  document.querySelector(`.daytabs [data-i="${v.dia}"]`).textContent = c.value || `Día ${v.dia + 1}`;
};
A.diaBorrar = () => {
  const d = borrador().dias[v.dia], n = d.bloques.reduce((s, x) => s + x.ej.length, 0);
  abrirDialogo(html`<h3>¿Borrar «${d.n || `Día ${v.dia + 1}`}»?</h3>
    <p>${n ? `Se quitan sus ${n} ejercicios de este plan (siguen en la biblioteca).` : "Está vacío."}</p>
    <div class="btns"><button class="btn alt" data-a="cerrar">Cancelar</button><button class="btn peligro" data-a="diaBorrarSi">Borrar día</button></div>`);
};
A.diaBorrarSi = () => {
  cerrarDialogo();
  editar(b => { b.dias.splice(v.dia, 1); v.dia = Math.max(0, v.dia - 1); }, true);
};

function pintarDia(b, d) {
  const total = d.bloques.reduce((s, x) => s + x.ej.length, 0);
  return html`<div class="diah"><label class="lbl" for="p-dia">Nombre del día</label>
      <input class="inp" id="p-dia" data-c="diaNombre" value="${d.n}">
      <span class="note ${total > TOPES.ejercicios ? "warn" : ""}">${total} de ${TOPES.ejercicios} este día</span>
      <button class="btn alt sm" data-a="diaBorrar">Borrar día</button></div>
    ${d.bloques.map((x, bi) => pintarBloque(b, x, bi, d.bloques.length, total, columnasDe(d.bloques.flatMap(y => y.ej))))}
    <div class="add"><button class="chip add" data-a="bloqueNuevo">+ Bloque</button></div>`;
}

// Columnas de la tabla de F2 con anchos comunes (revisión de Iris): las que usa algún ejercicio del día, iguales
// en todos sus bloques para que cuadren; donde un ejercicio no usa una, «·». srp: series × reps + peso; t: series y
// duración; chk: casilla con series, reps y peso opcionales (movilidad), sin descanso ni esfuerzo.
// Anchos de la revisión táctil de Iris: la tabla cabe en una tablet en vertical (800 px).
const COLS = [
  ["series", "Series", 60, ["srp", "t", "chk"]], ["desc", "Duración", 80, ["t"]], ["reps", "Reps", 64, ["srp", "chk"]],
  ["peso", "Peso (kg)", 76, ["srp", "chk"]], ["des", "Descanso (s)", 100, ["srp", "t"]], ["esf", "Esfuerzo", 76, ["srp", "t"]],
];
export function columnasDe(ej) {
  const regs = new Set(ej.map(e => bib()[e.id]?.reg ?? "srp"));
  return COLS.filter(([, , , r]) => r.some(g => regs.has(g)));
}

function pintarBloque(b, x, bi, nBloques, total, colsDia) {
  const cols = columnasDe(x.ej).length ? colsDia : [];
  // Lleno: el botón lo dice en vez de quedarse sin responder.
  const lleno = total >= TOPES.ejercicios, max = `Máximo ${TOPES.ejercicios} ejercicios por día`;
  // El asa solo se desactiva si no hay adónde mover: un ejercicio solo en el día y un solo bloque.
  const fija = total === 1 && nBloques === 1;
  const filas = x.ej.map((e, j) => filaEjercicio(b, e, bi, j, fija, cols));
  return html`<section class="bloque" data-b="${bi}" aria-label="Bloque ${x.n}">
    <div class="bh"><input class="inp" data-c="bloqueNombre" data-b="${bi}" value="${x.n}" aria-label="Nombre del bloque">
      <label><input type="checkbox" data-c="bloqueElegir" data-b="${bi}" ${x.elegir ? html`checked` : ""}> ${textos.elige}</label>
      <button class="ico" data-a="bloqueMover" data-b="${bi}" data-d="-1" ${bi === 0 ? html`disabled` : ""} aria-label="Subir bloque">↑</button>
      <button class="ico" data-a="bloqueMover" data-b="${bi}" data-d="1" ${bi === nBloques - 1 ? html`disabled` : ""} aria-label="Bajar bloque">↓</button>
      <button class="ico" data-a="bloqueBorrar" data-b="${bi}" aria-label="Borrar bloque">✕</button></div>
    ${x.ej.length ? html`<div class="tw"><table class="pt"><colgroup><col style="width:64px"><col>${cols.map(([, , w]) => html`<col style="width:${w}px">`)}<col style="width:56px"></colgroup>
      <thead><tr><th><span class="vh">Orden</span></th><th>Ejercicio</th>${cols.map(([, t]) => html`<th>${t}</th>`)}<th><span class="vh">Quitar</span></th></tr></thead>
      <tbody>${filas}</tbody></table></div>` : ""}
    ${tactil()
      ? html`<button class="anadir" data-a="pickAbrir" data-b="${bi}" aria-label="Añadir ejercicio al bloque ${x.n}" ${lleno ? html`disabled` : ""}>${lleno ? max : "+ Añadir ejercicio"}</button>`
      : html`<div class="add"><input class="inp" id="buscar-${bi}" data-c="buscarEj" data-b="${bi}" autocomplete="off"
        role="combobox" aria-expanded="false" aria-controls="sug-${bi}" aria-autocomplete="list"
        placeholder="${lleno ? max : "+ Añadir ejercicio de la biblioteca"}" aria-label="Añadir ejercicio al bloque ${x.n}" ${lleno ? html`disabled` : ""}>
      <div class="sug" id="sug-${bi}" role="listbox" aria-label="Ejercicios de la biblioteca" hidden></div></div>`}
  </section>`;
}

// Campo de una fila; data-k = campo del ejercicio del día. clase: «inp c» las celdas cortas, «inp» la nota.
const celda = (e, k, bi, j, attrs, etiqueta, clase = "inp c") =>
  html`<input class="${clase}" data-c="ej" data-k="${k}" data-b="${bi}" data-j="${j}" value="${e[k]}" aria-label="${etiqueta}" ${attrs}>`;

function filaEjercicio(b, e, bi, j, fija, cols) {
  const f = bib()[e.id] ?? { n: "Ejercicio que ya no está", reg: "srp" };
  const nm = nombreFicha(f), alt = alternativas(bib(), f), url = urlVideo(f.vid);
  const no = html`<span class="nd" aria-hidden="true">·</span>`;   // columna que no va con este ejercicio
  const vacio = html`placeholder="—"`;
  const campo = {
    series: () => celda(e, "series", bi, j, html`type="number" min="1" max="${TOPES.series}" ${vacio}`, `Series de ${nm}`),
    desc: () => celda(e, "desc", bi, j, vacio, `Duración de ${nm}`),
    reps: () => celda(e, "reps", bi, j, vacio, `Reps de ${nm}`),
    peso: () => html`<input class="inp c" type="number" min="0" step="0.5" data-c="peso" data-id="${e.id}" value="${b.pesos[e.id]?.kg ?? ""}" ${vacio} aria-label="Peso inicial de ${nm} (kg)">`,
    des: () => celda(e, "des", bi, j, html`type="number" min="0" step="5" ${vacio} title="Vacío: ${DESCANSO} s"`, `Descanso de ${nm} (s)`),
    esf: () => celda(e, "esf", bi, j, html`type="number" min="1" max="10" ${vacio}`, `Esfuerzo de ${nm}`),
  };
  return html`<tr${v.fichaDia && v.sel === e.id ? html` class="sel"` : ""}>
    <td class="mv"><button class="ico asa" data-b="${bi}" data-j="${j}" ${fija ? html`disabled` : ""} aria-label="Mover ${nm}: arrastra, o flechas arriba y abajo" title="Arrastra para mover">⠿</button></td>
    <td class="nm">${seVe(bib()[e.id]) ? html`<button class="lnk ej" data-a="fichaDia" data-id="${e.id}" title="Ver la ficha">${nm}</button>` : html`<b>${nm}</b>`} ${marcaCambio(b, e, v.dia)}${url ? html` <a class="vid" href="${url}" target="_blank" rel="noopener" title="Ver el vídeo" aria-label="Vídeo de ${nm}">▶</a>` : ""}${f.oculta ? html` <small class="warn">oculto en la biblioteca</small>` : f.archivada && !f.base ? html` <small class="warn">borrado de la biblioteca</small>` : ""}
      ${alt.length ? html`<small>alternativa: ${alt.map(a => nombreFicha(bib()[a])).join(", ")}</small>` : ""}
      ${(almacen.historial?.(e) ?? []).map(s => html`<small class="hist">${s}</small>`)}
      <input class="inp" data-c="notaGen" data-id="${e.id}" value="${b.notas?.[e.id]}" placeholder="Nota para todos los días (opcional)" aria-label="Nota de ${nm} para todos los días">
      ${celda(e, "nota", bi, j, html`placeholder="Nota solo de este día (opcional)"`, `Nota de ${nm} solo de este día`, "inp")}</td>
    ${cols.map(([k, , , r]) => html`<td>${r.includes(f.reg) ? campo[k]() : no}</td>`)}
    <td><button class="ico" data-a="ejQuitar" data-b="${bi}" data-j="${j}" aria-label="Quitar ${nm}">✕</button></td>
  </tr>`;
}

const ENTEROS = ["series", "des", "esf"];
C.ej = c => editar(b => {
  const e = bloquesDelDia(b)[c.dataset.b].ej[c.dataset.j], k = c.dataset.k;
  const valor = ENTEROS.includes(k) ? entero(c) : c.value.trim() || undefined;
  if (valor === undefined) delete e[k]; else e[k] = valor;
});
// Nota general del ejercicio (borrador.notas, la misma en todos los días): al cliente le llega junto a la del día.
C.notaGen = c => editar(b => {
  const notas = { ...b.notas };
  if (c.value.trim()) notas[c.dataset.id] = c.value; else delete notas[c.dataset.id];
  if (Object.keys(notas).length) b.notas = notas; else delete b.notas;
});
C.peso = c => {
  const kg = c.value === "" ? null : Number(c.value);
  if (kg !== null && !Number.isFinite(kg)) return;
  almacen.guardarBorrador(fijarPeso(borrador(), c.dataset.id, kg));
};
C.bloqueNombre = c => editar(b => { bloquesDelDia(b)[c.dataset.b].n = c.value; });
C.bloqueElegir = c => editar(b => {
  const x = bloquesDelDia(b)[c.dataset.b];
  if (c.checked) x.elegir = true; else delete x.elegir;
});

// Mueve el elemento i de la lista d posiciones (−1 arriba, 1 abajo).
const mover = (lista, i, d) => lista.splice(i + d, 0, lista.splice(i, 1)[0]);
A.bloqueMover = x => editar(b => mover(bloquesDelDia(b), Number(x.dataset.b), Number(x.dataset.d)), true);

// Ordenar los ejercicios de un bloque arrastrando el asa ⠿ (Basti, 2026-11-24: las flechas no eran cómodas), con ratón
// o con el dedo (Pointer Events; el asa lleva touch-action:none para que el dedo no desplace la página). La fila sigue
// al puntero, también a otro bloque (Iris, 2026-12-09: como en el móvil), que se resalta; el orden se guarda al soltar.
// Con el teclado, flechas sobre el asa, que en el borde del bloque pasan al vecino (pasoEjercicio, como Ordenar del
// móvil). de y a: { b: bloque, j: puesto } (moverEjercicio).
function moverEj(de, a) {
  if (de.b === a.b && de.j === a.j) return pintar();
  editar(b => moverEjercicio(bloquesDelDia(b), de, a), true);
}
document.addEventListener("pointerdown", ev => {
  const asa = ev.target.closest(".asa");
  if (!asa || asa.disabled || ev.button > 0) return;
  ev.preventDefault();
  // Escucha en el documento: mover la fila en el DOM suelta la captura del puntero.
  const fila = asa.closest("tr"), de = { b: Number(asa.dataset.b), j: Number(asa.dataset.j) };
  let destino = null;   // el bloque bajo el puntero (resaltado)
  const marcar = s => {
    if (s === destino) return;
    destino?.classList.remove("destino");
    (destino = s).classList.add("destino");
  };
  // Un bloque vacío no tiene tabla: se le pone una provisional para que la fila se vea allí antes de soltar
  // (pintar() la rehace al soltar). Las provisionales que se quedan vacías se quitan.
  const tbodyDe = s => {
    let t = s.querySelector("tbody");
    if (!t) {
      const tw = Object.assign(document.createElement("div"), { className: "tw tmp" });
      pon(tw, html`<table class="pt"><tbody></tbody></table>`);
      s.querySelector(".bh").after(tw);
      t = tw.querySelector("tbody");
    }
    return t;
  };
  marcar(asa.closest(".bloque"));
  fila.classList.add("arrastrando");
  let y = ev.clientY, sigue = true, movido = false;   // sin mover aún, no se desplaza (pulsar el asa de la última fila)
  const colocar = () => {
    const s = [...document.querySelectorAll(".bloque")].find(x => { const r = x.getBoundingClientRect(); return y >= r.top && y < r.bottom; });
    if (s) marcar(s);
    const tbody = tbodyDe(destino);
    // Antes de la primera fila cuya mitad queda por debajo del puntero; si no hay, al final.
    const sig = [...tbody.children].find(o => {
      if (o === fila) return false;
      const r = o.getBoundingClientRect();
      return y < r.top + r.height / 2;
    });
    if (fila.parentElement !== tbody || sig !== fila.nextElementSibling) tbody.insertBefore(fila, sig ?? null);
    for (const t of document.querySelectorAll(".tw.tmp")) if (!t.querySelector("tr")) t.remove();
  };
  const seguir = e => {
    if (e.pointerId !== ev.pointerId) return;
    y = e.clientY;
    movido = true;
    colocar();
  };
  // Cerca del borde, la página se desplaza sola mientras el puntero siga allí, aunque no se mueva (con el dedo
  // quieto en el borde no llegan pointermove; como el arrastre del móvil).
  const desplazar = () => {
    if (!sigue) return;
    const k = !movido ? 0 : y < 60 ? -1 : y > innerHeight - 60 ? 1 : 0;
    if (k) { scrollBy(0, 12 * k); colocar(); }
    requestAnimationFrame(desplazar);
  };
  requestAnimationFrame(desplazar);
  const soltar = e => {
    if (e.pointerId !== ev.pointerId) return;
    sigue = false;
    document.removeEventListener("pointermove", seguir);
    document.removeEventListener("pointerup", soltar);
    document.removeEventListener("pointercancel", soltar);
    fila.classList.remove("arrastrando");
    destino.classList.remove("destino");
    if (e.type === "pointercancel") return pintar();
    moverEj(de, { b: Number(destino.dataset.b), j: [...fila.parentElement.children].indexOf(fila) });
  };
  document.addEventListener("pointermove", seguir);
  document.addEventListener("pointerup", soltar);
  document.addEventListener("pointercancel", soltar);
});
document.addEventListener("keydown", ev => {
  const asa = ev.target.closest?.(".asa");
  if (!asa || !["ArrowUp", "ArrowDown"].includes(ev.key)) return;
  ev.preventDefault();
  const de = { b: Number(asa.dataset.b), j: Number(asa.dataset.j) };
  const a = pasoEjercicio(bloquesDelDia(borrador()), de.b, de.j, ev.key === "ArrowUp" ? -1 : 1);
  if (!a) return;
  moverEj(de, a);
  document.querySelector(`.asa[data-b="${a.b}"][data-j="${a.j}"]`)?.focus();
});
// «Ver la ficha» desde el día: en el panel de al lado, para seguir viendo el día (Iris). Se edita como en la biblioteca.
A.fichaDia = b => {
  v.sel = b.dataset.id;
  v.fichaDia = true;
  pintar();
  document.querySelector(".fdia")?.scrollIntoView({ block: "nearest" });
  document.querySelector(".fdia .lnk")?.focus();
};
A.fichaDiaCerrar = () => { v.fichaDia = false; pintar(); };
// Quitar un ejercicio se deshace desde el aviso (con el dedo es fácil tocar ✕ sin querer; revisión de Iris): vuelve a
// su sitio con sus valores, en el borrador en que estaba aunque la fisio haya cambiado de pantalla. Solo si el bloque
// sigue como quedó al quitarlo (mismos ejercicios): si no, los índices pueden ser de otro día o bloque (borrado o
// movido), o el ejercicio estar ya otra vez en el día.
let quitado = null;   // { cli, dia, bi, j, e, quedan: ids del bloque tras quitarlo }
const idsDe = ej => ej.map(e => e.id).join(" ");
A.ejQuitar = x => {
  const bi = Number(x.dataset.b), j = Number(x.dataset.j);
  let e, quedan;
  editar(b => { const ej = bloquesDelDia(b)[bi].ej; [e] = ej.splice(j, 1); quedan = idsDe(ej); }, true);
  quitado = { cli: v.cli, dia: v.dia, bi, j, e, quedan };
  const f = bib()[e.id];
  aviso(`«${f ? nombreFicha(f) : "Ejercicio"}» quitado`, { t: "Deshacer", a: "deshacer" });
};
A.deshacer = () => {
  const q = quitado;
  quitado = null;
  $("aviso").textContent = "";
  const b = q && q.cli === v.cli && borrador() && structuredClone(borrador()), ej = b?.dias[q.dia]?.bloques[q.bi]?.ej;
  if (!ej || idsDe(ej) !== q.quedan) return aviso("Ya no se puede deshacer: el bloque ha cambiado.");
  ej.splice(q.j, 0, q.e);
  almacen.guardarBorrador(b, true);
};
A.bloqueNuevo = () => editar(b => bloquesDelDia(b).push({ n: "Bloque", ej: [] }), true);
// Con ejercicios, se confirma; vacío, se borra directamente.
A.bloqueBorrar = x => {
  const bloque = bloquesDelDia(borrador())[x.dataset.b];
  if (!bloque.ej.length) return A.bloqueBorrarSi(x);
  abrirDialogo(html`<h3>¿Borrar el bloque «${bloque.n}»?</h3><p>Se quitan sus ${bloque.ej.length} ejercicios de este día.</p>
    <div class="btns"><button class="btn alt" data-a="cerrar">Cancelar</button><button class="btn peligro" data-a="bloqueBorrarSi" data-b="${x.dataset.b}">Borrar bloque</button></div>`);
};
A.bloqueBorrarSi = x => { cerrarDialogo(); editar(b => bloquesDelDia(b).splice(Number(x.dataset.b), 1), true); };

// Buscador de un bloque: hasta 8 fichas de la biblioteca y «Crear» con el texto escrito (si no hay una que se
// llame igual: crearla otra vez partiría el historial del cliente en dos ids).
// Combobox (revisión de Iris): ↑ ↓ marcan una opción y Enter elige la marcada. Al abrir se marca el primer
// ejercicio libre, nunca «Crear»: Enter no crea fichas sin querer (solo con clic, Tab + Enter o marcándolo con ↑ ↓).
const buscadorDe = sug => $(`buscar-${sug.id.slice(4)}`);
const idsDelDia = d => new Set(d.bloques.flatMap(x => x.ej.map(e => e.id)));
// Hay una ficha que se llama igual que el texto, o de base con ese sinónimo (en fichas: las vivas y las ocultas):
// entonces no se ofrece «Crear» (nuevaFicha daría la que ya está).
export const hayIgual = (fichas, texto) => {
  const t = normal(texto), base = entradaBase(texto)?.id;
  return fichas.some(([id, f]) => normal(f.n) === t || id === base);
};
// Al añadir al plan, un ejercicio de base también sale por un sinónimo («sentadilla copa» → Sentadilla goblet).
export const coincideAlAnadir = ([id, f], texto) => coincide(f, texto) || porSinonimo(id, texto);
const zonaDeBloque = bloque => ZONA_DE_BLOQUE[normal(bloque.n)];
function marcar(sug, op) {
  for (const o of sug.querySelectorAll("[role=option]")) o.setAttribute("aria-selected", o === op);
  const c = buscadorDe(sug);
  if (op) { c.setAttribute("aria-activedescendant", op.id); op.scrollIntoView({ block: "nearest" }); }
  else c.removeAttribute("aria-activedescendant");
}
function ocultarSug(sug) {
  sug.hidden = true;
  pon(sug, "");
  buscadorDe(sug)?.setAttribute("aria-expanded", "false");
  buscadorDe(sug)?.removeAttribute("aria-activedescendant");
}
C.buscarEj = c => {
  const bi = c.dataset.b, sug = $(`sug-${bi}`), texto = c.value.trim();
  if (!texto) return ocultarSug(sug);
  const enElDia = idsDelDia(borrador().dias[v.dia]), todas = [...fichasVivas(), ...fichasOcultas()];
  // Los ocultos también salen (Iris), con «oculto»: al añadirlo vuelve a la biblioteca.
  const hay = todas.filter(x => coincideAlAnadir(x, texto)).slice(0, 8);
  const igual = hayIgual(todas, texto);
  pon(sug, html`${hay.map(([id, f], k) => html`<button role="option" id="sug-${bi}-${k}" tabindex="-1" data-a="ejAnadir" data-b="${bi}" data-id="${id}" ${enElDia.has(id) ? html`disabled aria-disabled="true"` : ""}>
      <span>${nombreFicha(f)}${urlVideo(f.vid) ? html` <span class="vid" aria-label="tiene vídeo">▶</span>` : ""}</span><span class="tag">${enElDia.has(id) ? "ya está en este día" : f.oculta ? "oculto · vuelve a la biblioteca" : nombreZona(claveZona(f))}</span></button>`)}${
    igual ? "" : html`<button role="option" id="sug-${bi}-crear" class="crear" data-a="ejCrear" data-b="${bi}">+ Crear «${texto}» en la biblioteca</button>`}`);
  sug.hidden = !sug.innerHTML;
  c.setAttribute("aria-expanded", !sug.hidden);
  marcar(sug, sug.querySelector("[data-a=ejAnadir]:not(:disabled)"));
};
document.addEventListener("keydown", ev => {
  if (ev.key === "Escape") {
    cerrarDialogo();
    document.querySelectorAll(".sug:not([hidden])").forEach(sug => { buscadorDe(sug).value = ""; ocultarSug(sug); });
  }
  if (ev.target.dataset?.c !== "buscarEj") return;
  const sug = $(`sug-${ev.target.dataset.b}`);
  if (ev.key === "Enter") {
    ev.preventDefault();
    if (!sug.hidden) sug.querySelector('[aria-selected="true"]')?.click();
  }
  if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
    ev.preventDefault();
    const ops = [...sug.querySelectorAll("[role=option]:not(:disabled)")];
    if (sug.hidden || !ops.length) return;
    const i = ops.findIndex(o => o.getAttribute("aria-selected") === "true"), d = ev.key === "ArrowDown" ? 1 : -1;
    marcar(sug, ops[i < 0 ? (d > 0 ? 0 : ops.length - 1) : (i + d + ops.length) % ops.length]);
  }
});
// Que el clic en una sugerencia no quite el foco al buscador (Safari no enfoca botones al pulsarlos).
document.addEventListener("mousedown", ev => { if (ev.target.closest(".sug")) ev.preventDefault(); });
document.addEventListener("focusout", ev => {
  if (ev.target.dataset?.c !== "buscarEj") return;
  const sug = $(`sug-${ev.target.dataset.b}`);
  if (!sug.contains(ev.relatedTarget)) ocultarSug(sug);   // con Tab a una sugerencia, sigue abierta
});

// Ejercicio del día con los valores por defecto de la ficha: series × reps (3 × 10 si no tiene), tiempo (duración)
// o casilla; series y descanso valen para todos.
// El descanso va como valor real (revisión de Iris: un placeholder «60» parecía un dato).
const BASE = { srp: { series: 3, reps: "10", des: DESCANSO }, t: { des: DESCANSO }, chk: {} };
const CAMPOS_DEF = { srp: ["series", "reps", "des"], t: ["series", "desc", "des"], chk: ["series", "reps", "des"] };
export function entradaDe(id) {
  const f = bib()[id], def = f.def ?? {};
  return { id, ...BASE[f.reg], ...Object.fromEntries(CAMPOS_DEF[f.reg].filter(k => def[k] !== undefined).map(k => [k, def[k]])) };
}
function anadir(bi, id) {
  editar(b => bloquesDelDia(b)[bi].ej.push(entradaDe(id)), true);
  $(`buscar-${bi}`)?.focus();
}
A.ejAnadir = x => {
  if (bib()[x.dataset.id]?.oculta) ocultar(x.dataset.id, false);
  anadir(x.dataset.b, x.dataset.id);
};
// Crear desde el plan: la zona sale del nombre si está en la biblioteca de base y, si no, del bloque (Movilidad, Cardio,
// Core); si tampoco, sin zona. Devuelve el id de la ficha nueva o null.
async function crearEnBloque(bi, texto, boton) {
  const z = zonaDe(texto), zona = z >= 0 ? z : zonaDeBloque(borrador().dias[v.dia].bloques[bi]);
  const id = await almacen.nuevaFicha({ n: texto, ...(zona !== undefined && { zona }), reg: REG_DE_ZONA[zona] ?? "srp" }, boton);
  if (!id) return null;
  aviso(`«${texto}» añadido a la biblioteca. Completa su ficha (vídeo, indicaciones) en Biblioteca.`);
  return id;
}
A.ejCrear = async x => {
  const bi = x.dataset.b, id = await crearEnBloque(bi, $(`buscar-${bi}`).value.trim(), x);
  if (id) anadir(bi, id);
};

// Añadir con el dedo (revisión táctil de Iris): con puntero grueso, «+ Añadir ejercicio» abre un panel con toda la
// biblioteca, sin teclado hasta que se busca. Tocar una fila la añade al final del bloque y otra vez la quita; las
// que ya estaban en el día, desactivadas. En el ordenador sigue el buscador con sugerencias de arriba.
// antes: ids del día al abrir. Uno que está en el bloque y no estaba antes se ha añadido desde el panel («hecho»).
let pick = null;   // { bi, zona, antes }
A.pickAbrir = x => {
  const bi = Number(x.dataset.b), d = borrador().dias[v.dia], bloque = d.bloques[bi];
  // Empieza filtrado por la zona del bloque, si tiene ejercicios (Fuerza no es una zona: todos).
  const z = String(zonaDeBloque(bloque));
  pick = { bi, zona: fichasVivas().some(([, f]) => claveZona(f) === z) ? z : "", antes: idsDelDia(d) };
  abrirDialogo(html`<div class="ph"><div><h3>Añadir a ${bloque.n.trim() || "este bloque"}</h3>
      <p class="note">${d.n || `Día ${v.dia + 1}`} · toca los que quieras; se añaden al final del bloque</p></div>
      <button class="btn" data-a="cerrar">Listo</button></div>
    <input class="inp" id="pick-q" type="search" data-c="pickBuscar" placeholder="Buscar ejercicio…" aria-label="Buscar ejercicio" autocomplete="off">
    <div class="chips fil" id="pick-cats" style="padding:0"></div>
    <div class="opc" id="pick-opc" role="group" aria-label="Ejercicios de la biblioteca"></div>
    <div class="pie"><span class="note" id="pick-n"></span><span class="note">¿No está? Escríbelo arriba y sale «+ Crear»</span></div>`, "pick");
  pintarPick();
};
// El bloque del panel (undefined si ya no está: lo ha quitado una compañera o se ha generado el plan).
const bloquePick = () => borrador()?.dias[v.dia]?.bloques[pick.bi];
const hechoEn = (bloque, id) => !pick.antes.has(id) && bloque.ej.some(e => e.id === id);
function pintarPick() {
  const d = borrador()?.dias[v.dia], x = bloquePick();
  if (!x) return cerrarDialogo();
  const q = $("pick-q").value.trim(), opc = $("pick-opc"), scroll = opc.scrollTop, vivas = fichasVivas();
  const enElDia = idsDelDia(d);
  const total = d.bloques.reduce((s, y) => s + y.ej.length, 0), lleno = total >= TOPES.ejercicios;
  const fila = ([id, f]) => {
    const hecho = hechoEn(x, id), ya = !hecho && enElDia.has(id);
    return html`<button class="op${hecho ? " hecho" : ""}" data-a="pickTocar" data-id="${id}" aria-pressed="${hecho}" ${ya || (!hecho && lleno) ? html`disabled` : ""}>
      ${miniatura(f)}<span class="nm">${nombreFicha(f)}</span>
      ${hecho ? html`<span class="tag">Añadido · tócalo para quitarlo</span>` : ya ? html`<span class="tag">Ya está en este día</span>` : ""}
      <span class="mas" aria-hidden="true">${hecho || ya ? "✓" : "+"}</span></button>`;
  };
  if (!vivas.some(([, f]) => claveZona(f) === pick.zona)) pick.zona = "";
  pon($("pick-cats"), chipsZona("pickZona", pick.zona));
  pon(opc, html`${vivas.filter(x => (!pick.zona || claveZona(x[1]) === pick.zona) && coincideAlAnadir(x, q)).map(fila)}${
    q && !hayIgual([...vivas, ...fichasOcultas()], q) ? html`<button class="op crear" data-a="pickCrear" ${lleno ? html`disabled` : ""}><span class="nm">+ Crear «${q}» en la biblioteca</span></button>` : ""}`);
  opc.scrollTop = scroll;
  $("pick-n").textContent = `${total} de ${TOPES.ejercicios} este día`;
}
A.pickZona = x => { pick.zona = x.dataset.z; pintarPick(); };
// Al escribir se busca en todas las zonas: con la del bloque marcada, uno de otra no saldría y «Crear» lo duplicaría.
C.pickBuscar = c => { if (c.value.trim()) pick.zona = ""; pintarPick(); };
A.pickTocar = x => {
  const id = x.dataset.id;
  if (!bloquePick()) return pintarPick();
  editar(b => {
    const bloque = bloquesDelDia(b)[pick.bi];
    if (hechoEn(bloque, id)) bloque.ej.splice(bloque.ej.findLastIndex(e => e.id === id), 1);
    else bloque.ej.push(entradaDe(id));
  }, true);
  pintarPick();
};
// Pide el id a la clínica: si mientras se ha cerrado el panel (otro diálogo u otro panel lo ha sustituido) o el
// bloque ya no está, la ficha queda en la biblioteca sin añadirse al plan.
A.pickCrear = async x => {
  if (!bloquePick()) return pintarPick();
  const p = pick, id = await crearEnBloque(p.bi, $("pick-q").value.trim(), x);
  if (!id || pick !== p || capa.hidden || !dlg.classList.contains("pick") || !bloquePick()) return;
  anadir(p.bi, id);
  pintarPick();
};

// Fila de una pauta (título, texto y ✕): campo y quitar = handlers del plan (pauta) o de las guardadas (pautaG).
// guardable: en el plan, botón para pasarla a las guardadas.
export const filaPauta = (p, i, campo, quitar, guardable) => html`<div class="pauta">
    <input class="inp" data-c="${campo}" data-i="${i}" data-k="t" maxlength="60" value="${p.t}" placeholder="Título" aria-label="Título de la pauta">
    <textarea class="inp" data-c="${campo}" data-i="${i}" data-k="x" maxlength="${TOPES.pauta}" placeholder="Texto" aria-label="Texto de la pauta">${p.x}</textarea>
    <div class="pacc">${guardable ? html`<button class="ico" data-a="pautaGuardar" data-i="${i}" title="Guardar en mis pautas" aria-label="Guardar en mis pautas">☆</button>` : ""}
    <button class="ico" data-a="${quitar}" data-i="${i}" aria-label="Quitar pauta">✕</button></div></div>`;

// Pautas del plan: se copian de las guardadas (y se retocan aquí) o se escriben a mano, y una escrita aquí se puede
// guardar (☆) para otros planes. Una guardada ya puesta (mismo título) queda como «✓ Título» desactivada: no se
// añade dos veces; y una del plan con el título de una guardada no lleva ☆.
function pintarPautasPlan(b) {
  const puestas = new Set(b.pautas.map(p => normal(p.t)));
  const guardadas = new Set(pautasGuardadas().map(p => normal(p.t)));
  return html`<div class="pautas">${b.pautas.map((p, i) =>
      filaPauta(p, i, "pauta", "pautaQuitar", !!almacen.guardarPautas && (!normal(p.t) || !guardadas.has(normal(p.t)))))}
    <div class="chips">${pautasGuardadas().map(p => puestas.has(normal(p.t))
      ? html`<button class="chip" disabled>✓ ${p.t}</button>`
      : html`<button class="chip" data-a="pautaCopiar" data-id="${p.id}">+ ${p.t}</button>`)}
      <button class="chip add" data-a="pautaPropia">+ Texto propio</button></div>
    ${pautasGuardadas().length ? html`<p class="note">Bloques de texto guardados; cada uno se puede retocar para este cliente.</p>` : ""}</div>`;
}
// Sin número con 0 (Iris 3b).
const etiquetaPautas = b => { const n = b.pautas.filter(conTexto).length; return n ? `Pautas (${n})` : "Pautas"; };
// Sin repintar (perdería el foco): solo el número de la pestaña «Pautas (N)».
C.pauta = c => {
  editar(b => { b.pautas[c.dataset.i][c.dataset.k] = c.value; });
  const tab = document.querySelector('[data-a="dia"][data-i="-1"]');
  if (tab) tab.textContent = etiquetaPautas(borrador());
};
A.pautaQuitar = x => editar(b => b.pautas.splice(Number(x.dataset.i), 1), true);
// Tope de pautas por plan: al añadir una más, aviso en vez de añadirla.
export const pautasLlenas = () => borrador().pautas.length >= TOPES.pautas
  && (aviso(`Un plan lleva como mucho ${TOPES.pautas} pautas. Quita alguna para añadir otra.`), true);
A.pautaCopiar = x => {
  if (pautasLlenas()) return;
  const p = pautasGuardadas().find(q => q.id === x.dataset.id);
  editar(b => b.pautas.push({ t: p.t, x: p.x }), true);
};
A.pautaGuardar = x => {
  const p = borrador().pautas[Number(x.dataset.i)];
  if (!p.t.trim()) { aviso("Ponle un título a la pauta para guardarla."); return; }
  if (pautasGuardadas().some(q => normal(q.t) === normal(p.t))) { aviso(`Ya tienes una pauta guardada que se llama «${p.t.trim()}».`); return; }
  almacen.guardarPautas([...pautasGuardadas(), { id: nuevoId(), t: p.t.trim(), x: p.x }]);
  pintar();
  aviso(`«${p.t.trim()}» guardada en tus pautas.`);
};
A.pautaPropia = () => {
  if (pautasLlenas()) return;
  const b = editar(b => b.pautas.push({ t: "", x: "" }), true);
  document.querySelector(`[data-c="pauta"][data-i="${b.pautas.length - 1}"]`)?.focus();
};
