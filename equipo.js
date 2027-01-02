/* ============================================================
   ContaClub — la pantalla de quien atiende (mesero, cajero, barbero). Entra
   con el enlace del negocio (?c=código), su nombre y un PIN. No usa cuenta ni
   lee tablas: todo pasa por las funciones contaclub_equipo_* y
   contaclub_caja_* de supabase/06_prueba_y_premium.sql, que solo entregan la
   carta y los pedidos del día. Los precios los pone la base.
   ============================================================ */
import { supabase } from 'https://elclubdelagente.com/supabase.js';
import { crearPedido } from './tomar-pedido.js?v=4';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const COP = (n) => "$" + Math.round(Number(n) || 0).toLocaleString("es-CO"), numero = (t) => Number(String(t ?? "").replace(/\D/g, "")) || 0;
const foto = (u) => /^https:\/\//i.test(u || "") ? `style="background-image:url(&quot;${esc(encodeURI(decodeURI(u)))}&quot;)"` : "";
const raiz = $("#raiz"), ven = $("#ven");
const leer = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, poner = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} };

const codigo = new URLSearchParams(location.search).get("c") || leer("cc_equipo_codigo") || "";
let yo = leer("cc_equipo_" + codigo);   // { token, nombre, rol }
let negocio = null, carta = null, pedidos = null, caja = null, vista = "pedidos", reloj = null;
let toma = null, nuevos = new Set();   // toma: la pantalla de tomar pedidos

async function rpc(nombre, datos = {}) {
  const { data, error } = await supabase.rpc(nombre, datos);
  if (!error) return data;
  if (/^Tu turno terminó/.test(error.message)) { salir(error.message); throw Object.assign(new Error(error.message), { fuera: true }); }
  console.error(error); throw new Error(error.code === "P0001" ? error.message : "No hay conexión. Revisa el internet e intenta de nuevo.");
}
const mia = (nombre, datos) => rpc(nombre, { p_token: yo.token, ...datos });
// Se guarda el elemento: adentro de una ventana, al redibujarla se sale del documento.
const elAviso = $("#aviso");
function aviso(t) { const a = elAviso; (ven.open ? ven : document.body).append(a); a.textContent = t; a.classList.add("on"); clearTimeout(aviso.t); aviso.t = setTimeout(() => a.classList.remove("on"), 2800); }

