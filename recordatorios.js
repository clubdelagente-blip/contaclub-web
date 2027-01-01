/* ============================================================
   ContaClub — el recordatorio que manda el Admin, arriba del panel y de la
   pantalla para renovar. Si falta la tabla (supabase/09_recordatorios.sql) no
   se muestra nada.
   ============================================================ */
import { supabase } from 'https://elclubdelagente.com/supabase.js';

async function iniciar() {
  const { data: { session } } = await supabase.auth.getSession(); if (!session) return;
  const { data: n } = await supabase.from("aliados").select("id, contaclub_pagado_hasta").eq("user_id", session.user.id).maybeSingle(); if (!n) return;
  const { data, error } = await supabase.from("contaclub_recordatorios").select("id, mensaje, vence, creado_en").eq("negocio_id", n.id).eq("canal", "panel").is("cerrado_en", null).order("creado_en", { ascending: false }).limit(1);
  const r = data?.[0]; if (error || !r) return;
  if (r.vence && n.contaclub_pagado_hasta > r.vence) return; // ya pagó
  const donde = document.querySelector(".cc-main") || document.querySelector(".hoja__cuerpo"); if (!donde) return;
  const enPanel = donde.matches(".cc-main"), c = document.createElement("section"); c.className = "recado"; c.setAttribute("aria-label", "Mensaje de ContaClub");
  c.innerHTML = `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M54 20a10 10 0 0 0-10-10H20a10 10 0 0 0-10 10v24a10 10 0 0 0 10 10h24a10 10 0 0 0 10-10" fill="none" stroke="#17795A" stroke-width="10" stroke-linecap="round"/><rect x="25" y="25" width="14" height="14" rx="4" fill="#FF6A3D"/></svg>
    <div><b>Mensaje de ContaClub</b><p></p></div><span>${enPanel && r.vence ? `<a href="${n.contaclub_pagado_hasta ? "pagar-implementacion.html" : "empezar.html#pago"}">Ver cómo pagar</a>` : ""}<button type="button">Entendido</button></span>`;
  c.querySelector("p").textContent = r.mensaje;
  c.querySelector("button").onclick = () => { c.remove(); supabase.rpc("contaclub_recordatorio_visto", { p_id: r.id, p_cerrar: true }).then(() => {}); };
  donde.prepend(c);
  await supabase.rpc("contaclub_recordatorio_visto", { p_id: r.id });
}
iniciar();
