// Biblioteca del editor (F1 en el PC): lista, filtros por zona y ficha de cada ejercicio. Lee y guarda por el
// almacén (estado.js). Lo del Excel es de Pro: pantBiblioteca(extra) pinta sus botones.
import { TOPES, DESCANSO } from "../nucleo/formato.js?v=0.4.0";
import { ZONAS, SIN_ZONA, REG_DE_ZONA, deBase, REG_HOJA, MAX_REPS, MAX_VIDEO } from "../nucleo/biblioteca.js?v=0.4.0";
import { idYouTube } from "../nucleo/edicion.js?v=0.4.0";
import { normal, esc, plural } from "../comun/texto.js?v=0.4.0";
import { $, entero, porNombre, nombreFicha, pintar, aviso, abrirDialogo, cerrarDialogo, contador, actualizarContador, A,
  C } from "./armazon.js?v=0.4.0";
import { v, almacen, bib } from "./estado.js?v=0.4.0";

// ---------- F1 · Biblioteca ----------

export const fichasVivas = () => Object.entries(bib()).filter(([, f]) => !f.archivada).sort(porNombre);
// De base ocultos por la clínica (no los tapados por una propia con su nombre): «Ocultos (N)» al final de la lista.
export const fichasOcultas = () => Object.entries(bib()).filter(([, f]) => f.oculta).sort(porNombre);
export const seVe = f => f && (!f.archivada || f.oculta);   // se puede abrir su ficha
export const coincide = (f, texto) => normal(f.n).includes(normal(texto));
export const miniatura = (f, clase = "thumb") => `<span class="${clase}${f.vid ? " v" : ""}" aria-hidden="true">${f.vid ? "▶" : f.reg === "chk" ? "✓" : "—"}</span>`;

// extra: botones de quien monta el editor, antes de «+ Ejercicio nuevo» (Pro: los del Excel).
export function pantBiblioteca(extra = "") {
  const vivas = fichasVivas();
  if (v.sel !== "" && !seVe(bib()[v.sel])) v.sel = vivas[0]?.[0] ?? null;   // "": cerrada por el buscador
  if (!vivas.some(([, f]) => claveZona(f) === v.zona)) v.zona = "";   // su zona se ha quedado sin ejercicios
  const items = vivas.map(([id, f]) => `<button class="li" data-a="ver" data-id="${id}" data-z="${claveZona(f)}"
      data-n="${esc(normal(f.n))}" ${id === v.sel ? 'aria-current="true"' : ""}>
      ${miniatura(f)}
      <span class="nm${f.n.trim() ? "" : " vacio"}">${esc(nombreFicha(f))}</span><span class="tag">${nombreZona(claveZona(f))}</span></button>`).join("");
  const ocultas = fichasOcultas();
  const oc = ocultas.length ? `<details class="oc"${v.ocAbiertos ? " open" : ""}><summary>Ocultos (${ocultas.length})</summary>
      ${ocultas.map(([id, f]) => `<div class="li"${id === v.sel ? ' aria-current="true"' : ""}>${miniatura(f)}<button class="lnk nm" data-a="ver" data-id="${id}">${esc(nombreFicha(f))}</button>
        <button class="mostrar" data-a="fichaMostrar" data-id="${id}" aria-label="Mostrar ${esc(nombreFicha(f))}">Mostrar</button></div>`).join("")}</details>` : "";
  return `<div class="ph"><div><h2>Biblioteca</h2><p class="note">${plural(vivas.length, "ejercicio", "ejercicios")}: los de base y los vuestros.</p></div>
      <div class="btns">${extra}
      <button class="btn" data-a="fichaNueva">+ Ejercicio nuevo</button></div></div>
    <div class="two">
      <div class="list">
        <input class="inp search" id="buscar-bib" type="search" placeholder="Buscar ejercicio…" aria-label="Buscar ejercicio" data-c="buscarBib" value="${esc(v.buscar)}">
        <div class="fil">${chipsZona("filtro", v.zona, true)}</div>
        <div id="items">${items || '<p class="vacia">No hay ejercicios a la vista. Añade uno con «+ Ejercicio nuevo».</p>'}${oc}</div>
      </div>
      ${v.sel ? formFicha(v.sel) : ""}
    </div>`;
}

