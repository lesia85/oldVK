import express from "express";
import type { ErrorRequestHandler } from "express";
import multer from "multer";
import sharp from "sharp";
import type { OutputInfo } from "sharp";
import { Server } from "socket.io";
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { rm } from "node:fs/promises";
import { resolve, join } from "node:path";
import { db } from "./db.ts";
import { publicUser, publicPhoto, publicPost, sendMessage, stateFor, markRead } from "./state.ts";

// Учебный локальный сервер: выбор демо-пользователя НЕ является авторизацией.
const app = express();
const server = createServer(app);
const io = new Server(server);
const dataDir = resolve(process.env.DATA_DIR || "data");
const uploadDir = join(dataDir, "uploads");
mkdirSync(uploadDir, { recursive: true });
const online = new Map<string, number>();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0, parts: 2 } });

// Проверяем наличие пользователя в БД, а не в диапазоне от 1 до 5.
async function userId(value: unknown) {
  if (typeof value !== "string" || !value || value.length > 128) return null;
  return (await db.user.findUnique({ where: { id: value }, select: { id: true } }))?.id ?? null;
}

app.get("/api/health", async (_req, res) => {
  try { await db.$queryRaw`SELECT 1`; res.json({ ok: true, database: true }); }
  catch { res.status(503).json({ ok: false, database: false }); }
});
app.get("/api/users", async (_req, res) => {
  res.json((await db.user.findMany({ orderBy: { id: "asc" } })).map(publicUser));
});

// Поиск пользователей по имени и фамилии через PostgreSQL Full Text Search.
app.get("/api/users/search", async (req, res) => {
  const viewerId = await userId(req.query.viewerId);
  const query = typeof req.query.q === "string" ? req.query.q.trim() : "";

  if (!viewerId) {
    res.status(400).json({ error: "Не указан корректный пользователь." });
    return;
  }

  if (query.length < 2 || query.length > 80) {
    res.status(400).json({ error: "Введите от 2 до 80 символов." });
    return;
  }

  const users = await db.$queryRaw<
    import("@prisma/client").User[]
  >`
    SELECT *
    FROM "User"
    WHERE "id" <> ${viewerId}
      AND to_tsvector(
        'russian',
        coalesce("firstName", '') || ' ' || coalesce("lastName", '')
      ) @@ plainto_tsquery('russian', ${query})
    ORDER BY
      ts_rank(
        to_tsvector(
          'russian',
          coalesce("firstName", '') || ' ' || coalesce("lastName", '')
        ),
        plainto_tsquery('russian', ${query})
      ) DESC,
      "firstName" ASC
    LIMIT 50
  `;

  res.json(users.map(publicUser));
});

app.get("/api/users/search", async (req, res) => {
  const viewerId = await userId(req.query.viewerId);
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

  // PostgreSQL полнотекстово ищет совпадения в имени и фамилии.
  const matches = await db.$queryRaw<Array<{ id: string }>>`
    SELECT "id"
    FROM "User"
    WHERE "id" <> ${viewerId}
      AND to_tsvector(
        'russian',
        concat_ws(' ', "firstName", "lastName")
      ) @@ plainto_tsquery('russian', ${query})
    ORDER BY
      ts_rank(
        to_tsvector('russian', concat_ws(' ', "firstName", "lastName")),
        plainto_tsquery('russian', ${query})
      ) DESC,
      "firstName" ASC,
      "lastName" ASC
    LIMIT 50
  `;

  if (matches.length === 0) {
    res.json([]);
    return;
  }

  const users = await db.user.findMany({
    where: { id: { in: matches.map((match) => match.id) } },
  });

  const usersById = new Map(users.map((user) => [user.id, user]));

  res.json(
    matches
      .map((match) => usersById.get(match.id))
      .filter((user) => user !== undefined)
      .map(publicUser),
  );
});

app.get("/api/users/:id", async (req, res) => {
  const user = await db.user.findUnique({ where: { id: req.params.id } });
  if (!user) { res.status(404).json({ error: "Пользователь не найден." }); return; }
  res.json(publicUser(user));
});
app.get("/api/users/:id/friends", async (req, res) => {
  const id = await userId(req.params.id);
  if (!id) { res.status(404).json({ error: "Пользователь не найден." }); return; }
  const friends = await db.friendship.findMany({ where: { status: "ACCEPTED", OR: [{ requesterId: id }, { addresseeId: id }] }, include: { requester: true, addressee: true } });
  const unique = new Map(friends.map(f => { const user = publicUser(f.requesterId === id ? f.addressee : f.requester); return [user.id, user] as const; }));
  res.json([...unique.values()]);
});
const postInclude = { author: true, _count: { select: { likes: true, comments: true } } } as const;
app.get("/api/posts/feed", async (_req, res) => {
  res.json((await db.post.findMany({ include: postInclude, orderBy: { createdAt: "desc" } })).map(publicPost));
});
app.get("/api/users/:id/posts", async (req, res) => {
  const id = await userId(req.params.id);
  if (!id) { res.status(404).json({ error: "Пользователь не найден." }); return; }
  res.json((await db.post.findMany({ where: { wallOwnerId: id }, include: postInclude, orderBy: { createdAt: "desc" } })).map(publicPost));
});

