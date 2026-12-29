import React, { useCallback, useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Money,
  SwitchField,
  TextField,
} from "../design-system";
import { ContextSwitcher } from "../components/ContextSwitcher";
import type { ContextoUsuario } from "../lib/auth-client";

export type RutaMobile =
  | "MOB-AUTH-01"
  | "MOB-HOME-01"
  | "MOB-REQ-01"
  | "MOB-ORD-01"
  | "MOB-CHAT-01"
  | "MOB-NOT-01"
  | "MOB-MK-01"
  | "MOB-CLI-01";

const BARRIOS_CABA_RAPIDOS = [
  { nombre: "Palermo", lat: -34.5885, lon: -58.4305, zona: "Palermo, CABA" },
  { nombre: "Belgrano", lat: -34.5627, lon: -58.4583, zona: "Belgrano, CABA" },
  { nombre: "Caballito", lat: -34.6186, lon: -58.4426, zona: "Caballito, CABA" },
  { nombre: "Almagro", lat: -34.6097, lon: -58.4201, zona: "Almagro, CABA" },
  { nombre: "Microcentro", lat: -34.6037, lon: -58.3816, zona: "San Nicolás, CABA" },
  { nombre: "Villa Crespo", lat: -34.5988, lon: -58.4371, zona: "Villa Crespo, CABA" },
] as const;

const MATERIAL_PLA_ID = "22222222-2222-4222-8222-222222222201";
const CRITERIOS_VERSION_SEED = "66666666-6666-4666-8666-666666666601";

interface MakerItem {
  id: string;
  nombre_publico: string;
  zona_publica?: string;
}

interface PedidoItem {
  id: string;
  version?: number;
  estado: string;
  condiciones?: { total?: string; moneda?: string };
}

interface PedidoDetalle extends PedidoItem {
  mi_rol_en_pedido?: "cliente" | "maker";
  revision_actual?: { id: string; version: number; estado: string };
  entrega_actual?: { id: string; version: number; estado: string; punto_encuentro_etiqueta?: string };
  conversacion_id?: string | null;
}

interface ConversacionItem {
  id: string;
  pedido_id: string;
  estado?: string;
}

interface MensajeItem {
  id: string;
  texto: string | null;
  creado_en: string;
}

interface InvitacionMaker {
  id: string;
  solicitud_id: string;
  solicitud_version?: number;
  estado: string;
  distancia_metros: number;
  material?: string;
  solicitud_descripcion?: string;
}

interface ProductoMaker {
  id: string;
  titulo: string;
  estado: string;
  precio_total?: string;
  moneda?: string;
}

interface PlanMembresia {
  id: string;
  importe: string;
  moneda: string;
  duracion_meses: number;
}

interface ClientePerfil {
  version: number;
  nombre?: string;
  contacto?: string | null;
  zona_publica?: string | null;
}

const ETIQUETAS_ESTADO_MOB: Record<string, string> = {
  confirmado: "Confirmado",
  en_produccion: "En producción",
  en_revision: "En revisión",
  aprobado_para_entrega: "Aprobado para entrega",
  en_entrega: "En entrega",
  completado: "Completado",
  cancelado: "Cancelado",
  pendiente: "Pendiente",
  respondida: "Respondida",
  rechazada: "Rechazada",
  publicado: "Publicado",
  borrador: "Borrador",
};

function labelEstado(estado: string): string {
  return ETIQUETAS_ESTADO_MOB[estado] || estado.replaceAll("_", " ");
}

