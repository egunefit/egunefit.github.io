// Biblioteca de base (Basti, 2026-12-08): para cambiar un ejercicio en C4 y, en el editor, los ejercicios con que
// empieza cada clínica. Ejercicios estándar de gimnasio y de casa, sin rehabilitación. Elegir uno crea un propio con su id. id: fijo y escrito aquí (Basti, 2026-12-08), no sale
// del nombre ni de la posición: se puede renombrar o mover sin partir el historial. Nunca se reutiliza; una entrada
// nueva toma el siguiente número (hoy, b115). zona: índice en ZONAS (Basti, 2026-12-08: por zona, no por patrón de
// movimiento, que es jerga para el cliente); reg: "srp" (series × reps + peso), "t" (tiempo) o "chk" (casilla);
// sin: sinónimos para buscar. Dentro de cada zona, C4 las enseña en el orden de esta lista.
import { normal } from "../comun/texto.js?v=0.5.0";

export const ZONAS = ["Pecho", "Espalda", "Hombros", "Brazos", "Piernas", "Glúteos e isquios", "Core", "Cardio", "Movilidad"];
// Grupo de los propios sin zona (Basti, 2026-12-09): en las listas, en el desplegable y en el Excel.
export const SIN_ZONA = "Sin zona";
export const esZona =x => Number.isInteger(x) && x >= 0 && x < ZONAS.length;
// Registro de un ejercicio nuevo del editor según su zona: Cardio, tiempo; Movilidad, casilla; el resto, series × reps.
export const REG_DE_ZONA = { 7: "t", 8: "chk" };

