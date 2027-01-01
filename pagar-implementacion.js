/* ============================================================
   ContaClub — renovar el mes de un plan que ya se ha pagado antes. El
   primer pago vive en el asistente (empezar.html). El nombre del archivo viene
   de cuando también se cobraba la implementación; se dejó para no romper los
   enlaces ya enviados.

   El comprobante va a la misma columna de siempre
   (contaclub_implementacion_comprobante_url) y el Admin lo aprueba a mano.
   ============================================================ */
import { supabase } from 'https://elclubdelagente.com/supabase.js';
import { comprimirImagen } from 'https://elclubdelagente.com/imagen.js';

import { total, cada, periodo, periodosHtml } from './precios.js?v=1';

const $ = (s) => document.querySelector(s);
const nf = new Intl.NumberFormat("es-CO");
const COP = (n) => "$" + nf.format(Math.round(n || 0));

let _negocio = null;
let _file = null;
let _meses = 1;

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fecha = (f) => new Date(f + "T12:00:00").toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric" });

// El vencimiento se lee aparte: si la migración de cobros todavía no se ha
// corrido la columna no existe, y esta pantalla debe seguir funcionando.
async function leerVencimiento(id) {
  const { data } = await supabase.from("aliados").select("contaclub_pagado_hasta, contaclub_meses").eq("id", id).maybeSingle();
  _meses = periodo(data?.contaclub_meses);
  return data?.contaclub_pagado_hasta || null;
}

async function cargar() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) { location.href = "login.html"; return; }
  const { data: negocio } = await supabase.from("aliados").select("id, contaclub_plan_id, contaclub_activo").eq("user_id", session.user.id).maybeSingle();
  if (!negocio) { location.href = "login.html"; return; }
  _negocio = negocio;

  const [{ data: plan }, { data: config }, pagadoHasta] = await Promise.all([
    negocio.contaclub_plan_id
      ? supabase.from("contaclub_planes").select("*").eq("id", negocio.contaclub_plan_id).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("contaclub_config").select("*").eq("id", true).maybeSingle(),
    leerVencimiento(negocio.id),
  ]);

  if (!plan) {
    if (negocio.contaclub_activo) { location.href = "dashboard.html"; return; }
    location.replace("empezar.html#pago");
    return;
  }

  // Por porcentaje de ventas no hay nada que pagar acá.
  if (plan.mensualidad == null) { location.replace("dashboard.html"); return; }
  if (!pagadoHasta) { location.replace("empezar.html#pago"); return; }

  const ver = () => { $("#pi-monto").textContent = COP(total(plan, _meses)); $("#pi-cada").textContent = cada(_meses); };
  $("#pi-periodos").innerHTML = periodosHtml(plan, _meses);
  const botones = [...document.querySelectorAll("#pi-periodos [data-meses]")];
  botones.forEach(b => b.addEventListener("click", () => { _meses = Number(b.dataset.meses); botones.forEach(x => x.setAttribute("aria-pressed", x === b)); ver(); }));
  ver();
  $("#pi-sub").textContent = `Plan ${plan.nombre}, ${negocio.contaclub_activo ? "pagado hasta el" : "venció el"} ${fecha(pagadoHasta)}. Lo que pagues se suma a esa fecha.`;
  $("#pi-cambiar").hidden = !!negocio.contaclub_activo;

  if (config?.llave_qr_url) { $("#pi-qr").src = config.llave_qr_url; $("#pi-qr-wrap").hidden = false; }
  if (config?.llave_pago) { $("#pi-llave").textContent = config.llave_pago; $("#pi-llave-wrap").hidden = false; }
}
cargar();

/* ---------- Cambiar de plan al renovar ---------- */
async function mostrarPlanes() {
  const { data: planes } = await supabase.from("contaclub_planes").select("*").eq("activo", true).order("orden");
  $("#pi-titulo").textContent = "Elige tu plan";
  $("#pi-sub").textContent = "Tus productos y tus cuentas se conservan.";
  $("#pi-pago").hidden = true;
  const cont = $("#pi-planes");
  cont.hidden = false;
  cont.innerHTML = (planes || []).map(p => `<button type="button" class="plan" data-plan="${esc(p.id)}"><b>${esc(p.nombre)}</b><strong>${p.mensualidad != null ? `${COP(p.mensualidad)} al mes` : `${nf.format(Number((p.porcentaje_volumen * 100).toFixed(2)))}% de tus ventas`}</strong>${p.minimo_mensual ? `<small>Mínimo ${COP(p.minimo_mensual)} al mes</small>` : ""}</button>`).join("");
  cont.querySelectorAll("[data-plan]").forEach(b => b.addEventListener("click", async () => {
    b.disabled = true;
    const { data, error } = await supabase.from("aliados").update({ contaclub_plan_id: b.dataset.plan }).eq("id", _negocio.id).select("contaclub_plan_id").maybeSingle();
    if (error || data?.contaclub_plan_id !== b.dataset.plan) {
      b.disabled = false;
      $("#pi-error").textContent = "No pudimos cambiarte a ese plan. Elige otro o escríbenos.";
      $("#pi-error").hidden = false;
      return;
    }
    location.reload();
  }));
}
$("#pi-cambiar")?.addEventListener("click", mostrarPlanes);

$("#pi-comprobante")?.addEventListener("change", () => {
  _file = $("#pi-comprobante").files?.[0] || null;
  $("#pi-archivo").textContent = _file ? _file.name : "Sube el comprobante";
});
$("#pi-copiar")?.addEventListener("click", async (e) => {
  try { await navigator.clipboard.writeText($("#pi-llave").textContent); e.target.textContent = "Copiada"; } catch { /* queda a la vista para copiarla a mano */ }
});

$("#pi-btn")?.addEventListener("click", async () => {
  const err = $("#pi-error");
  err.hidden = true;
  if (!_file) {
    err.textContent = "Sube una foto o PDF del comprobante.";
    err.hidden = false;
    return;
  }
  const btn = $("#pi-btn");
  btn.disabled = true;
  btn.textContent = "Enviando…";

  let file = _file;
  if (file.type.startsWith("image/")) file = await comprimirImagen(file);
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
  const path = `contaclub-implementacion-${_negocio.id}-${Date.now()}.${ext}`;
  const { error: upErr } = await supabase.storage.from("contenido").upload(path, file, { upsert: true });
  if (upErr) {
    btn.disabled = false;
    btn.textContent = "Enviar comprobante";
    err.textContent = "No pudimos subir el comprobante. Intenta de nuevo.";
    err.hidden = false;
    return;
  }
  const comprobante_url = supabase.storage.from("contenido").getPublicUrl(path).data.publicUrl;

  const { error } = await supabase.from("aliados").update({ contaclub_meses: _meses, contaclub_implementacion_comprobante_url: comprobante_url }).eq("id", _negocio.id);
  btn.disabled = false;
  btn.textContent = "Enviar comprobante";
  if (error) {
    err.textContent = "Tu comprobante se subió, pero hubo un problema guardándolo. Escríbenos.";
    err.hidden = false;
    return;
  }
  $("#pi-exito-btn").hidden = !_negocio.contaclub_activo;
  $("#pi-wrap").hidden = true;
  $("#pi-exito").hidden = false;
});
