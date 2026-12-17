// Estado del editor y almacén. El almacén es de quien monta el editor (Pro lo hace sobre su copia y la nube; Libre,
// sobre localStorage); las pantallas del plan solo hablan con él. Lo que ofrece:
//   fichas()                     biblioteca completa (la de base con los cambios y las propias)
//   guardarFicha(id, f)          guarda la ficha id
//   nuevaFicha(ficha, boton)     crea y guarda una ficha; devuelve su id o null (Pro: pide el id a la clínica)
//   borrador()                   el borrador abierto (v.cli) o undefined
//   guardarBorrador(b, repintar) guarda el borrador abierto
//   enviado(id)                  el último plan enviado del cliente id, o null (marcas «nuevo»/«cambia»)
//   generado(plan)               guarda el plan generado
//   corto(url, id)               opcional: enlace corto de url (o null); sin él se envía el largo
//   pautas()                     opcional: las pautas guardadas
//   guardarPautas(lista)         opcional: guarda las pautas guardadas
//   estadoGuardado(corto)        opcional: estado de la nube junto a «Guardado» (corto: el del móvil); sin él, nada
//   descartable(id)              opcional: el borrador del cliente id tiene cambios que se pueden descartar
// Libre no tiene pautas guardadas ni enlace corto: no los define.

// Pantalla abierta: bib (F1) · plan (F2) · gen (F3) · … sel: ficha abierta en F1; cli: cliente del borrador abierto; dia: pestaña del día. zona: filtro de
// F1 (claveZona; "" = todas). fichaDia: en F2, el panel enseña la ficha v.sel. Cada versión del editor le añade lo suyo.
export const v = { pant: "bib", cli: null, sel: null, zona: "", buscar: "", dia: 0, fichaDia: false };

export let almacen;
export function ponerAlmacen(a) { almacen = a; }
export const bib = () => almacen.fichas();
export const borrador = () => almacen.borrador();
export const pautasGuardadas = () => almacen.pautas?.() ?? [];
