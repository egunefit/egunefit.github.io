import { editorVacio, validarEditor, nuevaFicha, migrarEditor } from "./clientes.js?v=0.6.0";
import { plural } from "../libre/comun/texto.js?v=0.9.2";
import { html } from "../libre/comun/html.js?v=0.9.2";
import { esBase } from "../libre/nucleo/biblioteca.js?v=0.9.2";
import { tiene } from "../libre/nucleo/formato.js?v=0.9.2";
import { SUPABASE_URL, SUPABASE_CLAVE } from "./config.js?v=0.6.0";
import { clave, filasCambiadas, aplicarFilas, encolar, quitarSubidas, porSubir, huerfanas, repartir, marcaLeida, desde, colaSinDatos, colaConDatos } from "./nube.js?v=0.6.0";
import { clinicaDe, nombresDe, traer, subir, reservarFichas } from "./red.js?v=0.6.0";
import { $, raiz, capa, dlg, nombreFicha, pintar, aviso, abrirDialogo, cerrarDialogo, A } from "../libre/editor/armazon.js?v=0.9.2";
import { v, bib } from "../libre/editor/estado.js?v=0.9.2";

// Lo que el editor guardaba en este navegador antes de las cuentas: ya solo se lee para subirlo a la clínica.
export const CLAVE = "plan-entreno-editor";