function claveUnica(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

interface PrefItem {
  tipo: string;
  canal: "app" | "correo";
  activo: boolean;
  obligatorio: boolean;
}

interface ResumenMaker {
  membresiaEstado: string | null;
  membresiaActiva: boolean;
  invitacionesPendientes: number;
}

export interface ApiClientFn {
  <T = unknown>(
    path: string,
    opts?: RequestInit & { idempotencyKey?: string }
  ): Promise<{ ok: boolean; status: number; data?: T; error?: { message?: string } }>;
}

export function PantallaMobile({
  ruta,
  roles,
  contexto,
  onContexto,
  onNavegar,
  apiFetch,
  onLogin,
  onLogout,
}: {
  ruta: RutaMobile;
  roles: string[];
  contexto: ContextoUsuario;
  onContexto: (c: ContextoUsuario) => void;
  onNavegar: (r: RutaMobile) => void;
  apiFetch: ApiClientFn;
  onLogin: (email: string, password: string) => Promise<{ ok: boolean; message?: string }>;
  onLogout: () => Promise<void>;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [estadoMsg, setEstadoMsg] = useState<string | null>(null);
  const [barrio, setBarrio] = useState<(typeof BARRIOS_CABA_RAPIDOS)[number]>(BARRIOS_CABA_RAPIDOS[0]);
  const [makers, setMakers] = useState<MakerItem[]>([]);
  const [pedidos, setPedidos] = useState<PedidoItem[]>([]);
  const [pedidoDet, setPedidoDet] = useState<PedidoDetalle | null>(null);
  const [convEstadoPedido, setConvEstadoPedido] = useState<string | null>(null);
  const [valComentario, setValComentario] = useState("");
  const [conversaciones, setConversaciones] = useState<ConversacionItem[]>([]);
  const [convActivaId, setConvActivaId] = useState<string | null>(null);
  const [mensajes, setMensajes] = useState<MensajeItem[]>([]);
  const [nuevoMensaje, setNuevoMensaje] = useState("");
  const [prefs, setPrefs] = useState<PrefItem[]>([]);

  // Solicitud (MOB-REQ-01)
  const [solArchivoId, setSolArchivoId] = useState("");
  const [solDescripcion, setSolDescripcion] = useState("");
  const [solCantidad, setSolCantidad] = useState("1");
  const [solCreada, setSolCreada] = useState<{ id: string; version: number; estimacion?: string } | null>(null);

  // Maker tabs (MOB-MK-01)
  const [mkTab, setMkTab] = useState<"resumen" | "invitaciones" | "cola" | "catalogo" | "membresia">("resumen");
  const [resumenMaker, setResumenMaker] = useState<ResumenMaker>({
    membresiaEstado: null,
    membresiaActiva: false,
    invitacionesPendientes: 0,
  });
  const [invitacionesMk, setInvitacionesMk] = useState<InvitacionMaker[]>([]);
  const [precioOfertaMk, setPrecioOfertaMk] = useState<Record<string, string>>({});
  const [colaMk, setColaMk] = useState<PedidoItem[]>([]);
  const [productosMk, setProductosMk] = useState<ProductoMaker[]>([]);
  const [nuevoProdTitulo, setNuevoProdTitulo] = useState("");
  const [nuevoProdPrecio, setNuevoProdPrecio] = useState("");
  const [planMk, setPlanMk] = useState<PlanMembresia | null>(null);

  // Perfil cliente (MOB-CLI-01)
  const [cliPerfil, setCliPerfil] = useState<ClientePerfil | null>(null);
  const [cliNombre, setCliNombre] = useState("");
  const [cliTelefono, setCliTelefono] = useState("");

  const cargarMaker = useCallback(async () => {
    if (!roles.includes("maker")) return;
    const [rm, ri, rc, rp, rpl] = await Promise.all([
      apiFetch<{ estado: string; acceso_comercial: boolean }>("/makers/me/membresia"),
      apiFetch<{ items: InvitacionMaker[] }>("/makers/me/invitaciones"),
      apiFetch<{ items: PedidoItem[] }>("/makers/me/cola"),
      apiFetch<{ items: ProductoMaker[] }>("/makers/me/productos"),
      apiFetch<PlanMembresia>("/planes/membresia"),
    ]);
    const invs = ri.ok && ri.data?.items ? ri.data.items : [];
    setInvitacionesMk(invs);
    setResumenMaker({
      membresiaEstado: rm.ok && rm.data ? rm.data.estado : null,
      membresiaActiva: Boolean(rm.ok && rm.data?.acceso_comercial),
      invitacionesPendientes: invs.filter((i) => i.estado === "pendiente").length,
    });
    if (rc.ok && rc.data) setColaMk(rc.data.items);
    if (rp.ok && rp.data) setProductosMk(rp.data.items);
    if (rpl.ok && rpl.data) setPlanMk(rpl.data);
  }, [apiFetch, roles]);

  useEffect(() => {
    let cancelado = false;
    setEstadoMsg(null);
    if (ruta === "MOB-HOME-01") {
      apiFetch<{ items: MakerItem[] }>(`/makers?lat=${barrio.lat}&lon=${barrio.lon}`).then((r) => {
        if (!cancelado && r.ok && r.data) setMakers(r.data.items);
      });
    } else if (ruta === "MOB-ORD-01") {
      setPedidoDet(null);
      apiFetch<{ items: PedidoItem[] }>(`/pedidos?rol=${contexto}`).then((r) => {
        if (!cancelado && r.ok && r.data) setPedidos(r.data.items);
      });
    } else if (ruta === "MOB-CHAT-01") {
      apiFetch<{ items: ConversacionItem[] }>(`/conversaciones?rol=${contexto}`).then((r) => {
        if (!cancelado && r.ok && r.data) {
          setConversaciones(r.data.items);
          setConvActivaId((prev) =>
            prev && r.data!.items.some((c) => c.id === prev) ? prev : r.data!.items[0]?.id ?? null
          );
        }
      });
    } else if (ruta === "MOB-NOT-01") {
      apiFetch<{ items: PrefItem[] }>("/notificaciones/preferencias").then((r) => {
        if (!cancelado && r.ok && r.data) setPrefs(r.data.items);
      });
    } else if (ruta === "MOB-MK-01") {
      void cargarMaker();
    } else if (ruta === "MOB-CLI-01") {
      apiFetch<ClientePerfil>("/clientes/me").then((r) => {
        if (!cancelado && r.ok && r.data) {
          setCliPerfil(r.data);
          setCliNombre(r.data.nombre || "");
          setCliTelefono(r.data.contacto || "");
        }
      });
    }
    return () => {
      cancelado = true;
    };
  }, [ruta, contexto, apiFetch, barrio, cargarMaker]);

  useEffect(() => {
    let cancelado = false;
    if (ruta === "MOB-CHAT-01" && convActivaId) {
      apiFetch<{ items: MensajeItem[] }>(`/conversaciones/${convActivaId}/mensajes`).then((r) => {
        if (!cancelado && r.ok && r.data) setMensajes(r.data.items);
      });
    } else {
      setMensajes([]);
    }
    return () => {
      cancelado = true;
    };
  }, [ruta, convActivaId, apiFetch]);

  async function abrirPedido(pedidoId: string) {
    setConvEstadoPedido(null);
    const [rd, rc] = await Promise.all([
      apiFetch<PedidoDetalle>(`/pedidos/${pedidoId}`),
      apiFetch<{ id: string; estado?: string }>(`/pedidos/${pedidoId}/conversacion`),
    ]);
    if (rd.ok && rd.data) {
      setPedidoDet(rd.data);
      if (rc.ok && rc.data) setConvEstadoPedido(rc.data.estado || "abierta");
    } else {
      setEstadoMsg(rd.error?.message || "No se pudo abrir el pedido.");
    }
  }

  async function transicionarPedidoMob(destino: string) {
    if (!pedidoDet) return;
    const r = await apiFetch<PedidoDetalle>(`/pedidos/${pedidoDet.id}/transiciones`, {
      method: "POST",
      idempotencyKey: claveUnica(),
      body: JSON.stringify({
        version_esperada: pedidoDet.version ?? 1,
        estado_destino: destino,
      }),
    });
    if (r.ok) {
      setEstadoMsg(`Pedido actualizado a ${labelEstado(destino)}.`);
      await abrirPedido(pedidoDet.id);
    } else {
      setEstadoMsg(r.error?.message || "No se pudo actualizar el pedido.");
    }
  }

  async function decidirRevisionMob(decision: "aprobada" | "observada") {
    if (!pedidoDet?.revision_actual) return;
    const rev = pedidoDet.revision_actual;
    const r = await apiFetch(`/revisiones/${rev.id}/decisiones`, {
      method: "POST",
      idempotencyKey: claveUnica(),
      body: JSON.stringify({
        version_esperada: rev.version,
        decision,
        motivo: decision === "observada" ? "Revisar terminación" : undefined,
      }),
    });
    if (r.ok) {
      setEstadoMsg(`Revisión marcada como ${decision}.`);
      await abrirPedido(pedidoDet.id);
    } else {
      setEstadoMsg(r.error?.message || "No se pudo registrar la decisión.");
    }
  }

  async function completarEntregaMob() {
    if (!pedidoDet?.entrega_actual || !pedidoDet.revision_actual) return;
    const ent = pedidoDet.entrega_actual;
    const rev = pedidoDet.revision_actual;
    const r = await apiFetch(`/entregas/${ent.id}/completar`, {
      method: "POST",
      idempotencyKey: claveUnica(),
      body: JSON.stringify({
        version_esperada: ent.version,
        revision_id: rev.id,
        acuerdo_version: ent.version,
      }),
    });
    if (r.ok) {
      setEstadoMsg("Recepción confirmada.");
      await abrirPedido(pedidoDet.id);
    } else {
      setEstadoMsg(r.error?.message || "No se pudo confirmar la recepción.");
    }
  }

  async function valorarPedidoMob() {
    if (!pedidoDet) return;
    const r = await apiFetch(`/pedidos/${pedidoDet.id}/valoraciones`, {
      method: "POST",
      idempotencyKey: claveUnica(),
      body: JSON.stringify({
        criterios_version_id: CRITERIOS_VERSION_SEED,
        criterios: [
          { criterio: "calidad", puntaje: 5 },
          { criterio: "puntualidad", puntaje: 5 },
          { criterio: "comunicacion", puntaje: 5 },
        ],
        comentario: valComentario.trim() || undefined,
      }),
    });
    if (r.ok) {
      setValComentario("");
      setEstadoMsg("Valoración enviada.");
    } else {
      setEstadoMsg(r.error?.message || "No se pudo valorar el pedido.");
    }
  }

  async function crearSolicitudMob() {
    if (!solArchivoId.trim() || !solDescripcion.trim()) {
      setEstadoMsg("Ingresá ID de archivo STL y descripción.");
      return;
    }
    const r = await apiFetch<{ id: string; version: number }>("/solicitudes", {
      method: "POST",
      idempotencyKey: claveUnica(),
      body: JSON.stringify({
        archivo_id: solArchivoId.trim(),
        unidad: "mm",
        material_id: MATERIAL_PLA_ID,
        cantidad: Math.max(1, Number(solCantidad) || 1),
        descripcion: solDescripcion.trim(),
        ubicacion: {
          zona_publica: barrio.zona,
          latitud: barrio.lat,
          longitud: barrio.lon,
        },
      }),
    });
    if (r.ok && r.data) {
      const est = await apiFetch<{ estado: string; monto_desde?: string; monto_hasta?: string; moneda?: string }>(
        `/solicitudes/${r.data.id}/estimacion`
      );
      const estTxt =
        est.ok && est.data?.estado === "disponible"
          ? `${est.data.moneda} ${est.data.monto_desde} – ${est.data.monto_hasta}`
          : "Indisponible";
      setSolCreada({ id: r.data.id, version: r.data.version, estimacion: estTxt });
      setEstadoMsg("Solicitud creada en borrador.");
    } else {
      setEstadoMsg(r.error?.message || "No se pudo crear la solicitud.");
    }
  }

  async function enviarSolicitudMob() {
    if (!solCreada) return;
    const r = await apiFetch(`/solicitudes/${solCreada.id}/enviar`, {
      method: "POST",
      idempotencyKey: claveUnica(),
      body: JSON.stringify({ version_esperada: solCreada.version }),
    });
    if (r.ok) {
      setEstadoMsg("Solicitud enviada a talleres compatibles.");
      setSolCreada(null);
      setSolDescripcion("");
    } else {
      setEstadoMsg(r.error?.message || "No se pudo enviar la solicitud.");
    }
  }

  async function ofertarInvitacionMob(inv: InvitacionMaker) {
    const raw = (precioOfertaMk[inv.id] || "").trim();
    if (!raw || Number.isNaN(Number(raw)) || Number(raw) <= 0) {
      setEstadoMsg("Ingresá un precio válido en ARS.");
      return;
    }
    const r = await apiFetch(`/solicitudes/${inv.solicitud_id}/ofertas`, {
      method: "POST",
      idempotencyKey: claveUnica(),
      body: JSON.stringify({
        solicitud_version: inv.solicitud_version ?? 1,
        precio_total: Number(raw).toFixed(2),
        moneda: "ARS",
        plazo: { cantidad: 3, unidad: "dias_corridos" },
        condiciones: "Entrega en punto público de CABA",
      }),
    });
    if (r.ok) {
      setEstadoMsg("Oferta publicada.");
      await cargarMaker();
    } else {
      setEstadoMsg(r.error?.message || "No se pudo publicar la oferta.");
    }
  }

  async function rechazarInvitacionMob(inv: InvitacionMaker) {
    const r = await apiFetch(`/invitaciones/${inv.id}/rechazo`, {
      method: "POST",
      idempotencyKey: claveUnica(),
      body: JSON.stringify({ version_esperada: 1, motivo: "Sin disponibilidad" }),
    });
    if (r.ok) {
      setEstadoMsg("Invitación rechazada.");
      await cargarMaker();
    } else {
      setEstadoMsg(r.error?.message || "No se pudo rechazar la invitación.");
    }
  }

  async function crearProductoMob() {
    if (!nuevoProdTitulo.trim() || !nuevoProdPrecio.trim()) {
      setEstadoMsg("Completá título y precio del producto.");
      return;
    }
    const r = await apiFetch("/makers/me/productos", {
      method: "POST",
      idempotencyKey: claveUnica(),
      body: JSON.stringify({
        titulo: nuevoProdTitulo.trim(),
        descripcion: "Publicado desde app móvil",
        material_id: MATERIAL_PLA_ID,
        precio_total: Number(nuevoProdPrecio).toFixed(2),
        moneda: "ARS",
        plazo: { cantidad: 3, unidad: "dias_corridos" },
        condiciones: "Entrega en CABA",
      }),
    });
    if (r.ok) {
      setNuevoProdTitulo("");
      setNuevoProdPrecio("");
      setEstadoMsg("Producto creado en borrador.");
      await cargarMaker();
    } else {
      setEstadoMsg(r.error?.message || "No se pudo crear el producto.");
    }
  }

  async function comprarMembresiaMob() {
    if (!planMk) return;
    const r = await apiFetch<{ id: string; version: number }>("/makers/me/membresia/compras", {
      method: "POST",
      idempotencyKey: claveUnica(),
      body: JSON.stringify({ plan_version_id: planMk.id }),
    });
    if (r.ok && r.data) {
      setEstadoMsg(`Compra ${r.data.id.slice(0, 8)} iniciada. Completá el abono desde el checkout.`);
      await cargarMaker();
    } else {
      setEstadoMsg(r.error?.message || "No se pudo iniciar la compra.");
    }
  }

  async function guardarPerfilClienteMob() {
    if (!cliPerfil) return;
    const r = await apiFetch<ClientePerfil>("/clientes/me", {
      method: "PATCH",
      idempotencyKey: claveUnica(),
      body: JSON.stringify({
        version_esperada: cliPerfil.version,
        nombre: cliNombre.trim() || undefined,
        contacto: cliTelefono.trim() || undefined,
      }),
    });
    if (r.ok && r.data) {
      setCliPerfil(r.data);
      setEstadoMsg("Perfil actualizado.");
    } else {
      setEstadoMsg(r.error?.message || "No se pudo guardar el perfil.");
    }
  }

  async function enviarMensajeChat() {
    if (!convActivaId || !nuevoMensaje.trim()) return;
    const r = await apiFetch(`/conversaciones/${convActivaId}/mensajes`, {
      method: "POST",
      idempotencyKey: claveUnica(),
      body: JSON.stringify({ texto: nuevoMensaje.trim(), archivo_ids: [] }),
    });
    if (r.ok) {
      setNuevoMensaje("");
      const lm = await apiFetch<{ items: MensajeItem[] }>(`/conversaciones/${convActivaId}/mensajes`);
      if (lm.ok && lm.data) setMensajes(lm.data.items);
    } else {
      setEstadoMsg(r.error?.message || "No se pudo enviar el mensaje.");
    }
  }

  async function manejarLogin() {
    const res = await onLogin(email.trim(), password);
    if (res.ok) {
      setEstadoMsg(null);
      onNavegar("MOB-HOME-01");
    } else {
      setEstadoMsg(res.message || "No se pudo iniciar sesión.");
    }
  }

  async function togglePref(p: PrefItem) {
    const r = await apiFetch<PrefItem>(`/notificaciones/preferencias/${p.tipo}/${p.canal}`, {
      method: "PUT",
      body: JSON.stringify({ activo: !p.activo }),
    });
    if (r.ok && r.data) {
      setPrefs((prev) =>
        prev.map((x) => (x.tipo === p.tipo && x.canal === p.canal ? r.data! : x))
      );
    } else {
      setEstadoMsg(r.error?.message || "No se pudo cambiar la preferencia.");
    }
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
      <ContextSwitcher roles={roles} activo={contexto} onChange={onContexto} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {(
          [
            ["MOB-HOME-01", "Inicio"],
            ["MOB-REQ-01", "Solicitar"],
            ["MOB-ORD-01", "Pedidos"],
            ["MOB-CHAT-01", "Chat"],
            ["MOB-NOT-01", "Avisos"],
            ["MOB-MK-01", "Maker"],
            ["MOB-CLI-01", "Perfil"],
          ] as Array<[RutaMobile, string]>
        ).map(([r, label]) => (
          <Button
            key={r}
            testID={`nav-${r}`}
            label={label}
            variant={ruta === r ? "primary" : "secondary"}
            onPress={() => onNavegar(r)}
          />
        ))}
        {ruta !== "MOB-AUTH-01" && (
          <Button testID="mob-logout" label="Salir" variant="secondary" onPress={() => void onLogout()} />
        )}
      </View>

      {estadoMsg && <Alert title="Aviso" message={estadoMsg} tone="warning" />}

      {ruta === "MOB-AUTH-01" && (
        <Card title="Ingresar a 3DAltoque">
          <TextField testID="mob-auth-email" label="Correo" value={email} onChangeText={setEmail} />
          <TextField
            testID="mob-auth-password"
            label="Contraseña"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />
          <Button testID="mob-auth-submit" label="Ingresar" onPress={() => void manejarLogin()} />
        </Card>
      )}

      {ruta === "MOB-HOME-01" && (
        <Card title={contexto === "maker" ? "Panel Maker" : "Buscar Makers en CABA"}>
          <Badge label={`Cobertura CABA · ${barrio.nombre} (1 km)`} tone="info" />
          <Text>Misma API y reglas de negocio que la versión Web.</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {BARRIOS_CABA_RAPIDOS.map((b) => (
              <Button
                key={b.nombre}
                testID={`barrio-${b.nombre}`}
                label={b.nombre}
                variant={barrio.nombre === b.nombre ? "primary" : "secondary"}
                onPress={() => setBarrio(b)}
              />
            ))}
          </View>
          {makers.length === 0 ? (
            <EmptyState title="Sin makers visibles" description="Probá otro barrio o volvé a intentar." />
          ) : (
            makers.map((m) => (
              <Text key={m.id}>
                {m.nombre_publico} · {m.zona_publica || "CABA"}
              </Text>
            ))
          )}
          <Button testID="mob-home-new-req" label="Nueva solicitud STL" onPress={() => onNavegar("MOB-REQ-01")} />
        </Card>
      )}

      {ruta === "MOB-REQ-01" && (
        <Card title="Nueva solicitud de impresión">
          <Alert
            title="Estimación no vinculante"
            message="El rango calculado es provisional (±20%). El maker confirmará el precio final."
            tone="warning"
          />
          <TextField
            testID="mob-req-archivo"
            label="ID de archivo STL subido"
            value={solArchivoId}
            onChangeText={setSolArchivoId}
          />
          <TextField
            testID="mob-req-cantidad"
            label="Cantidad"
            value={solCantidad}
            onChangeText={setSolCantidad}
          />
          <TextField
            testID="mob-req-descripcion"
            label="Descripción de la pieza"
            value={solDescripcion}
            onChangeText={setSolDescripcion}
          />
          <Button
            testID="mob-req-crear"
            label="Crear borrador y estimar"
            onPress={() => void crearSolicitudMob()}
          />
          {solCreada ? (
            <View style={{ gap: 8 }}>
              <Money amountLabel={solCreada.estimacion || null} pendingLabel="Estimación pendiente de STL" />
              <Button
                testID="mob-req-enviar"
                label="Enviar a talleres cercanos"
                onPress={() => void enviarSolicitudMob()}
              />
            </View>
          ) : (
            <Money amountLabel={null} pendingLabel="Estimación pendiente de STL" />
          )}
        </Card>
      )}

      {ruta === "MOB-ORD-01" && (
        <Card title={`Pedidos (${contexto})`}>
          <Alert
            title="Pago externo y revisión"
            message="El pago se acuerda directamente con el maker. El silencio nunca aprueba una revisión."
            tone="info"
          />
          {pedidos.length === 0 ? (
            <EmptyState
              title="Sin pedidos activos"
              description="Tus pedidos confirmados de los últimos 12 meses aparecerán aquí."
            />
          ) : (
            <View style={{ gap: 8 }}>
              {pedidos.map((p) => (
                <Button
                  key={p.id}
                  label={`Pedido ${p.id.slice(0, 8)} · ${labelEstado(p.estado)} · ${p.condiciones?.total || "-"} ${p.condiciones?.moneda || ""}`}
                  variant={pedidoDet?.id === p.id ? "primary" : "secondary"}
                  onPress={() => void abrirPedido(p.id)}
                />
              ))}
            </View>
          )}

          {pedidoDet && (
            <Card title={`Detalle ${pedidoDet.id.slice(0, 8)}`}>
              <Badge label={labelEstado(pedidoDet.estado)} tone="info" />
              {convEstadoPedido && <Text>Chat: {convEstadoPedido}</Text>}
              {pedidoDet.mi_rol_en_pedido === "maker" && pedidoDet.estado === "confirmado" && (
                <Button
                  label="Iniciar producción"
                  onPress={() => void transicionarPedidoMob("en_produccion")}
                />
              )}
              {pedidoDet.mi_rol_en_pedido === "cliente" && pedidoDet.revision_actual?.estado === "presentada" && (
                <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
                  <Button label="Aprobar revisión" onPress={() => void decidirRevisionMob("aprobada")} />
                  <Button label="Observar" variant="secondary" onPress={() => void decidirRevisionMob("observada")} />
                </View>
              )}
              {pedidoDet.mi_rol_en_pedido === "cliente" && pedidoDet.entrega_actual?.estado === "acordada" && (
                <Button label="Confirmar recepción" onPress={() => void completarEntregaMob()} />
              )}
              {pedidoDet.estado === "completado" && (
                <View style={{ gap: 8 }}>
                  <TextField
                    label="Comentario de valoración"
                    value={valComentario}
                    onChangeText={setValComentario}
                  />
                  <Button label="Enviar valoración" onPress={() => void valorarPedidoMob()} />
                </View>
              )}
            </Card>
          )}
        </Card>
      )}

      {ruta === "MOB-CHAT-01" && (
        <Card title="Conversaciones">
          {conversaciones.length === 0 ? (
            <EmptyState
              title="Chat vinculado al pedido"
              description="Los mensajes se sincronizan cada 10s y pasan a solo lectura al cerrar."
            />
          ) : (
            <View style={{ gap: 10 }}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {conversaciones.map((c) => (
                  <Button
                    key={c.id}
                    label={`Pedido ${c.pedido_id.slice(0, 8)}`}
                    variant={convActivaId === c.id ? "primary" : "secondary"}
                    onPress={() => setConvActivaId(c.id)}
                  />
                ))}
              </View>
              {mensajes.map((m) => (
                <Text key={m.id}>{m.texto || "(Adjunto)"}</Text>
              ))}
              {convActivaId &&
                conversaciones.find((c) => c.id === convActivaId)?.estado !== "solo_lectura" && (
                  <View style={{ gap: 8 }}>
                    <TextField
                      testID="mob-chat-input"
                      label="Mensaje"
                      value={nuevoMensaje}
                      onChangeText={setNuevoMensaje}
                    />
                    <Button
                      testID="mob-chat-send"
                      label="Enviar mensaje"
                      onPress={() => void enviarMensajeChat()}
                    />
                  </View>
                )}
            </View>
          )}
        </Card>
      )}

      {ruta === "MOB-NOT-01" && (
        <Card title="Notificaciones y preferencias">
          {prefs.length === 0 ? (
            <EmptyState title="Preferencias" description="Iniciá sesión para editar tus canales opcionales." />
          ) : (
            prefs.map((p) => (
              <SwitchField
                key={`${p.tipo}-${p.canal}`}
                label={`${p.tipo} · ${p.canal}${p.obligatorio ? " (obligatorio)" : ""}`}
                value={p.activo}
                disabled={p.obligatorio}
                onValueChange={() => void togglePref(p)}
              />
            ))
          )}
        </Card>
      )}

      {ruta === "MOB-MK-01" && (
        <Card title="Espacio Maker">
          {roles.includes("maker") ? (
            <View style={{ gap: 12 }}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {(
                  [
                    ["resumen", "Resumen"],
                    ["invitaciones", `Invitaciones (${resumenMaker.invitacionesPendientes})`],
                    ["cola", `Cola (${colaMk.length})`],
                    ["catalogo", `Catálogo (${productosMk.length})`],
                    ["membresia", "Membresía"],
                  ] as const
                ).map(([t, label]) => (
                  <Button
                    key={t}
                    label={label}
                    variant={mkTab === t ? "primary" : "secondary"}
                    onPress={() => setMkTab(t)}
                  />
                ))}
              </View>

              {mkTab === "resumen" && (
                <>
                  <Badge
                    label={`Membresía: ${resumenMaker.membresiaEstado || "Sin iniciar"}`}
                    tone={resumenMaker.membresiaActiva ? "success" : "warning"}
                  />
                  <Text>Invitaciones pendientes: {resumenMaker.invitacionesPendientes}</Text>
                  <Text>Pedidos activos en cola: {colaMk.length}</Text>
                </>
              )}

              {mkTab === "invitaciones" &&
                (invitacionesMk.length === 0 ? (
                  <EmptyState title="Sin invitaciones" description="Cuando haya solicitudes compatibles aparecerán acá." />
                ) : (
                  invitacionesMk.map((inv) => (
                    <Card key={inv.id} title={`Solicitud ${inv.solicitud_id.slice(0, 8)}`}>
                      <Text>
                        {labelEstado(inv.estado)} · {inv.material || "STL"} · {(inv.distancia_metros / 1000).toFixed(1)} km
                      </Text>
                      {inv.estado === "pendiente" && (
                        <View style={{ gap: 8 }}>
                          <TextField
                            label="Precio ARS"
                            value={precioOfertaMk[inv.id] || ""}
                            onChangeText={(v) => setPrecioOfertaMk((prev) => ({ ...prev, [inv.id]: v }))}
                          />
                          <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
                            <Button label="Ofertar" onPress={() => void ofertarInvitacionMob(inv)} />
                            <Button
                              label="Rechazar"
                              variant="secondary"
                              onPress={() => void rechazarInvitacionMob(inv)}
                            />
                          </View>
                        </View>
                      )}
                    </Card>
                  ))
                ))}

              {mkTab === "cola" &&
                (colaMk.length === 0 ? (
                  <EmptyState title="Cola vacía" description="Sin pedidos asignados por ahora." />
                ) : (
                  colaMk.map((p) => (
                    <Text key={p.id}>
                      Pedido {p.id.slice(0, 8)} · {labelEstado(p.estado)}
                    </Text>
                  ))
                ))}

              {mkTab === "catalogo" && (
                <View style={{ gap: 8 }}>
                  {productosMk.map((pr) => (
                    <Text key={pr.id}>
                      {pr.titulo} · {labelEstado(pr.estado)}
                    </Text>
                  ))}
                  <TextField label="Título del producto" value={nuevoProdTitulo} onChangeText={setNuevoProdTitulo} />
                  <TextField label="Precio ARS" value={nuevoProdPrecio} onChangeText={setNuevoProdPrecio} />
                  <Button label="Crear borrador" onPress={() => void crearProductoMob()} />
                </View>
              )}

              {mkTab === "membresia" && (
                <View style={{ gap: 8 }}>
                  <Badge
                    label={`Estado: ${resumenMaker.membresiaEstado || "Sin iniciar"}`}
                    tone={resumenMaker.membresiaActiva ? "success" : "warning"}
                  />
                  {planMk && (
                    <Money
                      amountLabel={`${planMk.importe} / ${planMk.duracion_meses} mes (${planMk.moneda})`}
                      pendingLabel="Plan no disponible"
                    />
                  )}
                  <Button label="Renovar abono (manual)" onPress={() => void comprarMembresiaMob()} />
                </View>
              )}
            </View>
          ) : (
            <>
              <Badge label="Habilitación, membresía y catálogo" tone="info" />
              <Text>Activá tu perfil maker desde la web para recibir solicitudes cercanas en CABA.</Text>
            </>
          )}
        </Card>
      )}

      {ruta === "MOB-CLI-01" && (
        <Card title="Mi perfil de cliente">
          {!cliPerfil ? (
            <EmptyState title="Perfil" description="Iniciá sesión para editar tus datos de contacto." />
          ) : (
            <View style={{ gap: 10 }}>
              <TextField label="Nombre público" value={cliNombre} onChangeText={setCliNombre} />
              <TextField label="Teléfono" value={cliTelefono} onChangeText={setCliTelefono} />
              <Text>Zona pública: {cliPerfil.zona_publica || "CABA"}</Text>
              <Button label="Guardar perfil" onPress={() => void guardarPerfilClienteMob()} />
            </View>
          )}
        </Card>
      )}
    </ScrollView>
  );
}
