// Núcleo de la PWA de entrenos: sin pantallas, lo usan la app del cliente, el editor de la fisio y los tests.
// Funciona igual en el navegador y en Node (CompressionStream, Response, btoa y crypto son globales en ambos).
// Importa biblioteca.js, que importa este: el ciclo funciona porque ninguno usa al otro al cargarse.
import { zonaDe, esZona, esBase, deBase, conBase } from "./biblioteca.js?v=0.3.0";

export const APP = "plan-entreno";
const PREFIJO = "p1.";   // versión del formato del enlace

// Topes del editor (decisión de Basti, 2026-11-18): que el enlace no crezca sin control.
// ejercicios: por día; pautas: por plan; pauta: caracteres de su texto. Con todo lleno, el enlace cifrado cabe con un 13 %
// de margen en lo que guarda Supabase (Basti, 2026-12-08: 30 ejercicios, pautas de 1000 y notas de 280).
export const TOPES = { nombre: 40, nota: 280, dias: 7, ejercicios: 30, series: 10, pautas: 15, pauta: 1000 };

// Descanso entre series si la fisio no pone otro (Basti, 2026-11-18: campo `des` por ejercicio).
export const DESCANSO = 60;

/* Formato del plan (v1)
   { v: 1, id, cli, rev, fecha: "AAAA-MM-DD", revisar?, nota?,
     pautas: [{ t, x }],
     fichas: { [idEjercicio]: { n, reg: "srp" | "t" | "chk", nota?, vid?, alt?: [idEjercicio] } },
     pesos: { [idEjercicio]: { kg, rev } },
     dias: [{ n, bloques: [{ n, elegir?: true, ej: [{ id, series?, reps?, desc?, des?, esf?, nota? }] }] }] }
   id: el del cliente (fijo para todas sus revisiones). Las fichas y los pesos van una vez por ejercicio.
   desc: duración escrita («8 min»). des: descanso entre series en segundos (sin él, DESCANSO).
   reg: series × reps + peso, tiempo o casilla. pesos[id].rev = revisión en la que la fisio puso ese peso: el editor
   la conserva al revisar si no lo toca. Sin peso = se mantiene el que lleve el cliente.
   Una ficha de base (id b…) sin n ni reg se completa al leerla (completarBase). */

export class ErrorPlan extends Error {}
// Dato de una versión más nueva que la de esta app (hay que actualizarla; no está dañado).
export class ErrorVersion extends ErrorPlan {}

// Versión actual de cada formato. Al subirla, añadir su paso en PASOS_*: pasos[n] convierte de la v n a la n+1.
export const V_PLAN = 1, V_ESTADO = 1, V_EDITOR = 1;
const PASOS_PLAN = {}, PASOS_ESTADO = {}, PASOS_EDITOR = {};
const NUEVA = "cierra y vuelve a abrir la app para actualizarla.";
const MSG_PLAN = `Este plan es de una versión más nueva: ${NUEVA}`;
const MSG_DATOS = `Estos datos son de una versión más nueva: ${NUEVA}`;

const futura = (o, actual, msg) => {
  if (o !== null && typeof o === "object" && o.v > actual) throw new ErrorVersion(msg);
};

// Lleva un objeto a la versión actual aplicando pasos[v] hasta ahí. Si es más nuevo: ErrorVersion. Lo que no tiene
// versión entera (o no es objeto) se deja como está: la validación lo rechaza. No muta.
export function migrar(obj, actual, pasos, msg = MSG_DATOS) {
  futura(obj, actual, msg);
  while (obj !== null && typeof obj === "object" && Number.isInteger(obj.v) && obj.v < actual && pasos[obj.v]) obj = pasos[obj.v](obj);
  return obj;
}

// ---------- Enlace: deflate (zlib, con suma de comprobación) + base64url ----------

const transformar = (bytes, stream) => new Response(new Response(bytes).body.pipeThrough(stream)).bytes();

