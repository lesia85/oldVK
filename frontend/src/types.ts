// типы данных приложения, позже их можно сверить с API бэкенда
export interface User {
  id: number;
  firstName: string;
  lastName: string;
  status: string;
  city: string;
  birthDate: string;
  online: boolean;
}

export interface Post {
  id: number;
  authorId: number;
  text: string;
  createdAt: string;
  likes: number;
  comments: number;
}

// пост вместе с данными автора, так удобнее показывать ленту
export interface FeedPost extends Post {
  author: User;
}
