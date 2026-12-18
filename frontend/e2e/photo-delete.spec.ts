
import { test, expect } from "@playwright/test";

test("удаление фотографии и проверка прав владельца", async ({
  page,
  request,
  playwright,
  baseURL,
}) => {
  // Две независимые пользовательские сессии.
  const owner = await playwright.request.newContext({ baseURL });
  const other = await playwright.request.newContext({ baseURL });

  let photoPath: string | undefined;

  try {
    // Вход первого пользователя.
    const ownerLogin = await owner.post("/api/auth/login", {
      data: {
        login: "demo1@example.invalid",
        password: "demo1234",
      },
    });

    expect(ownerLogin.status()).toBe(200);

    const ownerData = await ownerLogin.json();
    const ownerId = ownerData.user.id;

    // Вход второго пользователя.
    const otherLogin = await other.post("/api/auth/login", {
      data: {
        login: "demo2@example.invalid",
        password: "demo1234",
      },
    });

    expect(otherLogin.status()).toBe(200);
    expect((await otherLogin.json()).user.id).not.toBe(ownerId);

    // Создаём тестовое PNG-изображение.
    await page.setContent(
      '<div style="background: blue; width: 32px; height: 32px"></div>'
    );

    const image = await page.screenshot({
      type: "png",
      clip: { x: 0, y: 0, width: 32, height: 32 },
    });

    // Загружаем фотографию от имени владельца.
    const uploadResponse = await owner.post("/api/photos", {
      multipart: {
        photo: {
          name: "test-photo.png",
          mimeType: "image/png",
          buffer: image,
        },
      },
    });

    expect(uploadResponse.status()).toBe(201);

    const photo = await uploadResponse.json();
    photoPath = "/api/photos/" + encodeURIComponent(photo.id);

    // Удаление без авторизации запрещено.
    const unauthorized = await request.delete(photoPath);
    expect(unauthorized.status()).toBe(401);

    // Удаление чужой фотографии запрещено.
    const forbidden = await other.delete(photoPath);
    expect(forbidden.status()).toBe(403);

    // Проверяем, что неудачные попытки не удалили фото.
    const before = await owner.get(
      "/api/photos?userId=" + encodeURIComponent(ownerId)
    );

    expect(before.ok()).toBeTruthy();

    const photosBefore = await before.json();

    expect(
      photosBefore.some(
        (item: { id: string }) => item.id === photo.id
      )
    ).toBeTruthy();

    // Удаляем фотографию от имени владельца.
    const deleted = await owner.delete(photoPath);
    expect(deleted.status()).toBe(204);

    // Проверяем отсутствие фотографии в галерее.
    const after = await owner.get(
      "/api/photos?userId=" + encodeURIComponent(ownerId)
    );

    expect(after.ok()).toBeTruthy();

    const photosAfter = await after.json();

    expect(
      photosAfter.some(
        (item: { id: string }) => item.id === photo.id
      )
    ).toBeFalsy();

    // Проверяем повторное удаление.
    const repeated = await owner.delete(photoPath);
    expect(repeated.status()).toBe(404);

  } finally {
    // Очистка данных при возможной ошибке.
    if (photoPath) {
      await owner.delete(photoPath).catch(() => {});
    }

    // Завершаем пользовательские сессии.
    await Promise.allSettled([
      owner.post("/api/auth/logout"),
      other.post("/api/auth/logout"),
    ]);

    await Promise.all([
      owner.dispose(),
      other.dispose(),
    ]);
  }
});