// A mano porque Uint8Array.toBase64/fromBase64 no están en Node 24 ni en iOS anterior a 18.2.
function aBase64url(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function deBase64url(texto) {
  const s = atob(texto.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(s, c => c.charCodeAt(0));
}

// Codifica lo que recibe el cliente (planDelCliente): se le puede pasar el plan del editor.
export async function aEnlace(plan) {
  const json = new TextEncoder().encode(JSON.stringify(planDelCliente(plan)));
  return PREFIJO + aBase64url(await transformar(json, new CompressionStream("deflate")));
}

const fragmento = texto => { const i = texto.indexOf("#"); return (i >= 0 ? texto.slice(i + 1) : texto).trim(); };

// Acepta el enlace entero, el # o solo lo de después del #. Si está cortado o roto, lanza ErrorPlan (E2).
export async function deEnlace(texto) {
  const frag = fragmento(texto);
  if (!frag.startsWith(PREFIJO)) throw new ErrorPlan("El texto no lleva un plan");
  let plan;
  try {
    const bytes = await transformar(deBase64url(frag.slice(PREFIJO.length)), new DecompressionStream("deflate"));
    plan = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    throw new ErrorPlan("Enlace incompleto");
  }
  plan = migrarPlan(completarBase(plan));
  validarPlan(plan);
  return plan;
}

export const migrarPlan = p => migrar(p, V_PLAN, PASOS_PLAN, MSG_PLAN);
// El estado y el plan que lleva dentro.
export function migrarEstado(e) {
  e = migrar(e, V_ESTADO, PASOS_ESTADO);
  return esObjeto(e) && e.plan ? { ...e, plan: migrarPlan(e.plan) } : e;
}

// Una ficha de base sin nombre o sin registro los toma de la base. Hoy el editor siempre los manda; esto deja la app
// lista para un enlace más corto (solo lo cambiado) cuando ya no queden apps sin ello. No muta.
export function completarBase(plan) {
  if (!esObjeto(plan?.fichas)) return plan;
  const fichas = Object.fromEntries(Object.entries(plan.fichas).map(([id, f]) => {
    const b = deBase(id);
    return [id, b && esObjeto(f) && (f.n === undefined || f.reg === undefined) ? { n: b.n, reg: b.reg, ...f } : f];
  }));
  return { ...plan, fichas };
}

// ---------- Enlace corto (Basti, 2026-11-30): el largo, cifrado en Supabase; la clave solo va en el # ----------
// c1.<id de 10>.<clave de 22>. AES-GCM de 128 bits: una clave nueva por enlace, y el IV delante de lo cifrado.

const CORTO = "c1.";
export const aCorto = (id, clave) => `${CORTO}${id}.${clave}`;

// { id, clave } si el texto es un enlace corto (entero, el # o lo de después), null si no; cortado → ErrorPlan.
export function deCorto(texto) {
  const frag = fragmento(texto);
  if (!frag.startsWith(CORTO)) return null;
  const m = /^c1\.([A-Za-z0-9]{10})\.([A-Za-z0-9_-]{22})$/.exec(frag);
  if (!m) throw new ErrorPlan("Enlace incompleto");
  return { id: m[1], clave: m[2] };
}

export async function cifrar(texto) {
  const clave = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const k = await crypto.subtle.importKey("raw", clave, "AES-GCM", false, ["encrypt"]);
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k, new TextEncoder().encode(texto)));
  const todo = new Uint8Array(iv.length + c.length);
  todo.set(iv);
  todo.set(c, iv.length);
  return { cifrado: aBase64url(todo), clave: aBase64url(clave) };
}

// Clave o cifrado que no casan (enlace mal copiado) → ErrorPlan.
export async function descifrar(cifrado, clave) {
  try {
    const b = deBase64url(cifrado);
    const k = await crypto.subtle.importKey("raw", deBase64url(clave), "AES-GCM", false, ["decrypt"]);
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.subarray(0, 12) }, k, b.subarray(12)));
  } catch {
    throw new ErrorPlan("Enlace incompleto");
  }
}

// ---------- Validación de lo que entra (enlace, archivo, copia, almacenamiento) ----------

export const esObjeto = x => x !== null && typeof x === "object" && !Array.isArray(x);
const tiene = (o, id) => typeof id === "string" && Object.hasOwn(o, id);

export function validarPlan(p) {
  futura(p, V_PLAN, MSG_PLAN);
  const ok = esObjeto(p) && p.v === V_PLAN && typeof p.id === "string" && typeof p.cli === "string" && Number.isInteger(p.rev)
    && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(p.fecha) && esObjeto(p.fichas) && esObjeto(p.pesos) && Array.isArray(p.dias)
    && Array.isArray(p.pautas) && p.pautas.every(x => esObjeto(x) && typeof x.t === "string" && typeof x.x === "string")
    && Object.values(p.fichas).every(f => esObjeto(f) && typeof f.n === "string"
      && (f.alt === undefined || Array.isArray(f.alt) && f.alt.every(a => tiene(p.fichas, a))))
    && Object.entries(p.pesos).every(([id, x]) => tiene(p.fichas, id) && esObjeto(x) && Number.isFinite(x.kg)
      && Number.isInteger(x.rev) && x.rev <= p.rev)
    && p.dias.every(d => typeof d?.n === "string" && Array.isArray(d.bloques) && d.bloques.every(b => Array.isArray(b?.ej)
      && b.ej.every(e => esObjeto(e) && tiene(p.fichas, e.id)
        && (e.des === undefined || Number.isInteger(e.des) && e.des >= 0))));
  if (!ok) throw new ErrorPlan("Plan con formato desconocido");
}

// Registro: fecha AAAA-MM-DD (la usan el historial y el día sugerido) y los números, números (se pintan en las vistas).
const NUMEROS = ["peso", "reps", "series", "tot", "ps", "esf", "min", "seg"];
const registroValido = r => esObjeto(r) && /^\d{4}-\d\d-\d\d$/.test(r.fecha) && typeof r.id === "string"
  && NUMEROS.every(k => r[k] === undefined || Number.isFinite(r[k]));
const propioValido = p => esObjeto(p) && typeof p.n === "string" && REGISTROS.includes(p.reg) && typeof p.o === "string";

