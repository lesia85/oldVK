import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "./app.ts";
import { db } from "./db.ts";
import sharp from "sharp";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { uploadDir } from "./photoStorage.ts";
import { notificationEvents } from "./notificationEvents.ts";
import { stateFor, markRead } from "./state.ts";

const emailPrefix = `api-search-${Date.now()}-`;

let viewerId: string;
let targetId: string;
let anotherId: string;
let postId: string;
let commentId: string;
let wallPostId: string;
let createdPostId: string;
let searchPostId: string;

beforeAll(async () => {
  const viewer = await db.user.create({
    data: {
      email: `${emailPrefix}viewer@example.com`,
      passwordHash: "test-only-hash",
      firstName: "Марина",
      lastName: "Наблюдатель",
    },
  });

  const target = await db.user.create({
    data: {
      email: `${emailPrefix}target@example.com`,
      passwordHash: "test-only-hash",
      firstName: "Марина",
      lastName: "Соколова",
    },
  });

  const another = await db.user.create({
    data: {
      email: `${emailPrefix}another@example.com`,
      passwordHash: "test-only-hash",
      firstName: "Ирина",
      lastName: "Соколова",
    },
  });

  viewerId = viewer.id;
  targetId = target.id;
  anotherId = another.id;

  const searchPost = await db.post.create({
  data: {
    authorId: viewerId,
    wallOwnerId: viewerId,
    text: "Увлекательное программирование на TypeScript",
  },
});

searchPostId = searchPost.id;

  const post = await db.post.create({
  data: {
    authorId: viewerId,
    wallOwnerId: viewerId,
    text: "Тестовая публикация для общей ленты",
  },
});

const wallPost = await db.post.create({
  data: {
    authorId: anotherId,
    wallOwnerId: targetId,
    text: "Тестовая публикация на стене",
  },
});

postId = post.id;
wallPostId = wallPost.id;
});

describe("Комментарии к публикациям", () => {
  it("создаёт комментарий к публикации", async () => {
    const response = await request(app)
      .post(`/api/posts/${postId}/comments`)
      .set("x-demo-user", viewerId)
      .send({ text: "Мой первый тестовый комментарий" });

    expect(response.status).toBe(201);
    expect(response.body.text).toBe("Мой первый тестовый комментарий");
    expect(response.body.authorId).toBe(viewerId);

    commentId = response.body.id;
  });
  });

  it("возвращает комментарии публикации", async () => {
    const response = await request(app)
      .get(`/api/posts/${postId}/comments`);

    expect(response.status).toBe(200);
    expect(response.body.some(
      (comment: { id: string }) => comment.id === commentId,
    )).toBe(true);
  });

  it("отклоняет пустой комментарий", async () => {
    const response = await request(app)
      .post(`/api/posts/${postId}/comments`)
      .set("x-demo-user", viewerId)
      .send({ text: "   " });

    expect(response.status).toBe(400);
  });

  it("отклоняет комментарий длиннее 2000 символов", async () => {
    const response = await request(app)
      .post(`/api/posts/${postId}/comments`)
      .set("x-demo-user", viewerId)
      .send({ text: "а".repeat(2001) });

    expect(response.status).toBe(400);
  });

  it("не создаёт комментарий без выбранного пользователя", async () => {
    const response = await request(app)
      .post(`/api/posts/${postId}/comments`)
      .send({ text: "Тест" });

    expect(response.status).toBe(401);
  });

  it("возвращает 404 для несуществующей публикации", async () => {
    const response = await request(app)
      .post("/api/posts/missing-post-id/comments")
      .set("x-demo-user", viewerId)
      .send({ text: "Тест" });

    expect(response.status).toBe(404);
  });

      it("запрещает комментировать публикацию пользователя из чёрного списка", async () => {
      await db.blacklistEntry.create({
        data: {
          blockerId: viewerId,
          blockedId: targetId,
        },
      });

      try {
        const response = await request(app)
          .post(`/api/posts/${postId}/comments`)
          .set("x-demo-user", targetId)
          .send({ text: "Тест блокировки" });

        expect(response.status).toBe(403);
      } finally {
        await db.blacklistEntry.deleteMany({
          where: {
            blockerId: viewerId,
            blockedId: targetId,
          },
        });
      }
    });

    it("не позволяет удалить чужой комментарий", async () => {
      const response = await request(app)
        .delete(`/api/posts/${postId}/comments/${commentId}`)
        .set("x-demo-user", anotherId);

      expect(response.status).toBe(403);
    });

    it("позволяет автору удалить свой комментарий", async () => {
      const response = await request(app)
        .delete(`/api/posts/${postId}/comments/${commentId}`)
        .set("x-demo-user", viewerId);

      expect(response.status).toBe(204);
    });

    it("возвращает 404 при повторном удалении комментария", async () => {
      const response = await request(app)
        .delete(`/api/posts/${postId}/comments/${commentId}`)
        .set("x-demo-user", viewerId);

      expect(response.status).toBe(404);
    });

