// Biblioteca del editor en el PC: lista, filtros por zona y ficha de cada ejercicio. Lee y guarda por el almacén
// (estado.js).
import { TOPES, DESCANSO } from "../nucleo/formato.js?v=0.9.3";
import { ZONAS, SIN_ZONA, REG_DE_ZONA, deBase, REG_HOJA, MAX_REPS, MAX_VIDEO } from "../nucleo/biblioteca.js?v=0.9.3";
import { idYouTube } from "../nucleo/edicion.js?v=0.9.3";
import { tiempoDe } from "../nucleo/estado.js?v=0.9.3";
import { normal, plural } from "../comun/texto.js?v=0.9.3";
import { html, pon } from "../comun/html.js?v=0.9.3";
import { $, entero, porNombre, nombreFicha, pintar, aviso, abrirDialogo, cerrarDialogo, contador, actualizarContador, A,
  C } from "./armazon.js?v=0.9.3";
import { v, almacen, bib, textos } from "./estado.js?v=0.9.3";

// ---------- Biblioteca ----------

export const fichasVivas = () => Object.entries(bib()).filter(([, f]) => !f.archivada).sort(porNombre);
// De base ocultos a mano (no los tapados por una propia con su nombre): «Ocultos (N)» al final de la lista.
export const fichasOcultas = () => Object.entries(bib()).filter(([, f]) => f.oculta).sort(porNombre);
export const seVe = f => f && (!f.archivada || f.oculta);   // se puede abrir su ficha
export const coincide = (f, texto) => normal(f.n).includes(normal(texto));
export const miniatura = (f, clase = "thumb") => html`<span class="${clase}${f.vid ? " v" : ""}" aria-hidden="true">${f.vid ? "▶" : f.reg === "chk" ? "✓" : "—"}</span>`;

// extra: botones de quien monta el editor, antes de «+ Ejercicio nuevo».
export function pantBiblioteca(extra = "") {
  const vivas = fichasVivas();
  if (v.sel !== "" && !seVe(bib()[v.sel])) v.sel = vivas[0]?.[0] ?? null;   // "": cerrada por el buscador
  if (!vivas.some(([, f]) => claveZona(f) === v.zona)) v.zona = "";   // su zona se ha quedado sin ejercicios
  const items = vivas.map(([id, f]) => html`<button class="li" data-a="ver" data-id="${id}" data-z="${claveZona(f)}"
      data-n="${normal(f.n)}" ${id === v.sel ? html`aria-current="true"` : ""}>
      ${miniatura(f)}
      <span class="nm${f.n.trim() ? "" : " vacio"}">${nombreFicha(f)}</span><span class="tag">${nombreZona(claveZona(f))}</span></button>`);
  const ocultas = fichasOcultas();
  const oc = ocultas.length ? html`<details class="oc"${v.ocAbiertos ? html` open` : ""}><summary>Ocultos (${ocultas.length})</summary>
      ${ocultas.map(([id, f]) => html`<div class="li"${id === v.sel ? html` aria-current="true"` : ""}>${miniatura(f)}<button class="lnk nm" data-a="ver" data-id="${id}">${nombreFicha(f)}</button>
        <button class="mostrar" data-a="fichaMostrar" data-id="${id}" aria-label="Mostrar ${nombreFicha(f)}">Mostrar</button></div>`)}</details>` : "";
  return html`<div class="ph"><div><h2>Biblioteca</h2><p class="note">${plural(vivas.length, "ejercicio", "ejercicios")}: ${textos.bibNota}.</p></div>
      <div class="btns">${extra}
      <button class="btn" data-a="fichaNueva">+ Ejercicio nuevo</button></div></div>
    <div class="two">
      <div class="list">
        <input class="inp search" id="buscar-bib" type="search" placeholder="Buscar ejercicio…" aria-label="Buscar ejercicio" data-c="buscarBib" value="${v.buscar}">
        <div class="fil">${chipsZona("filtro", v.zona, true)}</div>
        <div id="items">${items.length ? items : html`<p class="vacia">No hay ejercicios a la vista. Añade uno con «+ Ejercicio nuevo».</p>`}${oc}</div>
      </div>
      ${v.sel ? formFicha(v.sel) : ""}
    </div>`;
}

