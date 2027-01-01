// node --experimental-strip-types --test pruebas/funciones.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
const sha = (t) => createHash("sha256").update(t).digest("hex");
const env = { SUPABASE_URL: "https://s.co", SUPABASE_SERVICE_ROLE_KEY: "svc", WOMPI_PUBLIC_KEY: "pub_test_x", WOMPI_INTEGRITY_SECRET: "int", WOMPI_EVENTS_SECRET: "ev" };
let servir, llamadas, rutas;
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (f) => { servir = f; } };
globalThis.fetch = async (url, o = {}) => {
  llamadas.push({ url: String(url), cuerpo: o.body && JSON.parse(o.body) });
  const r = rutas.find(([p]) => String(url).includes(p));
  return r ? new Response(r[1] === null ? "" : JSON.stringify(r[1]), { status: r[2] || 200 }) : new Response("no", { status: 404 });
};
await import("../supabase/functions/contaclub-crear-pago/index.ts"); const crear = servir;
await import("../supabase/functions/contaclub-wompi-webhook/index.ts"); const webhook = servir;
const post = (cuerpo) => new Request("https://f", { method: "POST", headers: { Authorization: "Bearer u" }, body: JSON.stringify(cuerpo) });

const caso = (neg, plan) => { llamadas = []; rutas = [["auth/v1/user", { id: "u1", email: "a@b.co" }], ["aliados?", [neg]], ["contaclub_planes?", [plan]], ["contaclub_pagos", null, 201]]; };
const NEG = { id: "n1", contaclub_plan_id: "p1", contaclub_implementacion_pagada: false, contaclub_pagado_hasta: null };

test("crear-pago: monto del plan y firma correcta, ignora lo que mande el navegador", async () => {
  caso(NEG, { id: "p1", mensualidad: 49900, implementacion: 0 });
  const u = new URL((await (await crear(post({ monto: 1 }))).json()).url);
  const ref = u.searchParams.get("reference");
  assert.equal(u.searchParams.get("amount-in-cents"), "4990000");
  assert.equal(u.searchParams.get("signature:integrity"), sha(`${ref}4990000COPint`));
  assert.equal(llamadas.at(-1).cuerpo.monto, 49900);
});
test("crear-pago: implementación solo la primera vez, y Premium paga solo esa", async () => {
  const monto = async (n, p) => { caso(n, p); await crear(post({})); return llamadas.at(-1).cuerpo; };
  const conImpl = { id: "p1", mensualidad: 50000, implementacion: 100000 };
  assert.equal((await monto(NEG, conImpl)).monto, 150000);
  assert.equal((await monto({ ...NEG, contaclub_pagado_hasta: "2027-01-01" }, conImpl)).monto, 50000);
  const prem = await monto(NEG, { id: "p1", mensualidad: null, implementacion: 400000 });
  assert.deepEqual([prem.monto, prem.meses, prem.incluye_implementacion], [400000, 0, true]);
});
test("crear-pago: sin sesión no hay link", async () => {
  llamadas = []; rutas = [["auth/v1/user", {}, 401]];
  assert.equal((await crear(post({}))).status, 401);
});

const evento = (secreto = "ev") => {
  const t = { id: "t1", status: "APPROVED", amount_in_cents: 4990000, reference: "cc-falsa", currency: "COP" };
  return { event: "transaction.updated", environment: "test", timestamp: 99, data: { transaction: t },
    signature: { properties: ["transaction.id", "transaction.status", "transaction.amount_in_cents"], checksum: sha(`t1APPROVED499000099${secreto}`).toUpperCase() } };
};
test("webhook: firma inválida no toca nada", async () => {
  llamadas = []; rutas = [];
  assert.equal((await webhook(post(evento("otro")))).status, 401);
  assert.equal(llamadas.length, 0);
});
test("webhook: aplica la transacción que confirma Wompi, no la del aviso", async () => {
  llamadas = []; rutas = [["sandbox.wompi.co/v1/transactions/t1", { data: { id: "t1", status: "APPROVED", amount_in_cents: 4990000, reference: "cc-real", currency: "COP" } }], ["rpc/contaclub_aplicar_pago", "aprobado"]];
  assert.equal((await webhook(post(evento()))).status, 200);
  assert.equal(llamadas.at(-1).cuerpo.p_referencia, "cc-real");
});
test("webhook: si la base falla, Wompi debe reintentar", async () => {
  llamadas = []; rutas = [["sandbox.wompi.co", { data: {} }], ["rpc/", "x", 500]];
  assert.equal((await webhook(post(evento()))).status, 500);
});
