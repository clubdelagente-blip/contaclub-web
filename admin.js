/* ============================================================
   ContaClub — panel admin interno (solo El Club de la Gente, no el
   negocio). Proyecto propio y separado del Admin.html del Club -- esto
   SOLO gestiona negocios de ContaClub (contaclub_standalone=true): sus
   planes, los cobros mensuales, y la llave de pago de ContaClub.
   Reusa el mismo Supabase (cliente compartido, cargado cruzado) y el
   mismo rol "admin" de perfiles -- el mismo equipo administra los dos
   proyectos, solo que desde paneles distintos.
   ============================================================ */
import { supabase, SUPABASE_URL } from 'https://elclubdelagente.com/supabase.js';

const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const nf = new Intl.NumberFormat("es-CO");
const COP = (n) => "$" + nf.format(Math.round(n || 0));
function esc(s) { return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
// Los campos de plata del form de Planes son texto, no <input type="number">
// -- así se pueden escribir con puntos de miles ("400.000") sin que el
// navegador los lea como decimales (Number("400.000") da 400, no 400000).
function formatearInputMoneda(input) {
  if (!input) return;
  input.oninput = () => {
    const digits = input.value.replace(/\D/g, "");
    input.value = digits ? Number(digits).toLocaleString("es-CO") : "";
  };
}
function valorMoneda(input) { return parseInt((input?.value || "").replace(/\D/g, "")) || 0; }

async function iniciar() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) { location.href = "login.html"; return; }
  const { data: perfil } = await supabase.from("perfiles").select("rol").eq("id", session.user.id).maybeSingle();
  if (perfil?.rol !== "admin") { location.href = "dashboard.html"; return; }

  $("#admin-salir")?.addEventListener("click", async () => { await supabase.auth.signOut(); location.href = "login.html"; });
  wireNav();

  $("#calcular-cobros-btn")?.addEventListener("click", calcularCobros);
  $("#plan-guardar")?.addEventListener("click", guardarPlan);
  $("#plan-cancelar")?.addEventListener("click", resetFormPlan);
  ["plan-implementacion", "plan-mensualidad", "plan-umbral", "plan-minimo"].forEach(id => formatearInputMoneda($(`#${id}`)));
  $("#pago-guardar")?.addEventListener("click", guardarConfigPago);
  $("#pago-qr-url")?.addEventListener("input", pintarPreviewQr);
  $("#soporte-link-copiar")?.addEventListener("click", async () => {
    const url = $("#soporte-link-url");
    url.select();
    try { await navigator.clipboard.writeText(url.value); } catch { document.execCommand("copy"); }
  });
  $("#soporte-link-cerrar")?.addEventListener("click", () => { $("#soporte-link-wrap").hidden = true; });

  await Promise.all([cargarPlanes(), cargarNegocios(), cargarCobros(), cargarConfigPago()]);
}

/* ---------- Navegación entre secciones ---------- */
function wireNav() {
  $$("#admin-nav [data-seccion]").forEach(btn => btn.addEventListener("click", () => {
    $$("#admin-nav [data-seccion]").forEach(b => b.classList.toggle("is-on", b === btn));
    $$(".admin-seccion").forEach(sec => sec.hidden = sec.id !== `admin-seccion-${btn.dataset.seccion}`);
  }));
}

