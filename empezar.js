/* ============================================================
   ContaClub — asistente, en tres momentos con las mismas pantallas:
   · Registro: qué negocio es y su marca. De ahí se pasa al panel, con 7 días
     gratis. La marca se vuelve a abrir desde el panel (#marca).
   · Pago (#pago): elegir plan y pagar, durante la prueba o cuando termina.
   · Configurar: desde el Inicio del panel se abren las categorías, los
     toppings o adiciones, los productos, el diseño, los cobros, las cuentas y
     el código QR. Van en ese orden porque cada producto usa los anteriores.

   Cada paso se guarda en la base apenas se toca "Continuar", así que se puede
   cerrar y volver después: al entrar se abre el primer paso sin terminar.

   Lo que se responde a un lado se ve al otro en el celular de ejemplo
   (sección "El celular"), sin tocar la carta publicada.
   ============================================================ */
import { supabase } from 'https://elclubdelagente.com/supabase.js';
import { comprimirImagen } from 'https://elclubdelagente.com/imagen.js';
import { TIPOS_NEGOCIO, tipoNegocio, esCostoDirecto, extrasDe } from 'https://elclubdelagente.com/negocio-tipos.js?v=3';
import { leerColor, colorDeImagen } from 'https://elclubdelagente.com/colores.js?v=1';
import { total, cada, periodo, periodosHtml } from './precios.js?v=1';
import { editarVariantes } from 'https://elclubdelagente.com/variantes.js?v=1';
import { elegirVideo } from 'https://elclubdelagente.com/video-subir.js?v=1';
import './negocios.js?v=2';
import { abrirVideo, hayVideo } from './video-guia.js?v=2';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const COP = (n) => "$" + Math.round(Number(n) || 0).toLocaleString("es-CO");
const numero = (t) => Number(String(t ?? "").replace(/\D/g, "")) || 0;
const movil = matchMedia("(max-width: 900px)");
const quieto = matchMedia("(prefers-reduced-motion: reduce)");
const ico = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  subir: ico('<path d="M12 19V5M6 11l6-6 6 6"/>'), play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.500v13a1 1 0 0 0 1.500.86l10.500-6.500a1 1 0 0 0 0-1.720L9.500 4.640A1 1 0 0 0 8 5.500z"/></svg>',
  camara: ico('<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>'),
  chulo: ico('<path d="M5 12.5l4.5 4.5L19 7.5"/>'), quitar: ico('<path d="M5 7h14M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
  recibo: ico('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>'), mas: ico('<path d="M12 5v14M5 12h14"/>'),
  imprimir: ico('<path d="M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z"/>'), bajar: ico('<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>'),
  ver: ico('<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>'), venta: ico('<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>'),
};
const CANDADO = (clase) => `<div class="candado ${clase}"><svg viewBox="0 0 24 24"><path class="arco" d="M7 11V8a5 5 0 0 1 10 0v3"/><rect x="5" y="11" width="14" height="9" rx="2.5"/></svg></div>`;
const LOGOS = `<div class="pagar__logos"><img src="marca/pagos/nequi.svg" alt="Nequi"><img src="marca/pagos/bancolombia.svg" alt="Bancolombia"><img src="marca/pagos/bre-b.png" alt="Bre-B"></div>`;

const FOTOS = { restaurante: "restaurante", bar: "bar", cafeteria: "cafe", heladeria: "heladeria", ropa: "ropa", tienda: "tienda", barberia: "barberia", estetica: "belleza", otro: "otro" };
const EJEMPLOS = { restaurante: "restaurante", bar: "bar", cafeteria: "cafe", heladeria: "helados", ropa: "ropa", barberia: "barberia", estetica: "belleza" };
const EJEMPLO_TIENDA = [
  { foto: "fruta", nombre: "Frutas surtidas", precio: 12000 }, { foto: "leche", nombre: "Leche entera", precio: 4800 }, { foto: "pan", nombre: "Pan artesanal", precio: 9500 },
];
const PISTAS = { restaurante: ["Hamburguesa artesanal", "28.000"], bar: ["Mojito clásico", "26.000"], cafeteria: ["Capuchino", "8.500"], heladeria: ["Cono doble", "10.000"], ropa: ["Chaqueta bomber", "169.000"], tienda: ["Leche entera", "4.800"], barberia: ["Corte y barba", "38.000"], estetica: ["Uñas semipermanentes", "55.000"], otro: ["Tu producto", "20.000"] };
const ESTILOS = {
  reels: ["Reels", "Una foto por pantalla", '<rect class="f" x="4" y="4" width="52" height="76" rx="5"/><path class="l" d="M10 64h24M10 71h16"/>'],
  carrusel: ["Carrusel", "Se desliza a los lados", '<rect class="f" x="13" y="10" width="34" height="46" rx="5"/><path class="s" d="M4 15h5v36H4zM51 15h5v36h-5z"/><path class="t" d="M20 64h20M24 71h12"/>'],
  vitrina: ["Vitrina", "Varios a la vez", '<rect class="f" x="5" y="6" width="23" height="26" rx="4"/><rect class="f" x="32" y="6" width="23" height="26" rx="4"/><rect class="f" x="5" y="45" width="23" height="26" rx="4"/><rect class="f" x="32" y="45" width="23" height="26" rx="4"/><path class="t" d="M7 38h14M34 38h14"/>'],
  lista: ["Lista", "Como un menú", '<rect class="f" x="38" y="7" width="17" height="17" rx="4"/><rect class="f" x="38" y="33" width="17" height="17" rx="4"/><rect class="f" x="38" y="59" width="17" height="17" rx="4"/><path class="t" d="M6 12h24M6 19h15M6 38h24M6 45h15M6 64h24M6 71h15"/>'],
};
const COLORES = ["#164a2c", "#0f766e", "#1d3557", "#4c2a85", "#9d174d", "#B3261E", "#a34a12", "#7a3e12", "#26292b"];

let n = null, plan = null, planes = [], config = {}, estiloListo = false;
let grupos = [], opciones = [], prodGrupos = []; // toppings, adiciones y a qué producto van
let productos = [], mesas = [], catGasto = [], catIngreso = [];
let paso = "pago", archivo = null, cambiandoPlan = false, ocupado = false;
let borrador = null;              // producto que se está escribiendo, para verlo en vivo
let tipoVisto = null, nombreVisto = null, logoVisto = null, estiloVisto = null, colorVisto = null;
let modoLista = false, categoriaElegida = "";
let conGastos = new Set();
let gastosElegidos = null, ingresosElegidos = null;
let catsElegidas = null;          // categorías marcadas, antes de guardar
let hayVideos = false, sinVideos = false; // los videos son de Premium; los dos en false si la base no los tiene
let hayVariantes = false;         // si la base ya tiene esa columna
let extraNuevo = null;            // grupo de toppings que se está armando
let extrasProducto = null;        // ids de los grupos que lleva el próximo producto
let cobro = null;                 // lo escrito en el paso de cobros, antes de guardar

const tipo = () => tipoNegocio(tipoVisto || n.carta_tipo_negocio);
const mayus = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const extras = () => extrasDe(n.carta_tipo_negocio);
// En una tienda o en ropa lo que se escoge son tallas y colores, y van en cada producto.
const usaExtras = () => !["ropa", "tienda"].includes(n.carta_tipo_negocio);
const categorias = () => [...new Set([...(Array.isArray(n.carta_categorias_orden) ? n.carta_categorias_orden : []).map(c => c?.nombre ?? c), ...productos.map(p => (p.categoria || "").trim())].filter(Boolean))];
const conCarta = () => probando || !plan || plan.nivel !== 1; // el Básico no trae carta pública
let momento = "registro";         // registro, editar (solo la marca), pago o configurar
let probando = false;             // en los 7 días gratis, sin haber pagado
let meses = 1;                     // cada cuánto quiere pagar
let debePagar = false;            // en prueba, con la prueba terminada o sin activar
const diasPrueba = () => Math.round((Date.parse(n.contaclub_prueba_hasta) - Date.parse(new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" }))) / 864e5);
const pasos = () => momento === "registro" ? [["negocio", "Negocio"], ["marca", "Tu marca"]] : momento === "editar" ? [["marca", "Tu marca"]] : momento === "pago" ? [["pago", "Pago"]] : [
  ["categorias", "Categorías"], ...(usaExtras() ? [["extras", mayus(extras().corto)]] : []), ["productos", tipo().familia === "servicio" ? "Servicios" : "Productos"],
  ...(conCarta() ? [["diseno", "Diseño"], ["cobros", "Cobros"]] : []), ["cuentas", "Cuentas"], ["listo", "Listo"],
];
const vistos = () => { try { return JSON.parse(localStorage.getItem("cc_pasos_" + n.id)) || []; } catch { return []; } };
const marcarVisto = (p) => { try { localStorage.setItem("cc_pasos_" + n.id, JSON.stringify([...new Set([...vistos(), p])])); } catch {} };
const hecho = (p) => ({
  pago: () => !debePagar || !!n.contaclub_implementacion_comprobante_url, negocio: () => !!n.carta_tipo_negocio, marca: () => vistos().includes("marca"), categorias: () => categorias().length > 0 || vistos().includes("categorias"), extras: () => grupos.length > 0 || vistos().includes("extras"), productos: () => productos.length > 0,
  diseno: () => vistos().includes("diseno"), cobros: () => !!n.tienda_llave_pago || vistos().includes("cobros"), cuentas: () => vistos().includes("cuentas"), listo: () => false,
}[p])();

/* ---------- Carga ---------- */
async function cargar() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) { location.replace("login.html"); return; }
  const { data } = await supabase.from("aliados").select("id, nombre, imagen_url, contaclub_plan_id, contaclub_activo, contaclub_implementacion_pagada, contaclub_implementacion_comprobante_url, carta_tipo_negocio, carta_categorias_orden, carta_color, carta_portada_url, carta_bienvenida_mensaje, whatsapp, instagram, direccion, tienda_llave_pago, tienda_llave_qr_url, carta_domicilio_activo, carta_domicilio_valor, carta_domicilio_tiempo").eq("user_id", session.user.id).maybeSingle();
  if (!data) { location.replace("login.html"); return; }
  n = data;
  const de = (tabla) => supabase.from(tabla).select("*").eq("negocio_id", n.id);
  const [v, pb, e, pl, cf, pr, me, cg, ci, gr, op, pg, vid, va] = await Promise.all([
    // Estas tres columnas salen de migraciones: si faltan, lo demás sigue.
    supabase.from("aliados").select("contaclub_pagado_hasta").eq("id", n.id).maybeSingle(),
    supabase.from("aliados").select("contaclub_prueba_hasta, contaclub_meses").eq("id", n.id).maybeSingle(),
    supabase.from("aliados").select("carta_estilo").eq("id", n.id).maybeSingle(),
    supabase.from("contaclub_planes").select("*").eq("activo", true).order("orden"),
    supabase.from("contaclub_config").select("*").eq("id", true).maybeSingle(),
    de("negocio_carta_productos").order("orden"), de("negocio_mesas").order("orden"), de("negocio_categorias_gasto"), de("negocio_categorias_ingreso"),
    de("negocio_carta_grupos_mod").order("orden"), de("negocio_carta_opciones_mod").order("orden"), de("negocio_carta_producto_grupos"),
    supabase.rpc("contaclub_videos", { p_negocio: n.id }), supabase.from("negocio_carta_productos").select("variantes").limit(1),
  ]);
  hayVideos = vid.data === true; sinVideos = vid.data === false; hayVariantes = !va.error;
  // Cuenta que ya había pagado y se venció: es una renovación.
  if (n.contaclub_activo === false && n.contaclub_plan_id && v.data?.contaclub_pagado_hasta) { location.replace("pagar-implementacion.html"); return; }
  estiloListo = !e.error && !!e.data; n.carta_estilo = e.data?.carta_estilo || null;
  planes = pl.data || []; config = cf.data || {};
  productos = pr.data || []; mesas = me.data || []; catGasto = cg.data || []; catIngreso = ci.data || [];
  grupos = gr.data || []; opciones = op.data || []; prodGrupos = pg.data || [];
  plan = planes.find(p => p.id === n.contaclub_plan_id) || null;
  if (!plan && n.contaclub_plan_id) ({ data: plan } = await supabase.from("contaclub_planes").select("*").eq("id", n.contaclub_plan_id).maybeSingle());

  n.contaclub_pagado_hasta = v.data?.contaclub_pagado_hasta || null; n.contaclub_prueba_hasta = pb.data?.contaclub_prueba_hasta || null;
  let guardado; try { guardado = localStorage.getItem("contaclub_meses"); } catch {}
  meses = periodo(pb.data?.contaclub_meses > 1 ? pb.data.contaclub_meses : guardado);
  const gratis = !!n.contaclub_prueba_hasta && !n.contaclub_pagado_hasta && !(plan && plan.mensualidad == null);
  // Con el comprobante enviado hay 3 días más, igual que en la base.
  probando = gratis && n.contaclub_activo && diasPrueba() + (n.contaclub_implementacion_comprobante_url ? 3 : 0) >= 0;
  debePagar = gratis || n.contaclub_activo === false;
  const pedido = location.hash.slice(1), abierta = n.contaclub_activo && (!gratis || probando);
  momento = !n.carta_tipo_negocio ? "registro" : pedido === "pago" && debePagar ? "pago" : pedido === "marca" ? "editar" : "configurar";
  // Sin la cuenta abierta no hay nada que configurar: el panel dice qué sigue.
  if (["configurar", "editar"].includes(momento) && !abierta) { location.replace("dashboard.html"); return; }
  if (momento === "configurar") {
    // Las categorías con gastos anotados no se pueden quitar.
    const { data } = await supabase.from("negocio_gastos").select("categoria_id").eq("negocio_id", n.id);
    conGastos = new Set((data || []).map(g => g.categoria_id));
  }
  const lista = pasos().map(p => p[0]);
  const primero = lista.find(p => !hecho(p)) || lista[0];
  paso = lista.includes(pedido) ? pedido : primero;
  pintar();
  delete $("#asis").dataset.cargando;
  setInterval(() => { if (!document.hidden) revisarActivacion(); }, 15000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) revisarActivacion(); });
}

