import { readFile, stat } from "node:fs/promises";
import { resolve, join, basename } from "node:path";
import sharp from "sharp";
import { db } from "./db.ts";

// Одноразовый перенос старой истории. Исходный JSON и файлы не удаляются.
interface Legacy {
  messages: { id: string; from: number; to: number; text: string; createdAt: string }[];
  notifications: { id: string; userId: number; from: number; text: string; createdAt: string; read: boolean }[];
  photos: { id: string; userId: number; url: string; preview: string; createdAt: string }[];
}
const dir = resolve(process.env.DATA_DIR || "data");
try {
  const data = JSON.parse(await readFile(join(dir, "data.json"), "utf8")) as Legacy;
  // Проверяем наличие обеих версий фото до начала транзакции.
  const photos = await Promise.all(data.photos.map(async p => {
    const storageKey = basename(p.url), previewKey = basename(p.preview);
    if (!/^[\w-]+\.webp$/.test(storageKey) || !/^[\w-]+\.webp$/.test(previewKey)) throw new Error("Некорректное имя фото");
    const full = join(dir, "uploads", storageKey);
    await stat(join(dir, "uploads", previewKey));
    const [file, info] = await Promise.all([stat(full), sharp(full).metadata()]);
    return { id: p.id, ownerId: String(p.userId), storageKey, previewKey, mimeType: "image/webp", sizeBytes: file.size,
      width: info.width, height: info.height, createdAt: new Date(p.createdAt) };
  }));
  await db.$transaction(async tx => {
    for (const m of data.messages) {
      await tx.message.upsert({ where: { id: m.id }, update: {}, create: {
        id: m.id, senderId: String(m.from), recipientId: String(m.to), text: m.text, createdAt: new Date(m.createdAt),
      } });
    }
    for (const n of data.notifications) {
      const actor = await tx.user.findUniqueOrThrow({ where: { id: String(n.from) } });
      const message = data.messages.find(m => m.from === n.from && m.to === n.userId && m.text === n.text && m.createdAt === n.createdAt);
      await tx.notification.upsert({ where: { id: n.id }, update: {}, create: {
        id: n.id, userId: String(n.userId), actorId: String(n.from), type: "NEW_MESSAGE",
        title: actor.firstName + " " + actor.lastName + ": новое сообщение", body: n.text,
        link: "/messages?to=" + n.from, messageId: message?.id, isRead: n.read, createdAt: new Date(n.createdAt),
      } });
    }
    for (const photo of photos) await tx.photo.upsert({ where: { id: photo.id }, update: {}, create: photo });
  }, { timeout: 30_000 });
  console.log(`Импорт завершён: ${data.messages.length} сообщений, ${data.notifications.length} уведомлений, ${photos.length} фото в исходном JSON.`);
} finally { await db.$disconnect(); }
