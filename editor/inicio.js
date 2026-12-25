// Arranque del editor de Pro (el script de index.html): el editor del PC (editor.js) y lo de Pro del móvil
// (movil.js, que añade sus pantallas a las de libre/editor/movil.js); luego arranca.
import { arrancar } from "./editor.js?v=0.6.2";
import "./movil.js?v=0.6.2";

arrancar();
