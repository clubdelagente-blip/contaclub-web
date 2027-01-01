/* ============================================================
   ContaClub — lo que cambia del panel según el tipo de negocio: el orden del
   menú, cómo se llaman las cosas y los bloques de Inicio. panel.js lo usa.
   Acá no se consulta ni se guarda nada: todo sale de los datos ya cargados.

   Comida: mesas, lo que falta entregar y para cuánto alcanzan los insumos.
   Bar: cuentas abiertas y botellas. Comercio: qué reponer y qué se vende.
   Servicio: cuánto hizo cada persona y qué piden más.
   ============================================================ */
const $ = (s, r = document) => r.querySelector(s);
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const COP = (n) => "$" + Math.round(Number(n) || 0).toLocaleString("es-CO"), num = (n) => Number(n || 0).toLocaleString("es-CO", { maximumFractionDigits: 1 });
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const suma = (l, f) => l.reduce((s, x) => s + Number(f(x) || 0), 0);
const uno = (n, s, p) => `${num(n)} ${n === 1 ? s : p}`;
const foto = (u, n) => /^https?:\/\//i.test(u || "") ? `<img src="${esc(u)}" alt="" loading="lazy">` : `<i class="tp-sin" aria-hidden="true">${esc((n || "").trim().charAt(0).toUpperCase())}</i>`;

/** "bar" se separa de la comida: vive de las cuentas abiertas y de las botellas. */
export const claseDe = (clave, tipo) => clave === "bar" ? "bar" : tipo.familia || "comida";

/* ---------- Menú ---------- */
const ORDEN = {
  comida: ["inicio", "pedido", "carta", "balance", "caja", "inventario", "costos", "fidelizacion", "equipo", "metricas"],
  bar: ["inicio", "pedido", "inventario", "balance", "carta", "caja", "costos", "equipo", "fidelizacion", "metricas"],
  comercio: ["inicio", "inventario", "pedido", "balance", "carta", "caja", "costos", "fidelizacion", "equipo", "metricas"],
  servicio: ["inicio", "pedido", "equipo", "balance", "carta", "caja", "fidelizacion", "inventario", "costos", "metricas"],
};
/** Ordena el menú. Los cuatro primeros que el plan permita quedan a la vista en el celular. */
export function ordenarMenu(clase) {
  const nav = $("#contasub-nav"), salir = $("#contaclub-salir"), b = (k) => $(`[data-contasub="${k}"]`, nav);
  const l = ORDEN[clase].map(b).filter(Boolean), visibles = l.filter(x => x.style.display !== "none");
  if ([...nav.querySelectorAll("[data-contasub]")].some((x, i) => x !== l[i])) { const foco = document.activeElement; l.forEach(x => nav.insertBefore(x, salir)); if (nav.contains(foco)) foco.focus(); }
  l.forEach(x => x.classList.toggle("es-mas", visibles.indexOf(x) > 3));
}
/** Un restaurante o un bar toman pedidos; una tienda o una barbería hacen ventas. */
export const vendeSinPedido = (clase) => clase === "comercio" || clase === "servicio";

