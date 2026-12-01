// Editor de la fisio. Pantallas de la maqueta de Iris: F1-F4 (escritorio). La lógica sin pantallas está en nucleo.js.
import { ErrorPlan, TOPES, DESCANSO, editorVacio, validarEditor, nuevaFicha, borradorNuevo, ultimoPlan, revisarDesde,
  fijarPeso, generarPlan, guardarGenerado, aEnlace, cifrar, aCorto, exportarPlan, exportarEditor, leerArchivo, nuevoId, alternativas,
  idYouTube, normal, largo } from "../app/nucleo.js";
import { SUPABASE_URL, SUPABASE_CLAVE } from "./config.js";
import { clave, filasCambiadas, aplicarFilas, encolar, quitarSubidas, repartir, desde, idsAlSubir, cambiarIds, juntar } from "./nube.js";
import { clinicaDe, nombresDe, nombresDeMiembros, traer, subir, idFicha, guardarEnlace, unirme, miembros, codigos, invitar, anular, quitar } from "./red.js";

// Lo que el editor guardaba en este navegador antes de las cuentas: ya solo se lee para subirlo a la clínica.
const CLAVE = "plan-entreno-editor";
// Categoría solo del editor: filtra F1 y da el registro por defecto (Basti, 2026-11-19).
const CATS = { mov: "Movilidad", fue: "Fuerza", core: "Core", car: "Cardio" };
const REG_DE_CAT = { mov: "chk", car: "t", fue: "srp", core: "srp" };
const REGS = { srp: "Series × reps + peso", t: "Tiempo", chk: "Casilla (hecho)" };
// Bloques con los que empieza un día nuevo (Basti, 2026-11-19: los de la maqueta).
const BLOQUES = [{ n: "Movilidad" }, { n: "Cardio", elegir: true }, { n: "Fuerza" }, { n: "Core" }];
const CAT_DE_BLOQUE = { movilidad: "mov", cardio: "car", fuerza: "fue", core: "core" };

const $ = id => document.getElementById(id);
const raiz = $("ed"), capa = $("capa"), dlg = capa.querySelector(".dlg");

const sb = window.supabase?.createClient(SUPABASE_URL, SUPABASE_CLAVE);
let nube = null;   // el editor es el de la clínica de la fisio que ha entrado (ver «Nube», abajo)
let ed = editorVacio();
// Pantalla abierta: bib (F1) · plan (F2) · gen (F3) · planes (F4) · pautas · clinica. sel: ficha abierta en F1;
// cli: cliente del borrador abierto en F2; dia: pestaña del día. acceso: { modo, msg } mientras no se ha entrado
// (ver «Entrar»); null, el editor. clin: compañeras y códigos de la pantalla Clínica.
const v = { pant: "bib", sel: null, cat: "", buscar: "", cli: null, dia: 0, acceso: null, clin: null };

// ---------- Utilidades ----------

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const isoDe = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const hoy = () => isoDe(new Date());
const deIso = iso => { const [a, m, d] = iso.split("-").map(Number); return new Date(a, m - 1, d); };
const formatoFecha = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", year: "numeric" });
const formatear = d => formatoFecha.format(d).replace(".", "");
const fecha = iso => formatear(deIso(iso));
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
// Campo numérico entero: vacío o no numérico = sin valor.
const entero = c => (c.value === "" || Number.isNaN(Number(c.value)) ? undefined : Math.round(Number(c.value)));
const porNombre = (a, b) => a[1].n.localeCompare(b[1].n, "es");
const nombreFicha = f => f.n.trim() || "Sin nombre";


// boton: { t: texto, a: acción (data-a) }, p. ej. «Deshacer»; con botón dura más. En táctil va por encima de la barra
// fija del plan, para no tapar «Generar enlace» (revisión de Iris).
let tAviso;
function aviso(texto, boton) {
  const a = $("aviso");
  a.innerHTML = `<span class="txt">${esc(texto)}</span>` + (boton ? ` <button class="lnk" data-a="${boton.a}">${boton.t}</button>` : "");
  a.hidden = false;
  colocarAviso();
  clearTimeout(tAviso);
  tAviso = setTimeout(() => (a.hidden = true), boton ? 8000 : 4000);
}
// Desde donde empieza la barra, no desde su alto: si el plan no llena la pantalla, la barra no está abajo. Por eso
// también al desplazarse mientras se ve.
function colocarAviso() {
  const a = $("aviso"), barra = tactil() && document.querySelector(".bar-b");
  a.style.bottom = barra ? `${Math.max(20, innerHeight - barra.getBoundingClientRect().top + 12)}px` : "";
}
addEventListener("scroll", () => { if (!$("aviso").hidden) colocarAviso(); }, { passive: true });

