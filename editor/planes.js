import { TOPES, conNumeroLargo } from "../libre/nucleo/formato.js?v=0.9.2";
import { borradorNuevo, ultimoPlan, revisarDesde, descartarBorrador, esDe, pasarClientes, borrarCliente } from "./clientes.js?v=0.6.0";
import { nuevoId, nombreCompleto, cambiarNombre, nombreDe, sinFechaRara } from "../libre/nucleo/edicion.js?v=0.9.2";
import { aEnlace } from "../libre/nucleo/enlace.js?v=0.9.2";
import { cifrar, aCorto } from "../app/corto.js?v=0.6.0";
import { normal, largo, plural } from "../libre/comun/texto.js?v=0.9.2";
import { html, pon } from "../libre/comun/html.js?v=0.9.2";
import { deIso } from "../libre/comun/fechas.js?v=0.9.2";
import { guardarEnlace } from "./red.js?v=0.6.0";
import { $, capa, dlg, MOVIL, hoy, fecha, pintar, aviso, abrirDialogo, cerrarDialogo, A, C, nada } from "../libre/editor/armazon.js?v=0.9.2";
import { v } from "../libre/editor/estado.js?v=0.9.2";
import { notaPlan, diaNuevo, selectRevisar, filaPauta } from "../libre/editor/plan.js?v=0.9.2";
import { APP_URL, NO_VISTA, mostrarGenerado } from "../libre/editor/generar.js?v=0.9.2";
import { buscable } from "../libre/editor/movil.js?v=0.9.2";
import { borradorGuardado, clienteBorrado, ed, guardar, nube, sincronizar, vigente } from "./sesion.js?v=0.6.0";
import { bannerCopia, copiaVieja } from "./copia.js?v=0.6.0";

export const CLAVE_VER = "plan-entreno-editor-ver";
const formatoCorto = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short" });
// «12 ene»; con el año si no es este.
export const corta = iso => (iso.slice(0, 4) === hoy().slice(0, 4) ? formatoCorto.format(deIso(iso)).replace(".", "") : fecha(iso));

// ---------- F2 · Plan del cliente ----------

// Clientes conocidos: los de planes generados y los que solo tienen borrador (con el pro del borrador). Solo los de
// la profesional que ha entrado, salvo con «Todos» (v.verPro); los sin pro (de antes) salen siempre. Para buscar
// nombres repetidos, ver = "todos" (un cliente de una compañera también cuenta).
export const clientesConocidos = (ver = v.verPro) => [...ed.clientes,
  ...Object.entries(ed.borradores).filter(([id]) => !ed.clientes.some(c => c.id === id)).map(([id, b]) => ({ id, nom: b.nom, ape: b.ape, cli: b.cli, pro: b.pro }))]
  .filter(c => esDe(c, nube?.yo, ver));

// El borrador de un cliente o, si es el plan abierto con «Revisar» y aún sin cambios, el provisional (v.prov): se
// guarda en ed.borradores al primer cambio, para que solo mirarlo no deje un borrador (revisión de Iris). Lo que
// cuenta borradores (insignia, «Seguir», «Descartar») mira solo los guardados.
export const borradorDe = id => sinFechaRara(borradorGuardado(id) ?? (v.prov?.id === id ? v.prov.b : undefined));
export function guardarBorrador(b, repintar) {
  const primero = !borradorGuardado(v.cli);
  v.prov = null;
  guardar({ ...ed, borradores: { ...ed.borradores, [v.cli]: b } });
  if (repintar) pintar();
  else if (primero) {
    // Primer cambio sin repintar (el foco sigue en el campo): la insignia de Mis planes y «Descartar», en su sitio.
    const nav = document.querySelector('.side [data-p="planes"]'), nota = document.querySelector("#p-plan");
    if (nav) pon(nav, html`Mis planes${cuentaPendientes()}`);
    if (nota) pon(nota, notaPlan(b));
  }
}

// ---------- Clientes de Mis planes (PC y móvil) ----------