export const BIBLIOTECA = [
  // Pecho
  { id: "b1", n: "Press de banca", zona: 0, reg: "srp", sin: ["press banca", "bench press", "press de pecho con barra"] },
  { id: "b2", n: "Press de banca con mancuernas", zona: 0, reg: "srp", sin: ["press con mancuernas", "press mancuernas"] },
  { id: "b3", n: "Press de banca inclinado", zona: 0, reg: "srp", sin: ["press inclinado con barra"] },
  { id: "b4", n: "Press inclinado con mancuernas", zona: 0, reg: "srp" },
  { id: "b5", n: "Press de pecho en máquina", zona: 0, reg: "srp", sin: ["press en maquina", "chest press"] },
  { id: "b6", n: "Press de pecho con banda", zona: 0, reg: "srp" },
  { id: "b7", n: "Flexiones", zona: 0, reg: "srp", sin: ["push up", "lagartijas"] },
  { id: "b8", n: "Flexiones inclinadas", zona: 0, reg: "srp", sin: ["flexiones con las manos en alto", "flexiones en banco"] },
  { id: "b9", n: "Flexiones de rodillas", zona: 0, reg: "srp" },
  { id: "b10", n: "Aperturas con mancuernas", zona: 0, reg: "srp", sin: ["aperturas", "fly"] },
  { id: "b11", n: "Cruce de poleas", zona: 0, reg: "srp", sin: ["crossover"] },
  { id: "b18", n: "Fondos en paralelas", zona: 0, reg: "srp", sin: ["dips"] },
  // Espalda
  { id: "b20", n: "Remo con barra", zona: 1, reg: "srp" },
  { id: "b21", n: "Remo con mancuerna", zona: 1, reg: "srp", sin: ["remo a una mano"] },
  { id: "b22", n: "Remo en polea baja", zona: 1, reg: "srp", sin: ["remo sentado", "remo en polea"] },
  { id: "b23", n: "Remo en máquina", zona: 1, reg: "srp" },
  { id: "b24", n: "Remo invertido", zona: 1, reg: "srp", sin: ["remo australiano", "inverted row"] },
  { id: "b25", n: "Remo con banda", zona: 1, reg: "srp" },
  { id: "b28", n: "Jalón al pecho", zona: 1, reg: "srp", sin: ["jalon", "lat pulldown", "polea al pecho"] },
  { id: "b29", n: "Jalón con agarre estrecho", zona: 1, reg: "srp" },
  { id: "b30", n: "Jalón con banda", zona: 1, reg: "srp" },
  { id: "b31", n: "Dominadas", zona: 1, reg: "srp", sin: ["pull up"] },
  { id: "b32", n: "Dominadas asistidas", zona: 1, reg: "srp", sin: ["dominadas con banda", "dominadas en maquina"] },
  { id: "b33", n: "Pullover en polea", zona: 1, reg: "srp" },
  { id: "b53", n: "Hiperextensiones", zona: 1, reg: "srp", sin: ["extension lumbar"] },
  // Hombros
  { id: "b12", n: "Press militar con barra", zona: 2, reg: "srp", sin: ["press militar", "overhead press"] },
  { id: "b13", n: "Press militar con mancuernas", zona: 2, reg: "srp", sin: ["press de hombro con mancuernas", "press de hombros"] },
  { id: "b14", n: "Press Arnold", zona: 2, reg: "srp" },
  { id: "b15", n: "Press de hombro en máquina", zona: 2, reg: "srp" },
  { id: "b16", n: "Press landmine", zona: 2, reg: "srp" },
  { id: "b17", n: "Flexiones en pica", zona: 2, reg: "srp", sin: ["pike push up"] },
  { id: "b80", n: "Elevación lateral", zona: 2, reg: "srp", sin: ["elevaciones laterales", "laterales"] },
  { id: "b81", n: "Elevación frontal", zona: 2, reg: "srp" },
  { id: "b26", n: "Face pull", zona: 2, reg: "srp", sin: ["tiron a la cara"] },
  { id: "b27", n: "Pájaros con mancuernas", zona: 2, reg: "srp", sin: ["aperturas inversas", "reverse fly"] },
  { id: "b82", n: "Encogimientos de hombros", zona: 2, reg: "srp", sin: ["shrugs"] },
  // Brazos
  { id: "b73", n: "Curl de bíceps", zona: 3, reg: "srp", sin: ["curl con mancuernas", "curl"] },
  { id: "b74", n: "Curl con barra", zona: 3, reg: "srp" },
  { id: "b75", n: "Curl martillo", zona: 3, reg: "srp" },
  { id: "b76", n: "Curl en polea", zona: 3, reg: "srp" },
  { id: "b77", n: "Extensión de tríceps sobre la cabeza", zona: 3, reg: "srp",
    sin: ["extension de triceps por encima de la cabeza", "extension de triceps", "triceps frances de pie"] },
  { id: "b78", n: "Extensión de tríceps en polea", zona: 3, reg: "srp", sin: ["jalon de triceps", "pushdown"] },
  { id: "b79", n: "Press francés", zona: 3, reg: "srp" },
  { id: "b19", n: "Fondos en cajón", zona: 3, reg: "srp", sin: ["fondos en banco", "fondos de triceps"] },
  // Piernas
  { id: "b34", n: "Sentadilla con barra", zona: 4, reg: "srp", sin: ["sentadilla trasera", "back squat"] },
  { id: "b35", n: "Sentadilla frontal", zona: 4, reg: "srp" },
  { id: "b36", n: "Sentadilla goblet", zona: 4, reg: "srp", sin: ["sentadilla copa"] },
  { id: "b37", n: "Sentadilla con peso corporal", zona: 4, reg: "srp", sin: ["sentadilla libre", "air squat"] },
  { id: "b38", n: "Sentadilla a cajón", zona: 4, reg: "srp", sin: ["sentadilla a banco", "sentadilla a silla", "sentadilla a caja"] },
  { id: "b39", n: "Sentadilla isométrica en pared", zona: 4, reg: "t", sin: ["sentadilla en pared", "wall sit"] },
  { id: "b40", n: "Prensa de piernas", zona: 4, reg: "srp", sin: ["prensa"] },
  { id: "b41", n: "Sentadilla hack", zona: 4, reg: "srp" },
  { id: "b42", n: "Extensión de cuádriceps", zona: 4, reg: "srp", sin: ["extension de piernas", "cuadriceps en maquina"] },
  { id: "b54", n: "Zancada", zona: 4, reg: "srp", sin: ["zancadas", "lunge"] },
  { id: "b55", n: "Zancada atrás", zona: 4, reg: "srp", sin: ["zancada inversa"] },
  { id: "b56", n: "Zancada caminando", zona: 4, reg: "srp" },
  { id: "b57", n: "Sentadilla búlgara", zona: 4, reg: "srp", sin: ["bulgara", "split squat"] },
  { id: "b58", n: "Step-up", zona: 4, reg: "srp", sin: ["subida al cajon", "subida a banco"] },
  { id: "b59", n: "Sentadilla a una pierna a cajón", zona: 4, reg: "srp", sin: ["pistol a cajon"] },
  { id: "b62", n: "Elevación de talones", zona: 4, reg: "srp", sin: ["gemelos", "elevacion de gemelos"] },
  // Glúteos e isquios
  { id: "b43", n: "Peso muerto", zona: 5, reg: "srp", sin: ["peso muerto convencional", "deadlift"] },
  { id: "b44", n: "Peso muerto rumano", zona: 5, reg: "srp", sin: ["rumano", "rdl"] },
  { id: "b45", n: "Peso muerto rumano con mancuernas", zona: 5, reg: "srp" },
  { id: "b46", n: "Peso muerto a una pierna", zona: 5, reg: "srp", sin: ["peso muerto unilateral"] },
  { id: "b47", n: "Hip thrust", zona: 5, reg: "srp", sin: ["empuje de cadera"] },
  { id: "b48", n: "Puente de glúteo", zona: 5, reg: "srp", sin: ["puente", "glute bridge"] },
  { id: "b49", n: "Puente de glúteo a una pierna", zona: 5, reg: "srp" },
  { id: "b50", n: "Buenos días", zona: 5, reg: "srp", sin: ["good morning"] },
  { id: "b51", n: "Swing con kettlebell", zona: 5, reg: "srp", sin: ["swing", "kettlebell swing"] },
  { id: "b52", n: "Curl femoral en máquina", zona: 5, reg: "srp", sin: ["curl femoral", "femoral tumbado", "femoral sentado"] },
  { id: "b60", n: "Abducción de cadera en máquina", zona: 5, reg: "srp", sin: ["abductores"] },
  { id: "b61", n: "Paso lateral con banda", zona: 5, reg: "srp", sin: ["monster walk"] },
  // Core
  { id: "b63", n: "Plancha", zona: 6, reg: "t", sin: ["plancha frontal", "plank"] },
  { id: "b64", n: "Plancha lateral", zona: 6, reg: "t" },
  { id: "b65", n: "Hollow hold", zona: 6, reg: "t", sin: ["posicion hueca"] },
  { id: "b66", n: "Dead bug", zona: 6, reg: "srp", sin: ["bicho muerto"] },
  { id: "b67", n: "Bird dog", zona: 6, reg: "srp", sin: ["perro de muestra"] },
  { id: "b68", n: "Pallof press", zona: 6, reg: "srp", sin: ["press pallof", "antirrotacion"] },
  { id: "b69", n: "Rueda abdominal", zona: 6, reg: "srp", sin: ["ab wheel", "rodillo abdominal"] },
  { id: "b70", n: "Elevación de piernas colgado", zona: 6, reg: "srp" },
  { id: "b71", n: "Crunch", zona: 6, reg: "srp", sin: ["abdominales", "encogimientos abdominales"] },
  { id: "b72", n: "Paseo del granjero", zona: 6, reg: "t", sin: ["farmer walk", "paseo con peso"] },
  // Cardio
  { id: "b83", n: "Bici estática", zona: 7, reg: "t", sin: ["bicicleta estatica", "bici"] },
  { id: "b84", n: "Cinta de correr", zona: 7, reg: "t", sin: ["cinta"] },
  { id: "b85", n: "Elíptica", zona: 7, reg: "t" },
  { id: "b86", n: "Remo ergómetro", zona: 7, reg: "t", sin: ["ergometro", "remo de cardio"] },
  { id: "b87", n: "Escaladora", zona: 7, reg: "t", sin: ["stepper"] },
  { id: "b88", n: "Caminar", zona: 7, reg: "t", sin: ["andar", "paseo"] },
  { id: "b89", n: "Correr", zona: 7, reg: "t", sin: ["carrera", "running"] },
  { id: "b90", n: "Comba", zona: 7, reg: "t", sin: ["saltar a la comba", "saltar la cuerda"] },
  // Movilidad
  { id: "b91", n: "Gato-camello", zona: 8, reg: "chk", sin: ["cat cow", "gato vaca"] },
  { id: "b92", n: "Rotación torácica", zona: 8, reg: "chk", sin: ["apertura toracica", "libro abierto"] },
  { id: "b93", n: "Círculos de cadera", zona: 8, reg: "chk" },
  { id: "b94", n: "Movilidad de tobillo en pared", zona: 8, reg: "chk", sin: ["dorsiflexion"] },
  { id: "b95", n: "Postura del niño", zona: 8, reg: "chk", sin: ["child pose"] },
  { id: "b96", n: "Estiramiento de isquiotibiales", zona: 8, reg: "chk", sin: ["estiramiento de isquios", "isquios"] },
  { id: "b97", n: "Estiramiento de cuádriceps", zona: 8, reg: "chk" },
  { id: "b98", n: "Estiramiento de flexores de cadera", zona: 8, reg: "chk", sin: ["psoas", "flexor de cadera"] },
  { id: "b99", n: "Estiramiento de glúteo", zona: 8, reg: "chk", sin: ["figura cuatro", "piriforme"] },
  { id: "b100", n: "Estiramiento de pectoral", zona: 8, reg: "chk", sin: ["pectoral en pared"] },
  { id: "b101", n: "Movilidad de cuello", zona: 8, reg: "chk", sin: ["giros de cuello", "estiramiento de cuello"] },
  { id: "b102", n: "Círculos de brazos", zona: 8, reg: "chk", sin: ["rotaciones de hombro"] },
  { id: "b103", n: "Pase de hombros con palo", zona: 8, reg: "chk", sin: ["dislocaciones con palo", "pass through"] },
  { id: "b104", n: "Movilidad de muñecas", zona: 8, reg: "chk", sin: ["circulos de muñeca"] },
  { id: "b105", n: "Estiramiento de dorsal", zona: 8, reg: "chk", sin: ["dorsal en pared"] },
  { id: "b106", n: "Cobra", zona: 8, reg: "chk", sin: ["perro boca arriba"] },
  { id: "b107", n: "Perro boca abajo", zona: 8, reg: "chk", sin: ["downward dog"] },
  { id: "b108", n: "Torsión lumbar tumbado", zona: 8, reg: "chk", sin: ["torsion espinal", "rotacion lumbar"] },
  { id: "b109", n: "Sentadilla profunda mantenida", zona: 8, reg: "chk", sin: ["sentadilla asiatica", "deep squat"] },
  { id: "b110", n: "Estocada con rotación", zona: 8, reg: "chk", sin: ["el mejor estiramiento del mundo", "world greatest stretch"] },
  { id: "b111", n: "Cadera 90/90", zona: 8, reg: "chk", sin: ["90 90", "rotaciones de cadera"] },
  { id: "b112", n: "Balanceo de piernas", zona: 8, reg: "chk", sin: ["leg swings", "pendulos de pierna"] },
  { id: "b113", n: "Estiramiento de aductores", zona: 8, reg: "chk", sin: ["mariposa", "rana"] },
  { id: "b114", n: "Estiramiento de gemelo en pared", zona: 8, reg: "chk", sin: ["soleo", "estiramiento de gemelos"] },
];

