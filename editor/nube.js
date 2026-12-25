// Editor ↔ filas de la tabla `datos` de Supabase (una fila por ficha, pauta, cliente, plan y borrador). Sin red:
// la parte que habla con Supabase (red.js) y el editor usan esto para saber qué subir, qué aplicar de lo que baja y
// qué choca con un cambio propio sin subir.
import { esObjeto, tiene } from "../libre/nucleo/formato.js?v=0.9.3";
import { editorVacio, migrarEditor } from "./clientes.js?v=0.6.2";
import { esBase } from "../libre/nucleo/biblioteca.js?v=0.9.3";

// Dónde vive cada tipo en el editor: en un objeto por id (mapa) o en una lista (con cómo se saca su id).
// Un plan generado es una fila por revisión.
const TIPOS = {
  ficha: { mapa: "biblioteca" },
  pauta: { lista: "pautas", id: p => p.id },
  cliente: { lista: "clientes", id: c => c.id },
  plan: { lista: "planes", id: p => `${p.id}:${p.rev}` },
  borrador: { mapa: "borradores" },
};

const elementos = (e, tipo) => {
  const t = TIPOS[tipo];
  return new Map(t.mapa ? Object.entries(e[t.mapa]) : e[t.lista].map(x => [t.id(x), x]));
};

// Clave de una fila en la cola y en `visto`.
export const clave = f => `${f.tipo}:${f.id}`;

// Filas que cambian de `antes` a `despues`: [{ tipo, id, datos }] para lo nuevo o cambiado y
// [{ tipo, id, borrado: true }] para lo que ya no está.
export function filasCambiadas(antes, despues) {
  const filas = [];
  for (const tipo of Object.keys(TIPOS)) {
    const a = elementos(antes, tipo), d = elementos(despues, tipo);
    for (const [id, datos] of d)
      // Lo que no se ha tocado conserva el mismo objeto (los cambios copian solo lo que cambia): sin serializar.
      // El orden de las claves no cuenta: guardarGenerado rehace el cliente con el apellido al final.
      if (!a.has(id) || (a.get(id) !== datos && !iguales({ datos: a.get(id) }, { datos }))) filas.push({ tipo, id, datos });
    for (const id of a.keys()) if (!d.has(id)) filas.push({ tipo, id, borrado: true });
  }
  return filas;
}

// Forma mínima de `datos` por tipo (lo que el editor y validarEditor necesitan, sin exigir el formato actual: lo de
// antes lo migra migrarEditor). Una fila de otra versión que no la cumpla se salta.
const FORMA = {
  ficha: (d, id) => esObjeto(d) && (esBase(id) || typeof d.n === "string" && typeof d.reg === "string"),
  pauta: d => esObjeto(d) && typeof d.id === "string" && typeof d.t === "string" && typeof d.x === "string",
  cliente: d => esObjeto(d) && typeof d.id === "string" && typeof d.cli === "string",
  plan: d => esObjeto(d) && typeof d.id === "string" && Number.isInteger(d.rev) && Array.isArray(d.dias),
  borrador: d => esObjeto(d) && typeof d.cli === "string" && Number.isInteger(d.rev) && Array.isArray(d.pautas)
    && esObjeto(d.pesos) && Array.isArray(d.dias) && d.dias.every(x => Array.isArray(x?.bloques) && x.bloques.every(b => Array.isArray(b?.ej))),
};

// Editor con las filas aplicadas en orden: lo que ya está se cambia en su sitio, lo nuevo va al final y lo borrado
// se quita. Los tipos desconocidos y las filas con `datos` mal formados no cuentan. Lo que llega en el formato de
// antes sale migrado (migrarEditor). No muta `editor`.
export function aplicarFilas(editor, filas) {
  const e = structuredClone(editor);
  for (const f of filas) {
    const t = TIPOS[f.tipo];
    if (!t || !f.borrado && !FORMA[f.tipo](f.datos, f.id)) continue;
    if (t.mapa) {
      if (f.borrado) delete e[t.mapa][f.id]; else e[t.mapa][f.id] = f.datos;
      continue;
    }
    const lista = e[t.lista], i = lista.findIndex(x => t.id(x) === f.id);
    if (f.borrado) { if (i >= 0) lista.splice(i, 1); }
    else if (i >= 0) lista[i] = f.datos;
    else lista.push(f.datos);
  }
  return migrarEditor(e);
}

