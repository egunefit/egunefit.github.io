// Editor en el móvil, lo de Pro: Mis planes, Nuevo plan, ⋯ del cliente, Reenviar, Pautas guardadas, Ajustes y
// Equipo. Se suma al de libre/editor/movil.js (sus m, PANT, PADRE, SECCIONES, acc, cam y extra); lo carga inicio.js.
import { TOPES } from "../libre/nucleo/formato.js?v=0.9.2";
import { nuevoId, nombreCompleto, nombreDe } from "../libre/nucleo/edicion.js?v=0.9.2";
import { normal, largo } from "../libre/comun/texto.js?v=0.9.2";
import { html, pon } from "../libre/comun/html.js?v=0.9.2";
import { enSemanas, fechaTs } from "../libre/comun/fechas.js?v=0.9.2";
import { borradorGuardado, ed, nube } from "./sesion.js?v=0.6.0";
import { textoCopia } from "./copia.js?v=0.6.0";
import { segVerPro, clientesConocidos, abrirCliente, empezar, conPautas, mando, otrasPro, nombreDePro, susCosas,
  borradorDe, clientes, corta, porApellido, porFecha, fichaDe, renombrar, ponerRevisar, pendientesMios, noSeReenvia } from "./planes.js?v=0.6.0";
import { cargarClinica, tuCuenta, botonesMiembro } from "./equipo.js?v=0.6.0";
import { segTema } from "./apariencia.js?v=0.6.0";
import { $, diasDesde, aviso, abrirDialogo, cerrarDialogo, pintar, A, C, apilar } from "../libre/editor/armazon.js?v=0.9.2";
import { v } from "../libre/editor/estado.js?v=0.9.2";
import { SEMANAS } from "../libre/editor/plan.js?v=0.9.2";
import { abrirVista } from "../libre/editor/generar.js?v=0.9.2";
import { PANT, PADRE, SECCIONES, acc, cam, extra, m, barra, cabecera, buscable, obligatorio, hojaEnlace,
  formPauta } from "../libre/editor/movil.js?v=0.9.2";

// Las pantallas, la barra y los «atrás» de Pro, sobre los del móvil de libre/editor/movil.js.
Object.assign(PANT, { planes: pantPlanes, nuevo: pantNuevo, pautas: pantPautas, ajustes: pantAjustes, equipo: pantEquipo });
Object.assign(PADRE, { dia: "planes", nuevo: "planes", equipo: "ajustes" });
SECCIONES.push(
  ["planes", "Mis planes", html`<svg viewBox="0 0 24 24"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h3"/></svg>`, pendientesMios],
  ["pautas", "Pautas", html`<svg viewBox="0 0 24 24"><path d="M5 6h14M5 11h14M5 16h9"/></svg>`],
  ["ajustes", "Ajustes", html`<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/></svg>`]);
// Pantallas de Pro: planes (la inicial) · nuevo · pautas · ajustes · equipo. orden: el de Mis planes; abierto: la tarjeta
// de cliente abierta; busca: lo escrito en su buscador (se vacía al cambiar de sección, como los demás).
Object.assign(m, { p: "planes", orden: "apellido", busca: "", abierto: null });
const irSeccion = acc.mIr;
acc.mIr = b => { m.busca = ""; irSeccion(b); };

// Lo de Pro dentro del plan: el generado queda con su tarjeta abierta en Mis planes, y el ⋯ lleva nombre y fecha.
extra.generado = plan => { m.abierto = plan.id; };
extra.opcionesPlan = b => html`<button class="m-op" data-a="mNombre" data-id="${v.cli}"><span>Cambiar nombre y apellidos</span><span class="ch">›</span></button>
    <button class="m-op" data-a="mFecha" data-id="${v.cli}" data-borr="1"><span>Revisar el plan<small>${b.revisar ? `El ${corta(b.revisar)}` : "Sin fecha"}</small></span><span class="ch">›</span></button>`;

// Pantalla del día, para otro plan: sin lo abierto en el anterior.
function alDia() {
  m.p = "dia";
  m.pautas = false;
  m.ej = null;
  m.especifica.clear();
}

// ---------- Mis planes ----------

