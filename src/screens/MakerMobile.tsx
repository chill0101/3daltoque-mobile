import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import { Badge, Button, Card, EmptyState, FounderBadge, Money, Tabs, TextField } from "../design-system";
import { crearClienteArchivos } from "../lib/archivos";
import type { ApiClientFn } from "./Pantallas";

const MATERIAL_PLA_ID = "22222222-2222-4222-8222-222222222201";

function clave(): string {
  return `mk-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

interface InvitacionMaker {
  id: string;
  solicitud_id: string;
  solicitud_version?: number;
  archivo_id?: string | null;
  estado: string;
  distancia_metros: number;
  material?: string;
  oferta?: { id: string; version: number; precio_total: string; moneda: string; condiciones: string };
  propuestas_cambio?: Array<{ id: string; precio_total_propuesto: string; observacion: string; estado: string }>;
}

interface ProductoMaker {
  id: string;
  version?: number;
  titulo: string;
  estado: string;
  precio_total?: string;
}

interface PortfolioItem {
  id: string;
  version?: number;
  titulo: string;
  descripcion?: string;
}

export function MakerMobile({
  roles,
  barrio,
  apiFetch,
  onAviso,
}: {
  roles: string[];
  barrio: { nombre: string; lat: number; lon: number; zona: string };
  apiFetch: ApiClientFn;
  onAviso: (msg: string) => void;
}) {
  const archivos = useMemo(() => crearClienteArchivos(apiFetch), [apiFetch]);
  const [tab, setTab] = useState("resumen");
  const [makerId, setMakerId] = useState<string | null>(null);
  const [makerNombre, setMakerNombre] = useState("Mi taller mobile");
  const [makerVersion, setMakerVersion] = useState(1);
  const [impNombre, setImpNombre] = useState("");
  const [impresoras, setImpresoras] = useState<Array<{ id: string; version: number; nombre: string; estado: string }>>([]);
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([]);
  const [portTitulo, setPortTitulo] = useState("");
  const [invitaciones, setInvitaciones] = useState<InvitacionMaker[]>([]);
  const [preciosOf, setPreciosOf] = useState<Record<string, string>>({});
  const [cola, setCola] = useState<Array<{ id: string; estado: string }>>([]);
  const [productos, setProductos] = useState<ProductoMaker[]>([]);
  const [prodTitulo, setProdTitulo] = useState("");
  const [prodPrecio, setProdPrecio] = useState("");
  const [plan, setPlan] = useState<{ id: string; importe: string; moneda: string; duracion_meses: number } | null>(null);
  const [membresia, setMembresia] = useState<{ estado: string; beneficio?: string; acceso_comercial?: boolean } | null>(null);

  const cargarTodo = useCallback(async () => {
    const perf = await apiFetch<{ maker_id?: string }>("/identidad/perfil");
    const mkId = perf.ok ? perf.data?.maker_id : undefined;
    if (mkId) {
      setMakerId(mkId);
      const [mk, pf] = await Promise.all([
        apiFetch<{ version: number; nombre_publico: string; impresoras?: Array<{ id: string; version: number; nombre: string; estado: string }> }>(`/makers/${mkId}`),
        apiFetch<{ items: PortfolioItem[] }>(`/makers/${mkId}/portfolio`),
      ]);
      if (mk.ok && mk.data) {
        setMakerVersion(mk.data.version ?? 1);
        setMakerNombre(mk.data.nombre_publico);
        setImpresoras(mk.data.impresoras || []);
      }
      if (pf.ok && pf.data) setPortfolio(pf.data.items);
    }
    if (!roles.includes("maker")) return;
    const [rm, ri, rc, rp, rpl] = await Promise.all([
      apiFetch<{ estado: string; beneficio?: string; acceso_comercial?: boolean }>("/makers/me/membresia"),
      apiFetch<{ items: InvitacionMaker[] }>("/makers/me/invitaciones"),
      apiFetch<{ items: Array<{ id: string; estado: string }> }>("/makers/me/cola"),
      apiFetch<{ items: ProductoMaker[] }>("/makers/me/productos"),
      apiFetch<{ id: string; importe: string; moneda: string; duracion_meses: number }>("/planes/membresia"),
    ]);
    if (rm.ok && rm.data) setMembresia(rm.data);
    if (ri.ok && ri.data) setInvitaciones(ri.data.items);
    if (rc.ok && rc.data) setCola(rc.data.items);
    if (rp.ok && rp.data) setProductos(rp.data.items);
    if (rpl.ok && rpl.data) setPlan(rpl.data);
  }, [apiFetch, roles]);

  useEffect(() => {
    void cargarTodo();
  }, [cargarTodo]);

  async function crearOActualizarMaker() {
    if (!makerId) {
      const r = await apiFetch<{ id: string }>("/makers/me", {
        method: "POST",
        idempotencyKey: clave(),
        body: JSON.stringify({ nombre_publico: makerNombre.trim() }),
      });
      if (r.ok && r.data) {
        setMakerId(r.data.id);
        onAviso("Perfil maker creado.");
        await cargarTodo();
      } else onAviso(r.error?.message || "No se pudo crear taller.");
      return;
    }
    const r = await apiFetch("/makers/me", {
      method: "PATCH",
      idempotencyKey: clave(),
      body: JSON.stringify({
        version_esperada: makerVersion,
        nombre_publico: makerNombre.trim(),
        disponible: true,
        ubicacion: { zona_publica: barrio.zona, latitud: barrio.lat, longitud: barrio.lon },
      }),
    });
    if (r.ok) {
      onAviso("Taller actualizado.");
      await cargarTodo();
    } else onAviso(r.error?.message || "No se pudo actualizar taller.");
  }

  async function agregarImpresora() {
    if (!impNombre.trim()) return;
    const r = await apiFetch<{ id: string; version: number }>("/makers/me/impresoras", {
      method: "POST",
      idempotencyKey: clave(),
      body: JSON.stringify({ nombre: impNombre.trim(), tecnologia: "FDM", dimensiones_mm: [220, 220, 250] }),
    });
    if (r.ok && r.data) {
      await apiFetch(`/makers/me/impresoras/${r.data.id}/capacidades`, {
        method: "PUT",
        idempotencyKey: clave(),
        body: JSON.stringify({
          version_esperada: r.data.version ?? 1,
          capacidades: [{ material_id: MATERIAL_PLA_ID, color: "Negro", disponible: true }],
        }),
      });
      setImpNombre("");
      onAviso("Impresora registrada con PLA.");
      await cargarTodo();
    } else onAviso(r.error?.message || "No se pudo registrar impresora.");
  }

  async function toggleImpresora(imp: { id: string; version: number; estado: string }) {
    const r = await apiFetch(`/makers/me/impresoras/${imp.id}`, {
      method: "PATCH",
      idempotencyKey: clave(),
      body: JSON.stringify({
        version_esperada: imp.version,
        estado: imp.estado === "activa" ? "inactiva" : "activa",
      }),
    });
    if (r.ok) await cargarTodo();
    else onAviso(r.error?.message || "No se pudo actualizar la impresora.");
  }

  async function habilitarMaker() {
    const r = await apiFetch("/makers/me/habilitacion", {
      method: "POST",
      idempotencyKey: clave(),
      body: JSON.stringify({ version_esperada: makerVersion, confirmar: true }),
    });
    if (r.ok) {
      onAviso("Perfil habilitado y prueba iniciada.");
      await cargarTodo();
    } else onAviso(r.error?.message || "No se pudo habilitar.");
  }

  async function agregarPortfolio() {
    if (!portTitulo.trim()) return;
    const r = await apiFetch("/makers/me/portfolio", {
      method: "POST",
      idempotencyKey: clave(),
      body: JSON.stringify({ titulo: portTitulo.trim(), descripcion: "Desde app mobile", archivo_ids: [] }),
    });
    if (r.ok) {
      setPortTitulo("");
      onAviso("Trabajo agregado al portfolio.");
      await cargarTodo();
    } else onAviso(r.error?.message || "No se pudo agregar trabajo.");
  }

  async function actualizarPortfolio(item: PortfolioItem) {
    const r = await apiFetch(`/makers/me/portfolio/${item.id}`, {
      method: "PATCH",
      idempotencyKey: clave(),
      body: JSON.stringify({ version_esperada: item.version ?? 1, titulo: `${item.titulo} (editado)` }),
    });
    if (r.ok) await cargarTodo();
  }

  async function borrarPortfolio(item: PortfolioItem) {
    const r = await apiFetch(`/makers/me/portfolio/${item.id}`, {
      method: "DELETE",
      idempotencyKey: clave(),
    });
    if (r.ok) {
      onAviso("Trabajo eliminado.");
      await cargarTodo();
    }
  }

  async function ofertar(inv: InvitacionMaker) {
    const raw = (preciosOf[inv.id] || "").trim();
    if (!raw || Number.isNaN(Number(raw))) return;
    const r = await apiFetch(`/solicitudes/${inv.solicitud_id}/ofertas`, {
      method: "POST",
      idempotencyKey: clave(),
      body: JSON.stringify({
        solicitud_version: inv.solicitud_version ?? 1,
        precio_total: Number(raw).toFixed(2),
        moneda: "ARS",
        plazo: { cantidad: 3, unidad: "dias_corridos" },
        condiciones: "Entrega en CABA",
      }),
    });
    if (r.ok) {
      onAviso("Oferta publicada.");
      await cargarTodo();
    } else onAviso(r.error?.message || "No se pudo ofertar.");
  }

  async function nuevaVersionOferta(inv: InvitacionMaker) {
    if (!inv.oferta) return;
    const r = await apiFetch(`/ofertas/${inv.oferta.id}/versiones`, {
      method: "POST",
      idempotencyKey: clave(),
      body: JSON.stringify({
        version_esperada: inv.oferta.version,
        solicitud_version: inv.solicitud_version ?? 1,
        precio_total: Number(preciosOf[inv.id] || inv.oferta.precio_total).toFixed(2),
        moneda: inv.oferta.moneda || "ARS",
        plazo: { cantidad: 3, unidad: "dias_corridos" },
        condiciones: inv.oferta.condiciones,
      }),
    });
    if (r.ok) {
      onAviso("Nueva versión publicada.");
      await cargarTodo();
    } else onAviso(r.error?.message || "No se pudo versionar.");
  }

  async function resolverPropuesta(inv: InvitacionMaker, propId: string, decision: "aceptar" | "rechazar") {
    if (!inv.oferta) return;
    const r = await apiFetch(`/propuestas-cambio/${propId}/resolucion`, {
      method: "POST",
      idempotencyKey: clave(),
      body: JSON.stringify({ version_esperada: inv.oferta.version, decision }),
    });
    if (r.ok) {
      onAviso(`Propuesta ${decision === "aceptar" ? "aceptada" : "rechazada"}.`);
      await cargarTodo();
    } else onAviso(r.error?.message || "No se pudo resolver propuesta.");
  }

  async function rechazarInv(inv: InvitacionMaker) {
    const r = await apiFetch(`/invitaciones/${inv.id}/rechazo`, {
      method: "POST",
      idempotencyKey: clave(),
      body: JSON.stringify({ version_esperada: 1, motivo: "Sin disponibilidad" }),
    });
    if (r.ok) {
      onAviso("Invitación rechazada.");
      await cargarTodo();
    }
  }

  async function crearProducto() {
    if (!prodTitulo.trim() || !prodPrecio.trim()) return;
    const r = await apiFetch("/makers/me/productos", {
      method: "POST",
      idempotencyKey: clave(),
      body: JSON.stringify({
        titulo: prodTitulo.trim(),
        descripcion: "Publicado desde app móvil",
        material_id: MATERIAL_PLA_ID,
        precio_total: Number(prodPrecio).toFixed(2),
        moneda: "ARS",
        plazo: { cantidad: 3, unidad: "dias_corridos" },
        condiciones: "Entrega en CABA",
      }),
    });
    if (r.ok) {
      setProdTitulo("");
      setProdPrecio("");
      onAviso("Producto creado.");
      await cargarTodo();
    }
  }

  async function editarYPublicarProducto(p: ProductoMaker) {
    await apiFetch(`/makers/me/productos/${p.id}`, {
      method: "PATCH",
      idempotencyKey: clave(),
      body: JSON.stringify({ version_esperada: p.version ?? 1, titulo: p.titulo }),
    });
    const pub = await apiFetch(`/makers/me/productos/${p.id}/publicacion`, {
      method: "POST",
      idempotencyKey: clave(),
      body: JSON.stringify({ version_esperada: p.version ?? 1, accion: p.estado === "publicado" ? "pausar" : "publicar" }),
    });
    if (pub.ok) await cargarTodo();
    else onAviso(pub.error?.message || "No se pudo cambiar publicación.");
  }

  async function comprarYCheckoutMembresia() {
    if (!plan) return;
    const rc = await apiFetch<{ id: string; version: number }>("/makers/me/membresia/compras", {
      method: "POST",
      idempotencyKey: clave(),
      body: JSON.stringify({ plan_version_id: plan.id }),
    });
    if (!rc.ok || !rc.data) {
      onAviso(rc.error?.message || "No se pudo crear la compra.");
      return;
    }
    const rchk = await apiFetch<{ checkout_url?: string }>(`/compras-membresia/${rc.data.id}/checkout`, {
      method: "POST",
      idempotencyKey: clave(),
      body: JSON.stringify({ version_esperada: rc.data.version, canal: "mobile" }),
    });
    await apiFetch(`/compras-membresia/${rc.data.id}`);
    onAviso(rchk.ok ? "Checkout preparado." : "Compra creada.");
    await cargarTodo();
  }

  return (
    <Card title="Espacio Maker">
      <Tabs
        value={tab}
        onValueChange={setTab}
        items={[
          { value: "resumen", label: "Resumen" },
          { value: "taller", label: "Mi taller" },
          { value: "portfolio", label: "Portfolio" },
          { value: "invitaciones", label: `Invitaciones (${invitaciones.filter((i) => i.estado === "pendiente").length})` },
          { value: "cola", label: `Cola (${cola.length})` },
          { value: "catalogo", label: "Catálogo" },
          { value: "membresia", label: "Membresía" },
        ]}
      />

      {tab === "resumen" && (
        <View style={{ gap: 8 }}>
          <Badge label={`Membresía: ${membresia?.estado || "Sin iniciar"}`} tone={membresia?.acceso_comercial ? "success" : "warning"} />
          {membresia?.beneficio === "fundador" && <FounderBadge />}
          <Text style={{ color: "#CFCFCC" }}>Invitaciones pendientes: {invitaciones.filter((i) => i.estado === "pendiente").length}</Text>
          <Text style={{ color: "#CFCFCC" }}>Pedidos en cola: {cola.length}</Text>
        </View>
      )}

      {tab === "taller" && (
        <View style={{ gap: 8 }}>
          <TextField label="Nombre del taller" value={makerNombre} onChangeText={setMakerNombre} />
          <Button label={makerId ? "Guardar taller" : "Crear perfil maker"} onPress={() => void crearOActualizarMaker()} />
          <Button label="Habilitar perfil maker" variant="secondary" onPress={() => void habilitarMaker()} />
          <TextField label="Nueva impresora" value={impNombre} onChangeText={setImpNombre} />
          <Button label="Agregar impresora" variant="secondary" onPress={() => void agregarImpresora()} />
          {impresoras.map((imp) => (
            <Button
              key={imp.id}
              label={`${imp.nombre} (${imp.estado})`}
              variant="secondary"
              onPress={() => void toggleImpresora(imp)}
            />
          ))}
        </View>
      )}

      {tab === "portfolio" && (
        <View style={{ gap: 8 }}>
          <TextField label="Título del trabajo" value={portTitulo} onChangeText={setPortTitulo} />
          <Button label="Agregar trabajo" onPress={() => void agregarPortfolio()} />
          {portfolio.map((it) => (
            <Card key={it.id} title={it.titulo}>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Button label="Editar" variant="secondary" onPress={() => void actualizarPortfolio(it)} />
                <Button label="Eliminar" variant="danger" onPress={() => void borrarPortfolio(it)} />
              </View>
            </Card>
          ))}
        </View>
      )}

      {tab === "invitaciones" &&
        (invitaciones.length === 0 ? (
          <EmptyState title="Sin invitaciones" description="Cuando ingresen solicitudes compatibles aparecerán acá." />
        ) : (
          invitaciones.map((inv) => (
            <Card key={inv.id} title={`Solicitud ${inv.solicitud_id.slice(0, 8)}`}>
              <Text style={{ color: "#9F9F9C" }}>
                {inv.estado} · {inv.material || "STL"} · {(inv.distancia_metros / 1000).toFixed(1)} km
              </Text>
              {inv.archivo_id && (
                <Button
                  label="Descargar STL"
                  variant="secondary"
                  onPress={() => void archivos.obtenerAcceso(inv.archivo_id!).then((r) => onAviso(r.ok ? "STL listo (5 min)." : "Sin acceso."))}
                />
              )}
              <TextField
                label="Precio ARS"
                value={preciosOf[inv.id] || ""}
                onChangeText={(v) => setPreciosOf((p) => ({ ...p, [inv.id]: v }))}
              />
              {inv.estado === "pendiente" && (
                <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
                  <Button label="Ofertar" onPress={() => void ofertar(inv)} />
                  <Button label="Rechazar" variant="secondary" onPress={() => void rechazarInv(inv)} />
                </View>
              )}
              {inv.oferta && (
                <View style={{ gap: 8 }}>
                  <Text style={{ color: "#CFCFCC" }}>
                    Oferta v{inv.oferta.version}: {inv.oferta.moneda} {inv.oferta.precio_total}
                  </Text>
                  <Button label="Publicar nueva versión" variant="secondary" onPress={() => void nuevaVersionOferta(inv)} />
                  {(inv.propuestas_cambio || [])
                    .filter((pr) => pr.estado === "pendiente")
                    .map((pr) => (
                      <View key={pr.id} style={{ gap: 6 }}>
                        <Text style={{ color: "#E8BA8A" }}>Propuesta: {pr.precio_total_propuesto} · {pr.observacion}</Text>
                        <View style={{ flexDirection: "row", gap: 8 }}>
                          <Button label="Aceptar" onPress={() => void resolverPropuesta(inv, pr.id, "aceptar")} />
                          <Button label="Rechazar" variant="secondary" onPress={() => void resolverPropuesta(inv, pr.id, "rechazar")} />
                        </View>
                      </View>
                    ))}
                </View>
              )}
            </Card>
          ))
        ))}

      {tab === "cola" &&
        (cola.length === 0 ? (
          <EmptyState title="Cola vacía" description="Sin pedidos asignados." />
        ) : (
          cola.map((p) => (
            <Text key={p.id} style={{ color: "#CFCFCC" }}>
              Pedido {p.id.slice(0, 8)} · {p.estado}
            </Text>
          ))
        ))}

      {tab === "catalogo" && (
        <View style={{ gap: 8 }}>
          <TextField label="Título producto" value={prodTitulo} onChangeText={setProdTitulo} />
          <TextField label="Precio ARS" value={prodPrecio} onChangeText={setProdPrecio} />
          <Button label="Crear borrador" onPress={() => void crearProducto()} />
          {productos.map((p) => (
            <Button
              key={p.id}
              label={`${p.titulo} (${p.estado})`}
              variant="secondary"
              onPress={() => void editarYPublicarProducto(p)}
            />
          ))}
        </View>
      )}

      {tab === "membresia" && (
        <View style={{ gap: 8 }}>
          <Badge label={`Estado: ${membresia?.estado || "Sin iniciar"}`} tone={membresia?.acceso_comercial ? "success" : "warning"} />
          {plan && <Money amountLabel={`${plan.importe} / ${plan.duracion_meses} mes`} currency={plan.moneda} />}
          <Button label="Renovar abono (checkout)" onPress={() => void comprarYCheckoutMembresia()} />
        </View>
      )}
    </Card>
  );
}
