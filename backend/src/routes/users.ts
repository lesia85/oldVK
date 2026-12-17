import { Router } from "express";
import { requestUserId } from "../auth.ts";
import { db } from "../db.ts";
import { publicUser } from "../state.ts";
import { userId } from "../utils.ts";
import { searchUsers } from "../services/searchUsers.ts";

const usersRouter = Router();

// Получение списка пользователей.
usersRouter.get("/", async (_req, res) => {
  res.json(
    (await db.user.findMany({ orderBy: { id: "asc" } })).map(publicUser),
  );
});

usersRouter.get("/search", async (req, res) => {
  const viewerId = await requestUserId(req);
  const query = typeof req.query.q === "string" ? req.query.q.trim() : "";

  if (!viewerId) {
    res.status(400).json({ error: "Не удалось определить пользователя." });
    return;
  }

  if (query.length < 2) {
    res.json([]);
    return;
  }

  if (query.length > 80) {
    res.status(400).json({ error: "Слишком длинный поисковый запрос." });
    return;
  }

  const users = await searchUsers(viewerId, query);
  res.json(users.map(publicUser));
});

// Получение профиля пользователя.
usersRouter.get("/:id", async (req, res) => {
  const user = await db.user.findUnique({ where: { id: req.params.id } });

  if (!user) {
    res.status(404).json({ error: "Пользователь не найден." });
    return;
  }

  res.json(publicUser(user));
});

// Получение списка друзей пользователя.
usersRouter.get("/:id/friends", async (req, res) => {
  const id = await userId(req.params.id);

  if (!id) {
    res.status(404).json({ error: "Пользователь не найден." });
    return;
  }

  const friends = await db.friendship.findMany({
    where: {
      status: "ACCEPTED",
      OR: [{ requesterId: id }, { addresseeId: id }],
    },
    include: { requester: true, addressee: true },
  });

  const unique = new Map(
    friends.map((f) => {
      const user = publicUser(
        f.requesterId === id ? f.addressee : f.requester,
      );
      return [user.id, user] as const;
    }),
  );

  res.json([...unique.values()]);
});

export { usersRouter };