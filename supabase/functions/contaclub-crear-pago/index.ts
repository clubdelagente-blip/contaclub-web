// ContaClub -- arma el link de pago de Wompi para el negocio que tiene la
// sesión abierta. El monto sale del plan guardado en la base, nunca de lo que
// mande el navegador. Secretos: WOMPI_PUBLIC_KEY y WOMPI_INTEGRITY_SECRET.
const SUPA = Deno.env.get("SUPABASE_URL");
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const SITIO = "https://contaclub.online";
const CORS = {
  "Access-Control-Allow-Origin": SITIO,
  "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { ...CORS, "Content-Type": "application/json" } });

async function rest(ruta: string, opciones: RequestInit = {}) {
  const r = await fetch(`${SUPA}/rest/v1/${ruta}`, {
    ...opciones,
    headers: { apikey: SERVICE!, Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json", Prefer: "return=minimal" },
  });
  if (!r.ok) throw new Error(`REST ${r.status}: ${await r.text()}`);
  const texto = await r.text();
  return texto ? JSON.parse(texto) : null;
}
async function sha256(texto: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);
  try {
    const llave = Deno.env.get("WOMPI_PUBLIC_KEY");
    const integridad = Deno.env.get("WOMPI_INTEGRITY_SECRET");
    if (!llave || !integridad) return json({ error: "El pago en línea todavía no está configurado" }, 503);

    const quien = await fetch(`${SUPA}/auth/v1/user`, {
      headers: { apikey: SERVICE!, Authorization: req.headers.get("Authorization") || "" },
    });
    if (!quien.ok) return json({ error: "Inicia sesión de nuevo" }, 401);
    const usuario = await quien.json();

    const [negocio] = await rest(`aliados?user_id=eq.${usuario.id}&select=id,contaclub_plan_id,contaclub_implementacion_pagada,contaclub_pagado_hasta&limit=1`);
    if (!negocio) return json({ error: "No encontramos tu negocio" }, 404);
    if (!negocio.contaclub_plan_id) return json({ error: "Elige un plan primero" }, 400);
    const [plan] = await rest(`contaclub_planes?id=eq.${negocio.contaclub_plan_id}&select=id,mensualidad,implementacion`);
    if (!plan) return json({ error: "Ese plan ya no existe" }, 400);

    // Plan fijo: un mes, más la implementación solo en el primer pago.
    // Plan por %: únicamente su implementación, que es opcional.
    const fijo = plan.mensualidad != null;
    const impl = Number(plan.implementacion || 0);
    const cobraImpl = impl > 0 && !negocio.contaclub_implementacion_pagada && (!fijo || !negocio.contaclub_pagado_hasta);
    const monto = (fijo ? Number(plan.mensualidad) : 0) + (cobraImpl ? impl : 0);
    if (!monto) return json({ error: "No tienes nada pendiente por pagar" }, 400);

    const referencia = `cc-${crypto.randomUUID()}`;
    await rest("contaclub_pagos", {
      method: "POST",
      body: JSON.stringify({ referencia, negocio_id: negocio.id, plan_id: plan.id, monto, meses: fijo ? 1 : 0, incluye_implementacion: cobraImpl }),
    });

    const centavos = String(monto * 100);
    const url = new URL("https://checkout.wompi.co/p/");
    url.searchParams.set("public-key", llave);
    url.searchParams.set("currency", "COP");
    url.searchParams.set("amount-in-cents", centavos);
    url.searchParams.set("reference", referencia);
    url.searchParams.set("signature:integrity", await sha256(`${referencia}${centavos}COP${integridad}`));
    url.searchParams.set("redirect-url", `${SITIO}/pagar-implementacion.html?ref=${referencia}`);
    if (usuario.email) url.searchParams.set("customer-data:email", usuario.email);
    return json({ url: url.toString() });
  } catch (e) {
    console.error(e);
    return json({ error: "No pudimos preparar el pago. Intenta de nuevo." }, 500);
  }
});
