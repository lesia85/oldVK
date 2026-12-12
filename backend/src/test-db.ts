import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { db } from "./db.ts";
import { sendMessage, stateFor, markRead, publicPhoto } from "./state.ts";

// Тест создает уникальных временных пользователей и удаляет только их.
const prefix = "test-" + randomUUID();
const ids = [prefix + "-1", prefix + "-2", prefix + "-3"];
const [a, b, c] = ids;
try {
  for (const id of ids) await db.user.create({ data: {
    id, email: `${id}@example.invalid`, passwordHash: "TEST_LOGIN_DISABLED", firstName: "Test", lastName: id,
  } });
  const message = await sendMessage(a, b, " Привет! ");
  assert.equal(message.text, "Привет!");
  assert.equal((await stateFor(a)).messages.length, 1);
  assert.equal((await stateFor(b)).notifications[0]?.read, false);
  assert.equal((await stateFor(c)).messages.length, 0);
  assert.equal((await db.notification.findFirst({ where: { userId: b } }))?.messageId, message.id);
  await markRead(a);
  assert.equal((await stateFor(b)).notifications[0]?.read, false);
  await markRead(b);
  assert.equal((await stateFor(b)).notifications[0]?.read, true);
  await assert.rejects(() => sendMessage(a, a, "test"));
  await assert.rejects(() => sendMessage(a, prefix + "-unknown", "test"));
  await db.blacklistEntry.create({ data: { blockerId: b, blockedId: a } });
  await assert.rejects(() => sendMessage(a, b, "blocked"));
  assert.equal(await db.message.count({ where: { senderId: a } }), 1);
  const photo = await db.photo.create({ data: { ownerId: a, storageKey: prefix + ".webp", previewKey: prefix + "-preview.webp", sizeBytes: 123 } });
  assert.equal(publicPhoto(photo).userId, a);
  assert.equal(await db.photo.count({ where: { ownerId: b } }), 0);
  console.log("Интеграционный тест БД пройден.");
} finally {
  try { await db.user.deleteMany({ where: { id: { in: ids } } }); }
  finally { await db.$disconnect(); }
}
