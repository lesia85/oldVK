import { Router } from "express";
import { requestUserId } from "../auth.ts";
import { db } from "../db.ts";
import { publicUser } from "../state.ts";
import { userId } from "../utils.ts";
import { notificationEvents } from "../notificationEvents.ts";

const friendsRouter = Router();

// Входящие заявки в друзья.
friendsRouter.get("/requests/incoming", async (req, res) => {
  const currentUserId = await requestUserId(req);

  if (!currentUserId) {
    res.status(401).json({ error: "Войдите в аккаунт." });
    return;
  }

  const requests = await db.friendship.findMany({
    where: {
      addresseeId: currentUserId,
      status: "PENDING",
    },
    include: { requester: true },
    orderBy: { createdAt: "desc" },
  });

  res.json(
    requests.map((request) => ({
      id: request.id,
      createdAt: request.createdAt.toISOString(),
      user: publicUser(request.requester),
    })),
  );
});

// Исходящие заявки в друзья.
friendsRouter.get("/requests/outgoing", async (req, res) => {
  const currentUserId = await requestUserId(req);

  if (!currentUserId) {
    res.status(401).json({ error: "Войдите в аккаунт." });
    return;
  }

  const requests = await db.friendship.findMany({
    where: {
      requesterId: currentUserId,
      status: "PENDING",
    },
    include: { addressee: true },
    orderBy: { createdAt: "desc" },
  });

  res.json(
    requests.map((request) => ({
      id: request.id,
      createdAt: request.createdAt.toISOString(),
      user: publicUser(request.addressee),
    })),
  );
});

// Отправка заявки в друзья.
friendsRouter.post("/requests/:userId", async (req, res) => {
  const currentUserId = await requestUserId(req);
  const targetId = await userId(req.params.userId);

  if (!currentUserId) {
    res.status(401).json({ error: "Войдите в аккаунт." });
    return;
  }

  if (!targetId) {
    res.status(404).json({ error: "Пользователь не найден." });
    return;
  }

  if (currentUserId === targetId) {
    res.status(400).json({ error: "Нельзя добавить в друзья самого себя." });
    return;
  }

  const blocked = await db.blacklistEntry.findFirst({
    where: {
      OR: [
        { blockerId: currentUserId, blockedId: targetId },
        { blockerId: targetId, blockedId: currentUserId },
      ],
    },
  });

  if (blocked) {
    res.status(403).json({ error: "Нельзя отправить заявку этому пользователю." });
    return;
  }

  const existing = await db.friendship.findFirst({
    where: {
      OR: [
        { requesterId: currentUserId, addresseeId: targetId },
        { requesterId: targetId, addresseeId: currentUserId },
      ],
    },
  });

  if (existing) {
    res.status(409).json({ error: "Заявка уже существует или вы уже друзья." });
    return;
  }

  const request = await db.$transaction(async (tx) => {
  const newRequest = await tx.friendship.create({
    data: {
      requesterId: currentUserId,
      addresseeId: targetId,
      status: "PENDING",
    },
    include: {
      requester: {
        select: {
          firstName: true,
          lastName: true,
        },
      },
    },
  });

  await tx.follow.upsert({
    where: {
      followerId_followingId: {
        followerId: currentUserId,
        followingId: targetId,
      },
    },
    create: {
      followerId: currentUserId,
      followingId: targetId,
    },
    update: {},
  });

  // Создаём уведомление для получателя заявки.
    await tx.notification.create({
      data: {
        userId: targetId,
        actorId: currentUserId,
        type: "FRIEND_REQUEST",
        title: "Новая заявка в друзья",
        body:
          `${newRequest.requester.firstName} ` +
          `${newRequest.requester.lastName} ` +
          "хочет добавить вас в друзья.",
        link: "/id/" + encodeURIComponent(currentUserId),
        createdAt: newRequest.createdAt,
      },
    });

    return newRequest;
  });

  // Сообщаем серверу о новом уведомлении
  // после успешного завершения транзакции.
  notificationEvents.emit("notifications:changed", targetId);

  res.status(201).json({
    id: request.id,
    status: request.status,
  });

});

