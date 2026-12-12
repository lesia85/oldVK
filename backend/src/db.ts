import { PrismaClient } from "@prisma/client";

// Один клиент Prisma на весь сервер, а не новый клиент на каждый запрос.
export const db = new PrismaClient();
