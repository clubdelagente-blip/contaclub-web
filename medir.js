/* ContaClub, medición de anuncios (píxel de Meta). Con PIXEL vacío no carga
   nada ni envía nada. El número sale de Meta: Administrador de eventos. */
(() => {
  const PIXEL = "";
  // Espera un momento a que salga el aviso antes de cambiar de página.
  window.medir = (evento, datos) => {
    if (!PIXEL || !window.fbq) return Promise.resolve();
    fbq("track", evento, datos); return new Promise((r) => setTimeout(r, 350));
  };
  if (!PIXEL) return;
  const f = window.fbq = function () { f.callMethod ? f.callMethod.apply(f, arguments) : f.queue.push(arguments); };
  window._fbq = f; f.push = f; f.loaded = true; f.version = "2.0"; f.queue = [];
  document.head.append(Object.assign(document.createElement("script"), { async: true, src: "https://connect.facebook.net/en_US/fbevents.js" }));
  fbq("init", PIXEL); fbq("track", "PageView");
})();