// Cliente con lo que enseña Mis planes: planes enviados (el último primero), borrador y la fecha de revisar, que es
// la del último plan enviado (o la del borrador, si aún no tiene ninguno).
function ficha(c) {
  const planes = ed.planes.filter(p => p.id === c.id).sort((a, b) => b.rev - a.rev), borr = borradorGuardado(c.id);
  const revisar = sinFechaRara(planes[0] ?? borr)?.revisar, toca = !!revisar && revisar < hoy();
  return { ...c, planes, borr, revisar, toca, pendiente: toca || !!borr };
}
export const clientes = () => clientesConocidos().map(ficha);

// Cuántos clientes míos toca revisar o tienen borrador (barra del móvil y de Mis planes).
export const pendientesMios = () => clientes().filter(c => c.pendiente && esDe(c, nube?.yo, "mios")).length;

const orden = new Intl.Collator("es");
const claveApellido = c => normal(c.ape || c.nom || c.cli) + " " + normal(c.nom ?? c.cli);
export const porApellido = (a, b) => orden.compare(claveApellido(a), claveApellido(b));
export const porFecha = (a, b) => (a.revisar ?? "9999").localeCompare(b.revisar ?? "9999") || porApellido(a, b);

export const fichaDe = id => clientes().find(c => c.id === id);

// Cambia el cliente y su borrador (si los tiene); el nombre de los planes enviados no cambia. El plan abierto aún sin
// cambios (v.prov) toma el nombre nuevo sin pasar a borrador: es un cambio del cliente, no del plan.
export function renombrar(id, nom, ape) {
  const borr = borradorGuardado(id);
  if (v.prov?.id === id) v.prov = { id, b: cambiarNombre(v.prov.b, nom, ape) };
  guardar({ ...ed, clientes: ed.clientes.map(c => (c.id === id ? cambiarNombre(c, nom, ape) : c)),
    ...(borr && { borradores: { ...ed.borradores, [id]: cambiarNombre(borr, nom, ape) } }) });
}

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

export function pantClienteNuevo() {
  const enCurso = Object.entries(ed.borradores);
  return html`<div class="ph"><h2>Nuevo plan</h2></div>
    <form class="form nuevo" id="form-cli">
      <div class="g2"><div class="f"><label for="n-nom">Nombre</label><input class="inp" id="n-nom" maxlength="${TOPES.nombre}" autocomplete="off" required></div>
      <div class="f"><label for="n-ape">Apellidos (opcional)</label><input class="inp" id="n-ape" maxlength="${TOPES.nombre}" autocomplete="off"></div></div>
      <p class="note">Solo el nombre: sin teléfono ni correo. Si ya tiene planes, «Mis planes» → «Revisar» parte del último.</p>
      <div class="btns"><button class="btn">Empezar el plan</button></div>
    </form>
    ${enCurso.length ? html`<div class="enCurso"><h3 class="blk">Planes sin terminar</h3>
      ${enCurso.map(([id, x]) => html`<button class="li" data-a="abrirBorrador" data-id="${id}"><span class="nm">${x.cli.trim() || "Sin nombre"}</span><span class="tag">Plan ${x.rev}</span></button>`)}</div>` : ""}`;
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
  abrirDialogo(html`<h3>Ya tienes un cliente «${mismo.cli}»</h3>
    <p>¿Es la misma persona? Si es otra, se guarda aparte; para distinguirlas, añade un apellido o una inicial.</p>
    <div class="btns"><button class="btn" data-a="esMismo" data-id="${mismo.id}">Es la misma</button>
    <button class="btn alt" data-a="esOtro" data-n="${nom}" data-ape="${ape}">Es otra</button>
    <button class="btn alt" data-a="cerrar">Cancelar</button></div>`);
});
A.esOtro = b => { cerrarDialogo(); empezar(b.dataset.n, b.dataset.ape); };

export function empezar(nom, ape) {
  const id = nuevoId(), b = borradorNuevo(id, nom, ape, nube?.yo);
  b.dias = [diaNuevo(0)];
  v.cli = id;
  v.dia = 0;
  guardarBorrador(b, true);
}