describe("Лайки публикаций", () => {
  it("позволяет поставить лайк", async () => {
    const response = await request(app)
      .post(`/api/posts/${postId}/likes`)
      .set("x-demo-user", targetId);

    expect(response.status).toBe(200);
    expect(response.body.liked).toBe(true);
    expect(response.body.likes).toBe(1);
  });

  it("не создаёт повторный лайк", async () => {
    const response = await request(app)
      .post(`/api/posts/${postId}/likes`)
      .set("x-demo-user", targetId);

    expect(response.status).toBe(200);
    expect(response.body.liked).toBe(true);
    expect(response.body.likes).toBe(1);

    const count = await db.postLike.count({
      where: { postId, userId: targetId },
    });

    expect(count).toBe(1);
  });

  it("позволяет убрать лайк", async () => {
    const response = await request(app)
      .delete(`/api/posts/${postId}/likes`)
      .set("x-demo-user", targetId);

    expect(response.status).toBe(200);
    expect(response.body.liked).toBe(false);
    expect(response.body.likes).toBe(0);
  });

  it("не создаёт ошибку при повторном снятии лайка", async () => {
    const response = await request(app)
      .delete(`/api/posts/${postId}/likes`)
      .set("x-demo-user", targetId);

    expect(response.status).toBe(200);
    expect(response.body.liked).toBe(false);
    expect(response.body.likes).toBe(0);
  });

  it("не позволяет поставить лайк без выбранного пользователя", async () => {
    const response = await request(app)
      .post(`/api/posts/${postId}/likes`);

    expect(response.status).toBe(401);
  });

  it("возвращает 404 для несуществующей публикации", async () => {
    const response = await request(app)
      .post("/api/posts/missing-post-id/likes")
      .set("x-demo-user", targetId);

    expect(response.status).toBe(404);
  });

  it("запрещает ставить лайк пользователю из чёрного списка", async () => {
    await db.blacklistEntry.create({
      data: {
        blockerId: viewerId,
        blockedId: targetId,
      },
    });

    try {
      const response = await request(app)
        .post(`/api/posts/${postId}/likes`)
        .set("x-demo-user", targetId);

      expect(response.status).toBe(403);
    } finally {
      await db.blacklistEntry.delete({
        where: {
          blockerId_blockedId: {
            blockerId: viewerId,
            blockedId: targetId,
          },
        },
      });
    }
  });
});

describe("Удаление публикаций", () => {
  it("позволяет автору удалить свою публикацию", async () => {
    const post = await db.post.create({
      data: {
        authorId: viewerId,
        wallOwnerId: viewerId,
        text: "Публикация для удаления",
      },
    });

    const response = await request(app)
      .delete(`/api/posts/${post.id}`)
      .set("x-demo-user", viewerId);

    expect(response.status).toBe(204);

    const savedPost = await db.post.findUnique({
      where: { id: post.id },
    });

    expect(savedPost).toBeNull();
  });

  it("не позволяет удалить чужую публикацию", async () => {
    const post = await db.post.create({
      data: {
        authorId: viewerId,
        wallOwnerId: viewerId,
        text: "Чужая публикация",
      },
    });

    const response = await request(app)
      .delete(`/api/posts/${post.id}`)
      .set("x-demo-user", anotherId);

    expect(response.status).toBe(403);

    const savedPost = await db.post.findUnique({
      where: { id: post.id },
    });

    expect(savedPost).not.toBeNull();

    // Убираем тестовую публикацию после проверки.
    await db.post.delete({ where: { id: post.id } });
  });

  it("возвращает 401 без выбранного пользователя", async () => {
    const response = await request(app)
      .delete(`/api/posts/${postId}`);

    expect(response.status).toBe(401);
  });

  it("возвращает 404 для несуществующей публикации", async () => {
    const response = await request(app)
      .delete("/api/posts/missing-post-id")
      .set("x-demo-user", viewerId);

    expect(response.status).toBe(404);
  });

  it("удаляет комментарии и лайки вместе с публикацией", async () => {
    const post = await db.post.create({
      data: {
        authorId: viewerId,
        wallOwnerId: viewerId,
        text: "Публикация с комментариями и лайками",
      },
    });

    const comment = await db.comment.create({
      data: {
        postId: post.id,
        authorId: anotherId,
        text: "Тестовый комментарий",
      },
    });

    await db.postLike.create({
      data: {
        postId: post.id,
        userId: anotherId,
      },
    });

    const response = await request(app)
      .delete(`/api/posts/${post.id}`)
      .set("x-demo-user", viewerId);

    expect(response.status).toBe(204);

    const savedComment = await db.comment.findUnique({
      where: { id: comment.id },
    });

    const savedLike = await db.postLike.findUnique({
      where: {
        postId_userId: {
          postId: post.id,
          userId: anotherId,
        },
      },
    });

    expect(savedComment).toBeNull();
    expect(savedLike).toBeNull();
  });

  it("оставляет фотографию в галерее после удаления публикации", async () => {
    const photo = await db.photo.create({
      data: {
        ownerId: viewerId,
        storageKey: `test-${Date.now()}-original.webp`,
        previewKey: `test-${Date.now()}-preview.webp`,
        sizeBytes: 100,
      },
    });

    const post = await db.post.create({
      data: {
        authorId: viewerId,
        wallOwnerId: viewerId,
        text: "Публикация с фотографией",
      },
    });

    await db.postPhoto.create({
      data: {
        postId: post.id,
        photoId: photo.id,
      },
    });

    const response = await request(app)
      .delete(`/api/posts/${post.id}`)
      .set("x-demo-user", viewerId);

    expect(response.status).toBe(204);

    const savedPhoto = await db.photo.findUnique({
      where: { id: photo.id },
    });

    const savedRelation = await db.postPhoto.findUnique({
      where: {
        postId_photoId: {
          postId: post.id,
          photoId: photo.id,
        },
      },
    });

    expect(savedPhoto).not.toBeNull();
    expect(savedRelation).toBeNull();

    await db.photo.delete({ where: { id: photo.id } });
  });
});


