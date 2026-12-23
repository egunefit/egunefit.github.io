// Enlace corto (Basti, 2026-11-30): el largo, cifrado en Supabase; la clave solo va en el #. Lo usan la app (abrir)
// y el editor (generar). Sin pantallas: funciona igual en el navegador y en Node (crypto es global en ambos).
// c1.<id de 10>.<clave de 22>. AES-GCM de 128 bits: una clave nueva por enlace, y el IV delante de lo cifrado.
import { ErrorPlan } from "../libre/nucleo/formato.js?v=0.5.0";
import { aBase64url, deBase64url, fragmento } from "../libre/nucleo/enlace.js?v=0.5.0";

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
