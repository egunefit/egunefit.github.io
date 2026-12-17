// Datos del editor de la fisio (Pro): su formato, clientes y borradores. Sin pantallas: lo usan el editor, la nube,
// supabase/ y los tests.
import { ErrorPlan, REGISTROS, futura, migrar, esObjeto, validarPlan } from "../libre/nucleo/formato.js?v=0.4.0";
import { APP, leerArchivo } from "../libre/nucleo/archivo.js?v=0.4.0";
import { zonaDe, esZona, esBase } from "../libre/nucleo/biblioteca.js?v=0.4.0";
import { cambiarNombre } from "../libre/nucleo/edicion.js?v=0.4.0";
import { normal } from "../libre/comun/texto.js?v=0.4.0";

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

// Versión actual del formato. Al subirla, añadir su paso en PASOS_EDITOR: pasos[n] convierte de la v n a la n+1.
export const V_EDITOR = 1;
const PASOS_EDITOR = {};

const opcional = (x, tipo) => x === undefined || typeof x === tipo;

export function editorVacio() {
  return { v: V_EDITOR, sig: 1, biblioteca: {}, pautas: [], clientes: [], planes: [], borradores: {} };
}

export function validarEditor(e) {
  futura(e, V_EDITOR);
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

// ---------- Copia del editor ----------

export function exportarEditor(editor, fecha) {
  return JSON.stringify({ app: APP, tipo: "editor", fecha, editor });
}

// Lee la copia del editor: { tipo: "editor", editor, fecha }. Otro archivo o dañado: ErrorPlan (leerArchivo).
export const leerEditor = texto => leerArchivo(texto, ["editor"], { editor: d => {
  const editor = migrar(d.editor, V_EDITOR, PASOS_EDITOR);
  validarEditor(editor);
  return { editor, fecha: d.fecha };
} });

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

// ---------- Clientes y borradores ----------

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

// Aviso de nombre repetido (decisión de Basti): compara sin mayúsculas, acentos ni espacios de más.
export function nombreRepetido(clientes, nombre, idPropio) {
  const buscado = normal(nombre);
  return clientes.some(c => c.id !== idPropio && normal(c.cli) === buscado);
}
