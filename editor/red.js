// Lo que habla con Supabase: tabla `datos` y funciones de supabase/esquema.sql. `sb` es el cliente de supabase-js
// (en el navegador, el de vendor/supabase.js). Cada función lanza el error de Supabase si falla (sin conexión, sesión
// caducada, regla que no deja); qué hacer con él lo decide el editor. La lógica sin red está en nube.js.
import { clave } from "./nube.js?v=0.6.2";

const POR_PAGINA = 1000;   // lo más que devuelve Supabase en una consulta

const comprobar = ({ data, error }) => { if (error) throw error; return data; };

// La clínica de la fisio (la primera en la que entró) o null si aún no es de ninguna.
export async function clinicaDe(sb, yo) {
  const filas = comprobar(await sb.from("miembros").select("clinica_id, rol, clinicas(nombre)")
    .eq("usuario", yo).order("alta").limit(1));
  return filas[0] ? { id: filas[0].clinica_id, nombre: filas[0].clinicas.nombre, rol: filas[0].rol } : null;
}

// Nombres de las fisios: { usuario: nombre }, de la lista de `miembros` o pidiéndola.
export const nombresDeMiembros = ms => Object.fromEntries(ms.map(m => [m.usuario, m.nombre]));
export const nombresDe = async (sb, clinica) => nombresDeMiembros(await miembros(sb, clinica));

// Filas de la clínica cambiadas después de `desde` (todas si es null), por orden de creación.
// Las páginas siguen a la última fila (cambiado, tipo, id), no un desplazamiento: una fila que cambia mientras se
// pide pasa al final, sin correr las demás (con desplazamiento, la siguiente página se saltaría una).
export async function traer(sb, clinica, desde) {
  const filas = [];
  for (let ultima = null; ;) {
    let q = sb.from("datos").select("tipo, id, datos, borrado, cambiado, cambiado_por, creado").eq("clinica_id", clinica);
    if (desde) q = q.gt("cambiado", desde);
    if (ultima) {
      const [c, t, i] = [ultima.cambiado, ultima.tipo, ultima.id].map(x => `"${x}"`);
      q = q.or(`cambiado.gt.${c},and(cambiado.eq.${c},tipo.gt.${t}),and(cambiado.eq.${c},tipo.eq.${t},id.gt.${i})`);
    }
    const pagina = comprobar(await q.order("cambiado").order("tipo").order("id").limit(POR_PAGINA));
    filas.push(...pagina);
    if (pagina.length < POR_PAGINA) break;
    ultima = pagina.at(-1);
  }
  const cmp = (x, y) => (x < y ? -1 : x > y ? 1 : 0);
  return filas.sort((a, b) => cmp(a.creado, b.creado) || cmp(a.tipo, b.tipo) || cmp(a.id, b.id))
    .map(({ creado, ...f }) => f);
}

// Sube filas de la cola ({ tipo, id, datos } o { tipo, id, borrado }) solo si nadie las ha cambiado desde lo `visto`
// ({ "tipo:id": cambiado }), en una llamada. Devuelve { hechas: [{ tipo, id, cambiado }], rechazadas }: las
// rechazadas son la fila de la base ({ tipo, id, datos, borrado, cambiado, cambiado_por }), como las de `traer`.
// Borrar marca la fila (no la quita): un plan ya enviado se puede seguir reenviando y los ids no se reutilizan.
// De LOTE en LOTE filas por llamada (subir_filas acepta como mucho 1000).
export const LOTE = 500;
export async function subir(sb, clinica, filas, visto) {
  const antes = f => visto[clave(f)] ?? null;
  const subir = filas.map(f => f.borrado
    ? { tipo: f.tipo, id: f.id, borrado: true, antes: antes(f) }
    : { tipo: f.tipo, id: f.id, datos: f.datos, antes: antes(f) });
  const r = [];
  for (let i = 0; i < subir.length; i += LOTE)
    r.push(...comprobar(await sb.rpc("subir_filas", { c: clinica, filas: subir.slice(i, i + LOTE) })));
  return {
    hechas: r.filter(f => f.ok).map(({ tipo, id, cambiado }) => ({ tipo, id, cambiado })),
    // Sin id, la fila ya no estaba en la base (p. ej., equipo borrado entretanto): no hay nada que recibir.
    rechazadas: r.filter(f => !f.ok && f.id != null).map(({ ok, ...f }) => f),
  };
}

// Ids de `n` fichas nuevas de una vez (e<primero>…e<primero+n-1>), en una sola llamada.
export async function reservarFichas(sb, clinica, n) {
  if (!n) return [];
  const primero = comprobar(await sb.rpc("reservar_fichas", { c: clinica, n }));
  return Array.from({ length: n }, (_, i) => "e" + (primero + i));
}

// Guarda un enlace cifrado (app/corto.js, cifrar) del cliente y devuelve su id para el enlace corto. Borrar el cliente
// borra sus enlaces.
export async function guardarEnlace(sb, clinica, cifrado, cliente) {
  return comprobar(await sb.rpc("guardar_enlace", { c: clinica, cif: cifrado, cli: cliente }));
}

// ---------- Clínica: compañeras y códigos de invitación ----------

// Entrar en una clínica con un código (lo gasta). Devuelve el id de la clínica.
export async function unirme(sb, codigo, nombre) {
  return comprobar(await sb.rpc("unirme", { cod: codigo, nom: nombre }));
}

// Fisios de la clínica por orden de alta: [{ usuario, nombre, rol, alta }].
export async function miembros(sb, clinica) {
  return comprobar(await sb.from("miembros").select("usuario, nombre, rol, alta").eq("clinica_id", clinica).order("alta"));
}

// Códigos sin usar de la clínica (solo los ve la admin; a las demás, []): [{ codigo, caduca }].
export async function codigos(sb, clinica) {
  return comprobar(await sb.from("invitaciones").select("codigo, caduca").eq("clinica_id", clinica).order("caduca"));
}

// Código nuevo para una compañera (solo la admin).
export async function invitar(sb, clinica) {
  return comprobar(await sb.rpc("invitar", { c: clinica }));
}

// Anular un código (solo la admin). Las reglas no dan error si no dejan: no borran nada, y entonces se lanza un error.
const borrada = filas => { if (!comprobar(filas).length) throw new Error("No se ha borrado nada"); };
export async function anular(sb, codigo) {
  borrada(await sb.from("invitaciones").delete().eq("codigo", codigo).select("codigo"));
}
// Quitar a una compañera (solo la admin): sus clientes y borradores quedan sin asignar. Si ya no estaba, code EG005.
export async function quitar(sb, clinica, usuario) {
  comprobar(await sb.rpc("quitar", { c: clinica, u: usuario }));
}

// Hacer admin a alguien del equipo (solo la admin; migración 006). Si ya no estaba, code EG005.
export async function hacerAdmin(sb, clinica, usuario) {
  comprobar(await sb.rpc("hacer_admin", { c: clinica, u: usuario }));
}

// Borra la cuenta de quien ha entrado, con sus clientes (y su equipo, si está sola). Única admin con más personas:
// error con code EG002, sin borrar nada.
export async function eliminarMiCuenta(sb) {
  comprobar(await sb.rpc("eliminar_mi_cuenta"));
}
