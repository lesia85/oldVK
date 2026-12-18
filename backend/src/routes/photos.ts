
import express, { Router } from "express";
import multer from "multer";
import sharp from "sharp";
import type { OutputInfo } from "sharp";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { rm } from "node:fs/promises";
import { resolve, join } from "node:path";
import { requestUserId } from "../auth.ts";
import { db } from "../db.ts";
import { publicPhoto } from "../state.ts";
import { userId } from "../utils.ts";

const photosRouter = Router();

const dataDir = resolve(process.env.DATA_DIR || "data");
const uploadDir = join(dataDir, "uploads");
mkdirSync(uploadDir, { recursive: true });

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
    fields: 0,
    parts: 2,
  },
});

photosRouter.get("/", async (req, res) => {
  // Галерея профиля публична, загрузка фото требует сессии.
  const id = req.query.userId
    ? await userId(req.query.userId)
    : await requestUserId(req);

  if (!id) {
    res.status(404).json({
      error: "Пользователь не найден.",
    });
    return;
  }

  res.json(
    (
      await db.photo.findMany({
        where: { ownerId: id },
        orderBy: { createdAt: "desc" },
      })
    ).map(publicPhoto),
  );
});

const uploadsRouter = Router();

uploadsRouter.use(
  "/uploads",
  express.static(uploadDir, {
    dotfiles: "deny",
    index: false,
    setHeaders(res) {
      res.setHeader("X-Content-Type-Options", "nosniff");
    },
  }),
);

photosRouter.post(
  "/",
  async (req, res, next) => {
    const id = await requestUserId(req);

    if (!id) {
      res.status(401).json({ error: "Войдите в аккаунт." });
      return;
    }

    res.locals.userId = id;
    next();
  },
  upload.single("photo"),
  async (req, res) => {
    if (
      !req.file ||
      !["image/jpeg", "image/png", "image/webp"].includes(
        req.file.mimetype
      )
    ) {
      res.status(400).json({
        error: "Выберите фото JPG, PNG или WebP.",
      });
      return;
    }

    const id = randomUUID();
    const storageKey = id + ".webp";
    const previewKey = id + "-preview.webp";
    const full = join(uploadDir, storageKey);
    const small = join(uploadDir, previewKey);

    let info: OutputInfo;

    try {
      const image = sharp(req.file.buffer, {
        limitInputPixels: 25_000_000,
      });

      const metadata = await image.metadata();

      if (
        !metadata.format ||
        !["jpeg", "png", "webp"].includes(metadata.format)
      ) {
        throw new Error("Формат");
      }

      info = await image
        .clone()
        .rotate()
        .resize(1600, 1600, {
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp({ quality: 80 })
        .toFile(full);

      await image
        .clone()
        .rotate()
        .resize(300, 300, {
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp({ quality: 75 })
        .toFile(small);
    } catch {
      await Promise.allSettled([
        rm(full, { force: true }),
        rm(small, { force: true }),
      ]);

      res.status(400).json({
        error: "Не удалось обработать фото. Проверьте формат и размер.",
      });
      return;
    }

    try {
      const photo = await db.photo.create({
        data: {
          id,
          ownerId: res.locals.userId,
          storageKey,
          previewKey,
          originalName: req.file.originalname,
          mimeType: "image/webp",
          sizeBytes: info.size,
          width: info.width,
          height: info.height,
        },
      });

      res.status(201).json(publicPhoto(photo));
    } catch (error) {
      console.error(error);

      await Promise.allSettled([
        rm(full, { force: true }),
        rm(small, { force: true }),
      ]);

      res.status(500).json({
        error: "Не удалось сохранить фото.",
      });
    }
  },
);

// Удаление фотографии
photosRouter.delete("/:id", async (req, res) => {
  try {
    // Определяем текущего пользователя
    const currentUserId = await requestUserId(req);

      if (!currentUserId) {
        res.status(401).json({
          error: "Войдите в аккаунт.",
        });
        return;
      }

    // Ищем фотографию в базе данных
    const photo = await db.photo.findUnique({
      where: { id: req.params.id },
    });

    if (!photo) {
      res.status(404).json({
        error: "Фотография не найдена.",
      });
      return;
    }

    // Проверяем принадлежность фотографии
    if (photo.ownerId !== currentUserId) {
      res.status(403).json({
        error: "Нельзя удалить чужую фотографию.",
      });
      return;
    }

    // Удаляем запись из базы данных
    const deleted = await db.photo.deleteMany({
      where: {
        id: photo.id,
        ownerId: currentUserId,
      },
    });

    if (deleted.count === 0) {
      res.status(404).json({
        error: "Фотография уже удалена.",
      });
      return;
    }

    // Удаляем основное изображение и превью
    const results = await Promise.allSettled([
      rm(join(uploadDir, photo.storageKey), {
        force: true,
      }),
      rm(join(uploadDir, photo.previewKey), {
        force: true,
      }),
    ]);

    // Обрабатываем ошибки файловой системы
    for (const result of results) {
      if (result.status === "rejected") {
        console.error(
          "Ошибка удаления файла:",
          result.reason
        );
      }
    }

    // Успешное удаление
    res.status(204).end();

  } catch (error) {
    console.error("Ошибка удаления фотографии:", error);

    res.status(500).json({
      error: "Не удалось удалить фотографию.",
    });
  }
});

export { photosRouter, uploadsRouter };