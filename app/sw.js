// Service worker de la app de Go: su prefijo de caché (el de siempre), su lista de archivos y la lógica común de libre/.
const CACHE = "app-";
importScripts("archivos.js?v=0.6.0", "../libre/sw-base.js?v=0.9.2");
