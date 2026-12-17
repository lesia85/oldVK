// маленький клиент для запросов к бэкенду
// адрес берется из переменной VITE_API_URL, а если ее нет, используется /api
// запросы на /api проксирует Vite (см. vite.config.ts)
const baseUrl: string = import.meta.env.VITE_API_URL ?? "/api";

// отправляет GET запрос и возвращает разобранный JSON
export async function apiGet<T>(
  path: string,
  headers: Record<string, string> = {},
): Promise<T> {
  const response = await fetch(baseUrl + path, { headers });

  if (!response.ok) {
    throw new Error("Ошибка запроса " + response.status);
  }

  return (await response.json()) as T;
}

// отправляет POST запрос с JSON в  body и дополнительными заголовками
export async function apiPost<T>(
  path: string,
  body: unknown,
  headers: Record<string, string> = {},
): Promise<T> {
  const response = await fetch(baseUrl + path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error("Ошибка запроса " + response.status);
  }

  return (await response.json()) as T;
}

// Отправляет PATCH-запрос с JSON в body
export async function apiPatch<T>(
  path: string,
  body: unknown = {},
  headers: Record<string, string> = {},
): Promise<T> {
  const response = await fetch(baseUrl + path, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error("Ошибка запроса " + response.status);
  }

  return (await response.json()) as T;
}

 // отправляет DELETE-запрос с дополнительными заголовками.
export async function apiDelete<T>(
  path: string,
  headers: Record<string, string> = {},
): Promise<T> {
  const response = await fetch(baseUrl + path, {
    method: "DELETE",
    headers,
  });

  if (!response.ok) {
    throw new Error("Ошибка запроса " + response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
