// Edición del plan, sin pantallas: pesos, orden de los ejercicios, vídeos, topes y generar el plan que se envía.
import { TOPES, ErrorPlan, tiene, validarPlan } from "./formato.js?v=0.4.0";
import { largo } from "../comun/texto.js?v=0.4.0";

// Id al azar de 12 caracteres (clientes, pautas).
export function nuevoId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(6)), b => b.toString(36).padStart(2, "0")).join("");
}

// Peso que pone la fisio: vacío = sin peso (se queda el del cliente); otro valor = cuenta desde esta revisión.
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
// siguiente (Iris). null en los extremos del día.
export function pasoEjercicio(bloques, b, j, d) {
  if (j + d >= 0 && j + d < bloques[b].ej.length) return { b, j: j + d };
  const o = b + d;
  if (o < 0 || o >= bloques.length) return null;
  return { b: o, j: d < 0 ? bloques[o].ej.length : 0 };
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

// Pauta con texto (título o cuerpo): las vacías no cuentan ni viajan.
export const conTexto = p => p.t.trim() || p.x.trim();

// Borrador → plan v1 listo para el enlace. Copia las fichas usadas y sus alternativas no archivadas, quita los
// bloques y días vacíos, las pautas en blanco y los pesos que no se usan. Un día sin nombre va como «Día N» (lo que
// enseña el editor). Fuera de topes o sin ejercicios: ErrorPlan con la lista.
// bib: la biblioteca completa (la de base ya aplicada: conBase).
export function generarPlan(borrador, bib, fecha) {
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
  const pautas = borrador.pautas.filter(conTexto);
  const { notas: _, pro: __, ...resto } = borrador;   // pro: solo del editor, no viaja al cliente
  const notas = Object.fromEntries(Object.entries(borrador.notas ?? {}).filter(([id, x]) => ids.includes(id) && x.trim()));
  const plan = { ...resto, fecha, pautas, fichas, pesos, dias, ...(Object.keys(notas).length && { notas }) };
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

// Nombre completo del cliente («cli»): nombre y apellidos, sin espacios de más en los extremos.
export const nombreCompleto = (nom, ape) => [nom.trim(), ape?.trim()].filter(Boolean).join(" ");

// Borrador o cliente con nombre y apellidos nuevos (apellidos en blanco = sin la clave) y cli rehecho. No muta.
export function cambiarNombre(x, nom, ape) {
  const { ape: _, ...r } = x;
  return { ...r, nom, ...(ape?.trim() && { ape }), cli: nombreCompleto(nom, ape) };
}

// Nombre del cliente o del borrador para enseñarlo.
export const nombreDe = c => c.cli.trim() || "Sin nombre";
