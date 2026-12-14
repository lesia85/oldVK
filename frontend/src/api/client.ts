// маленький клиент для запросов к бэкенду
// адрес берется из переменной VITE_API_URL, а если ее нет, используется /api
// запросы на /api проксирует Vite (см. vite.config.ts)
const baseUrl: string = import.meta.env.VITE_API_URL ?? "/api";

// отправляет GET запрос и возвращает разобранный JSON
export async function apiGet<T>(path: string): Promise<T> {
  const response = await fetch(baseUrl + path);
  // fetch не считает ошибкой ответ 404 или 500, поэтому статус проверяется вручную
  if (!response.ok) {
    throw new Error("Ошибка запроса " + response.status);
  }
  return (await response.json()) as T;
}

// отправляет POST запрос с JSON в теле и дополнительными заголовками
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