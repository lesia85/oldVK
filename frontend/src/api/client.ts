// маленький клиент для запросов к бэкенду
// адрес берется из переменной VITE_API_URL, а если ее нет, используется /api
// запросы на /api проксирует Vite (см. vite.config.ts)
const baseUrl: string = import.meta.env.VITE_API_URL ?? "/api";

// Сессия живёт в httpOnly cookie, поэтому каждый запрос отправляет cookies.
async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await fetch(baseUrl + path, {
    credentials: "include",
    ...init,
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(
      (typeof data.error === "string" && data.error) ||
        "Ошибка запроса " + response.status,
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

function jsonBody(body: unknown): RequestInit {
  return {
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

// отправляет GET запрос и возвращает разобранный JSON
export function apiGet<T>(path: string): Promise<T> {
  return apiRequest<T>(path);
}

// отправляет POST запрос с JSON в body
export function apiPost<T>(path: string, body: unknown = {}): Promise<T> {
  return apiRequest<T>(path, { method: "POST", ...jsonBody(body) });
}

// Отправляет PATCH-запрос с JSON в body
export function apiPatch<T>(path: string, body: unknown = {}): Promise<T> {
  return apiRequest<T>(path, { method: "PATCH", ...jsonBody(body) });
}

// отправляет DELETE-запрос
export function apiDelete<T>(path: string): Promise<T> {
  return apiRequest<T>(path, { method: "DELETE" });
}