// Abre el borrador del cliente; si no tiene, uno provisional a partir de su último plan (v.prov, ver borradorDe), con
// el nombre que tiene ahora (el plan lleva el de cuando se envió).
export function abrirCliente(id) {
  v.cli = id;
  v.dia = 0;
  v.fichaDia = false;
  v.pant = "plan";
  if (borradorGuardado(id)) v.prov = null;
  else {
    const p = ultimoPlan(ed, id), c = ed.clientes.find(x => x.id === id) ?? p;
    v.prov = { id, b: cambiarNombre(revisarDesde(p), c.nom ?? c.cli, c.ape) };
  }
  pintar();
  scrollTo(0, 0);
}
A.esMismo = b => { cerrarDialogo(); abrirCliente(b.dataset.id); };
A.abrirBorrador = b => abrirCliente(b.dataset.id);

// ---------- F3 · Generar: lo de Pro (el resto, en libre/editor/generar.js) ----------

const CLIENTE_BORRADO = "Este cliente está borrado: no se crea su enlace.";
// Enlace corto (Basti, 2026-11-30): el largo, cifrado en Supabase (30 días). Sin sesión o si Supabase no responde,
// null, y se envía el largo. Va con el id del cliente: borrarlo borra sus enlaces. Si alguien lo ha borrado ya (EG007),
// false: ningún enlace, tampoco el largo; se avisa y se sincroniza para que desaparezca también aquí.
export async function cortoDe(url, cliente) {
  const n = nube;
  if (clienteBorrado(cliente)) { aviso(CLIENTE_BORRADO); return false; }
  if (!vigente(n)) return null;
  try {
    const { cifrado, clave } = await cifrar(url.slice(url.indexOf("#") + 1));
    return `${APP_URL}#${aCorto(await guardarEnlace(n.sb, n.clinica, cifrado, cliente), clave)}`;
  } catch (e) {
    if (e?.code !== "EG007") return null;
    aviso(CLIENTE_BORRADO);
    sincronizar();
    return false;
  }
}

// Corregir un plan ya generado sube la revisión: si ya lo envió, el cliente acepta el corregido (Deviations).
A.volverEditar = () => {
  const { plan } = v.gen;
  if (clienteBorrado(plan.id)) return aviso("Este cliente está borrado: su plan ya no se puede editar.");
  v.cli = plan.id;
  if (!borradorGuardado(plan.id)) guardarBorrador(revisarDesde(plan, ultimoPlan(ed, plan.id)));
  v.pant = "plan";
  pintar();
};

// ---------- F4 · Mis planes ----------

