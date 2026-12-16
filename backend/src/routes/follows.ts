import { Router } from "express";
import { db } from "../db.ts";
import { publicUser } from "../state.ts";
import { userId } from "../utils.ts";

const followsRouter = Router();

// Список моих подписчиков.
followsRouter.get("/followers", async (req, res) => {
  const currentUserId = await userId(req.header("x-demo-user"));

  if (!currentUserId) {
    res.status(401).json({ error: "Выберите пользователя." });
    return;
  }

  const follows = await db.follow.findMany({
    where: { followingId: currentUserId },
    include: { follower: true },
    orderBy: { createdAt: "desc" },
  });

  res.json(follows.map((follow) => publicUser(follow.follower)));
});

// Список подписчиков конкретного профиля.
followsRouter.get("/users/:userId/followers", async (req, res) => {
  const profileUserId = await userId(req.params.userId);

  if (!profileUserId) {
    res.status(404).json({ error: "Пользователь не найден." });
    return;
  }

  const follows = await db.follow.findMany({
    where: { followingId: profileUserId },
    include: { follower: true },
    orderBy: { createdAt: "desc" },
  });

  res.json(follows.map((follow) => publicUser(follow.follower)));
});

// Список пользователей, на которых я подписан.
// Список подписчиков конкретного профиля.
followsRouter.get("/users/:userId/followers", async (req, res) => {
  const profileUserId = await userId(req.params.userId);

  if (!profileUserId) {
    res.status(404).json({ error: "Пользователь не найден." });
    return;
  }

  const follows = await db.follow.findMany({
    where: { followingId: profileUserId },
    include: { follower: true },
    orderBy: { createdAt: "desc" },
  });

  res.json(follows.map((follow) => publicUser(follow.follower)));
});

// Список пользователей, на которых я подписан.
followsRouter.get("/following", async (req, res) => {
  const currentUserId = await userId(req.header("x-demo-user"));

  if (!currentUserId) {
    res.status(401).json({ error: "Выберите пользователя." });
    return;
  }

  const follows = await db.follow.findMany({
    where: { followerId: currentUserId },
    include: { following: true },
    orderBy: { createdAt: "desc" },
  });

  res.json(follows.map((follow) => publicUser(follow.following)));
});

// Подписка на пользователя.
followsRouter.post("/:userId", async (req, res) => {
  const currentUserId = await userId(req.header("x-demo-user"));
  const targetId = await userId(req.params.userId);

  if (!currentUserId) {
    res.status(401).json({ error: "Выберите пользователя." });
    return;
  }

  if (!targetId) {
    res.status(404).json({ error: "Пользователь не найден." });
    return;
  }

  if (currentUserId === targetId) {
    res.status(400).json({ error: "Нельзя подписаться на самого себя." });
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
    res.status(403).json({ error: "Нельзя подписаться на этого пользователя." });
    return;
  }

  const existing = await db.follow.findUnique({
    where: {
      followerId_followingId: {
        followerId: currentUserId,
        followingId: targetId,
      },
    },
  });

  if (existing) {
    res.status(409).json({ error: "Вы уже подписаны на этого пользователя." });
    return;
  }

  const follow = await db.follow.create({
    data: {
      followerId: currentUserId,
      followingId: targetId,
    },
  });

  res.status(201).json({
    id: follow.id,
    followerId: follow.followerId,
    followingId: follow.followingId,
    createdAt: follow.createdAt.toISOString(),
  });
});

// Отписка от пользователя.
followsRouter.delete("/:userId", async (req, res) => {
  const currentUserId = await userId(req.header("x-demo-user"));
  const targetId = await userId(req.params.userId);

  if (!currentUserId) {
    res.status(401).json({ error: "Выберите пользователя." });
    return;
  }

  if (!targetId) {
    res.status(404).json({ error: "Пользователь не найден." });
    return;
  }

  const follow = await db.follow.findUnique({
    where: {
      followerId_followingId: {
        followerId: currentUserId,
        followingId: targetId,
      },
    },
  });

  if (!follow) {
    res.status(404).json({ error: "Подписка не найдена." });
    return;
  }

  await db.follow.delete({
    where: { id: follow.id },
  });

  res.status(204).end();
});

export { followsRouter };