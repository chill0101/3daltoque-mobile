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
}

interface PrefItem {
  tipo: string;
  canal: "app" | "correo";
  activo: boolean;
  obligatorio: boolean;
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
  const [makers, setMakers] = useState<MakerItem[]>([]);
  const [pedidos, setPedidos] = useState<PedidoItem[]>([]);
  const [conversaciones, setConversaciones] = useState<ConversacionItem[]>([]);
  const [prefs, setPrefs] = useState<PrefItem[]>([]);

  useEffect(() => {
    let cancelado = false;
    setEstadoMsg(null);
    if (ruta === "MOB-HOME-01") {
      apiFetch<{ items: MakerItem[] }>("/makers?lat=-34.6037&lon=-58.3816").then((r) => {
        if (!cancelado && r.ok && r.data) setMakers(r.data.items);
      });
    } else if (ruta === "MOB-ORD-01") {
      apiFetch<{ items: PedidoItem[] }>(`/pedidos?rol=${contexto}`).then((r) => {
        if (!cancelado && r.ok && r.data) setPedidos(r.data.items);
      });
    } else if (ruta === "MOB-CHAT-01") {
      apiFetch<{ items: ConversacionItem[] }>(`/conversaciones?rol=${contexto}`).then((r) => {
        if (!cancelado && r.ok && r.data) setConversaciones(r.data.items);
      });
    } else if (ruta === "MOB-NOT-01") {
      apiFetch<{ items: PrefItem[] }>("/notificaciones/preferencias").then((r) => {
        if (!cancelado && r.ok && r.data) setPrefs(r.data.items);
      });
    }
    return () => {
      cancelado = true;
    };
  }, [ruta, contexto, apiFetch]);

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
          <Badge label="Cobertura CABA (1 km)" tone="info" />
          <Text>Misma API y reglas de negocio que Web (PNF-004).</Text>
          {makers.length === 0 ? (
            <EmptyState title="Sin makers visibles" description="Ampliá el radio o volvé a intentar." />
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
                Pedido {p.id.slice(0, 8)} · {p.estado} · {p.condiciones?.total || "-"} {p.condiciones?.moneda || ""}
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
              description="Los mensajes se sincronizan por polling cada 10s y pasan a solo lectura al cerrar."
            />
          ) : (
            conversaciones.map((c) => <Text key={c.id}>Pedido {c.pedido_id.slice(0, 8)}</Text>)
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
          <Badge label="Habilitación, membresía y catálogo" tone="success" />
          <Text>Gestioná tu perfil operativo, cola, portfolio, productos y abono.</Text>
        </Card>
      )}
    </ScrollView>
  );
}
