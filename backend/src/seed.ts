import bcrypt from "bcrypt";
import { db } from "./db.ts";
import { users, posts, friendIds } from "./demo-data.ts";

// Демо-аккаунты можно использовать для входа: demo1@example.invalid / demo1234.
// Повторный запуск не перезаписывает изменённые пользователями пароли.
const demoPasswordHash = await bcrypt.hash("demo1234", 12);

try {
  await db.$transaction(async tx => {
    for (const user of users) {
      const existing = await tx.user.findUnique({
        where: { id: user.id },
        select: { passwordHash: true },
      });

      await tx.user.upsert({ where: { id: user.id }, update: {
        passwordHash: existing?.passwordHash === "DEMO_LOGIN_DISABLED"
          ? demoPasswordHash
          : undefined,
      }, create: {
        id: user.id, email: `demo${user.id}@example.invalid`, username: `id${user.id}`,
        passwordHash: demoPasswordHash, firstName: user.firstName, lastName: user.lastName,
        bio: user.status, city: user.city, birthDate: new Date(user.birthDate),
      } });
    }
    for (const post of posts) {
      await tx.post.upsert({ where: { id: post.id }, update: {}, create: {
        id: post.id, authorId: post.authorId, wallOwnerId: post.authorId,
        text: post.text, createdAt: new Date(post.createdAt + "Z"),
      } });
    }
    for (const [requesterId, ids] of Object.entries(friendIds)) {
      for (const addresseeId of ids) {
        if (requesterId >= addresseeId) continue;
        await tx.friendship.upsert({ where: { requesterId_addresseeId: { requesterId, addresseeId } }, update: {},
          create: { requesterId, addresseeId, status: "ACCEPTED" } });
      }
    }
  }, { timeout: 30_000 });
  console.log("Начальные пользователи, друзья и записи готовы.");
} finally { await db.$disconnect(); }
