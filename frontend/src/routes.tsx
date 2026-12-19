// список страниц сайта, каждая страница показывается внутри общего Layout
import type { RouteObject } from "react-router-dom";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { Layout } from "./components/Layout/Layout";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { ProfilePage } from "./pages/ProfilePage/ProfilePage";
import { FeedPage } from "./pages/FeedPage";
import { MessagesPage } from "./pages/MessagesPage";
import { FriendsPage } from "./pages/FriendsPage";
import { NotificationsPage } from "./pages/NotificationsPage";
import { PhotosPage } from "./pages/PhotosPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { useUserStore } from "./store/userStore";
import { afterAuthRedirect } from "./utils/redirect";

// Гостя отправляем на вход и запоминаем адрес, куда он хотел попасть.
function RequireAuth() {
  const currentUser = useUserStore((state) => state.currentUser);
  const location = useLocation();

  if (!currentUser) {
    const from = location.pathname + location.search;
    return <Navigate to="/login" replace state={{ from }} />;
  }

  return <Outlet />;
}

// Авторизованному пользователю формы входа и регистрации уже не нужны.
// Возвращаем его на исходный адрес, если вход был после перенаправления с защищённой страницы.
function GuestOnly() {
  const currentUser = useUserStore((state) => state.currentUser);
  const location = useLocation();

  return currentUser ? (
    <Navigate to={afterAuthRedirect(location.state)} replace />
  ) : (
    <Outlet />
  );
}

export const routes: RouteObject[] = [
  {
    element: <Layout />,
    children: [
      { path: "/", element: <Navigate to="/feed" replace /> },
      {
        element: <GuestOnly />,
        children: [
          { path: "/login", element: <LoginPage /> },
          { path: "/register", element: <RegisterPage /> },
        ],
      },
      {
        element: <RequireAuth />,
        children: [
          { path: "/id/:id", element: <ProfilePage /> },
          { path: "/feed", element: <FeedPage /> },
          { path: "/messages", element: <MessagesPage /> },
          { path: "/friends", element: <FriendsPage /> },
          { path: "/notifications", element: <NotificationsPage /> },
          { path: "/photos", element: <PhotosPage /> },
        ],
      },
      // звездочка ловит все остальные адреса
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];
