// ---------- F3 · Generar ----------
// El plan del borrador, su enlace (corto si el almacén sabe hacerlo: almacen.corto) y la vista previa. «Volver a
// editar» (data-a="volverEditar") lo define quien monta el editor.
import { ErrorPlan } from "../nucleo/formato.js?v=0.4.0";
import { generarPlan } from "../nucleo/edicion.js?v=0.4.0";
import { aEnlace } from "../nucleo/enlace.js?v=0.4.0";
import { exportarPlan } from "../nucleo/archivo.js?v=0.4.0";
import { esc, slug, coma } from "../comun/texto.js?v=0.4.0";
import { hoy, fecha, pintar, aviso, abrirDialogo, A, descargar } from "./armazon.js?v=0.4.0";
import { v, almacen, bib, borrador } from "./estado.js?v=0.4.0";

export const MAX_ENLACE =7 * 1024;   // lo que cabe con holgura en WhatsApp y correo (maqueta de Iris)
// La app del cliente se publica junto al editor, en carpetas hermanas: así se instalan por separado en el mismo
// móvil (con la app en la raíz, el editor quedaba dentro de su ámbito y Android lo abría en ella; Basti, 2026-11-29).
export const APP_URL =new URL("../app/", location.href).href;
export const urlDe =async plan => `${APP_URL}#${await aEnlace(plan)}`;
const kb = n => `${coma((n / 1024).toFixed(1))} KB`;
const entradas = plan => plan.dias.flatMap(d => d.bloques.flatMap(b => b.ej));

// Del borrador al plan; si no se puede, diálogo con lo que falta y null.
function planDelBorrador() {
  try {
    return generarPlan(borrador(), bib(), hoy());
  } catch (e) {
    if (!(e instanceof ErrorPlan)) throw e;
    abrirDialogo(`<h3>Aún no se puede generar</h3><ul>${e.message.split("\n").map(m => `<li>${esc(m)}</li>`).join("")}</ul>
      <div class="btns"><button class="btn" data-a="cerrar">Volver al plan</button></div>`);
    return null;
  }
}

// La ventana se abre antes del await: después, Safari ya no lo cuenta como un clic y la bloquea.
export async function abrirVista(plan) {
  const w = window.open("", "vista-previa", "popup,width=420,height=860");
  if (!w) return aviso("El navegador ha bloqueado la ventana. Permite las ventanas emergentes de esta página.");
  try { w.location.href = `${APP_URL}?vista#${await aEnlace(plan)}`; }
  catch { w.close(); aviso(NO_VISTA); }   // si no, la ventana se quedaba en blanco
}
export const NO_VISTA ="No se ha podido preparar la vista previa de este plan.";
A.vistaPrevia = () => { const p = planDelBorrador(); if (p) abrirVista(p); };

// Lo más que guarda Supabase de un enlace corto: 100 000 caracteres cifrados (esquema.sql, tabla enlaces), unos 73 KB
// del enlace sin cifrar. Con los topes no se llega ni con todo lleno (Basti, 2026-12-08); si un plan se pasa, no se
// genera: se dice cuánto ocupa y qué acortar.
const MAX_PLAN = 73 * 1024;
export async function planParaGenerar() {
  const plan = planDelBorrador();
  if (!plan) return null;
  const n = (await aEnlace(plan)).length;
  if (n <= MAX_PLAN) return plan;
  abrirDialogo(`<h3>El plan es demasiado grande</h3><p>Ocupa ${kb(n)} y el máximo es ${kb(MAX_PLAN)}. Acorta las notas, las indicaciones de los ejercicios o las pautas.</p>
    <div class="btns"><button class="btn" data-a="cerrar">Volver al plan</button></div>`);
  return null;
}
// El botón, desactivado mientras tanto: un doble clic creaba dos enlaces cortos (también en el móvil).
A.generar = async b => {
  b.disabled = true;
  try {
    const plan = await planParaGenerar();
    if (!plan) return;
    almacen.generado(plan);
    await mostrarGenerado(plan);
  } finally { b.disabled = false; }
};