export function validarEstado(e) {
  futura(e, V_ESTADO, MSG_DATOS);
  const ok = esObjeto(e) && e.v === V_ESTADO && esObjeto(e.pesos) && esObjeto(e.cambios) && Array.isArray(e.registros)
    && e.registros.every(registroValido)
    && (e.propios === undefined || esObjeto(e.propios) && Object.values(e.propios).every(propioValido))
    && (e.desde === undefined || esObjeto(e.desde) && Object.values(e.desde).every(Number.isInteger));
  if (!ok) throw new ErrorPlan("Copia dañada");
  if (e.plan !== null) validarPlan(e.plan);
}

// ---------- Llegada de un plan ----------

// "primero" (no había) · "nuevo" (C7) · "igual" · "anterior" (E3) · "otro" (es de otro cliente: pedir confirmación).
// Por el icono del iPhone llega siempre el # con el que se instaló: "igual" y "anterior" se ignoran en silencio.
export function comparar(guardado, nuevo) {
  if (!guardado) return "primero";
  if (guardado.id !== nuevo.id) return "otro";
  return nuevo.rev > guardado.rev ? "nuevo" : nuevo.rev === guardado.rev ? "igual" : "anterior";
}

const idsDe = plan => new Set(plan.dias.flatMap(d => d.bloques.flatMap(b => b.ej.map(e => e.id))));

// Pesos que la fisio ha puesto después de la revisión que tiene el cliente (sirve aunque se salte revisiones).
const pesosNuevos = (viejo, nuevo) => Object.entries(nuevo.pesos).filter(([, x]) => x.rev > (viejo?.rev ?? 0));

// Resumen para C7: qué ejercicios entran, cuáles salen y qué pesos cambia la fisio.
export function diferencias(viejo, nuevo) {
  const antes = idsDe(viejo), ahora = idsDe(nuevo), nombre = id => nuevo.fichas[id]?.n ?? viejo.fichas[id]?.n;
  return {
    entran: [...ahora].filter(id => !antes.has(id)).map(nombre),
    salen: [...antes].filter(id => !ahora.has(id)).map(nombre),
    pesos: pesosNuevos(viejo, nuevo).map(([id, x]) => ({ n: nombre(id), peso: x.kg })),
  };
}

// ---------- Estado del cliente ----------

/* { v: 1, plan, pesos: { [id]: kg }, cambios: { [id]: idAlternativa (fijo) },
     registros: [{ fecha, rev, id, dia?, por?, hecho?, peso?, reps?, series?, tot?, ps?, esf?, seg?, nota?, dolor? }], ultimaCopia?,
     nombres?: { [id]: nombre de un ejercicio que ya no está en el plan },
     propios?: { [id "c-…"]: { n, reg, o } }, desde?: { [id]: rev } }
   Un registro por ejercicio y día; "por" = alternativa hecha ese día. El historial se enlaza por id de ejercicio.
   series: hechas; tot: las que tiene ese día, si el cliente las cambió; ps: las de la pauta entonces.
   seg: tiempo hecho (por serie, si tiene series) en los ejercicios de tiempo. propios: ejercicios que el cliente
   escribe para sustituir a uno del plan (Basti, 2026-11-24); o = el del plan, reg = el suyo. Se conservan entre
   planes. desde: revisión desde la que el historial rellena reps y tiempo de un ejercicio cuya pauta cambió.
   (min: campo antiguo sin uso, se sigue aceptando.) */

export function estadoVacio() {
  return { v: 1, plan: null, pesos: {}, cambios: {}, registros: [] };
}

// Plan nuevo: el historial se conserva. Peso nuevo de la fisio = se aplica; si no, se queda el del cliente
// (decisión de Basti, 2026-11-18). Un cambio fijo se olvida si el ejercicio o su alternativa ya no están (un
// ejercicio propio sigue mientras siga el del plan; otro ejercicio de los días, elegido por nombre en C4, mientras los
// dos sigan en los días). hoy (AAAA-MM-DD): los registros de ese día pierden el `por` que el plan nuevo no trae.
export function aplicarPlan(estado, plan, hoy) {
  const pesos = { ...estado.pesos, ...Object.fromEntries(pesosNuevos(estado.plan, plan).map(([id, x]) => [id, x.kg])) };
  const ids = idsDe(plan);
  const cambios = Object.fromEntries(Object.entries(estado.cambios)
    .filter(([id, alt]) => ids.has(id) && (plan.fichas[id].alt?.includes(alt) || ids.has(alt) || estado.propios?.[alt]?.o === id)));
  // Nombres de los ejercicios que salen del plan: el historial (C5) los sigue enseñando.
  const nombres = { ...estado.nombres };
  for (const [id, f] of Object.entries(estado.plan?.fichas ?? {})) if (!plan.fichas[id]) nombres[id] = f.n;
  // Ejercicios cuya pauta (reps o duración) cambia: sus campos arrancan con la pauta nueva, como el peso (Basti,
  // 2026-11-29). desde[id] = revisión a partir de la cual cuenta el historial para rellenarlos.
  const desde = { ...estado.desde };
  if (estado.plan) {
    const antes = pautasDe(estado.plan), ahora = pautasDe(plan);
    for (const [id, p] of ahora) if (antes.get(id) !== p) desde[id] = plan.rev;
  }
  // El `por` de hoy que ya no existe haría reventar la pantalla hasta medianoche: se quita (el de otros días, no).
  const registros = estado.registros.map(r => r.fecha === hoy && r.por && !plan.fichas[r.por] && !estado.propios?.[r.por]
    ? Object.fromEntries(Object.entries(r).filter(([k]) => k !== "por")) : r);
  return { ...estado, plan, pesos, cambios, nombres, desde, registros };
}

