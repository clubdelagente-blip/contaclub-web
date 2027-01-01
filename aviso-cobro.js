/* ============================================================
   ContaClub — aviso de vencimiento dentro del panel. Va aparte de
   dashboard.js (que vive en el repo del Club) porque solo aplica acá.
   Muestra la barra desde 5 días antes de vencer; si la cuenta ya se
   suspendió por no pago, lleva directo a la pantalla para renovar.
   ============================================================ */
import { supabase } from 'https://elclubdelagente.com/supabase.js';

const DIAS_AVISO = 5;
const DIAS_GRACIA = 5; // igual que contaclub_suspender_vencidos (supabase/01_cobros.sql)

async function iniciar() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return;
  const { data: n } = await supabase.from("aliados").select("contaclub_activo, contaclub_plan_id, contaclub_pagado_hasta").eq("user_id", session.user.id).maybeSingle();
  if (!n) return;
  if (!n.contaclub_plan_id) {
    if (n.contaclub_activo === false) location.replace("pagar-implementacion.html"); // creada sin elegir plan
    return;
  }
  if (!n.contaclub_pagado_hasta) return;
  const { data: plan } = await supabase.from("contaclub_planes").select("mensualidad").eq("id", n.contaclub_plan_id).maybeSingle();
  if (plan?.mensualidad == null) return;
  if (n.contaclub_activo === false) { location.replace("pagar-implementacion.html"); return; } // suspendida por no pago

  const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
  const dias = Math.round((Date.parse(n.contaclub_pagado_hasta) - Date.parse(hoy)) / 864e5);
  if (dias > DIAS_AVISO) return;
  const enDias = (d) => d === 0 ? "hoy" : d === 1 ? "mañana" : `en ${d} días`;
  const texto = dias >= 0
    ? `Tu plan vence ${enDias(dias)}.`
    : `Tu plan venció. Renuévalo para que tu panel no se bloquee ${enDias(Math.max(0, DIAS_GRACIA + dias + 1))}.`;

  const barra = document.createElement("div");
  barra.setAttribute("role", "status");
  barra.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;background:#F6E6D3;color:#17241D;border-radius:12px;padding:12px 16px;margin-bottom:18px;font-size:14px";
  const span = document.createElement("span");
  span.textContent = texto;
  const link = document.createElement("a");
  link.href = "pagar-implementacion.html";
  link.textContent = "Renovar";
  link.style.cssText = "font-weight:600;color:#0E6B52";
  barra.append(span, link);
  document.querySelector(".cc-main")?.prepend(barra);
}
iniciar();