afterAll(async () => {
  await db.user.deleteMany({
    where: {
      email: { startsWith: emailPrefix },
    },
  });

  await db.$disconnect();
});

describe("GET /api/health", () => {
  it("возвращает успешный статус и доступность базы данных", async () => {
    const response = await request(app).get("/api/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      ok: true,
      database: true,
    });
  });
});

describe("GET /api/users/search", () => {
  it("находит пользователей по имени", async () => {
    const response = await request(app)
      .get("/api/users/search")
      .query({ viewerId, q: "Марина" });

    expect(response.status).toBe(200);
    expect(response.body.map((user: { id: string }) => user.id))
      .toContain(targetId);

    // Текущий пользователь не должен попасть в результаты.
    expect(response.body.map((user: { id: string }) => user.id))
      .not.toContain(viewerId);
  });

  it("находит пользователей по фамилии", async () => {
    const response = await request(app)
      .get("/api/users/search")
      .query({ viewerId, q: "Соколова" });

    expect(response.status).toBe(200);

    const ids = response.body.map((user: { id: string }) => user.id);

    expect(ids).toContain(targetId);
    expect(ids).toContain(anotherId);
  });

  it("не возвращает email и passwordHash", async () => {
    const response = await request(app)
      .get("/api/users/search")
      .query({ viewerId, q: "Марина" });

    expect(response.status).toBe(200);
    expect(response.body.length).toBeGreaterThan(0);

    for (const user of response.body) {
      expect(user).not.toHaveProperty("email");
      expect(user).not.toHaveProperty("passwordHash");
    }
  });

  it("возвращает пустой массив для слишком короткого запроса", async () => {
    const response = await request(app)
      .get("/api/users/search")
      .query({ viewerId, q: "М" });

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it("возвращает ошибку для запроса длиннее 80 символов", async () => {
    const response = await request(app)
      .get("/api/users/search")
      .query({ viewerId, q: "а".repeat(81) });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe(
      "Слишком длинный поисковый запрос.",
    );
  });

  it("возвращает ошибку, если не указан viewerId", async () => {
    const response = await request(app)
      .get("/api/users/search")
      .query({ q: "Марина" });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe(
      "Не удалось определить пользователя.",
    );
  });
});

describe("GET /api/posts/feed", () => {
  it("возвращает публикации общей ленты", async () => {
    const response = await request(app).get("/api/posts/feed");

    expect(response.status).toBe(200);

    const ids = response.body.map(
      (post: { id: string }) => post.id,
    );

    expect(ids).toContain(postId);
  });
});

describe("GET /api/posts/search", () => {
  it("находит публикацию по тексту", async () => {
    const response = await request(app)
      .get("/api/posts/search")
      .query({ q: "программирование" });

    expect(response.status).toBe(200);

    const ids = response.body.map(
      (post: { id: string }) => post.id,
    );

    expect(ids).toContain(searchPostId);
  });

  it("возвращает пустой массив для короткого запроса", async () => {
    const response = await request(app)
      .get("/api/posts/search")
      .query({ q: "а" });

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it("возвращает 400 для слишком длинного запроса", async () => {
    const response = await request(app)
      .get("/api/posts/search")
      .query({ q: "а".repeat(81) });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe(
      "Слишком длинный поисковый запрос.",
    );
  });

  it("возвращает пустой массив, если совпадений нет", async () => {
    const response = await request(app)
      .get("/api/posts/search")
      .query({ q: "космическийслон" });

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });
});

describe("GET /api/users/:id/posts", () => {
  it("возвращает публикации на стене пользователя", async () => {
    const response = await request(app).get(
      `/api/users/${targetId}/posts`,
    );

    expect(response.status).toBe(200);

    const ids = response.body.map(
      (post: { id: string }) => post.id,
    );

    expect(ids).toContain(wallPostId);
    expect(ids).not.toContain(postId);
  });

  it("возвращает 404 для несуществующего пользователя", async () => {
    const response = await request(app).get(
      "/api/users/nonexistent-user-id/posts",
    );

    expect(response.status).toBe(404);
    expect(response.body.error).toBe("Пользователь не найден.");
  });
});

describe("POST /api/posts", () => {
  it("создаёт публикацию на собственной стене", async () => {
    const response = await request(app)
      .post("/api/posts")
      .set("x-demo-user", viewerId)
      .send({ text: "Моя новая тестовая публикация" });

    expect(response.status).toBe(201);
    expect(response.body.text).toBe("Моя новая тестовая публикация");
    expect(response.body.authorId).toBe(viewerId);
    expect(response.body.author.id).toBe(viewerId);

    createdPostId = response.body.id;

    const savedPost = await db.post.findUnique({
      where: { id: createdPostId },
    });

    expect(savedPost?.wallOwnerId).toBe(viewerId);
  });

  it("создаёт публикацию на стене другого пользователя", async () => {
    const response = await request(app)
      .post("/api/posts")
      .set("x-demo-user", viewerId)
      .send({
        text: "Публикация на чужой стене",
        wallOwnerId: targetId,
      });

    expect(response.status).toBe(201);
    expect(response.body.authorId).toBe(viewerId);

    const savedPost = await db.post.findUnique({
      where: { id: response.body.id },
    });

    expect(savedPost?.wallOwnerId).toBe(targetId);
  });

  it("отклоняет публикацию без текста", async () => {
    const response = await request(app)
      .post("/api/posts")
      .set("x-demo-user", viewerId)
      .send({ text: "   " });

    expect(response.status).toBe(400);
  });

  it("отклоняет публикацию длиннее 5000 символов", async () => {
    const response = await request(app)
      .post("/api/posts")
      .set("x-demo-user", viewerId)
      .send({ text: "а".repeat(5001) });

    expect(response.status).toBe(400);
  });

  it("отклоняет создание публикации без выбранного пользователя", async () => {
    const response = await request(app)
      .post("/api/posts")
      .send({ text: "Публикация без автора" });

    expect(response.status).toBe(401);
  });

  it("возвращает 404 для несуществующей стены", async () => {
    const response = await request(app)
      .post("/api/posts")
      .set("x-demo-user", viewerId)
      .send({
        text: "Публикация на несуществующей стене",
        wallOwnerId: "nonexistent-user-id",
      });

    expect(response.status).toBe(404);
  });

  it("запрещает публикацию на стене пользователя из чёрного списка", async () => {
    await db.blacklistEntry.create({
      data: {
        blockerId: viewerId,
        blockedId: targetId,
      },
    });

    try {
      const response = await request(app)
        .post("/api/posts")
        .set("x-demo-user", viewerId)
        .send({
          text: "Публикация при блокировке",
          wallOwnerId: targetId,
        });

      expect(response.status).toBe(403);
    } finally {
      await db.blacklistEntry.deleteMany({
        where: {
          blockerId: viewerId,
          blockedId: targetId,
        },
      });
    }
  });
});

describe("Репосты публикаций", () => {
  it("позволяет поделиться публикацией", async () => {
    const response = await request(app)
      .post(`/api/posts/${postId}/repost`)
      .set("x-demo-user", anotherId);;

    expect(response.status).toBe(201);
    expect(response.body.authorId).toBe(anotherId);
    expect(response.body.wallOwnerId).toBe(anotherId);
    expect(response.body.repostOfId).toBe(postId);
    expect(response.body.repostOf.id).toBe(postId);
  });

  it("не позволяет повторно поделиться той же публикацией", async () => {
    const response = await request(app)
      .post(`/api/posts/${postId}/repost`)
      .set("x-demo-user", anotherId);

    expect(response.status).toBe(409);
  });

  it("не позволяет сделать репост без выбранного пользователя", async () => {
    const response = await request(app)
      .post(`/api/posts/${postId}/repost`);

    expect(response.status).toBe(401);
  });

  it("возвращает 404 для несуществующей публикации", async () => {
    const response = await request(app)
      .post("/api/posts/missing-post-id/repost")
      .set("x-demo-user", targetId);

    expect(response.status).toBe(404);
  });

  it("запрещает репост публикации пользователя из чёрного списка", async () => {
    await db.blacklistEntry.create({
      data: {
        blockerId: viewerId,
        blockedId: anotherId,
      },
    });

    try {
      const response = await request(app)
        .post(`/api/posts/${postId}/repost`)
        .set("x-demo-user", anotherId);

      expect(response.status).toBe(403);
    } finally {
      await db.blacklistEntry.delete({
        where: {
          blockerId_blockedId: {
            blockerId: viewerId,
            blockedId: anotherId,
          },
        },
      });
    }
  });
});

describe("Заявки в друзья и дружба", () => {
  it("отправляет заявку в друзья", async () => {
    try {
      const response = await request(app)
        .post(`/api/friends/requests/${targetId}`)
        .set("x-demo-user", viewerId);

      expect(response.status).toBe(201);
      expect(response.body.status).toBe("PENDING");

      const saved = await db.friendship.findFirst({
        where: { requesterId: viewerId, addresseeId: targetId },
      });

      expect(saved?.status).toBe("PENDING");

      const follow = await db.follow.findUnique({
        where: {
          followerId_followingId: {
            followerId: viewerId,
            followingId: targetId,
          },
        },
      });

      expect(follow).not.toBeNull();
    } finally {
      await db.follow.deleteMany({
        where: { followerId: viewerId, followingId: targetId },
      });

      await db.friendship.deleteMany({
        where: { requesterId: viewerId, addresseeId: targetId },
      });
    }
  });

  it("не позволяет отправить повторную заявку", async () => {
    await db.friendship.create({
      data: { requesterId: viewerId, addresseeId: targetId },
    });

    try {
      const response = await request(app)
        .post(`/api/friends/requests/${targetId}`)
        .set("x-demo-user", viewerId);

      expect(response.status).toBe(409);
    } finally {
      await db.friendship.deleteMany({
        where: { requesterId: viewerId, addresseeId: targetId },
      });
    }
  });

  it("не позволяет отправить заявку самому себе", async () => {
    const response = await request(app)
      .post(`/api/friends/requests/${viewerId}`)
      .set("x-demo-user", viewerId);

    expect(response.status).toBe(400);
  });

  it("возвращает 404 для несуществующего пользователя", async () => {
    const response = await request(app)
      .post("/api/friends/requests/missing-user-id")
      .set("x-demo-user", viewerId);

    expect(response.status).toBe(404);
  });

  it("не отправляет заявку без выбранного пользователя", async () => {
    const response = await request(app)
      .post(`/api/friends/requests/${targetId}`);

    expect(response.status).toBe(401);
  });

  it("возвращает входящие и исходящие заявки", async () => {
    await db.friendship.create({
      data: { requesterId: viewerId, addresseeId: targetId },
    });

    try {
      const incoming = await request(app)
        .get("/api/friends/requests/incoming")
        .set("x-demo-user", targetId);

      const outgoing = await request(app)
        .get("/api/friends/requests/outgoing")
        .set("x-demo-user", viewerId);

      expect(incoming.status).toBe(200);
      expect(incoming.body.some(
        (item: { user: { id: string } }) => item.user.id === viewerId,
      )).toBe(true);

      expect(outgoing.status).toBe(200);
      expect(outgoing.body.some(
        (item: { user: { id: string } }) => item.user.id === targetId,
      )).toBe(true);
    } finally {
      await db.friendship.deleteMany({
        where: { requesterId: viewerId, addresseeId: targetId },
      });
    }
  });

  it("принимает входящую заявку", async () => {
    try {
      await db.friendship.create({
        data: { requesterId: viewerId, addresseeId: targetId },
      });

      await db.follow.createMany({
        data: [
          { followerId: viewerId, followingId: targetId },
          { followerId: targetId, followingId: viewerId },
        ],
      });

      const response = await request(app)
        .patch(`/api/friends/requests/${viewerId}/accept`)
        .set("x-demo-user", targetId);

      expect(response.status).toBe(200);
      expect(response.body.status).toBe("ACCEPTED");

      const saved = await db.friendship.findFirst({
        where: { requesterId: viewerId, addresseeId: targetId },
      });

      expect(saved?.status).toBe("ACCEPTED");

      const follows = await db.follow.findMany({
        where: {
          OR: [
            { followerId: viewerId, followingId: targetId },
            { followerId: targetId, followingId: viewerId },
          ],
        },
      });

      expect(follows).toHaveLength(0);
      const notification = await db.notification.findFirst({
        where: {
          userId: viewerId,
          actorId: targetId,
          type: "FRIEND_ACCEPTED",
        },
      });

      expect(notification).toMatchObject({
        userId: viewerId,
        actorId: targetId,
        type: "FRIEND_ACCEPTED",
        title: "Заявка в друзья принята",
        body: "Ваша заявка в друзья принята.",
        link: `/id/${targetId}`,
        isRead: false,
      });
    } finally {
      await db.notification.deleteMany({
        where: {
          userId: viewerId,
          actorId: targetId,
          type: "FRIEND_ACCEPTED",
        },
      });
      await db.follow.deleteMany({
        where: {
          OR: [
            { followerId: viewerId, followingId: targetId },
            { followerId: targetId, followingId: viewerId },
          ],
        },
      });

      await db.friendship.deleteMany({
        where: { requesterId: viewerId, addresseeId: targetId },
      });
    }
  });

  it("не принимает несуществующую заявку", async () => {
    const response = await request(app)
      .patch(`/api/friends/requests/${viewerId}/accept`)
      .set("x-demo-user", targetId);

    expect(response.status).toBe(404);
  });

  it("позволяет отменить исходящую заявку", async () => {
    try {
      await db.friendship.create({
        data: { requesterId: viewerId, addresseeId: targetId },
      });

      await db.follow.create({
        data: { followerId: viewerId, followingId: targetId },
      });

      const response = await request(app)
        .delete(`/api/friends/requests/${targetId}`)
        .set("x-demo-user", viewerId);

      expect(response.status).toBe(204);

      const saved = await db.friendship.findFirst({
        where: { requesterId: viewerId, addresseeId: targetId },
      });

      expect(saved).toBeNull();

      const follow = await db.follow.findUnique({
        where: {
          followerId_followingId: {
            followerId: viewerId,
            followingId: targetId,
          },
        },
      });

      expect(follow).toBeNull();
    } finally {
      await db.follow.deleteMany({
        where: { followerId: viewerId, followingId: targetId },
      });

      await db.friendship.deleteMany({
        where: { requesterId: viewerId, addresseeId: targetId },
      });
    }
  });

  it("позволяет отклонить входящую заявку", async () => {
    try {
      await db.friendship.create({
        data: { requesterId: viewerId, addresseeId: targetId },
      });

      await db.follow.create({
        data: { followerId: viewerId, followingId: targetId },
      });

      const response = await request(app)
        .delete(`/api/friends/requests/${viewerId}`)
        .set("x-demo-user", targetId);

      expect(response.status).toBe(204);

      const follow = await db.follow.findUnique({
        where: {
          followerId_followingId: {
            followerId: viewerId,
            followingId: targetId,
          },
        },
      });

      expect(follow).not.toBeNull();
    } finally {
      await db.follow.deleteMany({
        where: { followerId: viewerId, followingId: targetId },
      });

      await db.friendship.deleteMany({
        where: { requesterId: viewerId, addresseeId: targetId },
      });
    }
  });

  it("позволяет удалить друга и оставляет удалённого пользователя подписчиком", async () => {
    try {
      await db.friendship.create({
        data: {
          requesterId: viewerId,
          addresseeId: targetId,
          status: "ACCEPTED",
        },
      });

      const response = await request(app)
        .delete(`/api/friends/${targetId}`)
        .set("x-demo-user", viewerId);

      expect(response.status).toBe(204);

      const saved = await db.friendship.findFirst({
        where: {
          OR: [
            { requesterId: viewerId, addresseeId: targetId },
            { requesterId: targetId, addresseeId: viewerId },
          ],
        },
      });

      expect(saved).toBeNull();

      // Удалённый пользователь остаётся подписчиком.
      const follow = await db.follow.findUnique({
        where: {
          followerId_followingId: {
            followerId: targetId,
            followingId: viewerId,
          },
        },
      });

      expect(follow).not.toBeNull();

      // Пользователь, удаливший друга,
      // не становится его подписчиком.
      const reverseFollow = await db.follow.findUnique({
        where: {
          followerId_followingId: {
            followerId: viewerId,
            followingId: targetId,
          },
        },
      });

      expect(reverseFollow).toBeNull();
      // Удалённый пользователь отписывается.
      const unfollowResponse = await request(app)
        .delete(`/api/follows/${viewerId}`)
        .set("x-demo-user", targetId);

      expect(unfollowResponse.status).toBe(204);

      // Проверяем, что подписка удалена из базы данных.
      const deletedFollow = await db.follow.findUnique({
        where: {
          followerId_followingId: {
            followerId: targetId,
            followingId: viewerId,
          },
        },
      });

      expect(deletedFollow).toBeNull();
    } finally {
      await db.follow.deleteMany({
        where: {
          OR: [
            { followerId: viewerId, followingId: targetId },
            { followerId: targetId, followingId: viewerId },
          ],
        },
      });

      await db.friendship.deleteMany({
        where: {
          OR: [
            { requesterId: viewerId, addresseeId: targetId },
            { requesterId: targetId, addresseeId: viewerId },
          ],
        },
      });
    }
  });

  it("запрещает отправлять заявку заблокированному пользователю", async () => {
    await db.blacklistEntry.create({
      data: { blockerId: viewerId, blockedId: targetId },
    });

    try {
      const response = await request(app)
        .post(`/api/friends/requests/${targetId}`)
        .set("x-demo-user", viewerId);

      expect(response.status).toBe(403);
    } finally {
      await db.blacklistEntry.deleteMany({
        where: { blockerId: viewerId, blockedId: targetId },
      });

      await db.friendship.deleteMany({
        where: {
          OR: [
            { requesterId: viewerId, addresseeId: targetId },
            { requesterId: targetId, addresseeId: viewerId },
          ],
        },
      });
    }
  });
});

describe("Подписки", () => {
  it("позволяет подписаться на пользователя", async () => {
    const response = await request(app)
      .post(`/api/follows/${targetId}`)
      .set("x-demo-user", viewerId);

    expect(response.status).toBe(201);
    expect(response.body.followerId).toBe(viewerId);
    expect(response.body.followingId).toBe(targetId);

    const saved = await db.follow.findUnique({
      where: {
        followerId_followingId: {
          followerId: viewerId,
          followingId: targetId,
        },
      },
    });

    expect(saved).not.toBeNull();

    await db.follow.deleteMany({
      where: { followerId: viewerId, followingId: targetId },
    });
  });

  it("не позволяет подписаться повторно", async () => {
    await db.follow.create({
      data: { followerId: viewerId, followingId: targetId },
    });

    try {
      const response = await request(app)
        .post(`/api/follows/${targetId}`)
        .set("x-demo-user", viewerId);

      expect(response.status).toBe(409);
    } finally {
      await db.follow.deleteMany({
        where: { followerId: viewerId, followingId: targetId },
      });
    }
  });

  it("не позволяет подписаться на самого себя", async () => {
    const response = await request(app)
      .post(`/api/follows/${viewerId}`)
      .set("x-demo-user", viewerId);

    expect(response.status).toBe(400);
  });

  it("возвращает 404 для несуществующего пользователя", async () => {
    const response = await request(app)
      .post("/api/follows/missing-user-id")
      .set("x-demo-user", viewerId);

    expect(response.status).toBe(404);
  });

  it("не позволяет подписаться без выбранного пользователя", async () => {
    const response = await request(app)
      .post(`/api/follows/${targetId}`);

    expect(response.status).toBe(401);
  });

  it("возвращает списки подписчиков и подписок", async () => {
    await db.follow.create({
      data: { followerId: viewerId, followingId: targetId },
    });

    try {
      const followers = await request(app)
        .get("/api/follows/followers")
        .set("x-demo-user", targetId);

      const following = await request(app)
        .get("/api/follows/following")
        .set("x-demo-user", viewerId);

      expect(followers.status).toBe(200);
      expect(followers.body.some(
        (user: { id: string }) => user.id === viewerId,
      )).toBe(true);

      expect(following.status).toBe(200);
      expect(following.body.some(
        (user: { id: string }) => user.id === targetId,
      )).toBe(true);
    } finally {
      await db.follow.deleteMany({
        where: { followerId: viewerId, followingId: targetId },
      });
    }
  });

  it("позволяет отписаться от пользователя", async () => {
    await db.follow.create({
      data: { followerId: viewerId, followingId: targetId },
    });

    const response = await request(app)
      .delete(`/api/follows/${targetId}`)
      .set("x-demo-user", viewerId);

    expect(response.status).toBe(204);

    const saved = await db.follow.findUnique({
      where: {
        followerId_followingId: {
          followerId: viewerId,
          followingId: targetId,
        },
      },
    });

    expect(saved).toBeNull();
  });

  it("возвращает 404 при попытке отписаться, если подписки нет", async () => {
    const response = await request(app)
      .delete(`/api/follows/${targetId}`)
      .set("x-demo-user", viewerId);

    expect(response.status).toBe(404);
  });

  it("запрещает подписываться на пользователя из чёрного списка", async () => {
    await db.blacklistEntry.create({
      data: { blockerId: viewerId, blockedId: targetId },
    });

    try {
      const response = await request(app)
        .post(`/api/follows/${targetId}`)
        .set("x-demo-user", viewerId);

      expect(response.status).toBe(403);
    } finally {
      await db.blacklistEntry.deleteMany({
        where: { blockerId: viewerId, blockedId: targetId },
      });
    }
  });
});

describe("Обработка отсутствующих фотографий", () => {
  it("обрабатывает отсутствующие файлы и позволяет удалить недоступное фото", async () => {
    // Создаём тестовое изображение.
    const image = await sharp({
      create: {
        width: 20,
        height: 20,
        channels: 3,
        background: "#ffffff",
      },
    })
      .png()
      .toBuffer();

    // Загружаем фотографию через API.
    const uploaded = await request(app)
      .post("/api/photos")
      .set("x-demo-user", viewerId)
      .attach("photo", image, {
        filename: "test-photo.png",
        contentType: "image/png",
      });

    expect(uploaded.status).toBe(201);

    const photoId = uploaded.body.id;

    try {
      expect(uploaded.body.available).toBe(true);

      const photo = await db.photo.findUniqueOrThrow({
        where: { id: photoId },
      });

      // Удаляем только файл миниатюры.
      await rm(join(uploadDir, photo.previewKey), {
        force: true,
      });

      const withoutPreview = await request(app)
        .get("/api/photos")
        .query({ userId: viewerId });

      expect(withoutPreview.status).toBe(200);

      expect(withoutPreview.body).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: photoId,
            available: true,
            preview: uploaded.body.url,
          }),
        ]),
      );

      // Удаляем основное изображение.
      await rm(join(uploadDir, photo.storageKey), {
        force: true,
      });

      const withoutFile = await request(app)
        .get("/api/photos")
        .query({ userId: viewerId });

      expect(withoutFile.status).toBe(200);

      expect(withoutFile.body).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: photoId,
            available: false,
          }),
        ]),
      );

      // Запись о фотографии сохраняется в БД.
      expect(
        await db.photo.findUnique({
          where: { id: photoId },
        }),
      ).not.toBeNull();

      // Владелец может удалить недоступное фото.
      const deleted = await request(app)
        .delete(`/api/photos/${photoId}`)
        .set("x-demo-user", viewerId);

      expect(deleted.status).toBe(204);

      expect(
        await db.photo.findUnique({
          where: { id: photoId },
        }),
      ).toBeNull();

    } finally {
      // Очистка данных при ошибке тестирования.
      await request(app)
        .delete(`/api/photos/${photoId}`)
        .set("x-demo-user", viewerId);
    }
  });
});

