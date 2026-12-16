// App del cliente. Pantallas de la maqueta de Iris: C1-C8 y E1-E5. La lógica sin pantallas está en nucleo.js.
import { ErrorPlan, ErrorVersion, migrarEstado, DESCANSO, TOPES, deEnlace, deCorto, descifrar, leerArchivo, comparar, diferencias, aplicarPlan, estadoVacio, validarEstado, registrar, exportarCopia, exportarTabla, idYouTube, urlVideo, tiempoDe, idPropio, cuenta, coma, normal, unir } from "./nucleo.js?v=0.3.0";
import { ZONAS, BIBLIOTECA, buscarEjercicio, sinonimoDe, zonaDe, entradaDe, palabras } from "./biblioteca.js?v=0.3.0";
import { SUPABASE_URL, SUPABASE_CLAVE } from "./config.js?v=0.3.0";

const CLAVE = "plan-entreno";
// Zona de esfuerzo buscada y tope (Basti, 2026-11-18: fijos en la v1; que los decida la fisio, en otra revisión).
const ESFUERZO = { zona: [6, 7], tope: 7 };
const $ = id => document.getElementById(id);
const app = $("app"), capa = $("capa"), hoja = capa.querySelector(".sheet");

// En iPhone, Safari y la app instalada no comparten datos: en Safari no se guarda nada antes de instalar (C2).
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
const instalada = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
// Vista previa desde el editor (?vista, Basti 2026-11-19): ni lee ni guarda en este navegador.
const vista = new URLSearchParams(location.search).has("vista");

// Manifiesto solo fuera de iOS: Android lo necesita (con start_url) para instalar la app; en iPhone, sin él, el icono
// abre la dirección con la que se instaló, con el plan en el # (pruebas/pwa-entreno, prueba 2).
if (!ios) document.head.insertAdjacentHTML("beforeend", '<link rel="manifest" href="manifest.webmanifest">');
navigator.serviceWorker?.register("sw.js").catch(() => {});   // abrir sin cobertura (sw.js); sin él, la app va igual

// Aviso de instalar en Android (Iris: C1b, C1c y C3b; en iPhone es C2). Chrome y la app instalada comparten
// localStorage: la app instalada deja la marca y la pestaña de Chrome ya no avisa.
const android = /Android/.test(navigator.userAgent);
const INSTALAR = "plan-entreno-instalar";   // { instalada: true } o { cerrado: hito } (recordatorio de C3 cerrado)
const leerInstalar = () => { try { return JSON.parse(localStorage.getItem(INSTALAR)) ?? {}; } catch { return {}; } };
const ponerInstalar = v => { try { localStorage.setItem(INSTALAR, JSON.stringify(v)); } catch { /* solo se repite el aviso */ } };
if (instalada && !vista) ponerInstalar({ instalada: true });
const avisarInstalar = () => android && !instalada && !vista && !leerInstalar().instalada;
let pedirInstalar = null;   // beforeinstallprompt guardado: «Instalar» abre el diálogo de Chrome
addEventListener("beforeinstallprompt", ev => {
  ev.preventDefault();
  pedirInstalar = ev;
  if (app.querySelector(".instalar")) pantallaGuardado();   // C1c en pantalla → C1b
});
addEventListener("appinstalled", () => { ponerInstalar({ instalada: true }); pedirInstalar = null; });

// Logo de las pantallas de llegada: el glifo de la marca (Iris, 008-pwa-entreno/logo/v01-iconos/app/glifo.svg).
const LOGO = `<div class="logo" aria-hidden="true"><svg viewBox="18 18 64 64">
  <path d="M38 26 H26 V74 H38 M62 26 H74 V74 H62" fill="none" stroke="#e8efe9" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="50" cy="50" r="10" fill="#f2b705"/></svg></div>`;

// Ajustes de este móvil, fuera del estado (no viajan en la copia). tema: "" (sistema), "claro" u "oscuro"; se
// aplica antes de pintar en tema.js.
const AJUSTES = "plan-entreno-ajustes";
// En la vista previa ni se leen ni se guardan (como el estado). aplicarTema es de tema.js: con ?. por si no cargó.
const leerAjustes = () => {
  let guardados = null;
  if (!vista) try { guardados = JSON.parse(localStorage.getItem(AJUSTES)); } catch { /* los de serie */ }
  return { tema: "", sonido: true, vibracion: true, ...guardados };
};
let ajustes = leerAjustes();
const ponerAjuste = (k, v) => { ajustes = { ...ajustes, [k]: v }; try { if (!vista) localStorage.setItem(AJUSTES, JSON.stringify(ajustes)); } catch { /* vale hasta cerrar */ } };
const ponerTema = t => globalThis.aplicarTema?.(t);
const VERSION = "0.3.0";   // SemVer: cambiarla al publicar (README, «Estado»)
// Rueda de Ajustes (Iris): forma de Lucide «settings» (ISC), 24 px en un toque de 44.
const RUEDA = `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/>
  <circle cx="12" cy="12" r="3"/></svg>`;

let avisoCarga;
let datosMasNuevos = false;   // cargar() vio datos de una versión más nueva: guardar() no los pisa (Basti, 2026-12-15)
let textoVisto = null;   // lo último que se leyó de o se escribió en CLAVE: si cambia, otra ventana (Chrome / la app instalada) ha guardado
let estado = vista ? estadoVacio() : cargar();   // la vista previa ni lee ni guarda
let dia = 0;   // pestaña abierta en el plan: índice del día, o "pautas"

// ---------- Utilidades ----------

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

const formatoFecha = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", year: "numeric" });
const deIso = iso => { const [a, m, d] = iso.split("-").map(Number); return new Date(a, m - 1, d); };
const isoDe = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const fecha = iso => formatoFecha.format(deIso(iso)).replace(".", "");
// «mar 22 dic» (Próxima revisión, Iris 3b): sin año, la revisión cae en las semanas siguientes.
const formatoRevision = new Intl.DateTimeFormat("es-ES", { weekday: "short", day: "numeric", month: "short" });
const diaRevision = iso => formatoRevision.format(deIso(iso)).replace(",", "").replaceAll(".", "");
// «2/5», y con el año si no es este («2/5/25»), para no confundirlas (Iris).
const diaMes = iso => {
  const f = deIso(iso), dm = `${f.getDate()}/${f.getMonth() + 1}`;
  return f.getFullYear() === new Date().getFullYear() ? dm : `${dm}/${String(f.getFullYear()).slice(-2)}`;
};

const minSeg = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const entradas = plan => plan.dias.flatMap(d => d.bloques.flatMap(b => b.ej));
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

// Si lo guardado no se puede leer, se aparta tal cual en plan-entreno-rescate-<ms> (guardar() pisaría la clave) y
// avisoCarga lleva el texto para el usuario (inicio lo enseña).
function cargar() {
  const texto = localStorage.getItem(CLAVE);
  textoVisto = texto;
  try {
    const e = migrarEstado(JSON.parse(texto));
    validarEstado(e);
    return e;
  } catch (err) {
    if (texto !== null) {
      // Una sola copia por texto.
      try {
        const claves = Object.keys(localStorage).filter(k => k.startsWith("plan-entreno-rescate-"));
        if (!claves.some(k => localStorage.getItem(k) === texto)) localStorage.setItem("plan-entreno-rescate-" + Date.now(), texto);
      } catch {}
      datosMasNuevos = err instanceof ErrorVersion;
      avisoCarga = datosMasNuevos
        ? "Tus datos son de una versión más nueva: cierra y vuelve a abrir la app para actualizarla."
        : "No se pudieron leer tus datos guardados; se han apartado sin borrar.";
    }
    return estadoVacio();   // vacío o ilegible: no se escribe nada hasta que el cliente guarde algo
  }
}

function guardar(nuevo) {
  if (vista) { estado = nuevo; return true; }
  if (datosMasNuevos) {
    aviso("No se ha guardado: cierra y vuelve a abrir la app para actualizarla.");
    return false;
  }
  try {
    textoVisto = JSON.stringify(nuevo);
    localStorage.setItem(CLAVE, textoVisto);
  } catch {
    aviso("No se ha podido guardar en este móvil");
    return false;
  }
  estado = nuevo;
  navigator.storage?.persist?.();   // que el navegador no lo borre por falta de espacio
  return true;
}

// Chrome y la app instalada comparten localStorage pero cada una guarda su `estado`: antes de cambiarlo se relee lo
// guardado, para no pisar lo que hizo la otra ventana (aceptar una revisión, marcar series). true si había algo nuevo.
function releer() {
  if (vista || datosMasNuevos) return false;
  let texto;
  try { texto = localStorage.getItem(CLAVE); } catch { return false; }
  if (texto === textoVisto) return false;
  estado = cargar();
  if (avisoCarga) { aviso(avisoCarga); avisoCarga = null; }
  return true;
}

// Al volver a la app o al guardar la otra ventana: si hay datos nuevos, se repinta con ellos.
function alCambiarFuera() {
  if (!releer()) return;
  estado.plan ? pantallaPlan() : pantallaPegar();
}

// arriba = false: repintar sin mover el scroll (al marcar una serie).
function pintar(html, acciones = {}, arriba = true) {
  cerrarHoja();
  app.innerHTML = html;
  conectar(app, acciones);
  if (arriba) scrollTo(0, 0);
}

// Botones con data-a="nombre" → acciones[nombre](botón).
function conectar(raiz, acciones) {
  for (const b of raiz.querySelectorAll("[data-a]")) b.onclick = () => { releer(); acciones[b.dataset.a](b); };
}

function abrirHoja(html, acciones) {
  hoja.innerHTML = html;
  conectar(hoja, acciones);
  // Nombre de la hoja para el lector: su título.
  const titulo = hoja.querySelector("h2");
  if (titulo) { titulo.id = "hoja-t"; hoja.setAttribute("aria-labelledby", "hoja-t"); } else hoja.removeAttribute("aria-labelledby");
  if (capa.hidden) volverA = document.activeElement;
  capa.hidden = false;
  fondo();
  hoja.querySelector("button")?.focus();
}
let volverA = null;   // lo que tenía el foco al abrir la hoja
// Con la hoja o el temporizador abiertos, la pantalla y la barra de descanso, fuera del teclado y del lector.
const fondo = () => { app.inert = barra.inert = !capa.hidden || !crono.hidden; };

function cerrarHoja() {
  if (capa.hidden) return;
  capa.hidden = true;
  fondo();
  if (volverA?.isConnected) volverA.focus();
}

let tAviso;
function aviso(texto) {
  const a = $("aviso");
  a.textContent = texto;
  clearTimeout(tAviso);
  tAviso = setTimeout(() => (a.textContent = ""), 3500);
}

// ---------- Llegada del plan ----------

async function inicio() {
  // En la vista previa, cada # del editor es un plan desde cero (el mismo rev ya visto no se ignora).
  if (vista) estado = estadoVacio();
  if (avisoCarga) { aviso(avisoCarga); avisoCarga = null; }   // una sola vez, no en cada hashchange
  if (estado.plan) dia = diaSugerido();
  const n = sesiones(estado);
  hitoInstalar = n >= 3 ? 2 : n >= 1 ? 1 : 0;
  calcularCopia();
  if (/^#[pc]/.test(location.hash)) {
    let plan, largo;
    try {
      ({ plan, largo } = await abrirEnlace(location.hash));
    } catch (e) {
      if (e instanceof ErrorPlan) return pantallaIncompleto(e);
      if (e instanceof SinCorto) return pantallaSinCorto(e.message, inicio);
      throw e;
    }
    // El corto, cambiado por el largo: el icono del iPhone y las recargas ya no dependen de Supabase.
    if (largo) history.replaceState(null, "", "#" + largo);
    if (ios && !instalada && !vista) return pantallaInstalar(plan);
    return llega(plan, false);
  }
  estado.plan ? pantallaPlan() : pantallaPegar();
}

// aMano: el cliente lo ha pegado o ha abierto un .plan. Si llega solo (el # del icono de iPhone o un enlace en
// Android), un plan igual o anterior se ignora en silencio.
function llega(plan, aMano) {
  const caso = comparar(estado.plan, plan);
  if (caso === "primero") return aMano ? usar(plan) : pantallaGuardar(plan);
  pantallaPlan();
  if (caso === "nuevo") hojaNuevo(plan);
  else if (caso === "otro") hojaOtro(plan);
  else if (aMano && caso === "anterior") hojaAnterior(plan);
  else if (aMano) aviso("Ya tienes este plan");
}

function usar(plan) {
  const primero = !estado.plan;
  if (!guardar(aplicarPlan(estado, plan, hoy()))) return;
  dia = 0;
  if (primero && avisarInstalar()) return pantallaGuardado();
  pantallaPlan();
  if (!vista) aviso(primero ? "Plan guardado en este móvil" : "Plan actualizado. Tu historial sigue.");   // en la vista previa ya lo dice la franja
}

async function pegado(texto) {
  let plan;
  try {
    ({ plan } = await abrirEnlace(texto));
  } catch (e) {
    if (e instanceof ErrorPlan) return pantallaIncompleto(e);
    if (e instanceof SinCorto) return pantallaSinCorto(e.message, () => pegado(texto));
    throw e;
  }
  llega(plan, true);
}

