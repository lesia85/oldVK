
import { test, expect } from "@playwright/test";

test("удаление фотографии и проверка прав владельца", async ({
  page,
  request,
}) => {
  // Получаем пользователей из тестовой базы.
  const usersResponse = await request.get("/api/users");
  expect(usersResponse.ok()).toBeTruthy();

  const users = await usersResponse.json();
  expect(users.length).toBeGreaterThanOrEqual(2);

  const ownerId = users[0].id;
  const otherUserId = users[1].id;

  // Создаём небольшое тестовое PNG-изображение.
  await page.setContent(
    '<div style="background: blue; width: 32px; height: 32px"></div>'
  );

  const image = await page.screenshot({
    type: "png",
    clip: { x: 0, y: 0, width: 32, height: 32 },
  });

  // Загружаем фотографию от имени первого пользователя.
  const uploadResponse = await request.post("/api/photos", {
    headers: {
      "x-demo-user": ownerId,
    },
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
  const photoPath = "/api/photos/" + encodeURIComponent(photo.id);

  try {
    // Проверяем удаление без выбранного пользователя.
    const unauthorized = await request.delete(photoPath);

    expect(unauthorized.status()).toBe(401);

    // Проверяем попытку удаления чужой фотографии.
    const forbidden = await request.delete(photoPath, {
      headers: {
        "x-demo-user": otherUserId,
      },
    });

    expect(forbidden.status()).toBe(403);

    // Проверяем, что фотография осталась в галерее.
    const before = await request.get(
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
    const deleted = await request.delete(photoPath, {
      headers: {
        "x-demo-user": ownerId,
      },
    });

    expect(deleted.status()).toBe(204);

    // Проверяем отсутствие фотографии в галерее.
    const after = await request.get(
      "/api/photos?userId=" + encodeURIComponent(ownerId)
    );

    expect(after.ok()).toBeTruthy();

    const photosAfter = await after.json();

    expect(
      photosAfter.some(
        (item: { id: string }) => item.id === photo.id
      )
    ).toBeFalsy();

    // Проверяем повторное удаление фотографии.
    const repeated = await request.delete(photoPath, {
      headers: {
        "x-demo-user": ownerId,
      },
    });

    expect(repeated.status()).toBe(404);

  } finally {
    // Очистка тестовой фотографии при возможной ошибке.
    await request.delete(photoPath, {
      headers: {
        "x-demo-user": ownerId,
      },
    });
  }
});
