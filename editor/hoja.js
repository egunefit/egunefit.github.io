// La biblioteca en Excel (maqueta de Iris, aprobada por Basti el 2026-12-09), sin la librería: qué filas salen al
// descargar, qué pasa con cada fila al subir y cómo queda la biblioteca. excel.js lee y escribe el .xlsx (ExcelJS).
// Columnas A-I y el id en la J, oculta: empareja cada fila con su ejercicio aunque cambie el nombre.
import { TOPES, largo, normal, urlVideo, nuevaFicha, alternativas } from "../app/nucleo.js?v=0.2.0";
import { ZONAS, SIN_ZONA, REG_DE_ZONA, entradaDe, conBase, ponerFicha } from "../app/biblioteca.js?v=0.2.0";

export const COLUMNAS = ["Nombre", "Zona", "Se registra con", "Vídeo", "Indicaciones", "Alternativas", "Series", "Reps", "Descanso", "id"];
export const REG_HOJA = { srp: "Peso y reps", t: "Tiempo", chk: "Casilla" };
export const MAX_FILAS = 1000;
export const MAX_REPS = 40, MAX_VIDEO = 300;   // caracteres de Reps (o duración) y de Vídeo, en el Excel y en los campos

const orden = new Intl.Collator("es");
const celda = x => (x == null ? "" : String(x).trim());
const mss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
// En la columna Reps: la duración si se registra con tiempo; si no, las repeticiones.
const claveReps = reg => (reg === "t" ? "desc" : "reps");
const vivas = bib => Object.entries(bib).filter(([, f]) => !f.archivada && f.n.trim());

// Descanso escrito en la hoja → segundos: «1:30», «90», «90 s» o un número. Vacío → undefined; otra cosa → NaN.
export function segundosDe(x) {
  if (typeof x === "number") return Number.isInteger(x) && x >= 0 ? x : NaN;
  const s = celda(x);
  if (!s) return undefined;
  const m = /^(\d+):([0-5]\d)$/.exec(s) ?? /^(\d+)\s*s?$/.exec(s);
  return !m ? NaN : m[2] !== undefined ? Number(m[1]) * 60 + Number(m[2]) : Number(m[1]);
}

// Una fila por ejercicio visible, por orden alfabético: lo que lleva el Excel que se descarga.
export function filasParaHoja(bib) {
  return vivas(bib).sort((a, b) => orden.compare(a[1].n, b[1].n)).map(([id, f]) => {
    const def = f.def ?? {}, alt = alternativas(bib, f);
    return [f.n, ZONAS[f.zona] ?? "", REG_HOJA[f.reg], f.vid ?? "", f.nota ?? "", alt.map(a => bib[a].n).join(", "),
      def.series ?? "", def[claveReps(f.reg)] ?? "", def.des != null ? mss(def.des) : "", id];
  });
}

// Ids de las alternativas escritas en una celda, separadas por comas. Un nombre puede llevar comas: en cada sitio se
// prueba primero el trozo más largo que sea un nombre conocido. { ids } o { mal: el trozo que no se reconoce }.
function leerAlternativas(texto, nombres) {
  const partes = texto.split(","), ids = [];
  for (let i = 0; i < partes.length;) {
    if (!partes[i].trim()) { i++; continue; }
    let k = partes.length;
    while (k > i && !nombres.has(normal(partes.slice(i, k).join(",")))) k--;
    if (k === i) return { mal: partes[i].trim() };
    ids.push(nombres.get(normal(partes.slice(i, k).join(","))));
    i = k;
  }
  return { ids };
}

const iguales = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const ordenado = o => o && Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));

