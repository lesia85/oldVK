import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { randomUUID } from "node:crypto";

// Создаём независимого тестового пользователя.
async function registerTestUser(
  page: Page,
  firstName: string,
) {
  const response = await page.request.post(
    "/api/auth/register",
    {
      data: {
        email: `${randomUUID()}@example.invalid`,
        password: "test12345",
        firstName,
        lastName: "Тестовый",
      },
    },
  );

  expect(response.status()).toBe(201);

  const data = await response.json();

  return {
    id: data.user.id as string,
    firstName,
    lastName: "Тестовый",
  };
}

test(
  "отправка заявки, уведомление в реальном времени и принятие заявки",
  async ({ browser, page, baseURL }) => {
    const secondContext = await browser.newContext({
      baseURL,
    });

    const receiver = await secondContext.newPage();

    try {
      // Создаём два независимых аккаунта.
      const senderUser = await registerTestUser(
        page,
        "Анна",
      );

      const receiverUser = await registerTestUser(
        receiver,
        "Мария",
      );

      // Получатель заранее открывает уведомления.
      await receiver.goto("/notifications");

      await expect(
        receiver.getByText("Уведомлений пока нет."),
      ).toBeVisible();

      // Отправитель открывает профиль получателя.
      await page.goto(`/id/${receiverUser.id}`);

      // Проверяем, что получатель подключён к Socket.IO.
      await expect(
        page.getByText("онлайн", { exact: true }),
      ).toBeVisible();

      // Отправляем заявку через интерфейс.
      await page.getByRole("button", {
        name: "Добавить в друзья",
        exact: true,
      }).click();

      await expect(
        page.getByRole("button", {
          name: "Отменить заявку",
          exact: true,
        }),
      ).toBeVisible();

      // Получатель видит уведомление без перезагрузки.
      const notification = receiver.getByRole("link", {
        name: "Новая заявка в друзья",
        exact: true,
      });

      await expect(notification).toBeVisible({
        timeout: 10000,
      });

      await expect(
        receiver.getByText(
          "Анна Тестовый хочет добавить вас в друзья.",
          { exact: true },
        ),
      ).toBeVisible();

      // Проверяем счётчик непрочитанных уведомлений.
      await expect(
        receiver.getByRole("link", {
          name: /Уведомления \(1\)/,
        }),
      ).toBeVisible();

      // Отмечаем уведомление прочитанным.
      await receiver.getByRole("button", {
        name: "Отметить все прочитанными",
      }).click();

      await expect(
        receiver.getByRole("link", {
          name: "Уведомления",
          exact: true,
        }),
      ).toBeVisible();

      // Проверяем сохранение статуса прочтения.
      await receiver.reload();

      await expect(notification).toBeVisible();

      await expect(
        receiver.getByText(/· Прочитано/),
      ).toBeVisible();

      // Переходим из уведомления в профиль отправителя.
      await notification.click();

      await expect(receiver).toHaveURL(
        new RegExp(`/id/${senderUser.id}$`),
      );

      // Принимаем заявку.
      await receiver.getByRole("button", {
        name: "Принять заявку",
        exact: true,
      }).click();

      await expect(
        receiver.getByRole("button", {
          name: "Удалить из друзей",
          exact: true,
        }),
      ).toBeVisible();

      // Проверяем состояние у отправителя.
      await page.reload();

      await expect(
        page.getByRole("button", {
          name: "Удалить из друзей",
          exact: true,
        }),
      ).toBeVisible();

    } finally {
      await secondContext.close();
    }
  },
);

test(
  "отмена исходящей и отклонение входящей заявки",
  async ({ browser, page, baseURL }) => {
    const secondContext = await browser.newContext({
      baseURL,
    });

    const receiver = await secondContext.newPage();

    try {
      const senderUser = await registerTestUser(
        page,
        "Иван",
      );

      const receiverUser = await registerTestUser(
        receiver,
        "Ольга",
      );

      await page.goto(`/id/${receiverUser.id}`);

      const addButton = page.getByRole("button", {
        name: "Добавить в друзья",
        exact: true,
      });

      const cancelButton = page.getByRole("button", {
        name: "Отменить заявку",
        exact: true,
      });

      // Отправляем заявку.
      await addButton.click();

      await expect(cancelButton).toBeVisible();

      // Отменяем исходящую заявку.
      await cancelButton.click();

      await expect(addButton).toBeVisible();

      // Проверяем отсутствие входящей заявки.
      await receiver.goto(`/id/${senderUser.id}`);

      await expect(
        receiver.getByRole("button", {
          name: "Добавить в друзья",
          exact: true,
        }),
      ).toBeVisible();

      await expect(
        receiver.getByRole("button", {
          name: "Принять заявку",
          exact: true,
        }),
      ).toHaveCount(0);

      // Отправляем новую заявку.
      await addButton.click();

      await expect(cancelButton).toBeVisible();

      // Получатель открывает актуальное состояние профиля.
      await receiver.reload();

      const rejectButton = receiver.getByRole("button", {
        name: "Отклонить",
        exact: true,
      });

      await expect(rejectButton).toBeVisible();

      // Отклоняем заявку.
      await rejectButton.click();

      await expect(
        receiver.getByRole("button", {
          name: "Добавить в друзья",
          exact: true,
        }),
      ).toBeVisible();

      // Проверяем состояние у отправителя.
      await page.reload();

      await expect(addButton).toBeVisible();
      await expect(cancelButton).toHaveCount(0);

    } finally {
      await secondContext.close();
    }
  },
);