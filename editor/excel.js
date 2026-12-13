// La biblioteca en un .xlsx de verdad (Basti, 2026-12-09: la mayoría no sabe qué es un CSV), con ExcelJS 4.4.0
// (vendor/exceljs.js, `npm run vendor`): se carga solo al descargar o subir, son 860 KB. Lo que va en cada fila y qué
// pasa con ella al subir, en hoja.js.
import { COLUMNAS, REG_HOJA, MAX_FILAS } from "./hoja.js?v=20261213-2";
import { ZONAS, SIN_ZONA } from "../app/biblioteca.js?v=20261213-2";

export const MAX_BYTES = 2 * 1024 * 1024;

let carga;
const libreria = () => (carga ??= new Promise((ok, mal) => {
  const s = document.createElement("script");
  s.src = "vendor/exceljs.js";
  s.onload = () => ok(globalThis.ExcelJS);
  s.onerror = () => { carga = null; s.remove(); mal(new Error("No se ha podido cargar")); };
  document.head.append(s);
}));

const ANCHOS = [32, 18, 16, 34, 50, 40, 8, 10, 10, 10];
// Tres filas de ejemplo de la plantilla (las de la maqueta de Iris).
const EJEMPLO = [
  ["Sentadilla copa", "Piernas", "Peso y reps", "https://youtu.be/abc123def45", "Codos entre las rodillas al bajar.", "", 3, "10", "1:30", ""],
  ["Plancha frontal", "Core", "Tiempo", "", "", "", 3, "30 s", "", ""],
  ["Gato-camello", "Movilidad", "Casilla", "", "", "", "", "", "", ""],
];

// .xlsx con la cabecera, las filas y, hasta la fila MAX_FILAS + 1, listas desplegables en Zona y «Se registra con».
// El id (J) va oculto; la hoja, sin proteger (Iris; Basti, 2026-12-09): protegida, Excel amplía «Ordenar» a la J y da
// error, y la revisión no se fía del id. Todo como texto, salvo Series: «1:30» u «8-12» no se convierten en hora o fecha.
export async function hojaExcel(filas = EJEMPLO) {
  const ExcelJS = await libreria();
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Biblioteca", { views: [{ state: "frozen", ySplit: 1 }] });
  ws.columns = COLUMNAS.map((_, i) => ({ width: ANCHOS[i], style: i === 6 ? {} : { numFmt: "@" } }));
  ws.getColumn(10).hidden = true;
  const cab = ws.addRow(COLUMNAS);
  cab.font = { bold: true };
  cab.eachCell(c => { c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE2EFE9" } }; });
  for (const f of filas) ws.addRow(f.map(x => (x === "" ? null : x)));
  const lista = (xs, titulo) => ({ type: "list", allowBlank: true, formulae: [`"${xs.join(",")}"`],
    showErrorMessage: true, errorTitle: titulo, error: "Elige una de la lista." });
  const zonas = lista([SIN_ZONA, ...ZONAS], "Zona"), regs = lista(Object.values(REG_HOJA), "Se registra con");
  ws.dataValidations.add(`B2:B${MAX_FILAS + 1}`, zonas);   // un rango: sin crear 2000 celdas vacías
  ws.dataValidations.add(`C2:C${MAX_FILAS + 1}`, regs);
  return new Blob([await wb.xlsx.writeBuffer()], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

// Valor de una celda tal como se escribió: texto enriquecido, enlace o fórmula, a su texto. Una hora en Descanso
// (Excel convierte «1:30» en 1 h 30 min si la celda no es de texto) vuelve a «1:30».
function valor(c, col) {
  const x = c.value;
  if (x == null) return null;
  if (x instanceof Date) {
    const h = x.getUTCHours(), m = x.getUTCMinutes(), s = x.getUTCSeconds();
    if (col !== 9) return x.toISOString().slice(0, 10);
    return s ? `${h * 60 + m}:${String(s).padStart(2, "0")}` : `${h}:${String(m).padStart(2, "0")}`;
  }
  return texto(x, col);
}
// Texto enriquecido, enlace (en Vídeo, su dirección), resultado de fórmula o error (#N/A), a texto.
function texto(x, col) {
  if (x == null || typeof x !== "object") return x ?? null;
  if (x.richText) return x.richText.map(t => t.text).join("");
  if (x.hyperlink && col === 4) return x.hyperlink;
  if ("result" in x) return texto(x.result, col);
  if (x.error) return x.error;
  return "text" in x ? texto(x.text, col) : null;
}

// Filas del primer libro del archivo: { filas: [{ fila, v }] } o { error } (no es un .xlsx, otras columnas,
// demasiado grande).
export async function leerExcel(archivo) {
  if (archivo.size > MAX_BYTES) return { error: "El archivo pasa de 2 MB: no parece la biblioteca. Sube el que descargaste." };
  const ExcelJS = await libreria();
  const wb = new ExcelJS.Workbook();
  try { await wb.xlsx.load(await archivo.arrayBuffer()); }
  catch { return { error: "No se puede leer: tiene que ser un Excel (.xlsx). Si lo tienes en Google Sheets, descárgalo como Microsoft Excel." }; }
  const ws = wb.worksheets[0];
  const titulo = c => String(valor(ws.getCell(1, c), c) ?? "").trim().toLowerCase();
  if (!ws || COLUMNAS.slice(0, 9).some((t, i) => titulo(i + 1) !== t.toLowerCase()))
    return { error: `La primera fila tiene que llevar los títulos de la plantilla: ${COLUMNAS.slice(0, 9).join(", ")}.` };
  // Sin proteger se pueden añadir columnas: el id (oculto) tiene que seguir en la J, o no estar (una hoja hecha a mano).
  const j = titulo(10);
  if ((j && j !== "id") || titulo(11) === "id")
    return { error: `Hay columnas de más: deja solo las de la plantilla (${COLUMNAS.slice(0, 9).join(", ")}).` };
  const filas = [];
  ws.eachRow((r, n) => { if (n > 1) filas.push({ fila: n, v: COLUMNAS.map((_, i) => valor(r.getCell(i + 1), i + 1)) }); });
  if (filas.length > MAX_FILAS) return { error: `Como mucho ${MAX_FILAS} filas.` };
  return { filas };
}
