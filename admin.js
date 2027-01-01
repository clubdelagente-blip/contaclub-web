/* ============================================================
   ContaClub — panel de administración (solo el equipo, rol "admin").
   Desde acá se maneja ContaClub como negocio: aprobar pagos, ver cuánto
   entra y sale cada mes, los negocios, los planes y la llave de cobro.
   Todo lo importante lo decide la base (supabase/01, 02 y 05); esto solo lo
   muestra y lo pide.

   De dónde sale la plata que entró:
   · contaclub_pagos: mensualidades e implementaciones aprobadas.
   · contaclub_cobros_mensuales: los planes que cobran por % de ventas,
     contados el día en que se marcan pagados.
   ============================================================ */
import { supabase, SUPABASE_URL } from 'https://elclubdelagente.com/supabase.js';
import { comprimirImagen } from 'https://elclubdelagente.com/imagen.js';
import { tipoNegocio } from 'https://elclubdelagente.com/negocio-tipos.js?v=1';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const COP = (n) => (n < 0 ? "−" : "") + "$" + Math.abs(Math.round(Number(n) || 0)).toLocaleString("es-CO");
const numero = (t) => Number(String(t ?? "").replace(/\D/g, "")) || 0;
const suma = (l, f) => l.reduce((s, x) => s + (Number(f(x)) || 0), 0);
const ico = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const I = { chulo: ico('<path d="M5 12.5l4.5 4.5L19 7.5"/>'), ir: ico('<path d="M9 6l6 6-6 6"/>'), antes: ico('<path d="M15 6l-6 6 6 6"/>'), mas: ico('<path d="M12 5v14M5 12h14"/>'), cerrar: ico('<path d="M6 6l12 12M18 6L6 18"/>'), buscar: ico('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.500 4.500"/>') };

// Fechas siempre en hora de Colombia, como texto AAAA-MM-DD.
const dia = (f = new Date()) => new Date(f).toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
const masDias = (f, n) => { const d = new Date(f + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const masMeses = (m, n) => { const [a, b] = m.split("-").map(Number), d = new Date(Date.UTC(a, b - 1 + n, 1)); return d.toISOString().slice(0, 7); };
const fecha = (f, o = { day: "numeric", month: "short", year: "numeric" }) => f ? new Date(String(f).slice(0, 10) + "T12:00:00Z").toLocaleDateString("es-CO", { ...o, timeZone: "UTC" }) : "";
const mesLargo = (m) => fecha(m + "-01", { month: "long", year: "numeric" }), mesCorto = (m) => fecha(m + "-01", { month: "short" }).replace(".", "");
const mayus = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const quieto = matchMedia("(prefers-reduced-motion: reduce)");

let planes = [], negocios = [], pagos = [], cobros = [], gastos = [], config = {}, visitas = new Map();
let conResumen = false, conGastos = false;   // false: falta correr supabase/05_admin.sql
let hoy = dia(), filtro = "todos", busca = "", mesVisto = hoy.slice(0, 7), ventana = 0;

/* ---------- Carga ---------- */
async function iniciar() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) { location.replace("login.html"); return; }
  const { data: perfil } = await supabase.from("perfiles").select("rol").eq("id", session.user.id).maybeSingle();
  if (perfil?.rol !== "admin") { location.replace("dashboard.html"); return; }
  addEventListener("hashchange", () => pintar(true));
  document.addEventListener("click", async (e) => { if (e.target.closest("[data-salir]")) { await supabase.auth.signOut(); location.href = "login.html"; } });
  document.addEventListener("input", (e) => { if (e.target.matches("[data-plata]")) { const v = numero(e.target.value); e.target.value = v ? v.toLocaleString("es-CO") : ""; } });
  // Al volver a la pestaña se ponen al día los datos, si no hay nada abierto.
  document.addEventListener("visibilitychange", () => { if (!document.hidden && !$("dialog[open]") && !$("#vista").contains(document.activeElement?.closest("input, select"))) refrescar(); });
  await cargar(); pintar();
}
async function cargar() {
  const cuenta = (t, s = "*") => supabase.from(t).select(s);
  const [n, p, pg, co, cf, vi, re, ga] = await Promise.all([
    cuenta("aliados", "id, user_id, nombre, whatsapp, imagen_url, carta_tipo_negocio, contaclub_plan_id, contaclub_activo, contaclub_pagado_hasta, contaclub_implementacion_pagada, contaclub_implementacion_pagada_en, contaclub_implementacion_comprobante_url").eq("contaclub_standalone", true).order("nombre"),
    cuenta("contaclub_planes").order("orden"), cuenta("contaclub_pagos").order("created_at", { ascending: false }),
    cuenta("contaclub_cobros_mensuales").order("mes", { ascending: false }), cuenta("contaclub_config").eq("id", true).maybeSingle(),
    supabase.rpc("contaclub_visitas_por_negocio"), supabase.rpc("contaclub_admin_resumen"), cuenta("contaclub_gastos").order("fecha", { ascending: false }),
  ]);
  const malo = [n, p, pg, co].find(r => r.error);
  if (malo) { console.error(malo.error); throw new Error("No pudimos cargar los datos. Revisa tu internet y recarga la página."); }
  hoy = dia();
  planes = p.data || []; pagos = pg.data || []; cobros = co.data || []; config = cf.data || {}; gastos = ga.data || [];
  conResumen = !re.error; conGastos = !ga.error;
  visitas = new Map((vi.data || []).map(v => [v.negocio_id, v]));
  const res = new Map((re.data || []).map(r => [r.negocio_id, r]));
  negocios = (n.data || []).map(x => ({ ...x, mas: res.get(x.id) || {}, plan: planes.find(y => y.id === x.contaclub_plan_id) || null }));
  negocios.forEach(x => { x.estado = estadoDe(x); });
}
async function refrescar() { try { await cargar(); pintar(); } catch (e) { aviso(e.message, true); } }

