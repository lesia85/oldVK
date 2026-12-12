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

// отправляет POST запрос с JSON в теле
export async function apiPost<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(baseUrl + path, {
    method: "POST",
    // заголовок говорит серверу, что в теле лежит JSON
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error("Ошибка запроса " + response.status);
  }
  return (await response.json()) as T;
}
