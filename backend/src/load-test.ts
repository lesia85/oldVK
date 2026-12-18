
const BASE_URL =
  process.env.LOAD_TEST_API_URL ?? "http://127.0.0.1:3000/api";

const USER_COUNT = 5;
const ITERATIONS = 10;

type TestUser = {
  id: string;
  cookie: string;
};

let successful = 0;
let failed = 0;
let unavailable = 0;
let total = 0;

// Авторизация пользователя и получение cookie.
async function login(index: number): Promise<TestUser> {
  const response = await fetch(BASE_URL + "/auth/login", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      login: `demo${index}@example.invalid`,
      password: "demo1234",
    }),
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    throw new Error(
      `Ошибка входа пользователя ${index}: ${response.status}`
    );
  }

  const data = await response.json() as {
    user: { id: string };
  };

  const sessionCookie = response.headers
    .getSetCookie()
    .find(cookie => cookie.startsWith("oldvk_session="));

  if (!sessionCookie) {
    throw new Error("Сессионная cookie не получена.");
  }

  return {
    id: data.user.id,
    cookie: sessionCookie.split(";")[0],
  };
}

// Выполнение запроса с использованием сессии.
async function makeRequest(
  path: string,
  user: TestUser,
) {
  total++;

  try {
    const response = await fetch(BASE_URL + path, {
      headers: {
        Cookie: user.cookie,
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
      console.error(`Ошибка: ${response.status} ${path}`);
    }
  } catch (error) {
    failed++;
    console.error("Ошибка запроса:", error);
  }
}

// Сценарий работы одного пользователя.
async function simulateUser(user: TestUser) {
  for (let i = 0; i < ITERATIONS; i++) {
    await makeRequest("/posts/feed", user);

    await makeRequest(
      "/users/" + encodeURIComponent(user.id) + "/friends",
      user,
    );

    await makeRequest(
      "/photos?userId=" + encodeURIComponent(user.id),
      user,
    );
  }
}

const testUsers: TestUser[] = [];

try {
  // Создаём пять независимых сессий.
  for (let i = 1; i <= USER_COUNT; i++) {
    testUsers.push(await login(i));
  }

  if (new Set(testUsers.map(user => user.id)).size !== USER_COUNT) {
    throw new Error("Не удалось получить пять разных пользователей.");
  }

  console.log("Начало нагрузочного тестирования");
  console.log("Авторизованных пользователей:", testUsers.length);

  const start = performance.now();

  // Параллельная работа пяти пользователей.
  await Promise.all(testUsers.map(simulateUser));

  const duration = performance.now() - start;

  console.log("\nРезультаты тестирования:");
  console.log("Всего запросов:", total);
  console.log("Успешных:", successful);
  console.log("Неудачных:", failed);
  console.log("Ошибок HTTP 503:", unavailable);
  console.log("Время (мс):", duration.toFixed(2));

  if (successful === USER_COUNT * ITERATIONS * 3 && failed === 0) {
    console.log("Нагрузочный тест ПРОЙДЕН.");
  } else {
    console.log("Нагрузочный тест НЕ ПРОЙДЕН.");
    process.exitCode = 1;
  }
} finally {
  // Завершение тестовых пользовательских сессий.
  await Promise.allSettled(
    testUsers.map(user =>
      fetch(BASE_URL + "/auth/logout", {
        method: "POST",
        headers: {
          Cookie: user.cookie,
        },
        signal: AbortSignal.timeout(10000),
      })
    )
  );
}