/* ---------- Qué le pasa a cada negocio ---------- */
const ESTADOS = { aprobar: ["Por aprobar", "n"], vencido: ["Vencido", "r"], porvencer: ["Vence pronto", "a"], sinpagar: ["Sin pagar", "g"], activo: ["Activo", "v"], pausado: ["Pausado", "g"] };
const pagosDe = (id) => pagos.filter(p => p.negocio_id === id), fijo = (n) => n.plan?.mensualidad != null;
// El nombre del archivo trae la hora en que se subió: así se sabe si el
// comprobante es nuevo o ya corresponde a un pago registrado.
function comprobanteNuevo(n) {
  const url = n.contaclub_implementacion_comprobante_url; if (!/^https:\/\//i.test(url || "")) return false;
  const subido = Number(url.match(/-(\d{13})-/)?.[1]) || 0;
  const ultimo = Math.max(0, ...pagosDe(n.id).map(p => +new Date(p.created_at)), +new Date(n.contaclub_implementacion_pagada_en || 0));
  if (ultimo) return subido > ultimo;
  return n.contaclub_activo === false || (!!n.plan && !fijo(n) && !n.contaclub_implementacion_pagada);
}
function estadoDe(n) {
  const vence = n.contaclub_pagado_hasta;
  if (comprobanteNuevo(n)) return "aprobar";
  if (n.contaclub_activo === false) return vence ? (vence < hoy ? "vencido" : "pausado") : "sinpagar";
  if (fijo(n) && vence) return vence < hoy ? "vencido" : vence <= masDias(hoy, 7) ? "porvencer" : "activo";
  return "activo";
}
const pill = (e) => `<span class="pill pill--${ESTADOS[e][1]}">${ESTADOS[e][0]}</span>`;
const precio = (p) => !p ? "Sin plan" : p.mensualidad != null ? COP(p.mensualidad) : `${Number((p.porcentaje_volumen * 100).toFixed(2)).toLocaleString("es-CO")}% de ventas`;
const faltaImpl = (n) => !n.contaclub_implementacion_pagada && Number(n.plan?.implementacion) > 0;
// Lo mismo que cobra contaclub_pago_manual: la implementación solo la primera vez.
const aPagar = (n) => fijo(n) ? Number(n.plan.mensualidad) + (!n.contaclub_pagado_hasta && faltaImpl(n) ? Number(n.plan.implementacion) : 0) : faltaImpl(n) ? Number(n.plan.implementacion) : 0;
const ventasMes = (n, m) => Number(n.mas.ventas?.[m]) || 0;
const cara = (n) => `<i class="cara">${/^https:\/\//i.test(n.imagen_url || "") ? `<img src="${esc(n.imagen_url)}" alt="" loading="lazy">` : esc((n.nombre || "?").trim()[0]?.toUpperCase())}</i>`;
const tipoDe = (n) => n.carta_tipo_negocio ? tipoNegocio(n.carta_tipo_negocio).nombre : "Sin elegir tipo";
function whatsapp(n, texto) {
  const t = String(n.whatsapp || "").replace(/\D/g, ""); if (t.length < 10) return "";
  return `https://wa.me/${t.length === 10 ? "57" + t : t}?text=${encodeURIComponent(texto)}`;
}
function mensaje(n) {
  const h = `Hola, ${n.nombre}. `, v = n.contaclub_pagado_hasta, pagar = "https://contaclub.online/pagar-implementacion.html";
  if (n.estado === "vencido") return h + `Tu plan ${n.plan?.nombre || ""} de ContaClub venció el ${fecha(v)}. Puedes renovarlo aquí: ${pagar}`;
  if (n.estado === "porvencer") return h + `Tu plan ${n.plan?.nombre || ""} de ContaClub vence el ${fecha(v)}. Puedes renovarlo aquí: ${pagar}`;
  if (n.estado === "sinpagar") return h + "Vimos que creaste tu cuenta en ContaClub. ¿Te ayudamos a activarla? Puedes seguir aquí: https://contaclub.online/login.html";
  return h + "Te escribimos de ContaClub.";
}
const btnWa = (n, t, clase = "btn btn--linea", m = mensaje(n)) => { const u = whatsapp(n, m); return u ? `<a class="${clase}" href="${esc(u)}" target="_blank" rel="noopener">${t}</a>` : ""; };

/* ---------- Plata ---------- */
function movimientos() {
  const de = (id) => negocios.find(n => n.id === id)?.nombre || "Negocio eliminado", l = [];
  pagos.forEach(p => {
    const plan = planes.find(x => x.id === p.plan_id), mens = p.incluye_implementacion ? Math.min(Number(plan?.mensualidad) || 0, Number(p.monto)) : Number(p.monto), base = { f: dia(p.created_at), t: de(p.negocio_id), nid: p.negocio_id };
    if (mens) l.push({ ...base, c: "Mensualidad", m: mens });
    if (p.monto - mens > 0) l.push({ ...base, c: "Implementación", m: p.monto - mens });
  });
  cobros.filter(c => c.estado === "pagado" && Number(c.monto_cobro) > 0).forEach(c => l.push({ f: String(c.fecha_pago || c.mes).slice(0, 10), t: de(c.negocio_id), nid: c.negocio_id, c: "Porcentaje de ventas", d: mesLargo(c.mes.slice(0, 7)), m: Number(c.monto_cobro) }));
  gastos.forEach(g => {
    if (!g.cada_mes) { l.push({ f: g.fecha, t: g.concepto, c: "Gasto", m: -g.monto, g }); return; }
    for (let m = g.fecha.slice(0, 7), i = 0; i < 240; i++, m = masMeses(m, 1)) {
      const ult = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).getUTCDate(), f = `${m}-${String(Math.min(+g.fecha.slice(8), ult)).padStart(2, "0")}`;
      if (f > hoy || (g.hasta && f > g.hasta)) break;
      l.push({ f, t: g.concepto, c: "Gasto de cada mes", m: -g.monto, g });
    }
  });
  return l.sort((a, b) => b.f.localeCompare(a.f));
}
const delMes = (l, m) => l.filter(x => x.f.startsWith(m)), entro = (l) => suma(l.filter(x => x.m > 0), x => x.m), salio = (l) => -suma(l.filter(x => x.m < 0), x => x.m);
const pendientes = () => cobros.filter(c => c.estado === "pendiente" && Number(c.monto_cobro) > 0);
const porCobrar = () => suma(negocios.filter(n => n.estado === "vencido" && fijo(n)), n => n.plan.mensualidad) + suma(pendientes(), c => c.monto_cobro);
function barras(meses, valor, elegido, ir) {
  const v = meses.map(valor), tope = Math.max(1, ...v);
  return `<ol class="barras">${meses.map((m, i) => { const d = `<i style="--h:${(v[i] / tope).toFixed(3)};--i:${i}"></i><span aria-hidden="true">${mesCorto(m)}</span><span class="oculto">${mesLargo(m)}: ${COP(v[i])}</span>`; return `<li class="${m === elegido ? "is-on" : ""}" title="${mesLargo(m)}: ${COP(v[i])}">${ir ? `<button type="button" data-mes="${m}" aria-pressed="${m === elegido}">${d}</button>` : `<div>${d}</div>`}</li>`; }).join("")}</ol>`;
}
const doce = (hasta) => Array.from({ length: 12 }, (_, i) => masMeses(hasta, i - 11));

