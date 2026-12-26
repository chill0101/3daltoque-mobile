import React from "react";
import { View } from "react-native";
import { Button } from "../design-system";
import type { ContextoUsuario } from "../lib/auth-client";

export function ContextSwitcher({
  roles,
  activo,
  onChange,
}: {
  roles: string[];
  activo: ContextoUsuario;
  onChange: (ctx: ContextoUsuario) => void;
}) {
  if (!roles.includes("maker")) return null;
  return (
    <View style={{ flexDirection: "row", gap: 8 }} accessibilityLabel="Selector de contexto">
      <Button
        testID="mob-ctx-cliente"
        label="Cliente"
        variant={activo === "cliente" ? "primary" : "secondary"}
        onPress={() => onChange("cliente")}
      />
      <Button
        testID="mob-ctx-maker"
        label="Maker"
        variant={activo === "maker" ? "primary" : "secondary"}
        onPress={() => onChange("maker")}
      />
    </View>
  );
}
