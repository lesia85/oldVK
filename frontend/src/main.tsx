// точка входа, подключает React, роутер и React Query
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getMe } from "./api/auth";
import { useUserStore } from "./store/userStore";
import { routes } from "./routes";
import "./styles/global.css";

// клиент React Query хранит кэш всех запросов к серверу
const queryClient = new QueryClient();

// createBrowserRouter строит роутер из списка страниц и работает с адресной строкой
const router = createBrowserRouter(routes);

// Перед первым рендером восстанавливаем пользователя по сессионной cookie.
// Если сессии нет или сервер недоступен, сайт открывается в режиме гостя.
async function start() {
  try {
    useUserStore.getState().setCurrentUser(await getMe());
  } catch {
    useUserStore.getState().setCurrentUser(null);
  }

  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </StrictMode>,
  );
}

void start();
