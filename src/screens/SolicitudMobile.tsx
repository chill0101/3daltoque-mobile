import React, { useMemo, useState } from "react";
import { Text, View } from "react-native";
import { Alert, Badge, Button, Card, Money, Stepper, TextArea, TextField } from "../design-system";
import { crearClienteArchivos } from "../lib/archivos";
import type { ApiClientFn } from "./Pantallas";

const MATERIAL_PLA_ID = "22222222-2222-4222-8222-222222222201";

interface OfertaItem {
  id: string;
  version: number;
  precio_total: string;
  moneda: string;
  estado: string;
  condiciones: string;
}

function clave(): string {
  return `sol-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function SolicitudMobile({
  barrio,
  apiFetch,
  onAviso,
  onPedidoCreado,
}: {
  barrio: { nombre: string; lat: number; lon: number; zona: string };
  apiFetch: ApiClientFn;
  onAviso: (msg: string) => void;
  onPedidoCreado: (pedidoId: string) => void;
}) {
  const archivos = useMemo(() => crearClienteArchivos(apiFetch), [apiFetch]);
  const [nombreStl, setNombreStl] = useState("pieza.stl");
  const [archivoId, setArchivoId] = useState("");
  const [cantidad, setCantidad] = useState("1");
  const [descripcion, setDescripcion] = useState("");
  const [solId, setSolId] = useState<string | null>(null);
  const [solVersion, setSolVersion] = useState(1);
  const [ultimaRondaId, setUltimaRondaId] = useState<string | null>(null);
  const [estimacion, setEstimacion] = useState<string | null>(null);
  const [ofertas, setOfertas] = useState<OfertaItem[]>([]);
  const [propPrecio, setPropPrecio] = useState<Record<string, string>>({});
  const [propObs, setPropObs] = useState<Record<string, string>>({});

  async function autorizarYFinalizarStl() {
    const auth = await archivos.autorizarSubida({
      finalidad: "solicitud",
      nombre: nombreStl.trim() || "pieza.stl",
      content_type: "application/octet-stream",
      tamano_bytes: 1024,
    });
    if (!auth.ok || !auth.data) {
      onAviso(auth.error?.message || "No se pudo autorizar la subida STL.");
      return;
    }
    setArchivoId(auth.data.id);
    const fin = await archivos.finalizarSubida(auth.data.id);
    if (fin.ok) onAviso("STL autorizado y finalizado (F23).");
    else onAviso("Archivo autorizado; subí el binario a upload_url antes de finalizar.");
  }

  async function eliminarArchivoStl() {
    if (!archivoId.trim()) return;
    const r = await archivos.eliminar(archivoId.trim());
    if (r.ok) {
      setArchivoId("");
      onAviso("Archivo eliminado.");
    } else {
      onAviso(r.error?.message || "No se pudo eliminar el archivo.");
    }
  }

  async function crearSolicitud() {
    if (!archivoId.trim() || !descripcion.trim()) {
      onAviso("Ingresá archivo STL y descripción.");
      return;
    }
    const r = await apiFetch<{ id: string; version: number }>("/solicitudes", {
      method: "POST",
      idempotencyKey: clave(),
      body: JSON.stringify({
        archivo_id: archivoId.trim(),
        unidad: "mm",
        material_id: MATERIAL_PLA_ID,
        cantidad: Math.max(1, Number(cantidad) || 1),
        descripcion: descripcion.trim(),
        ubicacion: {
          zona_publica: barrio.zona,
          latitud: barrio.lat,
          longitud: barrio.lon,
        },
      }),
    });
    if (r.ok && r.data) {
      setSolId(r.data.id);
      setSolVersion(r.data.version);
      const est = await apiFetch<{ estado: string; monto_desde?: string; monto_hasta?: string; moneda?: string }>(
        `/solicitudes/${r.data.id}/estimacion`,
      );
      setEstimacion(
        est.ok && est.data?.estado === "disponible"
          ? `${est.data.moneda} ${est.data.monto_desde} – ${est.data.monto_hasta}`
          : null,
      );
      onAviso(`Borrador ${r.data.id.slice(0, 8)} creado.`);
    } else {
      onAviso(r.error?.message || "No se pudo crear la solicitud.");
    }
  }

  async function recargarSolicitud() {
    if (!solId) return;
    const [rs, ro] = await Promise.all([
      apiFetch<{ version: number; ultima_ronda?: { id: string } }>(`/solicitudes/${solId}`),
      apiFetch<{ items: OfertaItem[] }>(`/solicitudes/${solId}/ofertas`),
    ]);
    if (rs.ok && rs.data) {
      setSolVersion(rs.data.version);
      if (rs.data.ultima_ronda?.id) setUltimaRondaId(rs.data.ultima_ronda.id);
    }
    if (ro.ok && ro.data) setOfertas(ro.data.items);
  }

  async function enviarSolicitud() {
    if (!solId) return;
    const r = await apiFetch(`/solicitudes/${solId}/enviar`, {
      method: "POST",
      idempotencyKey: clave(),
      body: JSON.stringify({ version_esperada: solVersion }),
    });
    if (r.ok) {
      onAviso("Solicitud enviada a talleres cercanos.");
      await recargarSolicitud();
    } else {
      onAviso(r.error?.message || "No se pudo enviar.");
    }
  }

  async function nuevaRonda() {
    if (!solId || !ultimaRondaId) {
      onAviso("Primero enviá la solicitud para tener una ronda previa.");
      return;
    }
    const r = await apiFetch(`/solicitudes/${solId}/rondas`, {
      method: "POST",
      idempotencyKey: clave(),
      body: JSON.stringify({ version_esperada: solVersion, ronda_anterior_id: ultimaRondaId }),
    });
    if (r.ok) {
      onAviso("Nueva ronda de matching ejecutada.");
      await recargarSolicitud();
    } else {
      onAviso(r.error?.message || "No se pudo iniciar una nueva ronda.");
    }
  }

  async function proponerCambio(of: OfertaItem) {
    const precio = (propPrecio[of.id] ?? of.precio_total).trim();
    const obs = (propObs[of.id] || "").trim();
    if (!obs) {
      onAviso("Escribí una observación para la propuesta.");
      return;
    }
    const r = await apiFetch(`/ofertas/${of.id}/propuestas-cambio`, {
      method: "POST",
      idempotencyKey: clave(),
      body: JSON.stringify({
        oferta_version: of.version,
        precio_total: Number(precio).toFixed(2),
        plazo: { cantidad: 3, unidad: "dias_corridos" },
        observacion: obs,
      }),
    });
    if (r.ok) onAviso("Propuesta de cambio enviada al taller.");
    else onAviso(r.error?.message || "No se pudo enviar la propuesta.");
  }

  async function aceptarOferta(of: OfertaItem) {
    const r = await apiFetch<{ id: string }>(`/ofertas/${of.id}/aceptar`, {
      method: "POST",
      idempotencyKey: clave(),
      body: JSON.stringify({ version_esperada: of.version }),
    });
    if (r.ok && r.data) {
      onAviso("Oferta aceptada.");
      onPedidoCreado(r.data.id);
    } else {
      onAviso(r.error?.message || "No se pudo aceptar la oferta.");
    }
  }

  return (
    <Card title="Nueva solicitud de impresión">
      <Stepper steps={["Archivo", "Detalles", "Ofertas"]} current={solId ? 3 : archivoId ? 2 : 1} />
      <Alert
        title="Estimación no vinculante"
        message="El rango calculado es provisional (±20%). El maker confirmará el precio final."
        tone="warning"
      />
      <TextField label="Nombre archivo STL" value={nombreStl} onChangeText={setNombreStl} />
      <TextField testID="mob-req-archivo" label="ID de archivo STL" value={archivoId} onChangeText={setArchivoId} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Button label="Autorizar STL (F23)" variant="secondary" onPress={() => void autorizarYFinalizarStl()} />
        {archivoId ? (
          <Button label="Eliminar STL" variant="danger" onPress={() => void eliminarArchivoStl()} />
        ) : null}
      </View>
      <TextField testID="mob-req-cantidad" label="Cantidad" value={cantidad} onChangeText={setCantidad} />
      <TextArea testID="mob-req-descripcion" label="Descripción de la pieza" value={descripcion} onChangeText={setDescripcion} />
      <Button testID="mob-req-crear" label="Crear borrador y estimar" onPress={() => void crearSolicitud()} />
      <Money amountLabel={estimacion} pendingLabel="Estimación pendiente de STL" />

      {solId && (
        <View style={{ gap: 10 }}>
          <Badge label={`Solicitud ${solId.slice(0, 8)}`} tone="info" />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <Button testID="mob-req-enviar" label="Enviar a talleres" onPress={() => void enviarSolicitud()} />
            <Button label="Actualizar ofertas" variant="secondary" onPress={() => void recargarSolicitud()} />
            <Button label="Volver a buscar" variant="secondary" onPress={() => void nuevaRonda()} />
          </View>
          {ofertas.map((of) => (
            <Card key={of.id} title={`${of.moneda} ${of.precio_total}`}>
              <Text style={{ color: "#9F9F9C" }}>{of.condiciones}</Text>
              <Button label="Aceptar oferta" onPress={() => void aceptarOferta(of)} />
              <TextField
                label="Precio propuesto"
                value={propPrecio[of.id] ?? of.precio_total}
                onChangeText={(v) => setPropPrecio((p) => ({ ...p, [of.id]: v }))}
              />
              <TextField
                label="Observación"
                value={propObs[of.id] || ""}
                onChangeText={(v) => setPropObs((p) => ({ ...p, [of.id]: v }))}
              />
              <Button label="Proponer cambio" variant="secondary" onPress={() => void proponerCambio(of)} />
            </Card>
          ))}
        </View>
      )}
    </Card>
  );
}
