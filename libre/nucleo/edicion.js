// Edición del plan, sin pantallas: pesos, orden de los ejercicios, vídeos, topes y generar el plan que se envía.
import { TOPES, ErrorPlan, tiene, validarPlan, numeroLargo } from "./formato.js?v=0.9.3";
import { largo } from "../comun/texto.js?v=0.9.3";
import { esFecha } from "../comun/fechas.js?v=0.9.3";

// Id al azar de 12 caracteres (personas, pautas).
export function nuevoId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(6)), b => b.toString(36).padStart(2, "0")).join("");
}

// Peso que pone quien prepara el plan: vacío = sin peso (se queda el del móvil); otro valor = cuenta desde esta revisión.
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
// siguiente. null en los extremos del día.
export function pasoEjercicio(bloques, b, j, d) {
  if (j + d >= 0 && j + d < bloques[b].ej.length) return { b, j: j + d };
  const o = b + d;
  if (o < 0 || o >= bloques.length) return null;
  return { b: o, j: d < 0 ? bloques[o].ej.length : 0 };
}

// Alternativas de una ficha que pueden viajar: existen, no están archivadas y tienen nombre. Lo usan generarPlan y
// la fila de alternativas del editor, para que enseñe las mismas que recibirá el móvil.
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

// Campos del formato del plan (formato.js) que se copian del borrador; el resto es del editor y no viaja (ADR 0080).
// Un campo nuevo del formato se añade aquí, o no llega al plan.
const CAMPOS = {
  plan: ["v", "id", "cli", "nom", "ape", "rev", "revisar", "nota"],
  pauta: ["t", "x"],
  peso: ["kg", "rev"],
  bloque: ["n", "elegir"],
  ejercicio: ["id", "series", "reps", "desc", "des", "esf", "nota"],
};
const solo = (o, campos) => Object.fromEntries(Object.entries(o).filter(([k]) => campos.includes(k)));

// Pauta con texto (título o cuerpo): las vacías no cuentan ni viajan.
export const conTexto = p => p.t.trim() || p.x.trim();

// Borrador → plan v1 listo para el enlace. Copia las fichas usadas y sus alternativas no archivadas, quita los
// bloques y días vacíos, las pautas en blanco y los pesos que no se usan. Un día sin nombre va como «Día N» (lo que
// enseña el editor). Fuera de topes o sin ejercicios: ErrorPlan con la lista.
// bib: la biblioteca completa (la de base ya aplicada: conBase). El nombre puede ir vacío (ADR 0077): quien
// lo exige lo comprueba antes (almacen.paraGenerar).
export function generarPlan(borrador, bib, fecha) {
  const dias = borrador.dias.map((d, i) => ({ n: d.n?.trim() || `Día ${i + 1}`, bloques: d.bloques.filter(b => b.ej.length)
    .map(b => ({ ...solo(b, CAMPOS.bloque), ej: b.ej.map(e => solo(e, CAMPOS.ejercicio)) })) }))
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
  const pesos = Object.fromEntries(Object.entries(borrador.pesos).filter(([id]) => fichas[id])
    .map(([id, p]) => [id, solo(p, CAMPOS.peso)]));
  const pautas = borrador.pautas.filter(conTexto).map(p => solo(p, CAMPOS.pauta));
  const notas = Object.fromEntries(Object.entries(borrador.notas ?? {}).filter(([id, x]) => ids.includes(id) && x.trim()));
  const plan = { ...solo(borrador, CAMPOS.plan), fecha, pautas, fichas, pesos, dias, ...(Object.keys(notas).length && { notas }) };
  const fuera = fueraDeTopes(plan);
  if (fuera.length) throw new ErrorPlan(fuera.join("\n"));
  validarPlan(plan);
  return plan;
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
      if (numeroLargo(e.reps)) f.push(`${d.n}, ${n}: repeticiones con un número de más de 9 cifras seguidas`);
      if (numeroLargo(e.desc)) f.push(`${d.n}, ${n}: duración con un número de más de 9 cifras seguidas`);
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

// «Revisar» y «Volver a editar»: borrador de la revisión siguiente. Los pesos conservan la revisión en que se pusieron;
// nombre y notas siguen separados. Un plan de antes de los apellidos: nom = cli.
// `ultimo`: el último plan de esa persona. Si se parte de uno antiguo, la nueva revisión va detrás de la última, con la
// fecha de revisión del último (la del antiguo suele estar vencida), y sus pesos cuentan como nuevos: si no, la app
// (que solo aplica rev mayores) se queda con los del último.
export function revisarDesde(plan, ultimo = plan) {
  const { fichas, fecha, revisar: _, ...resto } = structuredClone(plan);
  const rev = ultimo.rev + 1, antiguo = ultimo.rev > plan.rev;
  const pesos = antiguo ? Object.fromEntries(Object.entries(resto.pesos).map(([id, p]) => [id, { ...p, rev }])) : resto.pesos;
  return { ...resto, pesos, nom: plan.nom ?? plan.cli, rev, ...(ultimo.revisar && { revisar: ultimo.revisar }) };
}

// Plan o borrador para el editor: `revisar` llega sin validar (nube, copia, archivo o enlace) y, si no es una fecha, es
// como si no la tuviera (haría lanzar a deIso al pintar). Se mira al leer, no en validar*: vale también para lo guardado.
export function sinFechaRara(b) {
  if (b?.revisar === undefined || esFecha(b.revisar)) return b;
  const { revisar, ...resto } = b;
  return resto;
}

// Nombre completo de la persona («cli»): nombre y apellidos, sin espacios de más en los extremos.
export const nombreCompleto = (nom, ape) => [nom.trim(), ape?.trim()].filter(Boolean).join(" ");

// Borrador o ficha de una persona con nombre y apellidos nuevos (apellidos en blanco = sin la clave) y cli rehecho. No muta.
export function cambiarNombre(x, nom, ape) {
  const { ape: _, ...r } = x;
  return { ...r, nom, ...(ape?.trim() && { ape }), cli: nombreCompleto(nom, ape) };
}

// Nombre de la persona o del borrador para enseñarlo.
export const nombreDe = c => c.cli.trim() || "Sin nombre";
