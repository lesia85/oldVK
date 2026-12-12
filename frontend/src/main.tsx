// точка входа, подключает React, роутер и React Query
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { routes } from "./routes";
import "./styles/global.css";

// клиент React Query хранит кэш всех запросов к серверу
const queryClient = new QueryClient();

// createBrowserRouter строит роутер из списка страниц и работает с адресной строкой
const router = createBrowserRouter(routes);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
