// Archivos que se guardan y se abren: copia del cliente, tabla CSV y archivo .plan. Sin pantallas.
import { ErrorPlan, migrarPlan, migrarEstado, completarBase, validarPlan, validarEstado } from "./formato.js?v=0.4.0";
import { planDelCliente } from "./enlace.js?v=0.4.0";
import { cuenta } from "./estado.js?v=0.4.0";
import { coma } from "../comun/texto.js?v=0.4.0";

export const APP = "plan-entreno";   // marca de los archivos de EguneFit

export function exportarCopia(estado, fecha) {
  return JSON.stringify({ app: APP, tipo: "copia", fecha, estado });
}

// Tabla de entrenos en CSV para Excel o Sheets en español (solo lectura; para restaurar está la copia):
// `;`, coma decimal y BOM UTF-8. Una fila por ejercicio y día (el registro no guarda cada serie).
// nombre(id) da el nombre de un ejercicio. Mismos registros que el historial: los entrenados y los que llevan nota.
// «Revisión del plan»: la que tenía el cliente ese día, para ver dónde cambió la pauta (Basti, 2026-11-30).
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

export function exportarPlan(plan) {
  return JSON.stringify({ app: APP, tipo: "plan", plan: planDelCliente(plan) });
}

// Lee un archivo elegido: { tipo: "copia", estado, fecha } o { tipo: "plan", plan }; otro tipo, con su lector:
// lectores[tipo](d) da lo que va junto a { tipo } (d: el archivo ya leído como JSON).
// tipos: los que acepta quien lo abre (la app: plan y copia; el editor: editor). Uno conocido que no acepta cuenta
// como archivo ajeno; uno desconocido, como dañado o de otra versión. Si no sirve, ErrorPlan (E4).
const TIPOS = ["plan", "copia", "editor"];   // editor: la copia del editor de la fisio
export function leerArchivo(texto, tipos = TIPOS, lectores = {}) {
  let d;
  try { d = JSON.parse(texto); } catch {}
  const ajeno = TIPOS.includes(d?.tipo) && !tipos.includes(d.tipo);
  if (d?.app !== APP || ajeno) throw new ErrorPlan("No es un archivo de EguneFit");
  if (d.tipo === "plan") { const plan = migrarPlan(completarBase(d.plan)); validarPlan(plan); return { tipo: "plan", plan }; }
  if (d.tipo === "copia") { const estado = migrarEstado(d.estado); validarEstado(estado); return { tipo: "copia", estado, fecha: d.fecha }; }
  if (Object.hasOwn(lectores, d.tipo)) return { tipo: d.tipo, ...lectores[d.tipo](d) };
  throw new ErrorPlan("Copia dañada");
}
