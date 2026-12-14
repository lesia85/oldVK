import { Router } from "express";
import { db } from "../db.ts";

const router = Router();

router.get("/health", async (_req, res) => {
  try {
    await db.$queryRaw`SELECT 1`;
    res.json({ ok: true, database: true });
  } catch {
    res.status(503).json({ ok: false, database: false });
  }
});

export { router as healthRouter };