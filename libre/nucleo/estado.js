// Estado del cliente en la app: llegada de un plan, registros e historial. Sin pantallas.
import { slug, coma } from "../comun/texto.js?v=0.5.0";
import { duracion } from "../comun/fechas.js?v=0.5.0";

/* { v: 1, plan, pesos: { [id]: kg }, cambios: { [id]: idAlternativa (fijo) },
     registros: [{ fecha, rev, id, dia?, por?, hecho?, peso?, reps?, series?, tot?, ps?, esf?, seg?, nota?, dolor? }], ultimaCopia?,
     nombres?: { [id]: nombre de un ejercicio que ya no está en el plan },
     propios?: { [id "c-…"]: { n, reg, o } }, desde?: { [id]: rev } }
   Un registro por ejercicio y día; "por" = alternativa hecha ese día. El historial se enlaza por id de ejercicio.
   series: hechas; tot: las que tiene ese día, si el cliente las cambió; ps: las de la pauta entonces.
   seg: tiempo hecho (por serie, si tiene series) en los ejercicios de tiempo. propios: ejercicios que el cliente
   escribe para sustituir a uno del plan (Basti, 2026-11-24); o = el del plan, reg = el suyo. Se conservan entre
   planes. desde: revisión desde la que el historial rellena reps y tiempo de un ejercicio cuya pauta cambió.
   (min: campo antiguo sin uso, se sigue aceptando.) Se valida con validarEstado (formato.js). */

export function estadoVacio() {
  return { v: 1, plan: null, pesos: {}, cambios: {}, registros: [] };
}

// ---------- Llegada de un plan ----------

// "primero" (no había) · "nuevo" (C7) · "igual" · "anterior" (E3) · "otro" (es de otro cliente: pedir confirmación).
// Por el icono del iPhone llega siempre el # con el que se instaló: "igual" y "anterior" se ignoran en silencio.
export function comparar(guardado, nuevo) {
  if (!guardado) return "primero";
  if (guardado.id !== nuevo.id) return "otro";
  return nuevo.rev > guardado.rev ? "nuevo" : nuevo.rev === guardado.rev ? "igual" : "anterior";
}

const idsDe = plan => new Set(plan.dias.flatMap(d => d.bloques.flatMap(b => b.ej.map(e => e.id))));

// Pesos que la fisio ha puesto después de la revisión que tiene el cliente (sirve aunque se salte revisiones).
const pesosNuevos = (viejo, nuevo) => Object.entries(nuevo.pesos).filter(([, x]) => x.rev > (viejo?.rev ?? 0));

// Resumen para C7: qué ejercicios entran, cuáles salen y qué pesos cambia la fisio.
export function diferencias(viejo, nuevo) {
  const antes = idsDe(viejo), ahora = idsDe(nuevo), nombre = id => nuevo.fichas[id]?.n ?? viejo.fichas[id]?.n;
  return {
    entran: [...ahora].filter(id => !antes.has(id)).map(nombre),
    salen: [...antes].filter(id => !ahora.has(id)).map(nombre),
    pesos: pesosNuevos(viejo, nuevo).map(([id, x]) => ({ n: nombre(id), peso: x.kg })),
  };
}

// Plan nuevo: el historial se conserva. Peso nuevo de la fisio = se aplica; si no, se queda el del cliente
// (decisión de Basti, 2026-11-18). Un cambio fijo se olvida si el ejercicio o su alternativa ya no están (un
// ejercicio propio sigue mientras siga el del plan; otro ejercicio de los días, elegido por nombre en C4, mientras los
// dos sigan en los días). hoy (AAAA-MM-DD): los registros de ese día pierden el `por` que el plan nuevo no trae.
export function aplicarPlan(estado, plan, hoy) {
  const pesos = { ...estado.pesos, ...Object.fromEntries(pesosNuevos(estado.plan, plan).map(([id, x]) => [id, x.kg])) };
  const ids = idsDe(plan);
  const cambios = Object.fromEntries(Object.entries(estado.cambios)
    .filter(([id, alt]) => ids.has(id) && (plan.fichas[id].alt?.includes(alt) || ids.has(alt) || estado.propios?.[alt]?.o === id)));
  // Nombres de los ejercicios que salen del plan: el historial (C5) los sigue enseñando.
  const nombres = { ...estado.nombres };
  for (const [id, f] of Object.entries(estado.plan?.fichas ?? {})) if (!plan.fichas[id]) nombres[id] = f.n;
  // Ejercicios cuya pauta (reps o duración) cambia: sus campos arrancan con la pauta nueva, como el peso (Basti,
  // 2026-11-29). desde[id] = revisión a partir de la cual cuenta el historial para rellenarlos.
  const desde = { ...estado.desde };
  if (estado.plan) {
    const antes = pautasDe(estado.plan), ahora = pautasDe(plan);
    for (const [id, p] of ahora) if (antes.get(id) !== p) desde[id] = plan.rev;
  }
  // El `por` de hoy que ya no existe haría reventar la pantalla hasta medianoche: se quita (el de otros días, no).
  const registros = estado.registros.map(r => r.fecha === hoy && r.por && !plan.fichas[r.por] && !estado.propios?.[r.por]
    ? Object.fromEntries(Object.entries(r).filter(([k]) => k !== "por")) : r);
  return { ...estado, plan, pesos, cambios, nombres, desde, registros };
}

