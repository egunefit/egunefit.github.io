// Editor en el móvil: maqueta de Iris (design 008, web/movil). Mismos datos, nube y acciones que editor.js, que
// pinta esto en lugar de sus pantallas con el ancho de un móvil (también en horizontal: táctil y poco alto; Basti,
// 2026-12-08). Botones data-a="m…" y campos data-c="m…": acc y cam, que iniciarMovil pasa a los A y C del editor
// (este módulo se carga antes que editor.js, que lo importa).
import { TOPES, DESCANSO, nombreCompleto, cambiarNombre, normal, largo, coma, fijarPeso, alternativas, guardarGenerado, moverEjercicio,
  pasoEjercicio, nuevoId, esDe, urlVideo, conTexto } from "../app/nucleo.js?v=0.3.0";
import { ZONAS, SIN_ZONA, zonaDe, REG_DE_ZONA, deBase } from "../app/biblioteca.js?v=0.3.0";
import { REG_HOJA, MAX_REPS, MAX_VIDEO, segundosDe } from "./hoja.js?v=0.3.0";
import { segVerPro, ed, bib, seVe, ocultar, notaBase, fichasOcultas, hayIgual, v, A, C, esc, hoy, isoDe, deIso, guardar, aviso, abrirDialogo, cerrarDialogo, clientesConocidos, abrirCliente,
  empezar, urlDe, cortoDe, abrirVista, MAX_ENLACE, pintar, diaNuevo, entradaDe, planParaGenerar, nube, fichaNueva, cambiarFicha,
  notaVideo, conPautas, textoCopia, cargarClinica, editar, SEMANAS, fecha, formatear, diasDesde, nombreFicha as nombreEj,
  mando, otrasPro, nombreDePro, susCosas, tuCuenta, botonesMiembro, textoGuardado, borradorDe, borrador as borr, guardarBorrador, marcaCambio, quitadosDelEnviado } from "./editor.js?v=0.3.0";

export const MOVIL = matchMedia("(max-width:699px), (pointer:coarse) and (max-height:699px)");

// Pantalla: planes · nuevo · dia · ordenar · anadir · bib · ficha · pautas · ajustes · equipo. orden: el de Mis planes;
// abierto: la tarjeta de cliente abierta; busca: lo escrito en su buscador. En el día (cliente y día: v.cli y v.dia del
// editor): pautas, la pestaña «Pautas» elegida; ej: el ejercicio abierto (su id: no se repite en un día); especifica:
// «día:id» con «+ Nota específica» abierta; bloque: al que se añade en «anadir». En Añadir y Biblioteca: buscaEj, lo
// escrito en el buscador; filtro, la zona elegida («» todas, «s» sin zona). La ficha abierta es v.sel (la del editor) y
// desdeFicha, la pantalla a la que vuelve (bib o dia).
const m = { p: "planes", orden: "apellido", busca: "", abierto: null, pautas: false, ej: null, especifica: new Set(), bloque: 0, buscaEj: "",
  filtro: "", desdeFicha: "bib" };
// Las que se abren desde otra (con «‹» y el «atrás» del sistema) y a cuál vuelven.
const PADRE = { nuevo: "planes", dia: "planes", ordenar: "dia", anadir: "dia", equipo: "ajustes", get ficha() { return m.desdeFicha; } };
const acc = {}, cam = {};

// ---------- Utilidades ----------

const $ = id => document.getElementById(id);
// Buscar cliente: sin acentos ni mayúsculas, y «Ana-María» es «ana maría».
export const buscable = s => normal(s.replace(/-/g, " "));
const formatoCorto = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short" });
// «12 ene»; con el año si no es este.
export const corta = iso => (iso.slice(0, 4) === hoy().slice(0, 4) ? formatoCorto.format(deIso(iso)).replace(".", "") : fecha(iso));
export const nombreDe = c => c.cli.trim() || "Sin nombre";

// Cliente con lo que enseña Mis planes: planes enviados (el último primero), borrador y la fecha de revisar, que es
// la del último plan enviado (o la del borrador, si aún no tiene ninguno).
function ficha(c) {
  const planes = ed.planes.filter(p => p.id === c.id).sort((a, b) => b.rev - a.rev), borr = ed.borradores[c.id];
  const revisar = (planes[0] ?? borr)?.revisar, toca = !!revisar && revisar < hoy();
  return { ...c, planes, borr, revisar, toca, pendiente: toca || !!borr };
}
export const clientes = () => clientesConocidos().map(ficha);

// Historial del navegador: las hojas y las pantallas que se abren desde otra apilan un paso, así el «atrás» de Android
// las cierra en vez de salir del editor. pasos: los que hay apilados; saltar: los que se quitan desde aquí (su popstate
// no hace nada y resuelve la promesa de desapilar, para apilar otro después sin que se crucen).
let pasos = 0, saltar = 0;
const quitados = [];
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
  if (PADRE[m.p]) { m.p = PADRE[m.p]; pintar(); }
});
// Teclado cerrado con «atrás» (Android): el campo seguía enfocado y la barra de abajo, oculta (movil.css, «Con el
// teclado abierto»). Si la pantalla crece de golpe con un campo enfocado, se suelta el campo, como al tocar fuera.
let altoAntes = innerHeight;
addEventListener("resize", () => {
  const crece = innerHeight - altoAntes > 150, campo = document.activeElement;
  altoAntes = innerHeight;
  if (crece && campo?.closest?.(".m") && campo.matches("input:not([type=checkbox]),textarea")) campo.blur();
});

// ---------- Armazón ----------

const ICO = {
  bib: '<svg viewBox="0 0 24 24"><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5z"/><path d="M13 4h5.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H13z"/></svg>',
  planes: '<svg viewBox="0 0 24 24"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h3"/></svg>',
  pautas: '<svg viewBox="0 0 24 24"><path d="M5 6h14M5 11h14M5 16h9"/></svg>',
  ajustes: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/></svg>',
};
const SECCIONES = [["bib", "Biblioteca"], ["planes", "Mis planes"], ["pautas", "Pautas"], ["ajustes", "Ajustes"]];

// Cuántos clientes míos toca revisar o tienen borrador (barra del móvil y de Mis planes).
export const pendientesMios = () => clientes().filter(c => c.pendiente && esDe(c, nube?.yo, "mios")).length;

// Barra de secciones; en Mis planes, cuántos clientes toca revisar o tienen borrador.
function barra() {
  const n = pendientesMios();
  return `<nav class="m-tb" aria-label="Secciones">${SECCIONES.map(([p, t]) => `<button data-a="mIr" data-p="${p}" ${m.p === p ? 'aria-current="page"' : ""}>
    ${ICO[p]}${t}${p === "planes" && n ? `<span class="n" aria-label="${n}: toca revisar o terminar">${n}</span>` : ""}</button>`).join("")}</nav>`;
}
// mas: botón ⋯ a la derecha (HTML). Entre el título y «mas», el estado de la nube (el #guardado de la barra del PC), solo
// sin conexión, con error o con choques, en corto: lo pinta pintarGuardado del editor.
const cabecera = (titulo, atras, mas = "") => `<header class="m-hd">${atras ? `<button class="m-atras" data-a="mAtras" aria-label="${atras}">‹</button>` : ""}
  <h1 class="${atras ? "s difu" : ""}">${esc(titulo)}</h1>
  <span class="m-sync note" id="guardado" role="status" ${textoGuardado(true) ? "" : "hidden"}>${textoGuardado(true)}</span>${mas}</header>`;

const PANT = { planes: pantPlanes, nuevo: pantNuevo, dia: pantDia, ordenar: pantOrdenar, anadir: pantAnadir, bib: pantBib, ficha: pantFicha,
  pautas: pantPautas, ajustes: pantAjustes, equipo: pantEquipo };
// Filas que se deslizan de lado (días, filtros): al repintar siguen donde estaban y lo elegido queda a la vista.
const FILAS = ".m-tabs, .m-filtros";
const desliz = () => [...document.querySelectorAll(FILAS)].map(f => f.scrollLeft);
function ponerDesliz(xs) {
  document.querySelectorAll(FILAS).forEach((f, i) => {
    f.scrollLeft = xs[i] ?? 0;
    const a = f.querySelector('[aria-selected="true"], [aria-pressed="true"]'), rf = f.getBoundingClientRect(), ra = a?.getBoundingClientRect();
    if (ra && ra.left < rf.left) f.scrollLeft -= rf.left - ra.left + 14;
    else if (ra && ra.right > rf.right) f.scrollLeft += ra.right - rf.right + 14;
  });
}
// Desplazamiento de cada pantalla: se conserva al repintarla y al volver a ella desde una hija (Biblioteca ← ficha).
const posY = {};
let pintada = null;
export function pintarMovil(raiz) {
  // Un repintado a mitad de arrastre (llega un cambio de la nube) se lleva la tarjeta y el hueco: el arrastre se anula.
  if (drag) { drag = null; arrastrado = false; }
  if (pulsa) { clearTimeout(pulsa.t); pulsa = null; }
  const misma = pintada === m.p, xs = misma ? desliz() : [];
  if ($("m-sc")) posY[pintada] = $("m-sc").scrollTop;
  raiz.innerHTML = PANT[m.p]();
  if ($("m-sc")) $("m-sc").scrollTop = misma || PADRE[pintada] === m.p ? posY[m.p] ?? 0 : 0;
  raiz.querySelectorAll(".m-ejs").forEach(l => l.addEventListener("touchmove", frenar, { passive: false }));
  ponerDesliz(xs);
  // Nombre que no cabe en la cabecera: se difumina el final.
  raiz.querySelectorAll(".difu").forEach(h => h.classList.toggle("corta", h.scrollWidth > h.clientWidth));
  pintada = m.p;
}

acc.mIr = b => {
  const p = b.dataset.p;
  if (PADRE[p] && !PADRE[m.p]) apilar();
  m.p = p;
  m.busca = m.buscaEj = m.filtro = "";
  pintar();
};
acc.mAtras = () => { m.p = PADRE[m.p] ?? "planes"; pintar(); desapilar(); };

// ---------- Mis planes ----------

const ORDENES = { apellido: ["Apellido", "De la A a la Z (sin apellidos, por el nombre)"], fecha: ["Fecha de revisión", "La más próxima primero"],
  estado: ["Estado", "Primero los que toca revisar o terminar"] };
const orden = new Intl.Collator("es");
const claveApellido = c => normal(c.ape || c.nom || c.cli) + " " + normal(c.nom ?? c.cli);
export const porApellido = (a, b) => orden.compare(claveApellido(a), claveApellido(b));
export const porFecha = (a, b) => (a.revisar ?? "9999").localeCompare(b.revisar ?? "9999") || porApellido(a, b);
const MAX_HIST = 3;   // planes enviados en la tarjeta abierta; el resto, en «Historial completo»

// De quién es el cliente: «sin asignar» si no tiene profesional y, con «Todos», el nombre de la suya.
const quien = c => (!c.pro ? '<p class="m-rx"><span class="m-est s">sin asignar</span></p>'
  : v.verPro === "todos" ? `<p class="m-rx m-pro">${esc(nombreDePro(c.pro))}</p>` : "");

function tarjetaCliente(c) {
  const nombre = esc(nombreDe(c)), ultimo = c.planes[0];
  const est = c.borr ? '<span class="m-est b">borrador</span>'
    : c.toca ? `<span class="m-est">${m.orden === "estado" ? `hace ${diasDesde(c.revisar)} ${diasDesde(c.revisar) === 1 ? "día" : "días"}` : "toca revisar"}</span>` : "";
  // «Plan N» es la versión enviada; «revisar» es solo la cita con el cliente.
  const rx = c.borr ? `Plan ${c.borr.rev} · sin enviar`
    : !ultimo ? "Sin planes"
    : c.revisar ? `Plan ${ultimo.rev} · ${c.toca ? "tocaba revisar el" : "revisar el"} ${corta(c.revisar)}`
    : `Plan ${ultimo.rev} · enviado el ${corta(ultimo.fecha)}`;
  if (m.abierto !== c.id)
    return `<button class="m-card" data-a="mCli" data-id="${c.id}"><div class="m-exh"><div><p class="m-exn">${nombre}</p><p class="m-rx">${rx}</p>${quien(c)}</div>${est}</div></button>`;
  const cab = c.borr ? `Tiene un borrador sin enviar · <button class="lnk m-lnk" data-a="descartar" data-id="${c.id}">Descartar</button>` : c.toca ? `Tocaba revisar el ${corta(c.revisar)}`
    : c.revisar ? `Revisar el ${corta(c.revisar)}` : "Sin fecha de revisión";
  const hist = c.planes.length ? `<div class="m-hist">${c.planes.slice(0, MAX_HIST).map(p =>
      `<div class="m-hi"><span class="g"><b>Plan ${p.rev}</b> · ${corta(p.fecha)}</span></div>`).join("")}
      ${c.planes.length > MAX_HIST ? `<p class="note">y ${c.planes.length - MAX_HIST} más en ⋯</p>` : ""}</div>` : "";
  return `<div class="m-card m-cli abierta">
    <div class="m-exh"><div><button class="m-exn m-tit" data-a="mCli" data-id="${c.id}" aria-expanded="true">${nombre}</button><p class="m-rx">${cab}</p>${quien(c)}</div>
      <button class="m-mas" data-a="mMas" data-id="${c.id}" aria-label="Más opciones de ${nombre}">⋯</button></div>
    ${hist}
    <div class="m-fila"><button class="btn g" data-a="mRevisar" data-id="${c.id}">${c.borr ? "Seguir el borrador" : "Revisar plan"}</button>
      ${c.planes.length ? `<button class="btn alt g" data-a="mReenviar" data-id="${c.id}">Reenviar enlace</button>` : ""}</div>
  </div>`;
}