// Pauta de cada ejercicio del plan (reps y duración de todas sus apariciones), comparable como texto.
function pautasDe(plan) {
  const m = new Map();
  for (const e of plan.dias.flatMap(d => d.bloques.flatMap(b => b.ej)))
    m.set(e.id, (m.has(e.id) ? m.get(e.id) + "|" : "") + JSON.stringify([e.reps ?? null, e.desc ?? null]));
  return m;
}

// Solo con plan: la app no deja registrar sin él.
export function registrar(estado, fecha, entrada) {
  const r = { fecha, rev: estado.plan.rev, ...entrada };
  const registros = [...estado.registros.filter(x => !(x.fecha === fecha && x.id === r.id)), r];
  const pesos = r.peso != null ? { ...estado.pesos, [r.por ?? r.id]: r.peso } : estado.pesos;   // con alternativa, el peso es suyo
  return { ...estado, registros, pesos };
}

// Registro que cuenta como entrenado: el historial, las sesiones y la tabla CSV usan el mismo criterio.
export const cuenta = r => r.series || r.hecho || r.dolor;

// Número con coma decimal («12,5»).
export const coma = n => String(n).replace(".", ",");

// Tiempo de partida de un ejercicio de tiempo, en segundos: lo menos de la pauta («8-12 min» → 480, «20-30 s» → 20,
// «1,5 min» → 90); 0 si no lleva tiempo. Lo más lo va subiendo el cliente (progresión, Basti 2026-11-24).
export function tiempoDe(desc) {
  const m = /(\d+(?:[.,]\d+)?)(?:\s*(?:-|–|a)\s*\d+(?:[.,]\d+)?)?\s*(min(?:utos?)?|s(?:eg(?:undos?)?)?)(?![\p{L}\d])/iu.exec(desc ?? "");   // no \b: «10 sólo» no son 10 s
  return m ? Math.round(Number(m[1].replace(",", ".")) * (/^min/i.test(m[2]) ? 60 : 1)) : 0;
}

// Id de un ejercicio propio: el mismo nombre (sin mayúsculas ni acentos) es el mismo ejercicio y sigue su historial.
// "" si el nombre no tiene letras ni números.
export const idPropio = nombre => {
  const s = slug(nombre);
  return s && "c-" + s;
};
// Minúsculas sin acentos, y guiones en lugar de lo demás (sin guiones en los extremos): para ids y nombres de archivo.
export const slug = texto => normal(texto).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// Últimas sesiones de un ejercicio (C4), de la más reciente a la más antigua.
export function historialDe(estado, id, n = 3) {
  return estado.registros.filter(r => r.id === id).sort((a, b) => (a.fecha < b.fecha ? 1 : -1)).slice(0, n);
}

// ---------- Copia y archivo .plan ----------

export function exportarCopia(estado, fecha) {
  return JSON.stringify({ app: APP, tipo: "copia", fecha, estado });
}

// Tabla de entrenos en CSV para Excel o Sheets en español (solo lectura; para restaurar está la copia):
// `;`, coma decimal y BOM UTF-8. Una fila por ejercicio y día (el registro no guarda cada serie).
// nombre(id) da el nombre de un ejercicio. Mismos registros que el historial: los entrenados y los que llevan nota.
// «Revisión del plan»: la que tenía el cliente ese día, para ver dónde cambió la pauta (Basti, 2026-11-30).
export function exportarTabla(estado, nombre) {
  const campo = v => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@]/.test(s)) s = " " + s;   // «-2 kg…» en una nota: que Excel no lo lea como fórmula
    return /[;"\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  const num = n => (n == null ? "" : coma(n));
  const filas = estado.registros.filter(r => cuenta(r) || r.nota)
    .sort((a, b) => a.fecha.localeCompare(b.fecha))   // estable: dentro del día, lo último tocado al final (registrar lo vuelve a poner detrás)
    .map(r => [r.fecha, r.rev, nombre(r.por ?? r.id), r.por ? nombre(r.id) : "", r.series ?? (r.hecho ? "hecho" : ""),
      r.reps, num(r.peso), r.seg, r.esf, r.dolor ? "sí" : "", r.nota]);
  return "﻿" + [["Fecha", "Revisión del plan", "Ejercicio", "En lugar de", "Series", "Reps", "Peso (kg)", "Tiempo (s)", "Esfuerzo", "Me duele", "Nota"], ...filas]
    .map(f => f.map(campo).join(";")).join("\r\n") + "\r\n";
}

export function exportarPlan(plan) {
  return JSON.stringify({ app: APP, tipo: "plan", plan: planDelCliente(plan) });
}