const ORDENES = { apellido: ["Apellido", "De la A a la Z (sin apellidos, por el nombre)"], fecha: ["Fecha de revisión", "La más próxima primero"],
  estado: ["Estado", "Primero los que toca revisar o terminar"] };
const MAX_HIST = 3;   // planes enviados en la tarjeta abierta; el resto, en «Historial completo»

// De quién es el cliente: «sin asignar» si no tiene profesional y, con «Todos», el nombre de la suya.
const quien = c => (!c.pro ? html`<p class="m-rx"><span class="m-est s">sin asignar</span></p>`
  : v.verPro === "todos" ? html`<p class="m-rx m-pro">${nombreDePro(c.pro)}</p>` : "");

function tarjetaCliente(c) {
  const nombre = nombreDe(c), ultimo = c.planes[0];
  const est = c.borr ? html`<span class="m-est b">borrador</span>`
    : c.toca ? html`<span class="m-est">${m.orden === "estado" ? `hace ${diasDesde(c.revisar)} ${diasDesde(c.revisar) === 1 ? "día" : "días"}` : "toca revisar"}</span>` : "";
  // «Plan N» es la versión enviada; «revisar» es solo la cita con el cliente.
  const rx = c.borr ? `Plan ${c.borr.rev} · sin enviar`
    : !ultimo ? "Sin planes"
    : c.revisar ? `Plan ${ultimo.rev} · ${c.toca ? "tocaba revisar el" : "revisar el"} ${corta(c.revisar)}`
    : `Plan ${ultimo.rev} · enviado el ${corta(ultimo.fecha)}`;
  if (m.abierto !== c.id)
    return html`<button class="m-card" data-a="mCli" data-id="${c.id}"><div class="m-exh"><div><p class="m-exn">${nombre}</p><p class="m-rx">${rx}</p>${quien(c)}</div>${est}</div></button>`;
  const cab = c.borr ? html`Tiene un borrador sin enviar · <button class="lnk m-lnk" data-a="descartar" data-id="${c.id}">Descartar</button>` : c.toca ? `Tocaba revisar el ${corta(c.revisar)}`
    : c.revisar ? `Revisar el ${corta(c.revisar)}` : "Sin fecha de revisión";
  const hist = c.planes.length ? html`<div class="m-hist">${c.planes.slice(0, MAX_HIST).map(p =>
      html`<div class="m-hi"><span class="g"><b>Plan ${p.rev}</b> · ${corta(p.fecha)}</span></div>`)}
      ${c.planes.length > MAX_HIST ? html`<p class="note">y ${c.planes.length - MAX_HIST} más en ⋯</p>` : ""}</div>` : "";
  return html`<div class="m-card m-cli abierta">
    <div class="m-exh"><div><button class="m-exn m-tit" data-a="mCli" data-id="${c.id}" aria-expanded="true">${nombre}</button><p class="m-rx">${cab}</p>${quien(c)}</div>
      <button class="m-mas" data-a="mMas" data-id="${c.id}" aria-label="Más opciones de ${nombre}">⋯</button></div>
    ${hist}
    <div class="m-fila"><button class="btn g" data-a="mRevisar" data-id="${c.id}">${c.borr ? "Seguir el borrador" : "Revisar plan"}</button>
      ${c.planes.length ? html`<button class="btn alt g" data-a="mReenviar" data-id="${c.id}">Reenviar enlace</button>` : ""}</div>
  </div>`;
}

function listaPlanes() {
  const todos = clientes(), q = buscable(m.busca), xs = todos.filter(c => buscable(c.cli).includes(q));
  if (!xs.length) return html`<p class="m-vacio">${todos.length ? "Ningún cliente se llama así." : "Aún no tienes clientes. Empieza con «+ Nuevo plan»."}</p>`;
  if (m.orden !== "estado") return html`${xs.sort(m.orden === "fecha" ? porFecha : porApellido).map(tarjetaCliente)}`;
  const grupo = (t, g) => (g.length ? html`<p class="m-grp">${t} · ${g.length}</p>${g.sort(porFecha).map(tarjetaCliente)}` : "");
  return html`${grupo("Toca revisar o terminar", xs.filter(c => c.pendiente))}${grupo("Al día", xs.filter(c => !c.pendiente))}`;
}

