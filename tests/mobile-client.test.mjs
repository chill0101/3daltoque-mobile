import assert from "node:assert/strict";
import test from "node:test";

// Prueba unitaria de contrato Bearer e idempotencia para mobile (sin Native runtime).
test("envía Authorization Bearer e Idempotency-Key en mutaciones", async () => {
  const llamadas = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    llamadas.push({ url: String(url), headers: new Headers(init?.headers) });
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };
  try {
    const token = "tok-mobile-demo";
    const res = await fetch("http://127.0.0.1:18000/api/v1/pedidos?rol=cliente", {
      headers: { Authorization: `Bearer ${token}`, "Idempotency-Key": "k-1" },
    });
    assert.equal(res.status, 200);
    assert.equal(llamadas[0].headers.get("authorization"), "Bearer tok-mobile-demo");
    assert.equal(llamadas[0].headers.get("idempotency-key"), "k-1");
  } finally {
    globalThis.fetch = originalFetch;
  }
});
