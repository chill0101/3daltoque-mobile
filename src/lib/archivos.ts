import type { ApiClientFn } from "../screens/Pantallas";

export type FinalidadArchivo = "solicitud" | "evidencia" | "portfolio" | "producto" | "chat";

export interface AutorizacionArchivo {
  id: string;
  upload_url: string;
  upload_headers?: Record<string, string>;
  estado: string;
}

export interface AccesoArchivo {
  url: string;
  expira_en?: string;
}

function claveArchivo(): string {
  return `arch-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/**
 * F23 · Gestión de archivos privados en Mobile
 */
export function crearClienteArchivos(apiFetch: ApiClientFn) {
  return {
    autorizarSubida(params: {
      finalidad: FinalidadArchivo;
      nombre: string;
      content_type: string;
      tamano_bytes: number;
    }) {
      return apiFetch<AutorizacionArchivo>("/archivos/autorizaciones", {
        method: "POST",
        idempotencyKey: claveArchivo(),
        body: JSON.stringify(params),
      });
    },
    finalizarSubida(archivoId: string, sha256?: string) {
      return apiFetch<{ id: string; estado: string; tamano_bytes: number }>(
        `/archivos/${archivoId}/finalizacion`,
        {
          method: "POST",
          idempotencyKey: claveArchivo(),
          body: JSON.stringify(sha256 ? { sha256 } : {}),
        },
      );
    },
    obtenerAcceso(archivoId: string) {
      return apiFetch<AccesoArchivo>(`/archivos/${archivoId}/acceso`);
    },
    eliminar(archivoId: string) {
      return apiFetch(`/archivos/${archivoId}`, {
        method: "DELETE",
        idempotencyKey: claveArchivo(),
      });
    },
  };
}
