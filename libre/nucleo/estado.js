// Estado de la app de entrenar: llegada de un plan, registros e historial. Sin pantallas.
import { slug, coma } from "../comun/texto.js?v=0.9.2";
import { duracion } from "../comun/fechas.js?v=0.9.2";

/* { v: 1, plan, pesos: { [id]: kg }, cambios: { [id]: idAlternativa (fijo) },
     registros: [{ fecha, rev, id, dia?, por?, hecho?, peso?, reps?, series?, tot?, ps?, esf?, seg?, nota?, dolor? }], ultimaCopia?,
     nombres?: { [id]: nombre de un ejercicio que ya no está en el plan },
     propios?: { [id "c-…"]: { n, reg, o } }, desde?: { [id]: rev } }
   Un registro por ejercicio y día; "por" = alternativa hecha ese día. El historial se enlaza por id de ejercicio.
   series: hechas; tot: las que tiene ese día, si se cambiaron; ps: las de la pauta entonces.
   seg: tiempo hecho (por serie, si tiene series) en los ejercicios de tiempo. propios: ejercicios que escribe quien
   entrena para sustituir a uno del plan; o = el del plan, reg = el suyo. Se conservan entre
   planes. desde: revisión desde la que el historial rellena reps y tiempo de un ejercicio cuya pauta cambió.
   (min: campo antiguo sin uso, se sigue aceptando.) Se valida con validarEstado (formato.js). */

export function estadoVacio() {
  return { v: 1, plan: null, pesos: {}, cambios: {}, registros: [] };
}

// ---------- Llegada de un plan ----------

// "primero" (no había) · "nuevo" (C7) · "igual" · "anterior" (E3) · "otro" (es de otra persona: pedir confirmación).
// Por el icono del iPhone llega siempre el # con el que se instaló: "igual" y "anterior" se ignoran en silencio.
export function comparar(guardado, nuevo) {
  if (!guardado) return "primero";
  if (guardado.id !== nuevo.id) return "otro";
  return nuevo.rev > guardado.rev ? "nuevo" : nuevo.rev === guardado.rev ? "igual" : "anterior";
}

const idsDe = plan => new Set(plan.dias.flatMap(d => d.bloques.flatMap(b => b.ej.map(e => e.id))));

// Pesos puestos en el plan después de la revisión que hay en el móvil (sirve aunque se salten revisiones). De un plan con
// otro id, todos: sus revisiones no tienen relación con las del que había.
const pesosNuevos = (viejo, nuevo) => Object.entries(nuevo.pesos).filter(([, x]) => x.rev > (viejo?.id === nuevo.id ? viejo.rev : 0));

// Los de una revisión igual o anterior que se usa a propósito (volverAPlan): los que tienen otro kg que en el plan que había.
const pesosDistintos = (viejo, nuevo) => Object.entries(nuevo.pesos).filter(([id, x]) => viejo.pesos[id]?.kg !== x.kg);

// Resumen para C7: qué ejercicios entran, cuáles salen y qué pesos cambia el plan (estrena: entra y no tenía peso).
// vuelve: se usaría con volverAPlan.
export function diferencias(viejo, nuevo, vuelve = false) {
  const antes = idsDe(viejo), ahora = idsDe(nuevo), nombre = id => nuevo.fichas[id]?.n ?? viejo.fichas[id]?.n;
  return {
    entran: [...ahora].filter(id => !antes.has(id)).map(nombre),
    salen: [...antes].filter(id => !ahora.has(id)).map(nombre),
    pesos: (vuelve ? pesosDistintos : pesosNuevos)(viejo, nuevo)
      .map(([id, x]) => ({ n: nombre(id), peso: x.kg, ...(!antes.has(id) && !viejo.pesos[id] && { estrena: true }) })),
  };
}

// Plan nuevo: el historial se conserva. Peso nuevo en el plan = se aplica; si no, se queda el del móvil.
// Un cambio fijo se olvida si el ejercicio o su alternativa ya no están (un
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
  // Ejercicios cuya pauta (reps o duración) cambia: sus campos arrancan con la pauta nueva, como el peso.
  // desde[id] = revisión a partir de la cual cuenta el historial para rellenarlos.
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

