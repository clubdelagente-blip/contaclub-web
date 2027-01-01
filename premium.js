/* ============================================================
   ContaClub — lo que trae el plan Premium: Caja, Inventario, Equipo y el
   reporte para el contador. Se dibuja con los datos de "conta:datos" (los
   manda dashboard.js) y guarda por las funciones de
   supabase/06_prueba_y_premium.sql, que vuelven a revisar el plan.
   ============================================================ */
import { supabase } from 'https://elclubdelagente.com/supabase.js';
import { tipoNegocio } from 'https://elclubdelagente.com/negocio-tipos.js?v=1';
import { variantesDe, nombreVariante, acabadas } from 'https://elclubdelagente.com/variantes.js?v=1';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const COP = (n) => (n < 0 ? "−" : "") + "$" + Math.abs(Math.round(Number(n) || 0)).toLocaleString("es-CO");
const numero = (t) => Number(String(t ?? "").replace(/\D/g, "")) || 0, decimal = (t) => t === "" ? null : Number(t);
const cant = (n) => Number(n || 0).toLocaleString("es-CO", { maximumFractionDigits: 2 });
const cuando = (f, o = { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) => new Date(f).toLocaleString("es-CO", o);
const UNIDAD = { g: "g", kg: "kg", ml: "ml", l: "L", unidad: "unidades", paquete: "paquetes" };
let d = null, caja = null, equipo = null, movs = [], buscar = "", cargado = false, tipo = null;

async function rpc(nombre, datos) {
  const { data, error } = await supabase.rpc(nombre, datos);
  if (!error) return data;
  console.error(error); throw new Error(error.code === "P0001" ? error.message : "No pudimos guardar. Revisa tu internet e intenta de nuevo.");
}

document.addEventListener("conta:datos", ({ detail }) => {
  d = detail; if (d.nivel < 3) return;
  tipo = tipoNegocio(d.negocio.carta_tipo_negocio);
  pintarInventario(); avisarPocos(); $("#reporte-abrir").hidden = false;
  if (cargado) { verCaja(); return; }
  cargado = true; verCaja(); verEquipo(); verMovs();
});
$('[data-contasub="caja"]').addEventListener("click", () => { if (d) verCaja(); });

/* ---------- Ventana ---------- */
const ven = Object.assign(document.createElement("dialog"), { className: "ven" }); document.body.append(ven);
ven.addEventListener("click", (e) => { if (e.target === ven || e.target.closest("[data-cerrar]")) ven.close(); });
ven.addEventListener("input", (e) => { if (e.target.matches("[data-plata]")) { const v = numero(e.target.value); e.target.value = e.target.value === "" ? "" : v.toLocaleString("es-CO"); } });
/** guardar(form) lanza un error para mostrarlo, o devuelve false para no cerrar. */
function ventana(html, boton, guardar) {
  ven.innerHTML = `<form novalidate>${html}<p class="ven__mal" role="alert" hidden></p><div class="ven__pie"><button type="button" class="btn" data-cerrar>Cancelar</button><button class="btn btn--primario">${boton}</button></div></form>`;
  const f = $("form", ven), b = $("button:not([type])", f), mal = $(".ven__mal", f);
  f.onsubmit = async (e) => { e.preventDefault(); if (b.disabled) return; b.disabled = true; mal.hidden = true; try { if (await guardar(f) !== false) ven.close(); } catch (x) { mal.textContent = x.message; mal.hidden = false; } b.disabled = false; };
  ven.showModal(); return f;
}
const campo = (t, input, ayuda = "") => `<label class="ven__campo"><span>${t}</span>${input}${ayuda ? `<small>${ayuda}</small>` : ""}</label>`;
function aviso(t) { const a = $("#toast"); if (!a) return; a.textContent = t; a.classList.add("is-show"); clearTimeout(aviso.t); aviso.t = setTimeout(() => a.classList.remove("is-show"), 2600); }

/* ---------- Caja ---------- */
async function verCaja() {
  try { caja = await rpc("contaclub_caja_ver", { p_token: null, p_negocio: d.negocioId }); } catch (e) { $("#contasub-caja").innerHTML = `<div class="ini-caja"><p class="ini-nada">${esc(e.message)}</p></div>`; return; }
  const a = caja?.abierta, h = caja?.historial || [];
  const como = (c) => { const x = c.contado - c.esperado; return x === 0 ? `<b class="eti eti--v">Cuadró</b>` : `<b class="eti eti--${x < 0 ? "r" : "a"}">${x < 0 ? "Faltaron" : "Sobraron"} ${COP(Math.abs(x))}</b>`; };
  $("#contasub-caja").innerHTML = `<div class="pre">
    ${a ? `<section class="cj"><div><h2>Debe haber en efectivo</h2><strong>${COP(a.esperado)}</strong><p>La abrió ${esc(a.por)} el ${cuando(a.desde)}</p><div class="cj__btn"><button type="button" class="btn btn--primario" id="cj-cerrar">Cerrar caja</button><button type="button" class="btn" id="cj-sacar">Sacar plata</button></div></div>
      <dl><div><dt>Con lo que empezaste</dt><dd>${COP(a.base)}</dd></div><div><dt>Ventas en efectivo</dt><dd>+ ${COP(a.efectivo)}</dd></div><div><dt>Plata que salió</dt><dd>− ${COP(a.salidas)}</dd></div><div class="cj__otro"><dt>Por transferencia, no va en la caja</dt><dd>${COP(a.transferencia)}</dd></div>${a.sin_metodo ? `<div class="cj__otro"><dt>Cobrado sin decir cómo pagaron</dt><dd>${COP(a.sin_metodo)}</dd></div>` : ""}</dl></section>
      ${a.movs.length ? `<section class="ini-caja"><header><h2>Plata que salió</h2></header><ul class="fil">${a.movs.map(m => `<li><span><b>${esc(m.motivo)}</b><small>${esc(m.por)}, ${cuando(m.en, { hour: "numeric", minute: "2-digit" })}</small></span><strong>${COP(m.monto)}</strong></li>`).join("")}</ul></section>` : ""}`
    : `<section class="cj cj--cerrada"><div><h2>La caja está cerrada</h2><p>Ábrela al empezar el día con el efectivo que tengas para dar vueltas. Al cerrar, te decimos si cuadra.</p><div class="cj__btn"><button type="button" class="btn btn--primario" id="cj-abrir">Abrir caja</button></div></div></section>`}
    <section class="ini-caja"><header><h2>Cierres anteriores</h2></header>${h.length ? `<ul class="fil">${h.map(c => `<li><span><b>${cuando(c.cerrada_en, { weekday: "long", day: "numeric", month: "long" })}</b><small>La cerró ${esc(c.cerrada_por)}. Debía haber ${COP(c.esperado)}, contó ${COP(c.contado)}.${c.nota ? ` «${esc(c.nota)}»` : ""}</small></span>${como(c)}</li>`).join("")}</ul>` : `<p class="ini-nada">Cuando cierres la primera caja, queda aquí con quién la cerró y si cuadró.</p>`}</section></div>`;
  const plata = (n, v = "") => `<input name="${n}" data-plata inputmode="numeric" autocomplete="off" value="${v}">`, al = (id, fn) => { const b = $(id); if (b) b.onclick = fn; };
  al("#cj-abrir", () => ventana(`<h2>Abrir caja</h2>${campo("¿Con cuánto efectivo empiezas?", plata("base", h[0]?.contado ? Number(h[0].contado).toLocaleString("es-CO") : ""), h[0] ? "Es lo que se contó en el último cierre. Cámbialo si no es así." : "Si no hay nada, déjalo vacío.")}`, "Abrir caja", async (f) => { await rpc("contaclub_caja_abrir", { p_token: null, p_negocio: d.negocioId, p_base: numero(f.base.value) }); aviso("Caja abierta"); verCaja(); }));
  al("#cj-sacar", () => ventana(`<h2>Sacar plata de la caja</h2>${campo("¿Cuánto?", plata("monto"))}${campo("¿Para qué?", `<input name="motivo" maxlength="80" autocomplete="off" placeholder="Hielo, domiciliario, consignación">`, "Si es un gasto del negocio, anótalo también en Cuentas.")}`, "Guardar", async (f) => {
    if (!numero(f.monto.value)) throw new Error("Escribe cuánto sacaste."); if (!f.motivo.value.trim()) throw new Error("Escribe para qué fue.");
    await rpc("contaclub_caja_sacar", { p_token: null, p_negocio: d.negocioId, p_monto: numero(f.monto.value), p_motivo: f.motivo.value }); aviso("Anotado"); verCaja(); }));
  al("#cj-cerrar", () => {
    const f = ventana(`<h2>Cerrar caja</h2><p>Cuenta todo el efectivo, también lo que había al empezar.</p>${campo("¿Cuánto contaste?", plata("contado"))}<p class="cj__dif" aria-live="polite"></p>${campo("Nota (opcional)", `<input name="nota" maxlength="160" autocomplete="off">`)}`, "Cerrar caja", async (f) => {
      if (f.contado.value === "") throw new Error("Escribe cuánto contaste."); const c = await rpc("contaclub_caja_cerrar", { p_token: null, p_negocio: d.negocioId, p_contado: numero(f.contado.value), p_nota: f.nota.value }); const x = c.contado - c.esperado;
      aviso(x === 0 ? "Caja cerrada. Cuadró" : `Caja cerrada. ${x < 0 ? "Faltaron" : "Sobraron"} ${COP(Math.abs(x))}`); verCaja(); });
    f.contado.addEventListener("input", () => { const x = numero(f.contado.value) - a.esperado, p = $(".cj__dif", f); p.textContent = f.contado.value === "" ? "" : x === 0 ? "Cuadra exacto." : `${x < 0 ? "Faltan" : "Sobran"} ${COP(Math.abs(x))}. Debe haber ${COP(a.esperado)}.`; p.className = `cj__dif ${x === 0 ? "es-bien" : ""}`; });
  });
}

/* ---------- Inventario ---------- */
const cosas = () => [
  ...(tipo.familia === "servicio" ? [] : d.productos.map(p => ({ id: p.id, insumo: false, nombre: p.nombre, hay: p.stock_activo ? Number(p.stock_cantidad || 0) : null, aviso: p.stock_aviso, unidad: "unidades", foto: p.imagen_url, variantes: variantesDe(p), faltan: acabadas(p) }))),
  ...(d.insumos || []).map(i => ({ id: i.id, insumo: true, nombre: i.nombre, hay: i.existencia == null ? null : Number(i.existencia), aviso: i.aviso_en, unidad: UNIDAD[i.unidad] || i.unidad || "unidades" })),
];
const poco = (x) => x.hay !== null && (x.faltan?.length > 0 || x.hay <= Number(x.aviso ?? (x.insumo ? 0 : 3)));
const sinTallas = (x) => `${x.faltan.slice(0, 3).map(nombreVariante).join(" · ")}${x.faltan.length > 3 ? ` y ${x.faltan.length - 3} más` : ""}`;
const eti = (x) => x.hay <= 0 ? `<b class="eti eti--r">Se acabó</b>` : x.faltan?.length ? `<b class="eti eti--a">Incompleto</b>` : poco(x) ? `<b class="eti eti--a">Queda poco</b>` : "";
const hayDe = (x) => `${cant(x.hay)} ${x.hay === 1 && x.unidad === "unidades" ? "unidad" : x.unidad}`;
async function verMovs() {
  const { data } = await supabase.from("contaclub_inventario_movs").select("*").eq("negocio_id", d.negocioId).order("en", { ascending: false }).limit(30);
  movs = data || []; pintarInventario();
}
function pintarInventario() {
  const l = cosas(), q = buscar.trim().toLowerCase(), pasa = (x) => !q || x.nombre.toLowerCase().includes(q), cuento = l.filter(x => x.hay !== null && pasa(x)).sort((a, b) => poco(b) - poco(a) || a.nombre.localeCompare(b.nombre, "es")), sin = l.filter(x => x.hay === null && pasa(x));
  const nombres = tipo.familia === "servicio" ? "lo que gastas en cada servicio" : tipo.familia === "comercio" ? "tu mercancía" : "tus productos e insumos";
  const fila = (x) => `<li><span><b>${esc(x.nombre)}</b><small>${x.insumo ? "Insumo" : tipo.voz.cosa === "servicio" ? "Servicio" : "Producto"}${x.aviso != null ? `, avisa en ${cant(x.aviso)}` : ""}${x.hay > 0 && x.faltan?.length ? `. Se acabó ${esc(sinTallas(x))}` : ""}</small></span>${eti(x)}<strong>${hayDe(x)}</strong><button type="button" class="btn" data-inv="${x.id}">Ajustar</button></li>`;
  $("#contasub-inventario").innerHTML = `<div class="pre">
    ${l.length ? `<div class="pre__barra"><input class="cfg-input" id="inv-buscar" type="search" placeholder="Buscar" aria-label="Buscar en el inventario" value="${esc(buscar)}"></div>` : ""}
    <section class="ini-caja"><header><h2>Lo que tienes</h2></header>${cuento.length ? `<ul class="fil fil--inv">${cuento.map(fila).join("")}</ul>` : `<p class="ini-nada">${!l.length ? `Primero agrega ${nombres}. Después aquí dices cuánto hay y se descuenta con cada venta.` : q ? "Nada coincide con esa búsqueda." : `Todavía no estás contando nada. Elige abajo por dónde empezar: desde ahí se descuenta solo con cada venta.`}</p>`}</section>
    ${sin.length ? `<section class="ini-caja"><header><h2>Sin contar</h2></header><p class="ini-nada">Toca uno para decir cuánto hay. Lo que no necesites controlar, déjalo aquí.</p><div class="inv-sin">${sin.slice(0, 60).map(x => `<button type="button" data-inv="${x.id}">${esc(x.nombre)}</button>`).join("")}</div></section>` : ""}
    ${d.insumos?.length ? `<p class="ini-nada">Los insumos se descuentan según la receta de cada producto, que armas en Costos.</p>` : ""}
    ${movs.length ? `<section class="ini-caja"><header><h2>Últimos ajustes</h2></header><ul class="fil">${movs.map(m => `<li><span><b>${esc(m.nombre)}</b><small>${{ llego: "Llegó", perdida: "Se perdió o dañó", conteo: "Conteo" }[m.motivo]}, ${cuando(m.en)}</small></span><strong>${m.cantidad > 0 ? "+" : "−"}${cant(Math.abs(m.cantidad))}</strong></li>`).join("")}</ul></section>` : ""}</div>`;
  const caja = $("#contasub-inventario"), b = $("#inv-buscar"); if (b) b.oninput = () => { buscar = b.value; const p = b.selectionStart; pintarInventario(); const n = $("#inv-buscar"); n.focus(); n.setSelectionRange(p, p); };
  $$("[data-inv]", caja).forEach(x => x.onclick = () => ajustar(l.find(y => y.id === x.dataset.inv)));
  const n = l.filter(poco).length, ico = $('[data-contasub="inventario"]'); ico.dataset.n = n || ""; ico.classList.toggle("con-n", !!n);
}
// Con tallas se dice de cada una: cuáles llegaron, cuáles se perdieron o cuántas hay.
function ajustarTallas(x) {
  const grupos = [...new Set(x.variantes.map(v => v.color || ""))];
  ventana(`<h2>${esc(x.nombre)}</h2><p>Ahora hay ${hayDe(x)}.</p>
    <fieldset class="ven__modos"><legend class="solo-lector">¿Qué pasó?</legend>${[["llego", "Llegó más"], ["perdida", "Se perdió"], ["conteo", "Lo conté"]].map(([v, t], i) => `<label><input type="radio" name="motivo" value="${v}" ${i ? "" : "checked"}><span>${t}</span></label>`).join("")}</fieldset>
    <p class="inv-que" data-que>¿Cuántas llegaron? Llena solo las que cambian.</p>
    ${grupos.map(c => `<div class="va-fila">${c ? `<b>${esc(c)}</b>` : ""}<div>${x.variantes.filter(v => (v.color || "") === c).map(v => `<label><span>${esc(v.talla || "Cantidad")}</span><input class="cfg-input" data-v="${esc(v.id)}" type="text" inputmode="numeric" maxlength="6" autocomplete="off" aria-label="${esc(nombreVariante(v))}, hay ${v.n}"><small class="${v.n > 0 ? "" : "es-cero"}">${v.n > 0 ? `Hay ${cant(v.n)}` : "Se acabó"}</small></label>`).join("")}</div></div>`).join("")}
    ${campo("Avísame cuando queden", `<input name="aviso" type="number" min="0" step="1" inputmode="numeric" value="${x.aviso ?? ""}">`, "en total")}`, "Guardar", async (f) => {
    const aviso2 = decimal(f.aviso.value), cuantas = Object.fromEntries($$("[data-v]", f).filter(i => i.value !== "").map(i => [i.dataset.v, parseInt(i.value)]));
    if (aviso2 !== null && !(Number.isInteger(aviso2) && aviso2 >= 0)) throw new Error("Escribe una cantidad válida.");
    if (!Object.keys(cuantas).length && aviso2 === (x.aviso ?? null)) throw new Error("Escribe al menos una cantidad.");
    await rpc("contaclub_variantes_mover", { p_negocio: d.negocioId, p_id: x.id, p_motivo: f.motivo.value, p_cantidades: cuantas, p_aviso: aviso2 });
    aviso("Inventario actualizado"); d.recargar(); verMovs();
  });
  $$("[data-v]", ven).forEach(i => i.oninput = () => { i.value = i.value.replace(/\D/g, ""); });
  $$("[name=motivo]", ven).forEach(r => r.onchange = () => { $("[data-que]", ven).textContent = { llego: "¿Cuántas llegaron? Llena solo las que cambian.", perdida: "¿Cuántas se perdieron? Llena solo las que cambian.", conteo: "¿Cuántas hay? Llena solo las que contaste." }[r.value]; });
}
function ajustar(x) {
  if (x.variantes) { ajustarTallas(x); return; }
  const nuevo = x.hay === null, paso = x.insumo ? "any" : "1";
  ventana(`<h2>${esc(x.nombre)}</h2><p>${nuevo ? "Cuéntalo una vez. Después se descuenta solo con cada venta." : `Ahora hay ${hayDe(x)}.`}</p>
    ${nuevo ? "" : `<fieldset class="ven__modos"><legend class="solo-lector">¿Qué pasó?</legend>${[["llego", "Llegó más"], ["perdida", "Se perdió"], ["conteo", "Lo conté"]].map(([v, t], i) => `<label><input type="radio" name="motivo" value="${v}" ${i ? "" : "checked"}><span>${t}</span></label>`).join("")}</fieldset>`}
    <div class="ven__dos">${campo(`<span data-que>${nuevo ? "¿Cuánto hay?" : "¿Cuánto llegó?"}</span>`, `<input name="cantidad" type="number" min="0" step="${paso}" inputmode="decimal">`, esc(x.unidad))}${campo("Avísame cuando queden", `<input name="aviso" type="number" min="0" step="${paso}" inputmode="decimal" value="${x.aviso ?? ""}">`, esc(x.unidad))}</div>`, "Guardar", async (f) => {
    const aviso2 = decimal(f.aviso.value); let c = decimal(f.cantidad.value), m = nuevo ? "conteo" : f.motivo.value;
    if (c === null) { if (nuevo || aviso2 === (x.aviso ?? null)) throw new Error("Escribe la cantidad."); m = "conteo"; c = x.hay; } // solo cambió el aviso
    if (!(c >= 0) || (aviso2 !== null && !(aviso2 >= 0))) throw new Error("Escribe una cantidad válida.");
    await rpc("contaclub_inventario_mover", { p_negocio: d.negocioId, p_insumo: x.insumo, p_id: x.id, p_motivo: m, p_cantidad: c, p_aviso: aviso2 });
    aviso("Inventario actualizado"); d.recargar(); verMovs();
  });
  $$("[name=motivo]", ven).forEach(r => r.onchange = () => { $("[data-que]", ven).textContent = { llego: "¿Cuánto llegó?", perdida: "¿Cuánto se perdió?", conteo: "¿Cuánto hay?" }[r.value]; });
}
// En Inicio, lo que hay que comprar. panel.js ya dibujó la pestaña.
function avisarPocos() {
  const l = cosas().filter(poco); if (!l.length || $(".es-stock")) return; // algunos tipos ya lo muestran en su Inicio
  const b = Object.assign(document.createElement("button"), { type: "button", className: "pocos" });
  b.innerHTML = `<b>${l.some(x => x.hay <= 0) ? "Se acabó o queda poco" : "Queda poco"}</b><span>${esc(l.slice(0, 4).map(x => x.nombre).join(", "))}${l.length > 4 ? ` y ${l.length - 4} más` : ""}</span>`;
  b.onclick = () => $('[data-contasub="inventario"]').click(); $(".ini-acc")?.after(b);
}

/* ---------- Equipo ---------- */
const ROL = { pedidos: ["Toma pedidos", "Anota y entrega pedidos. No cobra."], caja: ["Toma pedidos y cobra", "También cobra, abre y cierra la caja."] };
async function verEquipo() {
  const caja = $("#contasub-equipo");
  try { equipo = await rpc("contaclub_equipo_ver", { p_negocio: d.negocioId }); } catch (e) { caja.innerHTML = `<div class="ini-caja"><p class="ini-nada">${esc(e.message)}</p></div>`; return; }
  const enlace = `https://contaclub.online/equipo.html?c=${equipo?.codigo}`, l = equipo?.personas || [];
  caja.innerHTML = `<div class="pre">
    <section class="ini-caja"><header><h2>Personas</h2><button type="button" class="btn btn--primario" id="eq-mas">Agregar persona</button></header>${l.length ? `<ul class="fil">${l.map(p => `<li class="${p.activo ? "" : "is-off"}"><i class="eq__cara">${esc(p.nombre[0].toUpperCase())}</i><span><b>${esc(p.nombre)}</b><small>${p.activo ? ROL[p.rol][0] : "No puede entrar"}. ${p.ultimo ? `Entró el ${cuando(p.ultimo)}` : "No ha entrado"}</small></span><button type="button" class="btn" data-eq="${p.id}">Editar</button></li>`).join("")}</ul>` : `<p class="ini-nada">Agrega a quien atiende contigo. Cada persona entra desde su celular con su nombre y un PIN, y nunca ve tus ingresos, gastos ni costos.</p>`}</section>
    ${l.length ? `<section class="eq__link"><div><h2>Por aquí entra tu equipo</h2><p>Envíales este enlace una vez. Lo abren, tocan su nombre y escriben su PIN.</p><code>${esc(enlace.replace("https://", ""))}</code></div><div class="cj__btn"><button type="button" class="btn btn--primario" id="eq-copiar">Copiar enlace</button><a class="btn" href="https://wa.me/?text=${encodeURIComponent(`Para tomar pedidos en ${d.negocio.nombre || "el negocio"}, entra aquí con tu nombre y tu PIN: ${enlace}`)}" target="_blank" rel="noopener">Enviar por WhatsApp</a></div></section>` : ""}</div>`;
  $("#eq-mas").onclick = () => persona(); $$("[data-eq]", caja).forEach(b => b.onclick = () => persona(l.find(p => p.id === b.dataset.eq)));
  const c = $("#eq-copiar"); if (c) c.onclick = async () => { try { await navigator.clipboard.writeText(enlace); c.textContent = "Copiado"; } catch { prompt("Copia el enlace:", enlace); } };
}
function persona(p) {
  const rol = p?.rol || "pedidos";
  ventana(`<h2>${p ? esc(p.nombre) : "Agregar persona"}</h2>${campo("Nombre", `<input name="nombre" maxlength="40" autocomplete="off" value="${esc(p?.nombre)}">`)}
    <fieldset class="ven__roles"><legend>¿Qué puede hacer?</legend>${Object.entries(ROL).map(([k, [t, s]]) => `<label><input type="radio" name="rol" value="${k}" ${k === rol ? "checked" : ""}><span><b>${t}</b><small>${s}</small></span></label>`).join("")}</fieldset>
    ${campo(p ? "PIN nuevo (opcional)" : "PIN de 4 números", `<input name="pin" inputmode="numeric" maxlength="4" autocomplete="off">`, p ? "Déjalo vacío para conservar el que tiene." : "Díselo solo a esa persona.")}
    ${p ? `<label class="ven__chk"><input type="checkbox" name="activo" ${p.activo ? "checked" : ""}>Puede entrar</label><button type="button" class="ini-link" id="eq-borrar">Quitar del equipo</button>` : ""}`, "Guardar", async (f) => {
    const pin = f.pin.value.trim(); if (!f.nombre.value.trim()) throw new Error("Escribe el nombre."); if ((!p || pin) && !/^\d{4}$/.test(pin)) throw new Error("El PIN son 4 números.");
    await rpc("contaclub_equipo_guardar", { p_negocio: d.negocioId, p_id: p?.id || null, p_nombre: f.nombre.value.trim(), p_rol: f.rol.value, p_pin: pin || null, p_activo: p ? f.activo.checked : true }); aviso("Equipo actualizado"); verEquipo();
  });
  const b = $("#eq-borrar"); if (b) b.onclick = () => ventana(`<h2>¿Quitar a ${esc(p.nombre)}?</h2><p>No podrá volver a entrar. Los pedidos que tomó se quedan en tus cuentas.</p>`, "Quitar", async () => { await rpc("contaclub_equipo_borrar", { p_negocio: d.negocioId, p_id: p.id }); aviso("Listo"); verEquipo(); });
}

/* ---------- Reporte para el contador ---------- */
$("#reporte-abrir").onclick = () => {
  const h = new Date(), m = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}`, antes = new Date(h.getFullYear(), h.getMonth() - 1, 1);
  ventana(`<h2>Reporte para tu contador</h2><p>Un Excel con el resumen del mes, cada ingreso, cada gasto y lo que vendiste por ${tipo.voz.cosa}.</p>${campo("Mes", `<input name="mes" type="month" max="${m(h)}" value="${h.getDate() <= 10 ? m(antes) : m(h)}">`)}`, "Descargar Excel", async (f) => {
    if (!/^\d{4}-\d{2}$/.test(f.mes.value)) throw new Error("Elige el mes.");
    const { reporteMes } = await import('./reporte.js?v=1'), url = URL.createObjectURL(await reporteMes(d.negocioId, $("#contaclub-negocio-nombre").textContent, f.mes.value));
    Object.assign(document.createElement("a"), { href: url, download: `cuentas-${f.mes.value}.xlsx` }).click(); setTimeout(() => URL.revokeObjectURL(url), 5000); aviso("Reporte descargado");
  });
};