/* ---------- Vistas ---------- */
const VISTAS = {
  resumen() {
    const mes = hoy.slice(0, 7), l = movimientos(), este = delMes(l, mes), ent = entro(este), sal = salio(este), antes = entro(delMes(l, masMeses(mes, -1)));
    const activos = negocios.filter(n => n.contaclub_activo !== false), fijoMes = suma(activos.filter(fijo), n => n.plan.mensualidad);
    const top = negocios.map(n => [n, ventasMes(n, mes)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const tareas = porHacer(), cada = suma(gastos.filter(g => g.cada_mes && (!g.hasta || g.hasta >= hoy)), g => g.monto), ref = planes.find(p => p.activo && p.mensualidad && p.nivel !== 1) || planes.find(p => p.activo && p.mensualidad);
    const meta = cada && ref ? Math.ceil(cada / ref.mensualidad) : 0;
    return `<header class="cab"><div><h1>Resumen</h1><p>${mayus(fecha(hoy, { weekday: "long", day: "numeric", month: "long" }))}</p></div></header>
    <section class="heroe"><div><h2>Entró en ${mesLargo(mes).split(" ")[0]}</h2><strong data-cuenta="${ent}">${COP(ent)}</strong><p>${antes ? `En ${mesLargo(masMeses(mes, -1)).split(" ")[0]} entraron ${COP(antes)}` : "Aquí se suma cada pago que apruebas"}</p></div>${barras(doce(mes), m => entro(delMes(l, m)), mes, true)}</section>
    <div class="datos">
      <div><span>Mensualidades activas</span><strong>${COP(fijoMes)}</strong><small>Lo que entra cada mes si todos renuevan</small></div>
      <div><span>Negocios activos</span><strong>${activos.length}</strong><small>${negocios.length === 1 ? "De 1 registrado" : `De ${negocios.length} registrados`}</small></div>
      <div><span>Por cobrar</span><strong>${COP(porCobrar())}</strong><small>Planes vencidos y cobros pendientes</small></div>
      <div><span>Te queda este mes</span><strong>${COP(ent - sal)}</strong><small>${sal ? `Después de ${COP(sal)} en gastos` : "Anota tus gastos en Ingresos"}</small></div>
    </div>
    ${meta ? `<section class="meta"><div><b>${activos.length >= meta && fijoMes >= cada ? "Las mensualidades ya cubren tus gastos fijos" : `Con ${meta} ${meta === 1 ? "negocio" : "negocios"} en ${esc(ref.nombre)} cubres tus gastos fijos`}</b><span>${COP(fijoMes)} de ${COP(cada)} al mes</span></div><i style="--p:${Math.min(100, fijoMes / cada * 100)}"></i></section>` : ""}
    <div class="dos">
      <section class="bloque"><h2>Por hacer</h2>${tareas.length ? `<ul class="tareas">${tareas.slice(0, 8).map(t => `<li>${cara(t.n)}<div><b>${esc(t.n.nombre)}</b><small>${t.que}</small></div>${t.boton}</li>`).join("")}</ul>${tareas.length > 8 ? `<p class="nada">Y ${tareas.length - 8} más en Negocios.</p>` : ""}` : `<p class="nada">Todo al día. Cuando llegue un comprobante o se venza un plan, aparece aquí.</p>`}</section>
      <section class="bloque"><h2>Los que más venden</h2>${top.length ? `<ol class="top">${top.map(([n, v]) => `<li><button type="button" data-ficha="${n.id}">${cara(n)}<b>${esc(n.nombre)}</b><span>${COP(v)}</span><i style="--p:${v / top[0][1] * 100}"></i></button></li>`).join("")}</ol>` : `<p class="nada">${conResumen ? "Todavía no hay ventas registradas este mes." : "Para ver las ventas de cada negocio falta correr supabase/05_admin.sql."}</p>`}</section>
    </div>`;
  },

  negocios() {
    const cuantos = (f) => negocios.filter(n => pasa(n, f)).length, mes = hoy.slice(0, 7);
    const q = busca.trim().toLowerCase(), l = negocios.filter(n => pasa(n, filtro) && (!q || [n.nombre, n.whatsapp, n.mas.correo].some(x => String(x || "").toLowerCase().includes(q))));
    return `<header class="cab"><div><h1>Negocios</h1><p>${negocios.length} ${negocios.length === 1 ? "registrado" : "registrados"}</p></div></header>
    <div class="barra"><label class="buscar">${I.buscar}<input id="busca" type="search" placeholder="Nombre, correo o WhatsApp" aria-label="Buscar negocio" value="${esc(busca)}"></label>
      <div class="filtros" role="group" aria-label="Filtrar">${[["todos", "Todos"], ["activos", "Activos"], ["aprobar", "Por aprobar"], ["vencido", "Vencidos"], ["porvencer", "Vencen pronto"], ["sinpagar", "Sin pagar"]].map(([id, t]) => `<button type="button" data-filtro="${id}" aria-pressed="${id === filtro}">${t}<b>${cuantos(id)}</b></button>`).join("")}</div></div>
    ${l.length ? `<div class="tabla"><div class="tabla__cab" aria-hidden="true"><span>Negocio</span><span>Estado</span><span>Plan</span><span>Pagado hasta</span><span class="num">Vendió este mes</span><span></span></div>
      <ul>${l.map(n => `<li><button type="button" data-ficha="${n.id}"><span class="quien">${cara(n)}<span><b>${esc(n.nombre)}</b><small>${esc(tipoDe(n))}</small></span></span><span>${pill(n.estado)}</span><span><b>${esc(n.plan?.nombre || "Sin plan")}</b><small>${precio(n.plan)}</small></span><span class="vence">${n.contaclub_pagado_hasta && fijo(n) ? fecha(n.contaclub_pagado_hasta) : fijo(n) ? "Sin fecha" : "No aplica"}</span><span class="num">${conResumen ? COP(ventasMes(n, mes)) : "Sin dato"}</span>${I.ir}</button></li>`).join("")}</ul></div>`
      : `<div class="bloque"><p class="nada">${negocios.length ? "Ningún negocio coincide." : "Todavía no hay negocios. Cuando alguien se registre en contaclub.online, aparece aquí."}</p></div>`}`;
  },

  plata() {
    const fin = masMeses(hoy.slice(0, 7), ventana * 12), meses = doce(fin); if (!meses.includes(mesVisto)) mesVisto = fin;
    const l = movimientos(), este = delMes(l, mesVisto), ent = entro(este), sal = salio(este), cat = (m, c) => suma(delMes(l, m).filter(x => x.c === c), x => x.m);
    const pend = pendientes(), porciento = planes.some(p => p.mensualidad == null), anterior = masMeses(hoy.slice(0, 7), -1);
    const fila = (m) => [cat(m, "Mensualidad"), cat(m, "Porcentaje de ventas"), cat(m, "Implementación"), entro(delMes(l, m)), salio(delMes(l, m))];
    const filas = [...meses].reverse().map(m => [m, fila(m)]), total = filas.reduce((s, [, f]) => s.map((x, i) => x + f[i]), [0, 0, 0, 0, 0]);
    return `<header class="cab"><div><h1>Ingresos</h1><p>Lo que entra y sale de ContaClub</p></div><div class="cab__btn"><button type="button" class="btn btn--linea" id="csv">Descargar Excel</button>${conGastos ? `<button type="button" class="btn btn--naranja" id="gasto">${I.mas}Anotar gasto</button>` : ""}</div></header>
    <section class="heroe"><div><h2>${mayus(mesLargo(mesVisto))}</h2><strong data-cuenta="${ent - sal}">${COP(ent - sal)}</strong><p>Entraron ${COP(ent)} y salieron ${COP(sal)}</p>
      <div class="flechas"><button type="button" data-mover="-1" aria-label="Doce meses antes">${I.antes}</button><button type="button" data-mover="1" aria-label="Doce meses después" ${ventana >= 0 ? "disabled" : ""}>${I.ir}</button><span>${mesCorto(meses[0])} ${meses[0].slice(0, 4)} a ${mesCorto(fin)} ${fin.slice(0, 4)}</span></div></div>${barras(meses, m => entro(delMes(l, m)), mesVisto, true)}</section>
    ${conGastos ? "" : `<p class="nota">Para anotar gastos de ContaClub falta correr supabase/05_admin.sql.</p>`}
    <div class="dos">
      <section class="bloque"><h2>Movimientos de ${mesLargo(mesVisto).split(" ")[0]}</h2>${este.length ? `<ul class="movs">${este.map(x => `<li><${x.g ? `button type="button" data-gasto="${x.g.id}"` : x.nid ? `button type="button" data-ficha="${x.nid}"` : "div"}><span><b>${esc(x.t)}</b><small>${fecha(x.f, { day: "numeric", month: "short" })}, ${x.c.toLowerCase()}${x.d ? ` de ${x.d}` : ""}</small></span><strong class="${x.m < 0 ? "sale" : ""}">${COP(x.m)}</strong></${x.g || x.nid ? "button" : "div"}></li>`).join("")}</ul>` : `<p class="nada">Sin movimientos este mes.</p>`}</section>
      ${porciento ? `<section class="bloque"><h2>Cobros por porcentaje</h2><p class="bajo">Los planes que pagan según sus ventas. Calcula ${mesLargo(anterior).split(" ")[0]} y cóbrales.</p><button type="button" class="btn btn--linea" id="calcular">Calcular ${mesLargo(anterior).split(" ")[0]}</button>
        ${pend.length ? `<ul class="tareas">${pend.map(c => { const n = negocios.find(x => x.id === c.negocio_id); return n ? `<li>${cara(n)}<div><b>${esc(n.nombre)}</b><small>${mayus(mesLargo(c.mes.slice(0, 7)))}: ${COP(c.monto_cobro)}</small></div><div class="par">${btnWa(n, "Cobrar", "btn btn--linea btn--chico", mensajeCobro(n, c))}<button type="button" class="btn btn--verde btn--chico" data-pagado="${c.id}">Ya pagó</button></div></li>` : ""; }).join("")}</ul>` : `<p class="nada">No hay cobros pendientes.</p>`}</section>` : ""}
    </div>
    <section class="bloque"><h2>Mes a mes</h2><div class="rueda" tabindex="0" role="region" aria-label="Tabla mes a mes"><table><thead><tr><th>Mes</th><th>Mensualidades</th><th>% de ventas</th><th>Implementaciones</th><th>Entró</th><th>Salió</th><th>Quedó</th></tr></thead>
      <tbody>${filas.map(([m, f]) => `<tr class="${m === mesVisto ? "is-on" : ""}"><th>${mayus(mesLargo(m))}</th>${f.map(x => `<td class="${x ? "" : "cero"}">${COP(x)}</td>`).join("")}<td><b>${COP(f[3] - f[4])}</b></td></tr>`).join("")}</tbody><tfoot><tr><th>Total</th>${total.map(x => `<td>${COP(x)}</td>`).join("")}<td>${COP(total[3] - total[4])}</td></tr></tfoot></table></div></section>`;
  },

  planes: () => `<header class="cab"><div><h1>Planes</h1><p>Lo que ven los clientes en la página</p></div><div class="cab__btn"><button type="button" class="btn btn--naranja" data-plan="">${I.mas}Crear plan</button></div></header>
    <div class="planes">${planes.map(p => { const c = negocios.filter(n => n.contaclub_plan_id === p.id).length, car = String(p.caracteristicas || "").split("\n").filter(x => x.trim()); return `<article class="bloque plan ${p.activo ? "" : "is-off"}"><header><h2>${esc(p.nombre)}</h2>${p.activo ? "" : `<span class="pill pill--g">Oculto</span>`}</header>
      <strong>${precio(p)}</strong><small>${[p.mensualidad != null ? "al mes" : "", p.minimo_mensual ? `mínimo ${COP(p.minimo_mensual)} al mes` : "", p.umbral_facturacion ? `desde ${COP(p.umbral_facturacion)} en ventas` : "", Number(p.implementacion) ? `implementación ${COP(p.implementacion)}` : "sin implementación"].filter(Boolean).join(", ")}</small>
      <p>${c} ${c === 1 ? "negocio" : "negocios"}</p>${car.length ? `<details><summary>Lo que incluye (${car.length})</summary><ul>${car.map(x => `<li>${esc(x)}</li>`).join("")}</ul></details>` : ""}<button type="button" class="btn btn--linea" data-plan="${p.id}">Editar</button></article>`; }).join("")}</div>`,

  ajustes: () => `<header class="cab"><div><h1>Ajustes</h1><p>Dónde te pagan los negocios</p></div></header>
    <form class="bloque angosto" id="f-pago"><h2>Llave de cobro</h2><p class="bajo">La ven los negocios cuando van a pagar su plan.</p>
      <label class="campo"><span>Llave o número</span><input name="llave" autocomplete="off" value="${esc(config.llave_pago)}"></label>
      <div class="campo"><span>Código QR de pago</span><div class="qr"><i id="qr-ver">${/^https:\/\//i.test(config.llave_qr_url || "") ? `<img src="${esc(config.llave_qr_url)}" alt="QR actual">` : ""}</i><div><label class="btn btn--linea">${config.llave_qr_url ? "Cambiar imagen" : "Subir imagen"}<input class="oculto" type="file" accept="image/*" name="qr"></label>${config.llave_qr_url ? `<label class="chk"><input type="checkbox" name="quitar">Quitar el QR</label>` : ""}</div></div></div>
      <button class="btn btn--naranja">Guardar</button></form>
    <button type="button" class="btn btn--linea solo-cel" data-salir>Cerrar sesión</button>`,
};
const pasa = (n, f) => f === "todos" || (f === "activos" ? n.contaclub_activo !== false : n.estado === f);
const mensajeCobro = (n, c) => `Hola, ${n.nombre}. Tu cobro de ContaClub de ${mesLargo(c.mes.slice(0, 7))} es de ${COP(c.monto_cobro)}.${config.llave_pago ? ` Puedes pagarlo a la llave ${config.llave_pago}.` : ""} Cuando lo hagas, envíanos el comprobante por aquí.`;
function porHacer() {
  const l = [], de = (e) => negocios.filter(n => n.estado === e), chico = "btn btn--linea btn--chico";
  de("aprobar").forEach(n => l.push({ n, que: fijo(n) ? `Envió el comprobante de ${COP(aPagar(n))}` : "Envió un comprobante", boton: `<button type="button" class="btn btn--naranja btn--chico" data-ficha="${n.id}">Revisar</button>` }));
  de("vencido").forEach(n => l.push({ n, que: `Venció el ${fecha(n.contaclub_pagado_hasta, { day: "numeric", month: "short" })}`, boton: btnWa(n, "Recordar", chico) }));
  pendientes().forEach(c => { const n = negocios.find(x => x.id === c.negocio_id); if (n) l.push({ n, que: `Debe ${COP(c.monto_cobro)} de ${mesLargo(c.mes.slice(0, 7)).split(" ")[0]}`, boton: btnWa(n, "Cobrar", chico, mensajeCobro(n, c)) }); });
  de("porvencer").forEach(n => l.push({ n, que: n.contaclub_pagado_hasta === hoy ? "Vence hoy" : `Vence el ${fecha(n.contaclub_pagado_hasta, { day: "numeric", month: "short" })}`, boton: btnWa(n, "Recordar", chico) }));
  de("sinpagar").forEach(n => l.push({ n, que: n.contaclub_plan_id ? `Eligió ${esc(n.plan?.nombre || "un plan")} y no ha pagado` : "Se registró y no ha elegido plan", boton: btnWa(n, "Escribir", chico) }));
  return l;
}

let anterior = "";
function pintar(navego) {
  const id = VISTAS[location.hash.slice(1)] ? location.hash.slice(1) : "resumen", v = $("#vista"), nueva = id !== anterior;
  v.innerHTML = VISTAS[id](); v.classList.toggle("sin-entrada", !nueva); anterior = id;
  $$("#nav a").forEach(a => a.getAttribute("href") === "#" + id ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  const ap = negocios.filter(n => n.estado === "aprobar").length; $("#nav-n").hidden = !ap; $("#nav-n").textContent = ap;
  if (nueva) { scrollTo(0, 0); const c = $("[data-cuenta]", v); if (c) contar(c, +c.dataset.cuenta); }
  if (navego === true) v.focus({ preventScroll: true });
}
function contar(el, a) {
  if (!a || quieto.matches) return;
  const t0 = performance.now();
  (function paso(t) { const k = Math.min(1, Math.max(0, (t - t0) / 900)); el.textContent = COP(a * (1 - (1 - k) ** 4)); if (k < 1 && el.isConnected) requestAnimationFrame(paso); })(t0);
}

/* ---------- Acciones de las vistas ---------- */
const vista = $("#vista");
vista.addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
  if (d.ficha) abrirFicha(d.ficha);
  else if (d.filtro) { filtro = d.filtro; pintar(); $(`[data-filtro="${filtro}"]`).focus(); }
  else if (d.mes) { mesVisto = d.mes; ventana = 0; if (anterior === "plata") { ventana = Math.ceil(((+d.mes.slice(0, 4) - +hoy.slice(0, 4)) * 12 + +d.mes.slice(5) - +hoy.slice(5, 7)) / 12); pintar(); $(`[data-mes="${d.mes}"]`)?.focus(); } else location.hash = "plata"; }
  else if (d.mover) { ventana = Math.min(0, ventana + Number(d.mover)); mesVisto = masMeses(hoy.slice(0, 7), ventana * 12); pintar(); $(`[data-mover="${d.mover}"]`)?.focus(); }
  else if (d.gasto) formGasto(gastos.find(g => g.id === d.gasto));
  else if (b.id === "gasto") formGasto();
  else if (b.id === "csv") descargar();
  else if (b.id === "calcular") ocupar(b, "Calculando…", calcular);
  else if (d.pagado) { const c = cobros.find(x => x.id === d.pagado); confirmar(`¿Recibiste ${COP(c.monto_cobro)}?`, "Se suma a los ingresos de hoy.", "Sí, ya pagó", () => bien(supabase.from("contaclub_cobros_mensuales").update({ estado: "pagado", fecha_pago: hoy }).eq("id", c.id), "Pago registrado")); }
  else if ("plan" in d) formPlan(planes.find(p => p.id === d.plan));
});
vista.addEventListener("input", (e) => { if (e.target.id === "busca") { busca = e.target.value; const p = e.target.selectionStart; pintar(); const i = $("#busca"); i.focus(); i.setSelectionRange(p, p); } });
vista.addEventListener("change", (e) => { if (e.target.name === "qr" && e.target.files[0]) { $("#qr-ver").innerHTML = `<img src="${URL.createObjectURL(e.target.files[0])}" alt="QR nuevo">`; if (e.target.form.quitar) e.target.form.quitar.checked = false; } });
vista.addEventListener("submit", (e) => {
  e.preventDefault(); const f = e.target;
  ocupar($("button:not([type])", f), "Guardando…", async () => {
    const cambios = { llave_pago: f.llave.value.trim() || null }, img = f.qr.files[0];
    if (img) {
      const ruta = `contaclub-llave-${Date.now()}.jpg`, { error } = await supabase.storage.from("contenido").upload(ruta, await comprimirImagen(img), { upsert: true });
      if (error) throw new Error("No pudimos subir la imagen. Intenta de nuevo.");
      cambios.llave_qr_url = supabase.storage.from("contenido").getPublicUrl(ruta).data.publicUrl;
    } else if (f.quitar?.checked) cambios.llave_qr_url = null;
    await bien(supabase.from("contaclub_config").update(cambios).eq("id", true), "Guardado");
  });
});
async function calcular() {
  const p_mes = masMeses(hoy.slice(0, 7), -1) + "-01";
  const { error } = await supabase.rpc("calcular_cobros_contaclub", { p_mes }); if (error) throw error;
  // El mínimo va después: completa los cobros por % que quedaron por debajo.
  if (planes.some(p => p.minimo_mensual)) { const r = await supabase.rpc("contaclub_aplicar_minimo", { p_mes }); if (r.error) throw r.error; }
  await cargar(); pintar(); aviso(pendientes().length ? "Cobros calculados" : "Calculado: nadie debe por porcentaje");
}
function descargar() {
  // Un texto que empiece por = + - @ se ejecutaría como fórmula en Excel.
  const celda = (t) => `"${String(t).replace(/^([=+\-@\t])/, "'$1").replace(/"/g, '""')}"`;
  const filas = [["Fecha", "Concepto", "Tipo", "Entró", "Salió"].map(celda).join(";"), ...movimientos().map(x => [celda(x.f), celda(x.t), celda(x.c), x.m > 0 ? x.m : "", x.m < 0 ? -x.m : ""].join(";"))];
  const url = URL.createObjectURL(new Blob(["\ufeff" + filas.join("\r\n")], { type: "text/csv;charset=utf-8" }));
  Object.assign(document.createElement("a"), { href: url, download: `contaclub-movimientos-${hoy}.csv` }).click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/* ---------- Ficha de un negocio ---------- */
const ficha = $("#ficha"), caja = $("#caja");
function abrirFicha(id) { pintarFicha(id); if (!ficha.open) ficha.showModal(); ficha.scrollTop = 0; }
function pintarFicha(id) {
  const n = negocios.find(x => x.id === id); if (!n) { ficha.close(); return; }
  const url = n.contaclub_implementacion_comprobante_url, ver = /^https:\/\//i.test(url || ""), nuevo = n.estado === "aprobar", v = visitas.get(n.id) || {}, meses = doce(hoy.slice(0, 7));
  const hist = movimientos().filter(x => x.nid === n.id), deben = pendientes().filter(c => c.negocio_id === n.id), dato = (t, d) => d ? `<div><dt>${t}</dt><dd>${esc(d)}</dd></div>` : "";
  ficha.dataset.id = id;
  ficha.innerHTML = `<header class="ficha__cab">${cara(n)}<div><h2>${esc(n.nombre)}</h2><p>${esc(tipoDe(n))}</p></div>${pill(n.estado)}<button type="button" class="x" data-cerrar aria-label="Cerrar">${I.cerrar}</button></header>
    ${nuevo ? `<section class="revisar"><h3>Comprobante por revisar</h3>${/\.pdf(\?|$)/i.test(url) ? `<a class="btn btn--linea" href="${esc(url)}" target="_blank" rel="noopener">Abrir el PDF</a>` : `<a href="${esc(url)}" target="_blank" rel="noopener"><img src="${esc(url)}" alt="Comprobante de pago. Ábrelo para verlo grande."></a>`}
      <p>${aPagar(n) ? `Debe ser por <b>${COP(aPagar(n))}</b>${config.llave_pago ? ` a ${esc(config.llave_pago)}` : ""}. Confírmalo en tu banco antes de aprobar.` : "Asígnale un plan para poder aprobarlo."}</p>
      ${aPagar(n) ? `<button type="button" class="btn btn--naranja" data-hacer="${fijo(n) ? "mes" : "impl"}">Aprobar pago</button>` : ""}</section>` : ""}
    <div class="atajos">${btnWa(n, "WhatsApp")}<a class="btn btn--linea" href="Carta.html?aliado=${esc(n.id)}" target="_blank" rel="noopener">Ver su carta</a><button type="button" class="btn btn--linea" data-hacer="entrar">Entrar a su panel</button></div>
    <section><h3>Plan</h3>
      <label class="campo"><span class="oculto">Plan</span><select data-hacer="plan"><option value="">Sin plan</option>${planes.map(p => `<option value="${p.id}" ${p.id === n.contaclub_plan_id ? "selected" : ""}>${esc(p.nombre)}, ${precio(p)}</option>`).join("")}</select></label>
      <div class="linea"><div><b>Cuenta activa</b><small>${n.contaclub_activo === false ? "No puede usar su panel" : "Puede usar su panel"}</small></div><label class="suiche"><input type="checkbox" data-hacer="activo" aria-label="Cuenta activa" ${n.contaclub_activo === false ? "" : "checked"}><i></i></label></div>
      ${fijo(n) ? `<div class="linea"><div><b>${n.contaclub_pagado_hasta ? `Pagado hasta el ${fecha(n.contaclub_pagado_hasta)}` : "Sin fecha de vencimiento"}</b><small>${n.contaclub_pagado_hasta ? "Se suspende 5 días después" : "No se suspende solo"}</small></div>${nuevo ? "" : `<button type="button" class="btn btn--linea btn--chico" data-hacer="mes">Sumar un mes</button>`}</div>` : ""}
      <div class="linea"><div><b>Implementación</b><small>${n.contaclub_implementacion_pagada ? `Pagada${n.contaclub_implementacion_pagada_en ? ` el ${fecha(dia(n.contaclub_implementacion_pagada_en))}` : ""}. Tiene Costos.` : "Sin pagar. No ve la sección Costos."}</small></div><button type="button" class="btn btn--linea btn--chico" data-hacer="${n.contaclub_implementacion_pagada ? "quitarimpl" : "impl"}">${n.contaclub_implementacion_pagada ? "Quitar" : "Registrar"}</button></div>
      ${deben.map(c => `<div class="linea"><div><b>Debe ${COP(c.monto_cobro)}</b><small>Porcentaje de ${mesLargo(c.mes.slice(0, 7))}</small></div>${btnWa(n, "Cobrar", "btn btn--linea btn--chico", mensajeCobro(n, c))}</div>`).join("")}</section>
    ${conResumen ? `<section><h3>Lo que vende</h3><p class="grande">${COP(ventasMes(n, hoy.slice(0, 7)))}<small>este mes</small></p>${barras(meses, m => ventasMes(n, m), hoy.slice(0, 7))}</section>` : ""}
    <section><h3>Lo que te ha pagado</h3>${hist.length ? `<p class="grande">${COP(suma(hist, x => x.m))}<small>en total</small></p><ul class="movs">${hist.slice(0, 12).map(x => `<li><div><span><b>${x.c}</b><small>${fecha(x.f)}</small></span><strong>${COP(x.m)}</strong></div></li>`).join("")}</ul>` : `<p class="nada">Todavía no tiene pagos registrados.</p>`}${ver && !nuevo ? `<a class="enlace" href="${esc(url)}" target="_blank" rel="noopener">Ver el último comprobante</a>` : ""}</section>
    <section><h3>Datos</h3><dl class="lista">${dato("Correo", n.mas.correo)}${dato("WhatsApp", n.whatsapp)}${dato("Se registró", n.mas.registrado && fecha(dia(n.mas.registrado)))}${dato("Última entrada", n.mas.ultimo_ingreso && fecha(dia(n.mas.ultimo_ingreso)))}${conResumen ? dato("Productos", String(n.mas.productos ?? 0)) : ""}${dato("Visitas a su carta", `${Number(v.visitas_30d || 0).toLocaleString("es-CO")} en 30 días`)}</dl></section>`;
}
ficha.addEventListener("click", (e) => {
  if (e.target === ficha || e.target.closest("[data-cerrar]")) { ficha.close(); return; }
  const b = e.target.closest("button[data-hacer]"), n = negocios.find(x => x.id === ficha.dataset.id); if (!b || !n) return;
  const cambiar = (c, t) => bien(supabase.from("aliados").update(c).eq("id", n.id), t);
  ({
    mes: () => confirmar(`¿Recibiste ${COP(aPagar(n))} de ${n.nombre}?`, `Se activa la cuenta y queda pagada un mes más.`, "Sí, aprobar", () => bien(supabase.rpc("contaclub_pago_manual", { p_negocio: n.id }), "Pago aprobado")),
    impl: () => formImpl(n),
    quitarimpl: () => confirmar("¿Quitar la implementación?", "El negocio deja de ver Costos. Los pagos ya registrados no se borran.", "Quitar", () => cambiar({ contaclub_implementacion_pagada: false }, "Implementación quitada")),
    entrar: () => ocupar(b, "Generando…", () => entrar(n)),
  })[b.dataset.hacer]?.();
});
ficha.addEventListener("change", (e) => {
  const n = negocios.find(x => x.id === ficha.dataset.id), h = e.target.dataset.hacer; if (!h) return;
  const cambiar = (c, t) => bien(supabase.from("aliados").update(c).eq("id", n.id), t), volver = () => pintarFicha(n.id);
  if (h === "plan") { const p = planes.find(x => x.id === e.target.value); confirmar(p ? `¿Pasar a ${n.nombre} al plan ${p.nombre}?` : `¿Dejar a ${n.nombre} sin plan?`, p ? `Desde ahora paga ${precio(p)}${p.mensualidad != null ? " al mes" : ""}.` : "No se le cobrará nada.", "Cambiar plan", () => cambiar({ contaclub_plan_id: p?.id || null }, "Plan actualizado"), volver); }
  if (h === "activo") { const on = e.target.checked; confirmar(on ? `¿Activar a ${n.nombre} sin registrar un pago?` : `¿Pausar a ${n.nombre}?`, on ? "Si ya te pagó, mejor usa el botón de aprobar o sumar un mes: así queda en tus ingresos." : "No podrá entrar a su panel. Su carta sigue visible.", on ? "Activar" : "Pausar", () => cambiar({ contaclub_activo: on }, on ? "Cuenta activa" : "Cuenta pausada"), volver); }
});
// Genera un acceso de un solo uso (la función del servidor verifica que sea
// Admin). No se abre solo: en este navegador reemplazaría tu propia sesión.
async function entrar(n) {
  const { data: { session } } = await supabase.auth.getSession();
  const r = await fetch(`${SUPABASE_URL}/functions/v1/entrar-como-negocio`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ negocio_user_id: n.user_id }) }).catch(() => null);
  const d = await r?.json().catch(() => ({})); if (!r?.ok || !d.link) throw new Error(d?.error || "No pudimos generar el acceso. Intenta de nuevo.");
  abrirCaja(`<h2>Entrar al panel de ${esc(n.nombre)}</h2><p>Copia el enlace y ábrelo en una ventana de incógnito. En una normal se cerraría tu sesión. Sirve una sola vez.</p><label class="campo"><span>Enlace</span><input readonly id="enlace" value="${esc(d.link)}"></label><div class="caja__pie"><button type="button" class="btn btn--linea" data-cerrar>Cerrar</button><button class="btn btn--naranja">Copiar enlace</button></div>`, async () => {
    const i = $("#enlace"); i.select(); try { await navigator.clipboard.writeText(i.value); } catch { document.execCommand("copy"); } aviso("Enlace copiado", false, caja); return false;
  });
}