export function exportarEditor(editor, fecha) {
  return JSON.stringify({ app: APP, tipo: "editor", fecha, editor });
}

// Lee un archivo elegido: { tipo: "copia", estado, fecha }, { tipo: "plan", plan } o { tipo: "editor", editor, fecha }.
// tipos: los que acepta quien lo abre (la app: plan y copia; el editor: editor). Uno conocido que no acepta cuenta
// como archivo ajeno; uno desconocido, como dañado o de otra versión. Si no sirve, ErrorPlan (E4).
const TIPOS = ["plan", "copia", "editor"];
export function leerArchivo(texto, tipos = TIPOS) {
  let d;
  try { d = JSON.parse(texto); } catch {}
  const ajeno = TIPOS.includes(d?.tipo) && !tipos.includes(d.tipo);
  if (d?.app !== APP || ajeno) throw new ErrorPlan("No es un archivo de EguneFit");
  if (d.tipo === "plan") { const plan = migrarPlan(completarBase(d.plan)); validarPlan(plan); return { tipo: "plan", plan }; }
  if (d.tipo === "copia") { const estado = migrarEstado(d.estado); validarEstado(estado); return { tipo: "copia", estado, fecha: d.fecha }; }
  if (d.tipo === "editor") { const editor = migrar(d.editor, V_EDITOR, PASOS_EDITOR); validarEditor(editor); return { tipo: "editor", editor, fecha: d.fecha }; }
  throw new ErrorPlan("Copia dañada");
}

// ---------- Editor de la fisio ----------

/* Estado del editor (localStorage "plan-entreno-editor", decisiones de Basti, 2026-11-19)
   { v: 1, sig,                                   // siguiente número de ejercicio: ids e1, e2… nunca reutilizados
     biblioteca: { [id]: { n, zona?, reg, vid?, nota?, alt?: [id], def?: { series?, reps?, des? }, archivada? } },
     pautas: [{ id, t, x }], clientes: [{ id, nom, ape?, cli, alta }],
     planes: [plan v1],                           // generados, congelados con sus fichas: «Reenviar» da el mismo enlace
     borradores: { [idCliente]: borrador }, ultimaCopia? }
   Un borrador es un plan v1 sin fichas ni fecha: generarPlan las pone. Borradores y planes del editor llevan además
   nom, ape? y notas?: { [idEjercicio]: nota general } (Basti, 2026-12-08): ej.nota es la específica del día, y
   solo al cliente le llegan juntas (planDelCliente). cli = nombreCompleto(nom, ape), rehecho al cambiarlos.
   zona: índice en ZONAS (sin ella, «Sin zona»); antes cat, que migrarEditor convierte.
   Un id de base (b1…, biblioteca.js) en biblioteca guarda solo lo cambiado: { n?, vid?, nota?, alt?, def?, oculta? };
   conBase da la biblioteca completa. */

const REGISTROS = ["srp", "t", "chk"];
const opcional = (x, tipo) => x === undefined || typeof x === tipo;

export function editorVacio() {
  return { v: V_EDITOR, sig: 1, biblioteca: {}, pautas: [], clientes: [], planes: [], borradores: {} };
}

export function validarEditor(e) {
  futura(e, V_EDITOR, MSG_DATOS);
  const ok = esObjeto(e) && e.v === V_EDITOR && Number.isInteger(e.sig) && esObjeto(e.biblioteca)
    && Object.entries(e.biblioteca).every(([id, f]) => esObjeto(f) && (esBase(id)
      ? opcional(f.n, "string") && opcional(f.oculta, "boolean") && !("zona" in f) && !("reg" in f)
      : typeof f.n === "string" && REGISTROS.includes(f.reg) && (f.zona === undefined || esZona(f.zona))))
    && Array.isArray(e.pautas) && e.pautas.every(p => typeof p?.t === "string" && typeof p.x === "string")
    && Array.isArray(e.clientes) && e.clientes.every(c => typeof c?.id === "string" && typeof c.cli === "string"
      && opcional(c.nom, "string") && opcional(c.ape, "string"))
    && Array.isArray(e.planes) && esObjeto(e.borradores)
    && Object.values(e.borradores).every(b => esObjeto(b) && typeof b.cli === "string" && Number.isInteger(b.rev)
      && opcional(b.nom, "string") && opcional(b.ape, "string")
      && (b.notas === undefined || esObjeto(b.notas) && Object.values(b.notas).every(x => typeof x === "string"))
      && Array.isArray(b.pautas) && esObjeto(b.pesos) && Array.isArray(b.dias)
      && b.dias.every(d => Array.isArray(d?.bloques) && d.bloques.every(x => Array.isArray(x?.ej))));
  if (!ok) throw new ErrorPlan("Copia del editor dañada");
  e.planes.forEach(validarPlan);
}

// Ficha nueva con el siguiente id del contador, o con `id` si lo da la nube (contador de la clínica: `sig` no cambia).
export function nuevaFicha(editor, ficha, id) {
  const sig = id ? editor.sig : editor.sig + 1;
  id ??= "e" + editor.sig;
  return { editor: { ...editor, sig, biblioteca: { ...editor.biblioteca, [id]: ficha } }, id };
}