// Editor a partir de las filas de la clínica, en el orden en que llegan (la consulta ordena por `creado`).
// `sig` lo lleva la clínica en el servidor: aquí no se usa.
export const editorDeFilas = filas => aplicarFilas(editorVacio(), filas);

// ---------- Subir a la clínica lo de este navegador o de una copia ----------

const numeroDe = id => Number(/^e(\d+)$/.exec(id)?.[1] ?? NaN);

// Qué hacer con los ids de las fichas que llegan a la clínica. `primero`: el id que acaba de dar la clínica (los
// anteriores pueden estar en uso). Si todos son de ahí en adelante, se conservan, así los clientes con planes ya
// enviados no pierden su historial, y hay que gastar el contador hasta el mayor: { conservar: true, gastar }. Si no,
// cambian todos: { conservar: false, faltan } (ids que pedir además de `primero`).
export function idsAlSubir(ids, primero) {
  const p = numeroDe(primero), n = ids.map(numeroDe);
  if (n.every(x => x >= p)) return { conservar: true, gastar: Math.max(p, ...n) - p };
  return { conservar: false, faltan: ids.length - 1 };
}

// Editor con los ids de fichas cambiados según `mapa` ({ viejo: nuevo }) en todos los sitios donde salen: biblioteca,
// alternativas y, en planes y borradores, ejercicios de los días, pesos, notas y fichas. No muta `editor`.
export function cambiarIds(editor, mapa) {
  const nuevo = id => (tiene(mapa, id) ? mapa[id] : id);
  const fichas = obj => Object.fromEntries(Object.entries(obj).map(([id, f]) => [nuevo(id), f.alt ? { ...f, alt: f.alt.map(nuevo) } : f]));
  const plan = p => ({
    ...p,
    dias: p.dias.map(d => ({ ...d, bloques: d.bloques.map(b => ({ ...b, ej: b.ej.map(e => ({ ...e, id: nuevo(e.id) })) })) })),
    ...(p.pesos && { pesos: Object.fromEntries(Object.entries(p.pesos).map(([id, x]) => [nuevo(id), x])) }),
    ...(p.notas && { notas: Object.fromEntries(Object.entries(p.notas).map(([id, x]) => [nuevo(id), x])) }),
    ...(p.fichas && { fichas: fichas(p.fichas) }),
  });
  return {
    ...editor,
    biblioteca: fichas(editor.biblioteca),
    planes: editor.planes.map(plan),
    borradores: Object.fromEntries(Object.entries(editor.borradores).map(([id, b]) => [id, plan(b)])),
  };
}

// `destino` con lo de `origen` añadido: no quita ni cambia nada de lo que ya hay (si un elemento está en los dos, se
// queda el de `destino`). No muta ninguno.
export function juntar(destino, origen) {
  const e = structuredClone(destino);
  for (const [tipo, t] of Object.entries(TIPOS)) {
    const hay = elementos(e, tipo);
    for (const [id, x] of elementos(origen, tipo)) {
      if (hay.has(id)) continue;
      if (t.mapa) e[t.mapa][id] = structuredClone(x); else e[t.lista].push(structuredClone(x));
    }
  }
  return e;
}

// ---------- Cola de cambios sin subir: { "tipo:id": fila } ----------

// La última versión de cada fila sustituye a la anterior: se sube solo lo último.
export const encolar = (cola, filas) => ({ ...cola, ...Object.fromEntries(filas.map(f => [clave(f), f])) });

// La copia de este navegador guarda la cola sin `datos`: son los del editor (lo que está en la cola nunca se pisa con
// lo que baja), y guardarlos dos veces doblaba lo usado de localStorage tras un Excel grande. Al leerla, se sacan del
// editor; una fila que ya no está en él (no debería pasar) se queda con sus datos si los tiene (copias de antes) o se
// pierde.
export const colaSinDatos = cola => Object.fromEntries(Object.entries(cola).map(([k, { datos: _, ...f }]) => [k, f]));
export function colaConDatos(cola, editor) {
  const r = {}, por = {};   // por: los elementos del editor de cada tipo
  for (const [k, f] of Object.entries(cola)) {
    if (!TIPOS[f.tipo]) continue;
    if (f.borrado) { r[k] = f; continue; }
    const datos = (por[f.tipo] ??= elementos(editor, f.tipo)).get(f.id) ?? f.datos;
    if (datos) r[k] = { ...f, datos };
  }
  return r;
}

