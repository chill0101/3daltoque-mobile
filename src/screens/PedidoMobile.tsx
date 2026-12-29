import React, { useMemo, useState } from "react";
import { Text, View } from "react-native";
import { Badge, Button, Card, DateTime, OrderTimeline, RatingInput, TextField } from "../design-system";
import { crearClienteArchivos } from "../lib/archivos";
import type { ApiClientFn } from "./Pantallas";

const CRITERIOS_VERSION_SEED = "66666666-6666-4666-8666-666666666601";

export interface PedidoDetalleMob {
  id: string;
  version: number;
  estado: string;
  mi_rol_en_pedido?: "cliente" | "maker";
  condiciones?: { total?: string; moneda?: string };
  revision_actual?: { id: string; version: number; estado: string; archivo_ids?: string[] };
  entrega_actual?: { id: string; version: number; estado: string; punto_encuentro_etiqueta?: string; inicio?: string };
  historial?: Array<{ id: string; estado_anterior?: string | null; estado_nuevo: string; motivo?: string | null; ocurrido_en: string }>;
}

function clave(): string {
  return `ped-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function PedidoMobile({
  pedido,
  convEstado,
  barrio,
  apiFetch,
  onRefresh,
  onAviso,
}: {
  pedido: PedidoDetalleMob;
  convEstado: string | null;
  barrio: { nombre: string; lat: number; lon: number; zona: string };
  apiFetch: ApiClientFn;
  onRefresh: () => Promise<void>;
  onAviso: (msg: string) => void;
}) {
  const archivos = useMemo(() => crearClienteArchivos(apiFetch), [apiFetch]);
  const [evArchivoId, setEvArchivoId] = useState("");
  const [lugar, setLugar] = useState("");
  const [calidad, setCalidad] = useState(5);
  const [puntualidad, setPuntualidad] = useState(5);
  const [comunicacion, setComunicacion] = useState(5);
  const [comentario, setComentario] = useState("");
  const [valoraciones, setValoraciones] = useState<Array<{ id: string; puntaje_global: string; comentario?: string }>>([]);

  async function transicionar(destino: string) {
    const r = await apiFetch(`/pedidos/${pedido.id}/transiciones`, {
      method: "POST",
      idempotencyKey: clave(),
      body: JSON.stringify({ version_esperada: pedido.version, estado_destino: destino }),
    });
    if (r.ok) {
      onAviso(`Pedido en estado ${destino}.`);
      await onRefresh();
    } else onAviso(r.error?.message || "No se pudo transicionar.");
  }

  async function guardarEvidencia() {
    if (!evArchivoId.trim()) {
      onAviso("Indicá el ID de la imagen de evidencia.");
      return;
    }
    const r = await apiFetch(`/pedidos/${pedido.id}/evidencias`, {
      method: "POST",
      idempotencyKey: clave(),
      body: JSON.stringify({
        version_esperada: pedido.version,
        archivo_ids: [evArchivoId.trim()],
        observacion: "Evidencia cargada desde mobile",
      }),
    });
    if (r.ok) {
      setEvArchivoId("");
      onAviso("Evidencia guardada.");
      await onRefresh();
    } else onAviso(r.error?.message || "No se pudo guardar evidencia.");
  }

  async function presentarRevision() {
    if (!pedido.revision_actual) return;
    const r = await apiFetch(`/revisiones/${pedido.revision_actual.id}/presentar`, {
      method: "POST",
      idempotencyKey: clave(),
      body: JSON.stringify({ version_esperada: pedido.revision_actual.version }),
    });
    if (r.ok) {
      onAviso("Revisión presentada al cliente.");
      await onRefresh();
    } else onAviso(r.error?.message || "No se pudo presentar la revisión.");
  }

  async function verEvidencia(id: string) {
    const r = await archivos.obtenerAcceso(id);
    if (r.ok && r.data?.url) onAviso("Enlace firmado listo (5 min).");
    else onAviso(r.error?.message || "No se pudo obtener acceso a la foto.");
  }

  async function decidir(decision: "aprobada" | "observada") {
    if (!pedido.revision_actual) return;
    const r = await apiFetch(`/revisiones/${pedido.revision_actual.id}/decisiones`, {
      method: "POST",
      idempotencyKey: clave(),
      body: JSON.stringify({
        version_esperada: pedido.revision_actual.version,
        decision,
        motivo: decision === "observada" ? "Revisar terminación" : undefined,
      }),
    });
    if (r.ok) {
      onAviso(`Revisión ${decision}.`);
      await onRefresh();
    } else onAviso(r.error?.message || "No se pudo registrar decisión.");
  }

  async function seguimiento72h() {
    if (!pedido.revision_actual) return;
    const r = await apiFetch(`/revisiones/${pedido.revision_actual.id}/seguimiento-soporte`, {
      method: "POST",
      idempotencyKey: clave(),
    });
    if (r.ok) {
      onAviso("Seguimiento de soporte registrado.");
      await onRefresh();
    } else onAviso(r.error?.message || "El seguimiento requiere 72 h sin respuesta.");
  }

  async function proponerEntrega() {
    if (!lugar.trim()) {
      onAviso("Indicá el lugar público de encuentro.");
      return;
    }
    const r = await apiFetch(`/pedidos/${pedido.id}/entrega`, {
      method: "POST",
      idempotencyKey: clave(),
      body: JSON.stringify({
        version_esperada: pedido.version,
        punto_encuentro: {
          etiqueta: lugar.trim(),
          zona_publica: barrio.zona,
          latitud: barrio.lat,
          longitud: barrio.lon,
        },
        inicio: new Date(Date.now() + 24 * 3600_000).toISOString(),
        zona_horaria: "America/Argentina/Buenos_Aires",
      }),
    });
    if (r.ok) {
      setLugar("");
      onAviso("Encuentro propuesto.");
      await onRefresh();
    } else onAviso(r.error?.message || "No se pudo proponer encuentro.");
  }

  async function acordarEntrega() {
    if (!pedido.entrega_actual) return;
    const r = await apiFetch(`/entregas/${pedido.entrega_actual.id}/acuerdo`, {
      method: "POST",
      idempotencyKey: clave(),
      body: JSON.stringify({ version_esperada: pedido.entrega_actual.version, acepta: true }),
    });
    if (r.ok) {
      onAviso("Entrega acordada.");
      await onRefresh();
    } else onAviso(r.error?.message || "No se pudo acordar.");
  }

  async function completarEntrega() {
    if (!pedido.entrega_actual || !pedido.revision_actual) return;
    const r = await apiFetch(`/entregas/${pedido.entrega_actual.id}/completar`, {
      method: "POST",
      idempotencyKey: clave(),
      body: JSON.stringify({
        version_esperada: pedido.entrega_actual.version,
        revision_id: pedido.revision_actual.id,
        acuerdo_version: pedido.entrega_actual.version,
      }),
    });
    if (r.ok) {
      onAviso("Recepción confirmada.");
      await onRefresh();
    } else onAviso(r.error?.message || "No se pudo confirmar recepción.");
  }

  async function cargarValoraciones() {
    const r = await apiFetch<{ items: Array<{ id: string; puntaje_global: string; comentario?: string }> }>(
      `/pedidos/${pedido.id}/valoraciones`,
    );
    if (r.ok && r.data) setValoraciones(r.data.items);
  }

  async function enviarValoracion() {
    const r = await apiFetch(`/pedidos/${pedido.id}/valoraciones`, {
      method: "POST",
      idempotencyKey: clave(),
      body: JSON.stringify({
        criterios_version_id: CRITERIOS_VERSION_SEED,
        criterios: [
          { criterio: "calidad", puntaje: calidad },
          { criterio: "puntualidad", puntaje: puntualidad },
          { criterio: "comunicacion", puntaje: comunicacion },
        ],
        comentario: comentario.trim() || undefined,
      }),
    });
    if (r.ok) {
      setComentario("");
      onAviso("Valoración publicada.");
      await cargarValoraciones();
    } else onAviso(r.error?.message || "No se pudo valorar.");
  }

  const esMaker = pedido.mi_rol_en_pedido === "maker";
  const esCliente = pedido.mi_rol_en_pedido === "cliente";
  const cerrado = pedido.estado === "completado" || pedido.estado === "cancelado";

  return (
    <Card title={`Detalle ${pedido.id.slice(0, 8)}`}>
      <Badge label={pedido.estado} tone="info" />
      {convEstado && <Text style={{ color: "#9F9F9C" }}>Chat vinculado: {convEstado}</Text>}
      {pedido.entrega_actual?.inicio && <DateTime iso={pedido.entrega_actual.inicio} />}
      <OrderTimeline items={pedido.historial || []} />

      {esMaker && pedido.estado === "confirmado" && (
        <Button label="Iniciar producción" onPress={() => void transicionar("en_produccion")} />
      )}

      {esMaker && !cerrado && (
        <View style={{ gap: 8 }}>
          <TextField label="ID foto de evidencia" value={evArchivoId} onChangeText={setEvArchivoId} />
          <Button label="Guardar evidencia" variant="secondary" onPress={() => void guardarEvidencia()} />
          {pedido.revision_actual?.estado === "borrador" && (
            <Button label="Presentar revisión" onPress={() => void presentarRevision()} />
          )}
        </View>
      )}

      {pedido.revision_actual?.archivo_ids && pedido.revision_actual.archivo_ids.length > 0 && (
        <Button
          label={`Ver evidencia (${pedido.revision_actual.archivo_ids.length})`}
          variant="secondary"
          onPress={() => void verEvidencia(pedido.revision_actual!.archivo_ids![0])}
        />
      )}

      {esCliente && pedido.revision_actual?.estado === "presentada" && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <Button label="Aprobar revisión" onPress={() => void decidir("aprobada")} />
          <Button label="Observar" variant="secondary" onPress={() => void decidir("observada")} />
        </View>
      )}

      {pedido.revision_actual?.estado === "presentada" && (
        <Button label="Seguimiento soporte (72 h)" variant="secondary" onPress={() => void seguimiento72h()} />
      )}

      {!cerrado && (
        <View style={{ gap: 8 }}>
          <TextField label="Punto de encuentro en CABA" value={lugar} onChangeText={setLugar} />
          <Button label="Proponer encuentro" variant="secondary" onPress={() => void proponerEntrega()} />
          {pedido.entrega_actual?.estado === "propuesta" && (
            <Button label="Aceptar encuentro" onPress={() => void acordarEntrega()} />
          )}
          {esCliente && pedido.entrega_actual?.estado === "acordada" && (
            <Button label="Confirmar recepción" onPress={() => void completarEntrega()} />
          )}
        </View>
      )}

      {pedido.estado === "completado" && (
        <View style={{ gap: 8 }}>
          <Button label="Ver valoraciones" variant="secondary" onPress={() => void cargarValoraciones()} />
          {valoraciones.map((v) => (
            <Text key={v.id} style={{ color: "#CFCFCC" }}>
              {v.puntaje_global}/5 · {v.comentario || "Sin comentario"}
            </Text>
          ))}
          <RatingInput label="Calidad" value={calidad} onValueChange={setCalidad} />
          <RatingInput label="Puntualidad" value={puntualidad} onValueChange={setPuntualidad} />
          <RatingInput label="Comunicación" value={comunicacion} onValueChange={setComunicacion} />
          <TextField label="Comentario" value={comentario} onChangeText={setComentario} />
          <Button label="Enviar valoración" onPress={() => void enviarValoracion()} />
        </View>
      )}
    </Card>
  );
}
