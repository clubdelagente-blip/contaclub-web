/* ============================================================
   ContaClub — pagar después de la primera vez: renovar el mes (planes con
   mensualidad) o pagar la implementación opcional (Premium). El primer pago
   vive en el asistente (empezar.html).

   El comprobante va a la misma columna de siempre
   (contaclub_implementacion_comprobante_url) y el Admin lo aprueba a mano.
   ============================================================ */
import { supabase } from 'https://elclubdelagente.com/supabase.js';
import { comprimirImagen } from 'https://elclubdelagente.com/imagen.js';

const $ = (s) => document.querySelector(s);
const nf = new Intl.NumberFormat("es-CO");
const COP = (n) => "$" + nf.format(Math.round(n || 0));

let _negocio = null;
let _file = null;
let _obligatorio = false;

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fecha = (f) => new Date(f + "T12:00:00").toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric" });

// El vencimiento se lee aparte: si la migración de cobros todavía no se ha
// corrido la columna no existe, y esta pantalla debe seguir funcionando.
async function leerVencimiento(id) {
  const { data } = await supabase.from("aliados").select("contaclub_pagado_hasta").eq("id", id).maybeSingle();
  return data?.contaclub_pagado_hasta || null;
}

async function cargar() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) { location.href = "login.html"; return; }
  const { data: negocio } = await supabase.from("aliados").select("id, contaclub_plan_id, contaclub_activo, contaclub_implementacion_pagada, contaclub_implementacion_comprobante_url").eq("user_id", session.user.id).maybeSingle();
  if (!negocio) { location.href = "login.html"; return; }
  _negocio = negocio;

  const [{ data: plan }, { data: config }, pagadoHasta] = await Promise.all([
    negocio.contaclub_plan_id
      ? supabase.from("contaclub_planes").select("nombre, implementacion, mensualidad").eq("id", negocio.contaclub_plan_id).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("contaclub_config").select("*").eq("id", true).maybeSingle(),
    leerVencimiento(negocio.id),
  ]);

  if (!plan) {
    if (negocio.contaclub_activo) { location.href = "dashboard.html"; return; }
    location.replace("empezar.html#pago");
    return;
  }

  _obligatorio = plan.mensualidad != null;
  if (!negocio.contaclub_activo && !pagadoHasta) { location.replace("empezar.html#pago"); return; }
  // Una cuenta activa solo paga acá si tiene mensualidad por renovar, o
  // (plan por %) una implementación opcional que todavía no ha pagado.
  const yaAlDia = _obligatorio ? negocio.contaclub_activo && !pagadoHasta : negocio.contaclub_implementacion_pagada;
  if (yaAlDia) { location.href = "dashboard.html"; return; }

  // La implementación se cobra una sola vez, junto con el primer mes.
  const debeImpl = !negocio.contaclub_implementacion_pagada && (!_obligatorio || !pagadoHasta);
  const monto = Number(plan.mensualidad || 0) + (debeImpl ? Number(plan.implementacion || 0) : 0);

  // Plan variable (Premium) sin implementación que ofrecer -- nada que
  // pagar todavía, entra directo (su cuenta ya nace activa).
  if (!monto) { location.href = "dashboard.html"; return; }

  $("#pi-monto").textContent = COP(monto);
  if (pagadoHasta && _obligatorio) {
    $("#pi-titulo").textContent = "Renueva tu plan";
    $("#pi-sub").textContent = `Plan ${plan.nombre}, ${negocio.contaclub_activo ? "pagado hasta el" : "venció el"} ${fecha(pagadoHasta)}. Este pago suma un mes.`;
    $("#pi-omitir-wrap").hidden = true;
  } else {
    $("#pi-titulo").textContent = "¿Lo configuramos por ti?";
    $("#pi-sub").textContent = "Montamos tus productos, costos y fotos. Se paga una sola vez.";
    $("#pi-omitir-wrap").hidden = false;
  }
  $("#pi-cambiar").hidden = !!negocio.contaclub_activo;

  if (config?.llave_qr_url) { $("#pi-qr").src = config.llave_qr_url; $("#pi-qr-wrap").hidden = false; }
  if (config?.llave_pago) { $("#pi-llave").textContent = config.llave_pago; $("#pi-llave-wrap").hidden = false; }

  if (negocio.contaclub_implementacion_comprobante_url && !pagadoHasta) {
    $("#pi-btn").textContent = "Enviar otro comprobante";
  }
}
cargar();

/* ---------- Cambiar de plan al renovar ---------- */
async function mostrarPlanes() {
  const { data: planes } = await supabase.from("contaclub_planes").select("*").eq("activo", true).order("orden");
  $("#pi-titulo").textContent = "Elige tu plan";
  $("#pi-sub").textContent = "Tus productos y tus cuentas se conservan.";
  $("#pi-pago").hidden = true;
  $("#pi-omitir-wrap").hidden = true;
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

  const { error } = await supabase.from("aliados").update({ contaclub_implementacion_comprobante_url: comprobante_url }).eq("id", _negocio.id);
  btn.disabled = false;
  btn.textContent = "Enviar comprobante";
  if (error) {
    err.textContent = "Tu comprobante se subió, pero hubo un problema guardándolo. Escríbenos.";
    err.hidden = false;
    return;
  }
  if (_obligatorio) {
    $("#pi-exito-texto").textContent = "Apenas lo aprobemos, tu plan queda al día.";
    $("#pi-exito-btn").hidden = !_negocio.contaclub_activo;
  }
  $("#pi-wrap").hidden = true;
  $("#pi-exito").hidden = false;
});
