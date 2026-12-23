// Formato del plan y del estado del cliente: versiones, migración y validación de lo que entra (enlace, archivo,
// copia, almacenamiento). Sin pantallas: funciona igual en el navegador y en Node.
import { deBase } from "./biblioteca.js?v=0.5.0";
import { esFecha } from "../comun/fechas.js?v=0.5.0";

// Topes del editor (decisión de Basti, 2026-11-18): que el enlace no crezca sin control.
// ejercicios: por día; pautas: por plan; pauta: caracteres de su texto. Con todo lleno, el enlace cifrado cabe con un 13 %
// de margen en lo que guarda Supabase (Basti, 2026-12-08: 30 ejercicios, pautas de 1000 y notas de 280).
export const TOPES = { nombre: 40, nota: 280, dias: 7, ejercicios: 30, series: 10, pautas: 15, pauta: 1000 };

// Descanso entre series si la fisio no pone otro (Basti, 2026-11-18: campo `des` por ejercicio).
export const DESCANSO = 60;

// Cómo se registra un ejercicio: series × reps + peso, tiempo o casilla.
export const REGISTROS = ["srp", "t", "chk"];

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
export const V_PLAN = 1, V_ESTADO = 1;
const PASOS_PLAN = {}, PASOS_ESTADO = {};
const NUEVA = "cierra y vuelve a abrir la app para actualizarla.";
const MSG_PLAN = `Este plan es de una versión más nueva: ${NUEVA}`;
const MSG_DATOS = `Estos datos son de una versión más nueva: ${NUEVA}`;

// Si el objeto es de una versión más nueva que `actual`: ErrorVersion.
export const futura = (o, actual, msg = MSG_DATOS) => {
  if (o !== null && typeof o === "object" && o.v > actual) throw new ErrorVersion(msg);
};