// Datos guardados antes de las zonas y los apellidos → formato actual (al cargar o al bajar de la nube). cat → zona:
// las tres que coinciden, directas; Fuerza (u otra), por el nombre en la biblioteca de referencia, y si no, sin zona.
// Cliente o borrador sin nom: nom = cli. Lo que no cambia conserva el mismo objeto. No muta.
const ZONA_DE_CAT = { mov: 8, core: 6, car: 7 };
export function migrarEditor(e) {
  const ficha = f => {
    if (!("cat" in f)) return f;
    const { cat, ...r } = f, z = r.zona ?? ZONA_DE_CAT[cat] ?? zonaDe(r.n);
    return z >= 0 ? { ...r, zona: z } : r;
  };
  const conNom = x => (x.nom === undefined && typeof x.cli === "string" ? { ...x, nom: x.cli } : x);
  return {
    ...e,
    biblioteca: Object.fromEntries(Object.entries(e.biblioteca).map(([id, f]) => [id, ficha(f)])),
    clientes: e.clientes.map(conNom),
    borradores: Object.fromEntries(Object.entries(e.borradores).map(([id, b]) => [id, conNom(b)])),
  };
}

// Nombre completo del cliente («cli»): nombre y apellidos, sin espacios de más en los extremos.
export const nombreCompleto = (nom, ape) => [nom.trim(), ape?.trim()].filter(Boolean).join(" ");

// Borrador o cliente con nombre y apellidos nuevos (apellidos en blanco = sin la clave) y cli rehecho. No muta.
export function cambiarNombre(x, nom, ape) {
  const { ape: _, ...r } = x;
  return { ...r, nom, ...(ape?.trim() && { ape }), cli: nombreCompleto(nom, ape) };
}

// Nombre y apellidos recortados (vienen del formulario de «Nuevo plan»; cambiarNombre los deja como se escriben).
// `pro`: quien lo crea, para que un cliente aún sin plan enviado ya salga en sus «Míos».
export function borradorNuevo(id, nom, ape, pro) {
  return cambiarNombre({ v: 1, id, rev: 1, pautas: [], pesos: {}, dias: [], ...(pro && { pro }) }, nom.trim(), ape?.trim());
}

// El último plan generado de un cliente (el de revisión más alta), o undefined.
export function ultimoPlan(editor, idCliente) {
  return editor.planes.filter(p => p.id === idCliente).reduce((a, p) => (!a || p.rev > a.rev ? p : a), undefined);
}

// «Revisar» y «Volver a editar»: borrador de la revisión siguiente. Los pesos conservan la revisión en que se pusieron;
// nombre y notas siguen separados. Un plan de antes de los apellidos: nom = cli.
// `ultimo`: el último plan del cliente. Si se parte de uno antiguo, la nueva revisión va detrás de la última, con la
// fecha de revisión del último (la del antiguo suele estar vencida), y sus pesos cuentan como nuevos: si no, la app
// (que solo aplica rev mayores) se queda con los del último.
export function revisarDesde(plan, ultimo = plan) {
  const { fichas, fecha, revisar: _, ...resto } = structuredClone(plan);
  const rev = ultimo.rev + 1, antiguo = ultimo.rev > plan.rev;
  const pesos = antiguo ? Object.fromEntries(Object.entries(resto.pesos).map(([id, p]) => [id, { ...p, rev }])) : resto.pesos;
  return { ...resto, pesos, nom: plan.nom ?? plan.cli, rev, ...(ultimo.revisar && { revisar: ultimo.revisar }) };
}

// Quita el borrador de un cliente. No muta; sin borrador devuelve el mismo editor.
export function descartarBorrador(editor, id) {
  if (!editor.borradores[id]) return editor;
  const { [id]: _, ...borradores } = editor.borradores;
  return { ...editor, borradores };
}

// Ids de los clientes de la profesional `pro`: los de planes enviados con su `pro` y los que solo tienen borrador, por
// el del borrador (lo mismo que borra eliminar_mi_cuenta en supabase/esquema.sql).
export const clientesDePro = (editor, pro) => [...editor.clientes.filter(c => c.pro === pro).map(c => c.id),
  ...Object.entries(editor.borradores).filter(([id, b]) => b.pro === pro && !editor.clientes.some(c => c.id === id)).map(([id]) => id)];

// Pasa los clientes `ids` (y sus borradores) a la profesional `pro`. Lo que no cambia conserva el mismo objeto.
export function pasarClientes(editor, ids, pro) {
  const pasa = new Set(ids);
  return { ...editor, clientes: editor.clientes.map(c => (pasa.has(c.id) ? { ...c, pro } : c)),
    borradores: Object.fromEntries(Object.entries(editor.borradores).map(([id, b]) => [id, pasa.has(id) ? { ...b, pro } : b])) };
}

// Borra el cliente con sus planes enviados y su borrador.
export function borrarCliente(editor, id) {
  return { ...descartarBorrador(editor, id), clientes: editor.clientes.filter(c => c.id !== id), planes: editor.planes.filter(p => p.id !== id) };
}

