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
  const platoHtml = (p, demo) => `
    <article class="plato" style="--f1:${p.fondo[0]};--f2:${p.fondo[1]}">
      <svg class="plato__arte" viewBox="0 0 300 300" aria-hidden="true">${window.PLATOS[p.arte]}</svg>
      <div class="plato__info">${demo ? `<button type="button" class="elegir" aria-label="Elegir ${p.nombre}">Elegir</button>` : `<span class="elegir">Elegir</span>`}
        <br><span>${COP(p.precio)}</span><strong>${p.nombre}</strong><p>${p.detalle}</p></div>
      ${demo ? `<button type="button" class="corazon" aria-pressed="false" aria-label="Me gusta ${p.nombre}"><svg viewBox="0 0 24 24"><path d="M12 20S3.500 15 3.500 9A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8.500 2c0 6-8.500 11-8.500 11z"/></svg></button>` : ""}
    </article>`;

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
  $("cinta").innerHTML = Array(4).fill(["Restaurantes", "Cafés", "Heladerías", "Pizzerías", "Panaderías", "Comidas rápidas", "Bares", "Juguerías"].map((t) => `<span>${t}</span>`).join("")).join("");

  // QR decorativo: no lleva a ninguna parte
  (function () {
    const n = 21; let r = "";
    const ojo = (x, y) => `<rect x="${x + .5}" y="${y + .5}" width="6" height="6" rx="1.800" fill="none" stroke="currentColor"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx=".9" fill="#FF6A3D"/>`;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      if ((x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12)) continue;
      if ((x * 7 + y * 13 + x * y * 5) % 11 < 5) r += `<rect x="${x + .07}" y="${y + .07}" width=".86" height=".86" rx=".25"/>`;
    }
    $("qr").innerHTML = `<svg viewBox="0 0 21 21" fill="currentColor">${r}${ojo(0, 0)}${ojo(14, 0)}${ojo(0, 14)}</svg>`;
  })();

  /* ---------- Escena: el viaje de un pedido ---------- */
  const escena = $("escena"), feedH = $("hero-feed"), pasos = [...$("pasos").children];
  const menu = [NEGOCIOS[0].platos[0], NEGOCIOS[2].platos[0], NEGOCIOS[1].platos[0], NEGOCIOS[3].platos[0]];
  // El primero se repite al final para que la vuelta no se note
  feedH.innerHTML = [...menu, menu[0]].map((p) => platoHtml(p)).join("");
  let pausado = false, visible = true, total = 384000;
  const poner = (n, marcador) => { escena.dataset.paso = n; pasos.forEach((li, i) => li.classList.toggle("is-on", i < marcador)); };
  async function tramo(ms) {
    for (let t = 0; t < ms; t += 100) { await espera(100); while (pausado || !visible || document.hidden) await espera(200); }
  }
  async function viaje() {
    let i = 0;
    for (;;) {
      poner(1, 1); await tramo(1300);
      i++; feedH.style.transition = ""; feedH.style.transform = `translateY(-${i * 100}%)`;
      poner(2, 2); await tramo(1300);
      const p = menu[i % menu.length];
      poner(3, 2); await tramo(550);
      $("aviso-plato").textContent = p.nombre; $("caja-mas").textContent = "+ " + COP(p.precio);
      poner(4, 3); await tramo(1500);
      contar($("caja-total"), total, total + p.precio); total += p.precio;
      escena.style.setProperty("--hoy", Math.min(1, .5 + i * .125));
      poner(5, 4); await tramo(2600);
      if (i === menu.length) {
        i = 0; total = 384000;
        feedH.style.transition = "none"; feedH.style.transform = "none";
        $("caja-total").textContent = COP(total); escena.style.setProperty("--hoy", .5); void feedH.offsetHeight;
      }
    }
  }
  if (quieto) poner(5, 4);
  else {
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(escena);
    setTimeout(viaje, 1300);
    $("pausa").addEventListener("click", (e) => {
      pausado = !pausado;
      e.currentTarget.setAttribute("aria-label", pausado ? "Reanudar animación" : "Pausar animación");
      e.currentTarget.querySelector("path").setAttribute("d", pausado ? "M8 5.500v13l10-6.500z" : "M9 6v12M15 6v12");
    });
    if (matchMedia("(hover: hover) and (pointer: fine)").matches) $("inicio").addEventListener("pointermove", (e) => {
      escena.style.setProperty("--mx", (e.clientX / innerWidth - .5).toFixed(3));
      escena.style.setProperty("--my", (e.clientY / innerHeight - .5).toFixed(3));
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
    $("feed-logo").textContent = n.letra;
    feed.innerHTML = n.platos.map((p) => platoHtml(p, true)).join("");
    feed.scrollTop = 0;
    cats.innerHTML = n.platos.map((p, i) => `<button type="button" data-i="${i}">${p.cat}</button>`).join("");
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
      b.addEventListener("click", () => { cuenta.push(n.platos[i].precio); pintarPedido(); b.textContent = "Agregado"; setTimeout(() => { b.textContent = "Elegir"; }, 1100); });
      const c = el.querySelector(".corazon");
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
  $("sellos").innerHTML = Array.from({ length: 10 }, (_, i) => `<i style="--n:${i}"></i>`).join("");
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
