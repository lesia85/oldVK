// заглушка вместо настоящего API, возвращает тестовые данные
// когда бэкенд будет готов, тела функций заменяются на вызовы apiGet из client.ts
// например getFeed станет return apiGet("/posts/feed")
import { friendIds, posts, users } from "../data/mockData";
import type { FeedPost, Post, User } from "../types";

// ищет пользователя по id, если его нет, возвращается ошибка
function findUser(id: number): User {
  const user = users.find((item) => item.id === id);
  if (!user) {
    throw new Error("Пользователь не найден");
  }
  return user;
}

// добавляет к посту данные автора
function withAuthor(post: Post): FeedPost {
  return { ...post, author: findUser(post.authorId) };
}

// от новых записей к старым, сравниваются строки с датой в формате ISO
function newestFirst(a: Post, b: Post): number {
  return b.createdAt.localeCompare(a.createdAt);
}

// функция Promise.resolve делает так, чтобы функция вела себя как настоящий запрос
export function getFeed(): Promise<FeedPost[]> {
  return Promise.resolve([...posts].sort(newestFirst).map(withAuthor));
}

export function getUser(id: number): Promise<User> {
  try {
    return Promise.resolve(findUser(id));
  } catch (error) {
    return Promise.reject(error);
  }
}

export function getUserPosts(userId: number): Promise<FeedPost[]> {
  const wall = posts.filter((post) => post.authorId === userId);
  return Promise.resolve(wall.sort(newestFirst).map(withAuthor));
}

export function getFriends(userId: number): Promise<User[]> {
  const ids = friendIds[userId] ?? [];
  return Promise.resolve(users.filter((user) => ids.includes(user.id)));
}
