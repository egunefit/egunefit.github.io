import { clientesDePro, pasarClientes } from "./clientes.js?v=0.6.1";
import { unir, plural } from "../libre/comun/texto.js?v=0.9.2";
import { html } from "../libre/comun/html.js?v=0.9.2";
import { formatear, fechaTs } from "../libre/comun/fechas.js?v=0.9.2";
import { nombresDeMiembros, miembros, codigos, invitar, anular, quitar, hacerAdmin, eliminarMiCuenta } from "./red.js?v=0.6.1";
import { $, aviso, abrirDialogo, cerrarDialogo, A } from "../libre/editor/armazon.js?v=0.9.2";
import { v } from "../libre/editor/estado.js?v=0.9.2";
import { ed, ejerciciosPropios, guardar, leerLocal, mostrarAcceso, nube, olvidarNube, repintar, resumenEditor, sb,
  sincronizacion, sincronizar } from "./sesion.js?v=0.6.1";
import { errorDeRed, ponerError } from "./entrar.js?v=0.6.1";
import { clientesConocidos } from "./planes.js?v=0.6.1";

// ---------- Clínica ----------
// Compañeras y, para la admin, códigos de invitación y quitar a alguien. v.clin: { miembros, codigos } o { error };
// null mientras se carga.

export async function cargarClinica() {
  try {
    const [m, c] = await Promise.all([miembros(sb, nube.clinica), nube.rol === "admin" ? codigos(sb, nube.clinica) : []]);
    v.clin = { miembros: m, codigos: c };
    nube.nombres = nombresDeMiembros(m);
  } catch {
    v.clin = { error: true };
  }
  if (v.pant === "clinica" && !v.acceso) repintar();
}

export function pantClinica() {
  const admin = nube.rol === "admin", c = v.clin, local = leerLocal();
  // Revisión de Iris: los caducados al final, atenuados y con «Borrar» («Anular» uno que ya no vale suena raro).
  const ahora = new Date().toISOString(), caducado = x => x.caduca < ahora;
  const cods = () => [...c.codigos.filter(x => !caducado(x)), ...c.codigos.filter(caducado)].map(x => html`<div class="cod${caducado(x) ? " caducado" : ""}"><code>${x.codigo}</code>
      <span class="note">${caducado(x) ? "caducado" : `sin usar · caduca el ${fechaTs(x.caduca)}`}</span>
      <button class="btn alt sm" data-a="anular" data-cod="${x.codigo}" ${caducado(x) ? "data-caducado" : ""}>${caducado(x) ? "Borrar" : "Anular"}</button></div>`);
  const cuerpo = !c ? html`<p class="note">Cargando…</p>`
    : c.error ? html`<p class="warn">No se ha podido cargar el equipo. Comprueba la conexión.</p>
      <div class="btns"><button class="btn alt sm" data-a="ir" data-p="clinica">Reintentar</button></div>`
    : html`<div class="tw fisios"><table class="mp"><thead><tr><th>Miembro</th><th>Rol</th><th>Desde</th><th><span class="vh">Acciones</span></th></tr></thead><tbody>
      ${c.miembros.map(m => html`<tr><td><b>${m.nombre}</b>${m.usuario === nube.yo ? html` <span class="tag">· tú</span>` : ""}</td>
        <td>${m.rol === "admin" ? "Admin" : "Miembro"}</td><td>${fechaTs(m.alta)}</td>
        <td class="a">${admin && m.usuario !== nube.yo ? botonesMiembro(m) : ""}</td></tr>`)}
      </tbody></table></div>
      ${admin ? html`<h3 class="blk">Invitar a alguien</h3>
        <div class="cods"><p class="note">Se lo pasas en persona o por WhatsApp y con él crea su cuenta. Sirve una vez y caduca a los 7 días.</p>
        <div class="btns"><button class="btn sm" data-a="invitar">Crear código</button></div>${cods()}</div>`
        : html`<p class="note" style="margin-top:8px">Solo quien administra el equipo invita a otras personas.</p>`}
      ${tuCuenta(html`<h3 class="blk">Tu cuenta</h3>`)}`;
  return html`<div class="ph"><div><h2>Equipo · ${nube.nombreClinica}</h2>
      <p class="note">Todo el equipo ve y edita los mismos ejercicios, pautas y planes.</p></div></div>
    ${cuerpo}
    ${local ? html`<h3 class="blk">Datos de este navegador</h3>
      <div class="banner local"><span>Este navegador tiene ${resumenEditor(local)} de antes de entrar con tu cuenta.</span>
      <button class="btn sm" data-a="subirLocal">Subir al equipo</button></div>` : ""}`;
}