function listaPlanes() {
  const todos = clientes(), q = buscable(m.busca), xs = todos.filter(c => buscable(c.cli).includes(q));
  if (!xs.length) return `<p class="m-vacio">${todos.length ? "Ningún cliente se llama así." : "Aún no tienes clientes. Empieza con «+ Nuevo plan»."}</p>`;
  if (m.orden !== "estado") return xs.sort(m.orden === "fecha" ? porFecha : porApellido).map(tarjetaCliente).join("");
  const grupo = (t, g) => (g.length ? `<p class="m-grp">${t} · ${g.length}</p>${g.sort(porFecha).map(tarjetaCliente).join("")}` : "");
  return grupo("Toca revisar o terminar", xs.filter(c => c.pendiente)) + grupo("Al día", xs.filter(c => !c.pendiente));
}

function pantPlanes() {
  return `${cabecera("Mis planes")}
    <div class="m-sc" id="m-sc" role="main">
      <button class="btn" data-a="mIr" data-p="nuevo">+ Nuevo plan</button>
      <div class="m-fila"><input class="inp g" id="m-busca" type="search" placeholder="Buscar cliente" aria-label="Buscar cliente" data-c="mBuscar" value="${esc(m.busca)}">
        <button class="m-orden" id="m-orden" data-a="mOrden" aria-haspopup="true" aria-label="Ordenar por ${ORDENES[m.orden][0]}">${m.orden === "fecha" ? "Fecha" : ORDENES[m.orden][0]}</button></div>
      ${segVerPro()}
      <div id="m-res" class="m-res">${listaPlanes()}</div>
    </div>${barra()}`;
}

// Al escribir solo se rehacen los resultados: repintar el campo rompería el predictivo de Gboard.
cam.mBuscar = c => { m.busca = c.value; $("m-res").innerHTML = listaPlanes(); };

acc.mCli = b => {
  m.abierto = m.abierto === b.dataset.id ? null : b.dataset.id;
  pintar();
  // La tarjeta que se abre entra entera en pantalla (si cabe), con el foco en su nombre.
  const t = document.querySelector(`[data-a="mCli"][data-id="${b.dataset.id}"]`);
  t?.focus();
  t?.closest(".m-card")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
};

// «Ordenar por»: menú corto desplegado bajo su botón.
acc.mOrden = b => {
  abrirDialogo(`<h3>Ordenar por</h3><div role="radiogroup" aria-labelledby="dlg-t">${Object.entries(ORDENES).map(([k, [t, d]]) =>
    `<button class="m-op" role="radio" aria-checked="${m.orden === k}" data-a="mOrdenar" data-o="${k}"><span>${t}<small>${d}</small></span></button>`).join("")}</div>`, "m-menu");
  const r = b.getBoundingClientRect(), dlg = document.querySelector("#capa .dlg");
  dlg.style.cssText = `top:${Math.round(r.bottom + 4)}px;right:${Math.max(14, Math.round(innerWidth - r.right))}px`;
  dlg.querySelector('[aria-checked="true"]')?.focus();
};
acc.mOrdenar = b => { m.orden = b.dataset.o; pintar(); cerrarDialogo(); };

// Pantalla del día, para otro plan: sin lo abierto en el anterior.
function alDia() {
  m.p = "dia";
  m.pautas = false;
  m.ej = null;
  m.especifica.clear();
}
// Abre el plan del cliente por el primer día (sin borrador, uno nuevo desde su último plan).
function abrirPlan(id) {
  alDia();
  abrirCliente(id);
}
acc.mRevisar = b => {
  if (!PADRE[m.p]) apilar();
  abrirPlan(b.dataset.id);
};

// ---------- Más opciones del cliente (⋯) ----------

export const fichaDe = id => clientes().find(c => c.id === id);

acc.mMas = b => {
  const c = fichaDe(b.dataset.id), id = c.id, ultimo = c.planes[0];
  abrirDialogo(`<h3>${esc(nombreDe(c))}</h3>
    ${ultimo ? `<button class="m-op" data-a="mVer" data-id="${id}" data-rev="${ultimo.rev}"><span>Ver el plan actual<small>Plan ${ultimo.rev}, como lo ve el cliente</small></span><span class="ch">›</span></button>
    <button class="m-op" data-a="mHistorial" data-id="${id}"><span>Historial completo<small>${c.planes.length} ${c.planes.length === 1 ? "plan enviado" : "planes enviados"}</small></span><span class="ch">›</span></button>` : ""}
    <button class="m-op" data-a="mNombre" data-id="${id}"><span>Cambiar nombre y apellidos</span><span class="ch">›</span></button>
    <button class="m-op" data-a="mFecha" data-id="${id}"><span>Fecha de revisión<small>${c.revisar ? corta(c.revisar) : "Sin fecha"}</small></span><span class="ch">›</span></button>
    ${c.pro ? "" : `<button class="m-op" data-a="mEsMio" data-id="${id}"><span>Es mío<small>Sin profesional asignada</small></span></button>`}
    ${c.pro && mando(c) && otrasPro(c).length ? `<button class="m-op" data-a="mPasar" data-id="${id}"><span>Pasar a otra profesional<small>Ahora: ${esc(nombreDePro(c.pro))}${c.pro === nube.yo ? " (tú)" : ""}</small></span><span class="ch" aria-hidden="true">›</span></button>` : ""}
    ${c.borr ? `<button class="m-op peligro" data-a="descartar" data-id="${id}">Descartar el borrador</button>` : ""}
    ${mando(c) ? `<button class="m-op peligro" data-a="borrarCli" data-id="${id}">Borrar cliente</button>` : ""}`);
};
// Pasar a otra profesional (D5): ninguna marcada al abrir y «Pasar» desactivado hasta elegir.
acc.mPasar = b => {
  const c = fichaDe(b.dataset.id);
  abrirDialogo(`<h3>Pasar a otra profesional</h3><p class="note">${esc(nombreDe(c))} se lleva ${susCosas(c)}.</p>
    <div role="radiogroup" aria-label="Pasar a">${otrasPro(c).map(([u, n]) =>
      `<button class="m-op" role="radio" aria-checked="false" data-a="mPasarA" data-u="${u}"><span>${esc(n)}</span></button>`).join("")}</div>
    <div class="btns"><button class="btn" data-a="pasarSi" data-id="${c.id}" disabled>Pasar</button><button class="btn alt" data-a="cerrar">Cancelar</button></div>`);
};
acc.mPasarA = b => {
  for (const r of b.parentNode.children) r.setAttribute("aria-checked", r === b);
  const pasar = b.closest(".dlg").querySelector('[data-a="pasarSi"]');
  pasar.disabled = false;
  pasar.dataset.u = b.dataset.u;
};
// «Es mío» del PC, y cierra la hoja.
acc.mEsMio = b => { A.esMio(b); cerrarDialogo(); };

acc.mVer = b => abrirVista(ed.planes.find(p => p.id === b.dataset.id && p.rev === Number(b.dataset.rev)));

acc.mHistorial = b => {
  const c = fichaDe(b.dataset.id);
  abrirDialogo(`<h3>${esc(nombreDe(c))}</h3><p class="note">Toca un plan para verlo como lo vio el cliente.</p>
    ${c.planes.map(p => `<div class="m-hrow"><button class="m-op" data-a="mVer" data-id="${c.id}" data-rev="${p.rev}"><span>Plan ${p.rev}<small>Enviado el ${corta(p.fecha)}</small></span><span class="ch">›</span></button>
      ${p === c.planes[0] ? "" : `<button class="btn alt sm" data-a="mRevisarDesde" data-id="${c.id}" data-rev="${p.rev}">Revisar desde aquí</button>`}</div>`).join("")}`);
};
// Borrador a partir de un plan antiguo (A.revisarDesde del PC). La hoja deja su paso del historial a la pantalla del plan
// (cerrarDialogo(true), como en Mover); si ya hay borrador, antes se confirma.
acc.mRevisarDesde = b => {
  const { id, rev } = b.dataset;
  if (ed.borradores[id] && !("ok" in b.dataset))
    return abrirDialogo(`<h3>¿Sustituir el borrador?</h3><p>Ya hay un borrador de este cliente: se pierde y empieza uno nuevo desde el plan ${rev}.</p>
      <button class="btn peligro" data-a="mRevisarDesde" data-ok data-id="${id}" data-rev="${rev}">Sustituir</button><button class="btn alt" data-a="cerrar">Cancelar</button>`);
  cerrarDialogo(true);
  alDia();
  A.revisarDesde(b);
};

// Nombre y apellidos: formulario de Nuevo plan y de «Cambiar nombre». Mismo aviso que no bloquea si ya hay un
// cliente que se llama igual (puede ser otra persona) y error si el nombre está vacío.
const camposNombre = (id, nom = "", ape = "") => `<div class="m-f"><label class="lbl" for="n-nom">Nombre</label>
    <input class="inp" id="n-nom" data-c="mNombre" data-id="${id ?? ""}" autocomplete="off" autocapitalize="words" maxlength="${TOPES.nombre}" aria-describedby="n-err" value="${esc(nom)}">
    <p class="m-error" id="n-err"></p></div>
  <div class="m-f"><label class="lbl" for="n-ape">Apellidos (opcional)</label>
    <input class="inp" id="n-ape" data-c="mNombre" data-id="${id ?? ""}" autocomplete="off" autocapitalize="words" maxlength="${TOPES.nombre}" aria-describedby="n-dup" value="${esc(ape)}">
    <p class="note" id="n-dup" aria-live="polite"></p></div>`;
cam.mNombre = c => {
  $("n-err").textContent = "";
  $("n-nom").removeAttribute("aria-invalid");
  const completo = nombreCompleto($("n-nom").value, $("n-ape").value), buscado = normal(completo);
  if (largo(completo) > TOPES.nombre) $("n-err").textContent = demasiado(completo);
  const igual = buscado && clientesConocidos("todos").find(x => x.id !== c.dataset.id && normal(x.cli) === buscado);
  $("n-dup").textContent = igual ? `Ya tienes a ${igual.cli}. Si es otra persona, añade algo que la distinga.` : "";
};
// Campo obligatorio: su texto, o null con el error a la vista (id del error: el de aria-describedby).
function obligatorio(campo, error = "Escribe el nombre.") {
  const x = campo.value.trim();
  if (x) return x;
  $(campo.getAttribute("aria-describedby")).textContent = error;
  campo.setAttribute("aria-invalid", "true");
  campo.focus();
  return null;
}
// Cada campo admite 40, pero el tope es del nombre completo (el que lleva el plan).
const demasiado = completo => `Nombre y apellidos juntos: ${largo(completo)} de ${TOPES.nombre} caracteres. Acórtalos.`;
// El nombre escrito, o null (con el error a la vista) si está vacío o, con los apellidos, pasa del tope.
function leerNombre() {
  const nom = obligatorio($("n-nom")), ape = $("n-ape").value.trim(), completo = nombreCompleto(nom ?? "", ape);
  if (nom && largo(completo) > TOPES.nombre) {
    $("n-err").textContent = demasiado(completo);
    $("n-nom").setAttribute("aria-invalid", "true");
    $("n-nom").focus();
    return null;
  }
  return nom && { nom, ape };
}