// v.gen: el plan generado que enseña F3 y su enlace (también para «Reenviar» desde Mis planes).
export async function mostrarGenerado(plan) {
  const url = await urlDe(plan);
  v.gen = { plan, url, corto: (await almacen.corto?.(url, plan.id)) ?? null };
  v.pant = "gen";
  pintar();
  scrollTo(0, 0);
}

export function pantGenerar() {
  const { plan, url, corto } = v.gen, n = new TextEncoder().encode(url).length, cabe = !!corto || n <= MAX_ENLACE;
  const enviar = corto ?? url, visto = enviar.length > 140 ? `${enviar.slice(0, 90)}…${enviar.slice(-30)}` : enviar;
  const total = entradas(plan).length;
  return `<div class="ph"><div><h2>Plan de ${esc(plan.cli)} · listo</h2>
      <p class="note">Plan ${plan.rev} · ${fecha(plan.fecha)} · ${plan.dias.length} ${plan.dias.length === 1 ? "día" : "días"} · ${total} ${total === 1 ? "ejercicio" : "ejercicios"} · ${plan.pautas.length} ${plan.pautas.length === 1 ? "pauta" : "pautas"}</p></div>
      <button class="btn alt sm" data-a="volverEditar">← Volver a editar</button></div>
    <div class="gen">
      <div class="form">
        <div class="f"><span class="lbl">Enlace del plan</span><div class="link" title="${esc(enviar)}">${esc(visto)}</div></div>
        ${corto ? `<p class="note">Caduca en 30 días. Si no lo abre a tiempo, reenvíalo desde Mis planes. Ocupa ${kb(n)} de ${kb(MAX_PLAN)}.</p>`
        : `<div><div class="meter${cabe ? "" : " over"}" role="meter" aria-valuemin="0" aria-valuemax="${MAX_ENLACE}" aria-valuenow="${n}" aria-label="Tamaño del enlace">
          <i style="width:${Math.min(100, (n / MAX_ENLACE) * 100)}%"></i></div>
          <p class="note">${kb(n)} de ${kb(MAX_ENLACE)} · ${cabe ? "cabe en WhatsApp y correo." : '<span class="warn">demasiado largo para enviarlo como enlace. Envía el archivo .plan o quita ejercicios o pautas.</span>'}</p>
          <p class="note">Sin conexión no se ha podido hacer el enlace corto. Este es el largo: funciona igual.</p></div>`}
        <div class="btns">
          ${cabe ? '<button class="btn" data-a="copiarEnlace">Copiar enlace</button>' : ""}
          ${cabe && navigator.share ? '<button class="btn alt" data-a="compartirEnlace">Compartir…</button>' : ""}
          <button class="btn ${cabe ? "alt" : ""}" data-a="descargarPlan">Descargar archivo .plan</button>
          <button class="btn alt" data-a="vistaGenerado">Vista previa en móvil</button>
        </div>
      </div>
      <div class="box"><p class="t">Antes de enviarlo</p><div class="chk">
        <div><span class="okc">✓</span>Guardado en Mis planes como plan&nbsp;${plan.rev}</div>
        <div><span class="okc">✓</span>${corto ? "Fichas, pautas y nota van cifradas: solo las lee quien tenga el enlace"
          : "Fichas, pautas y nota van dentro del enlace: no hay nada que publicar"}</div>
        ${plan.rev > 1 ? '<div><span class="okc">✓</span>Los ejercicios que siguen conservan su historial en el móvil del cliente</div>' : ""}
        <div><span class="warn">!</span>Un enlace abierto después sustituye el plan: si envías dos, vale el más reciente</div>
      </div></div>
    </div>`;
}

A.copiarEnlace = async () => {
  try {
    await navigator.clipboard.writeText(v.gen.corto ?? v.gen.url);
    aviso("Enlace copiado. Pégalo en WhatsApp o en un correo.");
  } catch {
    aviso("No se ha podido copiar. Usa «Descargar archivo .plan».");
  }
};
A.compartirEnlace = async () => {
  try { await navigator.share({ title: "Tu plan de entreno", url: v.gen.corto ?? v.gen.url }); } catch {}
};
A.descargarPlan = () => {
  const { plan } = v.gen;
  descargar(`plan-${slug(plan.cli)}-rev${plan.rev}.plan`, exportarPlan(plan));
};
A.vistaGenerado = () => abrirVista(v.gen.plan);
