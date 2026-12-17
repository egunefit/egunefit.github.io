// Textos: lo usan el núcleo, la biblioteca, la app y el editor. Sin pantallas ni imports: funciona igual en el
// navegador y en Node.

// Para comparar y buscar: sin acentos, mayúsculas ni espacios de más.
export const normal = s => s.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase().replace(/\s+/g, " ");
// Puntos de código, no unidades UTF-16: sigue mejor el tamaño del enlace (un emoji compuesto cuenta varios).
export const largo = s => [...(s ?? "")].length;
export const unir = p => p.length > 1 ? `${p.slice(0, -1).join(", ")} y ${p.at(-1)}` : p[0] ?? "";   // «a, b y c»
// Para meter un texto en el HTML de una pantalla.
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
// Minúsculas sin acentos, y guiones en lugar de lo demás (sin guiones en los extremos): para ids y nombres de archivo.
export const slug = texto => normal(texto).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
// Número con coma decimal («12,5»).
export const coma = n => String(n).replace(".", ",");