acc.mNombre = b => {
  const c = fichaDe(b.dataset.id);
  abrirDialogo(`<h3>Nombre del cliente</h3><form class="m-form" id="m-form-nombre" data-id="${c.id}" novalidate>
    ${camposNombre(c.id, c.nom ?? c.cli, c.ape)}
    <p class="note">Los planes ya enviados conservan el nombre con el que se enviaron.</p>
    <button class="btn">Guardar</button><button type="button" class="btn alt" data-a="cerrar">Cancelar</button></form>`);
};
// Cambia el cliente y su borrador (si los tiene); el nombre de los planes enviados no cambia. El plan abierto aún sin
// cambios (v.prov) toma el nombre nuevo sin pasar a borrador: es un cambio del cliente, no del plan.
export function renombrar(id, nom, ape) {
  const borr = ed.borradores[id];
  if (v.prov?.id === id) v.prov = { id, b: cambiarNombre(v.prov.b, nom, ape) };
  guardar({ ...ed, clientes: ed.clientes.map(c => (c.id === id ? cambiarNombre(c, nom, ape) : c)),
    ...(borr && { borradores: { ...ed.borradores, [id]: cambiarNombre(borr, nom, ape) } }) });
}

// Fecha de revisión. Desde Mis planes (la del cliente): en el último plan enviado (solo la usa el editor; el cliente
// ya tiene el suyo) y en el borrador, si lo hay. Desde el plan abierto (data-borr): la del borrador, que
// irá en el plan siguiente.
acc.mFecha = b => {
  const borr = !!b.dataset.borr, c = fichaDe(b.dataset.id), actual = borr ? borradorDe(c.id).revisar : c.revisar;
  const dentro = n => { const d = new Date(); d.setDate(d.getDate() + 7 * n); return isoDe(d); };
  const ops = [["", "Sin fecha"], ...(actual && !SEMANAS.some(n => dentro(n) === actual) ? [[actual, `El ${corta(actual)}`]] : []),
    ...SEMANAS.map(n => [dentro(n), `En ${n} semanas`, corta(dentro(n))])];
  abrirDialogo(`<h3>Revisar el plan</h3><div role="radiogroup" aria-labelledby="dlg-t">${ops.map(([f, t, d]) =>
    `<button class="m-op" role="radio" aria-checked="${f === (actual ?? "")}" data-a="mFechaSi" data-id="${c.id}" data-f="${f}" ${borr ? 'data-borr="1"' : ""}><span>${t}${d ? `<small>${d}</small>` : ""}</span></button>`).join("")}</div>`);
};
// f: la fecha ISO o "" (sin fecha); soloBorr: desde el plan abierto. También la usa Mis planes del PC.
export function ponerRevisar(id, f, soloBorr) {
  const c = fichaDe(id), conFecha = x => { const { revisar, ...r } = x; return f ? { ...r, revisar: f } : r; };
  // Desde Mis planes con borrador, también en él: es el que pasa al plan siguiente. Desde el plan abierto aún sin
  // cambios, es su primer cambio: el provisional pasa a borrador.
  const borr = soloBorr ? borradorDe(id) : c.borr;
  if (soloBorr) v.prov = null;
  guardar({ ...ed,
    ...(c.planes.length && !soloBorr && { planes: ed.planes.map(p => (p === c.planes[0] ? conFecha(p) : p)) }),
    ...(borr && { borradores: { ...ed.borradores, [id]: conFecha(borr) } }) });
}
acc.mFechaSi = b => {
  ponerRevisar(b.dataset.id, b.dataset.f, !!b.dataset.borr);
  pintar();
  cerrarDialogo();
};

// ---------- Enlace (Reenviar y Generar) ----------
// Se enseña antes de copiarlo o compartirlo: después de esperar a la red, el navegador ya no deja copiar sin otro toque.

let enlace = null;   // el que se acaba de crear, para copiarlo o compartirlo
// Enlace corto del plan (30 días) en una hoja; espera: un elemento de la hoja abierta mientras se crea (si ya no
// está, la hoja se ha cerrado y no se abre otra).
async function hojaEnlace(plan, titulo, espera) {
  const url = await urlDe(plan), corto = await cortoDe(url, plan.id);
  if (!espera.isConnected) return;
  enlace = corto ?? url;
  const cabe = !!corto || new TextEncoder().encode(url).length <= MAX_ENLACE;
  abrirDialogo(cabe ? `<h3>${titulo}</h3>
    <p class="m-enlace">${esc(enlace)}</p>
    <p class="note">${corto ? "Caduca en 30 días." : "Sin conexión no se ha podido hacer el enlace corto. Este es el largo: funciona igual."}</p>
    ${navigator.share ? '<button class="btn" data-a="mCompartir">Compartir…</button>' : ""}
    <button class="btn ${navigator.share ? "alt" : ""}" data-a="mCopiar">Copiar enlace</button><button class="btn alt" data-a="cerrar">Cerrar</button>`
    : `<h3>No se ha podido crear</h3><p>Sin conexión, el enlace de este plan es demasiado largo para enviarlo. Vuelve a intentarlo con conexión desde «Reenviar enlace».</p>
    <button class="btn" data-a="cerrar">Entendido</button>`);
}

// Reenviar: enlace corto nuevo del último plan; el anterior sigue abierto hasta que caduca.
acc.mReenviar = b => {
  const c = fichaDe(b.dataset.id);
  abrirDialogo(`<h3>¿Reenviar el enlace?</h3>
    <p>Te damos un enlace nuevo del plan ${c.planes[0].rev}, válido 30 días. El que tiene ahora ${esc(c.nom ?? c.cli)} sigue abierto hasta que caduca.</p>
    <button class="btn" data-a="mReenviarSi" data-id="${c.id}">Crear enlace nuevo</button><button class="btn alt" data-a="cerrar">Cancelar</button>`);
};
acc.mReenviarSi = b => {
  b.disabled = true;
  b.textContent = "Creando el enlace…";
  return hojaEnlace(fichaDe(b.dataset.id).planes[0], "Enlace nuevo listo", b);
};
acc.mCopiar = async () => {
  try {
    await navigator.clipboard.writeText(enlace);
    cerrarDialogo();
    aviso("Enlace copiado. Pégalo en WhatsApp o en un correo.");
  } catch {
    aviso("No se ha podido copiar: mantén pulsado el enlace para copiarlo.");
  }
};
acc.mCompartir = async () => {
  try { await navigator.share({ title: "Tu plan de entreno", url: enlace }); cerrarDialogo(); } catch {}
};

// ---------- Nuevo plan ----------

function pantNuevo() {
  return `${cabecera("Nuevo plan", "Volver a Mis planes")}
    <main class="m-main"><form class="m-sc m-form" id="m-sc" data-form="nuevo" novalidate>
      ${camposNombre(null)}
      <p class="note">Solo el nombre: sin teléfono ni correo.</p>
      <button class="btn">Empezar el plan</button>
    </form></main>`;
}

document.addEventListener("submit", ev => {
  const f = ev.target;
  if (f.id !== "m-form-nombre" && f.dataset.form !== "nuevo") return;
  ev.preventDefault();
  const n = leerNombre();
  if (!n) return;
  if (f.id === "m-form-nombre") { renombrar(f.dataset.id, n.nom, n.ape); pintar(); cerrarDialogo(); return; }
  // Sigue en el paso de «Nuevo plan»: «atrás» vuelve a Mis planes.
  alDia();
  empezar(n.nom, n.ape);
});

// ---------- Día del plan ----------
// Pestañas «Pautas N» · días · «+»; en cada día, sus bloques con las tarjetas de los ejercicios, que se abren en su
// sitio con sus campos. Se guarda al escribir (sin repintar: el teclado sigue en su campo).

const LARGO_NOMBRE = 30;   // nombres de día y de bloque (Iris)
const AVISO_NOTA = 230;    // el contador de las notas sale a partir de aquí
const nombreDia = (d, i) => d.n?.trim() || `Día ${i + 1}`;
const fichaEj = id => bib()[id] ?? { n: "Ejercicio que ya no está", reg: "srp" };
const totalDia = d => d.bloques.reduce((s, x) => s + x.ej.length, 0);
const ejDelDia = (b, id) => b.dias[v.dia].bloques.flatMap(x => x.ej).find(e => e.id === id);
const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const cuenta = t => (largo(t) >= AVISO_NOTA ? `${largo(t)} de ${TOPES.nota}` : "");

// Pantalla hija cuyo contenido ya no está (enviado, borrado o cambiado desde otro dispositivo).
const yaNoEsta = (titulo, atras, texto) => `${cabecera(titulo, atras)}<div class="m-sc" id="m-sc" role="main"><p class="m-vacio">${texto}</p></div>`;
function pantDia() {
  const b = borr();
  if (!b) return yaNoEsta("Plan", "Volver a Mis planes", "Este plan ya no está abierto: se ha enviado o borrado desde otro dispositivo.");
  v.dia = Math.max(0, Math.min(v.dia, b.dias.length - 1));   // -1 es la pestaña «Pautas» del PC
  const d = b.dias[v.dia];
  const pautas = b.pautas.filter(conTexto).length;
  // El «+» va fuera del tablist (solo admite pestañas), pero en la misma fila deslizable.
  const tabs = `<div class="m-tabs"><div class="m-tl" role="tablist" aria-label="Pautas y días del plan">
    <button class="paut" role="tab" aria-selected="${m.pautas}" data-a="mPautas">Pautas${pautas ? ` <span class="m-num">${pautas}</span>` : ""}</button>
    ${b.dias.map((x, i) => { const sel = !m.pautas && i === v.dia;
      return `<button role="tab" aria-selected="${sel}" data-a="mDia" data-i="${i}" ${sel ? 'aria-haspopup="dialog" aria-description="Toca para cambiar el nombre o borrarlo"' : ""}>${esc(nombreDia(x, i))}</button>`; }).join("")}</div>
    ${b.dias.length < TOPES.dias ? '<button class="dnuevo" data-a="mDiaNuevo" aria-label="Añadir día">+</button>' : ""}</div>`;
  const fuera = quitadosDelEnviado(b);
  const cuerpo = m.pautas ? pautasPlan(b)
    : !d ? '<p class="m-vacio">Añade el primer día con «+».</p>'
    : `${fuera.length ? `<p class="note m-pista">Quitados del plan enviado: ${esc(fuera.join(", "))}</p>` : ""}${d.bloques.map((x, bi) => bloque(b, d, x, bi)).join("")}
      <button class="btn alt" data-a="mBloqueNuevo">+ Bloque nuevo</button>
      ${totalDia(d) > 1 ? '<p class="note m-pista">Mantén pulsado un ejercicio para moverlo.</p>' : ""}`;
  return `${cabecera(nombreDe(b), "Volver a Mis planes", '<button class="m-mas" data-a="mPlanMas" aria-label="Opciones del plan">⋯</button>')}
    <main class="m-main">${tabs}
    <div class="m-sc" id="m-sc" role="tabpanel">${cuerpo}</div>
    <div class="m-bar"><button class="btn alt" data-a="vistaPrevia">Vista previa</button><button class="btn" data-a="mGenerar">Generar enlace</button></div></main>`;
}

function bloque(b, d, x, bi) {
  const lleno = totalDia(d) >= TOPES.ejercicios, nombre = esc(x.n.trim() || "Bloque");
  return `<section class="m-blq" data-b="${bi}" aria-label="Bloque ${nombre}">
    <div class="m-bh"><span>${nombre}</span>${x.elegir ? '<span class="elige">el cliente elige uno</span>' : ""}
      <button class="m-mas" data-a="mBloqueMas" data-i="${bi}" aria-label="Opciones del bloque ${nombre}">⋯</button></div>
    <div class="m-ejs">${x.ej.map((e, j) => tarjetaEj(b, e, bi, j)).join("")}</div>
    ${lleno ? `<button class="m-anadir" disabled>Día completo: ${TOPES.ejercicios} de ${TOPES.ejercicios} ejercicios</button>`
      : `<button class="m-anadir" data-a="mAnadir" data-i="${bi}">+ Añadir ejercicio</button>`}
  </section>`;
}

// Tarjeta cerrada: la de la app (nombre, series × reps o duración, descanso si no es el de siempre, esfuerzo y peso).
function resumen(e, f, kg) {
  if (f.reg === "chk") {
    const p = [e.series || e.reps ? `${e.series ?? "—"} × ${e.reps || "—"}` : "", kg !== undefined ? `${coma(kg)} kg` : ""].filter(Boolean);
    return p.join(" · ") || "Casilla";
  }
  const p = [`${e.series ?? "—"} × ${(f.reg === "t" ? e.desc : e.reps) || "—"}`];
  if (e.des !== undefined && e.des !== DESCANSO) p.push(`descanso ${mmss(e.des)}`);
  if (e.esf !== undefined) p.push(`esfuerzo ${e.esf}`);
  return p.join(" · ");
}

