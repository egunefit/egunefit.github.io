// Núcleo de la PWA de entrenos: sin pantallas, lo usan la app del cliente, el editor de la fisio y los tests.
// Funciona igual en el navegador y en Node (CompressionStream, Response, btoa y crypto son globales en ambos).

export const APP = "plan-entreno";
const PREFIJO = "p1.";   // versión del formato del enlace

// Topes del editor (decisión de Basti, 2026-11-18): que el enlace no crezca sin control.
export const TOPES = { nombre: 40, nota: 280, dias: 7, ejercicios: 25, series: 10 };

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
   la conserva al revisar si no lo toca. Sin peso = se mantiene el que lleve el cliente. */

export class ErrorPlan extends Error {}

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

export async function aEnlace(plan) {
  const json = new TextEncoder().encode(JSON.stringify(plan));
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
  validarPlan(plan);
  return plan;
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

const esObjeto = x => x !== null && typeof x === "object" && !Array.isArray(x);
const tiene = (o, id) => typeof id === "string" && Object.hasOwn(o, id);

export function validarPlan(p) {
  const ok = esObjeto(p) && p.v === 1 && typeof p.id === "string" && typeof p.cli === "string" && Number.isInteger(p.rev)
    && typeof p.fecha === "string" && esObjeto(p.fichas) && esObjeto(p.pesos) && Array.isArray(p.dias)
    && Object.values(p.fichas).every(f => esObjeto(f) && typeof f.n === "string"
      && (f.alt === undefined || Array.isArray(f.alt) && f.alt.every(a => tiene(p.fichas, a))))
    && Object.entries(p.pesos).every(([id, x]) => tiene(p.fichas, id) && esObjeto(x) && Number.isFinite(x.kg)
      && Number.isInteger(x.rev) && x.rev <= p.rev)
    && p.dias.every(d => Array.isArray(d?.bloques) && d.bloques.every(b => Array.isArray(b?.ej)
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
  const ok = esObjeto(e) && e.v === 1 && esObjeto(e.pesos) && esObjeto(e.cambios) && Array.isArray(e.registros)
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
// ejercicio propio sigue mientras siga el del plan).
export function aplicarPlan(estado, plan) {
  const pesos = { ...estado.pesos, ...Object.fromEntries(pesosNuevos(estado.plan, plan).map(([id, x]) => [id, x.kg])) };
  const ids = idsDe(plan);
  const cambios = Object.fromEntries(Object.entries(estado.cambios)
    .filter(([id, alt]) => ids.has(id) && (plan.fichas[id].alt?.includes(alt) || estado.propios?.[alt]?.o === id)));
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
  return { ...estado, plan, pesos, cambios, nombres, desde };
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
  const m = /(\d+(?:[.,]\d+)?)(?:\s*(?:-|–|a)\s*\d+(?:[.,]\d+)?)?\s*(min(?:utos?)?|s(?:eg(?:undos?)?)?)\b/i.exec(desc ?? "");
  return m ? Math.round(Number(m[1].replace(",", ".")) * (/^min/i.test(m[2]) ? 60 : 1)) : 0;
}

// Id de un ejercicio propio: el mismo nombre (sin mayúsculas ni acentos) es el mismo ejercicio y sigue su historial.
// "" si el nombre no tiene letras ni números.
export const idPropio = nombre => {
  const s = normal(nombre).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return s && "c-" + s;
};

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
  return JSON.stringify({ app: APP, tipo: "plan", plan });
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
  if (d.tipo === "plan") { validarPlan(d.plan); return { tipo: "plan", plan: d.plan }; }
  if (d.tipo === "copia") { validarEstado(d.estado); return { tipo: "copia", estado: d.estado, fecha: d.fecha }; }
  if (d.tipo === "editor") { validarEditor(d.editor); return { tipo: "editor", editor: d.editor, fecha: d.fecha }; }
  throw new ErrorPlan("Copia dañada");
}

// ---------- Editor de la fisio ----------

/* Estado del editor (localStorage "plan-entreno-editor", decisiones de Basti, 2026-11-19)
   { v: 1, sig,                                   // siguiente número de ejercicio: ids e1, e2… nunca reutilizados
     biblioteca: { [id]: { n, cat?, reg, vid?, nota?, alt?: [id], def?: { series?, reps?, des? }, archivada? } },
     pautas: [{ id, t, x }], clientes: [{ id, cli, alta }],
     planes: [plan v1],                           // generados, congelados con sus fichas: «Reenviar» da el mismo enlace
     borradores: { [idCliente]: borrador }, ultimaCopia? }
   Un borrador es un plan v1 sin fichas ni fecha: generarPlan las pone. */

const REGISTROS = ["srp", "t", "chk"];

export function editorVacio() {
  return { v: 1, sig: 1, biblioteca: {}, pautas: [], clientes: [], planes: [], borradores: {} };
}

export function validarEditor(e) {
  const ok = esObjeto(e) && e.v === 1 && Number.isInteger(e.sig) && esObjeto(e.biblioteca)
    && Object.values(e.biblioteca).every(f => esObjeto(f) && typeof f.n === "string" && REGISTROS.includes(f.reg))
    && Array.isArray(e.pautas) && e.pautas.every(p => typeof p?.t === "string" && typeof p.x === "string")
    && Array.isArray(e.clientes) && e.clientes.every(c => typeof c?.id === "string" && typeof c.cli === "string")
    && Array.isArray(e.planes) && esObjeto(e.borradores)
    && Object.values(e.borradores).every(b => esObjeto(b) && typeof b.cli === "string" && Number.isInteger(b.rev)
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

export function borradorNuevo(id, cli) {
  return { v: 1, id, cli, rev: 1, pautas: [], pesos: {}, dias: [] };
}

// El último plan generado de un cliente (el de revisión más alta), o undefined.
export function ultimoPlan(editor, idCliente) {
  return editor.planes.filter(p => p.id === idCliente).reduce((a, p) => (!a || p.rev > a.rev ? p : a), undefined);
}

// «Revisar» y «Volver a editar»: borrador de la revisión siguiente. Los pesos conservan la revisión en que se pusieron.
export function revisarDesde(plan) {
  const { fichas, fecha, ...resto } = structuredClone(plan);
  return { ...resto, rev: plan.rev + 1 };
}

// Peso que pone la fisio: vacío = sin peso (se queda el del cliente); otro valor = cuenta desde esta revisión.
export function fijarPeso(borrador, id, kg) {
  const pesos = { ...borrador.pesos };
  if (kg == null || kg === "") delete pesos[id];
  else if (pesos[id]?.kg !== kg) pesos[id] = { kg, rev: borrador.rev };
  return { ...borrador, pesos };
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

// Borrador → plan v1 listo para el enlace. Copia las fichas usadas y sus alternativas no archivadas, quita los
// bloques y días vacíos, las pautas en blanco y los pesos que no se usan. Un día sin nombre va como «Día N» (lo que
// enseña el editor). Fuera de topes o sin ejercicios: ErrorPlan con la lista.
export function generarPlan(editor, borrador, fecha) {
  const bib = editor.biblioteca;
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
  const pautas = borrador.pautas.filter(p => p.t.trim() || p.x.trim());
  const plan = { ...borrador, fecha, pautas, fichas, pesos, dias };
  const fuera = fueraDeTopes(plan);
  if (fuera.length) throw new ErrorPlan(fuera.join("\n"));
  validarPlan(plan);
  return plan;
}

// Guarda un plan generado: entra en «Mis planes» (sustituye el de su misma revisión), da de alta o renombra al
// cliente y quita su borrador.
export function guardarGenerado(editor, plan, alta) {
  const planes = [...editor.planes.filter(p => !(p.id === plan.id && p.rev === plan.rev)), plan];
  const existe = editor.clientes.some(c => c.id === plan.id);
  const clientes = existe ? editor.clientes.map(c => (c.id === plan.id ? { ...c, cli: plan.cli } : c))
    : [...editor.clientes, { id: plan.id, cli: plan.cli, alta }];
  const { [plan.id]: _, ...borradores } = editor.borradores;
  return { ...editor, planes, clientes, borradores };
}

export function nuevoId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(6)), b => b.toString(36).padStart(2, "0")).join("");
}

// Puntos de código, no unidades UTF-16: sigue mejor el tamaño del enlace (un emoji compuesto cuenta varios).
export const largo = s => [...(s ?? "")].length;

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
  return f;
}
