// Estado del editor y almacén. El almacén es de quien monta el editor (Libre lo hace sobre localStorage; otro editor
// puede usar un servidor); las pantallas del plan solo hablan con él. Lo que ofrece:
//   fichas()                     biblioteca completa (la de base con los cambios y las propias)
//   guardarFicha(id, f)          guarda la ficha id
//   nuevaFicha(ficha, boton)     crea y guarda una ficha; devuelve su id o null (el id puede darlo un servidor)
//   borrador()                   el borrador abierto (v.cli) o undefined
//   guardarBorrador(b, repintar) guarda el borrador abierto
//   enviado(id)                  el último plan generado con ese id, o null (marcas «nuevo»/«cambia»)
//   generado(plan)               guarda el plan generado
//   corto(url, id)               opcional: enlace corto de url; null, se envía el largo; false, no se envía ninguno (el
//                                almacén ya ha dicho por qué). Sin él se envía el largo
//   qr(url)                      opcional: SVG del QR de url, o null si no cabe; sin él, no se habla de QR
//   pautas()                     opcional: las pautas guardadas
//   guardarPautas(lista)         opcional: guarda las pautas guardadas
//   estadoGuardado(corto)        opcional: estado del servidor junto a «Guardado» (corto: el del móvil); sin él, nada
//   descartable(id)              opcional: el borrador con ese id tiene cambios que se pueden descartar
//   historial(e)                 opcional: últimas sesiones del ejercicio e del plan, una línea de texto cada una
//   paraGenerar(b)               opcional: el borrador b como lo recibe generarPlan (p. ej. con más exigencias);
//                                lanza ErrorPlan si falta algo
//   enlaceCompleto               opcional: true si el enlace lleva n y reg de las fichas de base, para apps
//                                viejas que no las traen (planParaEnviar)
// Libre no tiene pautas guardadas ni enlace corto: no los define.

// Pantalla abierta, pant: bib (biblioteca) · plan · gen (plan generado) · … sel: ficha abierta en la biblioteca; cli: id
// del borrador abierto; dia: pestaña del día. zona: filtro de la biblioteca (claveZona; "" = todas). fichaDia: en el
// plan, el panel enseña la ficha v.sel. Quien monta el editor le añade lo suyo.
export const v = { pant: "bib", cli: null, sel: null, zona: "", buscar: "", dia: 0, fichaDia: false };

// Textos que cambian según quién monta el editor: aquí, para quien prepara el plan que entrena. Otro editor sobre estas
// pantallas pone los suyos, todos, con Object.assign antes de pintar (ADR 0087). Se leen al pintar, no al cargar.
export const textos = {
  titulo: cli => cli || "Mi plan",
  sinNombre: "Mi plan",   // el plan sin nombre, en la cabecera del móvil
  libre: true,   // nombre del plan opcional, en un campo («Nombre del plan»), en vez de Nombre y Apellidos
  nota: "Nota del plan",
  notaEjemplo: "Lo que quieras recordar al entrenar.",
  notaDonde: "La ves al principio del plan",
  pautasDonde: "Las ves al principio del plan.",
  pautasRetocar: "cada uno se puede retocar en este plan",
  pautaNueva: "Solo para este plan.",
  pautaRetocada: "Solo cambia en este plan.",
  elige: "eliges uno al entrenar",
  eligeOpcion: "Eliges uno al entrenar",
  eligeNota: "Haces solo uno de los ejercicios del bloque",
  enviado: "generado",
  enviados: "generados",
  guardadoComo: "Guardado como plan",
  historial: "Los ejercicios que siguen conservan su historial en tu móvil",
  bibNota: "los de base y los tuyos",
  bibPie: "",   // al final de la biblioteca del móvil; vacío, nada
  cambiosFicha: "llegan a la app con el próximo plan que le pases",
  borrarFicha: "",
  quienVe: "Lo ves",
  fuera: "se abrirá fuera de la app",
  antesDe: "Antes de usarlo",
  sustituye: "vale el último que abras",
  caducado: "genéralo otra vez",
  enlaceLargo: "El enlace de este plan es demasiado largo para enviarlo. Quita ejercicios o pautas.",
  volverDePlan: "Volver a entrenar",   // «‹» del plan en el móvil: a dónde vuelve; vacío, sin «‹»
  planCerrado: "Este plan ya no está abierto.",
};

export let almacen;
export function ponerAlmacen(a) { almacen = a; }
export const bib = () => almacen.fichas();
export const borrador = () => almacen.borrador();
export const pautasGuardadas = () => almacen.pautas?.() ?? [];