function pantPlanes() {
  return html`${cabecera("Mis planes")}
    <div class="m-sc" id="m-sc" role="main">
      <button class="btn" data-a="mIr" data-p="nuevo">+ Nuevo plan</button>
      <div class="m-fila"><input class="inp g" id="m-busca" type="search" placeholder="Buscar cliente" aria-label="Buscar cliente" data-c="mBuscar" value="${m.busca}">
        <button class="m-orden" id="m-orden" data-a="mOrden" aria-haspopup="true" aria-label="Ordenar por ${ORDENES[m.orden][0]}">${m.orden === "fecha" ? "Fecha" : ORDENES[m.orden][0]}</button></div>
      ${segVerPro()}
      <div id="m-res" class="m-res">${listaPlanes()}</div>
    </div>${barra()}`;
}

// Al escribir solo se rehacen los resultados: repintar el campo rompería el predictivo de Gboard.
cam.mBuscar = c => { m.busca = c.value; pon($("m-res"), listaPlanes()); };

acc.mCli = b => {
  m.abierto = m.abierto === b.dataset.id ? null : b.dataset.id;
  pintar();
  // La tarjeta que se abre entra entera en pantalla (si cabe), con el foco en su nombre.
  const t = document.querySelector(`[data-a="mCli"][data-id="${CSS.escape(b.dataset.id)}"]`);
  t?.focus();
  t?.closest(".m-card")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
};

// «Ordenar por»: menú corto desplegado bajo su botón.
acc.mOrden = b => {
  abrirDialogo(html`<h3>Ordenar por</h3><div role="radiogroup" aria-labelledby="dlg-t">${Object.entries(ORDENES).map(([k, [t, d]]) =>
    html`<button class="m-op" role="radio" aria-checked="${m.orden === k}" data-a="mOrdenar" data-o="${k}"><span>${t}<small>${d}</small></span></button>`)}</div>`, "m-menu");
  const r = b.getBoundingClientRect(), dlg = document.querySelector("#capa .dlg");
  dlg.style.cssText = `top:${Math.round(r.bottom + 4)}px;right:${Math.max(14, Math.round(innerWidth - r.right))}px`;
  dlg.querySelector('[aria-checked="true"]')?.focus();
};
acc.mOrdenar = b => { m.orden = b.dataset.o; pintar(); cerrarDialogo(); };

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