// Принятие входящей заявки.
friendsRouter.patch("/requests/:userId/accept", async (req, res) => {
  const currentUserId = await requestUserId(req);
  const requesterId = await userId(req.params.userId);

  if (!currentUserId) {
    res.status(401).json({ error: "Войдите в аккаунт." });
    return;
  }

  if (!requesterId) {
    res.status(404).json({ error: "Пользователь не найден." });
    return;
  }

  const request = await db.friendship.findFirst({
    where: {
      requesterId,
      addresseeId: currentUserId,
      status: "PENDING",
    },
  });

  if (!request) {
    res.status(404).json({ error: "Входящая заявка не найдена." });
    return;
  }

  await db.$transaction(async (tx) => {
    await tx.friendship.update({
      where: { id: request.id },
      data: { status: "ACCEPTED" },
    });

    await tx.follow.deleteMany({
      where: {
        OR: [
          { followerId: requesterId, followingId: currentUserId },
          { followerId: currentUserId, followingId: requesterId },
        ],
      },
    });

    await tx.notification.create({
      data: {
        userId: requesterId,
        actorId: currentUserId,
        type: "FRIEND_ACCEPTED",
        title: "Заявка в друзья принята",
        body: "Ваша заявка в друзья принята.",
        link: "/id/" + encodeURIComponent(currentUserId),
      },
    });
  });

  notificationEvents.emit("notifications:changed", requesterId);

  res.json({ status: "ACCEPTED" });
});

// Отклонение входящей или отмена исходящей заявки.
friendsRouter.delete("/requests/:userId", async (req, res) => {
  const currentUserId = await requestUserId(req);
  const targetId = await userId(req.params.userId);

  if (!currentUserId) {
    res.status(401).json({ error: "Войдите в аккаунт." });
    return;
  }

  if (!targetId) {
    res.status(404).json({ error: "Пользователь не найден." });
    return;
  }

  const request = await db.friendship.findFirst({
    where: {
      status: "PENDING",
      OR: [
        { requesterId: currentUserId, addresseeId: targetId },
        { requesterId: targetId, addresseeId: currentUserId },
      ],
    },
  });

  if (!request) {
    res.status(404).json({ error: "Заявка не найдена." });
    return;
  }

  await db.$transaction(async (tx) => {
    await tx.friendship.delete({
      where: { id: request.id },
    });

    // Если текущий пользователь сам отправил заявку,
    // удаляем и созданную этой заявкой подписку.
    if (request.requesterId === currentUserId) {
      await tx.follow.deleteMany({
        where: {
          followerId: currentUserId,
          followingId: targetId,
        },
      });
    }
  });

  res.status(204).end();
});

// Удаление друга.
friendsRouter.delete("/:userId", async (req, res) => {
  const currentUserId = await requestUserId(req);
  const targetId = await userId(req.params.userId);

  if (!currentUserId) {
    res.status(401).json({ error: "Войдите в аккаунт." });
    return;
  }

  if (!targetId) {
    res.status(404).json({ error: "Пользователь не найден." });
    return;
  }

  const friendship = await db.friendship.findFirst({
    where: {
      status: "ACCEPTED",
      OR: [
        { requesterId: currentUserId, addresseeId: targetId },
        { requesterId: targetId, addresseeId: currentUserId },
      ],
    },
  });

  if (!friendship) {
    res.status(404).json({ error: "Дружба не найдена." });
    return;
  }

  await db.$transaction(async (tx) => {
    await tx.friendship.delete({
      where: { id: friendship.id },
    });

    // Удалённый из друзей пользователь
    // остаётся подписчиком текущего пользователя.
    await tx.follow.upsert({
      where: {
        followerId_followingId: {
          followerId: targetId,
          followingId: currentUserId,
        },
      },
      create: {
        followerId: targetId,
        followingId: currentUserId,
      },
      update: {},
    });
  });

  res.status(204).end();
});

export { friendsRouter };