// El pago lo aprobamos a mano: esto abre la cuenta sola, sin recargar.
async function revisarActivacion() {
  if (!debePagar) return;
  const { data } = await supabase.from("aliados").select("contaclub_activo, contaclub_pagado_hasta").eq("id", n.id).maybeSingle();
  if (!data?.contaclub_activo || !debePagar || (n.contaclub_prueba_hasta && !data.contaclub_pagado_hasta)) return;
  Object.assign(n, data); debePagar = probando = false;
  // Solo se redibuja donde se ve el estado: en los demás pasos podría haber
  // algo a medio escribir.
  if (paso === "pago") pintar(); else pintarRiel();
  aviso("¡Tu cuenta ya está activa!");
  celebrar();
}

/* ---------- Guardar ---------- */
async function guardar(cambios) {
  const { data, error } = await supabase.from("aliados").update(cambios).eq("id", n.id).select("id").maybeSingle();
  if (error || !data) { console.error(error); throw new Error("No pudimos guardar. Revisa tu internet e intenta de nuevo."); }
  Object.assign(n, cambios);
}
async function guardarEstilo(estilo) {
  n.carta_estilo = estilo;
  if (estiloListo) await supabase.from("aliados").update({ carta_estilo: estilo }).eq("id", n.id);
}
// Las fotos de producto van grandes: en la carta ocupan toda la pantalla.
async function subir(file, nombre, calidad) {
  const f = file.type.startsWith("image/") ? await comprimirImagen(file, calidad) : file, mudo = /-mudo\./.test(file.name) ? "-mudo" : "";
  const ext = (f.name.split(".").pop() || "jpg").toLowerCase();
  const ruta = `${nombre}-${n.id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}${mudo}.${ext}`;
  const { error } = await supabase.storage.from("contenido").upload(ruta, f, { upsert: true, contentType: f.type });
  if (error) { console.error(error); throw new Error("No pudimos subir el archivo. Intenta de nuevo."); }
  return supabase.storage.from("contenido").getPublicUrl(ruta).data.publicUrl;
}

/* ---------- Pantallas ---------- */
const cuerpo = $("#cuerpo"), seguir = $("#seguir"), atras = $("#atras");
function pintar(dir = 1) {
  cuerpo.style.setProperty("--dir", dir);
  cuerpo.innerHTML = `<div class="paso">${PANTALLAS[paso].html()}</div>`;
  cuerpo.scrollTop = 0;
  PANTALLAS[paso].listo?.();
  if (hayVideo(paso, n.carta_tipo_negocio)) {
    const b = Object.assign(document.createElement("button"), { type: "button", className: "ver-como", innerHTML: `${I.play}Ver cómo se hace` });
    b.onclick = () => abrirVideo(paso, n.carta_tipo_negocio); $(".bajada", cuerpo)?.after(b);
  }
  pintarRiel(); pintarPie(); pintarTel();
}
function pintarRiel() {
  const lista = pasos();
  $("#riel").hidden = lista.length < 2;
  $("#riel").innerHTML = lista.map(([id, t]) => `<button type="button" data-ir="${id}" class="${hecho(id) ? "is-hecho" : ""}" aria-label="${t}${hecho(id) ? ", terminado" : ""}" ${id === paso ? 'aria-current="step"' : ""}>${t}</button>`).join("");
  $("#riel").dataset.va = `Paso ${lista.findIndex(([id]) => id === paso) + 1} de ${lista.length}`;
  $("#salir").textContent = n.carta_tipo_negocio ? "Mi panel" : "Salir";
}
// En el celular la vista previa no cabe al lado: se abre completa encima.
const tarima = $("#tarima"), verTel = $("#ver-tel");
function verVista(abrir) {
  if (!movil.matches || tarima.classList.contains("is-abierta") === abrir) return;
  tarima.classList.toggle("is-abierta", abrir); tarima.setAttribute("aria-hidden", String(!abrir));
  $(".hoja").inert = abrir; pintarTel(); (abrir ? $("#cerrar-tel") : verTel).focus({ preventScroll: true });
}
verTel.onclick = () => verVista(true);
tarima.addEventListener("click", () => verVista(false));
document.addEventListener("keydown", (e) => { if (e.key === "Escape") verVista(false); });
movil.addEventListener("change", () => { tarima.classList.remove("is-abierta"); tarima.setAttribute("aria-hidden", "true"); $(".hoja").inert = false; });
function pintarPie() {
  const p = PANTALLAS[paso];
  seguir.textContent = p.boton?.() ?? "Continuar";
  seguir.hidden = seguir.textContent === ""; seguir.disabled = false;
  const primero = paso === "pago";
  atras.textContent = primero ? (probando ? "Seguir probando" : "Pagar después") : "Atrás";
  atras.hidden = primero ? hecho("pago") || !plan || cambiandoPlan : paso === pasos()[0][0];
  $("#pie").hidden = atras.hidden && seguir.hidden;
}
function ir(destino) {
  const lista = pasos().map(p => p[0]);
  const dir = lista.indexOf(destino) >= lista.indexOf(paso) ? 1 : -1;
  borrador = cobro = catsElegidas = extraNuevo = extrasProducto = null; tipoVisto = nombreVisto = logoVisto = estiloVisto = colorVisto = gastosElegidos = ingresosElegidos = null; cambiandoPlan = false;
  paso = destino; history.replaceState(null, "", "#" + destino);
  pintar(dir);
  const h = $("h1", cuerpo); h.tabIndex = -1; h.style.outline = "none"; h.focus({ preventScroll: true });
}
const vecino = (d) => { const l = pasos().map(p => p[0]); return l[l.indexOf(paso) + d]; };
function falla(texto) {
  $(".falla", cuerpo)?.remove();
  if (!texto) return;
  const el = Object.assign(document.createElement("p"), { className: "falla", textContent: texto });
  el.setAttribute("role", "alert");
  ($(".ver-como", cuerpo) || $(".bajada", cuerpo) || $("h1", cuerpo)).after(el);
  el.scrollIntoView({ block: "center", behavior: quieto.matches ? "auto" : "smooth" });
}
function aviso(texto) {
  const a = $("#aviso"); a.textContent = texto; a.classList.add("is-on");
  clearTimeout(aviso.t); aviso.t = setTimeout(() => a.classList.remove("is-on"), 3200);
}
// Un solo candado para todo lo que guarda: evita dobles toques.
async function ocupar(btn, texto, fn) {
  if (ocupado) return;
  ocupado = true; falla("");
  const antes = btn.innerHTML; btn.disabled = true; btn.textContent = texto;
  try { await fn(); } catch (e) { falla(e.message); }
  ocupado = false;
  if (btn.isConnected && btn.textContent === texto) btn.innerHTML = antes;
  btn.disabled = false;
}
seguir.onclick = () => ocupar(seguir, "Guardando…", async () => {
  if (await PANTALLAS[paso].guardar?.() === false) { pintarPie(); return; }
  avanzar();
});
// El registro, la marca y el pago terminan en el panel.
const avanzar = () => { const sigue = vecino(1); if (sigue) ir(sigue); else location.href = "dashboard.html"; };
atras.onclick = () => { if (ocupado) return; if (paso === "pago") avanzar(); else ir(vecino(-1)); };
$("#riel").onclick = (e) => { const b = e.target.closest("[data-ir]"); if (b && !ocupado && b.dataset.ir !== paso) ir(b.dataset.ir); };
$("#salir").onclick = async () => {
  if (n?.carta_tipo_negocio) { location.href = "dashboard.html"; return; }
  await supabase.auth.signOut(); location.href = "login.html";
};
// Mientras se escribe en el celular, el ejemplo se encoge para dejar espacio.
// Vuelve con un respiro, para no mover el botón que se está tocando.
cuerpo.addEventListener("input", (e) => { if (e.target.matches("[data-plata]")) { const v = numero(e.target.value); e.target.value = v ? v.toLocaleString("es-CO") : ""; } });

const precioPlan = (p) => `${COP(p.mensualidad)} al mes`;
const resumenPlan = (p) => p.nivel === 1 ? "Cuentas, pedidos en mostrador y clientes frecuentes. No incluye carta con QR."
  : p.nivel === 3 ? "Todo lo del Pro, más videos en tus productos, costos, inventario, cierre de caja, usuarios para tu equipo y reporte en Excel."
  : "Todo lo del Básico, más tu carta con código QR y pedidos desde el celular.";
const fecha = (f) => new Date(f + "T12:00:00").toLocaleDateString("es-CO", { day: "numeric", month: "long" });
// Lo que hay que saber antes de pagar: cuánto queda, o que nada se perdió.
const bajadaPrueba = () => probando && diasPrueba() >= 0 ? `Tu prueba va hasta el ${fecha(n.contaclub_prueba_hasta)}. Si pagas antes, tu mes empieza ese día y no pierdes nada.`
  : n.contaclub_prueba_hasta ? "Tus productos, ventas y cuentas siguen guardados. Al pagar sigues donde quedaste." : "";
