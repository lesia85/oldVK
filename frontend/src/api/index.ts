// Реальные запросы к Express. Пользователя определяет сессия в cookie,
// поэтому идентификатор текущего пользователя больше не передаётся вручную.
import { apiDelete, apiGet, apiPatch, apiPost } from "./client";
import type { Comment, FeedPost, Post, User } from "../types";

export const getUsers = () => apiGet<User[]>("/users");
export const getUser = (id: string) =>
  apiGet<User>("/users/" + encodeURIComponent(id));
export const getFeed = () => apiGet<FeedPost[]>("/posts/feed");

// Поиск публикаций по тексту.
export const searchPosts = (query: string) =>
  apiGet<FeedPost[]>("/posts/search?q=" + encodeURIComponent(query));

// Создание публикации с необязательными фотографиями.
export const createPost = (
  text: string,
  photoIds: string[] = [],
  wallOwnerId?: string,
) =>
  apiPost<Post>("/posts", {
    text,
    photoIds,
    ...(wallOwnerId ? { wallOwnerId } : {}),
  });

export const getUserPosts = (id: string) =>
  apiGet<FeedPost[]>("/users/" + encodeURIComponent(id) + "/posts");

export const getFriends = (id: string) =>
  apiGet<User[]>("/users/" + encodeURIComponent(id) + "/friends");

export const searchUsers = (query: string) =>
  apiGet<User[]>("/users/search?q=" + encodeURIComponent(query));

export interface LikeResponse {
  liked: boolean;
  likes: number;
}

// Удалить собственную публикацию.
export const deletePost = (postId: string) =>
  apiDelete<void>(`/posts/${encodeURIComponent(postId)}`);

// Поставить лайк.
export const likePost = (postId: string) =>
  apiPost<LikeResponse>(`/posts/${encodeURIComponent(postId)}/likes`);

// Убрать лайк.
export const unlikePost = (postId: string) =>
  apiDelete<LikeResponse>(`/posts/${encodeURIComponent(postId)}/likes`);

// Получить комментарии публикации.
export const getComments = (postId: string) =>
  apiGet<Comment[]>(`/posts/${encodeURIComponent(postId)}/comments`);

// Добавить комментарий.
export const createComment = (postId: string, text: string) =>
  apiPost<Comment>(`/posts/${encodeURIComponent(postId)}/comments`, { text });

// Удалить комментарий.
export const deleteComment = (postId: string, commentId: string) =>
  apiDelete<void>(
    `/posts/${encodeURIComponent(postId)}/comments/${encodeURIComponent(commentId)}`,
  );

// Поделиться публикацией.
export const repostPost = (postId: string) =>
  apiPost<FeedPost>(`/posts/${encodeURIComponent(postId)}/repost`);

// Заявки в друзья.
export const getIncomingFriendRequests = () =>
  apiGet<FriendRequest[]>("/friends/requests/incoming");

export const getOutgoingFriendRequests = () =>
  apiGet<FriendRequest[]>("/friends/requests/outgoing");

export const sendFriendRequest = (targetId: string) =>
  apiPost<{ id: string; status: string }>(
    `/friends/requests/${encodeURIComponent(targetId)}`,
  );

export const acceptFriendRequest = (requesterId: string) =>
  apiPatch<{ status: string }>(
    `/friends/requests/${encodeURIComponent(requesterId)}/accept`,
  );

// Отклонить входящую или отменить исходящую заявку.
export const cancelFriendRequest = (targetId: string) =>
  apiDelete<void>(`/friends/requests/${encodeURIComponent(targetId)}`);

export const removeFriend = (targetId: string) =>
  apiDelete<void>(`/friends/${encodeURIComponent(targetId)}`);

// Подписки.
export const getFollowers = () =>
  apiGet<User[]>("/follows/followers");

export const getUserFollowers = (userId: string) =>
  apiGet<User[]>(
    "/follows/users/" + encodeURIComponent(userId) + "/followers",
  );

export const getFollowing = () => apiGet<User[]>("/follows/following");

export const followUser = (targetId: string) =>
  apiPost(`/follows/${encodeURIComponent(targetId)}`);

export const unfollowUser = (targetId: string) =>
  apiDelete<void>(`/follows/${encodeURIComponent(targetId)}`);

// Тип входящей или исходящей заявки.
export interface FriendRequest {
  id: string;
  createdAt: string;
  user: User;
}