// Chips de zona para filtrar: «Todos» y las zonas con ejercicios en la biblioteca, en el orden de ZONAS, con «Sin
// zona» al final (los de la biblioteca y los del panel de añadir). Sin orden por cuántos, como en el móvil: en el PC
// caben todas y no se mueven. En la biblioteca (contar), con cuántos halla el buscador en cada una,
// que pone filtrarLista.
export function chipsZona(accion, actual, contar) {
  const hay = new Set(fichasVivas().map(([, f]) => claveZona(f)));
  const zs = [...ZONAS.keys()].map(String).filter(k => hay.has(k)).concat(hay.has("s") ? ["s"] : []);
  return html`${[["", "Todos"], ...zs.map(k => [k, nombreZona(k)])].map(([k, t]) =>
    html`<button class="chip" data-a="${accion}" data-z="${k}" aria-pressed="${actual === k}">${t}${contar ? html` <span class="cn"></span>` : ""}</button>`)}`;
}

// Filtro y buscador sin repintar (el buscador no pierde el foco). pintar() lo aplica al repintar. Con búsqueda y una
// zona, «N más en otras zonas ›» al final de la lista (como el móvil): quita la zona y deja la búsqueda.
export function filtrarLista() {
  const q = normal(v.buscar), cuantos = { "": 0 };
  for (const li of document.querySelectorAll("#items > .li")) {
    const hallado = li.dataset.n.includes(q);
    if (hallado) { cuantos[""]++; cuantos[li.dataset.z] = (cuantos[li.dataset.z] ?? 0) + 1; }
    li.hidden = !(hallado && (!v.zona || li.dataset.z === v.zona));
  }
  for (const n of document.querySelectorAll(".fil .chip .cn")) {
    n.textContent = cuantos[n.parentElement.dataset.z] ?? 0;
    n.parentElement.classList.toggle("cero", !cuantos[n.parentElement.dataset.z]);
  }
  const otras = q && v.zona ? cuantos[""] - (cuantos[v.zona] ?? 0) : 0;
  let mas = $("mas-zonas");
  if (!otras) return mas?.remove();
  if (!mas) {
    mas = Object.assign(document.createElement("button"), { id: "mas-zonas", className: "lnk mas-zonas" });
    mas.dataset.a = "filtro";
    mas.dataset.z = "";
    $("items").querySelector("details.oc") ? $("items").insertBefore(mas, $("items").querySelector("details.oc")) : $("items").append(mas);
  }
  mas.textContent = `${otras} más en otras zonas ›`;
}
// Si el buscador o la zona esconden la ficha abierta, se cierra sin repintar (ya está guardada; no vuelve a abrirse
// sola al borrar la búsqueda). Solo aquí y no en filtrarLista, que también corre al repintar: cambiar la zona o el
// nombre de la ficha abierta no la cierra. Los ocultos no se filtran.
function cerrarFichaEscondida() {
  const li = v.sel && document.querySelector(`#items > .li[data-id="${CSS.escape(v.sel)}"]`);
  if (!li?.hidden) return;
  v.sel = "";   // ni un repintado la vuelve a abrir (pantBiblioteca)
  li.removeAttribute("aria-current");
  document.querySelector(".two > .form")?.remove();
}
C.buscarBib = c => { v.buscar = c.value; filtrarLista(); cerrarFichaEscondida(); };
A.filtro = b => {
  v.zona = b.dataset.z;
  for (const x of document.querySelectorAll(".fil .chip")) x.setAttribute("aria-pressed", x.dataset.z === v.zona);
  filtrarLista();
  cerrarFichaEscondida();
  // «N más en otras zonas» desaparece al pulsarlo: el foco pasa a «Todos» en vez de perderse en el body.
  if (b.id === "mas-zonas") document.querySelector('.fil .chip[data-z=""]')?.focus();
};
A.ver = b => {
  v.sel = b.dataset.id;
  pintar();
  // Por debajo de 700 px la ficha va bajo la lista: se baja hasta ella.
  if (matchMedia("(max-width:699px)").matches) document.querySelector(".form")?.scrollIntoView({ block: "start" });
};