// Pauta de cada ejercicio del plan (reps y duración de todas sus apariciones), comparable como texto.
function pautasDe(plan) {
  const m = new Map();
  for (const e of plan.dias.flatMap(d => d.bloques.flatMap(b => b.ej)))
    m.set(e.id, (m.has(e.id) ? m.get(e.id) + "|" : "") + JSON.stringify([e.reps ?? null, e.desc ?? null]));
  return m;
}

// ---------- Registros ----------

// Solo con plan: la app no deja registrar sin él.
export function registrar(estado, fecha, entrada) {
  const r = { fecha, rev: estado.plan.rev, ...entrada };
  const registros = [...estado.registros.filter(x => !(x.fecha === fecha && x.id === r.id)), r];
  const pesos = r.peso != null ? { ...estado.pesos, [r.por ?? r.id]: r.peso } : estado.pesos;   // con alternativa, el peso es suyo
  return { ...estado, registros, pesos };
}

// Registro que cuenta como entrenado: el historial, las sesiones y la tabla CSV usan el mismo criterio.
export const cuenta = r => r.series || r.hecho || r.dolor;

// Tiempo de partida de un ejercicio de tiempo, en segundos: lo menos de la pauta («8-12 min» → 480, «20-30 s» → 20,
// «1,5 min» → 90); 0 si no lleva tiempo. Lo más lo va subiendo el cliente (progresión, Basti 2026-11-24).
export function tiempoDe(desc) {
  const m = /(\d+(?:[.,]\d+)?)(?:\s*(?:-|–|a)\s*\d+(?:[.,]\d+)?)?\s*(min(?:utos?)?|s(?:eg(?:undos?)?)?)(?![\p{L}\d])/iu.exec(desc ?? "");   // no \b: «10 sólo» no son 10 s
  return m ? Math.round(Number(m[1].replace(",", ".")) * (/^min/i.test(m[2]) ? 60 : 1)) : 0;
}

// Id de un ejercicio propio: el mismo nombre (sin mayúsculas ni acentos) es el mismo ejercicio y sigue su historial.
// "" si el nombre no tiene letras ni números.
export const idPropio = nombre => {
  const s = slug(nombre);
  return s && "c-" + s;
};

// ---------- Lo que la app rellena (C3 y C4) ----------
// f: la fecha de la sesión (hoy() de la app: una sesión que cruza la medianoche sigue en el día en que empezó).

export const recientes = (a, b) => b.fecha.localeCompare(a.fecha);
export const registroDe = (estado, f, id) => estado.registros.find(r => r.fecha === f && r.id === id);
// Ficha de un ejercicio: la del plan o la de uno propio del cliente.
export const fichaDe = (estado, id) => estado.plan.fichas[id] ?? estado.propios?.[id];
// Ejercicio que se hace en lugar de `id`: el cambio de ese día, el fijo o el del plan (sin ficha, porque el plan o la
// copia ya no la trae: el del plan).
export const actualDe = (estado, f, id) => {
  const x = registroDe(estado, f, id)?.por ?? estado.cambios[id] ?? id;
  return fichaDe(estado, x) ? x : id;
};

// Series que tiene ese día el ejercicio (Basti, 2026-11-30: las fija el cliente en C4; los círculos de C3 marcan las
// hechas): las del día, o las de su último día entrenado, o las de la pauta. Como reps, tiempo y peso: si la pauta
// cambia sus series (ps: las de la pauta cuando el cliente puso las suyas), vuelven a las de la pauta.
export function seriesDe(estado, f, e) {
  const r = registroDe(estado, f, e.id);
  if (r?.tot) return r.tot;
  const id = actualDe(estado, f, e.id);
  const ult = estado.registros.filter(x => x.tot && (x.por ?? x.id) === id && x.ps === (e.series ?? undefined) && cuenta(x)).sort(recientes)[0];
  return ult?.tot ?? e.series ?? 1;
}
// Lo que se anota cuando el cliente cambia las series. Sin series en la pauta (null también), sin ps: un null no pasa
// validarEstado y dejaría a la app sin abrir su historial.
export const cambiaSeries = (e, tot) => ({ tot, ps: tot == null ? undefined : e.series ?? undefined });

