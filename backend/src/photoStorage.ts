import { statSync } from "node:fs";
import { resolve, join } from "node:path";

// Общая директория хранения фотографий.
const dataDir = resolve(process.env.DATA_DIR || "data");

export const uploadDir = join(dataDir, "uploads");

// Проверяем существование файла фотографии.
export function photoFileExists(storageKey: string): boolean {
  try {
    return statSync(
      join(uploadDir, storageKey),
      { throwIfNoEntry: false },
    )?.isFile() ?? false;
  } catch {
    return false;
  }
}