export function formFicha(id) {
  const f = bib()[id], def = f.def ?? {};
  const alt = (f.alt ?? []).filter(a => bib()[a]);
  const opciones = fichasVivas().filter(([a]) => a !== id && !alt.includes(a));
  // De base: el nombre de base como placeholder (vaciar = volver a él), zona y registro sin cambiar.
  const b = f.base && deBase(id), propio = b && f.n !== b.n;
  return html`<div class="form">
      ${f.oculta ? html`<p class="oculto">Oculto · no sale en la biblioteca ni al añadir</p>` : ""}
      <div class="f"><label for="f-n">Nombre</label><input class="inp" id="f-n" data-c="fn" value="${b && !propio ? "" : f.n}" placeholder="${b ? b.n : "Sentadilla"}">
        ${b ? html`<span class="base" id="f-n-base">${notaBase(b, propio)}</span>` : ""}</div>
      <div class="g2">${b
        ? html`<div class="f"><span class="lbl">Zona</span><span class="inp ro">${ZONAS[b.zona]}</span></div>
           <div class="f"><span class="lbl">Se registra con</span><span class="inp ro">${REG_HOJA[b.reg]}</span></div>`
        : html`<div class="f"><label for="f-z">Zona</label><select class="inp" id="f-z" data-c="fzona">${opcionesZona(f.zona)}</select></div>
        <div class="f"><span class="lbl">Se registra con</span><div class="chips">${Object.entries(REG_HOJA).map(([r, t]) =>
          html`<button class="chip" data-a="freg" data-v="${r}" aria-pressed="${f.reg === r}">${t}</button>`)}</div></div>`}
      </div>
      <div class="f"><label for="f-vid">Vídeo (enlace)</label><input class="inp" id="f-vid" data-c="fvid" maxlength="${MAX_VIDEO}" value="${f.vid}" placeholder="https://youtu.be/…">
        <p class="note" id="f-vid-ok">${notaVideo(f.vid)}</p></div>
      <div class="f"><label for="f-nota">Indicaciones</label><textarea class="inp" id="f-nota" data-c="fnota" placeholder="Cómo se hace, en 1-3 frases">${f.nota}</textarea>
        ${contador("c-fnota", f.nota, TOPES.nota)}</div>
      <div class="f"><span class="lbl">Alternativas (mismos músculos)</span><div class="chips">
        ${alt.map(a => html`<button class="chip" data-a="faltQuitar" data-v="${a}" aria-label="Quitar ${nombreFicha(bib()[a])}">${nombreFicha(bib()[a])}<span class="x" aria-hidden="true">×</span></button>`)}
        ${opciones.length ? html`<select class="inp" id="f-alt" data-c="falt" aria-label="Añadir alternativa" style="width:auto"><option value="">+ Añadir alternativa</option>
          ${opciones.map(([a, x]) => html`<option value="${a}">${nombreFicha(x)}</option>`)}</select>` : ""}</div></div>
      <div class="f"><span class="lbl">Por defecto al añadirlo a un plan</span><div class="g3">
        <div class="f"><label for="f-ds">Series</label><input class="inp" id="f-ds" type="number" min="1" max="${TOPES.series}" data-c="fdef" data-k="series" value="${def.series ?? ""}" placeholder="${f.reg === "srp" ? 3 : ""}"></div>
        ${f.reg === "t"
          ? html`<div class="f"><label for="f-dd">Duración</label><input class="inp" id="f-dd" data-c="fdef" data-k="desc" maxlength="${MAX_REPS}" value="${def.desc}" placeholder="8 min" aria-describedby="f-dd-avisa"></div>`
          : html`<div class="f"><label for="f-dr">Reps</label><input class="inp" id="f-dr" data-c="fdef" data-k="reps" maxlength="${MAX_REPS}" value="${def.reps}" placeholder="${f.reg === "srp" ? 10 : ""}"></div>`}
        <div class="f"><label for="f-des">Descanso (s)</label><input class="inp" id="f-des" type="number" min="0" step="5" data-c="fdef" data-k="des" value="${def.des ?? ""}" placeholder="${DESCANSO}"></div>
      </div>${f.reg === "t" ? cajaDuracion("f-dd", def.desc) : ""}</div>
      ${b ? html`<p class="note">Ejercicio de base. Se guarda solo; lo que dejes vacío sigue como en la base. Los cambios ${textos.cambiosFicha}.</p>
      ${v.fichaDia ? "" : html`<div class="btns">${f.oculta ? html`<button class="btn" data-a="fichaMostrar" data-id="${id}">Volver a mostrar</button>`
        : html`<button class="btn alt" data-a="fichaOcultar">Ocultar de la biblioteca</button>`}</div>`}`
      : html`<p class="note">Los cambios en la ficha ${textos.cambiosFicha}.${textos.borrarFicha}</p>
      ${v.fichaDia ? "" : html`<div class="btns"><button class="btn peligro sm" data-a="fichaBorrar">Borrar ejercicio</button></div>`}`}
    </div>`;
}

