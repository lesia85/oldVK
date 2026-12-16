import express from "express";
import type { ErrorRequestHandler } from "express";
import helmet from "helmet";
import multer from "multer";

import { authRouter } from "./routes/auth.ts";
import { healthRouter } from "./routes/health.ts";
import { usersRouter } from "./routes/users.ts";
import { postsRouter, wallPostsRouter } from "./routes/posts.ts";
import { photosRouter, uploadsRouter } from "./routes/photos.ts";
import { commentsRouter } from "./routes/comments.ts";
import { likesRouter } from "./routes/likes.ts";
import { friendsRouter } from "./routes/friends.ts";
import { followsRouter } from "./routes/follows.ts";
import { repostsRouter } from "./routes/reposts.ts";

const app = express();

app.use(helmet());
app.use(express.json());

app.use("/api/auth", authRouter);
app.use("/api", healthRouter);
app.use("/api/users", usersRouter);
app.use("/api", wallPostsRouter);

app.use("/api/posts", postsRouter);
app.use("/api/posts", repostsRouter);
app.use("/api/posts", commentsRouter);
app.use("/api/posts", likesRouter);

app.use("/api/photos", photosRouter);
app.use("/api", uploadsRouter);
app.use("/api/friends", friendsRouter);
app.use("/api/follows", followsRouter);

const handleError: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof multer.MulterError) {
    res
      .status(error.code === "LIMIT_FILE_SIZE" ? 413 : 400)
      .json({ error: "Можно загрузить одно фото размером до 5 МБ." });
  } else {
    console.error(error);
    res.status(500).json({ error: "Ошибка сервера." });
  }
};

app.use(handleError);

export { app };