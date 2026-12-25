import { plural, slug } from "../libre/comun/texto.js?v=0.9.2";
import { html } from "../libre/comun/html.js?v=0.9.2";
import { REG_HOJA, filasParaHoja, revisarHoja, aplicarHoja } from "./hoja.js?v=0.6.0";
import { hojaExcel, leerExcel } from "./excel.js?v=0.6.0";
import { reservarFichas } from "./red.js?v=0.6.0";
import { $, pintar, aviso, abrirDialogo, cerrarDialogo, A, descargar } from "../libre/editor/armazon.js?v=0.9.2";
import { v, bib } from "../libre/editor/estado.js?v=0.9.2";
import { nombreZona } from "../libre/editor/biblioteca.js?v=0.9.2";
import { ed, guardar, nube, sb, vigente } from "./sesion.js?v=0.6.0";

// ---------- F1 · Biblioteca en Excel (maqueta de Iris, 2026-12-09): solo en el ordenador y la tablet ----------
// Lo que va en cada fila y qué pasa al subirla, en hoja.js; el .xlsx, en excel.js.

export const BOTONES_EXCEL = html`<button class="btn alt" data-a="excelBajar">Descargar en Excel</button><button class="btn alt" data-a="excelSubir">Subir un Excel</button>`;

async function bajarExcel(b, nombre, filas) {
  b.disabled = true;
  try { descargar(nombre, await hojaExcel(filas)); }
  catch { aviso("No se ha podido preparar el Excel. Comprueba la conexión e inténtalo otra vez."); }
  finally { b.disabled = false; }
}
// biblioteca-<equipo>.xlsx (Iris): que no se confunda con el de otro equipo.
A.excelBajar = b => bajarExcel(b, `biblioteca-${slug(nube.nombreClinica) || "equipo"}.xlsx`, filasParaHoja(bib()));
A.excelPlantilla = b => bajarExcel(b, "plantilla-biblioteca.xlsx");
A.excelSubir = () => abrirDialogo(html`<h3>Subir un Excel</h3>
  <ol class="pasos"><li>Descarga la biblioteca en Excel. Si empiezas de cero, <button class="lnk" data-a="excelPlantilla">descarga la plantilla</button>.</li>
    <li>Cambia o añade filas en Excel, Google Sheets, LibreOffice o Numbers. No cambies los títulos de las columnas.</li>
    <li>Súbelo aquí. Antes de guardar verás qué cambia.</li></ol>
  <p class="note">¿Google Sheets? Bájalo antes con Archivo ▸ Descargar ▸ Microsoft Excel (.xlsx).</p>
  <div class="zona-sub" id="zona-sub"><button class="btn" data-a="excelElegir">Elegir el archivo</button><span class="note">o arrástralo aquí · .xlsx</span></div>
  <p class="note">Subir nunca borra ni oculta ejercicios.</p>
  <div class="btns" style="justify-content:flex-end"><button class="btn alt" data-a="cerrar">Cancelar</button></div>`);
A.excelElegir = () => $("archivo-xlsx").click();
$("archivo-xlsx").onchange = ev => {
  const f = ev.target.files[0];
  ev.target.value = "";
  if (f) revisarExcel(f);
};
addEventListener("dragover", ev => { if (ev.target.closest?.("#zona-sub")) ev.preventDefault(); });
addEventListener("drop", ev => {
  if (!ev.target.closest?.("#zona-sub")) return;
  ev.preventDefault();
  const f = ev.dataTransfer.files[0];
  if (f) revisarExcel(f);
});

// Lee el archivo y enseña qué pasaría con cada fila; no se guarda nada hasta «Guardar».
async function revisarExcel(f) {
  cerrarDialogo();
  let r;
  try { r = await leerExcel(f); }
  catch { r = { error: "No se ha podido leer el archivo. Comprueba la conexión e inténtalo otra vez." }; }
  if (r.error) return abrirDialogo(html`<h3>No se puede subir</h3><p>${r.error}</p>
    <div class="btns"><button class="btn" data-a="cerrar">Entendido</button></div>`);
  v.excel = { nombre: f.name, filas: r.filas, rev: revisarHoja(bib(), r.filas), ver: new Set() };
  v.pant = "excel";
  pintar();
  scrollTo(0, 0);
}

