import * as SecureStore from "expo-secure-store";

const TOKEN_KEY = "altoque_bearer_token";
const CONTEXT_KEY = "altoque_contexto_activo";

export type ContextoUsuario = "cliente" | "maker";

export interface AlmacenSeguro {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
}

const almacenPorDefecto: AlmacenSeguro = {
  getItemAsync: (k) => SecureStore.getItemAsync(k),
  setItemAsync: (k, v) => SecureStore.setItemAsync(k, v),
  deleteItemAsync: (k) => SecureStore.deleteItemAsync(k),
};

export function crearClienteAuth(
  baseUrl: string,
  almacen: AlmacenSeguro = almacenPorDefecto
) {
  const normalizada = baseUrl.replace(/\/$/, "");

  async function guardarTokenSiExiste(res: Response): Promise<string | null> {
    const token = res.headers.get("set-auth-token");
    if (token) {
      await almacen.setItemAsync(TOKEN_KEY, token);
      return token;
    }
    return null;
  }

  return {
    async obtenerToken(): Promise<string | null> {
      return almacen.getItemAsync(TOKEN_KEY);
    },
    async guardarContexto(ctx: ContextoUsuario): Promise<void> {
      await almacen.setItemAsync(CONTEXT_KEY, ctx);
    },
    async obtenerContexto(): Promise<ContextoUsuario> {
      const saved = await almacen.getItemAsync(CONTEXT_KEY);
      return saved === "maker" ? "maker" : "cliente";
    },
    async iniciarSesion(email: string, password: string) {
      const res = await fetch(`${normalizada}/api/auth/sign-in/email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const token = await guardarTokenSiExiste(res);
      return { ok: res.ok, status: res.status, token, body: await res.json().catch(() => null) };
    },
    async registrar(name: string, email: string, password: string) {
      const res = await fetch(`${normalizada}/api/auth/sign-up/email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const token = await guardarTokenSiExiste(res);
      return { ok: res.ok, status: res.status, token, body: await res.json().catch(() => null) };
    },
    async solicitarRecuperacion(email: string, redirectTo = "/restablecer") {
      const res = await fetch(`${normalizada}/api/auth/request-password-reset`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, redirectTo }),
      });
      return { ok: res.ok, status: res.status, body: await res.json().catch(() => null) };
    },
    async restablecerClave(token: string, newPassword: string) {
      const res = await fetch(`${normalizada}/api/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword }),
      });
      return { ok: res.ok, status: res.status, body: await res.json().catch(() => null) };
    },
    async cerrarSesion() {
      const token = await almacen.getItemAsync(TOKEN_KEY);
      if (token) {
        await fetch(`${normalizada}/api/auth/sign-out`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => undefined);
      }
      await almacen.deleteItemAsync(TOKEN_KEY);
      await almacen.deleteItemAsync(CONTEXT_KEY);
    },
  };
}
