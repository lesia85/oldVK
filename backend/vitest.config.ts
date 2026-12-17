import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Тесты работают с одной базой данных и временно меняют окружение.
    fileParallelism: false,
    env: {
      // Старые API-тесты проверяют сценарии с выбором пользователя.
      ALLOW_DEMO_HEADER: "1",
    },
  },
});
