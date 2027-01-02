/* ============================================================
   ContaClub — tomar un pedido. La misma pantalla para el dueño (panel.js la
   abre en una ventana) y para el equipo (equipo.js la pone en "Nuevo"). Acá no
   se consulta ni se guarda nada: recibe la carta y las mesas, y entrega el
   pedido armado a cfg.enviar(), que lo guarda donde corresponda.

   datos: { tipo, productos: [{ id, nombre, precio, categoria, foto, quedan }],
            grupos: [{ id, nombre, unica, productos: [id], opciones: [{ id, nombre, precio }] }],
            mesas: [{ id, nombre }] }
   cfg:   { cobra, cobraMesa, whatsapp, debe(mesa) => pesos por cobrar,
            enviar(pedido) => { total }, alTerminar(), cerrar() }
   ============================================================ */
import { tipoNegocio } from 'https://elclubdelagente.com/negocio-tipos.js?v=3';
import { variantesDe, elegirVariante, nombreVariante } from 'https://elclubdelagente.com/variantes.js?v=1';

const $ = (s, r) => r.querySelector(s), $$ = (s, r) => [...r.querySelectorAll(s)];
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const COP = (n) => "$" + Math.round(Number(n) || 0).toLocaleString("es-CO"), numero = (t) => Number(String(t ?? "").replace(/\D/g, "")) || 0;
const sinTilde = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d.map(x => `<path d="${x}"/>`).join("")}</svg>`;
const X = svg(["M18 6 6 18", "m6 6 12 12"]), LUPA = svg(["M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Z", "m20 20-4-4"]), CHULO = svg(["m5 12.5 4.5 4.5L19 7.5"]);
// Para lo que no tiene foto: un dibujo según la categoría o el nombre.
const DIBUJOS = [
  [/cervez|michelad/, svg(["M17 11h1a3 3 0 0 1 0 6h-1", "M9 12v6", "M13 12v6", "M14 7.5c-1 0-1.44.5-3 .5s-2-.5-3-.5-1.72.5-2.5.5a2.5 2.5 0 0 1 0-5c.78 0 1.57.5 2.5.5S9.44 2 11 2s2 1.5 3 1.5 1.72-.5 2.5-.5a2.5 2.5 0 0 1 0 5c-.78 0-1.5-.5-2.5-.5Z", "M5 8v12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V8"])],
  [/coctel|licor|trago|vino|\bron\b|whisk|tequila|aguardiente|ginebra/, svg(["M8 22h8", "M12 11v11", "m19 3-7 8-7-8Z"])],
  [/bebida|jugo|gaseosa|limonada|agua|cafe|\bte\b|malteada|batido|refresco/, svg(["m6 8 1.75 12.28a2 2 0 0 0 2 1.72h4.54a2 2 0 0 0 2-1.72L18 8", "M5 8h14", "M7 15a6.47 6.47 0 0 1 5 0 6.47 6.47 0 0 0 5 0", "m12 8 1-6h2"])],
  [/postre|helad|torta|pastel|dulce|brownie|galleta/, svg(["M16 13H3", "M16 17H3", "m7.2 7.9-3.388 2.5A2 2 0 0 0 3 12.01V20a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-8.654c0-2-2.44-6.026-6.44-8.026a1 1 0 0 0-1.082.057L10.4 5.6"])],
];
// Para lo que no se come.
const BOLSA = svg(["M5 8h14l1 11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2L5 8z", "M8.5 10.5V7a3.5 3.5 0 0 1 7 0v3.500"]);
const PLATO = svg(["M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2", "M7 2v20", "M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"]);
const esFoto = (u) => /^https?:\/\//i.test(u || "");

export function crearPedido(host, cfg) {
  let d = null, mesa = "", cat = "", buscar = "", cuenta = [], nota = "", cliente = "", wa = "", abierto = { nota: false, cliente: false }, fin = null, reloj;
  host.classList.add("pos");
  host.innerHTML = `<div class="pos__izq"><header class="pos__cab">${cfg.cerrar ? `<button type="button" class="pos__x" data-a="cerrar" aria-label="Cerrar">${X}</button>` : ""}<h1>Nuevo pedido</h1><label class="pos__buscar">${LUPA}<input type="search" autocomplete="off" aria-label="Buscar"></label></header>
      <div class="pos__mesas" role="group" aria-label="¿Para dónde es?" hidden></div><div class="pos__cats" role="group" aria-label="Categorías" hidden></div><div class="pos__prods"><p class="pos__nada">Cargando…</p></div></div>
    <button type="button" class="pos__barra" data-a="ver" hidden></button><div class="pos__velo" data-a="tapar"></div>
    <aside class="pos__cuenta" aria-label="Pedido"></aside><dialog class="pos__ven"></dialog><p class="pos__aviso" role="status" aria-live="polite"></p>`;
  const ven = $(".pos__ven", host), input = $("input", host), lado = $(".pos__cuenta", host), prods = $(".pos__prods", host);

  // Una tienda o una barbería no hablan de pedidos, sino de ventas.
  const venta = () => ["comercio", "servicio"].includes(tipoNegocio(d?.tipo).familia);
  const total = () => cuenta.reduce((s, x) => s + x.precio * x.n, 0), cuantos = () => cuenta.reduce((s, x) => s + x.n, 0);
  const lleva = (id) => cuenta.filter(x => x.id === id).reduce((s, x) => s + x.n, 0);
  const cabe = (p) => p.quedan === null || lleva(p.id) < p.quedan;
  const gruposDe = (p) => d.grupos.filter(g => g.productos.includes(p.id) && g.opciones.length);
  const voz = () => tipoNegocio(d?.tipo).voz, laMesa = () => d.mesas.find(m => m.id === mesa);
  const cats = () => [...new Set(d.productos.map(p => p.categoria || ""))], color = (c) => cats().indexOf(c || "") % 6;
  function avisar(t) { const a = $(".pos__aviso", host); (ven.open ? ven : host).append(a); a.textContent = t; a.classList.add("on"); clearTimeout(reloj); reloj = setTimeout(() => a.classList.remove("on"), 2600); }

  /* ---------- Dibujar ---------- */
  function pintarMesas() {
    const m = $(".pos__mesas", host); m.hidden = !d.mesas.length; if (m.hidden) return;
    const x = m.scrollLeft, y = m.scrollTop;
    m.innerHTML = [{ id: "", nombre: "Mostrador" }, ...d.mesas].map(t => { const debe = t.id ? cfg.debe?.(t) || 0 : 0; return `<button type="button" data-mesa="${esc(t.id)}" aria-pressed="${mesa === t.id}" class="${debe ? "debe" : ""}"><b>${esc(t.nombre)}</b><small>${!t.id ? "Para llevar" : debe ? COP(debe) : "Libre"}</small></button>`; }).join("");
    m.scrollLeft = x; m.scrollTop = y;
  }
  function pintarCats() {
    const c = $(".pos__cats", host), l = cats().filter(Boolean); c.hidden = l.length < 2; if (c.hidden) return;
    const x = c.scrollLeft; c.innerHTML = [["", "Todo"], ...l.map(n => [n, n])].map(([v, t]) => `<button type="button" data-cat="${esc(v)}" ${v ? `data-c="${color(v)}"` : ""} aria-pressed="${!buscar && cat === v}">${esc(t)}</button>`).join(""); c.scrollLeft = x;
  }
  const dibujo = (p) => { const t = sinTilde(`${p.categoria || ""} ${p.nombre}`); return (DIBUJOS.find(([r]) => r.test(t)) || [])[1] || (tipoNegocio(d.tipo).familia === "comida" || !d.tipo ? PLATO : `<span>${esc(p.nombre[0] || "")}</span>`); };
  function tarjeta(p, conFotos) {
    const n = lleva(p.id), agotado = p.quedan !== null && p.quedan <= 0;
    return `<div class="pos__p ${n ? "va" : ""}" data-c="${color(p.categoria)}"><button type="button" data-p="${esc(p.id)}" ${agotado ? "disabled" : ""}>${conFotos ? `<i>${esFoto(p.foto) ? `<img src="${esc(p.foto)}" alt="" loading="lazy">` : dibujo(p)}</i>` : ""}<span class="pos__n">${esc(p.nombre)}</span><strong>${COP(p.precio)}</strong>${agotado ? `<em>Agotado</em>` : p.quedan !== null && p.quedan <= 10 ? `<em>${p.quedan === 1 ? "Queda 1" : `Quedan ${p.quedan}`}</em>` : ""}</button>${n ? `<div class="pos__lleva"><button type="button" data-quita="${esc(p.id)}" aria-label="Quitar uno de ${esc(p.nombre)}">−</button><b>${n}</b></div>` : ""}</div>`;
  }
  function pintarProds() {
    const q = sinTilde(buscar.trim()), conFotos = d.productos.some(p => esFoto(p.foto));
    const l = d.productos.filter(p => q ? sinTilde(`${p.nombre} ${p.categoria || ""}`).includes(q) : !cat || p.categoria === cat), grupos = q ? [[`Resultados`, l]] : cats().map(c => [c, l.filter(p => (p.categoria || "") === c)]).filter(([, x]) => x.length);
    prods.classList.toggle("sin-fotos", !conFotos);
    prods.innerHTML = l.length ? grupos.map(([c, x]) => `<section>${grupos.length > 1 || q ? `<h2>${esc(c || "Otros")}</h2>` : ""}<div class="pos__grid">${x.map(p => tarjeta(p, conFotos)).join("")}</div></section>`).join("") : `<p class="pos__nada">${d.productos.length ? `No hay ${esc(voz().cosas)} con ese nombre.` : `Todavía no hay ${esc(voz().cosas)} en la carta.`}</p>`;
  }
  // Solo cambia la tarjeta tocada: redibujar todo haría parpadear las fotos.
  function pintarUna(id) {
    const p = d.productos.find(x => x.id === id), conFotos = !prods.classList.contains("sin-fotos");
    $$("[data-p]", prods).filter(b => b.dataset.p === id).forEach(b => { const v = b.parentElement, t = document.createElement("template"), foco = v.contains(document.activeElement); t.innerHTML = tarjeta(p, conFotos); const nueva = t.content.firstElementChild, i = $("i", v); if (i) $("i", nueva).replaceWith(i); v.replaceWith(nueva); if (foco) $("[data-p]", nueva).focus({ preventScroll: true }); });
  }
  function pintarCuenta() {
    const n = cuantos(), m = d && laMesa(), debe = m ? cfg.debe?.(m) || 0 : 0, barra = $(".pos__barra", host), y = $(".pos__lin", lado)?.scrollTop || 0, foco = document.activeElement, campo = lado.contains(foco) && foco.name, pos = campo && foco.selectionStart;
    barra.hidden = !n || !!fin; barra.innerHTML = `<span><b>${n}</b>${venta() ? "Ver venta" : "Ver pedido"}</span><strong>${COP(total())}</strong>`; host.classList.toggle("con-cuenta", !!n);
    if (fin) { lado.innerHTML = `<div class="pos__fin"><i>${CHULO}</i><h2>${esc(fin.titulo)}</h2>${fin.vueltas > 0 ? `<p>Entrega de vueltas</p><strong>${COP(fin.vueltas)}</strong>` : `<p>${esc(fin.texto)}</p>`}<button type="button" class="pos__b pos__b--n" data-a="otro">${venta() ? "Hacer otra venta" : "Tomar otro pedido"}</button><button type="button" class="pos__b" data-a="terminar">${venta() ? "Ver ventas" : "Ver pedidos"}</button></div>`; return; }
    const extra = (k, t, campos) => abierto[k] ? campos : `<button type="button" class="pos__mas" data-abre="${k}">+ ${t}</button>`;
    lado.innerHTML = `<header><div><h2>${m ? esc(m.nombre) : d?.mesas.length ? "Mostrador" : venta() ? "Venta" : "Pedido"}</h2>${debe ? `<p>Ya debe ${COP(debe)}</p>` : ""}</div>${n ? `<button type="button" class="pos__link" data-a="vaciar">Vaciar</button>` : ""}<button type="button" class="pos__x pos__baja" data-a="tapar" aria-label="Seguir agregando">${X}</button></header>
      ${n ? `<ul class="pos__lin">${cuenta.map((x, i) => `<li data-c="${x.c}"><div><b>${esc(x.nombre)}</b>${x.det ? `<small>${esc(x.det)}</small>` : ""}<small>${COP(x.precio)}${x.n > 1 ? " c/u" : ""}</small></div><div class="pos__mm"><button type="button" data-menos="${i}" aria-label="Quitar uno de ${esc(x.nombre)}">−</button><output>${x.n}</output><button type="button" data-mas="${i}" aria-label="Agregar uno de ${esc(x.nombre)}">+</button></div><strong>${COP(x.precio * x.n)}</strong></li>`).join("")}</ul>
        <div class="pos__extras">${extra("nota", "Nota", `<label><span>Nota</span><input name="nota" maxlength="200" autocomplete="off" placeholder="${venta() ? "Para regalo" : "Sin cebolla"}" value="${esc(nota)}"></label>`)}${extra("cliente", "Cliente", `<label><span>Nombre del cliente</span><input name="cliente" maxlength="60" autocomplete="off" value="${esc(cliente)}"></label>${cfg.whatsapp ? `<label><span>WhatsApp, para sus sellos</span><input name="wa" type="tel" inputmode="numeric" maxlength="16" autocomplete="off" value="${esc(wa)}"></label>` : ""}`)}</div>`
      : `<div class="pos__vacia">${voz().cosa === "servicio" || voz().carta === "Catálogo" ? BOLSA : PLATO}<p>Toca ${voz().cosa === "servicio" ? "un servicio" : "un producto"} para agregarlo</p></div>`}
      <footer><div class="pos__total"><span>Total</span><strong>${COP(total())}</strong></div>${!cfg.cobra || m ? `<button type="button" class="pos__b pos__b--n" data-a="enviar" ${n ? "" : "disabled"}>${m ? `Enviar a ${esc(m.nombre)}` : "Enviar pedido"}</button>${cfg.cobra && cfg.cobraMesa && n ? `<button type="button" class="pos__b" data-a="cobrar">Ya pagó, cobrar</button>` : ""}` : `<button type="button" class="pos__b pos__b--n" data-a="cobrar" ${n ? "" : "disabled"}>Cobrar</button>${n ? `<button type="button" class="pos__b" data-a="enviar">Enviar y cobrar después</button>` : ""}`}</footer>`;
    const u = $(".pos__lin", lado); if (u) u.scrollTop = y;
    const c = campo && $(`[name=${campo}]`, lado); if (c) { c.focus({ preventScroll: true }); c.setSelectionRange(pos, pos); }
  }
  function pintar() { if (!d) return; input.placeholder = `Buscar ${voz().cosas}`; pintarMesas(); pintarCats(); pintarProds(); pintarCuenta(); }

  /* ---------- Armar la cuenta ---------- */
  const llevaVar = (id) => cuenta.filter(x => x.variante === id).reduce((s, x) => s + x.n, 0);
  function sumar(p, ops = [], n = 1, va = null) {
    const clave = p.id + (va?.id || "") + ops.map(o => o.id).join(), ya = cuenta.find(x => x.clave === clave);
    if (ya) ya.n += n; else cuenta.push({ clave, id: p.id, c: color(p.categoria), nombre: p.nombre, precio: Number(p.precio) + ops.reduce((s, o) => s + Number(o.precio || 0), 0), n, variante: va?.id, opciones: ops.map(o => o.id), det: [va && nombreVariante(va), ...ops.map(o => o.nombre)].filter(Boolean).join(", ") });
    fin = null; pintarUna(p.id); pintarCuenta(); const u = $(".pos__lin", lado); if (u && !ya) u.scrollTop = u.scrollHeight; $(".pos__barra", host).animate?.([{ transform: "scale(1.03)" }, { transform: "none" }], 180);
  }
  function restar(i) { const x = cuenta[i]; x.n--; if (!x.n) cuenta.splice(i, 1); pintarUna(x.id); pintarCuenta(); if (!cuenta.length) host.classList.remove("es-abierta"); }
  function tocar(p) {
    if (!cabe(p)) { avisar(`Solo quedan ${p.quedan}`); return; }
    const gs = gruposDe(p), vs = variantesDe(p); if (!gs.length && !vs) { sumar(p); return; }
    let n = 1;
    ven.innerHTML = `<form novalidate>${esFoto(p.foto) ? `<img class="pos__foto" src="${esc(p.foto)}" alt="">` : ""}<h2>${esc(p.nombre)}</h2><p class="pos__pre">${COP(p.precio)}</p><div data-va-aqui></div>${gs.map((g, i) => `<fieldset><legend>${esc(g.nombre)} <small>${g.unica ? "Elige una" : "Opcional"}</small></legend><div class="pos__ops">${g.opciones.map(o => `<label><input type="${g.unica ? "radio" : "checkbox"}" name="g${i}" value="${esc(o.id)}"><span>${esc(o.nombre)}${Number(o.precio) ? `<small>+ ${COP(o.precio)}</small>` : ""}</span></label>`).join("")}</div></fieldset>`).join("")}
      <p class="pos__mal" role="alert" hidden></p><div class="pos__pies"><div class="pos__mm"><button type="button" data-d="-1" aria-label="Uno menos">−</button><output>1</output><button type="button" data-d="1" aria-label="Uno más">+</button></div><button class="pos__b pos__b--n"></button></div></form>`;
    const f = $("form", ven), elegidas = () => $$("input:checked", f).map(x => gs.flatMap(g => g.opciones).find(o => o.id === x.value));
    const va = vs && elegirVariante($("[data-va-aqui]", f), vs, { lleva: llevaVar, alCambiar: () => { $(".pos__mal", f).hidden = true; n = Math.max(1, Math.min(n, va.libres() || 1)); cuanto(); } });
    const mal = (t) => { const m = $(".pos__mal", f); m.textContent = t; m.hidden = false; m.scrollIntoView({ block: "nearest" }); };
    const cuanto = () => { $("output", f).textContent = n; $(".pos__b", f).textContent = `Agregar ${COP((Number(p.precio) + elegidas().reduce((s, o) => s + Number(o.precio || 0), 0)) * n)}`; };
    f.onchange = () => { $(".pos__mal", f).hidden = true; cuanto(); };
    $$("[data-d]", f).forEach(b => b.onclick = () => { const v = n + Number(b.dataset.d); if (v < 1) return; if (va) { if (!va.elegida()) { mal(`Primero elige ${va.falta()}`); return; } if (v > va.libres()) { avisar(va.libres() === 1 ? "Solo queda 1" : `Solo quedan ${va.libres()}`); return; } } else if (p.quedan !== null && lleva(p.id) + v > p.quedan) { avisar(`Solo quedan ${p.quedan}`); return; } n = v; cuanto(); });
    f.onsubmit = (e) => { e.preventDefault(); if (va && !va.elegida()) { mal(`Elige ${va.falta()}`); return; } const falta = gs.find((g, i) => g.unica && !$(`[name=g${i}]:checked`, f)); if (falta) { mal(`Falta elegir: ${falta.nombre}`); return; } const ops = elegidas(), cual = va?.elegida(); ven.close(); sumar(p, ops, n, cual); };
    cuanto(); ven.showModal();
  }

  /* ---------- Cobrar y enviar ---------- */
  function cobrar() {
    const t = total(); let metodo = "efectivo";
    const billetes = [...new Set([t, ...[10000, 20000, 50000, 100000].map(b => Math.ceil(t / b) * b)])].sort((a, b) => a - b).slice(0, 4);
    ven.innerHTML = `<form novalidate><h2>Cobrar</h2><p class="pos__grande">${COP(t)}</p><div class="pos__met" role="group" aria-label="¿Cómo paga?"><button type="button" data-m="efectivo">Efectivo</button><button type="button" data-m="transferencia">Transferencia</button></div>
      <div class="pos__efe"><p>¿Con cuánto paga?</p><div class="pos__bill">${billetes.map(b => `<button type="button" data-b="${b}">${b === t ? "Exacto" : COP(b)}</button>`).join("")}</div><label><span>Otra cantidad</span><input name="con" inputmode="numeric" autocomplete="off"></label><p class="pos__vueltas" role="status"></p></div>
      <p class="pos__mal" role="alert" hidden></p><div class="pos__pies"><button type="button" class="pos__b" data-a="no">Volver</button><button class="pos__b pos__b--n">Confirmar pago</button></div></form>`;
    const f = $("form", ven), con = f.con, mal = $(".pos__mal", f);
    const ver = () => {
      const r = numero(con.value), v = r - t; $$("[data-m]", f).forEach(b => b.setAttribute("aria-pressed", b.dataset.m === metodo)); $(".pos__efe", f).hidden = metodo !== "efectivo"; $$("[data-b]", f).forEach(b => b.setAttribute("aria-pressed", Number(b.dataset.b) === r));
      const p = $(".pos__vueltas", f); p.className = `pos__vueltas ${r && v < 0 ? "falta" : ""}`; p.innerHTML = !r ? "" : v < 0 ? `Faltan <b>${COP(-v)}</b>` : v ? `Vueltas <b>${COP(v)}</b>` : "Pago exacto";
    };
    $$("[data-m]", f).forEach(b => b.onclick = () => { metodo = b.dataset.m; mal.hidden = true; ver(); });
    $$("[data-b]", f).forEach(b => b.onclick = () => { con.value = Number(b.dataset.b).toLocaleString("es-CO"); mal.hidden = true; ver(); });
    con.oninput = () => { con.value = con.value ? numero(con.value).toLocaleString("es-CO") : ""; mal.hidden = true; ver(); };
    $("[data-a=no]", f).onclick = (e) => { e.stopPropagation(); ven.close(); };
    f.onsubmit = (e) => { e.preventDefault(); const r = numero(con.value); if (metodo === "efectivo" && r && r < t) { mal.textContent = `Faltan ${COP(t - r)} para completar el pago.`; mal.hidden = false; return; } mandar(metodo, $(".pos__b--n", f), (m) => { mal.textContent = m; mal.hidden = false; }, metodo === "efectivo" ? r : 0); };
    ver(); ven.showModal();
  }
  let ocupado = false;
  async function mandar(metodo, boton, conError, recibido = 0) {
    if (ocupado || !cuenta.length) return; ocupado = true; const texto = boton.textContent; boton.disabled = true; boton.textContent = "Guardando…";
    const m = laMesa(), t = total();
    try {
      const r = await cfg.enviar({ items: cuenta.map(x => ({ id: x.id, nombre: x.nombre, precio: x.precio, cantidad: x.n, opciones: x.opciones, variante: x.variante })), total: t, nota: nota.trim() || null, cliente: cliente.trim() || null, whatsapp: wa.replace(/\D/g, "") || null, mesa: m || null, metodo });
      const q = Number(r?.total ?? t);
      // Si cambió un precio mientras tanto, manda el total que guardó la base.
      fin = { titulo: metodo ? venta() ? "Venta cobrada" : "Pedido cobrado" : m ? `Enviado a ${m.nombre}` : "Pedido enviado", texto: q === t ? COP(q) : `El total quedó en ${COP(q)}. Un precio cambió.`, vueltas: recibido ? recibido - q : 0 };
      cuenta = []; nota = cliente = wa = mesa = cat = buscar = ""; input.value = ""; abierto = { nota: false, cliente: false }; if (ven.open) ven.close(); host.classList.add("es-abierta"); pintar(); $("[data-a=otro]", lado)?.focus();
    } catch (e) { if (!e.fuera) conError(e.message || "No se pudo guardar. Intenta de nuevo."); if (boton.isConnected) { boton.disabled = false; boton.textContent = texto; } }
    ocupado = false;
  }

  /* ---------- Toques ---------- */
  const HACER = {
    cerrar: () => cfg.cerrar(), ver: () => { host.classList.add("es-abierta"); $(".pos__baja", lado)?.focus(); }, cobrar,
    tapar: () => { if (ocupado) return; if (fin) { fin = null; pintarCuenta(); } host.classList.remove("es-abierta"); },
    enviar: (b) => mandar(null, b, avisar), vaciar: () => { const ids = [...new Set(cuenta.map(x => x.id))]; cuenta = []; ids.forEach(pintarUna); pintarCuenta(); host.classList.remove("es-abierta"); },
    otro: () => { fin = null; host.classList.remove("es-abierta"); pintarCuenta(); prods.scrollTop = 0; }, terminar: () => { fin = null; host.classList.remove("es-abierta"); pintarCuenta(); cfg.alTerminar?.(); },
  };
  host.addEventListener("click", (e) => {
    if (e.target === ven) { if (!ocupado) ven.close(); return; }
    const b = e.target.closest("button, .pos__velo"); if (!b || !d || ven.contains(b)) { if (b?.dataset.a === "cerrar") cfg.cerrar(); return; } const x = b.dataset;
    if (x.a) HACER[x.a]?.(b); else if (x.p) tocar(d.productos.find(p => p.id === x.p));
    else if (x.quita) restar(cuenta.findLastIndex(c => c.id === x.quita));
    else if (x.mesa !== undefined) { mesa = x.mesa; fin = null; pintarMesas(); pintarCuenta(); }
    else if (x.cat !== undefined) { cat = x.cat; buscar = input.value = ""; pintarCats(); pintarProds(); prods.scrollTop = 0; }
    else if (x.menos) restar(+x.menos); else if (x.mas) { const c = cuenta[+x.mas], p = d.productos.find(q => q.id === c.id), v = c.variante && variantesDe(p)?.find(y => y.id === c.variante); if (v && llevaVar(v.id) >= v.n) avisar(`Solo ${v.n === 1 ? "queda 1" : `quedan ${v.n}`} en ${nombreVariante(v)}`); else if (p && !cabe(p)) avisar(`Solo quedan ${p.quedan}`); else { c.n++; pintarUna(c.id); pintarCuenta(); } }
    else if (x.abre) { abierto[x.abre] = true; pintarCuenta(); $(`[name=${x.abre}]`, lado)?.focus(); }
  });
  input.addEventListener("input", () => { buscar = input.value; if (d) { pintarCats(); pintarProds(); prods.scrollTop = 0; } });
  lado.addEventListener("input", (e) => { const v = e.target.value; if (e.target.name === "nota") nota = v; if (e.target.name === "cliente") cliente = v; if (e.target.name === "wa") wa = v; });

  return {
    /** La carta al día. Lo que ya no se vende sale de la cuenta y los precios se ponen como están hoy. */
    datos(nuevo) {
      d = { tipo: nuevo.tipo, productos: nuevo.productos || [], grupos: nuevo.grupos || [], mesas: nuevo.mesas || [] };
      cuenta = cuenta.filter(x => { const p = d.productos.find(q => q.id === x.id); if (!p) return false; const ops = x.opciones.map(o => d.grupos.flatMap(g => g.opciones).find(y => y.id === o)); if (ops.some(o => !o)) return false; x.nombre = p.nombre; x.precio = Number(p.precio) + ops.reduce((s, o) => s + Number(o.precio || 0), 0); return true; });
      if (!laMesa()) mesa = ""; if (cat && !cats().includes(cat)) cat = ""; $(".pos__cab h1", host).textContent = venta() ? "Nueva venta" : "Nuevo pedido"; pintar();
    },
    mesa: (id) => { if (d.mesas.some(m => m.id === id)) { mesa = id; fin = null; pintar(); } },
    mesas: () => { if (d) { pintarMesas(); if (!lado.contains(document.activeElement)) pintarCuenta(); } },
    error(t) { if (!d) $(".pos__nada", prods).textContent = t; },
  };
}

/** En el panel se abre encima de todo. Si se cierra sin enviar, lo que llevaba sigue ahí. */
let ventana = null, pos = null, deQuien = null, opciones = null;
export function abrirPedido(o, mesa) {
  opciones = o;
  if (!ventana) { ventana = document.createElement("dialog"); ventana.className = "pos-ventana"; document.body.append(ventana); ventana.addEventListener("close", () => { document.documentElement.style.overflow = ""; if (history.state?.pedido) history.back(); }); addEventListener("popstate", () => { if (ventana.open) ventana.close(); }); }
  if (deQuien !== o.negocioId) { ventana.innerHTML = "<div></div>"; deQuien = o.negocioId; pos = crearPedido(ventana.firstElementChild, { cobra: true, whatsapp: true, debe: (m) => opciones.debe(m), enviar: (p) => opciones.enviar(p), cerrar: () => ventana.close(), alTerminar: () => { ventana.close(); opciones.alTerminar?.(); } }); }
  pos.datos(o); if (mesa) pos.mesa(mesa); document.documentElement.style.overflow = "hidden"; ventana.showModal(); history.pushState({ pedido: true }, "");
}
export const refrescarPedido = (o) => { if (ventana?.open && deQuien === o.negocioId) { opciones = o; pos.datos(o); } };
