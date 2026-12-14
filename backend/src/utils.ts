import { db } from "./db.ts";

// Проверяем наличие пользователя в БД.
export async function userId(value: unknown) {
  if (typeof value !== "string" || !value || value.length > 128) {
    return null;
  }

  return (
    (await db.user.findUnique({
      where: { id: value },
      select: { id: true },
    }))?.id ?? null
  );
}