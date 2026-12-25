// Archivos que se guardan y se abren: copia de la app, tabla CSV y archivo .plan. Sin pantallas.
import { ErrorPlan, REGISTROS, futura, esObjeto, migrarPlan, migrarEstado, completarBase, validarPlan, validarEstado,
  exigirIds, idsDeFichas, idsDePlan, idsDeRegistros, idsDeEstado, exigirTipos, tiposDePlan, tiposDePlanGuardado,
  tiposDeBorrador, tiposDeFichas, tiposDeEstado, tiposDeRegistros } from "./formato.js?v=0.9.3";
import { esBase } from "./biblioteca.js?v=0.9.3";
import { planParaEnviar } from "./enlace.js?v=0.9.3";
import { cuenta } from "./estado.js?v=0.9.3";
import { coma } from "../comun/texto.js?v=0.9.3";
import { esFecha } from "../comun/fechas.js?v=0.9.3";

export const APP = "plan-entreno";   // marca de los archivos de EguneFit

export function exportarCopia(estado, fecha) {
  return JSON.stringify({ app: APP, tipo: "copia", fecha, estado });
}

// Tabla de entrenos en CSV para Excel o Sheets en español (solo lectura; para restaurar está la copia):
// `;`, coma decimal y BOM UTF-8. Una fila por ejercicio y día (el registro no guarda cada serie).
// nombre(id) da el nombre de un ejercicio. Mismos registros que el historial: los entrenados y los que llevan nota.
// «Revisión del plan»: la que había en el móvil ese día, para ver dónde cambió la pauta.
export function exportarTabla(estado, nombre) {
  const campo = v => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@]/.test(s)) s = " " + s;   // «-2 kg…» en una nota: que Excel no lo lea como fórmula
    return /[;"\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  const num = n => (n == null ? "" : coma(n));
  const filas = estado.registros.filter(r => cuenta(r) || r.nota)
    .sort((a, b) => a.fecha.localeCompare(b.fecha))   // estable: dentro del día, lo último tocado al final (registrar lo vuelve a poner detrás)
    .map(r => [r.fecha, r.rev, nombre(r.por ?? r.id), r.por ? nombre(r.id) : "", r.series ?? (r.hecho ? "hecho" : ""),
      r.reps, num(r.peso), r.seg, r.esf, r.dolor ? "sí" : "", r.nota]);
  return "﻿" + [["Fecha", "Revisión del plan", "Ejercicio", "En lugar de", "Series", "Reps", "Peso (kg)", "Tiempo (s)", "Esfuerzo", "Me duele", "Nota"], ...filas]
    .map(f => f.map(campo).join(";")).join("\r\n") + "\r\n";
}

// Completo (con n y reg de las fichas de base): en un archivo el tamaño no importa y lo abre cualquier app.
export function exportarPlan(plan) {
  return JSON.stringify({ app: APP, tipo: "plan", plan: planParaEnviar(plan, { completo: true }) });
}

// Copia del editor de Libre: todo lo que guarda en el navegador (editor/almacen.js: { id, biblioteca, borrador,
// enviado, movil? }), para restaurarlo, menos enApp, que solo vale en ese navegador. v: versión de la copia (al subirla,
// migrar en leerPersonal).
export const V_PERSONAL = 1;
export function exportarPersonal({ enApp, ...datos }, fecha) {
  return JSON.stringify({ app: APP, tipo: "personal", v: V_PERSONAL, fecha, datos });
}
// El borrador como lo guarda el editor: un plan sin fichas ni fecha.
const esBorrador = b => esObjeto(b) && typeof b.cli === "string" && Number.isInteger(b.rev) && Array.isArray(b.pautas)
  && esObjeto(b.pesos) && Array.isArray(b.dias) && b.dias.every(d => Array.isArray(d?.bloques) && d.bloques.every(x => Array.isArray(x?.ej)));
