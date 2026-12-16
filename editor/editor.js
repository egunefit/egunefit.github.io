// Editor de la fisio. Pantallas de la maqueta de Iris: F1-F4 (escritorio). La lógica sin pantallas está en nucleo.js.
import { ErrorPlan, TOPES, DESCANSO, editorVacio, validarEditor, nuevaFicha, borradorNuevo, ultimoPlan, revisarDesde,
  fijarPeso, generarPlan, guardarGenerado, aEnlace, cifrar, aCorto, exportarPlan, exportarEditor, leerArchivo, nuevoId, alternativas,
  idYouTube, normal, slug, largo, migrarEditor, nombreCompleto, cambiarNombre, moverEjercicio, pasoEjercicio,
  descartarBorrador, esDe, urlVideo, conTexto, clientesDePro, pasarClientes, borrarCliente, unir } from "../app/nucleo.js?v=0.3.0";
import { ZONAS, zonaDe, REG_DE_ZONA, esBase, deBase, conBase, ponerFicha } from "../app/biblioteca.js?v=0.3.0";
import { REG_HOJA, MAX_REPS, MAX_VIDEO, filasParaHoja, revisarHoja, aplicarHoja } from "./hoja.js?v=0.3.0";
import { hojaExcel, leerExcel } from "./excel.js?v=0.3.0";
import { SUPABASE_URL, SUPABASE_CLAVE } from "./config.js?v=0.3.0";
import { clave, filasCambiadas, aplicarFilas, encolar, quitarSubidas, repartir, desde, idsAlSubir, cambiarIds, juntar, colaSinDatos, colaConDatos } from "./nube.js?v=0.3.0";
import { clinicaDe, nombresDe, nombresDeMiembros, traer, subir, reservarFichas, guardarEnlace, unirme, miembros, codigos, invitar, anular, quitar, hacerAdmin, eliminarMiCuenta } from "./red.js?v=0.3.0";
import { MOVIL, pintarMovil, iniciarMovil, apilar, desapilar, opcionesZona, claveZona, nombreZona, clientes, fichaDe, nombreDe,
  porApellido, porFecha, corta, renombrar, ponerRevisar, buscable, pendientesMios } from "./movil.js?v=0.3.0";

// Lo que el editor guardaba en este navegador antes de las cuentas: ya solo se lee para subirlo a la clínica.
const CLAVE = "plan-entreno-editor";
// Bloques con los que empieza un día nuevo (Basti, 2026-11-19: los de la maqueta).
const BLOQUES = [{ n: "Movilidad" }, { n: "Cardio", elegir: true }, { n: "Fuerza" }, { n: "Core" }];
// Zona de una ficha creada desde un bloque, si el nombre no está en la biblioteca de base (Fuerza no dice cuál).
const ZONA_DE_BLOQUE = { movilidad: 8, cardio: 7, core: 6 };

const $ = id => document.getElementById(id);
const raiz = $("ed"), capa = $("capa"), dlg = capa.querySelector(".dlg");

// El enlace del correo de «He olvidado la contraseña» vuelve con #…type=recovery (o #…error_code=… si ya no vale):
// se lee antes de que supabase-js lo use y lo quite de la dirección.
const recuperacion = /[#&]type=recovery(&|$)/.test(location.hash) ? "nueva" : /[#&]error_code=/.test(location.hash) ? "caducado" : "";
const sb = window.supabase?.createClient(SUPABASE_URL, SUPABASE_CLAVE);
let nube = null;  // el editor es el de la clínica de la fisio que ha entrado (ver «Nube», abajo)
let ed = editorVacio();
// Biblioteca completa: la base con los cambios de la clínica y las propias (conBase). Se rehace solo si cambia
// ed.biblioteca. Para leer; lo que se guarda va a ed.biblioteca con ponerFicha.
let bibDe, bibCache;
const bib = () => (bibDe === ed.biblioteca ? bibCache : (bibCache = conBase((bibDe = ed.biblioteca))));
// Pantalla abierta: bib (F1) · plan (F2) · gen (F3) · planes (F4) · pautas · clinica. sel: ficha abierta en F1;
// cli: cliente del borrador abierto en F2; dia: pestaña del día. acceso: { modo, msg } mientras no se ha entrado
// (ver «Entrar»); null, el editor. clin: compañeras y códigos de la pantalla Clínica. zona: filtro de F1 (claveZona;
// "" = todas). En Mis planes (F4): orden (estado · apellido · fecha), buscaCli, selCli (cliente del panel) y editCab
// (nom o rev: lo que se edita en la cabecera del panel). fichaDia: en F2, el panel enseña la ficha v.sel.
// verPro: clientes de Mis planes, «mios» o «todos» (se recuerda en este navegador).
const CLAVE_VER = "plan-entreno-editor-ver";
const v = { pant: "bib", sel: null, zona: "", buscar: "", cli: null, dia: 0, acceso: null, clin: null,
  orden: "apellido", buscaCli: "", selCli: null, editCab: null, fichaDia: false, prov: null,
  verPro: (() => { try { return localStorage.getItem(CLAVE_VER) === "todos" ? "todos" : "mios"; } catch { return "mios"; } })() };

// ---------- Utilidades ----------

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const isoDe = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const hoy = () => isoDe(new Date());
const deIso = iso => { const [a, m, d] = iso.split("-").map(Number); return new Date(a, m - 1, d); };
const formatoFecha = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", year: "numeric" });
// «sept» → «sep»: todos los meses con 3 letras (Iris, 2026-12-09).
const formatear = d => formatoFecha.format(d).replace(".", "").replace("sept", "sep");
const fecha = iso => formatear(deIso(iso));
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
// Campo numérico entero: vacío o no numérico = sin valor.
const entero = c => (c.value === "" || Number.isNaN(Number(c.value)) ? undefined : Math.round(Number(c.value)));
const porNombre = (a, b) => a[1].n.localeCompare(b[1].n, "es");
const nombreFicha = f => f.n.trim() || "Sin nombre";


// boton: { t: texto, a: acción (data-a) }, p. ej. «Deshacer»; con botón dura más. En táctil va por encima de la barra
// fija del plan, para no tapar «Generar enlace» (revisión de Iris). #aviso (role="status") está siempre en la página y
// solo cambia su texto: vacío no se ve. Así el lector lee cada aviso una vez.
let tAviso;
function aviso(texto, boton) {
  const a = $("aviso");
  a.innerHTML = `<span class="txt">${esc(texto)}</span>` + (boton ? ` <button class="lnk" data-a="${boton.a}">${boton.t}</button>` : "");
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

// clase: la del diálogo además de «dlg» (p. ej. «pick», el panel de añadir ejercicios). En el móvil, el diálogo es
// una hoja que sube desde abajo (con asa para tirar de ella), salvo los menús («m-menu»), y el «atrás» de Android lo
// cierra.
function abrirDialogo(html, clase = "") {
  const hoja = MOVIL.matches && !clase.includes("m-menu");
  dlg.className = ["dlg", clase, hoja && "m-sh"].filter(Boolean).join(" ");
  dlg.style.cssText = "";
  dlg.innerHTML = (hoja ? '<div class="m-asa" aria-hidden="true"></div>' : "") + html;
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
// porAtras: lo cierra el «atrás» del sistema, que ya ha quitado su paso del historial.
function cerrarDialogo(porAtras = false) {
  if (capa.hidden) return;
  capa.hidden = true;
  raiz.inert = false;
  if (apilado) { apilado = false; if (porAtras !== true) desapilar(); }
  const a = volverA?.isConnected ? volverA : volverSel && raiz.querySelector(volverSel);
  a?.focus();
}

// Contador de caracteres que se pone en aviso al pasar del tope.
const contador = (id, texto, tope) =>
  `<span class="cont${largo(texto) > tope ? " over" : ""}" id="${id}">${largo(texto)} / ${tope}</span>`;
function actualizarContador(id, texto, tope) {
  const c = $(id);
  if (!c) return;
  c.textContent = `${largo(texto)} / ${tope}`;
  c.classList.toggle("over", largo(texto) > tope);
}

// ---------- Armazón ----------

// Las otras pestañas del editor abiertas en este navegador (ver abrirNube).
const otrasPestanas = new Set();
const bannerPestanas = '<div class="banner pestanas"><span><b>El editor está abierto en otra pestaña.</b> Cierra una: si trabajas en las dos, los cambios de una pueden borrar los de la otra.</span></div>';

const NAV = [["bib", "Biblioteca"], ["plan", "Nuevo plan"], ["planes", "Mis planes"], ["pautas", "Pautas guardadas"], ["clinica", "Equipo"]];

function pintar() {
  const movil = MOVIL.matches && !v.acceso && !!nube?.sb;
  raiz.className = movil ? "m" : "ed";
  if (v.acceso) { raiz.innerHTML = pantAcceso(); return; }
  // Aún comprobando la sesión (sin sb hasta abrirNube): la copia de este navegador no se enseña hasta saber quién es
  // (PC compartido).
  if (!nube?.sb) { raiz.innerHTML = ""; return; }
  if (movil) {
    pintarMovil(raiz);
    if (otrasPestanas.size) raiz.querySelector(".m-hd")?.insertAdjacentHTML("afterend", bannerPestanas);
    return;
  }
  const pantallas = { bib: pantBiblioteca, excel: pantExcel, plan: pantPlan, gen: pantGenerar, planes: pantPlanes, pautas: pantPautas, clinica: pantClinica };
  // Revisar un cliente que ya tiene planes, o seguir un borrador abierto desde Mis planes, es «Mis planes», no «Nuevo
  // plan» (crítica de Iris, P2). El plan generado, según de dónde se vino.
  const activa = v.desde === "planes" && (v.pant === "plan" || v.pant === "gen") ? "planes"
    : v.pant === "plan" && ed.planes.some(p => p.id === v.cli) ? "planes"
    : v.pant === "gen" ? "plan" : v.pant === "excel" ? "bib" : v.pant;
  const scrollLista = $("items")?.scrollTop;   // la lista de la biblioteca no vuelve arriba al repintar
  raiz.innerHTML = `<nav class="side" aria-label="Editor">
      <div class="brand">EguneEdit<small>${esc(nube.nombreClinica)}</small></div>
      ${NAV.map(([p, t]) => `<button class="nav" data-a="ir" data-p="${p}" ${p === activa ? 'aria-current="page"' : ""}>${t}${p === "planes" ? cuentaPendientes() : ""}</button>`).join("")}
      <div class="grow"></div>
      <button class="copia${copiaVieja() ? " vieja" : ""}" data-a="copia"><b>Copia del equipo</b>${textoCopia()}</button>
      <div class="yo"><span>${esc(nube.nombres[nube.yo] ?? "")}</span><button class="lnk" data-a="salir">Salir</button></div>
    </nav>
    <main class="pane">${otrasPestanas.size ? bannerPestanas : ""}${pantallas[v.pant]()}</main>`;
  if ($("items")) { filtrarLista(); if (scrollLista) $("items").scrollTop = scrollLista; }
}


// Botones con data-a="nombre" → A[nombre](botón). Campos con data-c="nombre" → C[nombre](campo) al escribir.
const A = {}, C = {};
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-a]");
  if (b && !b.disabled) A[b.dataset.a](b);
});
document.addEventListener("input", ev => {
  const c = ev.target.closest("[data-c]");
  if (c) C[c.dataset.c](c);
});

A.cerrar = cerrarDialogo;
A.ir = b => {
  v.pant = v.desde = b.dataset.p;
  v.editCab = null;
  v.fichaDia = false;
  if (v.pant === "plan") v.cli = null;   // «Nuevo plan» empieza por elegir cliente
  if (v.pant === "clinica") { v.clin = null; cargarClinica(); }
  pintar();
  scrollTo(0, 0);
};

// ---------- F1 · Biblioteca ----------

const fichasVivas = () => Object.entries(bib()).filter(([, f]) => !f.archivada).sort(porNombre);
// De base ocultos por la clínica (no los tapados por una propia con su nombre): «Ocultos (N)» al final de la lista.
const fichasOcultas = () => Object.entries(bib()).filter(([, f]) => f.oculta).sort(porNombre);
const seVe = f => f && (!f.archivada || f.oculta);   // se puede abrir su ficha
const coincide = (f, texto) => normal(f.n).includes(normal(texto));
const miniatura = f => `<span class="thumb${f.vid ? " v" : ""}" aria-hidden="true">${f.vid ? "▶" : f.reg === "chk" ? "✓" : "—"}</span>`;