const ESTADOS = { error: ["err", "Error"], cambia: ["cam", "Cambia"], nuevo: ["nue", "Nuevo"], repetido: ["ign", "Repetido"], igual: ["", "Igual"] };
const CAMPOS_HOJA = { zona: "zona", reg: "registro", vid: "vídeo", nota: "indicaciones", alt: "alternativas", def: "por defecto" };
function quePasa(r) {
  if (r.estado === "error") return r.error;
  if (r.estado === "repetido") return `Se parece a «${r.parecido}». No se crea.`;
  if (r.estado === "nuevo") return `${nombreZona(String(r.campos.zona))} · ${REG_HOJA[r.campos.reg].toLowerCase()}`;
  if (r.estado === "igual") return "Sin cambios";
  const otros = r.cambios.filter(k => k !== "n").map(k => CAMPOS_HOJA[k]);
  const nombre = r.cambios.includes("n") ? html`Nombre: <span class="ant">${r.antes}</span>${r.n}` : "";
  return html`${nombre}${nombre && otros.length ? " · " : ""}${otros.length ? `Cambia: ${otros.join(", ")}` : ""}`;
}
// Errores, cambian, nuevos y repetidos; los iguales, plegados (Iris). Cambian y nuevos, los 5 primeros y «Ver los otros N».
export function pantExcel() {
  const x = v.excel, por = Object.groupBy(x.rev, r => r.estado), de = e => por[e] ?? [], n = e => de(e).length;
  const guardables = n("cambia") + n("nuevo");
  const fila = r => html`<tr class="${r.estado === "error" ? "err" : ""}"><td class="n">${r.fila}</td>
    <td class="e">${ESTADOS[r.estado][0] ? html`<span class="est ${ESTADOS[r.estado][0]}">${ESTADOS[r.estado][1]}</span>` : ESTADOS[r.estado][1]}</td>
    <td><b>${r.n || "—"}</b></td><td class="q">${quePasa(r)}</td></tr>`;
  const grupo = (e, max, mas) => {
    const xs = de(e), vis = x.ver.has(e) ? xs : xs.slice(0, max);
    return [...vis.map(fila), xs.length > vis.length
      ? html`<tr class="mas"><td colspan="4"><button class="lnk" data-a="excelVer" data-e="${e}">${mas(xs.length - vis.length)}</button></td></tr>` : ""];
  };
  const filas = [grupo("error", Infinity), grupo("cambia", 5, k => (k === 1 ? "Ver el otro que cambia" : `Ver los otros ${k} que cambian`)),
    grupo("nuevo", 5, k => (k === 1 ? "Ver el otro nuevo" : `Ver los otros ${k} nuevos`)), grupo("repetido", Infinity),
    grupo("igual", 0, k => (k === 1 ? "Ver el igual" : `Ver los ${k} iguales`))];
  const cuenta = [["error", "con error", "con error"], ["cambia", "cambia", "cambian"], ["nuevo", "nuevo", "nuevos"], ["repetido", "repetido", "repetidos"], ["igual", "igual", "iguales"]]
    .filter(([e]) => n(e)).map(([e, uno, varios]) => html`<span${e === "error" ? html` class="e"` : ""}><b>${n(e)}</b> ${n(e) === 1 ? uno : varios}</span>`);
  const nota = n("error") ? `${n("error") === 1 ? "La fila con error no se sube" : `Las ${n("error")} filas con error no se suben`}. Corrígelas en el Excel y vuelve a subirlo, o guarda el resto.`
    : guardables ? "Los cambios le llegan a cada cliente con el siguiente plan que le envíes." : "No hay nada que cambiar.";
  // Todo igual (Iris): sin tabla ni «Guardar 0 cambios»; solo «Volver» y, si se quiere, ver los iguales.
  if (x.rev.length && n("igual") === x.rev.length && !x.ver.has("igual"))
    return html`<div class="ph"><div><h2>Revisar el Excel</h2><p class="note">${x.nombre} · ${plural(x.rev.length, "fila", "filas")}.</p></div></div>
    <p class="vacia">El Excel es igual que la biblioteca. No hay nada que guardar.
      <button class="lnk" data-a="excelVer" data-e="igual">${n("igual") === 1 ? "Ver el igual" : `Ver los ${n("igual")} iguales`}</button></p>
    <div class="bar-b"><span class="note"></span><div class="btns"><button class="btn" data-a="excelCancelar">Volver</button></div></div>`;
  return html`<div class="ph"><div><h2>Revisar el Excel</h2><p class="note">${x.nombre} · ${plural(x.rev.length, "fila", "filas")}. Aún no se ha guardado nada.</p></div></div>
    ${x.rev.length ? html`<div class="cuenta">${cuenta}</div>
    <div class="tw"><table class="rev"><thead><tr><th>Fila</th><th>Estado</th><th>Ejercicio</th><th>Qué pasa</th></tr></thead><tbody>${filas}</tbody></table></div>`
    : html`<p class="vacia">El Excel no tiene filas con ejercicios.</p>`}
    <div class="bar-b"><span class="note">${nota}</span>
      <div class="btns"><button class="btn alt" data-a="excelCancelar">Cancelar</button>
      <button class="btn" data-a="excelGuardar" ${guardables ? "" : "disabled"}>Guardar ${plural(guardables, "cambio", "cambios")}</button></div></div>`;
}
A.excelVer = b => { v.excel.ver.add(b.dataset.e); pintar(); };
A.excelCancelar = () => { v.excel = null; v.pant = "bib"; pintar(); };
// Los nuevos toman ids de la clínica (como fichaNueva): pide conexión. El editor se toma después de la espera.
A.excelGuardar = async b => {
  // Si una compañera ha cambiado la biblioteca mientras se revisaba, se vuelve a revisar antes de guardar nada.
  const otra = revisarHoja(bib(), v.excel.filas);
  if (JSON.stringify(otra) !== JSON.stringify(v.excel.rev)) {
    v.excel.rev = otra;
    pintar();
    return aviso("La biblioteca ha cambiado mientras revisabas: mira la tabla otra vez antes de guardar.");
  }
  const { rev } = v.excel, nuevos = rev.filter(r => r.estado === "nuevo").length, cambios = rev.filter(r => r.estado === "cambia").length;
  const n = nube;
  b.disabled = true;
  let ids;
  try { ids = await reservarFichas(sb, n.clinica, nuevos); }
  catch { b.disabled = false; return aviso("Para guardar hace falta conexión. Inténtalo en un momento."); }
  if (!vigente(n)) return;
  guardar(aplicarHoja(ed, rev, ids));
  v.excel = null;
  v.pant = "bib";
  pintar();
  aviso(`Biblioteca guardada: ${[cambios && plural(cambios, "cambio", "cambios"), nuevos && plural(nuevos, "ejercicio nuevo", "ejercicios nuevos")].filter(Boolean).join(" y ")}.`);
};
