// La configuración vive en la app (su service worker la guarda para abrir sin red); aquí se reexporta para el editor
// y los scripts de supabase/.
export { SUPABASE_URL, SUPABASE_CLAVE } from "../app/config.js?v=20261213-2";
