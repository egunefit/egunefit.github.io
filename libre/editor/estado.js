// Estado del editor y almacén. El almacén es de quien monta el editor (Pro lo hace sobre su copia y la nube; Libre,
// sobre localStorage); las pantallas del plan solo hablan con él. Lo que ofrece:
//   fichas()                     biblioteca completa (la de base con los cambios y las propias)
//   guardarFicha(id, f)          guarda la ficha id
//   nuevaFicha(ficha, boton)     crea y guarda una ficha; devuelve su id o null (Pro: pide el id a la clínica)
//   borrador()                   el borrador abierto (v.cli) o undefined
//   guardarBorrador(b, repintar) guarda el borrador abierto
//   enviado(id)                  el último plan enviado del cliente id, o null (marcas «nuevo»/«cambia»)
//   generado(plan)               guarda el plan generado
//   corto(url, id)               opcional: enlace corto de url; null, se envía el largo; false, no se envía ninguno (el
//                                almacén ya ha dicho por qué). Sin él se envía el largo
//   qr(url)                      opcional: SVG del QR de url, o null si no cabe; sin él, F3 no habla de QR
//   pautas()                     opcional: las pautas guardadas
//   guardarPautas(lista)         opcional: guarda las pautas guardadas
//   estadoGuardado(corto)        opcional: estado de la nube junto a «Guardado» (corto: el del móvil); sin él, nada
//   descartable(id)              opcional: el borrador del cliente id tiene cambios que se pueden descartar
//   historial(e)                 opcional: últimas sesiones del ejercicio e del plan, una línea de texto cada una
//   paraGenerar(b)               opcional: el borrador b como lo recibe generarPlan (Pro: exige el nombre);
//                                lanza ErrorPlan si falta algo
//   enlaceCompleto               opcional: true si el enlace lleva n y reg de las fichas de base (Pro, por las apps
//                                de Go viejas; planDelCliente)
// Libre no tiene pautas guardadas ni enlace corto: no los define. Pro no tiene QR ni historial.

// Pantalla abierta: bib (F1) · plan (F2) · gen (F3) · … sel: ficha abierta en F1; cli: cliente del borrador abierto; dia: pestaña del día. zona: filtro de
// F1 (claveZona; "" = todas). fichaDia: en F2, el panel enseña la ficha v.sel. Cada versión del editor le añade lo suyo.
export const v = { pant: "bib", cli: null, sel: null, zona: "", buscar: "", dia: 0, fichaDia: false };

// Textos que cambian entre Pro (los de aquí) y Libre, que pone los suyos con Object.assign (ADR 0077).
export const textos = {
  titulo: cli => `Plan de ${cli || "cliente nuevo"}`,
  libre: false,   // nombre del plan opcional, en un campo («Nombre del plan»), en vez de Nombre y Apellidos
  nota: "Nota para el cliente",
  notaEjemplo: "Si algo duele, para y escríbeme.",
  elige: "el cliente elige uno",
  enviado: "enviado",
  guardadoComo: "Guardado en Mis planes como plan",
  historial: "Los ejercicios que siguen conservan su historial en el móvil del cliente",
  bibNota: "los de base y los vuestros",
  cambiosFicha: "le llegan a cada cliente con el siguiente plan que le envíes",
  borrarFicha: " Borrar un ejercicio no libera su id: el historial de los clientes no se mezcla.",
  quienVe: "El cliente lo ve",
  fuera: "el cliente lo abrirá fuera de la app",
  antesDe: "Antes de enviarlo",
  sustituye: "si envías dos, vale el más reciente",
};

export let almacen;
export function ponerAlmacen(a) { almacen = a; }
export const bib = () => almacen.fichas();
export const borrador = () => almacen.borrador();
export const pautasGuardadas = () => almacen.pautas?.() ?? [];
