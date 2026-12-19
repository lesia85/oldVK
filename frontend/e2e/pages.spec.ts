import { test, expect } from "@playwright/test";
import { DEMO_PASSWORD, loginAs } from "./auth";

test("открываются форма регистрации и поля", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("link", { name: "Зарегистрироваться" }).click();
  await expect(page.getByLabel("Имя", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Фамилия")).toBeVisible();
  await expect(page.getByLabel("Почта")).toBeVisible();
  await expect(page.getByLabel("Пароль")).toBeVisible();
  await expect(page.getByRole("button", { name: "Зарегистрироваться" })).toBeVisible();
});

test("гостя перенаправляет на страницу входа", async ({ page }) => {
  await page.goto("/messages");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Вход" })).toBeVisible();
});

test("после входа возвращает на запрошенную страницу", async ({ page }) => {
  await page.goto("/photos");
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel("Почта или логин").fill("demo1@example.invalid");
  await page.getByLabel("Пароль").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/photos$/);
});

test("лента показывает существующий пост", async ({ page }) => {
  await loginAs(page, "demo1@example.invalid");
  await page.goto("/feed");
  await expect(page.getByText(/первая запись на стене/)).toBeVisible();
});

test("лайк на стене пользователя отображается сразу", async ({ page }) => {
  await loginAs(page, "demo1@example.invalid");
  await page.goto("/id/2");

  const likeButton = page.getByRole("button", { name: /Нравится/ }).first();
  await expect(likeButton).toHaveAttribute("aria-pressed", "false");

  await likeButton.click();

  await expect(likeButton).toHaveAttribute("aria-pressed", "true");
  await expect(likeButton).toContainText("❤️");
});

test("регистрация нового аккаунта и вход после выхода", async ({ page }) => {
  const email = `new${Date.now()}@example.com`;
  await page.goto("/register");
  await page.getByLabel("Имя", { exact: true }).fill("Мария");
  await page.getByLabel("Фамилия").fill("Новая");
  await page.getByLabel("Почта").fill(email);
  await page.getByLabel("Пароль").fill("пароль12345");
  await page.getByRole("button", { name: "Зарегистрироваться" }).click();
  await expect(page).toHaveURL(/\/feed$/);

  await page.getByRole("button", { name: "Выйти" }).click();
  await expect(page).toHaveURL(/\/login$/);

  await page.getByLabel("Почта или логин").fill(email);
  await page.getByLabel("Пароль").fill("пароль12345");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/feed$/);
});

test("авторизованный пользователь публикует запись", async ({ page }) => {
  await loginAs(page, "demo1@example.invalid");
  await page.goto("/feed");
  const text = "Публикация из сквозного теста " + Date.now();
  await page.getByPlaceholder("Что у вас нового?").fill(text);
  await page.getByRole("button", { name: "Опубликовать" }).click();
  await expect(page.getByText(text, { exact: true })).toBeVisible();
});
