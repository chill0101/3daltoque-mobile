import React, { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { Alert, Badge, Button, Card, EmptyState, Money, SwitchField, TextField } from "../design-system";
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

export function PantallaMobile({
  ruta,
  roles,
  contexto,
  onContexto,
  onNavegar,
}: {
  ruta: RutaMobile;
  roles: string[];
  contexto: ContextoUsuario;
  onContexto: (c: ContextoUsuario) => void;
  onNavegar: (r: RutaMobile) => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [prefCorreo, setPrefCorreo] = useState(true);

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
      </View>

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
          <Button testID="mob-auth-submit" label="Ingresar" onPress={() => onNavegar("MOB-HOME-01")} />
        </Card>
      )}

      {ruta === "MOB-HOME-01" && (
        <Card title={contexto === "maker" ? "Panel Maker" : "Buscar Makers en CABA"}>
          <Badge label="Cobertura CABA (1 km)" tone="info" />
          <Text>Misma API y reglas de negocio que Web (PNF-004).</Text>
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
          <EmptyState
            title="Sin pedidos activos"
            description="Tus pedidos confirmados de los últimos 12 meses aparecerán aquí."
          />
        </Card>
      )}

      {ruta === "MOB-CHAT-01" && (
        <Card title="Conversaciones">
          <EmptyState
            title="Chat vinculado al pedido"
            description="Los mensajes se sincronizan por polling cada 10s y pasan a solo lectura al cerrar."
          />
        </Card>
      )}

      {ruta === "MOB-NOT-01" && (
        <Card title="Notificaciones y preferencias">
          <SwitchField
            label="Pedido confirmado · App (obligatorio)"
            value={true}
            disabled
            onValueChange={() => undefined}
          />
          <SwitchField
            label="Pedido confirmado · Correo (opcional)"
            value={prefCorreo}
            onValueChange={setPrefCorreo}
          />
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