const estadoHtml = () => !debePagar
  ? `<div class="estado is-activa"><i></i><b>Tu cuenta está activa</b><span>Ya puedes recibir pedidos y registrar ventas.</span></div>`
  : `<div class="estado"><i></i><b>Estamos revisando tu pago</b><span>${probando ? "Mientras tanto sigues usando todo." : "Tu panel se abre apenas lo aprobemos."}</span></div>`;

const usuarioIg = (t) => String(t ?? "").trim().replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, "").replace(/^@/, "").replace(/[/?#].*$/, "");

/* ---------- Color de la marca: tocar uno, buscarlo o pegar su código ---------- */
function coloresHtml() {
  const color = (n.carta_color || tipo().color || "#095544").toLowerCase(), lista = [...new Set([tipo().color, ...COLORES].filter(Boolean).map(c => c.toLowerCase()))].slice(0, 9);
  return `<fieldset class="marca-color"><legend class="rotulo">Color de tu marca</legend>
    <div class="colores">${lista.map(c => muestra(c, c === color)).join("")}<label class="color color--otro" title="Buscar otro color"><input type="color" id="color-otro" aria-label="Buscar otro color" value="${esc(color)}"></label></div>
    <label class="cod-color"><i></i><span>Código</span><input id="color-cod" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="32" value="${esc(color.toUpperCase())}" aria-describedby="color-pista"></label>
    <small class="pista" id="color-pista">¿Ya tienes el código de tu color? Pégalo aquí.</small></fieldset>`;
}
const muestra = (c, puesto, t = `Color ${c}`) => `<label class="color" style="--c:${c}" title="${t}"><input class="oculto" type="radio" name="color" value="${c}" aria-label="${t}" ${puesto ? "checked" : ""}></label>`;
function ponerColor(c, desde) {
  colorVisto = c; $(".cod-color i").style.background = c;
  $$("[name=color]", cuerpo).forEach(r => r.checked = r.value === c);
  if (desde !== "codigo") $("#color-cod").value = c.toUpperCase();
  if (desde !== "otro") $("#color-otro").value = c;
  avisarColor(true); pintarTel();
}
function avisarColor(bien) { $(".cod-color").classList.toggle("is-mal", !bien); $("#color-pista").textContent = bien ? "¿Ya tienes el código de tu color? Pégalo aquí." : "Ese código no es de un color. Debe verse así: #0B3D2E"; }
function coloresListos() {
  $(".colores", cuerpo).onchange = (e) => { if (e.target.name === "color") ponerColor(e.target.value); };
  $("#color-otro").oninput = (e) => ponerColor(e.target.value, "otro");
  $("#color-cod").oninput = (e) => { const c = leerColor(e.target.value); if (c) ponerColor(c, "codigo"); else avisarColor(e.target.value.trim().replace("#", "").length < 6); };
  $("#color-cod").onfocus = (e) => e.target.select();
  $("#color-cod").onchange = (e) => { if (leerColor(e.target.value)) e.target.value = colorVisto.toUpperCase(); };
  ponerColor($("#color-otro").value, "otro");
}
function revisarColor() { if (!leerColor($("#color-cod").value)) { avisarColor(false); $("#color-cod").focus(); throw new Error("Revisa el código del color. Debe verse así: #0B3D2E"); } }
// El color del logo entra de primero y queda puesto: es lo que casi siempre se quiere.
function proponerColor(c) {
  $(".color.es-logo")?.remove(); $(".colores", cuerpo).insertAdjacentHTML("afterbegin", muestra(c, true, "El color de tu logo")); $(".colores .color").classList.add("es-logo");
  ponerColor(c); $("#color-pista").textContent = "Lo tomamos de tu logo. Si no es el tuyo, elige otro o pega su código.";
}

const PANTALLAS = {
  /* ---------- Plan y pago ---------- */
  pago: {
    html() {
      if (!plan || cambiandoPlan) return `
        <h1>${n.contaclub_prueba_hasta && !probando ? "Tu prueba terminó. ¿Seguimos?" : "Elige tu plan"}</h1><p class="bajada">${bajadaPrueba() || "Puedes cambiarlo más adelante."}</p>
        <div class="planes">${planes.map(p => `<button type="button" class="plan" data-plan="${esc(p.id)}"><b>${esc(p.nombre)}</b><strong>${precioPlan(p)}</strong><small>${esc(resumenPlan(p))}</small></button>`).join("")}</div>`;
      if (hecho("pago")) return `
        <h1>${!debePagar ? "Todo al día con tu pago" : "Recibimos tu comprobante"}</h1><p class="bajada">Plan ${esc(plan.nombre)}, ${COP(total(plan, meses))} ${cada(meses)}.</p>${estadoHtml()}
        ${!debePagar ? "" : `<label class="soltar" id="soltar">${SOLTAR("¿Era otro? Cámbialo aquí")}</label>`}`;
      return `
        <h1>${n.contaclub_prueba_hasta && !probando ? "Tu prueba terminó. ¿Seguimos?" : "Activa tu plan"}</h1>
        <p class="bajada">Paga desde tu banco y sube aquí el comprobante. ${bajadaPrueba()}</p>
        <div class="pagar">
          <div class="pagar__monto"><div><span>Plan ${esc(plan.nombre)}</span><br><strong>${COP(total(plan, meses))}</strong><span> ${cada(meses)}</span></div><button type="button" class="enlace" id="otro-plan">Cambiar plan</button></div>
          ${periodosHtml(plan, meses)}
          ${LOGOS}
          ${config.llave_pago ? `<div class="llave"><div><small>Llave para pagar</small><b>${esc(config.llave_pago)}</b></div><button type="button" class="btn btn--linea" id="copiar">Copiar</button></div>` : ""}
          ${config.llave_qr_url ? `<img class="pagar__qr" src="${esc(config.llave_qr_url)}" alt="Código QR para pagar">` : ""}
          ${!config.llave_pago && !config.llave_qr_url ? `<p class="pista">Escríbenos para darte los datos de pago.</p>` : ""}
        </div>
        <label class="soltar" id="soltar">${SOLTAR("Sube el comprobante")}</label>`;
    },
    boton() {
      if (!plan || cambiandoPlan) return "";
      if (archivo) return "Enviar comprobante";
      return hecho("pago") ? (n.carta_tipo_negocio ? "Ir a mi panel" : "Continuar") : "Enviar comprobante";
    },
    listo() {
      $$("[data-plan]", cuerpo).forEach(b => b.onclick = () => ocuparPlan(b));
      const otro = $("#otro-plan"); if (otro) otro.onclick = () => { cambiandoPlan = true; pintar(); };
      // Se cambia solo el valor: volver a dibujar borraría el comprobante elegido.
      $$("[data-meses]", cuerpo).forEach(b => b.onclick = () => {
        meses = Number(b.dataset.meses); $$("[data-meses]", cuerpo).forEach(x => x.setAttribute("aria-pressed", x === b));
        $(".pagar__monto strong").textContent = COP(total(plan, meses)); $(".pagar__monto strong + span").textContent = ` ${cada(meses)}`;
      });
      const copiar = $("#copiar"); if (copiar) copiar.onclick = async () => {
        try { await navigator.clipboard.writeText(config.llave_pago); copiar.textContent = "Copiada"; } catch { aviso("Mantén presionada la llave para copiarla"); }
      };
      const zona = $("#soltar"); if (!zona) return;
      const elegir = (f) => {
        if (!f) return;
        if (!/^image\/|pdf$/.test(f.type)) { falla("El comprobante debe ser una foto o un PDF."); return; }
        falla(""); archivo = f;
        const url = f.type.startsWith("image/") ? URL.createObjectURL(f) : "";
        zona.classList.add("is-lleno");
        $(".soltar__mini", zona).innerHTML = url ? "" : I.recibo; $(".soltar__mini", zona).style.backgroundImage = url ? `url(${url})` : "";
        $("b", zona).textContent = "Comprobante listo para enviar"; $("small", zona).textContent = f.name;
        capa("recibo", CANDADO("") + `<div class="recibo" style="${url ? `background-image:url(${url})` : ""}"></div>`);
        pintarPie();
      };
      $("input", zona).onchange = (e) => elegir(e.target.files?.[0]);
      zona.ondragover = (e) => { e.preventDefault(); zona.classList.add("is-sobre"); };
      zona.ondragleave = () => zona.classList.remove("is-sobre");
      zona.ondrop = (e) => { e.preventDefault(); zona.classList.remove("is-sobre"); elegir(e.dataTransfer.files?.[0]); };
    },
    async guardar() {
      if (!archivo) { if (hecho("pago")) return; throw new Error(`Sube una foto o PDF del comprobante. Si vas a pagar luego, toca «${probando ? "Seguir probando" : "Pagar después"}».`); }
      await guardar({ contaclub_meses: meses, contaclub_implementacion_comprobante_url: await subir(archivo, "contaclub-implementacion") });
      archivo = null;
      aviso("Comprobante recibido");
    },
  },

  /* ---------- El negocio ---------- */
  negocio: {
    html: () => `
      <h1>¿Qué negocio tienes?</h1><p class="bajada">Con esto preparamos tu panel y tus cuentas.</p>
      <fieldset class="tipos"><legend class="oculto">Tipo de negocio</legend>${Object.entries(TIPOS_NEGOCIO).map(([id, t]) => `
        <label class="tipo" style="background-image:url(fotos/${FOTOS[id]}.webp)"><input class="oculto" type="radio" name="tipo" value="${id}" ${n.carta_tipo_negocio === id ? "checked" : ""}>${esc(t.nombre)}<i>${I.chulo}</i></label>`).join("")}</fieldset>
      <label class="campo"><span>Nombre del negocio</span><input id="nombre" autocomplete="organization" maxlength="60" value="${esc(n.nombre)}"></label>`,
    listo() {
      $$("[name=tipo]", cuerpo).forEach(r => r.onchange = () => { tipoVisto = r.value; falla(""); pintarTel(); });
      $("#nombre").oninput = (e) => { nombreVisto = e.target.value; pintarTel(); };
    },
    async guardar() {
      const t = $("[name=tipo]:checked", cuerpo)?.value, nombre = $("#nombre").value.trim();
      if (!t) throw new Error("Elige el tipo de negocio que más se parezca al tuyo.");
      if (!nombre) throw new Error("Escribe el nombre de tu negocio.");
      const cambios = { nombre }, cfg = TIPOS_NEGOCIO[t], antes = TIPOS_NEGOCIO[n.carta_tipo_negocio];
      if (t !== n.carta_tipo_negocio) {
        cambios.carta_tipo_negocio = t;
        // Color y estilo sugeridos, sin pisar lo que la persona ya eligió.
        if (!n.carta_color || n.carta_color.toLowerCase() === antes?.color?.toLowerCase() || !antes) Object.assign(cambios, { carta_color: cfg.color, carta_aviso_color: cfg.color });
        if (!vistos().includes("diseno") && !productos.length) await guardarEstilo(cfg.estilo);
      }
      await guardar(cambios);
    },
  },

  /* ---------- La marca: con esto se viste el panel ---------- */
  marca: {
    html: () => `
      <h1>${momento === "editar" ? "Tu marca" : "Ponle tu marca"}</h1><p class="bajada">Tu panel y tu carta toman tu logo y tus colores. ${momento === "editar" ? "" : "Todo es opcional y lo puedes cambiar después."}</p>
      <div class="vestir"><label class="vestir__fondo" id="portada-ver" style="${n.carta_portada_url ? `background-image:url('${esc(n.carta_portada_url)}')` : ""}"><input class="oculto" type="file" accept="image/*" id="portada"><span>${I.camara}<b>${n.carta_portada_url ? "Cambiar la foto" : "Foto de tu negocio"}</b></span></label>
        <label class="vestir__logo"><input class="oculto" type="file" accept="image/*" id="logo"><b id="logo-ver" style="${n.imagen_url ? `background-image:url('${esc(n.imagen_url)}')` : ""}">${n.imagen_url ? "" : I.camara}</b><span>${n.imagen_url ? "Cambiar logo" : "Sube tu logo"}</span></label></div>
      ${momento === "editar" ? `<label class="campo"><span>Nombre del negocio</span><input id="nombre" autocomplete="organization" maxlength="60" value="${esc(n.nombre)}"></label>` : ""}
      ${coloresHtml()}
      <label class="campo"><span>Mensaje de bienvenida</span><input id="m-frase" maxlength="120" autocomplete="off" placeholder="${esc({ comida: "Hamburguesas al carbón desde 2015", comercio: "Lo que buscas, cerca de ti", servicio: "Sal con la mejor versión de ti" }[tipo().familia] || "Lo que te hace diferente, en una frase")}" value="${esc(n.carta_bienvenida_mensaje)}"><small>Lo leen tus clientes al abrir tu carta.</small></label>
      <div class="par-campos"><label class="campo"><span>WhatsApp</span><input id="m-wa" type="tel" autocomplete="tel" placeholder="300 123 4567" value="${esc(n.whatsapp)}"></label>
        <label class="campo"><span>Instagram</span><input id="m-ig" maxlength="120" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="@tunegocio" value="${esc(usuarioIg(n.instagram))}"></label></div>
      <label class="campo"><span>Dirección</span><input id="m-dir" maxlength="120" autocomplete="street-address" placeholder="Calle 8 # 6-20, Centro" value="${esc(n.direccion)}"></label>`,
    boton: () => momento === "editar" ? "Guardar" : "Abrir mi panel",
    listo() {
      this.logo = this.portada = null;
      if ($("#nombre")) $("#nombre").oninput = (e) => { nombreVisto = e.target.value; pintarTel(); };
      const mostrar = (id, f) => { const u = URL.createObjectURL(f), v = $(id); v.style.backgroundImage = `url("${u}")`; return u; };
      const foto = (e) => { const f = e.target.files?.[0]; if (f && !f.type.startsWith("image/")) { falla("Ese archivo no es una imagen. Sube una foto o un PNG."); return null; } return f; };
      $("#logo").onchange = async (e) => {
        const f = foto(e); if (!f) return;
        this.logo = f; logoVisto = mostrar("#logo-ver", f); $("#logo-ver").innerHTML = ""; $(".vestir__logo span").textContent = "Cambiar logo"; pintarTel();
        const c = await colorDeImagen(f); if (c && this.logo === f) proponerColor(c);
      };
      $("#portada").onchange = (e) => { const f = foto(e); if (!f) return; this.portada = f; mostrar("#portada-ver", f); $("#portada-ver").classList.add("is-llena"); $("#portada-ver b").textContent = "Cambiar la foto"; };
      $("#portada-ver").classList.toggle("is-llena", !!n.carta_portada_url);
      coloresListos();
    },
    async guardar() {
      const texto = (id) => $(id).value.trim() || null, ig = usuarioIg(texto("#m-ig")), wa = texto("#m-wa"), nombre = $("#nombre")?.value.trim();
      if (nombre === "") throw new Error("Escribe el nombre de tu negocio.");
      if (ig && !/^[\w.]{1,30}$/.test(ig)) throw new Error("Revisa tu Instagram: escribe solo tu usuario, como @tunegocio.");
      if (wa && wa.replace(/\D/g, "").length < 10) throw new Error("Revisa tu WhatsApp: debe tener 10 números.");
      revisarColor();
      const cambios = { carta_color: colorVisto, carta_aviso_color: colorVisto, carta_bienvenida_mensaje: texto("#m-frase"), whatsapp: wa, instagram: ig ? `https://instagram.com/${ig}` : null, direccion: texto("#m-dir"), ...(nombre && { nombre }) };
      const [logo, portada] = await Promise.all([this.logo && subir(this.logo, "contaclub-perfil"), this.portada && subir(this.portada, "contaclub-portada")]);
      if (logo) cambios.imagen_url = logo; if (portada) cambios.carta_portada_url = portada;
      await guardar(cambios); this.logo = this.portada = null; marcarVisto("marca");
    },
  },

  /* ---------- Categorías: en qué partes se divide la carta ---------- */
  categorias: {
    html() {
      const v = tipo().voz, c = v.carta.toLowerCase(); catsElegidas ||= categorias();
      return `<h1>¿En qué partes se divide tu ${v.carta === "Servicios" ? "lista" : c}?</h1><p class="bajada">Son las categorías. ${{ comida: `Por ejemplo, ${n.carta_tipo_negocio === "heladeria" ? "los helados van juntos" : "los platos van juntos"} y las bebidas van aparte.`, comercio: "Así tus clientes encuentran rápido lo que buscan.", servicio: "Así tus clientes encuentran rápido el servicio que buscan." }[tipo().familia] || "Así tus clientes encuentran rápido lo que buscan."} Toca las que uses.</p>
      <div class="fichas" role="group" aria-label="Categorías" id="cats"></div><div id="cats-orden"></div>`;
    },
    boton: () => catsElegidas?.length ? "Continuar" : "Seguir sin categorías",
    listo() {
      const posibles = [...new Set([...tipo().categorias, ...catsElegidas])], conProductos = (c) => productos.some(p => (p.categoria || "").trim() === c);
      const dibujar = () => {
        $("#cats").innerHTML = posibles.map(c => `<button type="button" class="ficha" data-c="${esc(c)}" aria-pressed="${catsElegidas.includes(c)}" ${conProductos(c) ? "disabled" : ""}>${esc(c)}</button>`).join("") + `<button type="button" class="ficha ficha--nueva" id="c-nueva">${I.mas.replace("<svg", '<svg width="16"')}Crear otra</button>`;
        $("#cats-orden").innerHTML = catsElegidas.length > 1 ? `<h2 class="rotulo" style="margin-top:28px">Así salen en tu ${esc(tipo().voz.carta.toLowerCase())}</h2><ol class="orden">${catsElegidas.map((c, i) => `<li><b>${esc(c)}</b><button type="button" data-sube="${i}" aria-label="Subir ${esc(c)}" ${i ? "" : "disabled"}>${I.subir}</button></li>`).join("")}</ol>` : "";
        $$("[data-c]", cuerpo).forEach(b => b.onclick = () => { const c = b.dataset.c; catsElegidas = catsElegidas.includes(c) ? catsElegidas.filter(x => x !== c) : [...catsElegidas, c]; dibujar(); $$("[data-c]", cuerpo).find(x => x.dataset.c === c)?.focus({ preventScroll: true }); });
        $$("[data-sube]", cuerpo).forEach(b => b.onclick = () => { const i = Number(b.dataset.sube); [catsElegidas[i - 1], catsElegidas[i]] = [catsElegidas[i], catsElegidas[i - 1]]; dibujar(); });
        $("#c-nueva").onclick = (e) => nuevaFicha(e.currentTarget, "Nombre de la categoría", (c) => {
          const igual = posibles.find(x => x.toLowerCase() === c.toLowerCase()) || c;
          if (!posibles.includes(igual)) posibles.push(igual); if (!catsElegidas.includes(igual)) catsElegidas.push(igual); dibujar();
        });
        pintarPie(); pintarTel();
      };
      dibujar();
    },
    async guardar() {
      const antes = Array.isArray(n.carta_categorias_orden) ? n.carta_categorias_orden : [];
      await guardar({ carta_categorias_orden: catsElegidas.length ? catsElegidas.map(nombre => ({ nombre, color: antes.find(c => c?.nombre === nombre)?.color || null })) : null });
      marcarVisto("categorias");
    },
  },

  /* ---------- Toppings, adiciones o extras: lo que se le suma a un producto ---------- */
  extras: {
    html() {
      const x = extras(); if (!grupos.length) extraNuevo ||= this.vacio();
      return `<h1>¿Qué ${esc(x.corto)} ofreces?</h1><p class="bajada">Es lo que el cliente escoge o le suma a su pedido: ${esc(x.ejemplos.split(". ")[0])}. Se crean una sola vez y sirven para todos tus ${tipo().voz.cosas}.</p>
      <ul class="ya" id="ya-ext" style="margin:0 0 20px">${grupos.map(g => { const o = opciones.filter(y => y.grupo_id === g.id); return `<li class="sin-foto"><div><b>${esc(g.nombre)}</b><small>${esc(o.map(y => y.nombre).join(", "))}</small></div><span>${g.tipo === "unica" ? "Elige uno" : "Los que quiera"}</span><button type="button" data-quitar="${esc(g.id)}" aria-label="Quitar ${esc(g.nombre)}">${I.quitar}</button></li>`; }).join("")}</ul>
      ${extraNuevo ? `<label class="campo"><span>Nombre del grupo</span><input id="x-nombre" maxlength="40" autocomplete="off" placeholder="${esc(x.grupo)}" value="${esc(extraNuevo.nombre)}"></label>
        <span class="rotulo" id="r-cu">¿Cuántos puede escoger el cliente?</span>
        <div class="modos" role="group" aria-labelledby="r-cu"><button type="button" data-tipo="multiple" aria-pressed="${extraNuevo.tipo !== "unica"}">Los que quiera</button><button type="button" data-tipo="unica" aria-pressed="${extraNuevo.tipo === "unica"}">Solo uno</button></div>
        <span class="rotulo">Opciones</span><p class="pista">Toca las que tengas o escribe las tuyas. Si no cobras más por una, deja el precio vacío. La foto es opcional, pero se antoja más.</p>
        <div class="fichas" id="x-sug" role="group" aria-label="Sugerencias"></div><div id="x-filas"></div>
        <button type="button" class="btn btn--linea" id="x-otra">${I.mas}Escribir otra</button>
        <button type="button" class="btn btn--verde btn--ancho" id="x-guardar" style="margin-top:14px">Guardar ${esc(extraNuevo.nombre || "grupo")}</button>`
      : `<button type="button" class="btn btn--linea" id="x-nuevo">${I.mas}Crear otro grupo</button>`}`;
    },
    boton: () => grupos.length || extraNuevo?.opciones.some(o => o.nombre.trim()) ? "Continuar" : `No uso ${extras().corto}`,
    vacio(nombre = extras().grupo) { const x = extras(); return { nombre, tipo: nombre && !x.unica || !nombre ? "multiple" : "unica", opciones: [] }; },
    listo() {
      $$("[data-quitar]", cuerpo).forEach(b => b.onclick = async () => {
        const g = grupos.find(y => String(y.id) === b.dataset.quitar);
        if (!confirm(`¿Quitar "${g.nombre}"? También se quita de los ${tipo().voz.cosas} que lo usen.`)) return;
        const { error } = await supabase.from("negocio_carta_grupos_mod").delete().eq("id", g.id);
        if (error) { falla("No pudimos quitarlo. Intenta de nuevo."); return; }
        grupos = grupos.filter(y => y !== g); opciones = opciones.filter(o => o.grupo_id !== g.id); prodGrupos = prodGrupos.filter(y => y.grupo_id !== g.id); pintar();
      });
      const nuevo = $("#x-nuevo"); if (nuevo) nuevo.onclick = () => { extraNuevo = this.vacio(""); pintar(); $("#x-nombre").focus(); };
      if (!extraNuevo) return;
      const g = extraNuevo, x = extras(), igual = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
      const vivo = () => { g.pregunta = igual(g.nombre, x.grupo) ? x.pregunta : null; $("#x-guardar").textContent = `Guardar ${g.nombre.trim() || "grupo"}`; pintarPie(); pintarTel(); };
      const filas = (foco) => {
        $("#x-sug").innerHTML = igual(g.nombre, x.grupo) ? x.sugeridas.filter(s => !g.opciones.some(o => igual(o.nombre, s))).map(s => `<button type="button" class="ficha ficha--nueva" data-sug="${esc(s)}">${I.mas.replace("<svg", '<svg width="15"')}${esc(s)}</button>`).join("") : "";
        $("#x-filas").innerHTML = g.opciones.map((o, i) => `<div class="op-fila"><label class="op-foto${o.foto ? " is-llena" : ""}" style="${o.foto ? `background-image:url(${o.foto})` : ""}"><input class="oculto" type="file" accept="image/*" data-of="${i}" aria-label="Foto de ${esc(o.nombre || "la opción")}">${I.camara}</label><input data-op="${i}" maxlength="50" autocomplete="off" aria-label="Nombre de la opción" placeholder="${esc(x.opcion)}" value="${esc(o.nombre)}"><input data-pr="${i}" data-plata inputmode="numeric" autocomplete="off" aria-label="Precio extra de ${esc(o.nombre || "la opción")}" placeholder="Precio" value="${o.precio ? Number(o.precio).toLocaleString("es-CO") : ""}"><button type="button" data-fuera="${i}" aria-label="Quitar ${esc(o.nombre || "opción")}">${I.quitar}</button></div>`).join("");
        $$("[data-sug]", cuerpo).forEach(b => b.onclick = () => { g.opciones.push({ nombre: b.dataset.sug, precio: 0 }); filas(); });
        $$("[data-op]", cuerpo).forEach(e => e.oninput = () => { g.opciones[e.dataset.op].nombre = e.value; vivo(); });
        $$("[data-pr]", cuerpo).forEach(e => e.oninput = () => { g.opciones[e.dataset.pr].precio = numero(e.value); vivo(); });
        $$("[data-of]", cuerpo).forEach(e => e.onchange = () => { const f = e.files?.[0]; if (!f) return; const o = g.opciones[e.dataset.of]; o.archivo = f; o.foto = URL.createObjectURL(f); filas(); });
        $$("[data-fuera]", cuerpo).forEach(b => b.onclick = () => { g.opciones.splice(Number(b.dataset.fuera), 1); filas(); });
        if (foco) $$("[data-op]", cuerpo).at(-1).focus();
        vivo();
      };
      $("#x-nombre").oninput = (e) => { const antes = igual(g.nombre, x.grupo); g.nombre = e.target.value; if (antes !== igual(g.nombre, x.grupo)) filas(); else vivo(); };
      $$("[data-tipo]", cuerpo).forEach(b => b.onclick = () => { g.tipo = b.dataset.tipo; $$("[data-tipo]", cuerpo).forEach(y => y.setAttribute("aria-pressed", y === b)); vivo(); });
      $("#x-otra").onclick = () => { g.opciones.push({ nombre: "", precio: 0 }); filas(true); };
      $("#x-guardar").onclick = (e) => ocupar(e.currentTarget, "Guardando…", async () => { await this.crear(); pintar(); cuerpo.scrollTop = 0; });
      filas();
    },
    async crear() {
      const g = extraNuevo, lista = g.opciones.filter(o => o.nombre.trim()), nombre = g.nombre.trim();
      if (!nombre) throw new Error("Escribe el nombre del grupo.");
      if (!lista.length) throw new Error("Agrega al menos una opción.");
      const fotos = await Promise.all(lista.map(o => o.archivo ? subir(o.archivo, "carta-opcion", { maxDim: 900, calidad: .86 }) : null));
      const mal = (e) => { console.error(e); throw new Error("No pudimos guardarlo. Intenta de nuevo."); };
      const { data: creado, error } = await supabase.from("negocio_carta_grupos_mod").insert({ negocio_id: n.id, nombre, tipo: g.tipo, pregunta: g.pregunta || null, orden: grupos.reduce((m, y) => Math.max(m, (y.orden ?? 0) + 1), 0) }).select().single();
      if (error || !creado) mal(error);
      const { data, error: e2 } = await supabase.from("negocio_carta_opciones_mod").insert(lista.map((o, i) => ({ negocio_id: n.id, grupo_id: creado.id, nombre: o.nombre.trim(), precio_adicional: o.precio || 0, orden: i, imagen_url: fotos[i] }))).select();
      // Un grupo sin opciones no sirve: se deshace para poder intentar otra vez.
      if (e2 || !data?.length) { await supabase.from("negocio_carta_grupos_mod").delete().eq("id", creado.id); mal(e2); }
      grupos.push(creado); opciones.push(...data); extraNuevo = null; aviso(`${nombre}, listo`);
    },
    async guardar() { if (extraNuevo?.opciones.some(o => o.nombre.trim())) await this.crear(); marcarVisto("extras"); },
  },

  /* ---------- Productos o servicios ---------- */
  productos: {
    html() {
      const v = tipo().voz, pista = PISTAS[n.carta_tipo_negocio] || PISTAS.otro;
      const cats = categorias().length ? categorias() : [...tipo().categorias], x = extras();
      // Lo opcional (toppings) va marcado; lo obligatorio (el término de la carne), no: no todo lo lleva.
      extrasProducto ||= new Set(modoLista ? [] : grupos.filter(g => g.tipo === "multiple").map(g => g.id));
      const conExtras = grupos.length ? `<span class="rotulo" id="r-ext">${esc(x.titulo)}</span><p class="pista">${modoLista ? "Lo que marques le queda a toda la lista." : `Marca lo que el cliente le puede sumar a este ${v.cosa}.`}</p>
        <div class="fichas" role="group" aria-labelledby="r-ext" style="margin-bottom:20px">${grupos.map(g => `<button type="button" class="ficha" data-extra="${esc(g.id)}" aria-pressed="${extrasProducto.has(g.id)}">${esc(g.nombre)}</button>`).join("")}</div>` : "";
      if (categoriaElegida && !cats.includes(categoriaElegida)) cats.push(categoriaElegida);
      return `
      <h1>${v.cosa === "servicio" ? "¿Qué servicios ofreces?" : "¿Qué vendes?"}</h1><p class="bajada">Con tres o cuatro basta para empezar. Después agregas los demás.</p>
      <div class="modos" role="group" aria-label="Cómo agregarlos"><button type="button" data-modo="" aria-pressed="${!modoLista}">Uno por uno</button><button type="button" data-modo="1" aria-pressed="${modoLista}">Pegar una lista</button></div>
      ${modoLista ? `
        <label class="campo"><span>Escribe o pega tu lista, un ${v.cosa} por renglón</span><textarea id="lista" rows="7" placeholder="${esc(tipo().categorias[0] || "Categoría")}&#10;${esc(pista[0])} ${pista[1]}"></textarea><small>Pon el precio al final. Un renglón sin precio se toma como categoría.</small></label>
        <p class="leida" id="leida" aria-live="polite"></p>${conExtras}
        <button type="button" class="btn btn--verde btn--ancho" id="agregar">Agregar la lista</button>`
      : `
        <div class="rapido"><div><label class="foto-prod" id="foto-ver"><input class="oculto" type="file" accept="image/*" id="foto">${I.camara}Foto</label>${hayVideos ? `<label class="video-prod" id="video-ver"><input class="oculto" type="file" accept="video/*" id="video">${I.play}<span>Video</span></label>` : ""}</div>
          <div><label class="campo"><span>Nombre</span><input id="p-nombre" maxlength="90" autocomplete="off" placeholder="${esc(pista[0])}"></label>
          <label class="campo"><span>Precio</span><input id="p-precio" data-plata inputmode="numeric" autocomplete="off" placeholder="${pista[1]}"></label></div></div>
        ${sinVideos ? `<p class="leida">Con el plan Premium también puedes poner videos.</p>` : ""}
        <label class="campo"><span>Descripción (opcional)</span><input id="p-desc" maxlength="180" autocomplete="off"></label>
        <span class="rotulo" id="r-cat">Categoría</span>
        <div class="fichas" role="group" aria-labelledby="r-cat" style="margin-bottom:20px">${cats.map(c => `<button type="button" class="ficha" data-cat="${esc(c)}" aria-pressed="${c === categoriaElegida}">${esc(c)}</button>`).join("")}<button type="button" class="ficha ficha--nueva" id="cat-nueva">${cats.length ? "Otra" : "Crear una"}</button></div>${hayVariantes && tipo().familia === "comercio" ? `<label class="si-no"><input type="checkbox" id="p-var"><span><b>Viene en tallas o colores</b><small>El cliente escoge la suya y las unidades se descuentan solas.</small></span></label><div id="p-variantes" hidden></div>` : ""}${conExtras}
        <button type="button" class="btn btn--verde btn--ancho" id="agregar">Agregar ${v.cosa}</button>`}
      <ul class="ya" id="ya"></ul>`;
    },
    boton: () => productos.length ? "Continuar" : "Agregar después",
    listo() {
      this.foto = null; this.pintarLista();
      $$("[data-modo]", cuerpo).forEach(b => b.onclick = () => { modoLista = !!b.dataset.modo; borrador = extrasProducto = null; pintar(); });
      $$("[data-extra]", cuerpo).forEach(b => b.onclick = () => { const g = grupos.find(x => String(x.id) === b.dataset.extra).id; extrasProducto.has(g) ? extrasProducto.delete(g) : extrasProducto.add(g); b.setAttribute("aria-pressed", extrasProducto.has(g)); });
      const agregar = $("#agregar");
      if (modoLista) {
        $("#lista").oninput = (e) => {
          const l = leerLista(e.target.value), c = new Set(l.map(x => x.categoria).filter(Boolean)).size;
          $("#leida").textContent = l.length ? `Leímos ${l.length} ${l.length === 1 ? tipo().voz.cosa : tipo().voz.cosas}${c ? ` en ${c} ${c === 1 ? "categoría" : "categorías"}` : ""}: ${l.slice(0, 3).map(x => `${x.nombre} ${COP(x.precio)}`).join(", ")}${l.length > 3 ? "…" : ""}` : "";
          borrador = l.length ? l.slice(0, 6) : null; pintarTel();
        };
        agregar.onclick = () => ocupar(agregar, "Agregando…", async () => {
          const l = leerLista($("#lista").value);
          if (!l.length) throw new Error("No encontramos precios en la lista. Pon el precio al final de cada renglón.");
          await this.insertar(l); pintar();
        });
        return;
      }
      const vivo = () => { const nombre = $("#p-nombre").value.trim(), precio = numero($("#p-precio").value); borrador = nombre || precio || this.fotoVer ? [{ nombre: nombre || "Nombre", precio, imagen_url: this.fotoVer, video_url: this.videoVer }] : null; pintarTel(); };
      this.fotoVer = this.videoVer = this.video = this.variantes = null;
      $("#p-nombre").oninput = vivo; $("#p-precio").addEventListener("input", () => setTimeout(vivo));
      $("#foto").onchange = (e) => {
        const f = e.target.files?.[0]; if (!f) return;
        this.foto = f; this.fotoVer = URL.createObjectURL(f);
        $("#foto-ver").classList.add("is-lleno"); $("#foto-ver").style.backgroundImage = `url(${this.fotoVer})`; vivo();
      };
      const video = $("#video"); if (video) video.onchange = async (e) => {
        const f = e.target.files?.[0]; e.target.value = ""; if (!f) return;
        const r = await elegirVideo(f); if (!r || !video.isConnected) return;
        this.video = r.video; this.videoVer = URL.createObjectURL(r.video);
        if (r.portada) { this.foto = r.portada; this.fotoVer = URL.createObjectURL(r.portada); $("#foto-ver").classList.add("is-lleno"); $("#foto-ver").style.backgroundImage = `url(${this.fotoVer})`; }
        $("#video-ver").classList.add("is-listo"); $("#video-ver span").textContent = "Listo"; vivo();
      };
      const conVar = $("#p-var"); if (conVar) conVar.onchange = () => { $("#p-variantes").hidden = !conVar.checked; this.variantes ||= editarVariantes($("#p-variantes"), null); };
      const fichas = () => $$("[data-cat]", cuerpo).forEach(b => b.onclick = () => {
        categoriaElegida = categoriaElegida === b.dataset.cat ? "" : b.dataset.cat;
        $$("[data-cat]", cuerpo).forEach(x => x.setAttribute("aria-pressed", x.dataset.cat === categoriaElegida));
      });
      fichas();
      $("#cat-nueva").onclick = (e) => nuevaFicha(e.currentTarget, "Nombre de la categoría", (c) => {
        categoriaElegida = c;
        $$("[data-cat]", cuerpo).forEach(x => x.setAttribute("aria-pressed", "false"));
        $("#cat-nueva").insertAdjacentHTML("beforebegin", `<button type="button" class="ficha" data-cat="${esc(c)}" aria-pressed="true">${esc(c)}</button>`); fichas();
      });
      agregar.onclick = () => ocupar(agregar, "Agregando…", () => this.agregarUno());
      $("#p-precio").onkeydown = (e) => { if (e.key === "Enter") agregar.click(); };
    },
    async agregarUno() {
      const nombre = $("#p-nombre").value.trim(), precio = numero($("#p-precio").value);
      if (!nombre) throw new Error("Escribe el nombre.");
      if (!precio) throw new Error("Escribe el precio.");
      const variantes = $("#p-var")?.checked ? this.variantes.leer() : null;
      if (variantes && !variantes.length) throw new Error("Escribe cuántas tienes de cada talla o color.");
      const [imagen_url, video_url] = await Promise.all([this.foto ? subir(this.foto, "carta-producto", { maxDim: 2560, calidad: .88 }) : null, this.video ? subir(this.video, "carta-video") : null]);
      await this.insertar([{ nombre, precio, ...(video_url ? { video_url } : {}), ...(variantes ? { variantes } : {}), categoria: categoriaElegida || null, descripcion: $("#p-desc").value.trim() || null, imagen_url }]);
      pintar(); if (!movil.matches) $("#p-nombre").focus();
    },
    async insertar(lista) {
      const base = productos.reduce((m, p) => Math.max(m, (p.orden ?? 0) + 1), 0);
      const { data, error } = await supabase.from("negocio_carta_productos").insert(lista.map((p, i) => ({
        negocio_id: n.id, nombre: p.nombre, precio: p.precio, categoria: p.categoria || null, descripcion: p.descripcion || null, imagen_url: p.imagen_url || null, disponible: true, orden: base + i, ...(p.video_url ? { video_url: p.video_url } : {}), ...(p.variantes ? { variantes: p.variantes } : {}),
      }))).select();
      if (error || !data?.length) { console.error(error); throw new Error("No pudimos guardarlo. Intenta de nuevo."); }
      productos.push(...data); borrador = null;
      const van = data.flatMap(p => [...extrasProducto].map(grupo_id => ({ negocio_id: n.id, producto_id: p.id, grupo_id })));
      if (van.length) {
        const { error: mal } = await supabase.from("negocio_carta_producto_grupos").insert(van);
        if (mal) { console.error(mal); pintar(); throw new Error(`Guardamos ${data.length === 1 ? data[0].nombre : "la lista"}, pero sin ${extras().corto}. Pónselos desde la sección ${tipo().voz.carta} de tu panel.`); }
        prodGrupos.push(...van);
      }
      aviso(data.length === 1 ? `${data[0].nombre}, listo` : `${data.length} ${tipo().voz.cosas} listos`);
    },
    pintarLista() {
      const ya = $("#ya");
      ya.innerHTML = [...productos].reverse().map(p => `<li><i style="${p.imagen_url ? `background-image:url(${esc(p.imagen_url)})` : ""}"></i><div><b>${esc(p.nombre)}</b><small>${esc([p.categoria || "Sin categoría", ...prodGrupos.filter(x => x.producto_id === p.id).map(x => grupos.find(g => g.id === x.grupo_id)?.nombre).filter(Boolean)].join(", "))}</small></div><span>${COP(p.precio)}</span><button type="button" data-quitar="${esc(p.id)}" aria-label="Quitar ${esc(p.nombre)}">${I.quitar}</button></li>`).join("");
      $$("[data-quitar]", ya).forEach(b => b.onclick = async () => {
        const p = productos.find(x => String(x.id) === b.dataset.quitar);
        if (!confirm(`¿Quitar "${p.nombre}"?`)) return;
        const { error } = await supabase.from("negocio_carta_productos").delete().eq("id", p.id);
        if (error) { falla("No pudimos quitarlo. Intenta de nuevo."); return; }
        productos = productos.filter(x => x !== p); this.pintarLista(); pintarRiel(); pintarPie(); pintarTel();
      });
    },
    // Lo escrito y no agregado también se guarda al continuar.
    async guardar() {
      if (modoLista ? $("#lista").value.trim() : $("#p-nombre").value.trim()) { $("#agregar").focus(); throw new Error(`Tienes algo escrito sin agregar. Toca «${$("#agregar").textContent}» o bórralo.`); }
    },
  },

  /* ---------- Cómo se ve ---------- */
  diseno: {
    html() {
      const sug = tipo().estilo, estilo = n.carta_estilo || sug;
      return `
      <h1>¿Cómo quieres que se vea?</h1><p class="bajada">Toca una opción y mírala en el celular.</p>
      ${estiloListo ? `<fieldset class="estilos"><legend class="oculto">Estilo</legend>${Object.entries(ESTILOS).map(([id, [t, d, svg]]) => `
        <label class="estilo"><input class="oculto" type="radio" name="estilo" value="${id}" ${id === estilo ? "checked" : ""}><svg viewBox="0 0 60 84" aria-hidden="true">${svg}</svg><b>${t}</b><small>${d}</small>${id === sug ? "<em>Va bien contigo</em>" : ""}</label>`).join("")}</fieldset>` : ""}
      ${coloresHtml()}`;
    },
    listo() {
      $$("[name=estilo]", cuerpo).forEach(r => r.onchange = () => { estiloVisto = r.value; pintarTel(); });
      // En celular, tocar un estilo lo muestra (también si ya estaba elegido).
      $$(".estilo", cuerpo).forEach(l => l.addEventListener("click", (e) => { if (!e.target.matches("input")) setTimeout(() => verVista(true), 60); }));
      coloresListos();
    },
    async guardar() {
      revisarColor();
      if (colorVisto !== n.carta_color) await guardar({ carta_color: colorVisto, carta_aviso_color: colorVisto });
      const e = $("[name=estilo]:checked", cuerpo)?.value; if (e) await guardarEstilo(e);
      marcarVisto("diseno");
    },
  },

  /* ---------- Cómo le pagan ---------- */
  cobros: {
    html: () => `
      <h1>¿Cómo te pagan?</h1><p class="bajada">La plata llega directo a tu cuenta. Nosotros no la tocamos.</p>
      <label class="campo"><span>Tu llave o número</span><input id="llave" autocomplete="off" placeholder="300 123 4567" value="${esc(n.tienda_llave_pago || "")}"><small>Sirve la de Nequi, Bancolombia o Bre-B. Si la dejas vacía, te pagan solo en efectivo.</small></label>
      <label class="soltar${n.tienda_llave_qr_url ? " is-lleno" : ""}" style="margin-bottom:10px"><input class="oculto" type="file" accept="image/*" id="qr-pago"><span class="soltar__mini" style="${n.tienda_llave_qr_url ? `background-image:url(${esc(n.tienda_llave_qr_url)})` : ""}">${n.tienda_llave_qr_url ? "" : I.camara}</span><span><b>${n.tienda_llave_qr_url ? "Tu QR de pago" : "Foto de tu QR de pago"}</b><small>Opcional. Tus clientes lo escanean desde su banco.</small></span></label>
      ${tipo().mesas ? `<div class="fila"><div><b>Mesas</b><small>Cada una tiene su código y su cuenta.</small></div><div class="cuenta"><button type="button" id="menos" aria-label="Una mesa menos">−</button><output id="mesas" aria-live="polite">${mesas.length}</output><button type="button" id="mas" aria-label="Una mesa más">+</button></div></div>` : ""}
      ${tipo().familia !== "servicio" ? `<div class="fila"><div><b id="r-dom">Domicilios</b><small>El cliente pone su dirección al pedir.</small></div><label class="suiche"><input type="checkbox" id="dom" aria-labelledby="r-dom" ${n.carta_domicilio_activo ? "checked" : ""}><i></i></label></div>
      <div class="dos" id="dom-mas" ${n.carta_domicilio_activo ? "" : "hidden"}><label class="campo"><span>Valor del domicilio</span><input id="dom-valor" data-plata inputmode="numeric" placeholder="5.000" value="${n.carta_domicilio_valor ? Number(n.carta_domicilio_valor).toLocaleString("es-CO") : ""}"></label><label class="campo"><span>Demora</span><input id="dom-tiempo" placeholder="30 a 45 min" value="${esc(n.carta_domicilio_tiempo || "")}"></label></div>` : ""}`,
    listo() {
      this.qr = null; cobro = { mesas: mesas.length, dom: !!n.carta_domicilio_activo, llave: n.tienda_llave_pago || "" };
      const cuantas = (d) => { cobro.mesas = Math.min(60, Math.max(mesas.length, cobro.mesas + d)); $("#mesas").textContent = cobro.mesas; $("#menos").disabled = cobro.mesas <= mesas.length; pintarTel(); };
      if ($("#mas")) { $("#mas").onclick = () => cuantas(1); $("#menos").onclick = () => cuantas(-1); cuantas(0); }
      $("#llave").oninput = (e) => { cobro.llave = e.target.value.trim(); pintarTel(); };
      if ($("#dom")) $("#dom").onchange = (e) => { cobro.dom = e.target.checked; $("#dom-mas").hidden = !cobro.dom; pintarTel(); };
      $("#qr-pago").onchange = (e) => { const f = e.target.files?.[0]; if (!f) return; this.qr = f; const z = e.target.closest(".soltar"); z.classList.add("is-lleno"); $(".soltar__mini", z).innerHTML = ""; $(".soltar__mini", z).style.backgroundImage = `url(${URL.createObjectURL(f)})`; };
    },
    async guardar() {
      const cambios = { tienda_llave_pago: $("#llave").value.trim() || null };
      if (this.qr) { cambios.tienda_llave_qr_url = await subir(this.qr, "contaclub-qr"); this.qr = null; }
      if ($("#dom")) Object.assign(cambios, { carta_domicilio_activo: cobro.dom, carta_domicilio_valor: cobro.dom ? numero($("#dom-valor").value) : null, carta_domicilio_tiempo: $("#dom-tiempo").value.trim() || null });
      await guardar(cambios);
      const nuevas = nombresMesas(cobro.mesas - mesas.length);
      if (nuevas.length) {
        const { data, error } = await supabase.from("negocio_mesas").insert(nuevas).select();
        if (error || !data) { console.error(error); throw new Error("Guardamos tu llave, pero no pudimos crear las mesas. Intenta de nuevo."); }
        mesas.push(...data);
      }
      marcarVisto("cobros");
    },
  },

  /* ---------- Sus cuentas ---------- */
  cuentas: {
    html() {
      const t = tipo(), ya = catGasto.length > 0, nombre = (c) => c.nombre.trim().toLowerCase();
      gastosElegidos ||= new Set((ya ? catGasto : t.gastos).map(g => g.nombre)); ingresosElegidos ||= new Set(catIngreso.length ? [] : t.ingresos);
      const tengo = new Set(catGasto.map(nombre)), tengoI = new Set(catIngreso.map(nombre));
      const ficha = (txt, grupo, fija, on) => `<button type="button" class="ficha" data-grupo="${grupo}" data-nombre="${esc(txt)}" aria-pressed="${fija || on}" ${fija ? "disabled" : ""}>${esc(txt)}</button>`;
      const gasto = (directo) => [...catGasto.filter(c => esCostoDirecto(c.nombre) === directo).map(c => ficha(c.nombre, "g", conGastos.has(c.id), gastosElegidos.has(c.nombre))),
        ...[...new Set([...t.gastos.filter(g => g.directo === directo).map(g => g.nombre), ...(directo ? [] : [...gastosElegidos].filter(x => !esCostoDirecto(x) && !tengo.has(x.toLowerCase()) && !t.gastos.some(g => g.nombre === x)))])].filter(x => !tengo.has(x.toLowerCase())).map(x => ficha(x, "g", false, gastosElegidos.has(x)))].join("");
      return `
      <h1>Así quedan tus cuentas</h1><p class="bajada">Es lo que suele manejar ${/^(Ropa|Belleza)/.test(t.nombre) ? "un negocio de " + t.nombre.toLowerCase() : /^(Cafet|Helad|Tienda|Barber)/.test(t.nombre) ? "una " + t.nombre.toLowerCase() : t.nombre === "Otro negocio" ? "un negocio como el tuyo" : "un " + t.nombre.toLowerCase()}. Quita lo que no uses.</p>
      <div class="grupo"><h2>Lo que gastas por vender</h2><p>Se resta primero, para saber si cada venta te deja ganancia.</p><div class="fichas">${gasto(true)}</div></div>
      <div class="grupo"><h2>Lo que pagas vendas o no</h2><p>Tus gastos fijos.</p><div class="fichas" id="g-fijos">${gasto(false)}<button type="button" class="ficha ficha--nueva" id="g-nueva">${I.mas.replace("<svg", '<svg width="16"')}Otro gasto</button></div></div>
      <div class="grupo"><h2>De dónde te entra plata</h2><p>Los pedidos de tu carta se registran solos.</p><div class="fichas">${catIngreso.map(c => ficha(c.nombre, "i", true)).join("")}${t.ingresos.filter(x => !tengoI.has(x.toLowerCase())).map(x => ficha(x, "i", false, ingresosElegidos.has(x))).join("")}</div></div>`;
    },
    listo() {
      const wire = () => $$("[data-grupo]", cuerpo).forEach(b => b.onclick = () => {
        const s = b.dataset.grupo === "g" ? gastosElegidos : ingresosElegidos, x = b.dataset.nombre;
        s.has(x) ? s.delete(x) : s.add(x); b.setAttribute("aria-pressed", s.has(x));
      });
      wire();
      $("#g-nueva").onclick = (e) => nuevaFicha(e.currentTarget, "Nombre del gasto", (x) => {
        gastosElegidos.add(x);
        $("#g-nueva").insertAdjacentHTML("beforebegin", `<button type="button" class="ficha" data-grupo="g" data-nombre="${esc(x)}" aria-pressed="true">${esc(x)}</button>`); wire();
      });
    },
    async guardar() {
      const meter = async (tabla, elegidos, tengo) => {
        const nombres = [...elegidos].filter(x => !tengo.some(c => c.nombre.trim().toLowerCase() === x.toLowerCase()));
        if (!nombres.length) return;
        const { data, error } = await supabase.from(tabla).insert(nombres.map(nombre => ({ negocio_id: n.id, nombre }))).select();
        if (error || !data) { console.error(error); throw new Error("No pudimos guardar tus cuentas. Intenta de nuevo."); }
        tengo.push(...data);
      };
      if (!gastosElegidos.size) throw new Error("Deja al menos un gasto.");
      await meter("negocio_categorias_gasto", gastosElegidos, catGasto);
      await meter("negocio_categorias_ingreso", ingresosElegidos, catIngreso);
      const fuera = catGasto.filter(c => !gastosElegidos.has(c.nombre) && !conGastos.has(c.id)).map(c => c.id);
      if (fuera.length) {
        const { error } = await supabase.from("negocio_categorias_gasto").delete().in("id", fuera);
        if (error) { console.error(error); throw new Error("No pudimos quitar esas categorías. Intenta de nuevo."); }
        catGasto = catGasto.filter(c => !fuera.includes(c.id));
      }
      marcarVisto("cuentas");
    },
  },

  /* ---------- Listo ---------- */
  listo: {
    html() {
      const carta = conCarta(), v = tipo().voz;
      const falta = productos.length ? "" : `<ul class="sigue" style="margin-bottom:24px"><li><i>${I.mas}</i><div><b>Agregar ${v.cosas}</b><button type="button" class="enlace" data-ir-a="productos" style="padding:4px 0">Hacerlo ahora</button></div></li></ul>`;
      return `
        <h1>${carta ? "Tu código está listo" : "Tu negocio está listo"}</h1><p class="bajada">${carta ? "Imprímelo y ponlo donde lo vean. Quien lo escanea ve tus precios y pide." : "Ya puedes registrar ventas, gastos y clientes."}</p>${falta}
        ${carta ? `<div class="listo__qr"><img src="${qr(enlaceCarta())}" alt="Código QR de tu carta" width="172" height="172"><div>
          <button type="button" class="btn btn--verde" id="imprimir">${I.imprimir}Imprimir${mesas.length ? ` (${mesas.length} ${mesas.length === 1 ? "mesa" : "mesas"})` : ""}</button>
          <button type="button" class="btn btn--linea" id="bajar">${I.bajar}Descargar</button>
          <a class="btn btn--linea" href="${esc(enlaceCarta())}" target="_blank" rel="noopener">${I.ver}Verla como cliente</a></div></div>` : ""}
        <ul class="sigue"><li><i>${I.venta}</i><div><b>Registra tu primera venta</b><span>En Pedidos, con «Nuevo pedido».</span></div></li><li><i>${I.recibo}</i><div><b>Anota lo que gastas</b><span>${esc(v.directo)} y gastos fijos: con eso sabes cuánto te queda.</span></div></li></ul>`;
    },
    boton: () => "Ir a mi panel",
    listo() {
      $$("[data-ir-a]", cuerpo).forEach(b => b.onclick = () => ir(b.dataset.irA));
      const im = $("#imprimir"); if (im) im.onclick = () => ocupar(im, "Preparando…", imprimir);
      const ba = $("#bajar"); if (ba) ba.onclick = () => ocupar(ba, "Descargando…", async () => {
        try {
          const url = URL.createObjectURL(await (await fetch(qr(enlaceCarta(), 1000))).blob());
          Object.assign(document.createElement("a"), { href: url, download: "qr-carta.png" }).click();
        } catch { window.open(qr(enlaceCarta(), 1000), "_blank", "noopener"); }
      });
      if (!vistos().includes("fiesta")) { marcarVisto("fiesta"); setTimeout(celebrar, 700); }
    },
    async guardar() { location.href = "dashboard.html"; return false; },
  },
};
const SOLTAR = (t) => `<input class="oculto" type="file" accept="image/*,application/pdf"><span class="soltar__mini">${I.recibo}</span><span><b>${t}</b><small>Foto, captura o PDF</small></span>`;

async function ocuparPlan(b) {
  if (ocupado) return; ocupado = true; b.disabled = true; falla("");
  const id = b.dataset.plan;
  if (id === n.contaclub_plan_id) { ocupado = false; b.disabled = false; cambiandoPlan = false; pintar(); return; }
  const { data, error } = await supabase.from("aliados").update({ contaclub_plan_id: id }).eq("id", n.id).select("contaclub_plan_id, contaclub_activo").maybeSingle();
  ocupado = false; b.disabled = false;
  if (error || data?.contaclub_plan_id !== id) { falla("No pudimos elegir ese plan. Intenta con otro o escríbenos."); return; }
  // Quién queda activo lo decide la base, no el navegador.
  Object.assign(n, data); plan = planes.find(p => p.id === id); cambiandoPlan = false; pintar();
}
function nuevaFicha(boton, ayuda, listo) {
  const inp = Object.assign(document.createElement("input"), { className: "ficha", placeholder: ayuda, maxLength: 40 });
  inp.style.cssText = "width:210px;font-size:16px"; inp.setAttribute("aria-label", ayuda);
  boton.hidden = true; boton.after(inp); inp.focus();
  let cerrado = false;
  const fin = () => { if (cerrado) return; cerrado = true; const v = inp.value.trim(); inp.remove(); boton.hidden = false; if (v) listo(v); };
  inp.onblur = fin; inp.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); fin(); } if (e.key === "Escape") { inp.value = ""; fin(); } };
}
// "Hamburguesa 28.000", "Hamburguesa - $28000", "Hamburguesa 28 mil".
function leerLista(texto) {
  let categoria = null; const salida = [];
  for (const cruda of texto.split("\n")) {
    const r = cruda.replace(/^[\s•*·-]+/, "").trim(); if (!r) continue;
    const m = r.match(/^(.*?\D)[\s:.,\-–—]*\$?\s*(\d{1,3}(?:[.,]\d{3})+|\d+)\s*(k|mil)?\.?$/i);
    const nombre = m?.[1].replace(/[\s:.,\-–—$]+$/, "");
    if (!m || !nombre) { categoria = r.replace(/:$/, "").slice(0, 40); continue; }
    let precio = numero(m[2]); if (m[3] || precio < 100) precio *= 1000;
    if (precio) salida.push({ nombre: nombre.slice(0, 90), precio, categoria });
  }
  return salida;
}
function nombresMesas(cuantas) {
  const usados = new Set(mesas.map(m => m.nombre)), salida = [];
  for (let i = 1; salida.length < cuantas; i++) if (!usados.has(`Mesa ${i}`)) salida.push({ negocio_id: n.id, nombre: `Mesa ${i}`, orden: mesas.length + salida.length });
  return salida;
}
const enlaceCarta = (mesa) => `${location.origin}/Carta.html?aliado=${n.id}${mesa ? `&mesa=${mesa}` : ""}`;
const qr = (url, lado = 500) => `https://api.qrserver.com/v1/create-qr-code/?size=${lado}x${lado}&margin=0&data=${encodeURIComponent(url)}`;
async function imprimir() {
  const hojas = mesas.length ? mesas.map(m => [m.nombre, enlaceCarta(m.id)]) : [["", enlaceCarta()]];
  $("#carteles").innerHTML = hojas.map(([t, u]) => `<div class="cartel"><h2>${esc(n.nombre)}</h2><img src="${qr(u)}" alt=""><p>Escanea y pide desde tu celular</p>${t ? `<b>${esc(t)}</b>` : ""}</div>`).join("");
  try { await Promise.all($$("#carteles img").map(i => i.decode())); } catch { throw new Error("No pudimos preparar los códigos. Revisa tu internet e intenta de nuevo."); }
  window.print();
}

