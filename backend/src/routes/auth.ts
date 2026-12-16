import { Router } from "express";
import { Prisma } from "@prisma/client";
import { rateLimit } from "express-rate-limit";

import {
  checkPassword,
  clearSessionCookie,
  createSession,
  deleteSession,
  hashPassword,
  loginSchema,
  readSessionToken,
  registerSchema,
  sessionUser,
  setSessionCookie,
  validationError,
} from "../auth.ts";
import { db } from "../db.ts";
import { publicUser } from "../state.ts";

const authRouter = Router();

// Защита от подбора пароля и массовой регистрации.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Слишком много попыток. Попробуйте позже." },
});

authRouter.post("/register", authLimiter, async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: validationError(parsed.error) });
    return;
  }

  const { email, password, firstName, lastName } = parsed.data;
  const username = parsed.data.username || null;

  let user;

  try {
    user = await db.user.create({
      data: {
        email,
        username,
        passwordHash: await hashPassword(password),
        firstName,
        lastName,
      },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      res.status(409).json({
        error: "Почта или логин уже заняты. Выберите другие данные.",
      });
      return;
    }

    console.error(error);
    res.status(500).json({ error: "Не удалось зарегистрироваться." });
    return;
  }

  const token = await createSession(user, req);
  setSessionCookie(res, token);
  res.status(201).json({ user: publicUser(user) });
});

authRouter.post("/login", authLimiter, async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: validationError(parsed.error) });
    return;
  }

  const { login, password } = parsed.data;
  const user = await db.user.findFirst({
    where: {
      OR: [
        { email: login.toLowerCase() },
        { username: { equals: login, mode: "insensitive" } },
      ],
    },
  });

  // Один и тот же ответ для неизвестного логина и неверного пароля.
  if (!user || !(await checkPassword(password, user.passwordHash))) {
    res.status(401).json({ error: "Неверная почта/логин или пароль." });
    return;
  }

  const token = await createSession(user, req);
  setSessionCookie(res, token);
  res.json({ user: publicUser(user) });
});

authRouter.get("/me", async (req, res) => {
  const user = await sessionUser(req);

  if (!user) {
    res.status(401).json({ error: "Вы не вошли в аккаунт." });
    return;
  }

  res.json(publicUser(user));
});

authRouter.post("/logout", async (req, res) => {
  // Даже если токена нет, cookies нужно очистить.
  if (readSessionToken(req)) {
    await deleteSession(req);
  }

  clearSessionCookie(res);
  res.status(204).send();
});

export { authRouter };
