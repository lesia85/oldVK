import { Router } from "express";
import { db } from "../db.ts";
import { publicPost } from "../state.ts";
import { userId } from "../utils.ts";
import { validatePostText } from "../validation.ts";
import { searchPosts } from "../services/searchPosts.ts";
import { postInclude, postIncludeWithLikes } from "../postInclude.ts";

const postsRouter = Router();
const wallPostsRouter = Router();

// Получение общей ленты публикаций.
postsRouter.get("/feed", async (req, res) => {
  const currentUserId = await userId(req.header("x-demo-user"));

  const posts = await db.post.findMany({
    include: postIncludeWithLikes,
    orderBy: { createdAt: "desc" },
  });

  res.json(
    posts.map((post) => ({
      ...publicPost(post),
      likedByMe: currentUserId
        ? post.likes.some((like) => like.userId === currentUserId)
        : false,
    })),
  );
});

// Поиск публикаций по тексту.
postsRouter.get("/search", async (req, res) => {
  const query =
    typeof req.query.q === "string" ? req.query.q.trim() : "";

  if (query.length < 2) {
    res.json([]);
    return;
  }

  if (query.length > 80) {
    res.status(400).json({
      error: "Слишком длинный поисковый запрос.",
    });
    return;
  }

  const postIds = await searchPosts(query);

  if (postIds.length === 0) {
    res.json([]);
    return;
  }

  const currentUserId = await userId(req.header("x-demo-user"));

  const posts = await db.post.findMany({
    where: { id: { in: postIds } },
    include: postIncludeWithLikes,
  });

  const postsById = new Map(posts.map((post) => [post.id, post]));

  res.json(
    postIds
      .map((id) => postsById.get(id))
      .filter((post) => post !== undefined)
      .map((post) => ({
        ...publicPost(post),
        likedByMe: currentUserId
          ? post.likes.some((like) => like.userId === currentUserId)
          : false,
      })),
  );
});

// Получение публикаций на стене пользователя.
wallPostsRouter.get("/users/:id/posts", async (req, res) => {
  const id = await userId(req.params.id);

  if (!id) {
    res.status(404).json({ error: "Пользователь не найден." });
    return;
  }

  const currentUserId = await userId(req.header("x-demo-user"));

  const posts = await db.post.findMany({
    where: { wallOwnerId: id },
    include: postIncludeWithLikes,
    orderBy: { createdAt: "desc" },
  });

  res.json(
    posts.map((post) => ({
      ...publicPost(post),
      likedByMe: currentUserId
        ? post.likes.some((like) => like.userId === currentUserId)
        : false,
    })),
  );
});

// Удаление собственной публикации.
postsRouter.delete("/:postId", async (req, res) => {
  const authorId = await userId(req.header("x-demo-user"));

  if (!authorId) {
    res.status(401).json({ error: "Выберите пользователя." });
    return;
  }

  const postId = req.params.postId;

  const post = await db.post.findUnique({
    where: { id: postId },
    select: { authorId: true },
  });

  if (!post) {
    res.status(404).json({ error: "Публикация не найдена." });
    return;
  }

  if (post.authorId !== authorId) {
    res.status(403).json({
      error: "Можно удалять только свои публикации.",
    });
    return;
  }

  await db.post.delete({
    where: { id: postId },
  });

  res.status(204).send();
});


// Создание публикации.
postsRouter.post("/", async (req, res) => {
  const authorId = await userId(req.header("x-demo-user"));

  if (!authorId) {
    res.status(401).json({ error: "Выберите пользователя." });
    return;
  }

  let text: string;

  try {
    text = validatePostText(req.body?.text);
  } catch (error) {
    res.status(400).json({
      error:
        error instanceof Error
          ? error.message
          : "Некорректный текст публикации.",
    });
    return;
  }

  // Проверяем список фотографий.
  const requestedPhotoIds: unknown = req.body?.photoIds ?? [];

  if (
    !Array.isArray(requestedPhotoIds) ||
    requestedPhotoIds.length > 5 ||
    !requestedPhotoIds.every(
      (photoId): photoId is string =>
        typeof photoId === "string" && photoId.trim().length > 0,
    )
  ) {
    res.status(400).json({
      error: "Можно прикрепить не более пяти фотографий.",
    });
    return;
  }

  const photoIds = requestedPhotoIds as string[];

  if (new Set(photoIds).size !== photoIds.length) {
    res.status(400).json({
      error: "Одна фотография не может быть прикреплена дважды.",
    });
    return;
  }

  // Проверяем, что все фотографии принадлежат автору.
  if (photoIds.length > 0) {
    const photos = await db.photo.findMany({
      where: {
        id: { in: photoIds },
        ownerId: authorId,
      },
      select: { id: true },
    });

    if (photos.length !== photoIds.length) {
      res.status(403).json({
        error: "Можно прикреплять только свои фотографии.",
      });
      return;
    }
  }

  const requestedWallOwnerId = req.body?.wallOwnerId;
  let wallOwnerId = authorId;

  if (requestedWallOwnerId !== undefined) {
    const targetId = await userId(requestedWallOwnerId);

    if (!targetId) {
      res.status(404).json({ error: "Пользователь не найден." });
      return;
    }

    wallOwnerId = targetId;
  }

  // Не разрешаем публикации на стене, если между пользователями есть блокировка.
  if (wallOwnerId !== authorId) {
    const blocked = await db.blacklistEntry.findFirst({
      where: {
        OR: [
          { blockerId: authorId, blockedId: wallOwnerId },
          { blockerId: wallOwnerId, blockedId: authorId },
        ],
      },
    });

    if (blocked) {
      res.status(403).json({
        error: "Нельзя публиковать записи на этой стене.",
      });
      return;
    }
  }

  const post = await db.post.create({
    data: {
      authorId,
      wallOwnerId,
      text,
      ...(photoIds.length > 0 && {
        photos: {
          create: photoIds.map((photoId, position) => ({
            position,
            photo: {
              connect: { id: photoId },
            },
          })),
        },
      }),
    },
    include: postInclude,
  });

  res.status(201).json(publicPost(post));
});

export { postsRouter, wallPostsRouter };