// ¿Es el cliente de este profesional? ver === "todos" lo ve todo; los clientes sin `pro` (de antes) son de todos.
export const esDe = (cliente, uid, ver) => ver === "todos" || !cliente.pro || cliente.pro === uid;

// Peso que pone la fisio: vacío = sin peso (se queda el del cliente); otro valor = cuenta desde esta revisión.
export function fijarPeso(borrador, id, kg) {
  const pesos = { ...borrador.pesos };
  if (kg == null || kg === "") delete pesos[id];
  else if (pesos[id]?.kg !== kg) pesos[id] = { kg, rev: borrador.rev };
  return { ...borrador, pesos };
}

// Mueve un ejercicio del día (bloques: los del día, que cambia) de de = { b, j } a a = { b, j }, su sitio final (ya
// quitado del de origen). Lo usan Ordenar y el arrastre del editor en el móvil.
export function moverEjercicio(bloques, de, a) {
  const [e] = bloques[de.b].ej.splice(de.j, 1);
  bloques[a.b].ej.splice(a.j, 0, e);
  return bloques;
}
// Adónde va con ↑ (d = −1) o ↓ (d = 1): un puesto; en el borde del bloque, al final del anterior o al principio del
// siguiente (Iris). null en los extremos del día.
export function pasoEjercicio(bloques, b, j, d) {
  if (j + d >= 0 && j + d < bloques[b].ej.length) return { b, j: j + d };
  const o = b + d;
  if (o < 0 || o >= bloques.length) return null;
  return { b: o, j: d < 0 ? bloques[o].ej.length : 0 };
}

// Alternativas de una ficha que pueden viajar: existen, no están archivadas y tienen nombre. Lo usan generarPlan y
// la fila de F2, para que el editor enseñe las mismas que recibirá el cliente.
export const alternativas = (bib, f) => (f.alt ?? []).filter(a => tiene(bib, a) && !bib[a].archivada && bib[a].n.trim());

// Id de vídeo de YouTube de un enlace (la app lo usa para el reproductor; el editor, para avisar si no lo es).
export const idYouTube = url => /(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/)([\w-]{11})/.exec(url ?? "")?.[1];

// Enlace de vídeo que se puede abrir: el de YouTube rehecho desde su id, otro solo si es http(s); si no, "".
// El plan puede llegar por un enlace manipulado: un «javascript:» no debe acabar en un href.
export const urlVideo = url => {
  const id = idYouTube(url);
  return id ? `https://www.youtube.com/watch?v=${id}` : /^https?:\/\//i.test(url ?? "") ? url : "";
};

// Lo que viaja de una ficha (la categoría y los valores por defecto se quedan en el editor).
const fichaDelPlan = ({ n, reg, nota, vid }) => ({ n, reg, ...(nota && { nota }), ...(vid && { vid }) });

// Pauta con texto (título o cuerpo): las vacías no cuentan ni viajan.
export const conTexto = p => p.t.trim() || p.x.trim();

// Borrador → plan v1 listo para el enlace. Copia las fichas usadas y sus alternativas no archivadas, quita los
// bloques y días vacíos, las pautas en blanco y los pesos que no se usan. Un día sin nombre va como «Día N» (lo que
// enseña el editor). Fuera de topes o sin ejercicios: ErrorPlan con la lista.
export function generarPlan(editor, borrador, fecha) {
  const bib = conBase(editor.biblioteca);
  if (!borrador.cli?.trim()) throw new ErrorPlan("Falta el nombre del cliente");
  const dias = borrador.dias.map((d, i) => ({ ...d, n: d.n?.trim() || `Día ${i + 1}`, bloques: d.bloques.filter(b => b.ej.length) }))
    .filter(d => d.bloques.length);
  const ids = [...new Set(dias.flatMap(d => d.bloques.flatMap(b => b.ej.map(e => e.id))))];
  if (!ids.length) throw new ErrorPlan("El plan no tiene ejercicios");
  const falta = ids.filter(id => !tiene(bib, id));
  if (falta.length) throw new ErrorPlan("Ejercicios que no están en la biblioteca: " + falta.join(", "));
  if (ids.some(id => !bib[id].n.trim())) throw new ErrorPlan("Hay un ejercicio sin nombre");
  const fichas = {};
  for (const id of ids) {
    const alt = alternativas(bib, bib[id]);
    fichas[id] = { ...fichaDelPlan(bib[id]), ...(alt.length && { alt }) };
    for (const a of alt) fichas[a] ??= fichaDelPlan(bib[a]);   // alternativa: sin alt (si también va en un día, la pone su vuelta)
  }
  const pesos = Object.fromEntries(Object.entries(borrador.pesos).filter(([id]) => fichas[id]));
  const pautas = borrador.pautas.filter(conTexto);
  const { notas: _, pro: __, ...resto } = borrador;   // pro: solo del editor, no viaja al cliente
  const notas = Object.fromEntries(Object.entries(borrador.notas ?? {}).filter(([id, x]) => ids.includes(id) && x.trim()));
  const plan = { ...resto, fecha, pautas, fichas, pesos, dias, ...(Object.keys(notas).length && { notas }) };
  const fuera = fueraDeTopes(plan);
  if (fuera.length) throw new ErrorPlan(fuera.join("\n"));
  validarPlan(plan);
  return plan;
}

