// App del cliente. Pantallas de la maqueta de Iris: C1-C8 y E1-E5. La lógica sin pantallas está en nucleo.js.
import { ErrorPlan, DESCANSO, TOPES, deEnlace, deCorto, descifrar, leerArchivo, comparar, diferencias, aplicarPlan, estadoVacio, validarEstado, registrar, exportarCopia, exportarTabla, idYouTube, urlVideo, tiempoDe, idPropio, cuenta, coma } from "./nucleo.js";
import { SUPABASE_URL, SUPABASE_CLAVE } from "./config.js";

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

let estado = cargar();
let dia = 0;   // pestaña abierta en el plan: índice del día, o "pautas"

// ---------- Utilidades ----------

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

const formatoFecha = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", year: "numeric" });
const deIso = iso => { const [a, m, d] = iso.split("-").map(Number); return new Date(a, m - 1, d); };
const isoDe = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const fecha = iso => formatoFecha.format(deIso(iso)).replace(".", "");
// «2/5», y con el año si no es este («2/5/25»), para no confundirlas (Iris).
const diaMes = iso => {
  const f = deIso(iso), dm = `${f.getDate()}/${f.getMonth() + 1}`;
  return f.getFullYear() === new Date().getFullYear() ? dm : `${dm}/${String(f.getFullYear()).slice(-2)}`;
};

const minSeg = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const entradas = plan => plan.dias.flatMap(d => d.bloques.flatMap(b => b.ej));
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

function cargar() {
  try {
    const e = JSON.parse(localStorage.getItem(CLAVE));
    validarEstado(e);
    return e;
  } catch {
    return estadoVacio();   // vacío o ilegible: no se escribe nada hasta que el cliente guarde algo
  }
}

function guardar(nuevo) {
  if (vista) { estado = nuevo; return true; }
  try {
    localStorage.setItem(CLAVE, JSON.stringify(nuevo));
  } catch {
    aviso("No se ha podido guardar en este móvil");
    return false;
  }
  estado = nuevo;
  navigator.storage?.persist?.();   // que el navegador no lo borre por falta de espacio
  return true;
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
  for (const b of raiz.querySelectorAll("[data-a]")) b.onclick = () => acciones[b.dataset.a](b);
}

function abrirHoja(html, acciones) {
  hoja.innerHTML = html;
  conectar(hoja, acciones);
  capa.hidden = false;
  hoja.querySelector("button")?.focus();
}

function cerrarHoja() {
  capa.hidden = true;
}

let tAviso;
function aviso(texto) {
  const a = $("aviso");
  a.textContent = texto;
  a.hidden = false;
  clearTimeout(tAviso);
  tAviso = setTimeout(() => (a.hidden = true), 3500);
}

// ---------- Llegada del plan ----------