// Usar a propósito una revisión igual o anterior del mismo plan. Sus pesos no son «nuevos» por revisión: se aplican los que
// tienen otro kg que en el plan que había; los demás, los del móvil. Y ningún desde queda por delante de la revisión
// aceptada: lo que se registre con ella no rellenaría reps ni tiempo.
export function volverAPlan(estado, plan, hoy) {
  const e = aplicarPlan(estado, plan, hoy), pesos = pesosDistintos(estado.plan, plan).map(([id, x]) => [id, x.kg]);
  const desde = Object.entries(e.desde).map(([id, rev]) => [id, Math.min(rev, plan.rev)]);
  return { ...e, pesos: { ...e.pesos, ...Object.fromEntries(pesos) }, desde: Object.fromEntries(desde) };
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
// «1,5 min» → 90); 0 si no lleva tiempo. Lo más lo va subiendo quien entrena (progresión).
// Cuenta el primer tiempo que aparece, sumando las unidades que le siguen de mayor a menor («1 min 30 s» → 90).
// RELOJ: «1:30», «1'30"» y «1:30 h»; no un intervalo («40:20», trabajo y descanso): desde 20, solo en punto («20:00»).
// UNIDAD: no \b, «10 sólo» no son 10 s. RITMO: ni uno ni otra, si es «5:30/km» o «5 min/km».
const RITMO = String.raw`(?!["″”]?\s*(?:min\s*)?\/\s*(?:km|mi|\d))`;
const RELOJ = String.raw`(?<![\d:.,])([01]?\d(?=.[0-5]\d)|\d{1,3}(?=.00))[:'′’]([0-5]\d)(?![\d:])${RITMO}(\s*h(?:oras?)?(?!\p{L}))?`;
const UNIDAD = String.raw`(?<!\d)(\d+(?:[.,]\d+)?)(?:\s*(?:-|–|a)\s*\d+(?:[.,]\d+)?)?(?:\s*(h(?:oras?)?|min(?:utos?|s)?|s(?:eg(?:undos?|s)?)?)|(["″”]|''|′′|’’|['′’](?!['′’]|\d\d)))(?!\p{L})${RITMO}`;
const TIEMPO = new RegExp(`${RELOJ}|${UNIDAD}`, "giu");
export function tiempoDe(desc) {
  const x = (desc ?? "").replace(/(\d)\s*h\s*([0-5]\d)(?!\s*[\p{L}\d:'′’"″”-])/giu, "$1 h $2 min");   // «1h30»
  let total = 0, fin = 0, antes = Infinity;
  for (const m of x.matchAll(TIEMPO)) {
    const [, min, seg, horas, n, letras, comillas] = m;
    if (min && !total) return (Number(min) * 60 + Number(seg)) * (horas ? 60 : 1);
    if (comillas && /["“‘]$|(?:^|\D)'$/.test(x.slice(Math.max(0, m.index - 2), m.index))) continue;   // entre comillas: nivel "3"
    const vale = min ? Infinity : /^h/i.test(letras) ? 3600 : /^min/i.test(letras) || /^['′’]$/.test(comillas) ? 60 : 1;
    if (total && (vale >= antes || !/^\s*(?:y\s*)?$/.test(x.slice(fin, m.index)))) break;
    total += Number(n.replace(",", ".")) * vale;
    antes = vale;
    fin = m.index + m[0].length;
  }
  return Math.round(total);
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
// Ficha de un ejercicio: la del plan o la de uno propio.
export const fichaDe = (estado, id) => estado.plan.fichas[id] ?? estado.propios?.[id];
// Ejercicio que se hace en lugar de `id`: el cambio de ese día, el fijo o el del plan (sin ficha, porque el plan o la
// copia ya no la trae: el del plan).
export const actualDe = (estado, f, id) => {
  const x = registroDe(estado, f, id)?.por ?? estado.cambios[id] ?? id;
  return fichaDe(estado, x) ? x : id;
};

// Series que tiene ese día el ejercicio (se fijan en C4; los círculos de C3 marcan las hechas): las del día, o las de
// su último día entrenado, o las de la pauta. Como reps, tiempo y peso: si la pauta cambia sus series (ps: las de la
// pauta cuando se pusieron las propias), vuelven a las de la pauta.
export function seriesDe(estado, f, e) {
  const r = registroDe(estado, f, e.id);
  if (r?.tot) return r.tot;
  const id = actualDe(estado, f, e.id);
  const ult = estado.registros.filter(x => x.tot && (x.por ?? x.id) === id && x.ps === (e.series ?? undefined) && cuenta(x)).sort(recientes)[0];
  return ult?.tot ?? e.series ?? 1;
}
// Lo que se anota cuando se cambian las series. Sin series en la pauta (null también), sin ps: un null no pasa
// validarEstado y dejaría a la app sin abrir su historial.
export const cambiaSeries = (e, tot) => ({ tot, ps: tot == null ? undefined : e.series ?? undefined });

// Si la pauta cambia, el historial anterior a esa revisión ya no rellena (desde, en aplicarPlan).
export const conPautaActual = (estado, x) => x.rev >= (estado.desde?.[x.id] ?? 0);

// Tiempo (s) de un ejercicio de tiempo: el último hecho con ese ejercicio (ese día incluido) o lo menos de la pauta.
// Con series, es el de cada serie. Se puede subir para cumplir la progresión.
// De otros días solo cuenta si se entrenó: tocar − y + sin hacerlo no sube el tiempo de mañana.
export function segDe(estado, f, e) {
  const id = actualDe(estado, f, e.id);
  const ult = estado.registros.filter(x => x.seg && (x.por ?? x.id) === id && (x.fecha === f || cuenta(x)) && conPautaActual(estado, x)).sort(recientes)[0];
  return ult?.seg ?? tiempoDe(e.desc);
}

// Reps con que viene relleno: las últimas hechas en un día entrenado; con rango («8-12», doble progresión), dentro
// del rango. Sin historial, las del plan (con rango, lo menos); también si la pauta del plan cambió después.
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