// Qué pasa con cada fila del Excel que se sube, sin cambiar nada: [{ fila, estado, n, id?, error?, cambios?, antes?,
// campos?, parecido? }], en el orden de la hoja y sin las filas vacías. estado: "error" (no se sube), "cambia",
// "nuevo", "repetido" (sin id y con el nombre de uno que ya está: no se crea) o "igual". campos: lo que cambia, con
// null para quitar. Subir nunca borra ni oculta (Basti): lo que no está en la hoja se queda como está.
export function revisarHoja(bib, filas) {
  const llenas = filas.filter(f => f.v.some(x => celda(x)));
  const actuales = new Map(vivas(bib).map(([id, f]) => [normal(f.n), id])), nombres = new Map(actuales);
  // Todos los nombres, también de archivadas (el primero con cada nombre), para avisar de un «repetido».
  const todos = new Map();
  for (const f of Object.values(bib)) if (!todos.has(normal(f.n))) todos.set(normal(f.n), f.n);
  // Nombres nuevos de las filas con id, para usarlos como alternativas de otras filas.
  // seVan: los que el archivo renombra (su nombre de ahora queda libre).
  const seVan = new Set();
  for (const { v } of llenas) {
    const id = celda(v[9]), n = normal(celda(v[0]));
    if (!bib[id] || !n) continue;
    nombres.set(n, id);
    if (n !== normal(bib[id].n)) seVan.add(id);
  }
  // tomados: nombre → fila, de las filas ya revisadas que crean o renombran (dos no pueden acabar igual).
  const vistos = new Set(), tomados = new Map();
  return llenas.map(({ fila, v }) => {
    const [n, zona, reg, vid, nota, alt, series, reps, des, id] = v.map(celda);
    const r = { fila, n, ...(id && { id }) };
    const mal = error => ({ ...r, estado: "error", error });
    const f = id ? bib[id] : undefined;
    if (id && (!f || f.archivada)) return mal("No se reconoce el ejercicio de esta fila (su id, en la columna oculta J). Bórrala o déjala como estaba.");
    if (id && vistos.has(id)) return mal("Este ejercicio sale dos veces en el Excel. Deja solo una fila.");
    if (id) vistos.add(id);
    if (!n) return mal("Falta el nombre.");
    if (largo(n) > TOPES.nombre) return mal(`Nombre de más de ${TOPES.nombre} caracteres.`);
    if (!id) {
      const otro = actuales.has(normal(n)) ? bib[actuales.get(normal(n))].n
        : todos.get(normal(n)) ?? bib[entradaDe(n)?.id]?.n;
      if (otro) return { ...r, estado: "repetido", parecido: otro };
      if (tomados.has(normal(n))) return { ...r, estado: "repetido", parecido: `fila ${tomados.get(normal(n))}` };
    }
    // Zona vacía (o «Sin zona»): en una propia, sin zona (Basti, 2026-12-09); en una de base, la suya.
    const z = zona && normal(zona) !== normal(SIN_ZONA) ? ZONAS.findIndex(x => normal(x) === normal(zona)) : undefined;
    if (z === -1) return mal(`La zona «${zona}» no existe: elige una de la lista.`);
    const rg = reg ? Object.keys(REG_HOJA).find(k => normal(REG_HOJA[k]) === normal(reg)) : undefined;
    if (reg && !rg) return mal(`«${reg}» no es una forma de registrar: elige una de la lista.`);
    if (f?.base && (z !== undefined && z !== f.zona || rg !== undefined && rg !== f.reg))
      return mal("En los ejercicios de base no se cambian la zona ni cómo se registra.");
    if (vid && !urlVideo(vid)) return mal("El vídeo tiene que ser un enlace que empiece por http:// o https://.");
    if (largo(vid) > MAX_VIDEO) return mal(`Vídeo de más de ${MAX_VIDEO} caracteres.`);
    if (largo(nota) > TOPES.nota) return mal(`Indicaciones de más de ${TOPES.nota} caracteres.`);
    const alts = alt ? leerAlternativas(alt, nombres) : { ids: [] };
    if (alts.mal) return mal(`La alternativa «${alts.mal}» no está en la biblioteca.`);
    if (id && alts.ids.includes(id)) return mal(`La alternativa «${n}» es el mismo ejercicio.`);
    if (series && !(/^\d+$/.test(series) && Number(series) >= 1 && Number(series) <= TOPES.series))
      return mal(`Series: un número del 1 al ${TOPES.series}.`);
    if (largo(reps) > MAX_REPS) return mal(`Reps de más de ${MAX_REPS} caracteres.`);
    const s = segundosDe(des);
    if (Number.isNaN(s) || s > 3600) return mal("Descanso: en minutos y segundos (1:30) o en segundos (90).");
    // Nombre de otro visible (que no se renombra en el archivo): error, salvo una propia con el nombre de base o un
    // sinónimo de uno de base, que lo tapa (Basti, 2026-12-08). Ni dos filas que acaben con el mismo nombre.
    const dueño = actuales.get(normal(n));
    const tapa = f && !f.base && bib[dueño]?.base && entradaDe(n)?.id === dueño;
    // Con el nombre de ahora de otro que el archivo también renombra: error, no intercambio. Es lo que deja ordenar
    // solo A-I (la J oculta se queda atrás) con la hoja sin proteger.
    if (f && dueño && dueño !== id && !tapa) return mal(seVan.has(dueño)
      ? `«${bib[dueño].n}» es el nombre de otro ejercicio de este Excel. Si has ordenado sin la columna oculta J, vuelve a descargarlo; para intercambiar dos nombres, hazlo en dos subidas.`
      : `Ya hay otro ejercicio «${bib[dueño].n}».`);
    if (f && tomados.has(normal(n))) return mal(`Otra fila (la ${tomados.get(normal(n))}) ya se llama «${n}».`);
    const registro = rg ?? f?.reg ?? REG_DE_ZONA[z] ?? "srp";
    // Reps se lee con el registro de la descarga; lo que la hoja no enseña (reps de uno de tiempo…) se conserva.
    const otros = { ...f?.def }, kr = claveReps(f?.reg ?? registro);
    for (const k of ["series", kr, "des"]) delete otros[k];
    const def = { ...otros, ...(series && { series: Number(series) }), ...(reps && { [kr]: reps }), ...(s !== undefined && { des: s }) };
    const nuevo = {
      n, zona: f?.base ? f.zona : z, reg: registro, vid: vid || undefined, nota: nota || undefined,
      alt: alts.ids.length ? alts.ids : undefined, def: Object.keys(def).length ? ordenado(def) : undefined,
    };
    if (!f || seVan.has(id)) tomados.set(normal(n), fila);
    if (!f) {
      return { ...r, estado: "nuevo", campos: Object.fromEntries(Object.entries(nuevo).filter(([, x]) => x !== undefined)) };
    }
    // Como se ve en la hoja: sin espacios en los extremos y solo las alternativas que salen.
    const actual = { ...f, n: f.n.trim(), vid: f.vid?.trim() || undefined, nota: f.nota?.trim() || undefined, alt: alternativas(bib, f) };
    if (!actual.alt.length) delete actual.alt;
    const claves = ["n", ...(f.base ? [] : ["zona", "reg"]), "vid", "nota", "alt", "def"];
    const cambios = claves.filter(k => !iguales(k === "def" ? ordenado(actual.def) : actual[k], nuevo[k]));
    if (!cambios.length) return { ...r, estado: "igual" };
    return { ...r, estado: "cambia", cambios, antes: f.n, campos: Object.fromEntries(cambios.map(k => [k, nuevo[k] ?? null])) };
  });
}

// Biblioteca con las filas «cambia» y «nuevo» de revisarHoja. De las de base se guarda solo lo cambiado; las nuevas
// toman los ids dados (los de la clínica) o, sin ellos, los del contador. No muta.
export function aplicarHoja(editor, revision, ids = []) {
  const completa = conBase(editor.biblioteca);
  let biblioteca = editor.biblioteca;
  for (const r of revision.filter(x => x.estado === "cambia")) {
    const f = { ...completa[r.id] };
    for (const [k, x] of Object.entries(r.campos)) if (x === null) delete f[k]; else f[k] = x;
    biblioteca = ponerFicha(biblioteca, r.id, f);
  }
  let e = { ...editor, biblioteca };
  revision.filter(x => x.estado === "nuevo").forEach((r, i) => { e = nuevaFicha(e, r.campos, ids[i]).editor; });
  return e;
}
