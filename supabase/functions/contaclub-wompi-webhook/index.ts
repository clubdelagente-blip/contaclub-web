// ContaClub -- recibe los avisos de Wompi y activa/renueva la cuenta.
// Desplegar con "Verify JWT" APAGADO: Wompi no manda sesión de Supabase; lo
// que prueba que el aviso es suyo es la firma. Secreto: WOMPI_EVENTS_SECRET.
const SUPA = Deno.env.get("SUPABASE_URL");
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

async function sha256(texto: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return new Response("Método no permitido", { status: 405 });
  const secreto = Deno.env.get("WOMPI_EVENTS_SECRET");
  if (!secreto) return new Response("Sin configurar", { status: 503 });

  const evento = await req.json().catch(() => null);
  const campos = evento?.signature?.properties;
  if (!Array.isArray(campos) || !campos.length || !evento.signature.checksum) return new Response("Firma ausente", { status: 400 });
  // deno-lint-ignore no-explicit-any
  const valor = (ruta: string) => String(ruta).split(".").reduce((o: any, k) => o?.[k], evento.data);
  const firma = await sha256(campos.map(valor).join("") + evento.timestamp + secreto);
  if (firma !== String(evento.signature.checksum).toLowerCase()) return new Response("Firma inválida", { status: 401 });

  const t = evento.data?.transaction;
  if (evento.event !== "transaction.updated" || !t?.reference) return new Response("ok");
  // La firma no siempre cubre la referencia, así que la transacción se
  // confirma directo con Wompi antes de tocar la cuenta de nadie.
  const api = evento.environment === "prod" ? "https://production.wompi.co/v1" : "https://sandbox.wompi.co/v1";
  const consulta = await fetch(`${api}/transactions/${encodeURIComponent(t.id)}`, {
    headers: { Authorization: `Bearer ${Deno.env.get("WOMPI_PUBLIC_KEY") || ""}` },
  });
  if (!consulta.ok) return new Response("No se pudo confirmar", { status: 502 }); // Wompi reintenta
  const real = (await consulta.json()).data;

  const r = await fetch(`${SUPA}/rest/v1/rpc/contaclub_aplicar_pago`, {
    method: "POST",
    headers: { apikey: SERVICE!, Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      p_referencia: real.reference, p_wompi_id: real.id, p_estado: real.status,
      p_centavos: real.amount_in_cents, p_moneda: real.currency,
    }),
  });
  const resultado = await r.text();
  console.log(real.reference, real.status, r.status, resultado);
  // Un código distinto de 200 hace que Wompi vuelva a intentar más tarde.
  return r.ok ? new Response("ok") : new Response("Error aplicando el pago", { status: 500 });
});