// clase: la del diálogo además de «dlg» (p. ej. «pick», el panel de añadir ejercicios).
function abrirDialogo(html, clase = "") {
  dlg.className = `dlg ${clase}`.trim();
  dlg.innerHTML = html;
  // Nombre del diálogo para el lector: su título o, en las confirmaciones, la pregunta.
  const titulo = dlg.querySelector("h3, p");
  if (titulo) { titulo.id = "dlg-t"; dlg.setAttribute("aria-labelledby", "dlg-t"); } else dlg.removeAttribute("aria-labelledby");
  if (capa.hidden) volverA = document.activeElement;
  capa.hidden = false;
  raiz.inert = true;   // lo de detrás, fuera del teclado y del lector
  dlg.querySelector("input,button")?.focus();
}
let volverA = null;   // lo que tenía el foco al abrir el diálogo
function cerrarDialogo() {
  if (capa.hidden) return;
  capa.hidden = true;
  raiz.inert = false;
  if (volverA?.isConnected) volverA.focus();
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

const NAV = [["bib", "Biblioteca"], ["plan", "Nuevo plan"], ["planes", "Mis planes"], ["pautas", "Pautas guardadas"], ["clinica", "Equipo"]];

function pintar() {
  if (v.acceso) { raiz.innerHTML = pantAcceso(); return; }
  // Aún comprobando la sesión (sin sb hasta abrirNube): la copia de este navegador no se enseña hasta saber quién es
  // (PC compartido).
  if (!nube?.sb) { raiz.innerHTML = ""; return; }
  const pantallas = { bib: pantBiblioteca, plan: pantPlan, gen: pantGenerar, planes: pantPlanes, pautas: pantPautas, clinica: pantClinica };
  const activa = v.pant === "gen" ? "plan" : v.pant;
  const scrollLista = $("items")?.scrollTop;   // la lista de la biblioteca no vuelve arriba al repintar
  raiz.innerHTML = `<nav class="side" aria-label="Editor">
      <div class="brand">EguneEdit<small>${esc(nube.nombreClinica)}</small></div>
      ${NAV.map(([p, t]) => `<button class="nav" data-a="ir" data-p="${p}" ${p === activa ? 'aria-current="page"' : ""}>${t}</button>`).join("")}
      <div class="grow"></div>
      <button class="copia${copiaVieja() ? " vieja" : ""}" data-a="copia"><b>Copia del equipo</b>${textoCopia()}</button>
      <div class="yo"><span>${esc(nube.nombres[nube.yo] ?? "")}</span><button class="lnk" data-a="salir">Salir</button></div>
    </nav>
    <main class="pane">${pantallas[v.pant]()}</main>`;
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
  v.pant = b.dataset.p;
  if (v.pant === "plan") v.cli = null;   // «Nuevo plan» empieza por elegir cliente
  if (v.pant === "clinica") { v.clin = null; cargarClinica(); }
  pintar();
  scrollTo(0, 0);
};

// ---------- F1 · Biblioteca ----------

const fichasVivas = () => Object.entries(ed.biblioteca).filter(([, f]) => !f.archivada).sort(porNombre);
const coincide = (f, texto) => normal(f.n).includes(normal(texto));
const miniatura = f => `<span class="thumb${f.vid ? " v" : ""}" aria-hidden="true">${f.vid ? "▶" : f.reg === "chk" ? "✓" : "—"}</span>`;

function pantBiblioteca() {
  const vivas = fichasVivas();
  if (!ed.biblioteca[v.sel] || ed.biblioteca[v.sel].archivada) v.sel = vivas[0]?.[0] ?? null;
  const items = vivas.map(([id, f]) => `<button class="li" data-a="ver" data-id="${id}" data-cat="${f.cat ?? ""}"
      data-n="${esc(normal(f.n))}" ${id === v.sel ? 'aria-current="true"' : ""}>
      ${miniatura(f)}
      <span class="nm${f.n.trim() ? "" : " vacio"}">${esc(nombreFicha(f))}</span><span class="tag">${CATS[f.cat] ?? ""}</span></button>`).join("");
  return `<div class="ph"><h2>Biblioteca · ${vivas.length} ${vivas.length === 1 ? "ejercicio" : "ejercicios"}</h2>
      <button class="btn" data-a="fichaNueva">+ Ejercicio</button></div>
    <div class="two">
      <div class="list">
        <input class="inp search" id="buscar-bib" type="search" placeholder="Buscar ejercicio…" aria-label="Buscar ejercicio" data-c="buscarBib" value="${esc(v.buscar)}">
        <div class="fil">${chipsCat("filtro", v.cat)}</div>
        <div id="items">${items || '<p class="vacia">Aún no hay ejercicios. Añade el primero con «+ Ejercicio».</p>'}</div>
      </div>
      ${v.sel ? formFicha(v.sel) : ""}
    </div>`;
}

// Chips de categoría para filtrar («Todos» y las de CATS): los de la biblioteca y los del panel de añadir.
const chipsCat = (accion, actual) => [["", "Todos"], ...Object.entries(CATS)].map(([c, t]) =>
  `<button class="chip" data-a="${accion}" data-cat="${c}" aria-pressed="${actual === c}">${t}</button>`).join("");

// Filtro y buscador sin repintar (el buscador no pierde el foco). pintar() lo aplica al repintar.
function filtrarLista() {
  for (const li of document.querySelectorAll("#items .li"))
    li.hidden = !((!v.cat || li.dataset.cat === v.cat) && li.dataset.n.includes(normal(v.buscar)));
}
C.buscarBib = c => { v.buscar = c.value; filtrarLista(); };
A.filtro = b => {
  v.cat = b.dataset.cat;
  for (const x of document.querySelectorAll(".fil .chip")) x.setAttribute("aria-pressed", x === b);
  filtrarLista();
};
A.ver = b => {
  v.sel = b.dataset.id;
  pintar();
  // Por debajo de 700 px la ficha va bajo la lista: se baja hasta ella.
  if (matchMedia("(max-width:699px)").matches) document.querySelector(".form")?.scrollIntoView({ block: "start" });
};

function formFicha(id) {
  const f = ed.biblioteca[id], def = f.def ?? {};
  const alt = (f.alt ?? []).filter(a => ed.biblioteca[a]);
  const opciones = fichasVivas().filter(([a]) => a !== id && !alt.includes(a));
  return `<div class="form">
      <div class="f"><label for="f-n">Nombre</label><input class="inp" id="f-n" data-c="fn" value="${esc(f.n)}" placeholder="Sentadilla"></div>
      <div class="g2">
        <div class="f"><span class="lbl">Categoría</span><div class="chips">${Object.entries(CATS).map(([c, t]) =>
          `<button class="chip" data-a="fcat" data-v="${c}" aria-pressed="${f.cat === c}">${t}</button>`).join("")}</div></div>
        <div class="f"><span class="lbl">Cómo se registra</span><div class="chips">${Object.entries(REGS).map(([r, t]) =>
          `<button class="chip" data-a="freg" data-v="${r}" aria-pressed="${f.reg === r}">${t}</button>`).join("")}</div></div>
      </div>
      <div class="f"><label for="f-vid">Vídeo de YouTube</label><input class="inp" id="f-vid" data-c="fvid" value="${esc(f.vid)}" placeholder="https://youtu.be/…">
        <p class="note" id="f-vid-ok">${notaVideo(f.vid)}</p></div>
      <div class="f"><label for="f-nota">Indicaciones</label><textarea class="inp" id="f-nota" data-c="fnota" placeholder="Pies a la anchura de la cadera…">${esc(f.nota)}</textarea>
        ${contador("c-fnota", f.nota, TOPES.nota)}</div>
      <div class="f"><span class="lbl">Alternativas (mismos músculos)</span><div class="chips">
        ${alt.map(a => `<button class="chip" data-a="faltQuitar" data-v="${a}" aria-label="Quitar ${esc(nombreFicha(ed.biblioteca[a]))}">${esc(nombreFicha(ed.biblioteca[a]))}<span class="x" aria-hidden="true">×</span></button>`).join("")}
        ${opciones.length ? `<select class="inp" id="f-alt" data-c="falt" aria-label="Añadir alternativa" style="width:auto"><option value="">+ Añadir</option>
          ${opciones.map(([a, x]) => `<option value="${a}">${esc(nombreFicha(x))}</option>`).join("")}</select>` : ""}</div></div>
      <div class="f"><span class="lbl">Valores por defecto al añadirlo a un plan</span><div class="g3">
        <div class="f"><label for="f-ds">Series</label><input class="inp" id="f-ds" type="number" min="1" max="${TOPES.series}" data-c="fdef" data-k="series" value="${def.series ?? ""}" placeholder="${f.reg === "srp" ? 3 : ""}"></div>
        ${f.reg === "t"
          ? `<div class="f"><label for="f-dd">Duración</label><input class="inp" id="f-dd" data-c="fdef" data-k="desc" value="${esc(def.desc)}" placeholder="8 min"></div>`
          : `<div class="f"><label for="f-dr">Reps</label><input class="inp" id="f-dr" data-c="fdef" data-k="reps" value="${esc(def.reps)}" placeholder="${f.reg === "srp" ? 10 : ""}"></div>`}
        <div class="f"><label for="f-des">Descanso (s)</label><input class="inp" id="f-des" type="number" min="0" step="5" data-c="fdef" data-k="des" value="${def.des ?? ""}" placeholder="${DESCANSO}"></div>
      </div></div>
      <p class="note">Los cambios en la ficha le llegan a cada cliente con el siguiente plan que le envíes. Borrar un ejercicio no libera su id: el historial de los clientes no se mezcla.</p>
      <div class="btns"><button class="btn peligro sm" data-a="fichaBorrar">Borrar ejercicio</button></div>
    </div>`;
}

const notaVideo = vid => (!vid ? "El cliente lo ve dentro de la app cuando tiene conexión. Sin conexión, el resto del ejercicio funciona igual."
  : idYouTube(vid) ? '<span class="okc">Vídeo de YouTube reconocido.</span>'
  : '<span class="warn">No parece un enlace de YouTube: el cliente lo abrirá fuera de la app.</span>');

// Cambia la ficha abierta y guarda. repintar: para cambios que mueven la pantalla (no al escribir).
function cambiarFicha(cambio, repintar) {
  const f = { ...ed.biblioteca[v.sel], ...cambio };
  for (const k of Object.keys(f)) if (f[k] === undefined || f[k] === "") delete f[k];
  f.n ??= "";
  guardar({ ...ed, biblioteca: { ...ed.biblioteca, [v.sel]: f } });
  if (repintar) pintar();
}

A.fichaNueva = async b => {
  const cat = v.cat || "fue";
  const r = await fichaNueva({ n: "", cat, reg: REG_DE_CAT[cat] }, b);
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
  if (nm) { nm.textContent = nombreFicha(ed.biblioteca[v.sel]); nm.classList.toggle("vacio", !c.value.trim()); }
};
C.fvid = c => {
  cambiarFicha({ vid: c.value.trim() });
  $("f-vid-ok").innerHTML = notaVideo(c.value.trim());
};
C.fnota = c => { cambiarFicha({ nota: c.value }); actualizarContador("c-fnota", c.value, TOPES.nota); };
// Elegir categoría pone su registro por defecto (se puede cambiar después).
A.fcat = b => cambiarFicha({ cat: b.dataset.v, reg: REG_DE_CAT[b.dataset.v] }, true);
A.freg = b => cambiarFicha({ reg: b.dataset.v }, true);
C.falt = c => {
  if (!c.value) return;
  cambiarFicha({ alt: [...(ed.biblioteca[v.sel].alt ?? []), c.value] }, true);
};
A.faltQuitar = b => {
  const alt = ed.biblioteca[v.sel].alt.filter(a => a !== b.dataset.v);
  cambiarFicha({ alt: alt.length ? alt : undefined }, true);
};
C.fdef = c => {
  const k = c.dataset.k, def = { ...ed.biblioteca[v.sel].def };
  const valor = c.type === "number" ? entero(c) : c.value.trim() || undefined;
  if (valor === undefined) delete def[k]; else def[k] = valor;
  cambiarFicha({ def: Object.keys(def).length ? def : undefined });
};
A.fichaBorrar = () => abrirDialogo(`<h3>¿Borrar «${esc(nombreFicha(ed.biblioteca[v.sel]))}»?</h3>
  <p>Sale de la biblioteca y del buscador. Los planes ya enviados no cambian y su id no se vuelve a usar.</p>
  <div class="btns"><button class="btn alt" data-a="cerrar">Cancelar</button><button class="btn peligro" data-a="fichaBorrarSi">Borrar</button></div>`);
A.fichaBorrarSi = () => {
  cerrarDialogo();
  const n = nombreFicha(ed.biblioteca[v.sel]);
  cambiarFicha({ archivada: true }, true);
  aviso(`«${n}» borrado de la biblioteca`);
};

// ---------- F2 · Plan del cliente ----------

// Clientes conocidos: los de planes generados y los que solo tienen borrador.
const clientesConocidos = () => [...ed.clientes,
  ...Object.entries(ed.borradores).filter(([id]) => !ed.clientes.some(c => c.id === id)).map(([id, b]) => ({ id, cli: b.cli }))];

const borrador = () => ed.borradores[v.cli];
function guardarBorrador(b, repintar) {
  guardar({ ...ed, borradores: { ...ed.borradores, [v.cli]: b } });
  if (repintar) pintar();
}

function pantPlan() {
  if (!borrador()) return pantClienteNuevo();
  const b = borrador(), anterior = ultimoPlan(ed, v.cli);
  if (v.dia >= b.dias.length) v.dia = Math.max(0, b.dias.length - 1);
  const d = b.dias[v.dia];
  return `<div class="ph"><div><h2>Plan de ${esc(b.cli.trim() || "cliente nuevo")}</h2>
      <p class="note">Revisión ${b.rev}${anterior ? ` · parte de la del ${fecha(anterior.fecha)}` : ""}</p></div></div>
    <div class="cab">
      <div class="f"><label for="p-cli">Cliente (nombre completo)</label><input class="inp" id="p-cli" data-c="pcli" value="${esc(b.cli)}">
        ${contador("c-pcli", b.cli, TOPES.nombre)}</div>
      <div class="f"><label for="p-rev">Revisar en</label>${selectRevisar(b.revisar)}</div>
    </div>
    <div class="daytabs">${b.dias.map((x, i) =>
      `<button data-a="dia" data-i="${i}" aria-current="${i === v.dia}">${esc(x.n || `Día ${i + 1}`)}</button>`).join("")}
      ${b.dias.length < TOPES.dias ? '<button class="add" data-a="diaNuevo">+ Día</button>' : ""}</div>
    <div class="pgrid"><div>${d ? pintarDia(b, d) : '<p class="note">Añade el primer día con «+ Día».</p>'}</div>
    <aside class="plado"><h3 class="blk">Pautas del plan</h3>
    ${pintarPautasPlan(b)}
    <h3 class="blk">Nota para el cliente</h3>
    <div class="f"><textarea class="inp" id="p-nota" data-c="pnota" aria-label="Nota para el cliente" placeholder="Si algo duele, para y escríbeme.">${esc(b.nota)}</textarea>
      <p class="note">${contador("c-pnota", b.nota, TOPES.nota)} · Dato de salud: va dentro del enlace.</p></div></aside></div>
    <div class="bar-b"><span class="note" id="guardado">${textoGuardado()}</span>
      <div class="btns"><button class="btn alt" data-a="vistaPrevia">Vista previa en móvil</button>
      <button class="btn" data-a="generar">Generar enlace</button></div></div>`;
}

function pantClienteNuevo() {
  const enCurso = Object.entries(ed.borradores);
  return `<div class="ph"><h2>Nuevo plan</h2></div>
    <form class="form nuevo" id="form-cli">
      <div class="f"><label for="n-cli">Cliente (nombre completo)</label><input class="inp" id="n-cli" maxlength="${TOPES.nombre * 2}" placeholder="Nombre y apellidos" required></div>
      <p class="note">Solo el nombre: sin teléfono ni correo. Si ya tiene planes, «Mis planes» → «Revisar» parte del último.</p>
      <div class="btns"><button class="btn">Empezar el plan</button></div>
    </form>
    ${enCurso.length ? `<div class="enCurso"><h3 class="blk">Planes sin terminar</h3>
      ${enCurso.map(([id, x]) => `<button class="li" data-a="abrirBorrador" data-id="${id}"><span class="nm">${esc(x.cli.trim() || "Sin nombre")}</span><span class="tag">rev. ${x.rev}</span></button>`).join("")}</div>` : ""}`;
}

document.addEventListener("submit", ev => {
  if (ev.target.id !== "form-cli") return;
  ev.preventDefault();
  const nombre = $("n-cli").value.trim();
  if (!nombre) return;
  // Aviso de nombre repetido (Basti): misma comparación que nombreRepetido del núcleo.
  const mismo = clientesConocidos().find(c => normal(c.cli) === normal(nombre));
  if (!mismo) return empezar(nombre);
  abrirDialogo(`<h3>Ya tienes un cliente «${esc(mismo.cli)}»</h3>
    <p>¿Es la misma persona? Si es otra, se guarda aparte; para distinguirlas, añade un apellido o una inicial.</p>
    <div class="btns"><button class="btn" data-a="esMismo" data-id="${mismo.id}">Es la misma</button>
    <button class="btn alt" data-a="esOtro" data-n="${esc(nombre)}">Es otra</button>
    <button class="btn alt" data-a="cerrar">Cancelar</button></div>`);
});
A.esOtro = b => { cerrarDialogo(); empezar(b.dataset.n); };

function empezar(nombre) {
  const id = nuevoId(), b = borradorNuevo(id, nombre);
  b.dias = [diaNuevo(0)];
  v.cli = id;
  v.dia = 0;
  guardarBorrador(b, true);
}

// Abre el borrador del cliente; si no tiene, uno nuevo a partir de su último plan.
function abrirCliente(id) {
  v.cli = id;
  v.dia = 0;
  v.pant = "plan";
  if (!ed.borradores[id]) guardarBorrador(revisarDesde(ultimoPlan(ed, id)));
  pintar();
  scrollTo(0, 0);
}
A.esMismo = b => { cerrarDialogo(); abrirCliente(b.dataset.id); };
A.abrirBorrador = b => abrirCliente(b.dataset.id);

const diaNuevo = i => ({ n: `Día ${String.fromCharCode(65 + i)}`, bloques: BLOQUES.map(x => ({ ...x, ej: [] })) });

const SEMANAS = [2, 4, 6, 8];
function selectRevisar(revisar) {
  const fechaDe = n => { const d = new Date(); d.setDate(d.getDate() + 7 * n); return isoDe(d); };
  const propias = SEMANAS.map(n => [fechaDe(n), `${n} semanas (${fecha(fechaDe(n))})`]);
  const otra = revisar && !propias.some(([f]) => f === revisar) ? [[revisar, `el ${fecha(revisar)}${revisar < hoy() ? " (vencida)" : ""}`]] : [];
  return `<select class="inp" id="p-rev" data-c="previsar"><option value="">Sin fecha</option>
    ${[...otra, ...propias].map(([f, t]) => `<option value="${f}" ${f === revisar ? "selected" : ""}>${t}</option>`).join("")}</select>`;
}

C.pcli = c => {
  guardarBorrador({ ...borrador(), cli: c.value });
  actualizarContador("c-pcli", c.value, TOPES.nombre);
  document.querySelector(".ph h2").textContent = `Plan de ${c.value.trim() || "cliente nuevo"}`;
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

A.dia = b => { v.dia = Number(b.dataset.i); pintar(); };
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
// duración; un bloque solo de casillas no lleva columnas (nombre y nota). Anchos de la revisión táctil de Iris: la
// tabla cabe en una tablet en vertical (800 px).
const COLS = [
  ["series", "Series", 60, ["srp", "t"]], ["desc", "Duración", 80, ["t"]], ["reps", "Reps", 64, ["srp"]],
  ["peso", "Peso (kg)", 76, ["srp"]], ["des", "Descanso (s)", 80, ["srp", "t"]], ["esf", "Esfuerzo", 72, ["srp", "t"]],
];
function columnasDe(ej) {
  const regs = new Set(ej.map(e => ed.biblioteca[e.id]?.reg ?? "srp"));
  return COLS.filter(([, , , r]) => r.some(g => regs.has(g)));
}

function pintarBloque(b, x, bi, nBloques, total, colsDia) {
  const cols = columnasDe(x.ej).length ? colsDia : [];
  // Lleno: el botón lo dice en vez de quedarse sin responder.
  const lleno = total >= TOPES.ejercicios, max = `Máximo ${TOPES.ejercicios} ejercicios por día`;
  const filas = x.ej.map((e, j) => filaEjercicio(b, e, bi, j, x.ej.length, cols)).join("");
  return `<section class="bloque" aria-label="Bloque ${esc(x.n)}">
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

function filaEjercicio(b, e, bi, j, n, cols) {
  const f = ed.biblioteca[e.id] ?? { n: "Ejercicio que ya no está", reg: "srp" };
  const nm = esc(nombreFicha(f)), alt = alternativas(ed.biblioteca, f);
  const no = '<span class="nd" aria-hidden="true">·</span>';   // columna que no va con este ejercicio
  const vacio = 'placeholder="—"';
  const campo = {
    series: () => celda(e, "series", bi, j, `type="number" min="1" max="${TOPES.series}" ${vacio}`, `Series de ${nm}`),
    desc: () => celda(e, "desc", bi, j, vacio, `Duración de ${nm}`),
    reps: () => celda(e, "reps", bi, j, vacio, `Reps de ${nm}`),
    peso: () => `<input class="inp c" type="number" min="0" step="0.5" data-c="peso" data-id="${e.id}" value="${b.pesos[e.id]?.kg ?? ""}" ${vacio} aria-label="Peso inicial de ${nm} (kg)">`,
    des: () => celda(e, "des", bi, j, `type="number" min="0" step="5" ${vacio} title="Vacío: ${DESCANSO} s"`, `Descanso de ${nm} (s)`),
    esf: () => celda(e, "esf", bi, j, `type="number" min="1" max="10" ${vacio}`, `Esfuerzo de ${nm}`),
  };
  return `<tr>
    <td class="mv"><button class="ico asa" data-b="${bi}" data-j="${j}" ${n === 1 ? "disabled" : ""} aria-label="Mover ${nm}: arrastra, o flechas arriba y abajo" title="Arrastra para mover">⠿</button></td>
    <td class="nm"><b>${nm}</b>${f.archivada ? ' <small class="warn">borrado de la biblioteca</small>' : ""}
      ${alt.length ? `<small>alternativa: ${alt.map(a => esc(nombreFicha(ed.biblioteca[a]))).join(", ")}</small>` : ""}
      ${celda(e, "nota", bi, j, 'placeholder="Nota para este día (opcional)"', `Nota de ${nm}`, "inp")}</td>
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
// al puntero dentro de su bloque y el orden se guarda al soltar. Con el teclado, flechas sobre el asa.
function moverEj(bi, desde, hasta) {
  if (hasta === desde) return pintar();
  editar(b => mover(bloquesDelDia(b)[bi].ej, desde, hasta - desde), true);
}
document.addEventListener("pointerdown", ev => {
  const asa = ev.target.closest(".asa");
  if (!asa || asa.disabled || ev.button > 0) return;
  ev.preventDefault();
  // Escucha en el documento: mover la fila en el DOM suelta la captura del puntero.
  const fila = asa.closest("tr"), tbody = fila.parentElement, bi = Number(asa.dataset.b), desde = Number(asa.dataset.j);
  fila.classList.add("arrastrando");
  const seguir = e => {
    if (e.pointerId !== ev.pointerId) return;
    // Antes de la primera fila cuya mitad queda por debajo del puntero; si no hay, al final.
    const sig = [...tbody.children].find(o => {
      if (o === fila) return false;
      const r = o.getBoundingClientRect();
      return e.clientY < r.top + r.height / 2;
    });
    if (sig !== fila.nextElementSibling) tbody.insertBefore(fila, sig ?? null);
    if (e.clientY < 60) scrollBy(0, -12); else if (e.clientY > innerHeight - 60) scrollBy(0, 12);
  };
  const soltar = e => {
    if (e.pointerId !== ev.pointerId) return;
    document.removeEventListener("pointermove", seguir);
    document.removeEventListener("pointerup", soltar);
    document.removeEventListener("pointercancel", soltar);
    fila.classList.remove("arrastrando");
    if (e.type === "pointercancel") return pintar();
    moverEj(bi, desde, [...tbody.children].indexOf(fila));
  };
  document.addEventListener("pointermove", seguir);
  document.addEventListener("pointerup", soltar);
  document.addEventListener("pointercancel", soltar);
});
document.addEventListener("keydown", ev => {
  const asa = ev.target.closest?.(".asa");
  if (!asa || !["ArrowUp", "ArrowDown"].includes(ev.key)) return;
  ev.preventDefault();
  const bi = Number(asa.dataset.b), j = Number(asa.dataset.j), n = asa.closest("tbody").children.length;
  const hasta = Math.min(n - 1, Math.max(0, j + (ev.key === "ArrowUp" ? -1 : 1)));
  if (hasta === j) return;
  moverEj(bi, j, hasta);
  document.querySelector(`.asa[data-b="${bi}"][data-j="${hasta}"]`)?.focus();
});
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
  const f = ed.biblioteca[e.id];
  aviso(`«${f ? nombreFicha(f) : "Ejercicio"}» quitado`, { t: "Deshacer", a: "deshacer" });
};
A.deshacer = () => {
  const q = quitado;
  quitado = null;
  $("aviso").hidden = true;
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
// Hay una ficha que se llama igual que el texto: entonces no se ofrece «Crear».
const hayIgual = (vivas, texto) => vivas.some(([, f]) => normal(f.n) === normal(texto));
const catDeBloque = bloque => CAT_DE_BLOQUE[normal(bloque.n)];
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
  const enElDia = idsDelDia(borrador().dias[v.dia]), vivas = fichasVivas();
  const hay = vivas.filter(([, f]) => coincide(f, texto)).slice(0, 8);
  const igual = hayIgual(vivas, texto);
  sug.innerHTML = hay.map(([id, f], k) => `<button role="option" id="sug-${bi}-${k}" tabindex="-1" data-a="ejAnadir" data-b="${bi}" data-id="${id}" ${enElDia.has(id) ? 'disabled aria-disabled="true"' : ""}>
      <span>${esc(nombreFicha(f))}</span><span class="tag">${enElDia.has(id) ? "ya está en este día" : CATS[f.cat] ?? ""}</span></button>`).join("")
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
  const f = ed.biblioteca[id], def = f.def ?? {};
  return { id, ...BASE[f.reg], ...Object.fromEntries(CAMPOS_DEF[f.reg].filter(k => def[k] !== undefined).map(k => [k, def[k]])) };
}
function anadir(bi, id) {
  editar(b => bloquesDelDia(b)[bi].ej.push(entradaDe(id)), true);
  $(`buscar-${bi}`)?.focus();
}
A.ejAnadir = x => anadir(x.dataset.b, x.dataset.id);
// Crear desde el plan: la categoría sale del nombre del bloque (Movilidad, Cardio, Fuerza, Core; si no, Fuerza).
// Devuelve el id de la ficha nueva o null.
async function crearEnBloque(bi, texto, boton) {
  const cat = catDeBloque(borrador().dias[v.dia].bloques[bi]) ?? "fue";
  const r = await fichaNueva({ n: texto, cat, reg: REG_DE_CAT[cat] }, boton);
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
let pick = null;   // { bi, cat, antes }
A.pickAbrir = x => {
  const bi = Number(x.dataset.b), d = borrador().dias[v.dia], bloque = d.bloques[bi];
  pick = { bi, cat: catDeBloque(bloque) ?? "", antes: idsDelDia(d) };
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
  $("pick-cats").innerHTML = chipsCat("pickCat", pick.cat);
  opc.innerHTML = vivas.filter(([, f]) => (!pick.cat || f.cat === pick.cat) && coincide(f, q)).map(fila).join("")
    + (q && !hayIgual(vivas, q) ?`<button class="op crear" data-a="pickCrear" ${lleno ? "disabled" : ""}><span class="nm">+ Crear «${esc(q)}» en la biblioteca</span></button>` : "");
  opc.scrollTop = scroll;
  $("pick-n").textContent = `${total} de ${TOPES.ejercicios} este día`;
}
A.pickCat = x => { pick.cat = x.dataset.cat; pintarPick(); };
// Al escribir se busca en todas las categorías: con la del bloque marcada, uno de otra no saldría y «Crear» lo duplicaría.
C.pickBuscar = c => { if (c.value.trim()) pick.cat = ""; pintarPick(); };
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
    <input class="inp" data-c="${campo}" data-i="${i}" data-k="t" value="${esc(p.t)}" placeholder="Título" aria-label="Título de la pauta">
    <textarea class="inp" data-c="${campo}" data-i="${i}" data-k="x" placeholder="Texto" aria-label="Texto de la pauta">${esc(p.x)}</textarea>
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
C.pauta = c => editar(b => { b.pautas[c.dataset.i][c.dataset.k] = c.value; });
A.pautaQuitar = x => editar(b => b.pautas.splice(Number(x.dataset.i), 1), true);
A.pautaCopiar = x => {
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
// null, y se envía el largo.
async function cortoDe(url) {
  const n = nube;
  if (!vigente(n)) return null;
  try {
    const { cifrado, clave } = await cifrar(url.slice(url.indexOf("#") + 1));
    return `${APP_URL}#${aCorto(await guardarEnlace(n.sb, n.clinica, cifrado), clave)}`;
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
  w.location.href = `${APP_URL}?vista#${await aEnlace(plan)}`;
}
A.vistaPrevia = () => { const p = planDelBorrador(); if (p) abrirVista(p); };

A.generar = async () => {
  const plan = planDelBorrador();
  if (!plan) return;
  guardar(guardarGenerado(ed, plan, hoy()));
  await mostrarGenerado(plan);
};

// v.gen: el plan generado que enseña F3 y su enlace (también para «Reenviar» desde Mis planes).
async function mostrarGenerado(plan) {
  const url = await urlDe(plan);
  v.gen = { plan, url, corto: await cortoDe(url) };
  v.pant = "gen";
  pintar();
  scrollTo(0, 0);
}

function pantGenerar() {
  const { plan, url, corto } = v.gen, n = new TextEncoder().encode(url).length, cabe = !!corto || n <= MAX_ENLACE;
  const enviar = corto ?? url, visto = enviar.length > 140 ? `${enviar.slice(0, 90)}…${enviar.slice(-30)}` : enviar;
  const total = entradas(plan).length;
  return `<div class="ph"><div><h2>Plan de ${esc(plan.cli)} · listo</h2>
      <p class="note">Revisión ${plan.rev} · ${fecha(plan.fecha)} · ${plan.dias.length} ${plan.dias.length === 1 ? "día" : "días"} · ${total} ${total === 1 ? "ejercicio" : "ejercicios"} · ${plan.pautas.length} ${plan.pautas.length === 1 ? "pauta" : "pautas"}</p></div>
      <button class="btn alt sm" data-a="volverEditar">← Volver a editar</button></div>
    <div class="gen">
      <div class="form">
        <div class="f"><span class="lbl">Enlace del plan</span><div class="link" title="${esc(enviar)}">${esc(visto)}</div></div>
        ${corto ? '<p class="note">Caduca en 30 días. Si no lo abre a tiempo, reenvíalo desde Mis planes.</p>'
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
        <div><span class="okc">✓</span>Guardado en Mis planes como revisión&nbsp;${plan.rev}</div>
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
  if (!ed.borradores[plan.id]) guardarBorrador(revisarDesde(plan));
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
  descargar(`plan-${normal(plan.cli).replace(/[^a-z0-9]+/g, "-")}-rev${plan.rev}.plan`, exportarPlan(plan));
};
A.vistaGenerado = () => abrirVista(v.gen.plan);

// ---------- F4 · Mis planes ----------

function pantPlanes() {
  const filas = ed.clientes.map(c => ({ c, p: ultimoPlan(ed, c.id) })).filter(x => x.p)
    .sort((a, b) => (a.p.fecha < b.p.fecha ? 1 : -1));
  const repetidos = new Set(ed.clientes.filter(c => ed.clientes.some(o => o.id !== c.id && normal(o.cli) === normal(c.cli))).map(c => c.id));
  const nPlanes = id => ed.planes.filter(p => p.id === id).length;
  return `${copiaVieja() ? bannerCopia() : ""}
    <div class="ph"><h2>Mis planes · ${filas.length} ${filas.length === 1 ? "cliente" : "clientes"}</h2>
      ${filas.length ? `<input class="inp" id="buscar-cli" type="search" data-c="buscarCli" placeholder="Buscar cliente…" aria-label="Buscar cliente" style="max-width:18em">` : ""}</div>
    ${filas.length ? `<div class="tw"><table class="mp"><thead><tr><th>Cliente</th><th>Último plan</th><th>Revisión</th><th>Revisar en</th><th><span class="vh">Acciones</span></th></tr></thead><tbody>
      ${filas.map(({ c, p }) => `<tr data-n="${esc(normal(c.cli))}">
        <td><b>${esc(c.cli)}</b>${repetidos.has(c.id) ? `<small>desde ${fecha(c.alta)} · ${nPlanes(c.id)} ${nPlanes(c.id) === 1 ? "plan" : "planes"}</small>` : ""}
          ${ed.borradores[c.id] ? `<small class="warn">revisión ${ed.borradores[c.id].rev} sin generar</small>` : ""}</td>
        <td>${fecha(p.fecha)}</td><td>${p.rev}</td>
        <td>${!p.revisar ? '<span class="nd">—</span>' : p.revisar < hoy() ? '<span class="warn">vencida</span>' : fecha(p.revisar)}</td>
        <td class="a"><button class="btn sm" data-a="revisar" data-id="${c.id}">${ed.borradores[c.id] ? "Seguir" : "Revisar"}</button>
          <button class="btn alt sm" data-a="reenviar" data-id="${c.id}">Reenviar</button></td></tr>`).join("")}
      </tbody></table></div>
      <p class="note" style="margin-top:8px">«Reenviar» hace un enlace nuevo, válido 30 días (por si el cliente lo perdió o caducó). «Revisar» abre el plan con una revisión nueva.</p>`
    : '<p class="note">Aún no has generado ningún plan. Empieza en «Nuevo plan».</p>'}`;
}
C.buscarCli = c => { for (const tr of document.querySelectorAll(".mp tbody tr")) tr.hidden = !tr.dataset.n.includes(normal(c.value)); };
A.revisar = b => abrirCliente(b.dataset.id);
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
const resumenEditor = e => `${plural(Object.values(e.biblioteca).filter(f => !f.archivada).length, "ejercicio", "ejercicios")}, `
  + `${plural(e.pautas.length, "pauta", "pautas")}, ${plural(e.clientes.length, "cliente", "clientes")} y ${plural(e.planes.length, "plan", "planes")}`;

A.copia = () => abrirDialogo(`<h3>Copia del equipo</h3>
  <p>Biblioteca, pautas y planes están guardados en la nube de ${esc(nube.nombreClinica)}. Una copia del equipo en archivo los protege si algo falla.</p>
  <p class="note">${textoCopia()}. El equipo tiene ${resumenEditor(ed)}.</p>
  <div class="btns"><button class="btn" data-a="descargarCopia">Descargar copia</button>
  <button class="btn alt" data-a="cerrar">Cerrar</button></div>
  <p class="note">¿Tienes una copia de antes? <button class="lnk" data-a="importarCopia">Subir una copia al equipo</button></p>`);

function descargar(nombre, texto) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([texto], { type: "application/json" }));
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
// para no subir cada tecla), cada minuto, al volver a la pestaña y al volver la conexión. Sin sesión, pantalla de
// entrar. Lo que el editor guardaba antes en este navegador (CLAVE) se ofrece subir a la clínica.
// nube: { sb, yo, clinica, nombreClinica, rol, nombres, visto, cola, choques, error }; sb es null mientras no hay sesión.

const CLAVE_NUBE = "plan-entreno-editor-nube";
const MARGEN_SUBIDA = 1500, CADA = 60_000;
const GUARDA = ["yo", "clinica", "nombreClinica", "rol", "nombres", "visto", "cola", "choques"];

function guardarCopiaNube() {
  try {
    localStorage.setItem(CLAVE_NUBE, JSON.stringify({ ...Object.fromEntries(GUARDA.map(k => [k, nube[k]])), editor: ed }));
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

function textoGuardado() {
  const n = Object.keys(nube.cola).length;
  if (!n) return "Guardado en la nube";
  const esperando = plural(n, "cambio esperando", "cambios esperando");
  if (nube.choques.length) return `Cambios de alguien del equipo sin decidir · ${esperando}`;
  // Sin red, supabase-js reintenta las lecturas ~7 s antes de fallar: si el navegador ya lo sabe, se dice al momento.
  if (!navigator.onLine) return `Sin conexión · ${esperando}`;
  if (nube.error) return `No se ha podido guardar en la nube · ${esperando}`;
  return "Guardando…";
}
const pintarGuardado = () => { const g = $("guardado"); if (g) g.textContent = textoGuardado(); };

// Ficha nueva: el id lo da la clínica (no se repite entre compañeras) y pide conexión. El editor se toma después de
// la espera: mientras, pueden haber llegado cambios (si no, guardar los desharía). El botón, desactivado mientras.
async function fichaNueva(ficha, boton) {
  boton.disabled = true;
  const n = nube;
  try {
    const id = await idFicha(sb, n.clinica);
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

async function sincronizarUnaVez() {
  const n = nube, sigue = () => vigente(n);
  if (!sigue()) return;
  let cambio = false;
  try {
    const remotas = await traer(n.sb, n.clinica, desde(n.visto));
    if (!sigue()) return;
    const r = repartir(remotas, n);
    n.visto = r.visto;
    if (r.aplicar.length) { ed = aplicarFilas(ed, r.aplicar); cambio = true; }
    if (r.choques.length) {
      n.choques = [...n.choques.filter(c => !r.choques.some(x => clave(x) === clave(c))), ...r.choques];
      // Una compañera que entró después de abrir el editor: se piden otra vez los nombres para el aviso.
      if (r.choques.some(c => !n.nombres[c.cambiado_por])) n.nombres = await nombresDe(n.sb, n.clinica);
      if (!sigue()) return;
    }
    const pendientes = Object.values(n.cola).filter(f => !n.choques.some(c => clave(c) === clave(f)));
    if (pendientes.length) {
      const hechas = await subir(n.sb, n.clinica, pendientes);
      if (!sigue()) return;
      n.cola = quitarSubidas(n.cola, pendientes);
      for (const h of hechas) n.visto[clave(h)] = h.cambiado;
    }
    n.error = null;
  } catch (e) {
    if (!sigue()) return;
    n.error = e;
  }
  guardarCopiaNube();
  if (cambio) repintar(); else pintarGuardado();
  if (n.choques.length && capa.hidden) mostrarChoques();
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
  const local = f.tipo === "ficha" ? ed.biblioteca[f.id] : f.tipo === "borrador" ? ed.borradores[f.id] : null;
  const d = f.datos ?? local ?? {};
  if (f.tipo === "ficha") return `el ejercicio «${nombreFicha({ n: d.n ?? "" })}»`;
  if (f.tipo === "pauta") return `la pauta «${d.t ?? ""}»`;
  if (f.tipo === "borrador") return `el plan sin generar de ${d.cli ?? "un cliente"}`;
  if (f.tipo === "cliente") return `el cliente ${d.cli ?? ""}`;
  return `el plan de ${d.cli ?? "un cliente"} (revisión ${f.id.split(":")[1]})`;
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
}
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

const SESION_CERRADA = "La sesión se ha cerrado. Vuelve a entrar: tus cambios siguen guardados en este navegador.";

// La copia de la nube en este navegador, o null si no hay o no se puede leer (entonces se baja entera al conectar).
function leerCopiaNube() {
  try {
    const c = JSON.parse(localStorage.getItem(CLAVE_NUBE));
    validarEditor(c.editor);
    return c;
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
    return mostrarAcceso("entrar", nube ? SESION_CERRADA : "");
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
    const msg = nube?.yo === yo ? `Ya no eres de ${nube.nombreClinica}. Si es un error, pide un código nuevo a quien administra el equipo.` : "";
    if (nube?.yo === yo) olvidarNube();
    return mostrarAcceso("codigo", msg);
  }
  if (nube?.yo !== yo || nube.clinica !== c.id) {
    vaciarEditor();
    nube = { yo, clinica: c.id, nombres: {}, visto: {}, cola: {}, choques: [], error: null };
  }
  nube.nombreClinica = c.nombre;
  nube.rol = c.rol;
  await abrirNube();
}

let escuchando = false;
async function abrirNube() {
  nube.sb = sb;
  v.acceso = null;
  pintar();
  if (!escuchando) {
    escuchando = true;
    setInterval(sincronizar, CADA);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) sincronizar(); });
    addEventListener("online", sincronizar);
    addEventListener("offline", pintarGuardado);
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
  v.sel = v.cli = null;
}
function olvidarNube() {
  nube = null;
  vaciarEditor();
  try { localStorage.removeItem(CLAVE_NUBE); } catch {}
}

// ---------- Entrar ----------
// Correo y contraseña. La cuenta se crea con el código de invitación de la clínica (sin confirmar el correo: el
// acceso lo da el código). Modos: entrar · crear · codigo (cuenta sin clínica) · sinred (no se pudo abrir la clínica).

function pantAcceso() {
  const { modo, msg, nombre = "", codigo = "" } = v.acceso;
  const campo = (id, etiqueta, attrs) => `<div class="f"><label for="${id}">${etiqueta}</label><input class="inp" id="${id}" ${attrs}></div>`;
  const correo = campo("a-correo", "Correo", 'type="email" autocomplete="username" required');
  const contrasena = nueva => campo("a-clave", "Contraseña", `type="password" required ${nueva ? 'minlength="8" autocomplete="new-password"' : 'autocomplete="current-password"'}`);
  const tuNombre = campo("a-nombre", "Tu nombre", `autocomplete="name" maxlength="${TOPES.nombre}" required value="${esc(nombre)}"`)
    + '<p class="note">Así te verá el resto del equipo.</p>';
  const cod = campo("a-codigo", "Código del equipo", `autocomplete="off" spellcheck="false" required placeholder="p. ej. K7Q-4MZ-P2X" value="${esc(codigo)}"`);
  const error = `<p class="warn" id="a-error" role="alert" ${msg ? "" : "hidden"}>${esc(msg)}</p>`;
  const lnk = (a, t, m = "") => `<button type="button" class="lnk" data-a="${a}" ${m && `data-m="${m}"`}>${t}</button>`;
  const formas = {
    entrar: `<h2>Entrar</h2>${error}${correo}${contrasena(false)}<div class="btns"><button class="btn">Entrar</button></div>
      <p class="note">¿Primera vez? ${lnk("acceso", "Crear cuenta", "crear")} con el código de tu equipo.</p>
      <p class="note">${lnk("olvido", "He olvidado la contraseña")}</p>`,
    crear: `<h2>Crear cuenta</h2>${error}${tuNombre}${correo}${contrasena(true)}<p class="note">Al menos 8 caracteres.</p>${cod}
      <div class="btns"><button class="btn">Crear cuenta</button></div>
      <p class="note">¿Ya tienes cuenta? ${lnk("acceso", "Entrar", "entrar")}</p>`,
    codigo: `<h2>Entrar en un equipo</h2>${error}
      <p>Tu cuenta aún no es de ningún equipo. Escribe el código que te dieron.</p>${tuNombre}${cod}
      <div class="btns"><button class="btn">Entrar en el equipo</button></div>
      <p class="note">${lnk("salir", "Salir")}</p>`,
    sinred: `<h2>No se ha podido abrir el equipo</h2><p>Comprueba la conexión y vuelve a intentarlo.</p>
      <div class="btns"><button type="button" class="btn" data-a="reintentar">Reintentar</button>
      <button type="button" class="btn alt" data-a="salir">Salir</button></div>`,
  };
  return `<main class="entrada"><div class="brand">EguneEdit</div>
    <form class="form" id="form-acceso" data-m="${modo}">${formas[modo]}</form></main>`;
}

A.acceso = b => mostrarAcceso(b.dataset.m);
A.reintentar = () => conectar();
A.olvido = () => abrirDialogo(`<h3>Contraseña olvidada</h3>
  <p>Todavía no se puede recuperar por correo. Pide a quien dio de alta a tu equipo en el editor que te ponga una nueva.</p>
  <div class="btns"><button class="btn" data-a="cerrar">Entendido</button></div>`);

const errorDeRed = e => (!navigator.onLine ? "Sin conexión. Comprueba la red y vuelve a intentarlo."
  : e?.code === "over_request_rate_limit" ? "Demasiados intentos. Espera unos minutos."
  : "No se ha podido conectar. Vuelve a intentarlo en un momento.");
const ERRORES_CUENTA = {
  user_already_exists: "Ya hay una cuenta con ese correo: entra con ella.",
  email_exists: "Ya hay una cuenta con ese correo: entra con ella.",
  weak_password: "La contraseña es demasiado débil. Usa al menos 8 caracteres.",
  email_address_invalid: "Ese correo no es válido.",
};

// Entra en la clínica del código; si no se puede, devuelve el error que se enseña.
async function unirseCon(codigo, nombre) {
  try {
    await unirme(sb, codigo, nombre);
  } catch (e) {
    return /no válido o caducado/.test(e.message) ? "Código no válido o caducado. Pide uno nuevo a quien administra tu equipo." : errorDeRed(e);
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
    if (error) return ERRORES_CUENTA[error.code] ?? errorDeRed(error);
    if (!data.session) return "La cuenta está creada, pero no se ha podido entrar. Prueba a entrar con ella.";
    // La cuenta ya existe: si el código falla, se sigue en «Entrar en una clínica» con lo escrito.
    const mal = await unirseCon(d.codigo, d.nombre);
    if (mal) mostrarAcceso("codigo", `${mal} Tu cuenta ya está creada.`, d);
    return mal && null;
  },
  codigo: d => unirseCon(d.codigo, d.nombre),
};

document.addEventListener("submit", async ev => {
  if (ev.target.id !== "form-acceso") return;
  ev.preventDefault();
  const form = ev.target, boton = form.querySelector("button.btn");
  const d = { correo: $("a-correo")?.value.trim(), clave: $("a-clave")?.value, nombre: $("a-nombre")?.value.trim(), codigo: $("a-codigo")?.value.trim() };
  let mal;
  // `required` deja pasar un nombre de solo espacios.
  if (d.nombre === "") mal = "Escribe tu nombre: es el que verá el resto del equipo.";
  else {
    boton.disabled = true;
    try { mal = await ACCESO[form.dataset.m](d); } catch (e) { mal = errorDeRed(e); }
  }
  if (mal === null) return;   // ya se ha cambiado de pantalla
  if (mal) {
    boton.disabled = false;
    $("a-error").textContent = mal;
    $("a-error").hidden = false;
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
        <td class="a">${admin && m.usuario !== nube.yo ? `<button class="btn alt sm" data-a="quitar" data-u="${m.usuario}">Quitar</button>` : ""}</td></tr>`).join("")}
      </tbody></table></div>
      ${admin ? `<h3 class="blk">Invitar a alguien</h3>
        <div class="cods"><p class="note">Se lo pasas en persona o por WhatsApp y con él crea su cuenta. Sirve una vez y caduca a los 7 días.</p>
        <div class="btns"><button class="btn sm" data-a="invitar">Crear código</button></div>${cods()}</div>`
        : '<p class="note" style="margin-top:8px">Solo quien administra el equipo invita a otras personas.</p>'}`;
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
  try { cod = await invitar(sb, nube.clinica); } catch { b.disabled = false; return aviso("No se ha podido crear el código. Comprueba la conexión."); }
  abrirDialogo(`<h3>Código para invitar</h3><p class="codigo">${esc(cod)}</p>
    <p>Pásaselo en persona o por WhatsApp: con él crea su cuenta en el editor. Sirve una vez y caduca a los 7 días.</p>
    <div class="btns"><button class="btn" data-a="copiarCodigo" data-cod="${esc(cod)}">Copiar</button>
    <button class="btn alt" data-a="cerrar">Cerrar</button></div>`);
  cargarClinica();
};
A.copiarCodigo = async b => {
  try { await navigator.clipboard.writeText(b.dataset.cod); aviso("Código copiado"); } catch { aviso("No se ha podido copiar: cópialo a mano."); }
};
A.anular = async b => {
  b.disabled = true;
  try { await anular(sb, b.dataset.cod); aviso(`Código ${b.dataset.cod} ${"caducado" in b.dataset ? "borrado" : "anulado"}`); } catch { b.disabled = false; return aviso("No se ha podido anular. Comprueba la conexión."); }
  cargarClinica();
};
A.quitar = b => {
  const m = v.clin.miembros.find(x => x.usuario === b.dataset.u);
  abrirDialogo(`<h3>¿Quitar a ${esc(m.nombre)}?</h3>
    <p>Deja de ver y editar los datos del equipo al momento. Lo que ha hecho se queda.</p>
    <p class="note">Para que vuelva, crea un código nuevo.</p>
    <div class="btns"><button class="btn alt" data-a="cerrar">Cancelar</button>
    <button class="btn peligro" data-a="quitarSi" data-u="${m.usuario}">Quitar</button></div>`);
};
A.quitarSi = async b => {
  const nombre = nube.nombres[b.dataset.u];
  b.disabled = true;
  try { await quitar(sb, nube.clinica, b.dataset.u); } catch { b.disabled = false; return aviso("No se ha podido quitar. Comprueba la conexión."); }
  cerrarDialogo();
  aviso(`${nombre} ya no es del equipo`);
  cargarClinica();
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
// de sus fichas los da la clínica (ver idsAlSubir), así que pide conexión. Devuelve si se ha guardado.
async function subirEditor(origen) {
  const ids = Object.keys(origen.biblioteca);
  const pedir = n => Promise.all(Array.from({ length: n }, () => idFicha(sb, nube.clinica)));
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

navigator.storage?.persist?.();   // que el navegador no borre la copia de la nube por falta de espacio
const copiaNube = leerCopiaNube();
if (copiaNube?.yo) {
  // Con la copia se abre también sin conexión; se enseña cuando conectar() ha comprobado la sesión y la clínica.
  nube = { error: null, sb: null, ...Object.fromEntries(GUARDA.map(k => [k, copiaNube[k]])) };
  nube.choques ??= [];
  ed = copiaNube.editor;
}
pintar();
conectar();