/* ---------- Planes ---------- */
let _planes = [];
async function cargarPlanes() {
  const { data } = await supabase.from("contaclub_planes").select("*").order("orden");
  _planes = data || [];
  pintarPlanes();
  pintarSelectPlanesEnNegocios();
}
function pintarPlanes() {
  const cont = $("#planes-lista");
  if (!cont) return;
  if (!_planes.length) {
    cont.innerHTML = `<tr><td colspan="8" style="text-align:center;padding:20px;color:var(--tinta-45)">Todavía no hay planes creados.</td></tr>`;
    return;
  }
  cont.innerHTML = _planes.map(p => `
    <tr>
      <td>${esc(p.nombre)}</td>
      <td>${COP(p.implementacion)}</td>
      <td>${p.mensualidad != null ? COP(p.mensualidad) + "/mes" : "—"}</td>
      <td>${p.umbral_facturacion != null ? COP(p.umbral_facturacion) : "—"}</td>
      <td>${p.porcentaje_volumen != null ? (Number(p.porcentaje_volumen) * 100).toFixed(2).replace(/\.?0+$/, "") + "%" : "—"}${p.minimo_mensual ? `<br><small>mín. ${COP(p.minimo_mensual)}</small>` : ""}</td>
      <td>${p.nivel === 1 ? "Básico" : "Pro+"}</td>
      <td>${p.activo ? "Sí" : "No"}</td>
      <td><button type="button" class="btn" data-editar-plan="${p.id}" style="padding:6px 12px;font-size:12px">Editar</button></td>
    </tr>`).join("");
  $$("[data-editar-plan]", cont).forEach(b => b.addEventListener("click", () => cargarPlanEnForm(b.dataset.editarPlan)));
}
function cargarPlanEnForm(id) {
  const p = _planes.find(x => x.id === id);
  if (!p) return;
  $("#plan-id").value = p.id;
  $("#plan-nombre").value = p.nombre || "";
  $("#plan-implementacion").value = p.implementacion ? Number(p.implementacion).toLocaleString("es-CO") : "";
  $("#plan-mensualidad").value = p.mensualidad ? Number(p.mensualidad).toLocaleString("es-CO") : "";
  $("#plan-umbral").value = p.umbral_facturacion ? Number(p.umbral_facturacion).toLocaleString("es-CO") : "";
  $("#plan-minimo").value = p.minimo_mensual ? Number(p.minimo_mensual).toLocaleString("es-CO") : "";
  $("#plan-porcentaje").value = p.porcentaje_volumen != null ? Number(p.porcentaje_volumen) * 100 : "";
  $("#plan-nivel").value = String(p.nivel ?? 2);
  $("#plan-caracteristicas").value = p.caracteristicas || "";
  $("#plan-activo").checked = !!p.activo;
  $("#plan-form-titulo").textContent = "Editar plan";
  $("#plan-cancelar").hidden = false;
  $("#admin-seccion-planes").scrollIntoView({ behavior: "smooth", block: "start" });
}
function resetFormPlan() {
  $("#plan-id").value = "";
  ["plan-nombre", "plan-implementacion", "plan-mensualidad", "plan-umbral", "plan-minimo", "plan-porcentaje", "plan-caracteristicas"].forEach(id => { const el = $(`#${id}`); if (el) el.value = ""; });
  $("#plan-nivel").value = "2";
  $("#plan-activo").checked = true;
  $("#plan-form-titulo").textContent = "Crear plan";
  $("#plan-cancelar").hidden = true;
}
async function guardarPlan() {
  const nombre = $("#plan-nombre")?.value.trim();
  if (!nombre) { alert("Escribe el nombre del plan"); return; }
  const id = $("#plan-id")?.value;
  const payload = {
    nombre,
    implementacion: valorMoneda($("#plan-implementacion")),
    mensualidad: $("#plan-mensualidad")?.value ? valorMoneda($("#plan-mensualidad")) : null,
    umbral_facturacion: $("#plan-umbral")?.value ? valorMoneda($("#plan-umbral")) : null,
    porcentaje_volumen: $("#plan-porcentaje")?.value ? Number($("#plan-porcentaje").value) / 100 : null,
    nivel: Number($("#plan-nivel")?.value) || 2,
    caracteristicas: $("#plan-caracteristicas")?.value.trim() || null,
    activo: $("#plan-activo")?.checked ?? true,
  };
  // Solo si ya se corrió supabase/02_minimo_premium.sql. Al ponerle mínimo a
  // un plan que no tenía, aplica a los negocios que se registren desde hoy.
  if (_planes.some(p => "minimo_mensual" in p)) {
    payload.minimo_mensual = payload.mensualidad == null ? valorMoneda($("#plan-minimo")) || null : null;
    const antes = _planes.find(p => p.id === id);
    if (payload.minimo_mensual && !antes?.minimo_mensual) payload.minimo_desde = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
  }
  // El "orden" solo se fija al crear -- editar un plan no debe moverlo de
  // puesto en la landing.
  if (!id) payload.orden = _planes.length;
  const btn = $("#plan-guardar");
  btn.disabled = true; btn.textContent = "Guardando…";
  const { error } = id
    ? await supabase.from("contaclub_planes").update(payload).eq("id", id)
    : await supabase.from("contaclub_planes").insert(payload);
  btn.disabled = false; btn.textContent = "Guardar plan";
  if (error) { alert("No se pudo guardar: " + error.message); return; }
  resetFormPlan();
  await cargarPlanes();
}

