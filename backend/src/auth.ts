import { createHash, randomBytes } from "node:crypto";
import type { CookieOptions, Request, Response } from "express";
import { parseCookie } from "cookie";
import bcrypt from "bcrypt";
import { z } from "zod";

import { db } from "./db.ts";
import { userId } from "./utils.ts";

// Токен хранится только в браузере, в базе лежит его SHA-256 хэш.
export const SESSION_COOKIE = "oldvk_session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const BCRYPT_ROUNDS = 12;

const emailField = z.preprocess(
  (value) => (typeof value === "string" ? value.trim().toLowerCase() : value),
  z.email("Введите корректный адрес почты."),
);
const nameField = (label: string) =>
  z.string(label).trim().min(1, `Введите ${label.toLowerCase()}.`).max(50);

export const registerSchema = z.object({
  email: emailField,
  username: z
    .string("Некорректный логин.")
    .trim()
    .regex(/^[a-zA-Z0-9_-]{3,30}$/, "Логин: 3–30 латинских букв, цифр, _ или -.")
    .transform((value) => value.toLowerCase())
    .optional()
    .or(z.literal("")),
  password: z
    .string("Введите пароль.")
    .min(8, "Пароль должен содержать не менее 8 символов.")
    .max(128, "Пароль слишком длинный."),
  firstName: nameField("Имя"),
  lastName: nameField("Фамилия"),
});

export const loginSchema = z.object({
  login: z
    .string("Введите почту или логин.")
    .trim()
    .min(1, "Введите почту или логин.")
    .max(254),
  password: z.string("Введите пароль.").min(1, "Введите пароль.").max(128),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

// Возвращает первое сообщение валидации на русском языке.
export function validationError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Некорректные данные.";
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function checkPassword(
  password: string,
  hash: string,
): Promise<boolean> {
  if (!hash || hash === "DEMO_LOGIN_DISABLED") return false;
  return bcrypt.compare(password, hash);
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function readSessionToken(req: Request): string | null {
  const header = req.headers.cookie;

  if (!header) return null;

  try {
    return parseCookie(header)[SESSION_COOKIE] ?? null;
  } catch {
    return null;
  }
}

const cookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE !== "false",
  path: "/",
  maxAge: SESSION_TTL_MS,
};

export function setSessionCookie(res: Response, token: string): void {
  res.cookie(SESSION_COOKIE, token, cookieOptions);
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE, { ...cookieOptions, maxAge: undefined });
}

export async function createSession(
  user: { id: string },
  req: Request,
): Promise<string> {
  const token = randomBytes(32).toString("base64url");

  // Старые просроченные сессии не должны копить в базе.
  await db.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  await db.session.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(token),
      userAgent: req.get("user-agent")?.slice(0, 512) ?? null,
      ip: req.ip ?? null,
      expiresAt: new Date(Date.now() + SESSION_TTL_MS),
    },
  });

  return token;
}

// Возвращает пользователя по токену из cookie или null, если сессии нет.
export async function sessionUser(req: Request) {
  const token = readSessionToken(req);

  if (!token) return null;

  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  });

  if (!session) return null;

  if (session.expiresAt.getTime() <= Date.now()) {
    await db.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }

  return session.user;
}

export async function deleteSession(req: Request): Promise<void> {
  const token = readSessionToken(req);

  if (!token) return;

  await db.session.deleteMany({ where: { tokenHash: hashToken(token) } });
}

// тестовый режим: старые API-тесты и Playwright получают пользователя через заголовок
function demoMode(): boolean {
  return process.env.ALLOW_DEMO_HEADER === "1";
}

// Единая точка определения текущего пользователя для всех API.
// Сессия всегда важнее заголовка, поэтому подмена x-demo-user не работает.
export async function requestUserId(req: Request): Promise<string | null> {
  const user = await sessionUser(req);

  if (user) return user.id;

  if (!demoMode()) return null;

  const fromHeader = await userId(req.header("x-demo-user"));
  if (fromHeader) return fromHeader;

  return userId(req.query.viewerId);
}

// Для Socket.IO заголовки приходят в handshake, а не в Express-запросе.
export async function socketUserId(cookieHeader: string | undefined) {
  if (!cookieHeader) return null;

  const token = parseCookie(cookieHeader)[SESSION_COOKIE];

  if (!token) return null;

  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { userId: true, expiresAt: true },
  });

  if (!session || session.expiresAt.getTime() <= Date.now()) return null;

  return session.userId;
}
