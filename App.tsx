import React, { useMemo, useState } from "react";
import { SafeAreaView } from "react-native";
import { StatusBar } from "expo-status-bar";
import { ThemeProvider } from "./src/design-system";
import { crearApiClient } from "./src/lib/api-client";
import { crearClienteAuth, type ContextoUsuario } from "./src/lib/auth-client";
import { PantallaMobile, type RutaMobile } from "./src/screens/Pantallas";

const API_BASE = process.env.EXPO_PUBLIC_API_URL || "http://127.0.0.1:8000";
const AUTH_BASE = process.env.EXPO_PUBLIC_AUTH_URL || "http://127.0.0.1:3000";

export default function App() {
  const [ruta, setRuta] = useState<RutaMobile>("MOB-AUTH-01");
  const [contexto, setContexto] = useState<ContextoUsuario>("cliente");
  const [roles, setRoles] = useState<string[]>(["cliente"]);

  const auth = useMemo(() => crearClienteAuth(AUTH_BASE), []);
  const apiFetch = useMemo(() => crearApiClient(API_BASE, () => auth.obtenerToken()), [auth]);

  async function manejarLogin(email: string, password: string) {
    const res = await auth.iniciarSesion(email, password);
    if (!res.ok) return { ok: false, message: "Credenciales inválidas." };
    const perf = await apiFetch<{ roles: string[] }>("/identidad/perfil");
    if (perf.ok && perf.data?.roles) setRoles(perf.data.roles);
    return { ok: true };
  }

  async function manejarRegistro(name: string, email: string, password: string, condicionesVersionId: string) {
    const res = await auth.registrar(name, email, password);
    if (!res.ok) return { ok: false, message: "No se pudo crear la cuenta." };
    const perf = await apiFetch<{ roles: string[] }>("/identidad/perfil", {
      method: "POST",
      idempotencyKey: `reg-${Date.now()}`,
      body: JSON.stringify({ condiciones_version_id: condicionesVersionId }),
    });
    if (perf.ok && perf.data?.roles) setRoles(perf.data.roles);
    return { ok: true };
  }

  async function manejarLogout() {
    await auth.cerrarSesion();
    setRoles(["cliente"]);
    setContexto("cliente");
    setRuta("MOB-AUTH-01");
  }

  return (
    <ThemeProvider theme="dark">
      <SafeAreaView style={{ flex: 1, backgroundColor: "#111111" }}>
        <StatusBar style="light" />
        <PantallaMobile
          ruta={ruta}
          roles={roles}
          contexto={contexto}
          onContexto={(c) => {
            setContexto(c);
            void auth.guardarContexto(c);
          }}
          onNavegar={setRuta}
          apiFetch={apiFetch}
          onLogin={manejarLogin}
          onRegister={manejarRegistro}
          onRequestReset={(email) => auth.solicitarRecuperacion(email)}
          onResetPassword={(token, pass) => auth.restablecerClave(token, pass)}
          onLogout={manejarLogout}
        />
      </SafeAreaView>
    </ThemeProvider>
  );
}
