/* El celular de las páginas de entrada: va cambiando de negocio. */
(() => {
  const $ = (s) => document.querySelector(s), lienzo = $(".lienzo"); let i = 0;
  const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches, conVideo = !quieto && navigator.connection?.saveData !== true && matchMedia("(min-width: 901px)").matches;
  const pintar = () => {
    const n = window.NEGOCIOS[i++ % window.NEGOCIOS.length];
    document.documentElement.style.setProperty("--neg", n.color);
    $(".cab b").textContent = n.nombre; $(".cab__logo").textContent = n.nombre[0];
    const viejas = [...lienzo.children]; viejas.forEach(v => { v.classList.add("entra"); setTimeout(() => v.remove(), 450); });
    n.productos.forEach((p, k) => {
      const d = document.createElement("div"); d.className = "prod entra";
      const ancho = k === 0;
      d.style.cssText = `--i:${k};--x:${ancho ? 5 : 5 + (k - 1) * 47}%;--y:${ancho ? 18 : 60}%;--an:${ancho ? 90 : 43}%;--al:${ancho ? 40 : 36}%`;
      d.innerHTML = `<div class="prod__f" style="background-image:url(fotos/${p.foto}.webp)">${ancho && p.video && conVideo ? `<video src="videos/${p.video}.mp4" muted loop playsinline onplaying="this.classList.add('is-on')"></video>` : ""}</div><div class="prod__t"><b>${p.nombre}</b><span>$${p.precio.toLocaleString("es-CO")}</span></div><i class="prod__mas"></i>`;
      lienzo.append(d); const v = d.querySelector("video"); if (v) { v.muted = true; v.play().catch(() => {}); }
      setTimeout(() => d.classList.remove("entra"), 60);
    });
  };
  pintar();
  if (!quieto) setInterval(() => { if (!document.hidden) pintar(); }, 4600);
})();
