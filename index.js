/* ============================================================
   ContaClub, planes de la portada. Salen de contaclub_planes (lo que se
   edita en admin.html), nunca quemados acá. Elegir un plan solo GUARDA la
   elección (localStorage) y manda a registro.html: se asigna a la fila de
   "aliados" al crear la cuenta (ver registro.js).
   ============================================================ */
import { supabase } from 'https://elclubdelagente.com/supabase.js';
import { total, cada, descuento, periodosHtml } from './precios.js?v=1';

const nf = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 2 });
const COP = (n) => "$" + nf.format(Math.round(n || 0));
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const A_LA_VISTA = 4;
let meses = 1;

// El Admin escribe las características como texto libre: se descartan los
// títulos ("Incluye:"), la frase de presentación y el beneficio especial,
// que ya se explica junto al precio.
function beneficios(texto) {
  const lineas = String(texto || "").split("\n").map(l => l.trim()).filter(Boolean);
  const corte = lineas.findIndex(l => l.endsWith(":"));
  const lista = [];
  const suma = corte >= 0 && lineas[corte].match(/todo lo del plan (b[aá]sico|pro)/i);
  if (suma) lista.push(`Todo lo del plan ${/pro/i.test(suma[1]) ? "Pro" : "Básico"}`);
  lineas.slice(corte + 1).forEach(l => { if (!l.endsWith(":") && !/^beneficio especial/i.test(l)) lista.push(l.replace(/\.$/, "")); });
  return lista;
}
const items = (l) => `<ul>${l.map(t => `<li>${esc(t)}</li>`).join("")}</ul>`;

function planHtml(p, recomendado) {
  const fijo = p.mensualidad != null;
  const para = p.nivel === 1 ? "Para ordenar tus ventas y tus cuentas desde el mostrador."
    : p.nivel === 3 ? "Para el negocio con equipo que necesita controlar todo."
    : fijo ? "Para que tus clientes pidan solos desde su celular."
    : "Para pagar según lo que vendes.";
  const nota = fijo
    ? meses === 1 ? "Después de tus 7 días gratis. Sin comisión por pedido." : `Pagas ${COP(total(p, meses))} ${cada(meses)}. Ahorras ${COP(p.mensualidad * meses - total(p, meses))}.`
    : `${p.umbral_facturacion != null ? `De lo que factures sobre ${COP(p.umbral_facturacion)} al mes.` : "De tus ventas por la carta, cada mes."}${p.minimo_mensual ? ` Mínimo ${COP(p.minimo_mensual)} desde tu primer mes completo.` : ""}`;
  const lista = beneficios(p.caracteristicas);
  const resto = lista.slice(A_LA_VISTA);
  return `
  <article class="plan${recomendado ? " plan--top" : ""}">
    ${recomendado ? `<span class="plan__sello">Recomendado</span>` : ""}
    <h3>${esc(p.nombre)}</h3>
    <p class="plan__para">${para}</p>
    <p class="plan__precio">${fijo ? `${COP(total(p, meses) / meses)}<small>al mes</small>` : `${nf.format(p.porcentaje_volumen * 100)}%`}</p>
    <p class="plan__nota">${nota}</p>
    <button type="button" class="btn ${recomendado ? "btn--naranja" : "btn--linea"}" data-plan="${esc(p.id)}" aria-label="Probar 7 días gratis, plan ${esc(p.nombre)}">Probar 7 días gratis</button>
    ${items(lista.slice(0, A_LA_VISTA))}
    ${resto.length ? `<details><summary>Ver todo lo que incluye</summary>${items(resto)}</details>` : ""}
  </article>`;
}

async function cargarPlanes() {
  const cont = document.getElementById("planes-lista");
  const { data: planes } = await supabase.from("contaclub_planes").select("*").eq("activo", true).order("orden");
  if (!planes?.length) {
    cont.innerHTML = `<p class="cargando">No pudimos cargar los planes. Recarga la página o <a href="registro.html">crea tu cuenta</a> y elige ahí.</p>`;
    return;
  }
  pintar(planes);
}
function pintar(planes) {
  const cont = document.getElementById("planes-lista");
  // Recomendado: el primer plan con mensualidad fija que trae la carta con QR
  const top = planes.find(p => p.nivel !== 1 && p.mensualidad != null);
  const igual = planes.filter(p => p.mensualidad != null), ref = igual.length && igual.every(p => [3, 6, 12].every(m => descuento(p, m) === descuento(igual[0], m))) ? igual[0] : null;
  cont.innerHTML = `${igual.length ? periodosHtml(ref, meses) : ""}<div class="planes__fila">${planes.map(p => planHtml(p, p === top)).join("")}</div>`;
  cont.querySelectorAll("[data-meses]").forEach(b => b.addEventListener("click", () => {
    meses = Number(b.dataset.meses); pintar(planes); cont.querySelector(`[data-meses="${meses}"]`).focus({ preventScroll: true });
  }));
  cont.querySelectorAll("[data-plan]").forEach(btn => btn.addEventListener("click", () => {
    try { localStorage.setItem("contaclub_plan_id", btn.dataset.plan); localStorage.setItem("contaclub_meses", meses); } catch {}
    location.href = "registro.html";
  }));
}
cargarPlanes();
