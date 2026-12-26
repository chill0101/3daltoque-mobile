export interface ApiErrorBody {
  code?: string;
  message?: string;
  fields?: Array<{ field: string; message: string }>;
}

export interface ApiResult<T> {
  ok: boolean;
  status: number;
  data?: T;
  error?: ApiErrorBody;
}

export function crearApiClient(
  apiBaseUrl: string,
  obtenerToken: () => Promise<string | null>
) {
  const base = apiBaseUrl.replace(/\/$/, "");

  return async function apiFetch<T = unknown>(
    path: string,
    opts: RequestInit & { idempotencyKey?: string } = {}
  ): Promise<ApiResult<T>> {
    const token = await obtenerToken();
    const headers = new Headers(opts.headers);
    if (!headers.has("Content-Type") && opts.body) {
      headers.set("Content-Type", "application/json");
    }
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
    if (opts.idempotencyKey) {
      headers.set("Idempotency-Key", opts.idempotencyKey);
    }
    const res = await fetch(`${base}/api/v1${path}`, {
      ...opts,
      headers,
    });
    const text = await res.text();
    let json: unknown = undefined;
    if (text) {
      try {
        json = JSON.parse(text);
      } catch {
        json = undefined;
      }
    }
    if (!res.ok) {
      return { ok: false, status: res.status, error: (json as ApiErrorBody) || { message: text } };
    }
    return { ok: true, status: res.status, data: json as T };
  };
}
