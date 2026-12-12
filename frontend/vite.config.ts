// настройки Vite и Vitest
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    // 127.0.0.1 вместо localhost, на Windows с localhost бывают проблемы
    host: process.env.VITE_HOST || "127.0.0.1",
    port: 5173,
    // запросы на /api уходят на бэкенд, так в браузере нет проблем с CORS
    proxy: {
      "/api": process.env.BACKEND_URL || "http://127.0.0.1:3000",
      "/socket.io": {
        target: process.env.BACKEND_URL || "http://127.0.0.1:3000",
        ws: true,
      },
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    css: false,
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