/* ---------- Negocios (plan asignado + activación + implementación) ---------- */
async function cargarNegocios() {
  const [{ data }, { data: visitas }, { data: vencen }] = await Promise.all([
    supabase.from("aliados")
      .select("id, user_id, nombre, whatsapp, contaclub_plan_id, contaclub_activo, contaclub_implementacion_pagada, contaclub_implementacion_comprobante_url")
      .eq("contaclub_standalone", true).order("nombre"),
    supabase.rpc("contaclub_visitas_por_negocio"),
    // Aparte: la columna solo existe después de correr supabase/01_cobros.sql.
    supabase.from("aliados").select("id, contaclub_pagado_hasta").eq("contaclub_standalone", true),
  ]);
  _vencePorNegocio = new Map((vencen || []).map(v => [v.id, v.contaclub_pagado_hasta]));
  _visitasPorNegocio = new Map((visitas || []).map(v => [v.negocio_id, v]));
  pintarNegocios(data || []);
}
let _negociosActuales = [];
let _visitasPorNegocio = new Map();
let _vencePorNegocio = new Map();
// El comprobante lo escribe el propio negocio: solo se enlaza si es https.
function linkComprobante(url) {
  return /^https:\/\//i.test(url || "") ? `<a href="${esc(url)}" target="_blank" rel="noopener">Ver</a>` : "—";
}
function celdaVence(n) {
  const plan = _planes.find(p => p.id === n.contaclub_plan_id);
  if (plan?.mensualidad == null) return "—";
  const vence = _vencePorNegocio.get(n.id);
  const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
  const vencido = vence && vence < hoy;
  const tel = String(n.whatsapp || "").replace(/\D/g, "");
  const msg = vence ? `Hola, ${n.nombre}. Tu plan ${plan.nombre} de ContaClub ${vencido ? "venció" : "vence"} el ${vence}. Lo renuevas acá: https://contaclub.online/pagar-implementacion.html` : "";
  return `<div style="white-space:nowrap"><span${vencido ? ' style="color:#c0392b;font-weight:600"' : ""}>${vence || "Sin fecha"}</span>
    <button type="button" class="btn" data-mes="${n.id}" data-mes-nombre="${esc(n.nombre)}" style="padding:6px 10px;font-size:12px;margin-left:6px">+1 mes</button>
    ${tel && vence ? `<a href="https://wa.me/${tel.length === 10 ? "57" + tel : tel}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener" style="font-size:12px;margin-left:6px">Recordar</a>` : ""}</div>`;
}
async function sumarMes(btn) {
  if (!confirm(`¿Registrar un mes pagado de ${btn.dataset.mesNombre}?`)) return;
  btn.disabled = true;
  const { error } = await supabase.rpc("contaclub_pago_manual", { p_negocio: btn.dataset.mes });
  if (error) { alert("No se pudo registrar: " + error.message); btn.disabled = false; return; }
  await cargarNegocios();
}
// Cuánto genera cada negocio -- suma del historial de contaclub_cobros_mensuales
// (ver cargarCobros más abajo, que llena este mapa apenas carga esa pestaña).
let _totalesPorNegocio = new Map();
function pintarNegocios(negocios) {
  _negociosActuales = negocios;
  const cont = $("#negocios-lista");
  if (!cont) return;
  if (!negocios.length) {
    cont.innerHTML = `<tr><td colspan="12" style="text-align:center;padding:20px;color:var(--tinta-45)">Todavía no hay negocios de ContaClub registrados.</td></tr>`;
    return;
  }
  cont.innerHTML = negocios.map(n => {
    const v = _visitasPorNegocio.get(n.id);
    const t = _totalesPorNegocio.get(n.id);
    return `
    <tr>
      <td>${esc(n.nombre)}</td>
      <td>${esc(n.whatsapp || "—")}</td>
      <td>
        <select class="cc-campo-select" data-plan="${n.id}">
          <option value="">Sin plan</option>
          ${_planes.map(p => `<option value="${p.id}" ${n.contaclub_plan_id === p.id ? "selected" : ""}>${esc(p.nombre)}</option>`).join("")}
        </select>
      </td>
      <td>${linkComprobante(n.contaclub_implementacion_comprobante_url)}</td>
      <td>${celdaVence(n)}</td>
      <td style="text-align:center"><input type="checkbox" data-activo="${n.id}" ${n.contaclub_activo ? "checked" : ""}></td>
      <td style="text-align:center"><input type="checkbox" data-impl="${n.id}" ${n.contaclub_implementacion_pagada ? "checked" : ""}></td>
      <td style="text-align:right">${COP(t?.facturacion || 0)}</td>
      <td style="text-align:right">${COP(t?.pagado || 0)}</td>
      <td style="text-align:right">${nf.format(v?.visitas_30d || 0)}</td>
      <td style="text-align:right">${nf.format(v?.visitas_total || 0)}</td>
      <td><button type="button" class="btn" data-entrar="${n.user_id}" data-entrar-nombre="${esc(n.nombre)}" style="padding:6px 12px;font-size:12px">Entrar</button></td>
    </tr>`;
  }).join("");
  $$("[data-plan]", cont).forEach(sel => sel.addEventListener("change", () => guardarNegocio(sel.dataset.plan)));
  $$("[data-mes]", cont).forEach(btn => btn.addEventListener("click", () => sumarMes(btn)));
  $$("[data-impl]", cont).forEach(chk => chk.addEventListener("change", () => guardarNegocio(chk.dataset.impl)));
  $$("[data-activo]", cont).forEach(chk => chk.addEventListener("change", () => guardarNegocio(chk.dataset.activo)));
  $$("[data-entrar]", cont).forEach(btn => btn.addEventListener("click", () => entrarComoNegocio(btn.dataset.entrar, btn.dataset.entrarNombre, btn)));
}
// Si los planes/cobros llegan o cambian después de pintar negocios, se
// repinta la tabla para que el <select> y los totales ya estén correctos.
function pintarSelectPlanesEnNegocios() { if (_negociosActuales.length) pintarNegocios(_negociosActuales); }
async function guardarNegocio(id) {
  const planId = $(`[data-plan="${id}"]`)?.value || null;
  const impl = $(`[data-impl="${id}"]`)?.checked || false;
  const activo = $(`[data-activo="${id}"]`)?.checked ?? true;
  const payload = { contaclub_plan_id: planId, contaclub_implementacion_pagada: impl, contaclub_activo: activo };
  // Se guarda la fecha solo la primera vez que pasa a pagada -- los 2
  // meses gratis de Premium se cuentan desde ese día (ver
  // calcular_cobros_contaclub). Si se destilda y se vuelve a marcar por
  // error, no se reinicia el conteo.
  const anterior = _negociosActuales.find(n => n.id === id);
  if (impl && !anterior?.contaclub_implementacion_pagada) payload.contaclub_implementacion_pagada_en = new Date().toISOString();
  await supabase.from("aliados").update(payload).eq("id", id);
  await cargarNegocios();
}