function pantBiblioteca() {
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
      <div class="btns"><button class="btn alt" data-a="excelBajar">Descargar en Excel</button><button class="btn alt" data-a="excelSubir">Subir un Excel</button>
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
function chipsZona(accion, actual, contar) {
  const hay = new Set(fichasVivas().map(([, f]) => claveZona(f)));
  const zs = [...ZONAS.keys()].map(String).filter(k => hay.has(k)).concat(hay.has("s") ? ["s"] : []);
  return [["", "Todos"], ...zs.map(k => [k, nombreZona(k)])].map(([k, t]) =>
    `<button class="chip" data-a="${accion}" data-z="${k}" aria-pressed="${actual === k}">${t}${contar ? ' <span class="cn"></span>' : ""}</button>`).join("");
}

// Filtro y buscador sin repintar (el buscador no pierde el foco). pintar() lo aplica al repintar. Con búsqueda y una
// zona, «N más en otras zonas ›» al final de la lista (como el móvil): quita la zona y deja la búsqueda.
function filtrarLista() {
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

function formFicha(id) {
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

const notaBase = (b, propio) => (propio ? `De base: <b>${esc(b.n)}</b>. Bórralo para volver a él.` : "");

const notaVideo = vid => (!vid ? "El cliente lo ve dentro de la app cuando tiene conexión. Sin conexión, el resto del ejercicio funciona igual."
  : idYouTube(vid) ? '<span class="okc">Vídeo de YouTube reconocido.</span>'
  : '<span class="warn">No parece un enlace de YouTube: el cliente lo abrirá fuera de la app.</span>');

// Cambia la ficha abierta y guarda. repintar: para cambios que mueven la pantalla (no al escribir).
function cambiarFicha(cambio, repintar) {
  const f = { ...bib()[v.sel], ...cambio };
  for (const k of Object.keys(f)) if (f[k] === undefined || f[k] === "") delete f[k];
  f.n ??= "";
  guardar({ ...ed, biblioteca: ponerFicha(ed.biblioteca, v.sel, f) });
  if (repintar) pintar();
}

// Con un filtro de zona puesto, la ficha nueva es de esa zona; si no, sin zona hasta que se elija.
A.fichaNueva = async b => {
  const zona = ZONAS[v.zona] ? Number(v.zona) : undefined;
  const r = await fichaNueva({ n: "", ...(zona !== undefined && { zona }), reg: REG_DE_ZONA[zona] ?? "srp" }, b);
  if (!r) return;
  guardar(r.editor);
  v.sel = r.id;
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
function ocultar(id, si) {
  guardar({ ...ed, biblioteca: ponerFicha(ed.biblioteca, id, { ...bib()[id], oculta: si }) });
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

// ---------- F1 · Biblioteca en Excel (maqueta de Iris, 2026-12-09): solo en el ordenador y la tablet ----------
// Lo que va en cada fila y qué pasa al subirla, en hoja.js; el .xlsx, en excel.js.

async function bajarExcel(b, nombre, filas) {
  b.disabled = true;
  try { descargar(nombre, await hojaExcel(filas)); }
  catch { aviso("No se ha podido preparar el Excel. Comprueba la conexión e inténtalo otra vez."); }
  finally { b.disabled = false; }
}
// biblioteca-<equipo>.xlsx (Iris): que no se confunda con el de otro equipo.
A.excelBajar = b => bajarExcel(b, `biblioteca-${slug(nube.nombreClinica) || "equipo"}.xlsx`, filasParaHoja(bib()));
A.excelPlantilla = b => bajarExcel(b, "plantilla-biblioteca.xlsx");
A.excelSubir = () => abrirDialogo(`<h3>Subir un Excel</h3>
  <ol class="pasos"><li>Descarga la biblioteca en Excel. Si empiezas de cero, <button class="lnk" data-a="excelPlantilla">descarga la plantilla</button>.</li>
    <li>Cambia o añade filas en Excel, Google Sheets, LibreOffice o Numbers. No cambies los títulos de las columnas.</li>
    <li>Súbelo aquí. Antes de guardar verás qué cambia.</li></ol>
  <p class="note">¿Google Sheets? Bájalo antes con Archivo ▸ Descargar ▸ Microsoft Excel (.xlsx).</p>
  <div class="zona-sub" id="zona-sub"><button class="btn" data-a="excelElegir">Elegir el archivo</button><span class="note">o arrástralo aquí · .xlsx</span></div>
  <p class="note">Subir nunca borra ni oculta ejercicios.</p>
  <div class="btns" style="justify-content:flex-end"><button class="btn alt" data-a="cerrar">Cancelar</button></div>`);
A.excelElegir = () => $("archivo-xlsx").click();
$("archivo-xlsx").onchange = ev => {
  const f = ev.target.files[0];
  ev.target.value = "";
  if (f) revisarExcel(f);
};
addEventListener("dragover", ev => { if (ev.target.closest?.("#zona-sub")) ev.preventDefault(); });
addEventListener("drop", ev => {
  if (!ev.target.closest?.("#zona-sub")) return;
  ev.preventDefault();
  const f = ev.dataTransfer.files[0];
  if (f) revisarExcel(f);
});

// Lee el archivo y enseña qué pasaría con cada fila; no se guarda nada hasta «Guardar».
async function revisarExcel(f) {
  cerrarDialogo();
  let r;
  try { r = await leerExcel(f); }
  catch { r = { error: "No se ha podido leer el archivo. Comprueba la conexión e inténtalo otra vez." }; }
  if (r.error) return abrirDialogo(`<h3>No se puede subir</h3><p>${esc(r.error)}</p>
    <div class="btns"><button class="btn" data-a="cerrar">Entendido</button></div>`);
  v.excel = { nombre: f.name, filas: r.filas, rev: revisarHoja(bib(), r.filas), ver: new Set() };
  v.pant = "excel";
  pintar();
  scrollTo(0, 0);
}

const ESTADOS = { error: ["err", "Error"], cambia: ["cam", "Cambia"], nuevo: ["nue", "Nuevo"], repetido: ["ign", "Repetido"], igual: ["", "Igual"] };
const CAMPOS_HOJA = { zona: "zona", reg: "registro", vid: "vídeo", nota: "indicaciones", alt: "alternativas", def: "por defecto" };
function quePasa(r) {
  if (r.estado === "error") return esc(r.error);
  if (r.estado === "repetido") return `Se parece a «${esc(r.parecido)}». No se crea.`;
  if (r.estado === "nuevo") return `${nombreZona(String(r.campos.zona))} · ${REG_HOJA[r.campos.reg].toLowerCase()}`;
  if (r.estado === "igual") return "Sin cambios";
  const otros = r.cambios.filter(k => k !== "n").map(k => CAMPOS_HOJA[k]);
  return [r.cambios.includes("n") && `Nombre: <span class="ant">${esc(r.antes)}</span>${esc(r.n)}`, otros.length && `Cambia: ${otros.join(", ")}`]
    .filter(Boolean).join(" · ");
}
// Errores, cambian, nuevos y repetidos; los iguales, plegados (Iris). Cambian y nuevos, los 5 primeros y «Ver los otros N».
function pantExcel() {
  const x = v.excel, por = Object.groupBy(x.rev, r => r.estado), de = e => por[e] ?? [], n = e => de(e).length;
  const guardables = n("cambia") + n("nuevo");
  const fila = r => `<tr class="${r.estado === "error" ? "err" : ""}"><td class="n">${r.fila}</td>
    <td class="e">${ESTADOS[r.estado][0] ? `<span class="est ${ESTADOS[r.estado][0]}">${ESTADOS[r.estado][1]}</span>` : ESTADOS[r.estado][1]}</td>
    <td><b>${esc(r.n || "—")}</b></td><td class="q">${quePasa(r)}</td></tr>`;
  const grupo = (e, max, mas) => {
    const xs = de(e), vis = x.ver.has(e) ? xs : xs.slice(0, max);
    return vis.map(fila).join("") + (xs.length > vis.length
      ? `<tr class="mas"><td colspan="4"><button class="lnk" data-a="excelVer" data-e="${e}">${mas(xs.length - vis.length)}</button></td></tr>` : "");
  };
  const filas = grupo("error", Infinity) + grupo("cambia", 5, k => (k === 1 ? "Ver el otro que cambia" : `Ver los otros ${k} que cambian`))
    + grupo("nuevo", 5, k => (k === 1 ? "Ver el otro nuevo" : `Ver los otros ${k} nuevos`)) + grupo("repetido", Infinity)
    + grupo("igual", 0, k => (k === 1 ? "Ver el igual" : `Ver los ${k} iguales`));
  const cuenta = [["error", "con error", "con error"], ["cambia", "cambia", "cambian"], ["nuevo", "nuevo", "nuevos"], ["repetido", "repetido", "repetidos"], ["igual", "igual", "iguales"]]
    .filter(([e]) => n(e)).map(([e, uno, varios]) => `<span${e === "error" ? ' class="e"' : ""}><b>${n(e)}</b> ${n(e) === 1 ? uno : varios}</span>`).join("");
  const nota = n("error") ? `${n("error") === 1 ? "La fila con error no se sube" : `Las ${n("error")} filas con error no se suben`}. Corrígelas en el Excel y vuelve a subirlo, o guarda el resto.`
    : guardables ? "Los cambios le llegan a cada cliente con el siguiente plan que le envíes." : "No hay nada que cambiar.";
  // Todo igual (Iris): sin tabla ni «Guardar 0 cambios»; solo «Volver» y, si se quiere, ver los iguales.
  if (x.rev.length && n("igual") === x.rev.length && !x.ver.has("igual"))
    return `<div class="ph"><div><h2>Revisar el Excel</h2><p class="note">${esc(x.nombre)} · ${plural(x.rev.length, "fila", "filas")}.</p></div></div>
    <p class="vacia">El Excel es igual que la biblioteca. No hay nada que guardar.
      <button class="lnk" data-a="excelVer" data-e="igual">${n("igual") === 1 ? "Ver el igual" : `Ver los ${n("igual")} iguales`}</button></p>
    <div class="bar-b"><span class="note"></span><div class="btns"><button class="btn" data-a="excelCancelar">Volver</button></div></div>`;
  return `<div class="ph"><div><h2>Revisar el Excel</h2><p class="note">${esc(x.nombre)} · ${plural(x.rev.length, "fila", "filas")}. Aún no se ha guardado nada.</p></div></div>
    ${x.rev.length ? `<div class="cuenta">${cuenta}</div>
    <div class="tw"><table class="rev"><thead><tr><th>Fila</th><th>Estado</th><th>Ejercicio</th><th>Qué pasa</th></tr></thead><tbody>${filas}</tbody></table></div>`
    : '<p class="vacia">El Excel no tiene filas con ejercicios.</p>'}
    <div class="bar-b"><span class="note">${nota}</span>
      <div class="btns"><button class="btn alt" data-a="excelCancelar">Cancelar</button>
      <button class="btn" data-a="excelGuardar" ${guardables ? "" : "disabled"}>Guardar ${plural(guardables, "cambio", "cambios")}</button></div></div>`;
}
A.excelVer = b => { v.excel.ver.add(b.dataset.e); pintar(); };
A.excelCancelar = () => { v.excel = null; v.pant = "bib"; pintar(); };
// Los nuevos toman ids de la clínica (como fichaNueva): pide conexión. El editor se toma después de la espera.
A.excelGuardar = async b => {
  // Si una compañera ha cambiado la biblioteca mientras se revisaba, se vuelve a revisar antes de guardar nada.
  const otra = revisarHoja(bib(), v.excel.filas);
  if (JSON.stringify(otra) !== JSON.stringify(v.excel.rev)) {
    v.excel.rev = otra;
    pintar();
    return aviso("La biblioteca ha cambiado mientras revisabas: mira la tabla otra vez antes de guardar.");
  }
  const { rev } = v.excel, nuevos = rev.filter(r => r.estado === "nuevo").length, cambios = rev.filter(r => r.estado === "cambia").length;
  const n = nube;
  b.disabled = true;
  let ids;
  try { ids = await reservarFichas(sb, n.clinica, nuevos); }
  catch { b.disabled = false; return aviso("Para guardar hace falta conexión. Inténtalo en un momento."); }
  if (!vigente(n)) return;
  guardar(aplicarHoja(ed, rev, ids));
  v.excel = null;
  v.pant = "bib";
  pintar();
  aviso(`Biblioteca guardada: ${[cambios && plural(cambios, "cambio", "cambios"), nuevos && plural(nuevos, "ejercicio nuevo", "ejercicios nuevos")].filter(Boolean).join(" y ")}.`);
};

// ---------- F2 · Plan del cliente ----------

// Clientes conocidos: los de planes generados y los que solo tienen borrador (con el pro del borrador). Solo los de
// la profesional que ha entrado, salvo con «Todos» (v.verPro); los sin pro (de antes) salen siempre. Para buscar
// nombres repetidos, ver = "todos" (un cliente de una compañera también cuenta).
const clientesConocidos = (ver = v.verPro) => [...ed.clientes,
  ...Object.entries(ed.borradores).filter(([id]) => !ed.clientes.some(c => c.id === id)).map(([id, b]) => ({ id, nom: b.nom, ape: b.ape, cli: b.cli, pro: b.pro }))]
  .filter(c => esDe(c, nube?.yo, ver));

// El borrador de un cliente o, si es el plan abierto con «Revisar» y aún sin cambios, el provisional (v.prov): se
// guarda en ed.borradores al primer cambio, para que solo mirarlo no deje un borrador (revisión de Iris). Lo que
// cuenta borradores (insignia, «Seguir», «Descartar») mira solo los guardados.
const borradorDe = id => ed.borradores[id] ?? (v.prov?.id === id ? v.prov.b : undefined);
const borrador = () => borradorDe(v.cli);
function guardarBorrador(b, repintar) {
  const primero = !ed.borradores[v.cli];
  v.prov = null;
  guardar({ ...ed, borradores: { ...ed.borradores, [v.cli]: b } });
  if (repintar) pintar();
  else if (primero) {
    // Primer cambio sin repintar (el foco sigue en el campo): la insignia de Mis planes y «Descartar», en su sitio.
    const nav = document.querySelector('.side [data-p="planes"]'), nota = document.querySelector("#p-plan");
    if (nav) nav.innerHTML = `Mis planes${cuentaPendientes()}`;
    if (nota) nota.innerHTML = notaPlan(b);
  }
}

// M2: qué cambia en el borrador respecto al plan enviado. Un ejercicio que no estaba, «nuevo»; uno cuya pauta, notas
// o peso no son los del enviado (en ese día, o en el primero en que salía), «cambia». d: índice del día.
const PAUTA = ["series", "reps", "desc", "des", "esf", "nota"];
export function marcaCambio(b, e, d) {
  const antes = ultimoPlan(ed, b.id);
  if (!antes) return "";
  const de = dia => dia?.bloques.flatMap(x => x.ej).find(x => x.id === e.id);
  const viejo = de(antes.dias[d]) ?? antes.dias.map(de).find(Boolean);
  if (!viejo) return '<span class="est nue">nuevo</span>';
  const cambia = PAUTA.some(k => (e[k] ?? "") !== (viejo[k] ?? "")) || (b.notas?.[e.id] ?? "").trim() !== (antes.notas?.[e.id] ?? "").trim()
    || b.pesos[e.id]?.kg !== antes.pesos[e.id]?.kg;
  return cambia ? '<span class="est cam">cambia</span>' : "";
}
// Ejercicios del enviado que ya no están en el borrador (nombres).
export function quitadosDelEnviado(b) {
  const antes = ultimoPlan(ed, b.id), ids = p => new Set(p.dias.flatMap(d => d.bloques.flatMap(x => x.ej.map(e => e.id))));
  if (!antes) return [];
  const ahora = ids(b);
  return [...ids(antes)].filter(id => !ahora.has(id)).map(id => nombreFicha(bib()[id] ?? antes.fichas[id]));
}

const notaPlan = b => {
  const anterior = ultimoPlan(ed, v.cli), fuera = quitadosDelEnviado(b);
  return `Plan ${b.rev}${anterior ? ` · parte del enviado el ${fecha(anterior.fecha)}` : ""}${fuera.length ? ` · quitados: ${esc(fuera.join(", "))}` : ""}${anterior && ed.borradores[v.cli] ? ` · <button class="lnk" data-a="descartar" data-id="${v.cli}">Descartar los cambios</button>` : ""}`;
};
function pantPlan() {
  if (!borrador()) return pantClienteNuevo();
  const b = borrador();
  if (v.dia >= b.dias.length) v.dia = Math.max(0, b.dias.length - 1);
  const d = b.dias[v.dia];
  return `<div class="ph"><div><h2>Plan de ${esc(b.cli.trim() || "cliente nuevo")}</h2>
      <p class="note" id="p-plan">${notaPlan(b)}</p></div></div>
    <div class="cab">
      <div class="f"><label for="p-nom">Nombre</label><input class="inp" id="p-nom" data-c="pnom" maxlength="${TOPES.nombre}" value="${esc(b.nom ?? b.cli)}"></div>
      <div class="f"><label for="p-ape">Apellidos (opcional)</label><input class="inp" id="p-ape" data-c="pnom" maxlength="${TOPES.nombre}" value="${esc(b.ape)}">
        ${contador("c-pcli", b.cli, TOPES.nombre)}</div>
      <div class="f"><label for="p-rev">Revisar en</label>${selectRevisar(b.revisar)}</div>
    </div>
    <div class="daytabs"><button data-a="dia" data-i="-1" aria-current="${v.dia === -1}">${etiquetaPautas(b)}</button>
      ${b.dias.map((x, i) =>
      `<button data-a="dia" data-i="${i}" aria-current="${i === v.dia}">${esc(x.n || `Día ${i + 1}`)}</button>`).join("")}
      ${b.dias.length < TOPES.dias ? '<button class="add" data-a="diaNuevo">+ Día</button>' : ""}</div>
    ${v.dia === -1 ? `<div class="ppaut"><h3 class="blk">Pautas del plan</h3>
    ${pintarPautasPlan(b)}
    <h3 class="blk">Nota para el cliente</h3>
    <div class="f"><textarea class="inp" id="p-nota" data-c="pnota" aria-label="Nota para el cliente" placeholder="Si algo duele, para y escríbeme.">${esc(b.nota)}</textarea>
      <p class="note">${contador("c-pnota", b.nota, TOPES.nota)} · Dato de salud: va dentro del enlace.</p></div></div>`
    : `<div class="pgrid"><div>${d ? pintarDia(b, d) : '<p class="note">Añade el primer día con «+ Día».</p>'}</div>
    ${v.fichaDia && seVe(bib()[v.sel]) ? `<aside class="plado fdia"><button class="lnk" data-a="fichaDiaCerrar">‹ Cerrar la ficha</button>${formFicha(v.sel)}</aside>` : ""}</div>`}
    <div class="bar-b"><span class="note" id="guardado">${textoGuardado()}</span>
      <div class="btns"><button class="btn alt" data-a="vistaPrevia">Vista previa en móvil</button>
      <button class="btn" data-a="generar">Generar enlace</button></div></div>`;
}

function pantClienteNuevo() {
  const enCurso = Object.entries(ed.borradores);
  return `<div class="ph"><h2>Nuevo plan</h2></div>
    <form class="form nuevo" id="form-cli">
      <div class="g2"><div class="f"><label for="n-nom">Nombre</label><input class="inp" id="n-nom" maxlength="${TOPES.nombre}" autocomplete="off" required></div>
      <div class="f"><label for="n-ape">Apellidos (opcional)</label><input class="inp" id="n-ape" maxlength="${TOPES.nombre}" autocomplete="off"></div></div>
      <p class="note">Solo el nombre: sin teléfono ni correo. Si ya tiene planes, «Mis planes» → «Revisar» parte del último.</p>
      <div class="btns"><button class="btn">Empezar el plan</button></div>
    </form>
    ${enCurso.length ? `<div class="enCurso"><h3 class="blk">Planes sin terminar</h3>
      ${enCurso.map(([id, x]) => `<button class="li" data-a="abrirBorrador" data-id="${id}"><span class="nm">${esc(x.cli.trim() || "Sin nombre")}</span><span class="tag">Plan ${x.rev}</span></button>`).join("")}</div>` : ""}`;
}

document.addEventListener("submit", ev => {
  if (ev.target.id !== "form-cli") return;
  ev.preventDefault();
  const nom = $("n-nom").value.trim(), ape = $("n-ape").value.trim();
  if (!nom) return;
  if (largo(nombreCompleto(nom, ape)) > TOPES.nombre) {
    $("n-ape").focus();
    return aviso(`Nombre y apellidos juntos: ${largo(nombreCompleto(nom, ape))} de ${TOPES.nombre} caracteres. Acórtalos.`);
  }
  // Aviso de nombre repetido (Basti): misma comparación que nombreRepetido del núcleo.
  const mismo = clientesConocidos("todos").find(c => normal(c.cli) === normal(nombreCompleto(nom, ape)));
  if (!mismo) return empezar(nom, ape);
  abrirDialogo(`<h3>Ya tienes un cliente «${esc(mismo.cli)}»</h3>
    <p>¿Es la misma persona? Si es otra, se guarda aparte; para distinguirlas, añade un apellido o una inicial.</p>
    <div class="btns"><button class="btn" data-a="esMismo" data-id="${mismo.id}">Es la misma</button>
    <button class="btn alt" data-a="esOtro" data-n="${esc(nom)}" data-ape="${esc(ape)}">Es otra</button>
    <button class="btn alt" data-a="cerrar">Cancelar</button></div>`);
});
A.esOtro = b => { cerrarDialogo(); empezar(b.dataset.n, b.dataset.ape); };

function empezar(nom, ape) {
  const id = nuevoId(), b = borradorNuevo(id, nom, ape, nube?.yo);
  b.dias = [diaNuevo(0)];
  v.cli = id;
  v.dia = 0;
  guardarBorrador(b, true);
}

// Abre el borrador del cliente; si no tiene, uno provisional a partir de su último plan (v.prov, ver borradorDe), con
// el nombre que tiene ahora (el plan lleva el de cuando se envió).
function abrirCliente(id) {
  v.cli = id;
  v.dia = 0;
  v.fichaDia = false;
  v.pant = "plan";
  if (ed.borradores[id]) v.prov = null;
  else {
    const p = ultimoPlan(ed, id), c = ed.clientes.find(x => x.id === id) ?? p;
    v.prov = { id, b: cambiarNombre(revisarDesde(p), c.nom ?? c.cli, c.ape) };
  }
  pintar();
  scrollTo(0, 0);
}
A.esMismo = b => { cerrarDialogo(); abrirCliente(b.dataset.id); };
A.abrirBorrador = b => abrirCliente(b.dataset.id);

const diaNuevo = i => ({ n: `Día ${String.fromCharCode(65 + i)}`, bloques: BLOQUES.map(x => ({ ...x, ej: [] })) });

const SEMANAS = [2, 4, 6, 8];
function selectRevisar(revisar, id = "p-rev", accion = "previsar") {
  const fechaDe = n => { const d = new Date(); d.setDate(d.getDate() + 7 * n); return isoDe(d); };
  const propias = SEMANAS.map(n => [fechaDe(n), `${n} semanas (${fecha(fechaDe(n))})`]);
  const otra = revisar && !propias.some(([f]) => f === revisar) ? [[revisar, `el ${fecha(revisar)}${revisar < hoy() ? " (vencida)" : ""}`]] : [];
  return `<select class="inp" id="${id}" data-c="${accion}"${id === "p-rev" ? "" : ' aria-label="Fecha de revisión"'}><option value="">Sin fecha</option>
    ${[...otra, ...propias].map(([f, t]) => `<option value="${f}" ${f === revisar ? "selected" : ""}>${t}</option>`).join("")}</select>`;
}

// Nombre o apellidos: se guardan los dos como están escritos (cambiarNombre rehace el nombre completo). Sin nombre no
// se guarda (como Nuevo plan); el contador, del nombre completo, que es lo que tiene tope.
C.pnom = () => {
  const vacio = !$("p-nom").value.trim();
  if (vacio) return $("p-nom").setAttribute("aria-invalid", "true");
  $("p-nom").removeAttribute("aria-invalid");
  const b = cambiarNombre(borrador(), $("p-nom").value, $("p-ape").value);
  guardarBorrador(b);
  actualizarContador("c-pcli", b.cli, TOPES.nombre);
  document.querySelector(".ph h2").textContent = `Plan de ${b.cli || "cliente nuevo"}`;
};
C.previsar = c => {
  const b = { ...borrador(), revisar: c.value };
  if (!c.value) delete b.revisar;
  guardarBorrador(b);
};
C.pnota = c => {
  const b = { ...borrador(), nota: c.value };
  if (!c.value.trim()) delete b.nota;
  guardarBorrador(b);
  actualizarContador("c-pnota", c.value, TOPES.nota);
};

// Cambia una copia del borrador y la guarda; repintar: para cambios que mueven la pantalla (no al escribir).
function editar(cambio, repintar) {
  const b = structuredClone(borrador());
  cambio(b);
  guardarBorrador(b, repintar);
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
  abrirDialogo(`<h3>¿Borrar «${esc(d.n || `Día ${v.dia + 1}`)}»?</h3>
    <p>${n ? `Se quitan sus ${n} ejercicios de este plan (siguen en la biblioteca).` : "Está vacío."}</p>
    <div class="btns"><button class="btn alt" data-a="cerrar">Cancelar</button><button class="btn peligro" data-a="diaBorrarSi">Borrar día</button></div>`);
};
A.diaBorrarSi = () => {
  cerrarDialogo();
  editar(b => { b.dias.splice(v.dia, 1); v.dia = Math.max(0, v.dia - 1); }, true);
};

function pintarDia(b, d) {
  const total = d.bloques.reduce((s, x) => s + x.ej.length, 0);
  return `<div class="diah"><label class="lbl" for="p-dia">Nombre del día</label>
      <input class="inp" id="p-dia" data-c="diaNombre" value="${esc(d.n)}">
      <span class="note ${total > TOPES.ejercicios ? "warn" : ""}">${total} de ${TOPES.ejercicios} este día</span>
      <button class="btn alt sm" data-a="diaBorrar">Borrar día</button></div>
    ${d.bloques.map((x, bi) => pintarBloque(b, x, bi, d.bloques.length, total, columnasDe(d.bloques.flatMap(y => y.ej)))).join("")}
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
function columnasDe(ej) {
  const regs = new Set(ej.map(e => bib()[e.id]?.reg ?? "srp"));
  return COLS.filter(([, , , r]) => r.some(g => regs.has(g)));
}

function pintarBloque(b, x, bi, nBloques, total, colsDia) {
  const cols = columnasDe(x.ej).length ? colsDia : [];
  // Lleno: el botón lo dice en vez de quedarse sin responder.
  const lleno = total >= TOPES.ejercicios, max = `Máximo ${TOPES.ejercicios} ejercicios por día`;
  // El asa solo se desactiva si no hay adónde mover: un ejercicio solo en el día y un solo bloque.
  const fija = total === 1 && nBloques === 1;
  const filas = x.ej.map((e, j) => filaEjercicio(b, e, bi, j, fija, cols)).join("");
  return `<section class="bloque" data-b="${bi}" aria-label="Bloque ${esc(x.n)}">
    <div class="bh"><input class="inp" data-c="bloqueNombre" data-b="${bi}" value="${esc(x.n)}" aria-label="Nombre del bloque">
      <label><input type="checkbox" data-c="bloqueElegir" data-b="${bi}" ${x.elegir ? "checked" : ""}> el cliente elige uno</label>
      <button class="ico" data-a="bloqueMover" data-b="${bi}" data-d="-1" ${bi === 0 ? "disabled" : ""} aria-label="Subir bloque">↑</button>
      <button class="ico" data-a="bloqueMover" data-b="${bi}" data-d="1" ${bi === nBloques - 1 ? "disabled" : ""} aria-label="Bajar bloque">↓</button>
      <button class="ico" data-a="bloqueBorrar" data-b="${bi}" aria-label="Borrar bloque">✕</button></div>
    ${x.ej.length ? `<div class="tw"><table class="pt"><colgroup><col style="width:64px"><col>${cols.map(([, , w]) => `<col style="width:${w}px">`).join("")}<col style="width:56px"></colgroup>
      <thead><tr><th><span class="vh">Orden</span></th><th>Ejercicio</th>${cols.map(([, t]) => `<th>${t}</th>`).join("")}<th><span class="vh">Quitar</span></th></tr></thead>
      <tbody>${filas}</tbody></table></div>` : ""}
    ${tactil()
      ? `<button class="anadir" data-a="pickAbrir" data-b="${bi}" aria-label="Añadir ejercicio al bloque ${esc(x.n)}" ${lleno ? "disabled" : ""}>${lleno ? max : "+ Añadir ejercicio"}</button>`
      : `<div class="add"><input class="inp" id="buscar-${bi}" data-c="buscarEj" data-b="${bi}" autocomplete="off"
        role="combobox" aria-expanded="false" aria-controls="sug-${bi}" aria-autocomplete="list"
        placeholder="${lleno ? max : "+ Añadir ejercicio de la biblioteca"}" aria-label="Añadir ejercicio al bloque ${esc(x.n)}" ${lleno ? "disabled" : ""}>
      <div class="sug" id="sug-${bi}" role="listbox" aria-label="Ejercicios de la biblioteca" hidden></div></div>`}
  </section>`;
}

// Campo de una fila; data-k = campo del ejercicio del día. clase: «inp c» las celdas cortas, «inp» la nota.
const celda = (e, k, bi, j, attrs, etiqueta, clase = "inp c") =>
  `<input class="${clase}" data-c="ej" data-k="${k}" data-b="${bi}" data-j="${j}" value="${esc(e[k])}" aria-label="${etiqueta}" ${attrs}>`;

function filaEjercicio(b, e, bi, j, fija, cols) {
  const f = bib()[e.id] ?? { n: "Ejercicio que ya no está", reg: "srp" };
  const nm = esc(nombreFicha(f)), alt = alternativas(bib(), f), url = urlVideo(f.vid);
  const no = '<span class="nd" aria-hidden="true">·</span>';   // columna que no va con este ejercicio
  const vacio = 'placeholder="—"';
  const campo = {
    series: () => celda(e, "series", bi, j, `type="number" min="1" max="${TOPES.series}" ${vacio}`, `Series de ${nm}`),
    desc: () => celda(e, "desc", bi, j, vacio, `Duración de ${nm}`),
    reps: () => celda(e, "reps", bi, j, vacio, `Reps de ${nm}`),
    peso: () => `<input class="inp c" type="number" min="0" step="0.5" data-c="peso" data-id="${esc(e.id)}" value="${b.pesos[e.id]?.kg ?? ""}" ${vacio} aria-label="Peso inicial de ${nm} (kg)">`,
    des: () => celda(e, "des", bi, j, `type="number" min="0" step="5" ${vacio} title="Vacío: ${DESCANSO} s"`, `Descanso de ${nm} (s)`),
    esf: () => celda(e, "esf", bi, j, `type="number" min="1" max="10" ${vacio}`, `Esfuerzo de ${nm}`),
  };
  return `<tr${v.fichaDia && v.sel === e.id ? ' class="sel"' : ""}>
    <td class="mv"><button class="ico asa" data-b="${bi}" data-j="${j}" ${fija ? "disabled" : ""} aria-label="Mover ${nm}: arrastra, o flechas arriba y abajo" title="Arrastra para mover">⠿</button></td>
    <td class="nm">${seVe(bib()[e.id]) ? `<button class="lnk ej" data-a="fichaDia" data-id="${esc(e.id)}" title="Ver la ficha">${nm}</button>` : `<b>${nm}</b>`} ${marcaCambio(b, e, v.dia)}${url ? ` <a class="vid" href="${esc(url)}" target="_blank" rel="noopener" title="Ver el vídeo" aria-label="Vídeo de ${nm}">▶</a>` : ""}${f.oculta ? ' <small class="warn">oculto en la biblioteca</small>' : f.archivada && !f.base ? ' <small class="warn">borrado de la biblioteca</small>' : ""}
      ${alt.length ? `<small>alternativa: ${alt.map(a => esc(nombreFicha(bib()[a]))).join(", ")}</small>` : ""}
      <input class="inp" data-c="notaGen" data-id="${esc(e.id)}" value="${esc(b.notas?.[e.id])}" placeholder="Nota para todos los días (opcional)" aria-label="Nota de ${nm} para todos los días">
      ${celda(e, "nota", bi, j, 'placeholder="Nota solo de este día (opcional)"', `Nota de ${nm} solo de este día`, "inp")}</td>
    ${cols.map(([k, , , r]) => `<td>${r.includes(f.reg) ? campo[k]() : no}</td>`).join("")}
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
  guardarBorrador(fijarPeso(borrador(), c.dataset.id, kg));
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
      const tw = Object.assign(document.createElement("div"), { className: "tw tmp", innerHTML: '<table class="pt"><tbody></tbody></table>' });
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
  const b = q && ed.borradores[q.cli] && structuredClone(ed.borradores[q.cli]), ej = b?.dias[q.dia]?.bloques[q.bi]?.ej;
  if (!ej || idsDe(ej) !== q.quedan) return aviso("Ya no se puede deshacer: el bloque ha cambiado.");
  ej.splice(q.j, 0, q.e);
  guardar({ ...ed, borradores: { ...ed.borradores, [q.cli]: b } });
  pintar();
};
A.bloqueNuevo = () => editar(b => bloquesDelDia(b).push({ n: "Bloque", ej: [] }), true);
// Con ejercicios, se confirma; vacío, se borra directamente.
A.bloqueBorrar = x => {
  const bloque = bloquesDelDia(borrador())[x.dataset.b];
  if (!bloque.ej.length) return A.bloqueBorrarSi(x);
  abrirDialogo(`<h3>¿Borrar el bloque «${esc(bloque.n)}»?</h3><p>Se quitan sus ${bloque.ej.length} ejercicios de este día.</p>
    <div class="btns"><button class="btn alt" data-a="cerrar">Cancelar</button><button class="btn peligro" data-a="bloqueBorrarSi" data-b="${x.dataset.b}">Borrar bloque</button></div>`);
};
A.bloqueBorrarSi = x => { cerrarDialogo(); editar(b => bloquesDelDia(b).splice(Number(x.dataset.b), 1), true); };

// Buscador de un bloque: hasta 8 fichas de la biblioteca y «Crear» con el texto escrito (si no hay una que se
// llame igual: crearla otra vez partiría el historial del cliente en dos ids).
// Combobox (revisión de Iris): ↑ ↓ marcan una opción y Enter elige la marcada. Al abrir se marca el primer
// ejercicio libre, nunca «Crear»: Enter no crea fichas sin querer (solo con clic, Tab + Enter o marcándolo con ↑ ↓).
const buscadorDe = sug => $(`buscar-${sug.id.slice(4)}`);
const idsDelDia = d => new Set(d.bloques.flatMap(x => x.ej.map(e => e.id)));
// Hay una ficha que se llama igual que el texto (en fichas: las vivas y las ocultas): entonces no se ofrece «Crear».
const hayIgual = (fichas, texto) => { const t = normal(texto); return fichas.some(([, f]) => normal(f.n) === t); };
const zonaDeBloque = bloque => ZONA_DE_BLOQUE[normal(bloque.n)];
function marcar(sug, op) {
  for (const o of sug.querySelectorAll("[role=option]")) o.setAttribute("aria-selected", o === op);
  const c = buscadorDe(sug);
  if (op) { c.setAttribute("aria-activedescendant", op.id); op.scrollIntoView({ block: "nearest" }); }
  else c.removeAttribute("aria-activedescendant");
}
function ocultarSug(sug) {
  sug.hidden = true;
  sug.innerHTML = "";
  buscadorDe(sug)?.setAttribute("aria-expanded", "false");
  buscadorDe(sug)?.removeAttribute("aria-activedescendant");
}
C.buscarEj = c => {
  const bi = c.dataset.b, sug = $(`sug-${bi}`), texto = c.value.trim();
  if (!texto) return ocultarSug(sug);
  const enElDia = idsDelDia(borrador().dias[v.dia]), todas = [...fichasVivas(), ...fichasOcultas()];
  // Los ocultos también salen (Iris), con «oculto»: al añadirlo vuelve a la biblioteca.
  const hay = todas.filter(([, f]) => coincide(f, texto)).slice(0, 8);
  const igual = hayIgual(todas, texto);
  sug.innerHTML = hay.map(([id, f], k) => `<button role="option" id="sug-${bi}-${k}" tabindex="-1" data-a="ejAnadir" data-b="${bi}" data-id="${id}" ${enElDia.has(id) ? 'disabled aria-disabled="true"' : ""}>
      <span>${esc(nombreFicha(f))}${urlVideo(f.vid) ? ' <span class="vid" aria-label="tiene vídeo">▶</span>' : ""}</span><span class="tag">${enElDia.has(id) ? "ya está en este día" : f.oculta ? "oculto · vuelve a la biblioteca" : nombreZona(claveZona(f))}</span></button>`).join("")
    + (igual ? "" : `<button role="option" id="sug-${bi}-crear" class="crear" data-a="ejCrear" data-b="${bi}">+ Crear «${esc(texto)}» en la biblioteca</button>`);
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
function entradaDe(id) {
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
  const r = await fichaNueva({ n: texto, ...(zona !== undefined && { zona }), reg: REG_DE_ZONA[zona] ?? "srp" }, boton);
  if (!r) return null;
  guardar(r.editor);
  aviso(`«${texto}» añadido a la biblioteca. Completa su ficha (vídeo, indicaciones) en Biblioteca.`);
  return r.id;
}
A.ejCrear = async x => {
  const bi = x.dataset.b, id = await crearEnBloque(bi, $(`buscar-${bi}`).value.trim(), x);
  if (id) anadir(bi, id);
};

// Añadir con el dedo (revisión táctil de Iris): con puntero grueso, «+ Añadir ejercicio» abre un panel con toda la
// biblioteca, sin teclado hasta que se busca. Tocar una fila la añade al final del bloque y otra vez la quita; las
// que ya estaban en el día, desactivadas. En el ordenador sigue el buscador con sugerencias de arriba.
const TACTIL = matchMedia("(pointer:coarse)"), tactil = () => TACTIL.matches;
// antes: ids del día al abrir. Uno que está en el bloque y no estaba antes se ha añadido desde el panel («hecho»).
let pick = null;   // { bi, zona, antes }
A.pickAbrir = x => {
  const bi = Number(x.dataset.b), d = borrador().dias[v.dia], bloque = d.bloques[bi];
  // Empieza filtrado por la zona del bloque, si tiene ejercicios (Fuerza no es una zona: todos).
  const z = String(zonaDeBloque(bloque));
  pick = { bi, zona: fichasVivas().some(([, f]) => claveZona(f) === z) ? z : "", antes: idsDelDia(d) };
  abrirDialogo(`<div class="ph"><div><h3>Añadir a ${esc(bloque.n.trim() || "este bloque")}</h3>
      <p class="note">${esc(d.n || `Día ${v.dia + 1}`)} · toca los que quieras; se añaden al final del bloque</p></div>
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
    return `<button class="op${hecho ? " hecho" : ""}" data-a="pickTocar" data-id="${id}" aria-pressed="${hecho}" ${ya || (!hecho && lleno) ? "disabled" : ""}>
      ${miniatura(f)}<span class="nm">${esc(nombreFicha(f))}</span>
      ${hecho ? '<span class="tag">Añadido · tócalo para quitarlo</span>' : ya ? '<span class="tag">Ya está en este día</span>' : ""}
      <span class="mas" aria-hidden="true">${hecho || ya ? "✓" : "+"}</span></button>`;
  };
  if (!vivas.some(([, f]) => claveZona(f) === pick.zona)) pick.zona = "";
  $("pick-cats").innerHTML = chipsZona("pickZona", pick.zona);
  opc.innerHTML = vivas.filter(([, f]) => (!pick.zona || claveZona(f) === pick.zona) && coincide(f, q)).map(fila).join("")
    + (q && !hayIgual([...vivas, ...fichasOcultas()], q) ?`<button class="op crear" data-a="pickCrear" ${lleno ? "disabled" : ""}><span class="nm">+ Crear «${esc(q)}» en la biblioteca</span></button>` : "");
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
const filaPauta = (p, i, campo, quitar, guardable) => `<div class="pauta">
    <input class="inp" data-c="${campo}" data-i="${i}" data-k="t" maxlength="60" value="${esc(p.t)}" placeholder="Título" aria-label="Título de la pauta">
    <textarea class="inp" data-c="${campo}" data-i="${i}" data-k="x" maxlength="${TOPES.pauta}" placeholder="Texto" aria-label="Texto de la pauta">${esc(p.x)}</textarea>
    <div class="pacc">${guardable ? `<button class="ico" data-a="pautaGuardar" data-i="${i}" title="Guardar en mis pautas" aria-label="Guardar en mis pautas">☆</button>` : ""}
    <button class="ico" data-a="${quitar}" data-i="${i}" aria-label="Quitar pauta">✕</button></div></div>`;

// Pautas del plan: se copian de las guardadas (y se retocan aquí) o se escriben a mano, y una escrita aquí se puede
// guardar (☆) para otros planes. Una guardada ya puesta (mismo título) queda como «✓ Título» desactivada: no se
// añade dos veces; y una del plan con el título de una guardada no lleva ☆.
function pintarPautasPlan(b) {
  const puestas = new Set(b.pautas.map(p => normal(p.t)));
  const guardadas = new Set(ed.pautas.map(p => normal(p.t)));
  return `<div class="pautas">${b.pautas.map((p, i) =>
      filaPauta(p, i, "pauta", "pautaQuitar", !normal(p.t) || !guardadas.has(normal(p.t)))).join("")}
    <div class="chips">${ed.pautas.map(p => puestas.has(normal(p.t))
      ? `<button class="chip" disabled>✓ ${esc(p.t)}</button>`
      : `<button class="chip" data-a="pautaCopiar" data-id="${p.id}">+ ${esc(p.t)}</button>`).join("")}
      <button class="chip add" data-a="pautaPropia">+ Texto propio</button></div>
    ${ed.pautas.length ? '<p class="note">Bloques de texto guardados; cada uno se puede retocar para este cliente.</p>' : ""}</div>`;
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
const pautasLlenas = () => borrador().pautas.length >= TOPES.pautas
  && (aviso(`Un plan lleva como mucho ${TOPES.pautas} pautas. Quita alguna para añadir otra.`), true);
A.pautaCopiar = x => {
  if (pautasLlenas()) return;
  const p = ed.pautas.find(q => q.id === x.dataset.id);
  editar(b => b.pautas.push({ t: p.t, x: p.x }), true);
};
A.pautaGuardar = x => {
  const p = borrador().pautas[Number(x.dataset.i)];
  if (!p.t.trim()) { aviso("Ponle un título a la pauta para guardarla."); return; }
  if (ed.pautas.some(q => normal(q.t) === normal(p.t))) { aviso(`Ya tienes una pauta guardada que se llama «${p.t.trim()}».`); return; }
  conPautas(ps => ps.push({ id: nuevoId(), t: p.t.trim(), x: p.x }));
  pintar();
  aviso(`«${p.t.trim()}» guardada en tus pautas.`);
};
A.pautaPropia = () => {
  if (pautasLlenas()) return;
  const b = editar(b => b.pautas.push({ t: "", x: "" }), true);
  document.querySelector(`[data-c="pauta"][data-i="${b.pautas.length - 1}"]`)?.focus();
};

// ---------- F3 · Generar ----------

const MAX_ENLACE = 7 * 1024;   // lo que cabe con holgura en WhatsApp y correo (maqueta de Iris)
// La app del cliente se publica junto al editor, en carpetas hermanas: así se instalan por separado en el mismo
// móvil (con la app en la raíz, el editor quedaba dentro de su ámbito y Android lo abría en ella; Basti, 2026-11-29).
const APP_URL = new URL("../app/", location.href).href;
const urlDe = async plan => `${APP_URL}#${await aEnlace(plan)}`;
// Enlace corto (Basti, 2026-11-30): el largo, cifrado en Supabase (30 días). Sin sesión o si Supabase no responde,
// null, y se envía el largo. Va con el id del cliente: borrarlo borra sus enlaces.
async function cortoDe(url, cliente) {
  const n = nube;
  if (!vigente(n)) return null;
  try {
    const { cifrado, clave } = await cifrar(url.slice(url.indexOf("#") + 1));
    return `${APP_URL}#${aCorto(await guardarEnlace(n.sb, n.clinica, cifrado, cliente), clave)}`;
  } catch {
    return null;
  }
}
const kb = n => `${(n / 1024).toFixed(1).replace(".", ",")} KB`;
const entradas = plan => plan.dias.flatMap(d => d.bloques.flatMap(b => b.ej));

// Del borrador al plan; si no se puede, diálogo con lo que falta y null.
function planDelBorrador() {
  try {
    return generarPlan(ed, borrador(), hoy());
  } catch (e) {
    if (!(e instanceof ErrorPlan)) throw e;
    abrirDialogo(`<h3>Aún no se puede generar</h3><ul>${e.message.split("\n").map(m => `<li>${esc(m)}</li>`).join("")}</ul>
      <div class="btns"><button class="btn" data-a="cerrar">Volver al plan</button></div>`);
    return null;
  }
}

// La ventana se abre antes del await: después, Safari ya no lo cuenta como un clic y la bloquea.
async function abrirVista(plan) {
  const w = window.open("", "vista-previa", "popup,width=420,height=860");
  if (!w) return aviso("El navegador ha bloqueado la ventana. Permite las ventanas emergentes de esta página.");
  try { w.location.href = `${APP_URL}?vista#${await aEnlace(plan)}`; }
  catch { w.close(); aviso(NO_VISTA); }   // si no, la ventana se quedaba en blanco
}
const NO_VISTA = "No se ha podido preparar la vista previa de este plan.";
A.vistaPrevia = () => { const p = planDelBorrador(); if (p) abrirVista(p); };

// Lo más que guarda Supabase de un enlace corto: 100 000 caracteres cifrados (esquema.sql, tabla enlaces), unos 73 KB
// del enlace sin cifrar. Con los topes no se llega ni con todo lleno (Basti, 2026-12-08); si un plan se pasa, no se
// genera: se dice cuánto ocupa y qué acortar.
const MAX_PLAN = 73 * 1024;
async function planParaGenerar() {
  const plan = planDelBorrador();
  if (!plan) return null;
  const n = (await aEnlace(plan)).length;
  if (n <= MAX_PLAN) return plan;
  abrirDialogo(`<h3>El plan es demasiado grande</h3><p>Ocupa ${kb(n)} y el máximo es ${kb(MAX_PLAN)}. Acorta las notas, las indicaciones de los ejercicios o las pautas.</p>
    <div class="btns"><button class="btn" data-a="cerrar">Volver al plan</button></div>`);
  return null;
}
// El botón, desactivado mientras tanto: un doble clic creaba dos enlaces cortos (también en el móvil).
A.generar = async b => {
  b.disabled = true;
  try {
    const plan = await planParaGenerar();
    if (!plan) return;
    guardar(guardarGenerado(ed, plan, hoy(), nube?.yo));
    v.prov = null;
    await mostrarGenerado(plan);
  } finally { b.disabled = false; }
};

// v.gen: el plan generado que enseña F3 y su enlace (también para «Reenviar» desde Mis planes).
async function mostrarGenerado(plan) {
  const url = await urlDe(plan);
  v.gen = { plan, url, corto: await cortoDe(url, plan.id) };
  v.pant = "gen";
  pintar();
  scrollTo(0, 0);
}

function pantGenerar() {
  const { plan, url, corto } = v.gen, n = new TextEncoder().encode(url).length, cabe = !!corto || n <= MAX_ENLACE;
  const enviar = corto ?? url, visto = enviar.length > 140 ? `${enviar.slice(0, 90)}…${enviar.slice(-30)}` : enviar;
  const total = entradas(plan).length;
  return `<div class="ph"><div><h2>Plan de ${esc(plan.cli)} · listo</h2>
      <p class="note">Plan ${plan.rev} · ${fecha(plan.fecha)} · ${plan.dias.length} ${plan.dias.length === 1 ? "día" : "días"} · ${total} ${total === 1 ? "ejercicio" : "ejercicios"} · ${plan.pautas.length} ${plan.pautas.length === 1 ? "pauta" : "pautas"}</p></div>
      <button class="btn alt sm" data-a="volverEditar">← Volver a editar</button></div>
    <div class="gen">
      <div class="form">
        <div class="f"><span class="lbl">Enlace del plan</span><div class="link" title="${esc(enviar)}">${esc(visto)}</div></div>
        ${corto ? `<p class="note">Caduca en 30 días. Si no lo abre a tiempo, reenvíalo desde Mis planes. Ocupa ${kb(n)} de ${kb(MAX_PLAN)}.</p>`
        : `<div><div class="meter${cabe ? "" : " over"}" role="meter" aria-valuemin="0" aria-valuemax="${MAX_ENLACE}" aria-valuenow="${n}" aria-label="Tamaño del enlace">
          <i style="width:${Math.min(100, (n / MAX_ENLACE) * 100)}%"></i></div>
          <p class="note">${kb(n)} de ${kb(MAX_ENLACE)} · ${cabe ? "cabe en WhatsApp y correo." : '<span class="warn">demasiado largo para enviarlo como enlace. Envía el archivo .plan o quita ejercicios o pautas.</span>'}</p>
          <p class="note">Sin conexión no se ha podido hacer el enlace corto. Este es el largo: funciona igual.</p></div>`}
        <div class="btns">
          ${cabe ? '<button class="btn" data-a="copiarEnlace">Copiar enlace</button>' : ""}
          ${cabe && navigator.share ? '<button class="btn alt" data-a="compartirEnlace">Compartir…</button>' : ""}
          <button class="btn ${cabe ? "alt" : ""}" data-a="descargarPlan">Descargar archivo .plan</button>
          <button class="btn alt" data-a="vistaGenerado">Vista previa en móvil</button>
        </div>
      </div>
      <div class="box"><p class="t">Antes de enviarlo</p><div class="chk">
        <div><span class="okc">✓</span>Guardado en Mis planes como plan&nbsp;${plan.rev}</div>
        <div><span class="okc">✓</span>${corto ? "Fichas, pautas y nota van cifradas: solo las lee quien tenga el enlace"
          : "Fichas, pautas y nota van dentro del enlace: no hay nada que publicar"}</div>
        ${plan.rev > 1 ? '<div><span class="okc">✓</span>Los ejercicios que siguen conservan su historial en el móvil del cliente</div>' : ""}
        <div><span class="warn">!</span>Un enlace abierto después sustituye el plan: si envías dos, vale el más reciente</div>
      </div></div>
    </div>`;
}

// Corregir un plan ya generado sube la revisión: si ya lo envió, el cliente acepta el corregido (Deviations).
A.volverEditar = () => {
  const { plan } = v.gen;
  v.cli = plan.id;
  if (!ed.borradores[plan.id]) guardarBorrador(revisarDesde(plan, ultimoPlan(ed, plan.id)));
  v.pant = "plan";
  pintar();
};
A.copiarEnlace = async () => {
  try {
    await navigator.clipboard.writeText(v.gen.corto ?? v.gen.url);
    aviso("Enlace copiado. Pégalo en WhatsApp o en un correo.");
  } catch {
    aviso("No se ha podido copiar. Usa «Descargar archivo .plan».");
  }
};
A.compartirEnlace = async () => {
  try { await navigator.share({ title: "Tu plan de entreno", url: v.gen.corto ?? v.gen.url }); } catch {}
};
A.descargarPlan = () => {
  const { plan } = v.gen;
  descargar(`plan-${slug(plan.cli)}-rev${plan.rev}.plan`, exportarPlan(plan));
};
A.vistaGenerado = () => abrirVista(v.gen.plan);

// ---------- F4 · Mis planes ----------

// Como Mis planes del móvil (Iris, 2026-12-09): todos los clientes, también los que solo tienen borrador; orden por
// estado (en grupos), apellido o fecha de revisión, con el selector o los encabezados; y un panel con el cliente
// elegido: nombre y revisión editables en su cabecera, sus últimos planes y el historial.
const ORDEN_CLI = [["estado", "Estado"], ["apellido", "Apellido"], ["fecha", "Revisión"]];
// En la barra, cuántos clientes toca revisar o tienen borrador (como el móvil).
function cuentaPendientes() {
  const n = pendientesMios();
  return n ? ` <span class="n" aria-label="(${n}: toca revisar o terminar)">${n}</span>` : "";
}
const nada = '<span class="nd">—</span>';
function filaCli(c, repetidos) {
  const p = c.planes[0], sel = c.id === v.selCli;
  return `<tr${sel ? ' class="sel"' : ""}>
    <td><button class="lnk nm" data-a="cliSel" data-id="${c.id}" aria-pressed="${sel}">${esc(nombreDe(c))}</button>
      ${v.verPro === "todos" && c.pro ? `<small>${esc(nombreDePro(c.pro))}</small>` : ""}
      ${c.pro ? "" : `<small><span class="est ign">sin asignar</span> <button class="btn alt sm" data-a="esMio" data-id="${c.id}">Es mío</button></small>`}
      ${repetidos.has(c.id) ? `<small>${c.alta ? `desde ${fecha(c.alta)} · ` : ""}${plural(c.planes.length, "plan", "planes")}</small>` : ""}</td>
    <td>${c.borr ? '<span class="est nue">borrador</span>' : c.toca ? '<span class="est cam">toca revisar</span>' : ""}</td>
    <td>${p ? `Plan ${p.rev}` : nada}</td><td>${p ? fecha(p.fecha) : nada}</td>
    <td>${!c.revisar ? nada : c.toca ? `<span class="warn">${fecha(c.revisar)}</span>` : fecha(c.revisar)}</td>
    <td class="a"><button class="btn sm" data-a="revisar" data-id="${c.id}">${c.borr ? "Seguir" : "Revisar"}</button>
      ${c.borr ? `<button class="btn alt sm" data-a="descartar" data-id="${c.id}">Descartar</button>` : ""}
      ${p ? `<button class="lnk" data-a="reenviar" data-id="${c.id}">Reenviar</button>` : ""}</td></tr>`;
}
function cuerpoPlanes() {
  const todos = clientes(), q = buscable(v.buscaCli), xs = todos.filter(c => buscable(c.cli).includes(q));
  if (!xs.length) return '<tr><td colspan="6" class="nd">Ningún cliente se llama así.</td></tr>';
  const veces = new Map();
  for (const c of todos) veces.set(normal(c.cli), (veces.get(normal(c.cli)) ?? 0) + 1);
  const repetidos = new Set(todos.filter(c => veces.get(normal(c.cli)) > 1).map(c => c.id));
  const filas = cs => cs.map(c => filaCli(c, repetidos)).join("");
  if (v.orden !== "estado") return filas(xs.sort(v.orden === "fecha" ? porFecha : porApellido));
  const grupo = (t, g) => (g.length ? `<tr class="grp"><th colspan="6" scope="colgroup">${t} (${g.length})</th></tr>${filas(g.sort(porFecha))}` : "");
  return grupo("Toca revisar o terminar", xs.filter(c => c.pendiente)) + grupo("Al día", xs.filter(c => !c.pendiente));
}
// Selector «Míos · Todos» de Mis planes (también en el móvil).
const segVerPro = () => `<div class="seg" role="group" aria-label="Clientes de">${[["mios", "Míos"], ["todos", "Todos"]].map(([k, t]) =>
  `<button data-a="verPro" data-k="${k}" aria-pressed="${v.verPro === k}">${t}</button>`).join("")}</div>`;
function pantPlanes() {
  // hay: algún cliente en la clínica (aunque ninguno sea mío, el selector sale para poder ver «Todos»).
  const todos = clientes(), hay = todos.length || clientesConocidos("todos").length;
  if (!todos.some(c => c.id === v.selCli)) v.selCli = null;
  // Cliente y Revisar también ordenan (el mismo orden que el selector).
  const th = (o, t) => `<th${v.orden === o ? ' aria-sort="ascending"' : ""}><button class="tho" data-a="ordenCli" data-o="${o}">${t}${v.orden === o ? " ↓" : ""}</button></th>`;
  return `${copiaVieja() ? bannerCopia() : ""}
    <div class="ph"><h2>Mis planes · ${plural(todos.length, "cliente", "clientes")}</h2>
      ${hay ? `<div class="btns bo"><input class="inp" id="buscar-cli" type="search" data-c="buscarCli" placeholder="Buscar cliente…" aria-label="Buscar cliente" value="${esc(v.buscaCli)}" style="max-width:18em">
        ${segVerPro()}
        <label class="orden" for="orden-cli">Ordenar:</label><select class="inp" id="orden-cli" data-c="ordenCli">${ORDEN_CLI.map(([o, t]) =>
          `<option value="${o}" ${v.orden === o ? "selected" : ""}>${t}</option>`).join("")}</select></div>` : ""}</div>
    ${todos.length ? `<div class="mpg"><div><div class="tw"><table class="mp"><thead><tr>${th("apellido", "Cliente")}<th>Estado</th><th>Último plan</th><th>Enviado</th>
        ${th("fecha", "Revisar")}<th><span class="vh">Acciones</span></th></tr></thead><tbody id="mp-body">${cuerpoPlanes()}</tbody></table></div>
      <p class="note" style="margin-top:8px">«Reenviar» hace un enlace nuevo, válido 30 días (por si el cliente lo perdió o caducó). «Revisar» empieza el plan siguiente a partir del último.</p></div>
      ${v.selCli ? panelCli(fichaDe(v.selCli)) : '<aside class="plado pcli"><p class="note">Elige un cliente para ver sus planes.</p></aside>'}</div>`
    : hay ? '<p class="note">Aún no tienes clientes tuyos: los del equipo están en «Todos».</p>'
    : '<p class="note">Aún no tienes clientes. Empieza en «Nuevo plan».</p>'}`;
}
// Un plan enviado; los que no son el último llevan «Revisar desde aquí» (borrador a partir de ese plan).
const botonPlan = (c, p) => `<div class="hf"><button class="li" data-a="verPlan" data-id="${c.id}" data-rev="${p.rev}"><span class="nm">Plan ${p.rev}</span>
  <span class="tag">${fecha(p.fecha)}${p === c.planes[0] ? " · actual" : ""}</span></button>
  ${p === c.planes[0] ? "" : `<button class="btn alt sm" data-a="revisarDesde" data-id="${c.id}" data-rev="${p.rev}">Revisar desde aquí</button>`}</div>`;
function panelCli(c) {
  const ultimo = c.planes[0];
  const nom = v.editCab === "nom"
    ? `<form id="form-cabcli" data-id="${c.id}" novalidate><input class="inp" id="cc-nom" maxlength="${TOPES.nombre}" aria-label="Nombre" value="${esc(c.nom ?? c.cli)}" autocomplete="off">
        <input class="inp" id="cc-ape" maxlength="${TOPES.nombre}" aria-label="Apellidos (opcional)" placeholder="Apellidos (opcional)" value="${esc(c.ape)}" autocomplete="off">
        <p class="note">Intro guarda; Esc cancela. Los planes enviados conservan su nombre.</p></form>`
    : `<button class="edcab nom" data-a="cabEditar" data-k="nom" title="Cambiar" aria-label="${esc(nombreDe(c))}: cambiar nombre y apellidos">${esc(nombreDe(c))}</button>`;
  // Sin plan ni borrador, la fecha no tendría dónde guardarse (ponerRevisar).
  const rev = !(ultimo || c.borr) ? "" : v.editCab === "rev" ? selectRevisar(c.revisar, "cc-rev", "cabRev")
    : `<button class="edcab" data-a="cabEditar" data-k="rev" title="Cambiar" aria-label="Cambiar la fecha de revisión">${c.revisar ? `${c.toca ? "Tocaba revisar el" : "Revisar el"} ${corta(c.revisar)}` : "Sin fecha de revisión"}</button>`;
  return `<aside class="plado pcli" aria-label="Cliente">
    <div class="cabcli">${nom}${rev}${c.borr ? `<p class="note">Plan ${c.borr.rev} sin enviar</p>` : ""}</div>
    ${ultimo ? `<button class="btn" data-a="verPlan" data-id="${c.id}" data-rev="${ultimo.rev}">Ver el plan actual</button>
      <h3 class="blk">Últimos planes</h3><div class="hist">${c.planes.slice(0, 3).map(p => botonPlan(c, p)).join("")}</div>
      <button class="lnk" data-a="historial" data-id="${c.id}">Historial completo (${c.planes.length})</button>`
    : '<p class="note">Aún no tiene planes enviados.</p>'}
    <h3 class="blk">Profesional</h3>
    <div class="pro"><span>${c.pro ? nombrePro(c) : '<span class="est ign">sin asignar</span>'}</span>
      ${!c.pro ? `<button class="btn alt sm" data-a="esMio" data-id="${c.id}">Es mío</button>`
      : mando(c) && otrasPro(c).length ? `<button type="button" class="btn alt sm" data-a="pasar" data-id="${c.id}">Pasar a otra</button>` : ""}</div>
    ${mando(c) ? `<button type="button" class="lnk peligro" data-a="borrarCli" data-id="${c.id}">Borrar cliente</button>` : ""}
  </aside>`;
}

// ---------- Pasar un cliente a otra profesional y borrarlo (maqueta de Iris, cuenta/ D1-D6) ----------
// Solo la fisio del cliente y la admin (Basti, 2026-12-15); las reglas de Supabase dejan a todo el equipo.
const mando = c => nube?.rol === "admin" || (!!c.pro && c.pro === nube?.yo);
const nombreDePro = u => nube.nombres?.[u] ?? "Otra profesional";
const nombrePro = c => `${esc(nombreDePro(c.pro))}${c.pro === nube.yo ? ' <span class="tag">· tú</span>' : ""}`;
// Compañeras a las que se puede pasar el cliente: [[usuario, nombre]], sin quien ya lo tiene.
const otrasPro = c => Object.entries(nube.nombres ?? {}).filter(([u]) => u !== c.pro);
// «sus 4 planes y su borrador», «su plan», «su borrador»…
const susCosas = c => [c.planes.length === 1 ? "su plan" : c.planes.length ? `sus ${c.planes.length} planes` : "", c.borr ? "su borrador" : ""]
  .filter(Boolean).join(" y ");
// Si el cliente abierto en Mis planes ya no se ve (pasado a otra con «Míos», o borrado), se cierra su panel.
const cerrarSiNoSeVe = () => { if (v.selCli && !clientes().some(c => c.id === v.selCli)) v.selCli = null; };

A.pasar = b => {
  const c = fichaDe(b.dataset.id);
  abrirDialogo(`<h3>Pasar a otra profesional</h3>
    <p><b>${esc(nombreDe(c))}</b> se lleva ${susCosas(c)}.</p>
    <div class="f"><label for="pasar-a">Pasar a</label><select class="inp" id="pasar-a">${otrasPro(c).map(([u, n]) => `<option value="${u}">${esc(n)}</option>`).join("")}</select></div>
    <div class="btns"><button class="btn alt" data-a="cerrar">Cancelar</button>
    <button class="btn" data-a="pasarSi" data-id="${c.id}">Pasar</button></div>`);
};
// data-u: la elegida (móvil); si no, la del selector (PC).
A.pasarSi = b => {
  const c = fichaDe(b.dataset.id), u = b.dataset.u ?? $("pasar-a").value;
  guardar(pasarClientes(ed, [c.id], u));
  cerrarDialogo();
  cerrarSiNoSeVe();
  pintar();
  aviso(`${nombreDe(c)} es ahora de ${nube.nombres[u]}`);
};
A.borrarCli = b => {
  const c = fichaDe(b.dataset.id), cancelar = '<button class="btn alt" data-a="cerrar">Cancelar</button>';
  const borrar = `<button class="btn peligro" data-a="borrarCliSi" data-id="${c.id}">Borrar cliente</button>`;
  abrirDialogo(`<h3>¿Borrar a ${esc(nombreDe(c))}?</h3>
    <p>Se ${c.planes.length > 1 || (c.planes.length && c.borr) ? "borran" : "borra"} ${susCosas(c)}. No se puede deshacer.</p>
    <p class="note">Lo que ya tiene en su móvil no se borra desde aquí.</p>
    <div class="btns">${MOVIL.matches ? borrar + cancelar : cancelar + borrar}</div>`);
  dlg.querySelector('.btns [data-a="cerrar"]').focus();   // el foco empieza en «Cancelar» (Iris)
};
A.borrarCliSi = b => {
  const c = fichaDe(b.dataset.id);
  guardar(borrarCliente(ed, c.id));
  if (v.cli === c.id) v.cli = null;
  cerrarDialogo();
  cerrarSiNoSeVe();
  pintar();
  aviso(`${nombreDe(c)} borrado`);
};
A.verPro = b => {
  v.verPro = b.dataset.k;
  try { localStorage.setItem(CLAVE_VER, v.verPro); } catch {}
  pintar();
  document.querySelector(`[data-a="verPro"][data-k="${v.verPro}"]`)?.focus();
};
// «Es mío»: el cliente sin profesional pasa a la que ha entrado (también su borrador).
A.esMio = b => {
  guardar(pasarClientes(ed, [b.dataset.id], nube.yo));
  pintar();
  aviso("Ahora es tuyo");
};
// Descartar el borrador (desde Mis planes o desde su cabecera): el plan enviado no cambia.
A.descartar = b => {
  const id = b.dataset.id;
  abrirDialogo(`<h3>¿Descartar el borrador de ${esc(ed.borradores[id]?.cli.trim() || "este cliente")}?</h3>
    <p>${ultimoPlan(ed, id) ? "El plan enviado no cambia: solo se pierden los cambios de este borrador." : "No tiene ningún plan enviado: se pierde el plan entero."}</p>
    <div class="btns"><button class="btn peligro" data-a="descartarSi" data-id="${id}">Descartar</button>
    <button class="btn alt" data-a="cerrar">Cancelar</button></div>`);
};
A.descartarSi = b => {
  guardar(descartarBorrador(ed, b.dataset.id));
  cerrarDialogo();
  if (v.cli === b.dataset.id) v.cli = null;
  v.pant = "planes";
  pintar();
  aviso("Borrador descartado");
};
C.buscarCli = c => { v.buscaCli = c.value; $("mp-body").innerHTML = cuerpoPlanes(); };
A.ordenCli = b => { v.orden = b.dataset.o; pintar(); document.querySelector(`.tho[data-o="${v.orden}"]`)?.focus(); };
C.ordenCli = c => { v.orden = c.value; pintar(); $("orden-cli").focus(); };
A.cliSel = b => {
  v.selCli = v.selCli === b.dataset.id ? null : b.dataset.id;
  v.editCab = null;
  pintar();
  document.querySelector(`[data-a="cliSel"][data-id="${b.dataset.id}"]`)?.focus();
};
A.cabEditar = b => { v.editCab = b.dataset.k; pintar(); $(v.editCab === "nom" ? "cc-nom" : "cc-rev").focus(); };
// Cierra la edición de la cabecera (guardada o no) y devuelve el foco a lo que se editaba.
function cerrarCab() {
  const k = v.editCab;
  v.editCab = null;
  pintar();
  document.querySelector(`.edcab[data-k="${k}"]`)?.focus();
}
// Nombre: Intro o salir del formulario guarda; vacío o demasiado largo, con Intro se queda editando y al salir no se
// guarda (con aviso).
function guardarCab(alSalir) {
  const nom = $("cc-nom").value.trim(), ape = $("cc-ape").value.trim(), completo = nombreCompleto(nom, ape);
  const error = !nom ? "Escribe el nombre." : largo(completo) > TOPES.nombre ? `Nombre y apellidos juntos: ${largo(completo)} de ${TOPES.nombre} caracteres. Acórtalos.` : "";
  if (error && !alSalir) { $("cc-nom").setAttribute("aria-invalid", "true"); $("cc-nom").focus(); return aviso(error); }
  if (error) aviso(`${error} No se ha cambiado.`);
  else renombrar(v.selCli, nom, ape);
  cerrarCab();
}
// Al salir del campo: el nombre se guarda; la fecha, sin elegir otra, se cancela. editCab ya vacío: es el repintado.
// Con el ratón o el dedo pulsados, el repintado se espera al click (si no, el botón pulsado desaparece antes de soltar).
let ratonAbajo = false;
document.addEventListener("pointerdown", () => { ratonAbajo = true; }, true);
for (const e of ["pointerup", "pointercancel"]) document.addEventListener(e, () => { ratonAbajo = false; }, true);
addEventListener("blur", () => { ratonAbajo = false; });   // soltado fuera de la ventana
document.addEventListener("focusout", ev => {
  const el = ev.target.closest?.("#form-cabcli, #cc-rev");
  if (!el || !v.editCab || el.contains(ev.relatedTarget) || !capa.hidden) return;
  const salir = () => { if (v.editCab) { if (el.id === "form-cabcli") guardarCab(true); else cerrarCab(); } };
  if (ratonAbajo) document.addEventListener("click", salir, { capture: true, once: true });
  else salir();
});
// Intro a mano: con dos campos y sin botón, el formulario no se envía solo.
document.addEventListener("keydown", ev => {
  if (!v.editCab || !ev.target.closest?.("#form-cabcli, #cc-rev")) return;
  if (ev.key === "Escape") { ev.preventDefault(); cerrarCab(); }
  else if (ev.key === "Enter" && ev.target.closest("#form-cabcli")) { ev.preventDefault(); guardarCab(false); }
});
C.cabRev = c => { ponerRevisar(v.selCli, c.value); cerrarCab(); };
// Un plan enviado tal como lo vio el cliente: la app en vista previa (no lee ni guarda nada) a ancho de móvil.
A.verPlan = async b => {
  const p = ed.planes.find(x => x.id === b.dataset.id && x.rev === Number(b.dataset.rev));
  if (!p) return;   // ya no existe (sincronización)
  abrirDialogo(`<h3>Plan del ${fecha(p.fecha)} · como lo vio ${esc(p.cli.trim() || "el cliente")}</h3>
    <iframe class="vista" title="Plan ${p.rev}, como lo ve el cliente"></iframe>
    <div class="btns"><button class="btn alt" data-a="cerrar">Cerrar</button></div>`, "grande");
  let url;
  try { url = `${APP_URL}?vista=enviado#${await aEnlace(p)}`; }
  catch { url = null; }   // si no, el diálogo se quedaba en blanco
  const f = dlg.querySelector("iframe.vista");
  if (!f) return;
  if (url) f.src = url;
  else f.replaceWith(Object.assign(document.createElement("p"), { className: "note", textContent: NO_VISTA }));
};
A.historial = b => {
  const c = fichaDe(b.dataset.id);
  if (!c) return;   // ya no existe (sincronización)
  abrirDialogo(`<h3>${esc(nombreDe(c))}</h3><p class="note">Elige un plan para verlo como lo vio el cliente.</p>
    <div class="hist">${c.planes.map(p => botonPlan(c, p)).join("")}</div>
    <div class="btns"><button class="btn alt" data-a="cerrar">Cerrar</button></div>`);
};
A.revisar = b => abrirCliente(b.dataset.id);
// Borrador a partir de un plan antiguo, con la revisión detrás de la última. Si ya hay borrador, se sustituye (antes se confirma).
A.revisarDesde = b => {
  if (ed.borradores[b.dataset.id] && !("ok" in b.dataset)) {
    return abrirDialogo(`<h3>¿Sustituir el borrador?</h3><p>Ya hay un borrador de este cliente: se pierde y empieza uno nuevo desde el plan ${b.dataset.rev}.</p>
      <div class="btns"><button class="btn peligro" data-a="revisarDesde" data-ok data-id="${b.dataset.id}" data-rev="${b.dataset.rev}">Sustituir</button>
      <button class="btn alt" data-a="cerrar">Cancelar</button></div>`);
  }
  cerrarDialogo();
  const id = b.dataset.id, p = ed.planes.find(x => x.id === id && x.rev === Number(b.dataset.rev)), c = ed.clientes.find(x => x.id === id) ?? p;
  v.cli = id;
  guardarBorrador(cambiarNombre(revisarDesde(p, ultimoPlan(ed, id)), c.nom ?? c.cli, c.ape));
  abrirCliente(id);
};
A.reenviar = b => mostrarGenerado(ultimoPlan(ed, b.dataset.id));

// ---------- Pautas guardadas ----------

function pantPautas() {
  return `<div class="ph"><div><h2>Pautas guardadas</h2>
      <p class="note">Bloques de texto que se añaden a un plan con un clic (Semana, Progresión, Escala de esfuerzo…). En cada plan se pueden retocar.</p></div>
      <button class="btn" data-a="pautaNueva">+ Pauta</button></div>
    <div class="pautas">${ed.pautas.map((p, i) => filaPauta(p, i, "pautaG", "pautaBorrar")).join("")
      || '<p class="note">Aún no hay pautas guardadas.</p>'}</div>`;
}
const conPautas = cambio => { const pautas = structuredClone(ed.pautas); cambio(pautas); guardar({ ...ed, pautas }); };
C.pautaG = c => conPautas(p => { p[c.dataset.i][c.dataset.k] = c.value; });
A.pautaNueva = () => {
  conPautas(p => p.push({ id: nuevoId(), t: "", x: "" }));
  pintar();
  document.querySelector(`[data-c="pautaG"][data-i="${ed.pautas.length - 1}"]`)?.focus();
};
A.pautaBorrar = b => { conPautas(p => p.splice(Number(b.dataset.i), 1)); pintar(); };

// ---------- Copia del editor ----------

const diasDesde = iso => Math.round((deIso(hoy()) - deIso(iso)) / 864e5);
// Aviso a los 7 días (Basti, 2026-11-19), o si hay algo que proteger y nunca se ha copiado.
const copiaVieja = () => (ed.ultimaCopia ? diasDesde(ed.ultimaCopia) >= 7 : ed.planes.length > 0 || Object.keys(ed.biblioteca).length > 0);
function textoCopia() {
  if (!ed.ultimaCopia) return "Aún no has hecho ninguna";
  const n = diasDesde(ed.ultimaCopia);
  return `Última copia: ${n === 0 ? "hoy" : n === 1 ? "ayer" : `hace ${n} días`}`;
}
// La copia es de cada navegador (`ultimaCopia` no es una fila): el aviso le sale a cada fisio.
const bannerCopia = () => `<div class="banner"><span><b>Haz una copia del equipo.</b> Descárgala cada semana y guárdala en tu nube o en un pendrive.</span>
  <button class="btn sm" data-a="descargarCopia">Descargar copia</button></div>`;
const ejerciciosPropios = e => Object.entries(e.biblioteca).filter(([id, f]) => !esBase(id) && !f.archivada).length;
const resumenEditor = e => `${plural(ejerciciosPropios(e), "ejercicio", "ejercicios")}, `
  + `${plural(e.pautas.length, "pauta", "pautas")}, ${plural(e.clientes.length, "cliente", "clientes")} y ${plural(e.planes.length, "plan", "planes")}`;

A.copia = () => abrirDialogo(`<h3>Copia del equipo</h3>
  <p>Biblioteca, pautas y planes están guardados en la nube de ${esc(nube.nombreClinica)}. Una copia del equipo en archivo los protege si algo falla.</p>
  <p class="note">${textoCopia()}. El equipo tiene ${resumenEditor(ed)}.</p>
  <div class="btns"><button class="btn" data-a="descargarCopia">Descargar copia</button>
  <button class="btn alt" data-a="cerrar">Cerrar</button></div>
  <p class="note">¿Tienes una copia de antes? <button class="lnk" data-a="importarCopia">Subir una copia al equipo</button></p>`);

function descargar(nombre, texto) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(texto instanceof Blob ? texto : new Blob([texto], { type: "application/json" }));
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
A.descargarCopia = () => {
  descargar(`copia-editor-${hoy()}.json`, exportarEditor(ed, hoy()));
  cerrarDialogo();
  guardar({ ...ed, ultimaCopia: hoy() });
  pintar();
  aviso("Copia descargada. Guárdala en tu nube o en un pendrive.");
};
A.importarCopia = () => $("archivo").click();
let leido;   // la copia elegida, a la espera de «Sustituir»
$("archivo").onchange = async ev => {
  const f = ev.target.files[0];
  ev.target.value = "";
  if (!f) return;
  try {
    leido = leerArchivo(await f.text(), ["editor"]);
  } catch (e) {
    if (!(e instanceof ErrorPlan)) throw e;
    return abrirDialogo(`<h3>No es una copia</h3>
      <p>«${esc(f.name)}» no es una copia del equipo (o del editor de antes) o está dañada. No se ha cambiado nada.</p>
      <div class="btns"><button class="btn" data-a="cerrar">Entendido</button></div>`);
  }
  // En la nube no sustituye nada (borraría lo de las compañeras): se añade a la clínica.
  abrirDialogo(`<h3>¿Subir esta copia al equipo?</h3>
    <p>La copia${leido.fecha ? ` del ${fecha(leido.fecha)}` : ""} tiene ${resumenEditor(leido.editor)}.</p>
    <p>Se añade a lo que ya tiene ${esc(nube.nombreClinica)}: no se borra ni se cambia nada.</p>
    <p class="note">Si ya la habías subido, sus ejercicios saldrían repetidos.</p>
    <div class="btns"><button class="btn" data-a="importarSi">Subir al equipo</button>
    <button class="btn alt" data-a="cerrar">Cancelar</button></div>`);
};
A.importarSi = async b => {
  b.disabled = true;
  if (!await subirEditor(leido.editor)) { b.disabled = false; return; }
  cerrarDialogo();
  aviso(`Copia subida al equipo: ${resumenEditor(leido.editor)}`);
};

// ---------- Nube ----------
// El editor es el de la clínica de la fisio que ha entrado, en Supabase. Se abre con la copia de este navegador
// (CLAVE_NUBE: editor, cola de cambios sin subir y lo visto de cada fila) y se sincroniza al guardar (con un margen
// para no subir cada tecla), cada minuto, al volver a la pestaña, al ocultarla o cerrarla y al volver la conexión. Sin sesión, pantalla de
// entrar. Lo que el editor guardaba antes en este navegador (CLAVE) se ofrece subir a la clínica.
// nube: { sb, yo, clinica, nombreClinica, rol, nombres, visto, cola, choques, error }; sb es null mientras no hay sesión.

const CLAVE_NUBE = "plan-entreno-editor-nube";
const MARGEN_SUBIDA = 1500, CADA = 60_000;
const GUARDA = ["yo", "correo", "clinica", "nombreClinica", "rol", "nombres", "visto", "cola", "choques"];

function guardarCopiaNube() {
  try {
    localStorage.setItem(CLAVE_NUBE, JSON.stringify({ ...Object.fromEntries(GUARDA.map(k => [k, nube[k]])), cola: colaSinDatos(nube.cola), editor: ed }));
  } catch {
    aviso("No se ha podido guardar la copia de este navegador. Los cambios se siguen subiendo a la nube.");
  }
}

// Todo se guarda en la clínica: en la cola y la copia de este navegador al momento, y se sube poco después.
let tSubida;
function guardar(nuevo) {
  nube.cola = encolar(nube.cola, filasCambiadas(ed, nuevo));
  ed = nuevo;
  guardarCopiaNube();
  pintarGuardado();
  clearTimeout(tSubida);
  tSubida = setTimeout(sincronizar, MARGEN_SUBIDA);
}

// corto: el de la cabecera del móvil (.m-sync, ~150 px), solo sin conexión, con error o con choques; si no, "".
function textoGuardado(corto = false) {
  const n = Object.keys(nube.cola).length;
  if (!n) return corto ? "" : "Guardado en la nube";
  const esperando = corto ? `${n} sin subir` : plural(n, "cambio esperando", "cambios esperando");
  if (nube.choques.length) return corto ? "Choque por decidir" : `Cambios de alguien del equipo sin decidir · ${esperando}`;
  // Sin red, supabase-js reintenta las lecturas ~7 s antes de fallar: si el navegador ya lo sabe, se dice al momento.
  if (!navigator.onLine) return `Sin conexión · ${esperando}`;
  if (nube.error) return `${corto ? "Sin guardar" : "No se ha podido guardar en la nube"} · ${esperando}`;
  return corto ? "" : "Guardando…";
}
// En la cabecera del móvil (.m-sync), «Guardando…» no sale: aparecería y se iría en cada edición (Iris, 2026-12-15).
const pintarGuardado = () => {
  const g = $("guardado");
  if (!g) return;
  const corto = g.classList.contains("m-sync");
  g.textContent = textoGuardado(corto);
  if (corto) g.hidden = !g.textContent;
};

// Ficha nueva: el id lo da la clínica (no se repite entre compañeras) y pide conexión. El editor se toma después de
// la espera: mientras, pueden haber llegado cambios (si no, guardar los desharía). El botón, desactivado mientras.
async function fichaNueva(ficha, boton) {
  boton.disabled = true;
  const n = nube;
  try {
    const id = (await reservarFichas(sb, n.clinica, 1))[0];
    return vigente(n) ? nuevaFicha(ed, ficha, id) : null;
  } catch {
    aviso("Para crear un ejercicio hace falta conexión. Inténtalo en un momento.");
    return null;
  } finally {
    boton.disabled = false;
  }
}

// Una sincronización a la vez: si se pide otra mientras tanto, se hace al acabar. Devuelve una promesa que acaba
// cuando no queda ninguna pendiente («Salir» la espera).
let sincronizacion = null, otraVez = false;
function sincronizar() {
  if (!nube?.sb) return Promise.resolve();
  if (sincronizacion) { otraVez = true; return sincronizacion; }
  sincronizacion = (async () => {
    try {
      do { otraVez = false; await sincronizarUnaVez(); } while (otraVez);
    } finally {
      sincronizacion = null;
    }
  })();
  return sincronizacion;
}

// Primero baja lo cambiado (y aparta lo que choca), luego sube la cola menos lo que choca. Si mientras espera a la
// red se sale o se cierra la sesión, lo que llega ya no es de este editor y se deja.
// La sesión `n` sigue siendo la abierta (no se ha salido ni cerrado la sesión mientras se esperaba a la red).
const vigente = n => nube === n && !!n?.sb;

// Reparte filas que llegan: aplica lo que no choca y aparta los choques. Devuelve si ha cambiado el editor.
async function recibir(n, remotas) {
  const r = repartir(remotas, n);
  n.visto = r.visto;
  if (r.aplicar.length) ed = aplicarFilas(ed, r.aplicar);
  if (r.choques.length) {
    n.choques = [...n.choques.filter(c => !r.choques.some(x => clave(x) === clave(c))), ...r.choques];
    // Una compañera que entró después de abrir el editor: se piden otra vez los nombres para el aviso.
    if (r.choques.some(c => !n.nombres[c.cambiado_por])) n.nombres = await nombresDe(n.sb, n.clinica);
  }
  return r.aplicar.length > 0;
}

async function sincronizarUnaVez() {
  const n = nube, sigue = () => vigente(n);
  if (!sigue()) return;
  let cambio = false;
  try {
    const remotas = await traer(n.sb, n.clinica, desde(n.visto));
    if (!sigue()) return;
    if (await recibir(n, remotas)) cambio = true;
    if (!sigue()) return;
    const choca = f => n.choques.some(c => clave(c) === clave(f));
    const pendientes = Object.values(n.cola).filter(f => !choca(f));
    if (pendientes.length) {
      const { hechas, rechazadas } = await subir(n.sb, n.clinica, pendientes, n.visto);
      if (!sigue()) return;
      const ok = new Set(hechas.map(clave));
      n.cola = quitarSubidas(n.cola, pendientes.filter(f => ok.has(clave(f))));
      for (const h of hechas) n.visto[clave(h)] = h.cambiado;
      // Lo que alguien cambió entre bajar y subir no se ha pisado: llega como cualquier cambio. Si no choca (era
      // mío o igual), se vuelve a subir ya con lo visto al día.
      if (rechazadas.length) {
        await recibir(n, rechazadas);
        if (!sigue()) return;
        if (rechazadas.some(f => !choca(f))) otraVez = true;
      }
    }
    n.error = null;
    n.fallos = 0;
  } catch (e) {
    if (!sigue()) return;
    n.error = e;
    // Quitada del equipo, traer() da [] sin error y solo falla subir: sin esto la cola crece hasta recargar.
    if (e?.code === "42501" || /No eres de esta/.test(e?.message) || (n.fallos = (n.fallos ?? 0) + 1) >= 3) sigoEnElEquipo(n);
  }
  guardarCopiaNube();
  if (cambio) repintar(); else pintarGuardado();
  avisarChoques();
}

// Si ya no es del equipo (o es de otro), conectar() lo dice y la lleva a «Tengo un código». Sin red, nada.
async function sigoEnElEquipo(n) {
  n.fallos = 0;
  let c;
  try { c = await clinicaDe(n.sb, n.yo); } catch { return; }
  if (vigente(n) && c?.id !== n.clinica) conectar();
}

// Avisa de los choques una sola vez cada vez que llegan otros nuevos (no en cada sincronización): con un campo
// enfocado, un aviso con «Revisar» (el diálogo le quitaría el foco) y, si no lo usa, el diálogo en la primera
// sincronización sin campo enfocado; si no, el diálogo, o lo actualiza si ya está abierto.
let choquesAvisados = "", choquesEnAviso = "";
const firmaChoques = () => nube.choques.map(c => `${clave(c)}@${c.cambiado}`).sort().join("|");
function avisarChoques() {
  const firma = firmaChoques();
  if (!firma) { choquesAvisados = choquesEnAviso = ""; return; }
  if (firma === choquesAvisados) return;
  const abierto = !capa.hidden && dlg.querySelector('[data-a="choqueMia"]');
  if (!capa.hidden && !abierto) return;   // otro diálogo abierto: se reintenta en la siguiente
  if (!abierto && document.activeElement?.matches("input, textarea, select")) {
    if (firma !== choquesEnAviso) aviso("Alguien del equipo ha cambiado lo mismo que tú.", { t: "Revisar", a: "choqueRevisar" });
    choquesEnAviso = firma;
    return;
  }
  choquesAvisados = firma;
  mostrarChoques();
}

// Repinta sin quitarle a la fisio el campo en el que escribe (cambios de compañeras mientras edita).
function repintar() {
  const a = document.activeElement, d = a?.dataset ?? {};
  const sel = a?.id ? `#${CSS.escape(a.id)}`
    : d.c ? `[data-c="${d.c}"]${["b", "j", "i", "k", "id"].filter(k => d[k] !== undefined).map(k => `[data-${k}="${d[k]}"]`).join("")}` : null;
  const [ini, fin] = [a?.selectionStart, a?.selectionEnd];
  pintar();
  const b = sel && document.querySelector(sel);
  if (!b) return;
  b.focus();
  try { b.setSelectionRange(ini, fin); } catch {}
}

// Qué es una fila, para el aviso de choque.
function queEs(f) {
  const local = f.tipo === "ficha" ? bib()[f.id] : f.tipo === "borrador" ? ed.borradores[f.id] : null;
  const d = f.datos ?? local ?? {};
  if (f.tipo === "ficha") return `el ejercicio «${nombreFicha({ n: d.n ?? bib()[f.id]?.n ?? "" })}»`;   // de base: sin n si no lo cambió
  if (f.tipo === "pauta") return `la pauta «${d.t ?? ""}»`;
  if (f.tipo === "borrador") return `el plan sin generar de ${d.cli ?? "un cliente"}`;
  if (f.tipo === "cliente") return `el cliente ${d.cli ?? ""}`;
  return `el plan de ${d.cli ?? "un cliente"} (plan ${f.id.split(":")[1]})`;
}

// Una compañera ha guardado algo que tengo cambiado sin subir: se queda una de las dos versiones, no se mezclan.
function mostrarChoques() {
  const cs = nube.choques;
  const quien = [...new Set(cs.map(c => nube.nombres[c.cambiado_por] ?? "Alguien del equipo"))].join(" y ");
  abrirDialogo(`<h3>${esc(quien)} ha cambiado lo mismo que tú</h3>
    <p>Mientras lo editabas, ha guardado:</p>
    <ul>${cs.map(c => `<li>${esc(queEs(c))}${c.borrado ? " (lo ha quitado)" : ""}</li>`).join("")}</ul>
    <p>Solo puede quedar una versión.</p>
    <div class="btns"><button class="btn" data-a="choqueSuya">Ver su versión</button>
    <button class="btn alt" data-a="choqueMia">Seguir con la mía</button></div>`);
  dlg.querySelector('[data-a="choqueMia"]').focus();   // lo seguro: «Ver su versión» tira lo propio
}
A.choqueRevisar = () => { $("aviso").textContent = ""; choquesAvisados = firmaChoques(); mostrarChoques(); };
A.choqueSuya = () => {
  ed = aplicarFilas(ed, nube.choques);
  nube.cola = Object.fromEntries(Object.entries(nube.cola).filter(([k]) => !nube.choques.some(c => clave(c) === k)));
  nube.choques = [];
  cerrarDialogo();
  guardarCopiaNube();
  repintar();
};
A.choqueMia = () => {
  nube.choques = [];
  cerrarDialogo();
  sincronizar();
};

// Código de invitación del enlace (#codigo=…: el fragmento no llega al servidor ni a sus logs; se acepta también el
// ?codigo=… de los enlaces de antes): se lee una vez y se quita de la barra de direcciones, dejando lo demás del fragmento.
const enHash = new URLSearchParams(location.hash.slice(1));
let codigoUrl = (enHash.get("codigo") ?? new URLSearchParams(location.search).get("codigo") ?? "").trim().slice(0, 40);
if (codigoUrl) {
  enHash.delete("codigo");
  history.replaceState(null, "", location.pathname + (String(enHash) ? `#${enHash}` : ""));
}

const SESION_CERRADA = "La sesión se ha cerrado. Vuelve a entrar: tus cambios siguen guardados en este navegador.";

// La copia de la nube en este navegador, o null si no hay o no se puede leer (entonces se baja entera al conectar).
// Una de antes de las zonas y los apellidos sale migrada (en la nube se queda como está hasta que se cambie).
function leerCopiaNube() {
  try {
    const c = JSON.parse(localStorage.getItem(CLAVE_NUBE));
    validarEditor(c.editor);
    const editor = migrarEditor(c.editor);
    return { ...c, editor, cola: colaConDatos(c.cola ?? {}, editor) };
  } catch {
    return null;
  }
}

// Con sesión, entra en su clínica: con la copia de este navegador si es de la misma fisio y clínica; si no, la baja
// entera. Sin sesión, pantalla de entrar; sin clínica (o si la han quitado), la de entrar con código.
async function conectar() {
  let sesion = null, error = null;
  try { ({ data: { session: sesion }, error } = await sb.auth.getSession()); } catch (e) { error = e; }
  if (!sesion) {
    // Sin red, una sesión caducada no se puede renovar, pero sigue ahí: con la copia de la fisio se sigue trabajando
    // y supabase-js la renueva cuando vuelve la conexión.
    if (nube?.yo && error?.name === "AuthRetryableFetchError") return abrirNube();
    // Con el enlace de una invitación (#codigo=…) y sin cuenta en este navegador, se abre «Crear cuenta» con el código.
    return nube || !codigoUrl ? mostrarAcceso("entrar", nube ? SESION_CERRADA : "") : mostrarAcceso("crear", "", { codigo: codigoUrl });
  }
  const yo = sesion.user.id;
  let c;
  try {
    c = await clinicaDe(sb, yo);
  } catch {
    // Sin conexión: con la copia de esta fisio se sigue trabajando (la cola se sube al volver la conexión).
    return nube?.yo === yo ? abrirNube() : mostrarAcceso("sinred");
  }
  if (!c) {
    // La han quitado del equipo: lo sin subir ya no se puede subir y se tira con la copia (se le dice). Su nombre de
    // antes, ya escrito para entrar en otro.
    if (nube?.yo !== yo) return mostrarAcceso("codigo", "", { codigo: codigoUrl });
    const n = Object.keys(nube.cola).length, nombre = nube.nombres[yo] ?? "";
    const perdidos = n ? ` ${n === 1 ? "Un cambio tuyo no se había subido y se ha perdido." : `${n} cambios tuyos no se habían subido y se han perdido.`}` : "";
    const msg = `Ya no eres de ${nube.nombreClinica}. Si es un error, pide un código nuevo a quien administra el equipo.${perdidos}`;
    olvidarNube();
    return mostrarAcceso("codigo", msg, { codigo: codigoUrl, nombre, quitada: true });
  }
  codigoUrl = "";
  if (nube?.yo !== yo || nube.clinica !== c.id) {
    if (Object.keys(nube?.cola ?? {}).length) return preguntarCola(nube.yo === yo);
    vaciarEditor();
    nube = { yo, clinica: c.id, nombres: {}, visto: {}, cola: {}, choques: [], error: null };
  }
  nube.nombreClinica = c.nombre;
  nube.rol = c.rol;
  nube.correo = sesion.user.email;   // «Tu cuenta» en Equipo y la contraseña al eliminarla
  await abrirNube();
}

// Se entra con otra cuenta (u otro equipo) y este navegador guarda cambios sin subir de la copia anterior: entrar los
// tiraría. Detrás del diálogo queda «Entrar» (cerrarlo sin elegir no tira nada). Por defecto, volver con la de antes.
// Con la misma cuenta en otro equipo no hay vuelta: el editor entra siempre en su primer equipo (clinicaDe), así que
// esos cambios ya no se pueden subir; «Volver» solo los deja guardados en este navegador.
function preguntarCola(mismaCuenta) {
  const n = Object.keys(nube.cola).length, uno = n === 1;
  const de = mismaCuenta ? `${esc(nube.nombreClinica ?? "otro equipo")}` : "otra cuenta";
  const porque = mismaCuenta ? ` y ya no se ${uno ? "puede" : "pueden"} subir desde esta cuenta` : "";
  mostrarAcceso("entrar");
  abrirDialogo(`<h3>Hay cambios sin subir de ${de}</h3>
    <p>Este navegador guarda ${plural(n, "cambio", "cambios")} de ${de} que no se ${uno ? "ha" : "han"} subido a la nube${porque}. Si entras ahora, se ${uno ? "pierde" : "pierden"}.</p>
    <div class="btns"><button class="btn" data-a="colaVolver"${mismaCuenta ? " data-misma" : ""}>${mismaCuenta ? "Volver" : "Volver y entrar con la de antes"}</button>
    <button class="btn peligro" data-a="colaTirar">Entrar y ${uno ? "perderlo" : "perderlos"}</button></div>`);
}
A.colaVolver = async b => {
  const misma = "misma" in b.dataset, uno = Object.keys(nube?.cola ?? {}).length === 1;
  try { await sb?.auth.signOut({ scope: "local" }); } catch {}
  mostrarAcceso("entrar", misma ? (uno ? "Tu cambio sigue guardado en este navegador. Si entras, se pierde." : "Tus cambios siguen guardados en este navegador. Si entras, se pierden.")
    : "Entra con la cuenta de antes para subir tus cambios: siguen guardados en este navegador.");
};
A.colaTirar = () => { cerrarDialogo(); olvidarNube(); conectar(); };

let escuchando = false;
async function abrirNube() {
  nube.sb = sb;
  v.acceso = null;
  pintar();
  if (!escuchando) {
    escuchando = true;
    setInterval(sincronizar, CADA);
    // Al volver a la pestaña, y al ocultarla o cerrarla (sin esperar al margen) si hay algo sin subir.
    const subirSiHay = () => { if (Object.keys(nube?.cola ?? {}).length) sincronizar(); };
    document.addEventListener("visibilitychange", () => (document.hidden ? subirSiHay() : sincronizar()));
    addEventListener("pagehide", subirSiHay);
    addEventListener("online", sincronizar);
    addEventListener("offline", pintarGuardado);
    // Dos pestañas del editor se pisan la copia de este navegador y, con la misma cuenta, la nube no ve choque
    // (punto 17): aviso fijo en las dos mientras sigan abiertas (revisión de Iris). Cada pestaña dice «hola» al abrir
    // y «adios» al cerrar; las demás contestan «aqui». Otro equipo con la misma cuenta no se ve desde aquí (límite
    // conocido), y una pestaña que se cuelga no dice «adios»: el aviso sigue hasta recargar.
    if ("BroadcastChannel" in window) {
      const canal = new BroadcastChannel("eguneedit"), id = crypto.randomUUID();
      const decir = t => canal.postMessage({ t, id });
      canal.onmessage = ({ data: { t, id: otra } }) => {
        const antes = otrasPestanas.size;
        if (t === "adios") otrasPestanas.delete(otra); else otrasPestanas.add(otra);
        if (t === "hola") decir("aqui");
        if (otrasPestanas.size !== antes) repintar();
      };
      decir("hola");
      addEventListener("pagehide", () => decir("adios"));
      // Al volver de la caché del navegador, los «adios» de mientras se perdieron: las que sigan contestan «aqui».
      addEventListener("pageshow", ev => { if (ev.persisted) { otrasPestanas.clear(); repintar(); decir("hola"); } });
    }
  }
  const n = nube;
  nombresDe(sb, n.clinica).then(x => { if (!vigente(n)) return; n.nombres = x; repintar(); }, () => {});
  await sincronizar();
  ofrecerLocal();
}

// Sin sesión no se sincroniza; la copia y la cola de la nube se quedan para cuando la misma fisio vuelva a entrar.
function mostrarAcceso(modo, msg = "", datos = {}) {
  if (nube) nube.sb = null;
  v.acceso = { modo, msg, ...datos };
  cerrarDialogo();
  pintar();
  raiz.querySelector("input, button.btn")?.focus();
}

function vaciarEditor() {
  ed = editorVacio();
  v.pant = "bib";
  v.sel = v.cli = v.prov = null;
}
function olvidarNube() {
  nube = null;
  vaciarEditor();
  try { localStorage.removeItem(CLAVE_NUBE); } catch {}
}

// ---------- Entrar ----------
// Correo y contraseña. La cuenta se crea con el código de invitación de la clínica (sin confirmar el correo: el
// acceso lo da el código). Modos: entrar · crear · codigo (cuenta sin clínica) · sinred (no se pudo abrir la clínica)
// y, para la contraseña olvidada (maqueta de Iris, A2-A5): olvido · enviado · nueva · caducado. `hecho`: un aviso
// que no es un error («Tu cuenta se ha eliminado»).

function pantAcceso() {
  const { modo, msg, hecho = "", quitada = false, nombre = "", codigo = "", correo: escrito = "" } = v.acceso;
  const campo = (id, etiqueta, attrs) => `<div class="f"><label for="${id}">${etiqueta}</label><input class="inp" id="${id}" ${attrs}></div>`;
  const correo = campo("a-correo", "Correo", `type="email" autocomplete="username" required value="${esc(escrito)}"`);
  const contrasena = nueva => campo("a-clave", "Contraseña", `type="password" required ${nueva ? 'minlength="10" autocomplete="new-password"' : 'autocomplete="current-password"'}`);
  const tuNombre = campo("a-nombre", "Tu nombre", `autocomplete="name" maxlength="${TOPES.nombre}" required value="${esc(nombre)}"`)
    + '<p class="note">Así te verá el resto del equipo.</p>';
  const cod = campo("a-codigo", "Código del equipo", `autocomplete="off" spellcheck="false" required placeholder="p. ej. K7Q-4MZ-P2X" value="${esc(codigo)}"`);
  const error = `<p class="warn" id="a-error" role="alert" ${msg ? "" : "hidden"}>${esc(msg)}</p>`;
  const lnk = (a, t, m = "") => `<button type="button" class="lnk" data-a="${a}" ${m && `data-m="${m}"`}>${t}</button>`;
  const volver = `<button type="button" class="btn alt" data-a="acceso" data-m="entrar">Volver a Entrar</button>`;
  const para = `<b>${esc(escrito)}</b>`;
  const formas = {
    entrar: `<h2>Entrar</h2>${hecho ? `<p role="status">${esc(hecho)}</p>` : ""}${error}${correo}${contrasena(false)}<div class="btns"><button class="btn">Entrar</button></div>
      <p class="note">¿Primera vez? ${lnk("acceso", "Crear cuenta", "crear")} con el código de tu equipo.</p>
      <p class="note">${lnk("olvido", "He olvidado la contraseña")}</p>`,
    crear: `<h2>Crear cuenta</h2>${error}${tuNombre}${correo}${contrasena(true)}<p class="note">Al menos 10 caracteres, con letras y números.</p>${cod}
      <div class="btns"><button class="btn">Crear cuenta</button></div>
      <p class="note">¿Ya tienes cuenta? ${lnk("acceso", "Entrar", "entrar")}</p>`,
    codigo: `<h2>Entrar en un equipo</h2>${error}
      <p>${quitada ? "Escribe el código que te den para entrar en otro equipo." : "Tu cuenta aún no es de ningún equipo. Escribe el código que te dieron."}</p>${tuNombre}${cod}
      <div class="btns"><button class="btn">Entrar en el equipo</button></div>
      <p class="note">${lnk("salir", "Salir")}</p>`,
    sinred: `<h2>No se ha podido abrir el equipo</h2><p>Comprueba la conexión y vuelve a intentarlo.</p>
      <div class="btns"><button type="button" class="btn" data-a="reintentar">Reintentar</button>
      <button type="button" class="btn alt" data-a="salir">Salir</button></div>`,
    olvido: `<h2>Contraseña olvidada</h2>${error}
      <p>Escribe el correo de tu cuenta y te mandamos un enlace para poner una nueva.</p>${correo}
      <div class="btns"><button class="btn">Mandar enlace</button></div>
      <p class="note">${lnk("acceso", "Volver a Entrar", "entrar")}</p>`,
    // Sale igual aunque no haya cuenta con ese correo (Supabase no lo dice).
    enviado: `<h2>Mira tu correo</h2>${error}
      <p>Si hay una cuenta con ${para}, te llegará un enlace para poner una contraseña nueva. Mira también en spam.</p>
      <p class="note">El enlace sirve una vez y caduca en 1 hora.</p>
      <div class="btns">${volver}</div>
      <p class="note">¿No llega? ${lnk("reenviarEnlace", "Mandarlo otra vez")}</p>`,
    nueva: `<h2>Contraseña nueva</h2>${error}<p>Para ${para}.</p>
      <div class="f"><label for="a-clave">Contraseña nueva</label><div class="clave">
        <input class="inp" id="a-clave" type="password" required minlength="10" autocomplete="new-password">
        <button type="button" class="btn alt sm" data-a="verClave" aria-pressed="false">Mostrar</button></div></div>
      ${campo("a-clave2", "Repite la contraseña", 'type="password" required autocomplete="new-password"')}
      <p class="note">Al menos 10 caracteres, con letras y números.</p>
      <div class="btns"><button class="btn">Guardar y entrar</button></div>`,
    caducado: `<h2>Este enlace ya no vale</h2><p>Caduca a la hora o al usarlo una vez. Pide otro.</p>
      <div class="btns"><button type="button" class="btn" data-a="acceso" data-m="olvido">Pedir otro enlace</button>${volver}</div>`,
  };
  return `<main class="entrada"><div class="brand">EguneEdit</div>
    <form class="form" id="form-acceso" data-m="${modo}">${formas[modo]}</form></main>`;
}

A.acceso = b => mostrarAcceso(b.dataset.m, "", b.dataset.m === "crear" ? { codigo: codigoUrl } : {});
A.reintentar = () => conectar();
// El correo pasa de Entrar si ya se había escrito.
A.olvido = () => mostrarAcceso("olvido", "", { correo: $("a-correo")?.value.trim() ?? "" });
// Enseña u oculta a la vez la contraseña y su repetición (A4).
A.verClave = b => {
  const ver = $("a-clave").type === "password";
  for (const i of [$("a-clave"), $("a-clave2")]) if (i) i.type = ver ? "text" : "password";
  b.textContent = ver ? "Ocultar" : "Mostrar";
  b.setAttribute("aria-pressed", ver);
};

// Manda el enlace para poner una contraseña nueva; devuelve el error que se enseña, o nada. Vuelve al editor
// (`redirectTo`, que tiene que estar en Redirect URLs de Supabase), donde sale «Contraseña nueva».
async function mandarEnlace(correo) {
  const { error } = await sb.auth.resetPasswordForEmail(correo, { redirectTo: new URL("./", location.href).href });
  if (error?.code === "over_email_send_rate_limit") return "Espera un minuto antes de pedir otro enlace.";
  if (error) return ERRORES_CUENTA[error.code] ?? errorDeRed(error);
}
A.reenviarEnlace = async b => {   // «Mandarlo otra vez» (A3); A.reenviar es el del plan, en Mis planes
  b.disabled = true;
  let mal;
  try { mal = await mandarEnlace(v.acceso.correo); } catch (e) { mal = errorDeRed(e); }
  b.disabled = false;
  if (!mal) return aviso("Enlace mandado otra vez");
  ponerError("a-error", mal);
};
const ponerError = (id, texto) => { $(id).textContent = texto; $(id).hidden = false; };

// Al abrir el editor con el enlace del correo: supabase-js ya ha entrado con él (sesión de recuperación). Sin
// sesión, o con un enlace caducado o ya usado, «Este enlace ya no vale» (si ya había sesión, entra en el editor).
async function abrirRecuperacion() {
  let sesion = null;
  try { ({ data: { session: sesion } } = await sb.auth.getSession()); } catch {}
  history.replaceState(null, "", location.pathname + location.search);
  if (sesion && recuperacion === "nueva") mostrarAcceso("nueva", "", { correo: sesion.user.email });
  else if (sesion) conectar();   // un enlace viejo con la sesión abierta en este navegador: entra sin más
  else mostrarAcceso("caducado");
}

const errorDeRed = e => (!navigator.onLine ? "Sin conexión. Comprueba la red y vuelve a intentarlo."
  : e?.code === "over_request_rate_limit" ? "Demasiados intentos. Espera unos minutos."
  : "No se ha podido conectar. Vuelve a intentarlo en un momento.");
const ERRORES_CUENTA = {
  user_already_exists: "Ya hay una cuenta con ese correo: entra con ella.",
  email_exists: "Ya hay una cuenta con ese correo: entra con ella.",
  email_address_invalid: "Ese correo no es válido.",
};
// Contraseña débil: Supabase dice por qué (`reasons`); lo que pide está en la nota de «Crear cuenta».
const POR_QUE_DEBIL = {
  length: "Es demasiado corta: usa al menos 10 caracteres.",
  characters: "Usa letras y números.",
  pwned: "Esa contraseña ha salido en filtraciones de internet. Elige otra.",
};
const contrasenaDebil = e => (e.reasons ?? []).map(r => POR_QUE_DEBIL[r]).filter(Boolean).join(" ")
  || "Esa contraseña no vale: usa al menos 10 caracteres, con letras y números.";

// Entra en la clínica del código; si no se puede, devuelve el error que se enseña.
async function unirseCon(codigo, nombre) {
  try {
    await unirme(sb, codigo, nombre);
  } catch (e) {
    return e.code === "EG001" ? "Código no válido o caducado. Pide uno nuevo a quien administra tu equipo." : errorDeRed(e);
  }
}

// Cada modo devuelve el error que se enseña, o nada si ha ido bien (entonces se entra en la clínica).
const ACCESO = {
  async entrar(d) {
    const { error } = await sb.auth.signInWithPassword({ email: d.correo, password: d.clave });
    if (error) return error.code === "invalid_credentials" ? "Correo o contraseña incorrectos." : errorDeRed(error);
  },
  async crear(d) {
    const { data, error } = await sb.auth.signUp({ email: d.correo, password: d.clave });
    if (error?.code === "weak_password") return contrasenaDebil(error);
    if (error) return ERRORES_CUENTA[error.code] ?? errorDeRed(error);
    if (!data.session) return "La cuenta está creada, pero no se ha podido entrar. Prueba a entrar con ella.";
    // La cuenta ya existe: si el código falla, se sigue en «Entrar en una clínica» con lo escrito.
    const mal = await unirseCon(d.codigo, d.nombre);
    if (mal) mostrarAcceso("codigo", `${mal} Tu cuenta ya está creada.`, d);
    return mal && null;
  },
  codigo: d => unirseCon(d.codigo, d.nombre),
  async olvido(d) {
    const mal = await mandarEnlace(d.correo);
    if (mal) return mal;
    mostrarAcceso("enviado", "", { correo: d.correo });
    return null;
  },
  async nueva(d) {
    const { error } = await sb.auth.updateUser({ password: d.clave });
    if (error?.code === "weak_password") return contrasenaDebil(error);
    if (error?.code === "same_password") return "Tiene que ser distinta de la que tenías.";
    // La sesión del enlace ha caducado (supabase-js convierte session_not_found en este error).
    if (error?.name === "AuthSessionMissingError") { mostrarAcceso("caducado"); return null; }
    if (error) return errorDeRed(error);
    await conectar();
    aviso("Contraseña cambiada");
    return null;
  },
};

document.addEventListener("submit", async ev => {
  if (ev.target.id !== "form-acceso") return;
  ev.preventDefault();
  const form = ev.target, boton = form.querySelector("button.btn");
  const d = { correo: $("a-correo")?.value.trim(), clave: $("a-clave")?.value, nombre: $("a-nombre")?.value.trim(), codigo: $("a-codigo")?.value.trim() };
  let mal;
  // `required` deja pasar un nombre de solo espacios.
  const noCoinciden = form.dataset.m === "nueva" && d.clave !== $("a-clave2").value;
  if (d.nombre === "") mal = "Escribe tu nombre: es el que verá el resto del equipo.";
  else if (noCoinciden) mal = "Las dos contraseñas no coinciden. Escríbela igual en los dos campos.";
  else {
    boton.disabled = true;
    try { mal = await ACCESO[form.dataset.m](d); } catch (e) { mal = errorDeRed(e); }
  }
  if (mal === null) return;   // ya se ha cambiado de pantalla
  if (mal) {
    boton.disabled = false;
    ponerError("a-error", mal);
    if (form.dataset.m === "nueva") {
      // Si no coinciden, la que está mal es la repetición (Iris): ahí va el foco.
      const [malo, bueno] = noCoinciden ? ["a-clave2", "a-clave"] : ["a-clave", "a-clave2"];
      $(malo).setAttribute("aria-invalid", "true");
      $(bueno).removeAttribute("aria-invalid");
      if (noCoinciden) $(malo).focus();
    }
    return;
  }
  await conectar();
});

// Una sesión que se cierra sola (caducada, o «Salir» en otra pestaña): pantalla de entrar.
sb?.auth.onAuthStateChange(evento => {
  if (evento === "SIGNED_OUT" && nube?.sb)
    setTimeout(() => mostrarAcceso("entrar", SESION_CERRADA), 0);
});

// Salir borra la copia de la nube de este navegador (en un PC compartido, la siguiente no ve nada). Antes intenta
// subir la cola y, si no puede, avisa: lo que no se ha subido se pierde.
A.salir = async b => {
  b.disabled = true;
  if (nube?.sb && (Object.keys(nube.cola).length || sincronizacion)) await sincronizar();
  const n = nube ? Object.keys(nube.cola).length : 0;
  b.disabled = false;
  if (!n) return salir();
  abrirDialogo(`<h3>Hay cambios sin subir</h3>
    <p>${nube.choques.length
      ? "Tienes cambios que chocan con los de alguien del equipo y aún no has decidido cuál se queda."
      : `${plural(n, "cambio no se ha", "cambios no se han")} podido guardar en la nube. Comprueba la conexión y vuelve a intentarlo.`}
    Si sales ahora, se pierden.</p>
    <div class="btns"><button class="btn" data-a="cerrar">Quedarme</button>
    <button class="btn peligro" data-a="salirSi">Salir igualmente</button></div>`);
};
A.salirSi = () => salir();
async function salir() {
  olvidarNube();
  try { await sb?.auth.signOut({ scope: "local" }); } catch {}
  mostrarAcceso("entrar");
}

// ---------- Clínica ----------
// Compañeras y, para la admin, códigos de invitación y quitar a alguien. v.clin: { miembros, codigos } o { error };
// null mientras se carga.

const fechaTs = ts => formatear(new Date(ts));

async function cargarClinica() {
  try {
    const [m, c] = await Promise.all([miembros(sb, nube.clinica), nube.rol === "admin" ? codigos(sb, nube.clinica) : []]);
    v.clin = { miembros: m, codigos: c };
    nube.nombres = nombresDeMiembros(m);
  } catch {
    v.clin = { error: true };
  }
  if (v.pant === "clinica" && !v.acceso) repintar();
}

function pantClinica() {
  const admin = nube.rol === "admin", c = v.clin, local = leerLocal();
  // Revisión de Iris: los caducados al final, atenuados y con «Borrar» («Anular» uno que ya no vale suena raro).
  const ahora = new Date().toISOString(), caducado = x => x.caduca < ahora;
  const cods = () => [...c.codigos.filter(x => !caducado(x)), ...c.codigos.filter(caducado)].map(x => `<div class="cod${caducado(x) ? " caducado" : ""}"><code>${esc(x.codigo)}</code>
      <span class="note">${caducado(x) ? "caducado" : `sin usar · caduca el ${fechaTs(x.caduca)}`}</span>
      <button class="btn alt sm" data-a="anular" data-cod="${esc(x.codigo)}" ${caducado(x) ? "data-caducado" : ""}>${caducado(x) ? "Borrar" : "Anular"}</button></div>`).join("");
  const cuerpo = !c ? '<p class="note">Cargando…</p>'
    : c.error ? `<p class="warn">No se ha podido cargar el equipo. Comprueba la conexión.</p>
      <div class="btns"><button class="btn alt sm" data-a="ir" data-p="clinica">Reintentar</button></div>`
    : `<div class="tw fisios"><table class="mp"><thead><tr><th>Miembro</th><th>Rol</th><th>Desde</th><th><span class="vh">Acciones</span></th></tr></thead><tbody>
      ${c.miembros.map(m => `<tr><td><b>${esc(m.nombre)}</b>${m.usuario === nube.yo ? ' <span class="tag">· tú</span>' : ""}</td>
        <td>${m.rol === "admin" ? "Admin" : "Miembro"}</td><td>${fechaTs(m.alta)}</td>
        <td class="a">${admin && m.usuario !== nube.yo ? botonesMiembro(m) : ""}</td></tr>`).join("")}
      </tbody></table></div>
      ${admin ? `<h3 class="blk">Invitar a alguien</h3>
        <div class="cods"><p class="note">Se lo pasas en persona o por WhatsApp y con él crea su cuenta. Sirve una vez y caduca a los 7 días.</p>
        <div class="btns"><button class="btn sm" data-a="invitar">Crear código</button></div>${cods()}</div>`
        : '<p class="note" style="margin-top:8px">Solo quien administra el equipo invita a otras personas.</p>'}
      ${tuCuenta('<h3 class="blk">Tu cuenta</h3>')}`;
  return `<div class="ph"><div><h2>Equipo · ${esc(nube.nombreClinica)}</h2>
      <p class="note">Todo el equipo ve y edita los mismos ejercicios, pautas y planes.</p></div></div>
    ${cuerpo}
    ${local ? `<h3 class="blk">Datos de este navegador</h3>
      <div class="banner local"><span>Este navegador tiene ${resumenEditor(local)} de antes de entrar con tu cuenta.</span>
      <button class="btn sm" data-a="subirLocal">Subir al equipo</button></div>` : ""}`;
}

A.invitar = async b => {
  b.disabled = true;
  let cod;
  try { cod = await invitar(sb, nube.clinica); } catch (e) {
    b.disabled = false;
    return aviso(e.code === "EG006" ? "Hay demasiados códigos sin usar. Anula alguno antes de crear otro."
      : "No se ha podido crear el código. Comprueba la conexión.");
  }
  // El enlace abre el editor con el código ya puesto (ver «Entrar»).
  const url = new URL("./", location.href), caduca = new Date();
  url.hash = `codigo=${encodeURIComponent(cod)}`;
  caduca.setDate(caduca.getDate() + 7);
  const texto = `Únete al equipo en el editor de planes: ${url}\nCódigo: ${cod} (caduca el ${formatear(caduca)})`;
  abrirDialogo(`<h3>Invitar al equipo</h3><p class="codigo">${esc(cod)}</p>
    <div class="f"><p class="note">Enlace:</p><div class="link">${esc(url)}</div></div>
    <p>Pásaselo en persona o por WhatsApp: con él crea su cuenta en el editor. Sirve una vez y caduca el ${formatear(caduca)} (a los 7 días).</p>
    <div class="btns">${navigator.share ? `<button class="btn" data-a="compartirCodigo" data-texto="${esc(texto)}">Compartir</button>` : ""}
    <button class="btn${navigator.share ? " alt" : ""}" data-a="copiarCodigo" data-texto="${esc(texto)}">Copiar</button>
    <button class="btn alt" data-a="cerrar">Cerrar</button></div>`);
  cargarClinica();
};
A.copiarCodigo = async b => {
  try { await navigator.clipboard.writeText(b.dataset.texto); aviso("Invitación copiada"); } catch { aviso("No se ha podido copiar: cópiala a mano."); }
};
A.compartirCodigo = async b => {
  // Solo text (ya lleva el enlace): con url aparte, WhatsApp lo repite.
  try { await navigator.share({ title: "Editor de planes", text: b.dataset.texto }); } catch {}
};
A.anular = async b => {
  b.disabled = true;
  try { await anular(sb, b.dataset.cod); aviso(`Código ${b.dataset.cod} ${"caducado" in b.dataset ? "borrado" : "anulado"}`); } catch { b.disabled = false; return aviso("No se ha podido anular. Comprueba la conexión."); }
  cargarClinica();
};
// Lo que la admin puede hacer con otra persona del equipo (PC y móvil).
export const botonesMiembro = m => (m.rol === "admin" ? "" : `<button class="btn alt sm" data-a="hacerAdmin" data-u="${m.usuario}">Hacer admin</button> `)
  + `<button class="btn alt sm" data-a="quitar" data-u="${m.usuario}">Quitar</button>`;
// Hacer admin a otra persona (Basti, 2026-12-16: para que la única admin pueda irse). Desde el editor no se deshace:
// se dice antes.
const miembroDe = u => v.clin.miembros.find(x => x.usuario === u);
A.hacerAdmin = b => {
  const m = miembroDe(b.dataset.u);
  abrirDialogo(`<h3>¿Hacer admin a ${esc(m.nombre)}?</h3>
    <p>Podrá invitar y quitar a otras personas del equipo, también a ti. Desde el editor no se puede deshacer.</p>
    <div class="btns"><button class="btn alt" data-a="cerrar">Cancelar</button>
    <button class="btn" data-a="hacerAdminSi" data-u="${m.usuario}">Hacer admin</button></div>`);
};
A.hacerAdminSi = async b => {
  const nombre = miembroDe(b.dataset.u)?.nombre;
  b.disabled = true;
  try { await hacerAdmin(sb, nube.clinica, b.dataset.u); } catch (e) {
    b.disabled = false;
    return aviso(e.code === "EG005" ? `${nombre} ya no es del equipo.` : "No se ha podido hacer. Comprueba la conexión.");
  }
  cerrarDialogo();
  aviso(`${nombre} ya es admin`);
  cargarClinica();
};
A.quitar = b => {
  const m = miembroDe(b.dataset.u);
  abrirDialogo(`<h3>¿Quitar a ${esc(m.nombre)}?</h3>
    <p>Deja de ver y editar los datos del equipo al momento. Lo que ha hecho se queda, y sus clientes pasan a «sin asignar».</p>
    <p class="note">Para que vuelva, crea un código nuevo.</p>
    <div class="btns"><button class="btn alt" data-a="cerrar">Cancelar</button>
    <button class="btn peligro" data-a="quitarSi" data-u="${m.usuario}">Quitar</button></div>`);
};
A.quitarSi = async b => {
  const nombre = miembroDe(b.dataset.u)?.nombre;
  b.disabled = true;
  // EG005: ya no estaba (otra admin la ha quitado antes): como si se hubiera hecho.
  try { await quitar(sb, nube.clinica, b.dataset.u); } catch (e) {
    if (e.code !== "EG005") { b.disabled = false; return aviso("No se ha podido quitar. Comprueba la conexión."); }
  }
  // Lo mismo aquí: si no, un cambio sin subir de uno de sus clientes (la nube lo da por mío) le devolvería el `pro`.
  const suyos = clientesDePro(ed, b.dataset.u);
  if (suyos.length) guardar(pasarClientes(ed, suyos, undefined));
  cerrarDialogo();
  aviso(`${nombre} ya no es del equipo`);
  cargarClinica();
};

// ---------- Eliminar mi cuenta (maqueta de Iris, cuenta/ B1-B5) ----------
// Al final de Equipo, no junto a «Salir». Qué diálogo sale lo decide el editor con los miembros que ya tiene; quien
// manda es eliminar_mi_cuenta (supabase/esquema.sql). `cabecera`: el título del bloque (h3 en el PC, m-grp en el móvil).
const tuCuenta = cabecera => `${cabecera}<div class="tucuenta">${nube.correo ? `<span>Entras con <b>${esc(nube.correo)}</b></span>` : ""}
  <button class="btn peligro sm" data-a="eliminarCuenta">Eliminar mi cuenta</button></div>`;

const campoClave = `<p class="warn" id="b-error" role="alert" hidden></p>
  <div class="f"><label for="b-clave">Tu contraseña</label><input class="inp" id="b-clave" type="password" autocomplete="current-password"></div>`;
const botonesB = (texto, ...extra) => `<div class="btns"><button class="btn alt" data-a="cerrar">Cancelar</button>
  <button class="btn peligro" data-a="eliminarSi" ${extra.join(" ")}>${texto}</button></div>`;

const otrasMiembros = () => v.clin.miembros.filter(m => m.usuario !== nube.yo);
A.eliminarCuenta = () => {
  const otras = otrasMiembros();
  if (!otras.length) return abrirDialogo(`<h3>¿Eliminar tu cuenta y el equipo?</h3>
    <p>Eres la única persona de <b>${esc(nube.nombreClinica)}</b>, así que se borra también el equipo${loQueTiene()}. No se puede deshacer.</p>
    <p class="note"><button type="button" class="lnk" data-a="descargarCopia">Descargar antes una copia del equipo</button></p>
    ${campoClave}${botonesB("Eliminar cuenta y equipo")}`);
  if (nube.rol === "admin" && !otras.some(m => m.rol === "admin")) return dialogoUnicaAdmin(otras.length);
  dialogoEliminar();
};
// « con sus 84 ejercicios, 12 pautas, 37 planes y 21 clientes» (B4), sin lo que está a cero; los clientes, también los
// que solo tienen borrador.
function loQueTiene() {
  const n = [ejerciciosPropios(ed), ed.pautas.length, ed.planes.length, clientesConocidos("todos").length];
  const partes = [["ejercicio", "ejercicios"], ["pauta", "pautas"], ["plan", "planes"], ["cliente", "clientes"]]
    .map(([uno, varios], i) => n[i] && plural(n[i], uno, varios)).filter(Boolean);
  return partes.length ? ` con sus ${unir(partes)}` : "";
}
function dialogoUnicaAdmin(n) {
  abrirDialogo(`<h3>Antes, alguien más tiene que administrar el equipo</h3>
    <p>Solo tú administras <b>${esc(nube.nombreClinica)}</b> y hay ${plural(n, "persona más", "personas más")}. Sin nadie que lo administre, no se podría invitar ni quitar a nadie.</p>
    <p>En la lista del equipo, pulsa «Hacer admin» junto a quien vaya a administrarlo, y luego vuelve a «Eliminar mi cuenta».</p>
    <div class="btns"><button class="btn" data-a="cerrar">Entendido</button></div>`);
}
// B2 (con clientes suyos: ofrece pasarlos antes) o B2c (sin clientes suyos). `pasados`: el aviso de después de pasarlos.
function dialogoEliminar(pasados = "") {
  const n = clientesDePro(ed, nube.yo).length, otras = otrasMiembros();
  const correo = `<b>${esc(nube.correo ?? "")}</b>`, una = otras.length === 1 ? otras[0] : null;
  abrirDialogo(`<h3>¿Eliminar tu cuenta?</h3>
    ${pasados ? `<div class="pasar" role="status"><p>${pasados}</p></div>` : ""}
    ${n ? `<p>Dejarás de poder entrar con ${correo} y <b>se ${n === 1 ? "borra tu cliente" : `borran tus ${n} clientes`}</b>, con sus planes y borradores. No se puede deshacer.</p>
      <div class="pasar"><p>Si alguien del equipo va a seguir con ${n === 1 ? "él" : "ellos"}, ${n === 1 ? "pásaselo" : "pásaselos"} antes:</p>
        <div class="fila">${una ? "" : `<select class="inp" id="b-a" aria-label="Pasar tus clientes a">${otras.map(m => `<option value="${m.usuario}">${esc(m.nombre)}</option>`).join("")}</select>`}
        <button type="button" class="btn alt" data-a="pasarMios" ${una ? `data-u="${una.usuario}"` : ""}>${n === 1 ? "Pasarlo" : `Pasar los ${n}`}${una ? ` a ${esc(una.nombre)}` : ""}</button></div></div>
      <p class="note">Los ejercicios, las pautas y los clientes sin asignar son del equipo y se quedan.</p>`
    : `<p>Dejarás de poder entrar con ${correo}. Los ejercicios, las pautas y los clientes son del equipo y se quedan.</p>`}
    ${campoClave}${botonesB(n ? "Eliminar cuenta y clientes" : "Eliminar mi cuenta")}`);
}
A.pasarMios = b => {
  const u = b.dataset.u ?? $("b-a").value, ids = clientesDePro(ed, nube.yo);
  guardar(pasarClientes(ed, ids, u));
  const quien = `<b>${esc(miembroDe(u)?.nombre ?? "")}</b>`;
  dialogoEliminar(ids.length === 1 ? `Tu cliente es ahora de ${quien}.` : `Tus ${ids.length} clientes son ahora de ${quien}.`);
};

A.eliminarSi = async b => {
  const clave = $("b-clave").value;
  const mal = texto => {
    ponerError("b-error", texto);
    $("b-clave").setAttribute("aria-invalid", "true");
    b.disabled = false;
  };
  if (!clave) return mal("Escribe tu contraseña.");
  b.disabled = true;
  // Antes, lo que falta por subir: un «Pasar» que no ha llegado a la nube se borraría con la cuenta.
  if (Object.keys(nube.cola).length || sincronizacion) await sincronizar();
  if (nube.choques.length) return mal("Tienes cambios que chocan con los de alguien del equipo: decide antes cuál se queda.");
  if (Object.keys(nube.cola).length) return mal("No se han podido subir tus últimos cambios. Comprueba la conexión y vuelve a intentarlo.");
  try {
    const { error } = await sb.auth.signInWithPassword({ email: nube.correo, password: clave });
    if (error) return mal(error.code === "invalid_credentials" ? "Contraseña incorrecta." : errorDeRed(error));
    await eliminarMiCuenta(sb);
  } catch (e) {
    // Otra persona ha dejado de administrar mientras tanto: el SQL no deja.
    if (e.code === "EG002") return dialogoUnicaAdmin(v.clin.miembros.length - 1);
    return mal(errorDeRed(e));
  }
  olvidarNube();
  try { await sb.auth.signOut({ scope: "local" }); } catch {}
  mostrarAcceso("entrar", "", { hecho: "Tu cuenta se ha eliminado." });
};

// ---------- Subir a la clínica lo de este navegador o una copia ----------

// Lo que el editor guardaba en este navegador antes de las cuentas, o null si no hay nada. Si no se puede leer, se
// deja donde está (no se pierde) y no se ofrece.
function leerLocal() {
  try {
    const e = JSON.parse(localStorage.getItem(CLAVE));
    validarEditor(e);
    const algo = e.planes.length || e.clientes.length || e.pautas.length || Object.keys(e.biblioteca).length || Object.keys(e.borradores).length;
    return algo ? e : null;
  } catch {
    return null;
  }
}

// Añade a la clínica un editor (el de este navegador o una copia) sin quitar ni cambiar nada de lo que hay. Los ids
// de sus fichas los da la clínica (ver idsAlSubir), así que pide conexión. Devuelve si se ha guardado. Lo de antes
// de las zonas y los apellidos sube migrado.
async function subirEditor(antes) {
  const origen = migrarEditor(antes);
  const ids = Object.keys(origen.biblioteca).filter(id => !esBase(id));   // los de base tienen el mismo id en todas
  const pedir = n => reservarFichas(sb, nube.clinica, n);
  let mapa = {};
  try {
    if (ids.length) {
      const [primero] = await pedir(1), r = idsAlSubir(ids, primero);
      if (r.conservar) await pedir(r.gastar);
      else {
        const nuevos = [primero, ...await pedir(r.faltan)];
        mapa = Object.fromEntries(ids.map((id, i) => [id, nuevos[i]]));
      }
    }
  } catch {
    aviso("Para subir al equipo hace falta conexión. Inténtalo en un momento.");
    return false;
  }
  guardar(juntar(ed, cambiarIds(origen, mapa)));
  repintar();
  return true;
}

// Ya subido, lo de este navegador se aparta (no se borra) para que no se ofrezca otra vez.
A.subirLocal = async b => {
  const local = leerLocal();
  if (!local) return cerrarDialogo();
  b.disabled = true;
  if (!await subirEditor(local)) { b.disabled = false; return; }
  try { localStorage.setItem(`${CLAVE}-subido-${Date.now()}`, localStorage.getItem(CLAVE)); } catch {}
  try { localStorage.removeItem(CLAVE); } catch {}
  cerrarDialogo();
  repintar();
  aviso(`Subido al equipo: ${resumenEditor(local)}`);
};

// Al entrar, una vez por sesión del navegador: si hay datos de antes de las cuentas, se ofrece subirlos.
const OFRECIDO = `${CLAVE}-ofrecido`;
function ofrecerLocal() {
  const local = leerLocal();
  if (!local || !capa.hidden) return;
  try {
    if (sessionStorage.getItem(OFRECIDO)) return;
    sessionStorage.setItem(OFRECIDO, "1");
  } catch {}
  abrirDialogo(`<h3>Este navegador tiene datos del editor</h3>
    <p>Hay ${resumenEditor(local)} guardados aquí de antes de entrar con tu cuenta. ¿Los subo a ${esc(nube.nombreClinica)}?</p>
    <p class="note">Se añaden a lo que ya tiene el equipo: no se borra nada. También puedes subirlos más tarde desde «Equipo».</p>
    <div class="btns"><button class="btn" data-a="subirLocal">Subir al equipo</button>
    <button class="btn alt" data-a="cerrar">Ahora no</button></div>`);
}

// ---------- Inicio ----------

// Lo que usa el editor del móvil (movil.js), que pinta otras pantallas sobre los mismos datos y acciones.
export { segVerPro, ed, bib, seVe, ocultar, notaBase, fichasOcultas, hayIgual, v, A, C, esc, hoy, isoDe, deIso, guardar, aviso, abrirDialogo, cerrarDialogo, clientesConocidos, abrirCliente,
  empezar, urlDe, cortoDe, abrirVista, MAX_ENLACE, pintar, diaNuevo, entradaDe, planDelBorrador, nube, fichaNueva, cambiarFicha,
  notaVideo, conPautas, textoCopia, cargarClinica, planParaGenerar, editar, SEMANAS, fecha, formatear, diasDesde, nombreFicha,
  mando, otrasPro, nombreDePro, susCosas, tuCuenta, textoGuardado, borradorDe, borrador, guardarBorrador };
iniciarMovil();
MOVIL.addEventListener("change", () => { cerrarDialogo(); pintar(); });

navigator.storage?.persist?.();   // que el navegador no borre la copia de la nube por falta de espacio
const copiaNube = leerCopiaNube();
if (copiaNube?.yo) {
  // Con la copia se abre también sin conexión; se enseña cuando conectar() ha comprobado la sesión y la clínica.
  nube = { error: null, sb: null, ...Object.fromEntries(GUARDA.map(k => [k, copiaNube[k]])) };
  nube.choques ??= [];
  ed = copiaNube.editor;
}
pintar();
if (recuperacion) abrirRecuperacion(); else conectar();