A.invitar = async b => {
  b.disabled = true;
  let cod;
  try { cod = await invitar(sb, nube.clinica); } catch (e) {
    b.disabled = false;
    return aviso(e.code === "EG006" ? "Hay demasiados códigos sin usar. Anula alguno antes de crear otro."
      : "No se ha podido crear el código. Comprueba la conexión.");
  }
  // El enlace abre el editor con el código ya puesto (ver «Entrar»).
  const url = new URL("./", location.href), caduca = new Date();
  url.hash = `codigo=${encodeURIComponent(cod)}`;
  caduca.setDate(caduca.getDate() + 7);
  const texto = `Únete al equipo en el editor de planes: ${url}\nCódigo: ${cod} (caduca el ${formatear(caduca)})`;
  abrirDialogo(html`<h3>Invitar al equipo</h3><p class="codigo">${cod}</p>
    <div class="f"><p class="note">Enlace:</p><div class="link">${url}</div></div>
    <p>Pásaselo en persona o por WhatsApp: con él crea su cuenta en el editor. Sirve una vez y caduca el ${formatear(caduca)} (a los 7 días).</p>
    <div class="btns">${navigator.share ? html`<button class="btn" data-a="compartirCodigo" data-texto="${texto}">Compartir</button>` : ""}
    <button class="btn${navigator.share ? " alt" : ""}" data-a="copiarCodigo" data-texto="${texto}">Copiar</button>
    <button class="btn alt" data-a="cerrar">Cerrar</button></div>`);
  cargarClinica();
};
A.copiarCodigo = async b => {
  try { await navigator.clipboard.writeText(b.dataset.texto); aviso("Invitación copiada"); } catch { aviso("No se ha podido copiar: cópiala a mano."); }
};
A.compartirCodigo = async b => {
  // Solo text (ya lleva el enlace): con url aparte, WhatsApp lo repite.
  try { await navigator.share({ title: "Editor de planes", text: b.dataset.texto }); } catch {}
};
A.anular = async b => {
  b.disabled = true;
  try { await anular(sb, b.dataset.cod); aviso(`Código ${b.dataset.cod} ${"caducado" in b.dataset ? "borrado" : "anulado"}`); } catch { b.disabled = false; return aviso("No se ha podido anular. Comprueba la conexión."); }
  cargarClinica();
};
// Lo que la admin puede hacer con otra persona del equipo (PC y móvil).
export const botonesMiembro = m => html`${m.rol === "admin" ? "" : html`<button class="btn alt sm" data-a="hacerAdmin" data-u="${m.usuario}">Hacer admin</button> `
  }<button class="btn alt sm" data-a="quitar" data-u="${m.usuario}">Quitar</button>`;
