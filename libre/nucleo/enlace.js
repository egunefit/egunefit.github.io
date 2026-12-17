// Enlace del plan: deflate (zlib, con suma de comprobación) + base64url, detrás del #. Sin pantallas: funciona igual
// en el navegador y en Node (CompressionStream, Response y btoa son globales en ambos).
import { ErrorPlan, migrarPlan, completarBase, validarPlan } from "./formato.js?v=0.4.0";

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

// Codifica lo que recibe el cliente (planDelCliente): se le puede pasar el plan del editor.
export async function aEnlace(plan) {
  const json = new TextEncoder().encode(JSON.stringify(planDelCliente(plan)));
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
  return plan;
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