// Quita de la cola lo que se ha subido, salvo lo que ha vuelto a cambiar mientras se subía.
export function quitarSubidas(cola, subidas) {
  const r = { ...cola };
  for (const f of subidas) if (JSON.stringify(r[clave(f)]) === JSON.stringify(f)) delete r[clave(f)];
  return r;
}

// El cliente de un plan o un borrador; undefined en los demás tipos.
const clienteDe = f => (f.tipo === "plan" ? f.id.split(":")[0] : f.tipo === "borrador" ? f.id : undefined);

// Lo que se puede subir ya: todo menos lo que choca y los planes y borradores de un cliente que choca (si se queda
// borrado, no se guardan). Los clientes, primero: uno que se recupera tiene que llegar antes que sus planes.
export function porSubir(cola, choques) {
  const choca = new Set(choques.map(clave));
  return Object.values(cola).filter(f => !choca.has(clave(f)) && !choca.has(`cliente:${clienteDe(f)}`))
    .sort((a, b) => (b.tipo === "cliente") - (a.tipo === "cliente"));
}

// Planes y borradores de la cola cuyo cliente está borrado: se conoce su fila (`visto`), pero ya no está en el editor
// ni en la cola. No se suben; la base tampoco los guarda (subir_filas).
export const huerfanas = (cola, visto, editor) => Object.values(cola).filter(f => {
  const id = clienteDe(f), k = `cliente:${id}`;
  return id && !f.borrado && visto[k] && !cola[k] && !editor.clientes.some(c => c.id === id);
});

// ---------- Lo que baja de la nube ----------

// JSON con las claves ordenadas: lo que baja de Supabase es jsonb, que guarda las claves en otro orden que el de JS.
const ordenado = x => Array.isArray(x) ? x.map(ordenado)
  : x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort().map(k => [k, ordenado(x[k])])) : x;
const iguales = (a, b) => !!a.borrado === !!b.borrado
  && (a.borrado || JSON.stringify(ordenado(a.datos)) === JSON.stringify(ordenado(b.datos)));

// Reparte las filas que llegan ({ tipo, id, datos, borrado, cambiado, cambiado_por }). `visto`: { clave: cambiado }
// de lo último que se conoce de cada fila. Solo se salta la versión ya vista: Supabase da siempre la versión actual, y
// su `cambiado` (`now()`, el inicio de la transacción) puede ser anterior al visto. Lo demás:
// - sin cambio propio en la cola → `aplicar`;
// - con cambio propio, de otra persona y distinto → `choques` (hay que decidir cuál se queda);
// - con cambio propio, mío (otra pestaña u ordenador) o igual → nada: gana la cola.
// Devuelve también `visto` al día.
export function repartir(remotas, { visto, cola, yo }) {
  const aplicar = [], choques = [], nuevoVisto = { ...visto };
  for (const r of remotas) {
    const k = clave(r);
    if (r.cambiado === visto[k]) continue;
    nuevoVisto[k] = r.cambiado;
    if (!cola[k]) aplicar.push(r);
    else if (r.cambiado_por !== yo && !iguales(r, cola[k])) choques.push(r);
  }
  return { aplicar, choques, visto: nuevoVisto };
}

// Marca «leído hasta» después de bajar `remotas`: solo avanza con lo que baja, no con lo que subo yo (saltaría lo que
// una compañera guardó entre medias). `tardado`: los ms de la descarga, que se restan porque lo guardado mientras se
// bajaba puede no haber entrado en las primeras páginas.
export function marcaLeida(leido, remotas, tardado = 0) {
  const ultimo = remotas.reduce((m, r) => Math.max(m, Date.parse(r.cambiado)), -Infinity) - Math.max(0, tardado);
  return ultimo > (leido ? Date.parse(leido) : -Infinity) ? new Date(ultimo).toISOString() : leido ?? null;
}

// Desde cuándo pedir cambios: la marca menos un margen, para no perder una fila que se guardó a la vez que se leía (su
// `cambiado` es de cuando empezó a guardarse, y Supabase corta a los 8 s). Lo repetido no cuenta gracias a `visto`.
// Sin marca (primera vez o copia de antes de tenerla), null: todo.
export const desde = (leido, margen = 10_000) => (leido ? new Date(Date.parse(leido) - margen).toISOString() : null);
