// список страниц сайта, каждая страница показывается внутри общего Layout
import type { RouteObject } from "react-router-dom";
import { Navigate } from "react-router-dom";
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

export const routes: RouteObject[] = [
  {
    element: <Layout />,
    children: [
      { path: "/", element: <Navigate to="/feed" replace /> },
      { path: "/login", element: <LoginPage /> },
      { path: "/register", element: <RegisterPage /> },
      { path: "/id/:id", element: <ProfilePage /> },
      { path: "/feed", element: <FeedPage /> },
      { path: "/messages", element: <MessagesPage /> },
      { path: "/friends", element: <FriendsPage /> },
      { path: "/notifications", element: <NotificationsPage /> },
      { path: "/photos", element: <PhotosPage /> },
      // звездочка ловит все остальные адреса
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];
