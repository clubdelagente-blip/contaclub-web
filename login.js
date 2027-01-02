/* ============================================================
   ContaClub — login propio (mismo patrón genérico que ya usa
   auth.js:631 en el repo de El Club de la Gente: signInWithPassword,
   sin depender de rol). Cliente de Supabase compartido, cargado
   cruzado -- la sesión queda guardada en el localStorage/cookies
   de ESTE dominio (contaclub.online), aislada de la del Club.
   ============================================================ */
import { supabase } from 'https://elclubdelagente.com/supabase.js';
import { iniciarConGoogle, botonGoogleHtml, enApp } from './google-auth.js?v=2';
import { calcularActivoInicial } from './activacion.js?v=2';

const $ = (s) => document.querySelector(s);

const googleWrap = $("#google-btn-wrap");
if (googleWrap && enApp) googleWrap.innerHTML = `<p class="pista">Para entrar con Google, abre contaclub.online en Safari o Chrome.</p>`;
else if (googleWrap) {
  googleWrap.innerHTML = botonGoogleHtml();
  $("#btn-google")?.addEventListener("click", (e) => iniciarConGoogle(e.currentTarget));
}

// Si venía de un registro que quedó pendiente de confirmar el correo
// (ver registro.js), termina de crear sus filas de perfiles/aliados acá,
// en el primer login real -- ahí ya hay sesión y auth.uid() sí existe.
async function crearFilasNegocioSiHacenFalta({ id: userId, user_metadata: meta }) {
  let datos;
  try { datos = JSON.parse(localStorage.getItem("contaclub_pending_registro") || "null"); } catch { datos = null; }
  datos ||= meta?.contaclub; // confirmó el correo en otro navegador
  if (!datos?.nombre) return false;
  const { data: yaExiste } = await supabase.from("perfiles").select("id").eq("id", userId).maybeSingle();
  let seCreo = false;
  if (!yaExiste) {
    await supabase.from("perfiles").insert({ id: userId, rol: "aliado", nombre: datos.nombre, whatsapp: datos.whatsapp || null });
    // activo:true -- ver la nota en registro.js, "activo" es lo que lee
    // la propia carta pública del negocio, no el blindaje del Directorio
    // (eso lo hace contaclub_standalone aparte). El plan se eligió en
    // index.html antes de registrarse -- sigue en localStorage porque este
    // camino (confirmar correo) nunca pasó por el guardado inmediato.
    let planId = null;
    try { planId = localStorage.getItem("contaclub_plan_id") || null; } catch {}
    await supabase.from("aliados").insert({
      user_id: userId, nombre: datos.nombre, whatsapp: datos.whatsapp || null,
      contaclub_standalone: true, activo: true, contaclub_plan_id: planId,
      contaclub_activo: await calcularActivoInicial(planId),
    });
    seCreo = true;
  }
  try { localStorage.removeItem("contaclub_pending_registro"); localStorage.removeItem("contaclub_plan_id"); } catch {}
  return seCreo;
}

$("#login-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = $("#login-email").value.trim();
  const pass = $("#login-pass").value;
  const btn = $("#login-btn");
  const err = $("#login-error");
  err.hidden = true;
  if (!email || !pass) return;
  btn.disabled = true;
  btn.textContent = "Entrando…";
  const { data, error } = await supabase.auth.signInWithPassword({ email, password: pass });
  if (error) {
    btn.disabled = false;
    btn.textContent = "Entrar";
    err.textContent = "Correo o contraseña incorrectos.";
    err.hidden = false;
    return;
  }
  await entrar(data.user);
});

async function entrar(user) {
  const cuentaRecienCreada = await crearFilasNegocioSiHacenFalta(user);
  if (cuentaRecienCreada) { location.href = "empezar.html"; return; }
  // Un admin del Club (mismo auth.users, panel distinto) entra directo al
  // panel de ContaClub en vez del dashboard de negocio -- ese ni le aplica.
  const { data: perfil } = await supabase.from("perfiles").select("rol").eq("id", user.id).maybeSingle();
  location.href = perfil?.rol === "admin" ? "admin.html" : "dashboard.html";
}

// Vuelta del enlace del correo: entra de una vez, o pide la contraseña si
// el enlace se abrió en un navegador distinto al del registro.
if (/access_token=|[?&]code=/.test(location.hash + location.search)) {
  const { data: { session } } = await supabase.auth.getSession();
  if (session) await entrar(session.user);
  else $(".bajada").textContent = "Tu correo quedó confirmado. Entra con tu contraseña.";
}
