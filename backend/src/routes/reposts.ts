
import { Router } from "express";
import { db } from "../db.ts";
import { publicPost } from "../state.ts";
import { userId } from "../utils.ts";
import { postInclude } from "../postInclude.ts";

const repostsRouter = Router();

// Создание репоста.
repostsRouter.post("/:postId/repost", async (req, res) => {
  const authorId = await userId(req.header("x-demo-user"));

  if (!authorId) {
    res.status(401).json({ error: "Выберите пользователя." });
    return;
  }

  const originalPost = await db.post.findUnique({
    where: { id: req.params.postId },
    select: {
      id: true,
      text: true,
      authorId: true,
      wallOwnerId: true,
    },
  });

  if (!originalPost) {
    res.status(404).json({ error: "Публикация не найдена." });
    return;
  }

  // Проверяем блокировки с автором и владельцем исходной стены.
  const blocked = await db.blacklistEntry.findFirst({
    where: {
      OR: [
        { blockerId: authorId, blockedId: originalPost.authorId },
        { blockerId: originalPost.authorId, blockedId: authorId },
        { blockerId: authorId, blockedId: originalPost.wallOwnerId },
        { blockerId: originalPost.wallOwnerId, blockedId: authorId },
      ],
    },
  });

  if (blocked) {
    res.status(403).json({
      error: "Нельзя поделиться этой публикацией.",
    });
    return;
  }

  // Не разрешаем повторно репостить ту же запись на свою стену.
  const existingRepost = await db.post.findFirst({
    where: {
      authorId,
      wallOwnerId: authorId,
      repostOfId: originalPost.id,
    },
    select: { id: true },
  });

  if (existingRepost) {
    res.status(409).json({
      error: "Вы уже поделились этой публикацией.",
    });
    return;
  }

  const repost = await db.post.create({
    data: {
      authorId,
      wallOwnerId: authorId,
      text: originalPost.text,
      repostOfId: originalPost.id,
    },
    include: postInclude,
  });

  res.status(201).json(publicPost(repost));
});

export { repostsRouter };
