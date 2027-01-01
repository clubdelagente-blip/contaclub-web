/* ============================================================
   ContaClub — pantalla de pago, con dos modos según el plan:

   - Planes con mensualidad fija (Básico/Pro): el pago es OBLIGATORIO --
     se cobra el primer mes, no hay link para omitirlo, y mientras no se
     apruebe el comprobante la cuenta queda "contaclub_activo = false"
     (ver registro.js/login.js/oauth-callback.js, que la crean así para
     estos planes) y dashboard.js bloquea el panel completo con una
     pantalla de "pendiente de activación".
   - Planes sin mensualidad fija (Premium, 0% variable): la implementación
     es OPCIONAL -- se puede entrar al dashboard sin pagarla (su cuenta
     nace "contaclub_activo = true"), por eso acá sí se deja el link para
     omitir.

   En ambos casos, el comprobante sube a Storage y se guarda en la misma
   columna (contaclub_implementacion_comprobante_url) -- el Admin lo revisa
   y activa la cuenta (o marca "implementación pagada", para Premium)
   manualmente desde su panel.
   ============================================================ */
import { supabase, SUPABASE_URL } from 'https://elclubdelagente.com/supabase.js';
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

  // Volviendo de Wompi: se espera a que llegue la confirmación.
  const ref = new URL(location.href).searchParams.get("ref");
  if (ref) { esperarPago(ref); return; }

  const [{ data: plan }, { data: config }, pagadoHasta] = await Promise.all([
    negocio.contaclub_plan_id
      ? supabase.from("contaclub_planes").select("nombre, implementacion, mensualidad").eq("id", negocio.contaclub_plan_id).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("contaclub_config").select("*").eq("id", true).maybeSingle(),
    leerVencimiento(negocio.id),
  ]);

  if (!plan) {
    if (negocio.contaclub_activo) { location.href = "dashboard.html"; return; }
    await mostrarPlanes();
    return;
  }

  _obligatorio = plan.mensualidad != null;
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
    $("#pi-sub").textContent = `Plan ${plan.nombre} -- ${negocio.contaclub_activo ? "pagado hasta el" : "venció el"} ${fecha(pagadoHasta)}. Este pago suma un mes.`;
    $("#pi-omitir-wrap").hidden = true;
  } else if (_obligatorio) {
    $("#pi-titulo").textContent = "Activa tu cuenta";
    $("#pi-sub").textContent = `Primer pago del plan ${plan.nombre} -- así activamos tu cuenta.`;
    $("#pi-omitir-wrap").hidden = true;
  } else {
    $("#pi-titulo").textContent = "Último paso: la implementación";
    $("#pi-sub").textContent = `Implementación del plan ${plan.nombre} -- se paga una sola vez.`;
    $("#pi-omitir-wrap").hidden = false;
  }
  $("#pi-cambiar-wrap").hidden = !!negocio.contaclub_activo;

  if (config?.llave_qr_url) { $("#pi-qr").src = config.llave_qr_url; $("#pi-qr-wrap").hidden = false; }
  if (config?.llave_pago) { $("#pi-llave").textContent = config.llave_pago; $("#pi-llave-wrap").hidden = false; }
  $("#pi-wompi-wrap").hidden = !config?.wompi_activo;

  if (negocio.contaclub_implementacion_comprobante_url && !pagadoHasta) {
    $("#pi-btn").textContent = "Ya enviamos tu comprobante -- reenviar";
  }
}
cargar();

/* ---------- Elegir plan (cuenta creada sin pasar por la landing) ---------- */
async function mostrarPlanes() {
  const { data: planes } = await supabase.from("contaclub_planes").select("id, nombre, mensualidad, porcentaje_volumen").eq("activo", true).order("orden");
  $("#pi-titulo").textContent = "Elige tu plan";
  $("#pi-sub").textContent = "Con esto terminamos de configurar tu cuenta.";
  $("#pi-pago").hidden = true;
  $("#pi-omitir-wrap").hidden = true;
  const cont = $("#pi-planes");
  cont.hidden = false;
  cont.innerHTML = (planes || []).map(p => `
    <button type="button" class="btn" data-plan="${esc(p.id)}" style="width:100%;justify-content:space-between;margin-bottom:10px">
      <span>${esc(p.nombre)}</span>
      <span>${p.mensualidad != null ? `${COP(p.mensualidad)}/mes` : `${nf.format(Number((p.porcentaje_volumen * 100).toFixed(2)))}% de tus ventas por la carta`}</span>
    </button>`).join("") + `<div class="cc-switch"><a href="index.html">Comparar planes</a></div>`;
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

/* ---------- Pago en línea ---------- */
$("#pi-wompi")?.addEventListener("click", async () => {
  const btn = $("#pi-wompi");
  const err = $("#pi-error");
  err.hidden = true;
  btn.disabled = true;
  btn.textContent = "Abriendo el pago…";
  try {
    const { data: { session } } = await supabase.auth.getSession();
    const resp = await fetch(`${SUPABASE_URL}/functions/v1/contaclub-crear-pago`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token}` },
      body: "{}",
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data.url) throw new Error(data.error || "No pudimos abrir el pago. Intenta de nuevo.");
    location.href = data.url;
  } catch (e) {
    err.textContent = e instanceof TypeError ? "No pudimos abrir el pago. Revisa tu conexión." : e.message;
    err.hidden = false;
    btn.disabled = false;
    btn.textContent = "Pagar en línea";
  }
});

async function esperarPago(ref) {
  $("#pi-wrap").hidden = true;
  $("#pi-exito").hidden = false;
  const titulo = $("#pi-exito h1"), texto = $("#pi-exito-texto"), boton = $("#pi-exito-btn"), check = $("#pi-exito .cc-exito__check");
  titulo.textContent = "Confirmando tu pago…";
  texto.textContent = "Esto suele tardar unos segundos. No cierres esta página.";
  boton.hidden = true;
  check.hidden = true;
  for (let i = 0; i < 20; i++) {
    const { data: pago } = await supabase.from("contaclub_pagos").select("estado").eq("referencia", ref).maybeSingle();
    if (pago?.estado === "aprobado") {
      titulo.textContent = "¡Pago aprobado!";
      texto.textContent = "Tu cuenta está activa.";
      check.hidden = false;
      boton.hidden = false;
      return;
    }
    if (pago?.estado === "rechazado" || pago?.estado === "anulado") {
      titulo.textContent = "El pago no pasó";
      texto.textContent = "No se aprobó el pago. Puedes intentarlo otra vez o usar otro medio.";
      boton.href = "pagar-implementacion.html";
      boton.textContent = "Intentar de nuevo";
      boton.hidden = false;
      return;
    }
    await new Promise(r => setTimeout(r, 3000));
  }
  titulo.textContent = "Tu pago sigue en proceso";
  texto.textContent = "Algunos medios, como PSE, tardan más. Tu cuenta se activa sola cuando se confirme: no pagues de nuevo.";
  boton.href = location.href;
  boton.textContent = "Revisar otra vez";
  boton.hidden = false;
}

$("#pi-comprobante")?.addEventListener("change", () => {
  _file = $("#pi-comprobante").files?.[0] || null;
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
    $("#pi-exito-texto").textContent = "Recibimos tu comprobante. Estamos revisándolo -- en cuanto lo aprobemos, tu cuenta queda activa y te avisamos.";
    $("#pi-exito-btn").hidden = true;
  }
  $("#pi-wrap").hidden = true;
  $("#pi-exito").hidden = false;
});