// Chips de zona para filtrar: «Todos» y las zonas con ejercicios en la biblioteca, en el orden de ZONAS, con «Sin
// zona» al final (los de la biblioteca y los del panel de añadir). Sin orden por cuántos, como en el móvil: en el PC
// caben todas y no se mueven. En la biblioteca (contar), con cuántos halla el buscador en cada una (Iris, 2026-12-09),
// que pone filtrarLista.
export function chipsZona(accion, actual, contar) {
  const hay = new Set(fichasVivas().map(([, f]) => claveZona(f)));
  const zs = [...ZONAS.keys()].map(String).filter(k => hay.has(k)).concat(hay.has("s") ? ["s"] : []);
  return [["", "Todos"], ...zs.map(k => [k, nombreZona(k)])].map(([k, t]) =>
    `<button class="chip" data-a="${accion}" data-z="${k}" aria-pressed="${actual === k}">${t}${contar ? ' <span class="cn"></span>' : ""}</button>`).join("");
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
// nombre de la ficha abierta no la cierra. Los ocultos no se filtran (Iris y Basti, 2026-12-13).
function cerrarFichaEscondida() {
  const li = v.sel && document.querySelector(`#items > .li[data-id="${v.sel}"]`);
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
  // De base (maqueta de Iris): el nombre de base como placeholder (vaciar = volver a él), zona y registro sin cambiar.
  const b = f.base && deBase(id), propio = b && f.n !== b.n;
  return `<div class="form">
      ${f.oculta ? '<p class="oculto">Oculto · no sale en la biblioteca ni al añadir</p>' : ""}
      <div class="f"><label for="f-n">Nombre</label><input class="inp" id="f-n" data-c="fn" value="${esc(b && !propio ? "" : f.n)}" placeholder="${esc(b ? b.n : "Sentadilla")}">
        ${b ? `<span class="base" id="f-n-base">${notaBase(b, propio)}</span>` : ""}</div>
      <div class="g2">${b
        ? `<div class="f"><span class="lbl">Zona</span><span class="inp ro">${ZONAS[b.zona]}</span></div>
           <div class="f"><span class="lbl">Se registra con</span><span class="inp ro">${REG_HOJA[b.reg]}</span></div>`
        : `<div class="f"><label for="f-z">Zona</label><select class="inp" id="f-z" data-c="fzona">${opcionesZona(f.zona)}</select></div>
        <div class="f"><span class="lbl">Se registra con</span><div class="chips">${Object.entries(REG_HOJA).map(([r, t]) =>
          `<button class="chip" data-a="freg" data-v="${r}" aria-pressed="${f.reg === r}">${t}</button>`).join("")}</div></div>`}
      </div>
      <div class="f"><label for="f-vid">Vídeo (enlace)</label><input class="inp" id="f-vid" data-c="fvid" maxlength="${MAX_VIDEO}" value="${esc(f.vid)}" placeholder="https://youtu.be/…">
        <p class="note" id="f-vid-ok">${notaVideo(f.vid)}</p></div>
      <div class="f"><label for="f-nota">Indicaciones</label><textarea class="inp" id="f-nota" data-c="fnota" placeholder="Cómo se hace, en 1-3 frases">${esc(f.nota)}</textarea>
        ${contador("c-fnota", f.nota, TOPES.nota)}</div>
      <div class="f"><span class="lbl">Alternativas (mismos músculos)</span><div class="chips">
        ${alt.map(a => `<button class="chip" data-a="faltQuitar" data-v="${a}" aria-label="Quitar ${esc(nombreFicha(bib()[a]))}">${esc(nombreFicha(bib()[a]))}<span class="x" aria-hidden="true">×</span></button>`).join("")}
        ${opciones.length ? `<select class="inp" id="f-alt" data-c="falt" aria-label="Añadir alternativa" style="width:auto"><option value="">+ Añadir alternativa</option>
          ${opciones.map(([a, x]) => `<option value="${a}">${esc(nombreFicha(x))}</option>`).join("")}</select>` : ""}</div></div>
      <div class="f"><span class="lbl">Por defecto al añadirlo a un plan</span><div class="g3">
        <div class="f"><label for="f-ds">Series</label><input class="inp" id="f-ds" type="number" min="1" max="${TOPES.series}" data-c="fdef" data-k="series" value="${def.series ?? ""}" placeholder="${f.reg === "srp" ? 3 : ""}"></div>
        ${f.reg === "t"
          ? `<div class="f"><label for="f-dd">Duración</label><input class="inp" id="f-dd" data-c="fdef" data-k="desc" maxlength="${MAX_REPS}" value="${esc(def.desc)}" placeholder="8 min"></div>`
          : `<div class="f"><label for="f-dr">Reps</label><input class="inp" id="f-dr" data-c="fdef" data-k="reps" maxlength="${MAX_REPS}" value="${esc(def.reps)}" placeholder="${f.reg === "srp" ? 10 : ""}"></div>`}
        <div class="f"><label for="f-des">Descanso (s)</label><input class="inp" id="f-des" type="number" min="0" step="5" data-c="fdef" data-k="des" value="${def.des ?? ""}" placeholder="${DESCANSO}"></div>
      </div></div>
      ${b ? `<p class="note">Ejercicio de base. Se guarda solo; lo que dejes vacío sigue como en la base. Los cambios le llegan a cada cliente con el siguiente plan que le envíes.</p>
      ${v.fichaDia ? "" : `<div class="btns">${f.oculta ? `<button class="btn" data-a="fichaMostrar" data-id="${id}">Volver a mostrar</button>`
        : `<button class="btn alt" data-a="fichaOcultar">Ocultar de la biblioteca</button>`}</div>`}`
      : `<p class="note">Los cambios en la ficha le llegan a cada cliente con el siguiente plan que le envíes. Borrar un ejercicio no libera su id: el historial de los clientes no se mezcla.</p>
      ${v.fichaDia ? "" : '<div class="btns"><button class="btn peligro sm" data-a="fichaBorrar">Borrar ejercicio</button></div>'}`}
    </div>`;
}

export const notaBase = (b, propio) => (propio ? `De base: <b>${esc(b.n)}</b>. Bórralo para volver a él.` : "");

export const notaVideo = vid => (!vid ? "El cliente lo ve dentro de la app cuando tiene conexión. Sin conexión, el resto del ejercicio funciona igual."
  : idYouTube(vid) ? '<span class="okc">Vídeo de YouTube reconocido.</span>'
  : '<span class="warn">No parece un enlace de YouTube: el cliente lo abrirá fuera de la app.</span>');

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
  const nm = document.querySelector(`#items [data-id="${v.sel}"] .nm`);
  if (nm) { nm.textContent = nombreFicha(bib()[v.sel]); nm.classList.toggle("vacio", !bib()[v.sel].n.trim()); }
  const enDia = v.fichaDia && document.querySelector(`td.nm .lnk.ej[data-id="${CSS.escape(v.sel)}"]`);   // F2
  if (enDia) enDia.textContent = nombreFicha(bib()[v.sel]);
  const b = deBase(v.sel), nota = $("f-n-base");
  if (b && nota) nota.innerHTML = notaBase(b, bib()[v.sel].n !== b.n);
};
C.fvid = c => {
  cambiarFicha({ vid: c.value.trim() });
  $("f-vid-ok").innerHTML = notaVideo(c.value.trim());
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
C.fdef = c => {
  const k = c.dataset.k, def = { ...bib()[v.sel].def };
  const valor = c.type === "number" ? entero(c) : c.value.trim() || undefined;
  if (valor === undefined) delete def[k]; else def[k] = valor;
  cambiarFicha({ def: Object.keys(def).length ? def : undefined });
};
A.fichaBorrar = () => abrirDialogo(`<h3>¿Borrar «${esc(nombreFicha(bib()[v.sel]))}»?</h3>
  <p>Sale de la biblioteca y del buscador. Los planes ya enviados no cambian y su id no se vuelve a usar.</p>
  <div class="btns"><button class="btn alt" data-a="cerrar">Cancelar</button><button class="btn peligro" data-a="fichaBorrarSi">Borrar</button></div>`);
A.fichaBorrarSi = () => {
  cerrarDialogo();
  const n = nombreFicha(bib()[v.sel]);
  cambiarFicha({ archivada: true }, true);
  aviso(`«${n}» borrado de la biblioteca`);
};

// Ocultar uno de base (Iris): sale de la lista y de Añadir, con «Deshacer»; se recupera en «Ocultos (N)».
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
export const opcionesZona = z => `<option value="" ${ZONAS[z] ? "" : "selected"}>${SIN_ZONA}</option>
  ${ZONAS.map((t, i) => `<option value="${i}" ${i === z ? "selected" : ""}>${t}</option>`).join("")}`;