export const notaBase = (b, propio) => (propio ? html`De base: <b>${b.n}</b>. Bórralo para volver a él.` : "");

export const notaVideo = vid => (!vid ? html`${textos.quienVe} dentro de la app cuando tiene conexión. Sin conexión, el resto del ejercicio funciona igual.`
  : idYouTube(vid) ? html`<span class="okc">Vídeo de YouTube reconocido.</span>`
  : html`<span class="warn">No parece un enlace de YouTube: ${textos.fuera}.</span>`);

// Cambia la ficha abierta y guarda. repintar: para cambios que mueven la pantalla (no al escribir).
export function cambiarFicha(cambio, repintar) {
  const f = { ...bib()[v.sel], ...cambio };
  for (const k of Object.keys(f)) if (f[k] === undefined || f[k] === "") delete f[k];
  f.n ??= "";
  almacen.guardarFicha(v.sel, f);
  if (repintar) pintar();
}

// Con un filtro de zona puesto, la ficha nueva es de esa zona; si no, sin zona hasta que se elija.
A.fichaNueva = async b => {
  const zona = ZONAS[v.zona] ? Number(v.zona) : undefined;
  const id = await almacen.nuevaFicha({ n: "", ...(zona !== undefined && { zona }), reg: REG_DE_ZONA[zona] ?? "srp" }, b);
  if (!id) return;
  v.sel = id;
  v.buscar = "";
  pintar();
  $("f-n").focus();
};
C.fn = c => {
  cambiarFicha({ n: c.value });
  const nm = document.querySelector(`#items [data-id="${CSS.escape(v.sel)}"] .nm`);
  if (nm) { nm.textContent = nombreFicha(bib()[v.sel]); nm.classList.toggle("vacio", !bib()[v.sel].n.trim()); }
  const enDia = v.fichaDia && document.querySelector(`td.nm .lnk.ej[data-id="${CSS.escape(v.sel)}"]`);   // en el plan
  if (enDia) enDia.textContent = nombreFicha(bib()[v.sel]);
  const b = deBase(v.sel), nota = $("f-n-base");
  if (b && nota) pon(nota, notaBase(b, bib()[v.sel].n !== b.n));
};
C.fvid = c => {
  cambiarFicha({ vid: c.value.trim() });
  pon($("f-vid-ok"), notaVideo(c.value.trim()));
};
C.fnota = c => { cambiarFicha({ nota: c.value }); actualizarContador("c-fnota", c.value, TOPES.nota); };
// La zona no cambia cómo se registra. Repinta: la lista enseña la zona de cada ejercicio y filtra por ella.
C.fzona = c => { cambiarFicha({ zona: c.value ? Number(c.value) : undefined }, true); $("f-z").focus(); };
A.freg = b => cambiarFicha({ reg: b.dataset.v }, true);
C.falt = c => {
  if (!c.value) return;
  cambiarFicha({ alt: [...(bib()[v.sel].alt ?? []), c.value] }, true);
};
A.faltQuitar = b => {
  const alt = bib()[v.sel].alt.filter(a => a !== b.dataset.v);
  cambiarFicha({ alt: alt.length ? alt : undefined }, true);
};
// Aviso de «Duración» si la app no va a encontrar el tiempo (y no pondrá temporizador). No es un error: se guarda y se
// genera igual. Va en una caja con el id del campo y «-avisa», también en el día (plan.js y movil.js).
const SIN_UNIDAD = /^\d+(?:[.,]\d+)?(?:\s*(?:-|–|a)\s*\d+(?:[.,]\d+)?)?$/;   // un número o un rango
export function avisoDuracion(desc) {
  const x = (desc ?? "").trim();
  if (!x || tiempoDe(x)) return "";
  if (!SIN_UNIDAD.test(x)) return html`<p>La app no encuentra el tiempo y no pondrá temporizador. Escríbelo como «10 min» o «30 s».</p>`;
  return html`<p>¿Minutos o segundos? Sin eso, la app no pone temporizador.</p>
    <div class="chips">${["min", "s"].map(u => html`<button class="chip" data-a="conUnidad" data-v="${x} ${u}">${x} ${u}</button>`)}</div>`;
}
export const cajaDuracion = (id, desc) => html`<div class="avisa" id="${id}-avisa" aria-live="polite">${avisoDuracion(desc)}</div>`;
export const avisarDuracion = c => pon($(`${c.id}-avisa`), avisoDuracion(c.value));
// Como si se hubiera escrito: lo guarda el campo, sea cual sea.
A.conUnidad = b => {
  const c = $(b.closest(".avisa").id.replace("-avisa", ""));
  c.value = b.dataset.v;
  c.dispatchEvent(new Event("input", { bubbles: true }));
  c.focus();
};
C.fdef = c => {
  if (c.dataset.k === "desc") avisarDuracion(c);
  const k = c.dataset.k, def = { ...bib()[v.sel].def };
  const valor = c.type === "number" ? entero(c) : c.value.trim() || undefined;
  if (valor === undefined) delete def[k]; else def[k] = valor;
  cambiarFicha({ def: Object.keys(def).length ? def : undefined });
};
A.fichaBorrar = () => abrirDialogo(html`<h3>¿Borrar «${nombreFicha(bib()[v.sel])}»?</h3>
  <p>Sale de la biblioteca y del buscador. Los planes ya ${textos.enviados} no cambian y su id no se vuelve a usar.</p>
  <div class="btns"><button class="btn alt" data-a="cerrar">Cancelar</button><button class="btn peligro" data-a="fichaBorrarSi">Borrar</button></div>`);