// Guarda un plan generado: entra en «Mis planes» (sustituye el de su misma revisión), da de alta o renombra al
// cliente y quita su borrador. Profesional del cliente nuevo (no va en el plan): la de su borrador, o `yo` (uid de la sesión).
export function guardarGenerado(editor, plan, alta, yo) {
  const pro = editor.borradores[plan.id]?.pro ?? yo;
  const planes = [...editor.planes.filter(p => !(p.id === plan.id && p.rev === plan.rev)), plan];
  // El nombre, tal como lo recibe el cliente (cli) y por partes (un plan de antes de los apellidos: nom = cli).
  const nombre = c => { const { ape: _, ...r } = c; return { ...r, nom: plan.nom ?? plan.cli, ...(plan.ape && { ape: plan.ape }), cli: plan.cli }; };
  const existe = editor.clientes.some(c => c.id === plan.id);
  const clientes = existe ? editor.clientes.map(c => (c.id === plan.id ? nombre(c) : c))
    : [...editor.clientes, { ...nombre({ id: plan.id }), alta, ...(pro && { pro }) }];
  const { [plan.id]: _, ...borradores } = editor.borradores;
  return { ...editor, planes, clientes, borradores };
}

export function nuevoId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(6)), b => b.toString(36).padStart(2, "0")).join("");
}

// Puntos de código, no unidades UTF-16: sigue mejor el tamaño del enlace (un emoji compuesto cuenta varios).
export const largo = s => [...(s ?? "")].length;
export const unir = p => p.length > 1 ? `${p.slice(0, -1).join(", ")} y ${p.at(-1)}` : p[0] ?? "";   // «a, b y c»

export const normal = s => s.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase().replace(/\s+/g, " ");

// Aviso de nombre repetido (decisión de Basti): compara sin mayúsculas, acentos ni espacios de más.
export function nombreRepetido(clientes, nombre, idPropio) {
  const buscado = normal(nombre);
  return clientes.some(c => c.id !== idPropio && normal(c.cli) === buscado);
}

// Lo que pasa de los topes, para enseñarlo en el editor. Lista vacía = el plan se puede generar.
export function fueraDeTopes(plan) {
  const f = [];
  if (largo(plan.cli) > TOPES.nombre) f.push(`Nombre de más de ${TOPES.nombre} caracteres`);
  if (largo(plan.nota) > TOPES.nota) f.push(`Nota del plan de más de ${TOPES.nota} caracteres`);
  if (plan.dias.length > TOPES.dias) f.push(`Más de ${TOPES.dias} días`);
  for (const d of plan.dias) {
    const ej = d.bloques.flatMap(b => b.ej);
    if (ej.length > TOPES.ejercicios) f.push(`${d.n}: más de ${TOPES.ejercicios} ejercicios`);
    for (const e of ej) {
      const n = plan.fichas[e.id].n;
      if ((e.series ?? 0) > TOPES.series) f.push(`${d.n}, ${n}: más de ${TOPES.series} series`);
      if (largo(e.nota) > TOPES.nota) f.push(`${d.n}, ${n}: nota de más de ${TOPES.nota} caracteres`);
    }
  }
  for (const fi of Object.values(plan.fichas))
    if (largo(fi.nota) > TOPES.nota) f.push(`Ejercicio «${fi.n}»: nota de más de ${TOPES.nota} caracteres`);
  for (const [id, x] of Object.entries(plan.notas ?? {}))
    if (largo(x) > TOPES.nota) f.push(`${plan.fichas[id]?.n ?? id}: nota general de más de ${TOPES.nota} caracteres`);
  if (plan.pautas.length > TOPES.pautas) f.push(`Más de ${TOPES.pautas} pautas`);
  plan.pautas.forEach((p, i) => {
    if (largo(p.x) > TOPES.pauta) f.push(`${p.t.trim() || `Pauta ${i + 1}`}: texto de más de ${TOPES.pauta} caracteres`);
  });
  return f;
}

// Lo que recibe el cliente (enlace y archivo .plan): sin nombre y apellidos aparte, y con la nota general de cada
// ejercicio delante de la del día, en el mismo recuadro. Un plan que no lleva nada de eso sale igual. No muta.
// Las fichas de base siguen llevando n y reg (/code-review, 2026-12-09): la app instalada con la versión de antes
// abre el primer enlace con su código viejo, que los necesita. Quitarlos cuando todas tengan completarBase.
export function planDelCliente(plan) {
  const { nom, ape, notas, ...resto } = plan;
  if (!notas) return resto;
  const ej = e => {
    const { nota: _, ...r } = e, nota = [notas[e.id], e.nota].filter(x => x?.trim()).join("\n");
    return nota ? { ...r, nota } : r;
  };
  return { ...resto, dias: plan.dias.map(d => ({ ...d, bloques: d.bloques.map(b => ({ ...b, ej: b.ej.map(ej) })) })) };
}
