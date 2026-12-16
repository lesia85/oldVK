import { beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { login, register } from "../api/auth";
import { useUserStore } from "../store/userStore";
import { LoginPage } from "./LoginPage";
import { RegisterPage } from "./RegisterPage";

vi.mock("../api/auth", () => ({
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  getMe: vi.fn(),
}));

const user = {
  id: "1",
  firstName: "Олеся",
  lastName: "Лобанова",
  status: "",
  city: "",
  birthDate: "",
  online: false,
};

function renderPage(path: string) {
  const router = createMemoryRouter(
    [
      { path: "/login", element: <LoginPage /> },
      { path: "/register", element: <RegisterPage /> },
      { path: "/feed", element: <p>Лента открыта</p> },
    ],
    { initialEntries: [path] },
  );
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  useUserStore.getState().setCurrentUser(null);
});

describe("Формы входа и регистрации", () => {
  it("отправляет логин и пароль, сохраняет пользователя и уходит в ленту", async () => {
    vi.mocked(login).mockResolvedValue({ user });
    const visitor = userEvent.setup();
    renderPage("/login");

    await visitor.type(screen.getByLabelText("Почта или логин"), "ole@example.com");
    await visitor.type(screen.getByLabelText("Пароль"), "пароль12345");
    await visitor.click(screen.getByRole("button", { name: "Войти" }));

    expect(await screen.findByText("Лента открыта")).toBeInTheDocument();
    expect(login).toHaveBeenCalledWith("ole@example.com", "пароль12345");
    expect(useUserStore.getState().currentUser?.id).toBe("1");
  });

  it("показывает ошибку сервера при неверном пароле", async () => {
    vi.mocked(login).mockRejectedValue(new Error("Неверная почта/логин или пароль."));
    const visitor = userEvent.setup();
    renderPage("/login");

    await visitor.type(screen.getByLabelText("Почта или логин"), "ole@example.com");
    await visitor.type(screen.getByLabelText("Пароль"), "неверный");
    await visitor.click(screen.getByRole("button", { name: "Войти" }));

    expect(
      await screen.findByText("Неверная почта/логин или пароль."),
    ).toBeInTheDocument();
  });

  it("регистрирует пользователя и сохраняет сессию в состоянии", async () => {
    vi.mocked(register).mockResolvedValue({ user });
    const visitor = userEvent.setup();
    renderPage("/register");

    await visitor.type(screen.getByLabelText("Имя", { exact: true }), "Олеся");
    await visitor.type(screen.getByLabelText("Фамилия"), "Лобанова");
    await visitor.type(screen.getByLabelText("Почта"), "ole@example.com");
    await visitor.type(screen.getByLabelText("Логин"), "olesya");
    await visitor.type(screen.getByLabelText("Пароль"), "пароль12345");
    await visitor.click(screen.getByRole("button", { name: "Зарегистрироваться" }));

    expect(await screen.findByText("Лента открыта")).toBeInTheDocument();
    expect(register).toHaveBeenCalledWith({
      firstName: "Олеся",
      lastName: "Лобанова",
      email: "ole@example.com",
      username: "olesya",
      password: "пароль12345",
    });
    expect(useUserStore.getState().currentUser?.id).toBe("1");
  });
});
