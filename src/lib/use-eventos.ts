import { useEffect, useRef } from "react";
import type { ApiClientFn } from "../screens/Pantallas";

export interface EventoApi {
  id: string;
  tipo: string;
  entidad_tipo?: string;
  entidad_id?: string;
}

/**
 * F24 · Polling incremental de eventos en Mobile (cada 12 s)
 */
export function useEventosMobile({
  apiFetch,
  activo,
  onEventos,
}: {
  apiFetch: ApiClientFn;
  activo: boolean;
  onEventos: (items: EventoApi[]) => void;
}) {
  const cursorRef = useRef<string | null>(null);
  const cbRef = useRef(onEventos);
  cbRef.current = onEventos;

  useEffect(() => {
    if (!activo) return;
    let cancelado = false;

    async function consultar() {
      const qs = cursorRef.current ? `?cursor=${encodeURIComponent(cursorRef.current)}` : "";
      const res = await apiFetch<{ items: EventoApi[]; next_cursor?: string | null }>(`/eventos${qs}`);
      if (cancelado || !res.ok || !res.data) return;
      if (res.data.next_cursor) cursorRef.current = res.data.next_cursor;
      if (res.data.items.length > 0) cbRef.current(res.data.items);
    }

    void consultar();
    const id = setInterval(() => {
      void consultar();
    }, 12_000);
    return () => {
      cancelado = true;
      clearInterval(id);
    };
  }, [apiFetch, activo]);
}
