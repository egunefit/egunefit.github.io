// Formato del plan y del estado del cliente: versiones, migración y validación de lo que entra (enlace, archivo,
// copia, almacenamiento). Sin pantallas: funciona igual en el navegador y en Node.
import { deBase } from "./biblioteca.js?v=0.4.0";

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
const registroValido = r => esObjeto(r) && /^\d{4}-\d\d-\d\d$/.test(r.fecha) && typeof r.id === "string"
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
