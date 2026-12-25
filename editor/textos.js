// Textos de Pro en las pantallas que comparte con Libre: los mismos nombres que en libre/editor/estado.js, donde están
// los de Libre (ADR 0087; test/textos.test.js falla si falta o sobra uno). Se aplican al importarlo (editor.js).
import { textos } from "../libre/editor/estado.js?v=0.9.2";

export const textosPro = {
  titulo: cli => `Plan de ${cli || "cliente nuevo"}`,
  sinNombre: "Sin nombre",
  libre: false,
  nota: "Nota para el cliente",
  notaEjemplo: "Si algo duele, para y escríbeme.",
  notaDonde: "La ve al principio del plan",
  pautasDonde: "El cliente las ve al principio del plan.",
  pautasRetocar: "cada uno se puede retocar para este cliente",
  pautaNueva: "Solo para este plan. Para tenerla en otros, créala en «Pautas».",
  pautaRetocada: "Solo cambia en este plan, no en tus pautas guardadas.",
  elige: "el cliente elige uno",
  eligeOpcion: "El cliente elige uno",
  eligeNota: "Hace solo uno de los ejercicios del bloque",
  enviado: "enviado",
  enviados: "enviados",
  guardadoComo: "Guardado en Mis planes como plan",
  historial: "Los ejercicios que siguen conservan su historial en el móvil del cliente",
  bibNota: "los de base y los vuestros",
  bibPie: "Para cambiar muchos a la vez, en el ordenador: Biblioteca ▸ Descargar en Excel.",
  cambiosFicha: "le llegan a cada cliente con el siguiente plan que le envíes",
  borrarFicha: " Borrar un ejercicio no libera su id: el historial de los clientes no se mezcla.",
  quienVe: "El cliente lo ve",
  fuera: "el cliente lo abrirá fuera de la app",
  antesDe: "Antes de enviarlo",
  sustituye: "si envías dos, vale el más reciente",
  caducado: "reenvíalo desde Mis planes",
  enlaceLargo: "Sin conexión, el enlace de este plan es demasiado largo para enviarlo. Vuelve a intentarlo con conexión desde «Reenviar enlace».",
  volverDePlan: "Volver a Mis planes",
  planCerrado: "Este plan ya no está abierto: se ha enviado o borrado desde otro dispositivo.",
};

Object.assign(textos, textosPro);