async function inicio() {
  // En la vista previa, cada # del editor es un plan desde cero (el mismo rev ya visto no se ignora).
  if (vista) estado = estadoVacio();
  if (estado.plan) dia = diaSugerido();
  const n = sesiones(estado);
  hitoInstalar = n >= 3 ? 2 : n >= 1 ? 1 : 0;
  if (/^#[pc]/.test(location.hash)) {
    let plan, largo;
    try {
      ({ plan, largo } = await abrirEnlace(location.hash));
    } catch (e) {
      if (e instanceof ErrorPlan) return pantallaIncompleto();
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
  if (!guardar(aplicarPlan(estado, plan))) return;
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
    if (e instanceof ErrorPlan) return pantallaIncompleto();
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
    return pantallaDatos({ archivo: f.name, ajeno: e.message === "No es un archivo de EguneFit" });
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
  const lista = partes.length > 1 ? `${partes.slice(0, -1).join(", ")} y ${partes.at(-1)}` : partes[0] ?? "";
  return `${d.n}: ${lista}.`;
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
function pantallaIncompleto() {
  pintar(`<div class="center">
    <h1 class="big">Este enlace está incompleto</h1>
    <p>Se ha cortado al copiarlo o al reenviarlo, y no se puede leer el plan.</p>
    <div class="card" style="display:grid;gap:4px"><b>Qué puedes hacer</b>
      <div>Vuelve a tocar el enlace en el mensaje original.</div>
      <div>O pide que te lo reenvíen o que te manden el archivo <code>.plan</code>.</div></div>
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

// ---------- C8 · Copia y datos (y E4) ----------

const COPIA_ANTIGUA = 30;   // días: a partir de aquí, recordatorio en C8
const sesiones = e => new Set(e.registros.filter(cuenta).map(r => r.fecha)).size;
const diasDesde = iso => Math.round((deIso(hoy()) - deIso(iso)) / 864e5);
const esFecha = x => typeof x === "string" && /^\d{4}-\d\d-\d\d$/.test(x);

// error: { archivo, ajeno } si el último archivo elegido no sirve (E4).
function pantallaDatos(error) {
  const n = sesiones(estado), dias = esFecha(estado.ultimaCopia) ? diasDesde(estado.ultimaCopia) : null;
  const ultima = dias == null
    ? (n ? '<div class="note warn">Aún no has hecho ninguna copia</div>' : "")
    : `<div class="note${dias >= COPIA_ANTIGUA ? " warn" : ""}">Última copia: ${dias < 1 ? "hoy" : dias === 1 ? "ayer" : `hace ${dias} días`}</div>`;
  const e4 = error && `<div class="card grid aviso-e4"><b>No se ha podido abrir el archivo</b>
    <div class="note">«${esc(error.archivo)}» ${error.ajeno ? "no es un plan ni una copia de EguneFit" : "está dañado o es de una versión que esta app no sabe leer"}.
      Busca la copia que exportaste desde «Exportar copia» o el archivo <code>.plan</code> que te enviaron.</div>
    <div class="note">Tu plan y tu historial actuales no se han tocado.</div>
    <button class="mbtn alt" data-a="archivo">Elegir otro archivo</button></div>`;
  pintar(`<button class="atras" data-a="volver">← ${estado.plan ? "Mi plan" : "Volver"}</button>
    <div class="ah"><h1>Copia y datos</h1></div>
    ${e4 || ""}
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
    <div class="card grid estado-app">
      <div class="row"><span>Sin conexión</span><span class="r"><span class="okc">Plan, registro y notas</span><br><span class="note">Los vídeos necesitan conexión</span></span></div>
      <div class="row" id="persistente" hidden><span>Datos protegidos del borrado</span><span></span></div>
      <div class="row"><span>Instalada</span><span class="${instalada ? "okc" : "warn"}">${instalada ? "Sí" : "No"}</span></div>
    </div>`, { volver: () => (estado.plan ? pantallaPlan() : pantallaPegar()), exportar, tabla: exportarCsv, archivo: elegirArchivo, pegar: pantallaPegar });
  navigator.storage?.persisted?.().then(si => {
    const fila = $("persistente");
    if (!fila) return;
    fila.lastElementChild.className = si ? "okc" : "warn";
    fila.lastElementChild.textContent = si ? "Sí" : "No";
    fila.hidden = false;
  }, () => {});
}

// Con el menú de compartir del sistema (nube, WhatsApp, Archivos) si lo hay; si no o si falla, se descarga.
// false si se cancela.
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
  }
  return true;
}

async function exportar() {
  const archivo = new File([exportarCopia(estado, hoy())], `copia-plan-entreno-${hoy()}.json`, { type: "application/json" });
  if (!await compartir(archivo)) return;   // cancelada: no cuenta como copia hecha
  if (guardar({ ...estado, ultimaCopia: hoy() })) pantallaDatos();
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

function usarCopia(copia) {
  if (!guardar(copia)) return;
  dia = estado.plan ? diaSugerido() : 0;
  estado.plan ? pantallaPlan() : pantallaPegar();
  aviso("Copia importada");
}

// ---------- Registro de hoy ----------

const hoy = () => isoDe(new Date());

const regHoy = id => estado.registros.find(r => r.fecha === hoy() && r.id === id);
// Ejercicio que se hace en lugar de `id`: el cambio de hoy, el fijo o el del plan.
const actual = id => regHoy(id)?.por ?? estado.cambios[id] ?? id;
const kg = n => `${coma(n)} kg`;   // espacio que no corta: «20 / kg» no se parte (Iris, 2026-11-29)
const numero = v => { const n = Number(String(v).replace(",", ".")); return Number.isFinite(n) && n >= 0 ? n : undefined; };
const nSeries = e => e.series ?? 1;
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
const duracion = s => (s >= 60 && s % 60 === 0 ? `${s / 60} min` : s < 60 ? `${s} s` : minSeg(s));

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
function anotar(e, cambios, base = estado) {
  const { fecha: _f, rev: _r, ...previo } = base.registros.find(r => r.fecha === hoy() && r.id === e.id) ?? { id: e.id, ...deLaPauta(e) };
  // dia: la pestaña del plan desde la que se anota por primera vez (C5 la enseña en cada fila; Basti, 2026-11-26).
  // No cambia si luego se toca desde otra pestaña que también lleva el ejercicio.
  const entrada = { ...previo, ...cambios, dia: previo.dia ?? (typeof dia === "number" ? nombreDia(base.plan.dias[dia]) : undefined) };
  for (const k of Object.keys(entrada)) if (entrada[k] === undefined) delete entrada[k];
  return guardar(registrar(base, hoy(), entrada));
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
  try {
    const o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = f; g.gain.value = 0.25;
    o.connect(g); g.connect(audio.destination);
    o.start(); o.stop(audio.currentTime + ms / 1000);
  } catch {}
}
const vibrar = p => { try { navigator.vibrate?.(p); } catch {} };
const pantallaEncendida = () => navigator.wakeLock?.request("screen").catch(() => {});

// ---------- Descanso fijo abajo ----------

const barra = $("descanso");
let descanso = { fin: 0, iv: 0 };

function empezarDescanso(seg) {
  prepararSonido();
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
  tm = { e, total, fin: Date.now() + total * 1000, pausa: 0, iv: setInterval(tickCrono, 200) };
  crono.innerHTML = `<div class="sub">${esc(ficha(actual(e.id)).n)}</div><div class="grande"></div><div class="sub total"></div>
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
  crono.hidden = false;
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
  tm = null;
  crono.hidden = true;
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
  const antes = regHoy(e.id)?.series ?? 0, ahora = i <= antes ? i - 1 : i;
  if (!anotar(e, { series: ahora })) return;
  if (ahora > antes) empezarDescanso(e.des ?? DESCANSO);
  pantallaPlan(false);
}

function alternarHecho(e, valor = !regHoy(e.id)?.hecho) {
  if (anotar(e, { hecho: valor || undefined })) pantallaPlan(false);
}

function pauta(e, ficha, conDescanso = true) {
  const partes = [];
  if (e.series && e.reps) partes.push(`${e.series} × ${e.reps}`);
  else if (e.series) partes.push(plural(e.series, "serie", "series"));
  if (e.desc) partes.push(e.desc);
  if (conDescanso && e.series > 1 && ficha.reg !== "chk") partes.push(`descanso ${minSeg(e.des ?? DESCANSO)}`);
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
  if (f.reg === "chk")
    return `<div class="card"><button class="cm exb" data-a="hecho" ${ref} aria-pressed="${!!r?.hecho}"><span class="cb" aria-hidden="true">✓</span>
      <span class="tx">${esc(f.n)}${e.series || e.reps ? ` <span class="note">${esc(pauta(e, f))}</span>` : ""}</span></button>${via}${enlaceVideo(f)}</div>`;
  const peso = estado.pesos[id], seg = f.reg === "t" ? tiempo(e) : 0;
  // Sin peso (Basti, 2026-11-18), la píldora lleva la pauta y abre el ejercicio para series, reps y anotación.
  // En los de tiempo lleva el tiempo de hoy y abre el ejercicio para cambiarlo.
  const pill = f.reg === "t" ? `<button class="pill" data-a="ver" data-foco="tiempo" ${ref}>${seg ? duracion(seg) : "Tiempo"}</button>`
    : f.reg !== "srp" ? ""
    : peso != null ? `<button class="pill" data-a="ver" data-foco="peso" ${ref}>${kg(peso)}</button>`
      : `<button class="pill" data-a="ver" data-foco="series" ${ref}>${esc(e.reps ? `${nSeries(e)} × ${e.reps}` : plural(nSeries(e), "serie", "series"))}</button>`;
  const hechas = r?.series ?? 0;
  const series = f.reg === "t" && !e.series
    ? `<div class="acts"><button data-a="hecho" ${ref} aria-pressed="${!!r?.hecho}">${r?.hecho ? "✓ Hecho" : "Marcar hecho"}</button></div>`
    : `<div class="sets">${Array.from({ length: nSeries(e) }, (_, k) =>
      `<button class="set" data-a="serie" data-i="${k + 1}" ${ref} aria-pressed="${k < hechas}" aria-label="Serie ${k + 1}">${k + 1}</button>`).join("")}</div>`;
  const botones = [
    seg ? `<button data-a="crono" ${ref}>Temporizador ${duracion(seg)}</button>` : "",
    f.reg === "srp" && peso != null ? `<button data-a="ver" data-foco="peso" ${ref}>Ajustar peso</button>` : "",
    `<button data-a="ver" data-foco="cambiar" ${ref}>Cambiar ejercicio</button>`,
  ].filter(Boolean);
  return `<div class="card"><div class="exh"><button class="exb" data-a="ver" ${ref}><div class="exn">${esc(f.n)}</div>${via}
    <div class="rx">${esc(pauta(e, f))}</div></button>${pill}</div>${enlaceVideo(f)}${series}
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
    cuerpo = (plan.nota ? `<div class="card presc">${esc(plan.nota)}</div>` : "")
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
      <small>${sub ?? (navigator.onLine ? `Plan del ${fecha(plan.fecha)}` : '<span class="off">Sin conexión · todo guardado</span>')}</small></div>
    ${franjaInstalar()}
    <div class="tabs" role="tablist">${pestanas.map(([i, n]) =>
      `<button class="tab" role="tab" aria-selected="${i === dia}" data-a="tab" data-i="${i}">${esc(n)}</button>`).join("")}</div>
    ${cuerpo}
    <button class="lnk" data-a="datos">Plan nuevo, copia y datos</button>`, {
    tab: b => { dia = isNaN(b.dataset.i) ? b.dataset.i : Number(b.dataset.i); pantallaPlan(); },
    datos: () => pantallaDatos(),
    instalar: () => instalar(() => pantallaPlan(false)),
    cerrarFranja: () => { ponerInstalar({ cerrado: hitoInstalar }); pantallaPlan(false); },
    serie: b => marcarSerie(entrada(b), Number(b.dataset.i)),
    hecho: b => alternarHecho(entrada(b)),
    crono: b => empezarCrono(entrada(b)),
    ver: b => pantallaEjercicio(entrada(b), b.dataset.foco),
    hoy: () => { dia = diaSugerido(); pantallaPlan(); },
    todas: b => { abiertos.has(b.dataset.k) ? abiertos.delete(b.dataset.k) : abiertos.add(b.dataset.k); pantallaPlan(false); },
  }, arriba);
  // La cuadrícula se abre en lo más reciente (a la derecha).
  for (const x of app.querySelectorAll("[data-end]")) x.scrollLeft = x.scrollWidth;
}

// ---------- C5 · Historial (y E5) ----------

const SEMANAS = 26;   // la cuadrícula enseña al menos 6 meses; más si hay sesiones anteriores
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];   // Intl daría «sept»
const nombreDe = id => ficha(id)?.n ?? estado.nombres?.[id] ?? "Ejercicio anterior";
const lunesDe = d => new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7);
const recientes = (a, b) => b.fecha.localeCompare(a.fecha);

// Devuelve el cuerpo de la pestaña y el subtítulo («1 de 3 esta semana»; null en E5).
function historial() {
  const regs = estado.registros.filter(cuenta), notas = estado.registros.filter(r => r.nota || r.dolor).sort(recientes);
  if (!regs.length && !notas.length) return { sub: null, cuerpo: `<div class="center c">
    <h2 class="big">Aún no has entrenado</h2>
    <p>Cuando marques tu primera serie, aquí verás tus días, tus pesos y tus notas.</p>
    <button class="mbtn" data-a="hoy">Ir al entreno de hoy</button></div>` };
  const fechas = [...new Set(regs.map(r => r.fecha))].sort();
  const semana = isoDe(lunesDe(new Date()));
  const sub = `${fechas.filter(f => f >= semana).length} de ${estado.plan.dias.length} esta semana`;
  return { sub, cuerpo: cuadricula(fechas) + evolucion(regs)
    + (notas.length ? `<h2 class="h5">Tus anotaciones</h2><ul class="anot">${notas.map(r =>
      `<li${r.dolor ? ' class="pain"' : ""}><span class="note"><b>${diaMes(r.fecha)}</b> · ${esc(nombreDe(r.por ?? r.id))}${r.dolor ? ' · <b class="warn">Paró por dolor</b>' : ""}</span>${r.nota ? `«${esc(r.nota)}»` : ""}</li>`).join("")}</ul>` : "") };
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

const abiertos = new Set();   // ejercicios de la evolución con todas sus sesiones a la vista («Ver las N»)

// Evolución por ejercicio (Basti, 2026-11-26; antes la «Tabla» de Entreno Sebas, que mezclaba los días): cada
// ejercicio hecho una vez (`por ?? id`: el mismo ejercicio comparte id en todos los días), en el orden del plan, y
// una fila por sesión, lo último arriba: las 3 últimas y «Ver las N». Lo hecho en lugar de otro, aparte por cada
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
    const punto = r.nota ? "<i></i>" : "<span></span>", total = series.get(r.id);
    const inicio = `<span>${diaMes(r.fecha)}</span><span>${esc(r.dia ?? "")}</span>`;
    if (r.dolor) return `<li class="pain">${inicio}<span><b>${esc(r.series ?? 0)}${total ? `/${total}` : ""}</b> series · paró por dolor</span>${punto}</li>`;
    const valor = r.seg   // tiempo hecho (con series, el de cada una)
      ? (r.seg < 60 ? `<b>${esc(r.seg)}</b> s` : r.seg % 60 ? `<b>${minSeg(r.seg)}</b> min` : `<b>${r.seg / 60}</b> min`) + (r.series > 1 ? ` × ${esc(r.series)}` : "")
      : r.peso != null ? `<b>${esc(coma(r.peso))}</b> kg${r.reps != null ? ` × ${esc(r.reps)}` : ""}`
      : r.reps != null ? `<b>${esc(r.reps)}</b> reps`
      : r.series ? `<b>${esc(r.series)}</b> series` : "<b>✓</b>";
    return `<li>${inicio}<span>${valor}</span><em>${r.esf ? `esf. ${esc(r.esf)}` : ""}</em>${punto}</li>`;
  };
  const lista = [...grupos.values()].sort((a, b) => a.orden - b.orden);
  if (!lista.length) return "";
  return `<h2 class="h5">Evolución</h2><div class="evl">${lista.map(g => {
    const todas = abiertos.has(g.clave), n = g.filas.length;
    return `<div class="evx"><b>${esc(nombreDe(g.k))}${g.en ? `<small>en lugar de ${esc(nombreDe(g.en))}</small>` : ""}</b>
      <ol>${(todas ? g.filas : g.filas.slice(0, 3)).map(fila).join("")}</ol>${n > 3
        ? `<button class="mas" data-a="todas" data-k="${esc(g.clave)}" aria-expanded="${todas}">${todas ? "Ver menos" : `Ver las ${n}`}</button>` : ""}</div>`;
  }).join("")}</div>
    <div class="note"><span class="dotm"></span> con anotación (abajo, en «Tus anotaciones»)</div>`;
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
  if (r.series) partes.push(`${r.series}/${nSeries(e)}`);
  if (r.hecho) partes.push("hecho");
  if (r.esf) partes.push(`esf. ${r.esf}`);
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
  const propios = Object.entries(estado.propios ?? {}).filter(([, p]) => p.o === e.id).map(([x]) => x);
  const opciones = [e.id, ...(orig.alt ?? []).filter(x => plan.fichas[x]), ...propios];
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
      ${f.reg === "srp" ? `<div class="adj">${paso("series", "Series", r.series ?? 0)}${paso("reps", "Reps", r.reps)}${paso("peso", "Peso (kg)", r.peso)}</div>` : ""}
      ${t ? `<div class="adj">${e.series ? paso("series", "Series", r.series ?? 0) : ""}${t}</div>` : ""}
      ${f.reg !== "chk" ? `<div><span class="lbl">Esfuerzo</span><div class="borg">${[5, 6, 7, 8, 9].map(n =>
        `<button data-a="esf" data-n="${n}" aria-pressed="${r.esf === n}" class="${n > ESFUERZO.tope ? "alto" : n >= ESFUERZO.zona[0] && n <= ESFUERZO.zona[1] ? "zona" : ""}">${n}</button>`).join("")}</div></div>` : ""}
      <div><label class="lbl" for="c-nota">Anotación de hoy (opcional)</label>
        <textarea class="inp" id="c-nota" maxlength="280" placeholder="${r.dolor ? "¿Dónde y cómo te duele?" : "Cómo te ha ido, si algo molesta…"}">${esc(r.nota)}</textarea>
        <p class="note">Se guarda solo en este móvil, con la fecha de hoy. La verás en tu historial.</p></div>
      ${r.dolor
        ? `<div class="dolor-aviso"><b>Has parado por dolor.</b> El resto del entreno puedes seguirlo.${plan.nota ? ` Nota: «${esc(plan.nota)}»` : ""}</div>
          <button class="mbtn alt" data-a="sinDolor">Quitar el aviso de dolor</button>`
        : '<button class="mbtn dolor" data-a="dolor">Me duele, paro</button>'}
      ${orig.reg !== "chk" || opciones.length > 1 ? `<div id="cambiar" class="grid">${opciones.length > 1 ? `<div><span class="lbl">Cambiar por</span><div class="chips">${opciones.map(x =>
        `<button class="chip" data-a="cambiar" data-x="${esc(x)}" aria-pressed="${x === id}">${esc(ficha(x).n)}</button>`).join("")}</div></div>` : ""}
        ${orig.reg !== "chk" ? `<div><label class="lbl" for="c-propio">${opciones.length > 1 ? "U otro ejercicio" : "Cambiar por otro ejercicio"}</label>
          <div class="freeln"><input class="inp" id="c-propio" maxlength="${TOPES.nombre}" placeholder="Escribe el nombre" enterkeyhint="done" autocomplete="off">
          <button class="mbtn alt" data-a="propio">Usar</button></div></div>` : ""}
        ${id !== e.id ? `<div class="seg"><button data-a="soloHoy" aria-pressed="${!estado.cambios[e.id]}">Solo hoy</button>
          <button data-a="fijo" aria-pressed="${!!estado.cambios[e.id]}">Fijo</button></div>`
          : '<p class="note">El cambio vale solo para hoy; luego puedes dejarlo fijo. Lleva su propio peso y su historial.</p>'}</div>` : ""}
      <div><span class="lbl">Últimas sesiones</span>${historial.length
        ? `<ul class="hist">${historial.map(x => lineaHistorial(x, e)).join("")}</ul>`
        : `<p class="note">${presc ? "Primera vez: empieza con la pauta." : "Primera vez."}</p>`}</div>
    </div>`, {
    volver: () => pantallaPlan(),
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
    propio: usarPropio,
    soloHoy: () => fijar(e, false),
    fijo: () => fijar(e, true),
  });

  // Series hechas: enteras, de 0 a las de la pauta (lo mismo que los círculos de C3).
  const ajustar = (campo, v) => (campo === "series" ? Math.min(nSeries(e), Math.round(v)) : v);
  function paso1(campo, signo) {
    const inp = $(`c-${campo}`), salto = campo === "peso" ? 0.5 : 1;
    const v = ajustar(campo, Math.max(0, (numero(inp.value) ?? 0) + signo * salto));
    inp.value = coma(v);
    anotar(e, { [campo]: v });
  }
  for (const campo of ["peso", "reps", "series"]) {
    const inp = $(`c-${campo}`);
    if (inp) inp.onchange = () => {
      const v = numero(inp.value);
      anotar(e, { [campo]: v == null ? undefined : ajustar(campo, v) });
    };
  }
  $("c-nota").oninput = ev => anotar(e, { nota: ev.target.value.trim() || undefined });
  if ($("c-propio")) $("c-propio").onkeydown = ev => { if (ev.key === "Enter") { ev.preventDefault(); usarPropio(); } };

  // Ejercicio propio (Basti, 2026-11-24): las alternativas de la fisio son ejemplos; el cliente puede poner el suyo.
  // Lleva el registro del ejercicio del plan (peso, tiempo o casilla) y su propio peso e historial.
  function usarPropio() {
    const inp = $("c-propio"), n = inp.value.trim(), x = idPropio(n);
    if (!x) return inp.focus();
    // Ya usado aquí: se sigue con el suyo (no se pisa). Si es el cambio de otro ejercicio que sigue en el plan, no vale
    // aquí: cada propio sustituye a uno. Si ese ya salió del plan, pasa a este.
    const ya = estado.propios?.[x];
    if (ya && ya.o !== e.id && estado.plan.fichas[ya.o]) {
      inp.setCustomValidity(`Ya lo usas en lugar de ${nombreDe(ya.o)}. Ponle otro nombre.`);
      inp.reportValidity();
      inp.oninput = () => inp.setCustomValidity("");
      return;
    }
    cambiarPor(e, x, ya?.o === e.id ? {} : { propios: { ...estado.propios, [x]: { n, reg: orig.reg, o: e.id } } });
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
document.addEventListener("visibilitychange", () => { if (!document.hidden) { pantallaEncendida(); if (descanso.fin) tickDescanso(); } });
addEventListener("hashchange", inicio);   // un enlace abierto en la misma pestaña solo cambia el #: no recarga
if (vista) app.insertAdjacentHTML("beforebegin", '<div class="vista" role="note">Vista previa: no se guarda nada</div>');
inicio();