// Hacer admin a otra persona (Basti, 2026-12-16: para que la única admin pueda irse). Desde el editor no se deshace:
// se dice antes.
const miembroDe = u => v.clin.miembros.find(x => x.usuario === u);
A.hacerAdmin = b => {
  const m = miembroDe(b.dataset.u);
  abrirDialogo(html`<h3>¿Hacer admin a ${m.nombre}?</h3>
    <p>Podrá invitar y quitar a otras personas del equipo, también a ti. Desde el editor no se puede deshacer.</p>
    <div class="btns"><button class="btn alt" data-a="cerrar">Cancelar</button>
    <button class="btn" data-a="hacerAdminSi" data-u="${m.usuario}">Hacer admin</button></div>`);
};
A.hacerAdminSi = async b => {
  const nombre = miembroDe(b.dataset.u)?.nombre;
  b.disabled = true;
  try { await hacerAdmin(sb, nube.clinica, b.dataset.u); } catch (e) {
    b.disabled = false;
    return aviso(e.code === "EG005" ? `${nombre} ya no es del equipo.` : "No se ha podido hacer. Comprueba la conexión.");
  }
  cerrarDialogo();
  aviso(`${nombre} ya es admin`);
  cargarClinica();
};
A.quitar = b => {
  const m = miembroDe(b.dataset.u);
  abrirDialogo(html`<h3>¿Quitar a ${m.nombre}?</h3>
    <p>Deja de ver y editar los datos del equipo al momento. Lo que ha hecho se queda, y sus clientes pasan a «sin asignar».</p>
    <p class="note">Se anulan todos los códigos de invitación sin usar. Para que vuelva, crea uno nuevo.</p>
    <div class="btns"><button class="btn alt" data-a="cerrar">Cancelar</button>
    <button class="btn peligro" data-a="quitarSi" data-u="${m.usuario}">Quitar</button></div>`);
};
A.quitarSi = async b => {
  const nombre = miembroDe(b.dataset.u)?.nombre;
  b.disabled = true;
  // EG005: ya no estaba (otra admin la ha quitado antes): como si se hubiera hecho.
  try { await quitar(sb, nube.clinica, b.dataset.u); } catch (e) {
    if (e.code !== "EG005") { b.disabled = false; return aviso("No se ha podido quitar. Comprueba la conexión."); }
  }
  // Lo mismo aquí: si no, un cambio sin subir de uno de sus clientes (la nube lo da por mío) le devolvería el `pro`.
  const suyos = clientesDePro(ed, b.dataset.u);
  if (suyos.length) guardar(pasarClientes(ed, suyos, undefined));
  cerrarDialogo();
  aviso(`${nombre} ya no es del equipo`);
  cargarClinica();
};

// ---------- Eliminar mi cuenta (maqueta de Iris, cuenta/ B1-B5) ----------
// Al final de Equipo, no junto a «Salir». Qué diálogo sale lo decide el editor con los miembros que ya tiene; quien
// manda es eliminar_mi_cuenta (supabase/esquema.sql). `cabecera`: el título del bloque (h3 en el PC, m-grp en el móvil).
export const tuCuenta = cabecera => html`${cabecera}<div class="tucuenta">${nube.correo ? html`<span>Entras con <b>${nube.correo}</b></span>` : ""}
  <button class="btn peligro sm" data-a="eliminarCuenta">Eliminar mi cuenta</button></div>`;

const campoClave = html`<p class="warn" id="b-error" role="alert" hidden></p>
  <div class="f"><label for="b-clave">Tu contraseña</label><input class="inp" id="b-clave" type="password" autocomplete="current-password"></div>`;
const botonesB = texto => html`<div class="btns"><button class="btn alt" data-a="cerrar">Cancelar</button>
  <button class="btn peligro" data-a="eliminarSi">${texto}</button></div>`;

