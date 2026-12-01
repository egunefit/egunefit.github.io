// Proyecto de Supabase (región UE). La clave publicable es pública a propósito: sin la sesión de una fisio, las reglas
// de la base de datos (supabase/esquema.sql) no dejan ver ni tocar nada; la app del cliente solo abre enlaces cortos.
// Si cambia la URL, cambiarla también en la CSP de app/index.html y editor/index.html (connect-src).
export const SUPABASE_URL = "https://bvmyekbvhtliodggnhif.supabase.co";
export const SUPABASE_CLAVE = "sb_publishable_fgGv9FRmafxdvdfTIDCpOg_Q-L0f2Zx";
