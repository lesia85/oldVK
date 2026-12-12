// Реальные запросы к Express. Express получает данные из PostgreSQL через Prisma.
import { apiGet } from "./client";
import type { FeedPost, User } from "../types";

export const getUsers = () => apiGet<User[]>("/users");
export const getUser = (id: string) => apiGet<User>("/users/" + encodeURIComponent(id));
export const getFeed = () => apiGet<FeedPost[]>("/posts/feed");
export const getUserPosts = (id: string) => apiGet<FeedPost[]>("/users/" + encodeURIComponent(id) + "/posts");
export const getFriends = (id: string) => apiGet<User[]>("/users/" + encodeURIComponent(id) + "/friends");