// ---------- Enlace corto: el plan cifrado está en Supabase (abrir_enlace, sin sesión) ----------

// Mensaje "red" (sin conexión o Supabase sin responder, p. ej. pausado) o "caducado" (más de 30 días, o no existe).
class SinCorto extends Error {}

async function traerCorto(id) {
  let r;
  try {
    r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/abrir_enlace`, { method: "POST",
      headers: { apikey: SUPABASE_CLAVE, "Content-Type": "application/json" }, body: JSON.stringify({ i: id }),
      signal: AbortSignal.timeout(20_000) });
  } catch { throw new SinCorto("red"); }
  if (!r.ok) throw new SinCorto("red");
  return (await r.json()) ?? Promise.reject(new SinCorto("caducado"));
}

// Plan de un enlace largo o corto; del corto, también el texto del largo (largo).
async function abrirEnlace(texto) {
  const c = deCorto(texto);
  if (!c) return { plan: await deEnlace(texto) };
  const largo = await descifrar(await traerCorto(c.id), c.clave);
  return { plan: await deEnlace(largo), largo };
}

// E6 · Enlace corto que no abre. otra: volver a intentarlo.
function pantallaSinCorto(motivo, otra) {
  const red = motivo === "red";
  pintar(`<div class="center">
    <h1 class="big">${red ? "No se ha podido abrir el plan" : "Este enlace ha caducado"}</h1>
    <p>${red ? "Comprueba que tienes conexión e inténtalo otra vez. Si sigue sin abrir, pide que te lo reenvíen."
      : "Los enlaces del plan duran 30 días. Pide que te lo reenvíen."}</p>
    ${red ? '<button class="mbtn" data-a="otra">Intentar otra vez</button>' : ""}
    ${estado.plan ? `<button class="mbtn${red ? " alt" : ""}" data-a="volver">Volver a mi plan</button>` : ""}
    ${estado.plan ? '<p class="note c">Tu plan actual y tu historial no se han tocado.</p>' : ""}
  </div>`, {
    otra,
    volver: () => { history.replaceState(null, "", location.pathname + location.search); pantallaPlan(); },
  });
}

// .plan o copia elegidos por el cliente. Si no sirve, E4 (no se toca nada).
$("archivo").onchange = async ev => {
  const f = ev.target.files[0];
  ev.target.value = "";
  if (!f) return;
  let leido;
  try {
    leido = leerArchivo(await f.text(), ["plan", "copia"]);   // la copia del editor no es para la app
  } catch (e) {
    if (!(e instanceof ErrorPlan)) throw e;
    return pantallaAjustes({ archivo: f.name, ajeno: e.message === "No es un archivo de EguneFit", nueva: e instanceof ErrorVersion && e.message });
  }
  if (leido.tipo === "plan") return llega(leido.plan, true);
  // Copia: sustituye todo, así que con datos se confirma enseñando de quién es y de qué fecha.
  if (estado.plan || estado.registros.length) hojaCopia(leido);
  else usarCopia(leido.estado);
};

const elegirArchivo = () => $("archivo").click();

const resumenPlan = plan => `${plural(plan.dias.length, "día", "días")} · ${plural(entradas(plan).length, "ejercicio", "ejercicios")}`;

// «Día A: 3 de movilidad, cardio, 4 de fuerza y core a elegir»
function resumenDia(d) {
  const partes = d.bloques.map(b => {
    const n = b.n.toLowerCase();
    return b.elegir ? `${n} a elegir` : b.ej.length > 1 ? `${b.ej.length} de ${n}` : n;
  });
  return `${d.n}: ${unir(partes)}.`;
}

// C1 · Abrir el enlace (Android, o la app instalada en iPhone)
function pantallaGuardar(plan) {
  pintar(`<div class="center">
    ${LOGO}
    <div><h1 class="big">Tu plan de entreno</h1></div>
    <div class="card">
      <div class="row"><span>Para</span><b>${esc(plan.cli)}</b></div>
      <div class="row"><span>Revisado</span><b>${fecha(plan.fecha)}</b></div>
      <div class="row"><span>Contenido</span><b>${resumenPlan(plan)}</b></div>
    </div>
    <button class="mbtn" data-a="guardar">${vista ? "Ver el plan" : "Guardar mi plan"}</button>
    ${vista ? "" : '<p class="note c">Se guarda solo en este móvil. Nadie más lo ve.</p>'}
    ${plan.dias[0] ? `<p class="note c">${esc(resumenDia(plan.dias[0]))}</p>` : ""}
  </div>`, { guardar: () => usar(plan) });
}

// Pasos a mano (C1c), cuando Chrome no ofrece su diálogo. La línea de WhatsApp sale siempre: no se detecta bien.
const PASOS_ANDROID = `<div class="note whatsapp">¿Lo abriste desde WhatsApp? Toca <b>⋮</b> arriba y elige <b>Abrir en Chrome</b>.</div>
  <div class="steps">
    <div><span>Toca el menú <span class="ico" aria-hidden="true">⋮</span>, arriba a la derecha.</span></div>
    <div><span>Elige <b>Instalar app</b> o <b>Añadir a pantalla de inicio</b>.</span></div>
    <div><span>Abre <b>EguneFit</b> desde el icono.</span></div>
  </div>`;

// C1b / C1c · Plan guardado, con el aviso de instalar (Android sin instalar). El plan ya está guardado.
function pantallaGuardado() {
  const plan = estado.plan;
  pintar(`<div class="center">
      <div class="logo ok" aria-hidden="true">✓</div>
      <div><div class="note">Plan de ${esc(plan.cli)} · ${fecha(plan.fecha)} · ${plural(plan.dias.length, "día", "días")}</div>
        <h1 class="big">Plan guardado</h1></div>
      <p>Ya puedes entrenar desde aquí, también sin conexión.</p>
      <button class="mbtn" data-a="empezar">Empezar</button>
    </div>
    ${avisarInstalar() ? `<div class="card instalar"><b>Instálala para abrirla como una app</b>
      ${pedirInstalar
        ? '<div class="note">Un icono en tu pantalla de inicio, sin buscar el enlace. Tu plan ya está dentro.</div><button class="mbtn alt" data-a="instalar">Instalar</button>'
        : `<div class="note">Un icono en tu pantalla de inicio. Tu plan ya está dentro.</div>${PASOS_ANDROID}`}
      <button class="lnk ahora" data-a="ahora">Ahora no</button>
    </div>` : ""}`, {
    empezar: () => pantallaPlan(),
    instalar: () => instalar(pantallaGuardado),
    ahora: () => app.querySelector(".instalar").remove(),
  });
}

// Diálogo de Chrome si lo ofrece; si no, los pasos en una hoja. Cada beforeinstallprompt sirve una sola vez.
async function instalar(repintar) {
  if (!pedirInstalar) {
    return abrirHoja(`<h2 class="big">Instala EguneFit</h2>${PASOS_ANDROID}
      <button class="mbtn" data-a="ok">Entendido</button>`, { ok: cerrarHoja });
  }
  const ev = pedirInstalar;
  pedirInstalar = null;
  ev.prompt();
  if ((await ev.userChoice).outcome === "accepted") ponerInstalar({ instalada: true });
  repintar();
}

// C3b · Recordatorio en C3 al abrir la app tras la 1.ª sesión hecha y otra vez tras la 3.ª; ✕ lo calla hasta la
// siguiente. Se calcula al abrir, para que no salga a mitad del entreno.
let hitoInstalar = 0;
const franjaInstalar = () => avisarInstalar() && hitoInstalar > (leerInstalar().cerrado ?? 0)
  ? `<div class="card franja"><b>Instala EguneFit en tu pantalla de inicio</b>
      <button class="mbtn alt" data-a="instalar">Instalar</button>
      <button class="x" data-a="cerrarFranja" aria-label="Cerrar">✕</button></div>`
  : "";

// Recordatorio de copia en C3 tras SIN_COPIA días de entreno sin ella (si se cambia de móvil o el navegador borra
// los datos, es lo único que salva el historial). ✕ lo calla otros SIN_COPIA días de entreno; con la franja de
// instalar a la vista, no sale (una franja cada vez). Se calcula al abrir, como la de instalar.
const SIN_COPIA = 5;
let avisarCopia = false;
const calcularCopia = () => {
  const total = sesiones(estado), sin = sesiones(estado, esFecha(estado.ultimaCopia) ? estado.ultimaCopia : "");
  // Tras borrar o importar una copia más corta, el total baja de lo que había al cerrar: ya no calla.
  const cerrada = ajustes.copiaCerrada ?? 0;
  avisarCopia = !vista && sin >= SIN_COPIA && (total < cerrada || total >= cerrada + SIN_COPIA);
};
const franjaCopia = () => avisarCopia
  ? `<div class="card franja"><b>Haz una copia de tu historial</b>
      <button class="mbtn alt" data-a="copiaFranja">Exportar copia</button>
      <button class="x" data-a="cerrarCopia" aria-label="Cerrar">✕</button></div>`
  : "";

// C2 · Instalar en iPhone (Safari sin instalar: no se guarda nada aquí)
function pantallaInstalar(plan) {
  pintar(`<div class="center">
    <div class="note">Plan de ${esc(plan.cli)} · ${fecha(plan.fecha)} · ${plural(plan.dias.length, "día", "días")}</div>
    <h1 class="big">Tu plan está listo. Primero, instálala</h1>
    <p>En iPhone, si no la añades a la pantalla de inicio, Safari puede borrar tu plan y tu historial tras unos días sin abrirla.</p>
    <div class="steps">
      <div><span>Toca <span class="ico" aria-hidden="true">⬆</span> Compartir, abajo en Safari.</span></div>
      <div><span>Elige <b>Añadir a pantalla de inicio</b>.</span></div>
      <div><span>Abre <b>EguneFit</b> desde el icono. Tu plan ya estará dentro.</span></div>
    </div>
    <button class="mbtn alt" data-a="seguir">Seguir en Safari</button>
    <p class="note c">Funciona, pero tu historial puede borrarse.</p>
    <p class="note c">¿Ya la tienes instalada? <button class="lnk" data-a="copiar">Copia este enlace</button> y pégalo dentro de la app.</p>
  </div>`, {
    seguir: () => llega(plan, false),
    copiar: () => navigator.clipboard.writeText(location.href).then(
      () => aviso("Enlace copiado. Ahora ábrela desde el icono y pégalo."),
      () => aviso("No se ha podido copiar: mantén pulsada la barra de direcciones y copia")),
  });
}

// E1 · Sin plan, o «Abrir un plan nuevo» con plan (desde E2 y, más adelante, C8)
function pantallaPegar() {
  const conPlan = !!estado.plan;
  pintar(`<div class="center">
    ${conPlan ? "" : LOGO}
    <h1 class="big">${conPlan ? "Abrir un plan nuevo" : "Aún no tienes plan"}</h1>
    <p>Te lo envían como un enlace por WhatsApp o correo.</p>
    <div class="steps">
      <div><span>En el chat, mantén pulsado el enlace y elige <b>Copiar</b>.</span></div>
      <div><span>Pégalo abajo y toca <b>Abrir mi plan</b>.</span></div>
    </div>
    <div><label class="lbl" for="enlace">Enlace de tu plan</label>
      <input class="inp" id="enlace" type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://…/#p1…"></div>
    <button class="mbtn" data-a="abrir">Abrir mi plan</button>
    <button class="mbtn alt" data-a="archivo">Abrir archivo .plan</button>
    ${conPlan ? '<button class="mbtn alt" data-a="volver">Volver a mi plan</button>'
      : '<p class="note c">¿Cambias de móvil? <button class="lnk" data-a="archivo">Importar copia</button></p>'}
  </div>`, {
    abrir: () => {
      const texto = $("enlace").value.trim();
      if (!texto) return $("enlace").focus();
      pegado(texto);
    },
    archivo: elegirArchivo,
    volver: () => pantallaPlan(),
  });
}

// E2 · Enlace incompleto: nunca se guarda un plan a medias
function pantallaIncompleto(error) {
  const nueva = error instanceof ErrorVersion;   // plan de una versión más nueva: no está cortado
  pintar(`<div class="center">
    <h1 class="big">${nueva ? "Este plan es más nuevo que la app" : "Este enlace está incompleto"}</h1>
    <p>${nueva ? esc(error.message) : "Se ha cortado al copiarlo o al reenviarlo, y no se puede leer el plan."}</p>
    <div class="card" style="display:grid;gap:4px"><b>Qué puedes hacer</b>
      ${nueva ? "<div>Cierra la app y vuelve a abrirla para actualizarla.</div>" : `<div>Vuelve a tocar el enlace en el mensaje original.</div>
      <div>O pide que te lo reenvíen o que te manden el archivo <code>.plan</code>.</div>`}</div>
    <button class="mbtn" data-a="pegar">Pegar el enlace otra vez</button>
    <button class="mbtn alt" data-a="archivo">Abrir archivo .plan</button>
    ${estado.plan ? '<p class="note c">Tu plan actual y tu historial no se han tocado.</p>' : ""}
  </div>`, { pegar: pantallaPegar, archivo: elegirArchivo });
}

// C7 · Llega un plan nuevo
function hojaNuevo(plan) {
  const d = diferencias(estado.plan, plan);
  const lineas = [
    d.entran.length && `<div><b class="okc">+</b><span>${esc(d.entran.join(", "))}</span></div>`,
    d.salen.length && `<div><b class="warn">−</b><span>${esc(d.salen.join(", "))}</span></div>`,
    d.pesos.length && `<div><b>~</b><span>${esc(d.pesos.map(p => `${p.n}: empieza en ${p.peso} kg`).join(" · "))}</span></div>`,
  ].filter(Boolean);
  abrirHoja(`<h2 class="big">Plan nuevo</h2>
    <div class="note">Revisión ${plan.rev} · ${fecha(plan.fecha)} (tienes la del ${fecha(estado.plan.fecha)})</div>
    <div class="diff">${lineas.join("") || "<div>Mismos ejercicios: cambian indicaciones o pautas.</div>"}</div>
    <div class="presc">Tu historial y tus pesos se conservan.</div>
    <button class="mbtn" data-a="usar">Usar el plan nuevo</button>
    <button class="mbtn alt" data-a="no">Ahora no</button>`, { usar: () => usar(plan), no: cerrarHoja });
}

// E3 · Llega un plan anterior (solo pegado o abierto a propósito)
function hojaAnterior(plan) {
  abrirHoja(`<h2 class="big">Este plan es anterior al tuyo</h2>
    <div class="note">Este enlace es la revisión ${plan.rev} (${fecha(plan.fecha)}). Tú ya tienes la revisión ${estado.plan.rev} (${fecha(estado.plan.fecha)}).</div>
    <div class="presc">Seguramente has abierto un mensaje viejo. Tu plan actual sigue igual.</div>
    <button class="mbtn" data-a="no">Quedarme con el mío</button>
    <button class="mbtn alt" data-a="usar">Usar el anterior</button>`, { no: cerrarHoja, usar: () => usar(plan) });
}

// Plan de otro cliente: se pide confirmación; si se usa, el historial se conserva (no se borra nada).
function hojaOtro(plan) {
  abrirHoja(`<h2 class="big">Este plan es para ${esc(plan.cli)}</h2>
    <div class="note">El plan que tienes ahora es de ${esc(estado.plan.cli)}.</div>
    <div class="presc">Si no es tuyo, no lo uses. Si lo usas, sustituye al plan actual; el historial se conserva.</div>
    <button class="mbtn" data-a="no">Quedarme con el mío</button>
    <button class="mbtn alt" data-a="usar">Usar este plan</button>`, { no: cerrarHoja, usar: () => usar(plan) });
}

// ---------- C8 · Ajustes: copia, datos, temporizador y tema (y E4) ----------

const COPIA_ANTIGUA = 30;   // días: a partir de aquí, recordatorio en C8
const sesiones = (e, desde = "") => new Set(e.registros.filter(r => cuenta(r) && r.fecha > desde).map(r => r.fecha)).size;
const diasDesde = iso => Math.round((deIso(hoy()) - deIso(iso)) / 864e5);
const esFecha = x => typeof x === "string" && /^\d{4}-\d\d-\d\d$/.test(x);

// error: { archivo, ajeno } si el último archivo elegido no sirve (E4).
function pantallaAjustes(error) {
  const n = sesiones(estado), dias = esFecha(estado.ultimaCopia) ? diasDesde(estado.ultimaCopia) : null;
  const ultima = dias == null
    ? (n ? '<div class="note warn">Aún no has hecho ninguna copia</div>' : "")
    : `<div class="note${dias >= COPIA_ANTIGUA ? " warn" : ""}">Última copia: ${dias < 1 ? "hoy" : dias === 1 ? "ayer" : `hace ${dias} días`}</div>`;
  const e4 = error && `<div class="card grid aviso-e4"><b>No se ha podido abrir el archivo</b>
    <div class="note">«${esc(error.archivo)}» ${error.ajeno ? "no es un plan ni una copia de EguneFit" : error.nueva ? "es de una versión más nueva: cierra y vuelve a abrir la app para actualizarla" : "está dañado o es de una versión que esta app no sabe leer"}.
      Busca la copia que exportaste desde «Exportar copia» o el archivo <code>.plan</code> que te enviaron.</div>
    <div class="note">Tu plan y tu historial actuales no se han tocado.</div>
    <button class="mbtn alt" data-a="archivo">Elegir otro archivo</button></div>`;
  // Orden (Iris): lo que protege los datos, lo del día a día y lo informativo.
  const opcion = (v, t) => `<button aria-pressed="${ajustes.tema === v}" data-a="tema" data-v="${v}">${t}</button>`;
  const inter = (k, t) => `<button class="sw" role="switch" aria-checked="${ajustes[k]}" data-a="inter" data-k="${k}"><span>${t}</span><i aria-hidden="true"></i></button>`;
  pintar(`<button class="atras" data-a="volver">← ${estado.plan ? "Mi plan" : "Volver"}</button>
    <div class="ah"><h1>Ajustes</h1></div>
    ${e4 || ""}
    ${avisarInstalar() ? `<div class="card franja"><b>Instala EguneFit en tu pantalla de inicio</b>
      <button class="mbtn alt" data-a="instalar">Instalar</button></div>` : ""}
    <div class="card grid"><b>Copia de seguridad</b>
      <div class="note">Plan + historial en un archivo. Guárdala en tu nube o envíatela por WhatsApp.</div>
      <button class="mbtn" data-a="exportar">Exportar copia</button>${ultima}</div>
    ${n ? `<div class="card grid"><b>Tabla de tus entrenos</b>
      <div class="note">Para verla en Excel o Google Sheets. No sirve para recuperar tus datos: para eso, la copia.</div>
      <button class="mbtn alt" data-a="tabla">Exportar tabla</button></div>` : ""}
    <div class="card grid"><b>Cambiar de móvil</b>
      <div class="note">En el móvil nuevo, instala la app y abre el archivo de copia.</div>
      <button class="mbtn alt" data-a="archivo">Importar copia</button></div>
    <div class="card grid"><b>Abrir un plan nuevo</b>
      <div class="note">Copia el enlace que te han enviado y pégalo aquí, o abre el archivo <code>.plan</code>.</div>
      <button class="mbtn alt" data-a="pegar">Pegar enlace de un plan</button>
      <button class="mbtn alt" data-a="archivo">Abrir archivo .plan</button></div>
    <div class="card grid"><b>Temporizador</b>
      <div class="note">Al acabar el descanso y los ejercicios de tiempo.</div>
      <div class="sws">${inter("sonido", "Sonido")}${"vibrate" in navigator ? inter("vibracion", "Vibración") : ""}</div></div>
    <div class="card grid"><b id="tema-t">Apariencia</b>
      <div class="seg t3" role="group" aria-labelledby="tema-t">${opcion("", "Sistema")}${opcion("claro", "Claro")}${opcion("oscuro", "Oscuro")}</div>
      <div class="note">«Sistema» sigue el modo claro u oscuro del móvil.</div></div>
    <div class="card grid"><b>Privacidad</b>
      <button class="lnk" data-a="privacidad">Más información</button>
      <button class="mbtn peligro" data-a="borrar">Borrar mis datos de este móvil</button></div>
    <div class="card grid"><b>Contacto</b>
      <div class="note">Dudas sobre tus ejercicios: pregunta a quien te prepara el plan.</div>
      <div class="note">Problemas con la app: escribe a <b class="sel">egunefit@gmail.com</b></div></div>
    <div class="card grid estado-app">
      <div class="row"><span>Sin conexión</span><span class="r"><span class="okc">Plan, registro y notas</span><br><span class="note">Los vídeos necesitan conexión</span></span></div>
      <div class="row" id="persistente" hidden><span>Datos protegidos del borrado</span><span></span></div>
      <div class="row"><span>Instalada</span><span class="${instalada ? "okc" : "warn"}">${instalada ? "Sí" : "No"}</span></div>
      <div class="row"><span>Versión</span><span class="note">${VERSION}</span></div>
    </div>`, {
    volver: () => (estado.plan ? alHistorial(0, ".aj") : pantallaPegar()),
    exportar: () => exportar(), tabla: exportarCsv, archivo: elegirArchivo, pegar: pantallaPegar,
    instalar: () => instalar(() => pantallaAjustes()),
    tema: b => {
      ponerAjuste("tema", b.dataset.v);
      ponerTema(ajustes.tema);
      for (const x of app.querySelectorAll('[data-a="tema"]')) x.setAttribute("aria-pressed", x === b);
    },
    inter: b => { ponerAjuste(b.dataset.k, !ajustes[b.dataset.k]); b.setAttribute("aria-checked", ajustes[b.dataset.k]); },
    borrar: hojaBorrar,
    privacidad: pantallaPrivacidad,
  });
  navigator.storage?.persisted?.().then(si => {
    const fila = $("persistente");
    if (!fila) return;
    fila.lastElementChild.className = si ? "okc" : "warn";
    fila.lastElementChild.textContent = si ? "Sí" : "No";
    fila.hidden = false;
  }, () => {});
}

// Texto de privacidad por capas: resumen y «En detalle» (Mentor, 2026-12-01; genérico, sin datos de la clínica).
function pantallaPrivacidad() {
  const sec = (t, html) => `<section class="card priv"><h2 class="h5">${t}</h2>${html}</section>`;
  pintar(`<button class="atras" data-a="volver">← Ajustes</button>
    <div class="ah"><h1>Privacidad</h1></div>
    ${sec("Quién trata tus datos", `<p>Quien te prepara el plan es el responsable de los datos que guarda para hacerlo, y te debe decir quién es y cómo contactarle. EguneFit (Sebastián Díaz Vázquez, <b class="sel">egunefit@gmail.com</b>) le pone la herramienta y trata esos datos por cuenta suya, como encargado.</p>`)}
    ${sec("Qué datos hay y dónde están", `<ul>
      <li><b>En este móvil:</b> tu plan (ejercicios, pautas y tu nombre) y tu registro (pesos, series, tiempos, notas y cuándo paraste por dolor). Tus notas y lo del dolor son datos de salud. No se envían a ningún servidor. Ni quien te prepara el plan ni EguneFit pueden verlos, salvo que tú exportes una copia y la compartas.</li>
      <li><b>El enlace de tu plan:</b> el plan se guarda cifrado en servidores de Supabase en Frankfurt (UE). La clave solo está en tu enlace, así que nadie puede leerlo sin él. Deja de funcionar a los 30 días y se borra en las 24 horas siguientes.</li>
      <li><b>En el editor de quien te prepara el plan:</b> tu nombre y tus planes, que pueden incluir datos de salud (por ejemplo, una lesión), en servidores de Supabase en Frankfurt (UE). Solo pueden verlos esa persona y, si trabaja en un centro, su equipo.</li></ul>`)}
    ${sec("Para qué", `<p>Para prepararte el plan de ejercicio y que puedas seguirlo. La base legal la decide quien te prepara el plan (por ejemplo, la asistencia sanitaria o tu consentimiento explícito) y te la debe indicar.</p>`)}
    ${sec("Otros servicios", `<p>La app se carga desde GitHub Pages (GitHub, EE. UU.), que recibe tu IP. Al abrir un enlace corto, Supabase recibe tu IP. Los vídeos se cargan desde YouTube (youtube-nocookie.com) solo al pulsar «Vídeo», y entonces Google recibe tu IP. No hay analítica, publicidad ni cookies de terceros.</p>`)}
    ${sec("Tus derechos", `<p>Lo de este móvil: Ajustes → «Borrar mis datos de este móvil». Lo que guarda quien te prepara el plan: pídele a esa persona acceso, corrección o borrado. Dudas sobre la app: <b class="sel">egunefit@gmail.com</b>. Puedes reclamar ante la AEPD (aepd.es).</p>`)}
    <details class="card priv"><summary class="h5">En detalle</summary><ul>
      <li><b>Cuánto tiempo:</b> en este móvil, hasta que lo borres (en Ajustes o en los datos del navegador). El enlace, 30 días y hasta 24 horas más. En el editor, lo que fije quien te prepara el plan según el plazo legal que le corresponda.</li>
      <li><b>Quién más interviene:</b> EguneFit trata los datos por cuenta de quien te prepara el plan, con un contrato de encargo (art. 28 RGPD), y usa Supabase (Frankfurt, UE). No se comparten con nadie más.</li>
      <li><b>Fuera de la UE:</b> GitHub y Google (EE. UU.) solo reciben tu IP, con el amparo del Marco de Privacidad de Datos UE-EE. UU.</li>
      <li><b>Todos tus derechos:</b> acceso, rectificación, supresión, oposición, limitación y portabilidad. Si la base es tu consentimiento, puedes retirarlo cuando quieras, sin que afecte a lo anterior. La respuesta llega en un mes como máximo. Si quien te prepara el plan tiene delegado de protección de datos, te debe dar su contacto.</li></ul></details>`, {
    volver: () => {
      pantallaAjustes();
      const b = app.querySelector('[data-a="privacidad"]');
      b.scrollIntoView({ block: "center" });
      b.focus({ preventScroll: true });
    },
  });
}

// Con el menú de compartir del sistema (nube, WhatsApp, Archivos) si lo hay; si no o si falla, se descarga.
// false si se cancela; "descargado" si se ha descargado (Chrome Android no comparte .json: NotAllowedError aunque
// canShare diga que sí).
async function compartir(archivo) {
  try {
    if (!navigator.canShare?.({ files: [archivo] })) throw new Error("sin compartir");
    await navigator.share({ files: [archivo] });
  } catch (e) {
    if (e.name === "AbortError") return false;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(archivo);
    a.download = archivo.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    return "descargado";
  }
  return true;
}

async function exportar(despues = pantallaAjustes) {
  const archivo = new File([exportarCopia(estado, hoy())], `copia-plan-entreno-${hoy()}.json`, { type: "application/json" });
  const hecho = await compartir(archivo);
  if (!hecho) return;   // cancelada: no cuenta como copia hecha
  if (!guardar({ ...estado, ultimaCopia: hoy() })) return;
  avisarCopia = false;
  despues();
  // Sin el menú de compartir, que se sepa dónde ha ido (Basti, 2026-12-16; texto para Iris).
  if (hecho === "descargado") aviso("Copia guardada en Descargas");
}

const exportarCsv = () => compartir(new File([exportarTabla(estado, nombreDe)], `tabla-plan-entreno-${hoy()}.csv`, { type: "text/csv" }));

// Copia elegida con datos en el móvil: de quién es y de qué fecha, y confirmación (E4: nada se borra antes).
function hojaCopia({ estado: copia, fecha: f }) {
  const de = e => [e.plan ? `plan de ${esc(e.plan.cli)}` : "sin plan", plural(sesiones(e), "sesión", "sesiones")].join(" · ");
  const ajena = copia.plan && estado.plan && copia.plan.cli !== estado.plan.cli;
  abrirHoja(`${ajena ? `<div class="warn">Esta copia es de ${esc(copia.plan.cli)}, no de ${esc(estado.plan.cli)}.</div>` : ""}
    <h2 class="big">¿Sustituir tus datos por esta copia?</h2>
    <div class="note">Copia${esFecha(f) ? ` del ${fecha(f)}` : ""}: ${de(copia)}.</div>
    <div class="note">En este móvil: ${de(estado)}.</div>
    <div class="presc">Lo que hay en este móvil se sustituye por la copia. Si no estás seguro, exporta antes una copia de lo actual.</div>
    <button class="mbtn" data-a="no">Quedarme con lo mío</button>
    <button class="mbtn alt" data-a="usar">Usar la copia</button>`, { no: cerrarHoja, usar: () => usarCopia(copia) });
}

// Confirmación del borrado (Iris): lo seguro es el botón principal (la copia, o «No borrar» si ya hay una de hoy).
function hojaBorrar() {
  const n = sesiones(estado), copiaHoy = estado.ultimaCopia === hoy();
  const que = [estado.plan && "tu plan", n && plural(n, "sesión", "sesiones"), conNota().length && "tus notas"].filter(Boolean);
  const uno = que.length < 2 && (!que.length || estado.plan || n === 1);   // «Se borra» (tu plan, 1 sesión) o «Se borran»
  abrirHoja(`<h2 class="big">¿Borrar tus datos de este móvil?</h2>
    <div class="note">Se borra${uno ? "" : "n"} ${unir(que) || "todo lo guardado"}. No se puede deshacer.</div>
    ${copiaHoy ? '<div class="presc">Tienes una copia de hoy: con ella puedes recuperarlo todo.</div>'
      : '<div class="presc">Antes, exporta una copia: es la única forma de recuperarlo.</div><button class="mbtn" data-a="copia">Exportar copia</button>'}
    <button class="mbtn ${copiaHoy ? "" : "alt"}" data-a="no">No borrar</button>
    <button class="mbtn peligro" data-a="si">Borrar</button>`, {
    // exportar() repinta Ajustes: el foco, al «Borrar» nuevo, para que la hoja vuelva a él al cerrarse.
    copia: async () => {
      await exportar();
      if (estado.ultimaCopia === hoy()) { app.querySelector('[data-a="borrar"]')?.focus(); hojaBorrar(); }
    },
    no: cerrarHoja,
    si: () => {
      // Se queda la marca de instalada (plan-entreno-instalar): es del móvil, no del cliente. En la vista previa no
      // se toca nada guardado.
      if (!vista) try { localStorage.removeItem(CLAVE); localStorage.removeItem(AJUSTES); } catch { /* sin almacenamiento, nada que borrar */ }
      quitarDescanso();
      estado = estadoVacio();
      datosMasNuevos = false;   // los ha borrado el cliente: ya no hay nada que proteger
      dia = 0;
      ajustes = leerAjustes();
      ponerTema("");
      history.replaceState(null, "", location.pathname);   // sin el # del plan: al recargar no vuelve a entrar
      cerrarHoja();
      pantallaPegar();
      aviso("Datos borrados de este móvil");
    },
  });
}

function usarCopia(copia) {
  if (!guardar(copia)) return;
  calcularCopia();
  dia = estado.plan ? diaSugerido() : 0;
  estado.plan ? pantallaPlan() : pantallaPegar();
  aviso("Copia importada");
}

// ---------- Registro de hoy ----------

// Una sesión que cruza la medianoche sigue en el día en que empezó: hasta 3 h después de lo último anotado
// (ajustes.sesion, de este móvil). Si no, a las 00:00 la mitad de la sesión pasaba a otro día.
const SIGUE = 3 * 36e5;
const hoy = () => {
  const d = isoDe(new Date()), s = ajustes.sesion;
  return s?.fecha < d && Date.now() - s.t < SIGUE ? s.fecha : d;
};

const regHoy = id => estado.registros.find(r => r.fecha === hoy() && r.id === id);
// Ejercicio que se hace en lugar de `id`: el cambio de hoy, el fijo o el del plan.
const actual = id => { const x = regHoy(id)?.por ?? estado.cambios[id] ?? id; return ficha(x) ? x : id; };   // sin ficha (plan o copia que ya no la trae): el del plan
const kg = n => `${coma(n)} kg`;   // espacio que no corta: «20 / kg» no se parte (Iris, 2026-11-29)
// Vacío: undefined (Number("") daría 0: vaciar el peso lo dejaba en 0 kg).
// Tope de 999 (kg, reps, series): «9e99» pasaba como número.
const numero = v => { const n = String(v).trim() && Number(String(v).replace(",", ".")); return Number.isFinite(n) && n >= 0 ? Math.min(n, 999) : undefined; };
// Series que tiene hoy el ejercicio (Basti, 2026-11-30: las fija el cliente en C4; los círculos de C3 marcan las
// hechas): las de hoy, o las de su último día entrenado, o las de la pauta. Como reps, tiempo y peso: si la pauta
// cambia sus series (ps: las de la pauta cuando el cliente puso las suyas), vuelven a las de la pauta.
function nSeries(e) {
  const r = regHoy(e.id);
  if (r?.tot) return r.tot;
  const id = actual(e.id);
  const ult = estado.registros.filter(x => x.tot && (x.por ?? x.id) === id && x.ps === e.series && cuenta(x)).sort(recientes)[0];
  return ult?.tot ?? e.series ?? 1;
}
// Nombre corto de un día del plan («Día A · Cuerpo completo» → «Día A»): pestañas, «atrás» y el `dia` del registro.
const nombreDia = d => d?.n.split(" ·")[0];

// Ficha de un ejercicio: la del plan o la de uno propio del cliente.
const ficha = id => estado.plan.fichas[id] ?? estado.propios?.[id];

// Tiempo (s) de un ejercicio de tiempo: el último que hizo el cliente con ese ejercicio (hoy incluido) o lo menos
// de la pauta. Con series, es el de cada serie. Basti, 2026-11-24: que pueda subirlo para cumplir la progresión.
// De otros días solo cuenta si se entrenó: tocar − y + sin hacerlo no sube el tiempo de mañana.
// Si la fisio cambia la pauta, el historial anterior a esa revisión ya no rellena (desde, en nucleo.js).
const conPautaActual = x => x.rev >= (estado.desde?.[x.id] ?? 0);

function tiempo(e) {
  const id = actual(e.id), h = hoy();
  const ult = estado.registros.filter(x => x.seg && (x.por ?? x.id) === id && (x.fecha === h || cuenta(x)) && conPautaActual(x)).sort(recientes)[0];
  return ult?.seg ?? tiempoDe(e.desc);
}
// Lo que suben − y + (y el botón de sumar del temporizador): minutos en cardio, segundos en lo corto.
const salto = s => (s >= 120 ? 60 : 5);
const extra = s => (s >= 120 ? 60 : 10);
const duracion = s => (s >= 60 && s % 60 === 0 ? `${s / 60} min` : s < 60 ? `${s} s` : `${minSeg(s)} min`);

// Reps con que viene relleno: las últimas que hizo el cliente en un día entrenado (Basti, 2026-11-29; antes, con reps
// fijas, las de la fisio); con rango («8-12», doble progresión), dentro del rango (Basti, 2026-11-26). Sin historial,
// las de la fisio (con rango, lo menos); también si la fisio cambió la pauta después (Basti, 2026-11-29).
function repsDe(e, id) {
  const rango = /(\d+)\s*(?:-|–|a)\s*(\d+)/.exec(e.reps ?? "");   // «8-12», «8–12» (autocorrector) o «8 a 12»
  const ult = estado.registros.filter(x => x.reps != null && (x.por ?? x.id) === id && cuenta(x) && conPautaActual(x)).sort(recientes)[0];
  if (!rango) return ult?.reps ?? (parseInt(e.reps, 10) || undefined);
  const [min, max] = [+rango[1], +rango[2]].sort((a, b) => a - b);
  return ult ? Math.min(Math.max(ult.reps, min), max) : min;
}

// Lo que viene relleno con la pauta (C4): peso actual del ejercicio que se hace (o de `id`), reps y tiempo.
function deLaPauta(e, id = actual(e.id)) {
  return { por: id !== e.id ? id : undefined, peso: estado.pesos[id], reps: repsDe(e, id),
    seg: ficha(id)?.reg === "t" ? tiempo(e) || undefined : undefined };
}

// Mezcla cambios en el registro de hoy del ejercicio `e.id` (lo crea con la pauta si no existe) y guarda.
function anotar(e, cambios, base) {
  if (!base) { releer(); base = estado; }
  const { fecha: _f, rev: _r, ...previo } = base.registros.find(r => r.fecha === hoy() && r.id === e.id) ?? { id: e.id, ...deLaPauta(e) };
  // dia: la pestaña del plan desde la que se anota por primera vez (C5 la enseña en cada fila; Basti, 2026-11-26).
  // No cambia si luego se toca desde otra pestaña que también lleva el ejercicio.
  const entrada = { ...previo, ...cambios, dia: previo.dia ?? (typeof dia === "number" ? nombreDia(base.plan.dias[dia]) : undefined) };
  for (const k of Object.keys(entrada)) if (entrada[k] === undefined) delete entrada[k];
  const h = hoy();
  if (!guardar(registrar(base, h, entrada))) return false;
  ponerAjuste("sesion", { fecha: h, t: Date.now() });
  return true;
}

function hecho(e) {
  const r = regHoy(e.id), f = ficha(actual(e.id));
  if (r?.dolor) return true;   // «Me duele, paro» cierra el ejercicio de hoy
  return f.reg === "chk" || f.reg === "t" && !e.series ? !!r?.hecho : (r?.series ?? 0) >= nSeries(e);
}

// Día que toca: el de hoy si ya se entrenó; si no, el siguiente al de la última sesión.
function diaSugerido() {
  const plan = estado.plan, conAlgo = estado.registros.filter(cuenta);
  if (!conAlgo.length) return 0;
  const ultima = conAlgo.reduce((a, r) => (r.fecha > a ? r.fecha : a), "");
  const ids = new Set(conAlgo.filter(r => r.fecha === ultima).map(r => r.id));
  const coinciden = plan.dias.map(d => d.bloques.flatMap(b => b.ej).filter(e => ids.has(e.id)).length);
  const i = coinciden.indexOf(Math.max(...coinciden));
  return ultima === hoy() ? i : (i + 1) % plan.dias.length;
}

// ---------- Sonido, vibración, pantalla encendida (como Entreno Sebas) ----------

let audio;
// El AudioContext se crea o se reanuda con un toque: iOS no deja sonar uno creado fuera de un gesto.
function prepararSonido() {
  try { audio ??= new AudioContext(); audio.resume(); } catch {}
}
function pitido(f = 880, ms = 180) {
  if (!ajustes.sonido) return;
  try {
    const o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = f; g.gain.value = 0.25;
    o.connect(g); g.connect(audio.destination);
    o.start(); o.stop(audio.currentTime + ms / 1000);
  } catch {}
}
const vibrar = p => { if (ajustes.vibracion) try { navigator.vibrate?.(p); } catch {} };
const pantallaEncendida = () => navigator.wakeLock?.request("screen").catch(() => {});

// ---------- Descanso fijo abajo ----------

const barra = $("descanso");
let descanso = { fin: 0, iv: 0 };

// Con la pantalla apagada el fin del descanso no suena (el navegador para la página): se pide tenerla encendida,
// como en el temporizador. Si el cliente la apaga a mano, no hay nada que hacer (límite de la plataforma).
function empezarDescanso(seg) {
  prepararSonido();
  pantallaEncendida();
  descanso.fin = Date.now() + seg * 1000;
  barra.classList.remove("fin");
  barra.hidden = false;
  document.body.classList.add("con-descanso");
  clearInterval(descanso.iv);
  descanso.iv = setInterval(tickDescanso, 250);
  tickDescanso();
}

function tickDescanso() {
  const quedan = (descanso.fin - Date.now()) / 1000;
  const t = barra.querySelector(".t");
  if (quedan > 0) { t.textContent = minSeg(Math.ceil(quedan)); return; }
  clearInterval(descanso.iv);
  t.textContent = "¡Dale!";
  barra.classList.add("fin");
  pitido(988, 350);
  vibrar([200, 100, 200]);
  setTimeout(() => { if (Date.now() >= descanso.fin) quitarDescanso(); }, 4000);
}

function quitarDescanso() {
  clearInterval(descanso.iv);
  descanso.fin = 0;
  barra.hidden = true;
  document.body.classList.remove("con-descanso");
}

conectar(barra, {
  mas15: () => empezarDescanso(Math.max(0, (descanso.fin - Date.now()) / 1000) + 15),
  saltar: quitarDescanso,
});

// ---------- Temporizador a pantalla completa (ejercicios de tiempo) ----------

const crono = $("crono");
let tm = null;

function empezarCrono(e) {
  prepararSonido();
  pantallaEncendida();
  const total = tiempo(e), mas = extra(total);
  tm = { e, total, fin: Date.now() + total * 1000, pausa: 0, iv: setInterval(tickCrono, 200), volver: document.activeElement };
  crono.innerHTML = `<div class="sub">${esc(ficha(actual(e.id)).n)}</div><div class="grande" role="timer"></div><div class="sub total"></div>
    <div class="fila"><button class="mbtn" data-a="mas">+${duracion(mas)}</button></div>
    <div class="fila"><button class="mbtn" data-a="pausa">Pausa</button><button class="mbtn" data-a="parar">Parar</button></div>`;
  conectar(crono, {
    // Sumar tiempo en marcha (Basti, 2026-11-24): cuenta en lo que se guarda como hecho.
    mas: () => {
      tm.total += mas;
      if (tm.pausa) tm.pausa += mas; else tm.fin += mas * 1000;
      tickCrono();
    },
    pausa: b => {
      if (tm.pausa) { tm.fin = Date.now() + tm.pausa * 1000; tm.pausa = 0; } else tm.pausa = (tm.fin - Date.now()) / 1000;
      b.textContent = tm.pausa ? "Seguir" : "Pausa";
    },
    parar: pararCrono,
  });
  // Tapa toda la pantalla: lo de detrás, fuera del teclado y del lector.
  crono.hidden = false;
  fondo();
  crono.querySelector('[data-a="pausa"]').focus();
  pitido(660, 150);
  tickCrono();
}

function tickCrono() {
  const quedan = tm.pausa || (tm.fin - Date.now()) / 1000;
  if (quedan <= 0) return terminarCrono();
  if (quedan <= 3 && Math.ceil(quedan) !== tm.ultimo) { tm.ultimo = Math.ceil(quedan); pitido(520, 90); }
  crono.querySelector(".grande").textContent = minSeg(Math.ceil(quedan));
  crono.querySelector(".total").textContent = `de ${duracion(tm.total)}`;
}

function pararCrono() {
  clearInterval(tm.iv);
  crono.hidden = true;
  fondo();
  if (tm.volver?.isConnected) tm.volver.focus();
  tm = null;
}

// Al acabar se guarda el tiempo hecho, se marca la serie siguiente (o «hecho») y arranca el descanso si quedan series.
// «Parar» no guarda nada: el tiempo se ajusta a mano en el ejercicio.
function terminarCrono() {
  const { e, total } = tm;
  pararCrono();
  pitido(988, 500);
  vibrar([300, 150, 300]);
  if (!anotar(e, { seg: total })) return;
  if (e.series) marcarSerie(e, (regHoy(e.id)?.series ?? 0) + 1);
  else alternarHecho(e, true);
}

// ---------- C3 · Entreno del día ----------

function marcarSerie(e, i) {
  prepararSonido();
  // Tocar la última hecha la desmarca; una anterior no hace nada (Basti, 2026-12-15).
  const antes = regHoy(e.id)?.series ?? 0, ahora = i === antes ? i - 1 : i;
  if (i < antes) return;
  if (!anotar(e, { series: ahora })) return;
  if (ahora > antes) empezarDescanso(e.des ?? DESCANSO);
  pantallaPlan(false);
}

function alternarHecho(e, valor = !regHoy(e.id)?.hecho) {
  if (anotar(e, { hecho: valor || undefined })) pantallaPlan(false);
}

// Reps del cliente con el texto de la pauta (Basti, 2026-12-15: si sube de 3 × 10 a 3 × 12, la tarjeta dice 3 × 12;
// con rango, su número): las de hoy o las que trae C4, en lugar del número o rango del principio («10 por lado» →
// «12 por lado»).
function repsCliente(e) {
  const n = regHoy(e.id)?.reps ?? repsDe(e, actual(e.id));
  return n == null || !e.reps ? e.reps : String(e.reps).replace(/^\d+(?:\s*(?:-|–|a)\s*\d+)?/, n);
}

// delCliente: series y reps del cliente (C3 y cabecera de C4); sin él, las de la fisio (su pauta de solo lectura).
function pauta(e, ficha, conDescanso = true, delCliente = false) {
  const cli = delCliente && ficha.reg === "srp";
  const series = cli && e.series ? nSeries(e) : e.series, reps = cli ? repsCliente(e) : e.reps;
  const partes = [];
  if (series && reps) partes.push(`${series} × ${reps}`);
  else if (series) partes.push(plural(series, "serie", "series"));
  else if (reps) partes.push(/^\d+$/.test(reps) ? `${reps} reps` : reps);
  if (e.desc) partes.push(e.desc);
  if (conDescanso && series > 1 && ficha.reg !== "chk") partes.push(`descanso ${minSeg(e.des ?? DESCANSO)}`);
  return partes.join(" · ");
}

// Vídeo en la lista del día, como en Entreno Sebas (Basti, 2026-11-24): se abre fuera (en el móvil, la app de YouTube).
function enlaceVideo(f) {
  const url = urlVideo(f.vid);
  return url ? `<div class="links"><a href="${esc(url)}" target="_blank" rel="noopener">▶ Vídeo</a></div>` : "";
}

function tarjeta(e, d, j) {
  const plan = estado.plan, id = actual(e.id), f = ficha(id), r = regHoy(e.id);
  const ref = `data-d="${d}" data-j="${j}"`;
  const via = (id !== e.id ? `<div class="via">En lugar de ${esc(plan.fichas[e.id].n)}${estado.cambios[e.id] ? "" : " · solo hoy"}</div>` : "")
    + (r?.dolor ? '<div class="via">Parado por dolor</div>' : "");
  if (f.reg === "chk") {
    const kgChk = estado.pesos[id], nota = [pauta(e, f), kgChk != null && kg(kgChk)].filter(Boolean).join(" · ");
    return `<div class="card"><button class="cm exb" data-a="hecho" ${ref} aria-pressed="${!!r?.hecho}"><span class="cb" aria-hidden="true">✓</span>
      <span class="tx">${esc(f.n)}${nota ? ` <span class="note">${esc(nota)}</span>` : ""}</span></button>${via}${enlaceVideo(f)}</div>`;
  }
  const peso = estado.pesos[id], seg = f.reg === "t" ? tiempo(e) : 0, n = nSeries(e);
  // Sin peso (Basti, 2026-11-18), la píldora lleva la pauta; en los de tiempo, el tiempo de hoy. Va dentro del botón
  // de la cabecera (Iris, 2026-11-30: un solo destino de 44 px), que abre el ejercicio con su campo a la vista. Para el
  // lector solo cuenta el peso: la pauta y el tiempo ya están en .rx.
  const [foco, pill] = f.reg === "t" ? ["tiempo", seg ? duracion(seg) : "Tiempo"]
    : f.reg !== "srp" ? []
    : peso != null ? ["peso", kg(peso)]
      : ["tot", esc(e.reps ? `${n} × ${repsCliente(e)}` : plural(n, "serie", "series"))];
  const hechas = r?.series ?? 0;
  const series = f.reg === "t" && !e.series
    ? `<div class="acts"><button data-a="hecho" ${ref} aria-pressed="${!!r?.hecho}">${r?.hecho ? "✓ Hecho" : "Marcar hecho"}</button></div>`
    : `<div class="sets">${Array.from({ length: n }, (_, k) =>
      `<button class="set" data-a="serie" data-i="${k + 1}" ${ref} aria-pressed="${k < hechas}" aria-label="Serie ${k + 1}">${k + 1}</button>`).join("")}</div>`;
  const botones = [
    seg ? `<button data-a="crono" ${ref}>Temporizador ${duracion(seg)}</button>` : "",
    `<button data-a="ver" ${ref}>Editar</button>`,   // peso, series, cambiar… todo en C4 (Basti, 2026-11-30)
  ].filter(Boolean);
  return `<div class="card"><button class="exh" data-a="ver" ${foco ? `data-foco="${foco}"` : ""} ${ref}><div><div class="exn">${esc(f.n)}</div>${via}
    <div class="rx">${esc(pauta(e, f, true, true))}</div></div>${pill ? `<span class="pill"${foco === "peso" ? "" : ' aria-hidden="true"'}>${pill}</span>` : ""}</button>${enlaceVideo(f)}${series}
    <div class="acts">${botones.join("")}</div></div>`;
}

function pantallaPlan(arriba = true) {
  const plan = estado.plan;
  if (typeof dia === "number" && !plan.dias[dia]) dia = 0;
  const pestanas = plan.dias.map((d, i) => [i, nombreDia(d)]).concat([["pautas", "Pautas"], ["hist", "Hist."]]);
  let cuerpo, titulo = dia === "pautas" ? "Pautas" : dia === "hist" ? "Historial" : plan.dias[dia].n, sub = null;
  if (dia === "hist") {
    ({ cuerpo, sub } = historial());
  } else if (dia === "pautas") {
    // Próxima revisión (la pone la fisio en el editor); vencida no se enseña: ya no dice nada al cliente.
    cuerpo = (esFecha(plan.revisar) && plan.revisar >= hoy() ? `<div class="card row"><b>Próxima revisión</b><span>${diaRevision(plan.revisar)}</span></div>` : "")
      + (plan.nota ? `<div class="card presc">${esc(plan.nota)}</div>` : "")
      + plan.pautas.map(p => `<div class="card pauta"><b>${esc(p.t)}</b><span>${esc(p.x)}</span></div>`).join("");
  } else {
    const bloques = plan.dias[dia].bloques;
    // Un bloque «a elegir» cuenta como uno, hecho si se ha hecho cualquiera de sus ejercicios.
    const partes = bloques.flatMap(b => (b.elegir ? [b.ej.some(hecho)] : b.ej.map(hecho)));
    const total = partes.length, hechos = partes.filter(Boolean).length;
    let j = 0;
    cuerpo = `<div class="prog"><div class="bar"><i style="width:${total ? Math.round((100 * hechos) / total) : 0}%"></i></div><span>${hechos} de ${total} hechos</span></div>`
      + bloques.map(b => `<h2 class="h5">${esc(b.n)}${b.elegir ? ' <span class="note">· elige uno</span>' : ""}</h2>`
        + b.ej.map(e => tarjeta(e, dia, j++)).join("")).join("");
  }
  const entrada = b => plan.dias[b.dataset.d].bloques.flatMap(x => x.ej)[b.dataset.j];
  pintar(`<div class="ah"><h1>${esc(titulo)}</h1>
      <small>${sub ?? (navigator.onLine ? `Plan del ${fecha(plan.fecha)}` : '<span class="off">Sin conexión · todo guardado</span>')}</small>
      <button class="aj" data-a="datos" aria-label="Ajustes">${RUEDA}</button></div>
    ${franjaInstalar() || franjaCopia()}
    <div class="tabs" role="tablist">${pestanas.map(([i, n]) =>
      `<button class="tab" role="tab" id="tab-${i}" aria-controls="panel" aria-selected="${i === dia}" tabindex="${i === dia ? 0 : -1}" data-a="tab" data-i="${i}">${esc(n)}</button>`).join("")}</div>
    <div id="panel" role="tabpanel" aria-labelledby="tab-${dia}">${cuerpo}</div>`, {
    tab: b => { dia = isNaN(b.dataset.i) ? b.dataset.i : Number(b.dataset.i); pantallaPlan(); },
    datos: () => pantallaAjustes(),
    instalar: () => instalar(() => pantallaPlan(false)),
    cerrarFranja: () => { ponerInstalar({ cerrado: hitoInstalar }); pantallaPlan(false); },
    copiaFranja: () => exportar(() => pantallaPlan(false)),
    cerrarCopia: () => { ponerAjuste("copiaCerrada", sesiones(estado)); avisarCopia = false; pantallaPlan(false); },
    serie: b => marcarSerie(entrada(b), Number(b.dataset.i)),
    hecho: b => alternarHecho(entrada(b)),
    crono: b => empezarCrono(entrada(b)),
    ver: b => { alDia = [scrollY, `[data-a="ver"][data-d="${b.dataset.d}"][data-j="${b.dataset.j}"]`]; pantallaEjercicio(entrada(b), b.dataset.foco); },
    hoy: () => { dia = diaSugerido(); pantallaPlan(); },
    ejhist: b => pantallaEjHist(b.dataset.k, scrollY),
    notas: () => pantallaNotas(scrollY),
  }, arriba);
  // Flechas, Inicio y Fin entre pestañas (patrón de pestañas de ARIA): la pestaña se abre y conserva el foco.
  app.querySelector(".tabs").onkeydown = ev => {
    const ts = [...app.querySelectorAll(".tab")], i = ts.indexOf(document.activeElement);
    const k = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: ts.length - 1 }[ev.key];
    if (i < 0 || k == null) return;
    ev.preventDefault();
    const t = ts[(k + ts.length) % ts.length], n = t.dataset.i;
    t.click();   // repinta: el foco va a la pestaña nueva
    app.querySelector(`.tab[data-i="${n}"]`)?.focus();
  };
  // La cuadrícula se abre en lo más reciente (a la derecha).
  for (const x of app.querySelectorAll("[data-end]")) x.scrollLeft = x.scrollWidth;
}

// ---------- C5 · Historial (y E5) ----------

const SEMANAS = 26;   // la cuadrícula enseña al menos 6 meses; más si hay sesiones anteriores
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];   // Intl daría «sept»
const nombreDe = id => ficha(id)?.n ?? estado.nombres?.[id] ?? "Ejercicio anterior";
const lunesDe = d => new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7);
const recientes = (a, b) => b.fecha.localeCompare(a.fecha);
// Tiempo hecho en Evolución y su gráfica: [número, unidad] («45 s», «8 min», «1:30 min»).
const tiempoHecho = s => s < 60 ? [s, "s"] : [s % 60 ? minSeg(s) : s / 60, "min"];

// Devuelve el cuerpo de la pestaña y el subtítulo («1 de 3 esta semana»; null en E5).
function historial() {
  const regs = estado.registros.filter(cuenta), notas = conNota();
  if (!regs.length && !notas.length) return { sub: null, cuerpo: `<div class="center c">
    <h2 class="big">Aún no has entrenado</h2>
    <p>Cuando marques tu primera serie, aquí verás tus días, tus pesos y tus notas.</p>
    <button class="mbtn" data-a="hoy">Ir al entreno de hoy</button></div>` };
  const fechas = [...new Set(regs.map(r => r.fecha))].sort();
  const semana = isoDe(lunesDe(new Date()));
  const sub = `${fechas.filter(f => f >= semana).length} de ${estado.plan.dias.length} esta semana`;
  // Las 5 últimas; todas, en su pantalla (las de movilidad o sin series no salen en la de ningún ejercicio).
  return { sub, cuerpo: cuadricula(fechas) + evolucion(regs)
    + (notas.length ? `<h2 class="h5">Notas recientes</h2><ul class="anot">${notas.slice(0, 5).map(r => nota(r)).join("")}</ul>` : "")
    + (notas.length > 5 ? `<button class="mas" data-a="notas">Ver las ${notas.length}</button>` : "") };
}
const nota = (r, fecha = diaMes) =>
  `<li${r.dolor ? ' class="pain"' : ""}><span class="note"><b>${fecha(r.fecha)}</b> · ${esc(nombreDe(r.por ?? r.id))}${r.dolor ? ' · <b class="warn">Paró por dolor</b>' : ""}</span>${r.nota ? `«${esc(r.nota)}»` : ""}</li>`;
// Filas con d/m y, encima de la primera de cada año anterior, una con su año (Iris, 2026-11-30: «31/12/25» no cabía).
const dm = iso => `${Number(iso.slice(8))}/${Number(iso.slice(5, 7))}`;
function conAnio(filas, fila) {
  const anio = String(new Date().getFullYear());
  return filas.map((r, i) => {
    const a = r.fecha.slice(0, 4);
    return (a !== anio && a !== filas[i - 1]?.fecha.slice(0, 4) ? `<li class="evy">${a}</li>` : "") + fila(r);
  }).join("");
}

const conNota = () => estado.registros.filter(r => r.nota || r.dolor).sort(recientes);
// De C4 o de una pantalla de C5 a la lista: al mismo scroll `y`, con el foco en lo que la abrió (`sel`).
let alDia = [0, null];   // de C4: se fija al abrirla (C4 se repinta a sí misma sin pasar por aquí)
function alHistorial(y, sel) {
  pantallaPlan();
  scrollTo(0, y);
  app.querySelector(sel)?.focus({ preventScroll: true });
}

function pantallaNotas(y) {
  pintar(`<button class="atras" data-a="volver">← Historial</button>
    <div class="card"><h1 class="exn">Notas</h1><ul class="anot">${conAnio(conNota(), r => nota(r, dm))}</ul></div>`, {
    volver: () => alHistorial(y, '[data-a="notas"]'),
  });
}

// Una columna por semana (de lunes a domingo), la actual a la derecha; día entrenado relleno y nada más.
// fechas: días entrenados, ordenados.
function cuadricula(fechas) {
  const fin = lunesDe(new Date()), h = hoy(), dias = new Set(fechas);
  const semanas = Math.max(SEMANAS, fechas.length ? Math.round((fin - lunesDe(deIso(fechas[0]))) / (7 * 864e5)) + 1 : 0);
  const meses = Array(semanas).fill("");   // el mes, encima de la semana donde cae su día 1
  const celdas = Array.from({ length: semanas * 7 }, (_, i) => {
    const d = new Date(fin.getFullYear(), fin.getMonth(), fin.getDate() - (semanas - 1) * 7 + i), f = isoDe(d);
    if (d.getDate() === 1) meses[Math.floor(i / 7)] = MESES[d.getMonth()];
    return f > h ? '<i class="fut"></i>' : dias.has(f) ? '<i class="tr"></i>' : "<i></i>";
  });
  return `<div class="hcal"><div class="hcal-d" aria-hidden="true">${["L", "Ma", "Mi", "J", "V", "S", "D"].map(x => `<span>${x}</span>`).join("")}</div>`
    + `<div class="heat" data-end role="region" tabindex="0" aria-label="${plural(dias.size, "día entrenado", "días entrenados")}, por semanas (se desplaza a la izquierda)">`
    + `<div class="hcal-m" aria-hidden="true">${meses.map(m => `<span>${m}</span>`).join("")}</div><div>${celdas.join("")}</div></div></div>`;
}

// Evolución por ejercicio (Basti, 2026-11-26; antes la «Tabla» de Entreno Sebas, que mezclaba los días): cada
// ejercicio hecho una vez (`por ?? id`: el mismo ejercicio comparte id en todos los días), en el orden del plan, y
// una fila por sesión, lo último arriba: las 3 últimas; el ejercicio entero, en su pantalla (C5 para un año de
// datos, Iris, 2026-11-30). Lo hecho en lugar de otro, aparte por cada
// ejercicio al que sustituyó («X en lugar de A»), detrás de él. Con su título y su leyenda; nada si no hay filas
// (solo movilidad).
function evolucion(regs) {
  const plan = estado.plan, grupos = new Map(), pos = new Map(), series = new Map();
  for (const e of entradas(plan)) { if (!pos.has(e.id)) pos.set(e.id, pos.size); if (!series.has(e.id)) series.set(e.id, e.series); }
  for (const r of [...regs].sort(recientes)) {
    const k = r.por ?? r.id, clave = r.por ? `${k}>${r.id}` : k;
    if (ficha(k)?.reg === "chk") continue;   // movilidad: solo se marca, no evoluciona
    // Posición: la suya en el plan; la de un cambio, justo detrás del que sustituye; los que ya no están, al final.
    if (!pos.has(k)) pos.set(k, pos.size);
    if (!grupos.has(clave)) grupos.set(clave, { k, clave, en: r.por ? r.id : null, filas: [],
      orden: r.por && pos.has(r.id) ? pos.get(r.id) + 0.5 : pos.get(k) });
    grupos.get(clave).filas.push(r);
  }
  const fila = r => {
    const punto = r.nota ? "<i></i>" : "<span></span>", total = r.tot ?? series.get(r.id);
    const inicio = `<span>${dm(r.fecha)}</span><span>${esc(r.dia ?? "")}</span>`;   // el año va aparte
    if (r.dolor) return `<li class="pain">${inicio}<span><b>${esc(r.series ?? 0)}${total ? `/${total}` : ""}</b> series · paró por dolor</span>${punto}</li>`;
    const valor = r.seg   // tiempo hecho (con series, el de cada una)
      ? `<b>${esc(tiempoHecho(r.seg)[0])}</b> ${tiempoHecho(r.seg)[1]}` + (r.series > 1 ? ` × ${esc(r.series)}` : "")
      : r.peso != null ? `<b>${esc(coma(r.peso))}</b> kg${r.reps != null ? ` × ${esc(r.reps)}` : ""}`
      : r.reps != null ? `<b>${esc(r.reps)}</b> reps`
      : r.series ? `<b>${esc(r.series)}</b> series` : "<b>✓</b>";
    return `<li>${inicio}<span>${valor}</span><em>${r.esf ? `esfuerzo ${esc(r.esf)}` : ""}</em>${punto}</li>`;
  };
  const lista = [...grupos.values()].sort((a, b) => a.orden - b.orden);
  ultimaEvolucion = { grupos, fila };
  if (!lista.length) return "";
  return `<h2 class="h5">Evolución</h2><div class="evl">${lista.map(g => {
    const n = g.filas.length;
    return `<div class="evx"><button class="evh" data-a="ejhist" data-k="${esc(g.clave)}"><b>${esc(nombreDe(g.k))}${g.en ? `<small>en lugar de ${esc(nombreDe(g.en))}</small>` : ""}</b><span aria-hidden="true">›</span></button>
      <ol>${conAnio(g.filas.slice(0, 3), fila)}</ol>${n > 3
        ? `<button class="mas" data-a="ejhist" data-k="${esc(g.clave)}">Ver las ${n}</button>` : ""}</div>`;
  }).join("")}</div>
    <div class="note"><span class="dotm"></span> con anotación (toca el ejercicio para leerla)</div>`;
}

// Historial completo de un ejercicio en su propia pantalla (Iris, 2026-11-30): por meses, con cada nota bajo su
// sesión. `y`: el scroll de C5 al que se vuelve.
let ultimaEvolucion = null;
const MESES_L = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
function pantallaEjHist(clave, y) {
  const { grupos, fila } = ultimaEvolucion, g = grupos.get(clave), n = g.filas.length;
  // El «de X a Y kg» ya lo rotula la gráfica.
  const resumen = `${plural(n, "sesión", "sesiones")} desde ${diaMes(g.filas.at(-1).fecha)}`;
  let mes = "", html = "";
  for (const r of g.filas) {
    const m = r.fecha.slice(0, 7);
    if (m !== mes) { html += `${mes ? "</ol>" : ""}<h2 class="evm">${MESES_L[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}</h2><ol>`; mes = m; }
    html += fila(r) + (r.nota ? `<li class="nt${r.dolor ? " pain" : ""}">«${esc(r.nota)}»</li>` : "");
  }
  pintar(`<button class="atras" data-a="volver">← Historial</button>
    <div class="card evx evp"><h1 class="exn">${esc(nombreDe(g.k))}</h1>${g.en ? `<div class="via">En lugar de ${esc(nombreDe(g.en))}</div>` : ""}
      <div class="note">${resumen}</div>${grafica(g.filas)}${html}</ol></div>`, {
    volver: () => alHistorial(y, `.evh[data-k="${CSS.escape(clave)}"]`),
  });
  activarGrafica();
}

// Mejora del ejercicio en una línea en escalón (peso; si no hay, reps; si no, segundos). Eje de tiempo real (se ven
// los parones), primer y último valor rotulados, «paró por dolor» como punto de aviso. Tocar o pasar por encima
// enseña la sesión más cercana. Solo una gráfica (Basti, 2026-11-30): la de reps bajaba a 8 en cada subida de peso
// y se leía como ir a peor; las reps van en el aviso y en la lista. Nunca dos ejes en una gráfica.
const SVG_W = 320, M = { l: 6, r: 6, t: 22, b: 10 }, H_GRAF = 112;
let puntosGrafica = [];
function grafica(filas) {
  const asc = [...filas].reverse();
  const hay = c => asc.filter(r => !r.dolor && r[c] != null);
  const [campo, ud] = hay("peso").length ? ["peso", " kg"] : hay("reps").length ? ["reps", " reps"] : ["seg", " s"];
  const vals = hay(campo);
  if (vals.length < 2) return "";
  const t = r => deIso(r.fecha).getTime(), t0 = t(asc[0]), t1 = t(asc.at(-1));
  const x = r => M.l + (SVG_W - M.l - M.r) * (t(r) - t0) / (t1 - t0 || 1);
  const vs = vals.map(r => r[campo]), lo = Math.min(...vs), hi = Math.max(...vs), h = H_GRAF;
  const y = v => hi === lo ? (M.t + h - M.b) / 2 : M.t + (h - M.t - M.b) * (hi - v) / (hi - lo);
  const antes = r => vals.findLast(v => v.fecha <= r.fecha) ?? vals[0];   // el escalón en esa fecha
  puntosGrafica = asc.filter(r => r.dolor || r[campo] != null).map(r => ({ x: x(r), y: y(antes(r)[campo]), dolor: !!r.dolor,
    txt: `${diaMes(r.fecha)} · ${r.dolor ? "paró por dolor" : [r.peso != null ? kg(r.peso) : "", r.reps != null ? `${r.reps} reps` : "", r.seg ? tiempoHecho(r.seg).join(" ") : ""].filter(Boolean).join(" × ")}` }));
  let d = "";
  vals.forEach((r, j) => { d += j ? `H${x(r)}V${y(r[campo])}` : `M${x(r)},${y(r[campo])}`; });
  const ini = vals[0], fin = vals.at(-1), f = r => campo === "seg" ? tiempoHecho(r.seg).join(" ") : `${coma(r[campo])}${ud}`;
  const mesCorto = r => `${MESES[deIso(r.fecha).getMonth()]} ${r.fecha.slice(2, 4)}`;
  const dolores = asc.filter(r => r.dolor).length;
  const resumen = `de ${coma(ini[campo])} a ${coma(fin[campo])}${{ peso: " kg", reps: " reps", seg: " segundos" }[campo]}`;
  return `<div class="evg" role="img" aria-label="Evolución: ${resumen}${dolores ? `; ${plural(dolores, "vez", "veces")} paró por dolor` : ""}">
    <svg viewBox="0 0 ${SVG_W} ${h}" aria-hidden="true">
      <line x1="${M.l}" x2="${SVG_W - M.r}" y1="${h - 2}" y2="${h - 2}" class="gb"/>
      <path d="${d}" class="gl"/>${asc.filter(r => r.dolor).map(r => `<circle cx="${x(r)}" cy="${y(antes(r)[campo])}" r="5" class="gd"/>`).join("")}
      <circle cx="${x(ini)}" cy="${y(ini[campo])}" r="4" class="gp"/><circle cx="${x(fin)}" cy="${y(fin[campo])}" r="4" class="gp"/>
      <text x="${x(ini)}" y="${y(ini[campo]) - 9}" class="gv">${f(ini)}</text>
      <text x="${x(fin)}" y="${y(fin[campo]) - 9}" text-anchor="end" class="gv">${f(fin)}</text>
      <g class="gh" hidden><line class="ghl" y1="${M.t - 6}" y2="${h - 2}"/><circle r="5" class="ghp"/></g></svg>
    <div class="gxs"><span>${mesCorto(asc[0])}</span>${dolores ? '<span class="gdl"><i></i>paró por dolor</span>' : ""}<span>${mesCorto(asc.at(-1))}</span></div><div class="gt" hidden></div></div>`;
}
function activarGrafica() {
  const caja = app.querySelector(".evg");
  if (!caja) return;
  const svg = caja.querySelector("svg"), tip = caja.querySelector(".gt"), marca = svg.querySelector(".gh");
  const linea = marca.querySelector("line"), punto = marca.querySelector("circle");
  const mover = ev => {
    const r = svg.getBoundingClientRect(), px = (ev.clientX - r.left) * SVG_W / r.width;
    const p = puntosGrafica.reduce((a, b) => Math.abs(b.x - px) < Math.abs(a.x - px) ? b : a);
    marca.removeAttribute("hidden"); marca.classList.toggle("dol", p.dolor);   // en SVG, .hidden no existe
    linea.setAttribute("x1", p.x); linea.setAttribute("x2", p.x); punto.setAttribute("cx", p.x); punto.setAttribute("cy", p.y);
    tip.hidden = false; tip.textContent = p.txt;
    const medio = tip.offsetWidth / 2;
    tip.style.left = `${Math.min(Math.max(p.x * r.width / SVG_W, medio), r.width - medio)}px`;
  };
  svg.addEventListener("pointermove", mover);
  svg.addEventListener("pointerdown", mover);
  // Con el dedo, pointerleave llega al levantarlo: el aviso se queda hasta tocar fuera de la gráfica.
  svg.addEventListener("pointerleave", ev => { if (ev.pointerType === "mouse") { marca.setAttribute("hidden", ""); tip.hidden = true; } });
  caja.closest(".evp").addEventListener("pointerdown", ev => { if (!caja.contains(ev.target)) { marca.setAttribute("hidden", ""); tip.hidden = true; } });
}

// ---------- C4 · Ejercicio abierto ----------


function video(url) {
  const enlace = urlVideo(url);
  if (!enlace) return "";
  if (!navigator.onLine) return '<div class="vid sin">▶ El vídeo necesita conexión</div>';
  // El reproductor de YouTube solo se carga si el cliente lo pide.
  if (idYouTube(url)) return `<button class="vid" data-a="video">▶ Ver vídeo</button>`;
  return `<a class="vid" href="${esc(enlace)}" target="_blank" rel="noopener">▶ Ver vídeo</a>`;
}

function lineaHistorial(r, e) {
  const partes = [];
  if (r.por) partes.push(`con ${nombreDe(r.por)}`);
  if (r.peso != null) partes.push(kg(r.peso));
  if (r.reps != null) partes.push(`${r.reps} reps`);
  if (r.seg) partes.push(duracion(r.seg));
  if (r.series) partes.push(`${r.series}/${r.tot ?? e.series ?? 1}`);
  if (r.hecho) partes.push("hecho");
  if (r.esf) partes.push(`esfuerzo ${r.esf}`);
  if (r.dolor) partes.push("paró por dolor");
  return `<li><b>${diaMes(r.fecha)}</b><span>${esc(partes.join(" · "))}${r.nota ? `<br><span class="note">«${esc(r.nota)}»</span>` : ""}</span></li>`;
}

function pantallaEjercicio(e, foco) {
  const plan = estado.plan, id = actual(e.id), f = ficha(id), orig = plan.fichas[e.id];
  const r = regHoy(e.id) ?? deLaPauta(e);
  // Pauta de la fisio, solo lectura (Basti, 2026-11-29): su peso es el de empezar (plan.pesos), no el último del cliente.
  const pesoFisio = f.reg === "srp" ? plan.pesos?.[id]?.kg : undefined;
  const presc = [pauta(e, f, false), e.esf && `esfuerzo ${e.esf}`, pesoFisio != null && `empieza con ${kg(pesoFisio)}`].filter(Boolean).join(", ");
  const paso = (campo, etiqueta, valor) => `<div><label class="lbl" for="c-${campo}">${etiqueta}</label><div class="step">
    <button data-a="menos" data-c="${campo}" aria-label="Menos">−</button>
    <input id="c-${campo}" inputmode="decimal" autocomplete="off" placeholder="—" value="${valor == null ? "" : coma(valor)}">
    <button data-a="mas" data-c="${campo}" aria-label="Más">+</button></div></div>`;
  // Las alternativas de la fisio y los propios que el cliente ya ha usado en lugar de este ejercicio.
  // Un propio con el nombre de una de ellas (la fisio la añadió después) no sale dos veces, salvo si es el de hoy.
  const deFisio = [e.id, ...(orig.alt ?? []).filter(x => plan.fichas[x])], nombres = new Set(deFisio.map(x => normal(plan.fichas[x].n)));
  const propios = Object.entries(estado.propios ?? {}).filter(([, p]) => p.o === e.id && !nombres.has(normal(p.n))).map(([x]) => x);
  const opciones = [...deFisio, ...propios];
  if (!opciones.includes(id)) opciones.push(id);   // otra ficha del plan elegida en la biblioteca («en tu plan»)
  const seg = f.reg === "t" ? tiempo(e) : 0;
  const t = f.reg === "t" ? `<div><span class="lbl">${e.series ? "Tiempo de cada serie" : "Tiempo"}</span><div class="step">
    <button data-a="tiempo" data-d="-1" aria-label="Menos tiempo">−</button>
    <input id="c-tiempo" readonly value="${seg ? duracion(seg) : "—"}" aria-label="Tiempo">
    <button data-a="tiempo" data-d="1" aria-label="Más tiempo">+</button></div></div>` : "";
  const h = hoy(), historial = estado.registros.filter(x => x.id === e.id && x.fecha !== h && cuenta(x)).sort(recientes).slice(0, 3);

  pintar(`<button class="atras" data-a="volver">← ${esc(nombreDia(plan.dias[dia]) ?? "Volver")}</button>
    <div class="card" style="display:grid;gap:10px">
      <div class="exh"><div><h1 class="exn">${esc(f.n)}</h1>${id !== e.id ? `<div class="via">En lugar de ${esc(orig.n)}</div>` : ""}<div class="rx">${esc(pauta(e, f))}</div></div>
        </div>
      <div id="video">${video(f.vid)}</div>
      ${f.nota ? `<p class="note">${esc(f.nota)}</p>` : ""}
      ${presc || e.nota ? `<div class="presc">${presc ? `<b>Pauta:</b> ${esc(presc)}${e.nota ? ". " : ""}` : ""}${e.nota ? esc(e.nota) : ""}</div>` : ""}
      ${f.reg === "srp" ? `<div class="adj">${paso("tot", "Series", nSeries(e))}${paso("reps", "Reps", r.reps)}${paso("peso", "Peso (kg)", r.peso)}</div>` : ""}
      ${t ? `<div class="adj">${e.series ? paso("tot", "Series", nSeries(e)) : ""}${t}</div>` : ""}
      ${f.reg !== "chk" ? `<div><span class="lbl">Esfuerzo</span><div class="borg">${[5, 6, 7, 8, 9].map(n =>
        `<button data-a="esf" data-n="${n}" aria-pressed="${r.esf === n}" class="${n > ESFUERZO.tope ? "alto" : n >= ESFUERZO.zona[0] && n <= ESFUERZO.zona[1] ? "zona" : ""}">${n}</button>`).join("")}</div></div>` : ""}
      <div><label class="lbl" for="c-nota">Anotación de hoy (opcional)</label>
        <textarea class="inp" id="c-nota" maxlength="280" placeholder="${r.dolor ? "¿Dónde y cómo te duele?" : "Cómo te ha ido, si algo molesta…"}">${esc(r.nota)}</textarea>
        <p class="note">Se guarda solo en este móvil, con la fecha de hoy. La verás en tu historial.</p></div>
      ${r.dolor
        ? `<div class="dolor-aviso"><b>Has parado por dolor.</b> El resto del entreno puedes seguirlo.${plan.nota ? ` Nota: «${esc(plan.nota)}»` : ""}</div>
          <button class="mbtn alt" data-a="sinDolor">Quitar el aviso de dolor</button>`
        : '<button class="mbtn dolor" data-a="dolor">Me duele, paro</button>'}
      <div id="cambiar" class="grid">${opciones.length > 1 ? `<div><span class="lbl">Cambiar por</span><div class="chips">${opciones.map(x =>
        `<button class="chip" data-a="cambiar" data-x="${esc(x)}" aria-pressed="${x === id}">${esc(ficha(x).n)}</button>`).join("")}</div></div>` : ""}
        ${orig.reg !== "chk" ? `<div><label class="lbl" for="c-propio">${opciones.length > 1 ? "U otro ejercicio" : "Cambiar por otro ejercicio"}</label>
          <input class="inp" id="c-propio" maxlength="${TOPES.nombre}" placeholder="Escribe o busca en la biblioteca" enterkeyhint="done" autocomplete="off"
            role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="sugs">
          <div class="sugs" id="sugs" role="listbox" aria-label="Ejercicios de la biblioteca" hidden></div></div>` : ""}
        <button class="lnk verbib" data-a="verbib" aria-expanded="false" aria-controls="bib"><span>Ver la biblioteca</span></button>
        <div class="bib" id="bib" hidden></div>
        ${id !== e.id ? `<div class="seg"><button data-a="soloHoy" aria-pressed="${!estado.cambios[e.id]}">Solo hoy</button>
          <button data-a="fijo" aria-pressed="${!!estado.cambios[e.id]}">Fijo</button></div>`
          : '<p class="note">El cambio vale solo para hoy; luego puedes dejarlo fijo. Lleva su propio peso y su historial.</p>'}</div>
      <div><span class="lbl">Últimas sesiones</span>${historial.length
        ? `<ul class="hist">${historial.map(x => lineaHistorial(x, e)).join("")}</ul>`
        : `<p class="note">${presc ? "Primera vez: empieza con la pauta." : "Primera vez."}</p>`}</div>
    </div>`, {
    volver: () => alHistorial(...alDia),
    video: () => {
      $("video").innerHTML = `<iframe class="vidf" src="https://www.youtube-nocookie.com/embed/${idYouTube(f.vid)}?playsinline=1&rel=0"
        title="${esc(f.n)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
    },
    menos: b => paso1(b.dataset.c, -1),
    mas: b => paso1(b.dataset.c, 1),
    esf: b => {
      const n = Number(b.dataset.n), valor = regHoy(e.id)?.esf === n ? undefined : n;
      if (!anotar(e, { esf: valor })) return;
      for (const x of app.querySelectorAll("[data-a=esf]")) x.setAttribute("aria-pressed", String(Number(x.dataset.n) === valor));
    },
    // Cierra el ejercicio de hoy con las series que lleve y pide dónde duele; no bloquea el resto del entreno.
    dolor: () => { if (anotar(e, { dolor: true })) pantallaEjercicio(e, "nota"); },
    sinDolor: () => { if (anotar(e, { dolor: undefined })) pantallaEjercicio(e); },
    tiempo: b => {
      const ahora = tiempo(e), v = Math.max(5, ahora + Number(b.dataset.d) * salto(ahora - (b.dataset.d < 0 ? 1 : 0)));
      if (anotar(e, { seg: v })) $("c-tiempo").value = duracion(v);
    },
    cambiar: b => cambiarPor(e, b.dataset.x),
    verbib: b => {
      const bib = $("bib"), abrir = bib.hidden;
      if (abrir && !bib.innerHTML) pintarBib();
      bib.hidden = !abrir;
      b.setAttribute("aria-expanded", abrir);
    },
    soloHoy: () => fijar(e, false),
    fijo: () => fijar(e, true),
  });

  // Series que tiene el ejercicio: enteras, de 1 al tope. Si bajan de las hechas, las hechas bajan con ellas.
  const ajustar = (campo, v) => (campo === "tot" ? Math.min(TOPES.series, Math.max(1, Math.round(v))) : v);
  const cambios = (campo, v) => {
    const hechas = regHoy(e.id)?.series;
    if (campo !== "tot") return { [campo]: v };
    return { tot: v, ps: v == null ? undefined : e.series, ...(hechas > v ? { series: v } : {}) };
  };
  function paso1(campo, signo) {
    const inp = $(`c-${campo}`), salto = campo === "peso" ? 0.5 : 1;
    const v = ajustar(campo, Math.max(0, (numero(inp.value) ?? 0) + signo * salto));
    inp.value = coma(v);
    anotar(e, cambios(campo, v));
  }
  for (const campo of ["peso", "reps", "tot"]) {
    const inp = $(`c-${campo}`);
    if (inp) inp.onchange = () => {
      const v = numero(inp.value), ok = v == null ? undefined : ajustar(campo, v);
      if (!anotar(e, cambios(campo, ok)) || campo !== "tot") return;
      // Vacío: vuelven las de antes (nSeries, ya sin las de hoy), y las hechas no pasan de ahí.
      const n = nSeries(e);
      inp.value = n;
      if (regHoy(e.id)?.series > n) anotar(e, { series: n });
    };
  }
  $("c-nota").oninput = ev => anotar(e, { nota: ev.target.value.trim() || undefined });
  // Biblioteca de referencia (Basti, 2026-12-08; maqueta de Iris, «C4 · Cambiar por»): sugerencias al escribir y lista
  // por zona. Elegir una entrada crea un propio con su id fijo (b…): mismo ejercicio, mismo historial.
  const enPlan = new Map(Object.entries(plan.fichas).map(([x, fx]) => [normal(fx.n), x]));
  // Ficha del plan que es esta entrada: por su nombre o un sinónimo («Sentadilla a caja» del plan = «Sentadilla a cajón»),
  // si sirve aquí (si no, elegir crea un propio y no debe salir «en tu plan»).
  const fichaDe = b => [b.n, ...(b.sin ?? [])].map(s => enPlan.get(normal(s))).find(x => x && sirve(plan.fichas[x]));
  const enTuPlan = x => `<span class="reg ya">${x === e.id ? "el de hoy" : "en tu plan"}</span>`;
  const etiqueta = b => {
    const ya = fichaDe(b);
    if (ya) return enTuPlan(ya);
    return b.reg !== orig.reg ? `<span class="reg">${{ srp: "peso", t: "tiempo", chk: "casilla" }[b.reg]}</span>` : "";
  };
  // En negrita, el principio de cada palabra que coincide con lo escrito.
  const resaltar = (n, ps) => n.split(/([\s-]+)/).map(w => {
    const p = ps.find(x => normal(w).startsWith(x));
    return p ? `<b>${esc(w.slice(0, p.length))}</b>${esc(w.slice(p.length))}` : esc(w);
  }).join("");
  const fila = (b, q, k) => {
    const ps = q ? palabras(q) : [], s = q && sinonimoDe(b, q);
    return `<button class="opc" data-a="bib" data-n="${esc(b.n)}"${k == null ? "" : ` role="option" id="opc-${k}" tabindex="-1"`}>
      <span class="nm">${resaltar(b.n, ps)}${s ? `<small>también: ${esc(s)}</small>` : ""}</span>${etiqueta(b)}</button>`;
  };
  const inp = $("c-propio"), sugs = $("sugs");   // sin campo (casillas), ni uno ni otro
  const deLaLista = { bib: b => elegir(b.dataset.n), tal: () => elegir(inp.value) };
  // Una casilla solo cambia a otra casilla: la tarjeta de una casilla no abre C4 y no se podría deshacer el cambio.
  const sirve = b => (b.reg === "chk") === (orig.reg === "chk");

  function pintarSugs() {
    const q = inp.value.trim();
    if (!q) return cerrarSugs();
    // «Tal cual» no sale si lo escrito ya es una entrada (por nombre o sinónimo): Intro usaría esa entrada. Si es el
    // nombre de una ficha del plan que no está en la biblioteca, esa fila lleva a la ficha y lo dice.
    const xs = buscarEjercicio(q, BIBLIOTECA.length).filter(sirve).slice(0, 6), dada = entradaDe(q), exacto = dada && sirve(dada);
    const x = enPlan.get(normal(q)), delPlan = x && sirve(plan.fichas[x]);
    const tal = delPlan ? `<span class="nm">${esc(plan.fichas[x].n)}</span>${enTuPlan(x)}` : `Usar «${esc(q)}» tal cual`;
    sugs.innerHTML = xs.map((b, k) => fila(b, q, k)).join("")
      + (xs.length ? "" : '<p class="vacio">No está en la biblioteca.</p>')
      + (exacto ? "" : `<button class="opc tal" data-a="tal" role="option" id="opc-tal" tabindex="-1">${tal}</button>`);
    conectar(sugs, deLaLista);
    sugs.hidden = false;
    inp.setAttribute("aria-expanded", "true");
    marcar();
  }
  function cerrarSugs() {
    sugs.hidden = true;
    sugs.innerHTML = "";
    inp.setAttribute("aria-expanded", "false");
    marcar();
  }
  // Opción marcada con ↑ ↓ (como el buscador del editor). Sin marcar, Intro usa lo escrito tal cual.
  function marcar(op) {
    for (const o of sugs.querySelectorAll("[role=option]")) o.setAttribute("aria-selected", o === op);
    if (op) { inp.setAttribute("aria-activedescendant", op.id); op.scrollIntoView({ block: "nearest" }); }
    else inp.removeAttribute("aria-activedescendant");
  }
  function pintarBib() {
    // La zona del ejercicio del plan, primero y abierta; una casilla que no está en la lista abre Movilidad.
    let mio = zonaDe(orig.n);
    if (mio < 0 && orig.reg === "chk") mio = ZONAS.indexOf("Movilidad");
    const orden = [...ZONAS.keys()].sort((a, b) => (b === mio) - (a === mio));
    $("bib").innerHTML = orden.map(z => {
      const bs = BIBLIOTECA.filter(b => b.zona === z && sirve(b));
      return !bs.length ? "" : `<details${z === mio ? " open" : ""}><summary>${esc(ZONAS[z])}${z === mio ? '<span class="tuyo">como el tuyo</span>' : ""}<span class="n">${bs.length}</span></summary>
        <div class="opcs">${bs.map(b => fila(b)).join("")}</div></details>`;
    }).join("");
    conectar($("bib"), deLaLista);
  }

  if (inp) {
    inp.oninput = () => { inp.setCustomValidity(""); pintarSugs(); };
    // Arriba de la pantalla, para que las sugerencias quepan sobre el teclado (Iris: 300 ms, lo que tarda en salir).
    inp.onfocus = () => setTimeout(() => inp.scrollIntoView({ block: "start" }), 300);
    inp.onkeydown = ev => {
      const ops = [...sugs.querySelectorAll("[role=option]")], i = ops.findIndex(o => o.getAttribute("aria-selected") === "true");
      if (ev.key === "Enter") {
        ev.preventDefault();
        if (i >= 0) ops[i].click(); else elegir(inp.value);
      } else if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
        ev.preventDefault();
        if (!ops.length) return;
        const d = ev.key === "ArrowDown" ? 1 : -1;
        marcar(ops[i < 0 ? (d > 0 ? 0 : ops.length - 1) : (i + d + ops.length) % ops.length]);
      } else if (ev.key === "Escape") {
        inp.value = "";
        cerrarSugs();
      }
    };
    // Que tocar una sugerencia no quite el foco al campo (Safari no enfoca botones al pulsarlos). No se cierran al
    // perder el foco: el hueco que dejarían movería lo de debajo y el toque caería en otro sitio.
    sugs.onmousedown = ev => ev.preventDefault();
  }

  // Lo elegido o escrito: una ficha del plan con ese nombre (o el de un sinónimo) se usa tal cual (su peso e historial); si no, la entrada
  // de la biblioteca con ese nombre o sinónimo («press banca» → Press de banca, con su registro); si no, un propio con el
  // registro del ejercicio del plan.
  function elegir(texto) {
    const n = texto.trim(), dada = entradaDe(n), b = dada && sirve(dada) ? dada : undefined;
    const x = enPlan.get(normal(n)) ?? (b && fichaDe(b));
    if (x && sirve(plan.fichas[x])) return cambiarPor(e, x);
    usarPropio(b?.n ?? n, b?.reg ?? orig.reg, b?.id);
  }

  // Ejercicio propio (Basti, 2026-11-24): las alternativas de la fisio son ejemplos; el cliente puede poner el suyo.
  // Lleva su propio peso e historial, y el registro y el id de la biblioteca (bib) o, escrito a mano, el registro del
  // ejercicio del plan y el id sacado del nombre.
  function usarPropio(n, reg, bib) {
    const x = bib ?? idPropio(n);
    if (!x) return inp?.focus();
    // Ya usado aquí: se sigue con el suyo (no se pisa). Si es el cambio de otro ejercicio que sigue en el plan, no vale
    // aquí: cada propio sustituye a uno. Si ese ya salió del plan, pasa a este.
    const ya = estado.propios?.[x];
    if (ya && ya.o !== e.id && estado.plan.fichas[ya.o]) {
      const motivo = `Ya lo usas en lugar de ${nombreDe(ya.o)}.`;
      // Casillas (sin campo) o una entrada de la biblioteca: no hay nombre que cambiar en el campo.
      if (!inp || bib) return aviso(motivo);
      inp.setCustomValidity(`${motivo} Ponle otro nombre.`);
      inp.reportValidity();
      return;
    }
    cambiarPor(e, x, ya?.o === e.id ? {} : { propios: { ...estado.propios, [x]: { n, reg, o: e.id } } });
  }
  // Se lleva a la vista sin enfocar: enfocar abriría el teclado del móvil.
  if (foco) $(foco === "cambiar" ? "cambiar" : `c-${foco}`)?.scrollIntoView({ block: "center" });
  if (foco === "nota") $("c-nota").focus();   // tras «Me duele»: aquí sí se quiere escribir
}

