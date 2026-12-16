// Реальные запросы к Express. Express получает данные из PostgreSQL через Prisma.
import { apiDelete, apiGet, apiPost } from "./client";
import type { Comment, FeedPost, Post, User } from "../types";

export const getUsers = () => apiGet<User[]>("/users");
export const getUser = (id: string) => apiGet<User>("/users/" + encodeURIComponent(id));
export const getFeed = (userId: string) =>
  apiGet<FeedPost[]>("/posts/feed", {
    "x-demo-user": userId,
  });
// Поиск публикаций по тексту.
export const searchPosts = (query: string, userId: string) =>
  apiGet<FeedPost[]>(
    "/posts/search?q=" + encodeURIComponent(query),
    { "x-demo-user": userId },
  );
// Создание публикации с необязательными фотографиями.
export const createPost = (
  authorId: string,
  text: string,
  photoIds: string[] = [],
) =>
  apiPost<Post>(
    "/posts",
    { text, photoIds },
    { "x-demo-user": authorId },
  );
export const getUserPosts = (id: string, viewerId: string) =>
  apiGet<FeedPost[]>(
    "/users/" + encodeURIComponent(id) + "/posts",
    {
      "x-demo-user": viewerId,
    },
  );
export const getFriends = (id: string) => apiGet<User[]>("/users/" + encodeURIComponent(id) + "/friends");
export const searchUsers = (viewerId: string, query: string) =>
  apiGet<User[]>(
    "/users/search?viewerId=" +
      encodeURIComponent(viewerId) +
      "&q=" +
      encodeURIComponent(query),
  );
export interface LikeResponse {
  liked: boolean;
  likes: number;
}
// Удалить собственную публикацию.
export const deletePost = (postId: string, userId: string) =>
  apiDelete<void>(
    `/posts/${encodeURIComponent(postId)}`,
    { "x-demo-user": userId },
  );

// Поставить лайк.
export const likePost = (postId: string, userId: string) =>
  apiPost<LikeResponse>(
    `/posts/${encodeURIComponent(postId)}/likes`,
    {},
    { "x-demo-user": userId },
  );
// Убрать лайк.
export const unlikePost = (postId: string, userId: string) =>
  apiDelete<LikeResponse>(
    `/posts/${encodeURIComponent(postId)}/likes`,
    { "x-demo-user": userId },
  );
  // Получить комментарии публикации.
export const getComments = (postId: string) =>
  apiGet<Comment[]>(
    `/posts/${encodeURIComponent(postId)}/comments`,
  );
// Добавить комментарий.
export const createComment = (
  postId: string,
  userId: string,
  text: string,
) =>
  apiPost<Comment>(
    `/posts/${encodeURIComponent(postId)}/comments`,
    { text },
    { "x-demo-user": userId },
  );
// Удалить комментарий.
export const deleteComment = (
  postId: string,
  commentId: string,
  userId: string,
) =>
  apiDelete<void>(
    `/posts/${encodeURIComponent(postId)}/comments/${encodeURIComponent(commentId)}`,
    { "x-demo-user": userId },
  );
// Поделиться публикацией.
export const repostPost = (postId: string, userId: string) =>
  apiPost<FeedPost>(
    `/posts/${encodeURIComponent(postId)}/repost`,
    {},
    { "x-demo-user": userId },
  );