// Búsqueda por palabras (propuesta de Iris, 2026-12-08): cada palabra escrita es el principio de alguna palabra del
// texto («press ban» → «Press de banca»). Sin acentos ni mayúsculas; los guiones separan palabras («Gato-camello»).
export const palabras = s => normal(s).split(/[\s-]+/).filter(Boolean);
const coincide = (texto, ps) => { const ws = palabras(texto); return ps.every(p => ws.some(w => w.startsWith(p))); };

// Sinónimo que coincide con lo escrito cuando el nombre no coincide (C4 lo enseña debajo: «también: …»).
export function sinonimoDe(entrada, texto) {
  const ps = palabras(texto);
  if (!ps.length || coincide(entrada.n, ps)) return undefined;
  return entrada.sin?.find(s => coincide(s, ps));
}

// Hasta max entradas: primero el nombre que empieza como lo escrito, luego el nombre por palabras y luego un
// sinónimo; dentro de cada grupo, en el orden de la lista.
export function buscarEjercicio(texto, max = 6) {
  const ps = palabras(texto), entero = normal(texto);
  if (!ps.length) return [];
  const grupo = e => (normal(e.n).startsWith(entero) ? 0 : coincide(e.n, ps) ? 1 : e.sin?.some(s => coincide(s, ps)) ? 2 : -1);
  return BIBLIOTECA.map(e => [grupo(e), e]).filter(([g]) => g >= 0).sort((a, b) => a[0] - b[0]).slice(0, max).map(([, e]) => e);
}

