/* ============================================================
   ContaClub — el video que enseña a usar la plataforma.
   Sale solo la primera vez que se abre el panel y queda a la mano en Inicio,
   en el menú y en cada paso de la configuración ("Ver cómo se hace"), que lo
   abre en el capítulo de ese paso. Hay dos grabaciones, una con la pantalla del
   computador y otra con la del celular: se usa la que se parece a la suya.
   Los capítulos (video/capitulos.js) se generan al grabar: ver video/LEEME.md.
   ============================================================ */
import { CAPITULOS, VERSION } from './video/capitulos.js?v=1';

const celular = matchMedia("(max-width: 860px)");
const esc = (t) => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const reloj = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
export const hayVideo = (paso) => CAPITULOS.some(c => c.paso === paso);

// Los que no son un paso de la lista llevan un triángulo en vez de número.
const PUNTO = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M4 2.500v7l5.500-3.500z" fill="currentColor"/></svg>';
let caja = null;
export function abrirVideo(paso) {
  if (caja) return;
  const cual = celular.matches ? "cel" : "pc", dur = CAPITULOS.at(-1)[cual] + CAPITULOS.at(-1).dura[cual];
  const desde = CAPITULOS.find(c => c.paso === paso)?.[cual] || 0;
  caja = document.createElement("dialog"); caja.className = `vg vg--${cual}`; caja.setAttribute("aria-labelledby", "vg-t");
  caja.innerHTML = `<header><div><h2 id="vg-t" tabindex="-1" autofocus>Aprende a usar ContaClub</h2><p>${Math.round(dur / 60)} minutos. Puedes verlo por partes.</p></div><button type="button" class="vg__x" aria-label="Cerrar el video"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></header>
    <div class="vg__cuerpo"><video controls playsinline preload="metadata" poster="video/guia-${cual}.webp?v=${VERSION}" src="video/guia-${cual}.mp4?v=${VERSION}"></video>
    <ol>${CAPITULOS.map((c) => `<li><button type="button" data-t="${c[cual]}"><i>${c.n || PUNTO}</i><span>${esc(c.titulo)}</span><small>${reloj(c[cual])}</small></button></li>`).join("")}</ol></div>
    <footer><button type="button" class="vg__listo">${paso ? "Volver a lo mío" : "Empezar a configurar"}</button></footer>`;
  document.body.append(caja);
  const v = caja.querySelector("video"), botones = [...caja.querySelectorAll("[data-t]")];
  const ir = (t) => { v.currentTime = t; v.play().catch(() => {}); };
  botones.forEach(b => b.onclick = () => ir(Number(b.dataset.t)));
  v.ontimeupdate = () => {
    const i = botones.findLastIndex(b => v.currentTime >= Number(b.dataset.t) - .2);
    botones.forEach((b, k) => { if (k === i) { if (!b.hasAttribute("aria-current")) { b.setAttribute("aria-current", "true"); if (!v.paused) b.parentNode.parentNode.scrollTo({ top: b.offsetTop - 60, behavior: "smooth" }); } } else b.removeAttribute("aria-current"); });
  };
  v.onerror = () => { v.replaceWith(Object.assign(document.createElement("p"), { className: "vg__mal", textContent: "No pudimos cargar el video. Revisa tu internet e intenta de nuevo." })); };
  const cerrar = () => caja.close();
  caja.querySelector(".vg__x").onclick = caja.querySelector(".vg__listo").onclick = cerrar;
  caja.onclick = (e) => { if (e.target === caja) cerrar(); };
  caja.onclose = () => { v.pause(); caja.remove(); caja = null; };
  caja.showModal();
  if (desde) { v.currentTime = desde; }
  // Con un capítulo pedido por la persona, arranca; si el navegador no deja, queda el botón.
  if (paso) v.play().catch(() => {});
}

/** Lo muestra una sola vez por negocio en este equipo. */
export function primeraVez(id) {
  const clave = "cc_video_" + id;
  try { if (localStorage.getItem(clave)) return; localStorage.setItem(clave, "1"); } catch { return; }
  abrirVideo();
}
