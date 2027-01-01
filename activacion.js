/* ============================================================
   ContaClub — con qué estado se manda a crear una cuenta. Es solo la
   intención: el que manda es el trigger contaclub_proteger_cobro
   (supabase/06_prueba_y_premium.sql), que le da 7 días de prueba a cada
   cuenta nueva y la deja activa sin creerle al navegador.
   ============================================================ */
import { supabase } from 'https://elclubdelagente.com/supabase.js';

export async function calcularActivoInicial(planId) {
  if (!planId) return false; // sin plan: lo elige al terminar la prueba
  const { data: plan } = await supabase.from("contaclub_planes").select("mensualidad").eq("id", planId).maybeSingle();
  return !!plan && plan.mensualidad == null;
}
