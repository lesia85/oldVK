
import { Router } from "express";
import { db } from "../db.ts";
import { userId } from "../utils.ts";

const likesRouter = Router();

// POST /api/posts/:postId/likes — поставить лайк
likesRouter.post("/:postId/likes", async (req, res) => {
  const currentUserId = await userId(req.header("x-demo-user"));

  if (!currentUserId) {
    res.status(401).json({ error: "Выберите пользователя." });
    return;
  }

  const post = await db.post.findUnique({
    where: { id: req.params.postId },
    select: { id: true, authorId: true, wallOwnerId: true },
  });

  if (!post) {
    res.status(404).json({ error: "Публикация не найдена." });
    return;
  }

  const blocked = await db.blacklistEntry.findFirst({
    where: {
      OR: [
        { blockerId: currentUserId, blockedId: post.wallOwnerId },
        { blockerId: post.wallOwnerId, blockedId: currentUserId },
        { blockerId: currentUserId, blockedId: post.authorId },
        { blockerId: post.authorId, blockedId: currentUserId },
      ],
    },
  });

  if (blocked) {
    res.status(403).json({ error: "Нельзя поставить лайк этой публикации." });
    return;
  }

  await db.postLike.upsert({
    where: {
      postId_userId: {
        postId: post.id,
        userId: currentUserId,
      },
    },
    update: {},
    create: {
      postId: post.id,
      userId: currentUserId,
    },
  });

  const likes = await db.postLike.count({
    where: { postId: post.id },
  });

  res.status(200).json({ liked: true, likes });
});

// DELETE /api/posts/:postId/likes — убрать лайк
likesRouter.delete("/:postId/likes", async (req, res) => {
  const currentUserId = await userId(req.header("x-demo-user"));

  if (!currentUserId) {
    res.status(401).json({ error: "Выберите пользователя." });
    return;
  }

  const post = await db.post.findUnique({
    where: { id: req.params.postId },
    select: { id: true },
  });

  if (!post) {
    res.status(404).json({ error: "Публикация не найдена." });
    return;
  }

  await db.postLike.deleteMany({
    where: {
      postId: post.id,
      userId: currentUserId,
    },
  });

  const likes = await db.postLike.count({
    where: { postId: post.id },
  });

  res.json({ liked: false, likes });
});

export { likesRouter };
