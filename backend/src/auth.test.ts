import { afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "./app.ts";
import { db } from "./db.ts";
import { SESSION_COOKIE } from "./auth.ts";

const emailPrefix = `auth-${Date.now()}-`;
const password = "пароль12345";

function sessionCookie(value: unknown): string {
  const headers = Array.isArray(value) ? value : [String(value ?? "")];
  return headers.find((item) => item.startsWith(SESSION_COOKIE + "=")) ?? "";
}

afterAll(async () => {
  // Сессии удалятся вместе с пользователями по cascade.
  await db.user.deleteMany({ where: { email: { startsWith: emailPrefix } } });
  await db.$disconnect();
});

describe("Регистрация и вход", () => {
  it("регистрирует пользователя и создаёт сессию в cookie", async () => {
    const agent = request.agent(app);
    const response = await agent.post("/api/auth/register").send({
      email: `${emailPrefix}one@example.com`,
      username: `auth_${Date.now()}`,
      password,
      firstName: "Анна",
      lastName: "Новая",
    });

    expect(response.status).toBe(201);
    expect(response.body.user.firstName).toBe("Анна");
    expect(response.body.user).not.toHaveProperty("passwordHash");

    const cookie = sessionCookie(response.headers["set-cookie"]);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);

    const me = await agent.get("/api/auth/me");
    expect(me.status).toBe(200);
    expect(me.body.user?.id ?? me.body.id).toBe(response.body.user.id);
  });

  it("не регистрирует два одинаковых адреса почты", async () => {
    const email = `${emailPrefix}dublicate@example.com`;
    const body = {
      email,
      password,
      firstName: "Иван",
      lastName: "Один",
    };

    expect((await request(app).post("/api/auth/register").send(body)).status).toBe(201);
    expect((await request(app).post("/api/auth/register").send(body)).status).toBe(409);
  });

  it("отклоняет короткий пароль и некорректную почту", async () => {
    const response = await request(app).post("/api/auth/register").send({
      email: `${emailPrefix}bad@example.com`,
      password: "123",
      firstName: "",
      lastName: "Тест",
    });

    expect(response.status).toBe(400);
    expect(response.body.error).toBeTruthy();
  });

  it("пускает по почте, логину и отклоняет неверный пароль", async () => {
    const email = `${emailPrefix}login@example.com`;
    const username = `login_${Date.now()}`;
    await request(app).post("/api/auth/register").send({
      email,
      username,
      password,
      firstName: "Мария",
      lastName: "Вход",
    });

    const byEmail = await request(app)
      .post("/api/auth/login")
      .send({ login: email.toUpperCase(), password });
    expect(byEmail.status).toBe(200);

    const byUsername = await request(app)
      .post("/api/auth/login")
      .send({ login: username, password });
    expect(byUsername.status).toBe(200);

    const wrong = await request(app)
      .post("/api/auth/login")
      .send({ login: email, password: "неверныйпароль" });
    expect(wrong.status).toBe(401);
  });

  it(" logout удаляет сессию", async () => {
    const agent = request.agent(app);
    const email = `${emailPrefix}logout@example.com`;
    await agent.post("/api/auth/register").send({
      email,
      password,
      firstName: "Выход",
      lastName: "ИзАккаунта",
    });

    expect((await agent.get("/api/auth/me")).status).toBe(200);
    expect((await agent.post("/api/auth/logout")).status).toBe(204);
    expect((await agent.get("/api/auth/me")).status).toBe(401);
  });

  it("защищает действия от гостей и от подмены заголовка", async () => {
    const previous = process.env.ALLOW_DEMO_HEADER;
    delete process.env.ALLOW_DEMO_HEADER;

    try {
      const user = await db.user.findFirstOrThrow({
        where: { email: `${emailPrefix}one@example.com` },
      });

      const withoutSession = await request(app)
        .post("/api/posts")
        .set("x-demo-user", user.id)
        .send({ text: "Публикация без входа" });
      expect(withoutSession.status).toBe(401);

      const agent = request.agent(app);
      await agent.post("/api/auth/login").send({
        login: user.email,
        password,
      });

      const withSession = await agent
        .post("/api/posts")
        .set("x-demo-user", "another-user")
        .send({ text: "Публикация после входа" });
      expect(withSession.status).toBe(201);
      expect(withSession.body.authorId).toBe(user.id);

      await db.post.delete({ where: { id: withSession.body.id } });
    } finally {
      if (previous === undefined) delete process.env.ALLOW_DEMO_HEADER;
      else process.env.ALLOW_DEMO_HEADER = previous;
    }
  });

  it("в базе хранится хэш токена, а не сам токен", async () => {
    const agent = request.agent(app);
    const email = `${emailPrefix}token@example.com`;
    const response = await agent.post("/api/auth/register").send({
      email,
      password,
      firstName: "Токен",
      lastName: "Хэш",
    });

    const cookie = sessionCookie(response.headers["set-cookie"]);
    const token = cookie.split(";")[0]?.split("=")[1] ?? "";

    const sessions = await db.session.findMany({
      where: { user: { email } },
      select: { tokenHash: true },
    });

    expect(sessions).toHaveLength(1);
    expect(sessions[0]?.tokenHash).not.toBe(token);
    expect(sessions[0]?.tokenHash).toMatch(/^[a-f0-9]{64}$/);
  });
});