// Lleva un objeto a la versión actual aplicando pasos[v] hasta ahí. Si es más nuevo: ErrorVersion. Lo que no tiene
// versión entera (o no es objeto) se deja como está: la validación lo rechaza. No muta.
export function migrar(obj, actual, pasos, msg = MSG_DATOS) {
  futura(obj, actual, msg);
  while (obj !== null && typeof obj === "object" && Number.isInteger(obj.v) && obj.v < actual && pasos[obj.v]) obj = pasos[obj.v](obj);
  return obj;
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

// ---------- Validación ----------

export const esObjeto = x => x !== null && typeof x === "object" && !Array.isArray(x);
export const tiene = (o, id) => typeof id === "string" && Object.hasOwn(o, id);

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
const registroValido = r => esObjeto(r) && esFecha(r.fecha) && typeof r.id === "string"
  && NUMEROS.every(k => r[k] === undefined || Number.isFinite(r[k]));
const propioValido = p => esObjeto(p) && typeof p.n === "string" && REGISTROS.includes(p.reg) && typeof p.o === "string";

// Estado del cliente (formato en estado.js).
export function validarEstado(e) {
  futura(e, V_ESTADO, MSG_DATOS);
  const ok = esObjeto(e) && e.v === V_ESTADO && esObjeto(e.pesos) && esObjeto(e.cambios) && Array.isArray(e.registros)
    && e.registros.every(registroValido)
    && (e.propios === undefined || esObjeto(e.propios) && Object.values(e.propios).every(propioValido))
    && (e.desde === undefined || esObjeto(e.desde) && Object.values(e.desde).every(Number.isInteger));
  if (!ok) throw new ErrorPlan("Copia dañada");
  if (e.plan !== null) validarPlan(e.plan);
}

// ---------- Ids de lo que llega de fuera ----------
// Los ids acaban en atributos, selectores y claves de objetos. Se miran solo al leer un enlace o un archivo, después de
// validar: en validar* no, que sirven también para lo ya guardado y dejarían a un cliente sin su historial.

const RESERVADOS = ["prototype", ...Object.getOwnPropertyNames(Object.prototype)];   // toString, __proto__…
const idBueno = id => typeof id === "string" && /^[A-Za-z0-9_-]+$/.test(id) && !RESERVADOS.includes(id);
// Un id opcional que falta (undefined o null) no cuenta.
export function exigirIds(ids, msg) {
  if (!ids.every(id => id == null || idBueno(id))) throw new ErrorPlan(msg);
}

// Los campos opcionales pueden faltar o no ser lo que toca: entonces no tienen ids.
const claves = o => (esObjeto(o) ? Object.keys(o) : []);
const valores = o => (esObjeto(o) ? Object.values(o) : []);
export const idsDeFichas = fichas => [...claves(fichas), ...valores(fichas).flatMap(f => (Array.isArray(f?.alt) ? f.alt : []))];
// De un plan o de un borrador (sin fichas).
export const idsDePlan = p => [p.id, ...idsDeFichas(p.fichas), ...claves(p.pesos), ...claves(p.notas),
  ...p.dias.flatMap(d => d.bloques.flatMap(b => b.ej.map(e => e?.id)))];
export const idsDeRegistros = (registros, nombres) => [...registros.flatMap(r => [r.id, r.por]), ...claves(nombres)];
export const idsDeEstado = e => [...(e.plan ? idsDePlan(e.plan) : []), ...claves(e.pesos), ...claves(e.cambios),
  ...valores(e.cambios), ...claves(e.propios), ...valores(e.propios).map(p => p.o), ...claves(e.desde),
  ...idsDeRegistros(e.registros, e.nombres)];

// ---------- Tipos de lo que llega de fuera ----------
// Lo que validar* no mira y rompería una pantalla. Como los ids: solo al leer un enlace o un archivo, después de validar.
// Un campo opcional que falta (undefined o null) vale.

const MAX_SERIES = 100;   // la app pinta un botón por serie; de sobra: al generar, TOPES.series
const texto = x => x == null || typeof x === "string";
const numero = x => x == null || Number.isFinite(x);   // en un archivo, 1e999 se lee como Infinity
const textos = (o, campos) => campos.every(k => texto(o[k]));
// Reps o duración con un número que la app no puede contar ni pintar («Infinity:NaN min»). Al generar, fueraDeTopes.
export const numeroLargo = x => /\d{10}/.test(x ?? "");
// Ejercicio de un día o valores por defecto de una ficha (def).
const ejBueno = e => esObjeto(e) && textos(e, ["reps", "desc", "nota"]) && [e.series, e.esf, e.des].every(numero);
const cabecera = p => textos(p, ["nom", "ape", "nota"]) && valores(p.notas).every(texto);

export const conNumeroLargo = p => p.dias.some(d => d.bloques.some(b => b.ej.some(e => numeroLargo(e.reps) || numeroLargo(e.desc))));

// Plan ya generado dentro de una copia del editor: puede llevar un número largo (antes no se avisaba al generar) y no
// puede invalidar la copia entera. Los que abre la app (tiposDePlan), no.
export const tiposDePlanGuardado = p => cabecera(p)
  && valores(p.fichas).every(f => textos(f, ["nota", "vid"]) && REGISTROS.includes(f.reg))
  && p.dias.every(d => d.bloques.every(b => typeof b.n === "string"
    && b.ej.every(e => ejBueno(e) && (e.series == null || Number.isInteger(e.series) && e.series <= MAX_SERIES))));
export const tiposDePlan = p => tiposDePlanGuardado(p) && !conNumeroLargo(p);
// Sin topes de series, reps ni duración: el editor deja escribir cualquiera (avisa al generar), y una errata no puede
// invalidar la copia.
export const tiposDeBorrador = b => cabecera(b)
  && b.pautas.every(p => typeof p?.t === "string" && typeof p.x === "string")
  && valores(b.pesos).every(p => Number.isFinite(p?.kg))
  && b.dias.every(d => texto(d.n) && d.bloques.every(x => texto(x.n) && x.ej.every(ejBueno)));
export const tiposDeFichas = fichas => valores(fichas).every(f => textos(f, ["n", "nota", "vid"])
  && (f.alt == null || Array.isArray(f.alt)) && (f.def == null || ejBueno(f.def)));

// Historial del cliente (copia del móvil e historial importado en el editor de Libre). tot: series de un ejercicio en
// un día, un círculo por cada una (la app deja TOPES.series). Fechas: el historial pinta una celda por día desde la primera.
const DESDE = "2000-01-01";
export const tiposDeRegistros = (registros, nombres) => valores(nombres).every(texto)
  && registros.every(r => registroValido(r) && r.fecha >= DESDE && textos(r, ["nota", "dia"]) && !(r.tot > MAX_SERIES));
export const tiposDeEstado = e => (!e.plan || tiposDePlan(e.plan)) && valores(e.pesos).every(numero)
  && tiposDeRegistros(e.registros, e.nombres);

export function exigirTipos(buenos, msg) {
  if (!buenos) throw new ErrorPlan(msg);
}
