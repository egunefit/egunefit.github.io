// Enlace del plan: deflate (zlib, con suma de comprobación) + base64url, detrás del #. Sin pantallas: funciona igual
// en el navegador y en Node (CompressionStream, Response y btoa son globales en ambos).
import { ErrorPlan, migrarPlan, completarBase, validarPlan, esObjeto, exigirIds, idsDePlan, exigirTipos, tiposDePlan } from "./formato.js?v=0.9.3";
import { deBase } from "./biblioteca.js?v=0.9.3";

const PREFIJO = "p1.";   // versión del formato del enlace

const transformar = (bytes, stream) => new Response(new Response(bytes).body.pipeThrough(stream)).bytes();

// A mano porque Uint8Array.toBase64/fromBase64 no están en Node 24 ni en iOS anterior a 18.2.
export function aBase64url(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function deBase64url(texto) {
  const s = atob(texto.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(s, c => c.charCodeAt(0));
}

// Codifica lo que recibe el móvil (planParaEnviar): se le puede pasar el plan del editor.
export async function aEnlace(plan, opciones) {
  const json = new TextEncoder().encode(JSON.stringify(planParaEnviar(plan, opciones)));
  return PREFIJO + aBase64url(await transformar(json, new CompressionStream("deflate")));
}

// Lo de después del # (o el texto entero si no lo lleva), sin espacios en los extremos.
export const fragmento = texto => { const i = texto.indexOf("#"); return (i >= 0 ? texto.slice(i + 1) : texto).trim(); };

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
  exigirIds(idsDePlan(plan), "Enlace incompleto");
  exigirTipos(tiposDePlan(plan), "Enlace incompleto");
  return plan;
}

// Lo que recibe quien entrena (enlace y archivo .plan): sin nombre y apellidos aparte, y con la nota general de cada
// ejercicio delante de la del día, en el mismo recuadro. Un plan que no lleva nada de eso sale igual. No muta.
// Las fichas de base van sin reg ni n (la app los completa con completarBase; n solo si es un nombre propio), salvo
// con completo: otras apps que usan este núcleo los mandan porque una app instalada con una versión anterior abre el
// primer enlace con su código viejo, que los necesita (ADR 0052, 0078).
export function planParaEnviar(plan, { completo = false } = {}) {
  const { nom, ape, notas, ...resto } = plan;
  if (!completo && esObjeto(resto.fichas)) resto.fichas = sinBase(resto.fichas);
  if (!notas) return resto;
  const ej = e => {
    const { nota: _, ...r } = e, nota = [notas[e.id], e.nota].filter(x => x?.trim()).join("\n");
    return nota ? { ...r, nota } : r;
  };
  return { ...resto, dias: plan.dias.map(d => ({ ...d, bloques: d.bloques.map(b => ({ ...b, ej: b.ej.map(ej) })) })) };
}

// Si los dos planes dicen lo mismo a quien entrena, aunque uno haya pasado por el enlace y el otro no: sin contar la
// revisión, la fecha ni la revisión de los pesos, y sin depender del orden de las claves.
export const mismoPlan = (a, b) => contenido(a) === contenido(b);
function contenido(plan) {
  const { rev, fecha, ...p } = completarBase(planParaEnviar(plan));
  const pesos = Object.fromEntries(Object.entries(p.pesos).map(([id, x]) => [id, x.kg]));
  return JSON.stringify({ ...p, pesos }, (_, x) => (esObjeto(x) ? Object.fromEntries(Object.entries(x).sort(([m], [n]) => (m < n ? -1 : 1))) : x));
}

function sinBase(fichas) {
  return Object.fromEntries(Object.entries(fichas).map(([id, f]) => {
    const b = deBase(id);
    if (!b || !esObjeto(f)) return [id, f];
    const { n, reg: _, ...r } = f;
    return [id, n === undefined || n === b.n ? r : { n, ...r }];
  }));
}
