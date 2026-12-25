import { TOPES } from "../libre/nucleo/formato.js?v=0.9.3";
import { plural } from "../libre/comun/texto.js?v=0.9.3";
import { html } from "../libre/comun/html.js?v=0.9.3";
import { unirme } from "./red.js?v=0.6.2";
import { $, aviso, abrirDialogo, A } from "../libre/editor/armazon.js?v=0.9.3";
import { v } from "../libre/editor/estado.js?v=0.9.3";
import { SESION_CERRADA, codigoUrl, conectar, mostrarAcceso, nube, olvidarNube, recuperacion, sb, sincronizacion,
  sincronizar } from "./sesion.js?v=0.6.2";

// ---------- Entrar ----------
// Correo y contraseña. La cuenta se crea con el código de invitación de la clínica (sin confirmar el correo: el
// acceso lo da el código). Modos: entrar · crear · codigo (cuenta sin clínica) · sinred (no se pudo abrir la clínica)
// y, para la contraseña olvidada (maqueta de Iris, A2-A5): olvido · enviado · nueva · caducado. `hecho`: un aviso
// que no es un error («Tu cuenta se ha eliminado»).

export function pantAcceso() {
  const { modo, msg, hecho = "", quitada = false, nombre = "", codigo = "", correo: escrito = "" } = v.acceso;
  const campo = (id, etiqueta, attrs) => html`<div class="f"><label for="${id}">${etiqueta}</label><input class="inp" id="${id}" ${attrs}></div>`;
  const correo = campo("a-correo", "Correo", html`type="email" autocomplete="username" required value="${escrito}"`);
  const contrasena = nueva => campo("a-clave", "Contraseña", html`type="password" required ${nueva ? html`minlength="10" autocomplete="new-password"` : html`autocomplete="current-password"`}`);
  const tuNombre = html`${campo("a-nombre", "Tu nombre", html`autocomplete="name" maxlength="${TOPES.nombre}" required value="${nombre}"`)
    }<p class="note">Así te verá el resto del equipo.</p>`;
  const cod = campo("a-codigo", "Código del equipo", html`autocomplete="off" spellcheck="false" required placeholder="p. ej. K7Q-4MZ-P2X" value="${codigo}"`);
  const error = html`<p class="warn" id="a-error" role="alert" ${msg ? "" : "hidden"}>${msg}</p>`;
  const lnk = (a, t, m = "") => html`<button type="button" class="lnk" data-a="${a}" ${m ? html`data-m="${m}"` : ""}>${t}</button>`;
  const volver = html`<button type="button" class="btn alt" data-a="acceso" data-m="entrar">Volver a Entrar</button>`;
  const para = html`<b>${escrito}</b>`;
  const formas = {
    entrar: html`<h2>Entrar</h2>${hecho ? html`<p role="status">${hecho}</p>` : ""}${error}${correo}${contrasena(false)}<div class="btns"><button class="btn">Entrar</button></div>
      <p class="note">¿Primera vez? ${lnk("acceso", "Crear cuenta", "crear")} con el código de tu equipo.</p>
      <p class="note">${lnk("olvido", "He olvidado la contraseña")}</p>`,
    crear: html`<h2>Crear cuenta</h2>${error}${tuNombre}${correo}${contrasena(true)}<p class="note">Al menos 10 caracteres, con letras y números.</p>${cod}
      <div class="btns"><button class="btn">Crear cuenta</button></div>
      <p class="note">¿Ya tienes cuenta? ${lnk("acceso", "Entrar", "entrar")}</p>`,
    codigo: html`<h2>Entrar en un equipo</h2>${error}
      <p>${quitada ? "Escribe el código que te den para entrar en otro equipo." : "Tu cuenta aún no es de ningún equipo. Escribe el código que te dieron."}</p>${tuNombre}${cod}
      <div class="btns"><button class="btn">Entrar en el equipo</button></div>
      <p class="note">${lnk("salir", "Salir")}</p>`,
    sinred: html`<h2>No se ha podido abrir el equipo</h2><p>Comprueba la conexión y vuelve a intentarlo.</p>
      <div class="btns"><button type="button" class="btn" data-a="reintentar">Reintentar</button>
      <button type="button" class="btn alt" data-a="salir">Salir</button></div>`,
    olvido: html`<h2>Contraseña olvidada</h2>${error}
      <p>Escribe el correo de tu cuenta y te mandamos un enlace para poner una nueva.</p>${correo}
      <div class="btns"><button class="btn">Mandar enlace</button></div>
      <p class="note">${lnk("acceso", "Volver a Entrar", "entrar")}</p>`,
    // Sale igual aunque no haya cuenta con ese correo (Supabase no lo dice).
    enviado: html`<h2>Mira tu correo</h2>${error}
      <p>Si hay una cuenta con ${para}, te llegará un enlace para poner una contraseña nueva. Mira también en spam.</p>
      <p class="note">El enlace sirve una vez y caduca en 1 hora.</p>
      <div class="btns">${volver}</div>
      <p class="note">¿No llega? ${lnk("reenviarEnlace", "Mandarlo otra vez")}</p>`,
    nueva: html`<h2>Contraseña nueva</h2>${error}<p>Para ${para}.</p>
      <div class="f"><label for="a-clave">Contraseña nueva</label><div class="clave">
        <input class="inp" id="a-clave" type="password" required minlength="10" autocomplete="new-password">
        <button type="button" class="btn alt sm" data-a="verClave" aria-pressed="false">Mostrar</button></div></div>
      ${campo("a-clave2", "Repite la contraseña", html`type="password" required autocomplete="new-password"`)}
      <p class="note">Al menos 10 caracteres, con letras y números.</p>
      <div class="btns"><button class="btn">Guardar y entrar</button></div>`,
    caducado: html`<h2>Este enlace ya no vale</h2><p>Caduca a la hora o al usarlo una vez. Pide otro.</p>
      <div class="btns"><button type="button" class="btn" data-a="acceso" data-m="olvido">Pedir otro enlace</button>${volver}</div>`,
  };
  return html`<main class="entrada"><div class="brand">EguneFit Pro</div>
    <form class="form" id="form-acceso" data-m="${modo}">${formas[modo]}</form></main>`;
}

