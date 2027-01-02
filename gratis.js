/* ============================================================
   ContaClub, página de ventas para anuncios. Un enlace por clase de
   negocio, para que la página diga lo mismo que el anuncio:
   gratis?n=restaurante | bar | cafe | helados | ropa | barberia | belleza
   Todo lo que se cuenta aquí (mensajes, ventas, pedidos) es un ejemplo.
   ============================================================ */
(() => {
  const $ = (id) => document.getElementById(id), COP = (n) => "$" + Math.round(n).toLocaleString("es-CO");
  const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches, conVideo = !quieto && navigator.connection?.saveData !== true;
  if (quieto) document.documentElement.classList.add("quieto");
  const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  // ---------- Lo que le duele a cada negocio ----------
  const NOCHE = { horas: ["Sábado, 8:14 p. m.", "9:30 p. m.", "11:40 p. m. Cierras."], h: 8, pico: [[11, 12, 1, 3, 5, 6, 8, 9], 8] }, DIA = { horas: ["Sábado, 10:14 a. m.", "4:30 p. m.", "8:10 p. m. Cierras."], h: 10, pico: [[9, 10, 11, 12, 2, 4, 5, 6], 5] };
  const MESA = {
    ...NOCHE, responde: "tu carta",
    bajada: "Tu carta con QR, tus pedidos y tus cuentas. Todo en el celular.",
    d1: "Tienes las manos ocupadas y el celular no para.",
    noti: [["Camila", "Buenas, ¿me regala la carta?"], ["Número desconocido", "¿Qué vale la hamburguesa?"], ["Andrés", "¿Hacen domicilios?"], ["Camila", "¿Holaaa?"], ["Camila", "Ya no, gracias. Pedimos en otro lado."]],
    d2: "¿Esto era para la mesa 3 o para la 5?",
    papel: ["mesa 3:  2 hamb", "<s>sin cebolla</s>  con??", "mesa 5?  limonada", "+ papas  <span class='rojo'>no se cobró!</span>"],
    d2r: "El plato que se repite lo pagas tú. Lo que no se anotó, también.",
    resta: ["Insumos", "Turnos del equipo", "Domicilios"],
    pasos: [["Tu carta responde por ti.", "Fotos, precios y opciones. Nadie te pregunta cuánto vale."], ["Piden sin esperarte.", "Escanean el código de la mesa y escogen con calma."], ["Te llega claro.", "Qué pidieron, de qué mesa y cuánto es. Cero letra de médico."], ["Y sabes cuánto te quedó.", "La venta se anota sola. Tú solo miras."], ["Hasta la hora en que se llena.", "Para tener el equipo listo antes de que lleguen."]],
  };
  const CITA = {
    ...DIA, responde: "tu enlace", inv: ["Champú", "Crema hidratante"],
    titulo: "Que lleguen sabiendo qué quieren y cuánto vale.", bajada: "Tus servicios con precio en un enlace, y tus cuentas al día. Todo en el celular.",
    d1: "Estás atendiendo y el celular no para.",
    noti: [["Camila", "Buenas, ¿qué precio tiene?"], ["Número desconocido", "¿Y qué incluye?"], ["Andrés", "¿Tienes fotos de tus trabajos?"], ["Camila", "¿Holaaa?"], ["Camila", "Ya no, gracias. Fui a otro lado."]],
    d2: "En el cuaderno falta un servicio. Nadie sabe cuál.",
    papel: ["lunes:  4 servicios", "<s>28.000</s>  38.000??", "don Julio  fiado", "sábado:  <span class='rojo'>no anotamos!</span>"],
    d2r: "Lo que no se anotó, salió de tu bolsillo.",
    resta: ["Productos", "Pagos al equipo", "Arriendo"],
    pasos: [["Tu trabajo se vende solo.", "Fotos, precios y qué incluye. Nadie te pregunta cuánto vale."], ["Escogen antes de sentarse.", "Abren tu enlace o escanean el código del local."], ["Te llega claro.", "Qué servicio quieren y cuánto es."], ["Y sabes cuánto te quedó.", "La venta se anota sola. Tú solo miras."], ["Hasta la hora en que se llena.", "Para organizar los turnos de tu equipo."]],
  };
  const TIENDA = {
    ...DIA, responde: "tu catálogo",
    titulo: "Lo ven, lo quieren y lo piden.", bajada: "Tu catálogo con tallas y precios, tus pedidos y tus cuentas. Todo en el celular.",
    d1: "Publicaste una foto y ahora te escriben todos lo mismo.",
    noti: [["Camila", "¿Precio?"], ["Número desconocido", "¿Lo tienes en talla M?"], ["Laura", "¿Qué otros colores hay?"], ["Camila", "¿Holaaa?"], ["Camila", "Ya no, gracias. Lo compré en otro lado."]],
    d2: "Vendiste una talla que ya no había.",
    papel: ["blusa flores  S: 1", "M:  <s>2</s>  <s>1</s>  0??", "chaqueta L  apartada", "¿de quién?  <span class='rojo'>vendida!</span>"],
    d2r: "Toca devolver la plata y pedir disculpas. Ese cliente no vuelve.",
    resta: ["Mercancía", "Arriendo", "Envíos"],
    pasos: [["Tu catálogo responde por ti.", "Fotos, tallas y precios. Nadie te pregunta cuánto vale."], ["Escogen talla y piden.", "Si no queda, no la pueden pedir."], ["Te llega claro.", "Qué prenda, qué talla y cuánto es."], ["Y sabes cuánto te quedó.", "La venta se anota sola. Tú solo miras."], ["Hasta la hora en que más te miran.", "Para publicar justo cuando están comprando."]],
  };
  const TEXTOS = {
    "": { ...MESA, titulo: "Se antojan, piden y tú ves cuánto ganaste.", bajada: "Tu carta o catálogo con QR, tus pedidos y tus cuentas. Todo en el celular." },
    restaurante: { ...MESA, titulo: "Se antojan, piden y tú ves cuánto ganaste." },
    bar: { ...MESA, titulo: "Piden otra ronda sin llamar al mesero.", noti: [["Mesa 7", "¿Nos trae la carta?"], ["Número desconocido", "¿Tienen promo hoy?"], ["Andrés", "¿Qué cocteles hay?"], ["Mesa 7", "Llevamos rato esperando"], ["Mesa 7", "La cuenta, por favor. Nos vamos."]], papel: ["mesa 7:  2 mojitos", "<s>1 whisky</s>  2??", "mesa 4?  rosado", "otra ronda  <span class='rojo'>no se cobró!</span>"], d2: "¿Quién pidió la otra ronda?", d2r: "El trago que nadie anotó lo pagas tú." },
    cafe: { ...MESA, ...DIA, titulo: "Menos fila, más cafés y las cuentas hechas.", noti: MESA.noti.map((x, i) => i === 1 ? [x[0], "¿Qué vale el capuchino?"] : x), papel: ["mesa 3:  2 capuch.", "<s>leche entera</s>  avena??", "mesa 5?  torta", "+ filtrado  <span class='rojo'>no se cobró!</span>"] },
    helados: { ...MESA, titulo: "Arman su helado y tú solo lo sirves.", bajada: "Eligen sabores, salsas y toppings desde su celular. Te llega listo para preparar.", noti: [["Camila", "Hola, ¿qué sabores hay?"], ["Número desconocido", "¿Cuáles toppings tienes?"], ["Andrés", "¿Cuánto vale con doble salsa?"], ["Camila", "¿Holaaa?"], ["Camila", "Ya no, gracias. Fuimos a otro lado."]], papel: ["copa choc.  x2", "<s>fresa</s>  banano??", "+ doble salsa", "+ oreo  <span class='rojo'>no se cobró!</span>"], d2: "¿Era con fresa o con banano?", d2r: "Cada topping que se olvida cobrar lo pagas tú." },
    ropa: TIENDA, barberia: CITA, belleza: CITA,
  };
  const pedido = new URLSearchParams(location.search).get("n") || "", inicial = TEXTOS[pedido] ? pedido : "";
  const negocio = (id) => NEGOCIOS.find((n) => n.id === id) || NEGOCIOS[0];
  const ultimo = negocio(inicial || "bar").productos[0];
  const foto = (p, lazy) => `<img src="fotos/${p.foto}.webp" alt=""${lazy ? ' loading="lazy"' : ""}>`;
  const clip = (p) => p.video && conVideo ? `<video src="videos/cel/${p.video.replace("-mudo", "")}.mp4" muted loop playsinline autoplay preload="auto" tabindex="-1"></video>` : "";
  const andar = (caja) => { const v = caja.querySelector("video"); if (v) { v.muted = true; v.onplaying = () => v.classList.add("is-on"); v.play().catch(() => {}); } };

  // ---------- 1. Entrada: el celular pasa productos y van cayendo pedidos ----------
  const pila = $("h-pila"), fondo = $("h-fondo"), boton = $("h-elegir"), aviso = $("h-aviso"); let vuelta = [], k = -1, relojes = [], enH = true;
  const luego = (f, ms) => relojes.push(setTimeout(f, ms));
  function agregar() {
    const s = vuelta[k]; boton.classList.remove("is-ya"); void boton.offsetWidth; boton.classList.add("is-ya"); boton.textContent = "Listo";
    aviso.querySelector("small").textContent = s.n.lugar; aviso.querySelector(":scope > strong").textContent = COP(s.p.precio);
    aviso.classList.remove("is-on"); void aviso.offsetWidth; aviso.classList.add("is-on");
  }
  function pasar() {
    relojes.forEach(clearTimeout); relojes = []; k = (k + 1) % vuelta.length;
    const { p, n } = vuelta[k], otro = (d) => vuelta[(k + d + vuelta.length) % vuelta.length].p;
    [...pila.children].forEach((v) => { v.className = "sale"; setTimeout(() => v.remove(), 740); });
    const d = document.createElement("div"); d.innerHTML = foto(p) + clip(p); if (pila.children.length) d.className = "entra"; pila.append(d); andar(d);
    const f = new Image(); f.src = `fotos/${p.foto}.webp`; f.alt = ""; fondo.append(f); requestAnimationFrame(() => requestAnimationFrame(() => f.classList.add("is-on"))); [...fondo.children].slice(0, -2).forEach((x) => x.remove()); if (fondo.children[1]) setTimeout(() => fondo.children.length > 1 && fondo.firstChild.remove(), 1200);
    $("h").style.setProperty("--neg", n.color); $("h-logo").textContent = n.nombre.split(" ").pop()[0]; $("h-nombre").textContent = n.nombre; $("h-prod").textContent = p.nombre; $("h-precio").textContent = COP(p.precio);
    boton.textContent = "Agregar"; boton.classList.remove("is-ya"); $("h-a").innerHTML = foto(otro(-1)); $("h-b").innerHTML = foto(otro(1));
    if (quieto) return; luego(agregar, 1500); luego(() => { if (enH && !document.hidden) pasar(); else esperar(); }, 3900);
  }
  const esperar = () => luego(() => enH && !document.hidden ? pasar() : esperar(), 600);
  boton.onclick = () => { navigator.vibrate?.(12); relojes.forEach(clearTimeout); relojes = []; agregar(); if (!quieto) luego(pasar, 2300); };
  new IntersectionObserver(([e]) => { enH = e.isIntersecting; const v = pila.querySelector("video"); if (v) enH ? v.play().catch(() => {}) : v.pause(); }).observe($("h"));

  // ---------- 2 y 4. Lo que cambia según el negocio ----------
  const burbuja = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2C6.300 2 2 6 2 11c0 2.300 1 4.400 2.600 6L4 22l5-2c1 .2 2 .4 3 .4 5.700 0 10-4 10-9.200S17.700 2 12 2z"/></svg>';
  const HORAS = [22, 48, 70, 38, 30, 64, 100, 82], barras = (l) => HORAS.map((a, i) => `<span class="${a > 80 ? "top" : ""}"><i style="--a:${a * .85};--i:${i}"></i>${l[i]}</span>`).join("");
  function contar(id) {
    const t = TEXTOS[id], n = negocio(id), [a, b, c] = n.productos, picos = barras(t.pico[0]), P = t.pico[1];
    document.querySelectorAll(".hora").forEach((x, i) => { x.textContent = t.horas[i]; }); $("pico").innerHTML = picos; $("fin-r").textContent = `Que responda ${t.responde}.`;
    $("titulo").textContent = t.titulo; $("bajada").textContent = t.bajada; $("d1-t").textContent = t.d1; $("d2-t").textContent = t.d2; $("d2-r").textContent = t.d2r;
    $("noti").innerHTML = t.noti.map(([q, m], i) => `<li class="${i === 4 ? "es-ido" : ""} ${i && !quieto ? "no" : ""}">${burbuja}<b>${q}</b><small>${t.h}:${14 + [0, 1, 3, 9, 16][i]}</small><p>${m}</p></li>`).join("");
    $("papel").innerHTML = t.papel.map((x) => `<p>${x}</p>`).join("");
    $("resta").innerHTML = t.resta.map((x, i) => `<li style="--i:${i}">${x}<b>¿?</b></li>`).join("");
    $("sol-txt").innerHTML = t.pasos.map(([h, p]) => `<div><h2>${h}</h2><p>${p}</p></div>`).join("");
    const fila = (p, x, s, clase = "") => `<div class="renglon ${clase}">${foto(p, 1)}<div><b>${x}</b><small>${s}</small></div><b>${COP(p.precio)}</b></div>`;
    $("sol").style.setProperty("--neg", n.color);
    $("sol-p").innerHTML = `<div class="pan pan--foto">${foto(a, 1)}<div class="pan__marca"><i>${n.nombre.split(" ").pop()[0]}</i>${n.nombre}</div><div class="pan__info"><strong>${a.nombre}</strong><p>${a.detalle}</p><span>${COP(a.precio)}</span></div></div>
      <div class="pan pan--hoja"><div class="hoja-p"><h3>${t === CITA ? "Tu elección" : "Tu pedido"}</h3>${fila(a, a.nombre, a.cat)}${fila(c, c.nombre, c.cat)}<div class="boton-p">Confirmar ${COP(a.precio + c.precio)}</div></div></div>
      <div class="pan pan--lista"><h3>Pedidos</h3><div class="renglon recien">${foto(a, 1)}<div><b>${n.lugar}</b><small>2 productos</small></div><b>${COP(a.precio + c.precio)}</b></div>${fila(b, t === CITA ? "En el local" : "Para recoger", "Preparando")}${fila(c, t === CITA ? "En el local" : "Domicilio", t.responde === "tu enlace" ? "Listo" : "En camino")}</div>
      <div class="pan pan--cta"><h3>Hoy</h3><small>Te quedó</small><b class="queda num" id="queda">$0</b><dl><div><dt>Ventas</dt><dd>$1.240.000</dd></div>${t.resta.map((x, i) => `<div><dt>${x}</dt><dd>– ${COP([410000, 180000, 65000][i])}</dd></div>`).join("")}</dl></div>
      <div class="pan pan--pico"><h3>Se llena a las ${P}</h3><p>Entre ${P} y ${P + 1} entra la mayor parte de tus pedidos.</p><div class="pico">${picos}</div></div>`;
    $("inv-a").textContent = t.inv?.[0] || b.nombre; $("inv-b").textContent = t.inv?.[1] || a.nombre; ["a", "b", "c"].forEach((l, i) => { $("dis-" + l).src = `fotos/${[b, c, a][i].foto}.webp`; });
    $("fin-f").innerHTML = foto(ultimo, 1);
  }

  // ---------- La caja de ejemplo: cada avance suma una venta ----------
  let caja = 0, pintada = 0; const sumadas = new Set();
  function vender(clave, v) {
    if (sumadas.has(clave)) return; sumadas.add(clave); caja += v; $("barra").classList.add("con-caja");
    const m = $("mas-uno"); m.textContent = "+ " + COP(v); m.classList.remove("is-on"); void m.offsetWidth; m.classList.add("is-on");
    const de = pintada, t0 = performance.now(); pintada = caja; if (quieto) { $("caja").textContent = COP(caja); return; }
    const meta = caja, paso = (t) => { const q = Math.min(1, (t - t0) / 700); if (meta !== caja) return; $("caja").textContent = COP(de + (meta - de) * (1 - (1 - q) ** 3)); if (q < 1) requestAnimationFrame(paso); }; requestAnimationFrame(paso);
  }
  const subir = (el, hasta, ms) => { const t0 = performance.now(), p = (t) => { const q = Math.min(1, (t - t0) / ms); el.textContent = COP(hasta * (1 - (1 - q) ** 3)); if (q < 1) requestAnimationFrame(p); }; quieto ? (el.textContent = COP(hasta)) : requestAnimationFrame(p); };

  // ---------- Escenas: el avance del scroll decide el paso ----------
  const alPaso = {
    dolor: (i) => { [...$("noti").children].forEach((li, j) => li.classList.toggle("no", j > i)); if (i === 8) subir($("d3-n"), 1240000, 900); if (i > 8) $("d3-n").textContent = COP(1240000); },
    giro: () => {},
    sol: (i) => {
      [...$("sol-txt").children].forEach((d, j) => d.classList.toggle("is-on", j === i)); document.querySelectorAll(".sol__pts i").forEach((d, j) => d.classList.toggle("is-on", j === i));
      [...$("sol-p").children].forEach((d, j) => { d.classList.toggle("is-on", j === i); d.classList.toggle("is-ya", j < i); }); if (i === 3) subir($("queda"), 585000, 1100);
      if (listo) vender("sol" + i, [29000, 43000, 38000, 52000, 61000][i]);
    },
  };
  let listo = false; const escenas = ["dolor", "giro", "sol"].map($), punto = $("giro-p");
  function mirar() {
    for (const el of escenas) {
      const r = el.getBoundingClientRect(), H = innerHeight; if (r.top > H * 1.2 || r.bottom < -H) continue;
      const q = Math.max(0, Math.min(1, -r.top / (r.height - H))), i = Math.min(el.dataset.pasos - 1, Math.floor(q * el.dataset.pasos)); listo = r.top < H * .4;
      if (el === escenas[1]) { const g = Math.max(0, Math.min(1, (q - .04) / .36)); punto.style.transform = `rotate(${g * 90}deg) scale(${.15 + g ** 2.6 * Math.hypot(innerWidth, H) / 280})`; }
      if (el.dataset.visto !== `${i}${listo}`) { el.dataset.visto = `${i}${listo}`; el.dataset.paso = i; alPaso[el.id](i); }
    }
  }
  if (quieto) { [...$("sol").querySelectorAll(".sol__pts i")]; } else { let pide = false; addEventListener("scroll", () => { if (!pide) { pide = true; requestAnimationFrame(() => { pide = false; mirar(); }); } }, { passive: true }); addEventListener("resize", mirar); }

  // ---------- Cuánto tiempo se le va ----------
  const hr = $("hr"), horas = () => { const v = +hr.value, h = Math.round(v * 2 * 26 / 60); $("hr-n").textContent = v; $("hr-h").textContent = `${h} horas`; hr.style.setProperty("--r", (v - 5) / 75 * 100 + "%"); };
  hr.oninput = horas; horas();

  // ---------- 5. Su negocio ----------
  const LOCAL = { restaurante: ["restaurante", "limonada", "Limonada de la casa", 9000], bar: ["bar", "coctel", "Ahumado de la casa", 34000], cafe: ["cafe", "brownie", "Brownie con helado", 14000], helados: ["heladeria", "malteada", "Malteada de chocolate", 16000], ropa: ["ropa", "tejido", "Ruana tejida", 98000], barberia: ["barberia", "degradado", "Degradado alto", 32000], belleza: ["belleza", "cabello", "Ondas y cepillado", 48000] };
  let elegido = inicial || "restaurante"; const caja5 = $("tu-nombre"), limpio = () => caja5.value.trim().replace(/\s+/g, " ");
  const marca = () => {
    const n = limpio(), b = $("vit").querySelector(".vit__n"); b.querySelector("b").textContent = n || "Tu negocio"; b.querySelector("i").textContent = (n || "T")[0].toUpperCase();
    b.classList.remove("late"); void b.offsetWidth; b.classList.add("late");
    $("tu-cta").textContent = n && n.length < 17 ? `Crear la de ${n}` : "Quiero la mía"; $("fin-cta").textContent = n && n.length < 17 ? `Empezar con ${n}` : "Probar 7 días gratis";
    try { n ? localStorage.setItem("contaclub_nombre", n) : localStorage.removeItem("contaclub_nombre"); } catch { /* sin memoria: solo no llega puesto */ }
  };
  function vitrina() {
    const n = negocio(elegido), [a, b, c] = n.productos; $("tu-tel").style.setProperty("--neg", n.color);
    const [local, f4, n4, v4] = LOCAL[elegido]; $("vit").innerHTML = `<div class="vit__p">${foto({ foto: local }, 1)}<div class="vit__n"><i></i><b></b></div></div><div class="vit__r">${[a, b, { foto: f4, nombre: n4, precio: v4 }, c].map((p) => `<div><figure>${foto(p, 1)}<u>+</u></figure><b>${p.nombre}</b>${COP(p.precio)}</div>`).join("")}</div>`;
    $("vit").classList.remove("entra"); void $("vit").offsetWidth; $("vit").classList.add("entra"); marca();
    $("tipos").querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x.dataset.id === elegido));
    const s = $("tipos").querySelector("[aria-pressed=true]"); $("tipos").scrollLeft = s.offsetLeft - $("tipos").offsetLeft - 20;
  }
  $("tipos").innerHTML = NEGOCIOS.map((n) => `<button type="button" data-id="${n.id}">${n.boton}</button>`).join("");
  $("tipos").onclick = (e) => { const b = e.target.closest("button"); if (b) { elegido = b.dataset.id; vitrina(); } };
  caja5.oninput = marca; caja5.onkeydown = (e) => { if (e.key === "Enter") { caja5.blur(); $("tu-tel").scrollIntoView({ block: "center", behavior: quieto ? "auto" : "smooth" }); } };
  // Con el teclado abierto la barra taparía lo que escribe.
  caja5.onfocus = () => { $("barra").hidden = true; $("barra").style.display = "none"; }; caja5.onblur = () => { $("barra").hidden = false; $("barra").style.display = ""; };
  try { caja5.value = localStorage.getItem("contaclub_nombre") || ""; } catch { /* nada */ }

  // ---------- Arranque ----------
  vuelta = inicial ? negocio(inicial).productos.map((p) => ({ p, n: negocio(inicial) })) : ["restaurante", "helados", "ropa", "bar", "barberia", "cafe"].map((id) => ({ p: negocio(id).productos[0], n: negocio(id) }));
  contar(inicial); vitrina(); pasar(); if (quieto) { [...$("sol-p").children].forEach((d, i) => d.classList.toggle("is-on", i === 3)); $("queda").textContent = COP(585000); $("d3-n").textContent = COP(1240000); } else { alPaso.sol(0); mirar(); }

  // La barra acompaña desde que se pierde el botón de arriba hasta el cierre.
  const vistos = new Set(), ojo = new IntersectionObserver((es) => { es.forEach((e) => vistos[e.isIntersecting ? "add" : "delete"](e.target)); $("barra").classList.toggle("is-on", !vistos.size); }, { threshold: .1 });
  [$("cta"), $("fin-cta"), $("tu-cta")].forEach((x) => ojo.observe(x));
  const llega = new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) return; llega.unobserve(e.target); if (e.target.id === "pico") e.target.classList.add("is-on"); else vender(e.target.id, { tuyo: 47000, mas: 64000, precio: 58000 }[e.target.id]); }), { threshold: .2 });
  ["pico", "tuyo", "mas", "precio"].forEach((x) => llega.observe($(x)));
  new IntersectionObserver(([e], o) => { if (!e.isIntersecting) return; o.disconnect(); const d = $("fin-f"), c = clip(ultimo); if (c) { d.insertAdjacentHTML("beforeend", c); andar(d); } }, { rootMargin: "300px" }).observe($("cierre"));

  // Los precios salen del Admin. Si no cargan, la página se entiende igual.
  const PARA = { 1: "Ordena tus ventas y tus cuentas desde el mostrador.", 2: "Tus clientes piden solos desde su celular.", 3: "Suma inventario, caja, equipo y videos en tus productos." };
  import("https://elclubdelagente.com/supabase.js").then(({ supabase }) => supabase.from("contaclub_planes").select("nombre,mensualidad,nivel").eq("activo", true).order("orden")).then(({ data }) => {
    const l = (data || []).filter((p) => p.mensualidad != null); if (!l.length) return;
    const top = l.find((p) => p.nivel !== 1) || l[0];
    $("planes").innerHTML = l.map((p) => `<li class="${p === top ? "es-top" : ""}"><b>${esc(p.nombre)}</b><strong>${COP(p.mensualidad)}<small> al mes</small></strong><span>${PARA[p.nivel] || PARA[2]}</span></li>`).join(""); $("planes").hidden = false;
    $("pre-dia").textContent = `Después, el plan ${top.nombre} te sale en ${COP(top.mensualidad / 30)} al día.`; $("pre-dia").hidden = false;
  }).catch(() => {});
})();