/* ---------- Cuentas que usan varios bloques ---------- */
function resumen(d) {
  const hoy = iso(new Date()), esHoy = (p) => p.created_at && iso(new Date(p.created_at)) === hoy;
  const pedidos = d.pedidos.filter(p => p.estado !== "cancelado" && esHoy(p));
  const ventas = d.ingresos.filter(i => String(i.fecha).slice(0, 10) === hoy);
  // Últimos 30 días, o menos si el negocio lleva menos tiempo vendiendo.
  const desde = new Date(); desde.setDate(desde.getDate() - 30);
  const ult = d.ingresos.filter(i => String(i.fecha).slice(0, 10) >= iso(desde) && Array.isArray(i.items));
  const primera = d.ingresos.filter(i => Array.isArray(i.items) && i.items.length).reduce((m, i) => { const f = String(i.fecha).slice(0, 10); return !m || f < m ? f : m; }, "");
  const edad = primera ? Math.floor((new Date(hoy + "T12:00") - new Date(primera + "T12:00")) / 864e5) + 1 : 0;
  const vendido = new Map();
  ult.forEach(i => i.items.forEach(it => { const p = d.productos.find(x => x.id === it.producto_id) || d.productos.find(x => x.nombre === it.nombre), k = p?.id || it.nombre, v = vendido.get(k) || { p, nombre: p?.nombre || it.nombre, n: 0 }; v.n += Number(it.cantidad) || 0; vendido.set(k, v); }));
  return { hoy, pedidos, ventas, edad, dias: Math.max(1, Math.min(30, edad)), vendido, top: [...vendido.values()].filter(x => x.n > 0).sort((a, b) => b.n - a.n), porEntregar: pedidos.filter(p => p.estado !== "entregado").sort((a, b) => new Date(a.created_at) - new Date(b.created_at)) };
}
const itemsDe = (l) => { const m = new Map(); l.forEach(p => (Array.isArray(p.items) ? p.items : []).forEach(i => m.set(i.nombre, (m.get(i.nombre) || 0) + Number(i.cantidad || 0)))); return [...m].map(([n, c]) => `${num(c)} ${n}`).join(", "); };
const hace = (f) => { const m = Math.max(0, Math.floor((Date.now() - new Date(f)) / 6e4)); return m < 1 ? "Ahora" : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`; };
/** Mesas con lo que deben hoy. */
const mesasDe = (d, r) => [...d.mesas].map(m => {
  const l = r.pedidos.filter(p => !p.pagado && (p.mesa_id ? p.mesa_id === m.id : p.mesa_nombre === m.nombre));
  return { ...m, l, debe: suma(l, p => p.monto_total), desde: l.reduce((a, p) => !a || p.created_at < a ? p.created_at : a, null) };
});
const promedio = (r) => r.ventas.length ? COP(suma(r.ventas, i => i.monto) / r.ventas.length) : "—";
const unidades = (l) => suma(l, i => suma(Array.isArray(i.items) ? i.items : [], x => x.cantidad));
const contado = (p) => p.stock_activo ? Number(p.stock_cantidad || 0) : null, bajo = (p) => contado(p) !== null && (sinTalla(p).length > 0 || contado(p) <= Number(p.stock_aviso ?? 3));
// Las tallas y colores que se acabaron: hay camisetas, pero no en M.
const sinTalla = (p) => (Array.isArray(p.variantes) ? p.variantes : []).filter(v => !(Number(v.n) > 0)).map(v => [v.talla, v.color].filter(Boolean).join(", "));
const falta = (p) => { const l = sinTalla(p); return `Se acabó ${l.slice(0, 2).join(" · ")}${l.length > 2 ? ` y ${l.length - 2} más` : ""}`; };

/** Los números que van al lado de lo vendido hoy. */
export function datosHoy(clase, d) {
  const r = resumen(d), mesas = mesasDe(d, r), abiertas = mesas.filter(m => m.l.length), cobrar = r.pedidos.filter(p => !p.pagado);
  if (clase === "servicio") return [["Ventas", num(r.ventas.length)], ["Servicios hechos", num(unidades(r.ventas))], ["Promedio por venta", promedio(r)]];
  if (clase === "comercio") return [["Ventas", num(r.ventas.length)], ["Unidades vendidas", num(unidades(r.ventas))], d.productos.some(p => p.stock_activo) ? ["Por agotarse", num(d.productos.filter(bajo).length)] : ["Promedio por venta", promedio(r)]];
  const ocupadas = mesas.length ? ["Mesas ocupadas", `${abiertas.length} de ${mesas.length}`] : ["Promedio por venta", promedio(r)];
  return clase === "bar" ? [["Por cobrar", COP(suma(cobrar, p => p.monto_total))], ocupadas, ["Pedidos", num(r.pedidos.length)]] : [["Pedidos", num(r.pedidos.length)], ["Por entregar", num(r.porEntregar.length)], ocupadas];
}

/* ---------- Bloques ---------- */
const bloque = (titulo, cuerpo, { ver, t, ancho, clase = "", sub = "" } = {}) => `<section class="ini-caja ${ancho ? "tp-ancho" : ""} ${clase}"><header><div><h2>${titulo}</h2>${sub ? `<p class="tp-sub">${sub}</p>` : ""}</div>${ver ? `<button type="button" class="ini-link" data-ver="${ver}">${t}</button>` : ""}</header>${cuerpo}</section>`;
const nada = (t, ver, b) => `<p class="ini-nada">${t}</p>${ver ? `<button type="button" class="btn tp-btn" data-ver="${ver}">${b}</button>` : ""}`;

function mapaMesas(d, r) {
  const l = mesasDe(d, r); if (!l.length) return "";
  return bloque("Mesas", `<ul class="tp-mesas">${l.map(m => `<li><button type="button" class="${m.l.length ? "es-ocupada" : ""}" ${m.l.length ? 'data-ver="pedido"' : `data-mesa="${esc(m.id)}"`}><b>${esc(m.nombre)}</b>${m.l.length ? `<strong>${COP(m.debe)}</strong><small>${hace(m.desde)}</small>` : `<span>Libre</span>`}</button></li>`).join("")}</ul>`, { ancho: true, sub: "Toca una libre para tomarle el pedido, o una ocupada para cobrarla." });
}
function porEntregar(r) {
  return bloque("Por entregar", r.porEntregar.length ? `<ul class="tp-com">${r.porEntregar.slice(0, 5).map(p => { const m = (Date.now() - new Date(p.created_at)) / 6e4; return `<li><header><b>${esc(p.mesa_nombre || p.cliente_nombre || "Pedido")}</b><span class="${m >= 25 ? "es-tarde" : ""}">${hace(p.created_at)}</span></header><p>${esc(itemsDe([p]))}</p>${p.nota ? `<small>${esc(p.nota)}</small>` : ""}</li>`; }).join("")}</ul>${r.porEntregar.length > 5 ? `<p class="ini-nada">Y ${r.porEntregar.length - 5} más.</p>` : ""}` : nada("Todo está entregado. Cuando llegue un pedido, suena un aviso."), { ver: "pedido", t: "Ver pedidos" });
}
function cuentasAbiertas(d, r) {
  const mesas = mesasDe(d, r), ab = mesas.filter(m => m.l.length).sort((a, b) => b.debe - a.debe), libres = mesas.filter(m => !m.l.length);
  const enMesa = new Set(ab.flatMap(m => m.l)), barra = r.pedidos.filter(p => !p.pagado && !enMesa.has(p));
  const fila = (nombre, l, desde, debe, mesa) => `<li><span><b>${esc(nombre)}</b><small>${esc(itemsDe(l))}</small></span><em>${hace(desde)}</em><strong>${COP(debe)}</strong><div>${mesa ? `<button type="button" class="btn" data-mesa="${esc(mesa)}">Otra ronda</button>` : ""}<button type="button" class="btn btn--primario" data-ver="pedido">Cobrar</button></div></li>`;
  const filas = [...ab.map(m => fila(m.nombre, m.l, m.desde, m.debe, m.id)), ...barra.map(p => fila(p.cliente_nombre || "Barra", [p], p.created_at, p.monto_total))];
  return bloque("Cuentas abiertas", (filas.length ? `<ul class="tp-cta">${filas.join("")}</ul>` : nada(libres.length ? "Ninguna cuenta abierta. Toca una mesa libre para abrir una." : "Ninguna cuenta abierta. Lo que envíes sin cobrar queda aquí.")) + (libres.length ? `<div class="tp-libres"><span>Mesas libres</span>${libres.map(m => `<button type="button" data-mesa="${esc(m.id)}">${esc(m.nombre)}</button>`).join("")}</div>` : ""), { ancho: true });
}
/** Con las recetas: cuántos productos salen de lo que queda de cada insumo. */
function alcance(d, i) {
  const l = d.recetas.filter(x => x.insumo_id === i.id && Number(x.cantidad_usada) > 0).map(x => ({ p: d.productos.find(p => p.id === x.producto_id), n: Math.floor(Number(i.existencia) / Number(x.cantidad_usada)) })).filter(x => x.p).sort((a, b) => a.n - b.n);
  return l[0] ? { n: Math.max(0, l[0].n), nombre: l[0].p.nombre } : null;
}
const UNIDAD = { l: "L", unidad: "unidades", paquete: "paquetes" };
const BOTELLA = (h) => `<svg class="tp-bot" viewBox="0 0 30 76" aria-hidden="true" style="--h:${h}"><path class="v" d="M11 2h8v17c0 5 8 7 8 16v34a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V35c0-9 8-11 8-16z"/><rect class="l" x="5" y="30" width="20" height="42" rx="3"/></svg>`;
// Lo que no viene en botella (hierbabuena, hielo) va en un frasco.
const FRASCO = (h) => `<svg class="tp-bot" viewBox="0 0 30 76" aria-hidden="true" style="--h:${h}"><path class="v" d="M5 26h20v7c2 1 3 3 3 5v31a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V38c0-2 1-4 3-5z"/><rect class="l" x="4" y="40" width="22" height="32" rx="3"/></svg>`;
function insumos(d, bar) {
  if (d.nivel < 3) return "";
  const titulo = bar ? "Botellas e insumos" : "Insumos", con = d.insumos.filter(i => i.existencia != null);
  const l = con.map(i => { const hay = Number(i.existencia), al = alcance(d, i), lleno = Math.max(Number(i.cantidad_comprada) || 0, Number(i.aviso_en) * 2 || 0, 1); return { nombre: i.nombre, hay, u: i.unidad, al, h: Math.min(1, Math.max(0, hay / lleno)), poco: hay <= Number(i.aviso_en ?? 0) }; });
  // En un restaurante, los productos contados (una gaseosa) solo salen si queda poco.
  d.productos.filter(p => p.stock_activo && (bar || bajo(p))).forEach(p => l.push({ nombre: p.nombre, hay: contado(p), producto: true, u: "unidad", h: Math.min(1, contado(p) / Math.max(24, Number(p.stock_aviso) * 2 || 0)), poco: bajo(p) }));
  if (!l.length) return bloque(titulo, nada(`Dinos cuánto tienes y aquí verás para cuántos ${bar ? "tragos" : "platos"} te alcanza.`, d.insumos.length || bar ? "inventario" : "costos", d.insumos.length ? "Contar lo que tengo" : bar ? "Ir a Inventario" : "Agregar insumos"), { clase: "es-stock" });
  l.sort((a, b) => b.poco - a.poco || (a.al?.n ?? 1e9) - (b.al?.n ?? 1e9) || a.h - b.h);
  const cuanto = (x) => `${num(x.hay)} ${x.u === "unidad" && x.hay === 1 ? "unidad" : UNIDAD[x.u] || x.u || "unidades"}`;
  const dice = (x) => x.hay <= 0 ? "Se acabó" : x.al ? `${esc(x.al.nombre)}: alcanza para ${num(x.al.n)}` : x.poco ? "Queda poco" : "";
  return bloque(titulo, bar ? `<ul class="tp-bots">${l.slice(0, 6).map(x => `<li class="${x.poco ? "es-poco" : ""}">${(["ml", "l"].includes(x.u) || x.producto ? BOTELLA : FRASCO)(x.h.toFixed(2))}<span><b>${esc(x.nombre)}</b><em>${cuanto(x)}</em><small>${dice(x)}</small></span></li>`).join("")}</ul>`
    : `<ul class="tp-ins">${l.slice(0, 5).map(x => `<li class="${x.poco ? "es-poco" : ""}"><span><b>${esc(x.nombre)}</b><em>${cuanto(x)}</em></span><i style="--h:${x.h.toFixed(2)}"></i><small>${dice(x)}</small></li>`).join("")}</ul>`, { ver: "inventario", t: "Ver inventario", clase: "es-stock", ancho: bar });
}
function reponer(d, r) {
  const con = d.productos.filter(p => p.stock_activo), va = d.nivel >= 3 ? "inventario" : "carta";
  if (!con.length) return bloque("Toca volver a comprar", nada("Di cuántas unidades tienes de cada producto y aquí te avisamos qué se está acabando.", va, "Contar mis productos"), { clase: "es-stock" });
  const l = con.map(p => { const v = r.vendido.get(p.id)?.n || 0, hay = contado(p); return { p, hay, v, dura: v ? hay / (v / r.dias) : Infinity }; }).filter(x => bajo(x.p) || (r.dias >= 7 && x.dura < 7)).sort((a, b) => a.hay - b.hay || a.dura - b.dura);
  const dice = (x) => x.hay <= 0 ? "Se acabó" : sinTalla(x.p).length ? esc(falta(x.p)) : r.dias >= 7 && x.dura < 30 ? (x.dura < 1 ? "Alcanza para hoy" : `Alcanza para ${uno(Math.floor(x.dura), "día", "días")}`) : "Queda poco";
  return bloque("Toca volver a comprar", l.length ? `<ul class="tp-prod">${l.slice(0, 5).map(x => `<li>${foto(x.p.imagen_url, x.p.nombre)}<span><b>${esc(x.p.nombre)}</b><small class="${x.hay <= 0 || sinTalla(x.p).length ? "es-cero" : ""}">${dice(x)}</small></span><strong>${num(x.hay)}<small>${x.hay === 1 ? "queda" : "quedan"}</small></strong></li>`).join("")}</ul>${l.length > 5 ? `<p class="ini-nada">Y ${l.length - 5} más.</p>` : ""}` : nada("Por ahora no te falta nada."), { ver: va, t: "Ver inventario", clase: "es-stock" });
}
function masVendido(r, titulo, palabra) {
  const l = r.top.slice(0, 5), tope = l[0]?.n || 1;
  return bloque(titulo, l.length ? `<ol class="tp-top">${l.map((x, i) => `<li>${foto(x.p?.imagen_url, x.nombre)}<span><b>${esc(x.nombre)}</b><i style="--h:${(x.n / tope).toFixed(2)};--i:${i}"></i></span><strong>${num(x.n)}</strong></li>`).join("")}</ol>` : nada(`Con tus primeras ventas, aquí ves qué ${palabra} más.`), { sub: l.length ? (r.edad >= 30 ? "En los últimos 30 días" : "Desde que empezaste a vender") : "" });
}
// Solo con un mes de historia: antes, "no se vende" no significa nada.
function quietos(d, r) {
  if (r.edad < 30) return "";
  const l = d.productos.filter(p => contado(p) > 0 && !r.vendido.has(p.id) && (!p.created_at || Date.now() - new Date(p.created_at) > 30 * 864e5)).sort((a, b) => contado(b) * b.precio - contado(a) * a.precio);
  if (!l.length) return "";
  return bloque("Llevan un mes sin venderse", `<ul class="tp-prod">${l.slice(0, 4).map(p => `<li>${foto(p.imagen_url, p.nombre)}<span><b>${esc(p.nombre)}</b><small>${uno(contado(p), "unidad", "unidades")} a ${COP(p.precio)}</small></span></li>`).join("")}</ul>`, { sub: `Son ${COP(suma(l, p => contado(p) * p.precio))} en mercancía quieta, a precio de venta.` });
}
function personas(d, r) {
  if (d.nivel < 3) return "";
  const m = new Map();
  r.pedidos.forEach(p => { const k = p.atendido_por || "", x = m.get(k) || { n: 0, t: 0 }; x.n += unidades([p]); x.t += Number(p.monto_total) || 0; m.set(k, x); });
  const l = [...m].filter(([k]) => k).sort((a, b) => b[1].t - a[1].t), sin = m.get(""), tope = Math.max(1, ...l.map(([, x]) => x.t));
  if (!l.length) return bloque("Quién ha atendido hoy", nada("Cuando tu equipo entre con su PIN y anote lo que hace, aquí ves cuánto lleva cada persona.", "equipo", "Ver mi equipo"), { ancho: true });
  return bloque("Quién ha atendido hoy", `<ul class="tp-per">${l.map(([k, x]) => `<li><i>${esc(k[0].toUpperCase())}</i><span><b>${esc(k)}</b><small>${uno(x.n, "servicio", "servicios")}</small></span><strong>${COP(x.t)}</strong><u style="--h:${(x.t / tope).toFixed(2)}"></u></li>`).join("")}</ul>${sin ? `<p class="ini-nada">Además, ${COP(sin.t)} anotados desde este panel o pedidos por la carta.</p>` : ""}`, { ver: "equipo", t: "Ver equipo", ancho: true });
}
function porAtender(r) {
  const l = r.pedidos.filter(p => !(p.estado === "entregado" && p.pagado));
  if (!l.length) return "";
  return bloque("Por atender", `<ul class="ini-ped">${l.slice(0, 4).map(p => `<li><span><b>${esc(p.mesa_nombre || p.cliente_nombre || "Venta")}</b><small>${esc(itemsDe([p]))}</small></span><span class="ini-monto">${COP(p.monto_total)}<small>${p.pagado ? "Pagado" : "Por cobrar"}</small></span></li>`).join("")}</ul>${l.length > 4 ? `<p class="ini-nada">Y ${l.length - 4} más.</p>` : ""}`, { ver: "pedido", t: "Ver ventas" });
}

/** Los bloques de Inicio, en orden de importancia para ese negocio. */
export function bloquesDe(clase, d) {
  d = { ...d, recetas: d.recetas || [], insumos: d.insumos || [], mesas: d.mesas || [] };
  const r = resumen(d);
  const l = (clase === "bar" ? [cuentasAbiertas(d, r), insumos(d, true), porEntregar(r), masVendido(r, "Lo que más piden", "piden")]
    : clase === "comercio" ? [mapaMesas(d, r), reponer(d, r), masVendido(r, "Lo que más se vende", "se vende"), quietos(d, r), porAtender(r)]
    : clase === "servicio" ? [personas(d, r), masVendido(r, "Lo que más piden", "piden"), porAtender(r)]
    : [mapaMesas(d, r), porEntregar(r), insumos(d, false) || masVendido(r, "Lo que más sale", "sale")]).filter(Boolean);
  // Van de a dos por fila: si sobra uno, ocupa toda la fila.
  const medios = l.filter(x => !x.startsWith('<section class="ini-caja tp-ancho'));
  if (medios.length % 2) { const i = l.indexOf(medios.at(-1)); l[i] = l[i].replace("ini-caja", "ini-caja tp-ancho"); }
  return l.join("");
}
