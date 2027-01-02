/* ============================================================
   ContaClub — lo propio del panel: la pestaña Inicio, la navegación en el
   celular y las palabras de cada tipo de negocio. Los datos los carga
   dashboard.js y los pasa con dos eventos: "conta:espera" si falta aprobar el
   pago y "conta:datos" con la cuenta activa. Acá no se consulta ni se guarda
   nada. La configuración guiada vive en empezar.html.
   ============================================================ */
import { tipoNegocio, extrasDe } from 'https://elclubdelagente.com/negocio-tipos.js?v=3';
import { abrirVideo, primeraVez } from './video-guia.js?v=2';
import { abrirPedido, refrescarPedido } from './tomar-pedido.js?v=5';
import { paraBlanco, mezclar, leerColor } from 'https://elclubdelagente.com/colores.js?v=1';
import { claseDe, ordenarMenu, vendeSinPedido, datosHoy, bloquesDe } from './inicios.js?v=3';

// dashboard.js abre esta pantalla en "Nuevo pedido" y la pone al día.
// mesaPedida: la mesa que se tocó en Inicio.
let mesaPedida = null;
window.ccTomarPedido = (o) => { abrirPedido(o, mesaPedida); mesaPedida = null; }; window.ccRefrescarPedido = refrescarPedido;

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const COP = (n) => (n < 0 ? "−" : "") + "$" + Math.abs(Math.round(n || 0)).toLocaleString("es-CO");
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const ico = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const suma = (l) => l.reduce((s, x) => s + Number(x.monto || 0), 0);
const mayus = (t) => t.charAt(0).toUpperCase() + t.slice(1);

