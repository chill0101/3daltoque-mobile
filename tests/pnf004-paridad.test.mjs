import assert from "node:assert/strict";
import test from "node:test";

// PNF-004: Paridad funcional Web (cookie/proxy) vs Mobile (Bearer) contra FastAPI real.
const API_URL = process.env.ALTOQUE_API_URL || "http://127.0.0.1:18000";

test("PNF-004 paridad de contrato público y errores con Bearer", async () => {
  const rSalud = await fetch(`${API_URL}/health/ready`);
  assert.equal(rSalud.status, 200);

  const rCond = await fetch(`${API_URL}/api/v1/condiciones/vigentes`);
  assert.equal(rCond.status, 200);
  const condJson = await rCond.json();
  assert.ok(Array.isArray(condJson.items));

  // Sin token Bearer -> 401 con código estable authentication_required
  const rSin = await fetch(`${API_URL}/api/v1/pedidos?rol=cliente`);
  assert.equal(rSin.status, 401);
  const errSin = await rSin.json();
  assert.equal(errSin.code, "authentication_required");

  // Con token Bearer inválido -> 401 con mismo código estable
  const rInv = await fetch(`${API_URL}/api/v1/pedidos?rol=cliente`, {
    headers: { Authorization: "Bearer invalido-pnf004" },
  });
  assert.equal(rInv.status, 401);
  const errInv = await rInv.json();
  assert.equal(errInv.code, "authentication_required");
});