// Campos del ejercicio abierto. Ids fijos (solo hay uno abierto): al repintar por un cambio de una compañera, el
// editor devuelve el foco al mismo campo.
const campo = (k, t, valor, extra = "") => `<div class="m-f"><label class="lbl" for="m-c-${k}">${t}</label>
  <input class="inp${k === "kg" ? " kg" : ""}" id="m-c-${k}" data-c="mEj" data-k="${k}" value="${esc(valor ?? "")}" placeholder="—" autocomplete="off" aria-describedby="m-c-err" ${extra}></div>`;
function descanso(e) {
  const s = e.des;
  return `<div class="m-f" role="group" aria-labelledby="m-l-des"><span class="lbl" id="m-l-des">Descanso</span>
    <div class="m-mins"><input class="inp" id="m-c-desm" data-c="mEj" data-k="des" inputmode="numeric" maxlength="2" value="${s === undefined ? "" : Math.floor(s / 60)}"
      placeholder="${Math.floor(DESCANSO / 60)}" aria-label="Minutos" aria-describedby="m-c-err"><span>min</span>
    <input class="inp" id="m-c-dess" data-c="mEj" data-k="des" inputmode="numeric" maxlength="2" value="${s === undefined ? "" : String(s % 60).padStart(2, "0")}"
      placeholder="${String(DESCANSO % 60).padStart(2, "0")}" aria-label="Segundos" aria-describedby="m-c-err"><span>s</span></div></div>`;
}
// Otros días del plan en los que sale el ejercicio (la nota general también se ve allí).
const otrosDias = (b, id) => b.dias.map((d, i) => [d, i]).filter(([d, i]) => i !== v.dia && d.bloques.some(x => x.ej.some(e => e.id === id)))
  .map(([d, i]) => nombreDia(d, i));

function tarjetaEj(b, e, bi, j) {
  const f = fichaEj(e.id), nombre = esc(nombreEj(f)), kg = b.pesos[e.id]?.kg, url = urlVideo(f.vid);
  if (m.ej !== e.id)
    return `<button class="m-card m-ej" data-a="mEj" data-id="${esc(e.id)}" aria-expanded="false"><div class="m-exh"><div><p class="m-exn">${nombre}${url ? ' <span class="m-vid" aria-label="tiene vídeo">▶</span>' : ""} ${marcaCambio(b, e, v.dia)}</p>
      <p class="m-rx">${resumen(e, f, kg)}</p></div>${kg !== undefined && f.reg !== "chk" ? `<span class="m-pill">${coma(kg)} kg</span>` : ""}</div></button>`;
  for (const k in errores) delete errores[k];
  const alt = alternativas(bib(), f).map(a => esc(nombreEj(bib()[a])));
  const series = campo("series", "Series", e.series, `inputmode="numeric" maxlength="2"`), esf = campo("esf", "Esfuerzo", e.esf, `inputmode="numeric" maxlength="2"`);
  const filas = f.reg === "srp"
    ? `<div class="m-campos">${series}${campo("reps", "Reps", e.reps, 'maxlength="12"')}${campo("kg", "Peso kg", kg === undefined ? "" : coma(kg), 'inputmode="decimal" maxlength="6"')}</div>
       <div class="m-campos d2">${descanso(e)}${esf}</div>`
    : f.reg === "t"
    ? `<div class="m-campos">${series}${campo("desc", "Duración", e.desc, 'maxlength="12"').replace('placeholder="—"', 'placeholder="30 s"')}<span></span></div>
       <div class="m-campos d2">${descanso(e)}${esf}</div>`
    : `<div class="m-campos">${series}${campo("reps", "Reps", e.reps, 'maxlength="12"')}${campo("kg", "Peso kg", kg === undefined ? "" : coma(kg), 'inputmode="decimal" maxlength="6"')}</div>`;
  // Nota del ejercicio para este cliente (todos los días) + nota solo de este día, que casi no se usará: el cliente
  // las ve seguidas en el mismo recuadro.
  const otros = otrosDias(b, e.id), general = b.notas?.[e.id] ?? "", conEspecifica = e.nota || m.especifica.has(`${v.dia}:${e.id}`);
  return `<div class="m-card m-ej abierta">
    <div class="m-exh"><div><button class="m-exn m-tit" data-a="mEj" data-id="${esc(e.id)}" aria-expanded="true">${nombre}</button>${url ? ` <a class="m-vid" href="${esc(url)}" target="_blank" rel="noopener" aria-label="Vídeo de ${nombre}">▶</a>` : ""} ${marcaCambio(b, e, v.dia)}
      ${f.oculta ? '<p class="m-alt warn">Oculto en la biblioteca</p>' : f.archivada && !f.base ? '<p class="m-alt warn">Borrado de la biblioteca</p>' : ""}
      ${alt.length ? `<p class="m-alt">alternativa: ${alt.join(", ")}</p>` : ""}</div>
      <button class="m-mas" data-a="mEjMas" data-id="${esc(e.id)}" data-b="${bi}" data-j="${j}" aria-label="Más opciones de ${nombre}">⋯</button></div>
    ${filas}
    <p class="m-error" id="m-c-err" aria-live="polite"></p>
    <div class="m-f m-nota"><label class="lbl" for="m-c-nota">Nota (opcional)</label>
      <textarea class="inp" id="m-c-nota" data-c="mNota" data-id="${esc(e.id)}" maxlength="${TOPES.nota}" aria-describedby="m-c-cont"
        placeholder="Se ve todos los días${otros.length ? ` (también en ${esc(otros.join(", "))})` : ""}">${esc(general)}</textarea>
      <span class="note m-cont" id="m-c-cont">${cuenta(general)}</span></div>
    ${conEspecifica ? `<div class="m-f m-nota"><label class="lbl" for="m-c-notad">Nota específica</label>
      <textarea class="inp" id="m-c-notad" data-c="mNotaDia" data-id="${esc(e.id)}" maxlength="${TOPES.nota}" aria-describedby="m-c-contd"
        placeholder="Solo este día; se añade a la de arriba">${esc(e.nota ?? "")}</textarea>
      <span class="note m-cont" id="m-c-contd">${cuenta(e.nota ?? "")}</span></div>`
    : otros.length ? `<button class="m-mas-nota" data-a="mEspecifica" data-id="${esc(e.id)}">+ Nota específica</button>` : ""}
  </div>`;
}

acc.mEj = b => {
  const id = b.dataset.id;
  m.ej = m.ej === id ? null : id;
  pintar();
  // La tarjeta que se abre entra entera en pantalla (si cabe), con el foco en su nombre.
  const t = document.querySelector(`[data-a="mEj"][data-id="${id}"]`);
  t?.focus();
  t?.closest(".m-card")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
};
acc.mEspecifica = b => { m.especifica.add(`${v.dia}:${b.dataset.id}`); pintar(); $("m-c-notad")?.focus(); };

// Números de los campos: vacío = sin valor; si no vale, no se guarda y se dice por qué (Iris: series ≤ 10, descanso
// 0–59 en min y s, peso con coma decimal).
const NUMEROS = { series: [1, TOPES.series, "Series"], esf: [1, 10, "Esfuerzo"] };
function leerCampo(k, x) {
  if (k === "kg") return !x ? { valor: null } : /^\d{1,3}([.,]\d{1,2})?$/.test(x) ? { valor: Number(x.replace(",", ".")) } : { error: "Peso: un número, como 12,5." };
  if (k === "des") {
    const [mi, s] = ["m-c-desm", "m-c-dess"].map(i => $(i).value.trim());
    if (!mi && !s) return {};
    const ok = [mi, s].every(n => !n || /^\d{1,2}$/.test(n) && Number(n) <= 59);
    return ok ? { valor: Number(mi || 0) * 60 + Number(s || 0) } : { error: "Descanso: minutos y segundos, de 0 a 59." };
  }
  if (NUMEROS[k]) {
    const [min, max, t] = NUMEROS[k];
    return !x ? {} : /^\d{1,2}$/.test(x) && Number(x) >= min && Number(x) <= max ? { valor: Number(x) } : { error: `${t}: de ${min} a ${max}.` };
  }
  return { valor: x || undefined };
}
// Errores a la vista en la tarjeta abierta, por campo (se rehacen al pintarla: los valores vuelven a los guardados).
const errores = {};
cam.mEj = c => {
  const k = c.dataset.k, id = m.ej, { valor, error } = leerCampo(k, c.value.trim());
  if (error) errores[k] = error; else delete errores[k];
  for (const i of k === "des" ? ["m-c-desm", "m-c-dess"] : [c.id]) $(i).setAttribute("aria-invalid", !!error);
  $("m-c-err").textContent = Object.values(errores).join(" ");
  if (error) return;
  if (k === "kg") return guardarBorrador(fijarPeso(borr(), id, valor));
  editar(b => { const e = ejDelDia(b, id); if (valor === undefined) delete e[k]; else e[k] = valor; });
};
// Notas: se guardan como se escriben (vacía = sin nota) y el contador sale cerca del tope.
cam.mNota = c => { C.notaGen(c); $("m-c-cont").textContent = cuenta(c.value); };
cam.mNotaDia = c => {
  editar(b => { const e = ejDelDia(b, c.dataset.id); if (c.value.trim()) e.nota = c.value; else delete e.nota; });
  $("m-c-contd").textContent = cuenta(c.value);
};

// ⋯ del ejercicio: Mover (a Ordenar), su ficha de la biblioteca y Quitar del día, con «Deshacer» en el aviso (el del
// editor).
acc.mEjMas = b => {
  const f = fichaEj(b.dataset.id);
  abrirDialogo(`<h3>${esc(nombreEj(f))}</h3>
    <button class="m-op" data-a="mMover" data-id="${b.dataset.id}"><span>Mover</span><span class="ch">›</span></button>
    ${seVe(bib()[b.dataset.id]) ? `<button class="m-op" data-a="mVerFicha" data-id="${b.dataset.id}"><span>Ver la ficha en la biblioteca</span><span class="ch">›</span></button>` : ""}
    <button class="m-op peligro" data-a="mQuitar" data-b="${b.dataset.b}" data-j="${b.dataset.j}">Quitar del día</button>`);
};
acc.mQuitar = b => {
  cerrarDialogo();
  m.ej = null;
  A.ejQuitar(b);
  document.querySelector(`[data-a="mAnadir"][data-i="${b.dataset.b}"]`)?.focus();
};

// ---------- Mover ----------
// Ordenar (desde «Mover» del ⋯): filas con asa ⠿ para arrastrar y ↑ ↓ (un puesto; en el borde del bloque pasan al
// vecino). En el día, el mismo arrastre al mantener pulsada una tarjeta cerrada.

