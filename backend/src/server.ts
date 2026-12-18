import { Server } from "socket.io";
import { createServer } from "node:http";
import { db } from "./db.ts";
import { sendMessage, stateFor, markRead } from "./state.ts";
import { app } from "./app.ts";
import { socketUserId } from "./auth.ts";
import { userId } from "./utils.ts";
import { notificationEvents } from "./notificationEvents.ts";

const server = createServer(app);
const io = new Server(server);

const online = new Map<string, number>();

const room = (id: string) => "user:" + id;

async function sendState(id: string) {
  io.to(room(id)).emit("state", await stateFor(id));
}

// Очередь нужна, чтобы параллельные события не перезаписывали более свежую историю.
let queue = Promise.resolve();

function enqueue(work: () => Promise<void>) {
  const task = queue.then(work);
  queue = task.catch((error) => {
    console.error(error);
  });
  return task;
}

// Доставка уведомлений, созданных через REST API.
notificationEvents.on("notifications:changed", (id: string) => {
  void enqueue(async () => {
    // Если пользователь не в сети,
    // уведомление будет загружено при следующем входе.
    if (!online.has(id)) {
      return;
    }

    // Отправляем актуальное состояние получателю.
    await sendState(id);
  }).catch((error) => {
    console.error("Ошибка доставки уведомления:", error);
  });
});

async function updateOnline(id: string) {
  await db.user.update({
    where: { id },
    data: online.has(id)
      ? { onlineStatus: "ONLINE" }
      : { onlineStatus: "OFFLINE", lastSeenAt: new Date() },
  });

  io.emit("online", [...online.keys()]);
}

io.use(async (socket, next) => {
  try {
    // Основной способ — сессионная cookie. Заголовок auth.userId остаётся
    // только для тестов со старым демо-режимом (ALLOW_DEMO_HEADER=1).
    const id =
      (await socketUserId(socket.handshake.headers.cookie)) ??
      (process.env.ALLOW_DEMO_HEADER === "1"
        ? await userId(socket.handshake.auth.userId)
        : null);

    if (!id) {
      next(new Error("Неизвестный пользователь"));
      return;
    }

    socket.data.userId = id;
    next();
  } catch {
    next(new Error("База данных недоступна"));
  }
});

io.on("connection", (socket) => {
  const id: string = socket.data.userId;

  socket.join(room(id));
  online.set(id, (online.get(id) ?? 0) + 1);

  void enqueue(async () => {
    await updateOnline(id);
    await sendState(id);
  }).catch(() => socket.disconnect());

  socket.on("message:send", (input, ack) => {
    if (typeof ack !== "function") return;

    void enqueue(async () => {
      try {
        const to = typeof input?.to === "string" ? input.to : "";

        await sendMessage(id, to, input?.text);
        await sendState(id);
        await sendState(to);

        ack({ ok: true });
      } catch (error) {
        console.error(error);

        ack({
          ok: false,
          error:
            error instanceof Error && !error.message.includes("prisma")
              ? error.message
              : "Ошибка отправки",
        });
      }
    });
  });

  socket.on("notifications:read", (ack) => {
    if (typeof ack !== "function") return;

    void enqueue(async () => {
      try {
        await markRead(id);
        await sendState(id);
        ack({ ok: true });
      } catch {
        ack({
          ok: false,
          error: "Не удалось прочитать уведомления.",
        });
      }
    });
  });

  socket.on("disconnect", () => {
    const count = (online.get(id) ?? 1) - 1;

    if (count === 0) {
      online.delete(id);
    } else {
      online.set(id, count);
    }

    void enqueue(() => updateOnline(id)).catch(() => {});
  });
});

try {
  await db.$connect();

  // После аварийного завершения старые статусы не должны остаться ONLINE.
  await db.user.updateMany({
    where: { onlineStatus: "ONLINE" },
    data: { onlineStatus: "OFFLINE", lastSeenAt: new Date() },
  });

  server.listen(
    Number(process.env.PORT || 3000),
    process.env.HOST || "127.0.0.1",
    () => {
      console.log("oldVK: сервер запущен, PostgreSQL подключена");
    },
  );
} catch (error) {
  console.error(
    "Не удалось подключиться к БД. Проверьте DATABASE_URL и выполните npm run db:push.",
    error,
  );

  await db.$disconnect();
  process.exitCode = 1;
}