A.fichaBorrarSi = () => {
  cerrarDialogo();
  const n = nombreFicha(bib()[v.sel]);
  cambiarFicha({ archivada: true }, true);
  aviso(`«${n}» borrado de la biblioteca`);
};

// Ocultar uno de base: sale de la lista y de Añadir, con «Deshacer»; se recupera en «Ocultos (N)».
export function ocultar(id, si) {
  almacen.guardarFicha(id, { ...bib()[id], oculta: si });
}
A.fichaOcultar = () => {
  const id = v.sel;
  ocultar(id, true);
  v.oculta = id;
  pintar();
  aviso(`«${nombreFicha(bib()[id])}» oculto`, { t: "Deshacer", a: "ocultarDeshacer" });
};
A.ocultarDeshacer = () => {
  if (!bib()[v.oculta]?.oculta) return;
  ocultar(v.oculta, false);
  v.sel = v.oculta;
  $("aviso").textContent = "";
  pintar();
};
A.fichaMostrar = b => {
  ocultar(b.dataset.id, false);
  v.sel = b.dataset.id;
  pintar();
  aviso(`«${nombreFicha(bib()[b.dataset.id])}» vuelve a la biblioteca`);
};
// «Ocultos (N)» se queda abierto o cerrado al repintar (toggle no sube: se escucha en captura).
addEventListener("toggle", e => { if (e.target.matches?.("details.oc, details.m-oc")) v.ocAbiertos = e.target.open; }, true);

// Clave del filtro de zona (también el del PC): el índice en ZONAS, o «s» (sin zona).
export const claveZona = f => (ZONAS[f.zona] ? String(f.zona) : "s");
export const nombreZona = k => ZONAS[k] ?? SIN_ZONA;

// Opciones del <select> de zona (ficha nueva y ficha): «Sin zona» y las de ZONAS, con z elegida.
export const opcionesZona = z => html`<option value="" ${ZONAS[z] ? "" : html`selected`}>${SIN_ZONA}</option>
  ${ZONAS.map((t, i) => html`<option value="${i}" ${i === z ? html`selected` : ""}>${t}</option>`)}`;
