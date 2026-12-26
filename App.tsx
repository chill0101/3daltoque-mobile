import React, { useState } from "react";
import { SafeAreaView } from "react-native";
import { StatusBar } from "expo-status-bar";
import { ThemeProvider } from "./src/design-system";
import type { ContextoUsuario } from "./src/lib/auth-client";
import { PantallaMobile, type RutaMobile } from "./src/screens/Pantallas";

export default function App() {
  const [ruta, setRuta] = useState<RutaMobile>("MOB-AUTH-01");
  const [contexto, setContexto] = useState<ContextoUsuario>("cliente");
  return (
    <ThemeProvider theme="light">
      <SafeAreaView style={{ flex: 1 }}>
        <StatusBar style="auto" />
        <PantallaMobile
          ruta={ruta}
          roles={["cliente", "maker"]}
          contexto={contexto}
          onContexto={setContexto}
          onNavegar={setRuta}
        />
      </SafeAreaView>
    </ThemeProvider>
  );
}
