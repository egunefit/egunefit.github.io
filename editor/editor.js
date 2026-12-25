// Editor de la fisio (Pro). Las pantallas del plan (PC y móvil) están en web/libre/editor/; aquí, el armazón de Pro y
// el almacén. Lo demás de Pro, de abajo arriba (cada módulo solo importa de los anteriores): sesion.js (ed, nube y
// sincronizar), pant-excel.js, copia.js, entrar.js, planes.js (Mis planes) y equipo.js. La lógica sin pantallas, en
// web/libre/nucleo/ y clientes.js.
import { ultimoPlan, guardarGenerado, paraGenerar } from "./clientes.js?v=0.6.1";
import { html, pon } from "../libre/comun/html.js?v=0.9.2";
import { conBase, ponerFicha } from "../libre/nucleo/biblioteca.js?v=0.9.2";
import { $, raiz, MOVIL, hoy, ponerPintor, pintar, cerrarDialogo, A } from "../libre/editor/armazon.js?v=0.9.2";
import { v, ponerAlmacen, borrador } from "../libre/editor/estado.js?v=0.9.2";
import { pantBiblioteca, filtrarLista } from "../libre/editor/biblioteca.js?v=0.9.2";
import { pantPlan } from "../libre/editor/plan.js?v=0.9.2";
import { pantGenerar } from "../libre/editor/generar.js?v=0.9.2";
import { pintarMovil, iniciarMovil } from "../libre/editor/movil.js?v=0.9.2";
import { abrirCopiaNube, bannerPestanas, borradorGuardado, clienteBorrado, conectar, ed, fichaNueva, guardar, nube, otrasPestanas, recuperacion,
  textoGuardado } from "./sesion.js?v=0.6.1";
import { BOTONES_EXCEL, pantExcel } from "./pant-excel.js?v=0.6.1";
import { copiaVieja, textoCopia } from "./copia.js?v=0.6.1";
import { abrirRecuperacion, pantAcceso } from "./entrar.js?v=0.6.1";
import { CLAVE_VER, borradorDe, cortoDe, cuentaPendientes, guardarBorrador, pantClienteNuevo, pantPautas,
  pantPlanes } from "./planes.js?v=0.6.1";
import { cargarClinica, pantClinica } from "./equipo.js?v=0.6.1";
import { segTema } from "./apariencia.js?v=0.6.1";
import "./textos.js?v=0.6.1";   // los de Pro, en las pantallas compartidas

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
  if (v.acceso) return pon(raiz, pantAcceso());
  // Aún comprobando la sesión (sin sb hasta abrirNube): la copia de este navegador no se enseña hasta saber quién es
  // (PC compartido).
  if (!nube?.sb) return pon(raiz, "");
  if (movil) {
    pintarMovil(raiz);
    const cabecera = raiz.querySelector(".m-hd");
    if (otrasPestanas.size && cabecera) pon(cabecera, bannerPestanas, "afterend");
    return;
  }
  const pantallas = { bib: () => pantBiblioteca(BOTONES_EXCEL), excel: pantExcel, plan: () => (borrador() ? pantPlan() : pantClienteNuevo()), gen: pantGenerar, planes: pantPlanes, pautas: pantPautas, clinica: pantClinica };
  // Revisar un cliente que ya tiene planes, o seguir un borrador abierto desde Mis planes, es «Mis planes», no «Nuevo
  // plan» (crítica de Iris, P2). El plan generado, según de dónde se vino.
  const activa = v.desde === "planes" && (v.pant === "plan" || v.pant === "gen") ? "planes"
    : v.pant === "plan" && ed.planes.some(p => p.id === v.cli) ? "planes"
    : v.pant === "gen" ? "plan" : v.pant === "excel" ? "bib" : v.pant;
  const scrollLista = $("items")?.scrollTop;   // la lista de la biblioteca no vuelve arriba al repintar
  pon(raiz, html`<nav class="side" aria-label="Editor">
      <div class="brand">EguneFit Pro<small>${nube.nombreClinica}</small></div>
      ${NAV.map(([p, t]) => html`<button class="nav" data-a="ir" data-p="${p}" ${p === activa ? html`aria-current="page"` : ""}>${t}${p === "planes" ? cuentaPendientes() : ""}</button>`)}
      <div class="grow"></div>
      <div class="apar"><b id="tema-t">Apariencia</b>${segTema()}</div>
      <button class="copia${copiaVieja() ? " vieja" : ""}" data-a="copia"><b>Copia del equipo</b>${textoCopia()}</button>
      <div class="yo"><span>${nube.nombres[nube.yo]}</span><button class="lnk" data-a="salir">Salir</button></div>
    </nav>
    <main class="pane">${otrasPestanas.size ? bannerPestanas : ""}${pantallas[v.pant]()}</main>`);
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

// Lo llama inicio.js cuando ya están cargados editor.js y movil.js (lo de Pro del móvil).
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
    // De un cliente borrado no se guarda; el aviso lo da cortoDe, que va después.
    generado: plan => { if (!clienteBorrado(plan.id)) guardar(guardarGenerado(ed, plan, hoy(), nube?.yo)); v.prov = null; },
    corto: cortoDe,
    pautas: () => ed.pautas,
    guardarPautas: lista => guardar({ ...ed, pautas: lista }),
    estadoGuardado: textoGuardado,
    descartable: id => !!borradorGuardado(id),
    paraGenerar,
    enlaceCompleto: true,   // con n y reg de las fichas de base: las apps de Go viejas los necesitan (ADR 0078)
  });

  navigator.storage?.persist?.();   // que el navegador no borre la copia de la nube por falta de espacio
  abrirCopiaNube();
  pintar();
  if (recuperacion) abrirRecuperacion(); else conectar();
}
