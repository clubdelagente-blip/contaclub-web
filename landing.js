/* ============================================================
   ContaClub, movimiento de la portada. Sin librerías. Con "reducir
   movimiento" activo en el equipo, todo queda visible y quieto.
   ============================================================ */
(function () {
  // Número de ventas con indicativo (ej. "573001234567"). Vacío = sin botones.
  const WHATSAPP = "";
  // Casos reales, solo con permiso del negocio:
  // { nombre, foto: "marca/casos/x.jpg", texto, enlace: "Carta.html?aliado=..." }
  const CASOS = [];

  const $ = (id) => document.getElementById(id);
  const raiz = document.documentElement;
  const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const COP = (n) => "$" + new Intl.NumberFormat("es-CO").format(Math.round(n));
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  if (!quieto) raiz.classList.add("mueve");

  function contar(el, de, a, ms = 800) {
    if (quieto) { el.textContent = COP(a); return; }
    const t0 = performance.now();
    (function paso(t) {
      const p = Math.min(Math.max((t - t0) / ms, 0), 1);
      el.textContent = COP(de + (a - de) * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(paso);
    })(t0);
  }
  const ICO = {
    corazon: "M12 20S3.5 15 3.5 9A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8.5 2c0 6-8.5 11-8.5 11z",
    chat: "M4 5h16v11H10l-4.5 4v-4H4z", compartir: "M4 12v7h16v-7M12 15V4M8 7.5L12 4l4 3.5",
  };
  const ico = (n) => `<svg viewBox="0 0 24 24"><path d="${ICO[n]}"/></svg>`;
  const productoHtml = (p, demo, i) => `
    <article class="plato">
      <img src="fotos/${p.foto}.webp" alt="${demo ? p.nombre : ""}"${i ? ' loading="lazy"' : ""}>
      <div class="plato__info">${demo ? `<button type="button" class="elegir" aria-label="Elegir ${p.nombre}">Elegir</button>` : `<b class="elegir">Elegir</b>`}
        <span>${COP(p.precio)}</span><strong>${p.nombre}</strong><small>${p.detalle}</small></div>
      <div class="acciones">${demo ? `<button type="button" aria-pressed="false" aria-label="Me gusta ${p.nombre}">${ico("corazon")}</button>` : `<span>${ico("corazon")}</span>`}<span aria-hidden="true">${ico("chat")}</span><span aria-hidden="true">${ico("compartir")}</span></div>
    </article>`;
  const arribaHtml = (n) => `<div class="feed__arriba" style="--neg:${n.color}"><span class="feed__logo">${n.nombre.split(" ").pop()[0]}</span><div class="feed__cats">${n.productos.map((p, i) => `<span aria-current="${!i}">${p.cat}</span>`).join("")}</div></div>`;

  /* ---------- Navegación, título y cinta ---------- */
  const nav = $("nav");
  const fijar = () => nav.classList.toggle("is-fija", scrollY > 30);
  addEventListener("scroll", fijar, { passive: true }); fijar();

  const titulo = $("hero-titulo");
  if (!quieto) {
    const texto = titulo.textContent;
    titulo.setAttribute("aria-label", texto);
    titulo.innerHTML = texto.split(" ").map((p, i) => `<span class="pal" aria-hidden="true"><span style="--i:${i}">${p}</span></span>`).join(" ");
  }
  // QR decorativo: no lleva a ninguna parte
  (function () {
    const n = 21; let r = "";
    const ojo = (x, y) => `<rect x="${x + .5}" y="${y + .5}" width="6" height="6" rx="1.8" fill="none" stroke="currentColor"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx=".9" fill="#FF6A3D"/>`;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      if ((x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12)) continue;
      if ((x * 7 + y * 13 + x * y * 5) % 11 < 5) r += `<rect x="${x + .07}" y="${y + .07}" width=".86" height=".86" rx=".25"/>`;
    }
    $("qr").innerHTML = `<svg viewBox="0 0 21 21" fill="currentColor">${r}${ojo(0, 0)}${ojo(14, 0)}${ojo(0, 14)}</svg>`;
  })();

  /* ---------- Escena: el viaje de un pedido, en cuatro negocios ---------- */
  const escena = $("escena");
  const casos = ["restaurante", "bar", "ropa", "barberia"].map((id) => NEGOCIOS.find((n) => n.id === id));
  const base = [412000, 1240000, 874000, 325000];
  $("fondos").innerHTML = "<i></i>".repeat(casos.length);
  $("rubros").innerHTML = casos.map((n) => `<li>${n.boton}</li>`).join("");
  const fondos = [...$("fondos").children], rubros = [...$("rubros").children];
  const cargar = (k) => { const n = casos[k % casos.length]; fondos[k % casos.length].style.backgroundImage ||= `url(fotos/${n.fondo}.webp)`; new Image().src = `fotos/${n.productos[0].foto}.webp`; };
  const filaHtml = (p, lugar, estado, nuevo) => `<li class="${nuevo ? "nuevo" : ""}"><img src="fotos/${p.foto}.webp" alt=""><div><b>${lugar}</b><small>${estado}</small></div><span>${COP(p.precio)}</span></li>`;
  function montar(k) {
    const n = casos[k], [p, q, r] = n.productos;
    const otro = (x) => n.lugar.startsWith("Mesa") ? `Mesa ${x}` : "Para recoger";
    cargar(k);
    fondos.forEach((f, i) => f.classList.toggle("is-on", i === k));
    rubros.forEach((f, i) => f.classList.toggle("is-on", i === k));
    $("c-plato").innerHTML = productoHtml(p) + arribaHtml(n);
    $("c-fondo").style.backgroundImage = `url(fotos/${n.fondo}.webp)`;
    $("c-lugar").textContent = `${n.lugar}, ${COP(p.precio)}`;
    $("p-nombre").textContent = n.nombre;
    $("p-total").textContent = COP(base[k]);
    $("p-lista").innerHTML = filaHtml(q, otro(1), "Entregado") + filaHtml(r, otro(9), "Entregado");
  }
  function llegar(k) {
    const n = casos[k], p = n.productos[0], lista = $("p-lista");
    lista.insertAdjacentHTML("afterbegin", filaHtml(p, n.lugar, "Nuevo pedido", true));
  }
  let pausado = false, visible = true;
  const poner = (n) => { escena.dataset.paso = n; };
  async function tramo(ms) {
    for (let t = 0; t < ms; t += 100) { await espera(100); while (pausado || !visible || document.hidden) await espera(200); }
  }
  async function viaje() {
    for (let k = 0; ; k = (k + 1) % casos.length) {
      if (k || escena.dataset.vuelta) { poner(1); await tramo(250); montar(k); }
      escena.dataset.vuelta = 1;
      poner(1); await tramo(1700);
      poner(2); cargar(k + 1); await tramo(1700);
      poner(3); await tramo(450);
      poner(4); await tramo(550);
      llegar(k); await tramo(700);
      const p = casos[k].productos[0];
      contar($("p-total"), base[k], base[k] + p.precio, 1000);
      poner(5); await tramo(3000);
    }
  }
  montar(0);
  if (quieto) { llegar(0); $("p-total").textContent = COP(base[0] + casos[0].productos[0].precio); }
  else {
    poner(1);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(escena);
    setTimeout(viaje, 900);
    $("pausa").addEventListener("click", (e) => {
      pausado = !pausado;
      e.currentTarget.setAttribute("aria-label", pausado ? "Reanudar animación" : "Pausar animación");
      e.currentTarget.querySelector("path").setAttribute("d", pausado ? "M8 5.5v13l10-6.5z" : "M9 6v12M15 6v12");
    });
  }

  /* ---------- Carta que se prueba ---------- */
  const feed = $("feed"), cats = $("feed-cats"), tel = $("tel-demo"), demo = tel.parentElement, barra = $("feed-pedido");
  let cuenta = [], vigia;
  function pintarPedido() {
    const on = cuenta.length > 0;
    barra.classList.toggle("is-on", on); tel.classList.toggle("con-pedido", on);
    if (!on) return;
    barra.children[0].textContent = cuenta.length === 1 ? "1 producto" : `${cuenta.length} productos`;
    barra.children[1].textContent = COP(cuenta.reduce((s, n) => s + n, 0));
  }
  function abrirNegocio(n) {
    $("tipos").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.id === n.id));
    demo.style.setProperty("--neg", n.color);
    $("feed-logo").textContent = n.nombre.split(" ").pop()[0];
    feed.innerHTML = n.productos.map((p, i) => productoHtml(p, true, i)).join("");
    feed.scrollTop = 0;
    cats.innerHTML = n.productos.map((p, i) => `<button type="button" data-i="${i}">${p.cat}</button>`).join("");
    cuenta = []; pintarPedido();
    const platos = [...feed.children];
    vigia?.disconnect();
    vigia = new IntersectionObserver((es) => es.forEach((e) => {
      e.target.classList.toggle("is-vista", e.isIntersecting);
      if (!e.isIntersecting) return;
      const b = cats.children[platos.indexOf(e.target)];
      [...cats.children].forEach((c) => c.setAttribute("aria-current", c === b));
      cats.scrollTo({ left: b.offsetLeft - cats.offsetLeft - 30, behavior: quieto ? "auto" : "smooth" });
    }), { root: feed, threshold: .6 });
    platos.forEach((p) => vigia.observe(p));
    platos.forEach((el, i) => {
      const b = el.querySelector(".elegir");
      b.addEventListener("click", () => { cuenta.push(n.productos[i].precio); pintarPedido(); b.textContent = "Agregado"; setTimeout(() => { b.textContent = "Elegir"; }, 1100); });
      const c = el.querySelector(".acciones button");
      c.addEventListener("click", () => c.setAttribute("aria-pressed", c.getAttribute("aria-pressed") !== "true"));
    });
  }
  cats.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) feed.scrollTo({ top: b.dataset.i * feed.clientHeight, behavior: quieto ? "auto" : "smooth" }); });
  $("tipos").innerHTML = NEGOCIOS.map((n) => `<button type="button" data-id="${n.id}">${n.boton}</button>`).join("");
  $("tipos").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    abrirNegocio(NEGOCIOS.find((n) => n.id === b.dataset.id));
    demo.classList.remove("cambia"); void demo.offsetWidth; demo.classList.add("cambia");
  });
  abrirNegocio(NEGOCIOS[0]);

  /* ---------- Entradas al hacer scroll ---------- */
  $("sellos").innerHTML = Array.from({ length: 10 }, (_, i) => `<i class="${i < 7 ? "on" : ""}" style="--n:${i}"></i>`).join("");
  const ver = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    ver.unobserve(e.target); e.target.classList.add("is-in");
    const c = e.target.querySelector("[data-cuenta]");
    if (c) contar(c, 0, +c.dataset.cuenta, 1500);
  }), { threshold: .18 });
  document.querySelectorAll("[data-entra], .cierre__iso").forEach((el) => ver.observe(el));

  /* ---------- WhatsApp y casos ---------- */
  if (WHATSAPP) document.querySelectorAll("[data-whatsapp]").forEach((a) => {
    a.href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent("Hola, quiero saber más de ContaClub para mi negocio.")}`;
    a.target = "_blank"; a.rel = "noopener"; a.hidden = false;
  });
  if (CASOS.length) {
    $("casos-lista").innerHTML = CASOS.map((c) => `<article class="caso"><img src="${esc(c.foto)}" alt="${esc(c.nombre)}" loading="lazy"><div><h3>${esc(c.nombre)}</h3><p>${esc(c.texto)}</p>${c.enlace ? `<a href="${esc(c.enlace)}">Ver su carta</a>` : ""}</div></article>`).join("");
    $("casos").hidden = false;
  }
})();