const otrasMiembros = () => v.clin.miembros.filter(m => m.usuario !== nube.yo);
A.eliminarCuenta = () => {
  const otras = otrasMiembros();
  if (!otras.length) return abrirDialogo(html`<h3>¿Eliminar tu cuenta y el equipo?</h3>
    <p>Eres la única persona de <b>${nube.nombreClinica}</b>, así que se borra también el equipo${loQueTiene()}. No se puede deshacer.</p>
    <p class="note"><button type="button" class="lnk" data-a="descargarCopia">Descargar antes una copia del equipo</button></p>
    ${campoClave}${botonesB("Eliminar cuenta y equipo")}`);
  if (nube.rol === "admin" && !otras.some(m => m.rol === "admin")) return dialogoUnicaAdmin(otras.length);
  dialogoEliminar();
};
// « con sus 84 ejercicios, 12 pautas, 37 planes y 21 clientes» (B4), sin lo que está a cero; los clientes, también los
// que solo tienen borrador.
function loQueTiene() {
  const n = [ejerciciosPropios(ed), ed.pautas.length, ed.planes.length, clientesConocidos("todos").length];
  const partes = [["ejercicio", "ejercicios"], ["pauta", "pautas"], ["plan", "planes"], ["cliente", "clientes"]]
    .map(([uno, varios], i) => n[i] && plural(n[i], uno, varios)).filter(Boolean);
  return partes.length ? ` con sus ${unir(partes)}` : "";
}
function dialogoUnicaAdmin(n) {
  abrirDialogo(html`<h3>Antes, alguien más tiene que administrar el equipo</h3>
    <p>Solo tú administras <b>${nube.nombreClinica}</b> y hay ${plural(n, "persona más", "personas más")}. Sin nadie que lo administre, no se podría invitar ni quitar a nadie.</p>
    <p>En la lista del equipo, pulsa «Hacer admin» junto a quien vaya a administrarlo, y luego vuelve a «Eliminar mi cuenta».</p>
    <div class="btns"><button class="btn" data-a="cerrar">Entendido</button></div>`);
}
// B2 (con clientes suyos: ofrece pasarlos antes) o B2c (sin clientes suyos). `pasados`: el aviso de después de pasarlos.
function dialogoEliminar(pasados = "") {
  const n = clientesDePro(ed, nube.yo).length, otras = otrasMiembros();
  const correo = html`<b>${nube.correo}</b>`, una = otras.length === 1 ? otras[0] : null;
  abrirDialogo(html`<h3>¿Eliminar tu cuenta?</h3>
    ${pasados ? html`<div class="pasar" role="status"><p>${pasados}</p></div>` : ""}
    ${n ? html`<p>Dejarás de poder entrar con ${correo} y <b>se ${n === 1 ? "borra tu cliente" : `borran tus ${n} clientes`}</b>, con sus planes y borradores. No se puede deshacer.</p>
      <div class="pasar"><p>Si alguien del equipo va a seguir con ${n === 1 ? "él" : "ellos"}, ${n === 1 ? "pásaselo" : "pásaselos"} antes:</p>
        <div class="fila">${una ? "" : html`<select class="inp" id="b-a" aria-label="Pasar tus clientes a">${otras.map(m => html`<option value="${m.usuario}">${m.nombre}</option>`)}</select>`}
        <button type="button" class="btn alt" data-a="pasarMios" ${una ? html`data-u="${una.usuario}"` : ""}>${n === 1 ? "Pasarlo" : `Pasar los ${n}`}${una ? ` a ${una.nombre}` : ""}</button></div></div>
      <p class="note">Los ejercicios, las pautas y los clientes sin asignar son del equipo y se quedan.</p>`
    : html`<p>Dejarás de poder entrar con ${correo}. Los ejercicios, las pautas y los clientes son del equipo y se quedan.</p>`}
    ${campoClave}${botonesB(n ? "Eliminar cuenta y clientes" : "Eliminar mi cuenta")}`);
}
A.pasarMios = b => {
  const u = b.dataset.u ?? $("b-a").value, ids = clientesDePro(ed, nube.yo);
  guardar(pasarClientes(ed, ids, u));
  const quien = html`<b>${miembroDe(u)?.nombre}</b>`;
  dialogoEliminar(ids.length === 1 ? html`Tu cliente es ahora de ${quien}.` : html`Tus ${ids.length} clientes son ahora de ${quien}.`);
};

A.eliminarSi = async b => {
  const clave = $("b-clave").value;
  const mal = texto => {
    ponerError("b-error", texto);
    $("b-clave").setAttribute("aria-invalid", "true");
    b.disabled = false;
  };
  if (!clave) return mal("Escribe tu contraseña.");
  b.disabled = true;
  // Antes, lo que falta por subir: un «Pasar» que no ha llegado a la nube se borraría con la cuenta.
  if (Object.keys(nube.cola).length || sincronizacion) await sincronizar();
  if (nube.choques.length) return mal("Tienes cambios que chocan con los de alguien del equipo: decide antes cuál se queda.");
  if (Object.keys(nube.cola).length) return mal("No se han podido subir tus últimos cambios. Comprueba la conexión y vuelve a intentarlo.");
  try {
    const { error } = await sb.auth.signInWithPassword({ email: nube.correo, password: clave });
    if (error) return mal(error.code === "invalid_credentials" ? "Contraseña incorrecta." : errorDeRed(error));
    await eliminarMiCuenta(sb);
  } catch (e) {
    // Otra persona ha dejado de administrar mientras tanto: el SQL no deja.
    if (e.code === "EG002") return dialogoUnicaAdmin(v.clin.miembros.length - 1);
    return mal(errorDeRed(e));
  }
  olvidarNube();
  try { await sb.auth.signOut({ scope: "local" }); } catch {}
  mostrarAcceso("entrar", "", { hecho: "Tu cuenta se ha eliminado." });
};
