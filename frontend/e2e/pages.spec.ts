import { test, expect } from "@playwright/test";

test("открываются форма регистрации и поля", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("link", { name: "Зарегистрироваться" }).click();
  await expect(page.getByLabel("Имя", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Фамилия")).toBeVisible();
  await expect(page.getByLabel("Почта")).toBeVisible();
  await expect(page.getByLabel("Пароль")).toBeVisible();
  await expect(page.getByRole("button", { name: "Зарегистрироваться" })).toBeVisible();
});

test("лента показывает существующий пост", async ({ page }) => {
  await page.goto("/feed");
  await expect(page.getByText(/первая запись на стене/)).toBeVisible();
});

// Пока нет API Вити и Даши, полноценные сценарии не могут быть выполнены.
test.fixme("регистрация нового аккаунта и вход (после интеграции API)", async () => {});
test.fixme("публикация нового поста (после интеграции API)", async () => {});
