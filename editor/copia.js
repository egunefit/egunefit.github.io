import { ErrorPlan } from "../libre/nucleo/formato.js?v=0.9.3";
import { exportarEditor, leerEditor, migrarEditor } from "./clientes.js?v=0.6.2";
import { html } from "../libre/comun/html.js?v=0.9.3";
import { esBase } from "../libre/nucleo/biblioteca.js?v=0.9.3";
import { idsAlSubir, cambiarIds, juntar } from "./nube.js?v=0.6.2";
import { reservarFichas } from "./red.js?v=0.6.2";
import { $, hoy, fecha, diasDesde, pintar, aviso, abrirDialogo, cerrarDialogo, A, descargar } from "../libre/editor/armazon.js?v=0.9.3";
import { CLAVE, ed, guardar, leerLocal, nube, repintar, resumenEditor, sb } from "./sesion.js?v=0.6.2";

// ---------- Copia del editor ----------

// Aviso a los 7 días (Basti, 2026-11-19), o si hay algo que proteger y nunca se ha copiado.
export const copiaVieja = () => (ed.ultimaCopia ? diasDesde(ed.ultimaCopia) >= 7 : ed.planes.length > 0 || Object.keys(ed.biblioteca).length > 0);
export function textoCopia() {
  if (!ed.ultimaCopia) return "Aún no has hecho ninguna";
  const n = diasDesde(ed.ultimaCopia);
  return `Última copia: ${n === 0 ? "hoy" : n === 1 ? "ayer" : `hace ${n} días`}`;
}
// La copia es de cada navegador (`ultimaCopia` no es una fila): el aviso le sale a cada fisio.
export const bannerCopia = () => html`<div class="banner"><span><b>Haz una copia del equipo.</b> Descárgala cada semana y guárdala en tu nube o en un pendrive.</span>
  <button class="btn sm" data-a="descargarCopia">Descargar copia</button></div>`;

A.copia = () => abrirDialogo(html`<h3>Copia del equipo</h3>
  <p>Biblioteca, pautas y planes están guardados en la nube de ${nube.nombreClinica}. Una copia del equipo en archivo los protege si algo falla.</p>
  <p class="note">${textoCopia()}. El equipo tiene ${resumenEditor(ed)}.</p>
  <div class="btns"><button class="btn" data-a="descargarCopia">Descargar copia</button>
  <button class="btn alt" data-a="cerrar">Cerrar</button></div>
  <p class="note">¿Tienes una copia de antes? <button class="lnk" data-a="importarCopia">Subir una copia al equipo</button></p>`);

A.descargarCopia = () => {
  descargar(`copia-editor-${hoy()}.json`, exportarEditor(ed, hoy()));
  cerrarDialogo();
  guardar({ ...ed, ultimaCopia: hoy() });
  pintar();
  aviso("Copia descargada. Guárdala en tu nube o en un pendrive.");
};
A.importarCopia = () => $("archivo").click();
let leido;   // la copia elegida, a la espera de «Sustituir»
$("archivo").onchange = async ev => {
  const f = ev.target.files[0];
  ev.target.value = "";
  if (!f) return;
  try {
    leido = leerEditor(await f.text());
  } catch (e) {
    if (!(e instanceof ErrorPlan)) throw e;
    return abrirDialogo(html`<h3>No es una copia</h3>
      <p>«${f.name}» no es una copia del equipo (o del editor de antes) o está dañada. No se ha cambiado nada.</p>
      <div class="btns"><button class="btn" data-a="cerrar">Entendido</button></div>`);
  }
  // En la nube no sustituye nada (borraría lo de las compañeras): se añade a la clínica.
  abrirDialogo(html`<h3>¿Subir esta copia al equipo?</h3>
    <p>La copia${leido.fecha ? ` del ${fecha(leido.fecha)}` : ""} tiene ${resumenEditor(leido.editor)}.</p>
    <p>Se añade a lo que ya tiene ${nube.nombreClinica}: no se borra ni se cambia nada.</p>
    <p class="note">Si ya la habías subido, sus ejercicios saldrían repetidos.</p>
    <div class="btns"><button class="btn" data-a="importarSi">Subir al equipo</button>
    <button class="btn alt" data-a="cerrar">Cancelar</button></div>`);
};
A.importarSi = async b => {
  b.disabled = true;
  if (!await subirEditor(leido.editor)) { b.disabled = false; return; }
  cerrarDialogo();
  aviso(`Copia subida al equipo: ${resumenEditor(leido.editor)}`);
};
// ---------- Subir a la clínica lo de este navegador o una copia ----------

// Añade a la clínica un editor (el de este navegador o una copia) sin quitar ni cambiar nada de lo que hay. Los ids
// de sus fichas los da la clínica (ver idsAlSubir), así que pide conexión. Devuelve si se ha guardado. Lo de antes
// de las zonas y los apellidos sube migrado.
async function subirEditor(antes) {
  const origen = migrarEditor(antes);
  const ids = Object.keys(origen.biblioteca).filter(id => !esBase(id));   // los de base tienen el mismo id en todas
  const pedir = n => reservarFichas(sb, nube.clinica, n);
  let mapa = {};
  try {
    if (ids.length) {
      const [primero] = await pedir(1), r = idsAlSubir(ids, primero);
      if (r.conservar) await pedir(r.gastar);
      else {
        const nuevos = [primero, ...await pedir(r.faltan)];
        mapa = Object.fromEntries(ids.map((id, i) => [id, nuevos[i]]));
      }
    }
  } catch {
    aviso("Para subir al equipo hace falta conexión. Inténtalo en un momento.");
    return false;
  }
  guardar(juntar(ed, cambiarIds(origen, mapa)));
  repintar();
  return true;
}

// Ya subido, lo de este navegador se aparta (no se borra) para que no se ofrezca otra vez.
A.subirLocal = async b => {
  const local = leerLocal();
  if (!local) return cerrarDialogo();
  b.disabled = true;
  if (!await subirEditor(local)) { b.disabled = false; return; }
  try { localStorage.setItem(`${CLAVE}-subido-${Date.now()}`, localStorage.getItem(CLAVE)); } catch {}
  try { localStorage.removeItem(CLAVE); } catch {}
  cerrarDialogo();
  repintar();
  aviso(`Subido al equipo: ${resumenEditor(local)}`);
};
