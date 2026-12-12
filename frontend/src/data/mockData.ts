// Тестовые данные только для компонентных тестов. Сайт использует HTTP API.
import type { Post, User } from "../types";

export const users: User[] = [
  {
    id: "1",
    firstName: "Олеся",
    lastName: "Лобанова",
    status: "Верстаю старый ВК",
    city: "Пермь",
    birthDate: "2005-03-14",
    online: true,
  },
  {
    id: "2",
    firstName: "Виктор",
    lastName: "Чепкасов",
    status: "Пишу бэкенд и пью чай",
    city: "Пермь",
    birthDate: "2004-11-02",
    online: false,
  },
  {
    id: "3",
    firstName: "Дарья",
    lastName: "Хазова",
    status: "Лайки это счастье",
    city: "Пермь",
    birthDate: "2005-07-21",
    online: true,
  },
  {
    id: "4",
    firstName: "Анастасия",
    lastName: "Морозова",
    status: "Тестирую все подряд",
    city: "Пермь",
    birthDate: "2005-01-30",
    online: false,
  },
  {
    id: "5",
    firstName: "Максим",
    lastName: "Орлов",
    status: "В поисках хорошей музыки",
    city: "Екатеринбург",
    birthDate: "2004-09-09",
    online: true,
  },
];

export const posts: Post[] = [
  {
    id: "1",
    authorId: "3",
    text: "Всем привет! Это первая запись на стене в новой соцсети.",
    createdAt: "2026-12-08T18:40:00",
    likes: 12,
    comments: 3,
  },
  {
    id: "2",
    authorId: "1",
    text: "Шапка сайта готова. Синий цвет получился почти как раньше.",
    createdAt: "2026-12-08T14:15:00",
    likes: 7,
    comments: 1,
  },
  {
    id: "3",
    authorId: "2",
    text: "База данных поднялась с третьего раза, это точно успех.",
    createdAt: "2026-12-07T21:05:00",
    likes: 9,
    comments: 4,
  },
  {
    id: "4",
    authorId: "4",
    text: "Кто хочет протестировать загрузку фото, пишите в личку.",
    createdAt: "2026-12-07T11:30:00",
    likes: 4,
    comments: 0,
  },
  {
    id: "5",
    authorId: "1",
    text: "Дедлайн уже скоро, но все идет по плану.",
    createdAt: "2026-12-05T09:50:00",
    likes: 15,
    comments: 5,
  },
  {
    id: "6",
    authorId: "5",
    text: "Найдены старые обои с рабочего стола 2010 года, ностальгия.",
    createdAt: "2026-12-04T19:20:00",
    likes: 6,
    comments: 2,
  },
];

// списки друзей, ключ это id пользователя, значение это id его друзей
export const friendIds: Record<string, string[]> = {
  1: ["2", "3", "4", "5"],
  2: ["1", "3"],
  3: ["1", "2", "5"],
  4: ["1"],
  5: ["1", "3"],
};