// Como Mis planes del móvil (Iris, 2026-12-09): todos los clientes, también los que solo tienen borrador; orden por
// estado (en grupos), apellido o fecha de revisión, con el selector o los encabezados; y un panel con el cliente
// elegido: nombre y revisión editables en su cabecera, sus últimos planes y el historial.
const ORDEN_CLI = [["estado", "Estado"], ["apellido", "Apellido"], ["fecha", "Revisión"]];
// En la barra, cuántos clientes toca revisar o tienen borrador (como el móvil).
export function cuentaPendientes() {
  const n = pendientesMios();
  return n ? html` <span class="n" aria-label="(${n}: toca revisar o terminar)">${n}</span>` : "";
}
function filaCli(c, repetidos) {
  const p = c.planes[0], sel = c.id === v.selCli;
  return html`<tr${sel ? html` class="sel"` : ""}>
    <td><button class="lnk nm" data-a="cliSel" data-id="${c.id}" aria-pressed="${sel}">${nombreDe(c)}</button>
      ${v.verPro === "todos" && c.pro ? html`<small>${nombreDePro(c.pro)}</small>` : ""}
      ${c.pro ? "" : html`<small><span class="est ign">sin asignar</span> <button class="btn alt sm" data-a="esMio" data-id="${c.id}">Es mío</button></small>`}
      ${repetidos.has(c.id) ? html`<small>${c.alta ? `desde ${fecha(c.alta)} · ` : ""}${plural(c.planes.length, "plan", "planes")}</small>` : ""}</td>
    <td>${c.borr ? html`<span class="est nue">borrador</span>` : c.toca ? html`<span class="est cam">toca revisar</span>` : ""}</td>
    <td>${p ? `Plan ${p.rev}` : nada}</td><td>${p ? fecha(p.fecha) : nada}</td>
    <td>${!c.revisar ? nada : c.toca ? html`<span class="warn">${fecha(c.revisar)}</span>` : fecha(c.revisar)}</td>
    <td class="a"><button class="btn sm" data-a="revisar" data-id="${c.id}">${c.borr ? "Seguir" : "Revisar"}</button>
      ${c.borr ? html`<button class="btn alt sm" data-a="descartar" data-id="${c.id}">Descartar</button>` : ""}
      ${p ? html`<button class="lnk" data-a="reenviar" data-id="${c.id}">Reenviar</button>` : ""}</td></tr>`;
}
function cuerpoPlanes() {
  const todos = clientes(), q = buscable(v.buscaCli), xs = todos.filter(c => buscable(c.cli).includes(q));
  if (!xs.length) return html`<tr><td colspan="6" class="nd">Ningún cliente se llama así.</td></tr>`;
  const veces = new Map();
  for (const c of todos) veces.set(normal(c.cli), (veces.get(normal(c.cli)) ?? 0) + 1);
  const repetidos = new Set(todos.filter(c => veces.get(normal(c.cli)) > 1).map(c => c.id));
  const filas = cs => cs.map(c => filaCli(c, repetidos));
  if (v.orden !== "estado") return html`${filas(xs.sort(v.orden === "fecha" ? porFecha : porApellido))}`;
  const grupo = (t, g) => (g.length ? html`<tr class="grp"><th colspan="6" scope="colgroup">${t} (${g.length})</th></tr>${filas(g.sort(porFecha))}` : "");
  return html`${grupo("Toca revisar o terminar", xs.filter(c => c.pendiente))}${grupo("Al día", xs.filter(c => !c.pendiente))}`;
}
// Selector «Míos · Todos» de Mis planes (también en el móvil).
export const segVerPro = () => html`<div class="seg" role="group" aria-label="Clientes de">${[["mios", "Míos"], ["todos", "Todos"]].map(([k, t]) =>
  html`<button data-a="verPro" data-k="${k}" aria-pressed="${v.verPro === k}">${t}</button>`)}</div>`;
export function pantPlanes() {
  // hay: algún cliente en la clínica (aunque ninguno sea mío, el selector sale para poder ver «Todos»).
  const todos = clientes(), hay = todos.length || clientesConocidos("todos").length;
  if (!todos.some(c => c.id === v.selCli)) v.selCli = null;
  // Cliente y Revisar también ordenan (el mismo orden que el selector).
  const th = (o, t) => html`<th${v.orden === o ? html` aria-sort="ascending"` : ""}><button class="tho" data-a="ordenCli" data-o="${o}">${t}${v.orden === o ? " ↓" : ""}</button></th>`;
  return html`${copiaVieja() ? bannerCopia() : ""}
    <div class="ph"><h2>Mis planes · ${plural(todos.length, "cliente", "clientes")}</h2>
      ${hay ? html`<div class="btns bo"><input class="inp" id="buscar-cli" type="search" data-c="buscarCli" placeholder="Buscar cliente…" aria-label="Buscar cliente" value="${v.buscaCli}" style="max-width:18em">
        ${segVerPro()}
        <label class="orden" for="orden-cli">Ordenar:</label><select class="inp" id="orden-cli" data-c="ordenCli">${ORDEN_CLI.map(([o, t]) =>
          html`<option value="${o}" ${v.orden === o ? "selected" : ""}>${t}</option>`)}</select></div>` : ""}</div>
    ${todos.length ? html`<div class="mpg"><div><div class="tw"><table class="mp"><thead><tr>${th("apellido", "Cliente")}<th>Estado</th><th>Último plan</th><th>Enviado</th>
        ${th("fecha", "Revisar")}<th><span class="vh">Acciones</span></th></tr></thead><tbody id="mp-body">${cuerpoPlanes()}</tbody></table></div>
      <p class="note" style="margin-top:8px">«Reenviar» hace un enlace nuevo, válido 30 días (por si el cliente lo perdió o caducó). «Revisar» empieza el plan siguiente a partir del último.</p></div>
      ${v.selCli ? panelCli(fichaDe(v.selCli)) : html`<aside class="plado pcli"><p class="note">Elige un cliente para ver sus planes.</p></aside>`}</div>`
    : hay ? html`<p class="note">Aún no tienes clientes tuyos: los del equipo están en «Todos».</p>`
    : html`<p class="note">Aún no tienes clientes. Empieza en «Nuevo plan».</p>`}`;
}
// Un plan enviado; los que no son el último llevan «Revisar desde aquí» (borrador a partir de ese plan).
const botonPlan = (c, p) => html`<div class="hf"><button class="li" data-a="verPlan" data-id="${c.id}" data-rev="${p.rev}"><span class="nm">Plan ${p.rev}</span>
  <span class="tag">${fecha(p.fecha)}${p === c.planes[0] ? " · actual" : ""}</span></button>
  ${p === c.planes[0] ? "" : html`<button class="btn alt sm" data-a="revisarDesde" data-id="${c.id}" data-rev="${p.rev}">Revisar desde aquí</button>`}</div>`;
