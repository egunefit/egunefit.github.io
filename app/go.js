// App de los clientes de la clínica (Go). Aquí va lo que no es abierto (nombre, logo, contacto, enlace corto en
// Supabase con su pantalla E6 y texto de privacidad; ADR 0074); el resto está en libre/app/. El prefijo de las claves
// lo pone index.html (data-claves).
import { arrancar, pintar, hayPlan, volverAlPlan } from "../libre/app/app.js?v=0.9.2";
import { deCorto, descifrar } from "./corto.js?v=0.6.0";
import { SUPABASE_URL, SUPABASE_CLAVE } from "./config.js?v=0.6.0";
import { html } from "../libre/comun/html.js?v=0.9.2";

const VERSION = "0.6.0";   // la de Pro y Go, con SemVer: npm run version X. La de libre/ es otra (ADR 0107)

// Logo de las pantallas de llegada: el símbolo de Go con su propio fondo, que no cambia con el tema (el --accent de
// .logo, sí). De Iris, 008-pwa-entreno/logo/v02-go-g/simbolo.svg.
const LOGO = html`<div class="logo" style="background:none" aria-hidden="true"><svg viewBox="0 0 100 100" style="width:58px;height:58px">
  <rect width="100" height="100" rx="22" fill="#0d6b5b"/>
  <path d="M64.3 27.1 A27 27 0 1 0 77 50 H69" fill="none" stroke="#e8efe9" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="50" cy="50" r="10" fill="#f2b705"/></svg></div>`;

// ---------- Enlace corto: el plan cifrado está en Supabase (abrir_enlace, sin sesión) ----------

// Mensaje "red" (sin conexión o Supabase sin responder, p. ej. pausado) o "caducado" (más de 30 días, o no existe).
class SinCorto extends Error {}