A.acceso = b => mostrarAcceso(b.dataset.m, "", b.dataset.m === "crear" ? { codigo: codigoUrl } : {});
A.reintentar = () => conectar();
// El correo pasa de Entrar si ya se había escrito.
A.olvido = () => mostrarAcceso("olvido", "", { correo: $("a-correo")?.value.trim() ?? "" });
// Enseña u oculta a la vez la contraseña y su repetición (A4).
A.verClave = b => {
  const ver = $("a-clave").type === "password";
  for (const i of [$("a-clave"), $("a-clave2")]) if (i) i.type = ver ? "text" : "password";
  b.textContent = ver ? "Ocultar" : "Mostrar";
  b.setAttribute("aria-pressed", ver);
};

// Manda el enlace para poner una contraseña nueva; devuelve el error que se enseña, o nada. Vuelve al editor
// (`redirectTo`, que tiene que estar en Redirect URLs de Supabase), donde sale «Contraseña nueva».
async function mandarEnlace(correo) {
  const { error } = await sb.auth.resetPasswordForEmail(correo, { redirectTo: new URL("./", location.href).href });
  if (error?.code === "over_email_send_rate_limit") return "Espera un minuto antes de pedir otro enlace.";
  if (error) return ERRORES_CUENTA[error.code] ?? errorDeRed(error);
}
A.reenviarEnlace = async b => {   // «Mandarlo otra vez» (A3); A.reenviar es el del plan, en Mis planes
  b.disabled = true;
  let mal;
  try { mal = await mandarEnlace(v.acceso.correo); } catch (e) { mal = errorDeRed(e); }
  b.disabled = false;
  if (!mal) return aviso("Enlace mandado otra vez");
  ponerError("a-error", mal);
};
export const ponerError = (id, texto) => { $(id).textContent = texto; $(id).hidden = false; };

// Al abrir el editor con el enlace del correo: supabase-js ya ha entrado con él (sesión de recuperación). Sin
// sesión, o con un enlace caducado o ya usado, «Este enlace ya no vale» (si ya había sesión, entra en el editor).
export async function abrirRecuperacion() {
  let sesion = null;
  try { ({ data: { session: sesion } } = await sb.auth.getSession()); } catch {}
  history.replaceState(null, "", location.pathname + location.search);
  if (sesion && recuperacion === "nueva") mostrarAcceso("nueva", "", { correo: sesion.user.email });
  else if (sesion) conectar();   // un enlace viejo con la sesión abierta en este navegador: entra sin más
  else mostrarAcceso("caducado");
}

export const errorDeRed = e => (!navigator.onLine ? "Sin conexión. Comprueba la red y vuelve a intentarlo."
  : e?.code === "over_request_rate_limit" ? "Demasiados intentos. Espera unos minutos."
  : "No se ha podido conectar. Vuelve a intentarlo en un momento.");
const ERRORES_CUENTA = {
  user_already_exists: "Ya hay una cuenta con ese correo: entra con ella.",
  email_exists: "Ya hay una cuenta con ese correo: entra con ella.",
  email_address_invalid: "Ese correo no es válido.",
};
// Contraseña débil: Supabase dice por qué (`reasons`); lo que pide está en la nota de «Crear cuenta».
const POR_QUE_DEBIL = {
  length: "Es demasiado corta: usa al menos 10 caracteres.",
  characters: "Usa letras y números.",
  pwned: "Esa contraseña ha salido en filtraciones de internet. Elige otra.",
};
const contrasenaDebil = e => (e.reasons ?? []).map(r => POR_QUE_DEBIL[r]).filter(Boolean).join(" ")
  || "Esa contraseña no vale: usa al menos 10 caracteres, con letras y números.";

// Entra en la clínica del código; si no se puede, devuelve el error que se enseña.
async function unirseCon(codigo, nombre) {
  try {
    await unirme(sb, codigo, nombre);
  } catch (e) {
    return e.code === "EG001" ? "Código no válido o caducado. Pide uno nuevo a quien administra tu equipo." : errorDeRed(e);
  }
}