const SECCIONES = { inicio: ["Inicio", ""], pedido: ["Pedidos", "Lo de hoy, por cobrar y por entregar"], carta: ["Carta", "Lo que ven tus clientes"], balance: ["Cuentas", "Cuánto entra, cuánto sale y cuánto te queda"], fidelizacion: ["Clientes", "Premia a quienes vuelven"], costos: ["Costos", "Cuánto te deja cada venta"], inventario: ["Inventario", "Lo que tienes y lo que se está acabando"], caja: ["Caja", "Cuánto debe haber y cuánto hay"], equipo: ["Equipo", "Cada persona con su propio usuario"], metricas: ["Visitas", "Quién entra a tu carta y cuándo"] };
let tipoVideo = null; // para abrir la guía de su clase de negocio
const nav = $("#contasub-nav"), mas = $("#nav-mas");
function cerrarMas() { nav.classList.remove("is-abierto"); mas.setAttribute("aria-expanded", "false"); }
mas.onclick = (e) => { e.stopPropagation(); mas.setAttribute("aria-expanded", nav.classList.toggle("is-abierto")); };
document.addEventListener("click", (e) => { if (!e.target.closest("#nav-mas")) cerrarMas(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") cerrarMas(); });
function titular(sub) {
  const [t, d] = SECCIONES[sub]; document.body.dataset.sub = sub; delete document.body.dataset.seccion; $("#panel-titulo").textContent = sub === "inicio" ? saludo() : t; $("#panel-sub").textContent = d;
  mas.classList.toggle("is-on", !!$(`[data-contasub="${sub}"]`)?.classList.contains("es-mas"));
}
nav.addEventListener("click", (e) => { const b = e.target.closest("[data-contasub]"); if (b) { titular(b.dataset.contasub); scrollTo(0, 0); } });
const saludo = () => { const h = new Date().getHours(); return h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches"; };
titular("inicio");
// Dentro de un tema de la carta, movil.css deja solo el título del tema.
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-carta-ir], [data-carta-volver]"); if (!b) return;
  if (b.dataset.cartaIr) document.body.dataset.seccion = b.dataset.cartaIr; else delete document.body.dataset.seccion;
  if (matchMedia("(max-width: 860px)").matches) scrollTo(0, 0);
});
$("#ver-guia").onclick = () => { cerrarMas(); abrirVideo(null, tipoVideo); };

function ir(sub, seccion, boton) {
  $(`[data-contasub="${sub}"]`)?.click();
  if (seccion) $(`[data-carta-ir="${seccion}"]`)?.click();
  if (boton) $(boton)?.click();
}

const PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.500v13a1 1 0 0 0 1.500.86l10.500-6.500a1 1 0 0 0 0-1.720L9.500 4.640A1 1 0 0 0 8 5.500z"/></svg>';
const CHULO = ico('<path d="M5 12.5l4.5 4.5L19 7.5"/>');
/** Lo que se configura con la cuenta activa: [paso de empezar.html, título, detalle]. */
const guiaDe = (v, tipo, publica, clave) => [
  ["categorias", "Crea tus categorías", `Las partes de tu ${v.carta === "Servicios" ? "lista" : v.carta.toLowerCase()}`],
  !["ropa", "tienda"].includes(clave) && ["extras", `Crea tus ${extrasDe(clave).corto}`, "Lo que el cliente le suma a su pedido"],
  ["productos", `Agrega tus ${v.cosas}`, "Con foto, precio y categoría"],
  publica && ["diseno", v.carta === "Catálogo" ? "Diseña tu catálogo" : "Diseña tu carta", "Estilo y color de tu marca"],
  publica && ["cobros", tipo.mesas ? "Cobros y mesas" : "Cómo te pagan", "Tu llave de Nequi, Bancolombia o Bre‑B"],
  ["cuentas", "Ajusta tus cuentas", "Los gastos que maneja tu negocio"],
  publica && ["listo", "Imprime tu código QR", "Para que tus clientes pidan"],
].filter(Boolean);

/* ---------- Los colores del negocio visten el panel ---------- */
function vestir(color) {
  const c = leerColor(color); if (!c) return;
  const raiz = document.body.style, fondo = paraBlanco(c, 8);
  Object.entries({ "--bosque": fondo, "--verde": paraBlanco(c, 5), "--verde-hover": fondo, "--verde-claro": paraBlanco(c, 5), "--verde-soft": mezclar(c, "#ffffff", .88), "--menta": mezclar(c, "#ffffff", .78) }).forEach(([k, v]) => raiz.setProperty(k, v));
  try { localStorage.setItem("cc_color", c); } catch {}
}
try { vestir(localStorage.getItem("cc_color")); } catch {} // el de la última vez, mientras carga
const enlaceIg = (u) => /^https:\/\/(www\.)?instagram\.com\//i.test(u || "") ? u : "";
function fachada(n, nombre) {
  const url = (u) => /^https:\/\//i.test(u || "") ? esc(u).replace(/[()\\]/g, encodeURIComponent) : "", foto = url(n.carta_portada_url), logo = url(n.imagen_url), ig = enlaceIg(n.instagram);
  const datos = [n.direccion && `<span>${ico('<path d="M12 21s7-6.200 7-11.500A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>')}${esc(n.direccion)}</span>`, ig && `<a href="${esc(ig)}" target="_blank" rel="noopener">${ico('<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/>')}@${esc(ig.split("/")[3]?.split("?")[0] || "")}</a>`].filter(Boolean).join("");
  return `<section class="fachada ${foto ? "con-foto" : ""}" ${foto ? `style="background-image:url('${foto}')"` : ""}><i class="fachada__logo" ${logo ? `style="background-image:url('${logo}')"` : ""}>${logo ? "" : esc((nombre.trim()[0] || "").toUpperCase())}</i>
    <div><h2>${esc(nombre)}</h2>${n.carta_bienvenida_mensaje ? `<p>${esc(n.carta_bienvenida_mensaje)}</p>` : logo ? "" : "<p>Sube tu logo y tus colores para que este panel se vea tuyo.</p>"}${datos ? `<div class="fachada__datos">${datos}</div>` : ""}</div>
    <a class="fachada__editar" href="empezar.html#marca">${logo ? "Editar" : "Poner mi marca"}</a></section>`;
}
document.addEventListener("conta:marca", ({ detail: { negocio } }) => { vestir(negocio.carta_color); const f = $(".fachada"); if (f) f.outerHTML = fachada(negocio, $("#contaclub-negocio-nombre").textContent); });

/* ---------- En espera: negocio elegido, pago sin aprobar ---------- */
document.addEventListener("conta:espera", ({ detail: { negocio, publica, pruebaHasta, revisar } }) => {
  const tipo = tipoNegocio(negocio.carta_tipo_negocio), v = tipo.voz, pagado = !!negocio.contaclub_implementacion_comprobante_url;
  palabras(tipo, claseDe(negocio.carta_tipo_negocio, tipo));
  const logo = $("#contaclub-logo"); if (!$("img", logo)) logo.textContent = (negocio.nombre.trim()[0] || "").toUpperCase();
  $$("[data-contasub]", nav).forEach(b => { if (b.dataset.contasub !== "inicio") { b.disabled = true; b.title = "Se abre al activar tu cuenta"; } });
  const linea = [[pruebaHasta ? "Prueba de 7 días" : "Negocio creado", "is-hecho"], pagado ? ["Comprobante recibido", "is-hecho"] : ["Pago", "is-ahora"], ["Revisión", pagado ? "is-ahora" : ""], ["Cuenta activa", ""]];
  $("#panel-titulo").textContent = `Hola, ${negocio.nombre}`; $("#panel-sub").textContent = "";
  $("#contasub-inicio").innerHTML = `<div class="ini">
    <section class="ini-pago"><div><h2>${pagado ? "Estamos revisando tu pago" : pruebaHasta ? "Tu prueba terminó. ¿Seguimos?" : "Falta tu pago para empezar"}</h2><p>${pagado ? "Apenas lo aprobemos, este panel se abre solo. Puedes cerrar y volver después." : pruebaHasta ? "No se borró nada. Elige tu plan, paga desde tu banco y sigues donde quedaste." : "Paga desde tu banco y sube el comprobante. Con eso activamos tu cuenta."}</p>
      <a class="btn ${pagado ? "" : "btn--primario"}" href="empezar.html#pago">${pagado ? "Ver mi pago" : pruebaHasta ? "Elegir mi plan" : "Pagar ahora"}</a></div>
      <ol>${linea.map(([t, c]) => `<li class="${c}"><i>${c === "is-hecho" ? CHULO : ""}</i>${t}</li>`).join("")}</ol></section>
    ${pruebaHasta ? `<section class="ini-caja"><header><h2>Mientras tanto</h2></header><p class="ini-nada">${publica ? `Tu ${v.carta.toLowerCase()} está en pausa: quien escanee el código verá un aviso. ` : ""}Tus ${esc(v.cosas)}, ventas, gastos y clientes siguen guardados.</p></section></div>` : `<section class="ini-caja ini-pasos"><header><div><h2>Lo que sigue al activarse</h2><p>Te guiamos en cada paso. Ve alistando fotos y precios.</p></div></header>
      <ol>${guiaDe(v, tipo, publica, negocio.carta_tipo_negocio).map(([, t, s], i) => `<li><div><i>${i + 1}</i><span><b>${esc(t)}</b><small>${esc(s)}</small></span></div></li>`).join("")}</ol></section></div>`}`;
  const ver = async () => { if (!document.hidden && await revisar()) { try { sessionStorage.setItem("cc_activada", "1"); } catch {} location.reload(); } };
  setInterval(ver, 15000); document.addEventListener("visibilitychange", ver);
});

/* ---------- Inicio ---------- */
let ultimaVenta = null;
document.addEventListener("conta:datos", ({ detail: d }) => {
  const tipo = tipoNegocio(d.negocio.carta_tipo_negocio), v = tipo.voz, publica = d.nivel !== 1, clase = claseDe(d.negocio.carta_tipo_negocio, tipo);
  palabras(tipo, clase);
  const logo = $("#contaclub-logo"), inicial = ($("#contaclub-negocio-nombre").textContent.trim()[0] || "").toUpperCase();
  if (!$("img", logo)) logo.textContent = inicial;
  const hoy = new Date(), dia = (n) => { const x = new Date(hoy); x.setDate(x.getDate() - n); return x; };
  const venta = (f) => suma(d.ingresos.filter(i => String(i.fecha).slice(0, 10) === f));
  const semana = [6, 5, 4, 3, 2, 1, 0].map(n => ({ f: dia(n), v: venta(iso(dia(n))) })), tope = Math.max(1, ...semana.map(x => x.v));
  const deHoy = semana[6].v, ayer = semana[5].v;
  const mes = iso(hoy).slice(0, 7), ent = suma(d.ingresos.filter(i => String(i.fecha).startsWith(mes))), sal = suma(d.gastos.filter(g => String(g.fecha).startsWith(mes)));
  const visto = (p) => { try { return (JSON.parse(localStorage.getItem("cc_pasos_" + d.negocioId)) || []).includes(p); } catch { return false; } };
  vestir(d.negocio.carta_color); tipoVideo = d.negocio.carta_tipo_negocio;
  const guia = guiaDe(v, tipo, publica, d.negocio.carta_tipo_negocio), con = d.productos.length > 0, listos = { categorias: con || !!d.negocio.carta_categorias_orden?.length || visto("categorias"), extras: !!d.grupos?.length || visto("extras"), productos: con, diseno: visto("diseno"), cobros: !!d.negocio.tienda_llave_pago || visto("cobros"), cuentas: visto("cuentas"), listo: visto("fiesta") };
  const pasos = [...guia.map(([id, t, s]) => [listos[id], t, s, `empezar.html#${id}`]),
    [d.ingresos.length > 0, "Registra tu primera venta", "Queda sola en tus cuentas", ["pedido", null, "#conta-nuevo-pedido-btn"]]];
  // A quien ya viene vendiendo no se le muestra la guía.
  const guiar = d.ingresos.length < 5 && pasos.some(p => !p[0]), sigue = pasos.find(p => !p[0]);
  const hechos = pasos.filter(p => p[0]).length, acciones = [
    [vendeSinPedido(clase) ? "Nueva venta" : "Nuevo pedido", '<path d="M12 5v14M5 12h14"/>', ["pedido", null, "#conta-nuevo-pedido-btn"]],
    ["Anotar gasto", '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 9h6"/>', ["balance", null, "#conta-gasto-add"]],
    [`Agregar ${v.cosa}`, '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>', ["carta", "catalogo", "#conta-carta-producto-add"]],
  ];
  const caja = $("#contasub-inicio");
  caja.innerHTML = `<div class="ini">
    ${fachada(d.negocio, $("#contaclub-negocio-nombre").textContent)}
    ${guiar ? `<section class="ini-caja ini-pasos"><header><div><h2>${hechos ? "Te falta poco" : "Configura tu negocio"}</h2><p>${hechos ? `Sigue: ${esc(sigue[1].toLowerCase())}.` : "Te llevamos paso a paso. Lo que hagas queda guardado."}</p></div><div class="anillo" style="--p:${hechos / pasos.length * 100}"><b>${hechos}/${pasos.length}</b></div></header>
      <button type="button" class="ver-video" data-video><span><i>${PLAY}</i></span><b>Aprende a usar ContaClub<small>Te mostramos todo, paso a paso</small></b></button>
      <ol>${pasos.map(([ok, t, s, va], i) => {
        const dentro = `<i>${ok ? CHULO : i + 1}</i><span><b>${esc(t)}</b><small>${esc(s)}</small></span>`;
        return `<li class="${ok ? "is-hecho" : pasos[i] === sigue ? "es-sigue" : ""}">${typeof va === "string" ? `<a href="${va}">${dentro}</a>` : `<button type="button" data-paso="${i}">${dentro}</button>`}</li>`;
      }).join("")}</ol></section>` : ""}
    <section class="ini-hoy"><div><h2>Vendiste hoy</h2><strong id="ini-total">${COP(deHoy)}</strong><p>${deHoy ? (ayer ? `Ayer cerraste en ${COP(ayer)}` : "Ayer no registraste ventas") : "Las ventas de tu carta aparecen aquí solas"}</p></div>
      <ol class="ini-semana" aria-label="Ventas de los últimos siete días">${semana.map((x, i) => `<li class="${i === 6 ? "es-hoy" : ""}" title="${x.f.toLocaleDateString("es-CO", { weekday: "long", day: "numeric" })}: ${COP(x.v)}"><i style="--h:${(x.v / tope).toFixed(3)};--i:${i}"></i><span aria-hidden="true">${i === 6 ? "Hoy" : x.f.toLocaleDateString("es-CO", { weekday: "short" }).slice(0, 3)}</span><span class="solo-lector">${COP(x.v)}</span></li>`).join("")}</ol>
      <dl class="tp-datos">${datosHoy(clase, d).map(([t, n]) => `<div><dt>${t}</dt><dd>${n}</dd></div>`).join("")}</dl></section>
    <div class="ini-acc">${acciones.map(([t, i], k) => `<button type="button" data-acc="${k}">${ico(i)}${esc(t)}</button>`).join("")}${publica ? `<a href="Carta.html?aliado=${esc(d.negocioId)}" target="_blank" rel="noopener">${ico('<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>')}Ver mi ${v.carta === "Catálogo" ? "catálogo" : "carta"}</a>` : ""}</div>
    ${bloquesDe(clase, d)}
    <section class="ini-caja tp-ancho tp-mes"><header><h2>${mayus(hoy.toLocaleDateString("es-CO", { month: "long" }))}</h2><button type="button" class="ini-link" data-ver="balance">Ver cuentas</button></header>
      <dl class="ini-mes"><div><dt>Entró</dt><dd>${COP(ent)}</dd></div><div><dt>Salió</dt><dd>${COP(sal)}</dd></div><div class="total"><dt>Va quedando</dt><dd>${COP(ent - sal)}</dd></div></dl></section>
  </div>`;
  $$("[data-acc]", caja).forEach(b => b.onclick = () => ir(...acciones[b.dataset.acc][2]));
  $$("[data-paso]", caja).forEach(b => b.onclick = () => ir(...pasos[b.dataset.paso][3]));
  $$("[data-mesa]", caja).forEach(b => b.onclick = () => { mesaPedida = b.dataset.mesa; $("#conta-nuevo-pedido-btn").click(); });
  $$("[data-video]", caja).forEach(b => b.onclick = () => abrirVideo(null, d.negocio.carta_tipo_negocio));
  // La primera vez que se abre el panel, el video sale solo.
  if (guiar) primeraVez(d.negocioId, d.negocio.carta_tipo_negocio);
  $$("[data-ver]", caja).forEach(b => b.onclick = () => ir(b.dataset.ver));
  if (ultimaVenta !== null && ultimaVenta === deHoy) caja.classList.add("sin-entrada");
  else { caja.classList.remove("sin-entrada"); contar($("#ini-total"), ultimaVenta || 0, deHoy); }
  ultimaVenta = deHoy;
  try { if (sessionStorage.getItem("cc_activada")) { sessionStorage.removeItem("cc_activada"); $("#panel-sub").textContent = "Tu cuenta ya está activa. Empecemos."; } } catch {}
});
function contar(el, de, a) {
  if (de === a || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const t0 = performance.now();
  (function paso(t) { const k = Math.min(1, Math.max(0, (t - t0) / 900)); el.textContent = COP(de + (a - de) * (1 - (1 - k) ** 4)); if (k < 1 && el.isConnected) requestAnimationFrame(paso); })(t0);
}

// "Carta" es catálogo en una tienda; los "insumos" son mercancía o productos.
function palabras(tipo, clase) {
  ordenarMenu(clase);
  const ventas = vendeSinPedido(clase);
  $('[data-contasub="pedido"] span').textContent = SECCIONES.pedido[0] = ventas ? "Ventas" : "Pedidos";
  $("#conta-nuevo-pedido-btn").textContent = ventas ? "Nueva venta" : "Nuevo pedido"; $$('[data-voz="ventas"]').forEach(x => x.textContent = SECCIONES.pedido[0]);
  $('[data-contasub="costos"] span').textContent = SECCIONES.costos[0] = ventas ? "Costos" : "Recetas y costos";
  if (clase === "bar") $("#cos-insumos-p").textContent = "Lo que compras para preparar: licores, mezcladores, hielo, fruta.";
  const v = tipo.voz, cat = v.carta === "Catálogo";
  $('[data-contasub="carta"] span').textContent = v.carta; SECCIONES.carta[0] = v.carta;
  $$('[data-voz="cosas"]').forEach(x => x.textContent = mayus(v.cosas));
  const abierta = $("#contasub-nav .is-on[data-contasub]")?.dataset.contasub; if (abierta && abierta !== "inicio") titular(abierta);
  if (tipo.familia !== "comercio" && tipo.familia !== "servicio") return;
  $("#cos-insumos").textContent = cat ? "Lo que compras" : "Productos que usas";
  $("#cos-insumos-p").textContent = cat ? "La mercancía y los empaques que compras para vender." : "Lo que gastas en cada servicio: cera, tinte, cuchillas, comisión.";
  $("#costos-insumo-add").textContent = cat ? "Agregar compra" : "Agregar producto o comisión"; $("#costos-insumos-buscar").placeholder = "Buscar";
  $("#cos-primarias").hidden = true;
  $("#cos-prod-p").textContent = cat ? "Dile a cada producto cuánto te costó y el margen sale solo." : "Dile a cada servicio qué gasta y el margen sale solo.";
}
