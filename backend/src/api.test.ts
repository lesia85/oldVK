

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "./app.ts";
import { db } from "./db.ts";

const emailPrefix = `api-search-${Date.now()}-`;

let viewerId: string;
let targetId: string;
let anotherId: string;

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
