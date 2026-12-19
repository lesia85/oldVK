import { defineConfig } from "@playwright/test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";

const testDb = new URL(
  process.env.TEST_DATABASE_URL || "postgresql://oldvk:oldvk_local@127.0.0.1:5433/oldvk",
);
// Отдельная схема на каждый запуск. Основная история не используется и не удаляется.
testDb.searchParams.set("schema", "e2e_" + randomUUID().replaceAll("-", ""));

// Тесты запускают свои серверы и не используют обычную историю сообщений.
export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:5174",
    browserName: "chromium",
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: "npm run db:push && npm run db:seed && npm start",
      cwd: "../backend",
      url: "http://127.0.0.1:3001/api/health",
      env: {
        PORT: "3001",
        DATABASE_URL: testDb.toString(),
        DATA_DIR: mkdtempSync(join(tmpdir(), "oldvk-e2e-")),
      },
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      // --bypass-lock разрешает e2e-серверу работать, даже если обычный `npm run dev` уже запущен.
      command: "npm run dev -- --port 5174 --strictPort --bypass-lock",
      url: "http://127.0.0.1:5174",
      env: { BACKEND_URL: "http://127.0.0.1:3001" },
      reuseExistingServer: false,
    },
  ],
});
