import { vi } from "vitest";
// проверки каркаса сайта
import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { routes } from "../../routes";

// Для компонентных тестов имитируем ответы API; настоящий сервер проверяет Playwright.
vi.mock("../../api", async () => {
  const mock = await import("../../api/mockApi");
  const { users } = await import("../../data/mockData");
  return { ...mock, getUsers: async () => users };
});
vi.mock("../../api/photos", () => ({ getPhotos: async () => [] }));

// собирает приложение так же, как main.tsx, но с адресом в памяти вместо браузера
function renderApp(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  // retry false нужен, чтобы тест не ждал повторных попыток при ошибке
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

describe("Layout", () => {
  it("показывает логотип и все пункты меню", () => {
    renderApp("/messages");
    expect(screen.getByText("oldVK")).toBeInTheDocument();
    const menu = screen.getByRole("navigation", { name: "Главное меню" });
    for (const title of [
      "Моя страница",
      "Новости",
      "Сообщения",
      "Друзья",
      "Фотографии",
    ]) {
      expect(menu).toHaveTextContent(title);
    }
  });

  it("на несуществующем адресе показывает страницу NotFound", () => {
    renderApp("/no-such-page");
    expect(screen.getByText("Страница не найдена")).toBeInTheDocument();
  });

  it("лента показывает записи из тестовых данных", async () => {
    renderApp("/feed");
    // findBy ждет, пока запрос закончится и записи появятся
    expect(await screen.findByText(/первая запись на стене/)).toBeInTheDocument();
  });

  it("профиль показывает имя пользователя", async () => {
    renderApp("/id/2");
    expect(
      await screen.findByRole("heading", { name: "Виктор Чепкасов" }),
    ).toBeInTheDocument();
  });
});