// El enlace del correo de «He olvidado la contraseña» vuelve con #…type=recovery (o #…error_code=… si ya no vale):
// se lee antes de que supabase-js lo use y lo quite de la dirección.
export const recuperacion = /[#&]type=recovery(&|$)/.test(location.hash) ? "nueva" : /[#&]error_code=/.test(location.hash) ? "caducado" : "";
export const sb = window.supabase?.createClient(SUPABASE_URL, SUPABASE_CLAVE);
export let nube = null;  // el editor es el de la clínica de la fisio que ha entrado (ver «Nube», abajo)
export let ed = editorVacio();
// El borrador guardado de un cliente, o undefined. No ed.borradores[id]: «toString» daría algo.
export const borradorGuardado = id => (tiene(ed.borradores, id) ? ed.borradores[id] : undefined);
// Las otras pestañas del editor abiertas en este navegador (ver abrirNube).
export const otrasPestanas = new Set();
export const bannerPestanas = html`<div class="banner pestanas"><span><b>El editor está abierto en otra pestaña.</b> Cierra una: si trabajas en las dos, los cambios de una pueden borrar los de la otra.</span></div>`;
export const ejerciciosPropios = e => Object.entries(e.biblioteca).filter(([id, f]) => !esBase(id) && !f.archivada).length;
export const resumenEditor = e => `${plural(ejerciciosPropios(e), "ejercicio", "ejercicios")}, `
  + `${plural(e.pautas.length, "pauta", "pautas")}, ${plural(e.clientes.length, "cliente", "clientes")} y ${plural(e.planes.length, "plan", "planes")}`;
// Lo que el editor guardaba en este navegador antes de las cuentas, o null si no hay nada. Si no se puede leer, se
// deja donde está (no se pierde) y no se ofrece.
export function leerLocal() {
  try {
    const e = JSON.parse(localStorage.getItem(CLAVE));
    validarEditor(e);
    const algo = e.planes.length || e.clientes.length || e.pautas.length || Object.keys(e.biblioteca).length || Object.keys(e.borradores).length;
    return algo ? e : null;
  } catch {
    return null;
  }
}
// Al entrar, una vez por sesión del navegador: si hay datos de antes de las cuentas, se ofrece subirlos.
const OFRECIDO = `${CLAVE}-ofrecido`;
function ofrecerLocal() {
  const local = leerLocal();
  if (!local || !capa.hidden) return;
  try {
    if (sessionStorage.getItem(OFRECIDO)) return;
    sessionStorage.setItem(OFRECIDO, "1");
  } catch {}
  abrirDialogo(html`<h3>Este navegador tiene datos del editor</h3>
    <p>Hay ${resumenEditor(local)} guardados aquí de antes de entrar con tu cuenta. ¿Los subo a ${nube.nombreClinica}?</p>
    <p class="note">Se añaden a lo que ya tiene el equipo: no se borra nada. También puedes subirlos más tarde desde «Equipo».</p>
    <div class="btns"><button class="btn" data-a="subirLocal">Subir al equipo</button>
    <button class="btn alt" data-a="cerrar">Ahora no</button></div>`);
}
// ---------- Nube ----------
// El editor es el de la clínica de la fisio que ha entrado, en Supabase. Se abre con la copia de este navegador
// (CLAVE_NUBE: editor, cola de cambios sin subir y lo visto de cada fila) y se sincroniza al guardar (con un margen
// para no subir cada tecla), cada minuto, al volver a la pestaña, al ocultarla o cerrarla y al volver la conexión. Sin sesión, pantalla de
// entrar. Lo que el editor guardaba antes en este navegador (CLAVE) se ofrece subir a la clínica.
// nube: { sb, yo, clinica, nombreClinica, rol, nombres, visto, leido, cola, choques, error }; sb es null mientras no hay
// sesión. leido: hasta cuándo se ha bajado (marcaLeida).

const CLAVE_NUBE = "plan-entreno-editor-nube";
const MARGEN_SUBIDA = 1500, CADA = 60_000;
const GUARDA = ["yo", "correo", "clinica", "nombreClinica", "rol", "nombres", "visto", "leido", "cola", "choques"];

function guardarCopiaNube() {
  try {
    localStorage.setItem(CLAVE_NUBE, JSON.stringify({ ...Object.fromEntries(GUARDA.map(k => [k, nube[k]])), cola: colaSinDatos(nube.cola), editor: ed }));
  } catch {
    aviso("No se ha podido guardar la copia de este navegador. Los cambios se siguen subiendo a la nube.");
  }
}

// Todo se guarda en la clínica: en la cola y la copia de este navegador al momento, y se sube poco después.
let tSubida;
export function guardar(nuevo) {
  nube.cola = encolar(nube.cola, filasCambiadas(ed, nuevo));
  ed = nuevo;
  guardarCopiaNube();
  pintarGuardado();
  clearTimeout(tSubida);
  tSubida = setTimeout(sincronizar, MARGEN_SUBIDA);
}

// corto: el de la cabecera del móvil (.m-sync, ~150 px), solo sin conexión, con error o con choques; si no, "".
export function textoGuardado(corto = false) {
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
export async function fichaNueva(ficha, boton) {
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
export let sincronizacion = null, otraVez = false;
export function sincronizar() {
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
export const vigente = n => nube === n && !!n?.sb;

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

// El cliente estaba en la base y ya no está en el editor. Generar o editar un plan suyo lo daría de alta otra vez para
// todo el equipo.
export const clienteBorrado = id => !!nube?.visto[`cliente:${id}`] && !ed.clientes.some(c => c.id === id);

// Alguien ha borrado un cliente del que quedan aquí planes o borradores sin subir: no se guardan (la base tampoco los
// admite) y se dice. Con ellos se va su choque: «Seguir con la mía» no podría subirlos. El plan abierto sin cambios
// (v.prov) también: generarlo volvería a dar de alta al cliente. Devuelve si ha cambiado algo.
function soltarHuerfanas(n) {
  const provBorrado = v.prov && clienteBorrado(v.prov.id);
  if (provBorrado) {
    // Con v.cli en otro (o vacío: lo he borrado yo aquí), no estaba a la vista: sin aviso.
    if (v.cli === v.prov.id) aviso(`Alguien del equipo ha borrado a ${v.prov.b.cli.trim() || "este cliente"}.`);
    v.prov = null;
  }
  const filas = huerfanas(n.cola, n.visto, ed);
  if (!filas.length) return !!provBorrado;
  const fuera = new Set(filas.map(clave));
  n.cola = Object.fromEntries(Object.entries(n.cola).filter(([k]) => !fuera.has(k)));
  n.choques = n.choques.filter(c => !fuera.has(clave(c)));
  ed = aplicarFilas(ed, filas.map(({ tipo, id }) => ({ tipo, id, borrado: true })));
  const nombres = [...new Set(filas.map(f => f.datos.cli.trim() || "un cliente"))].join(" y ");
  aviso(`Alguien del equipo ha borrado a ${nombres}: tus cambios en su plan no se han guardado.`);
  return true;
}

async function sincronizarUnaVez() {
  const n = nube, sigue = () => vigente(n);
  if (!sigue()) return;
  let cambio = false;
  try {
    const inicio = Date.now();
    const remotas = await traer(n.sb, n.clinica, desde(n.leido));
    if (!sigue()) return;
    n.leido = marcaLeida(n.leido, remotas, Date.now() - inicio);
    if (await recibir(n, remotas)) cambio = true;
    if (!sigue()) return;
    if (soltarHuerfanas(n)) cambio = true;
    const choca = f => n.choques.some(c => clave(c) === clave(f));
    const pendientes = porSubir(n.cola, n.choques);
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
  const abierto = !capa.hidden && dlg.querySelector('[data-a="choqueMia"]');
  if (!firma) {
    choquesAvisados = choquesEnAviso = "";
    if (abierto) cerrarDialogo();   // ya no hay nada que decidir (soltarHuerfanas)
    return;
  }
  if (firma === choquesAvisados) return;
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
export function repintar() {
  const a = document.activeElement, d = a?.dataset ?? {};
  const sel = a?.id ? `#${CSS.escape(a.id)}`
    : d.c ? `[data-c="${d.c}"]${["b", "j", "i", "k", "id"].filter(k => d[k] !== undefined).map(k => `[data-${k}="${CSS.escape(d[k])}"]`).join("")}` : null;
  const [ini, fin] = [a?.selectionStart, a?.selectionEnd];
  pintar();
  const b = sel && document.querySelector(sel);
  if (!b) return;
  b.focus();
  try { b.setSelectionRange(ini, fin); } catch {}
}

// Qué es una fila, para el aviso de choque.
function queEs(f) {
  const local = f.tipo === "ficha" ? bib()[f.id] : f.tipo === "borrador" ? borradorGuardado(f.id) : null;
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
  abrirDialogo(html`<h3>${quien} ha cambiado lo mismo que tú</h3>
    <p>Mientras lo editabas, ha guardado:</p>
    <ul>${cs.map(c => html`<li>${queEs(c)}${c.borrado ? " (lo ha quitado)" : ""}</li>`)}</ul>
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
export let codigoUrl = (enHash.get("codigo") ?? new URLSearchParams(location.search).get("codigo") ?? "").trim().slice(0, 40);
if (codigoUrl) {
  enHash.delete("codigo");
  history.replaceState(null, "", location.pathname + (String(enHash) ? `#${enHash}` : ""));
}

export const SESION_CERRADA = "La sesión se ha cerrado. Vuelve a entrar: tus cambios siguen guardados en este navegador.";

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
export async function conectar() {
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
    nube = { yo, clinica: c.id, nombres: {}, visto: {}, leido: null, cola: {}, choques: [], error: null };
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
  const de = mismaCuenta ? nube.nombreClinica ?? "otro equipo" : "otra cuenta";
  const porque = mismaCuenta ? ` y ya no se ${uno ? "puede" : "pueden"} subir desde esta cuenta` : "";
  mostrarAcceso("entrar");
  abrirDialogo(html`<h3>Hay cambios sin subir de ${de}</h3>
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
export function mostrarAcceso(modo, msg = "", datos = {}) {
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
// Al arrancar: con la copia se abre también sin conexión; se enseña cuando conectar() ha comprobado la sesión y la
// clínica.
export function abrirCopiaNube() {
  const copiaNube = leerCopiaNube();
  if (!copiaNube?.yo) return;
  nube = { error: null, sb: null, ...Object.fromEntries(GUARDA.map(k => [k, copiaNube[k]])) };
  nube.choques ??= [];
  ed = copiaNube.editor;
}
export function olvidarNube() {
  nube = null;
  vaciarEditor();
  try { localStorage.removeItem(CLAVE_NUBE); } catch {}
}