// Dónde está el ejercicio id en los bloques del día ({ b, j }; no se repite en un día).
function donde(bloques, id) {
  for (const [b, x] of bloques.entries()) {
    const j = x.ej.findIndex(e => e.id === id);
    if (j >= 0) return { b, j };
  }
}
// La hoja deja su paso del historial a Ordenar (cerrarDialogo(true) no lo quita): «atrás» vuelve al día.
acc.mMover = b => {
  cerrarDialogo(true);
  m.p = "ordenar";
  pintar();
  const f = document.querySelector(`[data-a="mOrdMover"][data-id="${b.dataset.id}"]:not(:disabled)`);
  f?.focus();
  f?.closest(".m-ord")?.scrollIntoView({ block: "center" });
};
function pantOrdenar() {
  const d = borr()?.dias[v.dia];
  if (!d) return yaNoEsta("Ordenar", "Volver al día", "Este plan ya no está abierto.");
  const flecha = (bi, j, id, n, k, t, s) => `<button class="m-flecha" data-a="mOrdMover" data-id="${id}" data-d="${k}" aria-label="${t} ${n}"
    ${pasoEjercicio(d.bloques, bi, j, k) ? "" : "disabled"}>${s}</button>`;
  return `${cabecera("Ordenar", `Volver a ${nombreDia(d, v.dia)}`, '<button class="m-listo" data-a="mAtras">Listo</button>')}
    <div class="m-sc" id="m-sc" role="main"><p class="note">Arrastra ⠿ o usa las flechas; también pasan a otro bloque.</p>
    ${d.bloques.map((x, bi) => { const nb = esc(x.n.trim() || "Bloque");
      return `<section class="m-blq" data-b="${bi}" aria-label="Bloque ${nb}"><div class="m-bh"><span>${nb}</span></div>
      <div class="m-ejs">${x.ej.map((e, j) => { const n = esc(nombreEj(fichaEj(e.id)));
        return `<div class="m-ord m-ej" data-id="${esc(e.id)}"><span class="m-asa-ord" aria-hidden="true">⠿</span><b>${n}</b>
          ${flecha(bi, j, e.id, n, -1, "Subir", "↑")}${flecha(bi, j, e.id, n, 1, "Bajar", "↓")}</div>`; }).join("")}</div>
      <span class="m-fin"></span></section>`; }).join("")}</div>`;
}
// Al pasar a otro bloque, el aviso lo dice (también al lector). El foco sigue en la flecha (o en la otra, si llega
// al extremo del día).
acc.mOrdMover = b => {
  const id = b.dataset.id, k = Number(b.dataset.d);
  let cambia = null;
  editar(x => {
    // Si una compañera lo ha quitado o movido al extremo antes de repintar, no se mueve.
    const xs = x.dias[v.dia].bloques, de = donde(xs, id), a = de && pasoEjercicio(xs, de.b, de.j, k);
    if (!a) return;
    if (a.b !== de.b) cambia = xs[a.b].n.trim() || "Bloque";
    moverEjercicio(xs, de, a);
  }, true);
  if (cambia) aviso(`«${nombreEj(fichaEj(id))}» pasa a ${cambia}`);
  const f = document.querySelector(`[data-a="mOrdMover"][data-id="${id}"][data-d="${k}"]`);
  (f?.disabled ? document.querySelector(`[data-a="mOrdMover"][data-id="${id}"][data-d="${-k}"]`) : f)?.focus();
};

