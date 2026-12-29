import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { Avatar, Badge, Button, Card, EmptyState, RatingInput } from "../design-system";
import type { ApiClientFn } from "./Pantallas";

interface MakerPublico {
  id: string;
  nombre_publico: string;
  zona_publica?: string;
  descripcion?: string;
  capacidades?: string[];
}

interface PortfolioItem {
  id: string;
  titulo: string;
  descripcion?: string;
}

interface ProductoItem {
  id: string;
  titulo: string;
  descripcion?: string;
  precio_total?: string;
  moneda?: string;
  version?: number;
}

interface Reputacion {
  cantidad?: number;
  promedio_global?: string | number;
}

function clave(): string {
  return `cat-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function CatalogoMobile({
  makerId,
  apiFetch,
  onBack,
  onAviso,
  onPedidoCreado,
}: {
  makerId: string;
  apiFetch: ApiClientFn;
  onBack: () => void;
  onAviso: (msg: string) => void;
  onPedidoCreado: (pedidoId: string) => void;
}) {
  const [maker, setMaker] = useState<MakerPublico | null>(null);
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([]);
  const [productos, setProductos] = useState<ProductoItem[]>([]);
  const [reputacion, setReputacion] = useState<Reputacion | null>(null);
  const [productoSel, setProductoSel] = useState<ProductoItem | null>(null);
  const [cantidad, setCantidad] = useState(1);

  useEffect(() => {
    let cancelado = false;
    Promise.all([
      apiFetch<MakerPublico>(`/makers/${makerId}`),
      apiFetch<{ items: PortfolioItem[] }>(`/makers/${makerId}/portfolio`),
      apiFetch<{ items: ProductoItem[] }>(`/makers/${makerId}/productos`),
      apiFetch<Reputacion>(`/makers/${makerId}/reputacion`),
    ]).then(([rm, rpf, rpr, rrep]) => {
      if (cancelado) return;
      if (rm.ok && rm.data) setMaker(rm.data);
      if (rpf.ok && rpf.data) setPortfolio(rpf.data.items);
      if (rpr.ok && rpr.data) setProductos(rpr.data.items);
      if (rrep.ok && rrep.data) setReputacion(rrep.data);
    });
    return () => {
      cancelado = true;
    };
  }, [makerId, apiFetch]);

  async function abrirProducto(prodId: string) {
    const r = await apiFetch<ProductoItem>(`/productos/${prodId}`);
    if (r.ok && r.data) setProductoSel(r.data);
    else onAviso(r.error?.message || "No se pudo abrir el producto.");
  }

  async function pedirProducto() {
    if (!productoSel) return;
    const r = await apiFetch<{ id: string }>(`/productos/${productoSel.id}/pedidos`, {
      method: "POST",
      idempotencyKey: clave(),
      body: JSON.stringify({
        version_esperada: productoSel.version ?? 1,
        cantidad,
        acepta_condiciones: true,
      }),
    });
    if (r.ok && r.data) {
      onAviso(`Pedido ${r.data.id.slice(0, 8)} confirmado.`);
      onPedidoCreado(r.data.id);
    } else {
      onAviso(r.error?.message || "No se pudo confirmar el pedido.");
    }
  }

  return (
    <View style={{ gap: 12 }}>
      <Button label="← Volver a talleres" variant="secondary" onPress={onBack} />
      {maker && (
        <Card title={maker.nombre_publico}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Avatar name={maker.nombre_publico} />
            <View style={{ flex: 1 }}>
              <Badge label={maker.zona_publica || "CABA (celda 1 km)"} tone="info" />
              {reputacion && (
                <Text style={{ color: "#9F9F9C", marginTop: 4 }}>
                  Reputación: {reputacion.promedio_global ?? "—"} ({reputacion.cantidad ?? 0})
                </Text>
              )}
            </View>
          </View>
          {maker.descripcion && <Text style={{ color: "#CFCFCC" }}>{maker.descripcion}</Text>}
        </Card>
      )}

      <Card title="Productos publicados">
        {productos.length === 0 ? (
          <EmptyState title="Sin productos" description="Este taller no publicó productos fijos aún." />
        ) : (
          productos.map((p) => (
            <Button
              key={p.id}
              label={`${p.titulo} · ${p.moneda || "ARS"} ${p.precio_total || "—"}`}
              variant={productoSel?.id === p.id ? "primary" : "secondary"}
              onPress={() => void abrirProducto(p.id)}
            />
          ))
        )}
      </Card>

      {productoSel && (
        <Card title={productoSel.titulo}>
          {productoSel.descripcion && <Text style={{ color: "#CFCFCC" }}>{productoSel.descripcion}</Text>}
          <RatingInput label="Cantidad" value={cantidad} onValueChange={setCantidad} />
          <Button label="Confirmar pedido directo" onPress={() => void pedirProducto()} />
        </Card>
      )}

      <Card title="Portfolio">
        {portfolio.length === 0 ? (
          <EmptyState title="Sin trabajos" description="Todavía no cargó fotos de trabajos anteriores." />
        ) : (
          portfolio.map((it) => (
            <View key={it.id}>
              <Text style={{ color: "#F5F5F4", fontWeight: "700" }}>{it.titulo}</Text>
              {it.descripcion && <Text style={{ color: "#9F9F9C" }}>{it.descripcion}</Text>}
            </View>
          ))
        )}
      </Card>
    </View>
  );
}