/* ---------- Ventanas pequeñas ---------- */
let alCancelar = null;
function abrirCaja(html, guardar, cancelar) {
  alCancelar = cancelar || null;
  caja.innerHTML = `<form method="dialog">${html}</form>`;
  const f = $("form", caja);
  f.onsubmit = (e) => { e.preventDefault(); ocupar($("button:not([type])", f), null, async () => { if (await guardar(f) !== false) { alCancelar = null; caja.close(); } }, f); };
  caja.showModal();
}
caja.addEventListener("click", (e) => { if (e.target === caja || e.target.closest("[data-cerrar]")) caja.close(); });
caja.addEventListener("close", () => { const c = alCancelar; alCancelar = null; c?.(); });
const pie = (t, extra = "") => `<div class="caja__pie">${extra}<button type="button" class="btn btn--linea" data-cerrar>Cancelar</button><button class="btn btn--naranja">${t}</button></div>`;
const confirmar = (t, d, boton, fn, cancelar) => abrirCaja(`<h2>${esc(t)}</h2><p>${esc(d)}</p>${pie(boton)}`, fn, cancelar);

function formImpl(n) {
  abrirCaja(`<h2>Implementación de ${esc(n.nombre)}</h2><p>Se le abre la sección Costos y el valor entra a tus ingresos.</p><label class="campo"><span>¿Cuánto te pagó?</span><input name="monto" data-plata inputmode="numeric" value="${Number(n.plan?.implementacion) ? Number(n.plan.implementacion).toLocaleString("es-CO") : ""}"></label><label class="chk"><input type="checkbox" name="gratis">No la cobré</label>${pie("Registrar")}`, (f) => {
    if (f.gratis.checked) return bien(supabase.from("aliados").update({ contaclub_implementacion_pagada: true, contaclub_implementacion_pagada_en: new Date().toISOString() }).eq("id", n.id), "Implementación registrada");
    const p_monto = numero(f.monto.value); if (!p_monto) throw new Error("Escribe cuánto te pagó.");
    if (!conGastos) throw new Error("Para guardar el valor falta correr supabase/05_admin.sql.");
    return bien(supabase.rpc("contaclub_pago_implementacion", { p_negocio: n.id, p_monto }), "Implementación registrada");
  });
}
function formGasto(g) {
  abrirCaja(`<h2>${g ? "Gasto" : "Anotar gasto"}</h2><label class="campo"><span>¿En qué?</span><input name="concepto" maxlength="80" autocomplete="off" placeholder="Publicidad" value="${esc(g?.concepto)}"></label>
    <div class="par2"><label class="campo"><span>Valor</span><input name="monto" data-plata inputmode="numeric" value="${g ? g.monto.toLocaleString("es-CO") : ""}"></label><label class="campo"><span>${g?.cada_mes ? "Desde" : "Fecha"}</span><input name="fecha" type="date" max="${hoy}" value="${g?.fecha || hoy}"></label></div>
    <label class="chk"><input type="checkbox" name="cada" ${g?.cada_mes ? "checked" : ""}>Se repite cada mes</label>${g?.hasta ? `<p class="bajo">Dejó de repetirse el ${fecha(g.hasta)}.</p>` : ""}
    ${g ? `<div class="otros">${g.cada_mes && !g.hasta ? `<button type="button" class="enlace" data-parar>Dejar de repetirlo</button>` : ""}<button type="button" class="enlace enlace--r" data-borrar>Borrar ${g.cada_mes ? "todos los meses" : ""}</button></div>` : ""}${pie("Guardar")}`, (f) => {
    const d = { concepto: f.concepto.value.trim(), monto: numero(f.monto.value), fecha: f.fecha.value, cada_mes: f.cada.checked };
    if (!d.concepto) throw new Error("Escribe en qué gastaste."); if (!d.monto) throw new Error("Escribe el valor."); if (!d.fecha) throw new Error("Elige la fecha.");
    return bien(g ? supabase.from("contaclub_gastos").update(d).eq("id", g.id) : supabase.from("contaclub_gastos").insert(d), "Gasto guardado");
  });
  const t = (s, q, d, boton, fn) => { const b = $(s, caja); if (b) b.onclick = () => { caja.close(); confirmar(q, d, boton, fn); }; };
  t("[data-parar]", `¿Dejar de repetir ${g?.concepto}?`, "Los meses anteriores se quedan en tus cuentas.", "Dejar de repetir", () => bien(supabase.from("contaclub_gastos").update({ hasta: hoy }).eq("id", g.id), "Ya no se repite"));
  t("[data-borrar]", `¿Borrar ${g?.concepto}?`, g?.cada_mes ? "Se quita de todos los meses, también los anteriores." : "No se puede deshacer.", "Borrar", () => bien(supabase.from("contaclub_gastos").delete().eq("id", g.id), "Gasto borrado"));
}
function formPlan(p) {
  const plata = (v) => Number(v) ? Number(v).toLocaleString("es-CO") : "", porc = p && p.mensualidad == null, minimo = planes.some(x => "minimo_mensual" in x);
  abrirCaja(`<h2>${p ? `Editar ${esc(p.nombre)}` : "Crear plan"}</h2><label class="campo"><span>Nombre</span><input name="nombre" maxlength="40" value="${esc(p?.nombre)}"></label>
    <fieldset class="modo"><legend>¿Cómo se cobra?</legend><label><input type="radio" name="modo" value="fijo" ${porc ? "" : "checked"}>Valor fijo al mes</label><label><input type="radio" name="modo" value="porc" ${porc ? "checked" : ""}>Porcentaje de ventas</label></fieldset>
    <div data-si="fijo"><label class="campo"><span>Mensualidad</span><input name="mensualidad" data-plata inputmode="numeric" value="${plata(p?.mensualidad)}"></label></div>
    <div data-si="porc"><div class="par2"><label class="campo"><span>Porcentaje</span><input name="porcentaje" type="number" min="0" max="100" step="0.01" value="${p?.porcentaje_volumen != null ? Number((p.porcentaje_volumen * 100).toFixed(4)) : ""}"></label>${minimo ? `<label class="campo"><span>Mínimo al mes</span><input name="minimo" data-plata inputmode="numeric" value="${plata(p?.minimo_mensual)}"></label>` : ""}</div><label class="campo"><span>Cobrar solo desde estas ventas al mes (opcional)</span><input name="umbral" data-plata inputmode="numeric" value="${plata(p?.umbral_facturacion)}"></label></div>
    <label class="campo"><span>Implementación, pago único (opcional)</span><input name="implementacion" data-plata inputmode="numeric" value="${plata(p?.implementacion)}"></label>
    <label class="campo"><span>¿Qué abre?</span><select name="nivel"><option value="2">Todo, con carta y QR</option><option value="1" ${p?.nivel === 1 ? "selected" : ""}>Básico, sin carta pública ni mesas</option></select></label>
    <label class="campo"><span>Lo que incluye, un renglón por cosa</span><textarea name="car" rows="6">${esc(p?.caracteristicas)}</textarea></label>
    <label class="chk"><input type="checkbox" name="activo" ${p && !p.activo ? "" : "checked"}>Mostrar en la página</label>${pie("Guardar plan")}`, (f) => {
    const por = f.modo.value === "porc", d = { nombre: f.nombre.value.trim(), implementacion: numero(f.implementacion.value), mensualidad: por ? null : numero(f.mensualidad.value), porcentaje_volumen: por ? Number(f.porcentaje.value) / 100 : null, umbral_facturacion: por ? numero(f.umbral.value) || null : null, nivel: Number(f.nivel.value), caracteristicas: f.car.value.trim() || null, activo: f.activo.checked };
    if (!d.nombre) throw new Error("Escribe el nombre del plan."); if (por ? !(d.porcentaje_volumen > 0) : !d.mensualidad) throw new Error(por ? "Escribe el porcentaje." : "Escribe la mensualidad.");
    // Un mínimo nuevo aplica a los negocios que se registren desde hoy.
    if (minimo) { d.minimo_mensual = por ? numero(f.minimo.value) || null : null; if (d.minimo_mensual && !p?.minimo_mensual) d.minimo_desde = hoy; }
    if (!p) d.orden = Math.max(-1, ...planes.map(x => x.orden ?? 0)) + 1;
    return bien(p ? supabase.from("contaclub_planes").update(d).eq("id", p.id) : supabase.from("contaclub_planes").insert(d), "Plan guardado");
  });
  const f = $("form", caja), ver = () => $$("[data-si]", f).forEach(x => { x.hidden = x.dataset.si !== f.modo.value; }); $$("[name=modo]", f).forEach(r => { r.onchange = ver; }); ver();
}

