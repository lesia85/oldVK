import { validateMessage } from "./validation.ts";
import { photoFileExists } from "./photoStorage.ts";
import { db } from "./db.ts";
import type {
  User,
  Photo,
  Post,
  PostPhoto,
} from "@prisma/client";

// Преобразуем записи БД в формат, который ожидают компоненты React.
export function publicUser(user: User) {
  return {
    id: user.id, firstName: user.firstName, lastName: user.lastName,
    status: user.bio ?? "", city: user.city ?? "",
    birthDate: user.birthDate?.toISOString() ?? "",
    online: user.onlineStatus === "ONLINE",
  };
}

export function publicPhoto(photo: Photo) {
  const available = photoFileExists(photo.storageKey);
  const previewAvailable = photoFileExists(photo.previewKey);

  const url = "/api/uploads/" + photo.storageKey;

  return {
    id: photo.id,
    userId: photo.ownerId,
    url,
    preview: previewAvailable
      ? "/api/uploads/" + photo.previewKey
      : url,
    createdAt: photo.createdAt.toISOString(),
    available,
  };
}

type PostPhotoWithPhoto = PostPhoto & {
  photo: Photo;
};

type PublicPostData = Post & {
  author: User;
  photos: PostPhotoWithPhoto[];
  _count: { likes: number; comments: number };
  repostOf?: (Post & {
    author: User;
    photos: PostPhotoWithPhoto[];
  }) | null;
};

export function publicPost(post: PublicPostData) {
  return {
    id: post.id,
    authorId: post.authorId,
    wallOwnerId: post.wallOwnerId,
    text: post.text,
    repostOfId: post.repostOfId,
    createdAt: post.createdAt.toISOString(),
    likes: post._count.likes,
    comments: post._count.comments,
    author: publicUser(post.author),

    photos: post.photos.map((item) => publicPhoto(item.photo)),

    repostOf: post.repostOf
      ? {
          id: post.repostOf.id,
          authorId: post.repostOf.authorId,
          text: post.repostOf.text,
          createdAt: post.repostOf.createdAt.toISOString(),
          author: publicUser(post.repostOf.author),
          photos: post.repostOf.photos.map((item) =>
            publicPhoto(item.photo),
          ),
        }
      : null,
  };
}

// Сообщение и уведомление создаются одной транзакцией: либо обе записи, либо ни одной.
export async function sendMessage(from: string, to: string, rawText: unknown) {
  const text = validateMessage(from, to, rawText);
  return db.$transaction(async tx => {
    const sender = await tx.user.findUnique({ where: { id: from } });
    const recipient = await tx.user.findUnique({ where: { id: to } });
    if (!sender || !recipient) throw new Error("Пользователь не найден.");
    const blocked = await tx.blacklistEntry.findFirst({ where: { OR: [
      { blockerId: from, blockedId: to }, { blockerId: to, blockedId: from },
    ] } });
    if (blocked) throw new Error("Отправка сообщений этому пользователю недоступна.");
    const message = await tx.message.create({ data: { senderId: from, recipientId: to, text } });
    await tx.notification.create({ data: {
      userId: to, actorId: from, type: "NEW_MESSAGE", messageId: message.id,
      title: sender.firstName + " " + sender.lastName + ": новое сообщение",
      body: text, link: "/messages?to=" + encodeURIComponent(from),
      createdAt: message.createdAt,
    } });
    return message;
  });
}

export async function stateFor(id: string) {
  const [messages, notifications] = await Promise.all([
    db.message.findMany({ where: { OR: [{ senderId: id }, { recipientId: id }] }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] }),
    db.notification.findMany({ where: { userId: id }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] }),
  ]);
  return {
    messages: messages.map(m => ({ id: m.id, from: m.senderId, to: m.recipientId, text: m.text, createdAt: m.createdAt.toISOString() })),
    notifications: notifications.map(n => ({ id: n.id, userId: n.userId, from: n.actorId,
      title: n.title, link: n.link, text: n.body ?? "", createdAt: n.createdAt.toISOString(), read: n.isRead })),
  };
}

export async function markRead(id: string) {
  await db.notification.updateMany({ where: { userId: id, isRead: false }, data: { isRead: true } });
}