async function traerCorto(id) {
  let r;
  try {
    r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/abrir_enlace`, { method: "POST",
      headers: { apikey: SUPABASE_CLAVE, "Content-Type": "application/json" }, body: JSON.stringify({ i: id }),
      signal: AbortSignal.timeout(20_000) });
  } catch { throw new SinCorto("red"); }
  if (!r.ok) throw new SinCorto("red");
  return (await r.json()) ?? Promise.reject(new SinCorto("caducado"));
}

const corto = async texto => { const c = deCorto(texto); return c ? descifrar(await traerCorto(c.id), c.clave) : null; };

// E6 · Enlace corto que no abre. otra: volver a intentarlo.
function pantallaSinCorto(motivo, otra) {
  const red = motivo === "red", plan = hayPlan();
  pintar(html`<div class="center">
    <h1 class="big">${red ? "No se ha podido abrir el plan" : "Este enlace ha caducado"}</h1>
    <p>${red ? "Comprueba que tienes conexión e inténtalo otra vez. Si sigue sin abrir, pide que te lo reenvíen."
      : "Los enlaces del plan duran 30 días. Pide que te lo reenvíen."}</p>
    ${red ? html`<button class="mbtn" data-a="otra">Intentar otra vez</button>` : ""}
    ${plan ? html`<button class="mbtn${red ? " alt" : ""}" data-a="volver">Volver a mi plan</button>` : ""}
    ${plan ? html`<p class="note c">Tu plan actual y tu historial no se han tocado.</p>` : ""}
  </div>`, { otra, volver: volverAlPlan });
}

const noAbre = (e, otra) => e instanceof SinCorto && (pantallaSinCorto(e.message, otra), true);

arrancar({ nombre: "EguneFit", version: VERSION, sw: "sw.js", logo: LOGO, corto, noAbre,
  llegada: html`<p>Te lo envían como un enlace por WhatsApp o correo.</p>
    <div class="steps">
      <div><span>En el chat, mantén pulsado el enlace y elige <b>Copiar</b>.</span></div>
      <div><span>Pégalo abajo y toca <b>Abrir mi plan</b>.</span></div>
    </div>`,
  reenviar: html`<div>Vuelve a tocar el enlace en el mensaje original.</div>
      <div>O pide que te lo reenvíen o que te manden el archivo <code>.plan</code>.</div>`,
  contacto: html`
      <div class="note">Dudas sobre tus ejercicios: pregunta a quien te prepara el plan.</div>
      <div class="note">Problemas con la app: escribe a <b class="sel">egunefit@gmail.com</b></div>`,
  privacidad: sec => html`
    ${sec("Quién trata tus datos", html`<p>Quien te prepara el plan es el responsable de los datos que guarda para hacerlo, y te debe decir quién es y cómo contactarle. EguneFit (Sebastián Díaz Vázquez, <b class="sel">egunefit@gmail.com</b>) le pone la herramienta y trata esos datos por cuenta suya, como encargado.</p>`)}
    ${sec("Qué datos hay y dónde están", html`<ul>
      <li><b>En este móvil:</b> tu plan (ejercicios, pautas y tu nombre) y tu registro (pesos, series, tiempos, notas y cuándo paraste por dolor). Tus notas y lo del dolor son datos de salud. No se envían a ningún servidor. Ni quien te prepara el plan ni EguneFit pueden verlos, salvo que tú exportes una copia y la compartas.</li>
      <li><b>El enlace de tu plan:</b> el plan se guarda cifrado en servidores de Supabase en Frankfurt (UE). La clave solo está en tu enlace, así que nadie puede leerlo sin él. Deja de funcionar a los 30 días y se borra en las 24 horas siguientes.</li>
      <li><b>En el editor de quien te prepara el plan:</b> tu nombre y tus planes, que pueden incluir datos de salud (por ejemplo, una lesión), en servidores de Supabase en Frankfurt (UE). Solo pueden verlos esa persona y, si trabaja en un centro, su equipo.</li></ul>`)}
    ${sec("Para qué", html`<p>Para prepararte el plan de ejercicio y que puedas seguirlo. La base legal la decide quien te prepara el plan (por ejemplo, la asistencia sanitaria o tu consentimiento explícito) y te la debe indicar.</p>`)}
    ${sec("Otros servicios", html`<p>La app se carga desde GitHub Pages (GitHub, EE. UU.), que recibe tu IP. Al abrir un enlace corto, Supabase recibe tu IP. Los vídeos se cargan desde YouTube (youtube-nocookie.com) solo al pulsar «Vídeo», y entonces Google recibe tu IP. No hay analítica, publicidad ni cookies de terceros.</p>`)}
    ${sec("Tus derechos", html`<p>Lo de este móvil: Ajustes → «Borrar mis datos de este móvil». Lo que guarda quien te prepara el plan: pídele a esa persona acceso, corrección o borrado. Dudas sobre la app: <b class="sel">egunefit@gmail.com</b>. Puedes reclamar ante la AEPD (aepd.es).</p>`)}
    <details class="card priv"><summary class="h5">En detalle</summary><ul>
      <li><b>Cuánto tiempo:</b> en este móvil, hasta que lo borres (en Ajustes o en los datos del navegador). El enlace, 30 días y hasta 24 horas más. En el editor, lo que fije quien te prepara el plan según el plazo legal que le corresponda.</li>
      <li><b>Quién más interviene:</b> EguneFit trata los datos por cuenta de quien te prepara el plan, con un contrato de encargo (art. 28 RGPD), y usa Supabase (Frankfurt, UE). No se comparten con nadie más.</li>
      <li><b>Fuera de la UE:</b> GitHub y Google (EE. UU.) solo reciben tu IP, con el amparo del Marco de Privacidad de Datos UE-EE. UU.</li>
      <li><b>Todos tus derechos:</b> acceso, rectificación, supresión, oposición, limitación y portabilidad. Si la base es tu consentimiento, puedes retirarlo cuando quieras, sin que afecte a lo anterior. La respuesta llega en un mes como máximo. Si quien te prepara el plan tiene delegado de protección de datos, te debe dar su contacto.</li></ul></details>` });