describe("Уведомления о заявках в друзья", () => {
  it("создаёт уведомление, инициирует доставку и не допускает дублирования", async () => {
    const notificationFilter = {
      userId: anotherId,
      actorId: viewerId,
      type: "FRIEND_REQUEST" as const,
    };

    // Фиксируем события доставки уведомлений.
    const deliveredTo: string[] = [];

    const onChanged = (id: string) => {
      deliveredTo.push(id);
    };

    notificationEvents.on(
      "notifications:changed",
      onChanged,
    );

    try {
      // Отправляем заявку.
      const response = await request(app)
        .post(`/api/friends/requests/${anotherId}`)
        .set("x-demo-user", viewerId);

      expect(response.status).toBe(201);

      // Проверяем создание уведомления в БД.
      const notifications = await db.notification.findMany({
        where: notificationFilter,
      });

      expect(notifications).toHaveLength(1);

      const notification = notifications[0]!;

      expect(notification).toMatchObject({
        userId: anotherId,
        actorId: viewerId,
        type: "FRIEND_REQUEST",
        title: "Новая заявка в друзья",
        body: "Марина Наблюдатель хочет добавить вас в друзья.",
        link: `/id/${encodeURIComponent(viewerId)}`,
        isRead: false,
      });

      // Событие доставки предназначено получателю.
      expect(deliveredTo).toEqual([anotherId]);

      // Проверяем состояние получателя.
      const recipientState = await stateFor(anotherId);

      expect(recipientState.notifications).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: notification.id,
            from: viewerId,
            read: false,
          }),
        ]),
      );

      // У отправителя нет этого уведомления.
      const senderState = await stateFor(viewerId);

      expect(senderState.notifications).not.toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: notification.id,
          }),
        ]),
      );

      // Повторная заявка не создаёт уведомление.
      const duplicateResponse = await request(app)
        .post(`/api/friends/requests/${anotherId}`)
        .set("x-demo-user", viewerId);

      expect(duplicateResponse.status).toBe(409);

      expect(
        await db.notification.count({
          where: notificationFilter,
        }),
      ).toBe(1);

      expect(deliveredTo).toEqual([anotherId]);

      // Отмечаем уведомления получателя прочитанными.
      await markRead(anotherId);

      const saved = await db.notification.findUnique({
        where: { id: notification.id },
      });

      expect(saved?.isRead).toBe(true);

      const updatedState = await stateFor(anotherId);

      expect(updatedState.notifications).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: notification.id,
            read: true,
          }),
        ]),
      );
    } finally {
      notificationEvents.off(
        "notifications:changed",
        onChanged,
      );

      await db.notification.deleteMany({
        where: notificationFilter,
      });

      await db.follow.deleteMany({
        where: {
          followerId: viewerId,
          followingId: anotherId,
        },
      });

      await db.friendship.deleteMany({
        where: {
          requesterId: viewerId,
          addresseeId: anotherId,
        },
      });
    }
  });

  it("не создаёт уведомления для запрещённых заявок", async () => {
    const notificationFilter = {
      userId: anotherId,
      actorId: viewerId,
      type: "FRIEND_REQUEST" as const,
    };

    const deliveredTo: string[] = [];

    const onChanged = (id: string) => {
      deliveredTo.push(id);
    };

    notificationEvents.on(
      "notifications:changed",
      onChanged,
    );

    try {
      // Заявка от неавторизованного пользователя.
      const unauthorized = await request(app)
        .post(`/api/friends/requests/${anotherId}`);

      expect(unauthorized.status).toBe(401);

      // Создаём блокировку между пользователями.
      await db.blacklistEntry.create({
        data: {
          blockerId: anotherId,
          blockedId: viewerId,
        },
      });

      // Попытка отправить заявку при блокировке.
      const blocked = await request(app)
        .post(`/api/friends/requests/${anotherId}`)
        .set("x-demo-user", viewerId);

      expect(blocked.status).toBe(403);

      // Уведомления не должны создаваться.
      expect(
        await db.notification.count({
          where: notificationFilter,
        }),
      ).toBe(0);

      expect(deliveredTo).toHaveLength(0);
    } finally {
      notificationEvents.off(
        "notifications:changed",
        onChanged,
      );

      await db.notification.deleteMany({
        where: notificationFilter,
      });

      await db.blacklistEntry.deleteMany({
        where: {
          blockerId: anotherId,
          blockedId: viewerId,
        },
      });

      await db.follow.deleteMany({
        where: {
          followerId: viewerId,
          followingId: anotherId,
        },
      });

      await db.friendship.deleteMany({
        where: {
          requesterId: viewerId,
          addresseeId: anotherId,
        },
      });
    }
  });
});