// "Entrar como" un negocio -- genera un link de acceso de un solo uso vía
// la Edge Function entrar-como-negocio (verifica ahí mismo que quien lo pide
// sea admin, con la llave service_role que nunca toca el navegador). El
// link se muestra para copiar, nunca se abre solo -- abrirlo en una pestaña
// normal del mismo navegador reemplazaría la sesión de Admin con la del
// negocio, porque ambas viven en el mismo localStorage.
async function entrarComoNegocio(userId, nombre, btn) {
  if (btn) { btn.disabled = true; btn.textContent = "…"; }
  const { data: { session } } = await supabase.auth.getSession();
  let data = {};
  try {
    const resp = await fetch(`${SUPABASE_URL}/functions/v1/entrar-como-negocio`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ negocio_user_id: userId }),
    });
    data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data.link) throw new Error(data.error || `Error ${resp.status}`);
  } catch (e) {
    alert("No se pudo generar el acceso: " + e.message);
    if (btn) { btn.disabled = false; btn.textContent = "Entrar"; }
    return;
  }
  if (btn) { btn.disabled = false; btn.textContent = "Entrar"; }
  $("#soporte-link-nombre").textContent = data.nombre || nombre;
  $("#soporte-link-url").value = data.link;
  $("#soporte-link-wrap").hidden = false;
  $("#soporte-link-wrap").scrollIntoView({ behavior: "smooth", block: "center" });
}

