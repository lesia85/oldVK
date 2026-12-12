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
  text: string;
  createdAt: string;
  likes: number;
  comments: number;
}

// пост вместе с данными автора, так удобнее показывать ленту
export interface FeedPost extends Post {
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
}
