import { Router } from "express";
import { db } from "../db.ts";
import { publicUser } from "../state.ts";
import { userId } from "../utils.ts";
import { validateCommentText } from "../validation.ts";

const commentsRouter = Router();

// GET /api/posts/:postId/comments
commentsRouter.get("/:postId/comments", async (req, res) => {
  const post = await db.post.findUnique({
    where: { id: req.params.postId },
    select: { id: true },
  });

  if (!post) {
    res.status(404).json({ error: "Публикация не найдена." });
    return;
  }

  const comments = await db.comment.findMany({
    where: { postId: post.id },
    include: { author: true },
    orderBy: { createdAt: "asc" },
  });

  res.json(
    comments.map((comment) => ({
      id: comment.id,
      postId: comment.postId,
      authorId: comment.authorId,
      text: comment.text,
      createdAt: comment.createdAt.toISOString(),
      author: publicUser(comment.author),
    })),
  );
});

// POST /api/posts/:postId/comments
commentsRouter.post("/:postId/comments", async (req, res) => {
  const authorId = await userId(req.header("x-demo-user"));

  if (!authorId) {
    res.status(401).json({ error: "Выберите пользователя." });
    return;
  }

  let text: string;

  try {
    text = validateCommentText(req.body?.text);
  } catch (error) {
    res.status(400).json({
      error:
        error instanceof Error
          ? error.message
          : "Некорректный комментарий.",
    });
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
        { blockerId: authorId, blockedId: post.wallOwnerId },
        { blockerId: post.wallOwnerId, blockedId: authorId },
        { blockerId: authorId, blockedId: post.authorId },
        { blockerId: post.authorId, blockedId: authorId },
      ],
    },
  });

  if (blocked) {
    res.status(403).json({ error: "Нельзя комментировать эту публикацию." });
    return;
  }

  const comment = await db.comment.create({
    data: {
      postId: post.id,
      authorId,
      text,
    },
    include: { author: true },
  });

  res.status(201).json({
    id: comment.id,
    postId: comment.postId,
    authorId: comment.authorId,
    text: comment.text,
    createdAt: comment.createdAt.toISOString(),
    author: publicUser(comment.author),
  });
});

// DELETE /api/posts/:postId/comments/:commentId
commentsRouter.delete("/:postId/comments/:commentId", async (req, res) => {
  const authorId = await userId(req.header("x-demo-user"));

  if (!authorId) {
    res.status(401).json({ error: "Выберите пользователя." });
    return;
  }

  const comment = await db.comment.findFirst({
    where: {
      id: req.params.commentId,
      postId: req.params.postId,
    },
    select: { id: true, authorId: true },
  });

  if (!comment) {
    res.status(404).json({ error: "Комментарий не найден." });
    return;
  }

  if (comment.authorId !== authorId) {
    res.status(403).json({ error: "Можно удалить только свой комментарий." });
    return;
  }

  await db.comment.delete({
    where: { id: comment.id },
  });

  res.status(204).end();
});

export { commentsRouter };