/* ---------- Cobros mensuales ---------- */
async function calcularCobros() {
  const btn = $("#calcular-cobros-btn");
  if (!btn) return;
  btn.disabled = true; btn.textContent = "Calculando…";
  const hoy = new Date();
  const mesAnterior = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
  const pMes = mesAnterior.toISOString().slice(0, 10);
  const { error } = await supabase.rpc("calcular_cobros_contaclub", { p_mes: pMes });
  // El mínimo va después: completa los cobros por % que quedaron por debajo.
  const { error: errorMinimo } = !error && _planes.some(p => p.minimo_mensual)
    ? await supabase.rpc("contaclub_aplicar_minimo", { p_mes: pMes }) : {};
  btn.disabled = false; btn.textContent = "Calcular cobros del mes pasado";
  if (error) { alert("No se pudo calcular: " + error.message); return; }
  if (errorMinimo) { alert("Se calcularon los cobros, pero no el mínimo mensual: " + errorMinimo.message); await cargarCobros(); return; }
  await cargarCobros();
  alert(`Listo -- cobros de ${pMes.slice(0, 7)} calculados.`);
}
async function cargarCobros() {
  const { data } = await supabase.from("contaclub_cobros_mensuales").select("*, aliados(nombre)").order("mes", { ascending: false });
  pintarCobros(data || []);
  pintarMetricasCobros(data || []);
  // Cuánto genera cada negocio: facturación acumulada de su carta y lo que
  // de verdad nos ha pagado -- se usa en la tabla de Negocios (arriba).
  _totalesPorNegocio = new Map();
  (data || []).forEach(c => {
    const t = _totalesPorNegocio.get(c.negocio_id) || { facturacion: 0, pagado: 0 };
    t.facturacion += Number(c.facturacion_total || 0);
    if (c.estado === "pagado") t.pagado += Number(c.monto_cobro || 0);
    _totalesPorNegocio.set(c.negocio_id, t);
  });
  pintarSelectPlanesEnNegocios();
}
function pintarMetricasCobros(cobros) {
  const cont = $("#metricas-cobros");
  if (!cont) return;
  const pendiente = cobros.filter(c => c.estado === "pendiente").reduce((s, c) => s + Number(c.monto_cobro || 0), 0);
  const pagado = cobros.filter(c => c.estado === "pagado").reduce((s, c) => s + Number(c.monto_cobro || 0), 0);
  cont.innerHTML = `
    <div class="cc-metric"><span class="cc-metric__n">${COP(pendiente)}</span><span class="cc-metric__lbl">Pendiente de cobrar</span></div>
    <div class="cc-metric"><span class="cc-metric__n">${COP(pagado)}</span><span class="cc-metric__lbl">Ya pagado (histórico)</span></div>
    <div class="cc-metric"><span class="cc-metric__n">${nf.format(_negociosActuales.filter(n => n.contaclub_plan_id).length)}</span><span class="cc-metric__lbl">Negocios con plan asignado</span></div>`;
}
function pintarCobros(cobros) {
  const cont = $("#cobros-lista");
  if (!cont) return;
  if (!cobros.length) {
    cont.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:20px;color:var(--tinta-45)">Todavía no se ha calculado ningún cobro.</td></tr>`;
    return;
  }
  cont.innerHTML = cobros.map(c => `
    <tr>
      <td>${esc(c.aliados?.nombre || "—")}</td>
      <td>${esc(c.mes.slice(0, 7))}</td>
      <td>${COP(c.facturacion_total)}</td>
      <td>${COP(c.monto_cobro)}</td>
      <td><span class="cc-cobro-estado${c.estado === "pagado" ? " is-pagado" : ""}">${c.estado}</span></td>
      <td>${c.estado === "pendiente" ? `<button type="button" class="btn btn--primario" data-pagar="${c.id}" style="padding:6px 12px;font-size:12px">Marcar pagado</button>` : "—"}</td>
    </tr>`).join("");
  $$("[data-pagar]", cont).forEach(b => b.addEventListener("click", () => marcarPagado(b.dataset.pagar)));
}
async function marcarPagado(id) {
  await supabase.from("contaclub_cobros_mensuales").update({ estado: "pagado", fecha_pago: new Date().toISOString().slice(0, 10) }).eq("id", id);
  await cargarCobros();
}

/* ---------- Llave de pago (config global, una sola fila) ---------- */
async function cargarConfigPago() {
  const { data } = await supabase.from("contaclub_config").select("*").eq("id", true).maybeSingle();
  if (!data) return;
  const llaveEl = $("#pago-llave"); if (llaveEl) llaveEl.value = data.llave_pago || "";
  const qrEl = $("#pago-qr-url"); if (qrEl) qrEl.value = data.llave_qr_url || "";
  pintarPreviewQr();
}
function pintarPreviewQr() {
  const cont = $("#pago-qr-preview");
  const url = $("#pago-qr-url")?.value.trim();
  if (!cont) return;
  cont.innerHTML = url ? `<img src="${esc(url)}" alt="" style="width:120px;height:120px;border-radius:10px;border:1px solid var(--linea);object-fit:cover">` : "";
}
async function guardarConfigPago() {
  const btn = $("#pago-guardar");
  btn.disabled = true; btn.textContent = "Guardando…";
  const { error } = await supabase.from("contaclub_config").update({
    llave_pago: $("#pago-llave")?.value.trim() || null,
    llave_qr_url: $("#pago-qr-url")?.value.trim() || null,
  }).eq("id", true);
  btn.disabled = false; btn.textContent = "Guardar";
  if (error) alert("No se pudo guardar: " + error.message);
}

document.addEventListener("DOMContentLoaded", iniciar);
