// Editor de la fisio (Pro). Las pantallas del plan (PC y móvil) están en web/libre/editor/; aquí, el armazón de Pro y
// el almacén. Lo demás de Pro, de abajo arriba (cada módulo solo importa de los anteriores): sesion.js (ed, nube y
// sincronizar), pant-excel.js, copia.js, entrar.js, planes.js (Mis planes) y equipo.js. La lógica sin pantallas, en
// web/libre/nucleo/ y clientes.js.
import { ultimoPlan, guardarGenerado } from "./clientes.js?v=0.4.0";
import { esc } from "../libre/comun/texto.js?v=0.4.0";
import { conBase, ponerFicha } from "../libre/nucleo/biblioteca.js?v=0.4.0";
import { $, raiz, MOVIL, hoy, ponerPintor, pintar, cerrarDialogo, A } from "../libre/editor/armazon.js?v=0.4.0";
import { v, ponerAlmacen, borrador } from "../libre/editor/estado.js?v=0.4.0";
import { pantBiblioteca, filtrarLista } from "../libre/editor/biblioteca.js?v=0.4.0";
import { pantPlan } from "../libre/editor/plan.js?v=0.4.0";
import { pantGenerar } from "../libre/editor/generar.js?v=0.4.0";
import { pintarMovil, iniciarMovil } from "../libre/editor/movil.js?v=0.4.0";
import { abrirCopiaNube, bannerPestanas, conectar, ed, fichaNueva, guardar, nube, otrasPestanas, recuperacion,
  textoGuardado } from "./sesion.js?v=0.4.0";
import { BOTONES_EXCEL, pantExcel } from "./pant-excel.js?v=0.4.0";
import { copiaVieja, textoCopia } from "./copia.js?v=0.4.0";
import { abrirRecuperacion, pantAcceso } from "./entrar.js?v=0.4.0";
import { CLAVE_VER, borradorDe, cortoDe, cuentaPendientes, guardarBorrador, pantClienteNuevo, pantPautas,
  pantPlanes } from "./planes.js?v=0.4.0";
import { cargarClinica, pantClinica } from "./equipo.js?v=0.4.0";

// Biblioteca completa: la base con los cambios de la clínica y las propias (conBase). Se rehace solo si cambia
// ed.biblioteca. Para leer; lo que se guarda va a ed.biblioteca con ponerFicha.
let bibDe, bibCache;
// Pantalla abierta: bib (F1) · plan (F2) · gen (F3) · planes (F4) · pautas · clinica (el resto de v, en estado.js).
// cli: cliente del borrador abierto en F2. acceso: { modo, msg } mientras no se ha entrado (ver «Entrar»); null, el
// editor. clin: compañeras y códigos de la pantalla Clínica. En Mis planes (F4): orden (estado · apellido · fecha),
// buscaCli, selCli (cliente del panel) y editCab (nom o rev: lo que se edita en la cabecera del panel).
// verPro: clientes de Mis planes, «mios» o «todos» (se recuerda en este navegador).
Object.assign(v, { acceso: null, clin: null, orden: "apellido", buscaCli: "", selCli: null, editCab: null, prov: null,
  verPro: (() => { try { return localStorage.getItem(CLAVE_VER) === "todos" ? "todos" : "mios"; } catch { return "mios"; } })() });

// ---------- Armazón ----------

const NAV = [["bib", "Biblioteca"], ["plan", "Nuevo plan"], ["planes", "Mis planes"], ["pautas", "Pautas guardadas"], ["clinica", "Equipo"]];