// Si la pauta cambia, el historial anterior a esa revisión ya no rellena (desde, en aplicarPlan).
export const conPautaActual = (estado, x) => x.rev >= (estado.desde?.[x.id] ?? 0);

// Tiempo (s) de un ejercicio de tiempo: el último que hizo el cliente con ese ejercicio (ese día incluido) o lo menos
// de la pauta. Con series, es el de cada serie. Basti, 2026-11-24: que pueda subirlo para cumplir la progresión.
// De otros días solo cuenta si se entrenó: tocar − y + sin hacerlo no sube el tiempo de mañana.
export function segDe(estado, f, e) {
  const id = actualDe(estado, f, e.id);
  const ult = estado.registros.filter(x => x.seg && (x.por ?? x.id) === id && (x.fecha === f || cuenta(x)) && conPautaActual(estado, x)).sort(recientes)[0];
  return ult?.seg ?? tiempoDe(e.desc);
}

// Reps con que viene relleno: las últimas que hizo el cliente en un día entrenado (Basti, 2026-11-29; antes, con reps
// fijas, las de la fisio); con rango («8-12», doble progresión), dentro del rango (Basti, 2026-11-26). Sin historial,
// las de la fisio (con rango, lo menos); también si la fisio cambió la pauta después (Basti, 2026-11-29).
export function repsDe(estado, e, id) {
  const rango = /(\d+)\s*(?:-|–|a)\s*(\d+)/.exec(e.reps ?? "");   // «8-12», «8–12» (autocorrector) o «8 a 12»
  const ult = estado.registros.filter(x => x.reps != null && (x.por ?? x.id) === id && cuenta(x) && conPautaActual(estado, x)).sort(recientes)[0];
  if (!rango) return ult?.reps ?? (parseInt(e.reps, 10) || undefined);
  const [min, max] = [+rango[1], +rango[2]].sort((a, b) => a - b);
  return ult ? Math.min(Math.max(ult.reps, min), max) : min;
}

// Lo que viene relleno con la pauta (C4): peso actual del ejercicio que se hace (o de `id`), reps y tiempo.
export function rellenoDe(estado, f, e, id = actualDe(estado, f, e.id)) {
  return { por: id !== e.id ? id : undefined, peso: estado.pesos[id], reps: repsDe(estado, e, id),
    seg: fichaDe(estado, id)?.reg === "t" ? segDe(estado, f, e) || undefined : undefined };
}

// Si el ejercicio está hecho ese día: todas sus series, o marcado si no lleva series.
export function estaHecho(estado, f, e) {
  const r = registroDe(estado, f, e.id), ficha = fichaDe(estado, actualDe(estado, f, e.id));
  if (r?.dolor) return true;   // «Me duele, paro» cierra el ejercicio del día
  return ficha.reg === "chk" || ficha.reg === "t" && !e.series ? !!r?.hecho : (r?.series ?? 0) >= seriesDe(estado, f, e);
}

// Día del plan que toca: el de f si ya se entrenó; si no, el siguiente al de la última sesión.
export function diaQueToca(estado, f) {
  const plan = estado.plan, conAlgo = estado.registros.filter(cuenta);
  if (!conAlgo.length) return 0;
  const ultima = conAlgo.reduce((a, r) => (r.fecha > a ? r.fecha : a), "");
  const ids = new Set(conAlgo.filter(r => r.fecha === ultima).map(r => r.id));
  const coinciden = plan.dias.map(d => d.bloques.flatMap(b => b.ej).filter(e => ids.has(e.id)).length);
  const i = coinciden.indexOf(Math.max(...coinciden));
  return ultima === f ? i : (i + 1) % plan.dias.length;
}

// Últimas sesiones de un ejercicio (historial del móvil en el editor de Libre), de la más reciente a la más antigua.
export function historialDe(estado, id, n = 3) {
  return estado.registros.filter(r => r.id === id).sort(recientes).slice(0, n);
}

// Una sesión en una línea, sin la fecha (historial de C4 y del móvil en el editor de Libre).
// series: las de la pauta del ejercicio; nombre(id): el del ejercicio hecho en su lugar.
export function textoSesion(r, series, nombre) {
  return [r.por && `con ${nombre(r.por)}`, r.peso != null && `${coma(r.peso)}\u00a0kg`, r.reps != null && `${r.reps} reps`,
    r.seg && duracion(r.seg), r.series && `${r.series}/${r.tot ?? series ?? 1} series`, r.hecho && "hecho",
    r.esf && `esfuerzo ${r.esf}`, r.dolor && "paró por dolor"].filter(Boolean).join(" · ");
}