// «Cambiar por»: el original quita cualquier cambio; otro, solo hoy (o fijo si ya había uno fijo).
// nuevos: lo que cambia además en el estado (un ejercicio propio nuevo). El peso, las reps y el tiempo de hoy pasan
// a ser los del nuevo.
function cambiarPor(e, x, nuevos = {}) {
  const cambios = { ...estado.cambios };
  if (x === e.id || cambios[e.id]) delete cambios[e.id];
  if (x !== e.id && estado.cambios[e.id]) cambios[e.id] = x;
  const base = { ...estado, ...nuevos, cambios };
  if (anotar(e, { ...deLaPauta(e, x), seg: undefined }, base)) pantallaEjercicio(e, "cambiar");
}

function fijar(e, fijo) {
  const cambios = { ...estado.cambios };
  if (fijo) cambios[e.id] = actual(e.id); else delete cambios[e.id];
  if (guardar({ ...estado, cambios })) pantallaEjercicio(e, "cambiar");
}

capa.querySelector(".dim").onclick = cerrarHoja;
addEventListener("keydown", e => { if (e.key === "Escape") cerrarHoja(); });
// Pantalla encendida mientras se entrena: se pide con el primer toque y al volver a la app (se pierde al salir).
addEventListener("click", pantallaEncendida, { once: true });
addEventListener("storage", ev => { if (ev.key === CLAVE) alCambiarFuera(); });
document.addEventListener("visibilitychange", () => { if (!document.hidden) { alCambiarFuera(); pantallaEncendida(); if (descanso.fin) tickDescanso(); } });
addEventListener("hashchange", inicio);   // un enlace abierto en la misma pestaña solo cambia el #: no recarga
// ?vista=enviado: un plan ya enviado, desde Mis planes del editor (Iris, 2026-12-09).
if (vista) app.insertAdjacentHTML("beforebegin", `<div class="vista" role="note">${new URLSearchParams(location.search).get("vista") === "enviado"
  ? "Plan enviado · solo lectura" : "Vista previa: no se guarda nada"}</div>`);
inicio();
