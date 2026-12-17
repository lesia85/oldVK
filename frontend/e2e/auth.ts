import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";

export const DEMO_PASSWORD = "demo1234";

// Демо-пользователи создаются seed.ts с этим паролем.
export async function loginAs(page: Page, login: string) {
  await page.goto("/login");
  await page.getByLabel("Почта или логин").fill(login);
  await page.getByLabel("Пароль").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/feed$/);
}
