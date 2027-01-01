/* ============================================================
   ContaClub — aviso de vencimiento dentro del panel. Va aparte de
   dashboard.js (que vive en el repo del Club) porque solo aplica acá.
   En la prueba gratis dice cuántos días quedan. Con un plan pagado, muestra la barra desde 5 días antes de vencer; si la cuenta ya se
   suspendió por no pago, lleva directo a la pantalla para renovar.
   ============================================================ */
import { supabase } from 'https://elclubdelagente.com/supabase.js';

const DIAS_AVISO = 5;
const DIAS_GRACIA = 5; // igual que contaclub_suspender_vencidos (supabase/01_cobros.sql)

async function iniciar() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return;
  const { data: n } = await supabase.from("aliados").select("id, contaclub_activo, contaclub_plan_id, contaclub_pagado_hasta").eq("user_id", session.user.id).maybeSingle();
  if (!n) return;
  const { data: plan } = n.contaclub_plan_id ? await supabase.from("contaclub_planes").select("mensualidad").eq("id", n.contaclub_plan_id).maybeSingle() : {};
  if (plan && plan.mensualidad == null) return; // plan por % de ventas
  if (!n.contaclub_pagado_hasta) { avisoPrueba(n); return; }
  if (!plan) return;
  if (n.contaclub_activo === false) { location.replace("pagar-implementacion.html"); return; } // suspendida por no pago

  const dias = faltan(n.contaclub_pagado_hasta);
  if (dias > DIAS_AVISO) return;
  const enDias = (d) => d === 0 ? "hoy" : d === 1 ? "mañana" : `en ${d} días`;
  const texto = dias >= 0
    ? `Tu plan vence ${enDias(dias)}.`
    : `Tu plan venció. Renuévalo para que tu panel no se bloquee ${enDias(Math.max(0, DIAS_GRACIA + dias + 1))}.`;

  barra(texto, "", "Renovar", "pagar-implementacion.html", true);
}
const faltan = (f) => Math.round((Date.parse(f) - Date.parse(new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" }))) / 864e5);

// Aparte del resto: si la migración de la prueba no se ha corrido, no hay barra.
async function avisoPrueba(n) {
  if (n.contaclub_activo === false) return;
  const { data } = await supabase.from("aliados").select("contaclub_prueba_hasta, contaclub_implementacion_comprobante_url").eq("id", n.id).maybeSingle();
  if (!data?.contaclub_prueba_hasta) return;
  const dias = faltan(data.contaclub_prueba_hasta);
  if (data.contaclub_implementacion_comprobante_url) { if (dias >= -3) barra("Estamos revisando tu pago", "Mientras tanto sigues usando todo.", "Ver mi pago", "empezar.html#pago"); return; }
  if (dias < 0) return; // el panel ya muestra que terminó
  const t = dias === 0 ? "Hoy termina tu prueba gratis" : dias === 1 ? "Mañana termina tu prueba gratis" : `Te quedan ${dias} días de prueba gratis`;
  barra(t, dias <= 2 ? "Elige tu plan para que tu panel y tu carta sigan abiertos." : "Tienes todo el plan Premium abierto. Pruébalo sin miedo.", "Elegir plan", "empezar.html#pago", dias <= 2);
}
function barra(titulo, detalle, boton, href, fuerte) {
  const b = document.createElement("div"); b.className = `dias${fuerte ? " es-fuerte" : ""}`; b.setAttribute("role", "status");
  const t = document.createElement("span"), s = document.createElement("b"), a = Object.assign(document.createElement("a"), { href, textContent: boton });
  s.textContent = titulo; t.append(s, detalle); b.append(t, a);
  document.querySelector(".cc-main")?.prepend(b);
}
iniciar();
