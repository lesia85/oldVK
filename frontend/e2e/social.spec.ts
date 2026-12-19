import { test, expect } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { loginAs } from "./auth";

test("сообщение, уведомление и статус онлайн в двух браузерах", async ({
  browser,
  page,
}) => {
  const second = await browser.newContext();
  const receiver = await second.newPage();
  try {
    await loginAs(page, "demo1@example.invalid");
    await loginAs(receiver, "demo2@example.invalid");
    await page.goto("/messages?to=2");
    await receiver.goto("/messages?to=1");
    await expect(page.getByText("онлайн", { exact: true })).toBeVisible();
    await expect(receiver.getByText("онлайн", { exact: true })).toBeVisible();
    const text = "Привет из теста " + Date.now();
    await page.getByLabel("Текст сообщения").fill(text);
    await page.getByRole("button", { name: "Отправить" }).click();
    await expect(page.getByText(text, { exact: true })).toBeVisible();
    await expect(receiver.getByText(text, { exact: true })).toBeVisible();
    await receiver.getByRole("link", { name: /Уведомления \(1\)/ }).click();
    await expect(receiver.getByText(text, { exact: true })).toBeVisible();
    await receiver.getByRole("button", { name: "Отметить все прочитанными" }).click();
    await expect(
      receiver.getByRole("link", { name: "Уведомления", exact: true }),
    ).toBeVisible();
    await second.close();
    await expect(page.getByText("не в сети", { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByText(text, { exact: true })).toBeVisible();
  } finally {
    await second.close();
  }
});

test("загрузка фотографии и сохранение после обновления", async ({ page }) => {
  await loginAs(page, "demo1@example.invalid");
  await page.goto("/photos");
  await expect(page.getByText("Фотографий пока нет.")).toBeVisible();
  await page
    .getByLabel("Выберите фотографию")
    .setInputFiles(fileURLToPath(new URL("./fixtures/photo.png", import.meta.url)));
  await page.getByRole("button", { name: "Загрузить фото" }).click();
  await expect(page.getByText("Фотография загружена.")).toBeVisible();
  const photo = page.getByRole("img", { name: "Загруженная фотография" }).first();
  await expect(photo).toBeVisible();
  await expect
    .poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  await page.reload();
  await expect(photo).toBeVisible();
  await page.goto("/id/1");
  await expect(
    page.getByRole("img", { name: "Фотография пользователя" }).first(),
  ).toBeVisible();
});

test("некорректный файл не загружается", async ({ page }) => {
  await loginAs(page, "demo1@example.invalid");
  await page.goto("/photos");
  await page.getByLabel("Выберите фотографию").setInputFiles({
    name: "bad.png",
    mimeType: "image/png",
    buffer: Buffer.from("это не изображение"),
  });
  await page.getByRole("button", { name: "Загрузить фото" }).click();
  await expect(page.getByRole("alert")).toHaveText(/Не удалось обработать фото/);
});
