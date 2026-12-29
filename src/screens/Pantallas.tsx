import React, { useEffect, useState } from "react";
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
  | "MOB-MK-01";

const BARRIOS_CABA_RAPIDOS = [
  { nombre: "Palermo", lat: -34.5885, lon: -58.4305 },
  { nombre: "Belgrano", lat: -34.5627, lon: -58.4583 },
  { nombre: "Caballito", lat: -34.6186, lon: -58.4426 },
  { nombre: "Almagro", lat: -34.6097, lon: -58.4201 },
  { nombre: "Microcentro", lat: -34.6037, lon: -58.3816 },
  { nombre: "Villa Crespo", lat: -34.5988, lon: -58.4371 },
] as const;

interface MakerItem {
  id: string;
  nombre_publico: string;
  zona_publica?: string;
}

interface PedidoItem {
  id: string;
  estado: string;
  condiciones?: { total?: string; moneda?: string };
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

const ETIQUETAS_ESTADO_MOB: Record<string, string> = {
  confirmado: "Confirmado",
  en_produccion: "En producción",
  en_revision: "En revisión",
  completado: "Completado",
  cancelado: "Cancelado",
};

function labelEstado(estado: string): string {
  return ETIQUETAS_ESTADO_MOB[estado] || estado.replaceAll("_", " ");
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
  const [conversaciones, setConversaciones] = useState<ConversacionItem[]>([]);
  const [convActivaId, setConvActivaId] = useState<string | null>(null);
  const [mensajes, setMensajes] = useState<MensajeItem[]>([]);
  const [nuevoMensaje, setNuevoMensaje] = useState("");
  const [prefs, setPrefs] = useState<PrefItem[]>([]);
  const [resumenMaker, setResumenMaker] = useState<ResumenMaker>({
    membresiaEstado: null,
    membresiaActiva: false,
    invitacionesPendientes: 0,
  });

  useEffect(() => {
    let cancelado = false;
    setEstadoMsg(null);
    if (ruta === "MOB-HOME-01") {
      apiFetch<{ items: MakerItem[] }>(`/makers?lat=${barrio.lat}&lon=${barrio.lon}`).then((r) => {
        if (!cancelado && r.ok && r.data) setMakers(r.data.items);
      });
    } else if (ruta === "MOB-ORD-01") {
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
    } else if (ruta === "MOB-MK-01" && roles.includes("maker")) {
      Promise.all([
        apiFetch<{ estado: string; acceso_comercial: boolean }>("/makers/me/membresia"),
        apiFetch<{ items: Array<{ estado: string }> }>("/makers/me/invitaciones"),
      ]).then(([rm, ri]) => {
        if (cancelado) return;
        setResumenMaker({
          membresiaEstado: rm.ok && rm.data ? rm.data.estado : null,
          membresiaActiva: Boolean(rm.ok && rm.data?.acceso_comercial),
          invitacionesPendientes: (ri.ok && ri.data?.items ? ri.data.items : []).filter(
            (i) => i.estado === "pendiente"
          ).length,
        });
      });
    }
    return () => {
      cancelado = true;
    };
  }, [ruta, contexto, apiFetch, barrio, roles]);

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

  async function enviarMensajeChat() {
    if (!convActivaId || !nuevoMensaje.trim()) return;
    const r = await apiFetch(`/conversaciones/${convActivaId}/mensajes`, {
      method: "POST",
      idempotencyKey: `${Date.now()}-${Math.random()}`,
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
          <Money amountLabel={null} pendingLabel="Estimación pendiente de STL" />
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
            pedidos.map((p) => (
              <Text key={p.id}>
                Pedido {p.id.slice(0, 8)} · {labelEstado(p.estado)} · {p.condiciones?.total || "-"} {p.condiciones?.moneda || ""}
              </Text>
            ))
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
            <>
              <Badge
                label={`Membresía: ${resumenMaker.membresiaEstado || "Sin iniciar"}`}
                tone={resumenMaker.membresiaActiva ? "success" : "warning"}
              />
              <Text>Invitaciones pendientes: {resumenMaker.invitacionesPendientes}</Text>
              <Text>Gestioná tu perfil operativo, cola, portfolio, productos y abono.</Text>
            </>
          ) : (
            <>
              <Badge label="Habilitación, membresía y catálogo" tone="info" />
              <Text>Activá tu perfil maker desde la web para recibir solicitudes cercanas en CABA.</Text>
            </>
          )}
        </Card>
      )}
    </ScrollView>
  );
}