// Entrada cuyo nombre o un sinónimo es exactamente el texto (sin acentos, mayúsculas ni espacios en los extremos).
const POR_NOMBRE = new Map();
for (const e of BIBLIOTECA) for (const s of [e.n, ...(e.sin ?? [])]) if (!POR_NOMBRE.has(normal(s))) POR_NOMBRE.set(normal(s), e);
export const entradaDe = texto => POR_NOMBRE.get(normal(texto)) || undefined;

// Un sinónimo del ejercicio de base id contiene el texto (sin acentos ni mayúsculas). Solo sinónimos: el nombre lo
// mira quien llama.
export function porSinonimo(id, texto) {
  const t = normal(texto);
  return !!t && !!deBase(id)?.sin?.some(s => normal(s).includes(t));
}

// Zona de un ejercicio por su nombre (o un sinónimo) exacto; -1 si no está.
export const zonaDe = nombre => entradaDe(nombre)?.zona ?? -1;

// ---------- La base en el editor (Basti, 2026-12-08) ----------
// La clínica no copia la base: en editor.biblioteca, un id de base guarda solo lo que la clínica le cambia
// ({ n?, vid?, nota?, alt?, def?, oculta? }); zona y registro son siempre los de la base.

const POR_ID = new Map(BIBLIOTECA.map(b => [b.id, b]));
export const deBase = id => POR_ID.get(id);
export const esBase = id => POR_ID.has(id);

