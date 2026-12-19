// проверки страницы друзей, заявок и кнопок в поиске
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RealtimeProvider } from "../realtime/RealtimeContext";
import { useUserStore } from "../store/userStore";
import type { User } from "../types";
import { FriendsPage } from "./FriendsPage";

const apiMocks = vi.hoisted(() => ({
  getFriends: vi.fn(),
  getFollowing: vi.fn(),
  getIncomingFriendRequests: vi.fn(),
  getOutgoingFriendRequests: vi.fn(),
  searchUsers: vi.fn(),
  sendFriendRequest: vi.fn(),
  acceptFriendRequest: vi.fn(),
  cancelFriendRequest: vi.fn(),
  unfollowUser: vi.fn(),
}));

// vi.mock подменяет запросы к серверу заглушками, чтобы тест не зависел от запущенного бэкенда
vi.mock("../api", () => apiMocks);

const currentUser: User = {
  id: "1",
  firstName: "Олеся",
  lastName: "Лобанова",
  status: "",
  city: "Пермь",
  birthDate: "2005-03-14",
  online: true,
};

const incomingUser: User = {
  id: "2",
  firstName: "Виктор",
  lastName: "Чепкасов",
  status: "",
  city: "Пермь",
  birthDate: "2005-02-02",
  online: true,
};

const outgoingUser: User = {
  id: "3",
  firstName: "Дарья",
  lastName: "Хазова",
  status: "",
  city: "Пермь",
  birthDate: "2005-03-03",
  online: false,
};

const strangerUser: User = {
  id: "4",
  firstName: "Анастасия",
  lastName: "Морозова",
  status: "",
  city: "Пермь",
  birthDate: "2005-04-04",
  online: true,
};

// собирает страницу с роутером, кэшем запросов и контекстом онлайн-статуса
function renderFriendsPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <RealtimeProvider userId={currentUser.id}>
          <FriendsPage />
        </RealtimeProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("FriendsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useUserStore.setState({ currentUser });
    apiMocks.getFriends.mockResolvedValue([]);
    apiMocks.getFollowing.mockResolvedValue([]);
    apiMocks.getIncomingFriendRequests.mockResolvedValue([
      {
        id: "req-in-1",
        createdAt: "2026-12-19T12:00:00.000Z",
        user: incomingUser,
      },
    ]);
    apiMocks.getOutgoingFriendRequests.mockResolvedValue([
      {
        id: "req-out-1",
        createdAt: "2026-12-19T12:05:00.000Z",
        user: outgoingUser,
      },
    ]);
    apiMocks.searchUsers.mockResolvedValue([strangerUser]);
    apiMocks.acceptFriendRequest.mockResolvedValue({ status: "ACCEPTED" });
    apiMocks.cancelFriendRequest.mockResolvedValue(undefined);
    apiMocks.sendFriendRequest.mockResolvedValue({
      id: "req-new-1",
      status: "PENDING",
    });
  });

  it("показывает входящие и исходящие заявки и позволяет принять или отменить их", async () => {
    const user = userEvent.setup();
    renderFriendsPage();

    expect(await screen.findByText("Виктор Чепкасов")).toBeInTheDocument();
    expect(screen.getByText("Дарья Хазова")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Принять" }));
    expect(apiMocks.acceptFriendRequest).toHaveBeenCalledWith("2");

    await user.click(screen.getByRole("button", { name: "Отклонить" }));
    expect(apiMocks.cancelFriendRequest).toHaveBeenCalledWith("2");

    await user.click(screen.getByRole("button", { name: "Отменить заявку" }));
    expect(apiMocks.cancelFriendRequest).toHaveBeenCalledWith("3");
  });

  it("позволяет отправить заявку в друзья из результатов поиска", async () => {
    const user = userEvent.setup();
    renderFriendsPage();

    const searchInput = screen.getByLabelText("Поиск друзей и людей");
    await user.type(searchInput, "Анастасия");

    expect(await screen.findByText("Анастасия Морозова")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Добавить в друзья" }));
    expect(apiMocks.sendFriendRequest).toHaveBeenCalledWith("4");
  });
});
