/* ============================================================
   ContaClub, página de ventas para anuncios. Un enlace por clase de
   negocio, para que la página diga lo mismo que el anuncio:
   gratis?n=restaurante | bar | cafe | helados | ropa | barberia | belleza
   ============================================================ */
(() => {
  const $ = (id) => document.getElementById(id), COP = (n) => "$" + Number(n).toLocaleString("es-CO");
  const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches, conVideo = !quieto && navigator.connection?.saveData !== true;
  const MESA = {
    bajada: "Una carta con código QR que recibe pedidos y lleva tus cuentas.",
    suena: ["“¿Me regala la carta?” Y no hay quien atienda.", "El pedido se anotó mal y toca repetirlo.", "Vendiste todo el día y no sabes cuánto te quedó."],
    directo: "Insumos y gastos",
  };
  const CITA = {
    titulo: "Tus servicios y precios, en un solo enlace.", bajada: "Tus clientes ven qué haces y cuánto vale. Tú ves cuánto ganaste.",
    suena: ["Te escriben todo el día a preguntar cuánto vale.", "Cada persona del equipo lleva su propia cuenta.", "Trabajaste toda la semana y no sabes cuánto te quedó."],
    directo: "Comisiones y gastos",
  };
  const TEXTOS = {
    "": { titulo: "Tus clientes piden solos. Tú ves cuánto ganaste.", bajada: "Una carta o catálogo con código QR que recibe pedidos y lleva tus cuentas.", suena: ["Te escriben todo el día a preguntar precios.", "El pedido se anotó mal y toca repetirlo.", "Vendiste todo el mes y no sabes cuánto te quedó."], directo: "Gastaste" },
    restaurante: { ...MESA, titulo: "Tus mesas piden solas. Tú ves cuánto ganaste." },
    bar: { ...MESA, titulo: "Piden otra ronda sin llamar al mesero.", suena: ["Levantan la mano y nadie los ve.", "Al final nadie sabe quién pidió qué.", "Cerraste tarde y no sabes cuánto te quedó."] },
    cafe: { ...MESA, titulo: "Menos fila. Y las cuentas, hechas solas." },
    helados: { ...MESA, titulo: "Arman su helado en el celular. Tú solo lo sirves.", bajada: "Eligen sabores, salsas y toppings. Te llega el pedido listo y la venta queda anotada.", suena: ["“¿Qué toppings tienes?”, cincuenta veces al día.", "Se te olvidó cobrar el adicional.", "Vendiste todo el día y no sabes cuánto te quedó."] },
    ropa: { titulo: "Tu tienda en un enlace, con tallas y precios.", bajada: "Tus clientes ven qué hay y piden. Lo que se agota deja de poder pedirse.", suena: ["“¿Lo tienes en M?” “¿Qué vale?” Todo el día.", "Vendiste una talla que ya no había.", "Vendiste todo el mes y no sabes cuánto te quedó."], directo: "Mercancía y gastos" },
    barberia: CITA, belleza: CITA,
  };
  const pedido = new URLSearchParams(location.search).get("n") || "", inicial = TEXTOS[pedido] ? pedido : "";

  const feed = $("feed"), cats = $("cats"), tel = $("tel"), barra = $("pedido");
  let cuenta = [], vigia;
  const plato = (p, i) => `<article class="plato"><img src="fotos/${p.foto}.webp" alt="${p.nombre}"${i ? ' loading="lazy"' : ""}>${p.video && conVideo ? `<video data-src="videos/${p.video}.mp4" muted loop playsinline preload="none" aria-hidden="true" tabindex="-1"></video>` : ""}<div class="plato__info"><button type="button" class="elegir" aria-label="Elegir ${p.nombre}">Elegir</button><span>${COP(p.precio)}</span><strong>${p.nombre}</strong><small>${p.detalle}</small></div></article>`;
  const mover = (el, si) => { const v = el?.querySelector("video"); if (!v) return; if (!si) return v.pause(); if (!v.src) { v.muted = true; v.src = v.dataset.src; v.onplaying = () => v.classList.add("is-on"); } v.play().catch(() => {}); };
  function pintarPedido() {
    barra.classList.toggle("is-on", !!cuenta.length); tel.classList.toggle("con-pedido", !!cuenta.length);
    barra.children[0].textContent = cuenta.length === 1 ? "1 producto" : `${cuenta.length} productos`; barra.children[1].textContent = COP(cuenta.reduce((s, x) => s + x, 0));
  }
  function mostrar(id) {
    const n = NEGOCIOS.find((x) => x.id === id) || NEGOCIOS[0], t = TEXTOS[id] || TEXTOS[""], p = n.productos[0];
    $("titulo").textContent = t.titulo; $("bajada").textContent = t.bajada; $("f-directo").textContent = t.directo;
    $("suena").innerHTML = t.suena.map((x) => `<li>${x}</li>`).join("");
    $("f-pedido").innerHTML = `<img src="fotos/${p.foto}.webp" alt="" loading="lazy"><div><b>${n.lugar}</b><small>${p.nombre}</small></div><span>${COP(p.precio)}</span>`;
    $("tipos").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.id === id));
    const sel = $("tipos").querySelector("[aria-pressed=true]"); if (sel) $("tipos").scrollLeft = sel.offsetLeft - $("tipos").offsetLeft - 20;
    tel.parentElement.style.setProperty("--neg", n.color); $("logo").textContent = n.nombre.split(" ").pop()[0];
    feed.innerHTML = n.productos.map(plato).join(""); feed.scrollTop = 0; cuenta = []; pintarPedido();
    cats.innerHTML = n.productos.map((x, i) => `<button type="button" data-i="${i}" aria-current="${!i}">${x.cat}</button>`).join("");
    vigia?.disconnect(); const platos = [...feed.children];
    vigia = new IntersectionObserver((es) => es.forEach((e) => { mover(e.target, e.isIntersecting); if (e.isIntersecting) [...cats.children].forEach((c, i) => c.setAttribute("aria-current", i === platos.indexOf(e.target))); }), { threshold: .5 });
    platos.forEach((el, i) => { vigia.observe(el); const b = el.querySelector(".elegir"); b.onclick = () => { cuenta.push(n.productos[i].precio); pintarPedido(); b.textContent = "Agregado"; setTimeout(() => { b.textContent = "Elegir"; }, 1100); }; });
  }
  cats.onclick = (e) => { const b = e.target.closest("button"); if (b) feed.scrollTo({ top: b.dataset.i * feed.clientHeight, behavior: quieto ? "auto" : "smooth" }); };
  $("tipos").innerHTML = NEGOCIOS.map((n) => `<button type="button" data-id="${n.id}">${n.boton}</button>`).join("");
  $("tipos").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; mostrar(b.dataset.id); scrollTo({ top: 0, behavior: quieto ? "auto" : "smooth" }); };
  mostrar(inicial);

  // La barra de abajo sale cuando el botón de arriba ya no se ve, y se va al llegar al cierre.
  const vistos = new Set(), ojo = new IntersectionObserver((es) => { es.forEach((e) => vistos[e.isIntersecting ? "add" : "delete"](e.target)); $("barra").classList.toggle("is-on", !vistos.size); });
  ojo.observe($("cta")); ojo.observe($("cierre"));

  // Los precios salen del Admin. Si no cargan, la página se entiende igual.
  const PARA = { 1: "Ordena tus ventas y tus cuentas desde el mostrador.", 2: "Tus clientes piden solos desde su celular.", 3: "Suma inventario, caja, equipo y videos en tus productos." };
  import("https://elclubdelagente.com/supabase.js").then(({ supabase }) => supabase.from("contaclub_planes").select("nombre,mensualidad,nivel").eq("activo", true).order("orden")).then(({ data }) => {
    const l = (data || []).filter((p) => p.mensualidad != null); if (!l.length) return;
    const top = l.find((p) => p.nivel !== 1);
    $("planes").innerHTML = l.map((p) => `<li class="${p === top ? "es-top" : ""}"><b></b><strong>${COP(p.mensualidad)}<small> al mes</small></strong><span>${PARA[p.nivel] || PARA[2]}</span></li>`).join("");
    l.forEach((p, i) => { $("planes").children[i].querySelector("b").textContent = p.nombre; }); $("planes").hidden = false;
  }).catch(() => {});
})();
