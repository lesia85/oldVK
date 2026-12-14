// Реальные запросы к Express. Express получает данные из PostgreSQL через Prisma.
import { apiGet, apiPost } from "./client";
import type { FeedPost, Post, User } from "../types";

export const getUsers = () => apiGet<User[]>("/users");
export const getUser = (id: string) => apiGet<User>("/users/" + encodeURIComponent(id));
export const getFeed = () => apiGet<FeedPost[]>("/posts/feed");
// Создание публикации от имени выбранного демо-пользователя.
export const createPost = (authorId: string, text: string) =>
  apiPost<Post>(
    "/posts",
    { text },
    { "x-demo-user": authorId },
  );
export const getUserPosts = (id: string) => apiGet<FeedPost[]>("/users/" + encodeURIComponent(id) + "/posts");
export const getFriends = (id: string) => apiGet<User[]>("/users/" + encodeURIComponent(id) + "/friends");
export const searchUsers = (viewerId: string, query: string) =>
  apiGet<User[]>(
    "/users/search?viewerId=" +
      encodeURIComponent(viewerId) +
      "&q=" +
      encodeURIComponent(query),
  );