function panelCli(c) {
  const ultimo = c.planes[0];
  const nom = v.editCab === "nom"
    ? html`<form id="form-cabcli" data-id="${c.id}" novalidate><input class="inp" id="cc-nom" maxlength="${TOPES.nombre}" aria-label="Nombre" value="${c.nom ?? c.cli}" autocomplete="off">
        <input class="inp" id="cc-ape" maxlength="${TOPES.nombre}" aria-label="Apellidos (opcional)" placeholder="Apellidos (opcional)" value="${c.ape}" autocomplete="off">
        <p class="note">Intro guarda; Esc cancela. Los planes enviados conservan su nombre.</p></form>`
    : html`<button class="edcab nom" data-a="cabEditar" data-k="nom" title="Cambiar" aria-label="${nombreDe(c)}: cambiar nombre y apellidos">${nombreDe(c)}</button>`;
  // Sin plan ni borrador, la fecha no tendría dónde guardarse (ponerRevisar).
  const rev = !(ultimo || c.borr) ? "" : v.editCab === "rev" ? selectRevisar(c.revisar, "cc-rev", "cabRev")
    : html`<button class="edcab" data-a="cabEditar" data-k="rev" title="Cambiar" aria-label="Cambiar la fecha de revisión">${c.revisar ? `${c.toca ? "Tocaba revisar el" : "Revisar el"} ${corta(c.revisar)}` : "Sin fecha de revisión"}</button>`;
  return html`<aside class="plado pcli" aria-label="Cliente">
    <div class="cabcli">${nom}${rev}${c.borr ? html`<p class="note">Plan ${c.borr.rev} sin enviar</p>` : ""}</div>
    ${ultimo ? html`<button class="btn" data-a="verPlan" data-id="${c.id}" data-rev="${ultimo.rev}">Ver el plan actual</button>
      <h3 class="blk">Últimos planes</h3><div class="hist">${c.planes.slice(0, 3).map(p => botonPlan(c, p))}</div>
      <button class="lnk" data-a="historial" data-id="${c.id}">Historial completo (${c.planes.length})</button>`
    : html`<p class="note">Aún no tiene planes enviados.</p>`}
    <h3 class="blk">Profesional</h3>
    <div class="pro"><span>${c.pro ? nombrePro(c) : html`<span class="est ign">sin asignar</span>`}</span>
      ${!c.pro ? html`<button class="btn alt sm" data-a="esMio" data-id="${c.id}">Es mío</button>`
      : mando(c) && otrasPro(c).length ? html`<button type="button" class="btn alt sm" data-a="pasar" data-id="${c.id}">Pasar a otra</button>` : ""}</div>
    ${mando(c) ? html`<button type="button" class="lnk peligro" data-a="borrarCli" data-id="${c.id}">Borrar cliente</button>` : ""}
  </aside>`;
}