/* ============================================================
   El celular: el mismo juego de piezas cambia de lugar según el estilo, así
   que al pasar de Reels a Lista los productos se reacomodan en vez de saltar.
   ============================================================ */
const LUGAR = {
  reels: (i, f) => [0, (i - f) * 100, 100, 100], carrusel: (i, f) => [17 + (i - f) * 72, 23, 66, 60],
  vitrina: (i) => [5 + (i % 2) * 47, 18 + Math.floor(i / 2) * 40, 43, 37], lista: (i) => [6, 18 + i * 16, 88, 15],
};
const piezas = new Map(); let foco = 0, escenaCapa = "";
function enPantalla() {
  const vivos = borrador || [];
  const propios = [...vivos.map((p, i) => ({ ...p, k: "b" + i })), ...[...productos].reverse().map(p => ({ ...p, k: "p" + p.id }))];
  if (propios.length) return propios.slice(0, 6);
  const t = tipoVisto || n.carta_tipo_negocio, demo = t === "tienda" ? EJEMPLO_TIENDA : window.NEGOCIOS.find(x => x.id === EJEMPLOS[t])?.productos;
  if (demo) return demo.map(p => ({ nombre: p.nombre, precio: p.precio, imagen_url: `fotos/${p.foto}.webp`, video_url: p.video && `videos/${p.video}.mp4`, k: t + p.foto }));
  // Antes de saber qué vende: un poco de todo.
  return ["hamburguesa", "chaqueta", "capuchino", "corte"].map(f => ({ k: "x" + f, imagen_url: `fotos/${f}.webp` }));
}
function pintarTel() {
  const t = tipo(), estilo = !(tipoVisto || n.carta_tipo_negocio) ? "vitrina" : estiloVisto || (tipoVisto && tipoVisto !== n.carta_tipo_negocio ? t.estilo : n.carta_estilo || t.estilo) || "vitrina";
  const color = colorVisto || (tipoVisto && tipoVisto !== n.carta_tipo_negocio ? t.color : n.carta_color || t.color) || "#17795A";
  const nombre = nombreVisto ?? n.nombre ?? "", logo = logoVisto || n.imagen_url;
  document.documentElement.style.setProperty("--neg", color);
  $("#pantalla").dataset.estilo = estilo;
  $("#asis").dataset.escena = paso === "listo" ? "codigo" : paso;
  verTel.hidden = ["negocio", "pago", "listo"].includes(paso); $("span", verTel).textContent = paso === "cuentas" ? "Ver ejemplo" : `Ver mi ${(t.voz?.carta || "Carta").toLowerCase()}`;
  $("#t-nombre").textContent = nombre || "Tu negocio";
  $("#t-logo").textContent = logo ? "" : (nombre || "T").trim().charAt(0).toUpperCase(); $("#t-logo").style.backgroundImage = logo ? `url("${logo}")` : "";

  const lista = enPantalla(), vivas = new Set(lista.map(p => p.k));
  for (const [k, el] of piezas) if (!vivas.has(k)) { el.classList.add("entra"); piezas.delete(k); setTimeout(() => el.remove(), 500); }
  foco = Math.min(foco, lista.length - 1);
  lista.forEach((p, i) => {
    let el = piezas.get(p.k);
    if (!el) {
      el = document.createElement("div"); el.className = "prod entra";
      el.innerHTML = '<div class="prod__f"></div><div class="prod__t"><b></b><span></span></div><i class="prod__mas"></i>';
      $("#t-lienzo").append(el); piezas.set(p.k, el); requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove("entra")));
    }
    const [x, y, an, al] = LUGAR[estilo](i, foco);
    el.style.cssText = `--i:${i};--x:${x}%;--y:${y}%;--an:${an}%;--al:${al}%`;
    el.classList.toggle("fantasma", !p.nombre); $(".prod__f", el).textContent = p.imagen_url ? "" : (p.nombre || "").charAt(0).toUpperCase();
    el.classList.toggle("es-centro", i === foco);
    $(".prod__f", el).style.backgroundImage = p.imagen_url ? `url("${p.imagen_url}")` : "";
    moverVideo($(".prod__f", el), p, i === foco, estilo);
    $("b", el).textContent = p.nombre || ""; $("span", el).textContent = p.precio ? COP(p.precio) : "";
  });
  pintarEscena();
}
// El producto que está al frente muestra su video; los demás, la foto.
function moverVideo(caja, p, alFrente, estilo) {
  let v = $("video", caja); const va = !!p.video_url && (!movil.matches || tarima.classList.contains("is-abierta")) && !quieto.matches && navigator.connection?.saveData !== true && (alFrente || estilo === "vitrina");
  if (!va) { v?.remove(); return; }
  if (v && v.dataset.de === p.video_url) return;
  v?.remove(); v = Object.assign(document.createElement("video"), { muted: true, loop: true, playsInline: true, autoplay: true, src: p.video_url }); v.dataset.de = p.video_url;
  v.onplaying = () => v.classList.add("is-on"); caja.append(v); v.play().catch(() => {});
}
// Reels y Carrusel avanzan solos, como si alguien los deslizara.
setInterval(() => {
  if (!n || document.hidden || quieto.matches || !["reels", "carrusel"].includes($("#pantalla").dataset.estilo) || borrador) return;
  const total = piezas.size; if (total < 2) return;
  foco = (foco + 1) % total; pintarTel();
}, 3800);

