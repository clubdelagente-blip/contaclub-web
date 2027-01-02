/* ============================================================
   ContaClub — el video que enseña a usar la plataforma.
   Sale solo la primera vez que se abre el panel y queda a la mano en Inicio,
   en el menú y en cada paso de la configuración ("Ver cómo se hace"), que lo
   abre en el capítulo de ese paso. Hay dos grabaciones, una con la pantalla del
   computador y otra con la del celular: se usa la que se parece a la suya.
   Y hay una guía por clase de negocio (heladería, comida, tienda y servicios):
   cada quien ve la suya y puede cambiar a otra arriba del video.
   Los capítulos (video/capitulos.js) se generan al grabar: ver video/LEEME.md.
   ============================================================ */
import { GUIAS, VERSION } from './video/capitulos.js?v=2';

const celular = matchMedia("(max-width: 860px)");
const esc = (t) => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const reloj = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const DE = { heladeria: "helados", restaurante: "restaurante", bar: "restaurante", cafeteria: "restaurante", barberia: "servicio", estetica: "servicio", ropa: "tienda", tienda: "tienda", otro: "tienda" };
const NOMBRES = { restaurante: "Comida y bebida", helados: "Heladería", tienda: "Tienda", servicio: "Servicios" };
const guiaDe = (tipo) => DE[tipo] || "restaurante";
export const hayVideo = (paso, tipo) => GUIAS[guiaDe(tipo)].some(c => c.paso === paso);

// Los que no son un paso de la lista llevan un triángulo en vez de número.
const PUNTO = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M4 2.500v7l5.500-3.500z" fill="currentColor"/></svg>';
let caja = null;
/** paso: en qué capítulo empieza. tipo: aliados.carta_tipo_negocio. */
export function abrirVideo(paso, tipo) {
  if (caja) return;
  const cual = celular.matches ? "cel" : "pc"; let guia = guiaDe(tipo), v, botones;
  caja = document.createElement("dialog"); caja.className = `vg vg--${cual}`; caja.setAttribute("aria-labelledby", "vg-t");
  caja.innerHTML = `<header><div><h2 id="vg-t" tabindex="-1" autofocus>Aprende a usar ContaClub</h2><p></p></div><button type="button" class="vg__x" aria-label="Cerrar el video"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></header>
    <div class="vg__tipos" role="group" aria-label="Ejemplo según tu negocio">${Object.entries(NOMBRES).sort(([a], [b]) => (b === guia) - (a === guia)).map(([k, t]) => `<button type="button" data-guia="${k}">${t}</button>`).join("")}</div>
    <div class="vg__cuerpo"></div>
    <footer><button type="button" class="vg__listo">${paso ? "Volver a lo mío" : "Empezar a configurar"}</button></footer>`;
  const ir = (t) => { v.currentTime = t; v.play().catch(() => {}); };
  function poner(desde, arranca) {
    const caps = GUIAS[guia], ult = caps.at(-1), archivo = `video/guia-${guia}-${cual}`;
    v?.pause(); caja.querySelector("header p").textContent = `${Math.round((ult[cual] + ult.dura[cual]) / 60)} minutos. Puedes verlo por partes.`;
    caja.querySelectorAll("[data-guia]").forEach(b => b.setAttribute("aria-pressed", b.dataset.guia === guia));
    caja.querySelector(".vg__cuerpo").innerHTML = `<video controls playsinline preload="metadata" poster="video/guia-${cual}.webp" src="${archivo}.mp4?v=${VERSION}"></video>
      <ol>${caps.map((c) => `<li><button type="button" data-t="${c[cual]}"><i>${c.n || PUNTO}</i><span>${esc(c.titulo)}</span><small>${reloj(c[cual])}</small></button></li>`).join("")}</ol>`;
    v = caja.querySelector("video"); botones = [...caja.querySelectorAll("[data-t]")];
    botones.forEach(b => b.onclick = () => ir(Number(b.dataset.t)));
    v.ontimeupdate = () => {
      const i = botones.findLastIndex(b => v.currentTime >= Number(b.dataset.t) - .2);
      botones.forEach((b, k) => { if (k === i) { if (!b.hasAttribute("aria-current")) { b.setAttribute("aria-current", "true"); if (!v.paused) b.parentNode.parentNode.scrollTo({ top: b.offsetTop - 60, behavior: "smooth" }); } } else b.removeAttribute("aria-current"); });
    };
    v.onerror = () => { v.replaceWith(Object.assign(document.createElement("p"), { className: "vg__mal", textContent: "No pudimos cargar el video. Revisa tu internet e intenta de nuevo." })); };
    if (desde) v.currentTime = desde;
    if (arranca) v.play().catch(() => {});
  }
  // Al cambiar de ejemplo sigue en el mismo capítulo, si esa guía lo tiene.
  caja.querySelectorAll("[data-guia]").forEach(b => b.onclick = () => {
    if (b.dataset.guia === guia) return;
    const t = v.currentTime || 0, c = GUIAS[guia].findLast(c => t >= c[cual] - .2), sonaba = !v.paused; guia = b.dataset.guia;
    poner(GUIAS[guia].find(x => (c?.paso && x.paso === c.paso) || x.titulo === c?.titulo)?.[cual] || 0, sonaba);
  });
  document.body.append(caja);
  const cerrar = () => caja.close();
  caja.querySelector(".vg__x").onclick = caja.querySelector(".vg__listo").onclick = cerrar;
  caja.onclick = (e) => { if (e.target === caja) cerrar(); };
  caja.onclose = () => { v.pause(); caja.remove(); caja = null; };
  caja.showModal();
  // Con un capítulo pedido por la persona, arranca; si el navegador no deja, queda el botón.
  poner(GUIAS[guia].find(c => c.paso === paso)?.[cual] || 0, !!paso);
}

/** Lo muestra una sola vez por negocio en este equipo. */
export function primeraVez(id, tipo) {
  const clave = "cc_video_" + id;
  try { if (localStorage.getItem(clave)) return; localStorage.setItem(clave, "1"); } catch { return; }
  abrirVideo(null, tipo);
}
