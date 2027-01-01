/* ContaClub — cuánto se paga según cada cuánto: un mes, 3, 6 o 12. Los
   descuentos salen de cada plan (se cambian en el Admin). La cuenta es la misma
   de contaclub_total en supabase/06_prueba_y_premium.sql, que es la que manda. */
export const PERIODOS = [[1, "1 mes", "al mes"], [3, "3 meses", "cada 3 meses"], [6, "6 meses", "cada 6 meses"], [12, "1 año", "al año"]];
export const descuento = (p, meses) => meses === 1 ? 0 : Number(p?.[`descuento_${meses}`]) || 0;
export const total = (p, meses) => meses === 1 ? Number(p.mensualidad) : Math.round(Number(p.mensualidad) * meses * (100 - descuento(p, meses)) / 10000) * 100;
export const cada = (meses) => PERIODOS.find(x => x[0] === meses)?.[2] || `cada ${meses} meses`;
export const periodo = (v) => PERIODOS.some(x => x[0] === Number(v)) ? Number(v) : 1;
/** Los botones para elegir. Sin plan no se muestra el descuento. */
export const periodosHtml = (p, meses) => `<div class="cada" role="group" aria-label="Cada cuánto pagas">${PERIODOS.map(([m, t]) => `<button type="button" data-meses="${m}" aria-pressed="${m === meses}">${t}${p && descuento(p, m) ? `<small>${descuento(p, m)}% menos</small>` : ""}</button>`).join("")}</div>`;