function pintarEditor() {
  const movil = MOVIL.matches && !v.acceso && !!nube?.sb;
  raiz.className = movil ? "m" : "ed";
  if (v.acceso) { raiz.innerHTML = pantAcceso(); return; }
  // Aún comprobando la sesión (sin sb hasta abrirNube): la copia de este navegador no se enseña hasta saber quién es
  // (PC compartido).
  if (!nube?.sb) { raiz.innerHTML = ""; return; }
  if (movil) {
    pintarMovil(raiz);
    if (otrasPestanas.size) raiz.querySelector(".m-hd")?.insertAdjacentHTML("afterend", bannerPestanas);
    return;
  }
  const pantallas = { bib: () => pantBiblioteca(BOTONES_EXCEL), excel: pantExcel, plan: () => (borrador() ? pantPlan() : pantClienteNuevo()), gen: pantGenerar, planes: pantPlanes, pautas: pantPautas, clinica: pantClinica };
  // Revisar un cliente que ya tiene planes, o seguir un borrador abierto desde Mis planes, es «Mis planes», no «Nuevo
  // plan» (crítica de Iris, P2). El plan generado, según de dónde se vino.
  const activa = v.desde === "planes" && (v.pant === "plan" || v.pant === "gen") ? "planes"
    : v.pant === "plan" && ed.planes.some(p => p.id === v.cli) ? "planes"
    : v.pant === "gen" ? "plan" : v.pant === "excel" ? "bib" : v.pant;
  const scrollLista = $("items")?.scrollTop;   // la lista de la biblioteca no vuelve arriba al repintar
  raiz.innerHTML = `<nav class="side" aria-label="Editor">
      <div class="brand">EguneEdit<small>${esc(nube.nombreClinica)}</small></div>
      ${NAV.map(([p, t]) => `<button class="nav" data-a="ir" data-p="${p}" ${p === activa ? 'aria-current="page"' : ""}>${t}${p === "planes" ? cuentaPendientes() : ""}</button>`).join("")}
      <div class="grow"></div>
      <button class="copia${copiaVieja() ? " vieja" : ""}" data-a="copia"><b>Copia del equipo</b>${textoCopia()}</button>
      <div class="yo"><span>${esc(nube.nombres[nube.yo] ?? "")}</span><button class="lnk" data-a="salir">Salir</button></div>
    </nav>
    <main class="pane">${otrasPestanas.size ? bannerPestanas : ""}${pantallas[v.pant]()}</main>`;
  if ($("items")) { filtrarLista(); if (scrollLista) $("items").scrollTop = scrollLista; }
}

ponerPintor(pintarEditor);

A.ir = b => {
  v.pant = v.desde = b.dataset.p;
  v.editCab = null;
  v.fichaDia = false;
  if (v.pant === "plan") v.cli = null;   // «Nuevo plan» empieza por elegir cliente
  if (v.pant === "clinica") { v.clin = null; cargarClinica(); }
  pintar();
  scrollTo(0, 0);
};

// ---------- Inicio ----------

// Lo llama inicio.js cuando ya están cargados editor.js y movil.js (lo de Pro del móvil, que importa de aquí).
export function arrancar() {
  iniciarMovil();
  MOVIL.addEventListener("change", () => { cerrarDialogo(); pintar(); });

  // El almacén de Pro (ver estado.js): la copia del equipo (ed) y la nube.
  ponerAlmacen({
    fichas: () => (bibDe === ed.biblioteca ? bibCache : (bibCache = conBase((bibDe = ed.biblioteca)))),
    guardarFicha: (id, f) => guardar({ ...ed, biblioteca: ponerFicha(ed.biblioteca, id, f) }),
    nuevaFicha: async (ficha, boton) => {
      const r = await fichaNueva(ficha, boton);
      if (!r) return null;
      guardar(r.editor);
      return r.id;
    },
    borrador: () => borradorDe(v.cli),
    guardarBorrador,
    enviado: id => ultimoPlan(ed, id),
    generado: plan => { guardar(guardarGenerado(ed, plan, hoy(), nube?.yo)); v.prov = null; },
    corto: cortoDe,
    pautas: () => ed.pautas,
    guardarPautas: lista => guardar({ ...ed, pautas: lista }),
    estadoGuardado: textoGuardado,
    descartable: id => !!ed.borradores[id],
  });

  navigator.storage?.persist?.();   // que el navegador no borre la copia de la nube por falta de espacio
  abrirCopiaNube();
  pintar();
  if (recuperacion) abrirRecuperacion(); else conectar();
}
