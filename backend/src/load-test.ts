
const BASE_URL = "http://127.0.0.1:5173/api";

const USER_COUNT = 5;
const ITERATIONS = 10;

let successful = 0;
let failed = 0;
let unavailable = 0;
let total = 0;

// Получаем существующих пользователей.
const response = await fetch(BASE_URL + "/users");

if (!response.ok) {
  throw new Error("Не удалось получить пользователей.");
}

const users = await response.json() as { id: string }[];

if (users.length < USER_COUNT) {
  throw new Error("Для тестирования необходимо 5 пользователей.");
}

const testUsers = users.slice(0, USER_COUNT);

// Выполняем HTTP-запрос от имени пользователя.
async function makeRequest(
  path: string,
  userId: string,
) {
  total++;

  try {
    const response = await fetch(BASE_URL + path, {
      headers: {
        "x-demo-user": userId,
      },
      signal: AbortSignal.timeout(10000),
    });

    if (response.status === 503) {
      unavailable++;
    }

    if (response.ok) {
      await response.json();
      successful++;
    } else {
      failed++;

      console.error(
        `Ошибка: ${response.status} ${path}`
      );
    }
  } catch (error) {
    failed++;
    console.error("Ошибка запроса:", error);
  }
}

// Имитируем действия одного пользователя.
async function simulateUser(userId: string) {
  for (let i = 0; i < ITERATIONS; i++) {
    await makeRequest("/posts/feed", userId);

    await makeRequest(
      "/users/" + encodeURIComponent(userId) + "/friends",
      userId,
    );

    await makeRequest(
      "/photos?userId=" + encodeURIComponent(userId),
      userId,
    );
  }
}

console.log("Начало нагрузочного тестирования");
console.log("Количество пользователей:", USER_COUNT);

const start = performance.now();

// Запускаем пять пользователей параллельно.
await Promise.all(
  testUsers.map(user => simulateUser(user.id))
);

const duration = performance.now() - start;

console.log("\nРезультаты тестирования:");
console.log("Всего запросов:", total);
console.log("Успешных:", successful);
console.log("Неудачных:", failed);
console.log("Ошибок HTTP 503:", unavailable);
console.log("Время (мс):", duration.toFixed(2));

if (failed === 0 && unavailable === 0) {
  console.log("Нагрузочный тест ПРОЙДЕН.");
} else {
  console.log("Нагрузочный тест НЕ ПРОЙДЕН.");
  process.exitCode = 1;
}