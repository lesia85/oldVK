// типы данных приложения, позже их можно сверить с API бэкенда
export interface User {
  id: string;
  firstName: string;
  lastName: string;
  status: string;
  city: string;
  birthDate: string;
  online: boolean;
}

export interface Post {
  id: string;
  authorId: string;
  wallOwnerId: string;
  text: string;
  repostOfId: string | null;
  createdAt: string;
  likes: number;
  comments: number;
  likedByMe: boolean;
}

export interface RepostedPost {
  id: string;
  authorId: string;
  text: string;
  createdAt: string;
  author: User;
}

// Пост вместе с автором и оригиналом, если это репост
export interface FeedPost extends Post {
  author: User;
  repostOf: RepostedPost | null;
}

// Комментарий к публикации
export interface Comment {
  id: string;
  postId: string;
  authorId: string;
  text: string;
  createdAt: string;
  author: User;
}

// Данные части Насти
export interface Message {
  id: string;
  from: string;
  to: string;
  text: string;
  createdAt: string;
}

export interface Notification {
  id: string;
  userId: string;
  from: string | null;
  title: string;
  link: string | null;
  text: string;
  createdAt: string;
  read: boolean;
}

export interface Photo {
  id: string;
  userId: string;
  url: string;
  preview: string;
  createdAt: string;
  available?: boolean;
}

export interface Post {
  id: string;
  authorId: string;
  wallOwnerId: string;
  text: string;
  repostOfId: string | null;
  createdAt: string;
  likes: number;
  comments: number;
  likedByMe: boolean;
  photos: Photo[];
}

export interface RepostedPost {
  id: string;
  authorId: string;
  text: string;
  createdAt: string;
  author: User;
  photos: Photo[];
}