// El historial del móvil importado (opcional; editor/almacen.js: importarMovil), con los registros de la app.
// Fechas AAAA-MM-DD: el editor las pinta con fecha(), y una rara lanza (con el historial guardado, en cada pintar).
const esMovil = m => esObjeto(m) && esFecha(m.fecha) && esObjeto(m.nombres)
  && Array.isArray(m.registros) && m.registros.every(r => esObjeto(r) && esFecha(r.fecha) && typeof r.id === "string");
export const fechaDe = d => (esFecha(d.fecha) ? d.fecha : undefined);
// Lector del tipo personal para leerArchivo: { datos, fecha }. Dañada: ErrorPlan; de una versión más nueva: ErrorVersion.
export function leerPersonal(d) {
  futura(d, V_PERSONAL);
  const x = d.datos;
  const ok = d.v === V_PERSONAL && esObjeto(x) && typeof x.id === "string" && x.id !== "" && esObjeto(x.biblioteca)
    && Object.entries(x.biblioteca).every(([id, f]) => esObjeto(f) && (esBase(id) || typeof f.n === "string" && REGISTROS.includes(f.reg)))
    && (x.borrador === null || esBorrador(x.borrador)) && (x.enviado === null || esObjeto(x.enviado))
    && (x.movil === undefined || esMovil(x.movil));
  if (!ok) throw new ErrorPlan("Copia dañada");
  const enviado = x.enviado && migrarPlan(completarBase(x.enviado));
  if (enviado) validarPlan(enviado);
  exigirIds([x.id, ...idsDeFichas(x.biblioteca), ...[x.borrador, enviado].filter(Boolean).flatMap(idsDePlan),
    ...(x.movil ? idsDeRegistros(x.movil.registros, x.movil.nombres) : [])], "Copia dañada");
  exigirTipos(tiposDeFichas(x.biblioteca) && (!x.borrador || tiposDeBorrador(x.borrador)) && (!enviado || tiposDePlanGuardado(enviado))
    && (!x.movil || tiposDeRegistros(x.movil.registros, x.movil.nombres)), "Copia dañada");
  return { datos: { id: x.id, biblioteca: x.biblioteca, borrador: x.borrador, enviado, ...(x.movil && { movil: x.movil }) }, fecha: fechaDe(d) };
}

// Lee un archivo elegido: { tipo: "copia", estado, fecha } o { tipo: "plan", plan }; otro tipo, con su lector:
// lectores[tipo](d) da lo que va junto a { tipo } (d: el archivo ya leído como JSON).
// tipos: los que acepta quien lo abre (la app: plan y copia; el editor de Libre: plan y personal; otros, los suyos).
// Uno conocido que no acepta cuenta como archivo ajeno; uno desconocido, como dañado o de otra versión. Si no sirve,
// ErrorPlan (E4).
const TIPOS = ["plan", "copia", "editor", "personal"];   // editor: copia de otro editor que usa este núcleo; personal: la de Libre
export function leerArchivo(texto, tipos = TIPOS, lectores = {}) {
  let d;
  try { d = JSON.parse(texto); } catch {}
  const ajeno = TIPOS.includes(d?.tipo) && !tipos.includes(d.tipo);
  if (d?.app !== APP || ajeno) throw new ErrorPlan("No es un archivo de EguneFit");
  if (d.tipo === "plan") {
    const plan = migrarPlan(completarBase(d.plan));
    validarPlan(plan);
    exigirIds(idsDePlan(plan), "Plan con formato desconocido");
    exigirTipos(tiposDePlan(plan), "Plan con formato desconocido");
    return { tipo: "plan", plan };
  }
  if (d.tipo === "copia") {
    const estado = migrarEstado(d.estado);
    validarEstado(estado);
    exigirIds(idsDeEstado(estado), "Copia dañada");
    exigirTipos(tiposDeEstado(estado), "Copia dañada");
    return { tipo: "copia", estado, fecha: fechaDe(d) };
  }
  if (Object.hasOwn(lectores, d.tipo)) return { tipo: d.tipo, ...lectores[d.tipo](d) };
  throw new ErrorPlan("Copia dañada");
}