// ---------- Pasar un cliente a otra profesional y borrarlo (maqueta de Iris, cuenta/ D1-D6) ----------
// Solo la fisio del cliente y la admin (Basti, 2026-12-15); las reglas de Supabase dejan a todo el equipo.
export const mando = c => nube?.rol === "admin" || (!!c.pro && c.pro === nube?.yo);
export const nombreDePro = u => nube.nombres?.[u] ?? "Otra profesional";
const nombrePro = c => html`${nombreDePro(c.pro)}${c.pro === nube.yo ? html` <span class="tag">· tú</span>` : ""}`;
// Compañeras a las que se puede pasar el cliente: [[usuario, nombre]], sin quien ya lo tiene.
export const otrasPro = c => Object.entries(nube.nombres ?? {}).filter(([u]) => u !== c.pro);
// «sus 4 planes y su borrador», «su plan», «su borrador»…
export const susCosas = c => [c.planes.length === 1 ? "su plan" : c.planes.length ? `sus ${c.planes.length} planes` : "", c.borr ? "su borrador" : ""]
  .filter(Boolean).join(" y ");
// Si el cliente abierto en Mis planes ya no se ve (pasado a otra con «Míos», o borrado), se cierra su panel.
const cerrarSiNoSeVe = () => { if (v.selCli && !clientes().some(c => c.id === v.selCli)) v.selCli = null; };