/* ---------- Entrar ---------- */
const cabNegocio = () => `<div class="neg"><i ${foto(negocio?.logo)}>${/^https:/i.test(negocio?.logo || "") ? "" : esc((negocio?.nombre || "C")[0].toUpperCase())}</i><b>${esc(negocio?.nombre || "ContaClub")}</b></div>`;
async function entrada(mensaje = "") {
  clearInterval(reloj);
  try { negocio = codigo ? await rpc("contaclub_equipo_entrada", { p_codigo: codigo }) : null; }
  catch (e) { raiz.innerHTML = `<div class="entra"><div class="entra__c"><h1>No pudimos abrir</h1><p>${esc(e.message)}</p><button type="button" class="btn" style="margin-top:22px" onclick="location.reload()">Intentar de nuevo</button></div></div>`; return; }
  if (!negocio) { raiz.innerHTML = `<div class="entra"><div class="entra__c"><h1>Este enlace no sirve</h1><p>Pídele al dueño del negocio el enlace para entrar.</p></div></div>`; return; }
  poner("cc_equipo_codigo", codigo);
  raiz.innerHTML = `<div class="entra"><div class="entra__c">${cabNegocio()}${!negocio.abierto ? `<h1>Por ahora está en pausa</h1><p>El dueño debe revisar su plan en ContaClub.</p>` : negocio.personas.length ? `<h1>¿Quién eres?</h1>${mensaje ? `<p class="mal-t">${esc(mensaje)}</p>` : ""}<div class="gente">${negocio.personas.map(p => `<button type="button" data-p="${esc(p.id)}">${esc(p.nombre)}</button>`).join("")}</div>` : `<h1>Todavía no hay nadie</h1><p>El dueño debe agregarte en la sección Equipo.</p>`}</div></div>`;
  $$("[data-p]", raiz).forEach(b => b.onclick = () => pin(negocio.personas.find(p => p.id === b.dataset.p)));
}
function pin(p) {
  let v = "", ocupado = false;
  raiz.innerHTML = `<div class="entra"><div class="entra__c">${cabNegocio()}<h1>Hola, ${esc(p.nombre)}</h1><p class="mal-t" role="alert">Escribe tu PIN</p><div class="puntos" aria-hidden="true">${"<i></i>".repeat(4)}</div><div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button type="button" data-n="${n}">${n}</button>`).join("")}<button type="button" class="chica" data-n="volver">Volver</button><button type="button" data-n="0">0</button><button type="button" class="chica" data-n="borrar">Borrar</button></div></div></div>`;
  const pts = $(".puntos", raiz), dibujar = () => $$("i", pts).forEach((x, i) => x.classList.toggle("on", i < v.length));
  const tocar = async (n) => {
    if (ocupado) return; if (n === "volver") { dejar(); entrada(); return; }
    pts.classList.remove("mal"); v = n === "borrar" ? v.slice(0, -1) : (v + n).slice(0, 4); dibujar(); if (v.length < 4) return;
    ocupado = true; let r; try { r = await rpc("contaclub_equipo_entrar", { p_codigo: codigo, p_persona: p.id, p_pin: v }); } catch (e) { r = { error: e.message }; }
    ocupado = false; if (r?.token) { dejar(); yo = r; poner("cc_equipo_" + codigo, yo); trabajar(); return; }
    v = ""; dibujar(); pts.classList.add("mal"); $(".mal-t", raiz).textContent = r?.error || "No pudimos entrar. Intenta de nuevo.";
  };
  const teclas = (e) => { if (/^\d$/.test(e.key)) tocar(e.key); else if (e.key === "Backspace") tocar("borrar"); }, dejar = () => document.removeEventListener("keydown", teclas);
  document.addEventListener("keydown", teclas); $$("[data-n]", raiz).forEach(b => b.onclick = () => tocar(b.dataset.n));
}
function salir(mensaje) { clearInterval(reloj); poner("cc_equipo_" + codigo, null); yo = null; pedidos = carta = caja = toma = null; if (ven.open) ven.close(); entrada(typeof mensaje === "string" ? mensaje : ""); }

/* ---------- Trabajo ---------- */
async function trabajar() {
  raiz.innerHTML = `<div class="app"><header class="arriba"><span><b>${esc(negocio?.nombre || "")}</b><small>${esc(yo.nombre)}</small></span><button type="button" class="link" id="salir">Salir</button></header><div id="v"><p class="nada">Cargando…</p></div></div><div id="toma" hidden></div><nav class="tabs" aria-label="Secciones">${[["pedidos", "Pedidos"], ["nuevo", "Nuevo"], ...(yo.rol === "caja" ? [["caja", "Caja"]] : [])].map(([id, t]) => `<button type="button" data-v="${id}">${t}</button>`).join("")}</nav>`;
  $("#salir").onclick = async () => { const t = yo.token; salir(); await supabase.rpc("contaclub_equipo_salir", { p_token: t }); };
  $$("[data-v]").forEach(b => b.onclick = () => ver(b.dataset.v));
  toma = crearPedido($("#toma"), { cobra: yo.rol === "caja", cobraMesa: true, debe: (m) => (pedidos || []).filter(p => p.mesa === m.nombre && !p.pagado).reduce((s, p) => s + Number(p.total || 0), 0), enviar, alTerminar: () => ver("pedidos") });
  ver("pedidos"); clearInterval(reloj);
  reloj = setInterval(() => { if (!document.hidden) traer(); }, 10000);
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && yo && pedidos) traer(); });
async function ver(v) {
  vista = v; scrollTo(0, 0); $$("[data-v]").forEach(b => b.dataset.v === v ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
  pintar();
  try {
    if (v === "pedidos") await traer(true);
    if (v === "nuevo") { carta = await mia("contaclub_equipo_carta"); toma?.datos(carta); }
    if (v === "caja") { caja = await mia("contaclub_caja_ver", { p_negocio: null }); if (vista === v) pintar(); }
  } catch (e) { if (!e.fuera) { aviso(e.message); if (v === "nuevo") toma?.error(e.message); const n = $(".nada"); if (n && vista === v) n.textContent = e.message; } }
}
async function traer(conError) {
  let l; try { l = await mia("contaclub_equipo_pedidos"); } catch (e) { if (conError) throw e; return; }
  if (!yo) return;
  const antes = pedidos && new Set(pedidos.map(p => p.id)); nuevos = new Set(antes ? l.filter(p => !antes.has(p.id) && p.atendio !== yo.nombre).map(p => p.id) : []);
  const igual = JSON.stringify(l) === JSON.stringify(pedidos); pedidos = l; contar(); if (!igual) toma?.mesas();
  if (nuevos.size) { const p = l.find(x => nuevos.has(x.id)); aviso(`Pedido nuevo: ${p.mesa || p.cliente}`); navigator.vibrate?.([120, 60, 120]); }
  if (vista === "pedidos" && (!igual || $(".nada"))) pintar();
}
function contar() { const b = $('[data-v="pedidos"]'), n = (pedidos || []).filter(p => p.estado !== "entregado").length; if (b) b.innerHTML = `Pedidos${n ? `<em>${n}</em>` : ""}`; }
function pintar() {
  const v = $("#v"); if (!v) return; const nuevo = vista === "nuevo";
  $(".app").hidden = nuevo; $("#toma").hidden = !nuevo; if (nuevo) return;
  v.innerHTML = VISTAS[vista](); LISTO[vista]?.(v);
}
const hora = (f) => new Date(f).toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit" });

const VISTAS = {
  pedidos() {
    if (!pedidos) return `<h1>Pedidos</h1><p class="nada">Cargando…</p>`;
    // Los de una misma mesa van juntos: se cobran de una vez.
    const g = new Map(); pedidos.forEach(p => { const k = p.sesion || p.id; g.set(k, [...(g.get(k) || []), p]); });
    return `<h1>Pedidos de hoy</h1>${g.size ? `<div class="peds">${[...g.values()].map(l => {
      const p = l[0], debe = l.filter(x => !x.pagado), falta = l.filter(x => x.estado !== "entregado"), suma = (debe.length ? debe : l).reduce((s, x) => s + Number(x.total || 0), 0), ids = (a) => a.map(x => x.id).join(",");
      return `<article class="ped ${l.some(x => nuevos.has(x.id)) ? "es-nuevo" : ""}"><header><h2>${esc(p.mesa || p.cliente || "Pedido")}</h2><time>${hora(p.hora)}</time></header>
        <ul>${l.flatMap(x => (x.items || []).map(i => `<li class="${x.estado === "entregado" ? "listo" : ""}"><b>${esc(i.cantidad)}</b><span>${esc(i.nombre)}${i.modificadores?.length ? `<small>${esc(i.modificadores.map(m => m.opcion).join(", "))}</small>` : ""}</span></li>`)).join("")}</ul>
        ${l.filter(x => x.nota).map(x => `<p class="ped__nota">${esc(x.nota)}</p>`).join("")}${p.direccion ? `<p class="ped__nota">Domicilio: ${esc(p.direccion)}</p>` : ""}
        <div class="ped__pie"><strong>${COP(suma)}</strong><span class="${debe.length ? "" : "ya"}">${debe.length ? "Por cobrar" : "Pagado"}</span></div>
        <div class="ped__btn">${falta.length ? `<button type="button" class="btn ${debe.length && yo.rol === "caja" ? "" : "btn--v"}" data-entregar="${ids(falta)}">Entregado</button>` : ""}${debe.length && yo.rol === "caja" ? `<button type="button" class="btn btn--n" data-cobrar="${ids(debe)}">Cobrar</button>` : ""}</div>${debe.length && falta.length ? `<button type="button" class="link" data-cancelar="${ids(debe.filter(x => x.estado !== "entregado"))}">Cancelar pedido</button>` : ""}</article>`;
    }).join("")}</div>` : `<p class="nada">No hay pedidos pendientes. Los que lleguen por el código QR también aparecen aquí.</p>`}`;
  },
  caja() {
    if (!caja) return `<h1>Caja</h1><p class="nada">Cargando…</p>`;
    const a = caja.abierta;
    return `<h1>Caja</h1><section class="cj">${a ? `<h2>La caja está abierta</h2><p>La abrió ${esc(a.por)} a las ${hora(a.desde)} con ${COP(a.base)}.</p><div><button type="button" class="btn btn--n" data-cj="cerrar">Cerrar caja</button><button type="button" class="btn" data-cj="sacar">Sacar plata</button></div>` : `<h2>La caja está cerrada</h2><p>Cuenta el efectivo que hay para dar vueltas y ábrela.</p><div><button type="button" class="btn btn--n" data-cj="abrir">Abrir caja</button></div>`}</section>`;
  },
};
const LISTO = {
  pedidos(v) {
    const al = (s, fn) => $$(s, v).forEach(b => b.onclick = () => fn(Object.values(b.dataset)[0].split(","), b));
    al("[data-entregar]", (ids, b) => hacer(b, async () => { for (const id of ids) await mia("contaclub_equipo_estado", { p_pedido: id, p_estado: "entregado" }); await traer(true); }));
    al("[data-cobrar]", (ids) => cobrar(pedidos.filter(p => ids.includes(p.id)).reduce((s, p) => s + Number(p.total || 0), 0), async (m) => { await mia("contaclub_equipo_cobrar", { p_pedidos: ids, p_metodo: m }); aviso("Cobrado"); await traer(true); }));
    al("[data-cancelar]", (ids) => ventana(`<h2>¿Cancelar este pedido?</h2><p>Se quita de la lista y no cuenta como venta.</p>`, "Sí, cancelar", async () => { for (const id of ids) await mia("contaclub_equipo_estado", { p_pedido: id, p_estado: "cancelado" }); await traer(true); }, "Volver"));
  },
  caja(v) { $$("[data-cj]", v).forEach(b => b.onclick = () => CAJA[b.dataset.cj]()); },
};
async function hacer(b, fn) { if (b.disabled) return; b.disabled = true; try { await fn(); } catch (e) { if (!e.fuera) aviso(e.message); } if (b.isConnected) b.disabled = false; }

/* ---------- Ventanas ---------- */
ven.addEventListener("click", (e) => { if (e.target === ven || e.target.closest("[data-cerrar]")) ven.close(); });
ven.addEventListener("input", (e) => { if (e.target.matches("[data-plata]")) e.target.value = e.target.value === "" ? "" : numero(e.target.value).toLocaleString("es-CO"); });
/** Con boton vacío no hay botón principal: la ventana trae los suyos. */
function ventana(html, boton, guardar, no = "Cancelar") {
  ven.innerHTML = `<form novalidate>${html}<p class="mal" role="alert" hidden></p><div class="pies">${no ? `<button type="button" class="btn" data-cerrar>${no}</button>` : ""}${boton ? `<button class="btn btn--n">${boton}</button>` : ""}</div></form>`;
  const f = $("form", ven), mal = $(".mal", f); let ocupado = false;
  f.enviar = async (fn) => { if (ocupado) return; ocupado = true; mal.hidden = true; $$("button", f).forEach(b => { b.disabled = true; }); try { if (await fn(f) !== false) ven.close(); } catch (e) { if (!e.fuera) { mal.textContent = e.message; mal.hidden = false; } } ocupado = false; $$("button", f).forEach(b => { b.disabled = false; }); };
  f.onsubmit = (e) => { e.preventDefault(); if (boton) f.enviar(guardar); }; if (!ven.open) ven.showModal(); return f;
}
function cobrar(cuanto, fn) {
  const f = ventana(`<h2>¿Cómo pagó?</h2><div class="total"><span>Total</span><strong>${COP(cuanto)}</strong></div><div class="pies"><button type="button" class="btn btn--n" data-m="efectivo">Efectivo</button><button type="button" class="btn btn--v" data-m="transferencia">Transferencia</button></div>`, "", null);
  $$("[data-m]", f).forEach(b => b.onclick = () => f.enviar(() => fn(b.dataset.m)));
}
async function enviar(x) {
  const verCarta = () => mia("contaclub_equipo_carta").then(c => { carta = c; toma?.datos(c); }).catch(() => {});
  const r = await mia("contaclub_equipo_pedir", { p_items: x.items.map(i => ({ id: i.id, cantidad: i.cantidad, opciones: i.opciones, ...(i.variante ? { variante: i.variante } : {}) })), p_nota: x.nota, p_mesa: x.mesa?.id || null, p_cliente: x.cliente, p_metodo: x.metodo }).catch(e => { if (!e.fuera) verCarta(); throw e; });
  traer(); verCarta();   // lo que queda ya cambió
  return r;
}
const plata = (n, t) => `<label class="campo"><span>${t}</span><input name="${n}" data-plata inputmode="numeric" autocomplete="off"></label>`;
const CAJA = {
  abrir: () => ventana(`<h2>Abrir caja</h2>${plata("base", "¿Con cuánto efectivo empiezas?")}`, "Abrir caja", async (f) => { await mia("contaclub_caja_abrir", { p_negocio: null, p_base: numero(f.base.value) }); ver("caja"); }),
  sacar: () => ventana(`<h2>Sacar plata</h2>${plata("monto", "¿Cuánto?")}<label class="campo"><span>¿Para qué?</span><input name="motivo" maxlength="80" autocomplete="off" placeholder="Hielo, domiciliario"></label>`, "Guardar", async (f) => { if (!numero(f.monto.value)) throw new Error("Escribe cuánto sacaste."); if (!f.motivo.value.trim()) throw new Error("Escribe para qué fue."); await mia("contaclub_caja_sacar", { p_negocio: null, p_monto: numero(f.monto.value), p_motivo: f.motivo.value }); aviso("Anotado"); }),
  cerrar: () => ventana(`<h2>Cerrar caja</h2><p>Cuenta todo el efectivo, también lo que había al empezar.</p>${plata("contado", "¿Cuánto contaste?")}<label class="campo"><span>Nota (opcional)</span><input name="nota" maxlength="160" autocomplete="off"></label>`, "Cerrar caja", async (f) => {
    if (f.contado.value === "") throw new Error("Escribe cuánto contaste.");
    const c = await mia("contaclub_caja_cerrar", { p_negocio: null, p_contado: numero(f.contado.value), p_nota: f.nota.value }), x = c.contado - c.esperado; ver("caja");
    ventana(`<div class="res"><p style="margin:0">${x === 0 ? "La caja" : x < 0 ? "Faltaron" : "Sobraron"}</p><strong>${x === 0 ? "Cuadró" : COP(Math.abs(x))}</strong><p>Debía haber ${COP(c.esperado)} y contaste ${COP(c.contado)}.</p></div>`, "Listo", () => {}, ""); return false;
  }),
};

if (yo) { // ya tenía el turno abierto: entra directo y, si terminó, vuelve al PIN
  rpc("contaclub_equipo_entrada", { p_codigo: codigo }).then(n => { negocio = n; if (!n) { salir(); return; } trabajar(); }).catch(() => trabajar());
} else entrada();