// Arrastre: la fila sigue al dedo (fija, por encima), un hueco marca dónde cae (en cualquier bloque) y al soltar se
// guarda. Cerca del borde de la lista, esta se desplaza sola mientras el dedo siga allí.
let drag = null, pulsa = null, arrastrado = false;
function empezarArrastre(el, y) {
  const r = el.getBoundingClientRect(), hueco = document.createElement("div");
  hueco.className = "m-hueco";
  hueco.style.height = r.height + "px";
  el.after(hueco);
  Object.assign(el.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px" });
  el.classList.add("alzada");
  drag = { el, hueco, dy: y - r.top, y, sc: $("m-sc") };
  arrastrado = true;
  navigator.vibrate?.(15);
  requestAnimationFrame(desplazar);
}
// El hueco va antes de la primera tarjeta (o final de bloque) cuyo centro quede por debajo del dedo.
function moverArrastre(y) {
  const { el, hueco, dy } = drag;
  drag.y = y;
  el.style.top = y - dy + "px";
  const marcas = [...document.querySelectorAll(".m-blq")].flatMap(x => [...x.querySelectorAll(".m-ej:not(.alzada)"), x.querySelector(".m-anadir, .m-fin")]);
  const dest = marcas.find(o => { const r = o.getBoundingClientRect(); return y < r.top + r.height / 2; }) ?? marcas.at(-1);
  if (dest.classList.contains("m-ej")) { if (dest.previousElementSibling !== hueco) dest.before(hueco); }
  else { const lista = dest.closest(".m-blq").querySelector(".m-ejs"); if (lista.lastElementChild !== hueco) lista.append(hueco); }
}
function desplazar() {
  if (!drag) return;
  const r = drag.sc.getBoundingClientRect(), k = drag.y < r.top + 48 ? -1 : drag.y > r.bottom - 48 ? 1 : 0;
  if (k) { drag.sc.scrollTop += 8 * k; moverArrastre(drag.y); }
  requestAnimationFrame(desplazar);
}
function soltar() {
  const { el, hueco } = drag, lista = hueco.parentElement, id = el.dataset.id;
  const a = { b: Number(hueco.closest(".m-blq").dataset.b), j: [...lista.children].filter(o => o !== el).indexOf(hueco) };
  hueco.remove();
  el.classList.remove("alzada");
  el.removeAttribute("style");
  drag = null;
  setTimeout(() => { arrastrado = false; }, 50);   // el clic que sigue al soltar no abre la tarjeta
  const de = donde(borr().dias[v.dia].bloques, id);
  if (de.b === a.b && de.j === a.j) return;
  editar(x => moverEjercicio(x.dias[v.dia].bloques, de, a), true);
}
function escucharArrastre() {
  document.addEventListener("pointerdown", ev => {
    if (ev.button > 0) return;
    const asa = ev.target.closest?.(".m-asa-ord");
    if (asa) { ev.preventDefault(); return empezarArrastre(asa.closest(".m-ej"), ev.clientY); }
    const card = ev.target.closest?.("button.m-ej");
    if (!card) return;
    const { clientX: x0, clientY: y0 } = ev;
    pulsa = { x0, y0, t: setTimeout(() => { pulsa = null; empezarArrastre(card, y0); }, 450) };
  });
  document.addEventListener("pointermove", ev => {
    if (drag) return moverArrastre(ev.clientY);
    if (pulsa && Math.hypot(ev.clientX - pulsa.x0, ev.clientY - pulsa.y0) > 8) { clearTimeout(pulsa.t); pulsa = null; }
  });
  for (const t of ["pointerup", "pointercancel"]) document.addEventListener(t, () => {
    if (pulsa) { clearTimeout(pulsa.t); pulsa = null; }
    if (drag) soltar();
  });
  document.addEventListener("click", ev => { if (arrastrado) { ev.stopPropagation(); ev.preventDefault(); } }, true);
  document.addEventListener("contextmenu", ev => { if (ev.target.closest?.(".m-ej")) ev.preventDefault(); });
  document.addEventListener("touchstart", () => {}, { passive: true });   // sin esto, Safari de iOS no pinta :active
}
// Durante el arrastre el dedo no desplaza la lista: touchmove no pasivo solo en las listas de ejercicios (lo pone
// pintarMovil), para no frenar el resto de desplazamientos (Iris). Tiene que estar antes de tocar: uno puesto a
// mitad del toque no puede pararlo (probado en Chrome).
const frenar = ev => { if (drag) ev.preventDefault(); };

// Pestañas: tocar el día elegido abre sus opciones.
acc.mPautas = () => { m.pautas = true; m.ej = null; pintar(); };
acc.mDia = b => {
  const i = Number(b.dataset.i);
  if (!m.pautas && i === v.dia) return hojaDia();
  v.dia = i;
  m.pautas = false;
  m.ej = null;
  pintar();
  $("m-sc").scrollTop = 0;
};
acc.mDiaNuevo = () => {
  editar(b => { b.dias.push(diaNuevo(b.dias.length)); v.dia = b.dias.length - 1; });
  m.pautas = false;
  m.ej = null;
  pintar();
  $("m-sc").scrollTop = 0;
};
function hojaDia() {
  const n = esc(nombreDia(borr().dias[v.dia], v.dia));
  abrirDialogo(`<h3>${n}</h3>
    <button class="m-op" data-a="mRenombrar" data-que="dia"><span>Cambiar el nombre</span><span class="ch">›</span></button>
    <button class="m-op peligro" data-a="mDiaBorrar">Borrar «${n}»</button>`);
}
acc.mDiaBorrar = () => {
  const d = borr().dias[v.dia], n = totalDia(d);
  abrirDialogo(`<h3>¿Borrar «${esc(nombreDia(d, v.dia))}»?</h3>
    <p>${n ? `Se ${n === 1 ? "quita su ejercicio" : `quitan sus ${n} ejercicios`} de este plan (siguen en la biblioteca).` : "Está vacío."}</p>
    <button class="btn peligro" data-a="mDiaBorrarSi">Borrar día</button><button class="btn alt" data-a="cerrar">Cancelar</button>`);
};
// El plan se queda con un día como mínimo (vacío, si era el último).
acc.mDiaBorrarSi = () => {
  editar(b => { b.dias.splice(v.dia, 1); if (!b.dias.length) b.dias.push(diaNuevo(0)); });
  v.dia = Math.max(0, v.dia - 1);
  m.ej = null;
  pintar();
  cerrarDialogo();
};

// Bloques.
acc.mBloqueNuevo = () => {
  editar(b => { const xs = b.dias[v.dia].bloques; xs.push({ n: `Bloque ${xs.length + 1}`, ej: [] }); }, true);
  const ultimo = [...document.querySelectorAll(".m-blq")].at(-1);
  ultimo?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  ultimo?.querySelector(".m-mas")?.focus();
};
acc.mBloqueMas = b => {
  const i = Number(b.dataset.i), xs = borr().dias[v.dia].bloques, x = xs[i], n = esc(x.n.trim() || "Bloque");
  abrirDialogo(`<h3>Bloque «${n}»</h3>
    <button class="m-op" data-a="mRenombrar" data-que="bloque" data-i="${i}"><span>Cambiar el nombre</span><span class="ch">›</span></button>
    <label class="m-op"><span class="g">El cliente elige uno<small>Hace solo uno de los ejercicios del bloque</small></span>
      <input type="checkbox" class="m-chk" data-c="mElegir" data-i="${i}" ${x.elegir ? "checked" : ""}></label>
    <button class="m-op" data-a="mBloqueMover" data-i="${i}" data-d="-1" ${i === 0 ? "disabled" : ""}>Subir</button>
    <button class="m-op" data-a="mBloqueMover" data-i="${i}" data-d="1" ${i === xs.length - 1 ? "disabled" : ""}>Bajar</button>
    <button class="m-op peligro" data-a="mBloqueBorrar" data-i="${i}">Borrar bloque</button>`);
};
cam.mElegir = c => editar(b => { const x = b.dias[v.dia].bloques[c.dataset.i]; if (c.checked) x.elegir = true; else delete x.elegir; }, true);
acc.mBloqueMover = b => {
  const i = Number(b.dataset.i), j = i + Number(b.dataset.d);
  editar(x => { const xs = x.dias[v.dia].bloques; [xs[i], xs[j]] = [xs[j], xs[i]]; }, true);
  cerrarDialogo();
  document.querySelector(`[data-a="mBloqueMas"][data-i="${j}"]`)?.focus();
};
// Con ejercicios, se confirma; vacío, se borra directamente.
acc.mBloqueBorrar = b => {
  const i = b.dataset.i, x = borr().dias[v.dia].bloques[i], n = x.ej.length;
  if (!n) return acc.mBloqueBorrarSi(b);
  abrirDialogo(`<h3>¿Borrar «${esc(x.n.trim() || "Bloque")}»?</h3>
    <p>Se ${n === 1 ? "quita su ejercicio" : `quitan sus ${n} ejercicios`} de este día (siguen en la biblioteca).</p>
    <button class="btn peligro" data-a="mBloqueBorrarSi" data-i="${i}">Borrar bloque</button><button class="btn alt" data-a="cerrar">Cancelar</button>`);
};
acc.mBloqueBorrarSi = b => {
  editar(x => x.dias[v.dia].bloques.splice(Number(b.dataset.i), 1), true);
  cerrarDialogo();
};

// Nombre de un día o de un bloque.
acc.mRenombrar = b => {
  const { que, i } = b.dataset, d = borr().dias[v.dia], actual = que === "dia" ? d.n : d.bloques[i].n;
  abrirDialogo(`<h3>Nombre del ${que === "dia" ? "día" : "bloque"}</h3><form class="m-form" id="m-form-texto" data-que="${que}" data-i="${i ?? ""}" novalidate>
    <div class="m-f"><label class="lbl" for="m-t">Nombre</label>
      <input class="inp" id="m-t" maxlength="${LARGO_NOMBRE}" autocomplete="off" autocapitalize="sentences" value="${esc(actual)}" aria-describedby="m-t-err">
      <p class="m-error" id="m-t-err"></p></div>
    <button class="btn">Guardar</button><button type="button" class="btn alt" data-a="cerrar">Cancelar</button></form>`);
};
document.addEventListener("submit", ev => {
  const f = ev.target;
  if (f.id !== "m-form-texto") return;
  ev.preventDefault();
  const n = obligatorio($("m-t"));
  if (!n) return;
  editar(b => { const d = b.dias[v.dia]; if (f.dataset.que === "dia") d.n = n; else d.bloques[f.dataset.i].n = n; }, true);
  cerrarDialogo();
});

// Lo general del plan (⋯ de la cabecera): cliente, revisión y nota para el cliente.
acc.mPlanMas = () => {
  const b = borr();
  abrirDialogo(`<h3>${esc(nombreDe(b))}</h3>
    <button class="m-op" data-a="mNombre" data-id="${v.cli}"><span>Cambiar nombre y apellidos</span><span class="ch">›</span></button>
    <button class="m-op" data-a="mFecha" data-id="${v.cli}" data-borr="1"><span>Revisar el plan<small>${b.revisar ? `El ${corta(b.revisar)}` : "Sin fecha"}</small></span><span class="ch">›</span></button>
    <button class="m-op" data-a="mNotaPlan"><span class="g">Nota para el cliente<small class="m-2l">${b.nota?.trim() ? esc(b.nota) : "Sin nota"}</small></span><span class="ch">›</span></button>`);
};
acc.mNotaPlan = () => {
  const t = borr().nota ?? "";
  abrirDialogo(`<h3>Nota para el cliente</h3>
    <div class="m-f m-nota"><label class="lbl" for="m-np">La ve al principio del plan</label>
      <textarea class="inp" id="m-np" data-c="mNotaPlan" maxlength="${TOPES.nota}" placeholder="Si algo duele, para y escríbeme." aria-describedby="m-np-cont">${esc(t)}</textarea>
      <span class="note m-cont" id="m-np-cont">${cuenta(t)}</span></div>
    <p class="note">Se guarda sola. Dato de salud: va dentro del enlace.</p>
    <button class="btn" data-a="cerrar">Listo</button>`);
};
cam.mNotaPlan = c => {
  editar(b => { if (c.value.trim()) b.nota = c.value; else delete b.nota; });
  $("m-np-cont").textContent = cuenta(c.value);
};

// Pestaña «Pautas»: las guardadas, con casilla (puesta = el plan lleva una con su título, quizá retocada en el PC), y
// las escritas solo para este plan, que al desmarcarlas se quitan.
function pautasPlan(b) {
  const guardadas = new Set(ed.pautas.map(p => normal(p.t)));
  // Las puestas llevan «Editar» (y las propias, ☆) fuera del <label>: tocarlos no marca ni desmarca. i: su sitio en b.pautas.
  const fila = (id, t, x, data, i, extra = "", guardar = false) => `<div class="m-li m-pa"><label class="m-lab"><span class="g"><b>${esc(t.trim() || "Sin título")}</b>${extra}${x.trim() ? `<small class="m-2l">${esc(x)}</small>` : ""}</span>
    <input type="checkbox" class="m-chk" id="${id}" ${data} ${i === undefined ? "" : "checked"}></label>
    ${i === undefined ? "" : `<button class="m-ed" data-a="mPautaEd" data-i="${i}" aria-label="Editar la pauta ${esc(t.trim() || "sin título")}">Editar</button>`}
    ${guardar ? `<button class="m-ed" data-a="pautaGuardar" data-i="${i}" aria-label="Guardar en mis pautas" title="Guardar en mis pautas">☆</button>` : ""}</div>`;
  const filas = [...ed.pautas.map(p => { const i = b.pautas.findIndex(q => normal(q.t) === normal(p.t)), puesta = b.pautas[i];
      return fila(`m-pa-${p.id}`, p.t, (puesta ?? p).x, `data-c="mPauta" data-id="${p.id}"`, puesta ? i : undefined,
        puesta && puesta.x.trim() !== p.x.trim() ? ' <small class="m-ada">adaptada</small>' : ""); }),
    ...b.pautas.map((p, i) => [p, i]).filter(([p]) => !guardadas.has(normal(p.t)) && conTexto(p))
      .map(([p, i]) => fila(`m-pp-${i}`, p.t, p.x, `data-c="mPautaPropia" data-i="${i}"`, i, "", true))];
  return `<p class="note">El cliente las ve al principio del plan.</p>
    ${filas.length ? `<div class="m-lista">${filas.join("")}</div>` : '<p class="m-vacio">Aún no tienes pautas.</p>'}
    <button class="m-anadir" data-a="mPautaNueva">+ Pauta nueva</button>`;
}
// Tope de pautas por plan: al añadir una más, aviso en vez de añadirla.
const pautasLlenas = () => borr().pautas.length >= TOPES.pautas
  && (aviso(`Un plan lleva como mucho ${TOPES.pautas} pautas. Quita alguna para añadir otra.`), true);
cam.mPauta = c => {
  if (c.checked && pautasLlenas()) { c.checked = false; return; }
  const p = ed.pautas.find(x => x.id === c.dataset.id);
  editar(b => { b.pautas = c.checked ? [...b.pautas, { t: p.t, x: p.x }] : b.pautas.filter(q => normal(q.t) !== normal(p.t)); }, true);
  $(c.id)?.focus();
};
cam.mPautaPropia = c => { editar(b => b.pautas.splice(Number(c.dataset.i), 1), true); };
// Pauta nueva: la de este plan (m-form-pauta) o una guardada (m-form-pautaG, desde «Pautas»).
// Con p ({ t, x, i }): rellenada, para retocar la pauta i del plan (m-form-pautaEd).
const formPauta = (titulo, id, nota, boton, p) => abrirDialogo(`<h3>${titulo}</h3><form class="m-form" id="${id}" ${p ? `data-i="${p.i}"` : ""} novalidate>
    <div class="m-f"><label class="lbl" for="m-pt">Título</label>
      <input class="inp" id="m-pt" maxlength="60" autocomplete="off" autocapitalize="sentences" aria-describedby="m-pt-err" value="${esc(p?.t ?? "")}"><p class="m-error" id="m-pt-err"></p></div>
    <div class="m-f m-nota"><label class="lbl" for="m-px">Texto</label><textarea class="inp" id="m-px" maxlength="${TOPES.pauta}">${esc(p?.x ?? "")}</textarea></div>
    <p class="note">${nota}</p>
    <button class="btn">${boton}</button><button type="button" class="btn alt" data-a="cerrar">Cancelar</button></form>`);
acc.mPautaNueva = () => pautasLlenas() || formPauta("Pauta para este plan", "m-form-pauta", "Solo para este plan. Para tenerla en otros, créala en «Pautas».", "Añadir al plan");
// Retocar una pauta puesta: solo cambia la del plan (b.pautas[i]), no la guardada. Con otro título deja de ser la guardada y
// pasa a ser propia; el título no puede ser el de otra pauta del plan (se emparejan por título y quedaría una oculta).
acc.mPautaEd = b => {
  const i = Number(b.dataset.i), p = borr().pautas[i];
  if (p) formPauta("Editar la pauta", "m-form-pautaEd", "Solo cambia en este plan, no en tus pautas guardadas.", "Guardar", { ...p, i });
};
document.addEventListener("submit", ev => {
  const f = ev.target;
  if (!["m-form-pauta", "m-form-pautaG", "m-form-pautaEd"].includes(f.id)) return;
  ev.preventDefault();
  const t = obligatorio($("m-pt"), "Escribe el título."), x = $("m-px").value.trim();
  if (!t) return;
  if (f.id === "m-form-pautaEd") {
    const i = Number(f.dataset.i);
    if (borr().pautas.some((q, j) => j !== i && normal(q.t) === normal(t))) {
      $("m-pt-err").textContent = "Ya hay otra pauta con ese título en el plan.";
      $("m-pt").setAttribute("aria-invalid", "true");
      $("m-pt").focus();
      return;
    }
    editar(b => { b.pautas[i] = { t, x }; }, true);
  } else if (f.id === "m-form-pauta") editar(b => b.pautas.push({ t, x }), true);
  else { conPautas(p => p.push({ id: nuevoId(), t, x })); pintar(); }
  cerrarDialogo();
});

// Generar: el plan pasa a Mis planes (como en el PC) y su enlace sale en una hoja allí. Si falta algo, lo dice el
// diálogo del editor.
acc.mGenerar = async b => {
  b.disabled = true;   // doble toque: un solo enlace (como en el PC)
  // Y el segundo toque no cierra la hoja, cuyo «Cerrar» sale en el mismo sitio (Android real, S2): 600 ms sin toques en ella.
  const tragar = e => { if (e.target.closest?.("#capa")) { e.stopImmediatePropagation(); e.preventDefault(); } };
  addEventListener("click", tragar, true);
  setTimeout(() => removeEventListener("click", tragar, true), 600);
  let plan;
  try { plan = await planParaGenerar(); } finally { b.disabled = false; }
  if (!plan) return;
  guardar(guardarGenerado(ed, plan, hoy(), nube?.yo));
  v.prov = null;
  m.p = "planes";
  m.abierto = plan.id;
  m.ej = null;
  pintar();
  await desapilar();   // el paso del plan, antes de apilar el de la hoja
  abrirDialogo(`<h3>Plan ${plan.rev} guardado</h3><p class="note" id="m-espera">Creando el enlace…</p>`);
  await hojaEnlace(plan, `Plan ${plan.rev} listo`, $("m-espera"));
};

// ---------- Añadir ejercicio y Biblioteca ----------
// Las dos: buscador, filtros por zona y la lista. La búsqueda mira en toda la biblioteca; el filtro solo recorta lo
// que se ve («N más en otras zonas ›»). Al escribir o filtrar solo se rehacen los resultados (no el campo).

const vivas = () => Object.entries(bib()).filter(([, f]) => !f.archivada)
  .sort((a, b) => orden.compare(nombreEj(a[1]), nombreEj(b[1])));
// Clave del filtro de zona (también el del PC): el índice en ZONAS, o «s» (sin zona).
export const claveZona = f => (ZONAS[f.zona] ? String(f.zona) : "s");
export const nombreZona = k => ZONAS[k] ?? SIN_ZONA;
const miniatura = f => `<span class="m-thumb${f.vid ? " v" : ""}" aria-hidden="true">${f.vid ? "▶" : f.reg === "chk" ? "✓" : "—"}</span>`;

// Zonas con ejercicios, por cuántos tienen en la biblioteca entera (no se recolocan al escribir), y «Sin zona» al
// final; el número cuenta lo que encuentra la búsqueda.
function filtros(todas, halladas) {
  const n = (xs, k) => xs.filter(([, f]) => claveZona(f) === k).length;
  const zs = ZONAS.map((_, i) => String(i)).filter(k => n(todas, k)).sort((a, b) => n(todas, b) - n(todas, a));
  if (n(todas, "s")) zs.push("s");
  const chip = (k, t, c) => `<button class="chip" data-a="mFiltro" data-f="${k}" aria-pressed="${m.filtro === k}">${t} <span class="m-num">${c}</span></button>`;
  return `<div class="m-filtros" role="group" aria-label="Zonas">${chip("", "Todos", halladas.length)}${zs.map(k => chip(k, nombreZona(k), n(halladas, k))).join("")}</div>`;
}
function resultados() {
  const anadir = m.p === "anadir", todas = vivas(), d = anadir && borr().dias[v.dia], lleno = anadir && totalDia(d) >= TOPES.ejercicios;
  const t = m.buscaEj.trim();
  // «+ Crear «…»»: no sale si ya hay uno que se llama así (también oculto).
  const ocultas = anadir ? fichasOcultas() : [];
  const crear = anadir && t && !hayIgual([...todas, ...ocultas], t)
    ? `<button class="m-anadir" data-a="mCrear" ${lleno ? "disabled" : ""}>+ Crear «${esc(t)}» en la biblioteca</button>` : "";
  if (!todas.length) return `<p class="m-vacio">${anadir ? "La biblioteca está vacía: escribe el nombre para crear el ejercicio."
    : "Aún no hay ejercicios. Crea el primero con «+ Ejercicio nuevo»."}</p>${crear}`;
  if (!todas.some(([, f]) => claveZona(f) === m.filtro)) m.filtro = "";
  const q = buscable(t), halladas = todas.filter(([, f]) => buscable(f.n).includes(q));
  const xs = halladas.filter(([, f]) => !m.filtro || claveZona(f) === m.filtro), fuera = halladas.length - xs.length;
  const mas = fuera ? `<button class="m-anadir" data-a="mFiltro" data-f="">${fuera === 1 ? "1 más" : `${fuera} más`} en otras zonas ›</button>` : "";
  // Sin nada hallado, sin filtros: todas las zonas a 0 no sirven y empujan «+ Crear» (Iris, 2026-12-08).
  const oc = ocultosHallados(ocultas, q, lleno);
  if (!xs.length) return `${halladas.length ? filtros(todas, halladas) : ""}${oc ? "" : `<p class="m-vacio">${fuera ? `No hay en ${nombreZona(m.filtro)}.` : "No está en la biblioteca."}</p>`}${mas}${oc}${crear}`;
  const en = new Set(anadir ? d.bloques.flatMap(x => x.ej.map(e => e.id)) : []);
  const fila = ([id, f]) => {
    const detalle = en.has(id) ? "Ya está en este día" : m.filtro ? "" : nombreZona(claveZona(f));
    return `<button class="m-li" data-a="${anadir ? "mAnadirEj" : "mFicha"}" data-id="${id}" ${en.has(id) || lleno ? "disabled" : ""}>${miniatura(f)}
      <span class="g"><b>${esc(nombreEj(f))}</b>${urlVideo(f.vid) ? ' <span class="m-vid" aria-label="tiene vídeo">▶</span>' : ""}${detalle ? `<small>${detalle}</small>` : ""}</span><span class="ch" aria-hidden="true">${anadir ? "+" : "›"}</span></button>`;
  };
  return `${filtros(todas, halladas)}
    ${lleno ? `<p class="m-error">Día completo: ${TOPES.ejercicios} de ${TOPES.ejercicios} ejercicios.</p>` : ""}
    <div class="m-lista">${xs.map(fila).join("")}</div>${t ? mas : ""}${oc}${crear}`;
}
// Al añadir, la búsqueda encuentra también los ocultos, apagados y con «Mostrar y añadir» (Iris).
function ocultosHallados(ocultas, q, lleno) {
  if (m.p !== "anadir" || !q) return "";
  const xs = ocultas.filter(([, f]) => buscable(f.n).includes(q));
  return xs.length ? `<div class="m-lista m-oc">${xs.map(([id, f]) => `<div class="m-li">${miniatura(f)}<span class="g"><b>${esc(nombreEj(f))}</b><small>Oculto</small></span>
    <button class="mostrar" data-a="mMostrarAnadir" data-id="${id}" ${lleno ? "disabled" : ""}>Mostrar y añadir</button></div>`).join("")}</div>
    <p class="note">Está oculto: al añadirlo vuelve a salir en la biblioteca.</p>` : "";
}
const buscador = () => `<input class="inp" id="m-busca" type="search" placeholder="Buscar ejercicio" aria-label="Buscar ejercicio" data-c="mBuscarEj" value="${esc(m.buscaEj)}">
  <div id="m-res" class="m-res">${resultados()}</div>`;
function rehacer() {
  const xs = desliz();
  $("m-res").innerHTML = resultados();
  ponerDesliz(xs);
}
cam.mBuscarEj = c => { m.buscaEj = c.value; rehacer(); };
acc.mFiltro = b => {
  m.filtro = b.dataset.f;
  rehacer();
  document.querySelector(`.m-filtros [data-f="${m.filtro}"]`)?.focus();
};

acc.mAnadir = b => {
  m.bloque = Number(b.dataset.i);
  m.buscaEj = m.filtro = "";
  m.p = "anadir";
  apilar();
  pintar();
};
function pantAnadir() {
  const x = borr()?.dias[v.dia]?.bloques[m.bloque];
  if (!x) return yaNoEsta("Añadir", "Volver al día", "Este bloque ya no está.");
  return `${cabecera(`Añadir a ${x.n.trim() || "Bloque"}`, "Volver al día")}<div class="m-sc" id="m-sc" role="main">${buscador()}</div>`;
}
// Se añade al final del bloque, abierto, y se vuelve al día; pasos: los del historial que se quitan (el de Añadir y,
// si se acaba de crear, el de su hoja).
async function anadirEj(id, pasos, creado) {
  editar(x => x.dias[v.dia].bloques[m.bloque].ej.push(entradaDe(id)));
  m.ej = id;
  m.p = "dia";
  pintar();
  const n = nombreEj(bib()[id]);
  aviso(creado ? `«${n}» creado en la biblioteca y añadido` : `Añadido: ${n}`);
  const t = document.querySelector(`[data-a="mEj"][data-id="${id}"]`);
  t?.focus();
  t?.closest(".m-card")?.scrollIntoView({ block: "nearest" });
  while (pasos--) await desapilar();
}
acc.mAnadirEj = b => anadirEj(b.dataset.id, 1);
acc.mMostrarAnadir = b => {
  const id = b.dataset.id;
  ocultar(id, false);
  anadirEj(id, 1);
};

// Al final: «Ocultos (N)», con «Mostrar» (Iris), y dónde está el Excel, que solo va en el ordenador.
function pantBib() {
  const ocultas = fichasOcultas();
  const oc = ocultas.length ? `<details class="m-oc"${v.ocAbiertos ? " open" : ""}><summary>Ocultos (${ocultas.length})</summary>
    <div class="m-lista">${ocultas.map(([id, f]) => `<div class="m-li">${miniatura(f)}<span class="g"><b>${esc(nombreEj(f))}</b><small>${nombreZona(claveZona(f))}</small></span>
      <button class="mostrar" data-a="fichaMostrar" data-id="${id}" aria-label="Mostrar ${esc(nombreEj(f))}">Mostrar</button></div>`).join("")}</div></details>` : "";
  return `${cabecera("Biblioteca")}<div class="m-sc" id="m-sc" role="main">
    <button class="btn" data-a="mFichaNueva">+ Ejercicio nuevo</button>${buscador()}${oc}
    <p class="m-pie">Para cambiar muchos a la vez, en el ordenador: Biblioteca ▸ Descargar en Excel.</p></div>${barra()}`;
}

// Ejercicio nuevo (Biblioteca o «+ Crear» de Añadir): nombre y zona, opcional (Basti, 2026-12-09: «Sin zona»). Cómo se
// registra sale de la zona (Cardio: tiempo; Movilidad: casilla; el resto, series y reps) y se cambia en la ficha. El
// id lo da la clínica: pide conexión.
export const opcionesZona = z => `<option value="" ${ZONAS[z] ? "" : "selected"}>${SIN_ZONA}</option>
  ${ZONAS.map((t, i) => `<option value="${i}" ${i === z ? "selected" : ""}>${t}</option>`).join("")}`;
function hojaNueva(n) {
  const x = m.p === "anadir" && borr().dias[v.dia].bloques[m.bloque];
  abrirDialogo(`<h3>Ejercicio nuevo</h3><form class="m-form" id="m-form-ficha" novalidate>
    <div class="m-f"><label class="lbl" for="m-fn">Nombre</label>
      <input class="inp" id="m-fn" autocomplete="off" autocapitalize="sentences" value="${esc(n)}" aria-describedby="m-fn-err"><p class="m-error" id="m-fn-err"></p></div>
    <div class="m-f"><label class="lbl" for="m-fz">Zona</label>
      <select class="inp" id="m-fz">${opcionesZona(zonaDe(n))}</select></div>
    <p class="note">${x ? `Se añade al bloque ${esc(x.n.trim() || "Bloque")}. ` : ""}El vídeo y las indicaciones, después en su ficha.</p>
    <button class="btn">${x ? "Crear y añadir" : "Crear"}</button><button type="button" class="btn alt" data-a="cerrar">Cancelar</button></form>`);
  if (n) $("m-fz").focus();
}
acc.mFichaNueva = () => hojaNueva("");
acc.mCrear = () => hojaNueva(m.buscaEj.trim());
document.addEventListener("submit", async ev => {
  const f = ev.target;
  if (f.id !== "m-form-ficha") return;
  ev.preventDefault();
  const n = obligatorio($("m-fn")), z = $("m-fz").value;
  if (!n) return;
  const zona = z ? Number(z) : undefined;
  const r = await fichaNueva({ n, ...(zona !== undefined && { zona }), reg: REG_DE_ZONA[zona] ?? "srp" }, f.querySelector(".btn"));
  if (!r || $("capa").hidden) return;   // sin conexión (lo dice el aviso) o la hoja ya se ha cerrado
  guardar(r.editor);
  cerrarDialogo(true);   // su paso del historial pasa a la ficha (o se quita al volver al día)
  if (m.p === "anadir") return anadirEj(r.id, 2, true);
  abrirFicha(r.id, "bib");
  aviso(`«${n}» creado en la biblioteca`);
});

// ---------- Ficha ----------
// Se guarda al escribir, con las acciones del editor de PC (cambiarFicha, fvid, falt…) sobre v.sel.

function abrirFicha(id, desde) {
  v.sel = id;
  m.desdeFicha = desde;
  m.p = "ficha";
  pintar();
}
acc.mFicha = b => { apilar(); abrirFicha(b.dataset.id, "bib"); };
// Desde el ⋯ del ejercicio: la hoja deja su paso a la ficha, y «atrás» vuelve al día.
acc.mVerFicha = b => { cerrarDialogo(true); abrirFicha(b.dataset.id, "dia"); };

const REGS = Object.entries(REG_HOJA);   // los mismos nombres en el PC, el móvil y el Excel
function pantFicha() {
  const f = bib()[v.sel], volver = m.desdeFicha === "dia" ? "Volver al día" : "Volver a la Biblioteca";
  if (!seVe(f)) return yaNoEsta("Ejercicio", volver, "Este ejercicio ya no está en la biblioteca.");
  // De base (maqueta de Iris): el nombre de base como placeholder (vaciar = volver a él), zona y registro sin cambiar.
  const b = f.base && deBase(v.sel), propio = b && f.n !== b.n;
  const alt = (f.alt ?? []).filter(a => bib()[a]), opciones = vivas().filter(([a]) => a !== v.sel && !alt.includes(a)), nota = f.nota ?? "";
  const def = f.def ?? {};
  return `${cabecera(nombreEj(f), volver)}
    <div class="m-sc" id="m-sc" role="main">
      ${f.oculta ? '<p class="oculto">Oculto · no sale en la biblioteca ni al añadir</p>' : ""}
      <div class="m-f"><label class="lbl" for="f-n">Nombre</label>
        <input class="inp" id="f-n" data-c="mFn" autocomplete="off" autocapitalize="sentences" value="${esc(b && !propio ? "" : f.n)}" placeholder="${esc(b ? b.n : "Sentadilla")}">
        ${b ? `<span class="base" id="f-n-base">${notaBase(b, propio)}</span>` : ""}</div>
      ${b ? `<div class="m-campos d2"><div class="m-f"><span class="lbl">Zona</span><span class="inp ro">${ZONAS[b.zona]}</span></div>
        <div class="m-f"><span class="lbl">Se registra con</span><span class="inp ro">${REG_HOJA[b.reg]}</span></div></div>`
      : `<div class="m-f" role="group" aria-labelledby="f-l-reg"><span class="lbl" id="f-l-reg">Se registra con</span>
        <div class="chips">${REGS.map(([k, t]) => `<button class="chip" data-a="mReg" data-v="${k}" aria-pressed="${f.reg === k}">${t}</button>`).join("")}</div></div>
      <div class="m-f"><label class="lbl" for="f-z">Zona</label><select class="inp" id="f-z" data-c="mZona">${opcionesZona(f.zona)}</select></div>`}
      <div class="m-f"><label class="lbl" for="f-vid">Vídeo (enlace)</label>
        <input class="inp" id="f-vid" type="url" data-c="fvid" maxlength="${MAX_VIDEO}" value="${esc(f.vid)}" placeholder="https://youtu.be/…" autocapitalize="none" autocorrect="off" spellcheck="false" aria-describedby="f-vid-ok">
        <p class="note" id="f-vid-ok">${notaVideo(f.vid)}</p></div>
      <div class="m-f m-nota"><label class="lbl" for="f-nota">Indicaciones</label>
        <textarea class="inp" id="f-nota" data-c="mFnota" maxlength="${TOPES.nota}" placeholder="Cómo se hace, en 1-3 frases" aria-describedby="f-cont">${esc(nota)}</textarea>
        <span class="note m-cont" id="f-cont">${cuenta(nota)}</span></div>
      <div class="m-f"><span class="lbl">Alternativas (mismos músculos)</span>
        ${alt.length ? `<div class="chips">${alt.map(a => { const x = esc(nombreEj(bib()[a]));
          return `<button class="chip" data-a="mAltQuitar" data-v="${a}" aria-label="Quitar ${x}">${x}<span class="x" aria-hidden="true">×</span></button>`; }).join("")}</div>` : ""}
        ${opciones.length ? `<select class="inp" id="f-alt" data-c="mAlt" aria-label="Añadir alternativa"><option value="">+ Añadir alternativa</option>
          ${opciones.map(([a, x]) => `<option value="${a}">${esc(nombreEj(x))}</option>`).join("")}</select>` : ""}</div>
      <div class="m-f"><span class="lbl">Por defecto al añadirlo a un plan</span><div class="m-campos">
        <div class="m-f"><label class="lbl" for="f-ds">Series</label><input class="inp" id="f-ds" type="number" inputmode="numeric" min="1" max="${TOPES.series}" data-c="fdef" data-k="series" value="${def.series ?? ""}" placeholder="${f.reg === "srp" ? 3 : ""}"></div>
        ${f.reg === "t"
          ? `<div class="m-f"><label class="lbl" for="f-dd">Duración</label><input class="inp" id="f-dd" data-c="fdef" data-k="desc" maxlength="${MAX_REPS}" value="${esc(def.desc)}" placeholder="8 min"></div>`
          : `<div class="m-f"><label class="lbl" for="f-dr">Reps</label><input class="inp" id="f-dr" data-c="fdef" data-k="reps" maxlength="${MAX_REPS}" value="${esc(def.reps)}" placeholder="${f.reg === "srp" ? 10 : ""}"></div>`}
        <div class="m-f"><label class="lbl" for="f-des">Descanso</label><input class="inp" id="f-des" data-c="mDes" value="${def.des != null ? mmss(def.des) : ""}" placeholder="${mmss(DESCANSO)}" aria-describedby="f-des-mal"></div>
      </div><p class="m-error" id="f-des-mal" hidden>Descanso en minutos y segundos (1:30) o en segundos (90).</p></div>
      ${b ? `<p class="note">Ejercicio de base. Se guarda solo; lo que dejes vacío sigue como en la base. Los cambios le llegan a cada cliente con el siguiente plan que le envíes.</p>
      ${f.oculta ? `<button class="btn" data-a="fichaMostrar" data-id="${v.sel}">Volver a mostrar</button>` : '<button class="btn alt" data-a="mOcultar">Ocultar de la biblioteca</button>'}`
      : `<p class="note">Se guarda sola. Los cambios le llegan a cada cliente con el siguiente plan que le envíes.</p>
      <button class="btn peligro" data-a="mFichaBorrar">Borrar de la biblioteca</button>`}
    </div>`;
}
cam.mFn = c => {
  cambiarFicha({ n: c.value });
  const h = document.querySelector(".m-hd h1");
  h.textContent = nombreEj(bib()[v.sel]);
  h.classList.toggle("corta", h.scrollWidth > h.clientWidth);
  const b = deBase(v.sel);
  if (b) $("f-n-base").innerHTML = notaBase(b, bib()[v.sel].n !== b.n);
};
// Ocultar (Iris): vuelve a donde se abrió la ficha, con «Deshacer» en el aviso (el del editor).
acc.mOcultar = async () => {
  m.p = m.desdeFicha;
  A.fichaOcultar();
  await desapilar();
};
// Descanso por defecto en m:ss, como en el día y en el Excel (Iris): «1:30», «90» o «90 s»; vacío = quitarlo.
cam.mDes = c => {
  const s = segundosDe(c.value), mal = Number.isNaN(s) || s > 3600;
  $("f-des-mal").hidden = !mal;
  c.setAttribute("aria-invalid", mal);
  if (mal) return;
  const def = { ...bib()[v.sel].def };
  if (s === undefined) delete def.des; else def.des = s;
  cambiarFicha({ def: Object.keys(def).length ? def : undefined });
};
cam.mFnota = c => { cambiarFicha({ nota: c.value }); $("f-cont").textContent = cuenta(c.value); };
cam.mZona = c => cambiarFicha({ zona: c.value ? Number(c.value) : undefined });
// Los que repintan la ficha devuelven el foco a su sitio.
acc.mReg = b => { cambiarFicha({ reg: b.dataset.v }, true); document.querySelector(`[data-a="mReg"][data-v="${b.dataset.v}"]`)?.focus(); };
cam.mAlt = c => { C.falt(c); $("f-alt")?.focus(); };
acc.mAltQuitar = b => { A.faltQuitar(b); $("f-alt")?.focus(); };
acc.mFichaBorrar = () => abrirDialogo(`<h3>¿Borrar «${esc(nombreEj(bib()[v.sel]))}»?</h3>
  <p>Sale de la biblioteca y del buscador. Los planes ya enviados no cambian y su id no se vuelve a usar.</p>
  <button class="btn peligro" data-a="mFichaBorrarSi">Borrar</button><button class="btn alt" data-a="cerrar">Cancelar</button>`);
// Vuelve a donde se abrió, quitando los pasos de la hoja y de la ficha.
acc.mFichaBorrarSi = async () => {
  const n = nombreEj(bib()[v.sel]);
  cambiarFicha({ archivada: true });
  cerrarDialogo(true);
  m.p = m.desdeFicha;
  pintar();
  aviso(`«${n}» borrado de la biblioteca`);
  await desapilar();
  await desapilar();
};

// ---------- Pautas guardadas ----------
// Las de «Pautas» de la barra: se añaden a un plan desde su pestaña «Pautas» y allí se pueden retocar.

function pantPautas() {
  const filas = ed.pautas.map((p, i) => `<button class="m-li" data-a="mPautaG" data-i="${i}"><span class="g"><b>${esc(p.t.trim() || "Sin título")}</b>
    ${p.x.trim() ? `<small class="m-2l">${esc(p.x)}</small>` : ""}</span><span class="ch" aria-hidden="true">›</span></button>`).join("");
  return `${cabecera("Pautas")}<div class="m-sc" id="m-sc" role="main">
    <button class="btn" data-a="mPautaGNueva">+ Pauta nueva</button>
    <p class="note">Textos guardados para añadir a cualquier plan; en cada plan se pueden retocar.</p>
    ${filas ? `<div class="m-lista">${filas}</div>` : '<p class="m-vacio">Aún no tienes pautas.</p>'}
  </div>${barra()}`;
}
acc.mPautaGNueva = () => formPauta("Pauta nueva", "m-form-pautaG", "Se añade a un plan desde su pestaña «Pautas».", "Guardar");
// Editar: se guarda al escribir; la lista de detrás se repinta (la hoja no se toca).
acc.mPautaG = b => {
  const i = b.dataset.i, p = ed.pautas[i];
  abrirDialogo(`<h3>Pauta guardada</h3>
    <div class="m-f"><label class="lbl" for="m-gt">Título</label>
      <input class="inp" id="m-gt" data-c="mPautaG" data-i="${i}" data-k="t" maxlength="60" autocomplete="off" autocapitalize="sentences" value="${esc(p.t)}"></div>
    <div class="m-f m-nota"><label class="lbl" for="m-gx">Texto</label>
      <textarea class="inp" id="m-gx" data-c="mPautaG" data-i="${i}" data-k="x" maxlength="${TOPES.pauta}">${esc(p.x)}</textarea></div>
    <p class="note">Se guarda sola. Los planes que ya la llevan no cambian.</p>
    <button class="btn" data-a="cerrar">Listo</button><button class="btn peligro" data-a="mPautaGBorrar" data-i="${i}">Borrar pauta</button>`);
};
cam.mPautaG = c => { C.pautaG(c); pintar(); };
acc.mPautaGBorrar = b => {
  const t = ed.pautas[b.dataset.i].t.trim() || "Sin título";
  conPautas(p => p.splice(Number(b.dataset.i), 1));
  pintar();
  cerrarDialogo();
  aviso(`Pauta «${t}» borrada`);
};

// ---------- Ajustes y Equipo ----------

function pantAjustes() {
  const admin = nube.rol === "admin";
  return `${cabecera("Ajustes")}<div class="m-sc" id="m-sc" role="main">
    <div class="m-card"><p class="m-exn">${esc(nube.nombres?.[nube.yo] || "Tu cuenta")}</p><p class="m-rx">${esc(nube.nombreClinica)} · ${admin ? "Admin" : "Miembro"}</p></div>
    <div class="m-lista">
      <button class="m-li" data-a="mEquipo"><span class="g"><b>Equipo</b><small>${admin ? "Quién está y códigos para invitar" : "Quién está"}</small></span><span class="ch" aria-hidden="true">›</span></button>
      <button class="m-li" data-a="copia"><span class="g"><b>Copia del equipo</b><small>${textoCopia()}</small></span><span class="ch" aria-hidden="true">›</span></button>
    </div>
    <div class="m-lista"><button class="m-li peligro" data-a="salir">Salir</button></div>
  </div>${barra()}`;
}

// Equipo: lo de la pantalla del PC (v.pant «clinica»: así cargarClinica y las acciones repintan al acabar).
acc.mEquipo = () => {
  if (m.p !== "equipo") apilar();
  m.p = "equipo";
  v.pant = "clinica";
  v.clin = null;
  cargarClinica();
  pintar();
};
const fechaTs = ts => formatear(new Date(ts));
function pantEquipo() {
  const c = v.clin, admin = nube.rol === "admin", ahora = new Date().toISOString(), caducado = x => x.caduca < ahora;
  const codigos = () => [...c.codigos.filter(x => !caducado(x)), ...c.codigos.filter(caducado)].map(x => `<div class="m-li${caducado(x) ? " m-cad" : ""}">
      <span class="g"><b class="m-cod">${esc(x.codigo)}</b><small>${caducado(x) ? "caducado" : `sin usar · caduca el ${fechaTs(x.caduca)}`}</small></span>
      <button class="btn alt sm" data-a="anular" data-cod="${esc(x.codigo)}" ${caducado(x) ? "data-caducado" : ""}>${caducado(x) ? "Borrar" : "Anular"}</button></div>`).join("");
  const cuerpo = !c ? '<p class="m-vacio">Cargando…</p>'
    : c.error ? '<p class="m-error">No se ha podido cargar el equipo. Comprueba la conexión.</p><button class="btn alt" data-a="mEquipo">Reintentar</button>'
    : `<div class="m-lista">${c.miembros.map(x => `<div class="m-li m-mi"><span class="g"><b>${esc(x.nombre)}${x.usuario === nube.yo ? " · tú" : ""}</b>
        <small>${x.rol === "admin" ? "Admin" : "Miembro"} · desde el ${fechaTs(x.alta)}</small></span>
        ${admin && x.usuario !== nube.yo ? `<span class="m-bts">${botonesMiembro(x)}</span>` : ""}</div>`).join("")}</div>
      ${admin ? `<p class="m-grp">Invitar a alguien</p>
        <p class="note">Se lo pasas en persona o por WhatsApp y con él crea su cuenta. Sirve una vez y caduca a los 7 días.</p>
        <button class="btn" data-a="invitar">Crear código</button>
        ${c.codigos.length ? `<div class="m-lista">${codigos()}</div>` : ""}`
      : '<p class="note">Solo quien administra el equipo invita a otras personas.</p>'}
      ${tuCuenta('<p class="m-grp">Tu cuenta</p>')}`;
  return `${cabecera("Equipo", "Volver a Ajustes")}<div class="m-sc" id="m-sc" role="main">
    <p class="note">Todo el equipo de ${esc(nube.nombreClinica)} ve y edita los mismos ejercicios, pautas y planes.</p>${cuerpo}</div>`;
}

// ---------- Hojas ----------
// Se cierran también tirando del asa hacia abajo (más de 80 px, o un tirón rápido).

let tira = null;
function soltarHoja(ev) {
  const { dy = 0, t0, hoja } = tira;
  tira = null;
  if (dy > 80 || (dy > 30 && ev.timeStamp - t0 < 250)) { hoja.style.transform = ""; cerrarDialogo(); }
  else { hoja.style.transition = "transform .2s"; hoja.style.transform = ""; }
}

export function iniciarMovil() {
  Object.assign(A, acc);
  Object.assign(C, cam);
  document.addEventListener("pointerdown", ev => {
    const asa = ev.target.closest?.(".m-asa");
    if (!asa) return;
    tira = { y0: ev.clientY, t0: ev.timeStamp, hoja: asa.closest(".dlg") };
    tira.hoja.style.transition = "";
  });
  document.addEventListener("pointermove", ev => {
    if (!tira) return;
    tira.dy = Math.max(0, ev.clientY - tira.y0);
    tira.hoja.style.transform = `translateY(${tira.dy}px)`;
  });
  for (const t of ["pointerup", "pointercancel"]) document.addEventListener(t, ev => { if (tira) soltarHoja(ev); });
  escucharArrastre();
  // Barra del navegador del color de la cabecera.
  const tema = () => document.querySelectorAll('meta[name="theme-color"]').forEach((t, i) =>
    t.setAttribute("content", MOVIL.matches ? ["#f8f9f5", "#18231f"][i] : ["#eceee8", "#0f1714"][i]));
  tema();
  MOVIL.addEventListener("change", tema);
}