A.pasar = b => {
  const c = fichaDe(b.dataset.id);
  abrirDialogo(html`<h3>Pasar a otra profesional</h3>
    <p><b>${nombreDe(c)}</b> se lleva ${susCosas(c)}.</p>
    <div class="f"><label for="pasar-a">Pasar a</label><select class="inp" id="pasar-a">${otrasPro(c).map(([u, n]) => html`<option value="${u}">${n}</option>`)}</select></div>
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
  const c = fichaDe(b.dataset.id), cancelar = html`<button class="btn alt" data-a="cerrar">Cancelar</button>`;
  const borrar = html`<button class="btn peligro" data-a="borrarCliSi" data-id="${c.id}">Borrar cliente</button>`;
  abrirDialogo(html`<h3>¿Borrar a ${nombreDe(c)}?</h3>
    <p>Se ${c.planes.length > 1 || (c.planes.length && c.borr) ? "borran" : "borra"} ${susCosas(c)}. No se puede deshacer.</p>
    <p class="note">Lo que ya tiene en su móvil no se borra desde aquí.</p>
    <div class="btns">${MOVIL.matches ? [borrar, cancelar] : [cancelar, borrar]}</div>`);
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
  abrirDialogo(html`<h3>¿Descartar el borrador de ${borradorGuardado(id)?.cli.trim() || "este cliente"}?</h3>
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
C.buscarCli = c => { v.buscaCli = c.value; pon($("mp-body"), cuerpoPlanes()); };
A.ordenCli = b => { v.orden = b.dataset.o; pintar(); document.querySelector(`.tho[data-o="${v.orden}"]`)?.focus(); };
C.ordenCli = c => { v.orden = c.value; pintar(); $("orden-cli").focus(); };
A.cliSel = b => {
  v.selCli = v.selCli === b.dataset.id ? null : b.dataset.id;
  v.editCab = null;
  pintar();
  document.querySelector(`[data-a="cliSel"][data-id="${CSS.escape(b.dataset.id)}"]`)?.focus();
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
  abrirDialogo(html`<h3>Plan del ${fecha(p.fecha)} · como lo vio ${p.cli.trim() || "el cliente"}</h3>
    <iframe class="vista" title="Plan ${p.rev}, como lo ve el cliente"></iframe>
    <div class="btns"><button class="btn alt" data-a="cerrar">Cerrar</button></div>`, "grande");
  let url;
  try { url = `${APP_URL}?vista=enviado#${await aEnlace(p, { completo: true })}`; }
  catch { url = null; }   // si no, el diálogo se quedaba en blanco
  const f = dlg.querySelector("iframe.vista");
  if (!f) return;
  if (url) f.src = url;
  else f.replaceWith(Object.assign(document.createElement("p"), { className: "note", textContent: NO_VISTA }));
};
A.historial = b => {
  const c = fichaDe(b.dataset.id);
  if (!c) return;   // ya no existe (sincronización)
  abrirDialogo(html`<h3>${nombreDe(c)}</h3><p class="note">Elige un plan para verlo como lo vio el cliente.</p>
    <div class="hist">${c.planes.map(p => botonPlan(c, p))}</div>
    <div class="btns"><button class="btn alt" data-a="cerrar">Cerrar</button></div>`);
};
A.revisar = b => abrirCliente(b.dataset.id);
// Borrador a partir de un plan antiguo, con la revisión detrás de la última. Si ya hay borrador, se sustituye (antes se confirma).
A.revisarDesde = b => {
  if (borradorGuardado(b.dataset.id) && !("ok" in b.dataset)) {
    return abrirDialogo(html`<h3>¿Sustituir el borrador?</h3><p>Ya hay un borrador de este cliente: se pierde y empieza uno nuevo desde el plan ${b.dataset.rev}.</p>
      <div class="btns"><button class="btn peligro" data-a="revisarDesde" data-ok data-id="${b.dataset.id}" data-rev="${b.dataset.rev}">Sustituir</button>
      <button class="btn alt" data-a="cerrar">Cancelar</button></div>`);
  }
  cerrarDialogo();
  const id = b.dataset.id, p = ed.planes.find(x => x.id === id && x.rev === Number(b.dataset.rev)), c = ed.clientes.find(x => x.id === id) ?? p;
  v.cli = id;
  guardarBorrador(cambiarNombre(revisarDesde(p, ultimoPlan(ed, id)), c.nom ?? c.cli, c.ape));
  abrirCliente(id);
};
// Un plan generado antes de avisar de los números largos: la app no abriría su enlace (tiposDePlan). También en el móvil.
export function noSeReenvia(plan) {
  if (!conNumeroLargo(plan)) return false;
  abrirDialogo(html`<h3>Este plan no se puede reenviar</h3><p>Lleva unas repeticiones o una duración con un número de más de 9 cifras seguidas y la app no lo abriría. Revisa el plan, corrígelo y genera uno nuevo.</p>
    <div class="btns"><button class="btn" data-a="cerrar">Entendido</button></div>`);
  return true;
}
A.reenviar = b => {
  const plan = ultimoPlan(ed, b.dataset.id);
  if (!noSeReenvia(plan)) return mostrarGenerado(plan);
};

// ---------- Pautas guardadas ----------

export function pantPautas() {
  return html`<div class="ph"><div><h2>Pautas guardadas</h2>
      <p class="note">Bloques de texto que se añaden a un plan con un clic (Semana, Progresión, Escala de esfuerzo…). En cada plan se pueden retocar.</p></div>
      <button class="btn" data-a="pautaNueva">+ Pauta</button></div>
    <div class="pautas">${ed.pautas.length ? ed.pautas.map((p, i) => filaPauta(p, i, "pautaG", "pautaBorrar"))
      : html`<p class="note">Aún no hay pautas guardadas.</p>`}</div>`;
}
export const conPautas = cambio => { const pautas = structuredClone(ed.pautas); cambio(pautas); guardar({ ...ed, pautas }); };
C.pautaG = c => conPautas(p => { p[c.dataset.i][c.dataset.k] = c.value; });
A.pautaNueva = () => {
  conPautas(p => p.push({ id: nuevoId(), t: "", x: "" }));
  pintar();
  document.querySelector(`[data-c="pautaG"][data-i="${ed.pautas.length - 1}"]`)?.focus();
};
A.pautaBorrar = b => { conPautas(p => p.splice(Number(b.dataset.i), 1)); pintar(); };