acc.mMas = b => {
  const c = fichaDe(b.dataset.id), id = c.id, ultimo = c.planes[0];
  abrirDialogo(html`<h3>${nombreDe(c)}</h3>
    ${ultimo ? html`<button class="m-op" data-a="mVer" data-id="${id}" data-rev="${ultimo.rev}"><span>Ver el plan actual<small>Plan ${ultimo.rev}, como lo ve el cliente</small></span><span class="ch">›</span></button>
    <button class="m-op" data-a="mHistorial" data-id="${id}"><span>Historial completo<small>${c.planes.length} ${c.planes.length === 1 ? "plan enviado" : "planes enviados"}</small></span><span class="ch">›</span></button>` : ""}
    <button class="m-op" data-a="mNombre" data-id="${id}"><span>Cambiar nombre y apellidos</span><span class="ch">›</span></button>
    <button class="m-op" data-a="mFecha" data-id="${id}"><span>Fecha de revisión<small>${c.revisar ? corta(c.revisar) : "Sin fecha"}</small></span><span class="ch">›</span></button>
    ${c.pro ? "" : html`<button class="m-op" data-a="mEsMio" data-id="${id}"><span>Es mío<small>Sin profesional asignada</small></span></button>`}
    ${c.pro && mando(c) && otrasPro(c).length ? html`<button class="m-op" data-a="mPasar" data-id="${id}"><span>Pasar a otra profesional<small>Ahora: ${nombreDePro(c.pro)}${c.pro === nube.yo ? " (tú)" : ""}</small></span><span class="ch" aria-hidden="true">›</span></button>` : ""}
    ${c.borr ? html`<button class="m-op peligro" data-a="descartar" data-id="${id}">Descartar el borrador</button>` : ""}
    ${mando(c) ? html`<button class="m-op peligro" data-a="borrarCli" data-id="${id}">Borrar cliente</button>` : ""}`);
};
// Pasar a otra profesional (D5): ninguna marcada al abrir y «Pasar» desactivado hasta elegir.
acc.mPasar = b => {
  const c = fichaDe(b.dataset.id);
  abrirDialogo(html`<h3>Pasar a otra profesional</h3><p class="note">${nombreDe(c)} se lleva ${susCosas(c)}.</p>
    <div role="radiogroup" aria-label="Pasar a">${otrasPro(c).map(([u, n]) =>
      html`<button class="m-op" role="radio" aria-checked="false" data-a="mPasarA" data-u="${u}"><span>${n}</span></button>`)}</div>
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
  abrirDialogo(html`<h3>${nombreDe(c)}</h3><p class="note">Toca un plan para verlo como lo vio el cliente.</p>
    ${c.planes.map(p => html`<div class="m-hrow"><button class="m-op" data-a="mVer" data-id="${c.id}" data-rev="${p.rev}"><span>Plan ${p.rev}<small>Enviado el ${corta(p.fecha)}</small></span><span class="ch">›</span></button>
      ${p === c.planes[0] ? "" : html`<button class="btn alt sm" data-a="mRevisarDesde" data-id="${c.id}" data-rev="${p.rev}">Revisar desde aquí</button>`}</div>`)}`);
};
// Borrador a partir de un plan antiguo (A.revisarDesde del PC). La hoja deja su paso del historial a la pantalla del plan
// (cerrarDialogo(true), como en Mover); si ya hay borrador, antes se confirma.
acc.mRevisarDesde = b => {
  const { id, rev } = b.dataset;
  if (borradorGuardado(id) &&!("ok" in b.dataset))
    return abrirDialogo(html`<h3>¿Sustituir el borrador?</h3><p>Ya hay un borrador de este cliente: se pierde y empieza uno nuevo desde el plan ${rev}.</p>
      <button class="btn peligro" data-a="mRevisarDesde" data-ok data-id="${id}" data-rev="${rev}">Sustituir</button><button class="btn alt" data-a="cerrar">Cancelar</button>`);
  cerrarDialogo(true);
  alDia();
  A.revisarDesde(b);
};

// Nombre y apellidos: formulario de Nuevo plan y de «Cambiar nombre». Mismo aviso que no bloquea si ya hay un
// cliente que se llama igual (puede ser otra persona) y error si el nombre está vacío.
const camposNombre = (id, nom = "", ape = "") => html`<div class="m-f"><label class="lbl" for="n-nom">Nombre</label>
    <input class="inp" id="n-nom" data-c="mNombre" data-id="${id ?? ""}" autocomplete="off" autocapitalize="words" maxlength="${TOPES.nombre}" aria-describedby="n-err" value="${nom}">
    <p class="m-error" id="n-err"></p></div>
  <div class="m-f"><label class="lbl" for="n-ape">Apellidos (opcional)</label>
    <input class="inp" id="n-ape" data-c="mNombre" data-id="${id ?? ""}" autocomplete="off" autocapitalize="words" maxlength="${TOPES.nombre}" aria-describedby="n-dup" value="${ape}">
    <p class="note" id="n-dup" aria-live="polite"></p></div>`;
cam.mNombre = c => {
  $("n-err").textContent = "";
  $("n-nom").removeAttribute("aria-invalid");
  const completo = nombreCompleto($("n-nom").value, $("n-ape").value), buscado = normal(completo);
  if (largo(completo) > TOPES.nombre) $("n-err").textContent = demasiado(completo);
  const igual = buscado && clientesConocidos("todos").find(x => x.id !== c.dataset.id && normal(x.cli) === buscado);
  $("n-dup").textContent = igual ? `Ya tienes a ${igual.cli}. Si es otra persona, añade algo que la distinga.` : "";
};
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
  abrirDialogo(html`<h3>Nombre del cliente</h3><form class="m-form" id="m-form-nombre" data-id="${c.id}" novalidate>
    ${camposNombre(c.id, c.nom ?? c.cli, c.ape)}
    <p class="note">Los planes ya enviados conservan el nombre con el que se enviaron.</p>
    <button class="btn">Guardar</button><button type="button" class="btn alt" data-a="cerrar">Cancelar</button></form>`);
};

// Fecha de revisión. Desde Mis planes (la del cliente): en el último plan enviado (solo la usa el editor; el cliente
// ya tiene el suyo) y en el borrador, si lo hay. Desde el plan abierto (data-borr): la del borrador, que
// irá en el plan siguiente.
acc.mFecha = b => {
  const borr = !!b.dataset.borr, c = fichaDe(b.dataset.id), actual = borr ? borradorDe(c.id).revisar : c.revisar;
  const ops = [["", "Sin fecha"], ...(actual && !SEMANAS.some(n => enSemanas(n) === actual) ? [[actual, `El ${corta(actual)}`]] : []),
    ...SEMANAS.map(n => [enSemanas(n), `En ${n} semanas`, corta(enSemanas(n))])];
  abrirDialogo(html`<h3>Revisar el plan</h3><div role="radiogroup" aria-labelledby="dlg-t">${ops.map(([f, t, d]) =>
    html`<button class="m-op" role="radio" aria-checked="${f === (actual ?? "")}" data-a="mFechaSi" data-id="${c.id}" data-f="${f}" ${borr ? html`data-borr="1"` : ""}><span>${t}${d ? html`<small>${d}</small>` : ""}</span></button>`)}</div>`);
};
acc.mFechaSi = b => {
  ponerRevisar(b.dataset.id, b.dataset.f, !!b.dataset.borr);
  pintar();
  cerrarDialogo();
};

// Reenviar: enlace corto nuevo del último plan; el anterior sigue abierto hasta que caduca.
acc.mReenviar = b => {
  const c = fichaDe(b.dataset.id);
  if (noSeReenvia(c.planes[0])) return;
  abrirDialogo(html`<h3>¿Reenviar el enlace?</h3>
    <p>Te damos un enlace nuevo del plan ${c.planes[0].rev}, válido 30 días. El que tiene ahora ${c.nom ?? c.cli} sigue abierto hasta que caduca.</p>
    <button class="btn" data-a="mReenviarSi" data-id="${c.id}">Crear enlace nuevo</button><button class="btn alt" data-a="cerrar">Cancelar</button>`);
};
acc.mReenviarSi = b => {
  b.disabled = true;
  b.textContent = "Creando el enlace…";
  return hojaEnlace(fichaDe(b.dataset.id).planes[0], "Enlace nuevo listo", b);
};

// ---------- Nuevo plan ----------

function pantNuevo() {
  return html`${cabecera("Nuevo plan", "Volver a Mis planes")}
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

// ---------- Pautas guardadas ----------
// Las de «Pautas» de la barra: se añaden a un plan desde su pestaña «Pautas» y allí se pueden retocar.

function pantPautas() {
  const filas = ed.pautas.map((p, i) => html`<button class="m-li" data-a="mPautaG" data-i="${i}"><span class="g"><b>${p.t.trim() || "Sin título"}</b>
    ${p.x.trim() ? html`<small class="m-2l">${p.x}</small>` : ""}</span><span class="ch" aria-hidden="true">›</span></button>`);
  return html`${cabecera("Pautas")}<div class="m-sc" id="m-sc" role="main">
    <button class="btn" data-a="mPautaGNueva">+ Pauta nueva</button>
    <p class="note">Textos guardados para añadir a cualquier plan; en cada plan se pueden retocar.</p>
    ${filas.length ? html`<div class="m-lista">${filas}</div>` : html`<p class="m-vacio">Aún no tienes pautas.</p>`}
  </div>${barra()}`;
}
acc.mPautaGNueva = () => formPauta("Pauta nueva", "m-form-pautaG", "Se añade a un plan desde su pestaña «Pautas».", "Guardar");
document.addEventListener("submit", ev => {
  if (ev.target.id !== "m-form-pautaG") return;
  ev.preventDefault();
  const t = obligatorio($("m-pt"), "Escribe el título."), x = $("m-px").value.trim();
  if (!t) return;
  conPautas(p => p.push({ id: nuevoId(), t, x }));
  pintar();
  cerrarDialogo();
});
// Editar: se guarda al escribir; la lista de detrás se repinta (la hoja no se toca).
acc.mPautaG = b => {
  const i = b.dataset.i, p = ed.pautas[i];
  abrirDialogo(html`<h3>Pauta guardada</h3>
    <div class="m-f"><label class="lbl" for="m-gt">Título</label>
      <input class="inp" id="m-gt" data-c="mPautaG" data-i="${i}" data-k="t" maxlength="60" autocomplete="off" autocapitalize="sentences" value="${p.t}"></div>
    <div class="m-f m-nota"><label class="lbl" for="m-gx">Texto</label>
      <textarea class="inp" id="m-gx" data-c="mPautaG" data-i="${i}" data-k="x" maxlength="${TOPES.pauta}">${p.x}</textarea></div>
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
  return html`${cabecera("Ajustes")}<div class="m-sc" id="m-sc" role="main">
    <div class="m-card"><p class="m-exn">${nube.nombres?.[nube.yo] || "Tu cuenta"}</p><p class="m-rx">${nube.nombreClinica} · ${admin ? "Admin" : "Miembro"}</p></div>
    <div class="m-lista">
      <button class="m-li" data-a="mEquipo"><span class="g"><b>Equipo</b><small>${admin ? "Quién está y códigos para invitar" : "Quién está"}</small></span><span class="ch" aria-hidden="true">›</span></button>
      <button class="m-li" data-a="copia"><span class="g"><b>Copia del equipo</b><small>${textoCopia()}</small></span><span class="ch" aria-hidden="true">›</span></button>
    </div>
    <div class="m-card m-apar"><b id="tema-t">Apariencia</b>${segTema()}
      <p class="note">«Sistema» sigue el modo claro u oscuro del dispositivo.</p></div>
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
function pantEquipo() {
  const c = v.clin, admin = nube.rol === "admin", ahora = new Date().toISOString(), caducado = x => x.caduca < ahora;
  const codigos = () => [...c.codigos.filter(x => !caducado(x)), ...c.codigos.filter(caducado)].map(x => html`<div class="m-li${caducado(x) ? " m-cad" : ""}">
      <span class="g"><b class="m-cod">${x.codigo}</b><small>${caducado(x) ? "caducado" : `sin usar · caduca el ${fechaTs(x.caduca)}`}</small></span>
      <button class="btn alt sm" data-a="anular" data-cod="${x.codigo}" ${caducado(x) ? "data-caducado" : ""}>${caducado(x) ? "Borrar" : "Anular"}</button></div>`);
  const cuerpo = !c ? html`<p class="m-vacio">Cargando…</p>`
    : c.error ? html`<p class="m-error">No se ha podido cargar el equipo. Comprueba la conexión.</p><button class="btn alt" data-a="mEquipo">Reintentar</button>`
    : html`<div class="m-lista">${c.miembros.map(x => html`<div class="m-li m-mi"><span class="g"><b>${x.nombre}${x.usuario === nube.yo ? " · tú" : ""}</b>
        <small>${x.rol === "admin" ? "Admin" : "Miembro"} · desde el ${fechaTs(x.alta)}</small></span>
        ${admin && x.usuario !== nube.yo ? html`<span class="m-bts">${botonesMiembro(x)}</span>` : ""}</div>`)}</div>
      ${admin ? html`<p class="m-grp">Invitar a alguien</p>
        <p class="note">Se lo pasas en persona o por WhatsApp y con él crea su cuenta. Sirve una vez y caduca a los 7 días.</p>
        <button class="btn" data-a="invitar">Crear código</button>
        ${c.codigos.length ? html`<div class="m-lista">${codigos()}</div>` : ""}`
      : html`<p class="note">Solo quien administra el equipo invita a otras personas.</p>`}
      ${tuCuenta(html`<p class="m-grp">Tu cuenta</p>`)}`;
  return html`${cabecera("Equipo", "Volver a Ajustes")}<div class="m-sc" id="m-sc" role="main">
    <p class="note">Todo el equipo de ${nube.nombreClinica} ve y edita los mismos ejercicios, pautas y planes.</p>${cuerpo}</div>`;
}