/* ---------- Guardar y avisar ---------- */
/** Espera la respuesta de la base, recarga los datos y repinta lo abierto. */
async function bien(consulta, texto) {
  const { error } = await consulta; if (error) throw error;
  await cargar(); pintar(); if (ficha.open) { const y = ficha.scrollTop; pintarFicha(ficha.dataset.id); ficha.scrollTop = y; }
  aviso(texto);
}
async function ocupar(btn, texto, fn, form) {
  if (btn.disabled) return; const antes = btn.innerHTML; btn.disabled = true; btn.textContent = texto || "Un momento…"; if (form) $(".falla", form)?.remove();
  try { await fn(); } catch (e) {
    console.error(e); const t = e.message || "No se pudo. Intenta de nuevo.";
    if (form) $(".caja__pie", form).insertAdjacentHTML("beforebegin", `<p class="falla" role="alert">${esc(t)}</p>`); else aviso(t, true);
  }
  btn.disabled = false; btn.innerHTML = antes;
}
const elAviso = $("#aviso");
function aviso(t, mal, donde) {
  // Una ventana abierta tapa el resto de la página: el aviso va adentro. Se
  // guarda el elemento porque al repintar la ficha se sale del documento.
  const a = elAviso; (donde || $("#ficha[open]") || document.body).append(a);
  a.textContent = t; a.classList.toggle("is-mal", !!mal); a.classList.add("is-on"); clearTimeout(aviso.t); aviso.t = setTimeout(() => a.classList.remove("is-on"), mal ? 6000 : 3000);
}

iniciar().catch(e => { $("#vista").innerHTML = `<div class="bloque"><p class="nada">${esc(e.message)}</p></div>`; });