function capa(clave, html) { if (escenaCapa === clave) return; escenaCapa = clave; $("#t-capa").innerHTML = html; }
function pintarEscena() {
  const globos = $("#t-globos");
  if (paso === "pago") {
    if (!archivo) { const e = !debePagar ? "is-abierto" : hecho("pago") ? "is-espera" : ""; capa("pago" + e, CANDADO(e)); }
  } else if (paso === "cobros") {
    const llave = cobro?.llave || "", total = enPantalla().slice(0, 2).reduce((s, p) => s + (Number(p.precio) || 0), 0) || 37000;
    capa("cobros" + llave + !!cobro?.dom, `<div class="hojita" ${escenaCapa.startsWith("cobros") ? 'style="animation:none"' : ""}><h3>Tu pedido</h3><p><span>Total</span><b>${COP(total)}</b></p>${cobro?.dom ? "<p><span>Entrega</span><b>A domicilio</b></p>" : ""}<div class="met"><span class="${llave ? "" : "is-on"}">Efectivo</span>${llave ? '<span class="is-on">Transferencia</span>' : "<span>—</span>"}</div>${llave ? `<div class="llav">Paga a esta llave<b>${esc(llave)}</b></div>` : ""}</div>`);
  } else if (paso === "categorias" && catsElegidas?.length) {
    capa("cats" + catsElegidas.join("|"), `<div class="hojita" ${escenaCapa.startsWith("cats") ? 'style="animation:none"' : ""}><h3>Tu ${esc(tipo().voz.carta.toLowerCase())}</h3>${catsElegidas.slice(0, 7).map(c => `<p><b>${esc(c)}</b><span>›</span></p>`).join("")}</div>`);
  } else if (paso === "extras") {
    const g = extraNuevo || (grupos.length ? { ...grupos.at(-1), opciones: opciones.filter(o => o.grupo_id === grupos.at(-1).id).map(o => ({ nombre: o.nombre, precio: o.precio_adicional, foto: o.imagen_url })) } : null), lista = g?.opciones.filter(o => o.nombre.trim()) || [];
    capa("ext" + JSON.stringify([g?.nombre, g?.tipo, lista]), lista.length ? `<div class="hojita" ${escenaCapa.startsWith("ext[") && $(".hojita") ? 'style="animation:none"' : ""}><h3>${esc(g.pregunta || g.nombre || "Elige")}</h3>${lista.slice(0, 7).map((o, i) => `<p class="op"><span><i class="${g.tipo === "unica" ? "uno" : ""}${i ? "" : " is-on"}"></i>${o.foto ? `<img src="${esc(o.foto)}" alt="">` : ""}${esc(o.nombre)}</span><b>${Number(o.precio) ? "+" + COP(o.precio) : "Incluido"}</b></p>`).join("")}</div>` : "");
  } else if (paso === "cuentas") {
    const t = tipo(), [d, f] = { comida: [35, 37], comercio: [58, 22], servicio: [45, 30] }[t.familia] || [40, 32], r = 100 - d - f;
    capa("cuentas" + t.familia, `<div class="reparto"><small>Ejemplo: si vendes</small><strong>$1.000.000</strong><ul>
      <li style="--p:${d};--t:#F6C3A9;--i:0"><span>${esc(t.voz.directo)}</span><b>${COP(d * 10000)}</b></li><li style="--p:${f};--t:#F3DC9C;--i:1"><span>Gastos fijos</span><b>${COP(f * 10000)}</b></li><li style="--p:${r};--t:var(--verde);--i:2"><span>Te queda</span><b>${COP(r * 10000)}</b></li></ul></div>`);
  } else if (paso === "listo" && conCarta()) {
    const ok = n.contaclub_activo;
    capa("codigo" + ok, `<div class="codigo${ok ? "" : " is-tapado"}"><b>${esc(n.nombre)}</b><img src="${qr(ok ? enlaceCarta() : "https://contaclub.online")}" alt=""><span>${ok ? "Escanea y pide desde tu celular" : "Se destapa al activar tu cuenta"}</span></div>`);
  } else capa("", "");

  const clave = paso === "cobros" ? `c${cobro?.mesas}${cobro?.dom}` : paso === "listo" && n.contaclub_activo ? "l" : "";
  if (globos.dataset.clave === clave) return;
  const antes = Number(globos.dataset.mesas || 0); globos.dataset.clave = clave; globos.dataset.mesas = cobro?.mesas || 0;
  const MESA = '<svg viewBox="0 0 36 22"><path d="M3 5h30v4H3zM8 9h3v11H8zM25 9h3v11h-3z"/></svg>';
  globos.innerHTML = clave.startsWith("c")
    ? (cobro.dom ? `<div class="globo lejos" style="right:6%;top:16%">Domicilio<small>Con la dirección del cliente</small></div>` : "") + `<div class="mesas">${Array.from({ length: Math.min(cobro.mesas, 14) }, (_, i) => `<span ${i < antes ? 'style="animation:none"' : ""}>${MESA}${i + 1}</span>`).join("")}</div>`
    : clave === "l" ? `<div class="globo lejos" style="left:5%;top:20%;--d:1s">Pedido nuevo<small>${mesas.length ? esc(mesas[0].nombre) : "Para recoger"}</small></div><div class="globo lejos" style="right:5%;bottom:18%;--d:1.5s">Venta registrada<small>Ya está en tus cuentas</small></div>` : "";
}
function celebrar() {
  if (quieto.matches) return;
  const c = document.createElement("div"); c.className = "cuadritos";
  c.innerHTML = Array.from({ length: 34 }, (_, i) => { const a = i / 34 * 6.283, r = 120 + (i * 53) % 190; return `<i style="--c:${["#FF6A3D", "#CFE8DB", "#fff", "#17795A"][i % 4]};--dx:${Math.cos(a) * r}px;--dy:${Math.sin(a) * r * 1.3}px;--r:${(i * 97) % 360}deg"></i>`; }).join("");
  $("#tarima").append(c); setTimeout(() => c.remove(), 1400);
}
cargar();
