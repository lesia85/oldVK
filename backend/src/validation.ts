export function validateMessage(from: string, to: string, rawText: unknown) {
  if (!to || from === to) throw new Error("Выберите другого пользователя.");
  if (typeof rawText !== "string" || !rawText.trim() || rawText.trim().length > 1000) {
    throw new Error("Сообщение должно содержать от 1 до 1000 символов.");
  }
  return rawText.trim();
}
export function validatePostText(rawText: unknown) {
  if (
    typeof rawText !== "string" ||
    !rawText.trim() ||
    rawText.trim().length > 5000
  ) {
    throw new Error(
      "Публикация должна содержать от 1 до 5000 символов.",
    );
  }

  return rawText.trim();
}

export function validateCommentText(rawText: unknown) {
  if (
    typeof rawText !== "string" ||
    !rawText.trim() ||
    rawText.trim().length > 2000
  ) {
    throw new Error(
      "Комментарий должен содержать от 1 до 2000 символов.",
    );
  }

  return rawText.trim();
}