app.use("/api/uploads", express.static(uploadDir, { dotfiles: "deny", index: false, setHeaders(res) { res.setHeader("X-Content-Type-Options", "nosniff"); } }));
app.get("/api/photos", async (req, res) => {
  const id = await userId(req.query.userId ?? req.header("x-demo-user"));
  if (!id) { res.status(404).json({ error: "Пользователь не найден." }); return; }
  res.json((await db.photo.findMany({ where: { ownerId: id }, orderBy: { createdAt: "desc" } })).map(publicPhoto));
});
app.post("/api/photos", async (req, res, next) => {
  const id = await userId(req.header("x-demo-user"));
  if (!id) { res.status(401).json({ error: "Выберите пользователя." }); return; }
  res.locals.userId = id;
  next();
}, upload.single("photo"), async (req, res) => {
  if (!req.file || !["image/jpeg", "image/png", "image/webp"].includes(req.file.mimetype)) {
    res.status(400).json({ error: "Выберите фото JPG, PNG или WebP." }); return;
  }
  const id = randomUUID();
  const storageKey = id + ".webp";
  const previewKey = id + "-preview.webp";
  const full = join(uploadDir, storageKey);
  const small = join(uploadDir, previewKey);
  let info: OutputInfo;
  try {
    const image = sharp(req.file.buffer, { limitInputPixels: 25_000_000 });
    const metadata = await image.metadata();
    if (!metadata.format || !["jpeg", "png", "webp"].includes(metadata.format)) throw new Error("Формат");
    info = await image.clone().rotate().resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).webp({ quality: 80 }).toFile(full);
    await image.clone().rotate().resize(300, 300, { fit: "inside", withoutEnlargement: true }).webp({ quality: 75 }).toFile(small);
  } catch {
    await Promise.allSettled([rm(full, { force: true }), rm(small, { force: true })]);
    res.status(400).json({ error: "Не удалось обработать фото. Проверьте формат и размер." }); return;
  }
  try {
    const photo = await db.photo.create({ data: { id, ownerId: res.locals.userId, storageKey, previewKey,
      originalName: req.file.originalname, mimeType: "image/webp", sizeBytes: info.size, width: info.width, height: info.height } });
    res.status(201).json(publicPhoto(photo));
  } catch (error) {
    console.error(error);
    await Promise.allSettled([rm(full, { force: true }), rm(small, { force: true })]);
    res.status(500).json({ error: "Не удалось сохранить фото." });
  }
});

const handleError: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof multer.MulterError) {
    res.status(error.code === "LIMIT_FILE_SIZE" ? 413 : 400).json({ error: "Можно загрузить одно фото размером до 5 МБ." });
  } else { console.error(error); res.status(500).json({ error: "Ошибка сервера." }); }
};
app.use(handleError);

const room = (id: string) => "user:" + id;
async function sendState(id: string) { io.to(room(id)).emit("state", await stateFor(id)); }
// Очередь нужна, чтобы параллельные события не перезаписывали более свежую историю.
let queue = Promise.resolve();
function enqueue(work: () => Promise<void>) {
  const task = queue.then(work);
  queue = task.catch(error => { console.error(error); });
  return task;
}
async function updateOnline(id: string) {
  await db.user.update({ where: { id }, data: online.has(id) ? { onlineStatus: "ONLINE" } : { onlineStatus: "OFFLINE", lastSeenAt: new Date() } });
  io.emit("online", [...online.keys()]);
}
io.use(async (socket, next) => {
  try {
    const id = await userId(socket.handshake.auth.userId);
    if (!id) { next(new Error("Неизвестный пользователь")); return; }
    socket.data.userId = id; next();
  } catch { next(new Error("База данных недоступна")); }
});
io.on("connection", socket => {
  const id: string = socket.data.userId;
  socket.join(room(id));
  online.set(id, (online.get(id) ?? 0) + 1);
  void enqueue(async () => { await updateOnline(id); await sendState(id); }).catch(() => socket.disconnect());
  socket.on("message:send", (input, ack) => {
    if (typeof ack !== "function") return;
    void enqueue(async () => {
      try {
        const to = typeof input?.to === "string" ? input.to : "";
        await sendMessage(id, to, input?.text);
        await sendState(id); await sendState(to);
        ack({ ok: true });
      } catch (error) {
        console.error(error);
        ack({ ok: false, error: error instanceof Error && !error.message.includes("prisma") ? error.message : "Ошибка отправки" });
      }
    });
  });
  socket.on("notifications:read", ack => {
    if (typeof ack !== "function") return;
    void enqueue(async () => {
      try { await markRead(id); await sendState(id); ack({ ok: true }); }
      catch { ack({ ok: false, error: "Не удалось прочитать уведомления." }); }
    });
  });
  socket.on("disconnect", () => {
    const count = (online.get(id) ?? 1) - 1;
    if (count === 0) online.delete(id); else online.set(id, count);
    void enqueue(() => updateOnline(id)).catch(() => {});
  });
});

try {
  await db.$connect();
  // После аварийного завершения старые статусы не должны остаться ONLINE.
  await db.user.updateMany({ where: { onlineStatus: "ONLINE" }, data: { onlineStatus: "OFFLINE", lastSeenAt: new Date() } });
  server.listen(Number(process.env.PORT || 3000), process.env.HOST || "127.0.0.1", () => {
    console.log("oldVK: сервер запущен, PostgreSQL подключена");
  });
} catch (error) {
  console.error("Не удалось подключиться к БД. Проверьте DATABASE_URL и выполните npm run db:push.", error);
  await db.$disconnect();
  process.exitCode = 1;
}
