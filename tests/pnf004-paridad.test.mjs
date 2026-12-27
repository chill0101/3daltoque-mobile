import assert from "node:assert/strict";
import crypto from "node:crypto";
import test from "node:test";

// PNF-004: Paridad funcional completa Web (cookie/proxy) vs Mobile (Bearer) contra Better Auth + FastAPI reales.
const API_URL = process.env.ALTOQUE_API_URL || "http://127.0.0.1:18000";
const AUTH_URL = process.env.ALTOQUE_AUTH_URL || "http://127.0.0.1:13000";

test("PNF-004 paridad autenticada completa con Bearer y Better Auth", async () => {
  const rSalud = await fetch(`${API_URL}/health/ready`);
  assert.equal(rSalud.status, 200);

  const rCond = await fetch(`${API_URL}/api/v1/condiciones/vigentes`);
  assert.equal(rCond.status, 200);
  const condJson = await rCond.json();
  assert.ok(Array.isArray(condJson.items) && condJson.items.length >= 1);
  const condId = condJson.items[0].id;

  // Sin token Bearer -> 401 estable
  const rSin = await fetch(`${API_URL}/api/v1/pedidos?rol=cliente`);
  assert.equal(rSin.status, 401);
  assert.equal((await rSin.json()).code, "authentication_required");

  // Con token Bearer inválido -> 401 estable
  const rInv = await fetch(`${API_URL}/api/v1/pedidos?rol=cliente`, {
    headers: { Authorization: "Bearer invalido-pnf004" },
  });
  assert.equal(rInv.status, 401);
  assert.equal((await rInv.json()).code, "authentication_required");

  // Registro real en Better Auth -> capturar set-auth-token Bearer
  const email = `pnf004-${Date.now()}-${Math.floor(Math.random() * 1000)}@3daltoque.local`;
  const rUp = await fetch(`${AUTH_URL}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: AUTH_URL },
    body: JSON.stringify({
      name: "Mobile PNF004",
      email,
      password: "ClaveMobileSegura!2026#Altoque",
    }),
  });
  assert.equal(rUp.status, 200, `sign-up falló: ${rUp.status}`);
  const token = rUp.headers.get("set-auth-token");
  assert.ok(token, "Better Auth debe emitir cabecera set-auth-token con plugin bearer()");

  const bearer = { Authorization: `Bearer ${token}` };

  // Alta de perfil local con Idempotency-Key
  const rAlta = await fetch(`${API_URL}/api/v1/identidad/perfil`, {
    method: "POST",
    headers: {
      ...bearer,
      "Content-Type": "application/json",
      "Idempotency-Key": crypto.randomUUID(),
    },
    body: JSON.stringify({ condiciones_version_id: condId }),
  });
  assert.equal(rAlta.status, 201);

  // Lecturas compartidas con Bearer
  assert.equal((await fetch(`${API_URL}/api/v1/identidad/perfil`, { headers: bearer })).status, 200);
  assert.equal(
    (await fetch(`${API_URL}/api/v1/makers?lat=-34.6037&lon=-58.3816`, { headers: bearer })).status,
    200
  );
  assert.equal(
    (await fetch(`${API_URL}/api/v1/pedidos?rol=cliente`, { headers: bearer })).status,
    200
  );

  // Preferencias F14: obligatorio 403, opcional 200
  const rObl = await fetch(`${API_URL}/api/v1/notificaciones/preferencias/pedido_confirmado/app`, {
    method: "PUT",
    headers: { ...bearer, "Content-Type": "application/json" },
    body: JSON.stringify({ activo: false }),
  });
  assert.equal(rObl.status, 403);

  const rOpc = await fetch(
    `${API_URL}/api/v1/notificaciones/preferencias/pedido_confirmado/correo`,
    {
      method: "PUT",
      headers: { ...bearer, "Content-Type": "application/json" },
      body: JSON.stringify({ activo: false }),
    }
  );
  assert.equal(rOpc.status, 200);

  // Cierre de sesión revoca el token Bearer de inmediato -> 401
  const rOut = await fetch(`${AUTH_URL}/api/auth/sign-out`, {
    method: "POST",
    headers: { ...bearer, Origin: AUTH_URL },
  });
  assert.ok(rOut.ok);

  const rPostOut = await fetch(`${API_URL}/api/v1/identidad/perfil`, { headers: bearer });
  assert.equal(rPostOut.status, 401);
});