// Biblioteca completa del editor: las propias tal cual y cada ejercicio de base con sus cambios (base: true). Uno
// oculto, o que se llama como una propia viva (nombre o sinónimo), va como archivada: no sale en la lista ni al
// añadir, pero los planes que ya lo llevan siguen funcionando. Sin prototipo: bib[id] con un id que no está («toString»)
// da undefined. No muta.
export function conBase(bib) {
  const r = Object.create(null), tapadas = new Set();
  for (const [id, f] of Object.entries(bib)) {
    if (esBase(id)) continue;
    r[id] = f;
    if (!f.archivada) { const b = entradaDe(f.n); if (b) tapadas.add(b.id); }
  }
  for (const b of BIBLIOTECA) {
    const c = bib[b.id] ?? {};
    r[b.id] = { ...c, n: c.n?.trim() ? c.n : b.n, zona: b.zona, reg: b.reg, base: true,
      ...((c.oculta || tapadas.has(b.id)) && { archivada: true }) };
  }
  return r;
}

// Lo que se guarda de un ejercicio de base a partir de su ficha completa: lo distinto de la base. null si nada.
export function cambiosDeBase(id, ficha) {
  const { n, zona, reg, base, archivada, oculta, ...r } = ficha;
  for (const k of Object.keys(r)) if (r[k] === undefined || r[k] === "") delete r[k];
  if (n?.trim() && n.trim() !== deBase(id).n) r.n = n;
  if (oculta === true) r.oculta = true;
  return Object.keys(r).length ? r : null;
}

// editor.biblioteca con la ficha `id` guardada: de una de base, solo lo cambiado (sin nada, se quita). No muta.
export function ponerFicha(bib, id, ficha) {
  const { [id]: _, ...r } = bib, c = esBase(id) ? cambiosDeBase(id, ficha) : ficha;
  return c ? { ...r, [id]: c } : r;
}

// Cómo se registra cada ficha, con el nombre de la ficha y del Excel; topes de Reps (o duración) y de Vídeo, en los
// campos y en el Excel.
export const REG_HOJA = { srp: "Peso y reps", t: "Tiempo", chk: "Casilla" };
export const MAX_REPS = 40, MAX_VIDEO = 300;

// Descanso escrito (campo o Excel) → segundos: «1:30», «90», «90 s» o un número. Vacío → undefined; otra cosa → NaN.
export function segundosDe(x) {
  if (typeof x === "number") return Number.isInteger(x) && x >= 0 ? x : NaN;
  const s = x == null ? "" : String(x).trim();
  if (!s) return undefined;
  const m = /^(\d+):([0-5]\d)$/.exec(s) ?? /^(\d+)\s*s?$/.exec(s);
  return !m ? NaN : m[2] !== undefined ? Number(m[1]) * 60 + Number(m[2]) : Number(m[1]);
}