// Cada modo devuelve el error que se enseña, o nada si ha ido bien (entonces se entra en la clínica).
const ACCESO = {
  async entrar(d) {
    const { error } = await sb.auth.signInWithPassword({ email: d.correo, password: d.clave });
    if (error) return error.code === "invalid_credentials" ? "Correo o contraseña incorrectos." : errorDeRed(error);
  },
  async crear(d) {
    const { data, error } = await sb.auth.signUp({ email: d.correo, password: d.clave });
    if (error?.code === "weak_password") return contrasenaDebil(error);
    if (error) return ERRORES_CUENTA[error.code] ?? errorDeRed(error);
    if (!data.session) return "La cuenta está creada, pero no se ha podido entrar. Prueba a entrar con ella.";
    // La cuenta ya existe: si el código falla, se sigue en «Entrar en una clínica» con lo escrito.
    const mal = await unirseCon(d.codigo, d.nombre);
    if (mal) mostrarAcceso("codigo", `${mal} Tu cuenta ya está creada.`, d);
    return mal && null;
  },
  codigo: d => unirseCon(d.codigo, d.nombre),
  async olvido(d) {
    const mal = await mandarEnlace(d.correo);
    if (mal) return mal;
    mostrarAcceso("enviado", "", { correo: d.correo });
    return null;
  },
  async nueva(d) {
    const { error } = await sb.auth.updateUser({ password: d.clave });
    if (error?.code === "weak_password") return contrasenaDebil(error);
    if (error?.code === "same_password") return "Tiene que ser distinta de la que tenías.";
    // La sesión del enlace ha caducado (supabase-js convierte session_not_found en este error).
    if (error?.name === "AuthSessionMissingError") { mostrarAcceso("caducado"); return null; }
    if (error) return errorDeRed(error);
    await conectar();
    aviso("Contraseña cambiada");
    return null;
  },
};

document.addEventListener("submit", async ev => {
  if (ev.target.id !== "form-acceso") return;
  ev.preventDefault();
  const form = ev.target, boton = form.querySelector("button.btn");
  const d = { correo: $("a-correo")?.value.trim(), clave: $("a-clave")?.value, nombre: $("a-nombre")?.value.trim(), codigo: $("a-codigo")?.value.trim() };
  let mal;
  // `required` deja pasar un nombre de solo espacios.
  const noCoinciden = form.dataset.m === "nueva" && d.clave !== $("a-clave2").value;
  if (d.nombre === "") mal = "Escribe tu nombre: es el que verá el resto del equipo.";
  else if (noCoinciden) mal = "Las dos contraseñas no coinciden. Escríbela igual en los dos campos.";
  else {
    boton.disabled = true;
    try { mal = await ACCESO[form.dataset.m](d); } catch (e) { mal = errorDeRed(e); }
  }
  if (mal === null) return;   // ya se ha cambiado de pantalla
  if (mal) {
    boton.disabled = false;
    ponerError("a-error", mal);
    if (form.dataset.m === "nueva") {
      // Si no coinciden, la que está mal es la repetición (Iris): ahí va el foco.
      const [malo, bueno] = noCoinciden ? ["a-clave2", "a-clave"] : ["a-clave", "a-clave2"];
      $(malo).setAttribute("aria-invalid", "true");
      $(bueno).removeAttribute("aria-invalid");
      if (noCoinciden) $(malo).focus();
    }
    return;
  }
  await conectar();
});

// Una sesión que se cierra sola (caducada, o «Salir» en otra pestaña): pantalla de entrar.
sb?.auth.onAuthStateChange(evento => {
  if (evento === "SIGNED_OUT" && nube?.sb)
    setTimeout(() => mostrarAcceso("entrar", SESION_CERRADA), 0);
});

// Salir borra la copia de la nube de este navegador (en un PC compartido, la siguiente no ve nada). Antes intenta
// subir la cola y, si no puede, avisa: lo que no se ha subido se pierde.
A.salir = async b => {
  b.disabled = true;
  if (nube?.sb && (Object.keys(nube.cola).length || sincronizacion)) await sincronizar();
  const n = nube ? Object.keys(nube.cola).length : 0;
  b.disabled = false;
  if (!n) return salir();
  abrirDialogo(html`<h3>Hay cambios sin subir</h3>
    <p>${nube.choques.length
      ? "Tienes cambios que chocan con los de alguien del equipo y aún no has decidido cuál se queda."
      : `${plural(n, "cambio no se ha", "cambios no se han")} podido guardar en la nube. Comprueba la conexión y vuelve a intentarlo.`}
    Si sales ahora, se pierden.</p>
    <div class="btns"><button class="btn" data-a="cerrar">Quedarme</button>
    <button class="btn peligro" data-a="salirSi">Salir igualmente</button></div>`);
};
A.salirSi = () => salir();
export async function salir() {
  olvidarNube();
  try { await sb?.auth.signOut({ scope: "local" }); } catch {}
  mostrarAcceso("entrar");
}
