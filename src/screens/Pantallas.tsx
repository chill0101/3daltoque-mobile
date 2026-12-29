import React, { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  SwitchField,
  TextField,
  ToastBanner,
} from "../design-system";
import { ContextSwitcher } from "../components/ContextSwitcher";
import type { ContextoUsuario } from "../lib/auth-client";
import { useEventosMobile } from "../lib/use-eventos";
import { CatalogoMobile } from "./CatalogoMobile";
import { MakerMobile } from "./MakerMobile";
import { PedidoMobile, type PedidoDetalleMob } from "./PedidoMobile";
import { SolicitudMobile } from "./SolicitudMobile";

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

interface PrefItem {
  tipo: string;
  canal: "app" | "correo";
  activo: boolean;
  obligatorio: boolean;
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
};

function labelEstado(estado: string): string {
  return ETIQUETAS_ESTADO_MOB[estado] || estado.replaceAll("_", " ");
}

function claveUnica(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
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
  onRegister,
  onRequestReset,
  onResetPassword,
  onLogout,
}: {
  ruta: RutaMobile;
  roles: string[];
  contexto: ContextoUsuario;
  onContexto: (c: ContextoUsuario) => void;
  onNavegar: (r: RutaMobile) => void;
  apiFetch: ApiClientFn;
  onLogin: (email: string, password: string) => Promise<{ ok: boolean; message?: string }>;
  onRegister?: (name: string, email: string, password: string, condicionesVersionId: string) => Promise<{ ok: boolean; message?: string }>;
  onRequestReset?: (email: string) => Promise<{ ok: boolean }>;
  onResetPassword?: (token: string, newPassword: string) => Promise<{ ok: boolean }>;
  onLogout: () => Promise<void>;
}) {
  const [authMode, setAuthMode] = useState<"login" | "registro" | "recuperar">("login");
  const [authName, setAuthName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [condicionesId, setCondicionesId] = useState<string>("11111111-1111-4111-8111-111111111101");
  const [estadoMsg, setEstadoMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [barrio, setBarrio] = useState<(typeof BARRIOS_CABA_RAPIDOS)[number]>(BARRIOS_CABA_RAPIDOS[0]);
  const [makers, setMakers] = useState<MakerItem[]>([]);
  const [makerSelId, setMakerSelId] = useState<string | null>(null);
  const [pedidos, setPedidos] = useState<PedidoItem[]>([]);
  const [pedidoDet, setPedidoDet] = useState<PedidoDetalleMob | null>(null);
  const [convEstadoPedido, setConvEstadoPedido] = useState<string | null>(null);
  const [conversaciones, setConversaciones] = useState<ConversacionItem[]>([]);
  const [convActivaId, setConvActivaId] = useState<string | null>(null);
  const [mensajes, setMensajes] = useState<MensajeItem[]>([]);
  const [nuevoMensaje, setNuevoMensaje] = useState("");
  const [prefs, setPrefs] = useState<PrefItem[]>([]);
  const [cliPerfil, setCliPerfil] = useState<ClientePerfil | null>(null);
  const [cliNombre, setCliNombre] = useState("");
  const [cliTelefono, setCliTelefono] = useState("");

  useEventosMobile({
    apiFetch,
    activo: ruta !== "MOB-AUTH-01",
    onEventos: (items) => {
      setToastMsg(`${items.length} nuevo(s) evento(s) operativo(s).`);
    },
  });

  useEffect(() => {
    let cancelado = false;
    setEstadoMsg(null);
    if (ruta === "MOB-AUTH-01") {
      apiFetch<{ items?: Array<{ id: string }>; id?: string }>("/condiciones/vigentes").then((r) => {
        if (cancelado || !r.ok || !r.data) return;
        const cid = r.data.id || r.data.items?.[0]?.id;
        if (cid) setCondicionesId(cid);
      });
    } else if (ruta === "MOB-HOME-01") {
      setMakerSelId(null);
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
            prev && r.data!.items.some((c) => c.id === prev) ? prev : r.data!.items[0]?.id ?? null,
          );
        }
      });
    } else if (ruta === "MOB-NOT-01") {
      apiFetch<{ items: PrefItem[] }>("/notificaciones/preferencias").then((r) => {
        if (!cancelado && r.ok && r.data) setPrefs(r.data.items);
      });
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
  }, [ruta, contexto, apiFetch, barrio]);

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
      apiFetch<PedidoDetalleMob>(`/pedidos/${pedidoId}`),
      apiFetch<{ id: string; estado?: string }>(`/pedidos/${pedidoId}/conversacion`),
    ]);
    if (rd.ok && rd.data) {
      setPedidoDet(rd.data);
      if (rc.ok && rc.data) setConvEstadoPedido(rc.data.estado || "abierta");
    } else {
      setEstadoMsg(rd.error?.message || "No se pudo abrir el pedido.");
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

  async function manejarRegistro() {
    if (!onRegister) return;
    const res = await onRegister(authName.trim() || "Usuario", email.trim(), password, condicionesId);
    if (res.ok) {
      setEstadoMsg(null);
      onNavegar("MOB-HOME-01");
    } else {
      setEstadoMsg(res.message || "No se pudo registrar.");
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

  async function togglePref(p: PrefItem) {
    const r = await apiFetch<PrefItem>(`/notificaciones/preferencias/${p.tipo}/${p.canal}`, {
      method: "PUT",
      body: JSON.stringify({ activo: !p.activo }),
    });
    if (r.ok && r.data) {
      setPrefs((prev) => prev.map((x) => (x.tipo === p.tipo && x.canal === p.canal ? r.data! : x)));
    } else {
      setEstadoMsg(r.error?.message || "No se pudo cambiar la preferencia.");
    }
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16, backgroundColor: "#111111" }}>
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

      {toastMsg && <ToastBanner text={toastMsg} onDismiss={() => setToastMsg(null)} />}
      {estadoMsg && <Alert title="Aviso" message={estadoMsg} tone="warning" />}

      {ruta === "MOB-AUTH-01" && (
        <Card title="3DAltoque · Acceso">
          <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
            <Button label="Ingresar" variant={authMode === "login" ? "primary" : "secondary"} onPress={() => setAuthMode("login")} />
            <Button label="Crear cuenta" variant={authMode === "registro" ? "primary" : "secondary"} onPress={() => setAuthMode("registro")} />
            <Button label="Recuperar" variant={authMode === "recuperar" ? "primary" : "secondary"} onPress={() => setAuthMode("recuperar")} />
          </View>
          {authMode === "registro" && (
            <TextField label="Nombre" value={authName} onChangeText={setAuthName} />
          )}
          <TextField testID="mob-auth-email" label="Correo" value={email} onChangeText={setEmail} />
          {authMode !== "recuperar" && (
            <TextField
              testID="mob-auth-password"
              label="Contraseña"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
          )}
          {authMode === "login" && (
            <Button testID="mob-auth-submit" label="Ingresar" onPress={() => void manejarLogin()} />
          )}
          {authMode === "registro" && (
            <Button label="Registrarme" onPress={() => void manejarRegistro()} />
          )}
          {authMode === "recuperar" && (
            <View style={{ gap: 8 }}>
              <Button
                label="Enviar enlace"
                onPress={() => void onRequestReset?.(email.trim()).then(() => setEstadoMsg("Enlace enviado si el correo existe."))}
              />
              <TextField label="Token de recuperación" value={resetToken} onChangeText={setResetToken} />
              <TextField label="Nueva contraseña" value={password} onChangeText={setPassword} secureTextEntry />
              <Button
                label="Restablecer"
                variant="secondary"
                onPress={() => void onResetPassword?.(resetToken.trim(), password).then((r) => setEstadoMsg(r.ok ? "Clave actualizada." : "No se pudo restablecer."))}
              />
            </View>
          )}
        </Card>
      )}

      {ruta === "MOB-HOME-01" &&
        (makerSelId ? (
          <CatalogoMobile
            makerId={makerSelId}
            apiFetch={apiFetch}
            onBack={() => setMakerSelId(null)}
            onAviso={setEstadoMsg}
            onPedidoCreado={(pid) => {
              onNavegar("MOB-ORD-01");
              void abrirPedido(pid);
            }}
          />
        ) : (
          <Card title={contexto === "maker" ? "Panel Maker" : "Buscar Makers en CABA"}>
            <Badge label={`Cobertura CABA · ${barrio.nombre} (1 km)`} tone="info" />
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
                <Button
                  key={m.id}
                  label={`${m.nombre_publico} · ${m.zona_publica || "CABA"}`}
                  variant="secondary"
                  onPress={() => setMakerSelId(m.id)}
                />
              ))
            )}
            <Button testID="mob-home-new-req" label="Nueva solicitud STL" onPress={() => onNavegar("MOB-REQ-01")} />
          </Card>
        ))}

      {ruta === "MOB-REQ-01" && (
        <SolicitudMobile
          barrio={barrio}
          apiFetch={apiFetch}
          onAviso={setEstadoMsg}
          onPedidoCreado={(pid) => {
            onNavegar("MOB-ORD-01");
            void abrirPedido(pid);
          }}
        />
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
            <PedidoMobile
              pedido={pedidoDet}
              convEstado={convEstadoPedido}
              barrio={barrio}
              apiFetch={apiFetch}
              onRefresh={() => abrirPedido(pedidoDet.id)}
              onAviso={setEstadoMsg}
            />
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
                <Text key={m.id} style={{ color: "#CFCFCC" }}>{m.texto || "(Adjunto)"}</Text>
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
        <MakerMobile roles={roles} barrio={barrio} apiFetch={apiFetch} onAviso={setEstadoMsg} />
      )}

      {ruta === "MOB-CLI-01" && (
        <Card title="Mi perfil de cliente">
          {!cliPerfil ? (
            <EmptyState title="Perfil" description="Iniciá sesión para editar tus datos de contacto." />
          ) : (
            <View style={{ gap: 10 }}>
              <TextField label="Nombre público" value={cliNombre} onChangeText={setCliNombre} />
              <TextField label="Contacto" value={cliTelefono} onChangeText={setCliTelefono} />
              <Text style={{ color: "#9F9F9C" }}>Zona pública: {cliPerfil.zona_publica || "CABA"}</Text>
              <Button label="Guardar perfil" onPress={() => void guardarPerfilClienteMob()} />
            </View>
          )}
        </Card>
      )}
    </ScrollView>
  );
}
